// The names a view stores for the chart (chart.hidden, chart.colors) and a host's colorMap: a number
// item once read "1.5" in every language, and a report with a decimal comma shows "1,5" (#1481).
import { test } from "node:test";
import assert from "node:assert/strict";
import { computePivot, encode, listSeparator, toSeries } from "../../src/index.js";
import { referenceLines, toEChartsOption, withShownNames } from "pivotkit-core/chart";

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

test("withShownNames changes only a name the chart does not show", () => {
    const series = (names) => ({ series: names.map((name) => ({ name })), categories: [] });
    assert.deepEqual(withShownNames({ hidden: ["1.5", "Other"] }, series(["1,5"])), { hidden: ["1,5", "Other"] });
    assert.deepEqual(withShownNames({ hidden: ["1.5"] }, series(["1.5", "1,5"])).hidden, ["1.5"], "a text item of that name comes first");
    assert.deepEqual(withShownNames({ hidden: ["North / 1.5"] }, series(["North / 1,5"])).hidden, ["North / 1,5"]);
    assert.deepEqual(withShownNames({ hidden: ["2.5"] }, toSeries(pivot({}))).hidden, ["2,5"]);
});

test("listSeparator: a semicolon between numbers where the locale writes a decimal comma", () => {
    assert.equal(listSeparator(true, "de-DE"), "; ");
    assert.equal(listSeparator(true, "en-US"), ", ");
    assert.equal(listSeparator(false, "de-DE"), ", ");
});
