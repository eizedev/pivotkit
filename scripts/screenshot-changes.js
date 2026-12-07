// Which docs screenshots (docs/assets/screenshots/) show another picture than before. Pictures are
// compared pixel by pixel with a tolerance, not byte by byte: two runs on one machine can differ in a
// few pixels of a hover shot such as chart-tooltip.
//
//   npm run docs:screenshots && node scripts/screenshot-changes.js
//       the pictures that run changed against the committed ones (RELEASING.md, "1. Walk through the docs")
//
// .github/workflows/screenshots.yml compares pictures taken on one runner, never with the committed
// ones (see the end of this header). Each picture is compared with its baseline: the commit that last
// took it again after the newest release tag, else the tag, where the release took every picture.
//
//   node scripts/screenshot-changes.js plan <release tag>
//       one line per baseline: "<commit> <shot>,<shot>,..." - the commits to take which shots at
//   node scripts/screenshot-changes.js compare <release tag> <directory> <open issue's body file>
//       this checkout's pictures against <directory>/<commit>/docs/assets/screenshots/. A picture the
//       open issue lists stays listed until a commit after its baseline takes it again, also across
//       releases. With GITHUB_OUTPUT set, it writes `count` and the issue's `body` there.
//
// Pictures taken on another system differ in every line of text (the pages use the system's fonts):
// compare only pictures taken on the same machine.
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { isMain } from "./is-main.js";
import { differingPixels } from "./png.js";

const root = new URL("../", import.meta.url);
const DIR = "docs/assets/screenshots/";

// Measured on one Mac, chart-tooltip in six runs: two variants per theme, 28 to 34 pixels apart, none
// by more than 16 in a channel. A changed word or icon moves hundreds of pixels by far more; a new
// shade of a colour moves every pixel that has it, by little.
/** A pixel differs clearly when a channel moves by more than this (0-255). */
const CHANNEL_TOLERANCE = 16;
/** A picture changed when more pixels than this differ clearly... */
const PIXEL_TOLERANCE = 20;
/** ...or when more pixels than this differ at all. */
const SHADE_TOLERANCE = 200;

/** @typedef {{ name: string, since: string, reason?: string }} Entry  a picture to take again, against its baseline */

/**
 * The pictures that differ beyond the tolerance. A name that one side lacks is left out. A picture that
 * cannot be read counts as changed, with the reason, so the run lists it instead of failing.
 * @param {string[]} names
 * @param {(name: string) => Uint8Array | undefined} before
 * @param {(name: string) => Uint8Array | undefined} after
 * @returns {{ name: string, reason?: string }[]}
 */
export function changedPictures(names, before, after) {
    return names.flatMap((name) => {
        const [a, b] = [before(name), after(name)];
        if (!a || !b || Buffer.from(a).equals(b)) return [];
        try {
            return differingPixels(a, b, CHANNEL_TOLERANCE) > PIXEL_TOLERANCE || differingPixels(a, b, 0) > SHADE_TOLERANCE ? [{ name }] : [];
        } catch (error) {
            return [{ name, reason: `cannot be read: ${error.message}` }];
        }
    });
}

/** The shot of a picture: "chart-tooltip-dark.png" is the shot "chart-tooltip" (SHOTS of docs-screenshots.js). */
const shotOf = (name) => name.replace(/-(light|dark)\.png$/, "");

/**
 * The baseline of each picture, as the commits to take which shots at.
 * @param {string[]} names
 * @param {(name: string) => string | undefined} retakenAt  the last commit after the tag that changed the picture
 * @param {string} tag  the release tag's commit
 * @returns {Map<string, string[]>} commit -> picture names
 */
export function baselines(names, retakenAt, tag) {
    const plan = new Map();
    for (const name of names) {
        const commit = retakenAt(name) ?? tag;
        plan.set(commit, [...(plan.get(commit) ?? []), name]);
    }
    return plan;
}

/** One line of the plan: "<commit> <shot>,<shot>". */
export const planLine = (commit, names) => `${commit} ${[...new Set(names.map(shotOf))].join(",")}`;

