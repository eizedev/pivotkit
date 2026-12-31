/*
 * A plain Apache ECharts option for bar, stacked bar, line, area, pie, donut and heatmap, from a pivot
 * and its chart data (chart-series.js). The core does not import ECharts; the UI passes the option to
 * its own ECharts instance. Only a drawn chart needs this module: pivotkit-react loads it with ECharts.
 */

import { colorLookup } from "./chart-colors.js";
import { extremePoints, referenceLines } from "./chart-lines.js";
import { lineLabelText } from "./chart-measure.js";
import { autoChartType, toSeries } from "./chart-series.js";
import { hiddenTest, shownColorNames, withShownNames } from "./chart-names.js";
import { legendSelected, percentShares, stacksToPercent } from "./chart-stack.js";
import { DEFAULT_THEME, GRID_TOP, HEATMAP_GRID_BOTTOM } from "./defaults.js";
import { expect } from "./errors.js";
import { formatterFor } from "./format.js";
import { valueNames } from "./grid.js";
import { DEFAULT_LABELS } from "./labels.js";
import { isPivotResult } from "./pivot.js";
import { resolveLocale, optionsOf } from "./util.js";
import { CHART_VALUE_LABELS, SLICE_CHART_TYPES } from "./view.js";

/**
 * @typedef {object} ChartTheme
 * @property {string[]} [colors]          series palette
 * @property {string} [textColor]
 * @property {string} [axisColor]         axis lines and ticks
 * @property {string} [gridColor]         split lines
 * @property {string} [backgroundColor]   default transparent
 * @property {string} [fontFamily]
 * @property {number} [strongWeight]    font weight of the title and the group labels, default 600
 * @property {number} [titleSize]       font size of the title in px, default 16
 * @property {number} [textSize]        font size of every other text (axes, legend, labels) in px, default 14
 * @property {string[]} [colorScale]     a colour scale whose view names none (low, an optional middle, high), for toXlsx
 * @property {string} [dataBar]          data bars whose view names no colour, for toXlsx
 * @property {[string, string]} [heatmapColors]  low and high end of the heatmap scale
 * @property {[string, string]} [pieRadius]       inner and outer radius of a pie, default a circle (0%, 70%)
 * @property {[string, string]} [donutRadius]     inner and outer radius of a donut, default a ring (42%, 70%)
 * @property {string} [referenceColor]  reference lines of no series (a target, a stack's total), default textColor
 */

/** Room (px) the title takes above the chart: its line and 16 px below it (32 px at 16 px). */
const roomOfTitle = (titleSize) => titleSize + 16;

/** Width in px of the scrolling column beside the chart. */
const RIGHT_LEGEND_ROOM = 160;

/**
 * Where the legend of a chart goes and the room it takes, from `chart.legend`: "auto" above the
 * chart when `auto` (more than one series, a pie), "bottom", "right" (a scrolling column), "off".
 * @param {string | undefined} setting
 * @param {boolean} auto
 * @param {number} top  the room above the legend (the title)
 * @param {{ fontSize: number }} textStyle
 * @returns {{ legend: object | null, room: { top: number, bottom: number, right: number } }}
 */
function legendOf(setting, auto, top, textStyle) {
    const room = { top: 0, bottom: 0, right: 0 };
    const where = setting === "bottom" || setting === "right" || setting === "off" ? setting : auto ? "top" : "off";
    if (where === "off") {
        return { legend: null, room };
    }
    // A column on the right, one line at the top or bottom (at least what a 14 px line takes).
    if (where === "right") {
        room.right = RIGHT_LEGEND_ROOM;
        return { legend: { type: "scroll", orient: "vertical", right: 0, top: top + 8, bottom: 8, textStyle }, room };
    }
    if (where === "bottom") {
        room.bottom = Math.max(32, textStyle.fontSize + 18);
        return { legend: { type: "scroll", bottom: 0, textStyle }, room };
    }
    room.top = Math.max(24, textStyle.fontSize + 10);
    return { legend: { type: "scroll", top, textStyle }, room };
}

/**
 * Room (px) between the category axis and the group labels under it (or left of it), before the
 * layout of the UI: a line of category labels `textSize` px high and the room around it (as
 * decorateOption's straight labels).
 */
const groupAxisOffset = (textSize) => textSize + 12;

