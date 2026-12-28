/*
 * The cells of a sheet: sheetData > row > c, a cell with at most one value (v) or one text (is, as
 * plain text or in runs). Of a formula (f), only whether a cell has one is kept. Links, layout and what
 * Excel's extensions add are left out.
 *
 * Not part of the public API.
 */

import { fileError, limitError } from "pivotkit-core/import";
import { cellValue, misplaced } from "./cell-value.js";
import { columnLetters, parseIndex } from "./text.js";
import { SKIP, damaged } from "./xml-reader.js";

/**
 * The longest text in one element, as written, and how much of a cell's formatted runs is kept, in
 * characters: an Excel cell holds 32,767, and pivotkit-core cuts it to that.
 */
const MAX_TEXT = 1024 * 1024;

/** The most letters and digits of an address: Excel's last cell is XFD1048576. */
const MAX_LETTERS = 3;
const MAX_DIGITS = 15;

/** The column and row of an address such as "B12", or null. Read letter by letter: a sheet has millions. */
function parseAddress(address) {
    let column = 0;
    let row = 0;
    let i = 0;
    for (; i < MAX_LETTERS; i++) {
        // 1 for "a" and "A"
        const letter = (address.charCodeAt(i) | 0x20) - 0x60;
        if (!(letter >= 1 && letter <= 26)) break;
        column = column * 26 + letter;
    }
    if (address.length - i > MAX_DIGITS) return null;
    for (; i < address.length; i++) {
        const digit = address.charCodeAt(i) - 0x30;
        if (!(digit >= 0 && digit <= 9)) return null;
        row = row * 10 + digit;
    }
    return column > 0 && row > 0 ? { column, row } : null;
}

/**
 * Where in the sheet the reader is: rows and cells come in order, and one without a number follows the last.
 * @param {(what: string) => Error} refuse
 */
function createPosition(refuse) {
    const address = () => `${columnLetters(at.column)}${at.row}`;
    const startRow = (n, written = String(n)) => {
        if (!Number.isSafeInteger(n) || n < 1) throw refuse(`the row "${written.slice(0, 20)}"`);
        if (n <= at.lastRow) throw refuse(`row ${n} after row ${at.lastRow}`);
        at.row = n;
    };
    const at = {
        /** The row and the column, from 1; 0 outside a row, and before its first cell. */
        row: 0,
        column: 0,
        lastRow: 0,
        address,
        openRow(written) {
            at.row = 0;
            at.column = 0;
            if (written) startRow(parseIndex(written), written);
        },
        closeRow() {
            if (at.row === 0) startRow(at.lastRow + 1);
            at.lastRow = at.row;
            at.row = 0;
        },
        startCell(written) {
            const next = written ? parseAddress(written) : { column: at.column + 1, row: at.row || at.lastRow + 1 };
            if (!next) throw refuse(`a cell with the address "${written.slice(0, 20)}"`);
            // a row without a number has that of its first cell
            if (at.row === 0) startRow(next.row);
            if (next.row !== at.row) throw refuse(`the cell "${written}" in row ${at.row}`);
            if (next.column <= at.column) throw refuse(`the cell ${columnLetters(next.column)}${at.row} after ${address()}`);
            at.column = next.column;
        }
    };
    return at;
}

/**
 * Where the values of a sheet go: rows from 1, columns from 1, in the order of the sheet.
 * @typedef {object} CellSink
 * @property {(row: number, column: number, value: unknown) => void} value
 * @property {(row: number, column: number, index: number) => void} shared  a cell that names a shared string
 */

/**
 * The elements that hold a cell's text, collected in pieces: a text or its formatted runs.
 * @param {Record<string, string | undefined>} cell  where the text goes
 * @param {(what: string) => Error} wrong
 */
function cellText(cell, wrong) {
    /** @type {string[]} */
    let pieces = [];
    let size = 0;
    let kept = 0;
    const text = (raw, decode) => {
        size += raw.length;
        if (size > MAX_TEXT) throw wrong("a text of more than 1 MiB");
        if (kept < MAX_TEXT) pieces.push(decode(raw));
        kept += raw.length;
    };
    /** An element whose text is the cell's `key`. */
    const once = (key, what) => ({
        open() {
            if (cell[key] !== undefined) throw wrong(`two ${what}`);
            cell[key] = "";
        },
        close() {
            cell[key] = pieces.length === 1 ? pieces[0] : pieces.join("");
            pieces = [];
            size = 0;
            kept = 0;
        }
    });
    /** One text in it; the next one may be as long again. */
    const t = {
        text,
        close() {
            size = 0;
        }
    };
    return { text, once, t };
}

/**
 * @param {string} file
 * @param {string} part
 * @param {{ rows: number, columns: number, cells: number }} limits
 * @param {{ isDate: (style: string | undefined, negative: boolean) => boolean | undefined, date1904: boolean }} formats
 * @param {CellSink} sink
 */
