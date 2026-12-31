// The shared default colours (scripts/colour-values.js): every copy in the packages is what
// scripts/colours.js writes, and the script notices a copy that differs or lost a line.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CHART_COLORS } from "pivotkit-core";
import { COLOURS } from "../scripts/colour-values.js";
import { COLOUR_TOKENS, colourCopies } from "../scripts/colours.js";

test("every copy of the shared colours is what scripts/colours.js writes", () => {
    const copies = colourCopies();
    assert.equal(copies.length, 4);
    for (const { file, committed, written } of copies) {
        assert.ok(written === committed, `${file} differs from scripts/colour-values.js: node scripts/colours.js`);
    }
});

test("a changed value in a copy is noticed, in the light and in the dark theme", () => {
    const { amountLow: low, amountHigh: high, scales } = COLOURS;
    const held = (file) => (file.endsWith("scales.js") ? Object.values(scales.redGreen).flat() : [low.light, high.light, ...(file.endsWith("defaults.js") ? [] : [low.dark, high.dark])]);
    for (const { file, committed, write } of colourCopies()) {
        for (const colour of held(file)) {
            const changed = committed.replaceAll(colour, "#123456");
            assert.notEqual(changed, committed, `${file} holds ${colour}`);
            assert.equal(write(changed), committed, `${file}: ${colour} is written back`);
        }
    }
    const [{ write, committed }] = colourCopies();
    assert.throws(() => write(committed.replaceAll("--pk-chart-8:", "--pk-chart-eight:")), /--pk-chart-8/, "a line that is gone");
});

test("the shared colours are complete: a light and a dark #rrggbb each, a token for every series colour", () => {
    for (const [name, value] of Object.entries(COLOUR_TOKENS)) {
        assert.deepEqual(Object.keys(value), ["light", "dark"], name);
        for (const colour of Object.values(value)) assert.match(colour, /^#[0-9a-f]{6}$/, name);
    }
    assert.equal(COLOURS.series.length, CHART_COLORS);
});
