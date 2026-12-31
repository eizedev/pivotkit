// The default tokens of both themes meet WCAG 2.2 contrast: 4.5:1 for text, 3:1 for accents and
// focus rings against the surfaces they sit on. Read from the stylesheet that ships.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readStyles } from "../build.js";

const { contents: css } = readStyles();

/** The colour tokens of a block: a #rrggbb, or another token's name for a var() of it. */
function tokens(selector) {
    const start = css.indexOf(`${selector} {`);
    assert.ok(start !== -1, `no block ${selector}`);
    const block = css.slice(start, css.indexOf("}", start));
    return Object.fromEntries([...block.matchAll(/(--pk-[\w-]+):\s*(?:(#[0-9a-fA-F]{6})\b|var\((--pk-[\w-]+)\);)/g)].map((m) => [m[1], m[2] ?? m[3]]));
}

/** Each token's colour in a theme: a var() is read in that theme, as the browser resolves it. */
function resolved(theme) {
    const colour = (name, seen = 0) => (theme[name]?.startsWith("--") && seen < 10 ? colour(theme[name], seen + 1) : theme[name]);
    return Object.fromEntries(Object.keys(theme).map((name) => [name, colour(name)]));
}

const lightTokens = tokens(":where(.pk-root)");
const light = resolved(lightTokens);
const dark = resolved({ ...lightTokens, ...tokens(':where(.pk-root[data-pk-theme="dark"])') });

function luminance(hex) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
    const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
}

const TEXT = [
    ["--pk-text", "--pk-surface"], ["--pk-text", "--pk-surface-2"], ["--pk-text", "--pk-surface-3"], ["--pk-text", "--pk-total-strong"],
    ["--pk-text", "--pk-drop"], ["--pk-muted", "--pk-surface"], ["--pk-muted", "--pk-surface-2"], ["--pk-muted", "--pk-surface-3"],
    ["--pk-accent-text", "--pk-accent"], ["--pk-accent", "--pk-accent-soft"], ["--pk-accent", "--pk-surface"], ["--pk-danger", "--pk-surface"],
    ["--pk-surface", "--pk-text"], ["--pk-text", "--pk-note"], ["--pk-muted", "--pk-surface-raised"], ["--pk-accent", "--pk-note"], ["--pk-danger", "--pk-surface-raised"], ["--pk-danger", "--pk-danger-soft"], ["--pk-text", "--pk-danger-soft"], ["--pk-warn", "--pk-surface"], ["--pk-warn", "--pk-surface-3"],
    // the "Learn more" link of a description, the "i" while hovered, the x of a tip
    ["--pk-accent", "--pk-surface-raised"], ["--pk-accent", "--pk-surface-3"], ["--pk-muted", "--pk-note"],
    // a subtotal's label and value, and a subtotal column's header (muted, as every header)
    ["--pk-text", "--pk-total"], ["--pk-muted", "--pk-total"], ["--pk-muted", "--pk-total-strong"],
    // Show me's card: its step count in the frame's colour, its text; the zone after the origin in a sheet's head
    ["--pk-guide-card-border", "--pk-guide-card-bg"], ["--pk-guide-card-text", "--pk-guide-card-bg"], ["--pk-muted", "--pk-surface-raised"],
    // a zone a field is dragged over: its title and its chips' names; "+ Add" takes the text's colour there
    ["--pk-muted", "--pk-drop"],
    // the main button of a dialog, and a link or a chosen entry on a subtotal and a total
    ["--pk-accent", "--pk-surface-2"], ["--pk-accent", "--pk-total"], ["--pk-accent", "--pk-total-strong"]
];
const UI = [["--pk-focus", "--pk-surface"], ["--pk-focus", "--pk-surface-2"], ["--pk-drop-border", "--pk-surface-2"], ["--pk-drop-border", "--pk-surface"], ["--pk-type-number", "--pk-surface"], ["--pk-type-string", "--pk-surface"], ["--pk-type-date", "--pk-surface"], ["--pk-type-boolean", "--pk-surface"],
    // the edge of a menu's text fields and selects
    ["--pk-input-border", "--pk-surface"], ["--pk-input-border", "--pk-surface-raised"], ["--pk-input-border", "--pk-surface-2"],
    // the rule between a menu's groups: More's groups have no titles, the rule is all that tells them apart (#128)
    ["--pk-rule", "--pk-surface-raised"], ["--pk-rule", "--pk-surface"], ["--pk-rule", "--pk-surface-2"],
    // the sort marks of a header (#920), the sorted arrow and the up-down mark of any other: on the
    // header, on a header pointed at, on a subtotal column's header and on the Grand Total's
    ["--pk-sort-arrow", "--pk-surface-2"], ["--pk-sort-arrow", "--pk-surface-3"], ["--pk-sort-arrow", "--pk-total"], ["--pk-sort-arrow", "--pk-total-strong"],
    ["--pk-sort-arrow-rest", "--pk-surface-2"], ["--pk-sort-arrow-rest", "--pk-surface-3"], ["--pk-sort-arrow-rest", "--pk-total"], ["--pk-sort-arrow-rest", "--pk-total-strong"],
    // Show me's rings around a control and the origin, on the report and on a menu
    ["--pk-guide-ring", "--pk-surface"], ["--pk-guide-ring", "--pk-surface-raised"], ["--pk-guide-ring", "--pk-surface-2"], ["--pk-guide-origin", "--pk-surface"], ["--pk-guide-origin", "--pk-surface-2"],
    // the origin's ring around a bottom sheet's head and beside a zone
    ["--pk-guide-origin", "--pk-surface-raised"], ["--pk-guide-origin", "--pk-surface-3"],
    // the focus ring inside the guide's ring of a marked entry in a menu
    ["--pk-focus", "--pk-surface-raised"], ["--pk-focus", "--pk-surface-3"],
    // the focus ring on a chosen entry, a note and a total; a field's edge on a band pointed at
    ["--pk-focus", "--pk-accent-soft"], ["--pk-focus", "--pk-note"], ["--pk-focus", "--pk-total"], ["--pk-focus", "--pk-total-strong"], ["--pk-input-border", "--pk-surface-3"],
    // a zone a field is dragged over: its frame, its focus ring and its title's icon
    ["--pk-accent", "--pk-drop"], ["--pk-focus", "--pk-drop"], ["--pk-zone-rows", "--pk-drop"], ["--pk-zone-columns", "--pk-drop"], ["--pk-zone-values", "--pk-drop"], ["--pk-zone-filters", "--pk-drop"]];

/** The origin's ring as styles.css mixes it: --pk-guide-origin-mix of --pk-guide-ring in --pk-surface, per theme. */
const mixOf = (selector) => Number(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{[^}]*--pk-guide-origin-mix:\\s*(\\d+)%`).exec(css)?.[1]) / 100;
assert.match(css, /\.pk-guide-origin \{[^}]*outline: var\(--pk-guide-origin-width\) dashed var\(--pk-guide-origin\);/, "the origin's ring drawn in its colour");
assert.match(css, /--pk-guide-origin: color-mix\(in srgb, var\(--pk-guide-ring\) var\(--pk-guide-origin-mix\), var\(--pk-surface\)\);/, "the origin's ring as mixed below");
for (const [theme, selector] of [[light, ":where(.pk-root)"], [dark, ':where(.pk-root[data-pk-theme="dark"])']]) {
    const share = mixOf(selector);
    assert.ok(share > 0 && share < 1, `--pk-guide-origin-mix in ${selector}`);
    const [ring, surface] = [theme["--pk-guide-ring"], theme["--pk-surface"]].map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));
    theme["--pk-guide-origin"] = `#${ring.map((v, i) => Math.round(v * share + surface[i] * (1 - share)).toString(16).padStart(2, "0")).join("")}`;
}

const ZONES = ["--pk-zone-rows", "--pk-zone-columns", "--pk-zone-values", "--pk-zone-filters"];
const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hexOf = (c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
/** A zone's fill as styles.css mixes it (.pk-zone-fill): --pk-zone-tint of its colour in --pk-zone-tint-base. */
function fillOf(theme, zone) {
    const tint = Number(/--pk-zone-tint:\s*(\d+)%/.exec(css)?.[1]) / 100;
    assert.ok(tint > 0, "no --pk-zone-tint");
    const [colour, base] = [rgbOf(theme[zone]), rgbOf(theme["--pk-zone-tint-base"])];
    return hexOf(colour.map((v, i) => v * tint + base[i] * (1 - tint)));
}

for (const [name, theme] of [["light", light], ["dark", dark]]) {
    // the zones' colours are for icons only (#920): 4.6:1 on the table's header, 3:1 on their own fill;
    // a field's name on the fill is text, the chip's controls and the sort arrow interface colours
    test(`${name} theme: the zones' colours on the header and their fills; text, controls and the sort arrow on each fill`, () => {
        for (const zone of ZONES) {
            const fill = fillOf(theme, zone);
            const pairs = [
                [zone, theme["--pk-surface-2"], 4.6],
                [zone, fill, 3],
                ["--pk-text", fill, 4.5],
                ["--pk-control-icon", fill, 3],
                ["--pk-sort-arrow", fill, 3],
                // the up-down mark of a header that sorts stands at the fill's end (#920)
                ["--pk-sort-arrow-rest", fill, 3],
                // the focus ring around a filled chip or header name
                ["--pk-focus", fill, 3]
            ];
            // a value's name repeats over the Grand Total column, whose header is darker
            if (zone === "--pk-zone-values") pairs.push([zone, theme["--pk-total-strong"], 4.6]);
            for (const [fg, bg, least] of pairs) {
                const ratio = contrast(theme[fg], bg);
                assert.ok(ratio >= least, `${fg} on ${bg === fill ? `the fill of ${zone}` : bg}: ${ratio.toFixed(2)}`);
            }
        }
    });

    test(`${name} theme: text 4.5:1 and interface colours 3:1`, () => {
        for (const [fg, bg] of TEXT) {
            const ratio = contrast(theme[fg], theme[bg]);
            assert.ok(ratio >= 4.5, `${fg} on ${bg}: ${ratio.toFixed(2)}`);
        }
        for (const [fg, bg] of UI) {
            const ratio = contrast(theme[fg], theme[bg]);
            assert.ok(ratio >= 3, `${fg} on ${bg}: ${ratio.toFixed(2)}`);
        }
    });
}

// the accent is below 4.5:1 on --pk-drop, so no text of its colour stands there
test("\"+ Add\" takes the text's colour while a field is dragged over its zone", () => {
    assert.match(css, /:is\(\.pk-over, \.pk-flash\) \.pk-zone-add \{\s*color: inherit;/);
    for (const [name, theme] of [["light", light], ["dark", dark]]) assert.ok(contrast(theme["--pk-text"], theme["--pk-drop"]) >= 4.5, name);
});

test("a toast's action and its focus ring read on the toast and on an error; an error's action is underlined", () => {
    /** The declaration `property` of the rule `selector`. */
    const of = (selector, property) => new RegExp(`(?:^|\\n)${selector.replaceAll(".", "\\.")} \\{[^}]*?[\\s;]${property}: ([^;]+);`).exec(css)?.[1] ?? "";
    // the ring has the colour of the control's text, with nothing of it faded
    assert.deepEqual([of(".pk-toast :focus-visible", "outline-color"), of(".pk-toast :focus-visible", "opacity")], ["currentColor", "1"]);
    const token = (value) => /^var\((--pk-[\w-]+)\)$/.exec(value)?.[1] ?? assert.fail(`no token: "${value}"`);
    const [text, ground, error] = [token(of(".pk-toast", "color")), token(of(".pk-toast", "background")), token(of(".pk-toast.pk-error", "background"))];
    assert.equal(of(".pk-toast.pk-error", "color"), "", "an error has the toast's text colour");
    assert.deepEqual([of(".pk-error .pk-toast-action", "color"), of(".pk-error .pk-toast-action", "text-decoration")], ["inherit", "underline"]);
    const [, accent, share, surface] = /^color-mix\(in srgb, var\((--pk-[\w-]+)\) (\d+)%, var\((--pk-[\w-]+)\)\)$/.exec(of(".pk-toast-action", "color")) ?? assert.fail("the action's colour");
    for (const [name, theme] of [["light", light], ["dark", dark]]) {
        const mixed = hexOf(rgbOf(theme[accent]).map((v, i) => (v * Number(share)) / 100 + rgbOf(theme[surface])[i] * (1 - Number(share) / 100)));
        for (const [what, colour, on] of [["the action", mixed, ground], ["the x", theme[text], ground], ["an error's action and x", theme[text], error]]) {
            const ratio = contrast(colour, theme[on]);
            assert.ok(ratio >= 4.5, `${name}: ${what}, text and ring: ${ratio.toFixed(2)}`);
        }
    }
});

test("the hint in an empty text field has the secondary text's colour, which reads on the field", () => {
    const rules = [...css.matchAll(/([^{}]*)::placeholder \{([^}]*)\}/g)];
    assert.equal(rules.length, 1, "one rule for every field");
    assert.match(rules[0][1], /\.pk-root $/);
    assert.match(rules[0][2], /color: var\(--pk-muted\);\s*opacity: 1;/);
    for (const [name, theme] of [["light", light], ["dark", dark]]) {
        for (const ground of ["--pk-surface", "--pk-surface-2", "--pk-surface-raised"]) {
            const ratio = contrast(theme["--pk-muted"], theme[ground]);
            assert.ok(ratio >= 4.5, `${name}: the hint on ${ground}: ${ratio.toFixed(2)}`);
        }
    }
});

/** The share (0 to 1) of `token` that the rule `selector` mixes into its background. */
function tintOf(selector, token) {
    const start = css.indexOf(`${selector} {`);
    const share = new RegExp(`background: color-mix\\(in srgb, var\\(${token}\\) (\\d+)%`).exec(css.slice(start, css.indexOf("}", start)))?.[1];
    assert.ok(start !== -1 && share, `${selector} has no tint of ${token}`);
    return Number(share) / 100;
}

// red and orange on a ground tinted in themselves: a tint too strong takes the contrast away
for (const [name, theme] of [["light", light], ["dark", dark]]) {
    const tinted = (token, share, ground) => hexOf(rgbOf(theme[token]).map((v, i) => v * share + rgbOf(ground)[i] * (1 - share)));
    test(`${name} theme: a chip's x while hovered and a warning's label on their own tint`, () => {
        const remove = tintOf(".pk-chip-x:hover", "--pk-danger");
        for (const ground of ["--pk-surface", "--pk-surface-2"].map((t) => theme[t])) {
            const ratio = contrast(theme["--pk-danger"], tinted("--pk-danger", remove, ground));
            assert.ok(ratio >= 4.5, `the x on ${ground}: ${ratio.toFixed(2)}`);
        }
        // the x is an icon: 3:1 on the fill of a chip
        for (const zone of ZONES) {
            const ratio = contrast(theme["--pk-danger"], tinted("--pk-danger", remove, fillOf(theme, zone)));
            assert.ok(ratio >= 3, `the x on the fill of ${zone}: ${ratio.toFixed(2)}`);
        }
        const ratio = contrast(theme["--pk-warn"], tinted("--pk-warn", tintOf(".pk-server-warn", "--pk-warn"), theme["--pk-surface"]));
        assert.ok(ratio >= 4.5, `a warning's label: ${ratio.toFixed(2)}`);
    });
}

// the rule that tells a menu's groups apart is drawn in a colour of 3:1 on the menu's surface (#128,
// #205); the chart's Display settings are groups and levels too (#106), so they have no rule of their own
for (const selector of [".pk-section:not(:first-child)"]) {
    test(`${selector}: its rule 3:1 on the menu in both themes`, () => {
        const start = css.indexOf(`${selector} {`);
        assert.ok(start !== -1, `no block ${selector}`);
        const block = css.slice(start, css.indexOf("}", start));
        const token = block.match(/border-top:[^;]*var\((--pk-[\w-]+)\)/)?.[1];
        assert.ok(token, `${selector} draws no rule from a token`);
        for (const [name, theme] of [["light", light], ["dark", dark]]) {
            const ratio = contrast(theme[token], theme["--pk-surface-raised"]);
            assert.ok(ratio >= 3, `${name}: ${token} on --pk-surface-raised: ${ratio.toFixed(2)}`);
        }
    });
}

// the colour scales the Highlight menu offers (pivotkit-core's COLOR_SCALES): a cell's text reads on
// every step of each, in both themes. A cell mixes its colour into the surface (styles.css
// .pk-td.pk-has-scale, its shares read from there), every step between the scale's colours too.
test("the colour scales of the Highlight menu keep a cell's text 4.5:1 on every step, light and dark", async () => {
    const { COLOR_SCALES, builtInScale } = await import("pivotkit-core");
    const { SCALE_MIX } = await import("pivotkit-core/export");
    const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const hex = (c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
    const mix = (a, b, t) => rgb(a).map((v, i) => v * t + rgb(b)[i] * (1 - t));
    // the light rule first, then the dark one, which draws a scale's dark tones; the shares are pivotkit-core's
    const shares = [...css.matchAll(/\.pk-td\.pk-has-scale \{[^}]*background: color-mix\(in srgb, (?:var\(--pk-cell-bg\)|var\(--pk-cell-dark, var\(--pk-cell-bg\)\)) (\d+)%, var\(--pk-surface\)\)/g)].map((m) => Number(m[1]));
    assert.deepEqual(shares, [SCALE_MIX.light, SCALE_MIX.dark], "the cells' mix rules");
    // the menu's swatches show the same: there the surface lies over the colour, with the rest of the share
    const over = [...css.matchAll(/\.pk-scale-swatch \{[^}]*box-shadow: inset 0 0 0 100vmax color-mix\(in srgb, var\(--pk-surface\) (\d+)%, transparent\)/g)].map((m) => 100 - Number(m[1]));
    assert.deepEqual(over, [SCALE_MIX.light, SCALE_MIX.dark], "the swatches' mix rules");
    const keys = Object.keys(COLOR_SCALES);
    assert.deepEqual(keys, ["blueOrange", "blueRed", "redGreen"]);
    for (const key of keys) {
        const scale = builtInScale(COLOR_SCALES[key]);
        for (const [theme, colors, share] of [[light, scale.light, SCALE_MIX.light / 100], [dark, scale.dark, SCALE_MIX.dark / 100]]) {
            for (let step = 0; step <= 20; step++) {
                const t = (step / 20) * (colors.length - 1);
                const i = Math.min(Math.floor(t), colors.length - 2);
                const cell = hex(mix(hex(mix(colors[i + 1], colors[i], t - i)), theme["--pk-surface"], share));
                const ratio = contrast(theme["--pk-text"], cell);
                assert.ok(ratio >= 4.5, `${key} at ${step / 20} in ${theme === light ? "light" : "dark"}: ${ratio.toFixed(2)}`);
            }
        }
    }
});
