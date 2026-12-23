// The operation table shared by the CLI, the MCP server and a REST service: every operation runs on
// real rows through a front end's env, and what it returns is what its output schema says.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Validator } from "@cfworker/json-schema";
import { ISSUE_CAP, OUTSIDE_LIMITS, computePivot, encode, toGrid } from "pivotkit-core";
import { RENDER_FORMATS, render } from "pivotkit-report";
import { OPERATIONS, OPERATION_ERRORS, OPERATION_NAMES, OperationError, VIEW_GUIDE, checkInput, exampleViews, findingOf } from "pivotkit-report/operations";
import { inlineOf } from "../src/operations/render-view.js";
import { viewFindings } from "../src/operations/view-findings.js";
import { FIXED, HOSTILE, SALES, echarts } from "./fixtures.js";
import { longKeys, longTexts } from "../../../tests/long-keys.js";

const ORDERS = SALES.map((r) => ({ ...r, Sales: r.Units * r.Price, OrderDate: r.Date }));
const encoded = encode(ORDERS, { timeZone: "UTC" });
const env = { data: async (id) => ({ data: encoded, name: `${id}.csv`, notes: [] }), sources: async () => [{ id: "sales", title: "Sales", kind: "source", link: true, schedulable: true }], link: async () => ({ url: "https://reports.example.com/sales#/tab" }), echarts, ...FIXED };

/** Checks an operation's result against its output schema (draft 2020-12, as MCP's SDK reads it). */
function conforms(name, result) {
    const outcome = new Validator(/** @type {any} */ (OPERATIONS[name].output), "2020-12", false).validate(result);
    assert.ok(outcome.valid, `${name}: ${JSON.stringify(outcome.errors.slice(0, 3))}`);
}

test("every operation has its words, schemas without $schema, an HTTP route of its own and only known needs", () => {
    const routes = new Set();
    for (const name of OPERATION_NAMES) {
        const op = OPERATIONS[name];
        assert.equal(op.name, name);
        assert.match(name, /^[a-z]+(_[a-z]+)+$/);
        assert.ok(op.title && op.description.length > 40, name);
        for (const schema of [op.input, op.output]) {
            assert.equal(schema.type, "object");
            assert.ok(!("$schema" in schema));
            assert.doesNotThrow(() => new Validator(/** @type {any} */ (schema), "2020-12"));
        }
        assert.equal(op.input.additionalProperties, false, `${name}: input takes no other keys`);
        const route = `${op.http.method} ${op.http.path}`;
        assert.ok(!routes.has(route), route);
        routes.add(route);
        for (const need of op.needs) {
            assert.ok(["data", "sources", "link", "template"].includes(need), `${name} needs ${need}`);
        }
    }
});

test("the view guide's examples and the examples built from a source's fields are valid views without findings", async () => {
    for (const { title, view } of [...VIEW_GUIDE.examples, ...exampleViews(encoded.schema.fields)]) {
        const { result } = await OPERATIONS.validate_view.run({ source: "sales", view }, env);
        assert.deepEqual(result.findings, [], title);
        assert.equal(result.valid, true, title);
    }
    assert.ok(exampleViews(encoded.schema.fields).length >= 3);
    // an identifier is counted, never summed: the examples take another number field, or count
    const ids = exampleViews([{ name: "Region", type: "string" }, { name: "OrderID", type: "number" }, { name: "Order No", type: "number" }, { name: "Sales", type: "number" }]);
    assert.deepEqual(ids[0].view.values, [{ field: "Sales", agg: "sum" }]);
    assert.deepEqual(exampleViews([{ name: "Region", type: "string" }, { name: "customer_id", type: "number" }])[0].view.values, [{ agg: "count" }]);
    assert.deepEqual(exampleViews([{ name: "Region", type: "string" }, { name: "Paid", type: "number" }])[0].view.values, [{ field: "Paid", agg: "sum" }]);
    assert.deepEqual(exampleViews([]), []);
    // the guide names every filter type and grouping the engine knows
    for (const word of [...VIEW_GUIDE.catalog.filterTypes, "yearQuarter", "latest"]) {
        assert.ok(VIEW_GUIDE.text.includes(word), word);
    }
});

test("validate_view: a misspelt field is an error with the name meant; the fields the view uses are listed", async () => {
    const { result } = await OPERATIONS.validate_view.run({ source: "sales", view: { rows: ["Regoin"], values: [{ field: "Sales", agg: "sum" }] } }, env);
    conforms("validate_view", result);
    assert.equal(result.valid, false);
    assert.deepEqual(result.findings.map((f) => [f.code, f.path, f.suggestion]), [["unknownField", "rows[0]", "Region"]]);
    // the fields as the data spells them: a name the data does not have is no use
    assert.deepEqual(result.uses, ["Sales"]);
    const broken = await OPERATIONS.validate_view.run({ source: "sales", view: "{ not json" }, env);
    assert.deepEqual(broken.result.findings.map((f) => f.code), ["viewFile"]);
    await assert.rejects(OPERATIONS.validate_view.run({ source: "sales", view: { rows: ["x".repeat(1_000_001)] } }, env), (e) => e instanceof OperationError && e.code === "LIMIT_EXCEEDED" && e.status === 413);
});

