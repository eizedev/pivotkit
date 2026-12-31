// The shared default colours (scripts/colour-values.js): every copy in the packages is what
// scripts/colours.js writes, and the script notices a copy that differs or lost a line.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CHART_COLORS } from "pivotkit-core";
import { readFileSync } from "node:fs";
import { COLOURS, ROLES, SHARED } from "../scripts/colour-values.js";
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
    assert.throws(() => write(committed.replaceAll("--pk-chart-12:", "--pk-chart-twelve:")), /--pk-chart-12/, "a line that is gone");
});

test("the shared colours are complete: a light and a dark #rrggbb each, a token for every series colour", () => {
    for (const [name, value] of Object.entries(COLOUR_TOKENS)) {
        assert.deepEqual(Object.keys(value), ["light", "dark"], name);
        for (const colour of Object.values(value)) assert.match(colour, /^#[0-9a-f]{6}$/, name);
    }
    assert.equal(COLOURS.series.length, CHART_COLORS);
});

test("a value that differs from the shared standard has its reason, and the theming page names it", () => {
    const page = readFileSync(new URL("../docs/reference/theming.md", import.meta.url), "utf8");
    const differences = page.slice(page.indexOf("{ #colour-differences }"), page.indexOf("{ #sort-arrows }"));
    const { series, scales, ...single } = ROLES;
    const roles = Object.entries({ ...Object.fromEntries(series.map((role, i) => [`series ${i + 1}`, role])), ...single });
    for (const [name, role] of roles) {
        const { shared, own = {}, why, ...rest } = /** @type {any} */ (role);
        assert.ok(SHARED[shared], `${name}: no shared value "${shared}"`);
        assert.deepEqual(rest, {}, `${name}: a value of its own belongs into \`own\`, with \`why\``);
        assert.equal(Boolean(why), Object.keys(own).length > 0, `${name}: an own value and its reason go together`);
        for (const [theme, colour] of Object.entries(own)) {
            assert.notEqual(colour, SHARED[shared][theme], `${name}, ${theme}: this is the shared value`);
            assert.ok(differences.includes(colour) && differences.includes(SHARED[shared][theme]), `${name}, ${theme}: not in the theming page's differences`);
        }
    }
    for (const [name, scale] of Object.entries(scales)) {
        const { shared, former, why, ...rest } = /** @type {any} */ (scale);
        assert.deepEqual(rest, {}, `${name}: a scale is made of shared values`);
        assert.ok(shared.every((/** @type {string} */ s) => SHARED[s]) && former.length === 3, name);
        const directions = shared.every((/** @type {string} */ s) => s.startsWith("direction-"));
        assert.equal(Boolean(why), !directions, `${name}: only a scale that is not for two directions needs a reason, and it needs one`);
        if (why) for (const colour of [shared[0], shared[2]].flatMap((s) => Object.values(SHARED[s]))) assert.ok(differences.includes(colour), `${name}: ${colour} is not in the theming page's differences`);
    }
});
