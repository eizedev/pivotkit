// Chart settings belong to the menus bundle, including the choices shown by search.
import { textKey, valueAddsUp } from "pivotkit-core";
import { CHART_TYPES, SLICE_TYPES } from "./chart-types.js";
import { fill } from "./labels.js";
import { foldChoices, foldState, rowFoldTexts } from "./menu-fold.js";
import { hiddenAfter } from "./view-ops.js";

/**
 * @typedef {import("./menu-topics.js").Choice} Choice
 * @typedef {import("./menu-topics.js").Topic} Topic
 */

/** The value labels a chart type offers: a share in percent is a pie's and a donut's. */
const VALUE_LABELS = Object.freeze({ slices: ["auto", "off", "value", "percent", "both"], other: ["auto", "off", "value"] });

/**
 * Chart settings' Tooltip: what it covers (bars, lines, areas: the element or all series) and the
 * share of the total in it (#54), with a line that says what the share adds (#916).
 * @param {any} chart the view's chart settings @param {boolean} axis the chart has axes @param {any} labels
 * @param {(key: string, value: string, text: string, id: string) => Choice} pickOf one choice of several
 * @param {(key: string, text: string, id: string) => Choice} flip a switch
 * @returns {Topic}
 */
function tooltipTopic(chart, axis, labels, pickOf, flip) {
    const mode = chart.tooltip ?? "auto";
    const state = [axis ? labels.tooltipNames[mode] : null, chart.tooltipShare ? labels.tooltipShare : null].filter(Boolean).join(", ");
    return {
        id: "tooltip",
        title: labels.tooltip,
        kind: "menu",
        info: axis ? "tooltip" : undefined,
        state: state || null,
        changed: mode !== "auto" || Boolean(chart.tooltipShare),
        groups: [...(axis ? [{ choices: ["auto", "axis"].map((v) => pickOf("tooltip", v, labels.tooltipNames[v], `tooltip-${v}`)) }] : []), { choices: [{ ...flip("tooltipShare", labels.tooltipShare, "chart-tooltip-share"), note: labels.chartNotes.share }] }]
    };
}

/**
 * The names of the Axis labels choices: horizontal bars never slant their labels, so their All is
 * "All", not "All (slanted)" (#963).
 * @param {string} drawn
 * @param {any} labels
 * @returns {Record<string, string>}
 */
function axisLabelNames(drawn, labels) {
    return drawn === "horizontal" ? { ...labels.axisLabelNames, all: labels.axisLabelAllStraight } : labels.axisLabelNames;
}

/**
 * The lines under the choices of Chart settings whose names alone do not say what they do (#916):
 * what Automatic does on this chart, as pivotkit-core's chart.js draws it, and what Every n-th does.
 * @param {string} drawn the type drawn @param {boolean} pie a slice type @param {boolean} legend the chart has a legend
 * @param {any} chart the view's chart settings @param {any} labels
 * @returns {{ valueLabels: Record<string, string>, legend: Record<string, string>, axisLabels: Record<string, string> }}
 */
function chartNotes(drawn, pie, legend, chart, labels) {
    const say = labels.chartNotes;
    // a pie's names, or its shares inside; a treemap's names and values; a heatmap's numbers
    const autoLabels = pie ? (chart.labelPosition === "inside" ? "shares" : "names") : legend ? "none" : drawn;
    return {
        valueLabels: { auto: say[autoLabels] },
        legend: { auto: say[pie ? "legendSlices" : "legend"] },
        // horizontal bars write their labels straight: Automatic leaves some out, All lets them overlap (#963)
        axisLabels: drawn === "horizontal" ? { auto: say.axisSide, all: say.allStraight, nth: say.nth } : { auto: say.axis, nth: say.nth }
    };
}

/**
 * The colour beside an entry of Chart settings › Entries: the view's colour for its name, else the
 * one the chart draws. With a host's one text colour, a treemap draws a pale colour darker
 * (pivotkit-core's tileFill): the dot shows the tile, the field keeps the colour set.
 * @param {string} name
 * @param {number} i  its place in the list
 * @param {{ mine: { color: string } | undefined, drawnColors: Map<string, string>, drawn: string, labels: any, pick: (color: string) => void }} how
 * @returns {NonNullable<Choice["color"]>}
 */
function entryColor(name, i, { mine, drawnColors, drawn, labels, pick }) {
    const drawnNow = drawnColors.get(textKey(name)) ?? "";
    const value = mine?.color ?? drawnNow;
    return { id: `series-${i}-color`, value, shown: drawn === "treemap" && drawnNow ? drawnNow : value, label: fill(labels.colorOf, { name }), pick };
}

/** @typedef {{ name: string, stored: string }} Entry  a legend's entry: its name shown, and the one a view stores (pivotkit-core's toSeries) */

