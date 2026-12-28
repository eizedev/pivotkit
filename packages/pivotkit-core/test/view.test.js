import { test } from "node:test";
import assert from "node:assert/strict";
import { computePivot, emptyView, encode, fieldItems, migrate, normalize, toGrid, validate, VIEW_ISSUE_CODES, VIEW_VERSION } from "../src/index.js";
import { SALES, random } from "./fixtures.js";
import { ISSUE_CASES, issuesOf } from "./issue-cases.js";
import { VIEW_ISSUES, runMigrations } from "../src/view.js";

const data = encode(SALES);
/** The normalized view alone; the issues are checked through validate(). */
const norm = (input, schema = data) => normalize(input, schema).view;

test("a full view normalizes to itself, with names in the data's spelling", () => {
    const view = {
        version: VIEW_VERSION,
        rows: ["region"],
        cols: ["PRODUCT"],
        values: [{ field: "units", agg: "sum", format: "number:1", label: "Units", showAs: { type: "percentOfRowTotal" }, conditional: { type: "dataBar", color: "#336699" } }],
        filters: [{ field: "rep", type: "exclude", items: ["Dee"] }],
        derived: [{ name: "Month", field: "date", by: "yearMonth" }],
        sort: [{ field: "region", by: "value", order: "desc" }],
        totals: { grandTotalRow: false, grandTotalColumn: true, rowSubtotals: true, colSubtotals: false },
        collapsed: { rows: [], cols: [] },
        display: "chart",
        chart: { type: "line", stacked: true, horizontal: false },
        formatting: { locale: "de-de" }
    };
    const n = norm(view, data);
    assert.deepEqual(n.rows, ["Region"]);
    assert.deepEqual(n.cols, ["Product"]);
    assert.deepEqual(n.values, [{ field: "Units", agg: "sum", format: "number:1", label: "Units", showAs: { type: "percentOfRowTotal", axis: "rows" }, conditional: { type: "dataBar", color: "#336699" } }]);
    assert.deepEqual(n.sort, [{ field: "Region", by: "value", order: "desc", value: { field: "Units", agg: "sum" } }]);
    assert.deepEqual(n.derived, [{ name: "Month", field: "Date", by: "yearMonth" }]);
    assert.equal(n.formatting.locale, "de-DE");
    assert.deepEqual(norm(n, data), n);
    assert.deepEqual(validate(n, data), { valid: true, errors: [], warnings: [] });
});

test("the schema may be encoded data, { fields } or a field list", () => {
    const fields = [{ name: "Region", type: "string" }];
    assert.deepEqual(norm({ rows: ["region"] }, { fields }).rows, ["Region"]);
    assert.deepEqual(norm({ rows: ["region"] }, fields).rows, ["Region"]);
    assert.deepEqual(norm({ rows: ["region"] }, data.schema).rows, ["Region"]);
});

test("anything that is not a view becomes the empty view", () => {
    for (const input of [null, undefined, 42, "x", "[1,2]", [], true, () => 1, Symbol("s")]) {
        assert.deepEqual(norm(input, data), emptyView(), String(typeof input));
    }
    const cyclic = { rows: [] };
    cyclic.self = cyclic;
    assert.deepEqual(norm(cyclic, data), emptyView());
    const throwing = { get rows() { throw new Error("boom"); } };
    assert.deepEqual(norm(throwing, data), emptyView());
    assert.deepEqual(norm("{\"rows\": [\"Region\"]}", data).rows, ["Region"]);
});

test("unknown names, aggregators, formats and keys are dropped and reported", () => {
    const view = {
        rows: ["Region", "Nope", "Region", { toString: () => "Region" }],
        values: [
            { field: "Units", agg: "constructor" },
            { field: "Units", agg: "sum", format: "number:2;[Red]" },
            { field: "Region", agg: "sum" },
            { field: null, agg: "median" },
            { field: "__proto__", agg: "count" }
        ],
        hack: true
    };
    const n = norm(view, data);
    assert.deepEqual(n.rows, ["Region"]);
    assert.deepEqual(n.values, [{ field: "Units", agg: "sum", format: null, label: null, showAs: null, conditional: null }]);
    const { valid, errors } = validate(view, data);
    assert.equal(valid, false);
    const paths = errors.map((e) => e.path);
    for (const p of ["hack", "rows[1]", "rows[2]", "rows[3]", "values[0]", "values[1].format", "values[2]", "values[3]", "values[4]"]) {
        assert.ok(paths.includes(p), `missing error for ${p}: ${JSON.stringify(errors)}`);
    }
});

test("prototype keys do nothing and pollute nothing", () => {
    const json = '{"__proto__": {"polluted": 1}, "constructor": {"prototype": {"polluted": 1}}, "rows": ["Region"], "totals": {"__proto__": {"grandTotalRow": false}}, "values": [{"field": "Units", "agg": "sum", "__proto__": {"format": "x"}}]}';
    const n = norm(json, data);
    assert.equal({}.polluted, undefined);
    assert.equal(Object.prototype.polluted, undefined);
    assert.equal(n.totals.grandTotalRow, true);
    assert.equal(Object.getPrototypeOf(n), Object.prototype);
    assert.equal(n.values[0].format, null);
    assert.equal(Object.hasOwn(n, "__proto__"), false);
});

