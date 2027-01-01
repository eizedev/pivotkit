// Each section reads its part of the migrated view, writes to the new view and reports issues
// through the context shared by the sections (view.js).
import { aggregatorOf } from "./aggregators.js";
import { DERIVED, MIN_BIN_SIZE } from "./derive.js";
import { FILTERS, FILTER_TYPES_V1, fieldKinds, fieldTypeHint, itemFor, readItem } from "./filters.js";
import { isFormat } from "./format.js";
import { ITEM_LENGTH } from "./limits.js";
import { SHOW_AS } from "./show-as.js";
import { textKey } from "./text-key.js";
import { canonicalTimeZone } from "./time.js";
import { canonicalLocale, cut, finite, get, isPlainObject, quoted, shown } from "./util.js";
import {
    AXES, CHART_AXIS_LABELS, CHART_GROUP_LABELS, CHART_LABEL_POSITIONS, CHART_LEGENDS, CHART_TOOLTIPS,
    CHART_TYPES, CHART_VALUE_LABELS, CHART_ZOOMS, COLOR_SCALE_MAX, DISPLAY_MODES, SORT_BY, SORT_ORDERS, VIEW_KEYS, isColor
} from "./view-shape.js";

function oneOf(value, allowed, fallback) {
    return typeof value === "string" && allowed.includes(value) ? value : fallback;
}

/**
 * oneOf, and a value given but not allowed is reported: an error (null too), or with `warn` a warning,
 * for a setting older readers dropped without a word (a sort's by and order, an axis), where null
 * counts as not given, as for a switch.
 */
function choice(value, allowed, fallback, ctx, path, warn) {
    const out = oneOf(value, allowed, fallback);
    if (value !== undefined && out !== value && !(warn && value === null)) {
        (warn ? ctx.warn : ctx.issue)(path, `unknown ${path.split(".").pop()} ${quoted(value)}`, "unknownSetting", { value: shown(value) });
    }
    return out;
}

/** A switch: true or false; anything else given is a warning and the fallback used (null counts as not given). */
function bool(value, fallback, ctx, path) {
    if (typeof value === "boolean") {
        return value;
    }
    if (value !== undefined && value !== null) {
        ctx.issue(path, "not true or false", "notSwitch", { value: shown(value) });
    }
    return fallback;
}

/**
 * A warning for a section given at `path` that is no object (null counts as not given). The section
 * reads as empty then: get() and ctx.keys() read only an object.
 */
function checkSection(value, path, ctx) {
    if (value !== undefined && value !== null && !isPlainObject(value)) {
        ctx.issue(path, "not an object", "notSection", { value: shown(value) });
    }
}

/**
 * Walks a list section: reports a non-list, cuts it at `max` and reports that, calls `each` per
 * entry with its path.
 */
function listOf(raw, key, max, ctx, each) {
    const list = key.split(".").reduce((obj, k) => get(obj, k), raw);
    if (list === undefined) {
        return;
    }
    if (!Array.isArray(list)) {
        ctx.issue(key, "not a list", "notList");
        return;
    }
    list.slice(0, max).forEach((entry, i) => each(entry, `${key}[${i}]`, i));
    if (list.length > max) {
        ctx.issue(key, `more than ${max} entries`, "tooMany", { max });
    }
}

// ---- sections ----

/** Derived fields go first: the other sections may name them. */
function derivedSection(raw, view, ctx) {
    listOf(raw, "derived", ctx.limits.derived, ctx, (d, path) => {
        ctx.keys(d, VIEW_KEYS.derived, path);
        const name = ctx.text(get(d, "name"));
        const source = ctx.fields.get(String(get(d, "field") ?? "").toLowerCase());
        const by = get(d, "by");
        const unit = typeof by === "string" && Object.hasOwn(DERIVED, by) ? DERIVED[by] : null;
        if (!name) {
            return ctx.issue(path, "needs a name", "groupingNoName");
        }
        if (ctx.fields.has(name.toLowerCase())) {
            return ctx.issue(path, `name "${name}" is already a field`, "groupingNameTaken", { field: name });
        }
        if (!source || source.derived) {
            return ctx.issue(path, "unknown source field", "groupingNoSource", { field: shown(get(d, "field")) });
        }
        if (!unit) {
            return ctx.issue(path, "unknown grouping", "groupingUnknown", { value: shown(by) });
        }
        if (source.type !== unit.source) {
            return unit.source === "number" ? ctx.issue(path, "bins need a number field", "binsNeedNumber", { field: source.name }) : ctx.issue(path, "date grouping needs a date field", "groupingNeedsDate", { field: source.name });
        }
        const spec = { name, field: source.name, by };
        if (by === "bin") {
            const size = finite(get(d, "size"));
            if (size === null || size < MIN_BIN_SIZE) {
                return ctx.issue(path, `bins need a size of at least ${MIN_BIN_SIZE}`, "binSize");
            }
            spec.size = size;
            spec.origin = finite(get(d, "origin")) ?? 0;
        }
        view.derived.push(spec);
        ctx.fields.set(name.toLowerCase(), { name, type: unit.type, derived: true });
    });
}

