/*
 * What "Show me" of a help topic does in the report as it is now (help-topics.js has the topics): the
 * control it opens with a click, as a reader would (a field's chip, Export, Views, the settings above
 * the result), the one control it marks there once the menu shows it (its key: HelpContext's `guide`,
 * help.js; or, for a control that draws no mark of its own, its selector), the step the card beside it
 * says, and what has to open first (the zones folded away, the field list folded to its rail or in its
 * drawer). Where the report has nothing to show (no field in Rows), the sentence that says so
 * instead; where the result shows the other tab, it marks that tab and the card says the step that
 * switches to it. Pure, tested without
 * a DOM; help-guide.jsx runs it. An own question of the host's rings an element of the page instead
 * (hostElement).
 *
 * Controls are found as the browser tests find them, by their test ids and zones (`open`, a selector
 * inside the report); `at` picks one of several matches (the second chip of Rows).
 */

import { measureChoices } from "./menu-ops.js";
import { filterZoneFields, sourceOf } from "./view-ops.js";

/**
 * @typedef {object} ShowState
 * @property {any} view
 * @property {(field: string) => string} typeOf  a field's type ("date", "number", "string")
 * @property {string[]} fields  the data's fields, in the field list's order
 * @property {"table" | "chart" | "both"} display  what the result shows
 * @property {{ drillDown: boolean, save: boolean, link: boolean, import: boolean, fullScreen: boolean, viewsInMore: boolean, dataInMore: boolean, startOverInMore: boolean, zonesFolded: boolean, tableHidden: boolean, chartHidden: boolean }} features
 *   what the report offers, which toolbar buttons are in More now, whether the zones are folded away,
 *   and whether the table or the chart is not shown (the other tab is)
 */

/**
 * @typedef {object} ShowPlan
 * @property {string} [none]  the key of HELP_TEXTS' sentence: nothing to show
 * @property {"zones" | "fields" | null} [first]  what opens before: the zones, the field list
 * @property {string | null} [open]  the control a click opens (a selector inside the report)
 * @property {number} [at]  which of the matches of `open`
 * @property {string} [mark]  the key of the control marked
 * @property {string} [select]  instead of `mark`: the control marked, by its selector (one that draws no mark of its own)
 * @property {number} [step]  the step the card says (its index in the topic's steps)
 * @property {string} [field]  the field the steps are about
 * @property {{ field: string | null, agg: string }} [measure]  the value a sort goes by
 */