test("colours, locales and labels only pass in safe forms", () => {
    const n = norm({
        values: [
            { field: "Units", agg: "sum", conditional: { type: "colorScale", colors: ["red;background:url(x)", "#00ff00", "#0000ff"] } },
            { field: "Units", agg: "sum", conditional: { type: "dataBar", color: "expression(alert(1))" } },
            { field: "Units", agg: "sum", label: "x".repeat(10_000) }
        ],
        formatting: { locale: "<script>" }
    }, data);
    assert.deepEqual(n.values[0].conditional, { type: "colorScale", colors: ["#00ff00", "#0000ff"] });
    assert.deepEqual(n.values[1].conditional, { type: "dataBar", color: null });
    assert.equal(n.values[2].label, null);
    assert.equal(n.formatting.locale, null);
});

test("limits: huge lists are cut, huge views refused", () => {
    const n = norm({ filters: [{ field: "Region", type: "include", items: new Array(200_000).fill("North") }] }, data);
    assert.equal(n.filters[0].items.length, 100_000);
    assert.deepEqual(norm({ rows: ["Region"], pad: "x".repeat(6_000_000) }, data), emptyView());
    const many = norm({ values: new Array(1000).fill({ agg: "count" }) }, data);
    assert.equal(many.values.length, 16);
});

test("filter, sort and collapsed entries are checked against the field types", () => {
    const { errors } = validate({
        rows: ["Region", "Product"],
        filters: [
            { field: "Units", type: "include", items: ["abc", 3] },
            { field: "Region", type: "top", count: -1 },
            { field: "Region", type: "value", op: "eval", value: 1 },
            { field: "Region", type: "label", op: "contains", value: 5 },
            { field: "Region", type: "regex", value: ".*" }
        ],
        sort: [{ field: "Region", by: "value", value: { field: "Region", agg: "sum" } }],
        collapsed: { rows: [["North"], ["North", "A"], "North"] }
    }, data);
    assert.deepEqual(errors.map((e) => [e.path, e.code]), [
        ["filters[0].items", "itemType"],
        ["filters[1]", "filterCount"],
        ["filters[2]", "filterValue"],
        ["filters[3]", "filterText"],
        ["filters[4]", "unknownFilterType"],
        ["sort[0].value", "aggregatorType"],
        ["collapsed.rows", "collapsedPath"],
        ["collapsed.rows", "collapsedPath"]
    ]);
    const n = norm({ filters: [{ field: "Units", type: "include", items: ["abc", 3, "4"] }] }, data);
    assert.deepEqual(n.filters[0].items, [3, 4]);
});

test("derived fields cannot shadow columns or chain", () => {
    const { errors } = validate({
        derived: [
            { name: "Region", field: "Date", by: "year" },
            { name: "Y", field: "Date", by: "year" },
            { name: "Z", field: "Y", by: "year" },
            { name: "B", field: "Units", by: "bin", size: 0 }
        ]
    }, data);
    // Y alone is fine: a column's name taken, a grouping of a grouping and a bin of size 0 are not
    assert.deepEqual(errors.map((e) => [e.path, e.code]), [["derived[0]", "groupingNameTaken"], ["derived[2]", "groupingNoSource"], ["derived[3]", "binSize"]]);
});

test("issue messages quote the same short text as their parameters (#904)", () => {
    const long = "x".repeat(900_000);
    const short = "x".repeat(99) + "…";
    const { issues } = normalize({ rows: [long], values: [{ field: "Units", agg: "sum", format: long }], filters: [{ field: "Region", type: "label", op: long, value: "X" }] }, data);
    assert.deepEqual(issues.map((i) => i.code), ["unknownField", "unknownFormat", "filterTextOp"]);
    for (const issue of issues) {
        assert.equal(issue.params.field ?? issue.params.value, short);
        assert.ok(issue.message.endsWith(`"${short}"`), issue.path);
    }
    // A long label is quoted briefly in the warning but stored in full in the view.
    const label = long.slice(0, 250);
    const named = normalize({ rows: ["Region", "Units"], fieldLabels: { Region: label, Units: label } }, data);
    assert.equal(named.view.fieldLabels.Region, label);
    assert.equal(named.issues[0].params.value, short);
    assert.ok(named.issues[0].message.startsWith(`"${short}"`));
});

test("an issue escapes quotes in a string, without quoting a JSON value twice (#904)", () => {
    const message = (version) => normalize({ version }, data).issues[0].message;
    assert.equal(message('a"b'), 'unknown version "a\\"b"');
    assert.equal(message("a\u0007b"), 'unknown version "a\\u0007b"');
    assert.equal(message({ v: 1 }), 'unknown version {"v":1}');
    const version = { v: "x".repeat(500) };
    const [issue] = normalize({ version }, data).issues;
    assert.equal(issue.message, `unknown version ${issue.params.value}`);
    assert.equal(issue.params.value.length, 100);
});