/** Rows and columns: each field once, in one axis only. */
function axesSection(raw, view, ctx) {
    const placed = new Set();
    for (const axis of AXES) {
        listOf(raw, axis, ctx.limits.axisFields, ctx, (name, path) => {
            const f = ctx.resolve(name);
            if (!f) {
                return ctx.unknownField(path, name);
            }
            if (placed.has(f.name)) {
                return ctx.issue(path, `"${f.name}" is already placed`, "placedTwice", { field: f.name });
            }
            placed.add(f.name);
            view[axis].push(f.name);
        });
    }
}

function conditionalOf(cond, path, ctx) {
    const type = get(cond, "type");
    if (type === "colorScale" || type === "dataBar") {
        ctx.keys(cond, VIEW_KEYS.conditional[type], path);
    }
    if (type === "colorScale") {
        const colors = get(cond, "colors");
        const list = Array.isArray(colors) ? colors.filter(isColor).slice(0, COLOR_SCALE_MAX) : [];
        // an empty list is the theme's scale, as no list is: normalize writes it so, and a normalized
        // view must pass normalize again unchanged
        if (Array.isArray(colors) && colors.length > 0 && (list.length !== colors.length || list.length < 2)) {
            ctx.issue(`${path}.colors`, "two or three colours as #rgb or #rrggbb", "colorScaleColors");
        }
        // the middle colour has a value only where there are three
        const midpoint = get(cond, "midpoint");
        const ok = Number.isFinite(midpoint) && list.length === 3;
        if (midpoint !== undefined && midpoint !== null && !ok) {
            ctx.issue(`${path}.midpoint`, "a number, for a view that names three colours", "scaleMidpoint");
        }
        return { type, colors: list.length >= 2 ? list : [], ...(ok ? { midpoint } : {}) };
    }
    if (type === "dataBar") {
        const color = get(cond, "color");
        const ok = isColor(color);
        if (color !== undefined && color !== null && !ok) {
            ctx.issue(`${path}.color`, "a colour as #rgb or #rrggbb", "dataBarColor");
        }
        return { type, color: ok ? color : null };
    }
    ctx.issue(path, `unknown conditional format ${quoted(type)}`, "unknownConditional", { value: shown(type) });
    return null;
}

function showAsOf(showAs, ref, path, ctx) {
    const s = typeof showAs === "string" ? { type: showAs } : showAs;
    ctx.keys(s, VIEW_KEYS.showAs, path);
    const type = get(s, "type");
    const def = typeof type === "string" && Object.hasOwn(SHOW_AS, type) ? SHOW_AS[type] : null;
    if (!def) {
        ctx.issue(path, `unknown show-as ${quoted(type)}`, "unknownShowAs", { value: shown(type) });
        return null;
    }
    if (def.additive && !aggregatorOf(ref.agg).additive) {
        // a running total of averages or medians adds up numbers that do not add up
        ctx.issue(path, `${type} needs an aggregator that adds up (sum or count), not ${ref.agg}`, "showAsNotAdditive", { value: type, agg: ref.agg });
        return null;
    }
    return { type, axis: choice(get(s, "axis"), AXES, "rows", ctx, `${path}.axis`, true) };
}

