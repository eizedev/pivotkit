/*
 * The chart as SVG: pivotkit-core's ECharts option with the report's marks (pivotkit-core/chart, the
 * same look as on the screen) drawn by ECharts' server-side SVG renderer (`init(null, null, { renderer:
 * "svg", ssr: true })` and `renderToSVGString()`, ECharts 5.3 and later), then checked and cleaned by
 * cleanSvg: the text of a chart comes from the data, and an SVG opened on its own can run script, so
 * nothing is trusted to the renderer's escaping alone.
 */

import { PivotkitError, chartPlan, chartThemeFrom, computePivot, swapAxes, toSeries } from "pivotkit-core";
// the option from the chart's entry point: a bundle with pivotkit-report keeps it off its first load
import { decorateOption, drawnTiles, toEChartsOption } from "pivotkit-core/chart";
import { BIDI_CONTROLS } from "./texts.js";
import { LIGHT_TOKENS, SAFE_FUNCTIONS } from "./tokens.js";

/** Presentation attributes a `style` attribute's declarations become (other declarations are dropped). */
const PRESENTATION = new Set(["fill", "fill-opacity", "fill-rule", "stroke", "stroke-width", "stroke-opacity", "stroke-dasharray", "stroke-dashoffset", "stroke-linecap", "stroke-linejoin", "stroke-miterlimit", "opacity", "font-size", "font-family", "font-weight", "font-style", "text-anchor", "dominant-baseline", "paint-order", "visibility"]);
/** Elements an ECharts SVG may hold. */
const ELEMENTS = new Set(["svg", "g", "rect", "path", "text", "tspan", "circle", "ellipse", "line", "polyline", "polygon", "defs", "clipPath", "linearGradient", "radialGradient", "stop", "pattern", "image", "title", "desc"]);

/**
 * What XML 1.0 does not allow as a character (Char), and DEL: control characters, half a surrogate pair,
 * U+FFFE and U+FFFF. A browser shows no picture of an SVG with one. The `u` flag reads a whole pair, such
 * as an emoji, as one character.
 */
