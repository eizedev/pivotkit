/*
 * The part every reader of pivotkit-core/import shares (the built-in CSV and JSON readers and reader
 * plugins such as pivotkit-xlsx): a table built row by row, with the header found, column names made
 * usable, values cleaned, limits counted while it grows, column types inferred and what was changed
 * said in notes. A reader parses its format into rows of cells; this module does the rest, so every
 * format gives the same table for the same content.
 *
 * Values of a typed table are what `encode` reads as wall clock: numbers, booleans, text, and dates as
 * ISO text ("2026-11-10", "2026-11-10T08:30:00"; an ISO text with an offset stays as it was written,
 * an instant). `raw` keeps the cleaned values as read, so `retype` can type a column again without
 * reading the file again.
 */

import { PivotkitError } from "./errors.js";
import { resolveLimits } from "./limits.js";
import { isDateMs, parseIso } from "./time.js";
import { createUniqueNames } from "./unique-names.js";
import { CONTROLS, HIDDEN } from "./util.js";

/** The separators in the English messages; a front end names them in its own language from `params.separator`. */
const SEPARATOR_NAMES = { ",": "commas", ";": "semicolons", "\t": "tabs", "|": "vertical bars" };
/** A separator in words; a plugin's note may lack it. */
const separatorName = (separator) => SEPARATOR_NAMES[separator] ?? (separator ? `"${separator}"` : "another character");

/** The column types a loaded table can have (`encode`'s, without "null"). */
export const IMPORT_TYPES = Object.freeze(["string", "number", "date", "boolean"]);

/** A number as a person reads it. */
const shown = (x) => (typeof x === "number" ? x.toLocaleString("en-US") : x);

/**
 * The English text of each note, by its code.
 * @type {Record<string, (p: Record<string, any>) => string>}
 */
const NOTE_TEXTS = {
    ENCODING: (p) => `Read as ${p.encoding}.`,
    SEPARATOR: (p) => `Values separated by ${separatorName(p.separator)}.`,
    LINES_SKIPPED: (p) => `${shown(p.count)} line(s) above the column names were skipped (a title block).`,
    COLUMN_RENAMED: (p) => p.from === "" ? `Column ${shown(p.position)} has no name; it is named "${p.to}".` : `Column "${p.from}" is named "${p.to}".`,
    COLUMNS_RENAMED_MORE: (p) => `${shown(p.count)} more columns were renamed.`,
    COLUMN_DROPPED: (p) => `Column ${shown(p.position)} has no name and no values and was left out.`,
    COLUMNS_ADDED: (p) => `${shown(p.rows)} row(s) have more values than there are column names; the extra values are in ${shown(p.count)} column(s) named "Column …".`,
    ROWS_EMPTY: (p) => `${shown(p.count)} empty row(s) were left out.`,
    TEXT_CUT: (p) => `${shown(p.count)} value(s) longer than ${shown(p.max)} characters were cut.`,
    CHARACTERS_REMOVED: (p) => `Control or text direction characters were removed from ${shown(p.count)} value(s).`,
    DATE_ORDER: (p) => `Dates in "${p.column}" were read as ${p.order === "mdy" ? "month/day/year" : "day/month/year"}; the values fit both.`,
    DECIMAL_MARK: (p) => `Numbers in "${p.column}" were read with "${p.decimal}" as the decimal mark; some, such as "${p.example}", also fit the other mark.`,
    VALUES_NOT_CONVERTED: (p) => `${shown(p.count)} value(s) in "${p.column}" are no ${p.type} and are empty.`,
    NUMBERS_TOO_LARGE: (p) => `Numbers in "${p.column}" too large to hold are empty: ${shown(p.count)}.`,
    NUMBERS_ROUNDED: (p) => `Long whole numbers in "${p.column}" may have lost digits: ${shown(p.count)}. IDs belong in text.`,
    JSON_PROPERTY: (p) => `The rows were read from "${p.property}".`,
    JSON_FLATTENED: (p) => `Nested values became columns named with a dot ("${p.example}").`,
    JSON_KEYS_MERGED: (p) => `A key with a dot and a nested key both give the column "${p.column}"; where a row has both, the later value is kept.`,
    SHEET: (p) => Number(p.count) > 1 ? `Read sheet "${p.sheet}" of ${shown(p.count)} sheets.` : `Read sheet "${p.sheet}".`,
    USED_RANGE: (p) => `The sheet's used range reaches row ${shown(p.usedRow)}; values end at row ${shown(p.lastRow)}, the empty rows below were skipped.`,
    ERROR_CELLS: (p) => `${shown(p.count)} cell(s) hold an Excel error (such as #N/A) or an impossible date and are empty.`,
    CELLS_LEFT_OUT: (p) => `${shown(p.count)} cell(s) lack content written for some versions of Excel only.`,
    FORMULAS_WITHOUT_VALUE: (p) => `Formulas without a saved result are empty: ${shown(p.count)}. Open the file in Excel, save it, then import it again.`,
    FORMULAS_ALL_ZERO: (p) => `${p.count === 1 ? "The only formula has 0 saved as its result. The value may be missing." : `All ${shown(p.count)} formulas have 0 saved as their result. The values may be missing.`} Open the file in Excel, save it, then import it again.`
};

/**
 * The notes a reader gives, by code: what was read how, and what was changed. `params` holds the
 * names and numbers a text needs; `message` is the English text (`noteMessage`). A UI shows its own
 * text per code.
 */
export const IMPORT_NOTE_CODES = Object.freeze(Object.keys(NOTE_TEXTS));

