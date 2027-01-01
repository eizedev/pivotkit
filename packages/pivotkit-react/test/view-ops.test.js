// Placing and grouping fields, updating values, folding rows and changing the chart.
import { test } from "node:test";
import assert from "node:assert/strict";
import { computePivot, encode, normalize } from "pivotkit-core";
import {
    addField, defaultAgg, filterZoneFields, groupField, isEmptyView, isFiltered, moveField, removeAt, reorder, setChart,
    setSort, swapAxes, toggleCollapsed, numberRange, zoneOverLimit, setChartDisplay, rowFolding
} from "../src/view-ops.js";
import { binProblem, setItemFilter, parseTarget, totalNoEffect, TOTALS, updateValue } from "../src/menu-ops.js";
import { en as menuEn } from "../src/menu-labels.js";
import { de as menuDe } from "../src/menu-labels-de.js";
import { CHART_TYPES, CHART_TYPE_NAMES, chartTypeOf } from "../src/chart-types.js";
import { MENU } from "./helpers.js";
import { data, norm, empty } from "./view-data.js";

test("adding a field: an axis takes it from the other axis, Values adds a value, Filters an empty filter", () => {
    let v = addField(empty, "Region", "rows");
    assert.deepEqual(v.rows, ["Region"]);
    v = addField(v, "Region", "cols");
    assert.deepEqual([v.rows, v.cols], [[], ["Region"]]);
    v = addField(v, "Units", "values", { type: "number" });
    v = addField(v, "Region", "values", { type: "string" });
    assert.deepEqual(v.values.map((x) => [x.field, x.agg]), [["Units", "sum"], ["Region", "count"]]);
    v = addField(v, "Product", "filters");
    assert.deepEqual(filterZoneFields(norm(v)), ["Product"]);
    assert.deepEqual(norm(v).filters, [{ field: "Product", type: "in", items: [], not: true, blanks: "include" }], "a valid filter that filters nothing");
    assert.equal(isFiltered(v, "Product"), false);
    assert.deepEqual(addField(v, "Product", "rows", { index: 0 }).rows, ["Product"]);
});

test("insert positions and reordering", () => {
    let v = addField(addField(empty, "Region", "rows"), "Product", "rows", { index: 0 });
    assert.deepEqual(v.rows, ["Product", "Region"]);
    v = reorder(v, "rows", 0, 1);
    assert.deepEqual(v.rows, ["Region", "Product"]);
    assert.equal(reorder(v, "rows", 5, 0), v, "an index outside the zone changes nothing");
});

test("removing takes the field's filters and sort with it; removing a value leaves the axes", () => {
    let v = norm({ rows: ["Region"], values: [{ field: "Units", agg: "sum" }], filters: [{ field: "Region", type: "exclude", items: ["West"] }], sort: [{ field: "Region", order: "desc" }] });
    const noRegion = removeAt(v, "rows", 0);
    assert.deepEqual([noRegion.rows, noRegion.filters, noRegion.sort], [[], [], []]);
    v = removeAt(v, "values", 0);
    assert.deepEqual([v.rows, v.values], [["Region"], []]);
    const f = norm({ filters: [{ field: "Product", type: "include", items: ["A"] }] });
    assert.deepEqual(removeAt(f, "filters", 0).filters, []);
});

test("moving between zones keeps filters between axes and Filters, and turns a value into an axis field", () => {
    let v = norm({ rows: ["Region"], filters: [{ field: "Region", type: "exclude", items: ["West"] }], values: [{ field: "Product", agg: "count" }] });
    v = moveField(v, "rows", 0, "filters", 0);
    assert.deepEqual([v.rows, filterZoneFields(v), v.filters[0].items], [[], ["Region"], ["West"]]);
    v = moveField(v, "filters", 0, "cols", 0);
    assert.deepEqual([v.cols, v.filters.length], [["Region"], 1]);
    v = moveField(v, "values", 0, "rows", 0);
    assert.deepEqual([v.rows, v.values], [["Product"], []]);
    v = moveField(norm(v), "rows", 0, "values", 0, { type: "string" });
    assert.deepEqual([v.rows, v.values.map((x) => x.agg)], [[], ["count"]]);
});