/**
 * The group labels of a category axis with two or more row fields (`chart.groupLabels` "auto" or
 * "on"; a UI hides "auto" ones where the chart has no room for them):
 * a second category axis with the same categories, which writes the outer field's item once per group,
 * at its middle, and draws a separator between two groups; the main axis then names each category by
 * its inner levels. null when there is nothing to group (one row field, or every category alone).
 * @param {ReturnType<typeof toSeries>} s
 * @param {number} rowFields
 * @param {Partial<import("./view.js").ChartSpec>} chart
 * @param {{ separator: string, axisLine: { lineStyle?: object }, theme: ChartTheme }} style
 */
function groupAxisOf(s, rowFields, chart, { separator, axisLine, theme }) {
    const levels = s.categoryLevels ?? [];
    if (chart.groupLabels === "off" || rowFields < 2 || !levels.some((l) => l.length >= 2)) {
        return null;
    }
    const fontSize = theme.textSize ?? DEFAULT_THEME.textSize;
    const offset = groupAxisOffset(fontSize);
    const outer = levels.map((l) => l[0] ?? "");
    // a collapsed group is one category: its own name on both axes
    const leaves = levels.map((l, i) => (l.length > 1 ? l.slice(1).join(separator) : s.categories[i]));
    const starts = outer.map((g, i) => i === 0 || g !== outer[i - 1]);
    const middles = new Set();
    let from = 0;
    let smallest = outer.length;
    for (let i = 1; i <= outer.length; i++) {
        if (i === outer.length || starts[i]) {
            middles.add(Math.floor((from + i - 1) / 2));
            smallest = Math.min(smallest, i - from);
            from = i;
        }
    }
    return {
        leaves,
        axis: {
            type: "category",
            data: outer,
            position: chart.horizontal ? "left" : "bottom",
            offset,
            axisLine: { show: false },
            // the separators: from this axis to the main one, at the first category of each group
            axisTick: { show: true, inside: true, length: offset, interval: (i) => i > 0 && starts[i] === true, lineStyle: axisLine.lineStyle },
            axisLabel: { color: theme.textColor, fontSize, fontWeight: theme.strongWeight ?? DEFAULT_THEME.strongWeight, interval: (i) => middles.has(i) },
            axisPointer: { show: false },
            splitLine: { show: false },
            groups: true,
            // "auto": a UI may leave the group labels out where the chart is too small for them
            groupsAuto: chart.groupLabels !== "on",
            // the fewest categories of a group: a UI cuts the group labels to that many bands
            groupSize: smallest
        }
    };
}

/**
 * Short labels for a value axis, in the value's own format for percentages.
 * @param {string | undefined} format
 * @param {string} locale
 */
function compactFormatter(format, locale) {
    return formatterFor(/^percent/.test(format) ? format : "compact", locale);
}

/**
 * The title over the chart, omitted for blank text.
 * @param {string} text
 * @param {{ color: string, fontFamily: string }} textStyle
 * @param {ChartTheme} theme
 */
function titleOf(text, textStyle, theme) {
    const heading = typeof text === "string" ? text.trim() : "";
    if (!heading) return {};
    const fontSize = theme.titleSize ?? DEFAULT_THEME.titleSize;
    const fontWeight = theme.strongWeight ?? DEFAULT_THEME.strongWeight;
    return { title: { text: heading, left: "center", top: 0, textStyle: { ...textStyle, fontSize, fontWeight } } };
}

/**
 * A plain ECharts option for the view's chart, themed by the host. The view's display settings
 * (chart.valueLabels, legend, title, smooth) are part of it, so an image of the chart shows them.
 * What the tooltip lists (chart.tooltip) is up to the UI's formatter (pivotkit-react's).
 * @param {import("./pivot.js").PivotResult} result
 * @param {object} [options]
 * @param {Partial<import("./view.js").ChartSpec>} [options.chart]  overrides the view's chart settings
 * @param {ChartTheme} [options.theme]
 * @param {string} [options.locale]  used when the view names none; default the pivot's locale
 * @param {Partial<import("./labels.js").Labels>} [options.labels]
 * @param {string} [options.separator]  between the parts of a multi-level label, default " / "
 * @param {Partial<import("./limits.js").Limits>} [options.limits]
 * @param {number} [options.maxCategories]  plots the first categories only, see toSeries
 * @param {ReturnType<typeof toSeries>} [options.series]  toSeries() of the same result and options, when
 *   the caller has it already (it is not computed twice)
 * @param {Record<string, string>} [options.colorMap]  a fixed colour per series or slice name (hex,
 *   rgb(), hsl() or a CSS name); the view's chart.colors win over it
 */
