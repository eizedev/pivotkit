// Checks of a release pull request (RELEASING.md, "2. Prepare one pull request"), on every pull request
// (.github/workflows/release-pr.yml). A package whose version the pull request moves is released by it.
// Every pull request: the newest dated section of each package's CHANGELOG is its version.
// A pull request that releases packages, also:
// - each released package has no entry left under [Unreleased], and its released section links no
//   `upgrading/#next`: the release renames that section of the upgrading page;
// - no package it needs at run time keeps unreleased entries (check-release.js, which the release's
//   build job runs again at the tag);
// - the upgrading page has no "In the next release" left, its newest "From … to …" section names a
//   version the pull request releases, and a minor release removed the sections of the minor before
//   of each package it moves to a new minor. A heading may name its packages first, as in
//   "pivotkit-server and pivotkit-mcp: from 0.11 to 0.12".
// The versions and ranges in package.json files and the docs are tests/ci.test.js.
//
//   node scripts/check-release-pr.js     # compares HEAD with its first parent, HEAD^1
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { releaseProblems, unreleasedEntries } from "./check-release.js";
import { isMain } from "./is-main.js";

const root = new URL("../", import.meta.url);
const UPGRADING = "docs/getting-started/upgrading.md";

/** @typedef {(file: string) => string | undefined} Read  reads a file relative to the repository root; undefined when it is missing */

const minorOf = (version) => version.split(".").slice(0, 2).join(".");

/**
 * A JSON file, or undefined when it is missing. Throws with the file's name when it is not JSON.
 * @param {Read} read
 * @param {string} file
 * @param {string} side  "base" or "pull request", for the message
 */
function readJson(read, file, side) {
    const text = read(file);
    if (text === undefined) return undefined;
    try {
        return JSON.parse(text);
    } catch (error) {
        throw new Error(`${file} (${side}) is not JSON: ${error.message}`, { cause: error });
    }
}

const workspaces = (read) => readJson(read, "package.json", "pull request").workspaces.map((w) => w.split("/").pop());
const versionOf = (name, read, side) => readJson(read, `packages/${name}/package.json`, side)?.version;

/**
 * The version of the newest dated section of a CHANGELOG, such as "## [0.13.1] - 2026-12-02".
 * @param {string} changelog
 */
const newestSection = (changelog) => /^## \[(\d+\.\d+\.\d+)\] - \d{4}-\d{2}-\d{2}$/m.exec(changelog)?.[1];

/**
 * The lines of a CHANGELOG's section `## [version]`, up to the next section.
 * @param {string} changelog
 * @param {string} version
 */