function valuesSection(raw, view, ctx) {
    listOf(raw, "values", ctx.limits.values, ctx, (v, path) => {
        const ref = ctx.valueRef(v, path, VIEW_KEYS.value);
        if (!ref) {
            return;
        }
        const numericResult = ctx.resultType(ref) === "number";
        const spec = { ...ref, format: null, label: null, showAs: null, conditional: null };
        const format = get(v, "format");
        if (format !== undefined && format !== null) {
            if (isFormat(format)) {
                spec.format = format.trim().toLowerCase();
            } else {
                ctx.issue(`${path}.format`, `unknown format ${quoted(format)}`, "unknownFormat", { value: shown(format) });
            }
        }
        const label = get(v, "label");
        if (label !== undefined && label !== null) {
            spec.label = ctx.text(label);
            if (spec.label === null) {
                ctx.issue(`${path}.label`, `not a text up to ${ctx.limits.name} characters`, "badLabel", { max: ctx.limits.name });
            }
        }
        const showAs = get(v, "showAs");
        if (showAs !== undefined && showAs !== null) {
            if (numericResult) {
                spec.showAs = showAsOf(showAs, ref, `${path}.showAs`, ctx);
            } else {
                ctx.issue(`${path}.showAs`, `${ref.agg} has no number to show as ${quoted(get(showAs, "type") ?? showAs)}`, "showAsNotNumber", { agg: ref.agg });
            }
        }
        const cond = get(v, "conditional");
        if (cond !== undefined && cond !== null) {
            if (numericResult) {
                spec.conditional = conditionalOf(cond, `${path}.conditional`, ctx);
            } else {
                ctx.issue(`${path}.conditional`, "conditional formatting needs a number value", "conditionalNotNumber", { agg: ref.agg });
            }
        }
        view.values.push(spec);
    });
}

/** Filters: the type's own normalizer from the FILTERS table does the rest. */
function filtersSection(raw, view, ctx) {
    listOf(raw, "filters", ctx.limits.filters, ctx, (flt, path) => {
        const f = ctx.resolve(get(flt, "field"));
        const type = get(flt, "type");
        const def = typeof type === "string" && Object.hasOwn(FILTERS, type) ? FILTERS[type] : null;
        if (!f) {
            return ctx.unknownField(path, get(flt, "field"));
        }
        if (!def) {
            const renamed = typeof type === "string" && Object.hasOwn(FILTER_TYPES_V1, type) ? { suggestion: FILTER_TYPES_V1[type] } : ctx.suggest(type, Object.keys(FILTERS));
            return ctx.issue(path, type === undefined ? `a filter needs a type: one of ${Object.keys(FILTERS).join(", ")}` : `unknown filter type ${quoted(type)}; the types: ${Object.keys(FILTERS).join(", ")}`, "unknownFilterType", { value: shown(type), ...renamed });
        }
        ctx.keys(flt, def.keys, path);
        if (!fieldKinds(f, view).some((kind) => def.fields.includes(kind))) {
            return ctx.issue(path, `a ${type} filter does not work on the ${f.type} field "${f.name}"`, "filterFieldType", { field: f.name, type: f.type, value: type, allowed: def.fields.join(", "), suggestion: fieldTypeHint(f.type) });
        }
        const spec = def.normalize(flt, { field: f.name, type }, f, path, ctx, view);
        if (spec) {
            view.filters.push(spec);
        }
    });
}

/** The items of a custom sort order: converted to the field's type, each once, at most `limits.items`. */
function customItems(items, f, path, ctx) {
    if (!Array.isArray(items)) {
        ctx.issue(path, "not a list", "notList");
        return null;
    }
    if (items.length > ctx.limits.items) {
        ctx.issue(path, `more than ${ctx.limits.items} items`, "tooManyItems", { max: ctx.limits.items });
    }
    const seen = new Set();
    const out = [];
    for (const item of items.slice(0, ctx.limits.items)) {
        const converted = readItem(f, item, path, ctx);
        if (converted !== undefined && !seen.has(converted)) {
            seen.add(converted);
            out.push(converted);
        }
    }
    return out;
}

/**
 * The column a row field's sort by a value goes by (#70): its items, one per column field from the
 * outermost, each read as that field's type. Only for a field on Rows sorted by a value; anything
 * else is said and left out, and the sort goes by the whole row.
 * @returns {unknown[] | null}
 */
