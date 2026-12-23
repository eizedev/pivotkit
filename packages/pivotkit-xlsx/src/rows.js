/*
 * The rows of a sheet as they come in. A cell that names a shared string waits for it: the strings
 * are read after the sheet, so only those its cells name are kept.
 *
 * Not part of the public API.
 */

import { columnLetters } from "./text.js";

/** Row, column and string of a waiting cell. */
const FIELDS = 3;
/** How many waiting cells get their string in one step. */
const STEP = 65_536;

/** An array of whole numbers that grows. */
function createNumbers() {
    let values = new Uint32Array(1024);
    return {
        length: 0,
        reserve(length) {
            if (length <= values.length) return;
            const larger = new Uint32Array(Math.max(length, 2 * values.length));
            larger.set(values);
            values = larger;
        },
        push(value) {
            this.reserve(this.length + 1);
            values[this.length++] = value;
        },
        at: (i) => values[i] ?? 0,
        increment(i) {
            this.reserve(i + 1);
            values[i]++;
        }
    };
}

/** Whether a value is empty or whitespace only. */
const isBlank = (value) => value === null || value === "" || (typeof value === "string" && /^\s/.test(value) && value.trim() === "");

/**
 * @param {number} maxStrings  a string with a higher number is never read, so it is not counted
 * @param {(text: string) => { readonly text: string | null }} clean  a string cleaned once for all its cells
 */
export function createRows(maxStrings, clean) {
    /** @type {unknown[][]} */
    const rows = [];
    const waiting = createNumbers();
    const names = createNumbers();
    let highest = -1;
    /** @type {Array<ReturnType<typeof clean> | null>} */
    const strings = [];
    const put = (row, column, value) => {
        while (rows.length < row) rows.push([]);
        const cells = rows[row - 1];
        while (cells.length < column - 1) cells.push(null);
        cells[column - 1] = value;
    };
    return {
        value: put,
        shared(row, column, index) {
            put(row, column, null);
            highest = Math.max(highest, index);
            if (index < maxStrings) names.increment(index);
            waiting.push(row);
            waiting.push(column);
            waiting.push(Math.min(index, 0xffffffff));
        },
        /** How often the cells name each shared string, and the highest one named (-1: none). */
        named: { of: (index) => names.at(index), highest: () => highest },
        /** The addresses of the first `max` cells that name string `index`. */
        cellsOf(index, max) {
            const cells = [];
            for (let i = 0; i < waiting.length && cells.length < max; i += FIELDS) {
                if (waiting.at(i + 2) === index) cells.push(`${columnLetters(waiting.at(i + 1))}${waiting.at(i)}`);
            }
            return cells;
        },
        /** Keeps string `index` and returns how many characters each of its cells adds to the table. */
        keep(index, text) {
            // a blank text is an empty cell, whichever of its cells asks
            const kept = isBlank(text) ? null : clean(text);
            strings[index] = kept;
            return kept?.text?.length ?? 0;
        },
        /**
         * The rows, each as wide as the others, without the rows and columns at the end that are blank:
         * a space below or beside a table is no value of it.
         * @param {(cell: string, index: number) => Error} missing  the error for a cell whose string is not there
         * @param {() => Promise<void>} between  called between two steps
         */
        async finish(missing, between) {
            for (let i = 0; i < waiting.length; i += FIELDS) {
                if (i % (FIELDS * STEP) === 0) await between();
                const [row, column, index] = [waiting.at(i), waiting.at(i + 1), waiting.at(i + 2)];
                const text = strings[index];
                if (text === undefined) throw missing(`${columnLetters(column)}${row}`, index);
                rows[row - 1][column - 1] = text;
            }
            let width = 0;
            for (const cells of rows) {
                let end = cells.length;
                while (end > width && isBlank(cells[end - 1])) end--;
                width = Math.max(width, end);
            }
            while (rows.length > 0 && rows[rows.length - 1].every(isBlank)) rows.pop();
            return { rows, width };
        }
    };
}
