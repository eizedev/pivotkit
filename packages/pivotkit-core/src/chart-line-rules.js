/*
 * Which reference lines a chart can draw for a view. A file of its own, so a report's first load does
 * not hold it: only a drawn chart and the chart's menu ask (pivotkit-element's build).
 */

import { stacksToPercent, valueAddsUp } from "./chart-plan.js";
import { autoChartType } from "./chart-series.js";

/**
 * Whether a view's categories are points in time in their own order: every row field a date or a
 * grouping of one along the time line (what makes autoChartType draw lines), none sorted by a value
 * or by hand. A custom sort without items is the field's own order (#1410), which is time.
 * @param {{ rows: string[], derived: any[], sort: any[] }} view  a normalized view
 * @param {import("./encode.js").Encoded} encoded
 */
function timeLine(view, encoded) {
    const key = (name) => String(name).toLowerCase();
    const ordered = (name) => !view.sort.some((s) => key(s.field) === key(name) && (s.by === "value" || Boolean(s.items)));
    return view.rows.length > 0 && view.rows.every((name) => autoChartType(/** @type {any} */ ({ ...view, rows: [name] }), encoded) === "line" && ordered(name));
}

/**
 * Which reference lines (chart.referenceLines) a chart can draw for a view, by the view alone: the one
 * rule for the chart, its menu and its file. pivotkit-core/chart's referenceLineChecks adds what
 * depends on the numbers, and says why a line is off.
 * - Pie, donut and heatmap have no value axis: no lines.
 * - Bars, lines and areas side by side: an average and a trend per series, over its plotted points.
 * - Stacked: the lines of the stack's total, the sum of its drawn parts, only when every value adds
 *   up (valueAddsUp). A stack of averages has a height that means nothing: no line at all. Nor has a
 *   stack to 100 % (chart.stackPercent: stacked bars, and areas, which it stacks).
 * - A trend only where the categories are points in time in their own order: every row field a date
 *   or a grouping along the time line, none sorted by a value or by hand.
 * - The high and low points (extremes) where an average is drawn: per series, or of a stack's total.
 * A setting that is off here stays in the view: it draws again when the chart can.
 * @param {{ rows: string[], derived: any[], sort: any[], values: any[] }} view  a normalized view
 * @param {{ type: string, stacked?: boolean, stackPercent?: boolean }} chart  what is drawn: chartPlan's chart, never "auto"
 * @param {import("./encode.js").Encoded} encoded
 * @returns {{ average: boolean, trend: boolean, target: boolean, extremes: boolean }}
 */
export function referenceLineRules(view, chart, encoded) {
    // a stack to 100 %: every stack the same height, no line
    const counted = (chart.type === "bar" || chart.type === "line" || chart.type === "area") && !stacksToPercent(chart) && !(chart.stacked && !view.values.every(valueAddsUp));
    return { average: counted, trend: counted && timeLine(view, encoded), target: counted, extremes: counted };
}
