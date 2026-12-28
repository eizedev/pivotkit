/*
 * Display labels of dimension values and the natural sort order of a column's dictionary.
 */

import { collator, dateFormatter } from "./intl.js";
import { isPlainObject, localeDecimal, separatorOf } from "./util.js";

/** @type {Intl.DateTimeFormatOptions} */
const DATE = { dateStyle: "medium", timeZone: "UTC" };
/** @type {Intl.DateTimeFormatOptions} */
const DATE_TIME = { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" };

/**
 * @typedef {object} Labels  texts of the grid and chart; {label}, {agg} and {field} are placeholders
 * @property {string} blank
 * @property {string} total
 * @property {string} grandTotal
 * @property {string} values
 * @property {string} valueName
 * @property {string} countRows
 * @property {string} true
 * @property {string} false
 * @property {Record<string, string>} aggregators
 * @property {string} [showAsName]  the name of a value shown as a calculation; {showAs} and {value}
 * @property {Record<string, string>} [showAs]  names of the "show values as" calculations
 * @property {{ average: string, trend: string, target: string }} [referenceLines]  the names of a
 *   chart's reference lines
 * @property {string} [otherSlices]  the slice of a pie that holds its smallest ones, "Other ({count})"
 * @property {string} [listMore]  the end of a list of distinct values too long for a cell of an Excel sheet, "… ({count} more)"
 * @property {Record<string, string>} [fields]  display names of fields by field name (matched
 *   case-insensitively): the corner headers, value names and exports show them; views keep the names
 */

/**
 * Default texts of the grid; every one can be replaced through toGrid's `labels` option.
 * @type {Readonly<Labels>}
 */
export const DEFAULT_LABELS = Object.freeze({
    blank: "(blank)",
    total: "{label} Total",
    grandTotal: "Grand Total",
    values: "Values",
    valueName: "{agg} of {field}",
    countRows: "Count",
    true: "true",
    false: "false",
    aggregators: Object.freeze({
        count: "Count",
        countUnique: "Count Unique",
        listUnique: "List Unique",
        sum: "Sum",
        average: "Average",
        median: "Median",
        min: "Min",
        max: "Max",
        stdev: "StdDev",
        stdevp: "StdDevP",
        var: "Var",
        varp: "VarP",
        first: "First",
        last: "Last"
    }),
    showAsName: "{showAs} of {value}",
    showAs: Object.freeze({
        percentOfGrandTotal: "% of grand total",
        percentOfRowTotal: "% of row total",
        percentOfColumnTotal: "% of column total",
        percentOfParentRow: "% of parent row",
        percentOfParentColumn: "% of parent column",
        differenceFromPrevious: "Difference from previous",
        percentDifferenceFromPrevious: "% difference from previous",
        runningTotal: "Running total",
        percentRunningTotal: "% running total",
        rankAscending: "Rank (smallest first)",
        rankDescending: "Rank (largest first)"
    }),
    referenceLines: Object.freeze({ average: "Average", trend: "Trend", target: "Target" }),
    otherSlices: "Other ({count})",
    listMore: "… ({count} more)"
});

/**
 * The texts of a report in a language, as pivotkit-react's report shows them and pivotkit-report
 * writes them: DEFAULT_LABELS with words for yes/no and the aggregators' longer names, and German.
 * Every text can still be replaced through toGrid's `labels` option.
 * @type {Readonly<Record<"en" | "de", Labels>>}
 */
export const REPORT_LABELS = Object.freeze({
    en: Object.freeze({
        ...DEFAULT_LABELS,
        // a yes/no field in the table, the filter list and the drill-down: words, not true/false
        true: "Yes",
        false: "No",
        aggregators: {
            count: "Count",
            countUnique: "Distinct count",
            listUnique: "List of distinct values",
            sum: "Sum",
            average: "Average",
            median: "Median",
            min: "Minimum",
            max: "Maximum",
            stdev: "Standard deviation (sample)",
            stdevp: "Standard deviation (population)",
            var: "Variance (sample)",
            varp: "Variance (population)",
            first: "First value",
            last: "Last value"
        }
    }),
    de: Object.freeze({
        ...DEFAULT_LABELS,
        blank: "(Leer)",
        total: "{label} gesamt",
        grandTotal: "Gesamtergebnis",
        values: "Werte",
        valueName: "{agg} von {field}",
        countRows: "Anzahl",
        true: "Ja",
        false: "Nein",
        aggregators: {
            count: "Anzahl",
            countUnique: "Anzahl verschiedener Werte",
            listUnique: "Liste verschiedener Werte",
            sum: "Summe",
            average: "Durchschnitt",
            median: "Median",
            min: "Minimum",
            max: "Maximum",
            stdev: "Standardabweichung (Stichprobe)",
            stdevp: "Standardabweichung (Grundgesamtheit)",
            var: "Varianz (Stichprobe)",
            varp: "Varianz (Grundgesamtheit)",
            first: "Erster Wert",
            last: "Letzter Wert"
        },
        showAsName: "{showAs} von {value}",
        showAs: {
            percentOfGrandTotal: "% des Gesamtergebnisses",
            percentOfRowTotal: "% der Zeilensumme",
            percentOfColumnTotal: "% der Spaltensumme",
            percentOfParentRow: "% der übergeordneten Zeile",
            percentOfParentColumn: "% der übergeordneten Spalte",
            differenceFromPrevious: "Differenz zum vorherigen",
            percentDifferenceFromPrevious: "% Differenz zum vorherigen",
            runningTotal: "Laufende Summe",
            percentRunningTotal: "% laufende Summe",
            rankAscending: "Rang (kleinster zuerst)",
            rankDescending: "Rang (größter zuerst)"
        },
        referenceLines: { average: "Durchschnitt", trend: "Trend", target: "Ziel" },
        otherSlices: "Andere ({count})",
        listMore: "… ({count} weitere)"
    })
});

/**
 * The name a grouping of a field gets, as the report names one placed from its field list: "Date by
 * month" (`name`, with the unit as it reads inside a name, `units`), "Revenue (by 500)" for number
 * ranges (`bins`). pivotkit-react's labels (`derivedName`, `unitInName`, `binsName`) take them from
 * here, and pivotkit-core's viewFromLayout names the groupings it makes with them.
 * @type {Readonly<Record<"en" | "de", Readonly<{ name: string, units: Readonly<Record<string, string>>, bins: string }>>>}
 */
export const GROUPING_NAMES = Object.freeze({
    en: Object.freeze({
        name: "{field} by {unit}",
        units: Object.freeze({
            year: "year", yearQuarter: "quarter", yearMonth: "month", yearWeek: "week", day: "day",
            quarter: "quarter of year", month: "month of year", week: "week of year", weekday: "weekday", hour: "hour of day",
            bin: "ranges"
        }),
        bins: "{field} (by {size})"
    }),
    de: Object.freeze({
        name: "{field} nach {unit}",
        units: Object.freeze({
            year: "Jahr", yearQuarter: "Quartal", yearMonth: "Monat", yearWeek: "Woche", day: "Tag",
            quarter: "Quartal im Jahr", month: "Monat im Jahr", week: "Woche im Jahr", weekday: "Wochentag", hour: "Stunde am Tag",
            bin: "Bereichen"
        }),
        bins: "{field} (je {size})"
    })
});

/**
 * The name of a grouping in a locale's language (English for any language but German): "Date by
 * month", "Datum nach Monat", "Revenue (by 500)".
 * @param {string} field
 * @param {string} unit  a DERIVE_UNITS name
 * @param {{ locale?: string, size?: number }} [options]
 */
export function groupingName(field, unit, options = {}) {
    const names = String(options.locale ?? "").split("-")[0].toLowerCase() === "de" ? GROUPING_NAMES.de : GROUPING_NAMES.en;
    if (unit === "bin") {
        return fill(names.bins, { field, size: options.size });
    }
    // one pass: a field's own name may hold "{unit}" or "{size}" and stays as it is
    return fill(names.name, { field, unit: Object.hasOwn(names.units, unit) ? names.units[unit] : unit });
}

// their nested tables too: a report shares them, nobody may change them in place
for (const labels of Object.values(REPORT_LABELS)) {
    Object.freeze(labels.aggregators);
    Object.freeze(labels.showAs);
}

/** The categories of Intl.PluralRules: the keys a count's forms may have. */
export const PLURAL_CATEGORIES = Object.freeze(["zero", "one", "two", "few", "many", "other"]);

/**
 * The form of a count's words for `count` in `lang` (Intl.PluralRules): `forms[category]`, else
 * `forms.other`, else "". A language Intl has no rules for counts as English, never as the
 * runtime's language; a tag Intl does not take gets `other`. No forms give "".
 * @param {Readonly<Partial<Record<string, string>>> | null | undefined} forms  e.g. { one: "{count} row", other: "{count} rows" }
 * @param {number} count
 * @param {string} lang
 * @returns {string}
 */
export function pluralForm(forms, count, lang) {
    if (forms === null || typeof forms !== "object") {
        return "";
    }
    let category = "other";
    try {
        category = new Intl.PluralRules(Intl.PluralRules.supportedLocalesOf(lang)[0] ?? "en").select(count);
    } catch {
        // the "other" form
    }
    const form = typeof forms[category] === "string" ? forms[category] : forms.other;
    return typeof form === "string" ? form : "";
}

/**
 * The row count in words, English and German: pivotkit-react's line under the result and
 * pivotkit-report's HTML report both say it. One form per Intl.PluralRules category; `rowsFiltered`
 * is the count while a filter leaves rows out: the rows kept ({shown}) of the data's ({count}, which
 * picks the form).
 * @type {Readonly<Record<"en" | "de", Readonly<{ rowsCount: Readonly<{ one: string, other: string }>, rowsFiltered: Readonly<{ one: string, other: string }> }>>>}
 */
export const ROW_COUNT_TEXTS = Object.freeze({
    en: Object.freeze({
        rowsCount: Object.freeze({ one: "{count} row", other: "{count} rows" }),
        rowsFiltered: Object.freeze({ one: "{shown} of {count} row", other: "{shown} of {count} rows" })
    }),
    de: Object.freeze({
        rowsCount: Object.freeze({ one: "{count} Zeile", other: "{count} Zeilen" }),
        rowsFiltered: Object.freeze({ one: "{shown} von {count} Zeile", other: "{shown} von {count} Zeilen" })
    })
});

/**
 * The REPORT_LABELS of a locale's language ("de-DE": German), English for any other.
 * @param {string} [locale]
 * @returns {Labels}
 */
export function reportLabels(locale) {
    const lang = String(locale ?? "").split("-")[0].toLowerCase();
    return lang === "de" ? REPORT_LABELS.de : REPORT_LABELS.en;
}

/**
 * Labels with a view's names of its own for fields (view.fieldLabels, #158) over `labels.fields` (a
 * host's display names): a host's entry for the same field, in any case, gives way. Without names,
 * `labels` as it is.
 * @template {{ fields?: Record<string, string> }} L
 * @param {L} labels
 * @param {Record<string, string> | undefined} fieldLabels
 * @returns {L}
 */
export function withFieldLabels(labels, fieldLabels) {
    if (!isPlainObject(fieldLabels) || Object.keys(fieldLabels).length === 0) {
        return labels;
    }
    const own = new Set(Object.keys(fieldLabels).map((k) => k.toLowerCase()));
    /** @type {Record<string, string>} */
    const fields = {};
    const add = (k, v) => Object.defineProperty(fields, k, { value: v, enumerable: true, writable: true, configurable: true });
    const host = labels && isPlainObject(labels.fields) ? labels.fields : {};
    for (const k of Object.keys(host)) {
        if (!own.has(k.toLowerCase())) {
            add(k, host[k]);
        }
    }
    for (const k of Object.keys(fieldLabels)) {
        add(k, fieldLabels[k]);
    }
    return { ...labels, fields };
}

/**
 * The display name of a field: its entry in `labels.fields` (matched case-insensitively, own entries
 * only), else the name itself. Display only; a view always holds the field's own name.
 * @param {string} field
 * @param {{ fields?: Record<string, string> }} [labels]
 * @returns {string}
 */
export function fieldLabel(field, labels) {
    const map = labels && labels.fields;
    if (!map || typeof map !== "object" || typeof field !== "string") {
        return field;
    }
    const usable = (k) => typeof map[k] === "string" && map[k].trim() !== "";
    if (Object.hasOwn(map, field) && usable(field)) {
        return map[field];
    }
    const lower = field.toLowerCase();
    const key = Object.keys(map).find((k) => k.toLowerCase() === lower && usable(k));
    return key === undefined ? field : map[key];
}

/**
 * A number item as text: with the locale's decimal mark ("1234,5" for de-DE) and never grouped. The
 * item can be a year or a postcode, and the engine cannot tell those from amounts (#1481). A text is
 * the one a rule on such items stores: "1.5", or a part such as "1."; one with a second mark
 * ("1.234,5") stays as it is.
 * @param {number | string} value
 * @param {string} locale
 */
export const numberItemText = (value, locale) => String(value).replace(/^([^.,]*)\.(?=[^.,]*$)/, `$1${localeDecimal(locale)}`);

/** Whether a column's items are plain numbers, whose text differs by language in the decimal mark alone. */
export const isNumberColumn = (/** @type {import("./encode.js").Column | null | undefined} */ column) => column?.type === "number" && !column.labeler;

/**
 * What stands between items of these fields in a list: "; " where one holds numbers or number ranges
 * and the locale writes a decimal comma, as "1, 1,5, 2" cannot be read; else ", ".
 * @param {{ derived: { name: string, by: string }[] }} view  a normalized view
 * @param {import("./encode.js").Encoded} data
 * @param {(string | null)[]} fields  columns of the data or derived fields of the view
 * @param {string | null | undefined} locale
 */
export const listSeparator = (view, data, fields, locale) =>
    separatorOf(
        fields.some((name) => data.column(name)?.type === "number" || view.derived.some((d) => d.name === name && d.by === "bin")),
        locale
    );

/**
 * The label of one dictionary value of a column.
 * @param {import("./encode.js").Column} column
 * @param {string | number | boolean | null} value  null for blank
 * @param {string} locale
 * @param {{ blank?: string, true?: string, false?: string }} [labels]
 */
export function labelOf(column, value, locale, labels = DEFAULT_LABELS) {
    if (value === null || value === undefined) {
        return labels.blank ?? DEFAULT_LABELS.blank;
    }
    if (column.labeler) {
        return column.labeler(value, locale);
    }
    switch (column.type) {
        case "date":
            return dateFormatter(locale, column.dateOnly ? DATE : DATE_TIME)(new Date(Number(value)));
        case "boolean":
            return value ? (labels.true ?? "true") : (labels.false ?? "false");
        case "number":
            return numberItemText(Number(value), locale);
        default:
            return String(value);
    }
}

/**
 * Compares two raw values: numbers (and dates, booleans) by value, text naturally. Blank sorts last.
 * @param {unknown} a
 * @param {unknown} b
 * @param {string} locale
 */
export function naturalCompare(a, b, locale) {
    const aBlank = a === null || a === undefined;
    const bBlank = b === null || b === undefined;
    if (aBlank || bBlank) {
        return aBlank === bBlank ? 0 : aBlank ? 1 : -1;
    }
    const aNum = typeof a === "number" || typeof a === "boolean";
    const bNum = typeof b === "number" || typeof b === "boolean";
    if (aNum && bNum) {
        return Number(a) - Number(b);
    }
    if (aNum !== bNum) {
        // numbers before text, as Excel sorts a mixed column
        return aNum ? -1 : 1;
    }
    return collator(locale).compare(String(a), String(b));
}

/**
 * Rank of every dictionary code of a column in natural order (0 = first), cached on the encoded data
 * (one bounded cache with the derived columns, see LIMITS.cacheEntries).
 * @param {import("./encode.js").Column} column
 * @param {string} locale
 * @param {ReturnType<typeof import("./util.js").createCache>} cache  encoded.cache
 * @returns {Int32Array}
 */
export function ranksOf(column, locale, cache) {
    return cache.getOrSet(`ranks:${column.id}:${locale}`, () => {
        const order = column.dict.map((_, i) => i);
        order.sort((x, y) => naturalCompare(column.dict[x], column.dict[y], locale) || x - y);
        const ranks = new Int32Array(order.length);
        order.forEach((code, rank) => {
            ranks[code] = rank;
        });
        return ranks;
    });
}

/** Replaces {name} placeholders; unknown names stay as they are. */
export function fill(template, values) {
    return String(template).replace(/\{(\w+)\}/g, (all, name) => (Object.hasOwn(values, name) ? String(values[name]) : all));
}
