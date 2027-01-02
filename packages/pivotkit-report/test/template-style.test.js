// #369: a print template's own CSS is the one place of its design: the chart (an image drawn without
// a browser), its card and the cells' colour scales and data bars take the values the template sets
// for the whole report, as the page applies them, and nothing the page does not apply. #988: the
// chart is drawn once more with what a dark screen applies, where the page has a dark theme.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DARK_TOKENS, DEFAULT_TEMPLATE, LIGHT_TOKENS, render } from "pivotkit-report";
import { DEFAULT_THEME, PivotkitError } from "pivotkit-core";
import { DEFAULT_AXES } from "../../pivotkit-core/src/defaults.js";
import { TEMPLATE_LIMIT } from "../src/template.js";
import { templateThemes } from "../src/template-style.js";
import { BASE_TOKENS, REPORT_FONT, TOKEN_LENGTH, cleanTokens, unsetInDark } from "../src/tokens.js";
import { FIXED, SALES, echarts } from "./fixtures.js";
import { cpuClock } from "../../../tests/cpu-time.js";

const BARS = { rows: ["Region"], cols: ["Product"], values: [{ field: "Units", agg: "sum" }], chart: { type: "bar" }, display: "chart" };
const BAR_CELLS = { rows: ["Region"], values: [{ field: "Units", agg: "sum", conditional: { type: "dataBar" } }] };

/** The default template with the template's own CSS after {{style}} (and `before` ahead of it). */
const withCss = (after, before = "") => DEFAULT_TEMPLATE.replace("{{style}}", `${before}{{style}}${after}`);

/** A report with the chart inline, so its SVG can be read. */
const report = (template, options = {}) => render(BARS, SALES, { format: "html", echarts, chartEmbed: "inline", template, ...FIXED, ...options });

/** The fills of the chart's marks, the background left out. */
const fills = (html) => new Set([...html.matchAll(/<path [^>]*fill="(#[0-9a-f]{3,6})"/gi)].map((m) => m[1].toLowerCase()));
/** The chart's background (the first rect) and the card's background rule. */
const backgrounds = (html) => ({ svg: /<rect width="\d+" height="\d+" x="0" y="0" fill="([^"]+)"/.exec(html)?.[1], card: /\.pk-report-chart\{[^}]*background:([^;]+);/.exec(html)?.[1] });

test("the chart takes the template's colours: :root after {{style}}, var() of the template's own properties, !important", async () => {
    const r = await report(withCss("<style>:root{--brand:#7a1f5c;--pk-chart-1:#c0392b;--pk-chart-2:var(--brand) !important;--pk-surface:#fffdf7}</style>"));
    const marks = fills(r.text);
    assert.ok(marks.has("#c0392b") && marks.has("#7a1f5c"), [...marks].join(" "));
    assert.ok(!marks.has(LIGHT_TOKENS["--pk-chart-1"]), "not the default first colour");
    // the card follows --pk-surface while the light SVG is drawn on the template's surface
    assert.deepEqual(backgrounds(r.text), { svg: "#fffdf7", card: "var(--pk-surface)" });
});

test("body and .pk-report count anywhere, .pk-report over body over :root; a selector list; the font of .pk-report", async () => {
    const before = "<style>body{--pk-chart-1:#111111}</style>";
    const after = "<style>/* the report's design */ h1, .pk-report { --pk-chart-2: #00aa55; font-family: 'Brand Sans', sans-serif } :root{--pk-chart-1:#222222;--pk-chart-2:#333333}</style>";
    const r = await report(withCss(after, before));
    const marks = fills(r.text);
    // body's (before {{style}}) over :root's; .pk-report's over :root's although :root comes later
    assert.ok(marks.has("#111111") && marks.has("#00aa55"), [...marks].join(" "));
    assert.ok(!marks.has("#222222") && !marks.has("#333333"));
    assert.match(r.text, /<text [^>]*font-family="Brand Sans, sans-serif"/);
});