function sortColumn(column, spec, f, view, path, ctx) {
    const why = spec.by !== "value" ? "a column only for a sort by a value" : !view.rows.includes(f.name) ? "a column only for a field on Rows" : view.cols.length === 0 ? "a column only with a field on Columns" : !Array.isArray(column) || column.length === 0 || column.length > view.cols.length ? `a list of one to ${view.cols.length} column items` : null;
    if (why) {
        ctx.issue(path, `${why}; the sort goes by the whole row`, "sortColumn");
        return null;
    }
    const items = [];
    for (let i = 0; i < column.length; i++) {
        const item = readItem(/** @type {any} */ (ctx.resolve(view.cols[i])), column[i], `${path}[${i}]`, ctx);
        if (item === undefined) {
            return null;
        }
        items.push(item);
    }
    return items;
}

/** Sort, one entry per field. */
function sortSection(raw, view, ctx) {
    const seen = new Set();
    listOf(raw, "sort", ctx.limits.sort, ctx, (s, path) => {
        ctx.keys(s, VIEW_KEYS.sort, path);
        const f = ctx.resolve(get(s, "field"));
        if (!f || seen.has(f.name)) {
            return f ? ctx.issue(path, `"${f.name}" is sorted twice`, "sortedTwice", { field: f.name }) : ctx.unknownField(path, get(s, "field"));
        }
        const by = choice(get(s, "by"), SORT_BY, "label", ctx, `${path}.by`, true);
        const spec = { field: f.name, by, order: choice(get(s, "order"), SORT_ORDERS, "asc", ctx, `${path}.order`, true) };
        if (by === "custom" && get(s, "items") === undefined) {
            // no items: the field's own order, which the data has, not the view (#1410)
            ctx.ownOrderHint(f.name, path);
        } else if (by === "custom") {
            const items = customItems(get(s, "items"), f, `${path}.items`, ctx);
            if (!items) {
                return;
            }
            spec.items = items;
        }
        if (by === "value") {
            const ref = get(s, "value") === undefined ? ctx.defaultRef(view) : ctx.valueRef(get(s, "value"), `${path}.value`);
            if (!ref) {
                return;
            }
            spec.value = ref;
        }
        const column = get(s, "column");
        if (column !== undefined) {
            const items = sortColumn(column, spec, f, view, `${path}.column`, ctx);
            if (items) {
                spec.column = items;
            }
        }
        seen.add(f.name);
        view.sort.push(spec);
    });
}

function totalsSection(raw, view, ctx) {
    const totals = get(raw, "totals");
    if (totals === undefined) {
        return;
    }
    if (!isPlainObject(totals)) {
        return ctx.issue("totals", "not an object", "badTotals");
    }
    ctx.keys(totals, VIEW_KEYS.totals, "totals");
    for (const key of Object.keys(view.totals)) {
        view.totals[key] = bool(get(totals, key), view.totals[key], ctx, `totals.${key}`);
    }
}

/** Collapsed groups: key paths of fields on the axis. */
function collapsedSection(raw, view, ctx) {
    const collapsed = get(raw, "collapsed");
    checkSection(collapsed, "collapsed", ctx);
    ctx.keys(collapsed, VIEW_KEYS.collapsed, "collapsed");
    for (const axis of AXES) {
        const types = view[axis].map((name) => ctx.fields.get(name.toLowerCase()).type);
        const seen = new Set();
        listOf(raw, `collapsed.${axis}`, ctx.limits.collapsed, ctx, (p) => {
            // the deepest level has nothing to collapse
            if (!Array.isArray(p) || p.length === 0 || p.length >= types.length) {
                return ctx.issue(`collapsed.${axis}`, `path ${quoted(p)} does not fit the ${axis}`, "collapsedPath");
            }
            const converted = p.map((v, level) => itemFor(types[level], v));
            if (converted.includes(undefined)) {
                return ctx.issue(`collapsed.${axis}`, `path ${quoted(p)} does not fit the field types`, "collapsedPath");
            }
            const key = JSON.stringify(converted);
            if (!seen.has(key)) {
                seen.add(key);
                view.collapsed[axis].push(converted);
            }
        });
    }
}

/**
 * A list at `key` of entries `read` takes (null: left out and reported), each once by its `id`
 * (without regard to case for colours), at most `limits.items`: the chart's hidden legend entries
 * (texts up to ITEM_LENGTH characters) and its colours (`{ name, color }`, the colour #rgb or #rrggbb).
 * @param {(entry: unknown, path: string) => { id: string, value: unknown } | null} read
 */
