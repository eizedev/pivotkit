// A "file:" path to a configured source's file is that source, with its scopes and its policy, whatever
// happened to the files since the start: the server looks on every request. A caller without the
// source's scope gets the answer of a missing file.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, linkSync, mkdirSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { checkConfig } from "pivotkit-server";
import { createContext, ownFilesIn } from "../src/context.js";
import { present } from "../src/present.js";
import { runResolved } from "../src/sources/index.js";
import { createSourceFiles, sourceFileMeans } from "../src/sources/source-files.js";
import { POSIX, tempDir } from "./helpers.js";
import { until } from "../../../tests/until.js";

const PAY = "Name,Salary\nAnn,100\n";
const FREE = "Item,Price\nTea,3\n";
/** A caller that may use the source, and one that lacks its scope. */
const PAYROLL = { scopes: new Set(["payroll"]), client: "payroll", profile: null };
const OTHER = { scopes: new Set(), client: "other", profile: null };
/** Symbolic links need rights on Windows. */
const links = { skip: POSIX ? false : "making symbolic links needs rights on Windows" };

/** Points a link at another target in one step, as deployments do. */
function point(link, target) {
    symlinkSync(target, `${link}.new`);
    renameSync(`${link}.new`, link);
}

/**
 * A context whose folder "data" is open by path with every field shown, and a source `pay` with a
 * scope and a hidden field; `setup` makes the files, in `data`.
 */
async function contextOf(setup, { file = "data/pay.csv", sources = {}, files = {} } = {}) {
    const dir = tempDir();
    const data = join(dir, "data");
    mkdirSync(data);
    setup(data);
    const lines = [];
    const context = await createContext(
        { sources: { pay: { file, scopes: ["payroll"], policy: { default: "show", fields: { Salary: "hide" } } }, ...sources }, files: { allowDirs: ["data"], list: true, policy: { default: "show" }, ...files }, baseDir: dir },
        { stderr: { write: (t) => lines.push(...String(t).trim().split("\n").map((l) => JSON.parse(l))) } }
    );
    /** The fields a caller reads, or the error's code. */
    const read = (path, caller = OTHER) => present(context, "describe_source", { source: `file:${path}` }, caller).then(({ result }) => result.fields.map((f) => f.name).join(), (e) => e.code);
    const listed = async (caller = OTHER) => (await present(context, "list_sources", {}, caller)).result.sources.map((s) => s.id);
    return Object.assign(context, { data, lines, read, listed });
}

/** Whether a path is the source's: closed to a caller without its scope, its hidden field to one with it. */
async function assertIsSource(context, path) {
    const missing = await present(context, "describe_source", { source: "file:nothing.csv" }, OTHER).catch((e) => e);
    const refused = await present(context, "describe_source", { source: `file:${path}` }, OTHER).catch((e) => e);
    assert.deepEqual([refused.code, refused.message], [missing.code, missing.message?.replace("nothing.csv", path.split("/").at(-1))], "as a missing file");
    assert.equal(await context.read(path, PAYROLL), "Name");
}

/** Runs with some of the module's calls replaced. */
async function withMeans(means, run) {
    const before = { ...sourceFileMeans };
    Object.assign(sourceFileMeans, means);
    try {
        await run();
    } finally {
        Object.assign(sourceFileMeans, before);
    }
}

/** sourceFileMeans on which one file's drive does not answer; asked() counts the lookups of it. */
function hanging(path) {
    const { realpath } = sourceFileMeans;
    let asked = 0;
    return { lookupMs: 30, asked: () => asked, realpath: /** @type {any} */ ((p) => (p === path ? (asked++, new Promise(() => {})) : realpath(p))) };
}