const NOT_XML = /[^\t\n\r\u0020-\u007E\u0080-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu;

/** A text of the chart without the characters XML does not allow and without bidi controls. */
const readable = (text) => text.replace(NOT_XML, "").replace(BIDI_CONTROLS, "");

/** Where the end tag of the <style> element that starts at `lt` begins: the first one after it; -1 for none. */
function styleEnd(svg, lt) {
    const close = /<\/style\s*>/gi;
    close.lastIndex = lt;
    const found = close.exec(svg);
    return found ? found.index : -1;
}

/** Whether a numeric reference stays: it names a character that would stay in a text. */
const keptReference = (code) => code <= 0x10ffff && readable(String.fromCodePoint(code)) !== "";

/** An attribute name as XML writes one: a quote, "=" or "<" in a name would break the SVG as XML. */
const ATTRIBUTE_NAME = /^[A-Za-z_][\w:.-]*$/;
/** The namespaces an ECharts SVG declares: the default one is SVG's, xlink: for old links. */
const NAMESPACES = Object.freeze({ xmlns: "http://www.w3.org/2000/svg", "xmlns:xlink": "http://www.w3.org/1999/xlink" });

const decode = (text) => text.replace(/&(quot|#39|apos|lt|gt|amp);/g, (_, e) => ({ quot: '"', "#39": "'", apos: "'", lt: "<", gt: ">", amp: "&" })[e]);
const encode = (text) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** Attributes that are no CSS: texts and names, and a transform, whose functions load nothing. */
const NOT_CSS = /^(?:aria-|data-|id$|class$|xml)|transform$/;

/**
 * Whether an attribute's value, read as CSS (as `fill`, `mask` and other presentation attributes are),
 * could load an address: an escape, which can spell url(), a comment, which can hide where a quoted text
 * ends, or a function that is no fragment's url(#id) and none of SAFE_FUNCTIONS. A quoted text (a font's
 * name) calls nothing.
 * @param {string} value
 */
function loads(value) {
    const bare = value.replace(/\burl\(#[\w:.-]+\)/gi, "").replace(/"[^"]*"|'[^']*'/g, "");
    return /\\|\/\*/.test(value) || bare.split("(").slice(0, -1).some((before) => !SAFE_FUNCTIONS.has(/[\w-]*$/.exec(before)?.[0].toLowerCase() ?? ""));
}

/** The declarations of a `style` attribute that become presentation attributes, by property. */
function presentationOf(style) {
    const kept = new Map();
    for (const declaration of style.split(";")) {
        const colon = declaration.indexOf(":");
        const prop = declaration.slice(0, colon).trim().toLowerCase();
        const v = declaration.slice(colon + 1).trim();
        if (colon > 0 && PRESENTATION.has(prop) && !loads(v)) {
            kept.set(prop, v);
        }
    }
    return kept;
}

/** @param {string} reason */
const unsafe = (reason) => new PivotkitError("INVALID_ARGUMENT", `the chart's SVG was refused: ${reason}`, { reason });

/**
 * Checks an SVG string and makes it safe to open and to show under a strict Content-Security-Policy:
 * only the elements an ECharts chart draws, no event handler attribute, no link but to a fragment or
 * a data: image, no CSS that could load an address (loads), no attribute name but a plain one, no namespace but SVG's and xlink's, no text that is not escaped; every `style` attribute becomes presentation attributes
 * (a policy without 'unsafe-inline' blocks style attributes, not those) and a <style> element (ECharts'
 * hover states) and characters XML does not allow, also as numeric references, are left out. Throws INVALID_ARGUMENT
 * (`details.reason`) for anything else.
 * @param {string} svg
 * @returns {string}
 */
export function cleanSvg(svg) {
    const out = [];
    const tag = /<(\/?)([a-zA-Z][\w:-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'))?)*)\s*(\/?)>/y;
    const attribute = /\s+([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g;
    let i = svg.startsWith("<?xml") ? svg.indexOf("?>") + 2 : 0;
    let depth = 0;
    while (i < svg.length) {
        const lt = svg.indexOf("<", i);
        const text = svg.slice(i, lt === -1 ? svg.length : lt);
        if (/[<>]/.test(text) || /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/.test(text)) {
            throw unsafe("text that is not escaped");
        }
        out.push(readable(text).replace(/&#(x[0-9a-fA-F]+|\d+);/g, (entity, number) => (keptReference(number[0] === "x" ? parseInt(number.slice(1), 16) : Number(number)) ? entity : "")));
        if (lt === -1) {
            break;
        }
        // ECharts writes the hover states of its marks as a <style> of CSS classes: a static image has
        // no hover, and an SVG shown under a strict Content-Security-Policy may hold no <style>
        if (/^<style[\s>]/i.test(svg.slice(lt, lt + 7))) {
            const end = styleEnd(svg, lt);
            if (end === -1) {
                throw unsafe("a <style> element that is not closed");
            }
            i = svg.indexOf(">", end) + 1;
            continue;
        }
        if (svg.startsWith("<!--", lt)) {
            const end = svg.indexOf("-->", lt);
            i = end === -1 ? svg.length : end + 3;
            continue;
        }
        tag.lastIndex = lt;
        const m = tag.exec(svg);
        if (!m) {
            throw unsafe("markup that is not a plain element");
        }
        const [, closing, name, attrs, selfClosing] = m;
        if (!ELEMENTS.has(name)) {
            throw unsafe(`the element <${name}>`);
        }
        let written = `<${closing}${name}`;
        let presentation = new Map();
        for (const [, attrName, double, single] of attrs.matchAll(attribute)) {
            const value = readable(decode(double ?? single ?? ""));
            const lower = attrName.toLowerCase();
            if (!ATTRIBUTE_NAME.test(attrName)) {
                throw unsafe("an attribute name that is not a plain name");
            }
            if ((lower === "xmlns" || lower.startsWith("xmlns:")) && NAMESPACES[lower] !== value) {
                throw unsafe(`the namespace ${attrName}`);
            }
            if (lower.startsWith("on")) {
                throw unsafe(`the event attribute ${attrName}`);
            }
            if ((lower === "href" || lower === "xlink:href" || lower === "src") && !(/^#[\w-]+$/.test(value) || /^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]*$/.test(value))) {
                throw unsafe(`a link in ${attrName}`);
            }
            if (lower === "style") {
                presentation = presentationOf(value);
                continue;
            }
            if (!NOT_CSS.test(lower) && loads(value)) {
                throw unsafe(`an address in ${attrName}`);
            }
            written += ` ${attrName}="${encode(value)}"`;
        }
        for (const [prop, v] of presentation) {
            if (!new RegExp(`\\s${prop}=`).test(written)) {
                written += ` ${prop}="${encode(v)}"`;
            }
        }
        written += `${selfClosing}>`;
        out.push(written);
        if (name === "svg") {
            depth += closing ? -1 : selfClosing ? 0 : 1;
        }
        i = tag.lastIndex;
    }
    if (depth !== 0) {
        throw unsafe("an <svg> element that is not closed");
    }
    return out.join("");
}

/**
 * The chart of a pivot as SVG, as pivotkit-react draws it: chartPlan's type (the view's, or what
 * "auto" picks; rows and columns swapped for the chart where it says so), the theme's colours from
 * `style`, the axis labels laid out for the size, at most `maxCategories` categories.
 * @param {import("pivotkit-core").PivotResult} result
 * @param {{ echarts: { init: Function, color?: { parse?: (color: string) => unknown } }, style: { getPropertyValue(name: string): string }, width: number, height: number,
 *   locale: string, labels?: object, limits?: object, now?: any, maxCategories: number, colorMap?: Record<string, string> }} options
 * @returns {{ svg: string, categories: number, of: number }}
 */
export function chartSvg(result, { echarts, style, width, height, locale, labels, limits, now, maxCategories, colorMap }) {
    const view = result.view;
    const plan = chartPlan(view, result.encoded);
    // its issues are the result's own, read there: no item is looked up again
    const drawn = plan.swap ? computePivot(result.encoded, swapAxes(view), { locale, limits, ...(now !== undefined ? { now } : {}), itemHints: () => false }) : result;
    const series = toSeries(drawn, { labels, limits, maxCategories });
    const option = toEChartsOption(drawn, { theme: chartThemeFrom(style), locale, labels, limits, maxCategories, series, chart: plan.chart, ...(colorMap ? { colorMap } : {}) });
    // a heatmap colour ECharts' parser does not read (oklch(), rgb() with spaces) would turn the cells
    // black: the light default stands in for it. Every other colour is written into the SVG as it is
    const parse = echarts.color?.parse;
    const readColor = typeof parse === "function" ? (/** @type {string} */ c) => (parse(c.trim()) ? c : null) : undefined;
    const marked = (/** @type {((v: number) => number) | undefined} */ pixelOf, /** @type {ReturnType<typeof drawnTiles>} */ tileOf = undefined) => {
        // axisEvery is the report's own note, not ECharts'
        const decorated = decorateOption(option, style, { width, height, categoryNames: series.categories, axisLabels: view.chart.axisLabels, readColor, parseColor: parse, pixelOf, tileOf });
        delete decorated.axisEvery;
        return decorated;
    };
    const surface = style.getPropertyValue("--pk-surface").trim() || LIGHT_TOKENS["--pk-surface"];
    const chart = echarts.init(null, null, { renderer: "svg", ssr: true, width, height });
    let svg;
    try {
        const first = marked(undefined);
        chart.setOption({ ...first, backgroundColor: surface, animation: false });
        // the labels of lying reference lines at their lines' real heights, and the high and low
        // points' labels apart at theirs, as on the screen
        if (!Array.isArray(first.yAxis) && first.yAxis?.type === "value" && (first.series ?? []).some((/** @type {any} */ s) => s.markLine || s.markPoint)) {
            chart.setOption({ series: marked((v) => chart.convertToPixel({ yAxisIndex: 0 }, v)).series });
        }
        // a treemap's labels fitted to the tiles it drew, as on the screen
        const tileOf = drawnTiles(chart);
        if (tileOf) chart.setOption({ series: marked(undefined, tileOf).series });
        svg = chart.renderToSVGString();
    } finally {
        chart.dispose();
    }
    return { svg: cleanSvg(svg), categories: series.categories.length, of: series.categoryCount };
}
