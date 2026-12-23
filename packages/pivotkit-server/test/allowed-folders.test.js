// check-config's warning for a source whose file lies in a folder of files.allowDirs that is less
// strict than the source: another version of the file there is read without the source's rules.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { OPTION_KEYS, checkConfig } from "pivotkit-server";
import { COMPARED, NOT_COMPARED } from "../src/check/allowed-folders.js";
import { POSIX, SALES_CSV, workspace } from "./helpers.js";

const FILE = "data/sales.csv";
const links = { skip: POSIX ? false : "making symbolic links needs rights on Windows" };

/** The warnings of a configuration, unwrapped, as the source and why its folder is less strict; and the result. */
async function warnedOf(options, dir = workspace()) {
    const result = await checkConfig({ files: { allowDirs: ["data"], ...options.files }, ...Object.fromEntries(Object.entries(options).filter(([k]) => k !== "files")), baseDir: dir });
    const text = result.text.replace(/\s+/g, " ");
    return { result, warned: [...text.matchAll(/WARNING \([^)]*\): sources\.(\S+)\.file: lies in a folder of files\.allowDirs, which is less strict than the source \((.*?)\): callers/g)].map((m) => `${m[1]}: ${m[2]}`) };
}

test("a source with a scope or a level the folder does not ask for: a warning, and the server starts", async () => {
    /** @type {Array<[string, any, string[]]>} */
    const cases = [
        ["a scope", { sources: { pay: { file: FILE, scopes: ["payroll", "hr"] } }, files: { scopes: ["hr"] } }, ["pay: files.scopes does not ask for payroll"]],
        ["a hidden field", { sources: { pay: { file: FILE, policy: { fields: { Customer: "hide" } } } } }, ["pay: files.policy gives customer summary, the source hide"]],
        ["a field the folder opens", { sources: { pay: { file: FILE } }, files: { policy: { fields: { Region: "values" } } } }, ["pay: files.policy gives region values, the source summary"]],
        ["a repeated header the folder opens", { sources: { pay: { file: FILE, policy: { default: "show", fields: { Region: "hide" } } } }, files: { policy: { default: "show", fields: { Region: "hide", "Region (2)": "show" } } } }, ["pay: files.policy gives region (2) show, the source hide"]],
        ["the default", { sources: { pay: { file: FILE, policy: { default: "hide", fields: { Region: "show" } } } }, files: { policy: { fields: { Region: "show" } } } }, ["pay: files.policy gives a field without a rule summary, the source hide"]],
        ["the row count", { sources: { pay: { file: FILE, policy: { rows: false } } } }, ["pay: files.policy gives the row count, the source does not"]],
        ["a longer list", { sources: { pay: { file: FILE, policy: { valuesMax: 5 } } }, policy: { fields: { Region: "values" } } }, ["pay: files.policy lists up to 50 values, the source 5"]],
        ["results in the answer", { sources: { pay: { file: FILE, policy: { inline: false } } } }, ["pay: files.policy gives results of up to 500 cells in the answer, the source none"]],
        ["larger results in the answer", { sources: { pay: { file: FILE, policy: { inline: { bytes: 2000 } } } } }, ["pay: files.policy gives results of up to 32768 bytes in the answer, the source 2000"]],
        ["a longer list of a shown field", { sources: { pay: { file: FILE, policy: { items: 1 } } }, policy: { default: "show" } }, ["pay: files.policy lists up to 20 values of a field at show, the source 1"]],
        ["the list of shown fields, where none is shown", { sources: { pay: { file: FILE, policy: { items: 1 } } } }, []],
        ["a profile only, as strict", { sources: { pay: { file: FILE, policy: { default: "summary", fields: { Region: "hide" } } } }, files: { policy: { fields: { Region: "hide" }, default: "summary", results: false } }, policy: { profiles: { p: { fields: { Region: "show" } } } } }, []],
        ["one of two sources", { sources: { open: { file: FILE }, pay: { file: FILE, scopes: ["payroll"] } } }, ["pay: files.scopes does not ask for payroll"]]
    ];
    for (const [name, options, expected] of cases) {
        const { result, warned } = await warnedOf(options);
        assert.deepEqual(warned, expected, name);
        assert.match(result.text, /0 problems/, `${name}: a warning is no problem`);
    }
});

