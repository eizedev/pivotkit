/*
 * A report's marks on the ECharts option of toEChartsOption: the theme's colours (the --pk-* tokens),
 * rounded bars, the tooltip in the theme and the axis labels laid out for the chart's size
 * (chart-layout.js). The same look on the screen (pivotkit-react, which adds its DOM tooltip), in an
 * SVG and in a printed report (pivotkit-report). The entry point "pivotkit-core/chart": only a drawn
 * chart needs it, so a report's first load does not. It holds toEChartsOption too, for the same
 * reason: a bundle that loads the chart from here keeps the option's code out of its first load.
 */

import { DEFAULT_THEME, EXTREME_INKS, HEATMAP_GRID_BOTTOM, pxOf } from "./defaults.js";
import { BOTTOM_LEGEND_ROOM, CATEGORY_LABEL_WIDTH, RIGHT_LEGEND_MIN_WIDTH, categoryLabelLayout, categoryLabelWidth, columnLabelLayout, groupLabelsFit, heatmapCellLabels, pieLabelRoom, ringLabelsFit, rowLabelInterval } from "./chart-layout.js";
import { POINT_HALO, barExtent, otherSlices, pieLabelFit, pieLabelTexts, pointLabels, valueAxisSplit, valueLabelRoom } from "./chart-fit.js";
import { AXIS_LABEL_MARGIN, BOLD_WIDTH, ELLIPSIS, LINE_SAMPLES, categorySlot, groupLabelLine, groupLabelOffset, heatmapFrame, lineLabelText, textWidth, tileLine } from "./chart-measure.js";
import { ZOOM_SLIDER, longestNames, zoomRange, zoomSlider, zoomWindow } from "./chart-zoom.js";
import { hexOf, labelColorOn, tileFill } from "./chart-colors.js";

export * from "./chart-layout.js";
export { toEChartsOption } from "./chart.js";
export { storedName, withShownNames } from "./chart-names.js";
export { extremePoints, referenceLineChecks, referenceLines } from "./chart-lines.js";
export { labelColorOn };

/**
 * A treemap's tiles as a first draw laid them out, for decorateOption's `tileOf`: by an item's place in
 * the series' data and its name, its tile's size, or null. `chart` is the ECharts instance. ECharts
 * (checked with 6.1.0) keeps the tree in its list depth first, the root first: a flat treemap's item i
 * at i + 1. An item's name that is not at that place (a tree with children) gives null.
 * @param {any} chart
 * @returns {((index: number, name: string) => { width: number, height: number } | null) | undefined}
 */
export function drawnTiles(chart) {
    const model = chart.getModel?.();
    const series = model?.getSeriesByIndex(0);
    if (series?.subType !== "treemap") return undefined;
    const data = series.getData();
    const tileOf = (/** @type {number} */ index, /** @type {string} */ name) => {
        if (index + 1 >= data.count() || data.getName(index + 1) !== name) return null;
        const tile = data.getItemLayout(index + 1);
        return typeof tile?.height === "number" ? { width: tile.width, height: tile.height } : null;
    };
    // The rich style sets size and weight. Its parent supplies the chart's font family. ECharts
    // measures this model's text through zrender on both the canvas and the server.
    tileOf.metrics = (/** @type {string} */ key) => series.getModel?.(["label", "rich", key], model.getModel?.("textStyle"));
    return tileOf;
}

/**
 * Measure with the renderer's model for this font. Without it, scale the estimate for bold text.
 * @param {{ getTextRect: (text: string) => { width: number } } | undefined} metrics
 * @param {number} fontSize
 * @param {number} [scale]
 */
const measureWith = (metrics, fontSize, scale = 1) => (/** @type {string} */ text) => metrics?.getTextRect?.(text)?.width || textWidth(text, fontSize) * scale;

/** Room (px) beside a combo's plot: the margins and the numbers of its two value axes, estimated. */
const COMBO_AXES_ROOM = 136;

/** A numeric margin in pixels. */
const margin = (value) => typeof value === "number" ? value : 0;

/** A copy of an object without the given keys. */
const without = (obj, keys) => Object.fromEntries(Object.entries(obj).filter(([k]) => !keys.includes(k)));

/*
 * Text on a coloured area (#913, #914, #984): it reads against a colour the chart knows.
 * - A heatmap's cell has one colour of an ordered scale: its number takes labelColorOn's ink for it
 *   (the theme's text or background colour, else black or white), at least 4.5:1. Along the scale the
 *   ink changes once, from dark on light cells to light on dark ones.
 * - A treemap's tiles take any colours of a palette, a host's among them, and keep them: a tile has the
 *   colour its name has in every other chart. Each label is light or dark, whichever reads on its tile
 *   (labelColorOn). The tile's colour alone decides, so any tile works, whatever gave it its colour. A
 *   host that sets --pk-chart-tile-text or --pk-chart-tile-contrast gets one text colour for all tiles
 *   instead, and a tile too light for it is darkened just as far as that contrast needs (tileFill).
 * - A high or low point's label crosses the plot and the bars: an outline in the background colour
 *   around its letters (POINT_HALO).
 */

/**
 * Rich text of ECharts: `text` in the style `key`, line by line. A "}" ends a style's text in ECharts'
 * markup, so it stands between two runs of the style, in the label's own style.
 * @param {string} key
 * @param {unknown} text
 */
const styled = (key, text) => String(text).replace(/[^}\n]+/g, (part) => `{${key}|${part}}`);

