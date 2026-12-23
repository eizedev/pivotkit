/*
 * Plain, structured summaries of a data set and of a view, for a person reading a log, an approver
 * and an LLM that writes or explains views: what fields there are and what a view does, as JSON with
 * one short `text` per part. The texts are English; describeView also writes German
 * (DESCRIBE_LABELS in describe-labels.js) and a locale's numbers, for pivotkit-report's HTML report.
 * Nothing is rendered; values from the data are data (an LLM's prompt should mark them as such),
 * capped in number and length.
 */

import { aggregatorsFor } from "./aggregators.js";
import { FILTERS } from "./filters.js";
import { DESCRIBE_LABELS, mergeWords, wordsProblem } from "./describe-labels.js";
import { isEncoded } from "./encode.js";
import { ITEM_LENGTH } from "./limits.js";
import { PivotkitError } from "./errors.js";
import { numberFormat } from "./intl.js";
import { fill, numberItemText, pluralForm } from "./labels.js";
import { get, isPlainObject, optionsOf, plainText, resolveLocale, separatorOf, shown } from "./util.js";
import { normalize, validate, viewFields } from "./view.js";
import { FIELD_TYPES } from "./view-file.js";

/** The most items a field's summary lists, and the characters of each. */
export const DESCRIBE_LIMITS = Object.freeze({ items: 20, text: 80 });

/** A value of the data as a summary writes it: a date as its ISO day or minute (one no date holds: its number), text capped. */
function valueText(value, type) {
    if (value === null || value === undefined) {
        return null;
    }
    if (type === "date" && typeof value === "number" && !Number.isNaN(new Date(value).getTime())) {
        const iso = new Date(value).toISOString();
        return iso.endsWith("T00:00:00.000Z") ? iso.split("T")[0] : iso.slice(0, -8);
    }
    const text = String(value);
    return text.length > DESCRIBE_LIMITS.text ? `${text.slice(0, DESCRIBE_LIMITS.text - 1)}…` : text;
}

/** The filter types that work on a field of a type (FILTERS' field-type matrix); a data set has no groupings. */
const filtersFor = (type) => Object.keys(FILTERS).filter((t) => FILTERS[t].fields.includes(type));

/**
 * A field's name in a summary's words and messages: without control, invisible or direction
 * characters (shown()), capped as a value is (a data set's names are data too).
 */
const nameText = (name) => /** @type {string} */ (valueText(shown(name), "string"));

/**
 * @typedef {object} FieldSummary
 * @property {string} name
 * @property {string} type
 * @property {number} [distinct]  distinct items (encoded data only)
 * @property {number} [blanks]  rows without a value (encoded data only)
 * @property {Array<string | number | boolean>} [items]  the first DESCRIBE_LIMITS.items items in the data's order
 * @property {string | number} [min]
 * @property {string | number} [max]
 * @property {string[]} aggregators  the aggregators that work on it
 * @property {string[]} filters  the filter types that work on it
 * @property {string} text
 */

/** Validates a field-definition list (`data` array or `schema.fields`) and names the first wrong entry. */
function checkFieldList(list, prefix, rawArray) {
    const allowed = FIELD_TYPES.join(", ");
    for (let i = 0; i < list.length; i++) {
        const entry = list[i];
        const at = `${prefix}[${i}]`;
        const name = get(entry, "name");
        if (typeof name !== "string") {
            const hint = rawArray ? `pass encoded data (encode() the rows first), { fields }, or an array of { name, type } (allowed types: ${allowed})` : `must be { name, type } with a string name; allowed types: ${allowed}`;
            throw new PivotkitError("INVALID_ARGUMENT", `describeSource: ${at} ${rawArray ? "has no string name; " : ""}${hint}`);
        }
        const type = get(entry, "type");
        const label = JSON.stringify(nameText(name));
        if (type === undefined) {
            const tail = rawArray ? ` (allowed types: ${allowed}); encode() the rows first if passing raw rows` : `; allowed types: ${allowed}`;
            throw new PivotkitError("INVALID_ARGUMENT", `describeSource: ${at} (${label}) has no type${tail}`);
        }
        if (typeof type !== "string") {
            // not its value: `type: null` would read "unknown type null" beside the allowed "null"
            throw new PivotkitError("INVALID_ARGUMENT", `describeSource: ${at} (${label}) has a type that is not a string (write it as text, such as "number"); allowed types: ${allowed}`);
        }
        if (!/** @type {readonly string[]} */ (FIELD_TYPES).includes(type)) {
            throw new PivotkitError("INVALID_ARGUMENT", `describeSource: ${at} (${label}) has unknown type ${JSON.stringify(shown(type))}; allowed types: ${allowed}`);
        }
    }
}

