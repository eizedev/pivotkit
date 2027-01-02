// The GitHub workflows (.github/workflows), read as YAML: which jobs run which steps in which order,
// on which events, with which permissions. A check reads the parsed jobs and steps, so a comment, a
// reordered key or another quoting style changes nothing; a shell command inside a step's `run` is
// text, and the checks of commands read it line by line.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { delimiter, join } from "node:path";
import { workspacesToCheck } from "../scripts/check-pack.js";
import { GUARD_NAMES } from "../scripts/growth.js";
import { parse } from "yaml";
import { tempDir } from "./temp-dir.js";
import { commandsOf, stringsOf, workflow, workflowFiles } from "./workflow.js";

const root = new URL("../", import.meta.url);
const OWN = new Set(JSON.parse(readFileSync(new URL("package.json", root), "utf8")).workspaces.map((w) => w.split("/").pop()));

/** A job of a workflow; fails when the workflow has none of that name. */
function jobOf(file, name) {
    const job = workflow(file).jobs?.[name];
    assert.ok(job, `${file} has no job ${name}`);
    return job;
}

/** The index of the first step whose `run` has a command that starts with `command`. */
const stepRunning = (steps, command) => steps.findIndex((step) => commandsOf(step).some((line) => line.startsWith(command)));

/** Every step of every job of every workflow, with its file and job. */
function allSteps() {
    return workflowFiles()
        .flatMap((file) => Object.entries(workflow(file).jobs ?? {}).flatMap(([job, { steps = [] }]) => steps.map((step) => ({ file, job, step }))));
}

// The browser tests run in Playwright's container image: its browsers belong to one Playwright
// version, which must be the version of @playwright/test the tests are run with
test("the Playwright container image matches @playwright/test in package-lock.json", () => {
    const lock = JSON.parse(readFileSync(new URL("package-lock.json", root), "utf8"));
    const locked = lock.packages["node_modules/@playwright/test"].version;
    // every mention in any value: a job's container (as an object or a string), a service, a docker run
    const images = workflowFiles().flatMap((file) => stringsOf(workflow(file)).flatMap((text) => text.match(/mcr\.microsoft\.com\/playwright:\S+/g) ?? []));
    assert.ok(images.length > 0, "no job runs in the Playwright image");
    for (const image of images) {
        const m = /^mcr\.microsoft\.com\/playwright:v([0-9][^-@\s]*)[^@\s]*@sha256:[0-9a-f]{64}$/.exec(image);
        assert.ok(m, `${image}: pin the image by tag and digest`);
        assert.equal(m[1], locked, `a workflow uses the Playwright image v${m[1]}, package-lock.json has @playwright/test ${locked}: raise both together`);
    }
});

const REPOSITORY_CHECKS = 'node scripts/test-run.js node --test "tests/*.test.js"';

// a process killed without its exit event, or a child that makes directories outside the run's id,
// leaves directories that test-run.js does not count: CI compares all pivotkit-* names around the
// tests (#526)
test("CI's test job fails when the tests leave any pivotkit-* directory in the temporary directory", () => {
    const steps = jobOf("ci.yml", "test").steps;
    const save = stepRunning(steps, "node scripts/temp-dirs.js save ");
    const tests = stepRunning(steps, "npm run coverage");
    const repository = stepRunning(steps, REPOSITORY_CHECKS);
    const check = stepRunning(steps, "node scripts/temp-dirs.js check ");
    assert.ok(save !== -1 && save < repository, "the names are saved before the repository checks");
    assert.ok(repository < tests, "the repository checks run before coverage");
    assert.ok(tests < check, "the names are compared after coverage");
});

// one step per growth guard, so a failing guard names itself in the run's step list
test("CI's test job runs every growth guard in a step of its own", () => {
    const commands = jobOf("ci.yml", "test").steps.map((step) => commandsOf(step));
    for (const name of GUARD_NAMES) {
        assert.ok(commands.some((lines) => lines.length === 1 && lines[0] === `node scripts/growth.js ${name}`), `ci.yml runs no step "node scripts/growth.js ${name}"`);
    }
});

// npm audit signatures checks the registry signatures of what npm ci installed: the step right after
// the install, in CI's test job and in the release's build job, through scripts/audit-signatures.js
// (tried again only when the registry's answer cannot be read)
test("CI's test job and the release build verify the registry signatures right after npm ci", () => {
    for (const [file, name] of [["ci.yml", "test"], ["release.yml", "build"]]) {
        const steps = jobOf(file, name).steps;
        const install = stepRunning(steps, "npm ci --no-audit");
        assert.ok(install !== -1, `${file} ${name}: no npm ci`);
        assert.deepEqual(commandsOf(steps[install + 1]), ["node scripts/audit-signatures.js"], `${file} ${name}: the signature check is the step right after the install`);
    }
});

// the size steps run on the Node release its size check names (zlibNote): that release's bundled
// zlib gives the numbers CI checks against the budgets. The job's Node of that line is the newest
// one, so setup-node installs that release (#1010), then restores the matrix's Node for the tests (#1565)
test("CI builds before the quick checks, measures both sizes on SIZE_NODE and tests on the matrix's Node", async () => {
    const { SIZE_NODE } = await import("../packages/pivotkit-element/build.js");
    const [major] = SIZE_NODE.split(".");
    const { steps, strategy } = jobOf("ci.yml", "test");
    const setupBefore = (at) => steps.slice(0, at).findLast((s) => s.uses?.startsWith("actions/setup-node@"));
    const build = stepRunning(steps, "npm run build -w pivotkit-react");
    const repository = stepRunning(steps, REPOSITORY_CHECKS);
    assert.ok(build !== -1, "the playground's text tests import pivotkit-react/labels from dist/");
    assert.equal(steps[build].if, undefined, "every Node needs the build");
    assert.ok(strategy.matrix.node.includes(major), `the test job's Node matrix has no ${major}`);
    const condition = `matrix.node == '${major}'`;
    for (const command of ["npm run size -w pivotkit-element", "npm run size -w pivotkit-xlsx"]) {
        const at = stepRunning(steps, command);
        assert.ok(build < at && at < repository, `${command} runs between the build and the repository checks`);
        assert.deepEqual(commandsOf(steps[at]), [command]);
        assert.equal(steps[at].if, condition);
        assert.equal(setupBefore(at)?.with?.["node-version"], SIZE_NODE, command);
        assert.equal(setupBefore(at).if, condition);
    }
    const restored = setupBefore(repository);
    assert.equal(restored?.with?.["node-version"], "${{ matrix.node }}");
    assert.equal(restored.if, condition);
    assert.equal(setupBefore(stepRunning(steps, "npm run coverage")), restored);
});

// a value that starts with "-" is read as an option: node -e ends the step with "bad option" (#660),
// and grep takes it for flags, so a check that the token is not on the log never fails. A workflow
// hands values to an inline node script through the environment and puts "--" or -e before a grep
// pattern taken from a variable. These are checks of the command lines; a script over several lines
// is not covered
test("no workflow passes a value that may start with \"-\" where a command reads options", () => {
    for (const { file, job, step } of allSteps()) {
        for (const line of commandsOf(step)) {
            const where = `${file} ${job} "${step.name ?? step.uses}"`;
            if (/\bnode (-e|-p|--eval|--print)\b/.test(line)) assert.doesNotMatch(line, /process\.argv/, `${where} reads process.argv in an inline node script`);
            const grep = /\bgrep((?:\s+-[A-Za-z]+)*)\s+"\$/.exec(line);
            if (grep) assert.match(grep[1], /-[A-Za-z]*e$/, `${where} gives grep a pattern from a variable without -- or -e`);
        }
    }
});