/**
 * @typedef {"string" | "number" | "date" | "boolean"} ImportType
 *
 * @typedef {object} ImportNote
 * @property {string} code  one of IMPORT_NOTE_CODES
 * @property {Record<string, string | number>} params
 * @property {string} message  English text
 *
 * @typedef {object} ImportHints  how text values were read; `retype` reads them the same way
 * @property {"." | ","} decimal  the decimal mark tried first for numbers in text
 * @property {"dmy" | "mdy"} dateOrder  day/month order of dates written with slashes when the values do not tell
 * @property {boolean} [serialDates]  numbers are Excel serial dates when a column is made a date (spreadsheets)
 * @property {boolean} [textNumbers]  false: text is never inferred as a number or a day/month date, only ISO dates (JSON, whose own types say what is a number)
 *
 * @typedef {object} ImportTable  what a reader returns; `{ columns, types, data }` is `encode`'s columnar input
 * @property {string[]} columns  column names, unique (case-insensitively), cleaned
 * @property {ImportType[]} types  the type of each column
 * @property {unknown[][]} data  one array per column, values of its type; null for blank
 * @property {unknown[][]} raw  one array per column, the cleaned values as read (a text column shares its array with data)
 * @property {ImportType[]} detected  the type inferred for each column, before an override
 * @property {number} rowCount
 * @property {ImportNote[]} notes
 * @property {ImportHints} hints
 * @property {string[]} [unnamed]  the columns the file gives no name (a blank header cell, a row longer than the header) as they are named here ("Column 7"); a plugin's own table may leave it out
 * @property {number[]} [longRows]  the rows (0-based, in `data`) with more cells than the named header (its empty cells at the end left out), whose cells may be shifted (a separator inside a value); none where the file is uniform (every row as wide, wider than the named header, every cell beyond it empty: a separator that ends every line); a plugin's own table may leave it out
 *
 * @typedef {object} ImportProgress
 * @property {"read" | "unpack" | "parse" | "type"} phase
 * @property {number} done
 * @property {number} total  in the phase's unit (bytes, characters, rows or columns)
 *
 * @typedef {object} ReadOptions  the options a reader's `read` takes
 * @property {string} [name]  the file name for messages, when the file has none
 * @property {string | number} [sheet]  a spreadsheet's sheet by name or index (0-based); the first visible one by default
 * @property {Partial<import("./limits.js").Limits>} [limits]
 * @property {AbortSignal} [signal]
 * @property {(progress: ImportProgress) => void} [onProgress]
 * @property {Array<ImportType | null | undefined> | Record<string, ImportType>} [types]  type override by position or by column name
 * @property {string} [locale]  decides the order of ambiguous dates written with slashes (en-US: month first)
 */

const MAX_RENAMED_NOTES = 20;
/** Rows the header is looked for in: a title block above the header is rarely longer. */
const HEADER_SAMPLE = 50;
/** Rows between two progress reports and abort checks. */
export const ROW_STEP = 16_384;

// controls and invisible characters (util.js); tab, line feed and carriage return become spaces
const REMOVED = new RegExp(`${CONTROLS.source}|${HIDDEN.source}`, "gu");
const REMOVED_ANY = new RegExp(REMOVED.source, "u");
const BREAKS = /[\t\r\n\u2028\u2029]+/g;

/** The longest message and the longest name or value from a file in one, in characters. */
const MESSAGE_LENGTH = 1_024;
const QUOTED_LENGTH = 256;

/** Text from a file for a message: cleaned, and cut without leaving half of an astral character. */
const shortText = (text, max) => cleanText(text).slice(0, max).replace(/\p{Surrogate}$/u, "");

/**
 * A PivotkitError for a file that cannot be read, naming it. The message and the texts in `params` may
 * quote the file: they are cleaned and cut here, and a text of `params` is cut in the message too.
 * @param {string} reason  machine code: WRONG_TYPE, BINARY, UNCLOSED_QUOTE, INVALID_JSON, NO_TABLE, ...
 * @param {string} file
 * @param {string} message  English text; the file name is put in front
 * @param {Record<string, unknown>} [params]
 */
export function fileError(reason, file, message, params = {}) {
    const details = { reason, file, ...params };
    let text = `"${file}": ${message}`;
    for (const [key, value] of Object.entries(details)) {
        if (typeof value !== "string") continue;
        details[key] = shortText(value, QUOTED_LENGTH);
        // a long name must not push what to do out of the message
        if (value.length > QUOTED_LENGTH) text = text.replaceAll(value, () => details[key]);
    }
    return new PivotkitError("INVALID_FILE", shortText(text, MESSAGE_LENGTH), details);
}

/**
 * A LIMIT_EXCEEDED error that names the file, the limit and what to change. The key in brackets is
 * the one of `limits`; a UI that reads files with other limits of its own (pivotkit-react's
 * `importLimits`) says the same words, so the hint names no key.
 * @param {string} limit
 * @param {number} value
 * @param {number} max
 * @param {string} file
 * @param {string} what  what was counted, in English ("rows", "columns", "shared strings and
 *   formats"): in the message and in `details.what`, so a UI can tell two counts of one limit apart
 */
export function limitError(limit, value, max, file, what) {
    return new PivotkitError(
        "LIMIT_EXCEEDED",
        `"${file}" has more than ${shown(max)} ${what} (limits.${limit}): load a smaller extract of it, or raise this limit`,
        { limit, value, max, file, what }
    );
}

/**
 * Throws LIMIT_EXCEEDED for the file when `value` is above `max`.
 */
export function checkFileLimit(limit, value, max, file, what) {
    if (value > max) {
        throw limitError(limit, value, max, file, what);
    }
}

/** The file's name for messages. */
export function fileName(file, options) {
    const own = file && typeof file === "object" && typeof (/** @type {any} */ (file).name) === "string" ? /** @type {any} */ (file).name : "";
    return shortText(String(options?.name ?? own ?? ""), QUOTED_LENGTH) || "file";
}

/**
 * The bytes of a file after its size was checked against `limits.fileBytes`: a Blob (a File), an
 * ArrayBuffer or a Uint8Array.
 * @param {Blob | ArrayBuffer | Uint8Array} file
 * @param {import("./limits.js").Limits} limits
 * @param {string} name
 * @returns {Promise<Uint8Array>}
 */