test("computePivot normalizes what it gets, so a hostile view cannot break it", () => {
    const r = computePivot(data, { rows: ["__proto__"], values: [{ field: "constructor", agg: "toString" }], filters: "x", sort: { a: 1 } });
    assert.deepEqual(r.view.rows, []);
    assert.equal(r.values.length, 0);
});

test("a newer version is refused, never read as an older one", () => {
    const { view, issues } = normalize({ version: VIEW_VERSION + 1, rows: ["Region"] }, data);
    assert.deepEqual(view, emptyView());
    assert.deepEqual(issues.map((e) => e.path), ["version"]);
    assert.match(issues[0].message, /newer/);
    for (const bad of [0, -1, 1.5, "1"]) {
        assert.deepEqual(validate({ version: bad }, data).errors.map((e) => e.path), ["version"], String(bad));
    }
    // no version: taken as the current one
    assert.deepEqual(norm({ rows: ["Region"] }).rows, ["Region"]);
});

test("migrate runs one step per version up to the current one", () => {
    // a made-up history: version 1 named the rows "rowFields", version 2 the columns "colFields"
    const steps = {
        1: ({ rowFields, ...v }) => ({ ...v, rows: rowFields }),
        2: ({ colFields, ...v }) => ({ ...v, cols: colFields })
    };
    assert.deepEqual(runMigrations({ version: 1, rowFields: ["a"], colFields: ["b"] }, steps, 3).view, { version: 3, rows: ["a"], cols: ["b"] });
    assert.deepEqual(runMigrations({ version: 2, rows: ["a"], colFields: ["b"] }, steps, 3).view, { version: 3, rows: ["a"], cols: ["b"] });
    assert.equal(runMigrations({ version: 1 }, { 2: steps[2] }, 3).view, null);
    assert.deepEqual(migrate({ version: VIEW_VERSION, rows: [] }), { view: { version: VIEW_VERSION, rows: [] }, issues: [] });
    assert.equal(migrate([1, 2]).view, null);
    assert.equal(migrate({ version: VIEW_VERSION + 1 }).view, null);
});

test("normalize returns the issues it found next to the view", () => {
    const { view, issues } = normalize({ rows: ["Region", "Nope"], extra: 1 }, data);
    assert.deepEqual(view.rows, ["Region"]);
    assert.deepEqual(issues.map((i) => i.path), ["extra", "rows[1]"]);
    assert.deepEqual(computePivot(data, { rows: ["Nope"] }).issues.map((i) => i.path), ["rows[0]"]);
});

test("formats: decimals up to 20, currencies from ISO 4217 only", () => {
    const { errors } = validate({ values: [
        { field: "Units", agg: "sum", format: "number:21" },
        { field: "Units", agg: "sum", format: "number:99" },
        { field: "Units", agg: "sum", format: "currency:xyz" },
        { field: "Units", agg: "sum", format: "percent:20" },
        { field: "Units", agg: "sum", format: "currency:chf" }
    ] }, data);
    assert.deepEqual(errors.map((e) => e.path), ["values[0].format", "values[1].format", "values[2].format"]);
});

test("one locale precedence: the view, then the options, then en-US", () => {
    const view = { values: [{ field: "Price", agg: "sum" }] };
    const text = (v, pivotOptions, gridOptions) => {
        const g = toGrid(computePivot(data, v, pivotOptions), gridOptions);
        return g.rows[1][1].text;
    };
    assert.equal(text(view), "127");
    const decimal = { values: [{ field: "Price", agg: "average" }] };
    assert.equal(text(decimal), "15.88");
    assert.equal(text(decimal, { locale: "de-DE" }), "15,88");
    assert.equal(text(decimal, {}, { locale: "de-DE" }), "15,88");
    // the view's en-GB writes a point, the options' de-DE a comma: the view wins in the text too
    assert.equal(text({ ...decimal, formatting: { locale: "en-GB" } }, { locale: "de-DE" }, { locale: "de-DE" }), "15.88");
    assert.equal(toGrid(computePivot(data, { ...decimal, formatting: { locale: "en-GB" } }), { locale: "de-DE" }).locale, "en-GB");
    assert.equal(toGrid(computePivot(data, decimal)).locale, "en-US");
});

