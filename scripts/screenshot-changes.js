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
// At most MAX_BASELINES baselines: beyond that, the pictures of the smallest retakes are compared with
// the tag, and the issue says so. The open issue's body is data anyone with access can edit: only the
// names, baselines and reason this script writes are read back, and a baseline reaches git only as
// the sha it resolves to.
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

/** The one reason an entry carries: written here, and the only one read back from the issue. */
const UNREADABLE = "cannot be read";
/** At most this many baselines, the tag included: each costs an install and a run of the browser. */
export const MAX_BASELINES = 5;
/** A picture's name as docs-screenshots.js writes it. */
const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*\.png$/;
/** A baseline as this script writes it: a commit's sha, short or full, or a release tag such as pivotkit-core@0.13.0. */
const SINCE = /^(?:[0-9a-f]{7,40}|[a-z][a-z0-9-]*@\d+\.\d+\.\d+)$/;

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
        } catch {
            return [{ name, reason: UNREADABLE }];
        }
    });
}

/** The shot of a picture: "chart-tooltip-dark.png" is the shot "chart-tooltip" (SHOTS of docs-screenshots.js). */
const shotOf = (name) => name.replace(/-(light|dark)\.png$/, "");

/**
 * The baseline of each picture, as the commits to take which shots at. Beyond MAX_BASELINES, the
 * commits that took the fewest pictures give way: their pictures are compared with the tag. A name
 * docs-screenshots.js does not write (NAME) is left out: the plan and the issue carry only names.
 * @param {string[]} names
 * @param {(name: string) => string | undefined} retakenAt  the last commit after the tag that changed the picture
 * @param {string} tag  the release tag's commit
 * @returns {{ plan: Map<string, string[]>, toTag: string[] }} commit -> picture names; the pictures moved to the tag
 */
export function baselines(names, retakenAt, tag) {
    const byCommit = new Map();
    for (const name of names.filter((n) => NAME.test(n))) {
        const commit = retakenAt(name) ?? tag;
        byCommit.set(commit, [...(byCommit.get(commit) ?? []), name]);
    }
    const retakes = [...byCommit].filter(([commit]) => commit !== tag).sort(([a, x], [b, y]) => y.length - x.length || a.localeCompare(b));
    const kept = retakes.slice(0, MAX_BASELINES - 1);
    const toTag = retakes.slice(MAX_BASELINES - 1).flatMap(([, group]) => group);
    const atTag = [...(byCommit.get(tag) ?? []), ...toTag];
    return { plan: new Map([...(atTag.length ? [[tag, atTag]] : []), ...kept]), toTag };
}

/** One line of the plan: "<commit> <shot>,<shot>". */
export const planLine = (commit, names) => `${commit} ${[...new Set(names.map(shotOf))].join(",")}`;

const ENTRY = /^- `([^`]+)` against `([^`]+)`(?: \((.+)\))?$/;

/**
 * The entries of the workflow's own issue that no commit after their baseline took again: they stay
 * listed. The body is read back as data: a name or baseline this script does not write drops the
 * entry, and a reason other than its own is dropped.
 * @param {string} body
 * @param {(name: string, since: string) => boolean} retakenSince
 * @returns {Entry[]}
 */
export function stillListed(body, retakenSince) {
    return body.split("\n").flatMap((line) => {
        const m = ENTRY.exec(line.trim());
        if (!m || !NAME.test(m[1]) || !SINCE.test(m[2]) || retakenSince(m[1], m[2])) return [];
        return [{ name: m[1], since: m[2], ...(m[3] === UNREADABLE ? { reason: UNREADABLE } : {}) }];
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
 * @param {{ entries: Entry[], toTag?: number, run?: string }} found  toTag: pictures compared with the tag for the cap
 */
export function issueBody({ entries, toTag = 0, run }) {
    return [
        "These docs screenshots look different when taken at the current main than at their baseline: the release tag or the commit that last took them, as named. Nobody has taken them again since.",
        "",
        "The next release takes them again (RELEASING.md, \"1. Walk through the docs\"). A picture stays listed until a commit after its baseline changes it; this issue closes itself then.",
        "",
        `${entries.length} ${entries.length === 1 ? "picture" : "pictures"} in \`${DIR}\`:`,
        "",
        ...entries.map(({ name, since, reason }) => `- \`${name}\` against \`${since}\`${reason ? ` (${reason})` : ""}`),
        ...(toTag ? ["", `${toTag} retaken ${toTag === 1 ? "picture was" : "pictures were"} compared with the release tag, not with ${toTag === 1 ? "its" : "their"} retake: this run takes at most ${MAX_BASELINES} baselines.`] : []),
        ...(run ? ["", `Found by ${run}.`] : [])
    ].join("\n");
}

if (isMain(import.meta.url)) {
    const cwd = fileURLToPath(root);
    const git = (...args) => execFileSync("git", args, { cwd, encoding: "buffer", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 256 * 1024 * 1024 });
    const own = (name) => (existsSync(new URL(DIR + name, root)) ? readFileSync(new URL(DIR + name, root)) : undefined);
    const lines = (buffer) => buffer.toString("utf8").split("\n").filter(Boolean);
    /** The commit a revision names; --end-of-options: never read as an option of git. Throws when unknown. */
    const commitOf = (revision) => lines(git("rev-parse", "--verify", "--end-of-options", `${revision}^{commit}`))[0];
    /** The committed pictures by their baseline commit, after the release tag `tag`. */
    const baselinesAt = (tag) => {
        const tagCommit = commitOf(tag);
        const names = lines(git("-c", "core.quotepath=off", "ls-files", "--", `${DIR}*.png`)).map((f) => f.slice(DIR.length));
        const retakenAt = (name) => lines(git("log", "-1", "--format=%H", `${tagCommit}..HEAD`, "--", DIR + name))[0];
        return { tagCommit, ...baselines(names, retakenAt, tagCommit) };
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
        const { tagCommit, plan, toTag } = baselinesAt(tag);
        const found = [];
        for (const [commit, group] of plan) {
            const read = (name) => (existsSync(`${directory}/${commit}/${DIR}${name}`) ? readFileSync(`${directory}/${commit}/${DIR}${name}`) : undefined);
            const since = commit === tagCommit ? tag : commit.slice(0, 12);
            found.push(...changedPictures(group, read, own).map((entry) => ({ ...entry, since })));
        }
        // a picture changed by a commit after its baseline was taken again. A baseline git does not know
        // keeps the entry (RELEASING.md); the diff gets the resolved sha, never the issue's text
        const retakenSince = (name, since) => {
            let commit;
            try {
                commit = commitOf(since);
            } catch {
                return false;
            }
            return lines(git("diff", "--name-only", commit, "HEAD", "--", DIR + name)).length > 0;
        };
        const entries = mergeEntries(stillListed(readFileSync(previous, "utf8"), retakenSince), found);
        const { GITHUB_OUTPUT, GITHUB_SERVER_URL, GITHUB_REPOSITORY, GITHUB_RUN_ID } = process.env;
        const run = GITHUB_RUN_ID ? `${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}` : undefined;
        const body = issueBody({ entries, toTag: toTag.length, run });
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