export async function bytesOf(file, limits, name) {
    if (file instanceof Uint8Array) {
        checkFileLimit("fileBytes", file.byteLength, limits.fileBytes, name, "bytes");
        return file;
    }
    if (file instanceof ArrayBuffer) {
        checkFileLimit("fileBytes", file.byteLength, limits.fileBytes, name, "bytes");
        return new Uint8Array(file);
    }
    if (typeof Blob !== "undefined" && file instanceof Blob) {
        checkFileLimit("fileBytes", file.size, limits.fileBytes, name, "bytes");
        return new Uint8Array(await file.arrayBuffer());
    }
    throw new PivotkitError("INVALID_ARGUMENT", "read(file): file must be a File, a Blob, an ArrayBuffer or a Uint8Array");
}

/** The options of a reader with their limits resolved. */
export function readOptions(options) {
    const o = options ?? {};
    if (typeof o !== "object") {
        throw new PivotkitError("INVALID_OPTION", "read(file, options): options must be an object");
    }
    return { ...o, limits: resolveLimits(o) };
}

/**
 * The English text of a note.
 * @param {string} code
 * @param {Record<string, string | number>} p
 */
export const noteMessage = (code, p) => (Object.hasOwn(NOTE_TEXTS, code) ? NOTE_TEXTS[code](p) : code);

/** A note with its English text. */
export function note(code, params = {}) {
    // a param can come from the file (a sheet name, a JSON key, a separator): text, cleaned and short
    const clean = {};
    for (const [k, v] of Object.entries(params)) clean[k] = typeof v === "string" ? v.replace(REMOVED, "").slice(0, QUOTED_LENGTH) : v;
    return { code, params: clean, message: noteMessage(code, clean) };
}

/**
 * Text without control and direction characters, line breaks and tabs as one space, trimmed.
 * @param {string} text
 */
export function cleanText(text) {
    return text.replace(REMOVED, "").replace(BREAKS, " ").trim();
}

// ---------------------------------------------------------------------------------------------------
// Reading values from text