/**
 * The fields of a data set: type, and with encoded data the number of rows, distinct items, blanks,
 * the first items and the smallest and largest value; the aggregators and filter types each works
 * with. `options.items` caps the items listed per field (default DESCRIBE_LIMITS.items).
 * Rows that are not encoded throw INVALID_ARGUMENT: encode() them first; so does anything that is
 * none of the three.
 * @param {unknown} data  encoded data, a schema { fields } or an array of { name, type }
 * @param {{ items?: number }} [options]
 * @returns {{ rows: number | null, fields: FieldSummary[], text: string }}
 */
export function describeSource(data, options) {
    options = optionsOf(options, "describeSource");
    const cap = Number.isInteger(options.items) && /** @type {number} */ (options.items) >= 0 ? /** @type {number} */ (options.items) : DESCRIBE_LIMITS.items;
    const encoded = isEncoded(data) ? data : null;
    if (!encoded) {
        const schemaFields = get(data, "fields");
        const nestedFields = get(get(data, "schema"), "fields");
        if (Array.isArray(data)) {
            checkFieldList(data, "data", true);
        } else if (Array.isArray(schemaFields)) {
            checkFieldList(schemaFields, "fields", false);
        } else if (Array.isArray(nestedFields)) {
            checkFieldList(nestedFields, "schema.fields", false);
        } else {
            // "0 fields" of anything else would read as a data set without fields
            throw new PivotkitError("INVALID_ARGUMENT", `describeSource: ${get(data, "schema") ? "schema has" : "the data has"} no list of fields; pass encoded data, { fields } or an array of { name, type }`);
        }
    }
    const fields = encoded ? encoded.schema.fields : viewFields(/** @type {any} */ ({ derived: [] }), data);
    const summaries = fields.map((f) => {
        const type = typeof f.type === "string" ? f.type : "string";
        /** @type {FieldSummary} */
        const out = { name: f.name, type, aggregators: [...aggregatorsFor(type)], filters: filtersFor(type), text: "" };
        const column = encoded?.column(f.name);
        if (column) {
            let blanks = 0;
            for (let i = 0; i < column.codes.length; i++) {
                if (column.codes[i] === -1) {
                    blanks++;
                }
            }
            out.distinct = column.dict.length;
            out.blanks = blanks;
            out.items = column.dict.slice(0, cap).map((v) => (type === "date" ? valueText(v, type) : typeof v === "string" ? valueText(v, type) : v));
            if (type === "number" || type === "date") {
                const numbers = /** @type {number[]} */ (column.dict.filter((v) => typeof v === "number" && !Number.isNaN(v)));
                if (numbers.length) {
                    const [lo, hi] = numbers.reduce(([a, b], v) => [Math.min(a, v), Math.max(b, v)], [Infinity, -Infinity]);
                    out.min = type === "date" ? valueText(lo, type) : lo;
                    out.max = type === "date" ? valueText(hi, type) : hi;
                }
            }
        }
        const parts = [`${nameText(f.name)}: ${type}`];
        if (out.distinct !== undefined) {
            parts.push(`${out.distinct} distinct`, `${out.blanks} blank`);
        }
        if (out.min !== undefined) {
            parts.push(`from ${out.min} to ${out.max}`);
        }
        out.text = parts.join(", ");
        return out;
    });
    const rows = encoded ? encoded.length : null;
    const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
    return { rows, fields: summaries, text: `${rows === null ? "" : `${count(rows, "row")}, `}${count(summaries.length, "field")}: ${summaries.map((f) => `${nameText(f.name)} (${f.type})`).join(", ")}` };
}

/** A word of a table by a name from a view (own entries only), else the name itself. */
const wordOf = (table, name) => (table && Object.hasOwn(table, name) ? table[name] : name);

/** A value reference in words: "sum of Sales", "count of rows"; German "Summe von Sales". */
const refText = (ref, words) => {
    if (!ref) {
        return words.firstValue;
    }
    const agg = wordOf(words.aggregators, ref.agg);
    return ref.field ? fill(words.valueName, { agg, field: nameText(ref.field) }) : fill(words.valueOfRows, { agg });
};