function listOnce(raw, key, ctx, read) {
    const out = new Map();
    listOf(raw, key, ctx.limits.items, ctx, (entry, path) => {
        const got = read(entry, path);
        if (!got) {
            return ctx.issue(path, "not a name, or no colour #rgb or #rrggbb", "unknownSetting", { value: shown(entry) });
        }
        if (!out.has(got.id)) {
            out.set(got.id, got.value);
        }
    });
    return [...out.values()];
}

const nameOf = (/** @type {unknown} */ name) => (typeof name === "string" && name.length <= ITEM_LENGTH ? name : null);

function displaySection(raw, view, ctx) {
    const display = get(raw, "display");
    view.display = choice(display, DISPLAY_MODES, view.display, ctx, "display");
    const chart = get(raw, "chart");
    checkSection(chart, "chart", ctx);
    ctx.keys(chart, VIEW_KEYS.chart, "chart");
    const flag = (key) => bool(get(chart, key), false, ctx, `chart.${key}`);
    const own = (key, allowed, fallback) => choice(get(chart, key), allowed, fallback, ctx, `chart.${key}`);
    const title = get(chart, "title");
    view.chart = {
        type: own("type", CHART_TYPES, view.chart.type),
        stacked: flag("stacked"),
        horizontal: flag("horizontal"),
        valueLabels: own("valueLabels", CHART_VALUE_LABELS, "auto"),
        legend: own("legend", CHART_LEGENDS, "auto"),
        title: title === undefined || title === null ? null : ctx.text(title),
        smooth: flag("smooth"),
        axisLabels: own("axisLabels", CHART_AXIS_LABELS, "auto"),
        groupLabels: own("groupLabels", CHART_GROUP_LABELS, "auto"),
        labelPosition: own("labelPosition", CHART_LABEL_POSITIONS, "outside"),
        tooltip: own("tooltip", CHART_TOOLTIPS, "auto"),
        zoom: own("zoom", CHART_ZOOMS, "auto"),
        stackPercent: flag("stackPercent"),
        hidden: listOnce(raw, "chart.hidden", ctx, (n) => (nameOf(n) === null ? null : { id: /** @type {string} */ (n), value: n })),
        referenceLines: referenceLinesOf(get(chart, "referenceLines"), ctx),
        colors: listOnce(raw, "chart.colors", ctx, (c, path) => {
            const name = nameOf(get(c, "name"));
            const color = get(c, "color");
            if (name === null || !isColor(color)) {
                return null;
            }
            // a key an entry does not have is said (unknownKey), the entry still used
            ctx.keys(c, VIEW_KEYS.color, path);
            return { id: textKey(name.toLowerCase()), value: { name, color } };
        }),
        tooltipShare: flag("tooltipShare")
    };
    if (title !== undefined && title !== null && view.chart.title === null && !(typeof title === "string" && title.trim() === "")) {
        ctx.issue("chart.title", `not a text up to ${ctx.limits.name} characters`, "badTitle", { max: ctx.limits.name });
    }
}

/**
 * chart.referenceLines: an average, a trend and the high and low points (extremes) switched on or off,
 * a target as a finite number or null.
 */
function referenceLinesOf(lines, ctx) {
    const path = "chart.referenceLines";
    checkSection(lines, path, ctx);
    ctx.keys(lines, VIEW_KEYS.referenceLines, path);
    const target = get(lines, "target");
    const flag = (key) => bool(get(lines, key), false, ctx, `${path}.${key}`);
    const out = { average: flag("average"), trend: flag("trend"), target: finite(target), extremes: flag("extremes") };
    if (target !== undefined && target !== null && out.target === null) {
        ctx.issue(`${path}.target`, `not a number ${JSON.stringify(shown(target))}`, "unknownSetting", { value: shown(target) });
    }
    return out;
}

