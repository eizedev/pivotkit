// Styles set from code in the packages that draw the report take colours, font weights, corner radii,
// font sizes and font families from the --pk-* tokens (docs/reference/theming.md), as pivotkit-react's
// stylesheet does (its test/tokens.test.js): a host that sets the tokens changes the chart, its
// tooltip, the table's probe and the HTML report too. Lengths in px set from code are on a list that
// may only shrink (KNOWN_LENGTHS): the chart draws on a canvas, where a host's CSS does not reach, and
// its sizes become tokens in their own change (docs/reference/theming.md names them).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

/**
 * What a line of code sets as a literal: a colour, a font weight, a corner radius (other than a shape),
 * a font size (an option's, a default parameter's, a code-built stylesheet's, a text width estimated
 * at a fixed size) or a font family.
 * @param {string} line
 */
function codeLiteral(line) {
    return (
        /fontWeight\s*[:=]\s*["'`]?(\d|bold|bolder|lighter)/.test(line) ||
        /font-weight:\s*\d/.test(line) ||
        /["'`][^"'`]*(#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\()/.test(line) ||
        /(borderRadius\s*[:=]|border-radius:)\s*[[("'`]*\s*(?!0\b|50%|999px)\d/.test(line) ||
        /fontSize\s*[:=]\s*["'`]?\d|fontSize\s*([:=][^,;]*)?(\?\?|\|\|)\s*\d/.test(line) ||
        /(font-size|\bfont):\s*\d/.test(line) ||
        /String\([^)]*\)\.length\s*\*\s*\d|\b\d+\s*\*\s*(0\.55|CHAR_WIDTH)\b/.test(line) ||
        /setProperty\(\s*["'`](border(-[a-z]+)*-radius|font-size|font-family|outline(-width|-offset)?)["'`]\s*,\s*["'`][\w"']/.test(line) ||
        /font-family:\s*(?!var\(|inherit|\$)[\w"']/.test(line)
    );
}

/**
 * What a line of code sets as a length in px: a constant named for a room, a gap, a padding, a
 * distance or a size of 2 or more; an ECharts option or a style of such a length; a px length in a
 * string (a style, a code-built stylesheet). 0, 1 (a hairline) and percentages are no theme values.
 * It cannot tell a length in a sum or a Math.max() from a count: those stay unseen (chart.js's legend room).
 * @param {string} line
 */
function codeLength(line) {
    return (
        /\bconst (?:[A-Z0-9_]*_)?(GAP|PAD|PADDING|ROOM|MARGIN|DISTANCE|INSET|HALO|DOT|SPACE|WIDTH|HEIGHT|SIZE|FRAME_X)\s*=\s*(Object\.freeze\(\{[^}]*)?\b([2-9]|[1-9]\d+)\b(?![.\d]*%)/.test(line) ||
        /\b(padding|itemGap|itemWidth|itemHeight|margin|gap|size|symbolSize|top|left|right|bottom|width|height|along|across)\s*:\s*\[?\s*-?([2-9]|[1-9]\d+)\b(?![.\d]*%)/.test(line) ||
        /["'`][^"'`]*(?<![\w.-])(?!0px|1px)\d*\.?\d+px\b/.test(line) ||
        /(^|[{;\s])[a-z-]+:[^;{}]*(?<![\w.-])(?!0px|1px)\d*\.?\d+px\b/.test(line)
    );
}

/**
 * The px lengths set from code today, by file: the chart's layout (pivotkit-core's chart modules and
 * pivotkit-react's chart helpers), the HTML report's chart size (pivotkit-report's render.js) and
 * a few measures of the UI's code. A file may only have fewer: lower its count, or remove it, when a
 * length becomes a token (#1431). A file not listed has none.
 */
const KNOWN_LENGTHS = Object.freeze({
    // the chart: room for the legend and the labels, label widths, gaps and paddings (#1431)
    "pivotkit-core/src/chart.js": 4,
    "pivotkit-core/src/chart-fit.js": 8,
    "pivotkit-core/src/chart-layout.js": 5,
    "pivotkit-core/src/chart-measure.js": 4,
    "pivotkit-core/src/chart-style.js": 6,
    "pivotkit-core/src/chart-zoom.js": 1,
    "pivotkit-react/src/chart-decorate.js": 1,
    // the tooltip's series marker
    "pivotkit-react/src/chart-tooltip.js": 2,
    // the HTML report's chart size
    "pivotkit-report/src/render.js": 1,
    // measures the UI's code computes with: a popover's room and gaps to the window and its anchor,
    // the help's card and the hole around what it marks, the first guess of the table's height, the
    // height below which the report is compact
    "pivotkit-react/src/place.js": 3,
    "pivotkit-react/src/help-place.js": 1,
    "pivotkit-react/src/help-guide.jsx": 1,
    "pivotkit-react/src/table.jsx": 1,
    "pivotkit-react/src/use-report-size.js": 1
});

test("the length check finds px lengths set from code and passes ratios, counts, hairlines and tokens", () => {
    const bad = [
        "const LABEL_PAD = 4;",
        "export const BOTTOM_LEGEND_ROOM = 32;",
        "export const ZOOM_SLIDER = Object.freeze({ size: 24, gap: 8 });",
        "const legend = { itemWidth: 12, itemHeight: 12 };",
        "const grid = { left: 12, right: 24 };",
        'el.style.gap = "8px";',
        ".pk-report{padding:24px}"
    ];
    const good = [
        "const CHAR_WIDTH = 0.55;", "const BAR_GAP = 0.3;", "const WIDE_WIDTH = 1;", "height: 100%;", "border:1px solid var(--pk-border)",
        'el.style.gap = "var(--pk-space-4)";', "export const HINT_LIMITS = Object.freeze({ candidates: 1_000, length: 64, distance: 3 });", "let best = { sep, score: -1, width: 1 };",
        "const TOOLTIP_OTHER_LINES = 3;", "return { top: 0, bottom: 0 };", "const defaultCount = (unit) => Math.max(2, reach(unit));"
    ];
    assert.deepEqual(bad.filter((l) => !codeLength(l)), []);
    assert.deepEqual(good.filter(codeLength), []);
});

// pivotkit-report's tokens.js is its token block, a kept copy of pivotkit-react's stylesheet's;
// pivotkit-core has no tokens: its DEFAULT_THEME (defaults.js) is what a host without a stylesheet
// gets, kept in step with the tokens by pivotkit-report's tokens.test.js, and its chartThemeFrom
// reads the tokens; its built-in colour scales (scales.js) are values a view stores
const KEPT = new Set(["pivotkit-report/src/tokens.js", "pivotkit-core/src/defaults.js", "pivotkit-core/src/scales.js"]);

test("the code check finds colours, weights, radii, font sizes and font families written as literals", () => {
    const bad = [
        'extraCssText: "border-radius: 8px;"',
        "itemStyle: { borderRadius: 4 }",
        "itemStyle: { borderRadius: [4, 4, 0, 0] }",
        "textStyle: { fontSize: 16 }",
        'tip.style.fontSize = "12px"',
        "function columnLabelLayout(names, width, fontSize = 12) {",
        "body{margin:0;font:14px/1.45 ${font}}",
        ".pk-report h1{font-size:20px}",
        "body{font-size:10pt}",
        "const labelWidth = (text) => String(text).length * 7;",
        "const longest = names.length * 12 * 0.55;",
        "axisLabel: { fontSize: theme.textSize ?? 12 }",
        "const size = fontSize || 12;",
        'textStyle: { fontSize: "16px" }',
        'el.style.setProperty("border-radius", "8px")',
        'css: "font-family: Menlo, monospace"',
        "fontWeight: 600",
        'color: "#fff"'
    ];
    const good = [
        'marker.style.borderRadius = "50%"', "borderRadius: s.stack ? 0 : r", "fontSize: theme.titleSize", 'css: "font-family: var(--pk-font-mono)"', "border-radius:var(--pk-radius-card)",
        "function columnLabelLayout(names, width, fontSize = DEFAULT_THEME.textSize) {", ".pk-report h1{font-size:var(--pk-report-title-size)}", "body{font:var(--pk-font-size)/1.45 ${font}}",
        "const longest = names.length * fontSize * CHAR_WIDTH;", "const bits = bytes.length * 8;", "fontSize: theme.textSize ?? DEFAULT_THEME.textSize"
    ];
    assert.deepEqual(bad.filter((l) => !codeLiteral(l)), []);
    assert.deepEqual(good.filter(codeLiteral), []);
});

test("styles set from code take colours, weights, radii and sizes from tokens too (the chart, its tooltip, the table's probe, the HTML report)", () => {
    const found = [];
    for (const pkg of ["pivotkit-react", "pivotkit-element", "pivotkit-report", "pivotkit-core"]) {
        const dir = `packages/${pkg}/src/`;
        const url = new URL(`../${dir}`, import.meta.url);
        for (const name of readdirSync(url).filter((n) => /\.jsx?$/.test(n) && !KEPT.has(`${pkg}/src/${n}`))) {
            // without comments: they name issues (#136) and colours in words
            const code = readFileSync(new URL(name, url), "utf8").replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " ")).replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
            code.split("\n").forEach((line, i) => {
                if (codeLiteral(line)) {
                    found.push(`${dir}${name}:${i + 1}: ${line.trim()}`);
                }
            });
        }
    }
    assert.deepEqual(found, [], `use a --pk-* token (var(--pk-...) or theme.js) instead of:\n${found.join("\n")}`);
});

test("px lengths set from code: no new ones, and the list of known ones only shrinks", () => {
    const found = {};
    for (const pkg of ["pivotkit-react", "pivotkit-element", "pivotkit-report", "pivotkit-core"]) {
        const url = new URL(`../packages/${pkg}/src/`, import.meta.url);
        for (const name of readdirSync(url).filter((n) => /\.jsx?$/.test(n) && !KEPT.has(`${pkg}/src/${n}`))) {
            const code = readFileSync(new URL(name, url), "utf8").replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " ")).replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
            const count = code.split("\n").filter(codeLength).length;
            if (count) {
                found[`${pkg}/src/${name}`] = count;
            }
        }
    }
    const grown = Object.entries(found).filter(([file, n]) => n > (KNOWN_LENGTHS[file] ?? 0)).map(([file, n]) => `${file}: ${n}, known ${KNOWN_LENGTHS[file] ?? 0}`);
    assert.deepEqual(grown, [], "take the length from a --pk-* token (var(--pk-space-*) in a style, the chart's theme) instead");
    const shrunk = Object.entries(KNOWN_LENGTHS).filter(([file, n]) => (found[file] ?? 0) < n).map(([file, n]) => `${file}: ${found[file] ?? 0}, known ${n}`);
    assert.deepEqual(shrunk, [], "lower these counts in KNOWN_LENGTHS: the list only shrinks");
});