test("collationLocale orders text alone, locale writes the labels (#1480)", () => {
    const sagas = encode([
        { Name: "Zeta", Day: "2026-03-01" },
        { Name: "Ägir", Day: "2026-05-01" },
        { Name: "Apa", Day: "2026-10-01" }
    ]);
    const view = { rows: ["Name"], values: [{ field: "Name", agg: "first" }] };
    const names = (options, own = {}) => computePivot(sagas, { ...view, ...own }, options).rowRoot.children.map((n) => n.key);
    // Swedish sorts Ä after Z, German beside A
    assert.deepEqual(names({ locale: "de-DE" }), ["Ägir", "Apa", "Zeta"]);
    assert.deepEqual(names({ locale: "de-DE", collationLocale: "sv-SE" }), ["Apa", "Zeta", "Ägir"]);
    // the view's own locale wins over both
    assert.deepEqual(names({ locale: "en-US", collationLocale: "sv-SE" }, { formatting: { locale: "de-DE" } }), ["Ägir", "Apa", "Zeta"]);
    const swedish = computePivot(sagas, view, { locale: "de-DE", collationLocale: "sv-SE" });
    assert.deepEqual([swedish.locale, swedish.collationLocale], ["de-DE", "sv-SE"]);
    assert.equal(swedish.value(swedish.rowRoot, swedish.colRoot, 0), "Apa");
    assert.equal(computePivot(sagas, view, { locale: "de-DE" }).collationLocale, "de-DE");
    assert.deepEqual(fieldItems(sagas, "Name", { locale: "de-DE", collationLocale: "sv-SE" }).items.map((i) => i.value), ["Apa", "Zeta", "Ägir"]);
});

test("a rule on a label reads the label the table shows, whatever orders the text (#1480)", () => {
    const sizes = encode([{ Size: 1.5, Day: "2026-05-01" }, { Size: 2.5, Day: "2026-10-02" }]);
    const derived = [{ name: "Month", field: "Day", by: "month" }];
    const labels = (field, filter, options) => {
        const view = { version: 2, rows: [field], derived, filters: [{ field, type: "text", on: "label", op: "contains", ...filter }] };
        const result = computePivot(sizes, view, options);
        const shown = result.rowRoot.children.map((n) => result.label("rows", n));
        // the filter list says the same
        assert.deepEqual(fieldItems(sizes, field, { view, ...options })?.items.filter((i) => i.kept).map((i) => i.label), shown);
        return shown;
    };
    const german = { locale: "de-DE", collationLocale: "en-US" };
    const english = { locale: "en-US", collationLocale: "de-DE" };
    assert.deepEqual(labels("Size", { value: "1,5" }, german), ["1,5"]);
    assert.deepEqual(labels("Size", { value: "1,5" }, english), []);
    assert.deepEqual(labels("Day", { value: "01.05" }, german), ["01.05.2026"]);
    assert.deepEqual(labels("Day", { value: "01.05" }, english), []);
    assert.deepEqual(labels("Month", { value: "Mai" }, german), ["Mai"]);
    assert.deepEqual(labels("Month", { value: "Mai" }, english), []);
    assert.deepEqual(labels("Month", { value: "May" }, english), ["May"]);
});

test("a collationLocale the runtime does not know is a warning and gives way to locale; no tag at all throws (#1480)", () => {
    const view = { rows: ["Region"], values: [{ field: "Units", agg: "sum" }] };
    const result = computePivot(data, view, { locale: "de-DE", collationLocale: "xx-XX" });
    assert.equal(result.collationLocale, "de-DE");
    assert.deepEqual(result.issues.map((i) => [i.code, i.path, i.severity]), [["unknownLocale", "collationLocale", "warning"]]);
    assert.throws(() => computePivot(data, view, { collationLocale: "not a locale!" }), { code: "INVALID_OPTION", message: /options\.collationLocale/ });
});

test("fuzz: normalize never throws, its output is valid and normalizes to itself", () => {
    const rnd = random(7);
    const pick = (list) => list[Math.floor(rnd() * list.length)];
    const atoms = [null, true, false, 0, -1, 1.5, 1e308, "", "auto", "both", "right", "Region", "units", "Date", "sum", "count", "bin", "year", "include", "top", "value", "label", "rows", "cols", "#fff", "percentOfRowTotal", "runningTotal", "__proto__", "constructor", "de-DE", "UTC", "x".repeat(300)];
    const keys = ["version", "rows", "cols", "values", "filters", "derived", "sort", "totals", "collapsed", "display", "chart", "formatting", "field", "agg", "type", "items", "op", "value", "value2", "count", "by", "name", "size", "origin", "order", "showAs", "conditional", "colors", "color", "locale", "timeZone", "axis", "format", "label", "valueLabels", "legend", "title", "smooth", "__proto__"];
    const make = (depth) => {
        const r = rnd();
        if (depth > 3 || r < 0.35) {
            return pick(atoms);
        }
        if (r < 0.6) {
            return Array.from({ length: Math.floor(rnd() * 4) }, () => make(depth + 1));
        }
        const obj = {};
        for (let i = Math.floor(rnd() * 5); i > 0; i--) {
            obj[pick(keys)] = make(depth + 1);
        }
        return obj;
    };
    for (let i = 0; i < 2000; i++) {
        const input = rnd() < 0.5 ? make(0) : { ...make(1), rows: [pick(["Region", "Product", "Rep"])], values: [{ field: pick(["Units", "Price", null]), agg: pick(["sum", "count", "average"]) }] };
        const { view } = normalize(input, data);
        assert.deepEqual(validate(view, data), { valid: true, errors: [], warnings: [] }, JSON.stringify(input));
        assert.deepEqual(normalize(view, data).view, view);
        assert.doesNotThrow(() => toGrid(computePivot(data, input)));
    }
});

