// The names a view stores for the chart (chart.hidden, chart.colors) and a host's colorMap: a number
// item is stored as "1.5" in every language, and a report with a decimal comma shows "1,5" (#1481).
// A rule on such an item's label and the lists of such items, too.
import { test } from "node:test";
import assert from "node:assert/strict";
import { computePivot, describeView, encode, listSeparator, numberItemText, toSeries } from "../../src/index.js";
import { referenceLines, storedName, toEChartsOption, withShownNames } from "../../src/chart-style.js";

const DATA = encode([
    { Region: "North", Size: 1.5, Units: 10 },
    { Region: "North", Size: 2.5, Units: 30 },
    { Region: "South", Size: 1.5, Units: 20 },
    { Region: "South", Size: 2.5, Units: 40 }
]);
const pivot = (chart, view = {}) => computePivot(DATA, { rows: ["Region"], cols: ["Size"], values: [{ field: "Units", agg: "sum" }], formatting: { locale: "de-DE" }, ...view, chart });

test("a hidden entry stored with a dot stays hidden in a report with a decimal comma", () => {
    for (const hidden of [["1.5"], ["1,5"]]) {
        const option = toEChartsOption(pivot({ type: "bar", hidden }));
        assert.deepEqual(option.series.map((s) => s.name), ["1,5", "2,5"]);
        assert.deepEqual(option.legend.selected, { "1,5": false }, hidden[0]);
        const [average] = referenceLines(pivot({ type: "bar", hidden, stacked: true, referenceLines: { average: true } }));
        assert.equal(average.value, 35, "the average of the shown series alone");
    }
    const tiles = toEChartsOption(pivot({ type: "treemap", hidden: ["1.5"] }, { rows: ["Size"], cols: [] }));
    assert.deepEqual(tiles.series[0].data.map((d) => d.name), ["2,5"]);
});

test("a colour stored with a dot, the view's or the host's, is the entry's", () => {
    const colorOf = (chart, options) => toEChartsOption(pivot({ type: "bar", ...chart }), options).series[0].itemStyle.color;
    assert.equal(colorOf({ colors: [{ name: "1.5", color: "#112233" }] }), "#112233");
    assert.equal(colorOf({}, { colorMap: { 1.5: "#445566" } }), "#445566");
});

test("toSeries gives the shown name and the one a view stores, the same in every language", () => {
    for (const locale of ["de-DE", "en-US"]) {
        const s = toSeries(pivot({}, { formatting: { locale }, values: [{ field: "Units", agg: "sum" }, { field: "Units", agg: "max" }] }));
        assert.deepEqual(s.series.map((x) => x.storedName), ["1.5 / Sum of Units", "1.5 / Max of Units", "2.5 / Sum of Units", "2.5 / Max of Units"], locale);
        const rows = toSeries(pivot({}, { formatting: { locale }, rows: ["Region", "Size"], cols: [] }));
        assert.deepEqual(rows.storedCategories.slice(0, 2), ["North / 1.5", "North / 2.5"], locale);
        assert.equal(rows.categories[0], locale === "de-DE" ? "North / 1,5" : "North / 1.5");
    }
});

test("a view saved in one language opens the same in the other: hidden entries and colours", () => {
    const view = (locale) => ({ formatting: { locale } });
    for (const [from, to, shown] of [["de-DE", "en-US", "1.5"], ["en-US", "de-DE", "1,5"]]) {
        const saved = toSeries(pivot({}, view(from))).series[0];
        const name = storedName({ type: "bar" }, toSeries(pivot({}, view(from))), saved.name);
        const option = toEChartsOption(pivot({ type: "bar", hidden: [name], colors: [{ name, color: "#112233" }] }, view(to)));
        assert.deepEqual(option.legend.selected, { [shown]: false }, `${from} to ${to}`);
        assert.equal(option.series[0].itemStyle.color, "#112233", `${from} to ${to}`);
    }
});

test("a stored colour finds its entry without regard to case, as a shown one does", () => {
    const view = { values: [{ field: "Units", agg: "sum" }, { field: "Units", agg: "max" }] };
    const colorOf = (chart, options) => toEChartsOption(pivot({ type: "bar", ...chart }, view), options).series[0].itemStyle.color;
    assert.equal(colorOf({ colors: [{ name: "1.5 / sum of units", color: "#112233" }] }), "#112233");
    assert.equal(colorOf({}, { colorMap: { "1.5 / SUM OF UNITS": "#445566" } }), "#445566");
});

test("a text item keeps its name: 1.5 does not hide the text 1,5", () => {
    const texts = encode([{ Region: "North", Size: "1,5", Units: 1 }, { Region: "North", Size: "x", Units: 2 }]);
    const result = computePivot(texts, { rows: ["Region"], cols: ["Size"], values: [{ field: "Units", agg: "sum" }], formatting: { locale: "de-DE" } });
    const series = toSeries(result);
    assert.equal(series.series[0].storedName, "1,5");
    assert.deepEqual(withShownNames({ type: "bar", hidden: ["1.5"] }, series).hidden, ["1.5"]);
});

