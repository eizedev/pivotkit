// The exposure policy as the model meets it: what each level lets through, over the wire. A hidden
// field's name and values must appear nowhere: not in a result, an error, a suggestion or the log.
import { test } from "node:test";
import assert from "node:assert/strict";
import { utimesSync } from "node:fs";
import { join } from "node:path";
import { createMcpContext } from "pivotkit-mcp";
import { BY_REGION, call, httpClient, httpServer, mcpSession, workspace } from "./helpers.js";

/** Every text a client got, joined: results, structured content and errors. */
const seen = (results) => results.map((r) => `${r.text}\n${JSON.stringify(r.data ?? null)}`).join("\n");

// The data file's time, fixed: a result says when its data is from ("Data as of 2026-01-02 03:04
// UTC"), and a time of the run could hold a number the checks below look for (20 at 04:20 or on a
// 20th). This one holds none of the sample's values.
const FILE_TIME = new Date("2026-01-02T03:04:05Z");

async function withServer(policy, run, extra = {}) {
    const dir = workspace();
    utimesSync(join(dir, "data", "sales.csv"), FILE_TIME, FILE_TIME);
    const server = await httpServer({ sources: { sales: { file: "data/sales.csv", policy } }, output: { dir: "out" }, baseDir: dir, ...extra });
    const { client, close } = await httpClient(server.url);
    try {
        await run(client, server);
    } finally {
        await close();
        await server.close();
    }
}

test("hide: the column is gone - not listed, not usable, not suggested, not in a note, not in the log", () =>
    withServer({ fields: { Region: "show", Customer: "hide" } }, async (client, server) => {
        const results = [];
        const described = await call(client, "describe_source", { source: "sales" });
        results.push(described);
        assert.equal(described.data.hiddenFields, 1);
        assert.deepEqual(described.data.fields.map((f) => f.name), ["Region", "Product", "Sales", "OrderDate", "Q"]);
        results.push(await call(client, "validate_view", { source: "sales", view: { rows: ["Customer"] } }));
        results.push(await call(client, "validate_view", { source: "sales", view: { rows: ["Custome"] } }));
        results.push(await call(client, "validate_view", { source: "sales", view: { filters: [{ field: "Customer", type: "in", items: ["Alice Example"] }] } }));
        results.push(await call(client, "render_view", { source: "sales", view: { rows: ["Customer"] }, format: "csv" }));
        results.push(await call(client, "describe_view", { source: "sales", view: { rows: ["customer"] } }));
        const text = seen(results);
        assert.doesNotMatch(text.replace(/"Customer"\]|\["Customer|"customer"|"Custome"|Alice Example"\]/g, ""), /Alice|Bob Example|Carol/);
        assert.ok(results[1].data.findings.some((f) => f.code === "unknownField"));
        assert.ok(!results.some((r) => r.data?.findings?.some((f) => /customer/i.test(f.suggestion ?? ""))), "never suggested");
        assert.doesNotMatch(JSON.stringify(server.log), /Customer|Alice/);
    }));

test("summary (the default): names, types and counts; no items, no smallest or largest; results over it go to a file, their shape withheld", () =>
    withServer({ fields: { Region: "show" } }, async (client) => {
        const described = await call(client, "describe_source", { source: "sales" });
        const region = described.data.fields.find((f) => f.name === "Region");
        const sales = described.data.fields.find((f) => f.name === "Sales");
        assert.equal(region.level, "show");
        assert.deepEqual(region.items, ["North", "South", "West"]);
        assert.equal(sales.level, "summary");
        assert.deepEqual([sales.items, sales.min, sales.max], [undefined, undefined, undefined]);
        assert.equal(sales.distinct, 5);
        assert.doesNotMatch(described.text.split("\n")[0], /North|Region/, "the prose holds no name and no value");
        const rendered = await call(client, "render_view", { source: "sales", view: BY_REGION, format: "csv" });
        assert.deepEqual(rendered.data.withheld, ["rows", "columns", "bytes", "content"]);
        assert.equal(rendered.data.inline, undefined);
        assert.equal(rendered.data.summary, undefined);
        assert.equal(rendered.data.dataAsOf, FILE_TIME.toISOString().replace(".000Z", "Z"));
        assert.doesNotMatch(rendered.text, /North|\b20\b/);
    }));

test("show: values listed, and a small csv or json result comes back inline (and as a file)", () =>
    withServer({ fields: { Region: "show", Sales: "show" } }, async (client) => {
        const rendered = await call(client, "render_view", { source: "sales", view: BY_REGION, format: "csv" });
        assert.equal(rendered.data.withheld, undefined);
        assert.match(rendered.data.inline.text, /^Region,Sum of Sales\r?\n/);
        assert.match(rendered.data.inline.text, /North,15/);
        assert.deepEqual(rendered.data.summary, { rows: 5, columns: 2, sourceRows: 5, keptRows: 5, truncated: false });
        assert.equal(rendered.data.output.name, "sales.pivotkit-out.csv");
        const xlsx = await call(client, "render_view", { source: "sales", view: BY_REGION });
        assert.equal(xlsx.data.inline, undefined, "only csv and json come back inline");
    }));

