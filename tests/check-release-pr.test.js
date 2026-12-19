// The checks of a release pull request (scripts/check-release-pr.js): a small repository before and
// after a release, made right and then wrong in each way RELEASING.md's step 2 can be forgotten.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { releasePrProblems } from "../scripts/check-release-pr.js";

const root = new URL("../", import.meta.url);
const UPGRADING = "docs/getting-started/upgrading.md";

const changelog = (unreleased, ...versions) => `# Changelog\n\n## [Unreleased]\n${unreleased.map((e) => `\n- ${e}`).join("")}\n${versions.map((v) => `\n## [${v}] - 2026-12-01\n\n- old\n`).join("")}`;

/** A repository with core and react, before a release: unreleased entries, the next release's upgrading section. */
const BEFORE = {
    "package.json": JSON.stringify({ workspaces: ["packages/pivotkit-core", "packages/pivotkit-react"] }),
    "packages/pivotkit-core/package.json": JSON.stringify({ version: "0.13.0" }),
    "packages/pivotkit-react/package.json": JSON.stringify({ version: "0.13.1", dependencies: { "pivotkit-core": "^0.13.0" } }),
    "packages/pivotkit-core/CHANGELOG.md": changelog(["`chartPlan`"], "0.13.0", "0.12.0"),
    "packages/pivotkit-react/CHANGELOG.md": changelog(["a menu"], "0.13.1", "0.13.0"),
    [UPGRADING]: "# Upgrading\n\n### In the next release { #next }\n\n### From 0.13.0 to 0.13.1 { #from-0-13-0 }\n\n### From 0.12 to 0.13 { #from-0-12 }\n"
};

/** The minor release 0.14.0 of both, done as RELEASING.md says. */
const RELEASED = {
    ...BEFORE,
    "packages/pivotkit-core/package.json": JSON.stringify({ version: "0.14.0" }),
    "packages/pivotkit-react/package.json": JSON.stringify({ version: "0.14.0", dependencies: { "pivotkit-core": "^0.14.0" } }),
    "packages/pivotkit-core/CHANGELOG.md": changelog([], "0.14.0", "0.13.0", "0.12.0"),
    "packages/pivotkit-react/CHANGELOG.md": changelog([], "0.14.0", "0.13.1", "0.13.0"),
    [UPGRADING]: "# Upgrading\n\n### From 0.13 to 0.14 { #from-0-13 }\n"
};

const reader = (files) => (file) => (Object.hasOwn(files, file) ? files[file] : undefined);
const problems = (after, before = BEFORE) => releasePrProblems(reader(before), reader(after));

test("a pull request that releases nothing passes with unreleased entries and the next release's section", () => {
    assert.deepEqual(problems(BEFORE), []);
});

test("a release pull request done as RELEASING.md says passes; a patch release keeps the minor's sections", () => {
    assert.deepEqual(problems(RELEASED), []);
    const patch = {
        ...BEFORE,
        "packages/pivotkit-react/package.json": JSON.stringify({ version: "0.13.2", dependencies: { "pivotkit-core": "^0.13.0" } }),
        "packages/pivotkit-react/CHANGELOG.md": changelog([], "0.13.2", "0.13.1", "0.13.0"),
        [UPGRADING]: "# Upgrading\n\n### pivotkit-react: from 0.13.1 to 0.13.2 { #from-0-13-1 }\n\n### From 0.13.0 to 0.13.1 { #from-0-13-0 }\n\n### From 0.12 to 0.13 { #from-0-12 }\n"
    };
    // react released alone needs core released: core still has its unreleased entry
    assert.deepEqual(problems(patch), ["pivotkit-react depends on pivotkit-core, whose CHANGELOG has 1 unreleased entry: release pivotkit-core first (RELEASING.md)"]);
    assert.deepEqual(problems({ ...patch, "packages/pivotkit-core/CHANGELOG.md": changelog([], "0.13.0", "0.12.0") }), []);
});

