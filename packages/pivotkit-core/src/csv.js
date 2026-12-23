/*
 * Export of a grid (toGrid) as CSV, TSV and JSON. The grid's locale decides the CSV's separator (";"
 * where "," is the decimal comma, as Excel does). csv-line.js quotes the cells and guards text a
 * spreadsheet would run as a formula.
 */

import { guardedFirstLine, guardedLine, plainLine, tsvLine } from "./csv-line.js";
import { expect } from "./errors.js";
import { exportCounter } from "./export-counter.js";
import { parseFormat } from "./format.js";
import { isGrid } from "./grid.js";
import { numberFormat } from "./intl.js";
import { DEFAULT_LOCALE, MS_PER_DAY, localeDecimal, pad, optionsOf } from "./util.js";

// the characters that change the direction of text, left out of every exported text (CSV, TSV, XLSX)
// as the import leaves them out (import-table.js): "invoice\u202Etxt.exe" would read as another name, and one before
// "=" would hide a formula from the guard
export const BIDI_CONTROLS = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;

const withoutBidi = (text) => text.replace(BIDI_CONTROLS, "");

/**
 * How a CSV writes its lines: guarded against formulas and without bidi controls (csv-line.js), or
 * with `formulaGuard: false` every text as it is. Any other value is an error: a guard that is off by
 * mistake is not noticed. One writer per file: its first call writes the first line.
 * @param {{ formulaGuard?: boolean }} options
 * @param {boolean} bom  whether the file starts with a byte order mark
 * @returns {(cells: string[], separator: string) => string}
 */
export function lineWriter({ formulaGuard = true }, bom) {
    expect(typeof formulaGuard === "boolean", "formulaGuard: true or false");
    if (!formulaGuard) {
        return plainLine;
    }
    let first = true;
    return (cells, separator) => {
        const texts = cells.map(withoutBidi);
        const line = first ? guardedFirstLine(texts, separator, bom) : guardedLine(texts, separator);
        first = false;
        return line;
    };
}

/**
 * Counts the cells of each line against `limits.exportText`, a quote twice as a quoted cell holds it,
 * and gives them back: before they become a line.
 * @param {{ limits?: Partial<import("./limits.js").Limits> }} options
 * @returns {(cells: string[]) => string[]}
 */
