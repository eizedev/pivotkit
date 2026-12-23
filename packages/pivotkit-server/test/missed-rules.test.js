// A policy rule holds by the column's name: when the data changes and the column has another name, the
// rule keeps nothing back any more. The server's log warns the operator; a caller's answer does not
// say that a column is missing. (HTTP sources: http-sources.test.js.)
import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { callerOf, createContext } from "../src/context.js";
import { RECORDS_JOB } from "../src/data.js";
import { present } from "../src/present.js";
import { runResolved } from "../src/sources/index.js";
import { workspace } from "./helpers.js";

const LOCAL = callerOf("none", undefined);
const PAY = "Name,Salary\nAnn,100\nBob,200\n";
const RENAMED = "Name,Pay\nAnn,100\nBob,200\n";
/** The first row's values where the names should be. */
const HEADLESS = "Ann,100\nBob,200\n";
const HIDE = Object.freeze({ Salary: "hide" });

/** A context over data files; `warned()` gives the warnings about rules, `write` replaces a file. */
async function contextOf(files, options) {
    const dir = workspace(files);
    const lines = [];
    const context = await createContext({ ...options, baseDir: dir }, { stderr: { write: (t) => lines.push(...String(t).trim().split("\n").filter(Boolean).map((l) => JSON.parse(l))) } });
    const warned = () => lines.filter((l) => /policy rule/.test(l.msg));
    return Object.assign(context, { warned, rules: () => warned().map((l) => `${l.source} ${l.rule}`), write: (name, text) => writeFileSync(join(dir, "data", name), text) });
}

const describe = (context, source, caller = LOCAL, params = undefined) => present(context, "describe_source", { source, ...(params ? { params } : {}) }, caller);

test("a renamed column of a CSV file: the log names the source and the rule, never a name or value of the data", async () => {
    for (const [level, expected] of /** @type {const} */ ([["show", 1], ["summary", 1], ["hide", 0]])) {
        const context = await contextOf({ "pay.csv": PAY }, { sources: { pay: { file: "data/pay.csv", policy: { default: level, fields: HIDE } } } });
        try {
            await describe(context, "pay");
            assert.deepEqual(context.warned(), [], level);
            context.write("pay.csv", HEADLESS);
            const answer = JSON.stringify(await describe(context, "pay"));
            assert.doesNotMatch(answer, /Salary|policy rule|renamed/i, "the caller is not told");
            assert.equal(context.warned().length, expected, level);
            for (const line of context.warned()) {
                assert.equal(line.level, "warn");
                assert.equal(line.msg, `a policy rule (hide) matches no column of the source; if the column was renamed, it now has the default level, ${level}`);
                assert.deepEqual([line.source, line.rule], ["pay", "sources.pay.policy.fields.Salary"]);
                assert.doesNotMatch(JSON.stringify(line), /Ann|Bob|\b[12]00\b/);
            }
        } finally {
            await context.close();
        }
    }
});

test("the warning comes once per change, and again after the rule matched in between", async () => {
    const context = await contextOf({ "pay.csv": RENAMED }, { sources: { pay: { file: "data/pay.csv", policy: { default: "show", fields: HIDE } } } });
    try {
        const counts = [];
        // the last file has another length, so no reader takes it for the first
        for (const text of [RENAMED, RENAMED, PAY, `${RENAMED}Cid,300\n`]) {
            context.write("pay.csv", text);
            await describe(context, "pay");
            counts.push(context.warned().length);
        }
        assert.deepEqual(counts, [1, 1, 1, 2]);
    } finally {
        await context.close();
    }
});

test("a rule counts when it is stricter than what a column without a rule gets", async () => {
    const policies = {
        summaryUnderShow: { default: "show", fields: { Salary: "summary" } },
        valuesUnderShow: { default: "show", fields: { Salary: "values" } },
        summaryUnderSummary: { default: "summary", fields: { Salary: "summary" } },
        showUnderSummary: { default: "summary", fields: { Salary: "show" } },
        summaryUnderAuto: { autoValues: true, fields: { Salary: "summary" } }
    };
    const context = await contextOf({ "pay.csv": RENAMED }, { sources: Object.fromEntries(Object.entries(policies).map(([id, policy]) => [id, { file: "data/pay.csv", policy }])) });
    try {
        for (const id of Object.keys(policies)) {
            await describe(context, id);
        }
        assert.deepEqual(context.warned().map((l) => l.source), ["summaryUnderShow", "valuesUnderShow", "summaryUnderAuto"]);
    } finally {
        await context.close();
    }
});