test("withShownNames and storedName: the drawn type's entries, a name of no entry stays", () => {
    const s = toSeries(pivot({}, { rows: ["Size"], cols: [] }));
    assert.deepEqual(withShownNames({ type: "pie", hidden: ["2.5", "Other"] }, s).hidden, ["2,5", "Other"]);
    assert.deepEqual(withShownNames({ type: "bar", hidden: ["2.5"] }, s).hidden, ["2.5"], "bars name the series, not the categories");
    assert.equal(storedName({ type: "treemap" }, s, "2,5"), "2.5");
    assert.equal(storedName({ type: "pie" }, s, "Other"), "Other");
    // chart data of a caller's own, without the stored names
    assert.deepEqual(withShownNames({ hidden: ["A"] }, { series: [{ name: "A" }], categories: [] }).hidden, ["A"]);
});

test("listSeparator: a semicolon between numbers and number ranges where the locale writes a decimal comma", () => {
    const { view } = pivot({}, { derived: [{ name: "Band", field: "Size", by: "bin", size: 0.5 }], rows: ["Band"] });
    const of = (fields, locale) => listSeparator(view, DATA, fields, locale);
    assert.equal(of(["Size"], "de-DE"), "; ");
    assert.equal(of(["Band"], "de-DE"), "; ");
    assert.equal(of(["Region", "Size"], "de-DE"), "; ");
    assert.equal(of(["Region", null], "de-DE"), ", ");
    assert.equal(of(["Size", "Band"], "en-US"), ", ");
});

test("List Unique of number ranges can be read in a locale with a decimal comma", () => {
    const result = pivot({}, { derived: [{ name: "Band", field: "Size", by: "bin", size: 0.5 }], cols: [], values: [{ field: "Band", agg: "listUnique" }] });
    const text = result.value(result.rowNodes[1], result.colNodes[0], 0);
    assert.equal(String(text).split("; ").length, 2, String(text));
});

test("a rule on a number's label keeps the same rows in every language, negated too", () => {
    const rowsOf = (locale, filter) => computePivot(DATA, { rows: ["Size"], values: [{ field: "Units", agg: "sum" }], formatting: { locale }, filters: [{ field: "Size", type: "text", on: "label", ...filter }] }).rowNodes.filter((n) => n.parent).map((n) => n.key);
    for (const locale of ["de-DE", "en-US"]) {
        assert.deepEqual(rowsOf(locale, { op: "equals", value: "1.5" }), [1.5], locale);
        assert.deepEqual(rowsOf(locale, { op: "equals", value: "1.5", not: true }), [2.5], locale);
        assert.deepEqual(rowsOf(locale, { op: "beginsWith", value: "1.", not: true }), [2.5], locale);
    }
});

test("numberItemText: the locale's decimal mark in a number and in a part of one, no other text", () => {
    assert.deepEqual([1.5, "1.5", "1.", 2024, "1,5", "1.234,5", "x"].map((v) => numberItemText(v, "de-DE")), ["1,5", "1,5", "1,", "2024", "1,5", "1.234,5", "x"]);
    assert.equal(numberItemText("1.5", "en-US"), "1.5");
});

test("describeView writes a rule on a number's label as the locale does", () => {
    const text = (locale) => describeView({ rows: ["Size"], filters: [{ field: "Size", type: "text", on: "label", op: "equals", value: "1.5" }] }, DATA, { locale }).text;
    assert.match(text("de-DE"), /1,5/);
    assert.match(text("en-US"), /1\.5/);
    assert.match(text(undefined), /1\.5/);
});

test("toSeries makes no second label where the axis has no number item", () => {
    const result = pivot({});
    let stored = 0;
    const counted = { ...result, label: (axis, node, labels, asStored) => {
        stored += asStored && axis === "rows" ? 1 : 0;
        return result.label(axis, node, labels, asStored);
    } };
    const s = toSeries(counted);
    assert.equal(stored, 0, "Region holds text");
    assert.deepEqual(s.storedCategories, ["North", "South"]);
    assert.deepEqual(s.series.map((x) => x.storedName), ["1.5", "2.5"]);
});

test("only a number item is stored alike in every language: other parts of the name follow it", () => {
    const flags = encode([{ On: true, Size: 1.5, Units: 1 }, { On: null, Size: 1.5, Units: 2 }]);
    const s = toSeries(computePivot(flags, { rows: ["On", "Size"], values: [{ field: "Units", agg: "sum" }], formatting: { locale: "de-DE" } }), { labels: { true: "Ja", blank: "(leer)" } });
    assert.deepEqual(s.storedCategories, ["Ja / 1.5", "(leer) / 1.5"]);
});