test("describe_source: names, types and counts by default; values only when asked for; examples from its own fields", async () => {
    const plain = (await OPERATIONS.describe_source.run({ source: "sales" }, env)).result;
    conforms("describe_source", plain);
    const units = plain.fields.find((f) => f.name === "Units");
    assert.equal(units.min, undefined);
    assert.deepEqual(plain.fields.find((f) => f.name === "Region").items, []);
    assert.doesNotMatch(units.text, /from/);
    assert.ok(plain.examples.every((e) => typeof e.title === "string"));
    const rich = (await OPERATIONS.describe_source.run({ source: "sales", items: 2 }, env)).result;
    assert.deepEqual(rich.fields.find((f) => f.name === "Region").items, ["North", "South"]);
    assert.equal(rich.fields.find((f) => f.name === "Units").min, 1);
});

test("describe_view: the view in words, its findings and the fields it uses", async () => {
    const { result } = await OPERATIONS.describe_view.run({ source: "sales", view: VIEW_GUIDE.examples[1].view }, env);
    conforms("describe_view", result);
    assert.equal(result.valid, true);
    assert.match(result.description.text, /sum of Sales by Region across Quarter/);
    assert.deepEqual(result.uses, ["Region", "OrderDate", "Sales"]);
});

test("render_view: a file of the format asked for (xlsx by default), its summary; a view with errors makes no file", async () => {
    const xlsx = await OPERATIONS.render_view.run({ source: "sales", view: VIEW_GUIDE.examples[0].view }, env);
    conforms("render_view", xlsx.result);
    assert.equal(xlsx.result.format, "xlsx");
    assert.deepEqual([...xlsx.file.bytes.subarray(0, 2)], [0x50, 0x4b]);
    assert.equal(xlsx.file.extension, "xlsx");
    // North, South, West, the blank region and the grand total
    assert.deepEqual(xlsx.result.summary, { rows: 5, columns: 2, sourceRows: 8, keptRows: 8, truncated: false });
    const csv = await OPERATIONS.render_view.run({ source: "sales", view: VIEW_GUIDE.examples[0].view, format: "csv", name: "by region" }, env);
    assert.equal(csv.file.name, "by region");
    assert.match(new TextDecoder().decode(csv.file.bytes), /North,/);
    const svg = await OPERATIONS.render_view.run({ source: "sales", view: { ...VIEW_GUIDE.examples[0].view, display: "chart" }, format: "svg" }, env);
    assert.match(new TextDecoder().decode(svg.file.bytes), /^<svg/);
    const bad = await OPERATIONS.render_view.run({ source: "sales", view: { rows: ["Nope"] } }, env);
    conforms("render_view", bad.result);
    assert.equal(bad.result.ok, false);
    assert.equal(bad.file, undefined);
    await assert.rejects(OPERATIONS.render_view.run({ source: "sales", view: {}, format: "pdf" }, env), (e) => e.code === "INVALID_INPUT");
    await assert.rejects(OPERATIONS.render_view.run({ source: "sales", view: {} }, { ...env, data: async () => ({ data: encoded.schema.fields, name: "x" }) }), (e) => e.code === "INVALID_INPUT");
});

test("render_view: a file's name loses its extension (pivotkit-core's withoutExtension), a source's own name keeps its dots", async () => {
    const view = VIEW_GUIDE.examples[0].view;
    const nameOf = async (name, nameIsFile) => (await OPERATIONS.render_view.run({ source: "sales", view, format: "csv" }, { ...env, data: async () => ({ data: encoded, name, nameIsFile }) })).file.name;
    assert.equal(await nameOf("quarter.csv", true), "quarter");
    assert.equal(await nameOf("Q1 v2.5 report", true), "Q1 v2.5 report");
    assert.equal(await nameOf("orders.v2", false), "orders.v2");
    assert.equal(await nameOf("Report v2.5", undefined), "Report v2.5");
    // the stem in any script; "report" only when nothing is left
    assert.equal(await nameOf("報告.csv", true), "報告");
    assert.equal(await nameOf(".csv", true), "report");
    // longer than 8 characters: no extension
    assert.equal(await nameOf("notes.backup2024x", true), "notes.backup2024x");
    assert.equal(await nameOf("", undefined), "report");
});

test("render_view: a name that ends with the format's own extension does not get it twice; nothing else comes off", async () => {
    const view = VIEW_GUIDE.examples[0].view;
    const fileOf = async (name, format) => (await OPERATIONS.render_view.run({ source: "sales", view, format }, { ...env, data: async () => ({ data: encoded, name }) })).file;
    const named = async (name, format) => {
        const file = await fileOf(name, format);
        return `${file.name}.${file.extension}`;
    };
    assert.equal(await named("sales.csv", "csv"), "sales.csv");
    assert.equal(await named("SALES.CSV", "csv"), "SALES.csv");
    assert.equal(await named("sales.csv", "xlsx"), "sales.csv.xlsx");
    assert.equal(await named("orders.v2", "csv"), "orders.v2.csv");
    assert.equal(await named("sales.xlsx.csv", "xlsx"), "sales.xlsx.csv.xlsx");
    // the name asked for and the title follow the same rule; only the extension is no name
    assert.equal((await OPERATIONS.render_view.run({ source: "sales", view, format: "html", name: "Q3.html" }, env)).file.name, "Q3");
    assert.equal((await OPERATIONS.render_view.run({ source: "sales", view, format: "csv", title: "Q3.2026" }, env)).file.name, "Q3.2026");
    assert.equal((await fileOf(".csv", "csv")).name, ".csv");
});