/**
 * The ink of `inks` that reads on `fill` (labelColorOn), black or white when none does; `inks[0]` for a
 * fill it cannot read.
 * @param {unknown} fill
 * @param {string[]} inks
 * @param {((color: string) => string | null) | undefined} readColor
 */
function inkOn(fill, inks, readColor) {
    const read = typeof fill === "string" ? (readColor ? (readColor(fill) ?? fill) : fill) : null;
    return read ? labelColorOn(read, inks) : inks[0];
}

/** Characters of a name a tile shows at most when the whole name does not fit. */
const TILE_NAME_CHARS = 500;

/**
 * A tile's name within `width` px: whole or the longest prefix with an ellipsis, of at most
 * TILE_NAME_CHARS characters. Grow the prefix one character at a time so a long name on a narrow
 * tile takes few measures.
 * @param {string} text
 * @param {number} width
 * @param {(text: string) => number} measure
 */
function fitText(text, width, measure) {
    if (measure(text) <= width) return text;
    let prefix = "";
    let cut = null;
    let chars = 0;
    for (const ch of text) {
        if (++chars > TILE_NAME_CHARS) break;
        prefix += ch;
        const next = prefix.trimEnd() + ELLIPSIS;
        if (measure(next) > width) break;
        if (next !== ELLIPSIS) cut = next;
    }
    return cut;
}

/**
 * A number from a token, else `fallback`: a font weight (1 to 1000) or a contrast (0 or more).
 * @param {string} text
 * @param {number} fallback
 * @param {number} [max]
 */
const numberOr = (text, fallback, max = Infinity) => {
    const n = text === "" ? NaN : Number(text);
    return Number.isFinite(n) && n >= 0 && n <= max ? n : fallback;
};
/** A font weight from a token (1 to 1000), else `fallback`. */
const weightOr = (/** @type {string} */ text, /** @type {number} */ fallback) => numberOr(text, fallback, 1000) || fallback;

/**
 * A treemap's labels and tiles (see above): each tile's name, and its value below it, at its top left
 * in the ink that reads on the tile or in the host's one colour, the name in the strong weight. ECharts
 * gives a tile's label a box of the tile's size. With `tileOf` (the tiles of a first draw) each label
 * writes what fits its tile: the name cut short with ELLIPSIS (fitText), the value whole or not at all.
 * Where even a short name has no room, the value can stand alone. Without `tileOf`, ECharts cuts the
 * labels.
 * @param {any} s  the treemap's series
 * @param {(name: string) => string} v  a token's value
 * @param {number} base  the chart's font size in px
 * @param {((color: string) => string | null) | undefined} readColor
 * @param {((color: string) => unknown) | undefined} parseColor
 * @param {(((index: number, name: string) => { width: number, height: number } | null) & { metrics?: (key: string) => any }) | undefined} tileOf
 * @returns {{ label: any, data: any[] }}
 */
function treemapLabels(s, v, base, readColor, parseColor, tileOf) {
    const tileColor = (/** @type {string} */ color) => {
        const shown = readColor?.(color) ?? color;
        const rgba = parseColor?.(shown.trim());
        return Array.isArray(rgba) && rgba.length >= 3 ? hexOf(rgba.slice(0, 3)) : shown;
    };
    const [ownInk, ownFloor] = [v("--pk-chart-tile-text"), v("--pk-chart-tile-contrast")];
    // a host's one ink for all tiles, else an ink per tile
    const oneInk = Boolean(ownInk || ownFloor);
    const ink = ownInk || DEFAULT_THEME.tileText;
    const floor = numberOr(ownFloor, DEFAULT_THEME.tileContrast);
    const fontSize = pxOf(v("--pk-chart-tile-size")) ?? base;
    const padding = pxOf(v("--pk-chart-tile-padding")) ?? DEFAULT_THEME.tilePadding;
    const weight = weightOr(v("--pk-chart-tile-weight"), weightOr(v("--pk-weight-strong"), DEFAULT_THEME.strongWeight));
    const format = typeof s.label?.formatter === "function" ? s.label.formatter : null;
    const line = tileLine(fontSize);
    const style = (/** @type {number} */ fontWeight) => ({ fontSize, lineHeight: line, fontWeight });
    const rich = { name: style(weight), value: style(weightOr(v("--pk-weight-normal"), DEFAULT_THEME.normalWeight)) };
    // Give each line its style before taking out a name that did not fit.
    const words = (/** @type {(string | null)[]} */ lines, limit = lines.length) => lines
        .map((text, i) => text && styled(i ? "value" : "name", text))
        .filter(Boolean)
        .slice(0, limit)
        .join("\n");
    const label = { ...s.label, position: "insideTopLeft", padding, color: ink, rich, ...(format ? { formatter: (/** @type {any} */ p) => words(String(format(p)).split("\n")) } : {}) };
    const nameWidth = measureWith(tileOf?.metrics?.("name"), fontSize, weight >= 600 ? BOLD_WIDTH : 1);
    const valueWidth = measureWith(tileOf?.metrics?.("value"), fontSize);
    const shownInk = tileColor(ink);
    const inked = (/** @type {any} */ d) => {
        const own = d.itemStyle?.color;
        if (typeof own !== "string") return d;
        // opaque, as the ink is measured
        const color = tileColor(own);
        const itemStyle = { ...d.itemStyle, color: oneInk ? tileFill(color, shownInk, floor) : color };
        return oneInk ? { ...d, itemStyle } : { ...d, itemStyle, label: { ...d.label, color: labelColorOn(color, [ink, DEFAULT_THEME.tileTextDark]) } };
    };
    const data = (Array.isArray(s.data) ? s.data : []).map((/** @type {any} */ d, /** @type {number} */ i) => {
        const item = inked(d);
        const tile = format && tileOf?.(i, d.name);
        if (!tile || !format) return item;
        const width = tile.width - 2 * padding;
        const [first, ...rest] = String(format(d)).split("\n");
        // ECharts gives the text the tile less the padding on every side, and leaves out a line that
        // does not fit that height whole
        const lines = Math.max(0, Math.floor((tile.height - 2 * padding) / line));
        const name = fitText(first, width, nameWidth);
        const text = words([name, ...rest.filter((t) => valueWidth(t) <= width)], lines);
        if (!text) return { ...item, label: { ...item.label, show: false } };
        return { ...item, label: { ...item.label, formatter: () => text } };
    });
    return { label, data };
}

