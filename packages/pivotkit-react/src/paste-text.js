/*
 * Text pasted into the report as data (Ctrl+V on the report, the Data menu's "Paste data…"): what it
 * is, and the file the import preview reads it from. Cells copied in Excel, Google Sheets or
 * LibreOffice come as tab-separated rows in the clipboard's text/plain; lines of a CSV or text file
 * come as they are; a JSON list of records goes to the JSON reader. A view (JSON object) or a link is
 * no data: "Open view file…" under Views opens it, as before. Loaded with the import UI.
 */

/**
 * @typedef {{ kind: "none" | "view" | "link" } | { kind: "data", type: string, separator?: string }} PastedKind
 *   "none": only white space; "data": the media type the reader is picked by, and the separator of
 *   cells (a tab), which the CSV reader then does not guess
 */

/**
 * A link of a view: an address, its "#pivot=" part, or the encoded view alone ("1." and at least 16
 * characters of base64url, so a pasted number such as 1.5 is data).
 */
const LINK = /^(?:https?:\/\/\S+|\S*#pivot(?:-[\w-]+)?=\S+|1\.[\w-]{16,})$/i;

/**
 * What a pasted text is. Cells are read with a tab between values even where commas would split the
 * rows evenly too, as in German numbers ("1,5"): a text with a tab, or one the clipboard also holds
 * as an HTML table (`cells`: a single column of cells has no tab).
 * @param {string} text  the clipboard's text/plain
 * @param {boolean} [cells]  the clipboard also holds an HTML table
 * @returns {PastedKind}
 */
export function pastedKind(text, cells = false) {
    const t = text.trim();
    if (t === "") {
        return { kind: "none" };
    }
    if (t.startsWith("{")) {
        return { kind: "view" };
    }
    if (!/\s/.test(t) && LINK.test(t)) {
        return { kind: "link" };
    }
    if (t.startsWith("[")) {
        return { kind: "data", type: "application/json" };
    }
    return cells || text.includes("\t") ? { kind: "data", type: "text/plain", separator: "\t" } : { kind: "data", type: "text/plain" };
}

/**
 * Whether the clipboard's text/html of a paste is a table, as Excel, Google Sheets and LibreOffice put
 * cells there next to the text. Only that is read; the data comes from the text.
 * @param {string} html
 */
export const isTable = (html) => /<table[\s>]/i.test(html);
