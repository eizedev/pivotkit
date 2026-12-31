// The built-in colour scales and the neutral middle (src/scales.js): what a view stores, which tones the
// grid gives a cell, and what normalize() keeps of a middle.
import { test } from "node:test";
import assert from "node:assert/strict";
import { COLOR_SCALES, builtInScale, computePivot, encode, normalize, toGrid } from "../src/index.js";

const stylesOf = (values, conditional) => {
    const encoded = encode(values.map((v, i) => ({ k: `k${i}`, v })));
    const grid = toGrid(computePivot(encoded, { rows: ["k"], values: [{ field: "v", agg: "sum", conditional: { type: "colorScale", ...conditional } }] }));
    return grid.rows.flat().filter((c) => c?.kind === "value" && c.total === 0).map((c) => c.style);
};

test("a view's colours lead to the built-in scale: today's, the former ones, in any case; other colours to none", () => {
    assert.equal(builtInScale(COLOR_SCALES.blueRed)?.name, "blueRed");
    assert.equal(builtInScale(["#2A78D6", "#F2F2F2", "#E34948"])?.name, "blueRed", "the tones up to 0.21");
    assert.equal(builtInScale(["#e34948", "#f2d16b", "#1baf7a"])?.name, "redGreen");
    assert.equal(builtInScale([...COLOR_SCALES.blueRed].reverse()), null);
    assert.equal(builtInScale(["#1771be", "#d97d00"]), null);
    assert.equal(builtInScale([]), null);
});

test("a built-in scale is its name and its light and dark tones, and nobody can change them for the others", () => {
    const scale = builtInScale(COLOR_SCALES.blueRed);
    assert.deepEqual(Object.keys(scale), ["name", "light", "dark"]);
    for (const tones of [scale.light, scale.dark, COLOR_SCALES.blueRed]) assert.throws(() => tones.push("#000000"), TypeError);
});

test("a cell has the scale's light tone and its dark one; a view's own colours have no dark tone", () => {
    const { light, dark } = builtInScale(COLOR_SCALES.blueOrange);
    for (const colors of [COLOR_SCALES.blueOrange, ["#2a78d6", "#f2f2f2", "#eb6834"]]) {
        const styles = stylesOf([1, 2, 3], { colors });
        assert.deepEqual(styles.map((s) => s.color), light);
        assert.deepEqual(styles.map((s) => s.dark), dark);
    }
    assert.deepEqual(stylesOf([1, 3], { colors: ["#000000", "#ffffff"] }), [{ scale: 0, color: "#000000" }, { scale: 1, color: "#ffffff" }]);
    assert.deepEqual(stylesOf([1, 3], {}), [{ scale: 0, color: null }, { scale: 1, color: null }], "the theme's");
});

test("the middle: the same distance has the same strength, and values on both sides have different colours", () => {
    const at = (values, midpoint) => stylesOf(values, { colors: COLOR_SCALES.blueOrange, midpoint }).map((s) => Number(s.scale.toFixed(4)));
    assert.deepEqual(at([-0.04, 0.02], 0), [0, 0.75], "-4 % the full low colour, +2 % half way to the high one");
    assert.deepEqual(at([-2, 0, 2, 10], 0), [0.4, 0.5, 0.6, 1]);
    // none: halfway between the smallest and the largest
    assert.deepEqual(at([-2, 4, 10], undefined), [0, 0.5, 1]);
    // outside the values: one direction only
    assert.deepEqual(at([2, 4, 6], 0), [0.6667, 0.8333, 1]);
    assert.deepEqual(at([2, 4, 6], 10), [0, 0.125, 0.25]);
    // every value at the middle, and values far apart
    assert.deepEqual(at([5, 5], 5), [0.5, 0.5]);
    assert.deepEqual(at([-1.7e308, 1.7e308], 0), [0, 1]);
    assert.deepEqual(at([-1.7e308, 1.7e308], undefined), [0, 1]);
    // a middle far from the values: every place is a number
    assert.deepEqual(at([-1.7e308, 3], 1e308), [0, 0.3148]);
    assert.deepEqual(at([-1.7e308, 1.7e308], 1.7e308), [0, 0.5]);
    assert.deepEqual(at([1, 3], -1.7e308), [1, 1]);
    // the smallest number has no half: it counts as 0
    assert.deepEqual(at([0, 5e-324], undefined), [0.5, 0.5]);
});

test("a cell without a finite number has no colour and no bar, and the others are placed without it", () => {
    const cellsOf = (conditional) => {
        const rows = [{ k: "a", v: 1.7e308 }, { k: "a", v: 1.7e308 }, { k: "b", v: 1 }, { k: "c", v: 3 }];
        const grid = toGrid(computePivot(encode(rows), { rows: ["k"], values: [{ field: "v", agg: "sum", conditional }] }));
        const cells = grid.rows.flat().filter((c) => c?.kind === "value" && c.total === 0);
        assert.equal(cells[0].value, Infinity);
        return cells.map((c) => c.style);
    };
    const { light, dark } = builtInScale(COLOR_SCALES.blueOrange);
    assert.deepEqual(cellsOf({ type: "colorScale", colors: COLOR_SCALES.blueOrange }), [undefined, { scale: 0, color: light[0], dark: dark[0] }, { scale: 1, color: light[2], dark: dark[2] }]);
    assert.deepEqual(cellsOf({ type: "colorScale" }), [undefined, { scale: 0, color: null }, { scale: 1, color: null }]);
    assert.deepEqual(cellsOf({ type: "dataBar" }), [undefined, { bar: 1 / 3, color: null }, { bar: 1, color: null }]);
});

test("a bar's length is a number for values far apart", () => {
    assert.deepEqual(stylesOf([-1.7e308, 0, 1.7e308], { type: "dataBar" }).map((s) => s.bar), [0, 0.5, 1]);
    for (const values of [[0, 5e-324], [-5e-324, 5e-324], [0, 0]]) assert.deepEqual(stylesOf(values, { type: "dataBar" }).map((s) => s.bar), [0, 0], String(values));
});

test("normalize keeps a middle of a three-colour scale, and names one that has no middle colour", () => {
    const read = (conditional) => {
        const { view, issues } = normalize({ values: [{ agg: "count", conditional: { type: "colorScale", ...conditional } }] });
        return [view.values[0].conditional.midpoint, issues.map((i) => i.code)];
    };
    const colors = [...COLOR_SCALES.blueOrange];
    assert.deepEqual(read({ colors, midpoint: 0 }), [0, []]);
    assert.deepEqual(read({ colors, midpoint: -0.05 }), [-0.05, []]);
    assert.deepEqual(read({ colors }), [undefined, []]);
    assert.deepEqual(read({ colors, midpoint: null }), [undefined, []]);
    assert.deepEqual(read({ colors, midpoint: "0" }), [undefined, ["scaleMidpoint"]]);
    assert.deepEqual(read({ colors, midpoint: Infinity }), [undefined, []], "JSON has no Infinity: null");
    assert.deepEqual(read({ colors: ["#000000", "#ffffff"], midpoint: 0 }), [undefined, ["scaleMidpoint"]]);
    assert.deepEqual(read({ midpoint: 0 }), [undefined, ["scaleMidpoint"]], "the theme's scale");
    // former tones stay as the view has them, no issue
    const former = { values: [{ agg: "count", conditional: { type: "colorScale", colors: ["#2a78d6", "#f2f2f2", "#eb6834"] } }] };
    assert.deepEqual(normalize(former).issues, []);
    assert.deepEqual(normalize(former).view.values[0].conditional.colors, ["#2a78d6", "#f2f2f2", "#eb6834"]);
});
