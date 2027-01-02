// pivotkit's colours and sizes against the copy of the shared standard (scripts/shared-standard.css).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SHARED } from "../scripts/colour-values.js";
import { changedValues, standardValues } from "../scripts/shared-standard.js";

const STANDARD = standardValues();
/** The standard's name where it is not pivotkit's. */
const NAMES = { "text-orange": "orange-text", "text-green": "green-text", warning: "orange-text" };
/** Values of the ECharts module, which the standard's file does not have. */
const CHART_MODULE = ["chart-grid", "chart-axis"];

/** The step of the standard each --pk-space-N has; 5, 7 and 10 repeat the one before (theming.md, Spacing). */
const STEPS = { 1: "hairline", 2: "1", 3: "tight", 4: "2", 5: "2", 6: "3", 7: "3", 8: "4", 10: "4", 12: "5", 16: "6" };

/** A transparent black or white as it looks on `ground`, a shadow in one notation, any other value as it is. */
function plain(/** @type {string} */ value, /** @type {string} */ ground) {
    const one = value.match(/^rgba\((\d+), \d+, \d+, ([\d.]+)\)$/);
    if (!one) return value.replace(/rgba\((\d+), (\d+), (\d+), ([\d.]+)\)/g, "rgb($1 $2 $3 / $4)");
    const mixed = Math.round(Number(one[1]) * Number(one[2]) + parseInt(ground.slice(1, 3), 16) * (1 - Number(one[2])));
    return `#${mixed.toString(16).padStart(2, "0").repeat(3)}`;
}

test("every shared colour has the standard's value, light and dark", () => {
    for (const [name, value] of Object.entries(SHARED)) {
        if (CHART_MODULE.includes(name)) continue;
        for (const theme of /** @type {const} */ (["light", "dark"])) {
            // in the dark theme a warning as text is the standard's fill, which reads there
            const key = name === "warning" && theme === "dark" ? "status-warning" : (NAMES[name] ?? name);
            const standard = STANDARD[theme][key] ?? STANDARD.light[key];
            assert.ok(standard, `${name}: the standard has no ${key}`);
            assert.equal(value[theme], plain(standard, SHARED.background[theme]), `${name}, ${theme}`);
        }
    }
});

test("corners, distances, the toolbar's buttons, text and the focus ring are the standard's", () => {
    const css = readFileSync(new URL("../packages/pivotkit-react/src/styles/tokens.css", import.meta.url), "utf8");
    const token = (/** @type {string} */ name) => css.match(new RegExp(`\\n {4}${name}: ([^;]+);`))?.[1];
    const { light } = STANDARD;
    const same = (/** @type {string} */ name, /** @type {string} */ value, /** @type {string} */ from) => assert.equal(token(name), value, `${name} is ${token(name)}, the standard's ${from} asks for ${value}`);
    for (const name of ["--pk-radius", "--pk-radius-sm", "--pk-radius-card"]) same(name, light.radius, "radius");
    assert.equal(light["radius-small"], `${parseFloat(light.radius) / 2}px`, `the standard's radius-small is ${light["radius-small"]}, no longer half of its radius ${light.radius}`);
    for (const name of ["--pk-radius-xs", "--pk-radius-mark", "--pk-radius-icon"]) same(name, "calc(var(--pk-radius-sm) / 2)", "radius-small");
    for (const [step, from] of Object.entries(STEPS)) same(`--pk-space-${step}`, light[`space-${from}`], `space-${from}`);
    assert.deepEqual([...css.matchAll(/\n {4}--pk-space-(\d+):/g)].map(([, step]) => step), Object.keys(STEPS), "a step without its value in the standard");
    same("--pk-toolbar-button-h", `max(${light["control-height"]}, 2.35em)`, "control-height");
    same("--pk-target-touch", light["touch-size"], "touch-size");
    for (const name of ["font-size", "weight-strong", "focus-width"]) same(`--pk-${name}`, light[name], name);
});

test("a changed, a new and a gone value of the standard are reported", () => {
    const before = { light: { a: "1px", b: "2px" }, dark: { a: "3px" } };
    assert.deepEqual(changedValues(before, before), []);
    assert.deepEqual(changedValues(before, { light: { a: "1px", c: "4px" }, dark: { a: "5px" } }), ["light b: 2px -> none", "light c: none -> 4px", "dark a: 3px -> 5px"]);
});

test("a file that is not read as a whole is refused, and a value over two lines is one", () => {
    const block = ':root[data-theme="dark"] { --psu-default-a: 2px; }';
    assert.throws(() => standardValues(":root { --psu-default-a: 1px; }"), /exactly one dark block/);
    assert.throws(() => standardValues(`:root { --psu-default-a: 1px; } ${block} ${block}`), /exactly one dark block/);
    assert.deepEqual(standardValues(`:root { --psu-default-a: 1px\n    2px; --psu-default-b: 3px } ${block}`).light, { a: "1px 2px", b: "3px" });
});