/**
 * The topic Entries of Chart settings: each entry's switch and colour. One series too: its colour; its
 * switch only says it is always shown.
 * @param {any} chart  the view's chart
 * @param {Entry[]} entries
 * @param {{ act: { display: (patch: object) => void }, drawnColors: Map<string, string>, drawn: string, labels: any }} how
 * @returns {Topic}
 */
function entriesTopic(chart, entries, { act, drawnColors, drawn, labels }) {
    const only = entries.length === 1;
    const own = chart.colors ?? [];
    const hiddenNames = new Set((chart.hidden ?? []).map(textKey));
    // a fixed colour per name (chart.colors, #54): the view's, else the colour the chart draws
    const colorKey = (/** @type {string} */ name) => textKey(name.toLowerCase());
    /** @type {string[]} */
    const ownKeys = own.map((/** @type {{ name: string }} */ c) => colorKey(c.name));
    /** @type {Map<string, number>} the first colour of each name */
    const colorAt = new Map(ownKeys.map((key, i) => /** @type {const} */ ([key, i])).reverse());
    // each entry with what the view says about it, by both its names
    const rows = entries.map(({ name, stored }) => {
        const names = stored === name ? [name] : [stored, name];
        const colorKeys = own.length ? names.map(colorKey) : [];
        return {
            name,
            stored,
            colorKeys,
            isHidden: hiddenNames.size > 0 && names.some((n) => hiddenNames.has(textKey(n))),
            mine: own[Math.min(...colorKeys.map((key) => colorAt.get(key) ?? Infinity))]
        };
    });
    const hidden = rows.filter((row) => row.isHidden).length;
    const without = (/** @type {string[]} */ colorKeys) => own.filter((/** @type {unknown} */ _, /** @type {number} */ i) => !colorKeys.includes(ownKeys[i]));
    const shownKeys = new Set(rows.flatMap((row) => row.colorKeys));
    const stale = own.filter((/** @type {unknown} */ _, /** @type {number} */ i) => !shownKeys.has(ownKeys[i]));
    return {
        id: "series",
        title: labels.shownSeries,
        kind: "menu",
        keywords: labels.shownSeriesKeywords,
        info: "chartColors",
        state: fill(labels.seriesShownOf, { shown: String(entries.length - hidden), count: String(entries.length) }),
        changed: hidden > 0 || own.length > 0,
        // every series or slice, the level scrolls; a switch keeps the level open for the next one;
        // beside each its colour, and Default where the view fixes one
        groups: [
            {
                choices: rows.map(({ name, stored, colorKeys, isHidden, mine }, i) => {
                    const recolor = (/** @type {string | null} */ color) => act.display({ colors: [...without(colorKeys), ...(color ? [{ name: stored, color }] : [])] });
                    return {
                        id: `series-${i}`,
                        text: name,
                        checkbox: true,
                        checked: only || !isHidden,
                        ...(only ? { disabled: true, reason: labels.seriesOnly } : {}),
                        run: () => act.display({ hidden: hiddenAfter(chart.hidden, name, isHidden, stored) }),
                        color: entryColor(name, i, { mine, drawnColors, drawn, labels, pick: recolor }),
                        ...(mine ? { actions: [{ id: `series-${i}-default`, text: labels.colorDefault, label: `${labels.colorDefault}: ${name}`, icon: "reset", run: () => recolor(null) }] } : {})
                    };
                })
            },
            // a view's colour for a name the chart does not show: Remove
            ...(stale.length ? [{ title: labels.colorsNotShown, choices: stale.map((c, i) => ({ id: `color-stale-${i}`, text: c.name, label: `${labels.colorRemove}: ${c.name}`, icon: "x", run: () => act.display({ colors: without([colorKey(c.name)]) }) })) }] : [])
        ]
    };
}

/**
 * The topics of Chart settings after its types (#106, #580), each a row with what is set that opens
 * its level: Value labels, Legend, Title (a form), Axis (axis and group labels, the zoom slider),
 * Tooltip (and the share in it), Reference lines (a form), Entries (one switch and one colour per
 * series or slice) and Layout (100 % stacks, smooth lines, a pie's label position, the groups of
 * Rows folded). A topic the chart has nothing for is left out. Every choice applies `act.display(patch)`
 * (pivotkit-core's chart settings); the type stays. Reference lines come after Tooltip: a level with
 * a form (toolbar-panels.jsx), its row saying which lines are on.
 * @param {{ view: any, drawn: string, labels: any, entries: Entry[], act: { display: (patch: object) => void, expand?: () => void, collapse?: () => void }, drawnColors?: Map<string, string>,
 *   lines?: { rules: { average: boolean, trend: boolean, target: boolean, extremes: boolean, notes?: string[] }, targetText: string },
 *   folding?: { canExpand: boolean, canCollapse: boolean, collapsed: number, why: any } }} input
 *   `drawn`: the picker entry drawn (chart-types.js); `entries`: the legend's (series, a pie's slices);
 *   `lines`: which reference lines the chart can draw (pivotkit-core's referenceLineChecks, or its
 *   view's rules with the note "table" while the chart is not drawn yet), and the target as the locale writes it;
 *   `drawnColors`: the colour the chart draws each name (its textKey) with, as #rrggbb (the colour fields start from it);
 *   `folding`: rowFolding() of view-ops.js. With it, Layout ends with the groups of Rows folded or
 *   not, in the words of the fields ("Show each Country", "Show Region only"; rowFoldTexts)
 * @returns {Topic[]}
 */
