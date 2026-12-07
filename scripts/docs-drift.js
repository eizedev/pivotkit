// Docs drift of the clips: which commits changed what the clips (docs/assets/clips/) show since they
// were last checked. The screenshots have a workflow that lists changed pictures
// (.github/workflows/screenshots.yml) and the docs text has the release walk (RELEASING.md); a clip
// records steps, so no pixel compare can tell when one is out of date. This lists the commits a
// person should look at before recording the clips again.
//
// scripts/docs-checked.json holds the commit on main at which the clips were last checked
// ("checked"), the paths whose change can make them wrong ("watch") and the paths they consist of
// ("covers"), both as git pathspecs, and how to check them again ("how"). Nothing else is stored: the
// list of commits is computed from git each time, so it never needs to be kept or pruned.
//
//   npm run docs:drift                           the commits since the check
//   node scripts/docs-drift.js --checked [<rev>]  record a check at <rev>, default the merge base of
//                                                 HEAD and origin/main
//
// The list is a set of candidates for a person to read: a watched path is a guess at what can make a
// clip wrong, and many commits that touch it change nothing a clip shows. "+" marks a commit that also
// changed the clips, which says they were touched, not that all were recorded again. "Last change to
// the clips" is the newest change to them, such as clips recorded again.
//
// It reports and exits 0; it exits 2 on a wrong argument, and when the checked commit is not in this
// clone or not an ancestor of HEAD (often a shallow clone: fetch the full history), so a clone that
// cannot see the history never reports "nothing changed". Record a check at a commit on main, never at
// a pull request's own commit: a squash merge makes that one unreachable.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { isMain } from "./is-main.js";

/** The file with the check, relative to the repository root. */
export const MARKER = "scripts/docs-checked.json";

const USAGE = "usage: node scripts/docs-drift.js [--checked [<rev>]]";

const root = new URL("../", import.meta.url);

/**
 * Runs git in `cwd` and returns its output without the trailing newline.
 * @param {string[]} args
 * @param {string | URL} cwd
 */
const git = (args, cwd) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trimEnd();

/**
 * Why `rev` cannot be the checked commit in the clone at `cwd`, or null when it can.
 * @param {string} rev
 * @param {string | URL} cwd
 */
export function unusable(rev, cwd) {
    const shallow = git(["rev-parse", "--is-shallow-repository"], cwd) === "true" ? " (a shallow clone: fetch the full history)" : "";
    try {
        git(["cat-file", "-e", `${rev}^{commit}`], cwd);
    } catch {
        return `commit ${rev} is not in this clone${shallow}`;
    }
    try {
        git(["merge-base", "--is-ancestor", rev, "HEAD"], cwd);
    } catch {
        return `commit ${rev} is not an ancestor of HEAD${shallow}`;
    }
    return null;
}

/**
 * The commits after `checked` up to `head` that changed a `watch` path, oldest first, each with
 * whether it also changed a `covers` path.
 * @param {{ checked: string, watch: string[], covers: string[] }} marker
 * @param {string | URL} cwd
 * @param {string} [head]  the last commit to look at
 * @returns {{ sha: string, date: string, subject: string, covered: boolean }[]}
 */
export function driftOf({ checked, watch, covers }, cwd, head = "HEAD") {
    const covered = new Set(commitsOf(checked, head, covers, cwd).map(({ sha }) => sha));
    return commitsOf(checked, head, watch, cwd).map((c) => ({ ...c, covered: covered.has(c.sha) }));
}

/**
 * The last commit after `checked` up to `head` that changed a `covers` path, or null: clips recorded
 * again change no watched path and are not in driftOf().
 * @param {{ checked: string, covers: string[] }} marker
 * @param {string | URL} cwd
 * @param {string} [head]
 */
export const lastChangeOf = ({ checked, covers }, cwd, head = "HEAD") => commitsOf(checked, head, covers, cwd).at(-1) ?? null;

/**
 * The commits after `from` up to `to` that changed one of `paths`, oldest first.
 * @param {string} from
 * @param {string} to
 * @param {string[]} paths  git pathspecs
 * @param {string | URL} cwd
 * @returns {{ sha: string, date: string, subject: string }[]}
 */
function commitsOf(from, to, paths, cwd) {
    return git(["log", "--reverse", "--format=%H%x09%cs%x09%s", `${from}..${to}`, "--", ...paths], cwd)
        .split("\n").filter(Boolean).map((line) => {
            const [sha, date, ...subject] = line.split("\t");
            return { sha, date, subject: subject.join("\t") };
        });
}

/**
 * The report, as lines.
 * @param {{ checked: string, how: string }} marker
 * @param {ReturnType<typeof driftOf>} commits
 * @param {ReturnType<typeof lastChangeOf>} [last]  the last change to the clips themselves
 */
export function report({ checked, how }, commits, last = null) {
    const short = checked.slice(0, 8);
    if (commits.length === 0) return [`clips: no watched path changed since ${short}.`];
    const touched = commits.filter((c) => c.covered).length;
    return [
        `clips: ${commits.length} commits changed a watched path since ${short}; ${touched} of them (+) also changed the clips.`,
        ...commits.map((c) => `  ${c.covered ? "+" : " "} ${c.sha.slice(0, 8)} ${c.date} ${c.subject}`),
        ...(last ? [`  Last change to the clips: ${last.sha.slice(0, 8)} ${last.date} ${last.subject}`] : []),
        `  To check: ${how}. Then: node scripts/docs-drift.js --checked`,
    ];
}

/**
 * Reads the check from the marker file.
 * @param {string | URL} cwd
 * @returns {{ checked: string, watch: string[], covers: string[], how: string }}
 */
export const readMarker = (cwd) => JSON.parse(readFileSync(new URL(MARKER, cwd), "utf8"));

/**
 * The commit a check is recorded at: `rev`, or the merge base of HEAD and origin/main.
 * @param {string | undefined} rev
 * @param {string | URL} cwd
 */
function checkedCommit(rev, cwd) {
    try {
        return git(["rev-parse", "--verify", `${rev ?? git(["merge-base", "HEAD", "origin/main"], cwd)}^{commit}`], cwd);
    } catch {
        throw new Error(rev ? `docs-drift: ${rev} is no commit` : "docs-drift: no merge base of HEAD and origin/main: name the commit, --checked <rev>");
    }
}

/**
 * Records a check at `rev` in the marker file.
 * @param {string | undefined} rev
 * @param {string | URL} cwd
 */
export function recordCheck(rev, cwd) {
    const marker = readMarker(cwd);
    const sha = checkedCommit(rev, cwd);
    const why = unusable(sha, cwd);
    if (why) throw new Error(`docs-drift: ${why}`);
    writeFileSync(new URL(MARKER, cwd), `${JSON.stringify({ ...marker, checked: sha }, null, 4)}\n`);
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
    if (why) throw new Error(`docs-drift: ${why}`);
    return report(marker, driftOf(marker, cwd), lastChangeOf(marker, cwd));
}

if (isMain(import.meta.url)) {
    try {
        console.log(run(process.argv.slice(2), root).join("\n"));
    } catch (error) {
        console.error(error instanceof Error ? error.message : error);
        process.exitCode = 2;
    }
}
