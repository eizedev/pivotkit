// Which findings a view gets under the exposure policy, REST and MCP alike (both go through
// present()): a filter that keeps no rows is said for a view whose fields are all shown and never for
// one that touches a field the operator does not show; and suggest_view's draft does not change with
// what the policy keeps back (a date field's span, the distinct counts).
// Every finding code pivotkit-core and pivotkit-report make is classified for exposeFindings (#858):
// open (reaches every caller) or restricted (only as the policy allows), so a new code that tells
// whether a value exists does not pass by default.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { VIEW_ISSUES } from "pivotkit-core";
import { IMPORT_NOTE_CODES } from "pivotkit-core/import";
import { REPORT_ISSUE_CODES } from "pivotkit-report";
import { exposeFindings, resolvePolicy, withStats } from "pivotkit-server/policy";
import { BY_REGION, call, restServer, workspace } from "./helpers.js";

/** Orders with a Product column of `products` values (first, so a draft looks at it first) and a date column over a given span. */
function orders({ from, to, products }) {
    const start = Date.parse(from);
    const end = Date.parse(to);
    const lines = ["Product,Region,Sales,OrderDate"];
    for (let i = 0; i < 300; i++) {
        const day = new Date(start + ((end - start) * i) / 299).toISOString().slice(0, 10);
        lines.push(`P${i % products},${["North", "South", "West"][i % 3]},${i},${day}`);
    }
    return `${lines.join("\n")}\n`;
}

test("a filter that keeps no rows: a finding for a view of shown fields, none for a view that touches a summary field", async () => {
    const dir = workspace();
    const server = await restServer({ sources: { sales: { file: "data/sales.csv", policy: { default: "show" } }, closed: { file: "data/sales.csv", policy: { fields: { Region: "show" } } } }, output: { dir: "out" }, baseDir: dir });
    try {
        const view = { ...BY_REGION, filters: [{ field: "Region", type: "in", items: ["Nowhere"] }] };
        const open = await call(`${server.api}/views/render`, { body: { source: "sales", view, format: "csv" } });
        assert.equal(open.status, 200, JSON.stringify(open.data));
        const empty = open.data.findings.find((f) => f.code === "noRowsKept");
        assert.ok(empty, JSON.stringify(open.data.findings));
        assert.equal(empty.severity, "warning");
        assert.doesNotMatch(empty.message, /Nowhere/, "the finding names no item");
        // Sales is at summary: whether "Nowhere" is an item of Region stays unsaid
        const closed = await call(`${server.api}/views/render`, { body: { source: "closed", view, format: "csv" } });
        assert.equal(closed.status, 200, JSON.stringify(closed.data));
        assert.deepEqual(closed.data.findings.filter((f) => f.code === "noRowsKept"), []);
        // a filter that keeps rows says nothing
        const kept = await call(`${server.api}/views/render`, { body: { source: "sales", view: { ...BY_REGION, filters: [{ field: "Region", type: "in", items: ["North"] }] }, format: "csv" } });
        assert.deepEqual(kept.data.findings.filter((f) => f.code === "noRowsKept"), []);
    } finally {
        await server.close();
    }
});

test("suggest_view: under the default policy the draft reads counts as describe_source shows them", async () => {
    // Customer (many values) comes first: with the counts describe_source shows, the draft takes Region
    const lines = ["Customer,Region,Sales"];
    for (let i = 0; i < 300; i++) {
        lines.push(`C${i},${["North", "South", "West"][i % 3]},${i}`);
    }
    const dir = workspace({ "sales.csv": `${lines.join("\n")}\n` });
    const server = await restServer({ sources: { sales: { file: "data/sales.csv" } }, baseDir: dir });
    try {
        const draft = await call(`${server.api}/views/suggest`, { body: { source: "sales" } });
        assert.equal(draft.status, 200, JSON.stringify(draft.data));
        assert.equal(draft.data.picks.find((p) => p.part === "rows")?.field, "Region");
    } finally {
        await server.close();
    }
});

test("suggest_view: a summary date field's grouping, and the fields a draft takes under counts: false, do not change with the data (a shown date's grouping still follows its span)", async () => {
    const short = orders({ from: "2026-01-01", to: "2026-02-15", products: 3 });
    const long = orders({ from: "2020-01-01", to: "2025-12-31", products: 200 });
    const drafts = [];
    for (const data of [short, long]) {
        const dir = workspace({ "sales.csv": data });
        const server = await restServer({ sources: { dated: { file: "data/sales.csv", policy: { fields: { Region: "show" } } }, counted: { file: "data/sales.csv", policy: { default: "show", counts: false } } }, baseDir: dir });
        try {
            const dated = await call(`${server.api}/views/suggest`, { body: { source: "dated", layout: { cols: ["OrderDate"] } } });
            const counted = await call(`${server.api}/views/suggest`, { body: { source: "counted" } });
            assert.equal(dated.status, 200, JSON.stringify(dated.data));
            assert.equal(counted.status, 200, JSON.stringify(counted.data));
            drafts.push({ dated: dated.data, counted: counted.data });
        } finally {
            await server.close();
        }
    }
    const [a, b] = drafts;
    assert.deepEqual(a.dated.view.view.derived, b.dated.view.view.derived, "the grouping of a summary date says nothing of its span");
    assert.match(JSON.stringify(a.dated.view.view.derived), /yearQuarter/, "by quarter, whatever the span");
    // the date is shown here, so its grouping may follow its span: the fields picked may not follow the counts
    const fieldsOf = (d) => d.counted.picks.map((p) => [p.part, p.field]);
    assert.deepEqual(fieldsOf(a), fieldsOf(b), "the draft does not depend on counts the policy keeps back");
});