export function toEChartsOption(result, options) {
    options = optionsOf(options, "toEChartsOption");
    expect(isPivotResult(result), "toEChartsOption(result): result must come from computePivot()");
    const theme = options.theme ?? {};
    // the chart data the caller already has (toSeries of the same result and options), or made here
    const s = options.series ?? toSeries(result, options);
    expect(s && Array.isArray(s.series) && Array.isArray(s.categories), "toEChartsOption: series must come from toSeries()");
    const chart = withShownNames({ ...result.view.chart, ...options.chart }, s);
    if (chart.type === "auto") {
        chart.type = autoChartType(result.view, result.encoded);
    }
    const locale = resolveLocale(result.view.formatting.locale, options.locale ?? result.locale);
    const first = s.series[0];
    const format = first ? first.format : "number";
    const fmt = formatterFor(format, locale);
    // every text but the title at the theme's size: ECharts' own is 12 px, and its axis labels do not
    // take the option's textStyle, so each one names its size (axisText)
    const textStyle = { color: theme.textColor, fontFamily: theme.fontFamily, fontSize: theme.textSize ?? DEFAULT_THEME.textSize };
    const axisText = { color: textStyle.color, fontSize: textStyle.fontSize };
    const axisLine = { lineStyle: { color: theme.axisColor } };
    const base = {
        backgroundColor: theme.backgroundColor ?? "transparent",
        textStyle,
        ...(theme.colors?.length ? { color: theme.colors } : {})
    };
    const valueFormatter = (v) => (typeof v === "number" ? fmt(v) : "");
    // a share as the locale writes it ("12.5%", "12,5 %"): the tooltip's (not ECharts' own key)
    const shareFormatter = formatterFor("percent100:1", locale);
    // a fixed colour per series or slice by name: the view's, then the host's
    const colorOf = colorLookup(chart.colors, options.colorMap, theme.colors, shownColorNames(chart, s));
    // a pie's or heatmap's one series is named by the value it draws (the tooltip's title): with a field
    // on Columns the first series is the first column's, but a slice adds every column, a cell names its own
    const firstValue = first ? first.valueIndex : 0;
    const names = valueNames(result.view.values, { ...DEFAULT_LABELS, ...options.labels });
    const valueTitle = names[firstValue] ?? "";
    const title = titleOf(chart.title, textStyle, theme);
    const titleRoom = title.title ? roomOfTitle(title.title.textStyle.fontSize) : 0;
    const slices = SLICE_CHART_TYPES.includes(chart.type);
    const { legend, room } = legendOf(chart.legend, slices || s.series.length > 1, titleRoom, textStyle);
    // the hidden entries are unselected, also in a legend that is not shown (chart.hidden)
    const selected = legendSelected(chart.hidden);
    const isHidden = hiddenTest(chart.hidden);
    const legendPart = selected ? { legend: { ...(legend ?? { show: false }), selected } } : legend ? { legend } : {};
    const itemTooltip = { trigger: "item", valueFormatter, shareFormatter };
    const mark = markSettings(theme, titleRoom, chart.valueLabels, fmt, valueTitle);
    if (slices) {
        const data = categoryTotals(s, firstValue, colorOf, { slices });
        const other = options.labels?.otherSlices ?? DEFAULT_LABELS.otherSlices;
        return { ...base, ...title, tooltip: itemTooltip, ...legendPart, series: [pieSeries(data, mark, chart, room, shareFormatter, other)] };
    }
    if (chart.type === "treemap") {
        const data = categoryTotals(s, firstValue, colorOf, { slices, palette: theme.colors ?? [] }).filter((d) => !isHidden(d.name));
        return { ...base, ...title, tooltip: itemTooltip, series: [treemapSeries(data, mark, textStyle.fontSize)] };
    }
    if (chart.type === "heatmap") {
        const heatmap = heatmapOption(s, firstValue, mark, axisLine, axisText, textStyle);
        return { ...base, ...title, tooltip: { trigger: "item", valueFormatter }, ...heatmap };
    }

    return {
        ...base,
        ...title,
        ...legendPart,
        // the tooltip covers the category under the pointer; a UI's formatter narrows it to the element
        // under the pointer (chart.tooltip). The category lights up no bar: only the one under the
        // pointer does (decorateOption: a bar's focus is "self")
        // shareFormatter (not ECharts'): a share as the locale writes it, for the tooltip (chart.tooltipShare, a 100 % stack)
        tooltip: { trigger: "axis", valueFormatter, shareFormatter },
        ...categoryOption()
    };

    function categoryOption() {
        // Bar, line, area and combo charts share a category axis.
        const compact = compactFormatter(format, locale);
        const type = chart.type === "line" || chart.type === "area" ? "line" : "bar";
        // a combo: the first value's series as bars on the left axis, every other value's as lines on the
        // right one; with one value there is nothing for a line, and it draws bars
        const lineAt = chart.type === "combo" ? s.series.findIndex((x) => x.valueIndex !== firstValue) : -1;
        const combo = lineAt >= 0;
        const horizontal = chart.horizontal && !combo;
        const groups = groupAxisOf(s, result.view.rows.length, chart, { separator: options.separator ?? " / ", axisLine, theme });
        // with group labels the axis names each category by its inner levels, the group axis the outer one
        const categoryAxis = { type: "category", data: groups ? groups.leaves : s.categories, axisLine, axisLabel: { ...axisText } };
        // stacked to 100 %: each part as its share of the stack, the axis from 0 to 100 % (chart.stackPercent)
        const shares = stacksToPercent(chart) ? percentShares(s.series, chart.hidden) : null;
        const stacked = !combo && (chart.stacked || Boolean(shares));
        const valueLabel = categoryLabel(mark, type, horizontal, stacked, shares ? shareFormatter : fmt);
        // A series' colour on the reference lines, high and low points and a combo's axis names.
        // A target or a stack's total belongs to no series: use the theme's reference colour.
        const colors = theme.colors ?? [];
        const colorAt = (/** @type {number | null} */ i) => {
            if (i === null) return theme.referenceColor ?? theme.textColor;
            return colorOf(s.series[i].name, i) ?? colors[i % Math.max(1, colors.length)];
        };
        const annotation = { horizontal: Boolean(chart.horizontal), theme, colorAt, isHidden };
        const source = { chart, series: s, locale: options.locale };
        const marks = markLines(referenceLines(result, { ...source, words: options.labels?.referenceLines }), s, { ...annotation, short: compact });
        const points = markPoints(extremePoints(result, source), s, { ...annotation, type, raised: Boolean(valueLabel.label) && !stacked });
        const valueAxis = valueAxisOf(axisLine, axisText, theme.gridColor, compact, locale, shares, marks.extent);
        return {
            ...(type === "bar" ? { axisPointer: { triggerEmphasis: false } } : {}),
            // room for the title and the legend; ECharts keeps its own defaults for the label margins
            // a combo's axes are named above the plot: a line of room for their names below the legend
            grid: { top: GRID_TOP + titleRoom + room.top + marks.room + (combo ? textStyle.fontSize + 10 : 0), ...(room.bottom ? { bottom: room.bottom + 8 } : {}), ...(room.right ? { right: room.right + 8 } : {}) },
            xAxis: horizontal ? valueAxis : groups ? [categoryAxis, groups.axis] : categoryAxis,
            yAxis: combo
                ? comboAxes(s, valueAxis, { theme, locale, colorAt, names, firstValue, lineAt })
                : horizontal
                  ? (groups ? [{ ...categoryAxis, inverse: true }, { ...groups.axis, inverse: true }] : { ...categoryAxis, inverse: true })
                  : valueAxis,
            series: s.series.map((x, i) => {
                // a fixed colour (chart.colors, colorMap) for the bars, or the line and its fill
                const color = colorOf(x.name, i);
                const right = combo && x.valueIndex !== firstValue;
                const seriesType = right ? "line" : type;
                return {
                    type: seriesType,
                    ...(right ? { yAxisIndex: 1 } : {}),
                    name: x.name,
                    // a 100 % stack's parts are { value: share, raw: value }
                    data: shares ? shares.data[i] : x.data,
                    ...(stacked ? { stack: "total" } : {}),
                    ...seriesStyle(seriesType, chart, color),
                    ...valueLabel,
                    ...(marks.bySeries[i] ? { markLine: { silent: true, symbol: ["none", "none"], data: marks.bySeries[i] } } : {}),
                    ...(points[i] ? { markPoint: { silent: true, symbol: "circle", symbolSize: POINT_SIZE, data: points[i] } } : {})
                };
            })
        };
    }
}

