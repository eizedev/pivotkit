// Waits in a release job (release.yml's build, image.yml's publish) until what the release needs is
// there, so a maintainer can push every tag of a round right after the release pull request is merged,
// one after the other without waiting (RELEASING.md, "3. Tag"):
//
//   node scripts/release-wait.js ci [published <workspace>] [--minutes <n>]
//
// - ci: a green push run of ci.yml for $GITHUB_SHA.
// - published <workspace>: every own run-time dependency of the workspace on npm at the version in
//   this commit, that is, approved by a maintainer.
// The waits run in that order and share the --minutes (default 60): a CI run that finishes early
// leaves its time to the dependencies. It asks again every minute and says in the log what it waits
// for, once per change; while a dependency is missing it also names the state of that dependency's own
// release run, asked every 5 minutes. It fails at once when the wait cannot end by itself: CI for the commit failed or was
// cancelled, a dependency still has unreleased CHANGELOG entries, or the tag of a dependency is not on
// the repository after TAG_GRACE_MINUTES. When the time is up it fails and says what is missing; a
// re-run of the job starts over. A GitHub-hosted job ends after 6 hours.
//
// Needs GH_TOKEN (actions: read), GITHUB_REPOSITORY and GITHUB_SHA, npm and git.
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
        // a push run of ci.yml is never cancelled by another (its concurrency group is its commit):
        // cancelled by hand, or failed, it needs a re-run
        return { fail: `CI did not pass for ${sha} (${runs[0].conclusion}, ${runs[0].html_url ?? "ci.yml"}): re-run that CI run, then this job` };
    }
    return { waiting: going.length > 0 ? `the CI run of ${sha} to finish` : `a CI run of ${sha} to start` };
}

/**
 * The state of a release run, as the GitHub API lists it; null when there is none (yet), undefined when
 * GitHub could not be asked.
 * @typedef {{ status: string, conclusion: string | null, html_url?: string } | null | undefined} ReleaseRun
 */

/**
 * What a look at npm says for a package's own dependencies.
 * @param {ReturnType<typeof publishedProblems>} checked  npm's answers for them (publishedProblems)
 * @param {(tag: string) => boolean} tagged  whether the repository has this tag
 * @param {(tag: string) => ReleaseRun} run  the newest release run of this tag
 * @param {number} minute  minutes waited so far
 * @returns {Look}
 */
export function publishedLook({ problems, missing }, tagged, run, minute) {
    if (problems.length === 0) return { done: true };
    // npm could not answer: ask again, as for a version not on npm yet
    if (missing.length === 0) return { waiting: problems.join("; ") };
    const tags = missing.map((dep) => `${dep.name}@${dep.version}`);
    const untagged = tags.filter((tag) => !tagged(tag));
    if (untagged.length > 0 && minute >= TAG_GRACE_MINUTES) {
        return { fail: `${untagged.join(", ")} ${untagged.length === 1 ? "is" : "are"} not tagged: push ${untagged.length === 1 ? "that tag" : "those tags"} too (RELEASING.md, "3. Tag")` };
    }
    // where each one is: a failed release run of a dependency does not end the wait, a re-run of it may
    // still put it on npm, but the log says so
    const states = tags.map((tag) => {
        const state = run(tag);
        if (state === undefined) return `${tag} (its release run could not be read)`;
        if (!state) return `${tag} (no release run yet)`;
        // "waiting": held by a reviewer of the GitHub environment, before npm is asked at all
        if (state.status === "waiting") return `${tag} (its release run waits for a GitHub environment approval)`;
        if (state.status !== "completed") return `${tag} (its release run is ${state.status.replace("_", " ")})`;
        if (state.conclusion === "success") return `${tag} (staged, waits for approval on npm)`;
        return `${tag} (its release run ended ${state.conclusion}: re-run it, ${state.html_url ?? "release.yml"})`;
    });
    return { waiting: `${states.join(", ")} on npm` };
}

/**
 * A GET of the GitHub API, as JSON.
 * @param {string} path  after https://api.github.com/
 * @param {string} token
 * @param {typeof fetch} [get]
 */
