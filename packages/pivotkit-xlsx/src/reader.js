/*
 * The reader of pivotkit-xlsx (loaded on demand by the plugin in index.js): an Excel workbook (.xlsx)
 * into a table of pivotkit-core/import.
 *
 * 1. What the file is, its ZIP directory and its list of sheets (workbook.js, kind.js, zip.js): the
 *    file size, the number of parts and what they unpack to are checked before anything is unpacked.
 * 2. The cell formats (styles.js), the sheet (sheet.js, rows.js) and the shared strings its cells name
 *    (shared-strings.js), each part unpacked and read piece by piece (part.js, xml-reader.js).
 * 3. pivotkit-core's `createTable` finds the header, cleans the values and infers the types, as for
 *    CSV and JSON.
 *
 * It starts no worker: no `blob:` worker, which a strict Content-Security-Policy would block.
 */

import { bytesOf, createTable, fileError, fileName, limitError, readOptions } from "pivotkit-core/import";
import { localeDecimal } from "pivotkit-core/internal";
import { readPart } from "./part.js";
import { createRows } from "./rows.js";
import { createSharedStrings } from "./shared-strings.js";
import { createSheet } from "./sheet.js";
import { NO_DATE, createStyles } from "./styles.js";
import { parseIndex } from "./text.js";
import { createTurns } from "./turns.js";
import { openWorkbook } from "./workbook.js";

/**
 * What the parts read may unpack to: any workbook up to SMALL_UNPACKED, a larger one up to MAX_RATIO
 * times what these parts take in the file. Excel's sheets unpack to 5 to 20 times their size, since
 * each cell has another address; a small file of one thing repeated reaches 1,000 times.
 */
const SMALL_UNPACKED = 64 * 1024 * 1024;
const MAX_RATIO = 100;
/** A title block above the header may hold a few rows more than the table. */
const TITLE_ROWS = 1_000;
/** From how many empty rows after the last value on the table says so. */
const USED_RANGE_ROWS = 100;
/** The rows from one report of the progress to the next. */
const PROGRESS_ROWS = 256;

/** The sheet asked for: by the name the list gives it or the one in the file, by index (0-based), else the first visible one. */
function pickSheet(sheets, wanted, file) {
    if (typeof wanted === "string") {
        const s = sheets.find((x) => x.name === wanted) ?? sheets.find((x) => x.written === wanted);
        if (!s) throw fileError("NO_SHEET", file, `the workbook has no sheet "${wanted}".`, { sheet: wanted });
        return s;
    }
    if (typeof wanted === "number") {
        const s = sheets[wanted];
        if (!s) throw fileError("NO_SHEET", file, `the workbook has no sheet ${wanted + 1}.`, { sheet: wanted });
        return s;
    }
    return sheets.find((s) => s.visible) ?? sheets[0];
}

/** Checks the parts of one sheet before they are unpacked. */
function checkSheetParts({ find, shared, file }, sheet) {
    // Excel never writes one part as two of the sheet, the shared strings and the styles
    if (!find(sheet.path) || sheet.path === shared.sharedStrings || sheet.path === shared.styles) {
        throw fileError("DAMAGED", file, `the part of sheet "${sheet.name}" is missing or not a sheet; open the workbook in Excel and save it again.`, { sheet: sheet.name });
    }
    if (shared.namesStyles && !find(shared.styles)) {
        throw fileError("DAMAGED", file, `the part "${shared.styles}" is missing: without its cell formats, dates would read as numbers; open the workbook in Excel and save it again.`, { part: shared.styles });
    }
    if (shared.sharedStrings === shared.styles && find(shared.styles)) {
        throw fileError("DAMAGED", file, "the workbook names one part as its shared strings and its styles; open the workbook in Excel and save it again.");
    }
    const parts = [sheet.path, shared.sharedStrings, shared.styles].map(find).filter((part) => part !== undefined);
    const unpacked = parts.reduce((sum, part) => sum + part.size, 0);
    const packed = parts.reduce((sum, part) => sum + part.compressedSize, 0);
    if (unpacked > Math.max(SMALL_UNPACKED, MAX_RATIO * packed)) {
        throw fileError("DAMAGED", file, `the sheet and its texts unpack to more than ${MAX_RATIO} times their size in the file, as a ZIP bomb does; copy the values you need into a new workbook in Excel and save it.`);
    }
}

/** What a grammar that only looks for invalid text does with the cells. */
const NOWHERE = Object.freeze({ value() {}, shared() {} });

/**
 * The rows of one sheet, and what else it held.
 * @param {Awaited<ReturnType<typeof openWorkbook>>} workbook
 * @param {{ path: string, name: string }} sheet
 * @param {import("pivotkit-core").Limits} limits
 * @param {ReturnType<typeof createTable>["text"]} clean
 * @param {(done: number, total: number) => void} onUnpack
 */
