/*
 * The view object: the report as JSON (rows, columns, values, filters, derived fields, sort, totals,
 * collapsed groups, display and chart, formatting). It is the preset, the template and the undo state
 * at once, and it is user input: it may come from a browser, a file or a URL. normalize() therefore
 * only resolves names against the schema and fixed lists, copies known keys into a new object and
 * drops everything else; nothing in a view is ever evaluated, and a bad view never throws.
 *
 * Pipeline: JSON round trip with a size limit -> migrate() to the current version -> one normalizer
 * per section. Each section reports what it drops as an issue { path, message }.
 */

import { AGGREGATOR_ALIASES, AGGREGATOR_NAMES, aggregatorFits, aggregatorOf } from "./aggregators.js";
import { DERIVED } from "./derive.js";
import { PivotkitError } from "./errors.js";
import { suggester } from "./hints.js";
import { resolveLimits } from "./limits.js";
import { migrate1 } from "./migrate-1.js";
import { textKey } from "./text-key.js";
import { foldText } from "./text-match.js";
import { cut, get, isPlainObject, optionsOf, quoted, shown } from "./util.js";
import { issueList, issueOf } from "./view-issues.js";
import { OPTIONAL_KEYS, VIEW_KEYS, VIEW_VERSION, emptyView } from "./view-shape.js";
import { SECTIONS } from "./view-sections.js";

export { VIEW_ISSUE_CODES, VIEW_ISSUES, issueOf } from "./view-issues.js";
export { VIEW_KEYS, VIEW_VERSION, emptyView };
export {
    AXES, CHART_AXIS_LABELS, CHART_GROUP_LABELS, CHART_LABEL_POSITIONS, CHART_LEGENDS, CHART_TOOLTIPS,
    CHART_TYPES, CHART_VALUE_LABELS, CHART_ZOOMS, COLOR, COLOR_SCALE_MAX, CONDITIONAL_TYPES, DISPLAY_MODES,
    SLICE_CHART_TYPES, SORT_BY, SORT_ORDERS
} from "./view-shape.js";

