// Fixed colours per category across charts and the share in the tooltip (#54): the view's chart.colors
// and a host's colorMap in the ECharts option (the screen, the SVG and the printed report draw it).
import { test } from "node:test";
import assert from "node:assert/strict";
import { computePivot, emptyView, encode, fromViewFile, normalize, toViewFile, validate } from "../../src/index.js";
import { decorateOption, toEChartsOption } from "../../src/chart-style.js";
import { PLAIN_COLOR } from "../../src/chart-colors.js";

const NO_TOKENS = { getPropertyValue: () => "" };
const SALES = encode([
    { Region: "North", Category: "Hardware", Revenue: 20 },
    { Region: "North", Category: "Services", Revenue: 10 },
    { Region: "South", Category: "Hardware", Revenue: 15 },
    { Region: "South", Category: "Software", Revenue: 25 }
]);
const VIEW = { rows: ["Region"], cols: ["Category"], values: [{ field: "Revenue", agg: "sum" }], formatting: { locale: "en-US" } };
const pivot = (chart, view = VIEW) => computePivot(SALES, { ...view, chart });
const norm = (input, options) => normalize(input, SALES, options).view;

test("the view keeps a colour per name and whether the tooltip shows the share, checked", () => {
    assert.deepEqual(emptyView().chart.colors, []);
    assert.equal(emptyView().chart.tooltipShare, false);
    const v = norm({ chart: { colors: [{ name: "North", color: "#E3000F" }, { name: "Software", color: "#287233" }, { name: "north", color: "#000" }], tooltipShare: true } });
    // each name once, the first one wins; names match without regard to case
    assert.deepEqual(v.chart.colors, [{ name: "North", color: "#E3000F" }, { name: "Software", color: "#287233" }]);
    assert.equal(v.chart.tooltipShare, true);
    // a colour is #rgb or #rrggbb; anything else is left out and reported
    const bad = validate({ chart: { colors: [{ name: "North", color: "red; background: url(x)" }, { name: 3, color: "#fff" }, "North"] } }, SALES);
    assert.deepEqual(bad.errors.map((e) => e.path), ["chart.colors[0]", "chart.colors[1]", "chart.colors[2]"]);
    // a colour in an array is no colour, though RegExp.test reads ["#fff"] as "#fff"
    const wrapped = normalize({ chart: { colors: [{ name: "North", color: ["#fff"] }] } }, SALES);
    assert.deepEqual(wrapped.view.chart.colors, []);
    assert.deepEqual(wrapped.issues.map((i) => i.path), ["chart.colors[0]"]);
    assert.deepEqual(norm({ chart: { colors: { North: "#fff" } } }).chart.colors, []);
    assert.deepEqual(norm({ chart: JSON.parse('{"colors":[{"name":"__proto__","color":"#abc"}]}') }).chart.colors, [{ name: "__proto__", color: "#abc" }]);
    assert.equal(norm({ chart: { colors: [{ name: "a", color: "#111" }, { name: "b", color: "#222" }, { name: "c", color: "#333" }] } }, { limits: { items: 2 } }).chart.colors.length, 2);
    // a name has at most 10,000 characters
    const longest = "x".repeat(10_000);
    const cut = normalize({ chart: { colors: [{ name: longest, color: "#111" }, { name: `${longest}x`, color: "#222" }] } }, SALES);
    assert.deepEqual([cut.view.chart.colors, cut.issues.map((i) => i.path)], [[{ name: longest, color: "#111" }], ["chart.colors[1]"]]);
});

test("a series takes its colour by name: from the view, else from the host's colorMap; others keep the palette", () => {
    const o = toEChartsOption(pivot({ type: "bar", colors: [{ name: "software", color: "#287233" }] }), { colorMap: { HARDWARE: "#e3000f", Software: "#0000ff" } });
    const colorOf = (s) => s.itemStyle?.color ?? null;
    // the view wins over the host; names match without regard to case
    assert.deepEqual(o.series.map((s) => [s.name, colorOf(s)]), [["Hardware", "#e3000f"], ["Services", null], ["Software", "#287233"]]);
    // with a theme's palette, the others keep the palette's colour of their place: a fixed colour moves no other one
    const themed = toEChartsOption(pivot({ type: "bar" }), { colorMap: { Hardware: "#e3000f" }, theme: { colors: ["#111111", "#222222", "#333333"] } });
    assert.deepEqual(themed.series.map((s) => s.itemStyle?.color), ["#e3000f", "#222222", "#333333"]);
    const slices = toEChartsOption(pivot({ type: "pie" }), { colorMap: { North: "#e3000f" }, theme: { colors: ["#111111", "#222222"] } });
    assert.deepEqual(slices.series[0].data.map((d) => d.itemStyle?.color), ["#e3000f", "#222222"]);
    // a line and an area take it for the line and the fill too
    const area = toEChartsOption(pivot({ type: "area" }), { colorMap: { Hardware: "#e3000f" } });
    assert.deepEqual([area.series[0].itemStyle.color, area.series[0].lineStyle.color, area.series[0].areaStyle.color], ["#e3000f", "#e3000f", "#e3000f"]);
    // the marks keep it after the report's own styles
    const drawn = decorateOption(o, NO_TOKENS, { width: 800, height: 480 });
    assert.equal(drawn.series[0].itemStyle.color, "#e3000f");
    assert.equal(drawn.series[0].itemStyle.borderRadius.length, 4);
    const line = decorateOption(area, NO_TOKENS);
    assert.deepEqual([line.series[0].lineStyle.color, line.series[0].lineStyle.width, line.series[0].areaStyle.color], ["#e3000f", 2, "#e3000f"]);
});

