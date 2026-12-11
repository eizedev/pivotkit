// Clips drift: the commits that changed what the docs clips (docs/assets/clips/) show since someone last
// checked them. Screenshots have .github/workflows/screenshots.yml and the docs text the release walk
// (RELEASING.md); a clip records steps, so no pixel compare tells when one is out of date.
//
// scripts/clips-checked.json holds the commit on main of the last check ("checked"), the paths whose
// change can make a clip wrong ("watch") and the clips' own paths ("covers"), as git pathspecs. The
// commits are read from git each time, so the file never grows.
//
//   npm run clips:drift                           the commits since the check; "+" marks one that also
//                                                 changed the clips
//   node scripts/clips-drift.js --checked [<rev>]  record a check at <rev>, by default the merge base of
//                                                 HEAD and origin/main, so it survives a squash merge
//
// The list is candidates to read: many commits on a watched path change nothing a clip shows. It exits
// 2 on a wrong argument, on a "checked" that is no commit id, and when the checked commit is not in
// this clone or not an ancestor of HEAD, so a shallow clone never reports "nothing changed".
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { isMain } from "./is-main.js";

/** The file with the check, relative to the repository root. */
export const MARKER = "scripts/clips-checked.json";

const USAGE = "usage: node scripts/clips-drift.js [--checked [<rev>]]";

/**
 * Runs git in `cwd` and returns its output without the trailing newline.
 * @param {string[]} args
 * @param {string | URL} cwd
 */
const git = (args, cwd) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trimEnd();

/**
 * Why `rev` cannot be the checked commit in the clone at `cwd`, or null when it can. The marker file is
 * data: only a commit id is taken, never another revision or an option of git.
 * @param {string} rev
 * @param {string | URL} cwd
 */
export function unusable(rev, cwd) {
    if (!/^[0-9a-f]{7,40}$/.test(rev)) return `checked ${JSON.stringify(rev)} is no commit id`;
    const shallow = git(["rev-parse", "--is-shallow-repository"], cwd) === "true" ? " (a shallow clone: fetch the full history)" : "";
    try {
        git(["cat-file", "-e", "--end-of-options", `${rev}^{commit}`], cwd);
    } catch {
        return `commit ${rev} is not in this clone${shallow}`;
    }
    try {
        git(["merge-base", "--is-ancestor", "--end-of-options", rev, "HEAD"], cwd);
    } catch {
        return `commit ${rev} is not an ancestor of HEAD: merge origin/main first${shallow}`;
    }
    return null;
}

/**
 * The commits after `from` up to `to` that changed one of `paths`, oldest first.
 * @param {string} from
 * @param {string} to
 * @param {string[]} paths  git pathspecs
 * @param {string | URL} cwd
 * @returns {{ sha: string, date: string, subject: string }[]}
 */
function commitsOf(from, to, paths, cwd) {
    return git(["log", "--reverse", "--format=%H%x09%cs%x09%s", "--end-of-options", `${from}..${to}`, "--", ...paths], cwd)
        .split("\n").filter(Boolean).map((line) => {
            const [sha, date, ...subject] = line.split("\t");
            return { sha, date, subject: subject.join("\t") };
        });
}

/**
 * The commits after `checked` up to `head` that changed a `watch` path, oldest first, each with
 * whether it also changed a `covers` path; and the last change to the clips, which may change no
 * watched path (clips recorded again), or null.
 * @param {{ checked: string, watch: string[], covers: string[] }} marker
 * @param {string | URL} cwd
 * @param {string} [head]
 */
export function driftOf({ checked, watch, covers }, cwd, head = "HEAD") {
    const changed = commitsOf(checked, head, covers, cwd);
    const touched = new Set(changed.map(({ sha }) => sha));
    return {
        commits: commitsOf(checked, head, watch, cwd).map((c) => ({ ...c, covered: touched.has(c.sha) })),
        last: changed.at(-1) ?? null,
    };
}

/**
 * The report, as lines.
 * @param {string} checked
 * @param {ReturnType<typeof driftOf>} drift
 */
export function report(checked, { commits, last }) {
    const short = checked.slice(0, 8);
    if (commits.length === 0) return [`clips: no watched path changed since ${short}.`];
    /** @param {{ sha: string, date: string, subject: string }} c */
    const line = (c) => `${c.sha.slice(0, 8)} ${c.date} ${c.subject}`;
    return [
        `clips: ${commits.length} commits changed a watched path since ${short}; ${commits.filter((c) => c.covered).length} of them (+) also changed the clips.`,
        ...commits.map((c) => `  ${c.covered ? "+" : " "} ${line(c)}`),
        ...(last ? [`  Last change to the clips: ${line(last)}`] : []),
        "  To check: read each commit; if a clip may show something different, npm run docs:clips and watch each clip. Then: node scripts/clips-drift.js --checked",
    ];
}

/**
 * Reads the check from the marker file.
 * @param {string | URL} cwd
 * @returns {{ checked: string, watch: string[], covers: string[] }}
 */
export const readMarker = (cwd) => JSON.parse(readFileSync(new URL(MARKER, cwd), "utf8"));

/**
 * Records a check at `rev`, by default the merge base of HEAD and origin/main, in the marker file.
 * @param {string | undefined} rev
 * @param {string | URL} cwd
 */
export function recordCheck(rev, cwd) {
    if (rev?.startsWith("-")) throw new Error(USAGE);
    let sha;
    try {
        sha = git(["rev-parse", "--verify", "--end-of-options", `${rev ?? git(["merge-base", "HEAD", "origin/main"], cwd)}^{commit}`], cwd);
    } catch {
        throw new Error(rev ? `clips-drift: ${rev} is no commit` : "clips-drift: no merge base of HEAD and origin/main: name the commit, --checked <rev>");
    }
    const why = unusable(sha, cwd);
    if (why) throw new Error(`clips-drift: ${why}`);
    writeFileSync(new URL(MARKER, cwd), `${JSON.stringify({ ...readMarker(cwd), checked: sha }, null, 4)}\n`);
    return sha;
}

/**
 * Runs the command line in the clone at `cwd`; returns the lines to print, throws on an error.
 * @param {string[]} args
 * @param {string | URL} cwd
 */
export function run(args, cwd) {
    if (args[0] === "--checked" && args.length <= 2) return [`clips: checked at ${recordCheck(args[1], cwd)}.`];
    if (args.length) throw new Error(USAGE);
    const marker = readMarker(cwd);
    const why = unusable(marker.checked, cwd);
    if (why) throw new Error(`clips-drift: ${why}`);
    return report(marker.checked, driftOf(marker, cwd));
}

if (isMain(import.meta.url)) {
    try {
        console.log(run(process.argv.slice(2), new URL("../", import.meta.url)).join("\n"));
    } catch (error) {
        console.error(error instanceof Error ? error.message : error);
        process.exitCode = 2;
    }
}