/**
 * How a description writes a value of a filter: a text in the words' quotes ("North", German
 * „North“), cleaned and cut as a name is (nameText: values from the data are data, and a direction
 * character would turn the sentence around it), with JSON's escapes of quotes and backslashes; a number as `locale` writes it, without grouping (1,5 and 2025 for
 * de-DE), or as JSON does without a locale; true and false in the words' words (German "Ja");
 * anything else as it is. Dates are ISO days (texts).
 * @param {import("./describe-labels.js").DescribeLabels} words
 * @param {string | null} locale
 * @returns {(value: unknown) => string}
 */
function valueWriter(words, locale) {
    const number = locale ? numberFormat(locale, { useGrouping: false, maximumFractionDigits: 20 }) : null;
    return (value) => {
        if (typeof value === "string") {
            return fill(words.quote, { value: JSON.stringify(nameText(value)).slice(1, -1) });
        }
        if (typeof value === "boolean") {
            return value ? words.true : words.false;
        }
        return number && typeof value === "number" ? number.format(value) : String(value);
    };
}

/** A list of items in words, capped, with the words' separator: German "; ", as its numbers have a decimal comma. */
const itemsText = (items, say) => {
    // the words' own separator, or the one a decimal comma needs in words of another language
    const separator = separatorOf(items.some((i) => typeof i === "number"), say.locale);
    const shown = items.slice(0, 10).map(say.value).join(separator === ", " ? say.words.list : separator);
    return items.length > 10 ? fill(say.words.more, { items: shown, count: items.length - 10 }) : shown;
};

/** A phrase that is one text, or one text by the plural category of `count` (Counted). */
const countedForm = (form, count, lang) => (typeof form === "string" ? form : pluralForm(form, count, lang));

/**
 * A relative range in words. A language with words for a single whole unit (RangeForms' `current`
 * and `adjacent`: "today", "yesterday") names it so; those words say whether the current unit is in
 * it, so "current excluded" is not added to them. Counted from an anchor that is not today, they are
 * the words of `anchoredRanges` ("the day before"), where the language has them.
 */
function rangeText(f, words) {
    const anchored = Boolean(f.anchor && f.anchor !== "today") && isPlainObject(words.anchoredRanges);
    const singles = anchored ? words.anchoredRanges : words.ranges;
    if (f.direction === "this") {
        return { range: wordOf(singles.this, f.unit), saysCurrent: true };
    }
    const forms = words.ranges[f.direction]?.[f.unit];
    const own = singles[f.direction]?.[f.unit];
    const single = f.count === 1 && f.calendar !== false && own ? (f.includeCurrent === false ? own.adjacent : own.current) : undefined;
    // English words for one whole unit keep their `one` form for a rolling unit, "within the last
    // day", which says "rolling" itself (German keeps "(gleitend)" after "innerhalb")
    const saysRolling = words.lang === "en" && f.calendar === false && f.count === 1 && typeof forms?.current === "string";
    return typeof single === "string" ? { range: single, saysCurrent: true } : { range: pluralForm(forms, f.count, words.lang), saysCurrent: false, saysRolling };
}

/**
 * A relative filter's phrase: its range, and how it is counted where the range's words do not say
 * it themselves ("rolling", "current excluded", "counted from the latest date").
 */
function relativePhrase(f, words, yesNot) {
    const { range, saysCurrent, saysRolling } = rangeText(f, words);
    const phrase = fill(yesNot(words.relative), { range });
    // a rolling range counts back from the moment itself: the engine ignores includeCurrent there;
    // "this" is the current unit alone: the engine ignores calendar there
    const how = [f.calendar === false && f.direction !== "this" && !saysRolling ? words.rolling : null, f.includeCurrent === false && f.calendar !== false && !saysCurrent ? words.currentExcluded : null, f.anchor && f.anchor !== "today" ? fill(words.fromAnchor, { anchor: Object.hasOwn(words.anchors, f.anchor) ? words.anchors[f.anchor] : "{anchor}" }) : null].filter(Boolean);
    return how.length ? fill(words.how, { text: phrase, how: how.join(", ") }) : phrase;
}