/**
 * @typedef {{ field?: string, value?: string | number, agg?: string, type?: string, max?: number, zone?: string, suggestion?: string, allowed?: string }} IssueParams
 * @typedef {(field: string, code: "itemCase" | "sortNoItems") => boolean} ItemHints  a host's answer whether a field's items are
 *   looked up for an issue of this code; only true is a yes
 * @typedef {{ path: string, message: string, code?: string, severity?: "error" | "warning", params?: IssueParams }} Issue  what was
 *   dropped or changed: where (`path`), an English message for developers, and with normalize() a
 *   `code` of VIEW_ISSUE_CODES, its `severity` and the `params` its text needs
 * @typedef {{ field: string | null, agg: string }} ValueRef  a measure by field and aggregator
 * @typedef {{ type: string, axis: "rows" | "cols" }} ShowAs
 * @typedef {{ type: "colorScale", colors: string[], midpoint?: number } | { type: "dataBar", color: string | null }} Conditional
 * @typedef {{ field: string | null, agg: string, format: string | null, label: string | null,
 *   showAs: ShowAs | null, conditional: Conditional | null }} ValueSpec
 * @typedef {{ field: string, type: string, items?: any[], op?: string, value?: any, value2?: any,
 *   count?: number, bottom?: boolean, by?: ValueRef, unit?: string, anchor?: string, not?: boolean,
 *   blanks?: "exclude" | "include" | "only", on?: "value" | "label", precision?: string, ties?: "first" | "all",
 *   direction?: string, calendar?: boolean, includeCurrent?: boolean,
 *   match?: { case: "insensitive" | "sensitive", whitespace: "collapse" | "exact" } }} FilterSpec  one
 *   condition (filters.js FILTERS): `in` items; `blank`; `text` op, value, on, match; `compare` op,
 *   value and value2 (a number or a calendar day "2022-03-01"); `relative` unit and count, `anchor`
 *   "latest" when the range ends with the data's latest date instead of today; `top` by, count,
 *   bottom; `value` by, op, value, value2. Item filters have `not` (inverts the items with a value)
 *   and `blanks` (what happens to the blank items), a value condition has `not`
 * @typedef {{ name: string, field: string, by: string, size?: number, origin?: number }} DerivedSpec
 * @typedef {{ field: string, by: "label" | "value" | "custom", order: "asc" | "desc", value?: ValueRef, items?: any[], column?: any[] }} SortSpec
 * @typedef {{ type: string, stacked: boolean, horizontal: boolean, valueLabels: string, legend: string,
 *   title: string | null, smooth: boolean, axisLabels: string, groupLabels: string, labelPosition: string, tooltip: string,
 *   zoom: string, stackPercent: boolean, hidden: string[],
 *   referenceLines: { average: boolean, trend: boolean, target: number | null, extremes: boolean },
 *   colors: Array<{ name: string, color: string }>, tooltipShare: boolean }} ChartSpec  the chart
 *   type and how it is drawn: value labels (CHART_VALUE_LABELS) and, on a pie or donut, where they go
 *   (CHART_LABEL_POSITIONS), legend (CHART_LEGENDS), a title over the
 *   chart, smooth lines (line, area), the category axis labels (CHART_AXIS_LABELS), and with two or more
 *   row fields the first one's items as group labels under the axis (CHART_GROUP_LABELS), what the
 *   tooltip covers (CHART_TOOLTIPS), the zoom slider (CHART_ZOOMS), bars and areas stacked to 100 %
 *   (stackPercent), the legend entries hidden (series, or slices of a pie), by name, the reference
 *   lines and the high and low points (`extremes`) of bars, lines and areas (referenceLineRules), a
 *   fixed colour per series or slice by name
 *   (`colors`, #rgb or #rrggbb) and the share of the total in the tooltip (`tooltipShare`)
 *   custom: `items` first in their order (reversed for "desc"), the rest after them by label; without
 *   `items` the field's own order (Column.order, #1410);
 *   value: a field on Rows by `value`, over the whole row, or with `column` (the column's items,
 *   outermost first) by that column's values
 *
 * @typedef {object} View
 * @property {number} version
 * @property {string[]} rows
 * @property {string[]} cols
 * @property {ValueSpec[]} values
 * @property {FilterSpec[]} filters
 * @property {DerivedSpec[]} derived
 * @property {SortSpec[]} sort
 * @property {{ grandTotalRow: boolean, grandTotalColumn: boolean, rowSubtotals: boolean, colSubtotals: boolean }} totals  all on
 *   by default except the column subtotals; without values toGrid() draws none (a total carries no
 *   number then), and a group with one child has no subtotal
 * @property {{ rows: any[][], cols: any[][] }} collapsed
 * @property {"table" | "chart" | "both"} display  "both": the table and the chart side by side (a narrow report shows the table)
 * @property {ChartSpec} chart
 * @property {{ locale: string | null, timeZone: string | null, weekStart: number }} formatting  timeZone: the zone the
 *   report was made for; the host passes it to encode(), computePivot() reports a mismatch; weekStart:
 *   the first day of a week for relative ranges in weeks, 1 (Monday, the default) to 7 (Sunday)
 * @property {Record<string, string>} [fieldLabels]  names of the report's own for fields, by the field's
 *   name: shown instead of the field's name (or a host's display name) in the headers, the chart and
 *   the exports. Only in a view that has one, so a reader that predates the key reads the others as before
 */

// ---- migration ----

/**
 * One step per version: MIGRATIONS[n] turns a version-n view into a version-(n + 1) view. When the
 * view changes incompatibly, VIEW_VERSION goes up and the step that converts old views is added here,
 * in a module of its own (migrate-1.js: version 1's filters in version 2's condition shape).
 * @type {Readonly<Record<number, (raw: Record<string, unknown>) => Record<string, unknown>>>}
 */
export const MIGRATIONS = Object.freeze({ 1: migrate1 });

/**
 * Brings a parsed view to the current version. A view without a version is read as version 1, the
 * first (hand-written JSON of version 1 keeps working; the step to version 2 leaves version 2's shapes
 * as they are). A view of a newer version than this package knows is refused (view null), never read
 * as an older one: saving it again would silently drop what the newer version added.
 * @param {unknown} raw  a parsed view object
 * @returns {{ view: Record<string, unknown> | null, issues: Issue[] }}
 */