export async function github(path, token, get = fetch) {
    const response = await get(`https://api.github.com/${path}`, { headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json" } });
    if (!response.ok) throw new Error(`GitHub answered ${response.status} for ${path.split("?")[0]}`);
    return response.json();
}

/** The ci.yml push runs of a commit. @param {typeof fetch} [get] */
export async function ciRuns(repo, sha, token, get) {
    return (await github(`repos/${repo}/actions/workflows/ci.yml/runs?head_sha=${sha}&event=push&per_page=20`, token, get)).workflow_runs;
}

/**
 * The newest release.yml run of a tag, or null. A run a tag started lists the tag as its branch
 * (head_branch), and the `branch` parameter finds it.
 * @param {typeof fetch} [get]
 * @returns {Promise<ReleaseRun>}
 */
export async function releaseRun(repo, tag, token, get) {
    return (await github(`repos/${repo}/actions/workflows/release.yml/runs?branch=${encodeURIComponent(tag)}&event=push&per_page=1`, token, get)).workflow_runs[0] ?? null;
}

/** Whether the repository (origin) has the tag now: a tag pushed after the checkout counts too. */
function tagged(tag) {
    try {
        return execFileSync("git", ["ls-remote", "--tags", "origin", `refs/tags/${tag}`], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim() !== "";
    } catch (e) {
        // git could not ask: not a reason to fail, the wait goes on
        console.log(`git could not list the tag ${tag}: ${String(e.message).split("\n")[0]}`);
        return true;
    }
}

/**
 * The waits the arguments name, in order, and the minutes they share; null for arguments it does not take.
 * @param {string[]} args
 * @returns {{ waits: { what: "ci" } | { what: "published", name: string }[], minutes: number } | null}
 */
export function parseArgs(args) {
    const waits = [];
    let minutes = 60;
    for (let i = 0; i < args.length; i++) {
        if (args[i] === "--minutes") {
            minutes = Number(args[++i]);
        } else if (args[i] === "ci" && !waits.some((w) => w.what === "ci")) {
            waits.push({ what: "ci" });
        } else if (args[i] === "published" && args[i + 1] && !args[i + 1].startsWith("-")) {
            waits.push({ what: "published", name: args[++i] });
        } else {
            return null;
        }
    }
    return waits.length > 0 && minutes > 0 ? { waits, minutes } : null;
}

if (isMain(import.meta.url)) {
    const args = parseArgs(process.argv.slice(2));
    if (!args) {
        console.error("usage: node scripts/release-wait.js ci [published <workspace>] [--minutes <n>]");
        process.exit(2);
    }
    const { GH_TOKEN: token, GITHUB_REPOSITORY: repo, GITHUB_SHA: sha } = process.env;
    if (!token || !repo || !sha) {
        console.error("release-wait.js needs GH_TOKEN, GITHUB_REPOSITORY and GITHUB_SHA");
        process.exit(2);
    }
    const read = (file) => readFileSync(new URL(file, root), "utf8");
    // unreleased CHANGELOG entries do not go away by waiting: refused before any wait
    for (const wait of args.waits) {
        const unreleased = wait.what === "published" ? releaseProblems(wait.name, read) : [];
        if (unreleased.length > 0) {
            for (const p of unreleased) console.error(p);
            process.exit(1);
        }
    }
    const deadline = Date.now() + args.minutes * 60_000;
    for (const wait of args.waits) {
        let look;
        if (wait.what === "ci") {
            look = async () => {
                try {
                    return ciLook(await ciRuns(repo, sha, token), sha);
                } catch (e) {
                    // GitHub's answer could not be read: ask again
                    return { waiting: `GitHub to list the CI runs (${e.message})` };
                }
            };
        } else {
            /** @type {Map<string, ReleaseRun>} */
            const runs = new Map();
            let asked = -Infinity;
            let said = "";
            look = async (minute) => {
                const checked = publishedProblems(wait.name, read, npmView);
                // the dependencies' runs, for the log, every 5 minutes: the job's token has a request
                // limit per hour that every waiting job of the round shares
                if (minute - asked >= 5) {
                    asked = minute;
                    for (const dep of checked.missing) {
                        const tag = `${dep.name}@${dep.version}`;
                        try {
                            runs.set(tag, await releaseRun(repo, tag, token));
                            said = "";
                        } catch (e) {
                            runs.set(tag, undefined);
                            if (e.message !== said) console.log((said = e.message));
                        }
                    }
                }
                return publishedLook(checked, tagged, (tag) => (runs.has(tag) ? runs.get(tag) : null), minute);
            };
        }
        const result = await waitFor(look, { minutes: Math.max(0, (deadline - Date.now()) / 60_000) });
        if (!result.ok) {
            console.error(result.message);
            process.exit(1);
        }
    }
}