test("create_link: the view in the fragment of the source's page, the page's own fragment kept; no link without a page or for a broken view", async () => {
    const { result } = await OPERATIONS.create_link.run({ source: "sales", view: VIEW_GUIDE.examples[0].view, name: "By region" }, env);
    conforms("create_link", result);
    assert.match(result.url, /^https:\/\/reports\.example\.com\/sales#\/tab&pivot=1\./);
    const { readViewLink } = await import("pivotkit-core/link");
    const back = readViewLink(new URL(result.url).hash, null);
    assert.deepEqual([back.name, back.src, back.view.rows], ["By region", { id: "sales" }, ["Region"]]);
    const broken = await OPERATIONS.create_link.run({ source: "sales", view: { rows: ["Nope"] } }, env);
    assert.deepEqual([broken.result.ok, broken.result.url], [false, undefined]);
    await assert.rejects(OPERATIONS.create_link.run({ source: "sales", view: {} }, { ...env, link: async () => null }), (e) => e.code === "NO_LINK" && e.status === 409);
});

test("draft_schedule: a draft document and its file, never an address as recipient; a handed-in file cannot be scheduled", async () => {
    const input = { source: "sales", view: VIEW_GUIDE.examples[0].view, name: "Weekly sales", formats: ["xlsx"], every: { unit: "week", weekday: "mon", at: "07:00", timeZone: "Europe/Berlin" }, recipients: ["Sales team"] };
    const { result, file } = await OPERATIONS.draft_schedule.run(input, env);
    conforms("draft_schedule", result);
    assert.equal(result.draft.status, "draft");
    assert.deepEqual(result.draft.schedule, { every: "week", at: "07:00", weekday: "mon", timeZone: "Europe/Berlin" });
    assert.equal(result.draft.created, "2026-11-13T10:00:00.000Z");
    assert.deepEqual(JSON.parse(new TextDecoder().decode(file.bytes)), result.draft);
    // the draft's file name: its own extension "report.json" is not added twice, "json" alone is part of the name
    const draftName = async (name) => (await OPERATIONS.draft_schedule.run({ ...input, name }, env)).file.name;
    assert.equal(await draftName("weekly.report.json"), "weekly");
    assert.equal(await draftName("Weekly.Report.JSON"), "Weekly");
    assert.equal(await draftName("weekly.json"), "weekly.json");
    for (const to of ["boss@example.com", "https://evil.example", "mailto:x", "a\\b"]) {
        await assert.rejects(OPERATIONS.draft_schedule.run({ ...input, recipients: [to] }, env), (e) => e.code === "INVALID_INPUT", to);
    }
    await assert.rejects(OPERATIONS.draft_schedule.run({ ...input, every: { unit: "week", at: "07:00" } }, env), (e) => e.code === "INVALID_INPUT");
    await assert.rejects(OPERATIONS.draft_schedule.run({ ...input, every: { ...input.every, timeZone: "Mars/Base" } }, env), (e) => e.code === "INVALID_INPUT");
    await assert.rejects(OPERATIONS.draft_schedule.run(input, { ...env, data: async () => ({ data: encoded, name: "x", schedulable: false }) }), (e) => e.code === "NOT_SCHEDULABLE");
});

test("create_link and draft_schedule take a layout instead of a view: exactly one of them, as render_view does", async () => {
    // a layout with groups cannot be passed as a view (groups is no view key): the link carries the view it makes
    const layout = { rows: ["Region"], cols: ["Date"], values: [{ field: "Sales" }], groups: [{ field: "Date", by: "year" }] };
    for (const name of ["create_link", "draft_schedule"]) {
        const schema = /** @type {any} */ (OPERATIONS[name].input);
        assert.ok(schema.properties.layout?.properties?.groups, `${name}: the layout of the schema is the operations' LAYOUT`);
        assert.ok(!schema.required.includes("view"), `${name}: view is optional (a layout stands in for it)`);
    }
    const { result } = await OPERATIONS.create_link.run({ source: "sales", layout }, env);
    conforms("create_link", result);
    assert.equal(result.ok, true);
    const { readViewLink } = await import("pivotkit-core/link");
    const back = readViewLink(new URL(result.url).hash, null);
    assert.deepEqual(back.view.rows, ["Region"]);
    assert.deepEqual(back.view.values, [{ field: "Sales", agg: "sum" }]);
    assert.equal(back.view.derived?.[0]?.field, "Date");
    assert.equal(back.view.derived?.[0]?.by, "year");
    // the link's name: the one asked for, else the layout's
    assert.equal(back.name.length > 0, true);
    assert.equal(readViewLink(new URL((await OPERATIONS.create_link.run({ source: "sales", layout, name: "Sales by year" }, env)).result.url).hash, null).name, "Sales by year");

    const draftInput = { source: "sales", layout, name: "Weekly sales", formats: ["xlsx"], every: { unit: "day", at: "07:00" }, recipients: ["Sales team"] };
    const draft = await OPERATIONS.draft_schedule.run(draftInput, env);
    conforms("draft_schedule", draft.result);
    assert.equal(draft.result.ok, true);
    assert.deepEqual(draft.result.draft.view.view.rows, ["Region"]);
    assert.equal(draft.result.draft.view.view.derived[0].by, "year");

    for (const [name, input] of [["create_link", { source: "sales" }], ["draft_schedule", { ...draftInput, layout: undefined }]]) {
        await assert.rejects(OPERATIONS[name].run(input, env), (e) => e.code === "INVALID_INPUT" && e.message === "input needs a view or a layout", name);
        await assert.rejects(OPERATIONS[name].run({ ...input, view: VIEW_GUIDE.examples[0].view, layout }, env), (e) => e.code === "INVALID_INPUT" && e.message === "input takes a view or a layout, not both", name);
    }
    // no page to link to: NO_LINK before the data is read, a layout or not
    let read = 0;
    await assert.rejects(OPERATIONS.create_link.run({ source: "sales", layout }, { ...env, link: async () => null, data: async (id) => (read++, env.data(id)) }), (e) => e.code === "NO_LINK");
    assert.equal(read, 0);
});

test("findings carry no control or direction characters and are capped; every error code has an HTTP status", () => {
    for (const text of HOSTILE) {
        const f = findingOf({ severity: "warning", code: "x", path: text, message: `${text}\u202e${"y".repeat(500)}`, params: { suggestion: text } });
        for (const part of [f.path, f.message, f.suggestion]) {
            // eslint-disable-next-line no-control-regex
            assert.doesNotMatch(part, /[\u0000-\u001f\u007f\u202e]/);
            assert.ok(part.length <= 200);
        }
    }
    for (const [code, status] of Object.entries(OPERATION_ERRORS)) {
        assert.ok(Number.isInteger(status) && status >= 400 && status < 600, code);
        assert.equal(new OperationError(/** @type {any} */ (code), "m").status, status);
    }
});

test("every run checks its input against its schema first: a front end without a validator gets INVALID_INPUT with the place, never a TypeError", async () => {
    const draft = { source: "sales", view: VIEW_GUIDE.examples[0].view, name: "x", formats: ["xlsx"], every: { unit: "day", at: "07:00" }, recipients: ["Team"] };
    const cases = [
        ["draft_schedule", { ...draft, recipients: undefined }, /input needs recipients/],
        ["draft_schedule", { ...draft, recipients: [] }, /input.recipients must have at least 1 items/],
        ["draft_schedule", { ...draft, every: { unit: "day", at: "7am" } }, /input.every.at is not in the expected form/],
        ["draft_schedule", { ...draft, formats: ["xlsx", "xlsx"] }, /input.formats must not repeat/],
        ["render_view", { source: "sales", view: {}, format: "pdf" }, /input.format must be one of/],
        ["render_view", { source: "sales", view: {}, path: "/etc/passwd" }, /input has no key "path"/],
        ["validate_view", { view: {} }, /input needs source/],
        ["validate_view", { source: "", view: {} }, /input.source must have at least 1 characters/],
        ["describe_source", { source: "sales", items: 1.5 }, /input.items must be integer/],
        ["validate_view", null, /input must be object/]
    ];
    for (const [name, input, message] of cases) {
        await assert.rejects(OPERATIONS[name].run(/** @type {any} */ (input), env), (e) => e instanceof OperationError && e.code === "INVALID_INPUT" && message.test(e.message), `${name} ${message}`);
    }
    assert.ok(Object.isFrozen(OPERATIONS.render_view));
    assert.doesNotThrow(() => checkInput(OPERATIONS.render_view.input, { source: "s", view: "{}", format: "csv" }));
});

test("every input schema uses only keywords checkInput enforces, so REST and the CLI check what MCP's validator checks", () => {
    // what checkInput reads, and the annotations no validator enforces
    const ENFORCED = new Set(["type", "enum", "required", "properties", "additionalProperties", "items", "minLength", "maxLength", "pattern", "minimum", "maximum", "minItems", "maxItems", "uniqueItems", "maxProperties"]);
    const ANNOTATIONS = new Set(["description", "default", "title", "examples"]);
    const walk = (schema, path) => {
        for (const key of Object.keys(schema)) assert.ok(ENFORCED.has(key) || ANNOTATIONS.has(key), `${path} uses ${key}, which checkInput does not check`);
        for (const [name, sub] of Object.entries(schema.properties ?? {})) walk(sub, `${path}.${name}`);
        if (schema.items) walk(schema.items, `${path}[]`);
        if (schema.additionalProperties && typeof schema.additionalProperties === "object") walk(schema.additionalProperties, `${path}[*]`);
    };
    for (const [name, op] of Object.entries(OPERATIONS)) walk(op.input, name);
});

test("suggest_view: a draft view file from the source's fields, valid against it; a layout replaces the parts it gives", async () => {
    const { result } = await OPERATIONS.suggest_view.run({ source: "sales" }, env);
    conforms("suggest_view", result);
    assert.equal(result.ok, true);
    assert.equal(result.view.format, "pivotkit-view");
    assert.equal(result.view.name, "Draft: Sum of Units by Region and Date by month");
    assert.deepEqual(result.view.view.rows, ["Region"]);
    assert.deepEqual(result.view.view.cols, ["Date by month"]);
    assert.deepEqual(result.view.source.id, "sales");
    assert.deepEqual(result.picks.map((p) => [p.part, p.code]), [["rows", "category"], ["cols", "date"], ["values", "firstNumber"]]);
    // the picks name no value of the data (a date's span stays out), only field names
    assert.ok(!JSON.stringify(result.picks).includes("2024-12-31"), JSON.stringify(result.picks));
    const valid = await OPERATIONS.validate_view.run({ source: "sales", view: result.view }, env);
    assert.equal(valid.result.valid, true, JSON.stringify(valid.result.findings));
    const avg = await OPERATIONS.suggest_view.run({ source: "sales", layout: { values: [{ field: "Price", agg: "average" }] } }, env);
    assert.deepEqual(avg.result.view.view.rows, ["Region"]);
    assert.equal(avg.result.view.view.values[0].agg, "average");
    // fields only (a view file's source.fields): a draft without counts or spans
    const fieldsOnly = { ...env, data: async () => ({ data: [{ name: "Team", type: "string" }, { name: "Hours", type: "number" }], name: "fields", notes: [] }) };
    const draft = await OPERATIONS.suggest_view.run({ source: "x" }, fieldsOnly);
    assert.deepEqual(draft.result.view.view.rows, ["Team"]);
    // nothing to group by: an error finding, still a view
    const notes = { ...env, data: async () => ({ data: encode([{ Note: "a" }, { Note: "b" }]), name: "notes.csv", notes: [] }) };
    const none = await OPERATIONS.suggest_view.run({ source: "notes" }, notes);
    assert.equal(none.result.ok, false);
    assert.equal(none.result.findings[0].code, "noSuggestion");
});

test("render_view and validate_view take a layout instead of a view: the view it makes comes back", async () => {
    const csv = await OPERATIONS.render_view.run({ source: "sales", layout: { rows: ["region"], cols: ["OrderDate"], groups: [{ field: "OrderDate", by: "year" }], values: [{ field: "Sales" }] }, format: "csv" }, env);
    conforms("render_view", csv.result);
    assert.equal(csv.result.ok, true);
    assert.deepEqual(csv.result.view.rows, ["Region"]);
    assert.deepEqual(csv.result.view.cols, ["OrderDate by year"]);
    assert.match(new TextDecoder().decode(csv.file.bytes), /^OrderDate by year,2024,2025,2026,Grand Total\r\nRegion,Sum of Sales,,,\r\nNorth,,90,40,130\r$/m);
    const dated = await OPERATIONS.validate_view.run({ source: "sales", layout: { rows: ["Date"] } }, env);
    conforms("validate_view", dated.result);
    assert.deepEqual(dated.result.view.rows, ["Date by month"]);
    assert.equal(dated.result.findings.find((f) => f.code === "dateGrouped")?.severity, "info");
    const unknown = await OPERATIONS.validate_view.run({ source: "sales", layout: { rows: ["Regoin"] } }, env);
    assert.equal(unknown.result.valid, false);
    assert.equal(unknown.result.findings.find((f) => f.code === "unknownField")?.suggestion, "Region");
    const code = async (input) => {
        try {
            await OPERATIONS.validate_view.run(input, env);
        } catch (e) {
            return e instanceof OperationError ? e.code : String(e);
        }
        return "no error";
    };
    assert.equal(await code({ source: "sales" }), "INVALID_INPUT");
    assert.equal(await code({ source: "sales", view: { rows: ["Region"] }, layout: { rows: ["Region"] } }), "INVALID_INPUT");
    assert.equal(await code({ source: "sales", layout: { rows: ["Region"], sql: "x" } }), "INVALID_INPUT");
    assert.equal(await code({ source: "sales", layout: { map: { Region: 3 } } }), "INVALID_INPUT");
    assert.equal(await code({ source: "sales", layout: { rows: Array.from({ length: 100 }, (_, i) => `F${i}`) } }), "INVALID_INPUT");
    assert.equal(await code({ source: "sales", layout: { map: { Region: "Area", Product: "area" } } }), "INVALID_INPUT");
});

test("env.unknownItems: an item of an in filter that is none of a text field's values is itemUnknown with the closest value; another case stays itemCase; off by default", async () => {
    const view = { rows: ["Region"], filters: [{ field: "region", type: "in", items: ["North", "north", "Nort", "Zzzzzz"], blanks: "exclude" }, { field: "Units", type: "in", items: [999] }] };
    const codes = (r) => r.result.findings.filter((f) => f.code === "itemCase" || f.code === "itemUnknown").map((f) => [f.code, f.field, f.path, f.suggestion]);
    const on = await OPERATIONS.validate_view.run({ source: "sales", view }, { ...env, unknownItems: true });
    assert.deepEqual(codes(on), [
        ["itemCase", "Region", "filters[0].items", "North"],
        ["itemUnknown", "Region", "filters[0].items", "North"],
        ["itemUnknown", "Region", "filters[0].items", undefined]
    ]);
    assert.match(on.result.findings.find((f) => f.code === "itemUnknown").message, /item "Nort" is not one of the listed values of "Region"/);
    const off = await OPERATIONS.validate_view.run({ source: "sales", view }, env);
    assert.deepEqual(codes(off), [["itemCase", "Region", "filters[0].items", "North"]]);
    const rendered = await OPERATIONS.render_view.run({ source: "sales", view, format: "csv" }, { ...env, unknownItems: true });
    assert.equal(rendered.result.findings.filter((f) => f.code === "itemUnknown").length, 2);
});

test("env.unknownItems: at most ISSUE_CAP.perCode are said, one tooManyIssues counts the rest with the view's own, and a closed field counts nowhere", async () => {
    const over = ISSUE_CAP.perCode + 5;
    const items = Array.from({ length: over }, (_, i) => `zz${i}`);
    const filter = (field, list) => ({ field, type: "in", items: list, blanks: "exclude" });
    const findingsOf = async (filters, more = {}) => (await OPERATIONS.validate_view.run({ source: "sales", view: { version: 2, rows: ["Units"], filters } }, { ...env, unknownItems: true, ...more })).result.findings;
    const counted = (findings) => [findings.filter((f) => f.code === "itemUnknown").length, findings.filter((f) => f.code === "tooManyIssues").map((f) => f.message)];
    assert.deepEqual(counted(await findingsOf([filter("Region", items)])), [ISSUE_CAP.perCode, ["5 more issues left out"]]);
    const both = await findingsOf([filter("Region", [...items, ...items.map(() => "north")])]);
    assert.deepEqual(counted(both), [ISSUE_CAP.perCode, ["10 more issues left out"]]);
    assert.equal(both.at(-1).code, "tooManyIssues");
    const closed = { exposesItems: (field) => field === "Region" };
    assert.deepEqual(await findingsOf([filter("Region", ["Nort"]), filter("Product", items)], closed), await findingsOf([filter("Region", ["Nort"]), filter("Product", ["zz"])], closed));
    // a filter over the limit is no part of the view: that it is left out is said, not what it holds
    const many = await findingsOf([...Array.from({ length: OUTSIDE_LIMITS.filters }, () => filter("Region", ["North"])), filter("Region", ["zz"])]);
    assert.deepEqual(many.map((f) => f.code), ["tooMany"]);
});

test("env.exposesItems: anything but a function or nothing is refused, by every operation that reads a view", async () => {
    const view = { version: 2, rows: ["Region"] };
    for (const exposesItems of [null, false, true, {}]) {
        for (const [name, input] of [["validate_view", {}], ["describe_view", {}], ["render_view", { format: "csv" }]]) {
            await assert.rejects(OPERATIONS[name].run({ source: "sales", view, ...input }, { ...env, exposesItems: /** @type {any} */ (exposesItems) }), (e) => e.code === "INVALID_OPTION" && /env\.exposesItems/.test(e.message), `${name} ${exposesItems}`);
        }
        await assert.rejects(render(view, encode([{ Region: "North" }]), { format: "csv", itemHints: /** @type {any} */ (exposesItems) }), (e) => e.code === "INVALID_OPTION" && /field's name and an issue's code/.test(e.message));
    }
});

test("env.exposesItems: no operation looks up the items of a field it says no for", async () => {
    const encoded = encode([{ Region: "North", Product: "Pear", Units: 1 }]);
    const looked = [];
    const data = Object.assign(Object.create(encoded), { column: (name) => looked.push(name) && encoded.column(name) });
    const closed = { data: async () => ({ data, name: "sales" }), link: async () => ({ url: "https://reports.example.com/" }), unknownItems: true, exposesItems: (field) => field === "Product" };
    const filters = ["Region", "Product"].map((field) => ({ field, type: "in", items: ["north", "Nort", "pear"], blanks: "exclude" }));
    const sort = ["Region", "Product"].map((field) => ({ field, by: "custom" }));
    const [view, layout] = [{ version: 2, rows: ["Units"], filters, sort }, { rows: ["Units"], filters }];
    const schedule = { name: "Weekly", every: { unit: "day", at: "07:00" }, formats: ["csv"], recipients: ["Sales team"] };
    for (const [name, input] of [["validate_view", { view }], ["validate_view", { layout }], ["describe_view", { view }], ["suggest_view", { layout }], ["create_link", { view }], ["draft_schedule", { view, ...schedule }]]) {
        looked.length = 0;
        const { result } = await OPERATIONS[name].run({ source: "sales", ...input }, closed);
        assert.deepEqual([...new Set(result.findings.map((f) => f.field).filter(Boolean))], ["Product"], name);
        assert.equal(result.findings.some((f) => f.code === "sortNoItems"), "view" in input, name);
        // the description a draft starts from reads each column once, whatever the filters name
        assert.ok(looked.filter((field) => field === "Region").length <= ("layout" in input ? 1 : 0), `${name}: ${looked}`);
    }
    // only true is a yes
    const unsure = await OPERATIONS.validate_view.run({ source: "sales", view }, { ...closed, exposesItems: () => /** @type {any} */ (undefined) });
    assert.deepEqual(unsure.result.findings.filter((f) => f.field), []);
    // each code is asked for on its own
    const cased = await OPERATIONS.validate_view.run({ source: "sales", view }, { ...closed, exposesItems: (_field, code) => code === "itemCase" });
    assert.deepEqual([...new Set(cased.result.findings.filter((f) => f.field).map((f) => f.code))], ["itemCase"]);
});

test("env.exposesItems and render()'s itemHints: no format looks up the items of a field they say no for", async () => {
    const encoded = encode([{ Region: "North", Day: "2026-01-05", Units: 1 }, { Region: "South", Day: "2026-02-05", Units: 2 }], { types: { Day: "date" } });
    // a report filters the data, so it reads the column too: a look-up is told by where the read comes from
    let lookups = 0;
    const column = (name) => {
        lookups += name === "Region" && /\bitemHint\b/.test(String(new Error().stack)) ? 1 : 0;
        return encoded.column(name);
    };
    const data = Object.assign(Object.create(encoded), { column });
    // a date on Columns: "auto" draws bars by swapping rows and columns, from a pivot of its own
    const view = { version: 2, rows: ["Region"], cols: ["Day"], values: [{ field: "Units", agg: "sum" }], display: "both", filters: [{ field: "Region", type: "in", items: ["north", "South"], blanks: "exclude" }] };
    const runs = Object.keys(RENDER_FORMATS).flatMap((format) => (format === "html" ? ["on", "off"].map((chart) => ({ format, chart })) : [{ format }]));
    for (const run of runs) {
        const { chart, ...rest } = run;
        const byOperation = (open) => OPERATIONS.render_view.run({ source: "sales", view, ...run }, { ...env, data: async () => ({ data, name: "sales" }), unknownItems: true, exposesItems: () => open });
        const byRender = (open) => render(view, data, { ...rest, ...(chart ? { chart: chart === "on" } : {}), echarts, ...FIXED, itemHints: () => open });
        for (const made of [byOperation, byRender]) {
            lookups = 0;
            await made(true);
            assert.ok(lookups > 0, `${JSON.stringify(run)}: the count sees a look-up`);
            lookups = 0;
            const { file, body } = /** @type {any} */ (await made(false));
            assert.ok(file ?? body, JSON.stringify(run));
            assert.equal(lookups, 0, JSON.stringify(run));
        }
    }
    await assert.rejects(render(view, data, { format: "csv", itemHints: /** @type {any} */ (true) }), (e) => e.code === "INVALID_OPTION" && e.details.option === "itemHints");
});

test("checkInput: a text over its length says the limit, its own length and to shorten it", () => {
    assert.throws(() => checkInput(OPERATIONS.render_view.input, { source: "s", view: "{}", format: "csv", name: "n".repeat(81) }), (e) => e.code === "INVALID_INPUT" && e.message === "input.name must have at most 80 characters, not 81; shorten it");
});

test("render_view always guards a CSV: no input turns it off", async () => {
    const notes = { data: async () => ({ data: encode([{ Note: "=1+1", N: 1 }]), name: "notes.csv", notes: [] }) };
    const input = { source: "notes", layout: { rows: ["Note"], values: [{ field: "N", agg: "sum" }] }, format: "csv" };
    assert.match(new TextDecoder().decode((await OPERATIONS.render_view.run(input, notes)).file.bytes), /\n'=1\+1,1/);
    assert.equal(Object.hasOwn(OPERATIONS.render_view.input.properties, "formulaGuard"), false);
    assert.throws(() => checkInput(OPERATIONS.render_view.input, { ...input, formulaGuard: false }), /formulaGuard/);
});

test("render_view for a reader: numbers as the view shows them, one header row, the caller's locale for a layout", async () => {
    // 64 amounts of 0.1 and 0.2: their sum is 9.599999999999994 in floating point
    const rows = Array.from({ length: 64 }, (_, i) => ({ Region: ["East", "North"][(i >> 1) % 2], Product: ["A", "B"][(i >> 2) % 2], Amount: [0.1, 0.2][i % 2] }));
    const amounts = { data: async () => ({ data: encode(rows), name: "amounts.csv", notes: [] }) };
    const layout = { rows: ["Product"], cols: ["Region"], values: [{ field: "Amount", agg: "sum" }] };
    const full = await OPERATIONS.render_view.run({ source: "amounts", layout, format: "csv" }, amounts);
    assert.match(new TextDecoder().decode(full.file.bytes), /Grand Total,4\.8,4\.8,9\.59999999999999\r\n$/, "full precision unless asked");
    const shown = await OPERATIONS.render_view.run({ source: "amounts", layout, format: "csv", numbers: "shown", flatHeader: true, locale: "de-DE" }, amounts);
    conforms("render_view", shown.result);
    assert.equal(new TextDecoder().decode(shown.file.bytes), "Product;East;North;Gesamtergebnis\r\nA;2,4;2,4;4,8\r\nB;2,4;2,4;4,8\r\nGesamtergebnis;4,8;4,8;9,6\r\n");
    // a view's own locale comes first; the caller's is for a view that names none
    const english = await OPERATIONS.render_view.run({ source: "amounts", view: { version: 2, ...layout, formatting: { locale: "en-US" } }, format: "json", numbers: "shown", locale: "de-DE" }, amounts);
    assert.deepEqual(JSON.parse(new TextDecoder().decode(english.file.bytes)).rows.at(-1), { labels: ["Grand Total"], total: 2, collapsed: false, values: [4.8, 4.8, 9.6] });
    await assert.rejects(OPERATIONS.render_view.run({ source: "amounts", layout, format: "csv", locale: "not a locale!" }, amounts), (e) => e instanceof OperationError && e.code === "INVALID_INPUT" && /locale/.test(e.message));
    // a well-formed tag no Intl service knows would fall back to the machine's locale: refused
    await assert.rejects(OPERATIONS.render_view.run({ source: "amounts", layout, format: "csv", locale: "xx-XX" }, amounts), (e) => e instanceof OperationError && e.code === "INVALID_INPUT" && /locale/.test(e.message));
    assert.throws(() => checkInput(OPERATIONS.render_view.input, { source: "amounts", numbers: "rounded" }), /numbers/);
});

test("render_view with inline: the text beside the file keeps to env.limits too", async () => {
    const rows = Array.from({ length: 50 }, (_, i) => ({ Id: i, Amount: 1 / (i + 3) }));
    const env = { data: async () => ({ data: encode(rows), name: "amounts.csv", notes: [] }), limits: { exportText: 600 } };
    const layout = { rows: ["Id"], values: [{ field: "Amount", agg: "sum" }] };
    // the file with the few digits shown fits, the text with all digits does not
    const run = (inline) => OPERATIONS.render_view.run({ source: "amounts", layout, format: "csv", numbers: "shown", ...(inline ? { inline } : {}) }, env);
    assert.ok((await run()).file);
    await assert.rejects(run({ numbers: "full", maxCells: 1_000 }), (e) => e.code === "LIMIT_EXCEEDED" && /limits\.exportText/.test(e.message));
    const grid = toGrid(computePivot(encode(rows), layout));
    for (const format of ["csv", "json"]) {
        assert.throws(() => inlineOf(grid, format, { inline: {} }, { exportText: 50 }), (e) => e.code === "LIMIT_EXCEEDED", format);
        assert.ok(inlineOf(grid, format, { inline: {} }, { exportText: 5_000 }).inline.text, format);
    }
});

test("render_view with inline: the file as asked (full by default) and beside it the text for a reader, with the values shown as 0", async () => {
    const rows = [...Array.from({ length: 64 }, (_, i) => ({ Product: ["A", "B"][(i >> 2) % 2], Amount: [0.1, 0.2][i % 2] })), { Product: "C", Amount: 1e-9 }];
    const amounts = { data: async () => ({ data: encode(rows), name: "amounts.csv", notes: [] }) };
    const layout = { rows: ["Product"], values: [{ field: "Amount", agg: "sum" }] };
    const out = await OPERATIONS.render_view.run({ source: "amounts", layout, format: "json", inline: { numbers: "shown", maxCells: 100 } }, amounts);
    assert.deepEqual(JSON.parse(new TextDecoder().decode(out.file.bytes)).rows.at(-1).values, [9.60000000099999], "the file keeps full precision");
    assert.ok(!out.inline.text.includes("\n"), "one line");
    assert.deepEqual(JSON.parse(out.inline.text).rows.map((r) => r.values[0]), [4.8, 4.8, 0, 9.6]);
    assert.equal(out.inline.zeros, 1);
    // numbers given: the file and the text alike
    const shown = await OPERATIONS.render_view.run({ source: "amounts", layout, format: "csv", numbers: "shown", inline: { numbers: "shown", maxCells: 100 } }, amounts);
    assert.equal(new TextDecoder().decode(shown.file.bytes), shown.inline.text);
    // over maxCells: no text
    const over = await OPERATIONS.render_view.run({ source: "amounts", layout, format: "csv", inline: { numbers: "shown", maxCells: 2 } }, amounts);
    assert.equal(over.inline, undefined);
    // a locale with a numbering system of its own is refused: csv and json write Latin digits
    await assert.rejects(OPERATIONS.render_view.run({ source: "amounts", layout, format: "csv", locale: "ar-EG-u-nu-arab" }, amounts), (e) => e instanceof OperationError && e.code === "INVALID_INPUT" && /numbering/.test(e.message));
});

test("render_view reads its view once: written as JSON once, not again by render", async () => {
    let written = 0;
    const view = Object.defineProperty(structuredClone(VIEW_GUIDE.examples[0].view), "toJSON", {
        value() {
            written++;
            return { ...this };
        }
    });
    const out = await OPERATIONS.render_view.run({ source: "sales", view, format: "csv" }, env);
    assert.equal(out.result.ok, true);
    assert.equal(written, 1);
});

test("env.unknownItems finds long values of one length fast", async () => {
    const texts = longTexts(60);
    const data = encode(texts.map((Text) => ({ Text })));
    const view = { version: 2, rows: ["Text"], filters: [{ field: "Text", type: "in", items: ["none"] }] };
    const { keys, ofOneLength } = await longKeys(() => assert.equal(viewFindings([], view, data, /** @type {any} */ ({ unknownItems: true })).length, 1));
    assert.ok(keys >= 60 && ofOneLength <= 4, `${ofOneLength} of ${keys} keys of one length`);
});