/** A filter's phrase and the values it is filled with: the phrase is built from words first, then filled once, so a name or value that holds "{field}" stays as it is. */
function filterPhrase(f, say) {
    const { words } = say;
    const yesNot = (p) => (f.not ? p.not : p.yes);
    const compared = { value: say.value(f.value), value2: say.value(f.value2) };
    switch (f.type) {
        case "in":
            return { phrase: yesNot(words.in), values: { items: itemsText(f.items ?? [], say) || words.noItems } };
        case "blank":
            return { phrase: yesNot(words.blank), values: {}, blanks: false };
        case "text": {
            const own = fill(yesNot(words.text[f.op]), f.on === "label" ? { field: words.asShown } : {});
            const phrase = f.match ? fill(words.match, { text: own, case: wordOf(words.cases, f.match.case), whitespace: wordOf(words.whitespace, f.match.whitespace) }) : own;
            // a number's name, stored as "1.5" in every language
            return { phrase, values: { value: say.value(f.on === "label" && say.numbers.has(f.field) ? numberItemText(f.value, say.locale ?? "en-US") : f.value) } };
        }
        case "compare": {
            const phrase = fill(yesNot(words.compare), { op: words.ops[f.op] });
            return { phrase: f.precision && f.precision !== "day" ? fill(words.precision, { text: phrase, precision: wordOf(words.precisions, f.precision) }) : phrase, values: compared };
        }
        case "relative":
            return { phrase: relativePhrase(f, words, yesNot), values: { count: f.count, anchor: f.anchor } };
        case "top": {
            const phrase = countedForm(f.bottom ? words.bottom : words.top, f.count, words.lang);
            return { phrase: f.ties === "all" ? fill(words.tiesKept, { text: phrase }) : phrase, values: { count: f.count, by: refText(f.by, words) }, blanks: false };
        }
        case "value":
            return { phrase: fill(yesNot(words.value), { op: words.ops[f.op] }), values: { by: refText(f.by, words), ...compared }, blanks: false };
        default:
            return { phrase: "{field}: {type}", values: { type: f.type }, blanks: false };
    }
}

/**
 * One filter of a normalized view in words: "Region is one of \"North\", \"South\" (blanks dropped)".
 * @param {import("./view.js").FilterSpec} f
 * @param {{ words: import("./describe-labels.js").DescribeLabels, value: (value: unknown) => string }} say
 */
function filterText(f, say) {
    const { phrase, values, blanks } = filterPhrase(f, say);
    const withBlanks = blanks !== false && f.blanks ? fill(say.words.withBlanks, { text: phrase, blanks: say.words.blanks[f.blanks] }) : phrase;
    return fill(withBlanks, { ...values, field: nameText(f.field) });
}

/**
 * The words of `labels` over English, at every depth: a table that `labels` gives in part
 * ({ blanks: { exclude } }) keeps English for its other entries.
 * @param {unknown} labels
 * @returns {import("./describe-labels.js").DescribeLabels}
 */
function wordsOf(labels) {
    if (labels === undefined || labels === null) {
        return DESCRIBE_LABELS.en;
    }
    if (!isPlainObject(labels)) {
        throw new PivotkitError("INVALID_OPTION", `describeView: options.labels must be an object of words (DESCRIBE_LABELS.de, describeLabels(locale)), not ${Array.isArray(labels) ? "an array" : typeof labels}`);
    }
    const problem = wordsProblem(/** @type {object} */ (labels));
    if (problem) {
        throw new PivotkitError("INVALID_OPTION", `describeView: options.labels.${problem}`);
    }
    return /** @type {any} */ (mergeWords(DESCRIBE_LABELS.en, /** @type {object} */ (labels)));
}

/**
 * A view in plain parts: what it shows (rows, columns, values with their names), what it filters (each
 * filter structured, with its words), its groupings, sort and display, whether it is valid against the
 * data and what is wrong (validate()'s errors and warnings), and one short `text` of it all.
 * The view is normalized first; the parts are the normalized view's, so a part with an error is left
 * out of them, and `text` of an invalid view starts with "(invalid: n errors, ...)".
 * The `text`s are English unless `options.labels` gives other words: DESCRIBE_LABELS.de or
 * describeLabels(locale) for German. A partial `labels` takes English for each key and table entry it
 * leaves out, at every depth. `options.locale` writes the numbers of filter values as that locale
 * does, without grouping (1,5 for de-DE); without it they are as in JSON. The view's own locale does
 * not change them. validate()'s errors and warnings stay English.
 * @param {unknown} input  a view (any input normalize() takes)
 * @param {unknown} schema  encoded data, { fields } or the fields array
 * @param {{ limits?: Partial<import("./limits.js").Limits>, labels?: import("./describe-labels.js").DescribeLabelsInput, locale?: string, itemHints?: import("./view.js").ItemHints }} [options]
 */