export function createSheet(file, part, limits, formats, sink) {
    const refuse = (what) => damaged(file, part, what);
    const cell = { type: undefined, style: undefined, value: undefined, inline: undefined };
    const at = createPosition(refuse);
    let lastValueRow = 0;
    let widest = 0;
    let errors = 0;
    let hasData = false;
    let hasFormula = false;
    /** formulas a program saved without their result, in the columns a table may have */
    let unsaved = 0;
    /** formulas, and those saved with exactly the 0 that XlsxWriter writes for a result it does not know */
    let formulas = 0;
    let zeros = 0;
    /** cells that lack what only some versions of Excel read (mc:AlternateContent), or are in it */
    let cellsLeftOut = 0;
    let lacksValue = false;
    /** whether the cell has a text outside the elements for one */
    let hasStray = false;
    const stray = (raw) => {
        hasStray ||= raw.trim() !== "";
    };
    const cellLeftOut = (name) => {
        if (name === "c") cellsLeftOut++;
    };
    const valueLeftOut = (name) => {
        if (name === "v" || name === "is" || name === "t") lacksValue = true;
    };
    const wrong = (what) => refuse(`the cell ${at.address()} with ${what}`);
    /** Counts a cell with a value against the limits, before its value is kept. */
    const count = () => {
        const { row, column } = at;
        widest = Math.max(widest, column);
        lastValueRow = row;
        if (widest > limits.columns) throw limitError("columns", widest, limits.columns, file, "columns");
        if (row > limits.rows) throw limitError("rows", row, limits.rows, file, "rows");
        if (row * widest > limits.cells) throw limitError("importCells", row * widest, limits.cells, file, "values (rows x columns)");
    };
    /** A cell without a value. A formula whose saved result is an empty text has one. */
    const empty = () => {
        if (hasStray) throw wrong("a text outside the elements for one");
        const saved = cell.type === "str" ? cell.value : cell.type === "inlineStr" ? cell.inline : undefined;
        if (hasFormula && saved === undefined && !lacksValue && at.column <= limits.columns) unsaved++;
    };
    const endCell = () => {
        if (lacksValue) cellsLeftOut++;
        if (hasFormula) {
            formulas++;
            if (cell.type === undefined && cell.value === "0") zeros++;
        }
        if (cell.type === "e") {
            errors++;
            return;
        }
        const lost = misplaced(cell);
        if (lost) throw wrong(lost);
        if (cell.type === "s") {
            const written = (cell.value ?? "").trim();
            if (written === "") return empty();
            const index = parseIndex(written);
            if (Number.isNaN(index)) throw wrong(`the shared string "${written.slice(0, 40)}"`);
            count();
            sink.shared(at.row, at.column, index);
        } else {
            const value = cellValue(cell, formats, wrong);
            if (value === null) return empty();
            if (value === undefined) {
                errors++;
                return;
            }
            count();
            sink.value(at.row, at.column, value);
        }
    };
    const { text, once, t } = cellText(cell, wrong);
    const c = {
        open(attr) {
            at.startCell(attr("r"));
            cell.type = attr("t");
            cell.style = attr("s");
            cell.value = undefined;
            cell.inline = undefined;
            lacksValue = false;
            hasFormula = false;
            hasStray = false;
        },
        close: endCell,
        text: stray,
        leftOut: valueLeftOut,
        holds: {
            f: {
                open() {
                    hasFormula = true;
                    return SKIP;
                }
            },
            v: { ...once("value", "values"), text },
            is: { ...once("inline", "texts"), text: stray, leftOut: valueLeftOut, holds: { t, r: { text: stray, leftOut: valueLeftOut, holds: { t } } } }
        }
    };
    const sheetData = {
        open() {
            if (hasData) throw refuse("the cells of the sheet twice");
            hasData = true;
        },
        leftOut: cellLeftOut,
        holds: {
            row: {
                open: (attr) => at.openRow(attr("r")),
                close: at.closeRow,
                leftOut: cellLeftOut,
                holds: { c }
            }
        }
    };
    return {
        root: { worksheet: { holds: { sheetData } } },
        fixed: ["sheetData", "row", "c", "v", "is", "r", "t"],
        /** The cell the reader is in, if it is in one. */
        place: () => (at.row > 0 && at.column > 0 ? { key: at.address(), count: 1, cells: ((name) => () => [name])(at.address()) } : null),
        /** What the sheet held, once it is read. */
        result() {
            if (!hasData) throw fileError("NO_TABLE", file, "the sheet holds no cells.");
            return { lastRow: at.lastRow, lastValueRow, errors, leftOut: cellsLeftOut, unsaved, allZero: zeros === formulas ? zeros : 0 };
        }
    };
}