// the file handling of pivotkit-node (junctions, drive letters, device names), pivotkit-cli and the whole of
// pivotkit-server (workers, output directory, download markers, listen, state, sign-in, secret
// files) are tested on Windows and macOS too, not only on Linux
test("CI runs pivotkit-node's, pivotkit-cli's and pivotkit-server's tests on Windows and macOS", () => {
    const job = jobOf("ci.yml", "platforms");
    assert.equal(job["runs-on"], "${{ matrix.os }}");
    assert.deepEqual(job.strategy.matrix.include.map((target) => target.os).sort(), ["macos-latest", "windows-latest"]);
    const commands = job.steps.flatMap(commandsOf);
    for (const name of ["pivotkit-node", "pivotkit-cli", "pivotkit-server"]) {
        assert.ok(commands.includes(`npm test -w ${name}`), `the platforms job does not run npm test -w ${name}`);
    }
});

test("the release workflow runs check-release for the tagged package before it packs", () => {
    const steps = jobOf("release.yml", "build").steps;
    const check = stepRunning(steps, "node scripts/check-release.js");
    assert.ok(check !== -1, "release.yml does not run scripts/check-release.js");
    assert.ok(check < steps.findIndex((step) => step.id === "pack"), "check-release runs after the pack");
});

// A compromised dev dependency could change the packages during lint and tests (#506). So the
// build job packs and uploads the tarball first. Only the compilers and bundlers run before the
// pack: tsc for every workspace's declarations, and the package's own prepack. The publish job
// stages only a tarball with the integrity the Pack step recorded.
test("the release packs and uploads the tarball before lint and tests, and publish checks its integrity", () => {
    const build = jobOf("release.yml", "build");
    const steps = build.steps;
    const signatures = stepRunning(steps, "node scripts/audit-signatures.js");
    const pack = steps.findIndex((step) => step.name === "Pack");
    const upload = steps.findIndex((step) => String(step.uses).startsWith("actions/upload-artifact@"));
    const checks = stepRunning(steps, "npm run lint");
    assert.ok(signatures !== -1 && pack === signatures + 2, "the pack follows the install, its signature check and one step");
    // the pack step itself runs these commands and no other, word for word on purpose: it makes the
    // tarball that is published, so any change to it needs a review here
    assert.deepEqual(commandsOf(steps[pack]), [
        "set -o pipefail",
        'mkdir -p "$RUNNER_TEMP/pack"',
        'file="$(npm pack --workspace "$PACKAGE" --pack-destination "$RUNNER_TEMP/pack" --json | node scripts/npm-pack.js)"',
        'test -f "$RUNNER_TEMP/pack/$file"',
        'echo "file=$file" >> "$GITHUB_OUTPUT"',
        'echo "integrity=sha512-$(openssl dgst -sha512 -binary "$RUNNER_TEMP/pack/$file" | base64 -w0)" >> "$GITHUB_OUTPUT"'
    ]);
    assert.ok(upload === pack + 1, "the upload follows the pack");
    assert.ok(checks > upload, "lint, types and tests run after the upload");
    // the one step between the signature check and the pack, whatever form another one takes
    // (a run block, a run without a name, an action): only the declarations are built there
    assert.deepEqual(steps.slice(signatures + 1, pack), [{ name: "Types", run: "npm run types --workspaces --if-present" }]);
    // nothing changes how these two run: no env, working-directory, continue-on-error or if
    assert.deepEqual(Object.keys(steps[signatures]).sort(), ["name", "run"]);
    assert.deepEqual(Object.keys(steps[pack]).sort(), ["env", "id", "name", "run"]);
    assert.deepEqual(steps[pack].env, { PACKAGE: "${{ steps.package.outputs.name }}" });
    assert.equal(steps[pack].id, "pack");
    assert.equal(build.outputs.integrity, "${{ steps.pack.outputs.integrity }}");
    const publish = jobOf("release.yml", "publish").steps;
    const compare = publish.findIndex((step) => commandsOf(step).some((line) => line.startsWith('test "$actual" = "$INTEGRITY"')));
    assert.ok(compare !== -1, "the publish job compares the tarball's integrity with the recorded one");
    assert.equal(publish[compare].env.INTEGRITY, "${{ needs.build.outputs.integrity }}");
    assert.ok(compare < stepRunning(publish, "npm stage publish"), "it compares before it stages");
});

