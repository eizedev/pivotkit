// Every colour, font weight, corner radius, font family, focus-ring or inset-ring geometry, spacing and
// size in px of the stylesheet comes from a --pk-* token, so a host matches its corporate design by
// setting tokens (docs/reference/theming.md), never by overriding selectors. Literals are allowed only
// in the token blocks, :where(.pk-root) and its dark theme. Shapes are no theme values: 0, a 50%
// circle, a 999px pill; nor is a 1px hairline (also the 1 px box of a visually hidden text). Lengths in em, % and viewport units follow the text or
// the box, not the theme.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { basename } from "node:path";
import { readStyles } from "../build.js";

const { contents: css, watchFiles } = readStyles();

test("styles.css includes every part once and watches it for changes", () => {
    const parts = readdirSync(new URL("../src/styles/", import.meta.url)).filter((name) => name.endsWith(".css"));
    assert.deepEqual(watchFiles.map((file) => basename(file)).sort(), parts.sort());
    assert.doesNotMatch(css, /^\s*@import\b/m);
});

/** The selectors whose rules declare the tokens' defaults (also inside @media). */
const TOKEN_BLOCKS = new Set([":where(.pk-root)", ':where(.pk-root[data-pk-theme="dark"])']);

/** CSS Color 4's named colours; transparent, currentColor and the system colours (forced colours) are not literals. */
const NAMED_COLOURS = new Set(
    `aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood
    cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray
    darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen
    darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue
    firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew
    hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan
    lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray
    lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue
    mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred
    midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid
    palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple
    rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue
    slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white
    whitesmoke yellow yellowgreen`.split(/\s+/)
);

/**
 * The declarations of a stylesheet with the selector of the rule they are in.
 * @param {string} text
 * @returns {Array<{ selector: string, prop: string, value: string, line: number }>}
 */
function declarations(text) {
    const source = text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
    /** @type {string[]} */
    const stack = [];
    const out = [];
    let start = 0;
    const lineAt = (i) => source.slice(0, i).split("\n").length;
    for (let i = 0; i < source.length; i++) {
        const ch = source[i];
        if (ch === '"' || ch === "'") {
            // to the closing quote, past escaped characters (content: "\"")
            let end = i + 1;
            while (end < source.length && source[end] !== ch) {
                end += source[end] === "\\" ? 2 : 1;
            }
            assert.ok(end < source.length, `a string that never closes, line ${lineAt(i)}`);
            i = end;
            continue;
        }
        if (ch === "{") {
            stack.push(source.slice(start, i).trim().replace(/\s+/g, " "));
            start = i + 1;
        } else if (ch === ";" || ch === "}") {
            const decl = source.slice(start, i);
            const colon = decl.indexOf(":");
            if (colon !== -1 && stack.length && !stack.at(-1).startsWith("@")) {
                const offset = start + decl.search(/\S/);
                out.push({ selector: stack.at(-1), prop: decl.slice(0, colon).trim(), value: decl.slice(colon + 1).trim(), line: lineAt(offset) });
            }
            if (ch === "}") {
                stack.pop();
            }
            start = i + 1;
        }
    }
    return out;
}

/**
 * What in a stylesheet sets a colour or a font weight by a literal outside the token blocks.
 * @param {string} text
 * @returns {string[]}  one line per finding: line, selector, declaration
 */
function literals(text) {
    const found = [];
    for (const { selector, prop, value, line } of declarations(text)) {
        // a token block declares the tokens' defaults; any other property there is checked as anywhere
        if (TOKEN_BLOCKS.has(selector) && prop.startsWith("--")) {
            continue;
        }
        // names of custom properties hold words such as "--pk-total", and strings are text, never colours;
        // a hyphenated name (an animation's "snow-fall") is one word
        const bare = value.replace(/--[\w-]+/g, "").replace(/"(\\.|[^"\\])*"|'(\\.|[^'\\])*'/g, "");
        const words = bare.toLowerCase().match(/[a-z][a-z-]*/g) ?? [];
        const colour = /#[0-9a-f]{3,8}\b/i.test(bare) || /\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i.test(bare) || words.some((w) => NAMED_COLOURS.has(w));
        const weight =
            (prop === "font-weight" && !/^var\(--pk-weight-[a-z]+\)$/.test(value)) ||
            (prop === "font" && /\b(bold|bolder|lighter|normal|\d{3})\b/i.test(bare));
        if (colour || weight) {
            found.push(`${line}: ${selector} { ${prop}: ${value} }`);
        }
    }
    return found;
}