test("a link that moves to another file: the new file is the source, the old one a file of the folder", links, async () => {
    const context = await contextOf(
        (data) => {
            writeFileSync(join(data, "pay-1.csv"), PAY);
            writeFileSync(join(data, "pay-2.csv"), PAY);
            symlinkSync("pay-1.csv", join(data, "pay.csv"));
        }
    );
    try {
        await assertIsSource(context, "pay-1.csv");
        point(join(context.data, "pay.csv"), "pay-2.csv");
        await assertIsSource(context, "pay-2.csv");
        await assertIsSource(context, "pay.csv");
        assert.equal(await context.read("pay-1.csv"), "Name,Salary", "no longer the source's: files.policy");
        assert.deepEqual(await context.listed(), ["file:pay-1.csv"]);
    } finally {
        await context.close();
    }
});

test("a file that appears after the start, and one replaced by a new version", async () => {
    const context = await contextOf(() => {});
    try {
        assert.equal(await context.read("pay.csv"), "FILE_NOT_AVAILABLE");
        writeFileSync(join(context.data, "pay.csv"), PAY);
        await assertIsSource(context, "pay.csv");
        assert.deepEqual(await context.listed(), []);
        writeFileSync(join(context.data, "next.csv"), PAY);
        renameSync(join(context.data, "next.csv"), join(context.data, "pay.csv"));
        await assertIsSource(context, "pay.csv");
    } finally {
        await context.close();
    }
});

test("a mounted folder that is swapped by its link", links, async () => {
    const context = await contextOf(
        (data) => {
            for (const version of ["v1", "v2"]) {
                mkdirSync(join(data, version));
                writeFileSync(join(data, version, "pay.csv"), PAY);
            }
            symlinkSync("v1", join(data, "current"));
        },
        { file: "data/current/pay.csv" }
    );
    try {
        point(join(context.data, "current"), "v2");
        await assertIsSource(context, "v2/pay.csv");
        await assertIsSource(context, "current/pay.csv");
    } finally {
        await context.close();
    }
});

test("another name of the source's file (a hard link) is the source where such files are read, and refused where not", async () => {
    for (const hardLinks of [true, false]) {
        const context = await contextOf(
            (data) => {
                writeFileSync(join(data, "pay.csv"), PAY);
                linkSync(join(data, "pay.csv"), join(data, "twin.csv"));
            },
            { files: { hardLinks } }
        );
        try {
            if (hardLinks) {
                await assertIsSource(context, "twin.csv");
            } else {
                assert.deepEqual([await context.read("twin.csv"), await context.read("twin.csv", PAYROLL)], ["HARD_LINK", "HARD_LINK"]);
            }
            await assertIsSource(context, "pay.csv");
            assert.deepEqual(await context.listed(), []);
        } finally {
            await context.close();
        }
    }
});

test("a file system without file numbers: the real path decides, and no two files count as one", async () => {
    const context = await contextOf((data) => {
        writeFileSync(join(data, "pay.csv"), PAY);
        writeFileSync(join(data, "free.csv"), FREE);
    });
    const { stat } = sourceFileMeans;
    try {
        await withMeans({ stat: /** @type {any} */ (async (path, how) => Object.assign(await stat(path, how), { ino: 0n })) }, async () => {
            await assertIsSource(context, "pay.csv");
            assert.equal(await context.read("free.csv"), "Item,Price");
        });
    } finally {
        await context.close();
    }
});

test("two sources over one file: the last one in the configuration, whichever scope the caller has", async () => {
    const context = await contextOf(() => {}, { sources: { open: { file: "data/pay.csv", policy: { default: "show" } }, last: { file: "data/pay.csv", scopes: ["payroll"], policy: { default: "show", fields: { Name: "hide" } } } } });
    try {
        writeFileSync(join(context.data, "pay.csv"), PAY);
        assert.equal(await context.read("pay.csv"), "FILE_NOT_AVAILABLE");
        assert.equal(await context.read("pay.csv", PAYROLL), "Salary");
    } finally {
        await context.close();
    }
});