test("every package of this repository is checked, packed and released", () => {
    const pkg = JSON.parse(readFileSync(new URL("package.json", root), "utf8"));
    const release = workflow("release.yml");
    // the case of the tag check: "pivotkit-core|pivotkit-react|...) ;;"
    const tagCheck = release.jobs.build.steps.flatMap(commandsOf).map((line) => /^((?:pivotkit-[a-z]+\|?)+)\) ;;$/.exec(line)?.[1]).find(Boolean);
    const accepted = tagCheck?.split("|") ?? [];
    // pack:check names no workspace: check-pack.js then checks every one of the root package.json
    assert.equal(pkg.scripts["pack:check"], "node scripts/check-pack.js");
    assert.deepEqual(workspacesToCheck([]), [...OWN]);
    for (const name of OWN) {
        assert.ok(release.on.push.tags.includes(`${name}@*`), `release.yml has no tag pattern for ${name}`);
        assert.ok(accepted.includes(name), `release.yml does not accept a ${name} tag`);
    }
    // the docs site may be published by hand from a release tag of any package
    const docs = workflow("docs.yml").jobs.build.steps.flatMap(commandsOf).join("\n");
    const tagPattern = new RegExp(/\^pivotkit-\([a-z|]+\)@[^\s"]+/.exec(docs)?.[0].replace(/\\\\/g, "\\") ?? "^$");
    for (const name of OWN) assert.ok(tagPattern.test(`${name}@1.2.3`), `docs.yml does not accept the tag ${name}@1.2.3`);
});

// The browser tests run as one job per engine, shard and React version, each well inside
// its timeout: the jobs chromium and others together cover every Playwright project on React 18 and 19,
// every shard of a project, and each job runs its own project and shard only. Playwright gives each shard
// the same number of tests; PWTEST_SHARD_WEIGHTS gives each engine's shards other shares (#672), from one
// map keyed by the engine. One weight per shard: another count makes Playwright throw. Each weight above
// zero, or a shard runs nothing. Both jobs share one container and one list of steps (YAML anchors)
test("the browser jobs cover every engine and every shard on React 18 and 19", async () => {
    const { default: config } = await import("../playwright.config.js");
    const projects = config.projects.map((project) => project.name);
    assert.deepEqual(projects, ["chromium", "firefox", "webkit"]);
    const chromium = jobOf("browser.yml", "chromium");
    const others = jobOf("browser.yml", "others");
    assert.deepEqual(others.steps, chromium.steps, "both jobs run the same steps");
    assert.deepEqual(others.container, chromium.container, "both jobs run in the same image");
    for (const job of [chromium, others]) assert.deepEqual(job.strategy.matrix.react, ["18", "19"]);
    assert.ok(chromium.strategy.matrix.target.every((t) => t.browser === "chromium"), "the chromium job runs Chromium only");
    assert.ok(others.strategy.matrix.target.every((t) => t.browser !== "chromium"), "Chromium runs once, in the chromium job");
    const targets = [...chromium.strategy.matrix.target, ...others.strategy.matrix.target];
    for (const browser of projects) {
        const shards = targets.filter((t) => t.browser === browser);
        assert.ok(shards.length > 0, `${browser} has no job`);
        assert.deepEqual(shards.map((t) => t.shard), Array.from({ length: shards[0].of }, (_, i) => i + 1), `${browser}: every shard once`);
        assert.ok(shards.every((t) => t.of === shards.length), `${browser}: shards of one size`);
    }
    const step = chromium.steps[stepRunning(chromium.steps, "node scripts/test-run.js npx playwright test")];
    assert.ok(step, "the browser job runs no Playwright tests");
    assert.deepEqual(commandsOf(step), ["node scripts/test-run.js npx playwright test --project=${{ matrix.target.browser }} --shard=${{ matrix.target.shard }}/${{ matrix.target.of }}"]);
    const weighted = /^\$\{\{ fromJSON\('(\{.*\})'\)\[matrix\.target\.browser\] \}\}$/.exec(step.env?.PWTEST_SHARD_WEIGHTS ?? "");
    assert.ok(weighted, "the test step gives each engine's shards their weights");
    const byEngine = JSON.parse(weighted[1]);
    assert.deepEqual(Object.keys(byEngine).sort(), projects, "weights for every engine and no other");
    for (const browser of projects) {
        assert.match(byEngine[browser], /^\d+(:\d+)*$/, `${browser}: weights as Playwright reads them`);
        const weights = byEngine[browser].split(":").map(Number);
        assert.equal(weights.length, targets.filter((t) => t.browser === browser).length, `${browser}: one weight per shard`);
        assert.ok(weights.every((w) => w > 0), `${browser}: no shard without tests`);
    }
    // Both jobs share these steps. A slow container start must leave the tests their own limit.
    assert.equal(step["timeout-minutes"], 18, "each Playwright shard has its own 18 minutes");
    for (const job of [chromium, others]) {
        const minutes = job["timeout-minutes"];
        assert.equal(minutes, 33, "the job allows another 15 minutes for the container, build and uploads");
    }
});

// The browser matrix (browser.yml) is most of CI's runner time (#820, #1380). ci.yml calls it: on a push
// to main the whole matrix, without waiting for the test job, unless only ignored paths changed since the
// last green run, so the green ci.yml run that release.yml and image.yml need stands for
// every browser test; on a pull request after the test job, Chromium only unless the label full-browser
// asks for all, and not when the pull request changes only paths the browser jobs never read
const BROWSER_IGNORED = "^(docs/|examples/angular/)|\\.md$";

test("the browser tests: main runs every engine at once, a pull request Chromium after the unit tests; neither for only docs, Markdown or the Angular example", () => {
    const browser = workflow("browser.yml");
    assert.deepEqual(Object.keys(browser.on), ["workflow_call"], "only ci.yml starts the browser tests, so a pull request's run waits for its test job");
    assert.equal(browser.on.workflow_call.inputs.full.default, true, "a call without inputs runs every engine");
    assert.equal(jobOf("browser.yml", "chromium").if, undefined, "Chromium runs on every call");
    assert.equal(jobOf("browser.yml", "others").if, "inputs.full");
    assert.notEqual(browser.concurrency.group, workflow("ci.yml").concurrency.group, "one concurrency group for both workflows: one run cancels the other");
    const ci = workflow("ci.yml");
    assert.ok("push" in ci.on && "pull_request" in ci.on, "ci.yml runs on push and pull_request");
    assert.ok(ci.on.push.branches?.includes("main"), "ci.yml does not run on a push to main, so main's browser jobs never run");
    assert.equal(ci.on.pull_request?.paths ?? ci.on.pull_request?.["paths-ignore"], undefined, "ci.yml runs on every pull request");
    assert.deepEqual(jobOf("ci.yml", "browser"), {
        needs: "changes",
        if: "github.event_name == 'push' && needs.changes.outputs.browser != 'false'",
        uses: "./.github/workflows/browser.yml"
    }, "main runs the whole matrix and waits only for the changes job");
    assert.deepEqual(jobOf("ci.yml", "browser-pr"), {
        name: "browser",
        needs: ["test", "changes"],
        if: "github.event_name == 'pull_request' && needs.changes.outputs.browser == 'true'",
        uses: "./.github/workflows/browser.yml",
        with: { full: "${{ needs.changes.outputs.full == 'true' }}" }
    });
    const changes = jobOf("ci.yml", "changes");
    assert.equal(changes.needs, "gate");
    assert.equal(changes.if, undefined, "a push to main asks it too");
    assert.deepEqual(changes.permissions, { actions: "read", contents: "read", "pull-requests": "read" });
    assert.equal(changes.steps.length, 1);
    assert.equal(changes.steps[0].env.IGNORED, BROWSER_IGNORED);
    const { id } = changes.steps[0];
    assert.deepEqual(changes.outputs, { browser: `\${{ steps.${id}.outputs.browser }}`, full: `\${{ steps.${id}.outputs.full }}` });
    const run = changes.steps[0].run;
    assert.match(run, /previous_filename/, "a renamed file counts with its old name too");
    assert.match(run, /pulls\/\$PR"? --jq '\.labels\[\]\.name'/, "the label is read when the job runs, so a re-run sees it");
    // a pull request's run of ci.yml has no full browser matrix: a release and the image take a push
    // run only. Both wait for it through scripts/release-wait.js, whose test checks that only a green run counts
    for (const [file, job] of [["release.yml", "build"], ["image.yml", "publish"]]) {
        const waits = jobOf(file, job).steps.flatMap(commandsOf).filter((line) => /^node scripts\/release-wait\.js ci\b/.test(line));
        assert.equal(waits.length, 1, `${file}: one wait for the CI run of the tagged commit`);
    }
    // each job's waits fit its timeout with the time its own work takes (work: its timeout before it
    // waited), and the timeout fits the six hours a GitHub-hosted job may run
    for (const [file, job, work] of [["release.yml", "build", 20], ["image.yml", "publish", 45]]) {
        const { "timeout-minutes": timeout, steps } = jobOf(file, job);
        const minutes = steps.flatMap(commandsOf).filter((line) => line.startsWith("node scripts/release-wait.js ")).map((line) => Number(/--minutes (\d+)/.exec(line)?.[1]));
        assert.ok(minutes.length === 1 && minutes[0] > 0, `${file}: one release-wait.js call with --minutes`);
        assert.ok(minutes[0] + work <= timeout && timeout <= 360, `${file} ${job}: waits ${minutes[0]} + work ${work} minutes, timeout ${timeout}`);
    }
    // which runs count is tested in tests/release-wait.test.js
    // a push run of ci.yml is never cancelled, running or waiting: its group is its own commit, so a
    // merge pushed while a release waits for the tagged commit's run cannot end that run
    assert.deepEqual(ci.concurrency, { group: "ci-${{ github.event_name == 'push' && github.sha || github.ref }}", "cancel-in-progress": "${{ github.event_name == 'pull_request' }}" });
    // the same for its browser jobs (browser.yml, called by ci.yml, so its event is ci.yml's): a second
    // merge to main does not cancel the first merge's browser run (#1435)
    assert.deepEqual(workflow("browser.yml").concurrency, { group: "browser-${{ github.event_name == 'push' && github.sha || github.ref }}", "cancel-in-progress": "${{ github.event_name == 'pull_request' }}" });
});

// A Dependabot pull request takes no runner before a maintainer read the update and added the label
// run-ci. Only that label event starts the jobs, so a commit pushed later waits for the label again.
// Any other label event of a pull request runs everything too: its skipped jobs would replace the
// results of the run before. browser-done, a required check, fails while the jobs are skipped
test("a Dependabot pull request runs CI only when the label run-ci is added", () => {
    const condition = "github.event.pull_request.user.login != 'dependabot[bot]' || (github.event.action == 'labeled' && github.event.label.name == 'run-ci')";
    const rule = `github.event_name != 'pull_request' || ${condition}`;
    const files = workflowFiles().filter((file) => "pull_request" in (workflow(file).on ?? {}));
    assert.deepEqual([...files].sort(), ["ci.yml", "docs.yml", "image.yml", "release-pr.yml"], "a workflow that runs on pull requests needs the condition, and a check here");
    for (const file of files)
        assert.deepEqual(workflow(file).on.pull_request.types, ["opened", "synchronize", "reopened", "labeled"], `${file}: GitHub's default events and the label`);
    assert.equal(jobOf("ci.yml", "gate").if, rule);
    assert.equal(jobOf("docs.yml", "build").if, rule);
    assert.equal(jobOf("release-pr.yml", "release-pr").if, rule);
    assert.equal(jobOf("image.yml", "test").if, `github.event_name == 'push' || github.event_name == 'pull_request' && ( ${condition})`);
    const { jobs } = workflow("ci.yml");
    const waits = (name) => name === "gate" || [jobs[name].needs ?? []].flat().some(waits);
    // browser-done has always(), and reads what the others ended with
    assert.deepEqual(Object.keys(jobs).filter((name) => !waits(name)), [], "a job of ci.yml does not wait for gate");
    const always = Object.keys(jobs).filter((name) => /always\(\)|cancelled\(\)|failure\(\)/.test(jobs[name].if ?? ""));
    assert.deepEqual(always, ["browser-done"], "a job of ci.yml runs although gate was skipped");
});

// browser-done is the one browser check main's rules require (#1384): the browser jobs' names change
// with the matrix, and a pull request that skips them would leave a required check on them waiting. It
// runs whatever its needs ended with, since a skipped job counts as passed for a required check, and
// its step decides from their results. Its run is executed here with each case
test("browser-done passes only when the browser tests passed or were not needed", () => {
    const job = jobOf("ci.yml", "browser-done");
    assert.deepEqual(job.needs, ["changes", "browser-pr"]);
    assert.equal(job.if, "always() && github.event_name == 'pull_request'", "a push does not run browser-pr: browser-done would turn main red");
    assert.equal(job.name, undefined, "the check's name is the job's: main's rules name it");
    assert.equal(job.steps.length, 1);
    const [step] = job.steps;
    assert.deepEqual(step.env, {
        CHANGES: "${{ needs.changes.result }}",
        BROWSER: "${{ needs.changes.outputs.browser }}",
        TESTS: "${{ needs.browser-pr.result }}",
    });
    const passes = (CHANGES, BROWSER, TESTS) =>
        spawnSync("bash", ["-e", "-c", step.run], { encoding: "utf8", env: { PATH: process.env.PATH, CHANGES, BROWSER, TESTS } }).status === 0;
    assert.ok(passes("success", "true", "success"), "the browser tests passed");
    assert.ok(passes("success", "false", "skipped"), "only docs, Markdown or the Angular example changed");
    for (const tests of ["failure", "cancelled"]) assert.ok(!passes("success", "true", tests), `browser tests ${tests}`);
    assert.ok(!passes("success", "true", "skipped"), "the browser tests were needed but skipped: the test job failed");
    for (const changes of ["failure", "cancelled", "skipped"]) assert.ok(!passes(changes, "", "skipped"), `changes ${changes}: nobody knows whether the browser tests were needed`);
});

// The changes job's pattern decides which files skip the browser tests: run it on paths it must skip
// and paths it must not, the way grep -E reads it
test("the changes job skips the browser tests only for docs, Markdown and the Angular example", () => {
    const ignored = new RegExp(BROWSER_IGNORED);
    for (const path of ["docs/index.md", "docs/assets/clips/tour.webm", "README.md", "packages/pivotkit-core/README.md", "examples/angular/src/app.ts"])
        assert.ok(ignored.test(path), `${path} skips the browser tests`);
    for (const path of ["packages/pivotkit-react/src/PivotReport.jsx", "examples/playground/src/main.jsx", "package.json", "tests/browser/report.spec.js", ".github/workflows/browser.yml", "scripts/docs.js"])
        assert.ok(!ignored.test(path), `${path} runs the browser tests`);
});

// gh has jq built in; the stand-in below needs the program. CI's Linux runners have it, so it never skips there
const noJq = !process.env.CI && spawnSync("jq", ["--version"]).status !== 0 && "jq is not installed";

// The changes job's step on a push to main, run with a gh that answers from the case. It compares with
// the newest green push run, since the commit before may be untested
test("a push to main skips the browser tests only when nothing else changed since the last green run", { skip: noJq }, () => {
    const [step] = jobOf("ci.yml", "changes").steps;
    const dir = tempDir("changes-job-");
    // gh api <path> ... --jq <filter>: the case's answer through the real jq, or a failure
    writeFileSync(join(dir, "gh"), `#!/bin/sh
printf '%s\\n' "$2" >> "$CALLS"
case "$2" in
  */actions/workflows/ci.yml/runs*) answer=$RUNS ;;
  */compare/green...head) answer=$COMPARE ;;
  *) exit 1 ;;
esac
[ -n "$answer" ] || exit 1
printf '%s' "$answer" | jq -r "$4"
`, { mode: 0o755 });
    let count = 0;
    const decide = (runs, compare) => {
        const output = join(dir, `output-${++count}`);
        const calls = join(dir, `calls-${count}`);
        const env = { PATH: `${dir}:${process.env.PATH}`, PR: "", IGNORED: step.env.IGNORED, GITHUB_REPOSITORY: "o/r", GITHUB_SHA: "head", GITHUB_OUTPUT: output, CALLS: calls,
            RUNS: runs ? JSON.stringify(runs) : "", COMPARE: compare ? JSON.stringify(compare) : "" };
        const done = spawnSync("bash", ["-e", "-c", step.run], { encoding: "utf8", env });
        assert.equal(done.status, 0, done.stderr);
        return { written: readFileSync(output, "utf8"), calls: readFileSync(calls, "utf8") };
    };
    const green = { workflow_runs: [{ head_sha: "green" }] };
    const since = (...files) => ({ status: "ahead", files });
    const text = decide(green, since({ filename: "CODE_OF_CONDUCT.md" }, { filename: "docs/index.md" }));
    assert.equal(text.written, "browser=false\nfull=false\n", "only text since the last green run");
    assert.match(text.calls, /runs\?branch=main&event=push&status=success&per_page=1/, "the newest green push run on main");
    for (const [why, runs, compare] of [
        ["code came in since, with an earlier push", green, since({ filename: "README.md" }, { filename: "packages/pivotkit-core/src/util.js" })],
        ["a file moved out of the code", green, since({ filename: "docs/a.md", previous_filename: "packages/a.js" })],
        ["the list may be cut", green, since(...Array.from({ length: 300 }, (_, i) => ({ filename: `docs/${i}.md` })))],
        ["main was rewritten", green, { status: "diverged", files: [{ filename: "README.md" }] }],
        ["the green commit runs again", green, { status: "identical", files: [] }],
        ["no green run yet", { workflow_runs: [] }, since({ filename: "README.md" })],
        ["the runs cannot be read", null, since({ filename: "README.md" })],
        ["the comparison cannot be read", green, null],
    ])
        assert.equal(decide(runs, compare).written, "browser=true\nfull=false\n", why);
});

// what the browser jobs build, serve and test names no ignored path: a string such as "docs/x.md",
// "../README.md", `${root}docs/`, join(root, "docs") or "examples/angular/..." in their code would
// make a change there untested. It looks for such strings, so a path built another way escapes it.
// Comment lines are skipped; a URL ("https://host/docs/") is not a repository path. A package.json
// names its README and CHANGELOG for npm pack, which ci.yml's test job checks, not the browser jobs
const IGNORED_PATH = /["'`}](?:\.{1,2}\/)*(?:docs\/|examples\/angular\/)|["'`][^"'`\s]*\.md["'`]|\b(?:join|resolve)\((?:[^()]|\([^()]*\))*["'`](?:docs|angular)["'`]\s*[,)]/;

test("the ignored-path pattern takes a bare docs or angular segment only inside a path call", () => {
    for (const line of ['join(root, "docs")', 'join(fileURLToPath(x), "docs")', "resolve(here, 'examples', 'angular', 'src')", 'readFile("docs/index.md")', 'see("../README.md")'])
        assert.ok(IGNORED_PATH.test(line), line);
    for (const line of ['const RESERVED = ["docs", "help"];', 'ids.has("angular")', 'topic === "docs"'])
        assert.ok(!IGNORED_PATH.test(line), line);
});

test("the code of the browser jobs names no path their pull request filter ignores", () => {
    const read = ["playwright.config.js", "tests/browser", "tests/react19", "examples/playground", "packages", "scripts/site-url.js"];
    const files = read.flatMap((path) => {
        const url = new URL(path, root);
        if (/\.[a-z]+$/.test(path)) return [path];
        return readdirSync(url, { recursive: true }).map((name) => `${path}/${name.replaceAll("\\", "/")}`);
    }).filter((path) => /\.(c?m?js|jsx|html|json)$/.test(path) && !/(^|\/)package(-lock)?\.json$/.test(path) && !/(^|\/)(node_modules|dist|types|test)\//.test(path) && !/\/data\//.test(path));
    assert.ok(files.length > 100, `only ${files.length} files read`);
    const found = files.flatMap((path) => readFileSync(new URL(path, root), "utf8").split("\n")
        .map((line, i) => ({ line: line.trim(), at: `${path}:${i + 1}` }))
        .filter(({ line }) => !/^(\/\/|\*|\/\*)/.test(line) && IGNORED_PATH.test(line))
        .map(({ at }) => at));
    assert.deepEqual(found, [], "the browser jobs read a path that ci.yml's changes job skips: narrow its IGNORED");
});

// PWTEST_SHARD_WEIGHTS is not in Playwright's docs: an update that drops it would quietly bring back
// shards of equal test counts, so the installed Playwright must still read it
test("the installed Playwright still reads PWTEST_SHARD_WEIGHTS", () => {
    // an internal file of Playwright: a release that moves it fails here, with this message
    const file = "node_modules/playwright/lib/cli/testActions.js";
    let cli;
    try {
        cli = readFileSync(new URL(file, root), "utf8");
    } catch (error) {
        assert.fail(`${file} is gone (${error.code}): after npm ci, find where Playwright reads PWTEST_SHARD_WEIGHTS now (#672)`);
    }
    assert.match(cli, /process\.env\.PWTEST_SHARD_WEIGHTS/, "Playwright no longer reads PWTEST_SHARD_WEIGHTS: balance the shards in browser.yml another way (#672)");
});

/**
 * The lines of every value of release.yml, without comments: the steps' `run` and also what an action
 * gets in `with` (a script), so a command cannot hide from the checks below in another key.
 */
const releaseCommands = () => stringsOf(workflow("release.yml")).flatMap((text) => text.split("\n")).map((line) => line.trim()).filter((line) => line && !line.startsWith("#"));

// npm reads "dir/file.tgz" as the GitHub repository <owner>/<repo>; a local tarball needs ./ or /
test("the release workflow publishes the tarball by a path npm reads as a file", () => {
    const publishes = releaseCommands().flatMap((line) => [...line.matchAll(/npm (?:stage )?publish\s+"?([^"\s]+)/g)].map((m) => m[1]));
    assert.ok(publishes.length > 0, "no npm stage publish in release.yml");
    for (const target of publishes) {
        assert.match(target, /^(\.\/|\/)/, `npm publish ${target}: start the path with ./`);
    }
});

// The publish job holds the OIDC token, so the npm it runs is installed from a tarball whose sha512 is
// committed in release.yml, never by a name the registry resolves (#724)
test("the publish job installs npm only from a tarball with the integrity committed in release.yml", () => {
    const steps = jobOf("release.yml", "publish").steps;
    const installs = steps.flatMap((step, index) => commandsOf(step).filter((line) => /\bnpm\s+(install|i|add)\b/.test(line)).map((line) => ({ step, index, line })));
    assert.equal(installs.length, 1, `the publish job installs with npm in ${installs.length} places, not one: ${JSON.stringify(installs.map(({ line }) => line))}`);
    const [{ step, index, line }] = installs;
    assert.equal(line, 'npm install --global "$file" --offline --ignore-scripts --no-audit --no-fund', "npm is installed from the checked file, offline and without scripts");
    assert.ok(index < stepRunning(steps, "npm stage publish"), "npm is installed before it stages");
    assert.match(step.env?.NPM_VERSION ?? "", /^\d+\.\d+\.\d+$/, "the step pins NPM_VERSION exactly");
    // staged publishing needs npm 11.15.0 or later (npm's documentation, "Staged publishing")
    const [major, minor] = step.env.NPM_VERSION.split(".").map(Number);
    assert.ok(major > 11 || (major === 11 && minor >= 15), `npm ${step.env.NPM_VERSION} cannot stage: it needs 11.15.0 or later`);
    assert.match(step.env?.NPM_INTEGRITY ?? "", /^sha512-[A-Za-z0-9+/]{86}==$/, "the step commits NPM_INTEGRITY, npm's dist.integrity");
    // these commands and no other, in this order: download, compare (fail closed), install, version check
    assert.deepEqual(commandsOf(step), [
        'file="$RUNNER_TEMP/npm-$NPM_VERSION.tgz"',
        'curl --fail --silent --show-error --location --proto "=https" --output "$file" "https://registry.npmjs.org/npm/-/npm-$NPM_VERSION.tgz"',
        'actual="sha512-$(openssl dgst -sha512 -binary "$file" | base64 -w0)"',
        'test "$actual" = "$NPM_INTEGRITY" || { echo "npm $NPM_VERSION tarball has $actual, release.yml expects $NPM_INTEGRITY"; exit 1; }',
        line,
        'test "$(npm --version)" = "$NPM_VERSION" || { echo "npm $(npm --version) is installed, not $NPM_VERSION"; exit 1; }'
    ]);
    assert.deepEqual(Object.keys(step).sort(), ["env", "name", "run"], "nothing changes how the step runs: no if, continue-on-error or working-directory");
});

// The check above holds only while nothing else in the job decides which npm runs or what it fetches:
// an allowlist of the package manager calls, the actions and the settings of the publish job (#724)
test("the publish job runs no package manager call, action or setting beyond its allowlist", () => {
    const release = workflow("release.yml");
    const job = jobOf("release.yml", "publish");
    const allowed = new Set([
        'npm install --global "$file" --offline --ignore-scripts --no-audit --no-fund',
        'test "$(npm --version)" = "$NPM_VERSION" || { echo "npm $(npm --version) is installed, not $NPM_VERSION"; exit 1; }',
        // names npm only in its message
        'test "$actual" = "$NPM_INTEGRITY" || { echo "npm $NPM_VERSION tarball has $actual, release.yml expects $NPM_INTEGRITY"; exit 1; }',
        'npm stage publish "./pack/$TARBALL" --provenance --access public --ignore-scripts 2>&1 | tee stage.log'
    ]);
    // an echo line that runs nothing (no command substitution, no unescaped backtick) only writes text
    // the name as a command, also as a path (/usr/bin/npm), not inside a word or a file name (npm-11.21.1.tgz)
    const call = /(^|[^\w.-])(npm|npx|corepack|pnpm|yarn)(?=\s|$|[;)|&])/;
    const textOnly = (line) => /^echo\s/.test(line) && !line.includes("$(") && !/(^|[^\\])`/.test(line);
    for (const step of job.steps) {
        for (const line of commandsOf(step)) {
            if (call.test(line) && !textOnly(line)) assert.ok(allowed.has(line), `the publish job runs a package manager outside the allowlist: ${line}`);
        }
    }
    // a later step's PATH or environment would decide which npm runs
    assert.deepEqual(stringsOf(job).filter((text) => /GITHUB_(PATH|ENV)\b/.test(text)), [], "the publish job writes to GITHUB_PATH or GITHUB_ENV");
    // only these actions, and setup-node with these inputs alone (no cache, no other registry)
    assert.deepEqual(job.steps.filter((step) => step.uses).map((step) => step.uses.split("@")[0]), ["actions/download-artifact", "actions/setup-node"], "the publish job uses other actions");
    const setupNode = job.steps.find((step) => String(step.uses).startsWith("actions/setup-node@"));
    assert.deepEqual(setupNode.with, { "node-version": "24", "registry-url": "https://registry.npmjs.org" }, "setup-node takes other inputs in the publish job");
    // nothing changes the shell, the directory or the environment npm runs in
    assert.equal(release.env, undefined, "release.yml sets env for every job");
    assert.equal(release.defaults, undefined, "release.yml sets defaults for every job");
    assert.equal(job.env, undefined, "the publish job sets env");
    assert.equal(job.defaults, undefined, "the publish job sets defaults");
    assert.equal(job.container, undefined, "the publish job runs in a container");
    const envNames = new Set(["TAG", "TARBALL", "INTEGRITY", "NPM_VERSION", "NPM_INTEGRITY"]);
    for (const step of job.steps) {
        const where = `publish "${step.name ?? step.uses}"`;
        assert.equal(step.shell, undefined, `${where} sets a shell`);
        assert.equal(step["working-directory"], undefined, `${where} sets a working directory`);
        for (const name of Object.keys(step.env ?? {})) assert.ok(envNames.has(name), `${where} sets env ${name}, which may change how npm runs`);
    }
});

// This workflow can only stage on npm: a plain npm publish
// would fail at release time, after the tag is pushed
test("the release workflow stages on npm and never publishes directly", () => {
    const commands = releaseCommands();
    const stages = commands.filter((line) => /npm stage publish /.test(line));
    assert.ok(stages.length > 0, "release.yml does not run npm stage publish");
    // --provenance asks for the attestation explicitly, so a run that cannot make one fails instead of
    // staging an unattested version; --ignore-scripts keeps lifecycle scripts away from the OIDC token
    for (const line of stages) {
        assert.match(line, /\s--provenance(\s|$)/, `npm stage publish without --provenance: ${line}`);
        assert.match(line, /\s--ignore-scripts(\s|$)/, `npm stage publish without --ignore-scripts: ${line}`);
        assert.match(line, /\s--access public(\s|$)/, `npm stage publish without --access public: ${line}`);
    }
    // no other registry command: a direct publish (any spacing), dist-tag, deprecate, unpublish,
    // version, or npx, which can fetch and run a package while the OIDC token is available
    const others = commands.map((line) => line.replaceAll("npm stage publish", "")).filter((line) => /npm\s+(publish|dist-tag|deprecate|unpublish|version)\b|\bnpx\b/.test(line));
    assert.deepEqual(others, [], "release.yml runs an npm registry command other than npm stage publish");
});

// The OIDC token exists only in the job that runs in the "npm" environment, and only a
// pushed release tag starts the workflow
test("the release workflow holds the OIDC token only behind the npm environment, on tags only", () => {
    const release = workflow("release.yml");
    assert.deepEqual(Object.keys(release.jobs).sort(), ["build", "publish"], "release.yml has other jobs than build and publish");
    assert.equal(release.jobs.publish.environment, "npm", "the publish job does not wait for the npm environment");
    assert.equal(release.jobs.publish.permissions?.["id-token"], "write", "the publish job has no id-token: write");
    assert.equal(release.jobs.build.permissions?.["id-token"], undefined, "the build job runs the dependencies and must not get the OIDC token");
    assert.equal(release.permissions?.["id-token"], undefined, "id-token is granted to every job");
    assert.deepEqual(Object.keys(release.on), ["push"], "release.yml runs on other events than push");
    assert.deepEqual(Object.keys(release.on.push), ["tags"], "release.yml runs on a push of something other than tags");
});

// The waits, token masking and hardening flags belong to the same helper on both runners (#1518).
// tests/image-helpers.test.js runs the helper with a stand-in for Docker.
test("the image test uses the helpers in each step, keeping the different ways of starting the image", () => {
    const steps = jobOf("image.yml", "test").steps;
    const source = ". ./docker/image-test.sh";
    const check = (name, ...calls) => {
        const lines = commandsOf(steps.find((s) => s.name === name));
        let at = lines.indexOf(source);
        assert.ok(at >= 0, `${name} must load ${source}`);
        for (const call of calls) {
            at = lines.findIndex((line, i) => i > at && line.includes(call));
            assert.ok(at >= 0, `${name} is missing or out of order: ${call}`);
        }
    };
    check("First start without any configuration", "run_hardened pk ", "wait_healthy pk", "read_masked token show_admin pk", "docker restart pk", "wait_healthy pk", 'run_read_only "$n"', "wait_healthy r1", "wait_healthy r2", "read_masked raced show_admin r1");
    check("What a start refuses", "run_read_only pk-ro-out ", "wait_started pk-ro-out", "docker run -d --name pk-layer pivotkit:test", "wait_started pk-layer");
    check("The viewer page with pivotkit-element's files", "run_hardened pk-viewer ", "before_check 1 viewer_ready", "viewer_ready ||");
    check("The documentation under /docs", "run_read_only pivotkit --network pk-docs", "before_check 1 started pivotkit", '"docs":"served"', "run_read_only pk-named ", "before_check 1 started pk-named", '"docs":"off"');
    check("Run it as an operator would, with tokens of your own", "run_hardened pivotkit ", "before_check 2 healthy pivotkit", "docker logs pivotkit", "healthy pivotkit", "read_masked token cat", "read_masked export_token cat");
    check("The Compose example", 'cd "$work"', "read_masked token docker compose exec -T pivotkit pivotkit-server token show admin");
    check("Without a network", "run_hardened pk-offline --network none", "before_check 1 started pk-offline", "started pk-offline ||", "read_masked token show_admin pk-offline");
    for (const step of steps) {
        for (const line of commandsOf(step)) assert.doesNotMatch(line, /seq 1 30|::add-mask::|--security-opt no-new-privileges/, step.name);
    }
});

// The image reaches ghcr only through the job that waits for a maintainer's approval in the "ghcr"
// environment
test("the image workflow pushes only behind the ghcr environment", () => {
    const image = workflow("image.yml");
    assert.equal(image.jobs.publish.environment, "ghcr", "the publish job does not wait for the ghcr environment");
    for (const [name, job] of Object.entries(image.jobs).filter(([name]) => name !== "publish")) {
        assert.equal(job.permissions?.packages, undefined, `${name} may write packages`);
        assert.equal(job.permissions?.["id-token"], undefined, `${name} gets the OIDC token`);
    }
    assert.equal(image.permissions?.packages, undefined, "packages: write is granted to every job");
});

// latest names the highest pivotkit-server release only (#1487), <major>.<minor> the highest release of
// that minor version: a patch of an older minor version leaves latest where it is, and an older patch
// tagged later leaves <major>.<minor> where it is. The publish job's last step
// runs here in a repository with real tags and a stand-in docker that records what it is asked;
// the base step runs on this repository's Dockerfile, whose runtime base the labels name
test("the image moves <major>.<minor> and latest only for the highest release of each and labels its base", () => {
    const job = jobOf("image.yml", "publish");
    const at = (id) => job.steps.findIndex((s) => s.id === id);
    const meta = job.steps[at("meta")];
    assert.ok(at("base") < at("meta"), "the labels need the base");
    assert.equal(at("moving"), job.steps.length - 1, "the moving tags move last, after the push and the signature");
    assert.ok(commandsOf(job.steps[at("moving") - 1]).some((line) => line.startsWith("cosign sign")), "they move right after the signature");
    assert.equal(meta.with.flavor, "latest=false", "metadata-action would add latest to every release");
    assert.deepEqual(meta.with.tags.trim().split("\n"), ["type=match,pattern=^pivotkit-server@(\\d+\\.\\d+\\.\\d+)$,group=1"], "metadata-action pushes <version> only: it would move <major>.<minor> for every release");
    assert.match(meta.with.labels, /^org\.opencontainers\.image\.base\.name=\$\{\{ steps\.base\.outputs\.name \}\}$/m);
    assert.match(meta.with.labels, /^org\.opencontainers\.image\.base\.digest=\$\{\{ steps\.base\.outputs\.digest \}\}$/m);
    const repo = tempDir("image-latest");
    const git = (...args) => {
        const out = spawnSync("git", ["-c", "user.name=ci", "-c", "user.email=ci@example.com", "-c", "commit.gpgsign=false", "-c", "tag.gpgsign=false", ...args], { cwd: repo, encoding: "utf8" });
        assert.equal(out.status, 0, out.stderr);
    };
    mkdirSync(join(repo, "docker"));
    mkdirSync(join(repo, "bin"));
    // Node looks up bash on this path before the shell starts, also on Windows.
    const path = [join(repo, "bin"), process.env.PATH].join(delimiter);
    copyFileSync(new URL("docker/Dockerfile", root), join(repo, "docker", "Dockerfile"));
    writeFileSync(join(repo, "bin", "docker"), '#!/bin/sh\necho "$@" >> "$DOCKER_LOG"\n', { mode: 0o755 });
    git("init", "--quiet");
    git("add", ".");
    git("commit", "--quiet", "-m", "base");
    git("remote", "add", "origin", repo);
    // the tags in the order of their versions, not of their making
    for (const tag of ["pivotkit-server@0.1.5", "pivotkit-server@0.9.0", "pivotkit-server@0.10.0", "pivotkit-server@0.10.1", "pivotkit-server@0.9.1", "pivotkit-server@0.11.0-rc.1", "pivotkit-mcp@9.0.0"]) git("tag", tag);
    const run = (step, env) => {
        const output = join(repo, "output");
        const log = join(repo, "docker.log");
        writeFileSync(output, "");
        writeFileSync(log, "");
        const out = spawnSync("bash", ["-e", "-c", step.run], { cwd: repo, encoding: "utf8", env: { PATH: path, HOME: repo, GITHUB_OUTPUT: output, DOCKER_LOG: log, IMAGE: "ghcr.io/eizedev/pivotkit", ...env } });
        assert.equal(out.status, 0, out.stderr);
        return { outputs: Object.fromEntries(readFileSync(output, "utf8").trim().split("\n").filter(Boolean).map((line) => line.split(/=(.*)/s).slice(0, 2))), docker: readFileSync(log, "utf8").trim() };
    };
    const moved = (TAG) => run(job.steps[at("moving")], { TAG, DIGEST: "sha256:" + "a".repeat(64) }).docker.split("\n").filter(Boolean).map((line) => line.split(" ")[4]);
    assert.deepEqual(moved("pivotkit-server@0.10.1"), ["ghcr.io/eizedev/pivotkit:0.10", "ghcr.io/eizedev/pivotkit:latest"], "the highest release");
    assert.deepEqual(moved("pivotkit-server@0.9.1"), ["ghcr.io/eizedev/pivotkit:0.9"], "the highest patch of an older minor version");
    assert.deepEqual(moved("pivotkit-server@0.10.0"), [], "a release with a higher patch, tagged later");
    assert.deepEqual(moved("pivotkit-server@0.9.0"), [], "an older patch of an older minor version");
    assert.deepEqual(moved("pivotkit-server@0.1.5"), ["ghcr.io/eizedev/pivotkit:0.1"], "0.1 is its own minor version, not a prefix of 0.10");
    // "not published" only on the registry's answer that the tag has no manifest; any other answer stops the job
    const unpublished = job.steps.find((s) => s.name === "The version is not published yet");
    const inspect = (answer, status) => {
        writeFileSync(join(repo, "bin", "docker"), `#!/bin/sh\necho '${answer}' >&2\nexit ${status}\n`, { mode: 0o755 });
        return spawnSync("bash", ["-e", "-c", unpublished.run], { cwd: repo, encoding: "utf8", env: { PATH: path, IMAGE: "ghcr.io/eizedev/pivotkit", TAG: "pivotkit-server@0.10.2" } }).status;
    };
    assert.equal(inspect("ERROR: ghcr.io/eizedev/pivotkit:0.10.2: not found", 1), 0, "buildx: not found");
    assert.equal(inspect("ERROR: failed to resolve: manifest unknown", 1), 0, "manifest unknown");
    assert.equal(inspect("Name: ghcr.io/eizedev/pivotkit:0.10.2", 0), 1, "the version exists");
    assert.equal(inspect("ERROR: denied: permission_denied: the token was not found", 1), 1, "another failure that says not found");
    assert.equal(inspect("ERROR: dial tcp: lookup ghcr.io: no such host", 1), 1, "the registry did not answer");
    const runtime = /^FROM (\S+)@(sha256:[0-9a-f]{64})$/m.exec(readFileSync(new URL("docker/Dockerfile", root), "utf8").split(/^(?=FROM )/m).pop());
    assert.ok(runtime, "the Dockerfile's last stage names its base by digest");
    assert.deepEqual(run(job.steps[at("base")], {}).outputs, { name: runtime[1], digest: runtime[2] });
});

// The image's vulnerability findings stay with maintainers (SECURITY.md): only the weekly scan of
// main uploads them to code scanning, which shows a pull request's findings to everyone who can read
// it; its issue job writes issues only and runs no code of the repository
test("the image's scan uploads findings only from the weekly run and fails only pull requests", () => {
    const image = workflow("image.yml");
    const scans = Object.entries(image.jobs).flatMap(([name, job]) => (job.steps ?? []).filter((s) => s.uses === "./.github/actions/scan-image").map((step) => ({ name, step })));
    assert.deepEqual([...new Set(scans.map((s) => s.name))].sort(), ["scan", "test"]);
    for (const { name, step } of scans) assert.equal(step.with.upload, name === "scan" ? "true" : "false", `${name} "${step.name}"`);
    assert.equal(scans.find((s) => s.name === "test").step.with.fail, "${{ github.event_name == 'pull_request' }}");
    assert.equal(scans.find((s) => s.name === "test").step["continue-on-error"], "${{ github.event_name != 'pull_request' }}", "a release waits for the scanner");
    assert.equal(image.jobs.scan.if, "(github.event_name == 'schedule' || github.event_name == 'workflow_dispatch') && github.ref == 'refs/heads/main' && vars.IMAGE_RELEASE_ENABLED == 'true'");
    for (const [name, job] of Object.entries(image.jobs)) assert.equal(job.permissions?.["security-events"], name === "scan" ? "write" : undefined, `${name} may write to code scanning`);
    // the action writes the findings to files only, prints their counts, and uploads only when asked
    const action = parse(readFileSync(new URL(".github/actions/scan-image/action.yml", root), "utf8"));
    const scan = action.runs.steps.find((s) => s.id === "scan");
    const grype = commandsOf(scan).find((line) => line.startsWith('"$RUNNER_TEMP/grype/grype"'));
    assert.ok(grype?.includes("--quiet") && grype.includes("--only-fixed"), "grype prints its table, or counts findings without a fix");
    assert.deepEqual([...scan.run.matchAll(/--output "([^"]*)"/g)].map((m) => m[1]), ["json=$RUNNER_TEMP/grype.json", "sarif=$RUNNER_TEMP/grype.sarif"], "the findings go to files only");
    const uploads = action.runs.steps.filter((s) => String(s.uses).startsWith("github/codeql-action/upload-sarif@"));
    assert.deepEqual(uploads.map((s) => s.if), ["inputs.upload == 'true'"]);
    assert.deepEqual(Object.keys(action.outputs).sort(), ["blocking", "counts"]);
    const issue = image.jobs["scan-issue"];
    assert.deepEqual(issue.permissions, { issues: "write" });
    assert.match(issue.if, /github\.ref == 'refs\/heads\/main'/);
    for (const step of issue.steps) {
        assert.equal(step.uses, undefined, "the issue job uses an action");
        assert.doesNotMatch(String(step.run), /\$\{\{/, "an expression in the issue job's run");
    }
});

// The weekly look at the shared standard (shared-standard.yml) reads a file of another repository
test("the comparison with the shared standard may only read", () => {
    const standard = workflow("shared-standard.yml");
    assert.deepEqual(standard.permissions, { contents: "read" });
    assert.deepEqual(Object.keys(standard.jobs), ["compare"]);
    const compare = jobOf("shared-standard.yml", "compare");
    assert.equal(compare.permissions, undefined);
    assert.equal(compare.steps.find((step) => String(step.uses).startsWith("actions/checkout@")).with["persist-credentials"], false);
});

// The docs screenshots (#1201, screenshots.yml): the job that installs the dependencies and runs a
// browser holds no write permission; it reads the open issue, whose list it carries on. The one job that may write, and only issues, runs no code of the
// repository and gets the list only through env. A changed picture opens or updates the issue and never
// fails the run, and no pull request starts it. The job that records the clips only reads and keeps nothing
test("the screenshot comparison writes only issues, from a job that runs no code of the repository", () => {
    const shots = workflow("screenshots.yml");
    assert.deepEqual(Object.keys(shots.on).sort(), ["push", "schedule", "workflow_dispatch"]);
    assert.deepEqual(shots.on.push, { branches: ["main"], paths: ["docs/assets/screenshots/**"] }, "a push runs it only when pictures were committed again");
    assert.deepEqual(shots.permissions, { contents: "read" });
    assert.deepEqual(Object.keys(shots.jobs).sort(), ["clips", "compare", "issue"]);
    const clips = jobOf("screenshots.yml", "clips");
    assert.deepEqual(clips.permissions, { contents: "read" }, "the job that records the clips may only read");
    assert.equal(clips.if, "github.event_name != 'push'", "committed pictures need no clips recorded");
    assert.equal(clips.steps.find((step) => String(step.uses).startsWith("actions/checkout@")).with["persist-credentials"], false);
    assert.ok(stepRunning(clips.steps, "npm run docs:clips") !== -1, "the job records the clips");
    const compare = jobOf("screenshots.yml", "compare");
    assert.deepEqual(compare.permissions, { contents: "read", issues: "read" }, "the job that runs the dependencies may only read");
    const checkout = compare.steps.find((step) => String(step.uses).startsWith("actions/checkout@"));
    assert.equal(checkout.with["persist-credentials"], false);
    assert.equal(checkout.with["fetch-depth"], 0, "without the history the last release tag is not found");
    // only the issue the workflow opened: anyone can open one with the same title
    const open = compare.steps.find((step) => step.id === "open");
    assert.ok(commandsOf(open).some((line) => line.includes("gh issue list --state open --author app/github-actions ")), "the issue is looked up without its author");
    assert.ok(commandsOf(open).some((line) => line.includes('.author.is_bot and .author.login == "app/github-actions"')), "an issue of another author could be taken");
    const plan = stepRunning(compare.steps, 'node scripts/screenshot-changes.js plan "$tag" > "$RUNNER_TEMP/plan.txt"');
    const baselines = stepRunning(compare.steps, 'done < "$RUNNER_TEMP/plan.txt"');
    const comparison = stepRunning(compare.steps, 'node scripts/screenshot-changes.js compare "$TAG" "$RUNNER_TEMP/at" "$RUNNER_TEMP/open-issue.md"');
    assert.ok(plan !== -1 && plan < baselines && baselines < comparison, "the baselines are planned, taken, then compared");
    const issue = jobOf("screenshots.yml", "issue");
    assert.deepEqual(issue.permissions, { issues: "write" });
    assert.equal(issue.needs, "compare");
    assert.equal(issue.if, "github.ref == 'refs/heads/main'", "a run of another branch would write the issue");
    for (const job of [compare, issue, clips]) {
        for (const step of job.steps) assert.doesNotMatch(String(step.run ?? ""), /\$\{\{/, `"${step.name ?? step.uses}" has an expression in its run`);
    }
    for (const step of issue.steps) {
        assert.equal(step.uses, undefined, "the issue job uses an action");
        assert.doesNotMatch(String(step.run), /\b(npm|npx|node|git)\b/, "the issue job runs code of the repository");
    }
});

// The release pull request's checks (#1202, release-pr.yml, scripts/check-release-pr.js) compare the
// merge commit with its first parent: without it they could not see what the pull request releases
test("the release pull request check runs on every pull request, reads only, and has the base to compare with", () => {
    const check = workflow("release-pr.yml");
    assert.deepEqual(Object.keys(check.on), ["pull_request"], "pull_request_target would hold a write token");
    assert.equal(check.on.pull_request?.paths ?? check.on.pull_request?.["paths-ignore"] ?? check.on.pull_request?.branches, undefined, "a release pull request changes the paths it chooses");
    assert.deepEqual(check.permissions, { contents: "read" });
    const job = jobOf("release-pr.yml", "release-pr");
    assert.equal(job.permissions, undefined);
    const checkout = job.steps.find((step) => String(step.uses).startsWith("actions/checkout@"));
    assert.deepEqual(checkout.with, { "persist-credentials": false, "fetch-depth": 2 });
    assert.ok(stepRunning(job.steps, "node scripts/check-release-pr.js") !== -1, "no step runs scripts/check-release-pr.js");
});

// the image's docs stage builds the site with the Zensical, stylesheet and footer of the commit of eizedev/brand
// the public site is built with, so both show the same pages
test("the image's docs stage pins the brand commit docs.yml builds the site with", () => {
    const uses = Object.values(workflow("docs.yml").jobs).flatMap((job) => job.steps ?? []).map((step) => step.uses ?? "");
    const site = uses.map((u) => /^eizedev\/brand\/docs-site@([0-9a-f]{40})$/.exec(u)?.[1]).filter(Boolean);
    assert.equal(site.length, 1, "docs.yml builds the site with eizedev/brand/docs-site once, pinned by commit");
    const dockerfile = readFileSync(new URL("docker/Dockerfile", root), "utf8");
    const docs = dockerfile.split(/^FROM /m).find((stage) => / AS docs$/m.test(stage));
    assert.ok(docs, "the image builds the site in the docs stage");
    const pinned = /^ARG BRAND_COMMIT=([0-9a-f]{40})$/m.exec(docs);
    assert.ok(pinned, "the Dockerfile's docs stage pins BRAND_COMMIT by its full commit");
    // Dependabot raises the docs.yml pin only: the message is the whole change it leaves to do
    const files = ["requirements.txt", "site.css", "image-zoom.js", "partials/copyright.html"];
    const fetched = (file) => `https://raw.githubusercontent.com/eizedev/brand/${site[0]}/docs-site/${file}`;
    assert.equal(
        pinned[1],
        site[0],
        `docs.yml builds the public site from eizedev/brand ${site[0]}, the image's docs stage from ${pinned[1]}. In docker/Dockerfile, set ARG BRAND_COMMIT=${site[0]} and the SHA-256 values of its fetch lines to the output of: ${files.map((file) => `curl -fsSL ${fetched(file)} | sha256sum`).join(", ")}`
    );
    const fetches = /^RUN <<'BRAND'\n([\s\S]*?)^BRAND$/m.exec(docs);
    assert.ok(fetches, "the docs stage checks the downloads before installing Zensical");
    assert.ok(fetches.index < docs.indexOf("pip install"));
    const script = fetches[1];
    assert.ok(script.includes('https://raw.githubusercontent.com/eizedev/brand/${BRAND_COMMIT}/docs-site/$1'));
    assert.match(script, /^set -eu$/m);
    assert.match(script, /curl --fail --retry 2 .* --output "\$1"/);
    assert.ok(script.includes(`printf '%s  %s\\n' "$2" "$1" | sha256sum --check --strict -`));
    assert.deepEqual([...script.matchAll(/^fetch (\S+) [0-9a-f]{64}$/gm)].map((m) => m[1]), files);
});