function sectionOf(changelog, version) {
    const lines = changelog.split("\n");
    const start = lines.findIndex((line) => line.startsWith(`## [${version}]`));
    if (start === -1) return [];
    const rest = lines.slice(start + 1);
    const end = rest.findIndex((line) => /^## /.test(line));
    return end === -1 ? rest : rest.slice(0, end);
}

/**
 * The packages whose version moves from `before` to `after`, with their old and new version. A
 * package that `before` does not have is new, not released.
 * @param {Read} before
 * @param {Read} after
 * @returns {Map<string, { old: string, version: string }>}
 */
function releasedPackages(before, after) {
    const released = new Map();
    for (const name of workspaces(after)) {
        const old = versionOf(name, before, "base");
        if (old === undefined) continue;
        const version = versionOf(name, after, "pull request");
        if (version !== old) released.set(name, { old, version });
    }
    return released;
}

/** A section of the upgrading page, "From 0.13 to 0.14" or, naming its packages, "pivotkit-server and pivotkit-mcp: from 0.13 to 0.14". */
const SECTION = /^### (?:([^\n:]+): )?[Ff]rom \S+ to (\d+\.\d+(?:\.\d+)?)\b/gm;

/** The package names in a section heading's prefix, such as "pivotkit-server and pivotkit-mcp". */
const namedPackages = (prefix) => prefix.match(/pivotkit-[a-z]+/g) ?? [];

/**
 * What the upgrading page lacks for a release of `released`.
 * @param {string} page
 * @param {Map<string, { old: string, version: string }>} released  the released packages, by name, with their old and new version
 * @param {number} packages  how many packages the repository has
 * @returns {string[]}
 */
function upgradingProblems(page, released, packages) {
    const problems = [];
    const versions = [...released.values()].map((r) => r.version);
    if (/^### In the next release\b/m.test(page)) problems.push(`${UPGRADING}: rename "In the next release" to "From 0.x to 0.y" (RELEASING.md)`);
    const sections = [...page.matchAll(SECTION)].map((m) => ({ names: namedPackages(m[1] ?? ""), target: m[2] }));
    const targets = sections.map((s) => s.target);
    const [newest] = targets;
    // "0.13" names the minor release 0.13.0, "0.13.1" a patch release
    const leadsTo = (target, version) => version === (target.split(".").length === 3 ? target : `${target}.0`);
    const names = (target) => versions.some((version) => leadsTo(target, version));
    if (!newest || !names(newest)) {
        problems.push(`${UPGRADING}: the newest section "From … to ${newest ?? "…"}" names no version this pull request releases (${[...new Set(versions)].join(", ")})`);
        return problems;
    }
    // when not all packages move, each released package is named by a section that leads to its new
    // version; packages on different version lines get a section each
    const unnamed = released.size < packages ? [...released].filter(([name, r]) => !sections.some((s) => s.names.includes(name) && leadsTo(s.target, r.version))).map(([name, r]) => `${name} ${r.version}`) : [];
    if (unnamed.length > 0) {
        problems.push(`${UPGRADING}: not all packages move: name ${unnamed.join(", ")} in the heading of the section that leads to it, as "pivotkit-server and pivotkit-mcp: from …" (RELEASING.md)`);
    }
    // the packages that move to a new minor lose the sections of their minor release before;
    // those of packages that stay, such as pivotkit-react's beside a pivotkit-server release, stay.
    // A heading that names packages belongs to them; one without names to every package whose
    // minor release before it leads to.
    const moving = [...released].filter(([, r]) => minorOf(r.old) !== minorOf(r.version));
    const before = (section) => moving.some(([name, r]) => minorOf(r.old) === minorOf(section.target) && (section.names.length === 0 || section.names.includes(name)));
    for (const { target } of sections.filter(before)) {
        problems.push(`${UPGRADING}: remove the section "From … to ${target}" of the minor release before; its breaks stay in the changelogs (RELEASING.md)`);
    }
    return problems;
}

/**
 * What stands against merging a change from `before` to `after` as RELEASING.md's release pull request.
 * @param {Read} before  the base
 * @param {Read} after  the pull request
 * @returns {string[]}
 */
export function releasePrProblems(before, after) {
    const problems = [];
    const missing = new Set();
    for (const name of workspaces(after)) {
        const version = versionOf(name, after, "pull request");
        const changelog = after(`packages/${name}/CHANGELOG.md`);
        if (changelog === undefined) {
            missing.add(name);
            problems.push(`packages/${name}/CHANGELOG.md is missing: every package has one`);
            continue;
        }
        const newest = newestSection(changelog);
        if (newest !== version) problems.push(`packages/${name}/CHANGELOG.md: the newest section is ${newest ?? "missing"}, package.json has ${version}: write "## [${version}] - <date>"`);
    }
    const released = releasedPackages(before, after);
    // a missing CHANGELOG is reported above; check-release.js reads it as one without entries
    const readAfter = (file) => after(file) ?? "";
    for (const name of [...released.keys()].filter((n) => !missing.has(n))) {
        const left = unreleasedEntries(readAfter(`packages/${name}/CHANGELOG.md`)).length;
        const { version } = released.get(name);
        if (left > 0) problems.push(`packages/${name}/CHANGELOG.md: ${left} ${left === 1 ? "entry" : "entries"} left under [Unreleased]: move ${left === 1 ? "it" : "them"} under [${version}]`);
        const next = sectionOf(readAfter(`packages/${name}/CHANGELOG.md`), version).filter((line) => line.includes("upgrading/#next")).length;
        if (next > 0) problems.push(`packages/${name}/CHANGELOG.md: [${version}] links upgrading/#next ${next === 1 ? "once" : `${next} times`}: link the renamed section's anchor instead (RELEASING.md)`);
        problems.push(...releaseProblems(name, readAfter));
    }
    if (released.size > 0) problems.push(...upgradingProblems(readAfter(UPGRADING), released, workspaces(after).length));
    return problems;
}

if (isMain(import.meta.url)) {
    const cwd = fileURLToPath(root);
    const git = (...args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 });
    let base;
    try {
        // the base only in CI, where HEAD is the pull request's merge commit; locally, the commit before
        base = git("rev-parse", "--verify", "HEAD^1").trim();
    } catch {
        // without the base no release can be seen: fail rather than pass unchecked
        console.error("check-release-pr: HEAD has no first parent to compare with; check out with fetch-depth 2");
        process.exit(1);
    }
    const exists = (file) => {
        try {
            git("cat-file", "-e", `${base}:${file}`);
            return true;
        } catch {
            return false;
        }
    };
    const before = (file) => (exists(file) ? git("show", `${base}:${file}`) : undefined);
    const after = (file) => (existsSync(new URL(file, root)) ? readFileSync(new URL(file, root), "utf8") : undefined);
    let problems;
    try {
        problems = releasePrProblems(before, after);
    } catch (error) {
        problems = [`check-release-pr: ${error.message}`];
    }
    for (const p of problems) console.error(p);
    process.exit(problems.length > 0 ? 1 : 0);
}
