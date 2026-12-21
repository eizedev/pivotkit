/*
 * The names a view or a host stores for the chart (chart.hidden, chart.colors, colorMap) and the
 * names the chart shows. A number item was once written with a dot in every language, so a stored
 * "1.5" still names the item a German chart shows as "1,5" (#1481).
 */

/**
 * The name shown for each stored name: itself when the chart shows it, else the name that reads so
 * with a dot, else itself.
 * @param {readonly string[]} names  the names shown
 * @returns {(stored: string) => string}
 */
export function shownNames(names) {
    const shown = new Set(names);
    const byPlain = new Map(names.map((n) => [String(n).replace(/(\d),(?=\d)/g, "$1."), n]));
    return (stored) => (shown.has(stored) ? stored : (byPlain.get(stored) ?? stored));
}

/**
 * A chart's settings with its stored names (`hidden`, `colors`) as the chart shows them, for a front
 * end that compares them with the series and categories of toSeries().
 * @template {{ hidden?: unknown, colors?: unknown }} T
 * @param {T} chart  a view's chart
 * @param {{ series: { name: string }[], categories: string[] }} series  toSeries()'s
 * @returns {T}
 */
export function withShownNames(chart, series) {
    const shown = shownNames(chartNames(series));
    return {
        ...chart,
        ...(Array.isArray(chart.hidden) ? { hidden: chart.hidden.map(shown) } : {}),
        ...(Array.isArray(chart.colors) ? { colors: chart.colors.map((c) => ({ ...c, name: shown(c.name) })) } : {})
    };
}

/** Every name a chart can show: its series' and its categories'. */
export const chartNames = (/** @type {{ series: { name: string }[], categories: string[] }} */ s) => [...s.series.map((x) => x.name), ...s.categories];