export function migrate(raw) {
    return runMigrations(raw, MIGRATIONS, VIEW_VERSION);
}

/**
 * The migration pipeline with its steps and target version as arguments, so it can be tested before
 * the first real step exists.
 * @param {unknown} raw
 * @param {Readonly<Record<number, (raw: Record<string, unknown>) => Record<string, unknown>>>} steps
 * @param {number} target
 */
export function runMigrations(raw, steps, target) {
    const issues = [];
    if (!isPlainObject(raw)) {
        return { view: null, issues: [issueOf("", "not a view object", "notView")] };
    }
    const version = get(raw, "version") ?? 1;
    if (!Number.isInteger(version) || version < 1) {
        return { view: null, issues: [issueOf("version", `unknown version ${quoted(version)}`, "badVersion", { value: shown(version) })] };
    }
    if (version > target) {
        return {
            view: null,
            issues: [issueOf("version", `version ${version} is newer than this pivotkit-core reads (${target}); update pivotkit-core`, "newerVersion", { value: version, max: target })]
        };
    }
    let view = /** @type {Record<string, unknown>} */ (raw);
    for (let v = version; v < target; v++) {
        const step = steps[v];
        if (typeof step !== "function") {
            return { view: null, issues: [issueOf("version", `no migration from version ${v}`, "noMigration", { value: v })] };
        }
        view = step(view);
    }
    return { view: { ...view, version: target }, issues };
}

/** Accepts an encoded data set, a schema { fields } or an array of fields. */
function schemaFields(schema) {
    const fields = Array.isArray(schema) ? schema : schema && Array.isArray(schema.fields) ? schema.fields : schema && schema.schema ? schema.schema.fields : [];
    return fields
        .filter((f) => f && typeof f.name === "string")
        .map((f) => ({ name: f.name, type: typeof f.type === "string" ? f.type : "string" }));
}

/**
 * Top-level keys other pivot tools use for a key of a view, too far from it in spelling for closest()
 * to find ("columns" is three edits from "cols"): the hint of an unknown key names the view's own.
 */
const KEY_SYNONYMS = Object.freeze({ columns: "cols", column: "cols", measures: "values", measure: "values", aggregations: "values", filter: "filters", sorting: "sort" });

/**
 * "Did you mean" for one check: `{ suggestion }` with the name of `candidates` closest to `name`, else
 * nothing. All of a check's hints share one bound (suggester()).
 * @returns {(name: unknown, candidates: readonly string[]) => { suggestion?: string }}
 */
function suggestions() {
    const nearest = suggester();
    return (name, candidates) => {
        const suggestion = nearest(name, candidates);
        return suggestion === null ? {} : { suggestion };
    };
}

/** The hint for an unknown aggregator: its alias, else the closest name. */
function suggestAggregator(agg, suggest) {
    const alias = typeof agg === "string" && Object.hasOwn(AGGREGATOR_ALIASES, agg.trim().toLowerCase()) ? AGGREGATOR_ALIASES[agg.trim().toLowerCase()] : null;
    return alias ? { suggestion: alias } : suggest(agg, AGGREGATOR_NAMES);
}

/** The most distinct items of a text field the item hints (itemCase) look through. */
const HINT_ITEMS = 100_000;

/**
 * What the sections share: the limits, the fields by lower-case name, and the ways to report.
 * @param {unknown} schema
 * @param {import("./limits.js").Limits} limits
 * @param {(issue: Issue) => void} add  issueList().add
 * @param {boolean} strict  validate(): also the warnings that only a strict check gives
 * @param {ItemHints} itemHints  whether a field's items are looked up for an issue of this code: a host
 *   that keeps a field's values back says no, so neither the issues, their count nor the time tell of
 *   its items. Asked once per field and code
 * @param {ReturnType<typeof suggestions>} suggest
 */