test("a custom sort order: listed items first in their order, the rest by label, blank last", () => {
    const sorted = (sort) => {
        const r = computePivot(data, { rows: ["Region"], values: [{ agg: "count" }], sort: [{ field: "Region", ...sort }] });
        return r.rowRoot.children.map((n) => n.key);
    };
    assert.deepEqual(sorted({ by: "custom", items: ["West", "North"] }), ["West", "North", "South", null]);
    assert.deepEqual(sorted({ by: "custom", order: "desc", items: ["West", "North"] }), ["North", "West", "South", null]);
    // an item the data does not have is kept in the view and changes nothing
    assert.deepEqual(sorted({ by: "custom", items: ["Nowhere", "South"] }), ["South", "North", "West", null]);
    const n = normalize({ rows: ["Units"], sort: [{ field: "Units", by: "custom", items: [5, "3", "x", 5] }] }, data);
    assert.deepEqual(n.view.sort, [{ field: "Units", by: "custom", order: "asc", items: [5, 3] }]);
    assert.deepEqual(n.issues.map((i) => i.path), ["sort[0].items"]);
    // more items than limits.items are cut, and said
    const many = normalize({ rows: ["Region"], sort: [{ field: "Region", by: "custom", items: ["West", "North", "South"] }] }, data, { limits: { items: 2 } });
    assert.deepEqual([many.view.sort[0].items, many.issues.map((i) => [i.path, i.code, i.params.max])], [["West", "North"], [["sort[0].items", "tooManyItems", 2]]]);
    // items that are no list drop the sort
    const none = normalize({ rows: ["Region"], sort: [{ field: "Region", by: "custom", items: "West" }] }, data);
    assert.deepEqual([none.view.sort, none.issues.map((i) => [i.path, i.code])], [[], [["sort[0].items", "notList"]]]);
});

test("a custom sort order holds in every group, on rows and on columns", (t) => {
    const groups = 200;
    const long = 1000;
    const rows = Array.from({ length: groups }, (_, g) => ["a", "b", "c", null].map((Item) => ({ Group: `g${g}`, Item }))).flat();
    const grouped = encode(rows);
    const items = ["c", "a"];
    const unlisted = Array.from({ length: long }, (_, i) => `not in the data ${i}`);
    const ordersOf = (axis, order, list) => {
        const r = computePivot(grouped, { [axis]: ["Group", "Item"], values: [{ agg: "count" }], sort: [{ field: "Item", by: "custom", order, items: list }] });
        const root = axis === "rows" ? r.rowRoot : r.colRoot;
        assert.equal(root.children.length, groups);
        return new Set(root.children.map((group) => JSON.stringify(group.children.map((n) => n.key))));
    };
    const PlainMap = globalThis.Map;
    let entries = 0;
    globalThis.Map = class extends PlainMap {
        constructor(from) {
            super(from ?? []);
            entries += this.size;
        }
    };
    t.after(() => (globalThis.Map = PlainMap));
    const counted = (run) => {
        entries = 0;
        const result = run();
        return { result, entries };
    };
    for (const axis of ["rows", "cols"]) {
        assert.deepEqual([...ordersOf(axis, "asc", items)], ['["c","a","b",null]'], axis);
        assert.deepEqual([...ordersOf(axis, "desc", items)], ['["a","c","b",null]'], axis);
        const short = counted(() => ordersOf(axis, "asc", items));
        const withLong = counted(() => ordersOf(axis, "asc", [...items, ...unlisted]));
        assert.deepEqual(withLong.result, short.result, axis);
        const more = withLong.entries - short.entries;
        assert.ok(more >= long && more < 5 * long, `${axis}: ${more} entries`);
    }
});

test("a switch that is not true or false and a section that is not an object are reported, never dropped silently", () => {
    const bad = normalize({ totals: { grandTotalRow: "no" }, chart: { stacked: "yes", referenceLines: { trend: 1 } } }, data);
    assert.deepEqual(bad.issues.map((i) => [i.path, i.code]), [["totals.grandTotalRow", "notSwitch"], ["chart.stacked", "notSwitch"], ["chart.referenceLines.trend", "notSwitch"]]);
    assert.equal(bad.view.totals.grandTotalRow, emptyView().totals.grandTotalRow);
    assert.equal(bad.view.chart.stacked, false);
    for (const key of ["chart", "formatting", "collapsed"]) {
        const got = normalize({ [key]: "abc" }, data);
        assert.deepEqual(got.issues.map((i) => [i.path, i.code, i.params.value]), [[key, "notSection", "abc"]], key);
        assert.deepEqual(got.view[key], emptyView()[key], key);
    }
    assert.deepEqual(normalize({ chart: { referenceLines: [] } }, data).issues.map((i) => i.path), ["chart.referenceLines"]);
    // null is "not given", as for a section; the value an issue quotes has no direction characters
    assert.deepEqual(normalize({ chart: { stacked: null }, totals: { rowSubtotals: null } }, data).issues, []);
    assert.equal(normalize({ chart: { stacked: "a\u202eb" } }, data).issues[0].params.value, "ab");
});

