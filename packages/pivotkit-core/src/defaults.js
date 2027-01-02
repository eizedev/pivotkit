/*
 * Default colours and shapes the host can replace: toXlsx(grid, { theme }) and
 * toEChartsOption(result, { theme }), chartThemeFrom() reads them from a report's --pk-* tokens. They
 * are pivotkit-react's light theme (pivotkit-report's test/tokens.test.js keeps them in step with
 * styles.css): the colour scale its --pk-heat-low and --pk-heat-high, light for low and strong for
 * high, so it says "more", not "good" or "bad" (Excel's red, yellow, green reads the wrong way round
 * for a temperature or a cost); the data bars its --pk-heat-high; the sizes its --pk-chart-title-size,
 * --pk-chart-text-size, --pk-radius-chart, --pk-radius-card and --pk-chart-tile-padding at the least
 * font size, 14 px. A treemap's text and contrast stand in where a host sets only one of
 * --pk-chart-tile-text and --pk-chart-tile-contrast.
 */

import { SCALES } from "./scales.js";

export const DEFAULT_THEME = Object.freeze({
    /** colour scale when a view names none: low, high (two or three colours, low to high) */
    colorScale: Object.freeze(["#e6eff8", "#1771be"]),
    /** data bar colour when a view names none */
    dataBar: "#1771be",
    /** font weight of a chart's title and group labels, and of a treemap tile's name */
    strongWeight: 600,
    /** font weight of plain text in a chart: a treemap tile's value */
    normalWeight: 400,
    /** light text on a treemap's tiles, and the text of all tiles where a host sets the contrast alone */
    tileText: "#ffffff",
    /** dark text on a treemap's tiles: darker than --pk-text, which is below 4.5:1 on some series colours */
    tileTextDark: "#1a1d23",
    /** contrast (WCAG 2) a host's text on a treemap's tiles keeps: a tile too light for it is darkened that far */
    tileContrast: 4.6,
    /** room around the text on a treemap's tiles, px */
    tilePadding: 8,
    /** font size of a chart's title, px */
    titleSize: 16,
    /** font size of a chart's other text (axes, legend, labels), px: the 14 px minimum */
    textSize: 14,
    /** corner radius of a chart's bars and pie slices, px (a heatmap's cells three quarters of it) */
    markRadius: 4,
    /** corner radius of a chart's tooltip, px */
    cardRadius: 8,
    /** inner and outer radius of a pie: a whole circle */
    pieRadius: Object.freeze(["0%", "70%"]),
    /** inner and outer radius of a donut: a ring */
    donutRadius: Object.freeze(["42%", "70%"])
});

/**
 * A chart's axis line by the default --pk-border of each theme, light and dark: a little stronger than
 * the table's lines. A border of the host's own is not in here and draws the axis too (chartThemeFrom).
 */
export const DEFAULT_AXES = Object.freeze({ "#e0e0e0": "#c4c4c4", "#3a3a3a": "#535353" });

/**
 * Black and white: the inks text on a coloured fill falls back to where neither of the theme's reaches
 * 4.5:1 on it (labelColorOn). No theme sets them: one of the two always reaches 4.58:1 on an opaque colour.
 */
export const EXTREME_INKS = Object.freeze(/** @type {const} */ (["#000000", "#ffffff"]));

/**
 * The margins (px) of a chart's grid that pivotkit-core sets: above the plot (before the title's and
 * the legend's room), and below a heatmap's cells for its colour scale. Internal: toEChartsOption and
 * the label layout (chart-measure.js) share them. Plain numbers, so a bundler writes them in place and
 * a report's first load does not grow.
 */
export const GRID_TOP = 16;
export const HEATMAP_GRID_BOTTOM = 64;

/**
 * A theme's size from a token, as a number of px: "16px" or "16" (a token resolved by the report, or a
 * host's own), else null (empty, a keyword, or a length the caller cannot resolve without a page: em,
 * calc()). For chartThemeFrom and decorateOption; here, next to the defaults, so the chart's module
 * shares no larger module with the main entry (a shared module is a chunk of its own in a bundle).
 * @param {string} text
 * @returns {number | null}
 */
export function pxOf(text) {
    const m = /^(\d*\.?\d+)(px)?$/.exec(String(text ?? "").trim());
    return m ? Number(m[1]) : null;
}

/** The built-in colour scales by name, as a view's `conditional.colors`: their light tones, low to high. */
export const COLOR_SCALES = Object.freeze(/** @type {Record<keyof typeof SCALES, readonly string[]>} */ (Object.fromEntries(Object.entries(SCALES).map(([name, scale]) => [name, scale.light]))));

/** How much of a scale's colour a cell takes over the surface, in %: on a light one and on a dark screen, where the text is light and needs a darker cell. */
export const SCALE_MIX = Object.freeze({ light: 48, dark: 30 });

/** What a workbook's cells have behind a scale's colour. */
export const PAPER = "#ffffff";