function formattingSection(raw, view, ctx) {
    const formatting = get(raw, "formatting");
    checkSection(formatting, "formatting", ctx);
    ctx.keys(formatting, VIEW_KEYS.formatting, "formatting");
    const locale = get(formatting, "locale");
    if (locale !== undefined && locale !== null) {
        view.formatting.locale = canonicalLocale(locale);
        if (view.formatting.locale === null) {
            ctx.issue("formatting.locale", `unknown locale ${quoted(locale)}`, "unknownLocale", { value: shown(locale) });
        }
    }
    const weekStart = get(formatting, "weekStart");
    if (weekStart !== undefined && weekStart !== null) {
        if (Number.isInteger(weekStart) && weekStart >= 1 && weekStart <= 7) {
            view.formatting.weekStart = weekStart;
        } else {
            ctx.issue("formatting.weekStart", "the first day of a week is 1 (Monday) to 7 (Sunday)", "unknownSetting", { value: shown(weekStart) });
        }
    }
    const timeZone = get(formatting, "timeZone");
    if (timeZone !== undefined && timeZone !== null) {
        view.formatting.timeZone = canonicalTimeZone(timeZone);
        if (view.formatting.timeZone === null) {
            ctx.issue("formatting.timeZone", `unknown time zone ${quoted(timeZone)}`, "unknownTimeZone", { value: shown(timeZone) });
        }
    }
}

/**
 * Names of the report's own for fields (#158): each key a field of the data or a grouping, each name a
 * text up to the name limit, trimmed. Kept under the field's own spelling; none set, no key. A field
 * named twice (in another case) keeps the last name, with a warning; so does a name that another
 * field of the report also goes by (its own name or the view's for it, in any case or spacing),
 * since their headers read alike (#699).
 */
function fieldLabelsSection(raw, view, ctx) {
    const map = get(raw, "fieldLabels");
    if (map === undefined || map === null) {
        return;
    }
    if (!isPlainObject(map)) {
        return ctx.issue("fieldLabels", "not an object of field names and their names", "badLabel", { max: ctx.limits.name });
    }
    const keys = Object.keys(map);
    if (keys.length > ctx.limits.columns) {
        ctx.issue("fieldLabels", `more than ${ctx.limits.columns} names; the rest left out`, "tooMany", { max: ctx.limits.columns });
    }
    /** @type {Record<string, string>} */
    const out = {};
    /** the path of each field's name in the view, for its warnings */
    const pathOf = new Map();
    for (const key of keys.slice(0, ctx.limits.columns)) {
        const path = `fieldLabels.${cut(key, 100)}`;
        const f = ctx.resolve(key);
        if (!f) {
            ctx.unknownField(path, key);
            continue;
        }
        const text = ctx.text(map[key]);
        if (text === null) {
            ctx.issue(path, `not a text up to ${ctx.limits.name} characters`, "badLabel", { max: ctx.limits.name });
            continue;
        }
        if (Object.hasOwn(out, f.name)) {
            ctx.warn(path, `"${f.name}" is named twice; the last name is used`, "labelTwice", { field: f.name, value: shown(key) });
        }
        Object.defineProperty(out, f.name, { value: text, enumerable: true, writable: true, configurable: true });
        pathOf.set(f.name, path);
    }
    if (!Object.keys(out).length) {
        return;
    }
    view.fieldLabels = out;
    // the name each field of the report goes by (the view's for it, else its own), alike in case and
    // spacing: a name of two such fields is said at each name of the view's among them
    const alike = (text) => text.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
    const placed = new Set([...view.rows, ...view.cols, ...view.values.map((v) => v.field), ...view.filters.map((f) => f.field)].filter((name) => typeof name === "string"));
    /** @type {Map<string, string[]>} */
    const byName = new Map();
    for (const name of placed) {
        const key = alike(Object.hasOwn(out, name) ? out[name] : name);
        byName.set(key, [...(byName.get(key) ?? []), name]);
    }
    for (const [name, text] of Object.entries(out)) {
        const other = placed.has(name) ? byName.get(alike(text))?.find((n) => n !== name) : undefined;
        if (other !== undefined) {
            // the other field's own name reads as the name itself: said once
            const label = text.length > 100 ? shown(text) : text;
            const said = Object.hasOwn(out, other) ? `"${label}" is also the view's name for "${other}"` : `another field of the report is called "${label}" too`;
            ctx.warn(/** @type {string} */ (pathOf.get(name)), `${said}; the two headers read alike`, "labelTaken", { field: name, value: shown(text) });
        }
    }
}

/** In order: derived fields first, values before filters and sort (their default measure). */
export const SECTIONS = [derivedSection, axesSection, valuesSection, filtersSection, sortSection, totalsSection, collapsedSection, displaySection, formattingSection, fieldLabelsSection];