export function describeView(input, schema, options) {
    options = optionsOf(options, "describeView");
    const words = wordsOf(options.labels);
    const locale = options.locale === undefined || options.locale === null ? null : resolveLocale(null, options.locale);
    const say = { words, locale, value: valueWriter(words, locale), numbers: new Set() };
    const { valid, errors, warnings } = validate(input, schema, options);
    // the messages quote names as the view has them: without controls, invisible or direction characters (#1034)
    // as a name (id): inner spaces stay, so a quoted name reads as the data writes it
    const clean = (list) => list.map((i) => ({ ...i, message: plainText(i.message, ITEM_LENGTH, { id: true }) ?? i.message }));
    // the issues are validate()'s: no item is looked up a second time
    const view = normalize(input, schema, { ...options, itemHints: () => false }).view;
    const fields = viewFields(view, schema);
    say.numbers = new Set(fields.filter((f) => f.type === "number" && !f.derived).map((f) => f.name));
    // a label of invisible characters alone says nothing: the value's own words instead
    const valueLabel = (v) => (v.label ? nameText(v.label).trim() : "");
    const values = view.values.map((v) => ({ field: v.field, agg: v.agg, label: v.label, showAs: v.showAs?.type ?? null, text: valueLabel(v) || refText(v, words) }));
    const filters = view.filters.map((f) => ({ ...f, text: filterText(f, say) }));
    const derived = view.derived.map((d) => ({ ...d, text: fill(d.by === "bin" ? words.bins : words.derived, { name: nameText(d.name), field: nameText(d.field), by: wordOf(words.units, d.by), size: say.value(d.size) }) }));
    // a sort's column holds one key per column field: a date's key is milliseconds, written as its day;
    // another is a value of the data, cleaned as a name is
    const types = new Map(fields.map((f) => [f.name, f.type]));
    const keyText = (key, i) => (types.get(view.cols[i]) === "date" ? (valueText(key, "date") ?? String(key)) : typeof key === "number" ? say.value(key) : nameText(String(key)));
    const sortPhrase = (s) => (s.by === "value" ? (s.column ? words.sortColumn : words.sortValue) : s.by === "custom" ? (s.items ? words.sortCustom : words.sortOwn) : words.sortLabel);
    const sort = view.sort.map((s) => ({ ...s, text: fill(sortPhrase(s), { field: nameText(s.field), by: s.by === "value" ? refText(s.value, words) : "", column: s.column ? s.column.map(keyText).join(" › ") : "", order: s.order === "desc" ? words.orders.desc : words.orders.asc }) }));
    const chart = wordOf(words.chartTypes, view.chart.type);
    // the names in the words, without control, invisible or direction characters; the parts keep them
    const [rows, cols] = [view.rows, view.cols].map((names) => names.map(nameText).join(" > "));
    // what it shows and by what, then the rest, each after the words' separator
    const head = [values.length ? values.map((v) => v.text).join(", ") : words.countRows, rows ? fill(words.rows, { fields: rows }) : null].filter(Boolean).join(" ");
    const parts = [
        head,
        cols ? fill(words.cols, { fields: cols }) : null,
        filters.length ? fill(words.where, { filters: filters.map((f) => f.text).join(words.and) }) : null,
        view.display === "table" ? null : fill(view.display === "both" ? words.both : words.chart, { type: chart })
    ];
    return {
        valid,
        errors: clean(errors),
        warnings: clean(warnings),
        rows: { fields: view.rows, text: rows },
        cols: { fields: view.cols, text: cols },
        values,
        filters,
        derived,
        sort,
        display: { mode: view.display, chart: view.display === "table" ? null : view.chart.type },
        text: `${valid ? "" : `${fill(pluralForm(words.invalid, errors.length, words.lang), { count: errors.length })} `}${parts.filter(Boolean).join(words.separator)}`
    };
}