/**
 * The value axis for bars and lines. A percentage stack uses whole percentages as ticks.
 * @param {{ lineStyle: { color: string } }} axisLine
 * @param {{ color: string, fontSize: number }} axisText
 * @param {string} gridColor
 * @param {import("./format.js").Formatter} compact
 * @param {string} locale
 * @param {ReturnType<typeof percentShares> | null} shares
 * @param {number[] | null} extent
 */
function valueAxisOf(axisLine, axisText, gridColor, compact, locale, shares, extent) {
    const valueAxis = {
        type: "value",
        axisLine,
        axisLabel: { ...axisText, formatter: (v) => compact(v) },
        splitLine: { lineStyle: { color: gridColor } }
    };
    if (shares) {
        const whole = formatterFor("percent100:0", locale);
        valueAxis.max = 100;
        valueAxis.min = shares.negative ? -100 : 0;
        valueAxis.axisLabel.formatter = (v) => whole(v);
    }
    // The value axis reaches every line, including a target past the tallest bar.
    // dataMin and dataMax are ECharts' own (ECharts 6, scaleRawExtentInfo: they widen the data's
    // extent before the nice ticks), little documented: tests/browser/chart/reference-lines.spec.js checks that a
    // target above every bar is inside the plot, so an ECharts update that drops them fails there
    if (extent) {
        valueAxis.dataMin = extent[0];
        valueAxis.dataMax = extent[1];
    }
    return valueAxis;
}