test("settings earlier versions dropped without a word are warnings, so a strict check still takes the view", () => {
    const view = {
        rows: ["Region"],
        values: [{ field: "Units", agg: "sum", showAs: { type: "percentOfRowTotal", axis: "columns" } }],
        sort: [{ field: "Region", by: "size", order: "descending" }],
        totals: { grandTotalRow: "false" },
        collapsed: [],
        chart: "bar",
        formatting: "de-DE"
    };
    const got = validate(view, data);
    assert.equal(got.valid, true);
    assert.deepEqual(got.warnings.map((i) => [i.path, i.code]), [
        ["values[0].showAs.axis", "unknownSetting"],
        ["sort[0].by", "unknownSetting"],
        ["sort[0].order", "unknownSetting"],
        ["totals.grandTotalRow", "notSwitch"],
        ["collapsed", "notSection"],
        ["chart", "notSection"],
        ["formatting", "notSection"]
    ]);
    // the value is still dropped for its default
    const n = normalize(view, data).view;
    assert.deepEqual([n.values[0].showAs.axis, n.sort[0].by, n.sort[0].order, n.totals.grandTotalRow], ["rows", "label", "asc", true]);
    // null is "not given" for them, as before they were reported
    const nulls = { rows: ["Region"], values: [{ field: "Units", agg: "sum", showAs: { type: "runningTotal", axis: null } }], sort: [{ field: "Region", by: null, order: null }] };
    assert.deepEqual(normalize(nulls, data).issues, []);
});

test("a choice of the display or the chart that is not allowed is an error, null included, as the schema refuses it", () => {
    for (const v of [{ display: null }, { display: "radar" }, { chart: { type: null } }, { chart: { legend: null } }]) {
        assert.deepEqual(validate(v, data).errors.map((i) => [i.code, i.severity]), [["unknownSetting", "error"]], JSON.stringify(v));
    }
});

test("an issue cuts a long reference line target it quotes, as it cuts any value", () => {
    const issue = normalize({ chart: { referenceLines: { target: "x".repeat(5000) } } }, data).issues[0];
    assert.equal(issue.code, "unknownSetting");
    assert.ok(issue.message.length < 130, issue.message.length);
});

test("chart display settings: value labels, legend, title and smooth lines, checked against fixed lists", () => {
    assert.deepEqual(emptyView().chart, { type: "auto", stacked: false, horizontal: false, valueLabels: "auto", legend: "auto", title: null, smooth: false, axisLabels: "auto", groupLabels: "auto", labelPosition: "outside", tooltip: "auto", zoom: "auto", stackPercent: false, hidden: [], referenceLines: { average: false, trend: false, target: null, extremes: false }, colors: [], tooltipShare: false });
    const chart = { type: "pie", valueLabels: "both", legend: "right", title: "  Units by region ", smooth: true, labelPosition: "inside", tooltip: "axis" };
    assert.deepEqual(norm({ chart }).chart, { ...emptyView().chart, type: "pie", valueLabels: "both", legend: "right", title: "Units by region", smooth: true, labelPosition: "inside", tooltip: "axis" });
    assert.equal(norm({ chart: { type: "donut" } }).chart.type, "donut");
    assert.deepEqual(validate({ chart }, data), { valid: true, errors: [], warnings: [] });
    // unknown settings fall back to their defaults and are reported
    const bad = normalize({ chart: { valueLabels: "everything", legend: "left", title: 42, smooth: "yes", labelPosition: "above" } }, data);
    assert.deepEqual(bad.view.chart, emptyView().chart);
    assert.deepEqual(bad.issues.map((i) => i.path), ["chart.valueLabels", "chart.legend", "chart.smooth", "chart.labelPosition", "chart.title"]);
    assert.equal(norm({ chart: { title: "x".repeat(300) } }).chart.title, null);
    assert.equal(norm({ chart: { title: "   " } }).chart.title, null);
    // a view of before these settings reads with their defaults
    assert.deepEqual(norm({ chart: { type: "line" } }).chart, { ...emptyView().chart, type: "line" });
});

test("a colour scale in the theme's colours normalizes to itself without an issue", () => {
    // normalize writes the theme's scale as colors: []; a view kept or shared after it (the UI, a link,
    // a view file) passes normalize again and must not report the list as a dropped part
    for (const conditional of [{ type: "colorScale" }, { type: "colorScale", colors: [] }, { type: "colorScale", colors: null }]) {
        const first = normalize({ rows: ["Region"], values: [{ field: "Units", agg: "sum", conditional }] }, data);
        assert.deepEqual(first.issues, []);
        assert.deepEqual(first.view.values[0].conditional, { type: "colorScale", colors: [] });
        const again = normalize(first.view, data);
        assert.deepEqual(again.issues, []);
        assert.deepEqual(again.view, first.view);
    }
    // one colour, or one that is no colour, is still reported
    assert.equal(normalize({ values: [{ field: "Units", agg: "sum", conditional: { type: "colorScale", colors: ["#ff0000"] } }] }, data).issues[0].path, "values[0].conditional.colors");
});