/** Findings that tell something of the data's values: only as the policy allows (FIELD_FINDINGS, VIEW_FINDINGS in src/policy.js). */
const RESTRICTED = ["itemCase", "itemUnknown", "sortNoItems", "filterEmpty", "noRowsKept", "chartCut", "tableCut"];
/**
 * Findings every caller gets. A view code the JSON Schema refuses depends on the view alone and is
 * open without a listing here. The codes listed when this test came in are open as they were then;
 * a new one is read before it goes in either list.
 */
const OPEN = [
    // the view's, beyond its schema
    "notJson", "tooLarge", "noMigration", "itemType", "unknownField", "placedTwice", "groupingNameTaken", "groupingNoSource",
    "binsNeedNumber", "groupingNeedsDate", "aggregatorType", "unknownFormat", "showAsNotAdditive", "showAsNotNumber",
    "conditionalNotNumber", "filterFieldType", "blanksUnspecified", "filterNotNumber", "filterPrecision", "filterCompareValue",
    "sortedTwice", "sortColumn", "collapsedPath", "unknownLocale", "unknownTimeZone", "timeZoneMismatch", "tooManyIssues",
    "labelTwice", "labelTaken",
    // the report's
    "chartUnavailable", "chartNotInXlsx", "viewFile",
    // how a file was read (most are "info", which exposeFindings leaves out anyway)
    ...IMPORT_NOTE_CODES,
    // a layout's notes (suggest.js, LayoutNote)
    "noSuggestion", "dateGrouped", "unusedGroup", "unusedMap"
];
/** The codes of suggest_view's picks: why a field was picked, not findings. */
const PICKS = ["category", "date", "secondCategory", "firstNumber", "countRows"];

test("every finding code of core and report is open or restricted, and exposeFindings treats it so (#858)", () => {
    const schema = Object.keys(VIEW_ISSUES).filter((code) => /** @type {any} */ (VIEW_ISSUES)[code].schema);
    const known = new Set([...schema, ...OPEN, ...RESTRICTED]);
    assert.deepEqual(OPEN.filter((code) => RESTRICTED.includes(code)), [], "a code is open or restricted, not both");
    // the catalogs, and the codes core and report write as literals (the layout notes, itemUnknown)
    const literals = ["pivotkit-core", "pivotkit-report"].flatMap((pkg) =>
        readdirSync(new URL(`../../${pkg}/src/`, import.meta.url), { recursive: true })
            .filter((name) => String(name).endsWith(".js"))
            .flatMap((name) => [...readFileSync(new URL(`../../${pkg}/src/${String(name).replaceAll("\\", "/")}`, import.meta.url), "utf8").matchAll(/\bcode: "([a-zA-Z]+)"/g)].map((m) => m[1]))
    );
    const all = [...Object.keys(VIEW_ISSUES), ...REPORT_ISSUE_CODES, ...IMPORT_NOTE_CODES, ...literals.filter((code) => !PICKS.includes(code))];
    assert.deepEqual([...new Set(all)].filter((code) => !known.has(code)), [], "classify each new code in OPEN or RESTRICTED");
    // a policy that shows Region's values to nobody: the restricted codes go, the open ones stay
    const policy = withStats(resolvePolicy({}, { fields: { Region: "summary" } }), { rows: 10, fields: { region: { type: "string", distinct: 3, minRows: 100, maxLength: 7, looks: [] } } });
    const finding = (code) => ({ severity: "warning", code, path: "", message: code, field: "Region" });
    assert.deepEqual(exposeFindings(RESTRICTED.map(finding), policy, ["Region"]), []);
    assert.deepEqual(exposeFindings([...schema, ...OPEN].map(finding), policy, ["Region"]).map((f) => f.code), [...schema, ...OPEN]);
});

test("sortNoItems tells of every value of a field, so only a field whose values are all listed has it (#1410)", () => {
    const stats = (distinct) => ({ rows: 100, fields: { region: { type: "string", distinct, minRows: 100, maxLength: 7, looks: [] } } });
    const reaches = (options, distinct) => exposeFindings([{ severity: "warning", code: "sortNoItems", path: "sort[0]", message: "x", field: "Region" }], withStats(resolvePolicy({}, options), stats(distinct)), ["Region"]).length === 1;
    assert.equal(reaches({ fields: { Region: "show" }, items: 5 }, 3), true);
    assert.equal(reaches({ fields: { Region: "values" }, items: 5 }, 3), true);
    assert.equal(reaches({ fields: { Region: "show" }, items: 5 }, 12), false, "more values than the list names");
    assert.equal(reaches({ fields: { Region: "show" }, items: 5, counts: false }, 3), false, "nobody is told that the list is complete");
    assert.equal(reaches({ fields: { Region: "summary" }, items: 5 }, 3), false);
});