/**
 * A combo's bars and lines have different marks. Only lines take smoothing and only areas have a fill.
 * @param {string} type  the series type, bar or line
 * @param {import("./view.js").ChartSpec} chart
 * @param {string | null} color
 */
function seriesStyle(type, chart, color) {
    const line = type === "line";
    return {
        ...(color ? { itemStyle: { color }, ...(line ? { lineStyle: { color } } : {}) } : {}),
        ...(chart.type === "area" ? { areaStyle: color ? { color } : {} } : {}),
        ...(line ? { connectNulls: false, smooth: Boolean(chart.smooth) } : {})
    };
}

/**
 * Value labels at the end of a bar, inside a stacked one, above a point of a line.
 * @param {ReturnType<typeof markSettings>} mark
 * @param {string} type
 * @param {boolean} horizontal
 * @param {boolean} stacked
 * @param {import("./format.js").Formatter} format
 */
function categoryLabel({ theme, labels }, type, horizontal, stacked, format) {
    const show = labels !== "auto" && labels !== "off";
    const position = type === "line" ? "top" : stacked ? "inside" : horizontal ? "right" : "top";
    return show ? { label: { show: true, position, color: theme.textColor, formatter: (p) => (typeof p.value === "number" ? format(p.value) : "") } } : {};
}

/**
 * A slice and a tile both draw a positive category total. Colour by position before hiding tiles.
 * @param {ReturnType<typeof toSeries>} s
 * @param {number} vi  the value the slices or tiles show
 * @param {ReturnType<typeof colorLookup>} colorOf
 * @param {{ slices: boolean, palette?: string[] }} options  the treemap's fallback colours are in palette
 */
function categoryTotals(s, vi, colorOf, { slices, palette = [] }) {
    return s.categories
        // A click needs the category before totals are dropped or slices merged. Names can repeat.
        .map((name, rowIndex) => ({ name, value: s.totals[vi]?.[rowIndex] ?? null, ...(slices ? { rowIndex } : {}) }))
        .filter((d) => typeof d.value === "number" && d.value > 0)
        .map((d, i) => {
            const color = colorOf(d.name, i) ?? (palette.length ? palette[i % palette.length] : null);
            return color ? { ...d, itemStyle: { color } } : d;
        });
}

/**
 * The labels written next to the marks. A pie alone can show a percentage.
 * @param {ChartTheme} theme
 * @param {ReturnType<typeof roomOfTitle>} titleRoom
 * @param {string} valueLabels
 * @param {import("./format.js").Formatter} fmt
 * @param {string} valueTitle
 */
function markSettings(theme, titleRoom, valueLabels, fmt, valueTitle) {
    const labels = /** @type {"auto" | "off" | "value" | "percent" | "both"} */ (CHART_VALUE_LABELS.includes(valueLabels) ? valueLabels : "auto");
    return { theme, titleRoom, labels, fmt, valueTitle };
}

/**
 * @param {ReturnType<typeof categoryTotals>} data
 * @param {ReturnType<typeof markSettings>} mark
 * @param {Partial<import("./view.js").ChartSpec>} chart
 * @param {ReturnType<typeof legendOf>["room"]} room
 * @param {import("./format.js").Formatter} shareFormatter
 * @param {string} otherName
 */