/**
 * A heatmap's numbers in the ink that reads on their cell (labelColorOn on the colour ECharts drew it
 * in): one rich style per ink, so the cells keep their data as they are.
 * @param {any} label  the series' label
 * @param {string[]} inks  the theme's text and background colours
 * @param {((color: string) => string | null) | undefined} readColor
 */
function inkedLabel(label, inks, readColor) {
    if (!inks.length || typeof label?.formatter !== "function") {
        return { ...label, color: inks[0] };
    }
    const format = label.formatter;
    const all = [...inks, ...EXTREME_INKS];
    const keyOf = (/** @type {unknown} */ fill) => `ink${all.indexOf(inkOn(fill, inks, readColor))}`;
    return {
        ...label,
        color: inks[0],
        formatter: (/** @type {any} */ p) => styled(keyOf(p.color), format(p)),
        rich: Object.fromEntries(all.map((c, i) => [`ink${i}`, { color: c }]))
    };
}

/**
 * A heatmap's colours as ECharts can mix them. ECharts works out each cell's colour from the scale's
 * ends itself, and its parser reads hex, rgb(), hsl() and some names only: any other colour (oklch(),
 * rgb() with spaces) turns the cells black. `readColor` gives a colour ECharts reads (the colour as
 * it is, or the same colour another way), or null; an end it gives none for takes DEFAULT_THEME's.
 * @param {string[]} colors  low to high
 * @param {(color: string) => string | null} readColor
 */
function heatmapColors(colors, readColor) {
    const fallback = DEFAULT_THEME.colorScale;
    return colors.map((c, i) => readColor(String(c)) ?? fallback[i === 0 ? 0 : fallback.length - 1]);
}

/** A chart narrower than this writes the reference lines' names before their values only where they fit (briefWords). */
const LINE_VALUE_MIN_WIDTH = 480;
/** On a narrow chart, the share of its width a reference line's label may take with its name. */
const LINE_WORDS_SHARE = 0.3;
/** Room (px) between the plot and a reference line's label right of it. */
const LINE_LABEL_GAP = 6;

/** The first point of a trend holds its label. */
const headOf = (/** @type {any} */ d) => (Array.isArray(d) ? d[0] : d);
/** The sample and the words as drawn, without ECharts markup. */
const lineText = (/** @type {any} */ item, words = wordsOf(item)) => `${LINE_SAMPLES[/** @type {keyof typeof LINE_SAMPLES} */ (item.lineStyle?.type)] ?? ""} ${words}`;
const wordsOf = (/** @type {any} */ item) => String(item.label.formatter()).replace(/^\{s\|[^}]*\} /, "");

/**
 * The words of reference lines' labels on a chart `width` px wide (narrower than LINE_VALUE_MIN_WIDTH),
 * by line: each its name and value where every label with its sample takes at most LINE_WORDS_SHARE of
 * the width, else each its value alone (`brief`; a trend its name). All or none, so the labels read
 * alike. Without the names the samples' dashes tell the kinds.
 * @param {any[]} items  the lines' markLine items (their first point for a trend)
 * @param {number} width
 * @param {(text: string) => number} measure
 * @returns {Map<any, string>}
 */
function briefWords(items, width, measure) {
    const named = items.every((item) => measure(lineText(item)) <= width * LINE_WORDS_SHARE);
    return new Map(items.map((item) => [item, named ? wordsOf(item) : String(item.brief ?? item.name ?? "")]));
}

/**
 * The reference lines of upright lines (horizontal bars) on a narrow chart: each label with the words
 * briefWords gives, its line's name where every label fits, else the value.
 * @param {any[]} series
 * @param {number} width
 * @param {(text: string) => number} measure
 */
function uprightWords(series, width, measure) {
    const brief = briefWords(series.flatMap((s) => (s.markLine?.data ?? []).map(headOf)), width, measure);
    return series.map((s) => (s.markLine ? { ...s, markLine: { ...s.markLine, data: s.markLine.data.map((/** @type {any} */ d) => withWords(d, /** @type {string} */ (brief.get(headOf(d))))) } } : s));
}

/** A reference line's markLine item with its label writing `words` after its sample. */
const withWords = (/** @type {any} */ d, /** @type {string} */ words) => {
    const head = headOf(d);
    const label = { ...head.label, formatter: () => lineLabelText(head.lineStyle?.type, words) };
    return Array.isArray(d) ? [{ ...head, label }, d[1]] : { ...head, label };
};