// English: "," only between groups of three digits ("1,234.5"), so "1,5" is never 15
// a first group of digits never starts with 0: "0,125" and "0.500" are decimals, not 125 and 500
const EN_NUMBER = /^[+-]?(?:(?:[1-9]\d{0,2}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/;
// an exponent only without groups: "1.234e5" is English
const DE_NUMBER = /^[+-]?(?:(?:[1-9]\d{0,2}(?:\.\d{3})+|\d+)(?:,\d+)?|\d+(?:,\d+)?[eE][+-]?\d+)$/;
// only groups of three: "1,234,567" or "1.234.567", a whole number in either notation
const GROUPED = /^[+-]?[1-9]\d{0,2}(?:([.,])\d{3})(?:\1\d{3})*$/;
// a leading zero before another digit: a postcode or an identifier ("01067", "007"), kept as text
const LEADING_ZERO = /^[+-]?0\d/;
// more significant digits than a double holds exactly: an identifier, kept as text
const MAX_DIGITS = 15;
const DOTTED_DATE = /^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:[ T,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/;
const SLASH_DATE = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/;
const TRUE_TEXT = new Set(["true", "wahr"]);
const FALSE_TEXT = new Set(["false", "falsch"]);
/** The longest of these words, in characters. */
const MAX_BOOLEAN = 6;

const pad2 = (x) => String(x).padStart(2, "0");

/** ISO text of a wall-clock date and time; null when the day or time does not exist. */
function isoOf(y, mo, d, h, mi, s) {
    if (mo < 1 || mo > 12 || d < 1 || h > 23 || mi > 59 || s > 59) {
        return null;
    }
    const t = new Date(Date.UTC(2000, mo - 1, d));
    t.setUTCFullYear(y);
    if (t.getUTCDate() !== d) {
        return null;
    }
    const day = `${String(y).padStart(4, "0")}-${pad2(mo)}-${pad2(d)}`;
    return h === 0 && mi === 0 && s === 0 ? day : `${day}T${pad2(h)}:${pad2(mi)}:${pad2(s)}`;
}

function dateParts(m) {
    return [+m[1], +m[2], +m[3], m[4] === undefined ? 0 : +m[4], m[5] === undefined ? 0 : +m[5], m[6] === undefined ? 0 : +m[6]];
}

/**
 * A date written as text as ISO text; null when it is no date.
 * @param {string} t  trimmed
 * @param {"dmy" | "mdy"} order  for dates with slashes
 */
export function textToDate(t, order) {
    if (t.length > 40) {
        return null;
    }
    if (parseIso(t) !== null) {
        return t;
    }
    let m = DOTTED_DATE.exec(t);
    if (m) {
        const [d, mo, y, h, mi, s] = dateParts(m);
        return isoOf(y, mo, d, h, mi, s);
    }
    m = SLASH_DATE.exec(t);
    if (m) {
        const [a, b, y, h, mi, s] = dateParts(m);
        return order === "mdy" ? isoOf(y, a, b, h, mi, s) : isoOf(y, b, a, h, mi, s);
    }
    return null;
}

function digitCount(t) {
    let n = 0;
    for (let i = 0; i < t.length; i++) {
        const c = t.charCodeAt(i);
        if (c >= 48 && c <= 57) {
            n++;
        }
    }
    return n;
}

/**
 * A number written as text in a notation; null when it is none. English: "1234.5" or "1,234.5"
 * ("1,5" is never 15); German: "1.234,5" or "1234,5".
 * @param {string} t  trimmed
 * @param {"." | ","} decimal
 */
export function textToNumber(t, decimal) {
    if (t.length > 40 || !(decimal === "," ? DE_NUMBER : EN_NUMBER).test(t)) {
        return null;
    }
    const n = Number(decimal === "," ? t.replaceAll(".", "").replace(",", ".") : t.replaceAll(",", ""));
    return Number.isFinite(n) ? n : null;
}

/** Whether a number written as text must stay text: a leading zero or more digits than a double holds. */
function keepsText(t) {
    if (LEADING_ZERO.test(t)) {
        return true;
    }
    // a whole number of more digits than a double holds exactly is an identifier (a long fraction is
    // not), also when its digits are grouped
    return (/^[+-]?\d+$/.test(t) || GROUPED.test(t)) && digitCount(t) > MAX_DIGITS;
}

function textToBoolean(t) {
    if (t.length > MAX_BOOLEAN) return null;
    const s = t.toLowerCase();
    if (TRUE_TEXT.has(s)) return true;
    if (FALSE_TEXT.has(s)) return false;
    return null;
}

// ---------------------------------------------------------------------------------------------------
// Converting values to a type (shared by inference, an override and retype)

const MS_PER_DAY = 86_400_000;
// Excel's day 0 in the 1900 system (serials from 61 on; Excel counts a 29 February 1900 that never was)
const EXCEL_EPOCH = Date.UTC(1899, 11, 30);
const YEAR_10000 = Date.UTC(10000, 0, 1);

/** The nearest whole second; the last moments of the year 9999, a common "never expires", stay in it. */
function nearestSecond(ms) {
    const second = Math.round(ms / 1000) * 1000;
    return second === YEAR_10000 && ms < YEAR_10000 ? second - 1000 : second;
}

/** ISO wall-clock text of a Date whose UTC fields are the wall clock (as a spreadsheet's dates are read). */
export function dateToIso(d) {
    let ms = d.getTime();
    if (!isDateMs(ms)) {
        return null;
    }
    // a spreadsheet's serial date is a fraction of a day: 08:49:40 can come back as 08:49:39.999
    if (Math.abs(ms - Math.round(ms / 1000) * 1000) <= 2) ms = nearestSecond(ms);
    // "2026-11-10T08:30:00.000Z"; a year before 0 or after 9999 is longer, so what goes is cut from the end
    const iso = new Date(ms).toISOString();
    if (ms % MS_PER_DAY === 0) {
        return iso.slice(0, -"T00:00:00.000Z".length);
    }
    return ms % 1000 === 0 ? iso.slice(0, -".000Z".length) : iso.slice(0, -"Z".length);
}

/**
 * Converters per type: a cleaned value as read -> a value of the type, or undefined when it does not
 * convert (null stays null). Text a number reads in the hint's decimal mark first, then in the other
 * one; with `onlyDecimal` (a mark the caller picked for the column) in the hint's mark alone.
 */
const TO = {
    string(v) {
        if (typeof v === "string") return v;
        if (v instanceof Date) return dateToIso(v) ?? undefined;
        return String(v);
    },
    number(v, hints, onlyDecimal) {
        if (typeof v === "number") return v;
        if (typeof v === "boolean") return v ? 1 : 0;
        if (typeof v === "string") {
            const first = textToNumber(v, hints.decimal);
            return first ?? (onlyDecimal ? undefined : textToNumber(v, hints.decimal === "," ? "." : ",")) ?? undefined;
        }
        return undefined;
    },
    date(v, hints) {
        if (v instanceof Date) return dateToIso(v) ?? undefined;
        if (typeof v === "string") return textToDate(v, hints.dateOrder) ?? undefined;
        if (typeof v === "number" && hints.serialDates && v > 0 && v < 2_958_466) {
            return dateToIso(new Date(nearestSecond(EXCEL_EPOCH + v * MS_PER_DAY))) ?? undefined;
        }
        return undefined;
    },
    boolean(v) {
        if (typeof v === "boolean") return v;
        if (typeof v === "number") return v === 1 ? true : v === 0 ? false : undefined;
        if (typeof v === "string") {
            const b = textToBoolean(v);
            if (b !== null) return b;
            if (v.length > MAX_BOOLEAN) return undefined;
            const s = v.toLowerCase();
            if (s === "yes" || s === "1") return true;
            if (s === "no" || s === "0") return false;
        }
        return undefined;
    }
};

/**
 * Converts one column's values as read to a type.
 * @param {unknown[]} raw
 * @param {ImportType} type
 * @param {ImportHints} hints
 * @param {boolean} [onlyDecimal]  numbers in text read in `hints.decimal` alone
 * @returns {{ values: unknown[], failed: number }}
 */
export function convertColumn(raw, type, hints, onlyDecimal = false) {
    if (type === "string" && raw.every((v) => v === null || typeof v === "string")) {
        return { values: raw, failed: 0 };
    }
    const to = TO[type];
    const values = new Array(raw.length);
    let failed = 0;
    for (let i = 0; i < raw.length; i++) {
        const v = raw[i];
        if (v === null) {
            values[i] = null;
            continue;
        }
        const out = to(v, hints, onlyDecimal);
        if (out === undefined) {
            values[i] = null;
            failed++;
        } else {
            values[i] = out;
        }
    }
    return { values, failed };
}

/**
 * The type of a column from its values as read, and how its text was read: dates before numbers
 * ("10.11.2026" is a date, not 10112026), a leading zero or a long number keeps text, and the number
 * notation the column's text fits (the hint's decimal mark first when it fits both).
 * @param {unknown[]} raw
 * @param {ImportHints} hints
 * @returns {{ type: ImportType, dateOrder?: "dmy" | "mdy", ambiguousOrder?: boolean, decimal?: "." | ",", ambiguousDecimal?: boolean, example?: string, point?: number, comma?: number }}
 */
export function inferColumn(raw, hints) {
    let numbers = 0;
    let booleans = 0;
    let dates = 0;
    let texts = 0;
    for (const v of raw) {
        if (v === null) continue;
        if (typeof v === "number") numbers++;
        else if (typeof v === "boolean") booleans++;
        else if (v instanceof Date) dates++;
        else texts++;
    }
    const filled = numbers + booleans + dates + texts;
    if (filled === 0) {
        return { type: "string" };
    }
    if (texts === 0) {
        // values with types of their own (a spreadsheet, JSON): one kind is that type, a mix is text
        if (numbers === filled) return { type: "number" };
        if (booleans === filled) return { type: "boolean" };
        if (dates === filled) return { type: "date" };
        return { type: "string" };
    }
    if (texts !== filled) {
        // text next to typed values: dates and ISO text are dates, anything else is text
        if (numbers === 0 && booleans === 0 && raw.every((v) => v === null || v instanceof Date || (typeof v === "string" && parseIso(v) !== null))) {
            return { type: "date" };
        }
        return { type: "string" };
    }
    if (hints.textNumbers === false) {
        return { type: raw.every((v) => v === null || parseIso(/** @type {string} */ (v)) !== null) ? "date" : "string" };
    }
    return inferText(/** @type {Array<string | null>} */ (raw), hints);
}

/**
 * Which number notations a column of text fits, value by value: English, German, and whether a value
 * reads as a different number in each ("1,234", "1.500"), so the choice needs a note. Also used when
 * a person makes a text column a number (applyTypes).
 */
function numberNotations() {
    /** @type {{ en: boolean, de: boolean, example: string | null, point: number, comma: number }} example: the first value both notations read, as different numbers; point, comma: its number in each */
    const fits = { en: true, de: true, example: null, point: 0, comma: 0 };
    return {
        fits,
        /** @param {string} t */
        add(t) {
            if (keepsText(t)) {
                fits.en = false;
                fits.de = false;
                return;
            }
            const en = textToNumber(t, ".");
            const de = textToNumber(t, ",");
            if (en === null) fits.en = false;
            if (de === null) fits.de = false;
            if (fits.example === null && en !== null && de !== null && en !== de) {
                fits.example = t;
                fits.point = en;
                fits.comma = de;
            }
        },
        /** @param {ImportHints} hints */
        result(hints) {
            if (!fits.en && !fits.de) return { type: /** @type {const} */ ("string") };
            /** @type {"." | ","} */
            const decimal = fits.en && fits.de ? hints.decimal : fits.en ? "." : ",";
            // the column fits both and a value reads as different numbers in them: the choice needs a note.
            // A value only one notation fits ("5,5") decides the column: "1,234" next to it is 1.234, no note.
            const ambiguous = fits.en && fits.de && fits.example !== null;
            return { type: /** @type {const} */ ("number"), decimal, ...(ambiguous ? { ambiguousDecimal: true, example: fits.example, point: fits.point, comma: fits.comma } : {}) };
        }
    };
}

/**
 * The type of a column of text.
 * @param {Array<string | null>} raw
 * @param {ImportHints} hints
 * @returns {{ type: ImportType, dateOrder?: "dmy" | "mdy", ambiguousOrder?: boolean, decimal?: "." | ",", ambiguousDecimal?: boolean, example?: string, point?: number, comma?: number }}
 */
function inferText(raw, hints) {
    let bool = true;
    let iso = true;
    let dotted = true;
    let slash = true;
    let dayFirst = false;
    let monthFirst = false;
    const numbers = numberNotations();
    for (const t of raw) {
        if (t === null) continue;
        if (bool && textToBoolean(t) === null) bool = false;
        if (iso && parseIso(t) === null) iso = false;
        if (dotted && (!DOTTED_DATE.test(t) || textToDate(t, "dmy") === null)) dotted = false;
        if (slash) {
            const m = t.length <= 40 ? SLASH_DATE.exec(t) : null;
            if (!m) {
                slash = false;
            } else {
                if (+m[1] > 12) dayFirst = true;
                if (+m[2] > 12) monthFirst = true;
            }
        }
        if (numbers.fits.en || numbers.fits.de) numbers.add(t);
        if (!bool && !iso && !dotted && !slash && !numbers.fits.en && !numbers.fits.de) {
            return { type: "string" };
        }
    }
    if (bool) return { type: "boolean" };
    if (iso || dotted) return { type: "date" };
    if (slash && !(dayFirst && monthFirst)) {
        /** @type {"dmy" | "mdy"} */
        const order = dayFirst ? "dmy" : monthFirst ? "mdy" : hints.dateOrder;
        const all = raw.every((t) => t === null || textToDate(t, order) !== null);
        if (all) {
            return { type: "date", dateOrder: order, ambiguousOrder: !dayFirst && !monthFirst };
        }
    }
    return numbers.result(hints);
}

// ---------------------------------------------------------------------------------------------------
// The table builder

// whole numbers from here on hold no more than 15 to 17 exact digits; from 1e21 on JSON writes them
// with an exponent, as measurements, not as identifiers
const ROUNDED_BELOW = 1e21;

/**
 * Counts a number a double changed before the reader saw it (JSON's 1e999 is Infinity, its
 * 9007199254740993 is 9007199254740992): it can only be noted, by column.
 */
function countNumber(v, column, counts) {
    if (typeof v !== "number" || Number.isNaN(v)) return;
    const add = (map) => map.set(column, (map.get(column) ?? 0) + 1);
    if (!Number.isFinite(v)) add(counts.tooLarge);
    else if (Number.isInteger(v) && !Number.isSafeInteger(v) && Math.abs(v) < ROUNDED_BELOW) add(counts.rounded);
}

/** The characters of a text that are cleaned; what follows them is cut. */
const LONGEST_CLEANED = 1024 * 1024;

/**
 * A text of a file cleaned before its cells are read, for a format whose cells name texts (a workbook's
 * shared strings): cleaned once, however many cells have it, and counted for the notes in each.
 */
class CleanText {
    constructor(text, max) {
        this.removed = 0;
        this.cut = 0;
        this.text = cleanString(text, max, this);
    }
}

/**
 * A cleaned value as read: text without control and direction characters, line breaks as spaces,
 * trimmed and cut to `max`; a non-finite number (JSON's 1e999), an invalid date and empty text are
 * null; a nested value is its JSON text. `counts` counts the text changed, where a note says so.
 */
function cleanValue(v, max, counts = { removed: 0, cut: 0 }) {
    if (v === null || v === undefined) return null;
    switch (typeof v) {
        case "string":
            return cleanString(v, max, counts);
        case "number":
            return Number.isFinite(v) ? v : null;
        case "boolean":
            return v;
        case "bigint":
            return Number.isSafeInteger(Number(v)) ? Number(v) : String(v);
        case "object":
            if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
            if (v instanceof CleanText) {
                counts.removed += v.removed;
                counts.cut += v.cut;
                return v.text !== null && v.text.length > max ? cleanString(v.text, max, counts) : v.text;
            }
            try {
                const json = JSON.stringify(v) ?? "";
                // an empty object holds no value: a blank cell, as an empty text is
                return json === "{}" ? null : cleanString(json, max, counts);
            } catch {
                return null;
            }
        default:
            return null;
    }
}

function cleanString(s, max, counts) {
    // far more than is kept: replacing in a text of tens of millions of characters takes gigabytes
    const most = Math.max(LONGEST_CLEANED, max);
    let t = s.slice(0, most);
    if (REMOVED_ANY.test(t)) {
        t = t.replace(REMOVED, "");
        counts.removed++;
    }
    t = t.replace(BREAKS, " ").trim();
    if (t.length > max || s.length > most) {
        t = t.slice(0, max);
        counts.cut++;
    }
    // a copy where little is left: V8 keeps the whole text behind a part of it
    if (t.length * 2 < s.length) t = ` ${t}`.slice(1);
    return t === "" ? null : t;
}

/**
 * The hints a table reads its text with: the given ones where they are valid, else "." and the
 * locale's order of day and month (month first for en-US and without a locale).
 * @param {Partial<ImportHints> | undefined} given
 * @param {string} [locale]
 * @returns {ImportHints}
 */
export function tableHints(given, locale) {
    return {
        decimal: given?.decimal === "," || given?.decimal === "." ? given.decimal : ".",
        dateOrder: given?.dateOrder === "dmy" || given?.dateOrder === "mdy" ? given.dateOrder : !locale || /^en-US$/i.test(locale) ? "mdy" : "dmy",
        ...(given?.serialDates ? { serialDates: true } : {}),
        ...(given?.textNumbers === false ? { textNumbers: false } : {})
    };
}

/**
 * The position of the header among the first rows: the first row with at least half as many values as
 * the fullest row that is not wide. A row is wide when most rows below it have less than half as many
 * cells; one wide row near the top does not take the header's place, while a title block (rows
 * narrower than those below them) is still skipped. `rows.length` when no row has a value.
 * @param {number[]} width  each row's count of values
 * @param {number[]} cells  each row's count of cells, empty ones included
 * @returns {number}
 */
function headerAt(width, cells) {
    let max = 0;
    for (let i = 0; i < width.length; i++) {
        if (width[i] === 0) continue;
        let below = 0;
        let narrow = 0;
        for (let j = i + 1; j < width.length; j++) {
            if (width[j] === 0) continue;
            below++;
            if (cells[j] * 2 < cells[i]) narrow++;
        }
        if (narrow * 2 <= below) max = Math.max(max, width[i]);
    }
    const at = width.findIndex((w) => w > 0 && w * 2 >= max);
    return at < 0 ? width.length : at;
}

/**
 * Builds a table row by row. A reader calls `header()` when its format names the columns (JSON),
 * else the header is found in the first 50 rows (`headerAt`); the rows above it are a title block and
 * are skipped.
 *
 * @param {object} options
 * @param {string} options.file  the file name for messages
 * @param {import("./limits.js").Limits} options.limits
 * @param {Partial<ImportHints>} [options.hints]
 * @param {string} [options.locale]
 */
export function createTable(options) {
    const { file, limits } = options;
    const hints = tableHints(options.hints, options.locale);
    /** @type {ImportNote[]} */
    const notes = [];
    /** numbers a double changed, by column: too large to hold, and whole numbers that may have lost digits */
    const counts = { removed: 0, cut: 0, empty: 0, extraRows: 0, tooLarge: new Map(), rounded: new Map() };
    const clean = (v, changed) => cleanValue(v, limits.textLength, changed);
    /** @type {number[]} the rows with more cells than the named header (longRowsOf decides) */
    const wideRows = [];
    /** what longRowsOf needs to tell a separator that ends every line: the rows' least and most width, and whether a cell beyond the named header has a value */
    const shape = { min: Infinity, max: 0, beyond: false };
    let namedWidth = 0;
    /** @type {unknown[][]} */
    const columns = [];
    /** @type {unknown[] | null} */
    let header = null;
    let headerWidth = 0;
    let rowCount = 0;
    /** @type {unknown[][] | null} */
    let sample = [];

    const addColumn = () => {
        checkFileLimit("columns", columns.length + 1, limits.columns, file, "columns");
        columns.push(new Array(rowCount).fill(null));
    };

    const push = (cells) => {
        let filled = 0;
        const row = new Array(cells.length);
        for (let i = 0; i < cells.length; i++) {
            countNumber(cells[i], i, counts);
            const v = clean(cells[i], counts);
            row[i] = v;
            if (v !== null) filled = i + 1;
        }
        if (filled === 0) {
            counts.empty++;
            return;
        }
        if (filled > headerWidth) {
            counts.extraRows++;
        }
        shape.min = Math.min(shape.min, cells.length);
        shape.max = Math.max(shape.max, cells.length);
        if (filled > namedWidth) shape.beyond = true;
        if (cells.length > namedWidth) wideRows.push(rowCount);
        if (filled > columns.length) {
            // a wide row late in a long file: the limits before a column of rowCount values is allocated
            checkFileLimit("columns", filled, limits.columns, file, "columns");
            checkFileLimit("importCells", (rowCount + 1) * filled, limits.importCells, file, "values (rows x columns)");
        }
        while (columns.length < filled) addColumn();
        rowCount++;
        checkFileLimit("rows", rowCount, limits.rows, file, "rows");
        checkFileLimit("importCells", rowCount * columns.length, limits.importCells, file, "values (rows x columns)");
        for (let c = 0; c < columns.length; c++) {
            columns[c].push(c < filled ? row[c] : null);
        }
    };

    const setHeader = (cells) => {
        header = cells.map((v) => {
            const c = cleanValue(v, limits.name);
            return c === null ? null : c instanceof Date ? dateToIso(c) : String(c);
        });
        headerWidth = header.length;
        // the header's named width: its empty cells at the end are a separator that ends the line
        namedWidth = header.length;
        while (namedWidth > 0 && (header[namedWidth - 1] === null || header[namedWidth - 1] === "")) namedWidth--;
        checkFileLimit("columns", headerWidth, limits.columns, file, "columns");
        for (let c = 0; c < headerWidth; c++) columns.push([]);
    };

    const flushSample = () => {
        const rows = sample ?? [];
        sample = null;
        if (header === null) {
            const width = rows.map((r) => {
                let filled = 0;
                for (const v of r) if (clean(v) !== null) filled++;
                return filled;
            });
            const at = headerAt(width, rows.map((r) => r.length));
            const skipped = width.slice(0, at).filter((w) => w > 0).length;
            if (skipped > 0) notes.push(note("LINES_SKIPPED", { count: at }));
            setHeader(at < rows.length ? rows[at] : []);
            rows.splice(0, at + 1);
        }
        for (const r of rows) push(r);
    };

    return {
        /**
         * A text that several cells have, cleaned once: put what it returns in each of their rows.
         * `text` is what the table keeps of it, null when nothing is left.
         * @param {string} text
         * @returns {{ readonly text: string | null }}
         */
        text: (text) => new CleanText(text, limits.textLength),
        /** The column names, when the format has them apart from the rows. */
        header(cells) {
            setHeader(cells);
        },
        /** One row of cells, in column order. */
        row(cells) {
            if (sample !== null && header === null) {
                sample.push(cells);
                if (sample.length >= HEADER_SAMPLE) flushSample();
                return;
            }
            if (sample !== null) flushSample();
            push(cells);
        },
        get rowCount() {
            return rowCount + (sample?.length ?? 0);
        },
        /** A note of the reader (encoding, separator, sheet, ...). */
        note(code, params) {
            notes.push(note(code, params));
        },
        /**
         * The table, typed: the inferred types, or `types` where given.
         * @param {ReadOptions["types"]} [types]
         * @returns {ImportTable}
         */
        finish(types) {
            if (sample !== null) flushSample();
            return finishTable({ header: header ?? [], columns, rowCount, notes, counts, hints, limits, types, longRows: longRowsOf(wideRows, shape, namedWidth) });
        }
    };
}

/**
 * The rows whose cells may be shifted: those with more cells than the named header. None where the
 * file is uniform: every row as wide, wider than the named header, and every cell beyond it empty in
 * every row (an export that ends every line with a separator). Any mix counts every wider row.
 * @param {number[]} wideRows
 * @param {{ min: number, max: number, beyond: boolean }} shape
 * @param {number} namedWidth
 * @returns {number[]}
 */
function longRowsOf(wideRows, shape, namedWidth) {
    const uniform = shape.min === shape.max && shape.min > namedWidth && !shape.beyond;
    return uniform ? [] : wideRows;
}

/** Column names: cleaned, "Column N" for an empty one, "Name (2)" for a repeated one (case-insensitive). */
function nameColumns(header, count, notes) {
    const names = [];
    const unique = createUniqueNames();
    let renamed = 0;
    const rename = (position, from, to) => {
        renamed++;
        if (renamed <= MAX_RENAMED_NOTES) notes.push(note("COLUMN_RENAMED", { position, from, to }));
    };
    for (let c = 0; c < count; c++) {
        const given = c < header.length ? header[c] : null;
        let name;
        if (given === null || given === "") {
            name = unique(`Column ${c + 1}`);
            if (c < header.length) rename(c + 1, "", name);
        } else {
            name = unique(given);
            if (name !== given) rename(c + 1, given, name);
        }
        names.push(name);
    }
    if (renamed > MAX_RENAMED_NOTES) notes.push(note("COLUMNS_RENAMED_MORE", { count: renamed - MAX_RENAMED_NOTES }));
    return names;
}

function finishTable({ header, columns, rowCount, notes, counts, hints, limits, types, longRows = [] }) {
    // columns without a name and without a value go
    const keep = [];
    for (let c = 0; c < columns.length; c++) {
        const named = c < header.length && header[c] !== null && header[c] !== "";
        if (!named && columns[c].every((v) => v === null)) {
            if (c < header.length) notes.push(note("COLUMN_DROPPED", { position: c + 1 }));
            continue;
        }
        keep.push(c);
    }
    const keptHeader = keep.map((c) => (c < header.length ? header[c] : null));
    const names = nameColumns(keptHeader, keep.length, notes);
    const unnamed = names.filter((_, i) => keptHeader[i] === null || keptHeader[i] === "");
    const raw = keep.map((c) => columns[c]);
    const added = keep.filter((c) => c >= header.length).length;
    if (counts.extraRows > 0 && added > 0) notes.push(note("COLUMNS_ADDED", { rows: counts.extraRows, count: added }));
    if (counts.empty > 0) notes.push(note("ROWS_EMPTY", { count: counts.empty }));
    if (counts.cut > 0) notes.push(note("TEXT_CUT", { count: counts.cut, max: limits.textLength }));
    if (counts.removed > 0) notes.push(note("CHARACTERS_REMOVED", { count: counts.removed }));
    keep.forEach((c, k) => {
        if (counts.tooLarge?.has(c)) notes.push(note("NUMBERS_TOO_LARGE", { column: names[k], count: counts.tooLarge.get(c) }));
        if (counts.rounded?.has(c)) notes.push(note("NUMBERS_ROUNDED", { column: names[k], count: counts.rounded.get(c) }));
    });
    /** @type {ImportTable} */
    const table = {
        columns: names,
        types: [],
        data: [],
        raw,
        detected: [],
        rowCount,
        notes,
        hints,
        unnamed,
        longRows
    };
    const inferred = raw.map((values) => inferColumn(values, hints));
    table.detected = inferred.map((x) => x.type);
    return applyTypes(table, types, inferred);
}

/**
 * The table with its columns typed: `types` (by position, or by name case-insensitively) where given,
 * else the inferred type; a number column with a mark in `marks` reads its text in that mark alone.
 * @param {ImportTable} table
 * @param {ReadOptions["types"]} types
 * @param {Array<ReturnType<typeof inferColumn>>} [inferred]
 * @param {Array<"." | "," | undefined>} [marks]  the decimal mark picked per column, by position
 * @returns {ImportTable}
 */
function applyTypes(table, types, inferred, marks = []) {
    const wanted = /** @type {Array<ImportType | undefined>} */ (byPosition(table.columns, types, IMPORT_TYPES));
    const notes = table.notes.filter((x) => !COLUMN_NOTES.has(x.code));
    const outTypes = [];
    const data = [];
    for (let c = 0; c < table.columns.length; c++) {
        const type = wanted[c] ?? table.detected[c];
        const mark = type === "number" ? marks[c] : undefined;
        if (table.types[c] === type && table.data[c] !== undefined && !mark) {
            // the column keeps its type: its values and its notes stay as they are
            outTypes.push(type);
            data.push(table.data[c]);
            notes.push(...table.notes.filter((x) => COLUMN_NOTES.has(x.code) && x.params.column === table.columns[c]));
            continue;
        }
        const typed = typeColumn(table, c, type, inferred?.[c], mark);
        notes.push(...typed.notes);
        outTypes.push(type);
        data.push(typed.values);
    }
    return { ...table, types: outTypes, data, notes };
}

/**
 * One column's values as `type`, with the notes about how they were read.
 * @param {ImportTable} table
 * @param {number} c
 * @param {ImportType} type
 * @param {ReturnType<typeof inferColumn> | undefined} own  the column's inferred reading, when its type is the detected one
 * @param {"." | "," | undefined} mark  the decimal mark picked for the column
 */
function typeColumn(table, c, type, own, mark) {
    const column = table.columns[c];
    const found = readingOf(table.raw[c], type, own, table.hints);
    // a picked mark replaces the one found; the note stays while the values fit both, so the choice can go back
    const read = mark ? { ...(found ?? { type }), decimal: mark } : found;
    // a column read in another notation than the table's hint converts in that notation first
    const hints = { ...table.hints, ...(read?.decimal ? { decimal: read.decimal } : {}), ...(read?.dateOrder ? { dateOrder: read.dateOrder } : {}) };
    const notes = [];
    if (read?.ambiguousOrder) notes.push(note("DATE_ORDER", { column, order: read.dateOrder }));
    if (read?.ambiguousDecimal) notes.push(note("DECIMAL_MARK", { column, decimal: read.decimal, example: read.example, point: read.point, comma: read.comma }));
    const { values, failed } = convertColumn(table.raw[c], type, hints, Boolean(mark));
    if (failed > 0) notes.push(note("VALUES_NOT_CONVERTED", { column, type, count: failed }));
    return { values, notes };
}

/** The notes about one column's reading; applyTypes makes them again when the column's type changes. */
const COLUMN_NOTES = new Set(["VALUES_NOT_CONVERTED", "DATE_ORDER", "DECIMAL_MARK"]);

/**
 * How a column's text is read as `type`: as inferred when that is its type; a column of text made a
 * number reads in the notation its values fit (the decimal mark is a column's, never a value's).
 * @param {unknown[]} raw
 * @param {ImportType} type
 * @param {ReturnType<typeof inferColumn> | undefined} own
 * @param {ImportHints} hints
 * @returns {ReturnType<typeof inferColumn> | undefined}
 */
function readingOf(raw, type, own, hints) {
    if (own && own.type === type) return own;
    if (type !== "number") return undefined;
    const numbers = numberNotations();
    for (const v of raw) {
        // a value that is no number in either notation is no evidence for one (it stays empty, noted)
        if (typeof v === "string" && (textToNumber(v, ".") !== null || textToNumber(v, ",") !== null)) numbers.add(v);
    }
    const read = numbers.result(hints);
    return read.type === "number" ? read : undefined;
}

/**
 * A setting per column (`types`, `decimal`) as one entry per column: an array by position or an
 * object by column name (case-insensitively); entries not in `allowed` are ignored.
 * @template T
 * @param {string[]} columns
 * @param {unknown} given
 * @param {readonly T[]} allowed
 * @returns {Array<T | undefined>}
 */
function byPosition(columns, given, allowed) {
    const ok = (v) => allowed.includes(/** @type {T} */ (v));
    const out = new Array(columns.length).fill(undefined);
    if (Array.isArray(given)) {
        for (let c = 0; c < columns.length; c++) {
            if (ok(given[c])) out[c] = given[c];
        }
    } else if (given && typeof given === "object") {
        const byName = new Map();
        for (const k of Object.keys(given)) {
            if (ok(given[k])) byName.set(k.toLowerCase(), given[k]);
        }
        columns.forEach((name, c) => {
            out[c] = byName.get(name.toLowerCase());
        });
    }
    return out;
}

/** @type {ReadonlyArray<"." | ",">} the decimal marks a caller can pick for a column */
const MARKS = Object.freeze([".", ","]);

/**
 * The table with other column types, from the values as read (`raw`): what the user picks in a
 * preview, without reading the file again. Values that do not convert are blank, with a note.
 * `options.decimal` picks the decimal mark of number columns ("." or ","), by position or by column
 * name: their text reads in that mark alone, a value that does not fit it is blank, with a note. A
 * column without one keeps its mark while its type stays, and reads in its values' notation again
 * when its type changes.
 * @param {ImportTable} table
 * @param {ReadOptions["types"]} types  by position or by column name; a missing entry keeps the column's current type
 * @param {{ decimal?: Array<"." | "," | null | undefined> | Record<string, "." | ","> }} [options]
 * @returns {ImportTable}
 */
export function retype(table, types, options = {}) {
    if (!table || !Array.isArray(table.columns) || !Array.isArray(table.raw) || table.raw.length !== table.columns.length) {
        throw new PivotkitError("INVALID_ARGUMENT", "retype(table, types): table must be a table read by a reader, with its raw values");
    }
    const wanted = /** @type {Array<ImportType | undefined>} */ (byPosition(table.columns, types, IMPORT_TYPES));
    const merged = table.columns.map((_, c) => wanted[c] ?? table.types[c] ?? table.detected[c]);
    const inferred = table.raw.map((values, c) => (merged[c] === table.detected[c] ? inferColumn(values, table.hints) : undefined));
    return applyTypes(table, merged, inferred, byPosition(table.columns, options?.decimal, MARKS));
}
