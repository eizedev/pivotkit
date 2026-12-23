// Cell values, field names and titles are untrusted: in the HTML report and in the SVG they stay text,
// and an SVG that holds anything a chart does not draw is refused (cleanSvg).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PivotkitError } from "pivotkit-core";
import { cleanSvg, render } from "pivotkit-report";
import { BIDI_CONTROLS } from "../src/texts.js";
import { FIXED, HOSTILE, HOSTILE_ROWS, bodyCells, echarts, startTags, svgTexts } from "./fixtures.js";

const VIEW = { rows: ["Region"], values: [{ field: HOSTILE[1], agg: "sum" }, { field: "Units", agg: "sum" }], display: "chart", chart: { type: "bar" } };
const ALLOWED_HTML = new Set(["html", "head", "meta", "title", "style", "body", "main", "header", "h1", "p", "figure", "img", "table", "thead", "tbody", "tr", "th", "td", "dl", "dt", "dd", "figcaption"]);

test("HTML: hostile cells, field names and the title stay text; no element or attribute comes from them", async () => {
    const r = await render(VIEW, HOSTILE_ROWS, { format: "html", echarts, title: HOSTILE[0], description: HOSTILE[2], ...FIXED });
    for (const tag of startTags(r.text.replace(/<style>[\s\S]*?<\/style>/, ""))) {
        assert.ok(ALLOWED_HTML.has(tag.name), `element <${tag.name}>`);
        assert.ok(!tag.attributes.some((a) => a.startsWith("on")), `an event attribute on <${tag.name}>`);
    }
    // the cells read back as they were written, the placeholder text not filled
    const labels = bodyCells(r.text).map((c) => c[0]);
    for (const text of HOSTILE.slice(0, 4)) assert.ok(labels.includes(text), text);
    assert.match(r.text, /<title>&lt;script&gt;alert\(1\)&lt;\/script&gt;<\/title>/);
    assert.match(r.text, /<p class="pk-report-description">\{\{title\}\}<\/p>/);
    assert.match(r.text, /<th scope="col" class="pk-th">Sum of &quot;&gt;&lt;img src=x onerror=alert\(1\)&gt;<\/th>/);
});

test("SVG: hostile category and series names are text nodes; no script, handler, foreign object or link", async () => {
    const r = await render(VIEW, HOSTILE_ROWS, { format: "svg", echarts, ...FIXED });
    const tags = startTags(r.text);
    assert.equal(tags[0].name, "svg");
    for (const tag of tags) {
        assert.ok(!["script", "foreignobject", "style", "iframe", "a"].includes(tag.name), `element <${tag.name}>`);
        assert.ok(!tag.attributes.some((a) => a.startsWith("on") || a === "style" || a === "href" || a === "xlink:href"), `attributes of <${tag.name}>: ${tag.attributes}`);
    }
    const texts = svgTexts(r.text);
    // ECharts cuts a long category name (where depends on the text's size); the name is a text node,
    // read back as written
    assert.ok(texts.some((t) => t.startsWith("<script>alert(1)</") && t.endsWith("...")), "the category name is a text node");
    assert.ok(texts.includes('Sum of "><img src=x onerror=alert(1)>'), "the series name is a text node");
    // a control character XML does not allow would make the whole SVG unreadable: it is left out
    assert.ok(texts.includes("]8;;http://xESC"));
    // eslint-disable-next-line no-control-regex
    assert.ok(!/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(r.text));
    assert.ok(!r.text.includes("]]><svg"), "a CDATA end stays escaped");
});