export function chartTopics({ view, drawn, labels, entries, act, lines = { rules: { average: true, trend: true, target: true, extremes: true, notes: [] }, targetText: "" }, drawnColors = new Map(), folding }) {
    const chart = view.chart;
    const pie = SLICE_TYPES.includes(drawn);
    const axis = CHART_TYPES[drawn]?.axis ?? false;
    // a treemap names each tile on it, a heatmap has its colour scale: no legend
    const legend = drawn !== "treemap" && drawn !== "heatmap";
    /** One choice of several: radio, its patch applied at once. @returns {Choice} */
    const pickOf = (/** @type {string} */ key, /** @type {string} */ value, /** @type {string} */ text, /** @type {string} */ id, /** @type {string | undefined} */ info = undefined) => ({ id, text, checked: (chart[key] ?? null) === value, info, run: () => act.display({ [key]: value }) });
    /** A switch. @returns {Choice} */
    const flip = (/** @type {string} */ key, /** @type {string} */ text, /** @type {string} */ id, /** @type {string | undefined} */ info = undefined) => ({ id, text, checkbox: true, checked: Boolean(chart[key]), info, run: () => act.display({ [key]: !chart[key] }) });
    // a pie's "percent" on another type draws the value: it shows as "Value" there
    const valueLabels = !pie && (chart.valueLabels === "percent" || chart.valueLabels === "both") ? "value" : chart.valueLabels;
    const notes = chartNotes(drawn, pie, legend, chart, labels);
    /** @type {Topic[]} */
    const topics = [
        {
            id: "valueLabels",
            title: labels.valueLabels,
            kind: "menu",
            state: labels.valueLabelNames[valueLabels],
            changed: valueLabels !== "auto",
            groups: [{ choices: (pie ? VALUE_LABELS.slices : VALUE_LABELS.other).map((v) => ({ ...pickOf("valueLabels", v, labels.valueLabelNames[v], `labels-${v}`), checked: valueLabels === v, note: notes.valueLabels[v] })) }]
        },
        ...(legend ? [/** @type {Topic} */ ({ id: "legend", title: labels.legend, kind: "menu", state: labels.legendNames[chart.legend], changed: chart.legend !== "auto", groups: [{ choices: ["auto", "bottom", "right", "off"].map((v) => ({ ...pickOf("legend", v, labels.legendNames[v], `legend-${v}`), note: notes.legend[v] })) }] })] : []),
        { id: "title", title: labels.chartTitle, kind: "panel", state: chart.title || labels.chartTitleNone, changed: Boolean(chart.title) }
    ];
    if (axis) {
        const groups = view.rows.length >= 2;
        const axisNames = axisLabelNames(drawn, labels);
        const off = [groups && chart.groupLabels !== "auto" ? `${labels.groupLabels.toLowerCase()} ${labels.groupLabelNames[chart.groupLabels].toLowerCase()}` : null, chart.zoom !== "auto" ? `${labels.zoom.toLowerCase()} ${labels.zoomNames[chart.zoom].toLowerCase()}` : null].filter(Boolean);
        topics.push({
            id: "axis",
            title: labels.chartAxis,
            kind: "menu",
            state: [axisNames[chart.axisLabels], ...off].join(", "),
            changed: chart.axisLabels !== "auto" || off.length > 0,
            groups: [
                { title: labels.axisLabels, choices: ["auto", "all", "nth"].map((v) => ({ ...pickOf("axisLabels", v, axisNames[v], `axis-${v}`), note: notes.axisLabels[v] })) },
                ...(groups ? [{ title: labels.groupLabels, choices: ["auto", "on", "off"].map((v) => pickOf("groupLabels", v, labels.groupLabelNames[v], `groups-${v}`, v === "auto" ? "groupLabels" : undefined)) }] : []),
                { title: labels.zoom, choices: ["auto", "on", "off"].map((v) => pickOf("zoom", v, labels.zoomNames[v], `zoom-${v}`, v === "auto" ? "zoom" : undefined)) }
            ]
        });
    }
    if (drawn !== "heatmap") topics.push(tooltipTopic(chart, axis, labels, pickOf, flip));
    if (axis && CHART_TYPES[drawn]?.lines !== false) {
        // Reference lines: a level of switches (Average, Trend, High and low points), the target's row that opens its form
        // (the hidden topic "linesTarget", toolbar-panels.jsx), and why a line is off as a reason
        const now = chart.referenceLines ?? { average: false, trend: false, target: null, extremes: false };
        const words = labels.core.referenceLines;
        const { rules, targetText } = lines;
        const notes = Array.isArray(rules.notes) ? rules.notes : [];
        const say = (/** @type {string[]} */ keys) => {
            const note = notes.find((n) => keys.includes(n));
            return note && Object.hasOwn(labels.linesNotes, note) ? labels.linesNotes[note] : undefined;
        };
        const total = ["noTotal", "percentStack", "negative"];
        const set = (/** @type {object} */ patch) => act.display({ referenceLines: { ...now, ...patch } });
        /** @type {Choice[]} */
        const choices = [
            { id: "line-average", text: words.average, checkbox: true, checked: now.average, disabled: !rules.average, reason: rules.average ? undefined : say(total), run: () => set({ average: !now.average }) },
            { id: "line-trend", text: words.trend, checkbox: true, checked: now.trend, disabled: !rules.trend, note: labels.chartNotes.trend, reason: rules.trend ? undefined : say([...total, "noTime"]), run: () => set({ trend: !now.trend }) },
            // the high and low points (#574): where an average is drawn, with its reason where not
            { id: "line-extremes", text: labels.linesExtremes, checkbox: true, checked: Boolean(now.extremes), disabled: !rules.extremes, reason: rules.extremes ? undefined : say(total), run: () => set({ extremes: !now.extremes }) },
            { id: "line-target", text: words.target, hint: now.target !== null ? targetText : labels.targetNone, open: "linesTarget", disabled: !rules.target, reason: rules.target ? undefined : say(["noTotal", "percentStack", "mixedUnits"]) },
            // a target the chart cannot draw stays removable
            ...(!rules.target && now.target !== null ? [{ id: "target-remove", text: labels.targetRemove, run: () => set({ target: null }) }] : [])
        ];
        const on = [now.average ? words.average : null, now.trend ? words.trend : null, now.extremes ? labels.linesExtremes : null, now.target !== null ? words.target : null].filter(Boolean);
        // a note under the choices: the chart not drawn yet (the note "table"), or a trend over the categories' order
        const note = notes.includes("table") ? labels.linesNotes.table : notes.includes("byIndex") && rules.trend ? labels.linesNotes.byIndex : null;
        topics.push({ id: "lines", title: labels.referenceLines, kind: "menu", state: on.length ? on.join(", ") : labels.linesOff, changed: on.length > 0, groups: [{ choices }], note, noteId: "lines-note" });
        topics.push({ id: "linesTarget", title: words.target, kind: "panel", hidden: true, levelTitle: `${labels.referenceLines} › ${words.target}` });
    }
    if (entries.length > 0) {
        topics.push(entriesTopic(chart, entries, { act, drawnColors, drawn, labels }));
    }
    /** @type {Choice[]} */
    const layout = [];
    if ((drawn === "stacked" || drawn === "area") && view.values.length > 0 && view.values.every(valueAddsUp)) {
        layout.push(flip("stackPercent", labels.stackPercent, "chart-stack-percent", "stackPercent"));
    }
    if (drawn === "line" || drawn === "area") {
        layout.push(flip("smooth", labels.smoothLines, "chart-smooth"));
    }
    if (pie) {
        layout.push(...["outside", "inside"].map((v) => ({ ...pickOf("labelPosition", v, labels.labelPositionNames[v], `label-position-${v}`, v === "outside" ? "labelPosition" : undefined), checked: (chart.labelPosition ?? "outside") === v, disabled: chart.valueLabels === "off" })));
    }
    const on = layout.filter((c) => c.checked && (c.checkbox || c.id === "label-position-inside")).map((c) => c.text);
    if (folding && act.expand && act.collapse) {
        // a collapsed group is one category of the chart: Expand all and Collapse all in its words
        layout.push(...foldChoices(folding, labels, { expand: act.expand, collapse: act.collapse }, rowFoldTexts(view, labels), ["chart-show-each", "chart-show-only"]));
    }
    // how the groups of Rows show, named by the fields (the default: each item of the last field)
    const fold = folding && view.rows.length >= 2 ? foldState(view, folding, labels) : null;
    if (layout.length) {
        const state = [...on, ...(fold ? [fold.text] : [])].join(", ");
        topics.push({ id: "layout", title: labels.chartLayout, kind: "menu", state: state || null, changed: on.length > 0 || Boolean(fold?.changed), groups: [{ choices: layout }] });
    }
    return topics;
}
