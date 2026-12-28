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
import { ISSUE_CAP, VIEW_ISSUES } from "pivotkit-core";
import { IMPORT_NOTE_CODES } from "pivotkit-core/import";
import { REPORT_ISSUE_CODES } from "pivotkit-report";
import { findingOf } from "pivotkit-report/operations";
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

/** A filter on the given items. */
const only = (field, items) => ({ field, type: "in", items, blanks: "exclude" });

/** The answers of every route that takes a view over the source "sales", without what differs per call. */
async function answersOf(server, view) {
    const body = { source: "sales", view };
    const answers = {};
    for (const [route, more] of Object.entries({
        "/views/validate": {},
        "/views/describe": {},
        "/views/render": { format: "csv" },
        "/views/render/file": { format: "csv" },
        "/views/link": {},
        "/schedules/draft": { name: "Weekly", every: { unit: "day", at: "07:00" }, formats: ["csv"], recipients: ["Sales team"] },
        "/views/suggest": { view: undefined, layout: { rows: view.rows, filters: view.filters } }
    })) {
        const { status, data } = await call(`${server.api}${route}`, { body: { ...body, ...more } });
        answers[route] = { status, findings: data?.findings };
    }
    return answers;
}

const CASED = "ID,Region,Customer,Sales\n1,North,Ada,10\n2,South,Bob,20\n";

test("the findings of a full list are the same whether an item of a summary field exists or not, on every route", async () => {
    const dir = workspace({ "sales.csv": CASED });
    const server = await restServer({ sources: { sales: { file: "data/sales.csv", link: "https://reports.example.com/sales" } }, policy: { fields: { Region: "show", Sales: "show" }, results: true }, output: { dir: "out" }, baseDir: dir });
    try {
        // the list is full with the shown field's findings: one more would be counted
        const full = Array.from({ length: ISSUE_CAP.perCode }, () => "north");
        const guess = (item) => answersOf(server, { version: 2, rows: ["Region"], filters: [only("Region", full), only("Customer", [item])] });
        const [there, absent] = [await guess("ada"), await guess("eve")];
        assert.deepEqual(there, absent);
        for (const route of Object.keys(there).filter((r) => r !== "/views/render/file")) {
            assert.equal(there[route].status, 200, route);
            assert.equal(there[route].findings.filter((f) => f.code === "itemCase").length, ISSUE_CAP.perCode, route);
            assert.ok(!there[route].findings.some((f) => f.code === "tooManyIssues"), route);
        }
        // the other way round: the summary field's findings take no room of the shown one's
        const crowd = (item) => answersOf(server, { version: 2, rows: ["Region"], filters: [only("Customer", full.map(() => item)), only("Region", ["north"])] });
        const [many, none] = [await crowd("ada"), await crowd("eve")];
        assert.deepEqual(many, none);
        assert.deepEqual(many["/views/validate"].findings.map((f) => [f.code, f.field]), [["itemCase", "Region"]]);
        // what the caller may have is still capped and counted
        const over = await answersOf(server, { version: 2, rows: ["Region"], filters: [only("Region", [...full, "north", "south"]), only("Customer", ["ada"])] });
        assert.match(over["/views/validate"].findings.find((f) => f.code === "tooManyIssues").message, /^2 more/);
    } finally {
        await server.close();
    }
});