test("a link that moves while the server looks: refused, not read as a free file", links, async () => {
    const context = await contextOf((data) => {
        writeFileSync(join(data, "pay-1.csv"), PAY);
        writeFileSync(join(data, "pay-2.csv"), PAY);
        symlinkSync("pay-1.csv", join(data, "pay.csv"));
    });
    const { realpath } = sourceFileMeans;
    const link = join(context.data, "pay.csv");
    let moved = false;
    try {
        await withMeans(
            {
                realpath: /** @type {any} */ (async (path) => {
                    if (!moved && path === link) {
                        moved = true;
                        point(link, "pay-2.csv");
                    }
                    return realpath(path);
                })
            },
            async () => assert.equal(await context.read("pay.csv"), "FILE_NOT_AVAILABLE")
        );
        assert.equal(moved, true);
    } finally {
        await context.close();
    }
});

test("a free file replaced by the source's between the decision and the read is not read", async () => {
    const context = await contextOf((data) => {
        writeFileSync(join(data, "pay.csv"), PAY);
        writeFileSync(join(data, "free.csv"), FREE);
    });
    const caller = /** @type {any} */ (OTHER);
    try {
        const resolved = await context.registry.resolve("file:free.csv", caller);
        const describe = () => runResolved(context, "describe_source", { source: "file:free.csv" }, resolved, caller);
        assert.equal(/** @type {any} */ ((await describe()).outcome.result).fields.length, 2);
        renameSync(join(context.data, "pay.csv"), join(context.data, "free.csv"));
        await assert.rejects(describe(), { code: "FILE_NOT_AVAILABLE" });
    } finally {
        await context.close();
    }
});

test("a source whose file cannot be looked up: no file is taken for a free one, and the log says that and its end once each", async () => {
    const context = await contextOf((data) => writeFileSync(join(data, "free.csv"), FREE), { file: "drive/pay.csv" });
    const { realpath } = sourceFileMeans;
    const drive = join(realpathSync(dirname(context.data)), "drive", "pay.csv");
    let asked = 0;
    let answer = () => {};
    const failing = (how) => /** @type {any} */ (async (path) => (path.endsWith(join("drive", "pay.csv")) ? (asked++, how()) : realpath(path)));
    const warned = () => context.lines.filter((l) => /can(not)? be looked up/.test(l.msg)).map((l) => [l.level, l.source, l.cause]);
    const again = ["info", "pay", undefined];
    try {
        assert.equal(await context.read("free.csv"), "Item,Price", "a file that is not there is known not to be");
        await withMeans({ realpath: failing(() => Promise.reject(Object.assign(new Error(drive), { code: "EACCES" }))) }, async () => {
            assert.deepEqual([await context.read("free.csv"), await context.read("free.csv"), await context.listed()], ["FILE_NOT_AVAILABLE", "FILE_NOT_AVAILABLE", []]);
            assert.deepEqual(warned(), [["warn", "pay", "EACCES"]]);
        });
        // the file is not there: the path is known again all the same
        assert.deepEqual([await context.read("free.csv"), await context.read("free.csv")], ["Item,Price", "Item,Price"]);
        assert.deepEqual(warned(), [["warn", "pay", "EACCES"], again]);
        // a drive that does not answer: one lookup waits, later requests do not add another
        asked = 0;
        await withMeans({ lookupMs: 20, realpath: failing(() => new Promise((_, reject) => (answer = () => reject(Object.assign(new Error("gone"), { code: "ENOENT" }))))) }, async () => {
            assert.deepEqual([await context.read("free.csv"), await context.read("free.csv")], ["FILE_NOT_AVAILABLE", "FILE_NOT_AVAILABLE"]);
            assert.equal(asked, 1);
            assert.deepEqual(warned().at(-1), ["warn", "pay", "TIMEOUT"]);
            answer();
        });
        assert.equal(await context.read("free.csv"), "Item,Price", "asked again once the drive answered");
        assert.deepEqual(warned().slice(2), [["warn", "pay", "TIMEOUT"], again]);
    } finally {
        await context.close();
    }
});