/**
 * The labels of lying reference lines (pivotkit-core's markLines): right of the plot, as wide as the
 * widest takes, and kept apart: from the highest down, a label closer than a line of text to the one
 * above moves down. `pixelOf` gives each line's real height in the chart (ECharts' convertToPixel,
 * after a first draw): the labels then sit at their lines. Without it the heights are estimated on a
 * scale at most as fine as ECharts' (it never stretches the values over less than half the axis, nor
 * the plot over less than about half the chart), so the labels end at least as far apart as
 * estimated. A chart narrower than LINE_VALUE_MIN_WIDTH writes the lines' names only where they fit
 * (briefWords), and leaves out a
 * label that would sit more than one and a half lines from its line; the tooltip has every value. A
 * trend on bars ends at the middle of the last bar: its label moves right by half a bar's band.
 * @param {any[]} series  the decorated series
 * @param {{ width: number, height: number, grid: any, fontSize: number, measure: (text: string) => number, pixelOf?: (value: number) => number }} chart
 * @returns {{ series: any[], room: number } | null}
 */
function lineLabels(series, { width, height, grid, fontSize, measure, pixelOf }) {
    /** @type {{ item: any, value: number }[]} */
    const labels = [];
    series.forEach((s) =>
        (s.markLine?.data ?? []).forEach((/** @type {any} */ d) => {
            const head = headOf(d);
            if (head.label?.show === false) return;
            const value = Array.isArray(d) ? d[1].coord[1] : d.yAxis;
            if (typeof value === "number") labels.push({ item: head, value });
        })
    );
    if (!labels.length) {
        return null;
    }
    // the widest label: its sample, a space and its words
    const brief = width < LINE_VALUE_MIN_WIDTH ? briefWords(labels.map((l) => l.item), width, measure) : null;
    const widest = Math.max(...labels.map(({ item }) => measure(lineText(item, brief?.get(item)))));
    // without the real heights: the values' span (the data, a stack's tops, 0 and the lines) on a coarse scale
    const numbers = series.flatMap((s) => (s.data ?? []).filter((/** @type {unknown} */ v) => typeof v === "number"));
    const tops = series.some((s) => s.stack) ? (series[0]?.data ?? []).map((/** @type {unknown} */ _, /** @type {number} */ i) => series.reduce((sum, s) => sum + (typeof s.data?.[i] === "number" && s.data[i] > 0 ? s.data[i] : 0), 0)) : [];
    const all = [0, ...numbers, ...tops, ...labels.map((l) => l.value)];
    const span = Math.max(...all) - Math.min(...all) || 1;
    const plot = Math.max(1, (height - margin(grid.top) - margin(grid.bottom)) * 0.5);
    const scale = plot / (2 * span);
    const yOf = (/** @type {number} */ v) => (pixelOf ? pixelOf(v) : -v * scale);
    const line = Math.ceil(fontSize * 1.3);
    // half a bar's band: the plot's width, estimated without the value axis's labels, per category
    const categories = Math.max(1, ...series.map((s) => (Array.isArray(s.data) ? s.data.length : 0)));
    const band = series.some((s) => s.type === "bar") ? Math.max(0, width - grid.left - grid.right - widest - 48) / categories / 2 : 0;
    /** @type {Map<any, number>} */
    const offsets = new Map();
    let below = -Infinity;
    // from the top down; lines at one height in the order they are drawn
    for (const l of [...labels].sort((a, b) => yOf(a.value) - yOf(b.value))) {
        const y = yOf(l.value);
        const placed = Math.max(y, below + line);
        offsets.set(l.item, placed - y);
        below = placed;
    }
    const placed = series.map((s) =>
        s.markLine
            ? {
                  ...s,
                  markLine: {
                      ...s.markLine,
                      data: s.markLine.data.map((/** @type {any} */ d) => {
                          const head = headOf(d);
                          const dy = offsets.get(head);
                          if (dy === undefined) return d;
                          const far = brief && dy > line * 1.5;
                          const label = { ...head.label, offset: [Array.isArray(d) ? band : 0, dy], ...(far ? { show: false } : {}) };
                          const item = Array.isArray(d) ? [{ ...head, label }, d[1]] : { ...head, label };
                          return brief ? withWords(item, /** @type {string} */ (brief.get(head))) : item;
                      })
                  }
              }
            : s
    );
    return { series: placed, room: Math.ceil(widest) + 2 * LINE_LABEL_GAP };
}

/**
 * The chart's animation from --pk-duration: with reduced motion (0ms) nothing moves, neither the
 * first draw, a later update (#891) nor a mark's hover or highlight (stateAnimation); otherwise the
 * first draw takes 400 ms, an update and a hover ECharts' own length.
 * @param {{ getPropertyValue(name: string): string }} style
 */
const motionOf = (style) =>
    style.getPropertyValue("--pk-duration").trim() === "0ms"
        ? { animationDuration: 0, animationDurationUpdate: 0, stateAnimation: { duration: 0 } }
        : { animationDuration: 400 };

/**
 * A pie or ring with room for its labels, merging the smallest slices when necessary.
 * @param {any} s  the series from toEChartsOption
 * @param {any} legend  its chart legend, including hidden slices
 * @param {{ width: number, height: number, fontSize: number, v: (name: string) => string, r: number, surface?: string }} how
 */