test("a profile under which only the folder shows a field is named", async () => {
    const options = { policy: { profiles: { open: { default: "show" } } }, sources: { pay: { file: FILE, policy: { fields: { Customer: "hide" } } } }, files: { policy: { fields: { Customer: "summary", Region: "hide" } } } };
    // without a profile the folder already shows more; as strict there, the profile decides
    assert.deepEqual((await warnedOf(options)).warned, ["pay: files.policy gives customer summary, the source hide"]);
    // the source has a default of its own, so a profile without one lays its rule over both alike
    const same = { policy: { default: "hide", profiles: { open: { fields: { Region: "show" } } } }, sources: { pay: { file: FILE, policy: { fields: { Region: "hide" } } } } };
    assert.deepEqual((await warnedOf(same)).warned, []);
    const byProfile = { policy: { profiles: { open: { default: "show" } } }, sources: { pay: { file: FILE, policy: { default: "hide" } } }, files: { policy: { default: "hide", fields: { Region: "hide" } } } };
    assert.deepEqual((await warnedOf(byProfile)).warned, []);
});

test("a folder that is less strict only under a profile", async () => {
    // without a profile no field is at show, so nothing lists more
    const { warned } = await warnedOf({ policy: { items: 5, profiles: { open: { default: "show" } } }, sources: { pay: { file: FILE, policy: { items: 1 } } } });
    assert.deepEqual(warned, ["pay: files.policy lists up to 5 values of a field at show, the source 1 (under the profile open)"]);
});

/** The settings of an option's schema, a group's own as "group.key"; one in NOT_COMPARED as a whole. */
const settingsOf = (schema, prefix = "") =>
    Object.entries(schema.object).flatMap(([key, value]) => {
        const group = [value, .../** @type {any} */ (value).or ?? []].find((v) => v.object);
        return group && !Object.hasOwn(NOT_COMPARED, prefix + key) ? settingsOf(group, `${prefix}${key}.`) : [prefix + key];
    });

test("every setting of a policy is compared, or named with the reason why not", () => {
    assert.deepEqual(settingsOf(OPTION_KEYS.policy).sort(), [...Object.keys(COMPARED), ...Object.keys(NOT_COMPARED)].sort(), "a new policy setting: add it to COMPARED or NOT_COMPARED in src/check/allowed-folders.js");
});

test("no warning where the folder is as strict, stricter, or elsewhere", async () => {
    const policy = { default: "show", fields: { Customer: "hide" }, rows: false };
    for (const [name, options] of /** @type {Array<[string, any]>} */ ([
        ["the same", { sources: { pay: { file: FILE, scopes: ["payroll"], policy } }, files: { scopes: ["payroll"], policy } }],
        ["stricter", { sources: { pay: { file: FILE, policy } }, files: { scopes: ["other"], policy: { default: "hide", rows: false } } }],
        ["the automatic rule, which files never get", { policy: { autoValues: true }, sources: { pay: { file: FILE } } }],
        ["another folder", { sources: { pay: { file: FILE, scopes: ["payroll"] } }, files: { allowDirs: ["open"] } }]
    ])) {
        const dir = workspace();
        mkdirSync(join(dir, "open"));
        assert.deepEqual((await warnedOf(options, dir)).warned, [], name);
    }
});

test("a file that is not there yet counts by its folder", async () => {
    const { warned } = await warnedOf({ sources: { pay: { file: "data/later/pay.csv", scopes: ["payroll"] } } });
    assert.deepEqual(warned, ["pay: files.scopes does not ask for payroll"]);
});

test("a link in the folder to a file elsewhere, and one elsewhere to a file in the folder", links, async () => {
    const dir = workspace({ "sales.csv": SALES_CSV });
    for (const name of ["open", "own"]) mkdirSync(join(dir, name));
    symlinkSync(join(dir, FILE), join(dir, "open", "latest.csv"));
    symlinkSync(join(dir, FILE), join(dir, "own", "latest.csv"));
    symlinkSync(join(dir, "open"), join(dir, "linked"));
    const of = async (file, allowed) => (await warnedOf({ sources: { pay: { file, scopes: ["payroll"] } }, files: { allowDirs: [allowed] } }, dir)).warned.length;
    assert.equal(await of("open/latest.csv", "open"), 1, "the link lies in the folder");
    assert.equal(await of("linked/latest.csv", "open"), 1, "through a link to the folder");
    assert.equal(await of("open/latest.csv", "linked"), 1, "the folder is configured by a link");
    assert.equal(await of("own/latest.csv", "data"), 1, "the file lies in the folder");
    assert.equal(await of("own/latest.csv", "open"), 0);
});