test("an inner row field sorts by a value within each group, also when two values share field and aggregator", () => {
    const view = {
        rows: ["Units (by 5)", "Region"],
        derived: [{ name: "Units (by 5)", field: "Units", by: "bin", size: 5, origin: 0 }],
        values: [
            { field: "Units", agg: "count", label: "Rows", conditional: { type: "colorScale" } },
            { field: "Units", agg: "count", label: "Share", showAs: { type: "percentOfGrandTotal", axis: "rows" } }
        ],
        sort: [
            { field: "Units (by 5)", by: "value", order: "desc", value: { field: "Units", agg: "count" } },
            { field: "Region", by: "value", order: "desc", value: { field: "Units", agg: "count" } }
        ]
    };
    const { view: n, issues } = normalize(view, data);
    assert.deepEqual(issues, []);
    assert.deepEqual(normalize(n, data), { view: n, issues: [] });
    const r = computePivot(data, n);
    // bins by count, largest first: 0 - 5 (Units 3, 2, 1, 4) before 5 - 10 (5, 7, 6)
    assert.deepEqual(r.rowRoot.children.map((c) => c.key), [0, 5, null]);
    // within each bin the regions by count, largest first; ties by label in the same direction, blank last
    assert.deepEqual(r.rowRoot.children[0].children.map((c) => c.key), ["North", "West", "South"]);
    assert.deepEqual(r.rowRoot.children[1].children.map((c) => c.key), ["South", "North", null]);
});

test("every issue has a code of VIEW_ISSUE_CODES, and each code is reported by its case", () => {
    assert.deepEqual(Object.keys(ISSUE_CASES).sort(), [...VIEW_ISSUE_CODES].sort());
    for (const code of Object.keys(ISSUE_CASES)) {
        const issues = issuesOf(code, data);
        assert.ok(issues.length > 0, code);
        for (const issue of issues) {
            assert.ok(VIEW_ISSUE_CODES.includes(issue.code), `${code}: ${JSON.stringify(issue)}`);
            assert.equal(typeof issue.message, "string");
            assert.equal(issue.severity, issue.path.includes(".") && issue.code === "unknownKey" ? "warning" : VIEW_ISSUES[issue.code].severity, `${code}: ${JSON.stringify(issue)}`);
            for (const value of Object.values(issue.params ?? {})) {
                assert.ok(typeof value === "number" || (typeof value === "string" && value.length <= 100), `${code}: params ${JSON.stringify(issue.params)}`);
            }
        }
        assert.ok(issues.some((i) => i.code === code), `${code}: ${JSON.stringify(issues)}`);
    }
});

test("every issue carries a severity: errors leave a part out, warnings keep it", () => {
    for (const [code, { severity, schema }] of Object.entries(VIEW_ISSUES)) {
        assert.ok(severity === "error" || severity === "warning", code);
        assert.equal(typeof schema, "boolean", code);
    }
    const { valid, errors, warnings } = validate({ rows: ["Region"], filters: [{ field: "Region", type: "include", items: ["north", "South"] }] }, data);
    assert.equal(valid, true);
    assert.deepEqual(errors, []);
    assert.deepEqual(warnings, [{
        path: "filters[0].items", message: 'item "north" is no item of "Region": the data spells it otherwise', code: "itemCase", severity: "warning",
        params: { field: "Region", value: "north", suggestion: "North" }
    }]);
    // the item stays as it was written: a warning changes nothing
    assert.deepEqual(normalize({ filters: [{ field: "Region", type: "include", items: ["north"] }] }, data).view.filters[0].items, ["north"]);
});

test("an item that differs from the data's only by whitespace is a warning too; without encoded data there is none", () => {
    const spaced = encode([{ Name: "Active\u00A0Directory" }, { Name: "Other" }]);
    const { warnings } = validate({ filters: [{ field: "Name", type: "include", items: ["active directory", "Other"] }] }, spaced);
    assert.deepEqual(warnings.map((w) => [w.code, w.params?.suggestion]), [["itemCase", "Active\u00A0Directory"]]);
    assert.deepEqual(validate({ filters: [{ field: "Region", type: "include", items: ["north"] }] }, data.schema).warnings, []);
});

test("an unknown field, aggregator, filter type or key names the closest known one", () => {
    const { errors } = validate({ rows: ["regoin"], values: [{ field: "Units", agg: "summ" }], filters: [{ field: "Unit", type: "includ", items: [] }], colls: [] }, data);
    assert.deepEqual(errors.map((e) => [e.path, e.code, e.params?.suggestion]), [
        ["colls", "unknownKey", "cols"],
        ["rows[0]", "unknownField", "Region"],
        ["values[0]", "unknownAggregator", "sum"],
        ["filters[0]", "unknownField", "Units"]
    ]);
    // nothing close: no suggestion
    assert.equal(validate({ rows: ["Planet"] }, data).errors[0].params.suggestion, undefined);
    // the name other pivot tools give a key, too far in spelling: the view's own key
    assert.deepEqual(validate({ rows: ["Region"], columns: ["Year"], Measures: [] }, data).errors.map((e) => [e.path, e.params?.suggestion]), [["columns", "cols"], ["Measures", "values"]]);
});