test("what the page does not apply is not read: :root before {{style}}, at-rules, other media, <style> in template, script or a comment", async () => {
    const before = "<style>:root{--pk-chart-1:#010101}</style><!-- <style>:root{--pk-chart-1:#020202}</style> -->";
    const after = [
        "<style>@media (prefers-color-scheme: dark){:root{--pk-chart-1:#030303}} @media print{:root{--pk-chart-1:#040404}} @supports (color: red){:root{--pk-chart-1:#050505}}</style>",
        '<style media="print">:root{--pk-chart-1:#060606}</style>',
        "<template><style>:root{--pk-chart-1:#070707}</style></template>",
        '<script type="text/plain"><style>:root{--pk-chart-1:#080808}</style></script>',
        "<style>.pk-table{--pk-chart-1:#090909} :root .x{--pk-chart-1:#0a0a0a}</style>"
    ].join("\n");
    const r = await report(withCss(after, before));
    const marks = fills(r.text);
    assert.ok(marks.has(LIGHT_TOKENS["--pk-chart-1"]), [...marks].join(" "));
    for (let i = 1; i <= 10; i++) assert.ok(!marks.has(`#${i.toString(16).padStart(2, "0").repeat(3)}`), String(i));
});

test("a value that is not safe or does not resolve keeps the default: url(), a cycle, an unknown var(), a long value", async () => {
    const css = `<style>:root{--pk-chart-1:url(https://example.com/x.png);--pk-chart-2:var(--loop);--loop:var(--pk-chart-2);--pk-chart-3:var(--nowhere);--pk-surface:#${"a".repeat(300)}}</style>`;
    const r = await report(withCss(css));
    const marks = fills(r.text);
    // the template's own <style> keeps its text; the chart and the report's rules do not take it
    assert.ok(!r.text.slice(r.text.indexOf("<figure")).includes("example.com"));
    assert.ok(marks.has(LIGHT_TOKENS["--pk-chart-1"]) && marks.has(LIGHT_TOKENS["--pk-chart-2"]), [...marks].join(" "));
    assert.deepEqual(backgrounds(r.text), { svg: LIGHT_TOKENS["--pk-surface"], card: "var(--pk-surface)" });
});

test("light-dark() gives the chart its light colour; a var()'s fallback", async () => {
    const r = await report(withCss("<style>:root{--pk-chart-1:light-dark(#aa0000, #ff8888);--pk-chart-2:var(--nowhere, #123456)}</style>"));
    assert.ok(fills(r.text).has("#aa0000") && fills(r.text).has("#123456"), [...fills(r.text)].join(" "));
});

test("the template's colours over the host's tokens, as the page shows them; the host's where the template sets none", async () => {
    const r = await report(withCss("<style>:root{--pk-chart-1:#c0392b}</style>"), { tokens: { "--pk-chart-1": "#0000ff", "--pk-chart-2": "#00ff00" } });
    const marks = fills(r.text);
    assert.ok(marks.has("#c0392b") && marks.has("#00ff00") && !marks.has("#0000ff"), [...marks].join(" "));
});