test("cleanSvg refuses what a chart never draws, and turns style attributes into presentation attributes", () => {
    const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10">${inner}</svg>`;
    const refuses = (inner, reason) => assert.throws(() => cleanSvg(svg(inner)), (e) => e instanceof PivotkitError && e.details.reason.includes(reason), inner);
    refuses("<script>alert(1)</script>", "<script>");
    refuses('<foreignObject><div xmlns="http://www.w3.org/1999/xhtml">x</div></foreignObject>', "<foreignObject>");
    refuses('<rect onload="alert(1)"/>', "event attribute");
    refuses('<rect ONCLICK="x"/>', "event attribute");
    refuses('<image href="javascript:alert(1)"/>', "link");
    refuses('<image xlink:href="https://example.com/x.png"/>', "link");
    refuses('<rect fill="url(https://example.com/x)"/>', "address");
    // CSS spells url() with escapes too, and other functions load an address as well
    for (const value of ["u\\72l(//example.com/x)", "\\75 rl(//example.com/x)", "image-set('//example.com/x' 1x)", "-webkit-image-set(&quot;//example.com/x&quot; 1x)", "IMAGE-SET('//example.com/x' 1x)", "url(#a) src('//example.com/x')", "url(#a), url(//example.com/x)", "/* ' */ image-set('//example.com/x' 1x) /* ' */"]) {
        for (const name of ["mask", "filter", "fill", "cursor", "clip-path"]) refuses(`<rect ${name}="${value}"/>`, `an address in ${name}`);
        // of a style attribute only what is plain becomes an attribute
        assert.equal(cleanSvg(svg(`<rect style="fill:${value};stroke:red"/>`)), svg('<rect stroke="red"/>'), value);
    }
    assert.equal(cleanSvg(svg('<rect style="fill:url(#g1)"/>')), svg('<rect fill="url(#g1)"/>'));
    // what a chart draws stays: its own gradients, every way to write a colour, transforms, a font's name
    for (const attribute of ['fill="url(#g1)"', 'clip-path="url(#zr0-c0)"', 'fill="rgba(1,2,3,0.5)"', 'stroke="oklch(0.7 0.1 200)"', 'fill="color-mix(in srgb, red 20%, rgb(0 0 0))"', 'fill="var(--brand)"', 'transform="translate(1 2) rotate(45)"', 'font-family="&quot;M+ (Rounded)&quot;, sans-serif"', 'aria-label="Sales (net)"']) {
        assert.equal(cleanSvg(svg(`<rect ${attribute}/>`)), svg(`<rect ${attribute}/>`));
    }
    assert.equal(cleanSvg(svg('<linearGradient gradientTransform="rotate(45)"></linearGradient>')), svg('<linearGradient gradientTransform="rotate(45)"></linearGradient>'));
    refuses("<text>a < b</text>", "markup");
    refuses("<text>a & b</text>", "escaped");
    refuses("<a><text>x</text></a>", "<a>");
    // an attribute's name is a plain name: a quote in it would end up as markup in a stand-alone SVG
    refuses('<g a"onload="alert(1)"></g>', "attribute name");
    refuses("<g a<b=\"1\"></g>", "attribute name");
    // only SVG's own namespace and xlink's: no XHTML elements inside the chart
    refuses('<g xmlns="http://www.w3.org/1999/xhtml"><title>x</title></g>', "namespace xmlns");
    refuses('<g xmlns:h="http://www.w3.org/1999/xhtml"></g>', "namespace xmlns:h");
    assert.ok(cleanSvg(svg('<g xmlns:xlink="http://www.w3.org/1999/xlink" xml:space="preserve"></g>')).includes('xmlns:xlink="http://www.w3.org/1999/xlink"'));
    assert.throws(() => cleanSvg('<svg xmlns="http://www.w3.org/2000/svg"><g>'), (e) => e.details.reason.includes("not closed"));
    const clean = cleanSvg(svg('<text style="font-size:12px;font-family:Arial;cursor:pointer;fill:url(https://x)" x="1">a &amp; b</text><style>.x:hover{}</style><rect fill="url(#g1)"/>'));
    assert.equal(clean, '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><text x="1" font-size="12px" font-family="Arial">a &amp; b</text><rect fill="url(#g1)"/></svg>');
    // each <style> element is left out up to its own end tag, a second one too
    assert.equal(cleanSvg(svg("<style>.a{}</style><g></g><style>.b{}</style><rect/>")), svg("<g></g><rect/>"));
    // a numeric reference to a character XML does not allow would make the SVG unreadable: left out
    assert.equal(cleanSvg(svg("<text>a&#0;b&#x1F;c&#xD800;d&#65;&#x20AC;&#10;</text>")), svg("<text>abcd&#65;&#x20AC;&#10;</text>"));
});

test("bidi controls in cells and the title are left out of every text format, as the import leaves them out", async () => {
    const rows = [{ Region: "invoice\u202Etxt.exe", Units: 1 }, { Region: "\u2066=1+1\u2069", Units: 2 }];
    const view = { rows: ["Region"], values: [{ field: "Units", agg: "sum" }], display: "chart", chart: { type: "bar" } };
    const bidi = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/;
    for (const format of ["html", "svg", "csv"]) {
        const r = await render(view, rows, { format, echarts, title: "Q\u202E4", chartEmbed: "inline", ...FIXED });
        assert.ok(!bidi.test(r.text), `${format}: ${JSON.stringify(r.text.match(/.{0,20}[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069].{0,20}/)?.[0])}`);
        assert.ok(r.text.includes("invoicetxt.exe"), format);
    }
});

test("cleanSvg leaves out half a surrogate pair, U+FFFE and U+FFFF in text, attribute values and references; an emoji stays", () => {
    const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
    const hostile = "a\uFFFEb\uFFFFc\uD83Dd\uDE00e\u{1F600}f\uFFFDg";
    const clean = "abcde\u{1F600}f\uFFFDg";
    assert.equal(cleanSvg(svg(`<text aria-label="${hostile}" font-family="${hostile}">${hostile}</text>`)), svg(`<text aria-label="${clean}" font-family="${clean}">${clean}</text>`));
    assert.equal(cleanSvg(svg("<text>a&#xFFFE;b&#65535;c&#xDE00;d&#x110000;e&#x1F600;&#x10FFFF;</text>")), svg("<text>abcde&#x1F600;&#x10FFFF;</text>"));
    // two halves that only something left out keeps apart do not become a character
    assert.equal(cleanSvg(svg("<text>a\uD83D\u202E\uDE00b</text>")), svg("<text>ab</text>"));
});

test("cleanSvg leaves out bidi controls written as numeric references, in text and attribute values", () => {
    const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10">${inner}</svg>`;
    const clean = cleanSvg(svg('<text font-family="a\u202Eb\u2066c">x&#x202E;y&#8238;z&#x2067;w\u202Ev</text>'));
    assert.equal(clean, svg('<text font-family="abc">xyzwv</text>'));
});

test("pivotkit-report's bidi controls are pivotkit-core's export set", () => {
    const core = readFileSync(new URL("../../pivotkit-core/src/csv.js", import.meta.url), "utf8");
    const set = /const BIDI_CONTROLS = (\/\[[^\]]+\]\/g);/.exec(core)?.[1];
    assert.ok(set, "BIDI_CONTROLS in pivotkit-core/src/csv.js");
    assert.equal(String(BIDI_CONTROLS), set);
});