test("requests at once: one lookup of a source's file runs, and each sees what was there when it came", links, async () => {
    const dir = realpathSync(tempDir());
    const [link, old, moved] = ["pay.csv", "pay-1.csv", "pay-2.csv"].map((name) => join(dir, name));
    [old, moved].forEach((path) => writeFileSync(path, PAY));
    symlinkSync("pay-1.csv", link);
    const { realpath } = sourceFileMeans;
    /** Ends the lookups of the source's path that wait, in their order. */
    const waiting = [];
    let asked = 0;
    // the file system says what is there when it is asked; the answer comes later
    const slow = /** @type {any} */ (async (path) => {
        const real = await realpath(path);
        asked++;
        await new Promise((resolve) => waiting.push(resolve));
        return real;
    });
    await withMeans({ realpath: slow }, async () => {
        const files = createSourceFiles({ baseDir: dir }, new Map([["pay", { file: "pay.csv" }]]), null);
        const first = files.now();
        await until(() => waiting.length === 1);
        point(link, "pay-2.csv");
        const later = Array.from({ length: 200 }, () => files.now());
        await new Promise((resolve) => setTimeout(resolve, 20));
        assert.equal(asked, 1, "one at a time");
        waiting.shift()();
        await first;
        await until(() => waiting.length === 1);
        waiting.shift()();
        for (const ownerOf of await Promise.all(later)) {
            assert.equal(ownerOf({ real: moved, identity: null, names: 1 })?.id, "pay");
        }
        assert.equal(asked, 2, "one lookup for the 200 that came during the first");
    });
});

test("a drive that does not answer: requests at once share its one lookup, before it counts as gone too", async () => {
    let asked = 0;
    await withMeans({ lookupMs: 30, realpath: /** @type {any} */ (() => (asked++, new Promise(() => {}))) }, async () => {
        const files = createSourceFiles({ baseDir: tempDir() }, new Map([["pay", { file: "pay.csv" }]]), null);
        const answers = await Promise.allSettled(Array.from({ length: 200 }, () => files.now()));
        assert.ok(answers.every((a) => a.status === "rejected"));
        assert.equal(asked, 1);
        assert.deepEqual(await files.of("pay"), { id: "pay", file: null, cause: "TIMEOUT" });
    });
});

