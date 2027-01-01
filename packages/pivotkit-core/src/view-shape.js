// The names and choices a view accepts. The required keys come from the defaults in emptyView().
import { WEEK_START } from "./filters.js";

export const VIEW_VERSION = 2;

/**
 * The chart types. "auto" (the default, also when a view has no `chart.type`) leaves the choice to
 * the data: lines when a date is on Rows, else bars (autoChartType in chart.js); any other type is
 * one the user chose. "combo" draws the first value as bars and every other value as a line on an
 * axis of its own; "treemap" draws one tile per category, its area its total.
 */
export const CHART_TYPES = Object.freeze(["auto", "bar", "line", "area", "pie", "donut", "heatmap", "combo", "treemap"]);
/** The chart types drawn as slices of a circle: a pie, and a donut (a ring). */
export const SLICE_CHART_TYPES = Object.freeze(["pie", "donut"]);
// "both": the table and the chart side by side (#51); a report too narrow for both shows the table
export const DISPLAY_MODES = Object.freeze(["table", "chart", "both"]);
export const CONDITIONAL_TYPES = Object.freeze(["colorScale", "dataBar"]);
/**
 * What a chart writes next to its marks: "auto" as its type draws them (a pie its names, a heatmap
 * its numbers, the others nothing), "off", "value", and for a pie "percent" (its share) or "both".
 */
export const CHART_VALUE_LABELS = Object.freeze(["auto", "off", "value", "percent", "both"]);
/**
 * Where a pie or a donut writes its value labels: "outside" next to each slice with its name and a
 * line, "inside" on the slice (the value or share only; the legend names the slices).
 */
export const CHART_LABEL_POSITIONS = Object.freeze(["outside", "inside"]);
/** Where the legend goes: "auto" above the chart when it has more than one series (a pie always). */
export const CHART_LEGENDS = Object.freeze(["auto", "bottom", "right", "off"]);
/**
 * The category axis of bars, lines and areas: "auto" every label when they fit, slanted when needed,
 * else every n-th; "all" every label, slanted; "nth" every n-th label, straight.
 */
export const CHART_AXIS_LABELS = Object.freeze(["auto", "all", "nth"]);
/**
 * With two or more row fields, the outer one's items as group labels under the axis: "auto" while
 * the chart has room for them (the UI measures it; the core draws them), "on" always, "off" never.
 */
export const CHART_GROUP_LABELS = Object.freeze(["auto", "on", "off"]);
/**
 * What the tooltip of bars, lines and areas covers: "auto" the element under the pointer (a bar, a
 * stacked segment with its stack's total, a line point), every series between elements (between
 * stacked bars the total only); "axis" every series at the pointer's category, wherever it is. Pie,
 * donut and heatmap always show the slice or cell under the pointer.
 */
export const CHART_TOOLTIPS = Object.freeze(["auto", "axis"]);
/**
 * The zoom slider under the category axis of bars, lines and areas: "auto" while the axis cannot write
 * every label (the UI measures it), "on" always, "off" never. A file (SVG, HTML report) draws every category.
 */
export const CHART_ZOOMS = Object.freeze(["auto", "on", "off"]);

/** A colour of a conditional format: #rgb or #rrggbb. */
export const COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
/** A colour a view or a theme may hold: a string of COLOR's form; RegExp.test would read ["#fff"] as "#fff". */
export const isColor = (/** @type {unknown} */ c) => typeof c === "string" && COLOR.test(c);
/** The colours a colour scale names at most: low, middle and high. */
export const COLOR_SCALE_MAX = 3;
/** The axes a "show values as" and the collapsed groups name. */
export const AXES = Object.freeze(["rows", "cols"]);
/** The orders of a sort. */
export const SORT_ORDERS = Object.freeze(["asc", "desc"]);
/** What a sort goes by: the items' labels, a value, an order of its own. */
export const SORT_BY = Object.freeze(["label", "value", "custom"]);

/**
 * A view with nothing placed: the start of a new report.
 * @returns {import("./view.js").View}
 */
export function emptyView() {
    return {
        version: VIEW_VERSION,
        rows: [],
        cols: [],
        values: [],
        filters: [],
        derived: [],
        sort: [],
        totals: { grandTotalRow: true, grandTotalColumn: true, rowSubtotals: true, colSubtotals: false },
        collapsed: { rows: [], cols: [] },
        display: "table",
        chart: { type: "auto", stacked: false, horizontal: false, valueLabels: "auto", legend: "auto", title: null, smooth: false, axisLabels: "auto", groupLabels: "auto", labelPosition: "outside", tooltip: "auto", zoom: "auto", stackPercent: false, hidden: [], referenceLines: { average: false, trend: false, target: null, extremes: false }, colors: [], tooltipShare: false },
        formatting: { locale: null, timeZone: null, weekStart: WEEK_START }
    };
}

/** Top-level keys a normalized view has only when they are set (fieldLabels, #158). */
export const OPTIONAL_KEYS = Object.freeze(["fieldLabels"]);

/**
 * The keys each part of a view knows; normalize() reports any other key inside a part as a warning
 * (`unknownKey`), the keys of a filter come from its type's entry in FILTERS.
 */
export const VIEW_KEYS = Object.freeze({
    // fieldLabels: optional, not in emptyView, so a view without names reads as before in a reader that predates the key
    view: Object.freeze([...Object.keys(emptyView()), ...OPTIONAL_KEYS]),
    derived: Object.freeze(["name", "field", "by", "size", "origin"]),
    value: Object.freeze(["field", "agg", "format", "label", "showAs", "conditional"]),
    valueRef: Object.freeze(["field", "agg"]),
    color: Object.freeze(["name", "color"]),
    showAs: Object.freeze(["type", "axis"]),
    conditional: Object.freeze({ colorScale: Object.freeze(["type", "colors", "midpoint"]), dataBar: Object.freeze(["type", "color"]) }),
    sort: Object.freeze(["field", "by", "order", "items", "value", "column"]),
    totals: Object.freeze(Object.keys(emptyView().totals)),
    collapsed: AXES,
    chart: Object.freeze(Object.keys(emptyView().chart)),
    referenceLines: Object.freeze(Object.keys(emptyView().chart.referenceLines)),
    formatting: Object.freeze(Object.keys(emptyView().formatting))
});