test("the chart's axis line takes the template's --pk-chart-axis; the table's lines keep --pk-border", async () => {
    const r = await report(withCss("<style>:root{--pk-chart-axis:#ab1234;--pk-border:#cd5678}</style>"));
    const strokes = new Set([...r.text.matchAll(/<path [^>]*stroke="(#[0-9a-f]{3,6})"/gi)].map((m) => m[1].toLowerCase()));
    assert.ok(strokes.has("#ab1234"), [...strokes].join(" "));
    assert.ok(!strokes.has("#cd5678"), "the axis does not take --pk-border when --pk-chart-axis is set");
    assert.match(r.text, /\.pk-table th,\.pk-table td\{border:1px solid var\(--pk-border\)/);
});

test("data bars and colour scales of the table take the template's colours", async () => {
    // a bar has the page's --pk-heat-high, which the template sets after the report's own
    const template = withCss("<style>:root{--pk-heat-high:#c0392b}</style>");
    const bars = await render(BAR_CELLS, SALES, { format: "html", template, ...FIXED });
    assert.match(bars.text, /var\(--pk-bar-color,var\(--pk-heat-high\)\)/);
    assert.doesNotMatch(bars.text, /--pk-bar-color:/);
    assert.ok(bars.text.lastIndexOf("--pk-heat-high:#c0392b") > bars.text.lastIndexOf(`--pk-heat-high:${LIGHT_TOKENS["--pk-heat-high"]}`));
    const book = await render(BAR_CELLS, SALES, { format: "xlsx", template, ...FIXED });
    assert.ok(book.body.length > 0);
    const scale = await render({ rows: ["Region"], values: [{ field: "Units", agg: "sum", conditional: { type: "colorScale" } }] }, SALES, { format: "html", template: withCss("<style>:root{--pk-scale-low:#ffffff;--pk-scale-high:#000000}</style>"), ...FIXED });
    const colours = [...scale.text.matchAll(/--pk-cell-bg:(#[0-9a-f]{6})/gi)].map((m) => m[1].toLowerCase());
    // grey from white to black: every channel the same
    assert.ok(colours.length >= 3 && colours.every((c) => c.slice(1, 3) === c.slice(3, 5) && c.slice(3, 5) === c.slice(5, 7)), colours.join(" "));
});

test("the default template has no CSS of its own: the chart in the default colours, the host's tokens apply", async () => {
    const plain = await report(DEFAULT_TEMPLATE);
    assert.ok(fills(plain.text).has(LIGHT_TOKENS["--pk-chart-1"]));
    const host = await report(DEFAULT_TEMPLATE, { tokens: { "--pk-chart-1": "#0000ff", "--pk-surface": "#fafafa" } });
    assert.ok(fills(host.text).has("#0000ff"));
    assert.deepEqual(backgrounds(host.text), { svg: "#fafafa", card: "var(--pk-surface)" });
});

test("a heatmap's colours ECharts cannot mix (oklch) keep the default; colours it only writes pass as they are", async () => {
    const css = "<style>:root{--pk-heat-high:oklch(0.55 0.2 30);--pk-chart-1:oklch(0.55 0.2 30)}</style>";
    const warnings = [];
    const warn = console.warn;
    console.warn = (...args) => warnings.push(args.join(" "));
    try {
        const heatmap = { ...BARS, chart: { type: "heatmap" } };
        const svgOf = async (template) => (await render(heatmap, SALES, { format: "html", echarts, chartEmbed: "inline", template, ...FIXED })).text.match(/<svg[\s\S]*?<\/svg>/)[0].replace(/ class="[^"]*"/g, "").replace(/zr\d+-/g, "zr-");
        // the scale is the default's (not mixed towards black), the same image as without the template's CSS
        assert.equal(await svgOf(withCss(css)), await svgOf(DEFAULT_TEMPLATE));
        const bars = await report(withCss(css));
        assert.ok(bars.text.includes('fill="oklch(0.55 0.2 30)"'));
    } finally {
        console.warn = warn;
    }
    assert.deepEqual(warnings, []);
});

test("hostile markup and CSS are read in linear time: 200,000 characters of unclosed tags or stray semicolons in well under a second", async () => {
    const tails = ["<style ".repeat(28_000), "<script ".repeat(25_000), "<template ".repeat(20_000), `<style>${" ".repeat(100_000)}${";".repeat(100_000)}</style>`];
    for (const tail of tails) {
        // after </html>, where no ">" follows: an unclosed tag must not be searched again from each start
        const template = DEFAULT_TEMPLATE + tail;
        const unit = tail.slice(0, 12);
        const cpu = cpuClock();
        await render(BAR_CELLS, SALES, { format: "html", template, ...FIXED });
        const ms = cpu();
        assert.ok(ms < 1000, `${unit}: ${Math.round(ms)} ms of CPU`);
    }
});

test("a quoted string is a font's names only: in any other token, the host's or the template's, it keeps the default", async () => {
    const host = await report(DEFAULT_TEMPLATE, { tokens: { "--pk-chart-1": '"#c0392b"', "--pk-text": "x'y" } });
    assert.ok(fills(host.text).has(LIGHT_TOKENS["--pk-chart-1"]));
    assert.ok(!host.text.includes("x'y") && !host.text.includes("x&#39;y"));
    const own = await report(withCss(`<style>:root{--pk-muted:"a'b"} .pk-report{font-family:"Brand Sans", serif}</style>`));
    assert.match(own.text, /<text [^>]*fill="#616161"[^>]*font-family="Brand Sans, serif"/);
});

test("var() is resolved where the page resolves it: a :root property before {{style}}, a font from var(), :root before .pk-report", async () => {
    const r = await report(withCss("<style>:root{--pk-chart-2:var(--pk-chart-1)} .pk-report{--pk-chart-1:#00aa55;font-family:var(--f)} :root{--f:Georgia, serif}</style>", "<style>:root{--pk-chart-1:var(--brand);--brand:#7a1f5c}</style>"));
    const marks = fills(r.text);
    // --brand (before {{style}}, a property the report does not set) counts; --pk-chart-1 there does not;
    // --pk-chart-2 takes :root's --pk-chart-1, the report's, not .pk-report's
    assert.ok(marks.has("#00aa55") && marks.has(LIGHT_TOKENS["--pk-chart-1"]), [...marks].join(" "));
    assert.match(r.text, /<text [^>]*font-family="Georgia, serif"/);
});

test("template dark-screen rules and light-dark() reach the dark chart SVG (#988)", async () => {
    const r = await report(withCss('<style>:root{--pk-surface:#fffaf0}.pk-report{--pk-chart-1:light-dark(#aa0000, #ff8888)}@media screen and (prefers-color-scheme: dark){:root:not([data-pk-theme="light"]){--pk-surface:#1b1712}}</style>'));
    const svgs = r.text.match(/<svg[\s\S]*?<\/svg>/g) ?? [];
    assert.equal(svgs.length, 2);
    assert.ok(svgs[0].includes('fill="#fffaf0"') && svgs[0].includes('fill="#aa0000"'));
    assert.ok(svgs[1].includes('fill="#1b1712"') && svgs[1].includes('fill="#ff8888"'));
    const forced = await report(DEFAULT_TEMPLATE.replace("<html ", '<html data-pk-theme="dark" ').replace("{{style}}", '{{style}}<style>@media screen{:root[data-pk-theme="dark"]{--pk-surface:#141820;--pk-chart-1:#8fb4dc}}</style>'));
    const forcedSvgs = forced.text.match(/<svg[\s\S]*?<\/svg>/g) ?? [];
    assert.ok(forcedSvgs[1].includes('fill="#141820"') && forcedSvgs[1].includes('fill="#8fb4dc"'));
});

test("a page that never shows the report's dark theme holds one chart: without {{style}}, or with a root that pins light (#988)", async () => {
    const bare = "<!doctype html><html><body>{{chart}}{{table}}</body></html>";
    const pinned = DEFAULT_TEMPLATE.replace("<html ", '<html data-pk-theme="light" ');
    for (const chartEmbed of /** @type {const} */ (["image", "inline"])) {
        const count = async (template) => ((await report(template, { chartEmbed })).text.match(/<img |<svg /g) ?? []).length;
        assert.equal(await count(bare), 1, `without {{style}}, ${chartEmbed}`);
        assert.equal(await count(pinned), 1, `light pinned, ${chartEmbed}`);
        assert.equal(await count(DEFAULT_TEMPLATE), 2, `both themes, ${chartEmbed}`);
    }
});

test("the dark chart takes what a dark screen shows: @media screen too, not a query with more to it, a plain :root below the dark tokens (#988)", async () => {
    const css = `<style>
        :root{--pk-surface:#fffaf0;--pk-chart-2:#aa0000}
        @media screen{.pk-report{--pk-chart-1:#ff8888}}
        @media (prefers-color-scheme:dark) and (max-width:400px){.pk-report{--pk-chart-1:#00ff00}}
        @media print{.pk-report{--pk-chart-1:#0000ff}}
    </style>`;
    const [light, dark] = (await report(withCss(css))).text.match(/<svg[\s\S]*?<\/svg>/g) ?? [];
    assert.deepEqual([backgrounds(light).svg, backgrounds(dark).svg], ["#fffaf0", DARK_TOKENS["--pk-surface"]]);
    assert.ok(fills(light).has(LIGHT_TOKENS["--pk-chart-1"]) && fills(light).has("#aa0000"), [...fills(light)].join(" "));
    assert.ok(fills(dark).has("#ff8888") && fills(dark).has(DARK_TOKENS["--pk-chart-2"]), [...fills(dark)].join(" "));
});

test("a light axis colour stays out of the dark chart, whose axis takes the dark default or the dark colour set for it (#988)", async () => {
    const LIGHT_AXIS = { "--pk-chart-axis": "#ab1234" };
    const DARK_AXIS = DEFAULT_AXES[DARK_TOKENS["--pk-border"]];
    const darkRule = (/** @type {string} */ css) => `@media screen and (prefers-color-scheme:dark){:root:not([data-pk-theme="light"]){${css}}}`;
    const cases = {
        "the host's, default template": [undefined, { tokens: LIGHT_AXIS }, DARK_AXIS],
        "the host's, own template": [withCss(""), { tokens: LIGHT_AXIS }, DARK_AXIS],
        "the template's": [withCss("<style>:root{--pk-chart-axis:#ab1234}</style>"), {}, DARK_AXIS],
        "darkTokens, default template": [undefined, { tokens: LIGHT_AXIS, darkTokens: { "--pk-chart-axis": "#12cd56" } }, "#12cd56"],
        "darkTokens, own template": [withCss(""), { tokens: LIGHT_AXIS, darkTokens: { "--pk-chart-axis": "#12cd56" } }, "#12cd56"],
        "the template's dark rule": [withCss(`<style>:root{--pk-chart-axis:#ab1234}${darkRule("--pk-chart-axis:#12cd56")}</style>`), {}, "#12cd56"]
    };
    for (const [name, [template, options, axis]] of Object.entries(cases)) {
        const [light, dark] = (await report(template, /** @type {any} */ (options))).text.match(/<svg[\s\S]*?<\/svg>/g) ?? [];
        assert.ok(light.includes('stroke="#ab1234"'), `${name}: light`);
        assert.ok(!dark.includes("#ab1234") && dark.includes(`stroke="${axis}"`), `${name}: dark`);
    }
});

test("a light text colour for a treemap's tiles stays out of the dark chart, whose labels read on each tile (#1907)", async () => {
    const treemap = { rows: ["Region"], values: [{ field: "Units", agg: "sum" }], chart: { type: "treemap" }, display: "chart" };
    const TILE = { "--pk-chart-tile-text": "#111111" };
    const inks = (/** @type {string} */ svg) => [...new Set([...svg.matchAll(/<text [^>]*fill="([^"]+)"/g)].map((m) => m[1]))].sort();
    for (const [template, options] of /** @type {any[]} */ ([[undefined, { tokens: TILE }], [withCss(""), { tokens: TILE }], [withCss("<style>:root{--pk-chart-tile-text:#111111}</style>"), {}]])) {
        const [light, dark] = (await render(treemap, SALES, { format: "html", echarts, chartEmbed: "inline", template, ...FIXED, ...options })).text.match(/<svg[\s\S]*?<\/svg>/g) ?? [];
        assert.ok(inks(light).includes("#111111"), inks(light).join(" "));
        assert.ok(!inks(dark).includes("#111111") && inks(dark).includes(DEFAULT_THEME.tileTextDark), inks(dark).join(" "));
    }
});

test("a template's @media and @layer rules may nest up to 64 levels; deeper is LIMIT_EXCEEDED", async () => {
    const nested = (/** @type {string} */ rule, /** @type {number} */ levels) => withCss(`<style>${`${rule}{`.repeat(levels)}.pk-report{--pk-chart-1:#ff8888}${"}".repeat(levels)}</style>`);
    for (const rule of ["@media screen", "@layer a"]) {
        const [, dark] = (await report(nested(rule, 64))).text.match(/<svg[\s\S]*?<\/svg>/g) ?? [];
        assert.ok(fills(dark).has("#ff8888"), rule);
        for (const levels of [65, 10_000]) {
            await assert.rejects(report(nested(rule, levels)), (e) => e instanceof PivotkitError && e.code === "LIMIT_EXCEEDED" && e.details.limit === "templateNesting" && e.details.max === 64, `${rule}, ${levels}`);
        }
    }
});

test("the root's pin is read from the page's own <html>, its value as the page's selectors match it (#988)", async () => {
    const count = async (template) => ((await report(template)).text.match(/<figure[\s\S]*<\/figure>/)[0].match(/<svg /g) ?? []).length;
    const pin = '<html data-pk-theme="light">';
    assert.equal(await count(DEFAULT_TEMPLATE.replace("<!doctype html>", `<!doctype html><!-- light: ${pin} -->`)), 2, "in a comment");
    assert.equal(await count(DEFAULT_TEMPLATE.replace("</main>", `<p title='${pin}'></p></main>`)), 2, "in another element");
    assert.equal(await count(DEFAULT_TEMPLATE.replace("<html ", '<html data-pk-theme="Light" ')), 2, "a value the selectors do not match");
    assert.equal(await count(DEFAULT_TEMPLATE.replace("<html ", "<HTML data-pk-theme=light ")), 1, "without quotes");
});

test("a template of many tags that never end is read in time (#988)", () => {
    const kit = { base: BASE_TOKENS, dark: DARK_TOKENS, font: REPORT_FONT, maxLength: TOKEN_LENGTH, clean: cleanTokens, unsetInDark, PivotkitError };
    for (const piece of ["<html ", "<html data-pk-theme=", "<html data-pk-theme='x ", "<!-- <html "]) {
        const time = (size) => {
            const template = /** @type {any} */ ({ parts: [piece.repeat(Math.ceil(size / piece.length)), { name: "style" }] });
            const clock = cpuClock();
            templateThemes(template, {}, {}, kit);
            return clock();
        };
        time(1000);
        // the length a template may have at most: quadratic work took seconds
        assert.ok(time(TEMPLATE_LIMIT) < 500, piece);
    }
});

test("a long selector list, or a font shorthand of many open calc(, costs no more than its length", () => {
    const kit = { base: BASE_TOKENS, dark: DARK_TOKENS, font: REPORT_FONT, maxLength: TOKEN_LENGTH, clean: cleanTokens, unsetInDark, PivotkitError };
    const css = (/** @type {string} */ text) => /** @type {any} */ ({ parts: [{ name: "style" }, `<style>${text}</style>`] });
    // twice the same place in one list is one rule, and another place of the list still counts
    const list = templateThemes(css(".pk-report, body, .pk-report { --pk-chart-1: #c0392b }"), {}, {}, kit);
    assert.equal(list.light["--pk-chart-1"], "#c0392b");
    const lists = `${".pk-report,".repeat(8_000)}.pk-report{${"--pk-a:1;".repeat(8_000)}--pk-chart-1:#c0392b}`;
    const calcs = `.pk-report{--pk-chart-1:#c0392b;font:${" calc(".repeat(30_000)}`;
    for (const text of [lists, calcs]) {
        assert.ok(text.length < TEMPLATE_LIMIT);
        const cpu = cpuClock();
        const { light } = templateThemes(css(text), {}, {}, kit);
        const ms = cpu();
        assert.equal(light["--pk-chart-1"], "#c0392b");
        assert.ok(ms < 1000, `${text.slice(0, 20)}: ${Math.round(ms)} ms of CPU`);
    }
});