test("a rule for every source: quiet while a source has the column, a warning when it is lost or nowhere", async () => {
    const sources = { pay: { file: "data/pay.csv" }, shop: { file: "data/shop.csv" } };
    const context = await contextOf({ "pay.csv": PAY, "shop.csv": "Item\nTea\n" }, { sources, policy: { default: "show", fields: { Salary: "hide", Email: "hide" } } });
    try {
        await describe(context, "shop");
        assert.deepEqual(context.rules(), [], "the other source is not read yet");
        await describe(context, "pay");
        assert.deepEqual(context.rules(), ["pay policy.fields.Email"]);
        assert.match(context.warned()[0].msg, /matches no column of any source;/);
        context.write("pay.csv", RENAMED);
        await describe(context, "pay");
        assert.deepEqual(context.rules().slice(1), ["pay policy.fields.Salary"]);
        assert.match(context.warned()[1].msg, /matches no column of the source;/);
    } finally {
        await context.close();
    }
});

test("a profile's rule and a file: path's: a warning when the data loses the column", async () => {
    const context = await contextOf(
        { "pay.csv": PAY, "private-name.csv": PAY },
        { sources: { pay: { file: "data/pay.csv" }, other: { file: "data/pay.csv" } }, policy: { default: "show", profiles: { guest: { fields: HIDE } } }, files: { allowDirs: ["data"], policy: { default: "show", fields: { Salary: "hide" } } } }
    );
    const guest = Object.assign(callerOf("none", undefined), { profile: "guest" });
    try {
        for (const [source, caller, file] of [["pay", guest, "pay.csv"], ["file:private-name.csv", LOCAL, "private-name.csv"]]) {
            await describe(context, source, caller);
            context.write(file, RENAMED);
            await describe(context, source, caller);
        }
        assert.deepEqual(context.rules(), ["pay policy.profiles.guest.fields.Salary", "file: files.policy.fields.Salary"]);
        assert.doesNotMatch(JSON.stringify(context.warned()), /private-name/);
    } finally {
        await context.close();
    }
});

test("a code source: each new load is looked at; data without rows does not tell", async () => {
    let key = "Salary";
    let rows = () => [{ Name: "Ann", [key]: 100 }];
    const context = await contextOf({}, { sources: { pay: { load: async () => rows(), cacheShared: true, version: () => `${key}${rows().length}`, policy: { default: "show", fields: HIDE } } } });
    const load = async () => (await describe(context, "pay"), context.warned().length);
    try {
        assert.equal(await load(), 0);
        const withRows = rows;
        rows = () => [];
        assert.equal(await load(), 0, "no rows, no columns");
        rows = withRows;
        key = "Pay";
        assert.deepEqual([await load(), await load()], [1, 1]);
        key = "Salary";
        await load();
        key = "Pay2";
        assert.equal(await load(), 2);
    } finally {
        await context.close();
    }
});

test("data that differs by parameter: one warning per rule, however often calls alternate", async () => {
    const context = await contextOf({}, { sources: { pay: { load: async ({ team }) => [{ Name: "Ann", ...(team === "a" ? { Salary: 100 } : {}) }], cacheShared: true, params: { team: { type: "string" } }, policy: { default: "show", fields: HIDE } } } });
    try {
        for (const team of ["a", "b", "a", "b", "a", "b"]) {
            await describe(context, "pay", LOCAL, { team });
        }
        assert.deepEqual(context.rules(), ["pay sources.pay.policy.fields.Salary"]);
    } finally {
        await context.close();
    }
});

test("the rows route's load and the start's count of automatic values warn too", async () => {
    const options = { sources: { pay: { file: "data/pay.csv", policy: { fields: HIDE } } }, policy: { autoValues: true } };
    const context = await contextOf({ "pay.csv": RENAMED }, options);
    const started = await contextOf({ "pay.csv": RENAMED }, options);
    try {
        const ran = /** @type {any} */ (await runResolved(context, RECORDS_JOB, {}, await context.registry.resolve("pay", LOCAL), LOCAL));
        await ran.writer.stop();
        assert.equal("missed" in ran, false, "nothing that builds an answer gets it");
        await started.countAutoValues();
        assert.deepEqual([context.warned().length, started.warned().length], [1, 1]);
    } finally {
        await context.close();
        await started.close();
    }
});
