// scripts/release-wait.js: a release job waits for the commit's green CI run and for its own
// dependencies on npm, so every tag of a round can be pushed at once (RELEASING.md, "3. Tag"). The
// looks are tested with the GitHub API's and npm's answers as data, the loop with a fake clock.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ciLook, publishedLook, TAG_GRACE_MINUTES, waitFor } from "../scripts/release-wait.js";

const SHA = "abc123";

test("the CI wait ends on a green push run, fails when every run of the commit failed, and waits while one runs", () => {
    assert.deepEqual(ciLook([], SHA), { waiting: `a CI run of ${SHA} to start` });
    assert.deepEqual(ciLook([{ status: "in_progress", conclusion: null }], SHA), { waiting: `the CI run of ${SHA} to finish` });
    // a re-run after a failure: the run is going again
    assert.deepEqual(ciLook([{ status: "queued", conclusion: null }, { status: "completed", conclusion: "failure" }], SHA), { waiting: `the CI run of ${SHA} to finish` });
    assert.deepEqual(ciLook([{ status: "completed", conclusion: "failure" }, { status: "completed", conclusion: "success" }], SHA), { done: true });
    const failed = ciLook([{ status: "completed", conclusion: "cancelled", html_url: "https://example.test/run/1" }], SHA);
    assert.ok("fail" in failed);
    assert.match(failed.fail, /CI did not pass for abc123 \(cancelled, https:\/\/example\.test\/run\/1\): re-run it, then this job/);
});

const files = {
    "package.json": JSON.stringify({ workspaces: ["packages/pivotkit-core", "packages/pivotkit-report", "packages/pivotkit-react"] }),
    "packages/pivotkit-core/package.json": JSON.stringify({ version: "0.6.1" }),
    "packages/pivotkit-report/package.json": JSON.stringify({ version: "0.6.1", dependencies: { "pivotkit-core": "^0.6.1" } }),
    "packages/pivotkit-react/package.json": JSON.stringify({ version: "0.6.1", dependencies: { "pivotkit-core": "^0.6.1", "pivotkit-report": "^0.6.1" } })
};
const read = (file) => files[file];

/** npm as it answers once `live` is published. */
const npmWith = (live) => (name, version) => (live.includes(name) ? { version, error: "" } : { version: "", error: "npm error code E404\nnpm error 404 Not Found" });

test("the npm wait ends when every own dependency is live, names those it waits for, and asks again when npm cannot tell", () => {
    const always = () => true;
    assert.deepEqual(publishedLook("pivotkit-react", read, npmWith(["pivotkit-core", "pivotkit-report"]), always, 0), { done: true });
    assert.deepEqual(publishedLook("pivotkit-react", read, npmWith(["pivotkit-core"]), always, 90), { waiting: "pivotkit-report 0.6.1 on npm" });
    assert.deepEqual(publishedLook("pivotkit-react", read, npmWith([]), always, 0), { waiting: "pivotkit-core 0.6.1, pivotkit-report 0.6.1 on npm" });
    const offline = publishedLook("pivotkit-react", read, () => ({ version: "", error: "npm error code ECONNRESET" }), always, 0);
    assert.ok("waiting" in offline && /npm could not tell whether pivotkit-core 0\.6\.1 is published/.test(offline.waiting));
    // a package without own dependencies has nothing to wait for
    assert.deepEqual(publishedLook("pivotkit-core", read, npmWith([]), always, 0), { done: true });
});

test("the npm wait fails on a dependency whose tag is still missing after the grace time, not before", () => {
    const tagged = (tag) => tag !== "pivotkit-report@0.6.1";
    const view = npmWith(["pivotkit-core"]);
    assert.deepEqual(publishedLook("pivotkit-react", read, view, tagged, TAG_GRACE_MINUTES - 1), { waiting: "pivotkit-report 0.6.1 on npm" });
    assert.deepEqual(publishedLook("pivotkit-react", read, view, tagged, TAG_GRACE_MINUTES), { fail: 'pivotkit-report@0.6.1 is not tagged: push that tag too (RELEASING.md, "3. Tag")' });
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