test("date grouping replaces the field in place and can be removed again", () => {
    const v = norm({ rows: ["Region", "Date"], filters: [{ field: "Date", type: "include", items: ["2026-01-05"] }] });
    const g = groupField(v, "Date", "yearMonth", { name: "Date (month)" });
    assert.equal(g.field, "Date (month)");
    const grouped = norm(g.view);
    assert.deepEqual(grouped.rows, ["Region", "Date (month)"]);
    assert.deepEqual(grouped.derived, [{ name: "Date (month)", field: "Date", by: "yearMonth" }]);
    assert.deepEqual(grouped.filters, [], "a filter on raw dates does not fit the groups");
    const r = computePivot(data, grouped);
    assert.deepEqual(r.rowRoot.children[0].children.map((n) => n.key), [202601]);
    const back = groupField(grouped, "Date (month)", null);
    assert.deepEqual([back.view.rows, back.view.derived], [["Region", "Date"], []]);
});

test("number bins are a derived field with a size", () => {
    const v = norm({ rows: ["Units"] });
    const { view } = groupField(v, "Units", "bin", { size: 5, name: "Units (by 5)" });
    const r = computePivot(data, view);
    assert.deepEqual(r.rowRoot.children.map((n) => n.key), [0, 5]);
});

test("a new range size keeps the ranges' start; a start of its own replaces it", () => {
    const v = norm({ derived: [{ name: "Units (by 2)", field: "Units", by: "bin", size: 2, origin: 1 }], rows: ["Units (by 2)"] });
    const kept = groupField(v, "Units (by 2)", "bin", { size: 3, name: "Units (by 3)" }).view;
    assert.deepEqual(kept.derived, [{ name: "Units (by 3)", field: "Units", by: "bin", size: 3, origin: 1 }]);
    assert.ok(computePivot(data, kept).rowRoot.children.every((n) => n.key === null || (n.key - 1) % 3 === 0));
    const moved = groupField(v, "Units (by 2)", "bin", { size: 3, origin: 0.5, name: "Units (by 3)" }).view;
    assert.equal(moved.derived[0].origin, 0.5);
    // a field grouped for the first time starts at 0
    assert.equal(groupField(norm({ rows: ["Units"] }), "Units", "bin", { size: 3, name: "Units (by 3)" }).view.derived[0].origin, 0);
});

test("sort, values, collapse, chart", () => {
    let v = norm({ rows: ["Region", "Product"], values: [{ field: "Units", agg: "sum" }] });
    v = setSort(v, "Region", { by: "value", order: "desc", value: { field: "Units", agg: "sum" } });
    assert.deepEqual(computePivot(data, v).rowRoot.children.map((n) => n.key), ["South", "North", "West"]);
    const avg = updateValue(norm({ ...v, values: [{ field: "Units", agg: "sum", showAs: { type: "runningTotal" } }] }), 0, { agg: "average" });
    assert.equal(avg.values[0].showAs, null, "a running total does not fit an average");
    v = toggleCollapsed(v, "rows", ["North"]);
    assert.deepEqual(v.collapsed.rows, [["North"]]);
    assert.deepEqual(toggleCollapsed(v, "rows", ["North"]).collapsed.rows, []);
    assert.deepEqual(reorder(v, "rows", 0, 1).collapsed.rows, [], "collapsed paths belong to the old field order");
    const c = setChart(v, "stacked");
    assert.deepEqual([c.display, c.chart], ["chart", { type: "bar", stacked: true, horizontal: false, valueLabels: "auto", legend: "auto", title: null, smooth: false, axisLabels: "auto", groupLabels: "auto", labelPosition: "outside", tooltip: "auto", zoom: "auto", stackPercent: false, hidden: [], referenceLines: { average: false, trend: false, target: null, extremes: false }, colors: [], tooltipShare: false }]);
    assert.equal(chartTypeOf(c.chart), "stacked");
    assert.equal(isEmptyView(empty), true);
    assert.equal(defaultAgg("date"), "count");
});

