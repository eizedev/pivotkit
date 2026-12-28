/*
 * The drill-down panel's exports: the rows it shows on the clipboard (as the panel shows them,
 * tab-separated with a header row, or as JSON objects with the data's field names and raw values) or
 * as a file (CSV, Excel: pivotkit-core/export's rows exporters, each value as the panel shows it).
 * Each holds the rows the panel shows: with more rows behind the value than the drill-down's limit,
 * the first of them, and the note says so ("1,000 of 4,212 rows"). The file and sheet name is the
 * cell's path ("Central – Jul 2026"). Loaded with the menus.
 */

import { decodeRow } from "./drill.js";
import { pickColumns } from "./export-scope.js";
import { fileNameWith, safeFileName } from "./files.js";
import { fill, plural } from "./labels.js";
import { CSV_TYPE, XLSX_TYPE, copyOut, csvFile, cutNote, deliver, exportFailure, exportersNow, loadExporters } from "./export-run.js";

/**
 * A row's values of the given columns only, in their order (no prototype: a field named "__proto__"
 * is a key like any other).
 * @param {Record<string, unknown>} row
 * @param {Array<{ name: string }>} columns
 */
function pick(row, columns) {
    /** @type {Record<string, unknown>} */
    const out = Object.create(null);
    for (const c of columns) {
        out[c.name] = row[c.name];
    }
    return out;
}

/**
 * Rows as JSON objects, their values counted as the report's own JSON export counts them: before they
 * become one text.
 * @param {ArrayLike<number>} indices
 * @param {(row: number) => Record<string, unknown>} rowAt
 * @param {(text: string) => string} count  exportCounter()'s
 */
function rowsJson(indices, rowAt, count) {
    const rows = Array.from(indices, (i) => {
        const row = rowAt(i);
        for (const value of Object.values(row)) {
            count(JSON.stringify(value) ?? "");
        }
        return row;
    });
    return JSON.stringify(rows, null, 2);
}

/** @typedef {"drill-copy" | "drill-json" | "drill-csv" | "drill-csv-unchanged" | "drill-xlsx"} DrillExportKind */

/**
 * What the export holds, in words: "4 rows", or "1,000 of 4,212 rows" when the panel shows the first
 * of more.
 * @param {{ shown: number, count: number }} part
 * @param {import("./labels.js").UiLabels} labels
 * @param {string} locale
 */
export function rowsText({ shown, count }, labels, locale) {
    return shown < count
        ? fill(labels.drillPart, { shown: shown.toLocaleString(locale), count: count.toLocaleString(locale) })
        : plural(labels.drillCount, count, { lang: labels.lang, locale });
}

/**
 * @param {DrillExportKind} kind
 * @param {{ drill: { name: string, count: number, locale: string, indices: ArrayLike<number>, formats: Record<string, string>,
 *     columns: Array<{ name: string, label?: string }>, rows: string[][] },
 *   encoded: import("pivotkit-core").Encoded, labels: import("./labels.js").UiLabels, columns?: string[], unchangedCsv?: boolean,
 *   limits?: Partial<import("pivotkit-core").Limits>,
 *   onExport?: (file: import("./export-run.js").ExportFile) => unknown,
 *   announce: (text: string, extra?: { tone?: "error" }) => void, root: HTMLElement | null }} context
 */
export async function exportDrill(kind, { drill, encoded, labels, columns, unchangedCsv, limits, onExport, announce, root }) {
    const { locale } = drill;
    const part = { shown: drill.rows.length, count: drill.count };
    const rows = rowsText(part, labels, locale);
    const base = safeFileName(drill.name);
    try {
        const m = exportersNow() ?? (await loadExporters());
        // the host's exportData columns (#259), else every column the panel shows
        const picked = pickColumns(drill.columns.map((c) => c.name), columns);
        const shown = picked.map((c) => drill.columns[c]);
        if (kind === "drill-copy" || kind === "drill-json") {
            const json = kind === "drill-json";
            const text = json
                ? rowsJson(drill.indices, (i) => (columns ? pick(decodeRow(encoded, i), shown) : decodeRow(encoded, i)), m.exportCounter({ limits }))
                : m.toTsv([shown.map((c) => c.label ?? c.name), ...drill.rows.map((row) => picked.map((c) => row[c]))], { limits });
            const done = await copyOut(text, { kind, fileName: fileNameWith(base, json ? "json" : "tsv"), type: json ? "application/json" : "text/tab-separated-values", container: root, onExport, rows: part });
            if (done !== "kept") {
                announce(done === "copied" ? fill(json ? labels.drillCopiedJson : labels.drillCopied, { rows }) : labels.toastCopyBlocked, done === "copied" ? undefined : { tone: "error" });
            }
            return;
        }
        // the headers as the panel shows them, yes/no in the report's words
        const fields = Object.fromEntries(shown.map((c) => [c.name, c.label ?? c.name]));
        const options = { limits, locale, formats: drill.formats, columns: shown.map((c) => c.name), labels: { fields, true: labels.core.true, false: labels.core.false } };
        const csv = kind === "drill-xlsx" ? null : csvFile(kind, base, unchangedCsv);
        const file = csv ?? { kind: /** @type {const} */ ("drill-xlsx"), fileName: fileNameWith(base, "xlsx") };
        const cut = cutNote({ labels, locale });
        const bytes = csv ? m.rowsToCsvBytes(encoded, drill.indices, { ...options, formulaGuard: csv.formulaGuard }) : m.rowsToXlsx(encoded, drill.indices, { ...options, sheetName: drill.name, onCut: cut.onCut });
        const blob = new Blob([/** @type {BlobPart} */ (bytes)], { type: csv ? CSV_TYPE : XLSX_TYPE });
        if (deliver(blob, { ...file, doc: root?.ownerDocument, onExport, rows: part })) {
            announce(cut.after(fill(labels.drillExported, { file: file.fileName, rows })));
        }
    } catch (e) {
        announce(exportFailure(e, labels, locale), { tone: "error" });
    }
}