const ENTRY = /^- `([^`]+\.png)` against `([^`]+)`(?: \((.+)\))?$/;

/**
 * The entries of an issue's body that no commit after their baseline took again: they stay listed.
 * @param {string} body
 * @param {(name: string, since: string) => boolean} retakenSince
 * @returns {Entry[]}
 */
export function stillListed(body, retakenSince) {
    return body.split("\n").flatMap((line) => {
        const m = ENTRY.exec(line.trim());
        return m && !retakenSince(m[1], m[2]) ? [{ name: m[1], since: m[2], ...(m[3] ? { reason: m[3] } : {}) }] : [];
    });
}

/**
 * The entries the issue lists: those still listed and the new findings, one per picture, by name.
 * @param {Entry[]} listed
 * @param {Entry[]} found
 * @returns {Entry[]}
 */
export function mergeEntries(listed, found) {
    const byName = new Map(listed.map((entry) => [entry.name, entry]));
    // found again: the earlier baseline stays, the reason is today's
    for (const entry of found) {
        const since = byName.get(entry.name)?.since ?? entry.since;
        byName.set(entry.name, { ...entry, since });
    }
    return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * The text of the issue that lists the pictures to take again.
 * @param {{ entries: Entry[], run?: string }} found
 */
export function issueBody({ entries, run }) {
    return [
        "These docs screenshots look different when taken at the current main than at their baseline: the release tag or the commit that last took them, as named. Nobody has taken them again since.",
        "",
        "The next release takes them again (RELEASING.md, \"1. Walk through the docs\"). A picture stays listed until a commit after its baseline changes it; this issue closes itself then.",
        "",
        `${entries.length} ${entries.length === 1 ? "picture" : "pictures"} in \`${DIR}\`:`,
        "",
        ...entries.map(({ name, since, reason }) => `- \`${name}\` against \`${since}\`${reason ? ` (${reason})` : ""}`),
        ...(run ? ["", `Found by ${run}.`] : [])
    ].join("\n");
}

if (isMain(import.meta.url)) {
    const cwd = fileURLToPath(root);
    const git = (...args) => execFileSync("git", args, { cwd, encoding: "buffer", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 256 * 1024 * 1024 });
    const own = (name) => (existsSync(new URL(DIR + name, root)) ? readFileSync(new URL(DIR + name, root)) : undefined);
    const lines = (buffer) => buffer.toString("utf8").split("\n").filter(Boolean);
    /** The committed pictures by their baseline commit, after the release tag `tag`. */
    const baselinesAt = (tag) => {
        const tagCommit = lines(git("rev-parse", `${tag}^{commit}`))[0];
        const names = lines(git("-c", "core.quotepath=off", "ls-files", "--", `${DIR}*.png`)).map((f) => f.slice(DIR.length));
        const retakenAt = (name) => lines(git("log", "-1", "--format=%H", `${tag}..HEAD`, "--", DIR + name))[0];
        return { tagCommit, plan: baselines(names, retakenAt, tagCommit) };
    };
    const [mode, tag, directory, previous] = process.argv.slice(2);
    if (!mode) {
        // the pictures the last docs:screenshots changed, against HEAD's
        const names = lines(git("-c", "core.quotepath=off", "diff", "--name-only", "HEAD", "--", DIR)).filter((f) => f.endsWith(".png")).map((f) => f.slice(DIR.length));
        const changed = changedPictures(names, (name) => git("show", `HEAD:${DIR}${name}`), own);
        const total = readdirSync(new URL(DIR, root)).filter((f) => f.endsWith(".png")).length;
        console.log(`${changed.length} of ${total} pictures changed${changed.map(({ name, reason }) => `\n  ${name}${reason ? ` (${reason})` : ""}`).join("")}`);
        const same = names.filter((name) => !changed.some((c) => c.name === name));
        if (same.length) console.log(`Within the tolerance, the same picture (git restore them): ${same.join(", ")}`);
    } else if (mode === "plan" && tag) {
        const { plan } = baselinesAt(tag);
        for (const [commit, group] of plan) console.log(planLine(commit, group));
    } else if (mode === "compare" && tag && directory && previous) {
        const { tagCommit, plan } = baselinesAt(tag);
        const found = [];
        for (const [commit, group] of plan) {
            const read = (name) => (existsSync(`${directory}/${commit}/${DIR}${name}`) ? readFileSync(`${directory}/${commit}/${DIR}${name}`) : undefined);
            const since = commit === tagCommit ? tag : commit.slice(0, 12);
            found.push(...changedPictures(group, read, own).map((entry) => ({ ...entry, since })));
        }
        // a picture changed by a commit after its baseline was taken again; an unknown baseline keeps it
        const retakenSince = (name, since) => {
            try {
                return lines(git("diff", "--name-only", since, "HEAD", "--", DIR + name)).length > 0;
            } catch {
                return false;
            }
        };
        const entries = mergeEntries(stillListed(readFileSync(previous, "utf8"), retakenSince), found);
        const { GITHUB_OUTPUT, GITHUB_SERVER_URL, GITHUB_REPOSITORY, GITHUB_RUN_ID } = process.env;
        const run = GITHUB_RUN_ID ? `${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}` : undefined;
        const body = issueBody({ entries, run });
        console.log(entries.length ? body : "Every picture shows what its baseline shows.");
        if (GITHUB_OUTPUT) {
            const end = `EOF_${randomUUID()}`;
            appendFileSync(GITHUB_OUTPUT, `count=${entries.length}\nbody<<${end}\n${body}\n${end}\n`);
        }
    } else {
        console.error("usage: node scripts/screenshot-changes.js [plan <release tag> | compare <release tag> <directory> <open issue's body file>]");
        process.exit(2);
    }
}
