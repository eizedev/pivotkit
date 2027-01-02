// The shared default colours (scripts/colour-values.js): every copy in the packages is what
// scripts/colours.js writes, and the script notices a copy that differs or lost a line.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CHART_COLORS } from "pivotkit-core";
import { EXTREME_INKS, PAPER } from "../packages/pivotkit-core/src/defaults.js";
import { readFileSync } from "node:fs";
import { COLOURS, DRAWN, OWN, ROLES, SHARED } from "../scripts/colour-values.js";
import { COLOUR_TOKENS, colourCopies } from "../scripts/colours.js";

test("every copy of the shared colours is what scripts/colours.js writes", () => {
    const copies = colourCopies();
    assert.equal(copies.length, 8);
    for (const { file, committed, written } of copies) {
        const line = committed.split("\n").find((text, i) => text !== written.split("\n")[i])?.trim();
        assert.ok(written === committed, `${file} differs from scripts/colour-values.js in "${line}": node scripts/colours.js`);
    }
});

test("a changed value in a copy is noticed, in the light and in the dark theme", () => {
    const { amountLow: low, amountHigh: high, scales } = COLOURS;
    const { fg, bg, muted } = COLOURS.page;
    const held = (file) => {
        if (file.endsWith("scales.js")) return Object.values(scales.redGreen).flat();
        if (file.endsWith("defaults.js")) return [low.light, high.light, DRAWN.tileTextDark];
        if (file.endsWith("brand-colors.js")) return [bg.dark];
        if (/pivotkit-(server|mcp)/.test(file)) return [fg.light, fg.dark, bg.dark, muted.light, muted.dark];
        return [low.light, high.light, low.dark, high.dark];
    };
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

test("the colours are complete: a light and a dark #rrggbb each, a token for every series colour", () => {
    for (const [name, value] of Object.entries({ ...COLOUR_TOKENS, ...COLOURS.page })) {
        assert.deepEqual(Object.keys(value), ["light", "dark"], name);
        // only a shadow or a value of pivotkit's own is a transparent colour or another token's colour
        const token = name.replace("--pk-", "");
        const own = token in OWN || token.startsWith("shadow");
        for (const colour of Object.values(value)) assert.match(colour, own ? /^(#[0-9a-f]{6}|var\(--pk-[a-z-]+\)|[^#]*rgb\([\d ]+\/ 0\.\d+\))$/ : /^#[0-9a-f]{6}$/, name);
    }
    assert.equal(COLOURS.series.length, CHART_COLORS);
});

test("no colour stands in the token files without a role in the colour file", () => {
    const COLOUR = /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch|oklab|lab|lch|hwb)a?\([^)]*\)/gi;
    const code = (/** @type {string} */ file) => readFileSync(new URL(`../packages/${file}`, import.meta.url), "utf8").replace(/\/\*[^]*?\*\/|^\s*\/\/.*$/gm, "");
    for (const file of ["pivotkit-react/src/styles/tokens.css", "pivotkit-report/src/tokens.js"]) {
        const set = [...code(file).matchAll(/"?(--pk-[\w-]+)"?: *([^;\n]+)/g)].filter(([, , value]) => value.match(COLOUR));
        assert.ok(set.length > 40, file);
        for (const [, name, value] of set) assert.ok(name in COLOUR_TOKENS, `${file}: ${name} (${value}) has no role in scripts/colour-values.js`);
        assert.equal(code(file).match(COLOUR)?.length, set.flatMap(([, , value]) => value.match(COLOUR)).length, `${file}: a colour outside a token`);
    }
    const known = new Set([...Object.values(DRAWN).flat(), COLOURS.amountLow.light, COLOURS.amountHigh.light, ...Object.values(COLOURS.interface.border), ...Object.values(COLOURS.axis)]);
    const drawn = code("pivotkit-core/src/defaults.js").match(COLOUR) ?? [];
    assert.ok(drawn.length >= known.size);
    for (const colour of drawn) assert.ok(known.has(colour), `defaults.js: ${colour} has no role in scripts/colour-values.js`);
    assert.deepEqual([[...EXTREME_INKS], PAPER], [[...DRAWN.EXTREME_INKS], DRAWN.PAPER]);
});

test("a value that differs from the shared standard has its reason, and the theming page names it", () => {
    const page = readFileSync(new URL("../docs/reference/theming.md", import.meta.url), "utf8");
    const differences = page.slice(page.indexOf("{ #colour-differences }"), page.indexOf("{ #sort-arrows }"));
    const { series, scales, interface: ui, page: pages, ...single } = ROLES;
    const roles = Object.entries({ ...Object.fromEntries(series.map((role, i) => [`series ${i + 1}`, role])), ...single, ...ui, ...Object.fromEntries(Object.entries(pages).map(([name, role]) => [`page ${name}`, role])) });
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

test("a colour of pivotkit's own has no shared role too, and the theming page names it", () => {
    const page = readFileSync(new URL("../docs/reference/theming.md", import.meta.url), "utf8");
    const own = page.slice(page.indexOf("{ #colour-own }"), page.indexOf("{ #sort-arrows }"));
    for (const name of Object.keys(OWN)) {
        assert.ok(!(name in ROLES.interface), name);
        assert.ok(own.includes(`\`--pk-${name}\``), `--pk-${name} is not in the theming page's list`);
    }
    assert.ok(own.includes(DRAWN.tileTextDark), "the dark text of a tile is not on the theming page");
});