test("a release pull request that forgot a step fails, naming it", () => {
    // the entries not moved
    assert.deepEqual(problems({ ...RELEASED, "packages/pivotkit-react/CHANGELOG.md": changelog(["a menu"], "0.14.0", "0.13.1") }), ["packages/pivotkit-react/CHANGELOG.md: 1 entry left under [Unreleased]: move it under [0.14.0]"]);
    // the version set, the CHANGELOG section not written
    assert.deepEqual(problems({ ...RELEASED, "packages/pivotkit-core/CHANGELOG.md": changelog([], "0.13.0", "0.12.0") }), ['packages/pivotkit-core/CHANGELOG.md: the newest section is 0.13.0, package.json has 0.14.0: write "## [0.14.0] - <date>"']);
    // the upgrading page not renamed
    assert.deepEqual(problems({ ...RELEASED, [UPGRADING]: BEFORE[UPGRADING] }), [
        `${UPGRADING}: rename "In the next release" to "From 0.x to 0.y" (RELEASING.md)`,
        `${UPGRADING}: the newest section "From … to 0.13.1" names no version this pull request releases (0.14.0)`
    ]);
    // renamed to the wrong release
    assert.deepEqual(problems({ ...RELEASED, [UPGRADING]: "### From 0.12 to 0.13 { #from-0-12 }\n" }), [`${UPGRADING}: the newest section "From … to 0.13" names no version this pull request releases (0.14.0)`]);
    // the sections of the minor release before left
    assert.deepEqual(problems({ ...RELEASED, [UPGRADING]: "### From 0.13 to 0.14 { #from-0-13 }\n\n### From 0.13.0 to 0.13.1 { #from-0-13-0 }\n\n### From 0.12 to 0.13 { #from-0-12 }\n" }), [
        `${UPGRADING}: remove the section "From … to 0.13.1" of the minor release before; its breaks stay in the changelogs (RELEASING.md)`,
        `${UPGRADING}: remove the section "From … to 0.13" of the minor release before; its breaks stay in the changelogs (RELEASING.md)`
    ]);
});

test("a minor release of some packages names them and keeps the sections of the others", () => {
    const repo = (server, page) => ({
        "package.json": JSON.stringify({ workspaces: ["packages/pivotkit-react", "packages/pivotkit-server"] }),
        "packages/pivotkit-react/package.json": JSON.stringify({ version: "0.18.1" }),
        "packages/pivotkit-react/CHANGELOG.md": changelog([], "0.18.1", "0.18.0"),
        "packages/pivotkit-server/package.json": JSON.stringify({ version: server }),
        "packages/pivotkit-server/CHANGELOG.md": server === "0.11.2" ? changelog(["the image"], "0.11.2") : changelog([], "0.12.0", "0.11.2"),
        [UPGRADING]: page
    });
    const react = "### From 0.18.0 to 0.18.1 { #from-0-18-0 }\n\n### From 0.17 to 0.18 { #from-0-17 }\n";
    const before = repo("0.11.2", `# Upgrading\n\n### In the next release { #next }\n\n${react}\n### From 0.10 to 0.11 { #from-0-10 }\n`);
    const named = "### pivotkit-server and pivotkit-mcp: from 0.11 to 0.12 { #from-0-11 }\n\n";
    assert.deepEqual(problems(repo("0.12.0", `# Upgrading\n\n${named}${react}`), before), []);
    // the server's minor release before left: named; pivotkit-react's sections are not
    assert.deepEqual(problems(repo("0.12.0", `# Upgrading\n\n${named}${react}\n### From 0.10 to 0.11 { #from-0-10 }\n`), before), [
        `${UPGRADING}: remove the section "From … to 0.11" of the minor release before; its breaks stay in the changelogs (RELEASING.md)`
    ]);
    // without the names, the newest heading fails; naming only one of the two fails too
    const unnamed = `${UPGRADING}: not all packages move: name pivotkit-server 0.12.0 in the heading of the section that leads to it, as "pivotkit-server and pivotkit-mcp: from …" (RELEASING.md)`;
    assert.deepEqual(problems(repo("0.12.0", `# Upgrading\n\n### From 0.11 to 0.12 { #from-0-11 }\n\n${react}`), before), [unnamed]);
    assert.deepEqual(problems(repo("0.12.0", `# Upgrading\n\n### pivotkit-mcp: from 0.11 to 0.12 { #from-0-11 }\n\n${react}`), before), [unnamed]);
    // packages on different version lines: a section each, in either order; pivotkit-core stays
    const core = { "package.json": JSON.stringify({ workspaces: ["packages/pivotkit-core", "packages/pivotkit-react", "packages/pivotkit-server"] }), "packages/pivotkit-core/package.json": JSON.stringify({ version: "0.15.1" }), "packages/pivotkit-core/CHANGELOG.md": changelog([], "0.15.1") };
    const mixed = (page) => ({ ...repo("0.12.0", page), ...core, "packages/pivotkit-react/package.json": JSON.stringify({ version: "0.18.2" }), "packages/pivotkit-react/CHANGELOG.md": changelog([], "0.18.2", "0.18.1") });
    const beforeMixed = { ...before, ...core };
    const reactPatch = "### pivotkit-react: from 0.18.1 to 0.18.2 { #from-0-18-1 }\n\n";
    assert.deepEqual(problems(mixed(`# Upgrading\n\n${named}${reactPatch}${react}`), beforeMixed), []);
    assert.deepEqual(problems(mixed(`# Upgrading\n\n${reactPatch}${named}${react}`), beforeMixed), []);
    assert.deepEqual(problems(mixed(`# Upgrading\n\n${named}${react}`), beforeMixed), [
        `${UPGRADING}: not all packages move: name pivotkit-react 0.18.2 in the heading of the section that leads to it, as "pivotkit-server and pivotkit-mcp: from …" (RELEASING.md)`
    ]);
    // a heading that names its packages belongs to them alone, whatever its version
    assert.deepEqual(problems(repo("0.12.0", `# Upgrading\n\n${named}${react}\n### pivotkit-react: From 0.10 to 0.11 { #from-0-10 }\n`), before), []);
    assert.equal(problems(repo("0.12.0", `# Upgrading\n\n${named}${react}\n### pivotkit-server: from 0.10 to 0.11 { #from-0-10 }\n`), before).length, 1);
});