test("a filter or sort without a field says it names none, not \"unknown field undefined\"", () => {
    for (const view of [{ filters: [{}] }, { filters: [{ type: "include", items: [] }] }, { sort: [{ dir: "asc" }] }]) {
        const [error] = validate(view, data).errors;
        assert.equal(error.code, "unknownField");
        assert.equal(error.message, "names no field");
        assert.deepEqual(error.params, { field: "" });
    }
});

test("a key inside a part of the view that this version does not know is a warning, with what was meant", () => {
    const { valid, errors, warnings } = validate({
        rows: ["Region"],
        values: [{ field: "Units", agg: "sum", lable: "Units", showAs: { type: "runningTotal", axes: "rows" } }],
        filters: [{ field: "Region", type: "include", items: ["North"], item: "x" }],
        sort: [{ field: "Region", oder: "desc" }],
        totals: { grandTotalRows: false },
        chart: { type: "bar", stack: true },
        formatting: { locale: "en-US", timezone: "UTC" },
        derived: [{ name: "Y", field: "Date", by: "year", unit: "x" }]
    }, data);
    assert.equal(valid, true);
    assert.deepEqual(errors, []);
    assert.deepEqual(warnings.map((w) => [w.path, w.params?.suggestion ?? null]), [
        ["derived[0].unit", null],
        ["values[0].lable", "label"],
        ["values[0].showAs.axes", "axis"],
        ["filters[0].item", "items"],
        ["sort[0].oder", "order"],
        ["totals.grandTotalRows", "grandTotalRow"],
        ["chart.stack", null],
        ["formatting.timezone", "timeZone"]
    ]);
    assert.ok(warnings.every((w) => w.code === "unknownKey" && w.severity === "warning"));
});

// Guard for "say in plain words what was dropped": every leaf of a full view, given a value of a
// wrong kind, gives an issue, is taken as given, or leaves the view as it was. A section added to the
// view belongs in `full` too, or this guard does not see it. null is no wrong value: it means "not
// given", and the default without an issue is what it asks for.
test("a wrong value anywhere in a view gives an issue or changes nothing", () => {
    const full = {
        version: VIEW_VERSION,
        rows: ["Region", "Month"],
        cols: ["Product"],
        derived: [{ name: "Month", field: "Date", by: "month" }],
        values: [{ field: "Units", agg: "sum", label: "Units sold", showAs: { type: "runningTotal", axis: "rows" }, format: "number", conditional: { type: "dataBar", color: "#336699" } }],
        filters: [{ field: "Rep", type: "in", items: ["Ann"], blanks: "exclude" }],
        sort: [{ field: "Region", by: "value", order: "desc" }],
        totals: { grandTotalRow: true, grandTotalColumn: false, rowSubtotals: true, colSubtotals: false },
        collapsed: { rows: [["North"]], cols: [] },
        display: "table",
        chart: { type: "bar", stacked: true, horizontal: false, valueLabels: "both", legend: "right", title: "Units", smooth: false, hidden: ["A"], colors: [{ name: "North", color: "#E3000F" }], referenceLines: { average: true, trend: false, target: 3, extremes: false }, tooltipShare: false },
        formatting: { locale: "de-DE", weekStart: 1 }
    };
    const base = normalize(full, data);
    assert.deepEqual(base.issues, [], "the full view is valid");
    const leaves = [];
    const walk = (node, path) => {
        if (node !== null && typeof node === "object") {
            for (const [k, v] of Object.entries(node)) walk(v, [...path, k]);
        } else if (path.length > 0 && path[0] !== "version") {
            leaves.push(path);
        }
    };
    walk(full, []);
    const silent = [];
    for (const path of leaves) {
        for (const wrong of ["zz", 5, [], {}, true]) {
            const view = structuredClone(full);
            let at = view;
            for (const k of path.slice(0, -1)) at = at[k];
            if (JSON.stringify(at[path.at(-1)]) === JSON.stringify(wrong)) continue;
            at[path.at(-1)] = wrong;
            const got = normalize(view, data);
            let kept = got.view;
            for (const k of path) kept = kept?.[k];
            // a value taken as given is no drop (true for a switch, 5 for a target, an item the data
            // lacks), nor is one converted to the field's type (the item 5 of a text field is "5")
            const taken = JSON.stringify(kept) === JSON.stringify(wrong) || (typeof wrong !== "object" && kept === String(wrong));
            if (got.issues.length === 0 && !taken && JSON.stringify(got.view) !== JSON.stringify(base.view)) silent.push(`${path.join(".")} = ${JSON.stringify(wrong)}`);
        }
    }
    assert.deepEqual(silent, []);
});