test("a full list of findings is the same whether a summary field has an order of its own or not", async () => {
    const many = (n, make) => Array.from({ length: n }, (_, i) => make(i));
    // a name in other cases, each a label of its own for the same field
    const spellings = (name, n) => many(n, (i) => [...name].map((c, at) => ((i >> at) & 1 ? c.toUpperCase() : c.toLowerCase())).join(""));
    // more findings than the list holds, with the sort's among them: one of the sort's would push out another
    const view = {
        version: 2,
        rows: ["Region"],
        ...Object.fromEntries(many(100, (i) => [`zz${i}`, 1])),
        derived: many(64, (i) => ({ name: `g${i}`, field: "Region", by: "nope" })),
        values: many(16, () => ({ field: "Region", agg: "nope" })),
        filters: [only("Region", many(200, (i) => (i % 2 ? "north" : {}))), ...many(49, () => ({ field: "Region", type: "in", items: ["North"], not: 3, blanks: "q" }))],
        sort: [{ field: "Customer", by: "custom" }, ...many(62, () => ({ field: "Region", by: "label" }))],
        collapsed: { rows: many(100, () => ["a", "b", "c"]) },
        chart: { colors: many(100, () => 1) },
        fieldLabels: Object.fromEntries([...many(100, (i) => [`nof${i}`, "x"]), ...spellings("customer", 100).map((name) => [name, 3]), ...spellings("quantity", 100).map((name) => [name, "Amount"])])
    };
    const findingsOf = async (customers) => {
        const dir = workspace({ "sales.csv": `Region,Customer,Quantity\n${customers.map((name, i) => `North,${name},${i}`).join("\n")}\n` });
        const server = await restServer({ sources: { sales: { file: "data/sales.csv" } }, policy: { fields: { Region: "show", Quantity: "show" } }, output: { dir: "out" }, baseDir: dir });
        try {
            const { status, data } = await call(`${server.api}/views/validate`, { body: { source: "sales", view } });
            assert.equal(status, 200, JSON.stringify(data));
            return data.findings;
        } finally {
            await server.close();
        }
    };
    const months = await findingsOf(["Jan", "Feb", "Mar"]);
    assert.deepEqual(await findingsOf(["Ada", "Bob", "Eve"]), months);
    assert.ok(months.length > ISSUE_CAP.total, `the list is full: ${months.length}`);
});

test("the full list with the automatic rule: a field it leaves at summary changes no finding", async () => {
    const lines = Array.from({ length: 300 }, (_, i) => `${["Open", "Closed", "Waiting"][i % 3]},P${i},${i}`);
    const dir = workspace({ "sales.csv": `Status,Customer,Sales\n${lines.join("\n")}\n` });
    const server = await restServer({ sources: { sales: { file: "data/sales.csv" } }, policy: { autoValues: true }, output: { dir: "out" }, baseDir: dir });
    try {
        const full = Array.from({ length: ISSUE_CAP.perCode }, () => "open");
        const guess = async (item) => (await call(`${server.api}/views/validate`, { body: { source: "sales", view: { version: 2, rows: ["Status"], filters: [only("Status", full), only("Customer", [item])] } } })).data.findings;
        const there = await guess("p7");
        assert.deepEqual(there, await guess("p777"));
        assert.deepEqual([there.length, there[0].field], [ISSUE_CAP.perCode, "Status"], "the rule lists Status, so its findings stay");
    } finally {
        await server.close();
    }
});

test("a field whose name is cut in a finding keeps its own level", async () => {
    const long = `Customer ${"x".repeat(220)}`;
    const dir = workspace({ "sales.csv": `Region,${long}\nNorth,Ada\n` });
    const findingsOf = async (policy) => {
        const server = await restServer({ sources: { sales: { file: "data/sales.csv" } }, policy, output: { dir: "out" }, baseDir: dir });
        try {
            return (await call(`${server.api}/views/validate`, { body: { source: "sales", view: { version: 2, rows: ["Region"], filters: [only(long, ["ada", "Eve"])] } } })).data.findings.map((f) => f.code);
        } finally {
            await server.close();
        }
    };
    assert.deepEqual(await findingsOf({ default: "show", fields: { [long]: "summary" } }), []);
    assert.deepEqual(await findingsOf({ default: "summary", fields: { [long]: "show" } }), ["itemCase", "itemUnknown"]);
    // exposeFindings on its own: two names that read alike once cleaned are as open as the less open one
    const marked = "Cust\u200Bomer";
    const finding = findingOf({ severity: "warning", code: "itemCase", path: "", message: "", params: { field: marked } });
    const policy = resolvePolicy({}, { default: "show", fields: { [marked]: "summary" } });
    assert.deepEqual(exposeFindings([finding], policy, [marked]), []);
    assert.deepEqual(exposeFindings([finding], policy, [marked, "Customer"]), []);
    assert.equal(exposeFindings([finding], policy, ["Customer"]).length, 1);
});

/** Findings that tell something of the data's values: only as the policy allows (FIELD_FINDINGS, VIEW_FINDINGS in src/policy.js). */
const RESTRICTED = ["itemCase", "itemUnknown", "sortNoItems", "filterEmpty", "noRowsKept", "chartCut", "tableCut", "cellsCut"];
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