function pieMarks(s, legend, { width, height, fontSize, v, r, surface }) {
    // the pie's box: below the legend (the core's top), with room for the labels above and below
    const room = pieLabelRoom(height);
    const top = margin(s.top) + room;
    const bottom = margin(s.bottom) + room;
    // numbers inside a ring too thin for them (a low or narrow chart) would spill over its edges
    // onto the background: they are written outside, on a line to their slice, instead
    let label = s.label;
    // ECharts needs an explicit outside guide line on the first draw: an
    // undefined labelLine replaces its defaults and leaves the labels unplaced.
    let line = s.labelLine ?? { show: true };
    const box = { width: width - margin(s.right), height: height - top - bottom };
    if (label?.position === "inside" && label.show !== false && Array.isArray(s.radius)) {
        if (!ringLabelsFit(s.radius, box, typeof label.formatter === "function" ? pieLabelTexts(s) : [], fontSize)) {
            label = without(label, ["position"]);
            line = { show: true };
        }
    }
    const legendShown = Boolean(legend) && legend.show !== false;
    // no legend names the slices: where their labels outside have no room, the smallest go into
    // one slice "Other (n)" (otherSlices), on the screen, in an SVG and in print alike
    const outside = label?.show !== false && label?.position !== "inside";
    const merged = !legendShown && outside ? otherSlices({ ...s, label, labelLine: line }, box, { fontSize, color: v("--pk-chart-other") || v("--pk-muted") || undefined, hidden: legend?.selected ?? {} }) : null;
    if (merged) s = { ...s, data: merged };
    // labels outside: room beside the pie, on lines where they are long, left out where a side has no room (pieLabelFit)
    const fit = pieLabelFit({ ...s, label, labelLine: line }, box, { fontSize, legend: legendShown });
    label = fit.label ?? label;
    return { ...s, top, bottom, ...fit, labelLine: fit.labelLine ?? line, itemStyle: { ...s.itemStyle, borderColor: surface, borderWidth: 2, borderRadius: r }, label: { ...label, color: label?.position === "inside" ? undefined : v("--pk-text") || undefined } };
}

/**
 * Move a right legend below the chart, giving its room back to the pie or the grid.
 * @param {any} option  toEChartsOption()'s
 */
function bottomLegend(option) {
    return {
        ...option,
        legend: { ...without(option.legend, ["orient", "right", "top"]), bottom: 0 },
        series: (option.series || []).map((s) => (s.type === "pie" ? { ...without(s, ["right"]), bottom: margin(s.bottom) + BOTTOM_LEGEND_ROOM } : s)),
        ...(option.grid ? { grid: { ...without(option.grid, ["right"]), bottom: BOTTOM_LEGEND_ROOM + 8 } } : {})
    };
}

/** The column labels can slant. The rows show every name that has room for a line of text. */
function heatmapAxes({ xAxis, yAxis }, width, height, fontSize, frame) {
    const columns = columnLabelLayout(xAxis.data ?? [], width, fontSize);
    return {
        xAxis: { ...xAxis, axisLabel: { ...xAxis.axisLabel, ...columns } },
        yAxis: yAxis ? { ...yAxis, axisLabel: { ...yAxis.axisLabel, interval: rowLabelInterval(yAxis.data?.length ?? 0, height, fontSize, frame) } } : yAxis
    };
}

/**
 * Each combo axis has half the width for its name. A narrow chart leaves the names to the
 * legend and gives their line back to the plot on the decorated copy of the grid.
 */
function namedAxes(yAxis, width, fontSize, grid) {
    if (!Array.isArray(yAxis) || yAxis.length !== 2 || !yAxis.every((a) => a?.type === "value" && a.name)) return null;
    const narrow = width < LINE_VALUE_MIN_WIDTH;
    if (narrow && typeof grid?.top === "number") grid.top -= fontSize + 10;
    const maxWidth = Math.max(40, Math.floor((width - COMBO_AXES_ROOM) / 2) - 8);
    return yAxis.map((a) => narrow ? { ...a, name: "" } : { ...a, nameTruncate: { maxWidth, ellipsis: "…" } });
}

/** High and low points have a ring and a label outline in the background colour. */
function ringedPoints(series, surface) {
    const halo = surface ? { textBorderColor: surface, textBorderWidth: POINT_HALO } : {};
    return series.map((s) => {
        if (!s.markPoint) return s;
        const data = s.markPoint.data.map((d) => ({
            ...d,
            itemStyle: { ...d.itemStyle, ...(surface ? { borderColor: surface, borderWidth: 1.5 } : {}) },
            label: { ...d.label, ...halo, rich: Object.fromEntries(Object.entries(d.label?.rich ?? {}).map(([k, r]) => [k, { ...r, ...halo }])) }
        }));
        return { ...s, markPoint: { ...s.markPoint, data } };
    });
}