test("an item check is a hint for a shown field and nothing for a summary one: no probing whether an item exists", () =>
    withServer({ fields: { Region: "show" } }, async (client) => {
        const shown = await call(client, "validate_view", { source: "sales", view: { rows: ["Region"], filters: [{ field: "Region", type: "in", items: ["north"] }] } });
        assert.deepEqual(shown.data.findings.filter((f) => f.code === "itemCase").map((f) => f.suggestion), ["North"]);
        const closed = await call(client, "validate_view", { source: "sales", view: { rows: ["Product"], filters: [{ field: "Product", type: "in", items: ["a"] }] } });
        assert.deepEqual(closed.data.findings.filter((f) => f.code === "itemCase"), []);
    }));

test("a full list of findings says nothing of a summary field's items either", () =>
    withServer({ fields: { Region: "show" } }, async (client) => {
        const guess = async (item) => {
            const filters = [{ field: "Region", type: "in", items: Array.from({ length: 100 }, () => "north") }, { field: "Product", type: "in", items: [item] }];
            const { data } = await call(client, "validate_view", { source: "sales", view: { rows: ["Region"], filters } });
            return data.findings;
        };
        const there = await guess("a");
        assert.deepEqual(there, await guess("zz"));
        assert.ok(!there.some((f) => f.code === "tooManyIssues"));
    }));

test("policy switches: no counts, no row count, default hide with one shown field, inline off", () =>
    withServer({ default: "hide", fields: { Region: "show" }, counts: false, rows: false, inline: false }, async (client) => {
        const described = await call(client, "describe_source", { source: "sales" });
        assert.deepEqual(described.data.fields.map((f) => f.name), ["Region"]);
        assert.equal(described.data.hiddenFields, 5);
        assert.equal(described.data.rows, null);
        assert.equal(described.data.fields[0].distinct, undefined);
        const rendered = await call(client, "render_view", { source: "sales", view: { rows: ["Region"] }, format: "csv" });
        assert.equal(rendered.data.inline, undefined);
        // every field shown or hidden for every caller: an open source, whose report gets a plain link
        assert.match(rendered.data.output.name, /^[A-Za-z0-9_-]{22}-sales\.pivotkit-out\.csv$/);
        assert.equal(rendered.data.output.bound, "none");
    }));

test("without an output directory: a withheld result is refused, not shown; a shown one comes back inline", async () => {
    const dir = workspace();
    const server = await httpServer({ sources: { sales: { file: "data/sales.csv", policy: { fields: { Region: "show" } } } }, baseDir: dir });
    try {
        const { client, close } = await httpClient(server.url);
        const xlsx = await call(client, "render_view", { source: "sales", view: { rows: ["Region"] } });
        assert.match(xlsx.text, /^NO_OUTPUT: this server has no output directory/);
        const closed = await call(client, "render_view", { source: "sales", view: BY_REGION, format: "csv" });
        assert.match(closed.text, /^NO_OUTPUT: the view uses a field whose values may not be shown/);
        const open = await call(client, "render_view", { source: "sales", view: { rows: ["Region"] }, format: "json" });
        assert.equal(open.data.output, null);
        assert.ok(open.data.inline.text.includes("North"));
        await close();
    } finally {
        await server.close();
    }
});

/** 60 customers with salaries: more chart categories than a chart draws. */
const PEOPLE = ["Name,Dept,Salary", ...Array.from({ length: 60 }, (_, i) => `Person ${i},${i % 3 ? "Sales" : "HR"},${1000 + i}`)].join("\n") + "\n";

// Holes one review found (they lived in findings.test.js): each test from here on failed before its fix.
test("a padded or differently cased field name is the same field for the policy: no item hint for a summary field", () => {
    const dir = workspace();
    return mcpSession({ sources: { sales: { file: "data/sales.csv", policy: { default: "show", fields: { Customer: "summary" } } } }, baseDir: dir }, async (client) => {
        for (const field of [" Customer", "Customer ", "CUSTOMER"]) {
            const r = await call(client, "validate_view", { source: "sales", view: { rows: ["Region"], filters: [{ field, type: "in", items: ["alice example"], blanks: "exclude" }] } });
            assert.deepEqual(r.data.findings.filter((f) => f.code === "itemCase"), [], field);
            assert.doesNotMatch(r.text, /Alice Example/, field);
        }
    });
});

test("a cut chart and a limit say no count for a view over a summary field", () => {
    const dir = workspace({ "people.csv": PEOPLE });
    return mcpSession({ sources: { people: { file: "data/people.csv", policy: { fields: { Dept: "show" } } } }, output: { dir: "out" }, limits: { groups: 20 }, baseDir: dir }, async (client) => {
        const chart = await call(client, "render_view", { source: "people", view: { rows: ["Dept"], values: [{ field: "Salary", agg: "sum" }], display: "chart" }, format: "svg" });
        assert.equal(chart.isError, false);
        const many = await call(client, "render_view", { source: "people", view: { rows: ["Name"] }, format: "csv" });
        assert.match(many.text, /^LIMIT_EXCEEDED: the report is over a limit of the server \(limits\.groups\)/);
        // the message ends with the call's id (random letters and digits, no count): the rest holds no count
        const [message, id] = many.text.split(/ \(request id ([A-Za-z0-9_-]{11})\)$/);
        assert.match(id ?? "", /^[A-Za-z0-9_-]{11}$/, many.text);
        assert.doesNotMatch(message, /\d{2}/);
    });
});