test("a new aggregator keeps the host's format for the field, a user's own format while the unit stays", () => {
    const defaults = { agg: "average", format: "number:1" };
    const at = (format) => norm({ rows: ["Region"], values: [{ field: "Units", agg: "average", format }] });
    // the host's format, set when the value was added or by a template: taken again
    assert.equal(updateValue(at("number:1"), 0, { agg: "median" }, { defaults }).values[0].format, "number:1");
    assert.equal(updateValue(at(null), 0, { agg: "max" }, { defaults }).values[0].format, "number:1");
    // the user's own format stays while the result is still a value of the field
    assert.equal(updateValue(at("number:3"), 0, { agg: "median" }, { defaults }).values[0].format, "number:3");
    // a count is not in the field's unit: neither format fits it
    assert.equal(updateValue(at("number:1"), 0, { agg: "count" }, { defaults }).values[0].format, null);
    assert.equal(updateValue(at("currency:EUR"), 0, { agg: "count" }, { defaults }).values[0].format, null);
    // a format the patch names wins; without the host's settings a new aggregator starts automatic
    assert.equal(updateValue(at("number:1"), 0, { agg: "median", format: "integer" }, { defaults }).values[0].format, "integer");
    assert.equal(updateValue(at(null), 0, { agg: "median" }).values[0].format, null);
    // a host's format for a count applies to counts only
    const counted = norm({ rows: ["Region"], values: [{ field: "Product", agg: "count", format: "integer" }] });
    assert.equal(updateValue(counted, 0, { agg: "countUnique" }, { defaults: { agg: "count", format: "integer" } }).values[0].format, "integer");
});

test("a middle of its own goes back to automatic when the value's unit can change; 0 and every other setting stay", () => {
    const at = (midpoint, more = {}) => norm({ rows: ["Region"], values: [{ field: "Units", agg: "sum", conditional: { type: "colorScale", colors: ["#1771be", "#e4e6e9", "#d97d00"], midpoint }, ...more }] });
    const middle = (view, patch) => updateValue(view, 0, patch).values[0].conditional.midpoint;
    const share = { type: "percentOfGrandTotal", axis: "rows" };
    assert.equal(middle(at(250), { showAs: share }), undefined);
    assert.equal(middle(at(250), { agg: "average" }), undefined);
    assert.equal(middle(at(0.25, { showAs: share }), { showAs: null }), undefined);
    assert.equal(middle(at(0), { showAs: share }), 0);
    assert.equal(middle(at(0), { agg: "count" }), 0);
    // nothing about the unit: another name, the same calculation picked again
    assert.equal(middle(at(250), { label: "Sold" }), 250);
    assert.equal(middle(at(250), { agg: "sum" }), 250);
    assert.equal(middle(at(0.25, { showAs: share }), { showAs: share }), 0.25);
    // no calculation is null or missing: the same
    const plain = { ...at(250), values: [{ field: "Units", agg: "sum", conditional: { type: "colorScale", colors: ["#1771be", "#e4e6e9", "#d97d00"], midpoint: 250 } }] };
    assert.equal(middle(plain, { showAs: null }), 250);
    assert.equal(middle(at(250, { showAs: null }), { showAs: undefined }), 250);
    // the colours stay, the view given is not changed (Undo goes back to it), and normalize has nothing to say
    const view = at(250);
    const next = updateValue(view, 0, { showAs: share });
    assert.deepEqual(next.values[0].conditional, { type: "colorScale", colors: ["#1771be", "#e4e6e9", "#d97d00"] });
    assert.equal(view.values[0].conditional.midpoint, 250);
    assert.deepEqual(normalize(next, data).issues, []);
});

test("every result is a view normalize accepts without issues", () => {
    let v = empty;
    const steps = [
        (x) => addField(x, "Region", "rows"),
        (x) => addField(x, "Date", "cols"),
        (x) => groupField(x, "Date", "quarter", { name: "Date (quarter)" }).view,
        (x) => addField(x, "Units", "values", { type: "number" }),
        (x) => addField(x, "Product", "filters"),
        (x) => setItemFilter(x, "Product", ["A"], ["A", "B"]),
        (x) => moveField(x, "cols", 0, "rows", 0),
        (x) => updateValue(x, 0, { showAs: { type: "percentOfGrandTotal", axis: "rows" }, format: "percent:1" })
    ];
    for (const step of steps) {
        v = step(v);
        assert.deepEqual(normalize(v, data).issues, [], JSON.stringify(v));
        v = norm(v);
    }
});

