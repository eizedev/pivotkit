/*
 * The names a view or a host stores for the chart (chart.hidden, chart.colors, colorMap) and the
 * names the chart shows. They differ in number items alone: a view stores "1.5" whatever the language,
 * and a German chart shows "1,5" (#1481). Every other part of a stored name is the text shown and
 * follows the language: a date, a yes/no, a blank, a number range, "Sum of Units". So a stored name is
 * no key that holds in every language. toSeries() gives both.
 */

import { textKey } from "./text-key.js";
import { SLICE_CHART_TYPES } from "./view.js";

/**
 * @typedef {{ series: { name: string, storedName?: string }[], categories: string[], storedCategories?: string[] }} NamedSeries  toSeries()'s
 */

/**
 * The entries a chart names, shown and stored: a pie's, a donut's and a treemap's categories, else
 * the series.
 * @param {{ type?: string }} chart
 * @param {NamedSeries} s
 */
const entriesOf = (chart, s) => (chart.type === "treemap" || SLICE_CHART_TYPES.includes(chart.type ?? "") ? s.categories.map((name, i) => ({ name, stored: s.storedCategories?.[i] ?? name })) : s.series.map((x) => ({ name: x.name, stored: x.storedName ?? x.name })));

/**
 * The name shown for each stored name, itself when the chart has no entry of it.
 * @param {{ type?: string }} chart
 * @param {NamedSeries} s
 * @param {(name: string) => string} [fold]  what two names have in common that match, default all of it
 * @returns {(stored: string) => string}
 */
function shownNames(chart, s, fold = (n) => n) {
    /** @type {Map<string, string> | undefined} made for the first name asked for: most charts store none */
    let shown;
    return (stored) => {
        shown ??= new Map(entriesOf(chart, s).map((e) => [textKey(fold(e.stored)), e.name]));
        return shown.get(textKey(fold(stored))) ?? stored;
    };
}

/** Colours find their names without regard to case (chart-colors.js). */
export const shownColorNames = (/** @type {{ type?: string }} */ chart, /** @type {NamedSeries} */ s) => shownNames(chart, s, (n) => n.toLowerCase());

/**
 * A chart's settings with its stored names (`hidden`, `colors`) as the chart shows them, for a front
 * end that compares them with the series and categories of toSeries().
 * @template {{ type?: string, hidden?: unknown, colors?: unknown }} T
 * @param {T} chart  a view's chart
 * @param {NamedSeries} series
 * @returns {T}
 */
export function withShownNames(chart, series) {
    const colorName = shownColorNames(chart, series);
    return {
        ...chart,
        ...(Array.isArray(chart.hidden) ? { hidden: chart.hidden.map(shownNames(chart, series)) } : {}),
        ...(Array.isArray(chart.colors) ? { colors: chart.colors.map((c) => ({ ...c, name: colorName(c.name) })) } : {})
    };
}

/**
 * Whether the chart hides an entry, asked by the name it shows.
 * @param {unknown} hidden  chart.hidden with the shown names (withShownNames)
 * @returns {(name: string) => boolean}
 */
export function hiddenTest(hidden) {
    const names = new Set((Array.isArray(hidden) ? hidden : []).map(textKey));
    return (name) => names.size > 0 && names.has(textKey(name));
}

/**
 * The name a view stores for an entry the chart shows, for a front end that writes a click on the
 * legend into the view.
 * @param {{ type?: string }} chart  what is drawn
 * @param {NamedSeries} series
 * @param {string} name  as shown
 */
export const storedName = (chart, series, name) => entriesOf(chart, series).find((e) => e.name === name)?.stored ?? name;