/** Each series takes its own marks, so a combo applies the same styles as a bar or line chart. */
function seriesMarks(option, { width, height, fontSize, horizontalBars, v, r, surface }, { readColor, parseColor, tileOf }, cellFrame) {
    // A tile or a heatmap cell takes three quarters of the mark radius.
    const cell = Math.round(r * 0.75 * 100) / 100;

    // A bar lights up alone, as the tooltip names it alone.
    function bar(s) {
        const corners = horizontalBars ? [0, r, r, 0] : [r, r, 0, 0];
        return { ...s, barMaxWidth: 48, itemStyle: { ...s.itemStyle, borderRadius: s.stack ? 0 : corners, borderColor: s.stack ? surface : undefined, borderWidth: s.stack ? 1 : 0 }, emphasis: { focus: "self" } };
    }

    // A line or area lights up as a whole.
    function line(s) {
        return { ...s, lineStyle: { ...s.lineStyle, width: 2 }, symbolSize: 7, smooth: Boolean(s.smooth), areaStyle: s.areaStyle ? { ...s.areaStyle, opacity: 0.18 } : undefined, emphasis: { focus: "series" } };
    }

    // The background parts the tiles. Their labels fit the tile and contrast with its fill.
    function treemap(s) {
        return { ...s, itemStyle: { ...s.itemStyle, borderColor: surface, borderRadius: cell }, ...treemapLabels(s, v, fontSize, readColor, parseColor, tileOf) };
    }

    // Only cells with room show their numbers. The tooltip has every one.
    function heatmap(s) {
        const texts = typeof s.label?.formatter === "function" ? s.data.map((/** @type {any} */ d) => s.label.formatter({ value: d })) : [];
        const fits = heatmapCellLabels(option.xAxis?.data?.length ?? 1, option.yAxis?.data?.length ?? 1, width, height, texts, fontSize, cellFrame);
        const inks = [v("--pk-text"), surface].filter((c) => typeof c === "string" && c !== "");
        return { ...s, itemStyle: { borderColor: surface, borderWidth: 2, borderRadius: cell }, label: { ...inkedLabel(s.label, inks, readColor), show: Boolean(s.label?.show) && fits } };
    }

    return ringedPoints(option.series || [], surface).map((s) => {
        if (s.type === "bar") return bar(s);
        if (s.type === "line") return line(s);
        if (s.type === "pie") return pieMarks(s, option.legend, { width, height, fontSize, v, r, surface });
        if (s.type === "treemap") return treemap(s);
        if (s.type === "heatmap") return heatmap(s);
        return s;
    });
}

/** Bars, lines and areas put group labels below their categories, or to their left on horizontal bars. */
function categoryAxes(option, { axes, series, heatmap, grid }, { width, height, fontSize, firstX, horizontalBars, rightLegend, v }, { categoryNames, axisLabels, zoom, zoomAt, timeline, touch, readColor }) {
    axes.yAxis = namedAxes(option.yAxis, width, fontSize, grid) ?? axes.yAxis;
    const along = !heatmap && series.some((s) => s.type === "bar" || s.type === "line") ? (horizontalBars ? "yAxis" : firstX?.type === "category" ? "xAxis" : null) : null;
    if (!along) return { axisEvery: 1, slider: null };

    function categoryList() {
        const list = Array.isArray(axes[along]) ? axes[along] : [axes[along]];
        // "auto" group labels need room: below it the axis writes the whole names instead
        const group = list[1]?.groups ? list[1] : null;
        if (group && group.groupsAuto && !groupLabelsFit(list[0].data?.length ?? 0, group.groupSize ?? 1, { width, height, horizontal: horizontalBars })) {
            return [{ ...list[0], data: categoryNames ?? list[0].data }];
        }
        return list;
    }

    const list = categoryList();
    const names = list[0].data ?? [];
    // the height that is neither plot nor category labels: the grid's margins and a line of group labels
    const reserved = margin(grid?.top) + margin(grid?.bottom) + (list[1]?.groups ? groupLabelLine(fontSize) : 0);
    const box = { width, height, horizontal: horizontalBars, mode: axisLabels, fontSize, reserved };

    function windowOf() {
        let layout = categoryLabelLayout(names, box);
        // a zoom slider shows a window of the categories: their labels are laid out for the window
        const shown = zoomWindow(zoom, names.length, layout.every);
        // the slider's thickness: a control's least size, a finger's on a touch screen (the tokens)
        const sliderSize = pxOf(v(touch ? "--pk-target-touch" : "--pk-target")) ?? ZOOM_SLIDER.size;
        const range = shown ? zoomRange(names.length, shown, zoomAt, timeline) : null;
        if (range) {
            // the slider takes its room from the height the labels may take
            const room = { ...box, reserved: box.reserved + (horizontalBars ? 0 : sliderSize + ZOOM_SLIDER.gap) };
            const count = range.end - range.start + 1;
            layout = categoryLabelLayout(count < names.length ? longestNames(names, count) : names, room);
        }
        return { layout, range, sliderSize };
    }

    const { layout, range, sliderSize } = windowOf();
    const longest = Math.min(layout.width, categoryLabelWidth(names, fontSize));
    const offset = groupLabelOffset({ beside: horizontalBars, slanted: Boolean(layout.rotate), longest, fontSize });

    function sliderOf(count) {
        // beyond a legend on that side; the plot gives the slider its room
        const offset = horizontalBars ? (rightLegend && typeof option.grid?.right === "number" ? option.grid.right - 4 : 4) : option.legend?.bottom === 0 ? BOTTOM_LEGEND_ROOM : 4;
        const color = (name) => (readColor ? (readColor(v(name)) ?? undefined) : v(name) || undefined);
        const slider = zoomSlider({ beside: horizontalBars, axes: count, range, offset, size: sliderSize, fontSize, colors: { line: color("--pk-border"), fill: color("--pk-accent-soft"), handle: color("--pk-accent"), text: color("--pk-muted") } });
        grid[horizontalBars ? "right" : "bottom"] += sliderSize + ZOOM_SLIDER.gap;
        return slider;
    }

    // horizontal bars: fewer ticks where the value axis's labels would run into each other
    function barTicks(beside) {
        const value = axes.xAxis;
        if (!Array.isArray(value) && value?.type === "value" && typeof value.axisLabel?.formatter === "function") {
            const plotWidth = width - grid.left - grid.right - beside;
            const splitNumber = valueAxisSplit(barExtent(series), { plotWidth, fontSize, format: value.axisLabel.formatter });
            if (splitNumber) axes.xAxis = { ...value, splitNumber };
        }
    }

    const main = { ...list[0], axisLabel: { ...list[0].axisLabel, rotate: layout.rotate, interval: layout.interval, width: layout.width, overflow: layout.overflow } };
    // a group's name is cut to the room of its smallest group, so two names never run into each other
    const slot = categorySlot(names.length, { width, height, horizontal: horizontalBars });
    const groupWidth = horizontalBars ? CATEGORY_LABEL_WIDTH : Math.max(24, Math.round(slot * (list[1]?.groupSize ?? 1)) - 8);
    const rest = list.slice(1).map((a) => (a.groups ? { ...a, offset, axisTick: { ...a.axisTick, length: offset }, axisLabel: { ...a.axisLabel, width: groupWidth, overflow: "truncate" } } : a));
    axes[along] = rest.length ? [main, ...rest] : main;
    const slider = range && grid ? sliderOf(1 + rest.length) : null;
    if (horizontalBars && grid) barTicks(rest.length ? offset + CATEGORY_LABEL_WIDTH : longest + AXIS_LABEL_MARGIN);
    return { axisEvery: layout.every, slider };
}