function context(schema, limits, add, strict, itemHints, suggest) {
    const fields = new Map(schemaFields(schema).map((f) => [f.name.toLowerCase(), f]));
    const fieldNames = [...fields.values()].map((f) => f.name);
    // the text items of a field, as they are and by their folded text, built on first use: only
    // encoded data has items
    const textItems = new Map();
    const data = /** @type {any} */ (schema);
    const hasItems = Boolean(data) && !Array.isArray(data) && typeof data.column === "function";
    const itemsOf = (name) => {
        if (!textItems.has(name)) {
            const column = hasItems && itemHints(name, "itemCase") === true ? data.column(name) : undefined;
            textItems.set(name, column && column.type === "string" && column.dict.length <= HINT_ITEMS ? { exact: new Set(column.dict.map(textKey)), byFold: new Map(column.dict.map((v) => [textKey(foldText(v)), v])) } : null);
        }
        return textItems.get(name);
    };
    const ctx = {
        limits,
        fields,
        strict,
        issue: (path, message, code, params) => {
            add(issueOf(path, message, code, params));
        },
        warn: (path, message, code, params) => {
            add(issueOf(path, message, code, params, "warning"));
        },
        /** An unknown field, with the closest field's name when one is close. */
        suggest,
        unknownField: (path, name) =>
            name === undefined
                ? ctx.issue(path, "names no field", "unknownField", { field: "" })
                : ctx.issue(path, `unknown field ${quoted(name)}`, "unknownField", { field: shown(name), ...suggest(name, fieldNames) }),
        /** Warns about each key of `obj` (a part of the view) that is not of `allowed`. */
        keys: (obj, allowed, path) => {
            if (!isPlainObject(obj)) {
                return;
            }
            for (const key of Object.keys(obj)) {
                if (!allowed.includes(key)) {
                    ctx.warn(`${path}.${cut(key, 100)}`, "unknown key", "unknownKey", { value: shown(key), ...suggest(key, allowed) });
                }
            }
        },
        /**
         * validate() only: a sort in the field's own order while the data gives the field none. The sort
         * stays in the view, as data with more months may bring the order back. A grouping is no column
         * of the data and always has an order: the calendar's, or its numbers'.
         */
        ownOrderHint: (field, path) => {
            const column = strict && hasItems && itemHints(field, "sortNoItems") === true ? data.column(field) : null;
            if (column && !column.order) {
                ctx.warn(path, `"${field}" has no order of its own in the data and the sort lists no items: it sorts by label`, "sortNoItems", { field });
            }
        },
        /**
         * Warns when a text item of a field is no item of the data but folds to one (another case, a
         * no-break space): the data's item is the suggestion.
         */
        itemHint: (field, item, path) => {
            if (typeof item !== "string") {
                return;
            }
            const items = itemsOf(field.name);
            const match = items && !items.exact.has(textKey(item)) ? items.byFold.get(textKey(foldText(item))) : undefined;
            if (match !== undefined) {
                // the item meant is the suggestion, which front ends show as their "did you mean"
                ctx.warn(path, `item ${quoted(item)} is no item of "${field.name}": the data spells it otherwise`, "itemCase", { field: field.name, value: shown(item), suggestion: match });
            }
        },
        text: (value) => {
            if (typeof value !== "string") {
                return null;
            }
            const t = value.trim();
            return t === "" || t.length > limits.name ? null : t;
        },
        resolve: (name) => (typeof name === "string" && name.length <= limits.name ? fields.get(name.trim().toLowerCase()) : undefined),
        resultType: (ref) => aggregatorOf(ref.agg).resultType(ref.field ? fields.get(ref.field.toLowerCase()).type : "number"),
        defaultRef: (view) => (view.values.length ? { field: view.values[0].field, agg: view.values[0].agg } : { field: null, agg: "count" }),
        valueRef: (ref, path, keys = VIEW_KEYS.valueRef) => {
            if (!isPlainObject(ref)) {
                ctx.issue(path, "not a value reference", "notValueRef");
                return null;
            }
            ctx.keys(ref, keys, path);
            const agg = get(ref, "agg");
            const fieldName = get(ref, "field");
            const f = fieldName === null || fieldName === undefined ? null : ctx.resolve(fieldName);
            if (!aggregatorOf(agg)) {
                ctx.issue(path, `unknown aggregator ${quoted(agg)}`, "unknownAggregator", { value: shown(agg), ...suggestAggregator(agg, suggest) });
                return null;
            }
            if (f === undefined) {
                ctx.unknownField(path, fieldName);
                return null;
            }
            if (f === null && agg !== "count") {
                ctx.issue(path, `${agg} needs a field`, "aggregatorNeedsField", { agg });
                return null;
            }
            if (f && !aggregatorFits(agg, f.type)) {
                ctx.issue(path, `${agg} does not work on the ${f.type} field "${f.name}"`, "aggregatorType", { agg, type: f.type, field: f.name });
                return null;
            }
            return { field: f ? f.name : null, agg };
        }
    };
    return ctx;
}