test("the chart type table: every entry round-trips and is a chart type of the core", async () => {
    const { CATALOG } = await import("pivotkit-core");
    for (const name of CHART_TYPE_NAMES) {
        assert.equal(chartTypeOf(CHART_TYPES[name].chart), name);
        assert.ok(CATALOG.chartTypes.includes(CHART_TYPES[name].chart.type), name);
        assert.equal(normalize({ chart: CHART_TYPES[name].chart }, data).issues.length, 0, name);
    }
    assert.equal(chartTypeOf({ type: "bar", stacked: true, horizontal: true }), "horizontal");
    assert.equal(chartTypeOf({ type: "unknown" }), "bar");
    // a stacked area or line of a template is named by its own type, not as bars
    assert.equal(chartTypeOf({ type: "area", stacked: true }), "area");
    assert.equal(chartTypeOf({ type: "line", stacked: true }), "line");
    assert.equal(chartTypeOf({ type: "pie", horizontal: true }), "pie");
    // the picker offers bars and lines and the treemap (#518), after the types before them
    assert.deepEqual(CHART_TYPE_NAMES.slice(-2), ["combo", "treemap"]);
    assert.equal(CHART_TYPES.combo.icon, "combo");
    assert.equal(CHART_TYPES.treemap.icon, "treemap");
});

test("a date placed on an axis or in Filters comes grouped; a value gets the host's defaults", () => {
    let v = addField(empty, "Date", "rows", { type: "date", dateUnit: "yearMonth", groupName: "Date (Month)" });
    assert.deepEqual(v.rows, ["Date (Month)"]);
    assert.deepEqual(v.derived, [{ name: "Date (Month)", field: "Date", by: "yearMonth" }]);
    // placed again elsewhere, the grouping moves instead of staying twice
    v = addField(norm(v), "Date", "cols", { type: "date", dateUnit: "yearMonth", groupName: "Date (Month)" });
    assert.deepEqual([v.rows, v.cols], [[], ["Date (Month)"]]);
    const f = norm(addField(empty, "Date", "filters", { type: "date", dateUnit: "year", groupName: "Date (Year)" }));
    assert.deepEqual(filterZoneFields(f), ["Date (Year)"]);
    assert.deepEqual(normalize(f, data).issues, []);
    const withDefaults = addField(empty, "Units", "values", { type: "number", defaults: { agg: "average", format: "duration:h" } });
    assert.deepEqual([withDefaults.values[0].agg, withDefaults.values[0].format], ["average", "duration:h"]);
    const wrong = addField(empty, "Region", "values", { type: "string", defaults: { agg: "sum", format: "nonsense" } });
    assert.deepEqual([wrong.values[0].agg, wrong.values[0].format], ["count", null], "a default that does not fit is ignored");
    assert.equal(defaultAgg("number", "median"), "median");
});

test("swapping rows and columns takes collapsed groups and calculations along", () => {
    const v = norm({
        rows: ["Region", "Product"], cols: [], collapsed: { rows: [["North"]], cols: [] },
        values: [{ field: "Units", agg: "sum", showAs: { type: "runningTotal", axis: "rows" } }, { field: "Units", agg: "sum", showAs: { type: "percentOfRowTotal" } }]
    });
    const s = swapAxes(v);
    assert.equal(v.collapsed.rows.length, 1);
    assert.deepEqual([s.rows, s.cols, s.collapsed], [[], ["Region", "Product"], { rows: [], cols: [["North"]] }]);
    assert.deepEqual(s.values.map((x) => x.showAs), [{ type: "runningTotal", axis: "cols" }, { type: "percentOfColumnTotal", axis: "cols" }]);
    assert.deepEqual(normalize(s, data).issues, []);
    assert.deepEqual(swapAxes(s).values.map((x) => x.showAs.type), ["runningTotal", "percentOfRowTotal"]);
});

test("a ninth field on an axis is over the limit the core keeps; the UI refuses it instead of losing it", () => {
    const wide = encode([Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`F${i}`, i]))]);
    let view = normalize({}, wide).view;
    for (let i = 0; i < 8; i++) {
        view = addField(view, `F${i}`, "rows");
    }
    assert.equal(zoneOverLimit(view, undefined), null);
    const ninth = addField(view, "F8", "rows");
    assert.deepEqual(zoneOverLimit(ninth, undefined), { zone: "rows", max: 8 });
    // normalize would keep eight and drop the ninth without a word in the UI
    assert.equal(normalize(ninth, wide).view.rows.length, 8);
    assert.deepEqual(zoneOverLimit({ rows: [], cols: ["a", "b", "c"], values: [] }, { axisFields: 2 }), { zone: "cols", max: 2 });
    const values = { rows: [], cols: [], values: Array.from({ length: 17 }, () => ({ agg: "count" })) };
    assert.deepEqual(zoneOverLimit(values, {}), { zone: "values", max: 16 });
    assert.equal(zoneOverLimit(values, { values: 20 }), null);
});