function pieSeries(data, { theme, titleRoom, labels, fmt, valueTitle }, chart, room, shareFormatter, otherName) {
    // the share as the locale writes it: "12.5%" in English, "12,5 %" in German
    const percent = (p) => shareFormatter(p.percent);
    const inside = chart.labelPosition === "inside";
    // outside: the slice's name with what is chosen, on a line to the slice; inside: only the
    // number on the slice (the legend names the slices), the share when nothing is chosen
    const part = { value: (p) => fmt(p.value), percent, both: (p) => `${fmt(p.value)} (${percent(p)})` };
    const pieLabel =
        labels === "off"
            ? { show: false }
            : inside
              ? { position: "inside", formatter: part[labels === "auto" ? "percent" : labels] }
              : labels === "auto"
                ? {}
                : { formatter: (p) => `${p.name}: ${part[labels](p)}` };
    const radius = chart.type === "donut" ? (theme.donutRadius ?? DEFAULT_THEME.donutRadius) : (theme.pieRadius ?? DEFAULT_THEME.pieRadius);
    return {
        type: "pie",
        name: valueTitle,
        // the name of the slice that holds the smallest ones where their labels have no
        // room (decorateOption); not ECharts' own key
        otherName,
        radius: [...radius],
        top: titleRoom + room.top,
        ...(room.bottom ? { bottom: room.bottom } : {}),
        ...(room.right ? { right: room.right } : {}),
        data,
        // on the slices: a label only where the slice is wide enough for it
        ...(inside ? { minShowLabelAngle: 12, labelLine: { show: false } } : {}),
        // inside, ECharts picks a colour that reads on each slice
        label: { ...(inside ? {} : { color: theme.textColor }), ...pieLabel }
    };
}

/**
 * @param {ReturnType<typeof categoryTotals>} data
 * @param {ReturnType<typeof markSettings>} mark
 * @param {number} fontSize
 */
function treemapSeries(data, { titleRoom, labels, fmt, valueTitle }, fontSize) {
    return {
        type: "treemap",
        name: valueTitle,
        data,
        // a flat map: no zoom into a tile, no path above it, a click opens nothing in ECharts
        roam: false,
        nodeClick: false,
        breadcrumb: { show: false },
        top: titleRoom + 8,
        left: 0,
        right: 0,
        bottom: 0,
        // the name and the value on the tile, a line each (#1905: a line break in a name is a space);
        // decorateOption writes them at the tile's top left in an ink that reads on it
        label: { show: labels !== "off", formatter: (p) => `${p.name.replace(/\r\n|\r|\n/g, " ")}\n${fmt(p.value)}`, overflow: "truncate", fontSize },
        upperLabel: { show: false },
        itemStyle: { gapWidth: 2 }
    };
}

/**
 * @param {ReturnType<typeof toSeries>} s
 * @param {number} vi  the value the cells show
 * @param {ReturnType<typeof markSettings>} mark
 * @param {object} axisLine
 * @param {object} axisText
 * @param {object} textStyle
 */
function heatmapOption(s, vi, { theme, titleRoom, labels, fmt, valueTitle }, axisLine, axisText, textStyle) {
    const columns = s.series.filter((x) => x.valueIndex === vi);
    const data = [];
    let min = Infinity;
    let max = -Infinity;
    columns.forEach((col, x) => {
        col.data.forEach((v, y) => {
            if (v !== null) {
                data.push([x, y, v]);
                min = Math.min(min, v);
                max = Math.max(max, v);
            }
        });
    });
    // No split areas: ECharts paints them light grey whatever the theme, so the empty cells
    // would be the brightest part of a dark chart. An empty cell shows the background.
    const axis = (data, axisLabel) => ({ type: "category", data, axisLine, axisLabel, splitArea: { show: false } });
    return {
        grid: { top: GRID_TOP + titleRoom, bottom: HEATMAP_GRID_BOTTOM },
        // every column is labelled (interval 0): ECharts would otherwise hide every second name
        xAxis: axis(columns.map((c) => c.name), { ...axisText, interval: 0 }),
        yAxis: axis(s.categories, axisText),
        visualMap: {
            min: data.length ? min : 0,
            max: data.length ? max : 1,
            calculable: true,
            orient: "horizontal",
            left: "center",
            bottom: 0,
            textStyle,
            // the ends of the scale in the value's number format, as the cells and the tooltip
            formatter: (v) => (typeof v === "number" ? fmt(v) : String(v)),
            ...(theme.heatmapColors ? { inRange: { color: theme.heatmapColors } } : {})
        },
        // the numbers in the cells: by default while there are few enough cells
        series: [{ type: "heatmap", name: valueTitle, data, label: { show: labels === "auto" ? data.length <= 200 : labels !== "off", formatter: (p) => fmt(p.value[2]) } }]
    };
}

/**
 * How each kind of reference line is drawn: an average dashed, a trend dotted, a target solid. The
 * labels of lying lines go right of the plot (decorateOption keeps them apart and makes room for
 * them); on horizontal bars the lines stand upright, and their labels go above the plot, one row
 * each (markLines' `room`).
 */