/**
 * Normalizes a view against a schema: names are resolved case-insensitively to the data's spelling,
 * unknown fields, aggregators, formats and keys are dropped, missing parts get their defaults. Never
 * throws on a bad view; anything that is not a view becomes the empty view. Every change is an issue.
 *
 * @param {unknown} input  a view object or its JSON text
 * @param {unknown} schema  encoded data, { fields: [{ name, type }] } or the fields array
 * @param {{ limits?: Partial<import("./limits.js").Limits>, itemHints?: ItemHints }} [options]
 * @returns {{ view: View, issues: Issue[] }}
 */
export function normalize(input, schema, options) {
    options = optionsOf(options, "normalize");
    return check(input, schema, options, false);
}

/** The itemHints of the options: a function, by default yes for every field. */
function itemHintsOf({ itemHints = () => true }) {
    if (typeof itemHints !== "function") {
        throw new PivotkitError("INVALID_OPTION", "options.itemHints must be a function of a field's name and an issue's code");
    }
    return itemHints;
}

/** normalize() and validate(): `strict` adds the warnings only a strict check gives. */
function check(input, schema, options, strict) {
    const limits = resolveLimits(options);
    const view = emptyView();
    const refuse = (path, message, code, params) => ({ view, issues: [issueOf(path, message, code, params)] });

    // A JSON round trip with a size limit: no functions, getters, cycles or prototypes survive.
    let parsed;
    try {
        const json = typeof input === "string" ? input : JSON.stringify(input);
        if (typeof json !== "string") {
            return refuse("", "not a view object", "notView");
        }
        if (json.length > limits.json) {
            return refuse("", `larger than ${limits.json} characters`, "tooLarge", { max: limits.json });
        }
        parsed = JSON.parse(json);
    } catch {
        return refuse("", "not valid JSON", "notJson");
    }
    const issues = issueList();
    const migrated = migrate(parsed);
    migrated.issues.forEach(issues.add);
    if (migrated.view === null) {
        return { view, issues: issues.done() };
    }
    const raw = migrated.view;
    const suggest = suggestions();
    for (const key of Object.keys(raw)) {
        if (!Object.hasOwn(view, key) && !OPTIONAL_KEYS.includes(key)) {
            issues.add(issueOf(cut(key, 100), "unknown key", "unknownKey", { value: shown(key), ...(Object.hasOwn(KEY_SYNONYMS, key.toLowerCase()) ? { suggestion: KEY_SYNONYMS[key.toLowerCase()] } : suggest(key, VIEW_KEYS.view)) }));
        }
    }
    const ctx = context(schema, limits, issues.add, strict, itemHintsOf(options), suggest);
    for (const section of SECTIONS) {
        section(raw, view, ctx);
    }
    return { view, issues: issues.done() };
}

/**
 * Checks a view strictly: what normalize() would drop or change is an error, what it uses but may not
 * be what was meant is a warning (with the warnings only a strict check gives). Valid without errors.
 * @param {unknown} input
 * @param {unknown} schema
 * @param {{ limits?: Partial<import("./limits.js").Limits>, itemHints?: ItemHints }} [options]
 * @returns {{ valid: boolean, errors: Issue[], warnings: Issue[] }}
 */
export function validate(input, schema, options) {
    options = optionsOf(options, "validate");
    const { issues } = check(input, schema, options, true);
    const errors = issues.filter((i) => i.severity !== "warning");
    return { valid: errors.length === 0, errors, warnings: issues.filter((i) => i.severity === "warning") };
}

/**
 * The fields of a view including its derived fields: [{ name, type, derived? }].
 * @param {View} view  a normalized view
 * @param {unknown} schema
 */
export function viewFields(view, schema) {
    return schemaFields(schema).concat(
        (view.derived || []).map((d) => ({ name: d.name, type: DERIVED[d.by].type, derived: true }))
    );
}