function lineCounter(options) {
    const count = exportCounter(options);
    return (cells) => {
        for (const text of cells) {
            count(text.includes('"') ? text.replace(/"/g, '""') : text);
        }
        return cells;
    };
}

/**
 * The CSV separator Excel expects for a locale: ";" where the decimal mark is ",".
 * @param {string | null} locale
 */
export function csvSeparator(locale) {
    return localeDecimal(locale) === "," ? ";" : ",";
}

/** A date value as ISO text: the day, and the time unless it is midnight; a year before 0 or after 9999 with its sign and six digits. */
function isoOf(wallMs) {
    const d = new Date(wallMs);
    const date = d.toISOString().split("T")[0];
    return wallMs % MS_PER_DAY === 0 ? date : `${date} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}

/**
 * A number as a spreadsheet reads it back: 15 significant digits (what Excel keeps), the shortest
 * form ("1.5e-20" stays that, not "-0"), "-" as the minus sign and the locale's decimal mark.
 */
function plainNumber(v, mark) {
    const text = String(Number(v.toPrecision(15)));
    return mark === "." ? text : text.replace(".", mark);
}

/** `v` rounded to `decimals` as Intl rounds it (half away from zero, on the exact value of the double). */
function rounded(v, decimals) {
    const r = Math.sign(v) * Number(Math.abs(v).toFixed(decimals));
    return r === 0 ? 0 : r;
}

/**
 * The `numbers` option of a text export, checked: true for "shown", false for "full" (the default).
 * @param {unknown} numbers
 * @param {string} fn
 */
function numbersShown(numbers, fn) {
    expect(numbers === undefined || /^(full|shown)$/.test(String(numbers)), `${fn}: numbers is "full" or "shown"`);
    return numbers === "shown";
}

/**
 * The decimals a format shows at most, in the unit it shows (percent: of the percentage), for writing
 * a number as the table shows it; null for a format whose text is not a plain rounded number
 * (compact, bytes, duration, dates, text).
 * @param {string | null | undefined} spec
 * @param {string} locale  for a currency's own decimals
 * @returns {number | null}
 */
function formatDecimals(spec, locale) {
    const f = parseFormat(spec) || { name: "number", arg: undefined, decimals: undefined };
    switch (f.name) {
        case "integer":
            return 0;
        case "number":
            return f.decimals ?? 2;
        case "percent":
        case "percent100":
            return f.decimals ?? 1;
        case "currency":
            return numberFormat(locale, { style: "currency", currency: (f.arg || "EUR").toUpperCase() }).resolvedOptions().maximumFractionDigits ?? 2;
        default:
            return null;
    }
}

/** The significant digits "shown" keeps of a number whose format has no plain decimals (compact, bytes, duration). */
const SHOWN_DIGITS = 12;

/**
 * A value cell's number. A percent and a "show values as" value are written as the table shows them:
 * rounded to the format's decimals, a percent in percent with a "%" ("-2.6%", which spreadsheets read
 * back as the fraction); the XLSX export keeps their full precision. Any other number is plain, with
 * full precision, or with `shown` rounded to its format's decimals as well (no float noise such as
 * 9.59999999999999 for 9.6; a format without plain decimals, such as compact or bytes, to
 * SHOWN_DIGITS significant digits).
 * @param {number} v
 * @param {string | undefined} format  the cell's format
 * @param {string} mark  decimal mark
 * @param {boolean} showAs  the value is a "show values as" calculation
 * @param {string} locale
 * @param {boolean} [shown]  every number rounded as the table shows it
 */
function numberText(v, format, mark, showAs, locale, shown = false) {
    const name = parseFormat(format)?.name;
    const percent = name === "percent" || name === "percent100";
    const decimals = shown || showAs || percent ? formatDecimals(format, locale) : null;
    const unit = name === "percent" ? v * 100 : v;
    const text = plainNumber(decimals !== null ? rounded(unit, decimals) : shown ? Number(unit.toPrecision(SHOWN_DIGITS)) : unit, mark);
    return percent ? `${text}%` : text;
}

/**
 * The cells of the grid with merges filled in, row by row: a row label merged down its rows is
 * repeated on each of them when `repeat` is true; covered header cells and the empty rest of a subtotal
 * label spanning sideways stay null. Shared by the text exports (CSV, TSV, JSON).
 * @param {import("./grid.js").Grid} grid
 * @param {boolean} repeat
 * @returns {Array<Array<import("./grid.js").GridCell | null>>}
 */
export function filledCells(grid, repeat) {
    const coveredBy = new Map();
    for (const m of grid.merges) {
        for (let r = m.row; r < m.row + m.rowSpan; r++) {
            for (let c = m.col; c < m.col + m.colSpan; c++) {
                if (r !== m.row || c !== m.col) {
                    coveredBy.set(`${r},${c}`, grid.rows[m.row][m.col]);
                }
            }
        }
    }
    return grid.rows.map((row, r) =>
        row.map((cell, c) => {
            if (cell) {
                return cell;
            }
            const origin = coveredBy.get(`${r},${c}`);
            return repeat && origin && origin.kind === "rowHeader" && origin.total === 0 && (origin.colSpan ?? 1) === 1 ? origin : null;
        })
    );
}

/**
 * A value cell with a finite number (a date as wall-clock milliseconds).
 * @param {import("./grid.js").GridCell} cell
 * @returns {cell is import("./grid.js").GridCell & { value: number }}
 */
export const isNumberCell = (cell) => cell.kind === "value" && typeof cell.value === "number" && Number.isFinite(cell.value);

/**
 * The grid as CSV text. Values are written as plain numbers with the locale's decimal mark, dates as
 * ISO dates; a percent and a "show values as" value as the table shows them (rounded, a percent in
 * percent with "%"), every other number with full precision, or with `numbers: "shown"` rounded to
 * its format's decimals too; labels of merged row headers are repeated on every row so each line
 * stands on its own. `flatHeader` writes one header row instead of one per column field: the row
 * fields' names, then each column's labels joined with " / " (columnLabels).
 * @param {import("./grid.js").Grid} grid  from toGrid(); its locale decides the separator and decimal mark
 * @param {{ separator?: string, repeatLabels?: boolean, numbers?: "full" | "shown", flatHeader?: boolean, formulaGuard?: boolean, limits?: Partial<import("./limits.js").Limits> }} [options]  `formulaGuard: false`: every text as it is, for a program that is no spreadsheet
 * @returns {string}
 */
export function toCsv(grid, options) {
    return checkedCsv(grid, optionsOf(options, "toCsv"), false);
}

function checkedCsv(grid, options, bom) {
    expect(isGrid(grid), "toCsv(grid): grid must come from toGrid()");
    numbersShown(options.numbers, "toCsv");
    return csvText(grid, options, bom);
}

/** toCsv without the checks, for a grid this package built (the rows export). `bom`: the file has a byte order mark. */
export function csvText(grid, options, bom) {
    const locale = grid.locale ?? DEFAULT_LOCALE;
    const separator = options.separator ?? csvSeparator(locale);
    const mark = localeDecimal(locale);
    const shown = options.numbers === "shown";
    // one of these between two cells would open a quoted cell or a formula in the next one
    expect(typeof separator === "string" && /^[^"\r\n=+\-@\u2212]+$/.test(separator.normalize("NFKC")), "separator: a text without a quote, a line break, =, +, - or @");
    const write = lineWriter(options, bom);
    const cells = filledCells(grid, options.repeatLabels !== false);
    const flat = options.flatHeader === true;
    const counted = lineCounter(options);
    // with one value, its name over every column says nothing; each text is counted as it is joined: the
    // grid holds a label once, however many columns repeat it
    const header = flat ? [[...counted(lastHeaderTexts(grid, cells)), ...columnLabels(grid, cells).flatMap((labels) => counted([(grid.valueNames.length === 1 && labels.length > 1 ? labels.slice(0, -1) : labels).join(" / ")]))]] : [];
    const lines = cells.slice(flat ? grid.headerRows : 0).map((row) =>
        row.map((source) => {
            if (!source) {
                return "";
            }
            if (isNumberCell(source)) {
                const showAs = source.valueIndex !== undefined && Boolean(grid.showAs?.[source.valueIndex]);
                return source.valueType === "date" ? isoOf(source.value) : numberText(source.value, source.format, mark, showAs, locale, shown);
            }
            return source.text;
        })
    );
    return [...header.map((line) => write(line, separator)), ...lines.map((line) => write(counted(line), separator))].join("\r\n") + "\r\n";
}

/**
 * Display texts as tab-separated text for the clipboard: what a spreadsheet takes as columns when it
 * is pasted. Text that starts a formula gets a ', and nothing inside a text changes.
 * @param {string[][]} rows
 * @param {{ limits?: Partial<import("./limits.js").Limits> }} options
 * @returns {string}
 */
export function tsvText(rows, options) {
    const counted = lineCounter(options);
    return rows.map((row) => tsvLine(counted(row.map((text) => withoutBidi(String(text ?? "")))))).join("\r\n") + "\r\n";
}

/**
 * The grid as the table shows it, tab-separated for the clipboard: every cell's display text
 * ("1,234.5", "Jan 5, 2026", "35.7%"), headers and totals included, a row label repeated on every row
 * it spans. A spreadsheet in the same locale reads the numbers and dates back when it is pasted.
 * A text that starts a formula gets a leading '. Unlike in the CSV, a formula further inside a text
 * stays as it is.
 * @param {import("./grid.js").Grid | string[][]} table  from toGrid(), or rows of display texts
 *   (the first row the headers), such as the rows a drill-down panel shows
 * @param {{ limits?: Partial<import("./limits.js").Limits> }} [options]
 * @returns {string}
 */
export function toTsv(table, options) {
    options = optionsOf(options, "toTsv");
    if (Array.isArray(table)) {
        expect(table.every(Array.isArray), "toTsv(rows): rows must be arrays of texts");
        return tsvText(table, options);
    }
    expect(isGrid(table), "toTsv(grid): grid must come from toGrid() or be an array of rows");
    return tsvText(filledCells(table, true).map((row) => row.map((cell) => (cell ? cell.text : ""))), options);
}

/**
 * A value of a value cell as JSON: the number, a date as its ISO date, text as it is, blank null. With
 * `shown` a number is rounded to the decimals its format shows (a percent's of the percentage: 0.257
 * for 25.7%).
 */
function jsonValue(cell, shown, locale) {
    if (!cell || cell.value === null || cell.value === undefined) {
        return null;
    }
    if (isNumberCell(cell)) {
        return cell.valueType === "date" ? isoOf(cell.value) : shown ? shownNumber(cell, locale) : Number(cell.value.toPrecision(15));
    }
    return typeof cell.value === "number" ? null : cell.value;
}

/**
 * A value cell's number as "shown" writes it in the CSV (numberText), as a number: a percent as the
 * fraction again (0.257 for 25.7%).
 * @param {import("./grid.js").GridCell & { value: number }} cell
 * @param {string} locale
 */
function shownNumber(cell, locale) {
    const n = Number(numberText(cell.value, cell.format, ".", false, locale, true).replace("%", ""));
    return parseFormat(cell.format)?.name === "percent" ? Number((n / 100).toPrecision(15)) : n;
}

/**
 * The texts of the last header row over the row label columns: the row fields' names.
 * @param {import("./grid.js").Grid} grid
 * @param {Array<Array<import("./grid.js").GridCell | null>>} cells  filledCells
 */
function lastHeaderTexts(grid, cells) {
    const lastHeader = cells[grid.headerRows - 1] ?? [];
    return Array.from({ length: grid.rowHeaderColumns }, (_, c) => lastHeader[c]?.text ?? "");
}

/**
 * Each value column's header texts from the top down: a header cell merged sideways or down is the
 * label of every column under it, a corner and an empty text are left out.
 * @param {import("./grid.js").Grid} grid
 * @param {Array<Array<import("./grid.js").GridCell | null>>} cells  filledCells
 * @returns {string[][]}
 */
function columnLabels(grid, cells) {
    const headerCell = cells.slice(0, grid.headerRows).map((row) => row.slice());
    for (const m of grid.merges) {
        for (let r = m.row; r < Math.min(m.row + m.rowSpan, grid.headerRows); r++) {
            for (let c = m.col; c < m.col + m.colSpan; c++) {
                headerCell[r][c] = grid.rows[m.row][m.col];
            }
        }
    }
    return grid.dataColumns.map((_, i) => {
        const c = grid.rowHeaderColumns + i;
        const labels = [];
        let previous = null;
        for (const row of headerCell) {
            const cell = row[c];
            // a cell merged down is one label
            if (cell && cell !== previous && cell.kind !== "corner" && cell.text !== "") {
                labels.push(cell.text);
            }
            previous = cell;
        }
        return labels;
    });
}

/**
 * The grid's data as JSON text, for a program rather than a spreadsheet:
 *
 *   { "rowHeaders": ["Region", "Product"],
 *     "columns": [{ "labels": ["Ann", "Sum of Units"], "value": "Sum of Units", "total": 0 }, ...],
 *     "rows": [{ "labels": ["North", "A"], "total": 0, "collapsed": false, "values": [12, null, ...] }, ...] }
 *
 * `rowHeaders` names the row label columns, `columns` describes each value column (the header texts
 * above it, the value's name, 0 none, 1 subtotal, 2 grand total), `rows` holds each body row's labels
 * (a label repeated on every row it spans; "" beside a subtotal's label and beside a collapsed group,
 * which has `collapsed: true` and its group's totals as values) and its values in the order of
 * `columns`: numbers with full precision (15 significant digits), a "show values as" share as the
 * fraction (0.25 for 25%), dates as ISO dates of their wall clock, text as it is, a blank cell null.
 * @param {import("./grid.js").Grid} grid  from toGrid()
 * @param {{ space?: number, numbers?: "full" | "shown", limits?: Partial<import("./limits.js").Limits> }} [options]  `space`: indentation of the text, default 2 (0: one line); `numbers`: "shown" rounds each number to the decimals its format shows
 * @returns {string}
 */
export function toJson(grid, options) {
    options = optionsOf(options, "toJson");
    expect(isGrid(grid), "toJson(grid): grid must come from toGrid()");
    const shown = numbersShown(options.numbers, "toJson");
    const locale = grid.locale ?? DEFAULT_LOCALE;
    const cells = filledCells(grid, true);
    const k = grid.rowHeaderColumns;
    const count = exportCounter(options);
    // a text as the file holds it, escaped
    const counted = (value) => {
        if (typeof value === "string") {
            count(JSON.stringify(value));
        }
        return value;
    };
    const text = (cell) => counted(cell ? cell.text : "");
    const labels = columnLabels(grid, cells);
    const data = {
        rowHeaders: lastHeaderTexts(grid, cells),
        columns: grid.dataColumns.map((column, i) => ({ labels: labels[i].map(counted), value: column.valueIndex >= 0 ? counted(grid.valueNames[column.valueIndex] ?? null) : null, total: column.total })),
        rows: grid.bodyRows.map((row, i) => {
            const line = cells[grid.headerRows + i];
            return { labels: line.slice(0, k).map(text), total: row.total, collapsed: row.collapsed, values: line.slice(k).map((cell) => counted(jsonValue(cell, shown, locale))) };
        })
    };
    return JSON.stringify(data, null, options.space ?? 2);
}

/**
 * The CSV as UTF-8 bytes, with a byte order mark so Excel detects the encoding.
 * @param {import("./grid.js").Grid} grid
 * @param {{ separator?: string, repeatLabels?: boolean, bom?: boolean, numbers?: "full" | "shown", flatHeader?: boolean, formulaGuard?: boolean, limits?: Partial<import("./limits.js").Limits> }} [options]
 * @returns {Uint8Array}
 */
export function toCsvBytes(grid, options) {
    options = optionsOf(options, "toCsvBytes");
    return new TextEncoder().encode(csvWithMark(options, (bom) => checkedCsv(grid, options, bom)));
}

/**
 * A CSV's text with a byte order mark in front, unless `bom` is false.
 * @param {{ bom?: boolean }} options
 * @param {(bom: boolean) => string} write
 */
export const csvWithMark = ({ bom }, write) => (bom === false ? write(false) : `\uFEFF${write(true)}`);