test("a released section that still links upgrading/#next fails; one under [Unreleased] or an older section passes", () => {
    const next = "- a break ([upgrading](https://pivotkit.eize.dev/getting-started/upgrading/#next))";
    const released = (section, unreleased = "") => `# Changelog\n\n## [Unreleased]\n${unreleased}\n## [0.14.0] - 2026-12-08\n\n${section}\n\n## [0.13.0] - 2026-12-01\n\n${next}\n`;
    assert.deepEqual(problems({ ...RELEASED, "packages/pivotkit-react/CHANGELOG.md": released(next) }), ["packages/pivotkit-react/CHANGELOG.md: [0.14.0] links upgrading/#next once: link the renamed section's anchor instead (RELEASING.md)"]);
    assert.deepEqual(problems({ ...RELEASED, "packages/pivotkit-react/CHANGELOG.md": released(next.replace("#next", "#from-0-13")) }), []);
    // a patch release of react: the link in its released section fails, the same link before any release passes
    const patch = {
        ...BEFORE,
        "packages/pivotkit-core/CHANGELOG.md": changelog([], "0.13.0", "0.12.0"),
        "packages/pivotkit-react/package.json": JSON.stringify({ version: "0.13.2", dependencies: { "pivotkit-core": "^0.13.0" } }),
        "packages/pivotkit-react/CHANGELOG.md": `# Changelog\n\n## [Unreleased]\n\n## [0.13.2] - 2026-12-08\n\n${next}\n${next}\n\n## [0.13.1] - 2026-12-01\n\n- old\n`,
        [UPGRADING]: "# Upgrading\n\n### pivotkit-react: from 0.13.1 to 0.13.2 { #from-0-13-1 }\n\n### From 0.13.0 to 0.13.1 { #from-0-13-0 }\n\n### From 0.12 to 0.13 { #from-0-12 }\n"
    };
    assert.deepEqual(problems(patch), ["packages/pivotkit-react/CHANGELOG.md: [0.13.2] links upgrading/#next 2 times: link the renamed section's anchor instead (RELEASING.md)"]);
    assert.deepEqual(problems({ ...BEFORE, "packages/pivotkit-react/CHANGELOG.md": `# Changelog\n\n## [Unreleased]\n\n${next}\n\n## [0.13.1] - 2026-12-01\n\n- old\n` }), []);
});

test("a new package is not a release; a CHANGELOG behind its version fails on any pull request", () => {
    const added = {
        ...BEFORE,
        "package.json": JSON.stringify({ workspaces: ["packages/pivotkit-core", "packages/pivotkit-react", "packages/pivotkit-new"] }),
        "packages/pivotkit-new/package.json": JSON.stringify({ version: "0.1.0" }),
        "packages/pivotkit-new/CHANGELOG.md": changelog(["first"], "0.1.0")
    };
    assert.deepEqual(problems(added), []);
    assert.equal(problems({ ...added, "packages/pivotkit-new/CHANGELOG.md": changelog(["first"]) }).length, 1);
});

test("this repository's CHANGELOGs end at the versions of its package.json files", () => {
    const read = (file) => readFileSync(new URL(file, root), "utf8");
    assert.deepEqual(releasePrProblems(read, read), []);
});

test("a base package.json that is not JSON, or a missing CHANGELOG, is named, not a stack trace", () => {
    assert.throws(() => problems(RELEASED, { ...BEFORE, "packages/pivotkit-react/package.json": "{ version" }), /^Error: packages\/pivotkit-react\/package\.json \(base\) is not JSON: /);
    const without = { ...RELEASED };
    delete without["packages/pivotkit-core/CHANGELOG.md"];
    assert.deepEqual(problems(without), ["packages/pivotkit-core/CHANGELOG.md is missing: every package has one"]);
});
