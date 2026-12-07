// Checks of a release pull request (RELEASING.md, "2. Prepare one pull request"), on every pull request
// (.github/workflows/release-pr.yml). A package whose version the pull request moves is released by it.
// Every pull request: the newest dated section of each package's CHANGELOG is its version.
// A pull request that releases packages, also:
// - each released package has no entry left under [Unreleased];
// - no package it needs at run time keeps unreleased entries (check-release.js, which the release's
//   build job runs again at the tag);
// - the upgrading page has no "In the next release" left, its newest "From … to …" section names a
//   version the pull request releases, and a minor release removed the sections of the minor before.
// The versions and ranges in package.json files and the docs are tests/ci.test.js.
//
//   node scripts/check-release-pr.js     # compares HEAD with its first parent, HEAD^1
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { releaseProblems, unreleasedEntries } from "./check-release.js";
import { isMain } from "./is-main.js";

const root = new URL("../", import.meta.url);
const UPGRADING = "docs/getting-started/upgrading.md";

/** @typedef {(file: string) => string} Read  reads a file relative to the repository root; throws when it is missing */

const minorOf = (version) => version.split(".").slice(0, 2).join(".");
const workspaces = (read) => JSON.parse(read("package.json")).workspaces.map((w) => w.split("/").pop());
const versionOf = (name, read) => JSON.parse(read(`packages/${name}/package.json`)).version;

/**
 * The version of the newest dated section of a CHANGELOG, such as "## [0.13.1] - 2026-12-02".
 * @param {string} changelog
 */
const newestSection = (changelog) => /^## \[(\d+\.\d+\.\d+)\] - \d{4}-\d{2}-\d{2}$/m.exec(changelog)?.[1];

/**
 * The packages whose version moves from `before` to `after`, with their new version. A package that
 * `before` does not have is new, not released.
 * @param {Read} before
 * @param {Read} after
 * @returns {Map<string, string>}
 */
function releasedPackages(before, after) {
    const released = new Map();
    for (const name of workspaces(after)) {
        let old;
        try {
            old = versionOf(name, before);
        } catch {
            continue;
        }
        const version = versionOf(name, after);
        if (version !== old) released.set(name, version);
    }
    return released;
}

/**
 * What the upgrading page lacks for a release of `versions`.
 * @param {string} page
 * @param {string[]} versions  the new versions of the released packages
 * @returns {string[]}
 */
function upgradingProblems(page, versions) {
    const problems = [];
    if (/^### In the next release\b/m.test(page)) problems.push(`${UPGRADING}: rename "In the next release" to "From 0.x to 0.y" (RELEASING.md)`);
    const targets = [...page.matchAll(/^### From \S+ to (\d+\.\d+(?:\.\d+)?)\b/gm)].map((m) => m[1]);
    const [newest] = targets;
    // "0.13" names the minor release 0.13.0, "0.13.1" a patch release
    const names = (target) => versions.some((version) => version === (target.split(".").length === 3 ? target : `${target}.0`));
    if (!newest || !names(newest)) {
        problems.push(`${UPGRADING}: the newest section "From … to ${newest ?? "…"}" names no version this pull request releases (${[...new Set(versions)].join(", ")})`);
    } else if (newest.split(".").length === 2) {
        for (const target of targets.filter((t) => minorOf(t) !== newest)) {
            problems.push(`${UPGRADING}: remove the section "From … to ${target}" of the minor release before; its breaks stay in the changelogs (RELEASING.md)`);
        }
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
    for (const name of workspaces(after)) {
        const version = versionOf(name, after);
        const newest = newestSection(after(`packages/${name}/CHANGELOG.md`));
        if (newest !== version) problems.push(`packages/${name}/CHANGELOG.md: the newest section is ${newest ?? "missing"}, package.json has ${version}: write "## [${version}] - <date>"`);
    }
    const released = releasedPackages(before, after);
    for (const name of released.keys()) {
        const left = unreleasedEntries(after(`packages/${name}/CHANGELOG.md`)).length;
        if (left > 0) problems.push(`packages/${name}/CHANGELOG.md: ${left} ${left === 1 ? "entry" : "entries"} left under [Unreleased]: move ${left === 1 ? "it" : "them"} under [${released.get(name)}]`);
        problems.push(...releaseProblems(name, after));
    }
    if (released.size > 0) problems.push(...upgradingProblems(after(UPGRADING), [...released.values()]));
    return problems;
}

if (isMain(import.meta.url)) {
    const cwd = fileURLToPath(root);
    const git = (...args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 });
    let base;
    try {
        base = git("rev-parse", "--verify", "HEAD^1").trim();
    } catch {
        // without the base no release can be seen: fail rather than pass unchecked
        console.error("check-release-pr: HEAD has no first parent to compare with; check out with fetch-depth 2");
        process.exit(1);
    }
    const problems = releasePrProblems((file) => git("show", `${base}:${file}`), (file) => readFileSync(new URL(file, root), "utf8"));
    for (const p of problems) console.error(p);
    process.exit(problems.length > 0 ? 1 : 0);
}
