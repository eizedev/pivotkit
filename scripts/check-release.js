// Checks before a package of this repository is released (release.yml, the "build" job): every package
// of this repository it depends on at run time is released as it is in this commit. Its CHANGELOG has
// no entry under [Unreleased]; else the package was built and tested against code that npm does not
// have yet, and would fail at import against the published version (#206). Release that package first.
// With --published, each of them must also be on npm at the version in this repository (network), so
// the publish order of RELEASING.md is kept. release.yml runs it after scripts/release-wait.js, which
// waits for that with the same checks.
//
//   node scripts/check-release.js pivotkit-react [--published]
//
// pivotkit-element is not affected: it bundles the packages of this repository (devDependencies).
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { isMain } from "./is-main.js";

const root = new URL("../", import.meta.url);

/**
 * The entries (lines starting with "- ") under "## [Unreleased]" of a CHANGELOG's text.
 * @param {string} changelog
 * @returns {string[]}
 */
export function unreleasedEntries(changelog) {
    const start = changelog.search(/^## \[Unreleased\]/m);
    if (start === -1) {
        return [];
    }
    const rest = changelog.slice(start).split("\n").slice(1);
    const end = rest.findIndex((line) => /^## /.test(line));
    return (end === -1 ? rest : rest.slice(0, end)).filter((line) => /^- /.test(line));
}

/**
 * The packages of this repository that `name` needs at run time (dependencies, peerDependencies).
 * @param {string} name
 * @param {(file: string) => string} read
 * @returns {string[]}
 */
function ownDependencies(name, read) {
    const workspaces = JSON.parse(read("package.json")).workspaces.map((w) => w.split("/").pop());
    const pkg = JSON.parse(read(`packages/${name}/package.json`));
    return Object.keys({ ...pkg.dependencies, ...pkg.peerDependencies }).filter((dep) => workspaces.includes(dep));
}

/**
 * What stands against releasing `name`: each own run-time dependency with unreleased entries.
 * @param {string} name  a workspace, e.g. "pivotkit-react"
 * @param {(file: string) => string} read  reads a file relative to the repository root
 * @returns {string[]}
 */
export function releaseProblems(name, read) {
    return ownDependencies(name, read).flatMap((dep) => {
        const count = unreleasedEntries(read(`packages/${dep}/CHANGELOG.md`)).length;
        return count > 0 ? [`${name} depends on ${dep}, whose CHANGELOG has ${count} unreleased ${count === 1 ? "entry" : "entries"}: release ${dep} first (RELEASING.md)`] : [];
    });
}

/**
 * What npm answers for one version of a package: its version when it is published, else npm's error.
 * @typedef {(name: string, version: string) => { version: string, error: string }} View
 */

/** Asks npm (`npm view <name>@<version> version`), over the network. @type {View} */
export function npmView(name, version) {
    try {
        return { version: execFileSync("npm", ["view", `${name}@${version}`, "version"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim(), error: "" };
    } catch (e) {
        return { version: "", error: String(e.stderr ?? e.message) };
    }
}

/**
 * What stands against releasing `name` on npm: each own run-time dependency that npm does not have
 * at the version in this repository. `missing` names those npm answered 404 for (not published yet),
 * `problems` says what is wrong with each, also when npm could not tell.
 * @param {string} name  a workspace
 * @param {(file: string) => string} read  reads a file relative to the repository root
 * @param {View} view
 * @returns {{ problems: string[], missing: { name: string, version: string }[] }}
 */
export function publishedProblems(name, read, view) {
    const problems = [];
    const missing = [];
    for (const dep of ownDependencies(name, read)) {
        const { version } = JSON.parse(read(`packages/${dep}/package.json`));
        const answer = view(dep, version);
        if (answer.version === version) continue;
        if (answer.error && !/E404/.test(answer.error)) {
            problems.push(`${name}: npm could not tell whether ${dep} ${version} is published: ${answer.error.trim().split("\n")[0]}`);
        } else {
            missing.push({ name: dep, version });
            problems.push(`${name} depends on ${dep} ${version}, which is not on npm: publish ${dep} first (RELEASING.md)`);
        }
    }
    return { problems, missing };
}

if (isMain(import.meta.url)) {
    const name = process.argv[2];
    if (!name) {
        console.error("usage: node scripts/check-release.js <workspace> [--published]");
        process.exit(2);
    }
    const read = (file) => readFileSync(new URL(file, root), "utf8");
    const problems = releaseProblems(name, read);
    if (process.argv.includes("--published")) {
        problems.push(...publishedProblems(name, read, npmView).problems);
    }
    for (const p of problems) console.error(p);
    process.exit(problems.length > 0 ? 1 : 0);
}