test("an xlsx with too many columns says no count for a view over a summary field", () => {
    const rows = Array.from({ length: 16_500 }, (_, i) => `${i},${i < 3 ? "Ada" : "Bob"}`);
    const dir = workspace({ "wide.csv": `Id,Customer\n${rows.join("\n")}\n` });
    return mcpSession({ sources: { wide: { file: "data/wide.csv" } }, output: { dir: "out" }, baseDir: dir }, async (client) => {
        const guess = async (customer) => {
            const view = { cols: ["Id"], values: [{ agg: "count" }], filters: [{ field: "Customer", type: "in", items: [customer], not: true, blanks: "include" }] };
            const { text } = await call(client, "render_view", { source: "wide", view, format: "xlsx" });
            return text.replace(/ \(request id [A-Za-z0-9_-]{11}\)$/, "");
        };
        const there = await guess("Ada");
        assert.equal(there, await guess("Eve"));
        assert.match(there, /^LIMIT_EXCEEDED: the report has too many columns for an Excel sheet/);
        assert.doesNotMatch(there, /\d/);
    });
});

test("chartCut and tableCut findings are left out for a view over a summary field", () => {
    const dir = workspace({ "people.csv": PEOPLE });
    return mcpSession({ sources: { people: { file: "data/people.csv", policy: { fields: { Dept: "show" } } } }, output: { dir: "out" }, baseDir: dir }, async (client) => {
        const r = await call(client, "render_view", { source: "people", view: { rows: ["Name"], values: [{ field: "Salary", agg: "sum" }], display: "chart" }, format: "svg" });
        assert.equal(r.data.ok, true);
        assert.deepEqual(r.data.findings.filter((f) => f.code === "chartCut"), []);
        assert.doesNotMatch(r.text, /\b(60|50) of\b/);
    });
});

test("a file: source gets the hints about its items, as its fields' levels allow", () => {
    const dir = workspace();
    return mcpSession({ files: { allowDirs: ["data"] }, policy: { fields: { Region: "show" } }, baseDir: dir }, async (client) => {
        const filters = ["Region", "Product"].map((field) => ({ field, type: "in", items: ["north", "Nort", "a"], blanks: "exclude" }));
        const { data } = await call(client, "validate_view", { source: "file:sales.csv", view: { rows: ["Region"], filters, sort: [{ field: "Region", by: "custom" }, { field: "Product", by: "custom" }] } });
        assert.deepEqual(data.findings.map((f) => [f.code, f.field]), [["itemCase", "Region"], ["sortNoItems", "Region"], ["itemUnknown", "Region"], ["itemUnknown", "Region"]]);
    });
});

test("a file: path to an operator source's file is that source: its scopes and its hidden fields hold", () => {
    const dir = workspace();
    const options = { sources: { pay: { file: "data/sales.csv", scopes: ["payroll"], policy: { fields: { Customer: "hide" } } } }, files: { allowDirs: ["data"] }, auth: { mode: "token", tokens: [{ name: "other", env: "T1", scopes: [] }, { name: "payroll", env: "T2", scopes: ["payroll"] }] }, baseDir: dir };
    const token = "a-test-token-that-is-long-enough-0123456789";
    return mcpSession(
        options,
        async (client, server) => {
            const denied = await call(client, "describe_source", { source: "file:sales.csv" });
            assert.match(denied.text, /^FILE_NOT_AVAILABLE/);
            const payroll = await httpClient(server.url, { token: `${token}2` });
            const allowed = await call(payroll.client, "describe_source", { source: "file:sales.csv" });
            assert.equal(allowed.data.hiddenFields, 1);
            assert.ok(!allowed.data.fields.some((f) => f.name === "Customer"));
            await payroll.close();
        },
        { PIVOTKIT_MCP_TOKEN: `${token}1`, T1: `${token}1`, T2: `${token}2` }
    );
});

test("a code source counts its hidden fields", async () => {
    const dir = workspace();
    const context = await createMcpContext({ sources: { hr: { load: async () => [{ Name: "A", Dept: "X", Salary: 1 }], policy: { fields: { Name: "hide" } } } }, baseDir: dir }, { stderr: { write() {} } });
    try {
        const { computer, registry } = context;
        const resolved = await registry.resolve("hr", { scopes: null, client: "t" });
        const { hidden } = await computer.run("describe_source", { source: "hr" }, { spec: resolved.spec }, resolved.source);
        assert.equal(hidden, 1);
    } finally {
        await context.close();
    }
});
