// scripts/release-wait.js: a release job waits for the commit's green CI run and for its own
// dependencies on npm, so every tag of a round can be pushed at once (RELEASING.md, "3. Tag"). The
// looks are tested with the GitHub API's and npm's answers as data, the loop with a fake clock.
import { test } from "node:test";
import assert from "node:assert/strict";
import { publishedProblems } from "../scripts/check-release.js";
import { ciLook, ciRuns, parseArgs, publishedLook as look, releaseRun, TAG_GRACE_MINUTES, waitFor } from "../scripts/release-wait.js";

const SHA = "abc123";

test("the CI wait ends on a green push run, fails when every run of the commit failed, and waits while one runs", () => {
    assert.deepEqual(ciLook([], SHA), { waiting: `a CI run of ${SHA} to start` });
    assert.deepEqual(ciLook([{ status: "in_progress", conclusion: null }], SHA), { waiting: `the CI run of ${SHA} to finish` });
    // a re-run after a failure: the run is going again
    assert.deepEqual(ciLook([{ status: "queued", conclusion: null }, { status: "completed", conclusion: "failure" }], SHA), { waiting: `the CI run of ${SHA} to finish` });
    assert.deepEqual(ciLook([{ status: "completed", conclusion: "failure" }, { status: "completed", conclusion: "success" }], SHA), { done: true });
    const failed = ciLook([{ status: "completed", conclusion: "cancelled", html_url: "https://example.test/run/1" }], SHA);
    assert.ok("fail" in failed);
    assert.match(failed.fail, /CI did not pass for abc123 \(cancelled, https:\/\/example\.test\/run\/1\): re-run that CI run, then this job/);
});

const files = {
    "package.json": JSON.stringify({ workspaces: ["packages/pivotkit-core", "packages/pivotkit-report", "packages/pivotkit-react"] }),
    "packages/pivotkit-core/package.json": JSON.stringify({ version: "0.6.1" }),
    "packages/pivotkit-report/package.json": JSON.stringify({ version: "0.6.1", dependencies: { "pivotkit-core": "^0.6.1" } }),
    "packages/pivotkit-react/package.json": JSON.stringify({ version: "0.6.1", dependencies: { "pivotkit-core": "^0.6.1", "pivotkit-report": "^0.6.1" } })
};
const read = (file) => files[file];

/** A look as release-wait.js makes it: npm's answers for the package's dependencies, then the look. */
const publishedLook = (name, read, view, tagged, run, minute) => look(publishedProblems(name, read, view), tagged, run, minute);

/** npm as it answers once `live` is published. */
const npmWith = (live) => (name, version) => (live.includes(name) ? { version, error: "" } : { version: "", error: "npm error code E404\nnpm error 404 Not Found" });

const noRun = () => null;

test("the npm wait ends when every own dependency is live, names those it waits for, and asks again when npm cannot tell", () => {
    const always = () => true;
    assert.deepEqual(publishedLook("pivotkit-react", read, npmWith(["pivotkit-core", "pivotkit-report"]), always, noRun, 0), { done: true });
    assert.deepEqual(publishedLook("pivotkit-react", read, npmWith(["pivotkit-core"]), always, noRun, 90), { waiting: "pivotkit-report@0.6.1 (no release run yet) on npm" });
    assert.deepEqual(publishedLook("pivotkit-react", read, npmWith([]), always, noRun, 0), { waiting: "pivotkit-core@0.6.1 (no release run yet), pivotkit-report@0.6.1 (no release run yet) on npm" });
    const offline = publishedLook("pivotkit-react", read, () => ({ version: "", error: "npm error code ECONNRESET" }), always, noRun, 0);
    assert.ok("waiting" in offline && /npm could not tell whether pivotkit-core 0\.6\.1 is published/.test(offline.waiting));
    // a package without own dependencies has nothing to wait for
    assert.deepEqual(publishedLook("pivotkit-core", read, npmWith([]), always, noRun, 0), { done: true });
});

test("the npm wait names the state of each missing dependency's release run, and a failed run does not end it", () => {
    const runs = {
        "pivotkit-core@0.6.1": { status: "completed", conclusion: "success" },
        "pivotkit-report@0.6.1": { status: "completed", conclusion: "failure", html_url: "https://example.test/run/7" }
    };
    const look = publishedLook("pivotkit-react", read, npmWith([]), () => true, (tag) => runs[tag] ?? null, 30);
    assert.deepEqual(look, { waiting: "pivotkit-core@0.6.1 (staged, waits for approval on npm), pivotkit-report@0.6.1 (its release run ended failure: re-run it, https://example.test/run/7) on npm" });
    runs["pivotkit-report@0.6.1"] = { status: "in_progress", conclusion: null };
    assert.match(publishedLook("pivotkit-react", read, npmWith(["pivotkit-core"]), () => true, (tag) => runs[tag] ?? null, 31).waiting, /^pivotkit-report@0\.6\.1 \(its release run is in progress\) on npm$/);
    // GitHub could not be asked: the log does not claim there is no run
    assert.match(publishedLook("pivotkit-react", read, npmWith(["pivotkit-core"]), () => true, () => undefined, 31).waiting, /^pivotkit-report@0\.6\.1 \(its release run could not be read\) on npm$/);
    // held by a reviewer of the GitHub environment "npm", before npm is asked
    runs["pivotkit-report@0.6.1"] = { status: "waiting", conclusion: null };
    assert.match(publishedLook("pivotkit-react", read, npmWith(["pivotkit-core"]), () => true, (tag) => runs[tag] ?? null, 32).waiting, /waits for a GitHub environment approval/);
});