test("the range form: the numbers of a field, and a start too far from them", () => {
    assert.deepEqual(numberRange(data, "Units"), { min: 1, max: 7 });
    assert.equal(numberRange(data, "Region"), null);
    assert.equal(numberRange(data, "Missing"), null);
    const quakes = { min: 2.5, max: 9.1 };
    assert.equal(binProblem(0.5, 0, quakes), null);
    // far, but the ranges can still be told apart: the same ranges as from 0
    assert.equal(binProblem(0.5, 1e9, quakes), null);
    assert.equal(binProblem(0.5, -1e15, quakes), null);
    // every row would land in "(blank)"
    assert.equal(binProblem(0.5, 1e17, quakes), "far");
    assert.equal(binProblem(0.5, -1e16, quakes), "far");
    assert.equal(binProblem(0.5, 1e17, null), null);
});

test("chart display settings change without the type, and stay when the type changes", () => {
    const v = norm({ rows: ["Region"], values: [{ field: "Units", agg: "sum" }] });
    const shown = setChartDisplay(v, { valueLabels: "value", legend: "bottom", title: "Units", smooth: true, axisLabels: "auto", groupLabels: "auto", labelPosition: "inside", tooltip: "axis", colors: [], tooltipShare: false });
    // the type stays the view's default: automatic, until the user picks one
    assert.deepEqual(shown.chart, { type: "auto", stacked: false, horizontal: false, valueLabels: "value", legend: "bottom", title: "Units", smooth: true, axisLabels: "auto", groupLabels: "auto", labelPosition: "inside", tooltip: "axis", zoom: "auto", stackPercent: false, hidden: [], referenceLines: { average: false, trend: false, target: null, extremes: false }, colors: [], tooltipShare: false });
    // the display mode is the user's: a setting does not switch to the chart
    assert.equal(shown.display, "table");
    const line = setChart(shown, "line");
    assert.deepEqual([line.chart.type, line.chart.title, line.chart.legend, line.chart.smooth], ["line", "Units", "bottom", true]);
    assert.deepEqual(norm(line).chart, line.chart);
    // "Automatic" again: the data decides once more, the display settings stay
    const auto = setChart(line, "auto");
    assert.deepEqual([auto.chart.type, auto.chart.stacked, auto.chart.horizontal, auto.chart.title], ["auto", false, false, "Units"]);
    assert.deepEqual(norm(auto).chart, auto.chart);
});

test("reference lines: a display setting, the chart type stays; a pie keeps them for later (#48)", () => {
    const v = setChart(norm({ rows: ["Region"], values: [{ field: "Units", agg: "sum" }] }), "bar");
    const average = setChartDisplay(v, { referenceLines: { ...v.chart.referenceLines, average: true } });
    assert.deepEqual(average.chart.referenceLines, { average: true, trend: false, target: null, extremes: false });
    const target = setChartDisplay(average, { referenceLines: { ...average.chart.referenceLines, target: 1500 } });
    assert.deepEqual(target.chart.referenceLines, { average: true, trend: false, target: 1500, extremes: false });
    assert.equal(target.chart.type, "bar");
    assert.deepEqual(v.chart.referenceLines, { average: false, trend: false, target: null, extremes: false }, "the view itself is not changed");
    // a pie keeps them for when the chart has bars again
    const pie = setChart(target, "pie");
    assert.deepEqual(setChart(pie, "line").chart.referenceLines, target.chart.referenceLines);
    assert.deepEqual(norm(target).chart, target.chart);
});

