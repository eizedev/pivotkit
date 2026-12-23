// A limit an operation runs into, as its caller reads it: no number of the message may tell the size
// of what the caller's policy keeps back, the filtered result's or the loaded data's. Which limits are
// about loading is a list of names (src/result-limits.js); each limit of core and report is classified
// here, so a new one does not pass by default.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PivotkitError, encode } from "pivotkit-core";
import { OPERATIONS } from "pivotkit-report/operations";
import { resolvePolicy, withoutResultSize } from "pivotkit-server/policy";
import { asOperationError } from "../src/data.js";
import { call, restServer, workspace } from "./helpers.js";

/** One row per Id, over an Excel sheet's 16,384 columns; Ada is the customer of three rows. */
const WIDE = `Id,Customer\n${Array.from({ length: 16_500 }, (_, i) => `${i},${i % 5_500 === 7 ? "Ada" : "Bob"}`).join("\n")}\n`;

/** A view with a column per Id that keeps the rows of every customer but one. */
const without = (customer) => ({ version: 2, cols: ["Id"], values: [{ agg: "count" }], filters: [{ field: "Customer", type: "in", items: [customer], not: true, blanks: "include" }] });

test("an xlsx render with too many columns says no count where a field is not shown; with every field shown it does", async () => {
    const dir = workspace({ "wide.csv": WIDE });
    const file = "data/wide.csv";
    const server = await restServer({
        sources: {
            summary: { file, policy: { counts: false, rows: false } },
            one: { file, policy: { default: "show", fields: { Customer: "summary" } } },
            open: { file, policy: { default: "show" } },
            noRows: { file, policy: { default: "show", rows: false } },
            noCounts: { file, policy: { default: "show", counts: false } },
            hidden: { file, policy: { default: "show", fields: { Customer: "hide" } } }
        },
        policy: { results: true },
        output: { dir: "out" },
        baseDir: dir
    });
    const render = async (source, customer, route = "render") => {
        const { status, data } = await call(`${server.api}/views/${route}`, { body: { source, view: without(customer), format: "xlsx" } });
        // the request's own id differs per call
        return { status, data: { ...data, requestId: undefined, instance: undefined } };
    };
    try {
        for (const [source, route] of [["summary", "render"], ["summary", "render/file"], ["one", "render"], ["noRows", "render"], ["noCounts", "render"]]) {
            const there = await render(source, "Ada", route);
            assert.deepEqual([there.status, there.data.code], [413, "LIMIT_EXCEEDED"], JSON.stringify(there.data));
            assert.deepEqual(there, await render(source, "Eve", route), `${source} ${route}`);
            assert.match(there.data.detail, /too many columns for an Excel sheet.*filter more/);
            assert.doesNotMatch(there.data.detail, /\d/, `${source} ${route}`);
        }
        // the columns of the 16,497 rows without Ada, one for the labels and one for the total
        assert.match((await render("open", "Ada")).data.detail, /^16,499 columns exceed the limit of 16,384 \(an Excel sheet\)/);
        // hide: the field is not there, so a filter on it is refused whatever it names
        const hidden = await render("hidden", "Ada");
        assert.deepEqual(hidden, await render("hidden", "Eve"));
        assert.deepEqual([hidden.data.ok, hidden.data.findings.map((f) => f.code)], [false, ["unknownField"]]);
        // so beside shown fields it keeps no number back
        const { data } = await call(`${server.api}/views/render`, { body: { source: "hidden", view: { ...without("Ada"), filters: [] }, format: "xlsx" } });
        assert.match(data.detail, /^16,502 columns/);
    } finally {
        await server.close();
    }
});