test("the npm wait fails on a dependency whose tag is still missing after the grace time, not before", () => {
    const tagged = (tag) => tag !== "pivotkit-report@0.6.1";
    const view = npmWith(["pivotkit-core"]);
    assert.deepEqual(publishedLook("pivotkit-react", read, view, tagged, noRun, TAG_GRACE_MINUTES - 1), { waiting: "pivotkit-report@0.6.1 (no release run yet) on npm" });
    assert.deepEqual(publishedLook("pivotkit-react", read, view, tagged, noRun, TAG_GRACE_MINUTES), { fail: 'pivotkit-report@0.6.1 is not tagged: push that tag too (RELEASING.md, "3. Tag")' });
});

test("the arguments name the waits in order and the minutes they share", () => {
    assert.deepEqual(parseArgs(["ci", "published", "pivotkit-react", "--minutes", "330"]), { waits: [{ what: "ci" }, { what: "published", name: "pivotkit-react" }], minutes: 330 });
    assert.deepEqual(parseArgs(["ci"]), { waits: [{ what: "ci" }], minutes: 60 });
    for (const bad of [[], ["published"], ["published", "--minutes", "5"], ["ci", "--minutes"], ["ci", "--minutes", "0"], ["ci", "ci"], ["deploy"]]) {
        assert.equal(parseArgs(bad), null, JSON.stringify(bad));
    }
});

/** A clock the pauses move on. */
function clock() {
    let ms = 0;
    return { now: () => ms, pause: async (wait) => void (ms += wait) };
}

test("waitFor asks every minute, logs each new state once, and gives up after its minutes", async () => {
    const lines = [];
    const looks = [{ waiting: "a" }, { waiting: "a" }, { waiting: "b" }, { done: true }];
    const seen = [];
    const ok = await waitFor((minute) => (seen.push(minute), looks.shift()), { minutes: 10, ...clock(), log: (line) => lines.push(line) });
    assert.deepEqual(ok, { ok: true });
    assert.deepEqual(seen, [0, 1, 2, 3]);
    assert.deepEqual(lines, ["0 min: waiting for a", "2 min: waiting for b"]);

    const failed = await waitFor(() => ({ fail: "CI did not pass" }), { minutes: 10, ...clock(), log: () => {} });
    assert.deepEqual(failed, { ok: false, message: "CI did not pass" });

    let calls = 0;
    const late = await waitFor(() => (calls++, { waiting: "pivotkit-core 0.6.1 on npm" }), { minutes: 3, ...clock(), log: () => {} });
    assert.equal(calls, 4, "a look at minutes 0, 1, 2 and 3");
    assert.deepEqual(late, { ok: false, message: "still waiting for pivotkit-core 0.6.1 on npm after 3 minutes: re-run this job once it is there" });
});

/** A fetch that records what it was asked and answers with `body` and `status`. */
function fakeFetch(body, status = 200) {
    const asked = [];
    const get = async (url, init) => (asked.push({ url, init }), { ok: status < 400, status, json: async () => body });
    return { asked, get };
}

test("the CI runs are those of ci.yml's push runs for the commit, the release run that of the tag; an error answer throws", async () => {
    const ci = fakeFetch({ workflow_runs: [{ status: "completed", conclusion: "success" }] });
    assert.deepEqual(await ciRuns("o/r", SHA, "t0ken", ci.get), [{ status: "completed", conclusion: "success" }]);
    const url = new URL(ci.asked[0].url);
    // a pull request's run of ci.yml has no browser jobs: a release takes a push run of this commit only
    assert.equal(url.origin + url.pathname, "https://api.github.com/repos/o/r/actions/workflows/ci.yml/runs");
    assert.equal(url.searchParams.get("event"), "push");
    assert.equal(url.searchParams.get("head_sha"), SHA);
    assert.equal(ci.asked[0].init.headers.authorization, "Bearer t0ken");

    const release = fakeFetch({ workflow_runs: [] });
    assert.equal(await releaseRun("o/r", "pivotkit-core@0.6.1", "t0ken", release.get), null);
    const asked = new URL(release.asked[0].url);
    assert.equal(asked.pathname, "/repos/o/r/actions/workflows/release.yml/runs");
    assert.equal(asked.searchParams.get("branch"), "pivotkit-core@0.6.1");

    await assert.rejects(ciRuns("o/r", SHA, "t0ken", fakeFetch({}, 403).get), /GitHub answered 403 for repos\/o\/r\/actions\/workflows\/ci\.yml\/runs$/);
});