test("a target typed as a percentage is a share: 25% is 0.25, or 25 for a value that counts in percent (#48)", () => {
    assert.equal(parseTarget("25%", "en-US", "percent"), 0.25);
    assert.equal(parseTarget(" 12,5 % ", "de-DE", "percent:1"), 0.125);
    assert.equal(parseTarget("25%", "en-US", "percent100:1"), 25);
    assert.equal(parseTarget("0.25", "en-US", "percent"), 0.25, "the share itself as it is");
    // the numbers of a filter's value: the locale's marks, a plain number with a point anywhere
    assert.equal(parseTarget("1.500", "de-DE", "number"), 1500);
    assert.equal(parseTarget("1500.5", "de-DE", "number"), 1500.5);
    assert.equal(parseTarget("lots", "en-US", "number"), null);
    assert.equal(parseTarget("%", "en-US", "percent"), null);
    // "%" means a share only for a value shown in percent: elsewhere it is no number
    assert.equal(parseTarget("25%", "en-US", "number"), null);
    assert.equal(parseTarget("25%", "en-US", undefined), null);
    assert.equal(parseTarget("", "en-US", "percent"), null);
});

test("expand all and collapse all are offered only when they change something, and say why not", () => {
    const one = norm({ rows: ["Region"], values: [{ field: "Units", agg: "sum" }] });
    // one field in Rows: both say they need two fields, the one reason that helps (#580)
    assert.deepEqual(rowFolding(one, []), { canExpand: false, canCollapse: false, collapsed: 0, open: 0, why: { expand: "collapseNeedsRows", collapse: "collapseNeedsRows" } });
    const two = norm({ rows: ["Region", "Product"], values: [{ field: "Units", agg: "sum" }] });
    const outer = [["North"], ["South"], ["West"]];
    assert.deepEqual(rowFolding(two, outer), { canExpand: false, canCollapse: true, collapsed: 0, open: 3, why: { expand: "expandNothing", collapse: null } });
    const some = toggleCollapsed(two, "rows", ["South"]);
    assert.deepEqual([rowFolding(some, outer).canExpand, rowFolding(some, outer).canCollapse, rowFolding(some, outer).open], [true, true, 2]);
    let all = some;
    for (const p of [["North"], ["West"]]) {
        all = toggleCollapsed(all, "rows", p);
    }
    assert.deepEqual(rowFolding(all, outer), { canExpand: true, canCollapse: false, collapsed: 3, open: 0, why: { expand: null, collapse: "collapseAllDone" } });
    // every reason rowFolding returns is a key of the menus' texts (the settings menus show it), in both languages
    const reasons = new Set([one, two, some, all].flatMap((v) => Object.values(rowFolding(v, outer).why)).concat(Object.values(rowFolding(one, []).why)).filter(Boolean));
    assert.deepEqual([...reasons].sort(), ["collapseAllDone", "collapseNeedsRows", "expandNothing"]);
    for (const key of reasons) {
        assert.equal(typeof MENU.en[key], "string", key);
        assert.equal(typeof MENU.de[key], "string", key);
        assert.ok(Object.hasOwn(menuEn, key) && Object.hasOwn(menuDe, key), `${key} is not a menu text`);
    }
});

test("a total that would change nothing in the view is named with the reason", () => {
    const none = norm({ values: [{ field: "Units", agg: "sum" }] });
    assert.deepEqual(TOTALS.map((k) => totalNoEffect(none, k)), ["needsRowField", "needsColField", "needsRowFields", "needsColFields"]);
    const one = norm({ rows: ["Region"], cols: ["Product"], values: [{ field: "Units", agg: "sum" }] });
    assert.deepEqual(TOTALS.map((k) => totalNoEffect(one, k)), [null, null, "needsRowFields", "needsColFields"]);
    const two = norm({ rows: ["Region", "Product"], cols: ["Product"], values: [{ field: "Units", agg: "sum" }] });
    assert.equal(totalNoEffect(two, "rowSubtotals"), null);
    // without values the table draws no totals: every switch whose axis is there needs a value (#156)
    const labelsOnly = norm({ rows: ["Region", "Product"] });
    assert.deepEqual(TOTALS.map((k) => totalNoEffect(labelsOnly, k)), ["needsValue", "needsColField", "needsValue", "needsColFields"]);
    for (const key of ["needsRowField", "needsColField", "needsRowFields", "needsColFields", "needsValue"]) {
        assert.equal(typeof MENU.en[key], "string");
        assert.equal(typeof MENU.de[key], "string");
    }
});

test("a chart type picked while table and chart are side by side keeps both (#51)", async () => {
    assert.equal(setChart({ display: "both", chart: { type: "bar" } }, "line").display, "both");
    assert.equal(setChart({ display: "table", chart: { type: "bar" } }, "line").display, "chart");
});