const LINE_TYPES = Object.freeze({ average: "dashed", trend: "dotted", target: "solid" });
/** Room (px) between a label above the plot and the plot, and between two rows of them. */
const LABEL_GAP = 6;

/**
 * The reference lines as ECharts markLine data, by the series that draws them: a series' own lines on
 * it, in its colour; the lines of no series (a target, a stack's total) on the last series shown,
 * drawn above every mark, in the theme's reference colour. Silent: a line is no element to point at; the
 * tooltip names its value. A trend is drawn from category to category, at its value at each: over
 * real time with a gap it bends where the axis leaves the gap out. A label writes the name and the
 * value as the value axis does (`short`); each item's `brief` is what a chart too narrow for both
 * writes: the value, a trend's name. `extent`: the lowest and highest value of the lines, for the value axis;
 * `room`: the height (px) the labels of upright lines take above the plot.
 * @param {import("./chart-lines.js").ReferenceLine[]} lines
 * @param {ReturnType<typeof toSeries>} s
 * @param {{ horizontal: boolean, theme: ChartTheme, colorAt: (i: number | null) => string | undefined, short: (v: number) => string, isHidden: (name: string) => boolean }} how
 *   isHidden: whether the legend hides a series
 *   (chart.hidden); ECharts hides a series' markLine with it
 */
function markLines(lines, s, { horizontal, theme, colorAt, short, isHidden }) {
    /** @type {any[][]} */
    const bySeries = s.series.map(() => []);
    // the lines of no series go on the last series shown; with none shown, nowhere
    const shown = s.series.map((x, i) => (isHidden(x.name) ? -1 : i)).filter((i) => i >= 0);
    const holder = shown.length ? shown[shown.length - 1] : -1;
    const values = [];
    const value = horizontal ? "xAxis" : "yAxis";
    const fontSize = theme.textSize ?? DEFAULT_THEME.textSize;
    let rows = 0;
    // a point of a trend: [category, value], or [value, category] along a horizontal chart
    const point = (category, v) => ({ coord: horizontal ? [v, category] : [category, v] });
    for (const line of lines) {
        const text = line.kind === "trend" ? line.name : `${line.name} ${short(/** @type {number} */ (line.value))}`;
        // upright lines: the labels in rows above the plot (the category axis runs downwards, so a
        // line starts at the top), the first row nearest to it; lying ones right of the plot
        const where = horizontal ? { position: "start", distance: [0, LABEL_GAP + rows * (fontSize + LABEL_GAP)] } : { position: "end", distance: LABEL_GAP };
        rows += 1;
        const color = colorAt(line.series);
        const type = LINE_TYPES[line.kind];
        const style = {
            name: line.name,
            // what a chart too narrow for the whole label writes (decorateOption): the value, which tells
            // one series' average from another's (the sample says the kind and the series); a trend's name
            brief: line.kind === "trend" ? line.name : short(/** @type {number} */ (line.value)),
            lineStyle: { type, width: 1.5, ...(line.series === null ? { color } : {}) },
            // the words in the text colour, after a sample of the line's dash in its colour
            label: { formatter: () => lineLabelText(type, text), rich: { s: { ...(color ? { color } : {}), fontSize } }, ...where, color: theme.textColor, fontSize }
        };
        const target = bySeries[line.series ?? holder];
        if (line.kind === "trend") {
            const first = /** @type {number} */ (line.first);
            const last = /** @type {number} */ (line.last);
            const at = /** @type {(i: number) => number} */ (line.at);
            // over the categories' order the line is straight: one segment
            const step = line.byTime ? 1 : last - first;
            for (let i = first; i < last; i += step) {
                // the label on the last part only
                const part = i + step === last ? style : { ...style, label: { ...style.label, show: false } };
                target?.push([{ ...point(i, at(i)), ...part }, point(i + step, at(i + step))]);
                values.push(at(i));
            }
            values.push(at(last));
        } else {
            target?.push({ [value]: line.value, ...style });
            values.push(/** @type {number} */ (line.value));
        }
    }
    return { bySeries: bySeries.map((d) => (d.length ? d : null)), extent: values.length ? [Math.min(...values), Math.max(...values)] : null, room: horizontal && rows ? rows * (fontSize + LABEL_GAP) + LABEL_GAP : 0 };
}