/** Match the legend's text and rounded markers to the report. */
function legendOf(legend, v) {
    return legend ? { ...legend, icon: "roundRect", itemWidth: 12, itemHeight: 12, textStyle: { ...legend.textStyle, color: v("--pk-text") || undefined } } : undefined;
}

/** A heatmap reserves room for the margins and its column names before measuring the cells. */
function cellFrameOf(option, width, fontSize) {
    if (!(option.series || []).some((s) => s.type === "heatmap")) return undefined;
    return heatmapFrame({ top: option.grid?.top, bottom: option.grid?.bottom, names: option.xAxis?.data ?? [], width, fontSize });
}

/**
 * Mark styles on top of the core's option: rounded bar ends, 2 px lines, tooltips in the theme, built
 * as DOM nodes (chart-tooltip.js) so a strict Content-Security-Policy allows them.
 * @param {any} option  toEChartsOption()'s
 * @param {{ getPropertyValue(name: string): string }} style  the --pk-* tokens: a report's computed
 *   style, or a map of tokens wrapped (pivotkit-report)
 * @param {{ height?: number, width?: number, categoryNames?: string[], axisLabels?: string,
 *   tooltipFormatter?: (context: { valueFormatter?: (v: unknown) => string, shareFormatter?: (v: number) => string, xNames?: string[], yNames?: string[], categoryNames?: string[] }) => unknown,
 *   readColor?: (color: string) => string | null, parseColor?: (color: string) => unknown, zoom?: string, zoomAt?: { start: number, end: number }, timeline?: boolean, touch?: boolean,
 *   metrics?: { getTextRect: (text: string) => { width: number } }, barModel?: { getSeriesByIndex: (index: number) => any }, pixelOf?: (value: number) => number, tileOf?: (index: number, name: string) => { width: number, height: number } | null }} [size]
 *   height and width: the chart's size in px (the room around a pie, a heatmap's column names, the
 *   category axis); categoryNames: the categories' whole names (the tooltip's title when the axis
 *   writes them shorter); axisLabels: the view's chart.axisLabels; tooltipFormatter: builds the
 *   tooltip's formatter (pivotkit-react's DOM tooltip), left out for a chart without one (an SVG);
 *   readColor: a heatmap colour as one ECharts can mix, or null (see heatmapColors); parseColor:
 *   ECharts' colour parser (color.parse), so a treemap's tile in any colour ECharts reads (a name,
 *   hsl()) is measured against its text (treemapLabels); zoom: the view's
 *   chart.zoom, for a chart on a screen (chart-zoom.js); without it every category is drawn; zoomAt:
 *   the slider's window from before; timeline: the categories run along a time line (the first window
 *   shows the latest); touch: a finger points (the slider takes --pk-target-touch); metrics:
 *   the model of the chart font for reference lines and high and low points (textWidth without it); pixelOf: a value's
 *   height in the drawn chart (ECharts' convertToPixel after a first draw), so the labels of the
 *   reference lines sit at their lines (lineLabels); tileOf: a treemap's tile in the drawn chart by
 *   its item (drawnTiles), so each label writes what fits its tile (treemapLabels). barModel is the
 *   ECharts model after the first draw, for the width and position of grouped bars.
 * @returns {any}  the option; `axisEvery` (not ECharts') is n when the category axis writes every n-th label
 */
