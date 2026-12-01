/*
 * What "Show me" of a help topic does in the report as it is now (help-topics.js has the topics): the
 * control it opens with a click, as a reader would (a field's chip, Export, Views), the control it
 * marks there once the menu shows it (its key: HelpContext's `guide`, help.js), the step the card
 * beside it says, and what has to open first (the zones folded away, the field list folded to its
 * rail or in its drawer). Where the report has nothing to show (no field in Rows), the sentence that
 * says so instead. Pure, tested without a DOM; help-guide.jsx runs it. An own question of the host's
 * rings an element of the page instead (hostElement).
 *
 * Controls are found as the browser tests find them, by their test ids and zones (`open`, a selector
 * inside the report); `at` picks one of several matches (the second chip of Rows).
 */

import { filterZoneFields } from "./view-ops.js";

/**
 * @typedef {object} ShowState
 * @property {any} view
 * @property {(field: string) => string} typeOf  a field's type ("date", "number", "string")
 * @property {string[]} fields  the data's fields, in the field list's order
 * @property {"table" | "chart" | "both"} display  what the result shows
 * @property {{ drillDown: boolean, save: boolean, link: boolean, import: boolean, viewsInMore: boolean, dataInMore: boolean }} features
 *   what the report offers, and which toolbar buttons are in More now
 */

/**
 * @typedef {object} ShowPlan
 * @property {string} [none]  the key of HELP_TEXTS' sentence: nothing to show
 * @property {"zones" | "fields" | null} [first]  what opens before: the zones, the field list
 * @property {string | null} [open]  the control a click opens (a selector inside the report)
 * @property {number} [at]  which of the matches of `open`
 * @property {string} [mark]  the key of the control marked
 * @property {number} [step]  the step the card says (its index in the topic's steps)
 * @property {string} [field]  the field the steps are about
 */

/** A field name inside a selector's quoted attribute value: quotes, backslashes and line breaks escaped as CSS writes them. */
const quoted = (/** @type {string} */ text) => text.replace(/["\\]/g, "\\$&").replace(/[\n\r\f]/g, (c) => `\\${c.charCodeAt(0).toString(16)} `);

/** The menu button ("⋯") of a field in the field list. */
const fieldMenu = (/** @type {string} */ field) => `[data-testid="field-menu-${quoted(field)}"]`;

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
 * "Show me" on a chip's menu: opens it and marks a topic's row, or says there is no such field.
 * @param {{ zone: string, at: number, field: string } | null} found
 * @param {string} topic
 * @param {string} none
 * @returns {ShowPlan}
 */
function chipPlan(found, topic, none, step = 1) {
    return found ? { first: "zones", open: chip(found.zone), at: found.at, mark: `topic-${topic}`, step, field: found.field } : { none };
}

/** The fields placed anywhere in the view. */
const placed = (view) => new Set([...view.rows, ...view.cols, ...view.values.map((v) => v.field), ...filterZoneFields(view)]);

/** Whether a field is a date. @param {ShowState} state @param {string} field */
const isDate = ({ typeOf }, field) => typeOf(field) === "date";

/** A field of the field list's: the first one not placed (any for none), into Rows. @type {(state: ShowState) => ShowPlan} */
function addField({ view, fields }) {
    const used = placed(view);
    const field = fields.find((f) => !used.has(f)) ?? fields[0];
    return field === undefined ? { none: "noField" } : { first: "fields", open: fieldMenu(field), mark: `field-rows-${field}`, step: 1, field };
}

/** A date in Rows or Columns, else the field list's date into Filters. @type {(state: ShowState) => ShowPlan} */
function dateRange(state) {
    const found = onAxis(state.view, (f) => isDate(state, f));
    if (found) {
        return chipPlan(found, "filter", "noDate");
    }
    const field = state.fields.find((f) => isDate(state, f));
    return field === undefined ? { none: "noDate" } : { first: "fields", open: fieldMenu(field), mark: `field-filter-${field}`, step: 2, field };
}

/**
 * What "Show me" does, by topic: a function of the report as it is now.
 * @type {Readonly<Record<string, (state: ShowState) => ShowPlan>>}
 */
const PLANS = Object.freeze({
    "add-field": addField,
    filter: ({ view }) => chipPlan(onAxis(view, () => true), "filter", "noAxis"),
    "top-n": ({ view }) => chipPlan(onAxis(view, () => true, ["rows"]), "top", "noRows"),
    "sort-value": ({ view }) => (view.values.length ? chipPlan(onAxis(view, () => true), "sortValue", "noAxis") : { none: "noValue" }),
    "group-dates": (state) => chipPlan(onAxis(state.view, (f) => isDate(state, f)), "group", state.fields.some((f) => isDate(state, f)) ? "noDateAxis" : "noDate"),
    "date-range": dateRange,
    percent: ({ view }) => (view.values.length ? { first: "zones", open: chip("values"), at: 0, mark: "topic-showAs", step: 1, field: view.values[0].field } : { none: "noValue" }),
    // the table shown: its tab; a chart shown: its settings, at the chart's type
    chart: ({ display }) => (display === "table" ? { open: null, mark: "show-chart", step: 0 } : { open: `[data-testid="${display === "both" ? "chart-settings" : "view-settings"}"]`, mark: "chart-types", step: 1 }),
    // a number of the table (the one the arrow keys start from: help-guide.jsx), or the tab Table
    "drill-down": ({ view, display }) => (!view.values.length ? { none: "noValue" } : { open: null, mark: display === "chart" ? "show-table" : "value-cell", step: 0 }),
    export: () => ({ open: '[data-testid="export"]', mark: "export-xlsx", step: 0 }),
    // Views, or More where its entry is: the button is in More now
    share: ({ features }) => (features.viewsInMore ? { open: '[data-testid="more"]', mark: "more-views", step: 0 } : { open: '[data-testid="views"]', mark: features.save ? "save-as" : "copy-link", step: features.save ? 0 : 1 }),
    "load-data": ({ features }) => (features.dataInMore ? { open: '[data-testid="more"]', mark: "more-data", step: 0 } : { open: '[data-testid="data"]', mark: "load-file", step: 0 })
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
 * The steps of a topic the report offers (a step that `needs` saving or a link only with it).
 * @param {import("./help-topics.js").HelpTopic} topic
 * @param {ShowState["features"]} features
 */
export const offeredSteps = (topic, features) => topic.steps.filter((s) => !s.needs || features[s.needs]);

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