/** A shape, not a theme value: no corner, a circle, a pill; inherit. */
const SHAPES = new Set(["0", "50%", "999px", "inherit"]);
/** A length written as a literal (a number with a unit), not 0. */
const LENGTH = /(?<![\w.])(?:\d*\.)?\d+(?:px|em|rem|pt|ch|ex|vh|vw)\b/i;
/** Each top-level part of a value separated by spaces (calc() and var() stay whole). */
function parts(value) {
    const out = [];
    let depth = 0;
    let part = "";
    for (const ch of value) {
        depth += ch === "(" ? 1 : ch === ")" ? -1 : 0;
        if (/\s/.test(ch) && depth === 0) {
            if (part) out.push(part);
            part = "";
        } else {
            part += ch;
        }
    }
    return part ? [...out, part] : out;
}

/**
 * What in a stylesheet sets a corner radius, a font family or the geometry of a focus ring or an
 * inset ring by a literal outside the token blocks. A radius is a --pk-radius* token, a calc() of one
 * (a corner inside another: the outer one less the gap) or a shape; a font family a --pk-font* token
 * or inherit; an outline, its offset and a box-shadow take their lengths from tokens.
 * @param {string} text
 * @returns {string[]}  one line per finding: line, selector, declaration
 */
function geometry(text) {
    const found = [];
    for (const { selector, prop, value, line } of declarations(text)) {
        if (prop.startsWith("--")) {
            continue;
        }
        const radius = /^border(-[a-z]+)*-radius$/.test(prop) && !parts(value).every((p) => SHAPES.has(p) || /^var\(--pk-radius[a-z-]*\)$/.test(p) || /^calc\(.*var\(--pk-radius[a-z-]*\)/.test(p));
        const family = prop === "font-family" && !/^(inherit|var\(--pk-font[a-z-]*(,\s*inherit)?\))$/.test(value);
        const ring = /^(outline|outline-width|outline-offset|box-shadow)$/.test(prop) && LENGTH.test(value.replace(/var\(--[\w-]+\)/g, ""));
        if (radius || family || ring) {
            found.push(`${line}: ${selector} { ${prop}: ${value} }`);
        }
    }
    return found;
}

test("the geometry check finds radii, font families and ring lengths outside the token blocks", () => {
    const sample = `
        :where(.pk-root) { --pk-radius-xs: calc(var(--pk-radius-sm) * 4 / 7); --pk-font-mono: ui-monospace, monospace; --pk-focus-width: 2px; }
        .a { border-radius: var(--pk-radius-xs); outline: var(--pk-focus-width) solid var(--pk-focus); outline-offset: calc(-1 * var(--pk-focus-width)); }
        .b { border-radius: calc(var(--pk-radius) - 1px); border-radius: var(--pk-radius) var(--pk-radius) 0 0; border-radius: 50%; border-radius: 999px; border-radius: 0; }
        .c { font-family: var(--pk-font, inherit); font-family: var(--pk-font-mono); font-family: inherit; box-shadow: var(--pk-shadow); outline: none; outline: 0; }
        .d { box-shadow: inset 0 0 0 calc(var(--pk-ring-width) * 1.5) var(--pk-accent); }
        .e { border-radius: 4px; }
        .f { border-top-left-radius: 6px; }
        .g { font-family: ui-monospace, Menlo, monospace; }
        .h { outline: 2px solid var(--pk-focus); }
        .i { outline-offset: -2px; }
        .j { box-shadow: 0 0 0 3px var(--pk-accent-soft); }
        .k { border-radius: calc(4px + 1px); }
        .l { box-shadow: inset 0 0 0 1.5px var(--pk-accent); }
        .m { outline: var(--pk-focus-width, 2px) solid var(--pk-focus); }`;
    assert.deepEqual(
        geometry(sample).map((f) => f.replace(/^\d+: /, "")),
        [
            ".e { border-radius: 4px }",
            ".f { border-top-left-radius: 6px }",
            ".g { font-family: ui-monospace, Menlo, monospace }",
            ".h { outline: 2px solid var(--pk-focus) }",
            ".i { outline-offset: -2px }",
            ".j { box-shadow: 0 0 0 3px var(--pk-accent-soft) }",
            ".k { border-radius: calc(4px + 1px) }",
            ".l { box-shadow: inset 0 0 0 1.5px var(--pk-accent) }",
            ".m { outline: var(--pk-focus-width, 2px) solid var(--pk-focus) }"
        ]
    );
});

test("the check finds literals outside the token blocks and nothing inside them", () => {
    const sample = `
        :where(.pk-root) { --pk-accent: #2b5fd9; --pk-weight-strong: 600; color-scheme: light; }
        :where(.pk-root) { color: #123; }
        @media (prefers-reduced-motion: reduce) { :where(.pk-root[data-pk-theme="dark"]) { --pk-text: white; } }
        .a { color: var(--pk-text); font-weight: var(--pk-weight-strong); background: color-mix(in srgb, var(--pk-danger) 5%, transparent); }
        .b { content: "red; }"; border: 1px solid CanvasText; white-space: nowrap; font: inherit; }
        .b2 { content: "\\"" ; animation-name: snow-fall; }
        .c { font-weight: 600; }
        .d { color: #fff; }
        @media (min-width: 1px) { .e { box-shadow: 0 1px 2px rgb(0 0 0 / 0.1); } }
        .f { outline-color: Red; }
        .g { --pk-local: 1px; border-color: white; }
        .h { font: bold 1em sans-serif; }
        .i { font-weight: bold; }`;
    assert.deepEqual(
        literals(sample).map((f) => f.replace(/^\d+: /, "")),
        [
            ":where(.pk-root) { color: #123 }",
            ".c { font-weight: 600 }",
            ".d { color: #fff }",
            ".e { box-shadow: 0 1px 2px rgb(0 0 0 / 0.1) }",
            ".f { outline-color: Red }",
            ".g { border-color: white }",
            ".h { font: bold 1em sans-serif }",
            ".i { font-weight: bold }"
        ]
    );
});

test("a string that never closes fails the check instead of hanging it", () => {
    assert.throws(() => literals('.a { content: "abc; }'), /never closes/);
});

test("styles.css: colours and font weights only from --pk-* tokens outside the token blocks", () => {
    const found = literals(css);
    assert.deepEqual(found, [], `use a --pk-* token (docs/reference/theming.md) instead of:\n${found.join("\n")}`);
});

test("styles.css: corner radii, font families and ring geometry only from --pk-* tokens outside the token blocks", () => {
    const found = geometry(css);
    assert.deepEqual(found, [], `use a --pk-* token (docs/reference/theming.md) instead of:\n${found.join("\n")}`);
});

test("styles.css: every --pk-* token a rule uses has a default in the token block, a rule of its own, or is set from code or by the host", () => {
    const declared = new Set(declarations(css).filter((d) => d.selector === ":where(.pk-root)").map((d) => d.prop));
    // tokens a rule of styles.css sets for its part (the result's least height, a label's width); a
    // token of the dark block alone has no default
    const byRule = new Set(declarations(css).filter((d) => !TOKEN_BLOCKS.has(d.selector) && d.prop.startsWith("--pk-")).map((d) => d.prop));
    // tokens the report sets from code (a cell's colour, a bar's length, a swatch, the split) and the
    // one a host may set (--pk-font: unset, the report inherits the page's font)
    const fromCode = ["--pk-swatch", "--pk-swatch-dark", "--pk-cell-dark", "--pk-row-cols", "--pk-row-room", "--pk-cell-bg", "--pk-bar-color", "--pk-bar", "--pk-split"];
    const byHost = ["--pk-font"];
    const code = readdirSync(new URL("../src/", import.meta.url))
        .filter((f) => /\.jsx?$/.test(f))
        .map((f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8"))
        .join("\n");
    for (const name of fromCode) {
        assert.ok(code.includes(`"${name}"`) || code.includes(`\`${name}`), `${name} is listed as set from code, but no module sets it`);
    }
    const used = new Set([...css.matchAll(/var\((--pk-[a-z0-9-]+)/g)].map((m) => m[1]));
    for (const name of used) {
        assert.ok(declared.has(name) || byRule.has(name) || fromCode.includes(name) || byHost.includes(name), `${name} is used but has no default in :where(.pk-root) and nothing sets it`);
    }
});

/**
 * Animations and transitions whose length is not --pk-duration, as "line n: prop: value". The length
 * is the first time of each comma-separated part; it must be var(--pk-duration), a calc() of it, or
 * 0s (a switch, not a motion: visibility after a slide). A delay (the second time, animation-delay)
 * only staggers and is not checked: at 0ms nothing moves.
 */
const ownDurations = (text) => {
    // the length of one part: its first time, with --pk-duration and its calc() read as "D"
    const lengthOf = (part) =>
        part
            .replace(/calc\(var\(--pk-duration\)[^()]*\)|var\(--pk-duration\)/g, " D ")
            .replace(/var\([^()]*\)|cubic-bezier\([^()]*\)/g, " ")
            .match(/(?<![\w.-])(D|\d*\.?\d+m?s)(?![\w.-])/)?.[1];
    return declarations(text)
        .filter((d) => /^(animation|transition)(-duration)?$/.test(d.prop) && !/^none\b/.test(d.value))
        .filter((d) => d.value.split(/,(?![^(]*\))/).some((part) => !/^(D|0m?s)$/.test(lengthOf(part) ?? "")))
        .map((d) => `line ${d.line}: ${d.prop}: ${d.value}`);
};

/**
 * The rules whose px lengths are no theme values, each with why. The list may only shrink: a rule
 * that no longer has a px length fails until its entry goes.
 */
const OWN_LENGTHS = Object.freeze({
    ".pk-empty-art": "the empty report's drawing, its frame",
    ".pk-empty-chip": "the empty report's drawing, a chip",
    ".pk-c1": "the empty report's drawing, the first chip's place",
    ".pk-c2": "the empty report's drawing, the second chip's place",
    ".pk-c3": "the empty report's drawing, the third chip's place",
    ".pk-both-divider::before": "the divider's line in its middle: 1 px, 2 px on a touch screen",
    ".pk-both-divider:is(:hover, :focus-visible, :active)::before": "the divider's line in its middle, 3 px while pointed at",
    ".pk-both-divider::after": "the drawn grip on the divider between the table and the chart",
    ".pk-table thead .pk-th-field": "--pk-th-zone-shift: half of the 14 px icon table.jsx draws"
});

/** A px length other than 0, a 1px hairline and a 999px pill; also a fraction of a hairline (1.5 * 1px). */
const PX = /(?<![\w.-])-?(?!0px|1px|999px)\d*\.?\d+px\b|\d*\.\d+\s*\*\s*1px\b/i;

/**
 * What in a stylesheet sets a length in px by a literal outside the token blocks: padding, gaps,
 * margins, offsets, widths and heights, also inside calc(), min() and max() and in a custom property
 * a rule sets. A rule of OWN_LENGTHS keeps its own.
 * @param {string} text
 * @param {Readonly<Record<string, string>>} [own]
 * @returns {string[]}  one line per finding: line, selector, declaration
 */
function spacing(text, own = OWN_LENGTHS) {
    const found = [];
    for (const { selector, prop, value, line } of declarations(text)) {
        if ((TOKEN_BLOCKS.has(selector) && prop.startsWith("--")) || Object.hasOwn(own, selector)) {
            continue;
        }
        if (PX.test(value.replace(/var\(--[\w-]+/g, ""))) {
            found.push(`${line}: ${selector} { ${prop}: ${value} }`);
        }
    }
    return found;
}

test("the spacing check finds px lengths outside the token blocks and passes hairlines, pills, tokens and relative units", () => {
    const sample = `
        :where(.pk-root) { --pk-space-2: 4px; --pk-menu-w: 340px; }
        .a { padding: var(--pk-space-2) calc(var(--pk-space-1) * 1.5); margin: calc(-1 * var(--pk-space-2)); border: 1px solid var(--pk-border); }
        .b { border-radius: 999px; width: 100%; gap: 0.4em; top: -1px; inset: 0; min-width: 0px; max-width: var(--pk-x, 0px); width: min(30em, 92%); }
        .c { gap: 6px; }
        .d { margin: 0 -4px; }
        .e { max-width: min(380px, calc(100vw - var(--pk-space-8))); }
        .f { height: calc(var(--pk-target) + 2px); }
        .g { --pk-local: 280px; }
        .h { border: 1.5px solid var(--pk-border); }
        .i { inset: 0 calc(50% - 1.5 * 1px); height: calc(var(--pk-target) + 2 * 1px); }
        .own { width: 132px; }`;
    assert.deepEqual(
        spacing(sample, { ".own": "a drawing" }).map((f) => f.replace(/^\d+: /, "")),
        [
            ".c { gap: 6px }",
            ".d { margin: 0 -4px }",
            ".e { max-width: min(380px, calc(100vw - var(--pk-space-8))) }",
            ".f { height: calc(var(--pk-target) + 2px) }",
            ".g { --pk-local: 280px }",
            ".h { border: 1.5px solid var(--pk-border) }",
            ".i { inset: 0 calc(50% - 1.5 * 1px) }"
        ]
    );
});

test("styles.css: spacing and sizes in px only from --pk-* tokens outside the token blocks", () => {
    const found = spacing(css);
    assert.deepEqual(found, [], `use a --pk-space-* step or a size token (docs/reference/theming.md) instead of:\n${found.join("\n")}`);
});

test("styles.css: every rule that keeps its own px lengths still has one (the list only shrinks)", () => {
    const own = new Set(declarations(css).filter((d) => PX.test(d.value)).map((d) => d.selector));
    const stale = Object.keys(OWN_LENGTHS).filter((selector) => !own.has(selector));
    assert.deepEqual(stale, [], "remove these rules from OWN_LENGTHS: they take their lengths from tokens now");
});

test("the duration check finds a literal length and passes --pk-duration and none; a delay is not checked", () => {
    assert.deepEqual(ownDurations(".pk-x { animation: pk-flash 600ms ease; transition: color 0.2s; }"), ["line 1: animation: pk-flash 600ms ease", "line 1: transition: color 0.2s"]);
    // a literal length before --pk-duration (as a delay) is still a literal length
    assert.deepEqual(ownDurations(".pk-x { animation: pk-flash 1s var(--pk-duration); }"), ["line 1: animation: pk-flash 1s var(--pk-duration)"]);
    assert.deepEqual(ownDurations(".pk-x { transition: color var(--pk-duration), opacity 0.3s; }"), ["line 1: transition: color var(--pk-duration), opacity 0.3s"]);
    assert.deepEqual(ownDurations(".pk-x { animation: pk-flash calc(var(--pk-duration) * 3) ease 0.4s 3; transition: none; animation-delay: 0.8s; }"), []);
    assert.deepEqual(ownDurations(".pk-x { transition: transform var(--pk-duration), visibility 0s linear var(--pk-duration); }"), []);
});

test("styles.css: every animation and transition takes its length from --pk-duration, so a host's 0ms or reduced motion stops it", () => {
    assert.deepEqual(ownDurations(css), []);
});

test("styles.css: every --pk-weight-* a rule uses is declared in the token block", () => {
    const declared = new Set(declarations(css).filter((d) => d.selector === ":where(.pk-root)").map((d) => d.prop));
    const used = new Set([...css.matchAll(/var\((--pk-weight-[a-z]+)\)/g)].map((m) => m[1]));
    assert.ok(used.size >= 4, "the rules use the weight scale");
    for (const name of used) {
        assert.ok(declared.has(name), `${name} is used but has no default in :where(.pk-root)`);
    }
});