test("check-config names a source whose file cannot be looked up, and that no file is read by path", async () => {
    const dir = tempDir();
    mkdirSync(join(dir, "data"));
    const { realpath } = sourceFileMeans;
    const said = async (sources = { pay: { file: "drive/pay.csv" } }) => (await checkConfig({ sources, files: { allowDirs: ["data"] }, baseDir: dir })).text.replace(/\s+/g, " ");
    assert.doesNotMatch(await said(), /cannot be looked up/, "a file that is not there is known not to be");
    await withMeans({ realpath: /** @type {any} */ (async (path) => (path.endsWith("pay.csv") ? Promise.reject(Object.assign(new Error("no"), { code: "EACCES" })) : realpath(path))) }, async () => {
        assert.match(await said(), /PROBLEM: sources\.pay\.file: cannot be looked up \(EACCES\), so any file could be this source's -> the server starts; no file is read or listed by path until it can/);
    });
});

test("check-config on a drive that does not answer: it says so in time, and reads the other sources", async () => {
    const dir = tempDir();
    mkdirSync(join(dir, "data"));
    writeFileSync(join(dir, "data", "pay.csv"), PAY);
    writeFileSync(join(dir, "data", "free.csv"), FREE);
    await withMeans(hanging(join(dir, "data", "pay.csv")), async () => {
        const { text } = await checkConfig({ sources: { pay: { file: "data/pay.csv", policy: { fields: { Nobody: "hide" } } }, free: { file: "data/free.csv", policy: { fields: { Nobody: "hide" } } } }, files: { allowDirs: ["data"] }, baseDir: dir });
        const said = text.replace(/\s+/g, " ");
        assert.match(said, /PROBLEM: sources\.pay\.file: data\/pay\.csv cannot be looked up \(TIMEOUT\) -> the server starts; pay answers FILE_NOT_AVAILABLE/);
        assert.match(said, /PROBLEM: sources\.pay\.file: cannot be looked up \(TIMEOUT\), so any file could be this source's/);
        // neither read nor compared with the folder: pay's rule would have no column too
        assert.deepEqual([...said.matchAll(/sources\.(\w+)\.policy\.fields\.Nobody: no column/g)].map((m) => m[1]), ["free"]);
    });
});

test("a source on a drive that does not answer: requests by its id share the one lookup and are refused in time", async () => {
    const context = await contextOf((data) => writeFileSync(join(data, "pay.csv"), PAY), { sources: { other: { file: "data/other.csv", policy: { default: "show" } } } });
    writeFileSync(join(context.data, "other.csv"), FREE);
    const means = hanging(join(context.data, "pay.csv"));
    let runs = 0;
    const { run } = context.computer;
    context.computer.run = (...args) => (runs++, run.apply(context.computer, args));
    const describe = (source) => present(context, "describe_source", { source }, PAYROLL).then(({ result }) => result.fields.length, (e) => [e.code, e.message]);
    try {
        await withMeans(means, async () => {
            const answers = await Promise.all(Array.from({ length: 50 }, () => describe("pay")));
            for (const answer of answers) {
                assert.deepEqual(answer, ["FILE_NOT_AVAILABLE", "the source pay is not available now; tell the operator"]);
            }
            assert.equal(means.asked(), 1);
            assert.equal(runs, 0, "no worker waits for it");
            assert.equal(typeof (await describe("other")), "number", "another source is not held up");
            assert.deepEqual(context.lines.filter((l) => /cannot be looked up/.test(l.msg)).map((l) => [l.source, l.cause]), [["pay", "TIMEOUT"]]);
        });
    } finally {
        await context.close();
    }
});

test("a request by id sees a link that moved while an earlier request was looking", links, async () => {
    const context = await contextOf((data) => {
        writeFileSync(join(data, "pay-1.csv"), PAY);
        writeFileSync(join(data, "pay-2.csv"), PAY);
        symlinkSync("pay-1.csv", join(data, "pay.csv"));
    });
    const { realpath } = sourceFileMeans;
    const waiting = [];
    const slow = /** @type {any} */ (async (path) => {
        const real = await realpath(path);
        await new Promise((resolve) => waiting.push(resolve));
        return real;
    });
    try {
        await withMeans({ realpath: slow }, async () => {
            const first = context.registry.resolve("pay", /** @type {any} */ (PAYROLL));
            await until(() => waiting.length === 1);
            point(join(context.data, "pay.csv"), "pay-2.csv");
            const second = context.registry.resolve("pay", /** @type {any} */ (PAYROLL));
            waiting.shift()();
            assert.match((await first).spec.path, /pay-1\.csv$/);
            await until(() => waiting.length === 1);
            waiting.shift()();
            assert.match((await second).spec.path, /pay-2\.csv$/);
        });
    } finally {
        await context.close();
    }
});

test("a source file that cannot be looked up: the server starts, and deletes no report, since the file may lie beside them", async () => {
    const dir = realpathSync(tempDir());
    mkdirSync(join(dir, "out"));
    writeFileSync(join(dir, "pay.csv"), PAY);
    const lines = [];
    const start = async (output = {}) => {
        const options = { sources: { pay: { file: "pay.csv" } }, output: { dir: "out", ...output }, baseDir: dir };
        const context = await createContext(options, { stderr: { write: (t) => lines.push(t) } });
        await context.close();
        const { maxAgeDays, draftMaxAgeDays, cleanUp, unknownFiles } = context.output;
        return { deletes: { maxAgeDays, draftMaxAgeDays, cleanUp, unknownFiles }, said: (await checkConfig(options)).text.replace(/\s+/g, " ") };
    };
    assert.deepEqual((await start({ maxAgeDays: 7 })).deletes, { maxAgeDays: 7, draftMaxAgeDays: 0, cleanUp: true, unknownFiles: false });
    assert.doesNotMatch(lines.join(""), /cannot be looked up/);
    await withMeans(hanging(join(dir, "pay.csv")), async () => {
        const { deletes, said } = await start({ maxAgeDays: 7, draftMaxAgeDays: 7 });
        assert.deepEqual(deletes, { maxAgeDays: 0, draftMaxAgeDays: 0, cleanUp: false, unknownFiles: true });
        assert.match(lines.join(""), /output\.dir: it may hold files of yours, since these cannot be looked up: sources\.pay\.file\. Until/);
        assert.match(said, /WARNING( \(Output\))?: output\.dir: it may hold files of yours, since these cannot be looked up: sources\.pay\.file\./);
        assert.doesNotMatch(said, /are deleted/);
    });
});

test("a print template, a view or a folder of views that cannot be looked up keeps the reports too, one that is not there does not", { skip: POSIX && process.getuid?.() !== 0 ? false : "needs a folder this user may not open" }, async () => {
    const dir = realpathSync(tempDir());
    ["out", "closed"].forEach((name) => mkdirSync(join(dir, name)));
    writeFileSync(join(dir, "pay.csv"), PAY);
    const registry = { check: async () => [{ id: "pay", real: join(dir, "pay.csv") }] };
    const ownIn = (folder) =>
        ownFilesIn(/** @type {any} */ ({ sources: { pay: { file: "pay.csv", template: `${folder}/a.html`, views: { v: `${folder}/v.json`, written: { rows: [] } }, viewsDir: `${folder}/views` } }, output: { template: `${folder}/b.html` }, auth: { tokens: [{ name: "t", file: `${folder}/t` }] }, baseDir: dir }), registry, join(dir, "out"));
    assert.deepEqual(await ownIn("missing"), { shared: false, unknown: [] });
    assert.deepEqual(await ownIn("out"), { shared: false, unknown: [] }, "nothing is there yet");
    chmodSync(join(dir, "closed"), 0);
    try {
        assert.deepEqual(await ownIn("closed"), { shared: false, unknown: ["sources.pay.template", "sources.pay.views.v", "sources.pay.viewsDir", "output.template", "auth.tokens[0].file"] });
    } finally {
        chmodSync(join(dir, "closed"), 0o700);
    }
});

test("a file read before as a free one is not answered from memory once another stood at its path", async () => {
    const context = await contextOf((data) => {
        writeFileSync(join(data, "pay.csv"), FREE);
        writeFileSync(join(data, "free.csv"), PAY);
    });
    const caller = /** @type {any} */ (OTHER);
    const at = (name) => join(context.data, name);
    try {
        const describe = async (resolved) => runResolved(context, "describe_source", { source: "file:free.csv" }, resolved, caller);
        // read, and kept, while it is free
        await describe(await context.registry.resolve("file:free.csv", caller));
        renameSync(at("free.csv"), at("kept.csv"));
        writeFileSync(at("free.csv"), FREE);
        const decided = await context.registry.resolve("file:free.csv", caller);
        // the file read before is back at the path, after another was decided about
        renameSync(at("kept.csv"), at("free.csv"));
        await assert.rejects(describe(decided), { code: "FILE_NOT_AVAILABLE" });
    } finally {
        await context.close();
    }
});

test("the list leaves a source's file out, also in a second folder of the same name", async () => {
    const context = await contextOf(
        (data) => {
            mkdirSync(join(data, "..", "more"));
            writeFileSync(join(data, "pay.csv"), PAY);
            writeFileSync(join(data, "..", "more", "pay.csv"), FREE);
            writeFileSync(join(data, "..", "more", "free.csv"), FREE);
        },
        { files: { allowDirs: ["data", "more"] } }
    );
    try {
        assert.deepEqual(await context.listed(), ["file:free.csv"], "file:pay.csv reads the first folder's, the source's");
        assert.deepEqual(await context.listed(PAYROLL), ["pay", "file:free.csv"]);
        rmSync(join(context.data, "pay.csv"));
        assert.deepEqual(await context.listed(), ["file:free.csv", "file:pay.csv"]);
    } finally {
        await context.close();
    }
});