export function decorateOption(option, style, { height = 480, width = 800, categoryNames, axisLabels, tooltipFormatter, readColor, parseColor, zoom, zoomAt, timeline = false, touch = false, metrics, pixelOf, tileOf, barModel } = {}) {
    const v = (name) => style.getPropertyValue(name).trim();
    // the size the core wrote the texts at (the theme's textSize, --pk-chart-text-size): the layout
    // below measures with it
    const fontSize = typeof option.textStyle?.fontSize === "number" ? option.textStyle.fontSize : DEFAULT_THEME.textSize;
    // a legend on the right of a narrow chart goes to the bottom (RIGHT_LEGEND_MIN_WIDTH): the room the
    // core keeps for it on the right is given back, the room of a bottom legend taken
    const rightLegend = option.legend?.orient === "vertical" && typeof option.legend.right === "number";
    if (rightLegend && width < RIGHT_LEGEND_MIN_WIDTH) option = bottomLegend(option);
    // without the stylesheet the tokens are empty and ECharts keeps its own colours
    const surface = v("--pk-surface") || undefined;
    // The marks take a radius in px. The tooltip is a DOM node and takes --pk-radius-card as CSS.
    const r = pxOf(v("--pk-radius-chart")) ?? DEFAULT_THEME.markRadius;
    const firstX = headOf(option.xAxis);
    const firstY = headOf(option.yAxis);

    /** Keep the full names for the tooltip even when the axis labels are shortened. */
    function tooltipOf() {
        return {
            ...option.tooltip,
            backgroundColor: v("--pk-surface-raised") || surface,
            borderColor: v("--pk-border") || undefined,
            textStyle: { color: v("--pk-text") || undefined, fontFamily: style.getPropertyValue("font-family") || undefined, fontSize },
            extraCssText: `box-shadow: ${v("--pk-shadow") || "none"}; border-radius: ${v("--pk-radius-card") || `${DEFAULT_THEME.cardRadius}px`};`,
            ...(tooltipFormatter ? { formatter: tooltipFormatter({ valueFormatter: option.tooltip?.valueFormatter, shareFormatter: option.tooltip?.shareFormatter, xNames: firstX?.data, yNames: firstY?.data, categoryNames }) } : {})
        };
    }

    const tooltip = tooltipOf();
    const cellFrame = cellFrameOf(option, width, fontSize);
    const horizontalBars = firstY?.type === "category";

    /** Lay out reference lines before the high and low points, which need the remaining plot width. */
    function plotLayout(series) {
        const grid = option.grid ? { left: 12, right: 24, bottom: option.visualMap ? HEATMAP_GRID_BOTTOM : 12, containLabel: true, ...option.grid } : undefined;
        // the values past the end of horizontal bars keep their room on the right (valueLabelRoom)
        if (grid) grid.right += valueLabelRoom(series, fontSize);
        // The sample and the words of a reference line share the chart font, as do the high and low points.
        const measure = measureWith(metrics, fontSize);
        // the labels of lying reference lines: right of the plot, kept apart, with room
        const lines = grid && firstY?.type === "value" ? lineLabels(series, { width, height, grid, fontSize, measure, pixelOf }) : null;
        // upright lines (horizontal bars) have a row each above the plot; a narrow chart writes their names where they fit
        if (grid && !lines && width < LINE_VALUE_MIN_WIDTH) series = uprightWords(series, width, measure);
        if (lines) {
            grid.right += lines.room;
            series = lines.series;
        }
        // the labels of the high and low points: inside the plot (the value axis reaches past them) and apart
        const valueKey = horizontalBars ? "xAxis" : "yAxis";
        const valueAxis = horizontalBars ? firstX : firstY;
        const points = grid ? pointLabels(series, { width, height, grid, fontSize, measure, horizontal: horizontalBars, axis: valueAxis, pixelOf, barModel, legend: option.legend }) : null;
        const heatmap = cellFrame && option.xAxis?.axisLabel;
        const axes = heatmap ? heatmapAxes(option, width, height, fontSize, cellFrame) : { xAxis: option.xAxis, yAxis: option.yAxis };
        if (points) {
            series = points.series;
            axes[valueKey] = { ...valueAxis, ...(points.dataMin !== undefined ? { dataMin: points.dataMin } : {}), ...(points.dataMax !== undefined ? { dataMax: points.dataMax } : {}) };
        }
        return { series, axes, heatmap, grid };
    }

    const frame = { width, height, fontSize, firstX, horizontalBars, rightLegend, v, r, surface };
    const marks = seriesMarks(option, frame, { readColor, parseColor, tileOf }, cellFrame);
    const legend = legendOf(option.legend, v);
    const plot = plotLayout(marks);
    const { series, axes, grid } = plot;
    // a long title ends in "…" within the chart's width (the PNG is drawn from the same option)
    const title = option.title ? { title: { ...option.title, textStyle: { ...option.title.textStyle, width: Math.max(40, width - 32), overflow: "truncate" } } } : {};
    const { axisEvery, slider } = categoryAxes(option, plot, frame, { categoryNames, axisLabels, zoom, zoomAt, timeline, touch, readColor });
    const visualMap = readColor && Array.isArray(option.visualMap?.inRange?.color) ? { visualMap: { ...option.visualMap, inRange: { ...option.visualMap.inRange, color: heatmapColors(option.visualMap.inRange.color, readColor) } } } : {};
    return { ...option, ...title, ...visualMap, tooltip, series, ...(axes.xAxis ? { xAxis: axes.xAxis } : {}), ...(axes.yAxis ? { yAxis: axes.yAxis } : {}), ...(legend ? { legend } : {}), ...(grid ? { grid } : {}), ...(slider ? { dataZoom: [slider] } : {}), ...motionOf(style), axisEvery };
}