test("a load over a limit says no number where a parameter of the caller can choose the rows; the log has it", async () => {
    const all = Array.from({ length: 40 }, (_, i) => ({ Id: i, Customer: i < 23 ? "Ada" : "Bob" }));
    const load = async (params) => all.filter((r) => params.customer === undefined || r.Customer === params.customer);
    const params = { customer: { type: "string", required: false } };
    const server = await restServer({
        sources: { chosen: { load, params }, open: { load, params, policy: { default: "show" } }, hidden: { load, params, policy: { default: "show", fields: { Customer: "hide" } } }, fixed: { load }, noRows: { load, policy: { default: "show", rows: false } } },
        limits: { rows: 10 },
        output: { dir: "out" },
        baseDir: workspace()
    });
    const detailOf = async (source, customer) => {
        const { status, data } = await call(`${server.api}/views/validate`, { body: { source, view: { version: 2, rows: ["Id"] }, ...(customer ? { params: { customer } } : {}) } });
        assert.deepEqual([status, data.code], [413, "LIMIT_EXCEEDED"], JSON.stringify(data));
        return data.detail;
    };
    try {
        for (const source of ["chosen", "hidden"]) {
            const ada = await detailOf(source, "Ada");
            assert.equal(ada, await detailOf(source, "Bob"));
            assert.match(ada, /source's data is over a limit of the server \(limits\.rows\): ask for less/);
            assert.doesNotMatch(ada, /\d/);
        }
        assert.match(await detailOf("open", "Ada"), /^23 rows exceed/);
        assert.match(await detailOf("fixed"), /^40 rows exceed/);
        assert.doesNotMatch(await detailOf("noRows"), /\d/);
        const logged = server.log.filter((l) => l.exceeded).map((l) => [l.source, l.exceeded, l.value, l.max]);
        assert.deepEqual(logged, [["chosen", "rows", 23, 10], ["chosen", "rows", 17, 10], ["hidden", "rows", 23, 10], ["hidden", "rows", 17, 10], ["noRows", "rows", 40, 10]]);
        assert.doesNotMatch(JSON.stringify(server.log), /Ada|Bob/);
    } finally {
        await server.close();
    }
});

test("a file over a limit names no size where the policy keeps the row count back", async () => {
    const dir = workspace({ "wide.csv": WIDE });
    const file = "data/wide.csv";
    for (const [limits, name] of [[{ rows: 10 }, "rows"], [{ fileBytes: 100 }, "fileBytes"]]) {
        const server = await restServer({ sources: { open: { file }, noRows: { file, policy: { rows: false } } }, limits, output: { dir: "out" }, baseDir: dir });
        try {
            assert.match((await call(`${server.api}/sources/open`)).data.detail, /\d/, name);
            const { detail } = (await call(`${server.api}/sources/noRows`)).data;
            assert.match(detail, new RegExp(`limits\\.${name}`));
            assert.doesNotMatch(detail, /\d/);
        } finally {
            await server.close();
        }
    }
});

test("withoutResultSize: an error straight from an operation, for a front end of its own", async () => {
    const data = encode(Array.from({ length: 16_500 }, (_, i) => ({ Id: i, Customer: i < 3 ? "Ada" : "Bob" })));
    const error = await OPERATIONS.render_view.run({ source: "s", view: without("Ada"), format: "xlsx" }, /** @type {any} */ ({ data: async () => ({ data, name: "s" }) })).then(() => assert.fail("expected an error"), (e) => e);
    assert.equal(error.details.value, 16_499);
    const closed = withoutResultSize(error, resolvePolicy({}, {}), { fixedLoad: true });
    assert.deepEqual([closed.code, closed.details, /\d/.test(closed.message)], ["LIMIT_EXCEEDED", undefined, false]);
    const open = resolvePolicy({}, { default: "show" });
    assert.equal(withoutResultSize(error, open), error);
    // unless the host says that its load is fixed, a hidden field may be what a parameter filters by
    const hidden = resolvePolicy({}, { default: "show", fields: { Customer: "hide" } });
    assert.notEqual(withoutResultSize(error, hidden), error);
    assert.equal(withoutResultSize(error, hidden, { fixedLoad: true }), error);
});

/** The error of a limit as an operation's caller gets it, from core's, over a source with fields at summary that is loaded alike for every caller. */
const passed = (limit, message = `1,048,999 of them (${limit})`) => withoutResultSize(asOperationError(new PivotkitError("LIMIT_EXCEEDED", message, limit === undefined ? undefined : { limit })), resolvePolicy({}, {}), { fixedLoad: true });

test("withoutResultSize: too many rows for a sheet, a limit without a name and an unknown one lose their numbers", () => {
    assert.match(passed("xlsxRows").message, /too many rows for an Excel sheet.*filter more/);
    for (const limit of ["xlsxRows", "xlsxColumns", "groups", "someNewLimit", undefined]) {
        const error = passed(limit);
        assert.equal(error.code, "LIMIT_EXCEEDED");
        assert.doesNotMatch(error.message, /\d/, String(limit));
    }
    assert.match(passed("groups").message, /\(limits\.groups\): filter more/);
    const other = asOperationError(new PivotkitError("INVALID_TEMPLATE", "line 7"));
    assert.equal(withoutResultSize(other, resolvePolicy({}, {})), other);
});

test("every limit core and report throw is classified: about the result, or not", () => {
    const RESULT = ["cells", "exportText", "groups", "listText", "pivotCells", "work", "xlsxColumns", "xlsxRows"];
    const names = new Set(
        ["pivotkit-core", "pivotkit-report", "pivotkit-xlsx"].flatMap((pkg) => {
            const src = new URL(`../../${pkg}/src/`, import.meta.url);
            const files = readdirSync(src, { recursive: true }).map(String).filter((name) => name.endsWith(".js"));
            return files.flatMap((name) => [...readFileSync(new URL(name.replaceAll("\\", "/"), src), "utf8").matchAll(/(?:checkLimit|checkFileLimit|limitError)\("(\w+)"|\{ limit: "(\w+)"/g)].map((m) => m[1] ?? m[2]));
        })
    );
    // a layout's and a link's own: an operation says them in words of its own
    const own = ["json", "link", "map", "name"];
    const closed = [...names].filter((name) => !own.includes(name) && !/\d/.test(passed(name).message)).sort();
    assert.deepEqual(closed, RESULT, "a new limit: add it here, or to LOAD_LIMITS where it is about loading the data");
});
