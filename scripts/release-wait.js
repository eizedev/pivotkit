// Waits in a release job (release.yml's build, image.yml's publish) until what the release needs is
// there, so a maintainer can push every tag of a round at once, right after the release pull request
// is merged (RELEASING.md, "3. Tag"):
//
//   node scripts/release-wait.js ci [--minutes <n>]               a green push run of ci.yml for $GITHUB_SHA
//   node scripts/release-wait.js published <workspace> [--minutes <n>]
//                                                                 every own run-time dependency on npm at
//                                                                 the version in this commit
//
// It asks again every minute and says in the log what it waits for. It fails at once when the wait
// cannot end by itself: CI for the commit failed, a dependency still has unreleased CHANGELOG entries,
// or the tag of a dependency is not on the repository after TAG_GRACE_MINUTES. It fails after
// --minutes (default 60) too; the job then says what is missing, and a re-run of the job starts over.
// A GitHub-hosted job ends after 6 hours, so the workflows keep the sum of their waits below that.
//
// ci needs GH_TOKEN (actions: read), GITHUB_REPOSITORY and GITHUB_SHA; published needs npm and git.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { npmView, publishedProblems, releaseProblems } from "./check-release.js";
import { isMain } from "./is-main.js";

const root = new URL("../", import.meta.url);

/** How long a dependency's tag may be missing from the repository before the wait gives up on it. */
export const TAG_GRACE_MINUTES = 15;

/**
 * One look: `done` ends the wait, `fail` ends it with that message, else `waiting` says for what.
 * @typedef {{ done: true } | { fail: string } | { waiting: string }} Look
 */

/**
 * Looks until a look is done or failed, or the time is up.
 * @param {(minute: number) => Promise<Look> | Look} look  called with the minutes waited so far
 * @param {{ minutes: number, pause?: (ms: number) => Promise<unknown>, now?: () => number, log?: (line: string) => void }} options
 * @returns {Promise<{ ok: true } | { ok: false, message: string }>}
 */
export async function waitFor(look, { minutes, pause = sleep, now = Date.now, log = console.log }) {
    const start = now();
    let said = "";
    for (;;) {
        const waited = (now() - start) / 60_000;
        const result = await look(waited);
        if ("done" in result) return { ok: true };
        if ("fail" in result) return { ok: false, message: result.fail };
        // the same line once, not every minute
        if (result.waiting !== said) {
            log(`${Math.floor(waited)} min: waiting for ${result.waiting}`);
            said = result.waiting;
        }
        if (waited >= minutes) {
            return { ok: false, message: `still waiting for ${result.waiting} after ${minutes} minutes: re-run this job once it is there` };
        }
        await pause(60_000);
    }
}

/**
 * The CI runs of a commit as the GitHub API lists them: what a look at ci.yml's push runs says.
 * @param {{ status: string, conclusion: string | null, html_url?: string }[]} runs
 * @param {string} sha
 * @returns {Look}
 */
export function ciLook(runs, sha) {
    if (runs.some((run) => run.conclusion === "success")) return { done: true };
    const going = runs.filter((run) => run.status !== "completed");
    if (runs.length > 0 && going.length === 0) {
        return { fail: `CI did not pass for ${sha} (${runs[0].conclusion}, ${runs[0].html_url ?? "ci.yml"}): re-run it, then this job` };
    }
    return { waiting: going.length > 0 ? `the CI run of ${sha} to finish` : `a CI run of ${sha} to start` };
}

/**
 * What a look at npm says for `name`'s own dependencies.
 * @param {string} name  a workspace
 * @param {(file: string) => string} read
 * @param {import("./check-release.js").View} view
 * @param {(tag: string) => boolean} tagged  whether the repository has this tag
 * @param {number} minute  minutes waited so far
 * @returns {Look}
 */
export function publishedLook(name, read, view, tagged, minute) {
    const { problems, missing } = publishedProblems(name, read, view);
    if (problems.length === 0) return { done: true };
    // npm could not answer: ask again, as for a version not on npm yet
    if (missing.length === 0) return { waiting: problems.join("; ") };
    const untagged = missing.map((dep) => `${dep.name}@${dep.version}`).filter((tag) => !tagged(tag));
    if (untagged.length > 0 && minute >= TAG_GRACE_MINUTES) {
        return { fail: `${untagged.join(", ")} ${untagged.length === 1 ? "is" : "are"} not tagged: push ${untagged.length === 1 ? "that tag" : "those tags"} too (RELEASING.md, "3. Tag")` };
    }
    return { waiting: `${missing.map((dep) => `${dep.name} ${dep.version}`).join(", ")} on npm` };
}

/** The ci.yml push runs of a commit, from the GitHub API. */
async function ciRuns(repo, sha, token) {
    const url = `https://api.github.com/repos/${repo}/actions/workflows/ci.yml/runs?head_sha=${sha}&event=push&per_page=20`;
    const response = await fetch(url, { headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json" } });
    if (!response.ok) throw new Error(`GitHub answered ${response.status} for the CI runs of ${sha}`);
    return (await response.json()).workflow_runs;
}

/** Whether the repository (origin) has the tag now: a tag pushed after the checkout counts too. */
function tagged(tag) {
    try {
        return execFileSync("git", ["ls-remote", "--tags", "origin", `refs/tags/${tag}`], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim() !== "";
    } catch {
        // git could not ask: not a reason to fail, the wait goes on
        return true;
    }
}

if (isMain(import.meta.url)) {
    const [what, ...rest] = process.argv.slice(2);
    const at = rest.indexOf("--minutes");
    const minutes = at === -1 ? 60 : Number(rest[at + 1]);
    const name = rest.find((arg, i) => !arg.startsWith("--") && rest[i - 1] !== "--minutes");
    if (!(minutes > 0) || (what !== "ci" && !(what === "published" && name))) {
        console.error("usage: node scripts/release-wait.js ci [--minutes <n>] | published <workspace> [--minutes <n>]");
        process.exit(2);
    }
    let look;
    if (what === "ci") {
        const { GH_TOKEN: token, GITHUB_REPOSITORY: repo, GITHUB_SHA: sha } = process.env;
        if (!token || !repo || !sha) {
            console.error("release-wait.js ci needs GH_TOKEN, GITHUB_REPOSITORY and GITHUB_SHA");
            process.exit(2);
        }
        look = async () => {
            try {
                return ciLook(await ciRuns(repo, sha, token), sha);
            } catch (e) {
                // GitHub's answer could not be read: ask again
                return { waiting: `GitHub to list the CI runs (${e.message})` };
            }
        };
    } else {
        const read = (file) => readFileSync(new URL(file, root), "utf8");
        // unreleased CHANGELOG entries do not go away by waiting
        const unreleased = releaseProblems(name, read);
        if (unreleased.length > 0) {
            for (const p of unreleased) console.error(p);
            process.exit(1);
        }
        look = (minute) => publishedLook(name, read, npmView, tagged, minute);
    }
    const result = await waitFor(look, { minutes });
    if (!result.ok) {
        console.error(result.message);
        process.exit(1);
    }
}