/** A field name inside a selector's quoted attribute value: quotes, backslashes and line breaks escaped as CSS writes them. */
const quoted = (/** @type {string} */ text) => text.replace(/["\\]/g, "\\$&").replace(/[\n\r\f]/g, (c) => `\\${c.charCodeAt(0).toString(16)} `);

/** A control by its test id. */
const testId = (/** @type {string} */ id) => `[data-testid="${quoted(id)}"]`;

/** The menu button ("⋯") of a field in the field list. */
const fieldMenu = (/** @type {string} */ field) => testId(`field-menu-${field}`);

/** A chip's menu button in a zone. */
const chip = (zone) => `[data-zone="${zone}"] [data-testid^="chip-menu-"]`;

/**
 * The first field of Rows, then of Columns, that `ok` accepts, with its zone and place.
 * @param {any} view
 * @param {(field: string) => boolean} ok
 * @param {string[]} zones
 */
function onAxis(view, ok, zones = ["rows", "cols"]) {
    for (const zone of zones) {
        const at = view[zone].findIndex(ok);
        if (at !== -1) {
            return { zone, at, field: view[zone][at] };
        }
    }
    return null;
}

/**
 * "Show me" on a chip's menu: opens it and marks a topic's row (or the entry `mark`), or says there
 * is no such field. The steps of a chip's menu start with ZONES_FOLDED, so the card's step is the third.
 * @param {{ zone: string, at: number, field: string } | null} found
 * @param {string} topic
 * @param {string} none
 * @returns {ShowPlan}
 */
function chipPlan(found, topic, none, step = 2, mark = `topic-${topic}`) {
    return found ? { first: "zones", open: chip(found.zone), at: found.at, mark, step, field: found.field } : { none };
}

/** "Show me" on the first value's menu, at a topic's row. @param {any} view @param {string} topic @returns {ShowPlan} */
const valuePlan = (view, topic) => (view.values.length ? { first: "zones", open: chip("values"), at: 0, mark: `topic-${topic}`, step: 2, field: view.values[0].field } : { none: "noValue" });

/** The fields placed anywhere in the view. */
const placed = (view) => new Set([...view.rows, ...view.cols, ...view.values.map((v) => v.field), ...filterZoneFields(view)]);

/** Whether a field (or the field a grouping is of) is of a type. @param {ShowState} state @param {string} field @param {string} type */
const isType = ({ typeOf, view }, field, type) => typeOf(sourceOf(view, field)) === type;

/** A field of the field list's: the first one not placed (any for none), into Rows. @type {(state: ShowState) => ShowPlan} */
function addField({ view, fields }) {
    const used = placed(view);
    const field = fields.find((f) => !used.has(f)) ?? fields[0];
    return field === undefined ? { none: "noField" } : { first: "fields", open: fieldMenu(field), mark: `field-rows-${field}`, step: 1, field };
}

/** A date in Rows or Columns, else the field list's date into Filters. @type {(state: ShowState) => ShowPlan} */
function dateRange(state) {
    const found = onAxis(state.view, (f) => isType(state, f, "date"));
    if (found) {
        return chipPlan(found, "filter", "noDate");
    }
    const field = state.fields.find((f) => state.typeOf(f) === "date");
    return field === undefined ? { none: "noDate" } : { first: "fields", open: fieldMenu(field), mark: `field-filter-${field}`, step: 3, field };
}

/**
 * Sort by a value: with one value, "Largest … first" right in the field's menu; with more, the row
 * "Sort by value" that opens them (menu-topics.js: axisTopics).
 * @type {(state: ShowState) => ShowPlan}
 */
function sortValue({ view, typeOf }) {
    if (!view.values.length) {
        return { none: "noValue" };
    }
    const measures = measureChoices(view, typeOf);
    const plan = chipPlan(onAxis(view, () => true), "sortValue", "noAxis", 2, measures.length === 1 ? "sort-value-desc-0" : "topic-sortValue");
    return plan.none ? plan : { ...plan, measure: measures[0] };
}

/** A field of a type in Rows or Columns, its menu at a topic; else why not. @param {ShowState} state @param {string} type @param {string} topic @param {[string, string]} none */
function typedPlan(state, type, topic, none) {
    const found = onAxis(state.view, (f) => isType(state, f, type));
    return chipPlan(found, topic, state.fields.some((f) => state.typeOf(f) === type) ? none[1] : none[0]);
}

/**
 * "Show me" in the table's or the chart's settings: their button opens, `mark` (or `select`) is marked
 * and the card says the third step; where the result shows the other part, its tab is marked and the
 * card says the first step, TABLE_FIRST or CHART_FIRST (help-topics.js).
 * @param {ShowState} state
 * @param {"table" | "chart"} kind
 * @param {{ mark?: string, select?: string }} at
 * @returns {ShowPlan}
 */
function settingsPlan({ display }, kind, at) {
    if (display !== "both" && display !== kind) {
        return { open: null, mark: `show-${kind}`, step: 0 };
    }
    return { open: testId(display === "both" ? `${kind}-settings` : "view-settings"), ...at, step: 2 };
}

/** A button of the toolbar's in More now: More opens at its entry; else the button opens at `mark`. */
const toolbarPlan = (/** @type {boolean} */ inMore, /** @type {string} */ button, /** @type {string} */ entry, /** @type {string} */ mark, step = 1) => (inMore ? { open: testId("more"), mark: entry, step: 0 } : { open: testId(button), mark, step });

/**
 * What "Show me" does, by topic: a function of the report as it is now.
 * @type {Readonly<Record<string, (state: ShowState) => ShowPlan>>}
 */
const PLANS = Object.freeze({
    "add-field": addField,
    filter: ({ view }) => chipPlan(onAxis(view, () => true), "filter", "noAxis"),
    "filter-rule": ({ view }) => chipPlan(onAxis(view, () => true), "filter", "noAxis"),
    "top-n": ({ view }) => chipPlan(onAxis(view, () => true, ["rows"]), "top", "noRows"),
    "sort-value": sortValue,
    "group-dates": (state) => typedPlan(state, "date", "group", ["noDate", "noDateAxis"]),
    "number-ranges": (state) => typedPlan(state, "number", "bins", ["noNumber", "noNumberAxis"]),
    "date-range": dateRange,
    percent: ({ view }) => valuePlan(view, "showAs"),
    summarize: ({ view }) => valuePlan(view, "summarize"),
    "number-format": ({ view }) => valuePlan(view, "format"),
    // Highlight's three choices side by side: their row
    highlight: ({ view }) => {
        const plan = valuePlan(view, "highlight");
        return plan.none ? plan : { ...plan, mark: undefined, select: testId("topic-highlight") };
    },
    // a field of Rows or Columns, else a value
    rename: ({ view }) => {
        const found = onAxis(view, () => true);
        return found || !view.values.length ? chipPlan(found, "name", "noAxis") : { ...valuePlan(view, "name") };
    },
    // the table shown: its tab; a chart shown: its settings, at the chart's type
    chart: ({ display }) => (display === "table" ? { open: null, mark: "show-chart", step: 0 } : { open: testId(display === "both" ? "chart-settings" : "view-settings"), mark: "chart-types", step: 1 }),
    // one type, the one the step names: Lines
    "chart-type": (state) => settingsPlan(state, "chart", { select: testId("chart-line") }),
    "value-labels": (state) => settingsPlan(state, "chart", { mark: "topic-valueLabels" }),
    legend: (state) => settingsPlan(state, "chart", { mark: "topic-legend" }),
    "chart-title": (state) => settingsPlan(state, "chart", { mark: "topic-title" }),
    "reference-line": (state) => settingsPlan(state, "chart", { mark: "topic-lines" }),
    "chart-image": ({ display }) => (display === "table" ? { open: null, mark: "show-chart", step: 0 } : { open: testId("export"), mark: "export-png", step: 1 }),
    // the switch that changes something in this layout: Rows' with two fields there, else Columns'
    subtotals: (state) => settingsPlan(state, "table", { mark: state.view.rows.length < 2 && state.view.cols.length >= 2 ? "total-colSubtotals" : "total-rowSubtotals" }),
    "grand-totals": (state) => settingsPlan(state, "table", { mark: state.view.rows.length ? "total-grandTotalRow" : "total-grandTotalColumn" }),
    "expand-collapse": (state) => settingsPlan(state, "table", { mark: "collapse-all" }),
    // in the zones' heading row, also while they are folded
    swap: () => ({ open: null, select: testId("swap"), step: 0 }),
    // a number of the table (the one the arrow keys start from: help-guide.jsx), or the tab Table
    "drill-down": ({ view, display }) => (!view.values.length ? { none: "noValue" } : { open: null, mark: display === "chart" ? "show-table" : "value-cell", step: 0 }),
    export: () => ({ open: testId("export"), mark: "export-xlsx", step: 0 }),
    "export-csv": () => ({ open: testId("export"), mark: "export-csv", step: 0 }),
    print: () => ({ open: testId("export"), mark: "export-print", step: 0 }),
    // Views, or More where its entry is: the button is in More now
    share: ({ features }) => (features.viewsInMore ? toolbarPlan(true, "views", "more-views", "") : toolbarPlan(false, "views", "", features.save ? "save-as" : "copy-link", features.save ? 1 : 3)),
    "load-data": ({ features }) => toolbarPlan(features.dataInMore, "data", "more-data", "load-file"),
    "start-over": ({ features }) => toolbarPlan(features.startOverInMore, "start-over", "more-reset", "reset"),
    undo: () => ({ open: null, select: testId("undo"), step: 0 }),
    "full-screen": () => ({ open: null, select: testId("full-screen"), step: 0 })
});

/**
 * The plan of a topic's "Show me" in the report as it is now.
 * @param {string} id  the topic's id
 * @param {ShowState} state
 * @returns {ShowPlan}
 */
export const showPlan = (id, state) => (Object.hasOwn(PLANS, id) ? PLANS[id](state) : { none: "noField" });

/**
 * Whether a topic shows in the list: one that `needs` a feature only where the report offers it.
 * @param {import("./help-topics.js").HelpTopic} topic
 * @param {ShowState["features"]} features
 */
export function offered(topic, features) {
    if (topic.needs === "share") {
        return features.save || features.link;
    }
    return topic.needs === undefined || Boolean(features[topic.needs]);
}

/**
 * The steps of a topic as the report is now: a step that `needs` saving or a link only with it, one
 * about a button in More, the zones folded away or the other tab only while it is so (every one of
 * a list), and none `unless` that holds.
 * @param {import("./help-topics.js").HelpTopic} topic
 * @param {ShowState["features"]} features
 */
export const offeredSteps = (topic, features) => topic.steps.filter((s) => [s.needs ?? []].flat().every((n) => features[n]) && !(s.unless && features[s.unless]));

/**
 * The page's element of an own question's "Show me" (its `show.target`, an id): looked up with
 * getElementById in the report's tree (the document, or the shadow root a React host mounts the report
 * in), then in the tree of each shadow host outwards to the document. So pivotkit-element finds it in
 * the page around `<pivot-report>`. An element inside another shadow root is not found, nor one of the
 * report's own, nor one the page does not show (no box: display none, or not in a slot).
 * @param {HTMLElement} root  the report
 * @param {string} id
 * @returns {HTMLElement | null}
 */
export function hostElement(root, id) {
    for (let tree = /** @type {any} */ (root.getRootNode()); tree; tree = tree.host?.getRootNode() ?? null) {
        const el = tree.getElementById?.(id);
        if (el && !root.contains(el) && el.getClientRects().length) {
            return el;
        }
    }
    return null;
}

/** The room kept between the card and what it stands beside, and to the window's edge. */
const CARD_GAP = 8;

/**
 * Where "Show me"'s card goes beside `box` (the menu with the marked control, or the control): on its
 * right, its left, below or above it, the first side with room, else at the window's top edge (a
 * bottom sheet under it). In the window's coordinates, inside it.
 * @param {{ top: number, left: number, right: number, bottom: number }} box
 * @param {{ width: number, height: number }} size  the card's
 * @param {{ width: number, height: number }} viewport
 * @returns {{ top: number, left: number }}
 */
export function placeBeside(box, size, viewport) {
    const inside = (/** @type {number} */ v, /** @type {number} */ room, /** @type {number} */ own) => Math.max(CARD_GAP, Math.min(v, room - own - CARD_GAP));
    if (viewport.width - box.right - 2 * CARD_GAP >= size.width) {
        return { top: inside(box.top, viewport.height, size.height), left: box.right + CARD_GAP };
    }
    if (box.left - 2 * CARD_GAP >= size.width) {
        return { top: inside(box.top, viewport.height, size.height), left: box.left - CARD_GAP - size.width };
    }
    const left = inside(box.left, viewport.width, size.width);
    if (viewport.height - box.bottom - 2 * CARD_GAP >= size.height) {
        return { top: box.bottom + CARD_GAP, left };
    }
    return { top: Math.max(CARD_GAP, box.top - CARD_GAP - size.height), left };
}