async function readRows(workbook, sheet, limits, clean, onUnpack) {
    const { file, shared, date1904 } = workbook;
    checkSheetParts(workbook, sheet);
    const max = { rows: limits.rows + TITLE_ROWS, columns: limits.columns, cells: limits.importCells + limits.columns * TITLE_ROWS };
    let entries = 0;
    const count = () => {
        if (++entries > max.cells) throw limitError("importCells", entries, max.cells, file, "shared strings and formats");
    };
    const styles = await readPart(workbook, shared.styles, () => createStyles(file, shared.styles, count));
    const dates = styles?.dates();
    // a cell that names no format has the first one; without a part of styles, no number has a format
    const formatOf = (style) => (dates ? (style ? dates[parseIndex(style)] : (dates[0] ?? NO_DATE)) : NO_DATE);
    const isDate = (style, negative) => formatOf(style)?.[negative ? "negative" : "positive"];
    const rows = createRows(max.cells, clean);
    const read = await readPart(workbook, sheet.path, (locating) => createSheet(file, sheet.path, max, { isDate, date1904 }, locating ? NOWHERE : rows), onUnpack);
    const found = /** @type {NonNullable<typeof read>} */ (read).result();
    await readPart(workbook, shared.sharedStrings, () => createSharedStrings(file, shared.sharedStrings, {
        named: rows.named,
        count,
        maxRepeated: limits.repeatedText,
        textLeftOut: (cells) => {
            found.leftOut += cells;
        },
        keep: rows.keep,
        cellsOf: rows.cellsOf
    }));
    const missing = (cell, index) => fileError("DAMAGED", file, `the cell ${cell} names the shared string ${index}, which the workbook does not hold; open it in Excel and save it again.`, { part: sheet.path });
    return { ...(await rows.finish(missing, workbook.between)), ...found };
}

/**
 * The worksheets of a workbook: name, index (0-based) and whether it is visible.
 * @param {Blob | ArrayBuffer | Uint8Array} file
 * @param {import("pivotkit-core/import").ReadOptions} [options]
 * @returns {Promise<import("pivotkit-core/import").SheetInfo[]>}
 */
export async function sheets(file, options) {
    const o = readOptions(options);
    const name = fileName(file, o);
    const bytes = await bytesOf(file, o.limits, name);
    const { sheets: list } = await openWorkbook(bytes, name, o.limits, createTurns(o.signal));
    return list.map(({ name: sheet, index, visible }) => ({ name: sheet, index, visible }));
}

/**
 * Reads one sheet of a workbook into a table: `options.sheet` (a name, or an index from 0), else the
 * first visible one.
 * @param {Blob | ArrayBuffer | Uint8Array} file
 * @param {import("pivotkit-core/import").ReadOptions} [options]
 * @returns {Promise<import("pivotkit-core/import").ImportTable>}
 */
export async function read(file, options) {
    const o = readOptions(options);
    const name = fileName(file, o);
    const between = createTurns(o.signal);
    await between();
    const bytes = await bytesOf(file, o.limits, name);
    o.onProgress?.({ phase: "read", done: bytes.length, total: bytes.length });
    const workbook = await openWorkbook(bytes, name, o.limits, between);
    const sheet = pickSheet(workbook.sheets, o.sheet, name);
    const table = createTable({ file: name, limits: o.limits, locale: o.locale, hints: { decimal: localeDecimal(o.locale), serialDates: true } });
    const { rows, width, lastRow, lastValueRow, errors, leftOut, unsaved, allZero } = await readRows(workbook, sheet, o.limits, table.text, (done, total) => o.onProgress?.({ phase: "unpack", done, total }));

    table.note("SHEET", { sheet: sheet.name, count: workbook.sheets.length, visible: workbook.sheets.filter((s) => s.visible).length });
    if (lastRow - lastValueRow >= USED_RANGE_ROWS) table.note("USED_RANGE", { usedRow: lastRow, lastRow: lastValueRow });
    const total = rows.length;
    for (let r = 0; r < total; r++) {
        await between();
        if (r % PROGRESS_ROWS === 0) o.onProgress?.({ phase: "parse", done: r, total });
        const cells = rows[r];
        while (cells.length < width) cells.push(null);
        cells.length = width;
        table.row(cells);
        rows[r] = [];
    }
    if (errors > 0) table.note("ERROR_CELLS", { count: errors });
    if (leftOut > 0) table.note("CELLS_LEFT_OUT", { count: leftOut });
    if (unsaved > 0) table.note("FORMULAS_WITHOUT_VALUE", { count: unsaved });
    if (allZero > 0 && workbook.placeholders) table.note("FORMULAS_ALL_ZERO", { count: allZero });
    await between();
    o.onProgress?.({ phase: "parse", done: total, total });
    return table.finish(o.types);
}
