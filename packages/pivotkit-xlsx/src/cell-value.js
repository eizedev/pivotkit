/*
 * The value of a cell, by its type (`t`): a number, a date, a truth value or text. A type or a value
 * no workbook has is refused with the cell's address, never read as something else.
 *
 * Not part of the public API.
 */

import { decodeEscapes, ownText } from "./text.js";

const DAY = 86_400_000;
/** The serial number of 1970-01-01, and the days between Excel's two date systems. */
const UNIX_DAY = 25_569;
const DAYS_1904 = 1_462;
/** A date, a time or both, as ISO 8601 text. */
const ISO = /^(\d{4}-\d\d-\d\d)?(?:(?:^|[T ])(\d\d:\d\d(?::\d\d(?:\.\d+)?)?)(Z|[+-]\d\d:\d\d)?)?$/;
/** A number as a workbook writes it. The digits fit one way only: a pattern that can split them takes minutes for a long text. */
const NUMBER = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
/** The first and last moment with a year of four digits, as Excel's dates have. */
const FIRST_DATE = Date.parse("0001-01-01T00:00Z");
const LAST_DATE = Date.parse("9999-12-31T23:59:59.999Z");
/** The day Excel shows for a time without a date. */
const TIME_ONLY = "1899-12-30";

/**
 * The date of a serial number: days since the first day of the workbook's date system. Undefined out of
 * range, and in the 1900 system for a time before its first day: Excel shows none there, a duration below
 * zero is no date, and programs that write such dates count their time forwards or backwards.
 */
function serialToDate(serial, date1904) {
    if (serial < 0 && !date1904 && !Number.isInteger(serial)) return undefined;
    const ms = Math.floor((serial - UNIX_DAY + (date1904 ? DAYS_1904 : 0)) * DAY);
    return ms >= FIRST_DATE && ms <= LAST_DATE ? new Date(ms) : undefined;
}

/** ISO text as a date, or null. Without a zone it is wall clock, never the time in the machine's zone. */
function isoToDate(text) {
    const m = ISO.exec(text);
    if (!m || text === "") return null;
    const day = m[1] ?? TIME_ONLY;
    // JavaScript reads 30 February as 1 March
    const written = new Date(`${day}T00:00Z`);
    if (Number.isNaN(written.getTime()) || written.toISOString().slice(0, 10) !== day) return null;
    const date = new Date(`${day}T${m[2] ?? "00:00"}${m[3] ?? "Z"}`);
    return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * What a cell holds where a cell of its type has no place for it, and nothing where it has: a text in
 * `<is>` for a number. Undefined for any other cell. Without the check, the cell would be read as empty.
 * @param {{ type: string | undefined, value: string | undefined, inline: string | undefined }} cell
 */
export function misplaced({ type, value, inline }) {
    const inText = type === "inlineStr";
    const other = inText ? value : inline;
    if (other === undefined || other.trim() === "") return undefined;
    // without a type, a text alone is read
    if (type === undefined && value === undefined) return undefined;
    if (((inText ? inline : value) ?? "").trim() !== "") return undefined;
    return `a value in <${inText ? "v" : "is"}>, where the type "${(type ?? "n").slice(0, 20)}" has none`;
}

/**
 * The value of a cell that names no shared string; null for an empty one, undefined for a number in a date
 * format that is no date: Excel shows ##### for it.
 * @param {{ type: string | undefined, value: string | undefined, inline: string | undefined, style: string | undefined }} cell
 *   `value` is the text of its `<v>`, `inline` that of its `<is>`
 * @param {{ isDate: (style: string | undefined, negative: boolean) => boolean | undefined, date1904: boolean }} formats  `isDate`: undefined for a format the workbook does not hold
 * @param {(what: string) => Error} wrong  the error for a cell with `what`
 */
export function cellValue({ type, value, inline, style }, { isDate, date1904 }, wrong) {
    if (type === "inlineStr" || (type === undefined && value === undefined && inline !== undefined)) return ownText(decodeEscapes(inline ?? "")) || null;
    if (type === "str") return ownText(decodeEscapes(value ?? "")) || null;
    const text = (value ?? "").trim();
    if (text === "") return null;
    if (type === undefined || type === "n") {
        const number = Number(text);
        if (!NUMBER.test(text) || !Number.isFinite(number)) throw wrong(`the number "${text.slice(0, 40)}"`);
        const date = isDate(style, number < 0);
        if (date === undefined) throw wrong(`the cell format "${String(style).slice(0, 20)}", which the workbook does not hold`);
        return date ? serialToDate(number, date1904) : number;
    }
    if (type === "b") {
        if (text === "1" || text === "true") return true;
        if (text === "0" || text === "false") return false;
        throw wrong(`the truth value "${text.slice(0, 40)}"`);
    }
    if (type === "d") {
        const date = isoToDate(text);
        if (!date) throw wrong(`the date "${text.slice(0, 40)}"`);
        return date;
    }
    throw wrong(`the type "${type.slice(0, 20)}"`);
}
