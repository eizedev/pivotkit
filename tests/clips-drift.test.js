// scripts/clips-drift.js: which commits since the clips' check it lists, which it marks as touching the
// clips, which it leaves out, when it refuses the checked commit, and its command line. Runs on a
// small repository of its own; the last test checks the repository's own marker file.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { MARKER, driftOf, readMarker, recordCheck, report, run, unusable } from "../scripts/clips-drift.js";
import { tempDir } from "./temp-dir.js";

const dir = tempDir("clips-drift");
const cwd = pathToFileURL(`${dir}/`);
// no signing, hooks or identity from the machine's git configuration
const gitIn = (where, ...args) => execFileSync("git", ["-c", "user.name=test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...args], { cwd: where, encoding: "utf8" }).trim();
const git = (...args) => gitIn(dir, ...args);
const commit = (message, files) => {
    for (const [path, text] of Object.entries(files)) {
        mkdirSync(dirname(join(dir, path)), { recursive: true });
        writeFileSync(join(dir, path), text);
    }
    git("add", "-A");
    git("commit", "-q", "-m", message);
    return git("rev-parse", "HEAD");
};
const marker = (checked) => ({ checked, watch: [":(glob)packages/*/src/**"], covers: ["docs/assets/clips/"] });
const writeMarker = (checked) => writeFileSync(join(dir, MARKER), `${JSON.stringify(marker(checked))}\n`);
/** The commits of driftOf() as [sha, covered] pairs, and the sha of its last change. */
const drift = (checked, head) => {
    const { commits, last } = driftOf(marker(checked), cwd, head);
    return { commits: commits.map(({ sha, covered }) => [sha, covered]), last: last?.sha ?? null };
};

git("init", "-q", "-b", "main");
const base = commit("base", { "packages/a/src/a.js": "1", "docs/assets/clips/a.webm": "a", [MARKER]: `${JSON.stringify(marker(""))}\n` });
const codeOnly = commit("code only", { "packages/a/src/a.js": "2" });
const both = commit("code and clips", { "packages/b/src/b.js": "1", "docs/assets/clips/a.webm": "b" });
commit("tests only", { "packages/a/test/a.test.js": "1" });
const clipsOnly = commit("clips only", { "docs/assets/clips/b.webm": "b" });
// a squash merge that records a check and changes code: its code is still listed
const recordAndCode = commit("record a check and change code", { "packages/a/src/a.js": "3", [MARKER]: "{}\n" });

test("lists the commits that changed a watched path, oldest first, marks those that touched the clips and names the last change to them", () => {
    assert.deepEqual(drift(base), { commits: [[codeOnly, false], [both, true], [recordAndCode, false]], last: clipsOnly });
});

test("stops at the given head", () => {
    assert.deepEqual(drift(base, codeOnly), { commits: [[codeOnly, false]], last: null });
});

test("the report counts the commits that also changed the clips and says how to check them", () => {
    const lines = report(base, driftOf(marker(base), cwd, both));
    assert.match(lines[0], /^clips: 2 commits changed a watched path since \w{8}; 1 of them \(\+\) also changed the clips\.$/);
    assert.match(lines[1], /^ {4}\w{8} \d{4}-\d\d-\d\d code only$/);
    assert.match(lines[2], /^ {2}\+ \w{8} \d{4}-\d\d-\d\d code and clips$/);
    assert.match(lines[3], /^ {2}Last change to the clips: \w{8} \d{4}-\d\d-\d\d code and clips$/);
    assert.match(lines[4], /npm run docs:clips and watch each clip\. Then: node scripts\/clips-drift\.js --checked$/);
    assert.equal(report(base, driftOf(marker(base), cwd, codeOnly)).some((l) => l.includes("Last change")), false);
    assert.deepEqual(report(both, { commits: [], last: null }), [`clips: no watched path changed since ${both.slice(0, 8)}.`]);
});

test("refuses a commit that is not in the clone or not an ancestor of HEAD, also on the command line", () => {
    assert.equal(unusable(base, cwd), null);
    assert.match(unusable("0".repeat(40), cwd), /not in this clone$/);
    git("checkout", "-q", "-b", "side", base);
    const side = commit("side", { "packages/a/src/a.js": "side" });
    git("checkout", "-q", "main");
    assert.match(unusable(side, cwd), /not an ancestor of HEAD: merge origin\/main first$/);
    writeMarker("0".repeat(40));
    assert.throws(() => run([], cwd), /not in this clone/);
    writeMarker(side);
    assert.throws(() => run([], cwd), /not an ancestor of HEAD/);
    assert.throws(() => recordCheck(side, cwd), /not an ancestor of HEAD/);
});

test("takes the marker's checked commit only as a commit id, never as a revision or an option of git", () => {
    for (const checked of ["main", "HEAD~1", "--output=x", `${base}^`, base.toUpperCase(), base.slice(0, 6)]) {
        assert.match(unusable(checked, cwd), /is no commit id/, checked);
        writeMarker(checked);
        assert.throws(() => run([], cwd), /is no commit id/, checked);
    }
    assert.equal(unusable(base.slice(0, 7), cwd), null);
    // git reads a value after --end-of-options as a revision, never as an option that writes a file
    assert.throws(() => driftOf(marker("--output=x"), cwd));
    assert.ok(!existsSync(join(dir, "x")) && !existsSync(join(dir, "x..HEAD")));
});

test("names a shallow clone when the checked commit is not in it", () => {
    const shallow = tempDir("clips-drift-shallow");
    gitIn(shallow, "clone", "-q", "--depth", "1", pathToFileURL(dir).href, ".");
    assert.match(unusable(base, pathToFileURL(`${shallow}/`)), /not in this clone \(a shallow clone: fetch the full history\)$/);
});

test("--checked records the commit and keeps the rest of the marker", () => {
    writeMarker(base);
    assert.equal(recordCheck(codeOnly, cwd), codeOnly);
    assert.deepEqual(readMarker(cwd), marker(codeOnly));
    assert.equal(readFileSync(join(dir, MARKER), "utf8"), `${JSON.stringify(marker(codeOnly), null, 4)}\n`);
});

test("--checked without a commit takes the merge base with origin/main, and says what to do without one", () => {
    writeMarker(base);
    assert.throws(() => recordCheck(undefined, cwd), /no merge base of HEAD and origin\/main: name the commit/);
    git("update-ref", "refs/remotes/origin/main", both);
    assert.equal(recordCheck(undefined, cwd), both);
    assert.throws(() => recordCheck("no-such-rev", cwd), /no-such-rev is no commit/);
});

test("the command line reports, refuses other arguments and options as a commit, and records a check", () => {
    writeMarker(base);
    assert.match(run([], cwd)[0], /^clips: 3 commits changed a watched path/);
    assert.throws(() => run(["clips"], cwd), /^Error: usage:/);
    assert.throws(() => run(["--help"], cwd), /^Error: usage:/);
    assert.throws(() => run(["--checked", codeOnly, "extra"], cwd), /^Error: usage:/);
    assert.throws(() => run(["--checked", "--output=x"], cwd), /^Error: usage:/);
    assert.equal(readMarker(cwd).checked, base);
    assert.deepEqual(run(["--checked", codeOnly], cwd), [`clips: checked at ${codeOnly}.`]);
    assert.equal(readMarker(cwd).checked, codeOnly);
});

test("the script exits 2 with the message on an error", () => {
    const script = new URL("../scripts/clips-drift.js", import.meta.url);
    const result = spawnSync(process.execPath, [fileURLToPath(script), "--help"], { encoding: "utf8" });
    assert.equal(result.status, 2);
    assert.match(result.stderr, /^usage: node scripts\/clips-drift\.js/);
});

test("the repository's marker names a full commit, and each pathspec it watches or covers matches a tracked file", () => {
    const root = new URL("../", import.meta.url);
    const { checked, watch, covers } = readMarker(root);
    assert.match(checked, /^[0-9a-f]{40}$/);
    assert.ok(watch.length && covers.length);
    for (const spec of [...watch, ...covers]) {
        assert.notEqual(gitIn(root, "ls-files", "--", spec), "", spec);
    }
});