test("a pie's slices take their colour by name; a host's colour that is not a plain colour is left out", () => {
    const o = toEChartsOption(pivot({ type: "pie" }), { colorMap: { south: "rgb(10, 20, 30)", North: "url(#x)" } });
    const data = o.series[0].data;
    assert.deepEqual(data.map((d) => [d.name, d.itemStyle?.color ?? null]), [["North", null], ["South", "rgb(10, 20, 30)"]]);
    // the pie keeps them through the report's marks
    assert.equal(decorateOption(o, NO_TOKENS).series[0].data[1].itemStyle.color, "rgb(10, 20, 30)");
    // a heatmap has no series to colour
    assert.doesNotThrow(() => toEChartsOption(pivot({ type: "heatmap" }), { colorMap: { North: "#fff" } }));
});

test("the tooltip's share: a formatter of the locale's percent on every chart but the heatmap", () => {
    const o = toEChartsOption(pivot({ type: "bar", tooltipShare: true }));
    assert.equal(o.tooltip.shareFormatter(33.333), "33.3%");
    const de = toEChartsOption(computePivot(SALES, { ...VIEW, formatting: { locale: "de-DE" }, chart: { type: "pie" } }));
    assert.equal(de.tooltip.shareFormatter(25), "25,0 %");
});

test("a host's colour: hex of 3, 4, 6 or 8 digits, rgb(), hsl() or a colour name; others are left out (#54 review)", () => {
    for (const ok of ["#abc", "#abcd", "#aabbcc", "#aabbccdd", "rgb(1, 2, 3)", "hsla(10, 20%, 30%, 0.5)", "rebeccapurple"]) assert.ok(PLAIN_COLOR.test(ok), ok);
    for (const bad of ["#abcde", "#aabbccd", "#ab", "url(#x)", "red; x", "expression(1)"]) assert.ok(!PLAIN_COLOR.test(bad), bad);
    // where the runtime knows CSS, a name must be a colour it reads
    const had = Object.hasOwn(globalThis, "CSS");
    const real = globalThis.CSS;
    globalThis.CSS = { supports: (_property, value) => value !== "notacolour" };
    try {
        const o = toEChartsOption(pivot({ type: "bar" }), { colorMap: { Hardware: "notacolour", Services: "teal" } });
        assert.equal(o.series[1].itemStyle.color, "teal");
        assert.notEqual(o.series[0].itemStyle?.color, "notacolour");
    } finally {
        // a runtime without CSS (Node) gets no CSS key back, so later tests see the runtime as it was
        if (had) {
            globalThis.CSS = real;
        } else {
            delete globalThis.CSS;
        }
    }
});

test("a view file leaves out colors and tooltipShare at their defaults and keeps them when set; reading puts them back", () => {
    const plain = norm({ rows: ["Region"], values: [{ field: "Revenue", agg: "sum" }] });
    const file = toViewFile(plain, { name: "Revenue" });
    assert.equal("colors" in file.view.chart, false);
    assert.equal("tooltipShare" in file.view.chart, false);
    assert.deepEqual(fromViewFile(file).view.chart.colors, []);
    const set = norm({ ...plain, chart: { colors: [{ name: "North", color: "#e3000f" }], tooltipShare: true } });
    const written = toViewFile(set, { name: "Revenue" }).view.chart;
    assert.deepEqual([written.colors, written.tooltipShare], [[{ name: "North", color: "#e3000f" }], true]);
});

test("a key a colour entry does not have is reported, the entry still used (#54 review)", () => {
    const { warnings } = validate({ chart: { colors: [{ name: "North", color: "#e3000f", shade: "dark" }] } }, SALES);
    assert.deepEqual(warnings.map((w) => [w.path, w.code]), [["chart.colors[0].shade", "unknownKey"]]);
    assert.deepEqual(norm({ chart: { colors: [{ name: "North", color: "#e3000f", shade: "dark" }] } }).chart.colors, [{ name: "North", color: "#e3000f" }]);
});