/** The size (px) of a high or low point's dot: a little larger than a line's points (7 px). */
const POINT_SIZE = 10;
/** The glyphs of a high and a low point: they say which one it is without colour. */
export const POINT_GLYPHS = Object.freeze({ max: "\u25B2", min: "\u25BC" });

/**
 * The high and low points as ECharts markPoint data, by the series that draws them: a series' own on
 * it; a stack's total's on the last series shown, in the theme's reference colour. Each is a dot in its
 * series' colour (chart.colors, colorMap, else the palette's) and a label in the text colour: the
 * glyph (▲, ▼) and the value. A series' colour may be a light grey or yellow, which does not read as
 * text (#913); the dot says which series it is. A line's highest label goes above its dot, its lowest below; a bar's past
 * its end, where nothing else is drawn, above any value label there (`raised`). decorateOption keeps
 * the labels inside the plot and apart.
 * @param {import("./chart-lines.js").ExtremePoint[]} points
 * @param {ReturnType<typeof toSeries>} s
 * @param {{ type: string, horizontal: boolean, theme: ChartTheme, colorAt: (i: number | null) => string | undefined, raised: boolean, isHidden: (name: string) => boolean }} how
 *   isHidden: whether the legend hides a series (chart.hidden): a stack's total sits on the top one shown
 * @returns {(any[] | null)[]}
 */
function markPoints(points, s, { type, horizontal, theme, colorAt, raised, isHidden }) {
    /** @type {any[][]} */
    const bySeries = s.series.map(() => []);
    const fontSize = theme.textSize ?? DEFAULT_THEME.textSize;
    for (const p of points) {
        // a stack's total goes on its top part: the last series with a value there
        const holder = p.series ?? lastWith(s, p.index, isHidden);
        if (holder < 0) continue;
        const color = colorAt(p.series);
        const below = type === "line" && p.kind === "min";
        const position = horizontal ? (p.value < 0 ? "left" : "right") : below || (type === "bar" && p.value < 0) ? "bottom" : "top";
        const label = `${p.format(p.value)}`;
        bySeries[holder].push({
            name: p.kind,
            // the label's words without its markup: decorateOption measures them
            text: `${POINT_GLYPHS[p.kind]} ${label}`,
            coord: horizontal ? [p.value, p.index] : [p.index, p.value],
            value: p.value,
            ...(color ? { itemStyle: { color } } : {}),
            label: {
                show: true,
                position,
                distance: raised && !below ? fontSize + 10 : 6,
                formatter: () => `{s|${POINT_GLYPHS[p.kind]}} ${label}`,
                rich: { s: { fontSize } },
                color: theme.textColor,
                fontSize
            }
        });
    }
    return bySeries.map((d) => (d.length ? d : null));
}

/** The last series shown with a value at category `i`, -1 for none: the top of a stack there. */
function lastWith(s, i, isHidden) {
    for (let k = s.series.length - 1; k >= 0; k--) {
        if (typeof s.series[k].data[i] === "number" && !isHidden(s.series[k].name)) return k;
    }
    return -1;
}

/**
 * A combo chart's two value axes: the bars' on the left, the lines' on the right, each named after its
 * values with a sample (■) in the colour of its first series, so an axis and its marks belong together.
 * The right axis writes its numbers in the lines' format and draws no grid lines of its own.
 * @param {ReturnType<typeof toSeries>} s
 * @param {any} left  the value axis as the other types draw it
 * @param {{ theme: ChartTheme, locale: string, colorAt: (i: number | null) => string | undefined, names: string[], firstValue: number, lineAt: number }} how
 */
function comboAxes(s, left, { theme, locale, colorAt, names, firstValue, lineAt }) {
    const lineValues = [...new Set(s.series.filter((x) => x.valueIndex !== firstValue).map((x) => x.valueIndex))];
    const fontSize = theme.textSize ?? DEFAULT_THEME.textSize;
    const named = (/** @type {string} */ text, /** @type {string | undefined} */ color, /** @type {"left" | "right"} */ align) => ({
        name: `{s|\u25A0} ${text}`,
        nameLocation: "end",
        nameTextStyle: { color: theme.textColor, fontSize, align, rich: { s: { ...(color ? { color } : {}), fontSize } } }
    });
    const short = compactFormatter(s.series[lineAt].format, locale);
    return [
        { ...left, position: "left", ...named(names[firstValue] ?? "", colorAt(0), "left") },
        { ...left, position: "right", axisLabel: { ...left.axisLabel, formatter: (/** @type {number} */ v) => short(v) }, splitLine: { show: false }, ...named(lineValues.map((v) => names[v]).join(", "), colorAt(lineAt), "right") }
    ];
}
