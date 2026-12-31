/*
 * The entries Chart settings lists: the names in the legend of the chart drawn, and the colour each
 * one is drawn with.
 */

import { textKey } from "pivotkit-core";
import { ITEM_TYPES } from "./chart-types.js";

/**
 * The legend's entries of the chart drawn, each with its name in a view: a pie's and a donut's
 * slices, the series of bars, lines and areas; a heatmap has none.
 * @param {string} drawn  the picker entry drawn
 * @param {{ categories: string[], storedCategories: string[], series: Array<{ name: string, storedName: string }> } | null | undefined} series  toSeries'
 * @returns {{ name: string, stored: string }[]}
 */
export function legendEntries(drawn, series) {
    if (!series || drawn === "heatmap") {
        return [];
    }
    const entries = ITEM_TYPES.includes(drawn) ? series.categories.map((name, i) => ({ name, stored: series.storedCategories[i] })) : series.series.map((s) => ({ name: s.name, stored: s.storedName }));
    return [...new Map(entries.map((entry) => [textKey(entry.name), entry])).values()];
}

/**
 * The colour each series, slice or treemap tile is drawn with, by name, from the chart's ECharts
 * option: its own colour where it has one (a fixed one, chart.colors or the host's colorMap; a tile's
 * as pivotkit-core darkened it for a host's one text colour), else the palette's of its place, as ECharts gives it.
 * @param {any} instance  the chart's ECharts instance
 * @returns {Map<string, string>} by the name's textKey
 */
export function colorsDrawn(instance) {
    const out = new Map();
    const option = instance.getOption?.();
    const palette = Array.isArray(option?.color) ? option.color : [];
    const of = (/** @type {any} */ item, /** @type {number} */ i) => item?.itemStyle?.color ?? palette[i % Math.max(1, palette.length)];
    for (const [i, s] of (option?.series ?? []).entries()) {
        if (s.type === "pie" || s.type === "treemap") {
            (s.data ?? []).forEach((/** @type {any} */ d, /** @type {number} */ j) => out.set(textKey(String(d.name)), of(d, j)));
        } else {
            out.set(textKey(String(s.name)), of(s, i));
        }
    }
    return out;
}
