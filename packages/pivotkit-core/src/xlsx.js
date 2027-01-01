/*
 * Export of a grid (toGrid) as an Excel workbook, built without a spreadsheet library: the smallest
 * Office Open XML package Excel, LibreOffice and Numbers open, zipped with fflate.
 *
 * Value cells stay numbers (dates are date serials) with an Excel number format that shows them as
 * the grid does, header labels are merged as in the grid (a label over several rows at their top, as
 * the report draws it), totals are bold, header rows and label
 * columns are frozen, and colour scales and data bars become native Excel conditional formats. Text
 * is written as inline strings, which Excel never evaluates as formulas.
 *
 * `dataAsOf` (when the data is from) becomes the custom document property DataAsOf (a date), the
 * only document property written.
 *
 * Excel's limits: a sheet holds 1,048,576 rows and 16,384 columns (a larger grid throws a
 * PivotkitError), a cell 32,767 characters (longer text is cut, `onCut` says so). Dates before 1900-01-01 or after
 * 9999-12-31 have no serial in Excel and are written as text.
 */

import { strToU8, zipSync } from "fflate";
import { DEFAULT_THEME, PAPER, SCALE_MIX } from "./defaults.js";
import { exportCounter } from "./export-counter.js";
import { checkLimit, expect } from "./errors.js";
import { excelNumberFormat } from "./excel-format.js";
import { isGrid } from "./grid.js";
import { EXCEL_MAX_TEXT, excelNumber } from "./limits.js";
import { DEFAULT_LABELS, fill } from "./labels.js";
import { builtInScale, scaleColor, scaleReach } from "./scales.js";
import { BIDI_CONTROLS, MS_PER_DAY, hexDigits, optionsOf } from "./util.js";
import { isColor } from "./view-shape.js";

// Excel's serial day 0 is 1899-12-30; 25569 is 1970-01-01
const EXCEL_EPOCH_OFFSET = 25569;
export const EXCEL_MAX_ROWS = 1_048_576;
export const EXCEL_MAX_COLUMNS = 16_384;
const FIRST_SERIAL_DAY = Date.UTC(1900, 0, 1);
// Excel counts the non-existent 1900-02-29 (a Lotus 1-2-3 compatibility bug), so serials from
// 1900-03-01 on are one day higher than the plain day count from 1899-12-31
const LEAP_BUG_DAY = Date.UTC(1900, 2, 1);
const LAST_SERIAL_DAY = Date.UTC(10000, 0, 1);
const RESERVED_SHEET_NAMES = new Set(["history"]);
/** The one form of a dataAsOf: ISO 8601 in UTC to the second. */
const DATA_AS_OF = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

/**
 * Whether a label is its number as labels.js writes a number item, in any locale: "2024", "1234,5", but not
 * "Jan" for the month 1 or "2 BC" for the year -1.
 * @param {string} text
 * @param {unknown} value
 */
const isNumberLabel = (text, value) => typeof value === "number" && text.replace(",", ".") === String(value);

/**
 * Whether a value is a dataAsOf: a text in UTC to the second ("2026-11-15T08:00:00Z") that names a
 * time that exists (no 30 February, no hour 25). pivotkit-report's render checks with it too.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isDataAsOf(value) {
    return typeof value === "string" && DATA_AS_OF.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().replace(".000Z", "Z") === value;
}

/** A text without what the export leaves out: control characters XML 1.0 does not allow, half a surrogate pair, bidi controls. */
function storable(text) {
    return String(text)
        .replace(BIDI_CONTROLS, "")
        // eslint-disable-next-line no-control-regex
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
        .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "");
}

/**
 * A text as a workbook's XML holds it: `storable`, markup characters escaped. Excel reads `_x0041_` as
 * the character with that number (ST_Xstring in ECMA-376), so the `_` of such a part becomes `_x005F_`.
 */
export function xmlEscape(text) {
    return storable(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/_(?=x[0-9A-Fa-f]{4}_)/g, "_x005F_");
}

/** "A1" reference of a zero-based column and row. */
export function cellRef(col, row) {
    let s = "";
    let n = col + 1;
    while (n > 0) {
        const m = (n - 1) % 26;
        s = String.fromCharCode(65 + m) + s;
        n = Math.floor((n - 1) / 26);
    }
    return `${s}${row + 1}`;
}

/**
 * Excel serial date of wall-clock milliseconds; null when Excel has no serial for it.
 * @param {number} wallMs
 * @returns {number | null}
 */
export function excelSerial(wallMs) {
    if (!(wallMs >= FIRST_SERIAL_DAY && wallMs < LAST_SERIAL_DAY)) {
        return null;
    }
    const serial = wallMs / MS_PER_DAY + EXCEL_EPOCH_OFFSET;
    return wallMs < LEAP_BUG_DAY ? serial - 1 : serial;
}

function argb(hex) {
    return `FF${hexDigits(hex).toUpperCase()}`;
}

/**
 * Sheet names: at most 31 characters, none of \\ / ? * [ ] : or control characters, no leading or
 * trailing apostrophe, and not "History", which Excel reserves.
 */
export function sheetName(name) {
    // eslint-disable-next-line no-control-regex
    const spaced = String(name ?? "").replace(/[\u0000-\u001F\u007F\\/?*[\]:]/g, " ");
    // storable() again after the cut, which can halve a surrogate pair
    const clean = storable(storable(spaced).replace(/^[\s']+/, "").slice(0, 31)).replace(/[\s']+$/, "");
    if (RESERVED_SHEET_NAMES.has(clean.toLowerCase())) {
        return `${clean} 1`;
    }
    return clean || "Pivot";
}

/** Compresses cell references into column runs: "C3:C9 E3:E9". */
function sqref(cells) {
    const byCol = new Map();
    for (const [r, c] of cells) {
        if (!byCol.has(c)) {
            byCol.set(c, []);
        }
        byCol.get(c).push(r);
    }
    const parts = [];
    for (const [c, rows] of [...byCol.entries()].sort((a, b) => a[0] - b[0])) {
        rows.sort((a, b) => a - b);
        let start = rows[0];
        let prev = rows[0];
        for (let i = 1; i <= rows.length; i++) {
            if (i < rows.length && rows[i] === prev + 1) {
                prev = rows[i];
                continue;
            }
            parts.push(start === prev ? cellRef(c, start) : `${cellRef(c, start)}:${cellRef(c, prev)}`);
            if (i < rows.length) {
                start = prev = rows[i];
            }
        }
    }
    return parts.join(" ");
}

/**
 * The modification time of every entry of the workbook: 1980-01-01 00:00, the earliest a ZIP holds.
 * The time of the call would make the same grid a different file on every call (#163). Made from
 * local fields, as fflate writes the local ones: the same bytes in every time zone.
 */
const entryTime = () => new Date(1980, 0, 1);

/** A text of at most `max` characters: a longer one ends with "…", never with half a surrogate pair before it. */
const cutText = (text, max) => (text.length > max ? `${storable(text.slice(0, Math.max(0, max - 1)))}…` : text);

/**
 * A list of distinct values cut to what a cell holds: the first whole values that fit, then how many more
 * there are. A first value too long on its own is cut.
 * @param {NonNullable<import("./grid.js").GridCell["list"]>} list
 * @param {string} locale
 */
function cutList({ values, separator, more = DEFAULT_LABELS.listMore }, locale) {
    const number = new Intl.NumberFormat(locale);
    const end = (kept) => (kept < values.length ? separator + fill(more, { count: number.format(values.length - kept) }) : "");
    let text = values[0];
    let kept = 1;
    while (kept < values.length && `${text}${separator}${values[kept]}${end(kept + 1)}`.length <= EXCEL_MAX_TEXT) {
        text += separator + values[kept++];
    }
    return cutText(text, EXCEL_MAX_TEXT - end(kept).length) + end(kept);
}

/**
 * The text of a cell, cut to what it holds. Counts a cut one in `cut`, with the first one's address.
 * @param {{ cells: number, first: string, max: number }} cut
 * @param {string} ref  "B2"
 * @param {string} text
 * @param {string} locale
 * @param {import("./grid.js").GridCell["list"]} [list]  its values, when it is a list
 */
function cellText(cut, ref, text, locale, list) {
    if (text.length <= EXCEL_MAX_TEXT) {
        return text;
    }
    // what the export leaves out does not count; the start of a very long text usually tells
    let whole = storable(text.slice(0, 2 * EXCEL_MAX_TEXT));
    if (whole.length <= EXCEL_MAX_TEXT) {
        whole = storable(text);
    }
    if (whole.length <= EXCEL_MAX_TEXT) {
        return whole;
    }
    cut.cells++;
    cut.first ||= ref;
    return list ? cutList(list, locale) : cutText(whole, EXCEL_MAX_TEXT);
}

/**
 * The colours of a workbook's scale: a built-in scale's light tones or the colours given, mixed into
 * white as the light screen mixes them, so black text reads on every step.
 * @param {readonly string[]} colors
 */
function paperTones(colors) {
    const tones = builtInScale(colors)?.light ?? colors;
    return tones.map((c) => scaleColor([PAPER, c], SCALE_MIX.light / 100));
}

/**
 * The rule of a value's conditional format, over cells from `min` to `max`.
 * @param {import("./view.js").Conditional} spec
 * @param {number} min
 * @param {number} max
 * @param {{ colorScale: readonly string[], dataBar: string }} theme  for a format without colours
 * @param {number} priority
 */
function conditionalRule(spec, min, max, theme, priority) {
    const { type } = spec;
    const scale = type === "colorScale";
    const given = scale ? (spec.colors[1] ? spec.colors : theme.colorScale) : [spec.color || theme.dataBar];
    // checked where the workbook takes them: a theme's colour that no rule needs refuses no workbook
    expect(Array.isArray(given) && given.length < 4 && Array.from(given).every(isColor) && (!scale || given[1]), `toXlsx: theme.${type} must be #rgb or #rrggbb${scale ? ", 2 or 3" : ""}`);
    const at = (/** @type {number} */ n) => `<cfvo type="num" val="${excelNumber(n)}"/>`;
    const middle = scale ? spec.midpoint : undefined;
    // bars start at zero, as in the grid: 0 is the bar's end when all values lie on one side of it
    // "percent" 50 is halfway from the smallest value to the largest, as the grid has it ("percentile" 50: the median)
    let bounds = (scale || min <= 0 ? `<cfvo type="min"/>` : at(0)) + (given[2] ? `<cfvo type="percent" val="50"/>` : "") + (scale || max >= 0 ? `<cfvo type="max"/>` : at(0));
    if (middle !== undefined) {
        const reach = scaleReach(min, max, middle);
        bounds = [middle - reach, middle, middle + reach].map(at).join("");
    }
    return `<cfRule type="${type}" priority="${priority}"><${type}>${bounds}${(scale ? paperTones(given) : given).map((c) => `<color rgb="${argb(c)}"/>`).join("")}</${type}></cfRule>`;
}

/**
 * The grid as an .xlsx workbook, the same bytes for the same grid and options.
 * @param {import("./grid.js").Grid} grid  from toGrid()
 * @param {{ sheetName?: string, theme?: { colorScale?: string[], dataBar?: string }, dataAsOf?: string, onCut?: (cut: { cells: number, first: string, max: number }) => void, limits?: Partial<import("./limits.js").Limits> }} [options]
 *   theme: colours (#rgb or #rrggbb) for conditional formats whose view names none; colorScale two or
 *   three, low to high (pivotkit-react passes the report's resolved --pk-scale-* tokens); dataAsOf:
 *   when the data is from, ISO 8601 in UTC to the second ("2026-11-15T08:00:00Z"), written as the
 *   custom document property DataAsOf; onCut: called once when cells were cut to the `max` characters
 *   Excel holds, with their number and the address of the first ("B2")
 * @returns {Uint8Array}
 */
export function toXlsx(grid, options) {
    options = optionsOf(options, "toXlsx");
    expect(isGrid(grid), "toXlsx(grid): grid must come from toGrid()");
    const asOf = options.dataAsOf;
    expect(asOf === undefined || isDataAsOf(asOf), "toXlsx: dataAsOf must be a time like 2026-11-15T08:00:00Z");
    // Excel's size is fixed: the message names no setting of `limits`; details.limit names the bound
    checkLimit("xlsxRows", grid.rows.length, EXCEL_MAX_ROWS, "rows", "an Excel sheet");
    checkLimit("xlsxColumns", grid.columnCount, EXCEL_MAX_COLUMNS, "columns", "an Excel sheet");
    const theme = { ...DEFAULT_THEME, ...options.theme };
    const locale = grid.locale;
    // Styles: one cellXfs entry per (number format, bold, top) triple, created as cells need them.
    // "top": a label merged over several rows; Excel draws a merged cell's text at its bottom, the
    // report draws a group's label next to its first row
    const numFmts = new Map(); // code -> id
    const xfs = [{ fmt: 0, bold: false, top: false }];
    const xfIndex = new Map([["0|false|false", 0]]);
    const styleOf = (code, bold, top = false) => {
        let fmt = 0;
        if (code && code !== "General") {
            if (!numFmts.has(code)) {
                numFmts.set(code, 164 + numFmts.size);
            }
            fmt = numFmts.get(code);
        }
        const key = `${fmt}|${bold}|${top}`;
        if (!xfIndex.has(key)) {
            xfIndex.set(key, xfs.length);
            xfs.push({ fmt, bold, top });
        }
        return xfIndex.get(key);
    };
    const count = exportCounter(options);
    const cut = { cells: 0, first: "", max: EXCEL_MAX_TEXT };
    const textCell = (ref, text, bold, top, list) => count(`<c r="${ref}" t="inlineStr" s="${styleOf("General", bold, top)}"><is><t xml:space="preserve">${xmlEscape(cellText(cut, ref, text, locale, list))}</t></is></c>`);
    const numberCell = (ref, v, code, bold, top) => count(`<c r="${ref}" s="${styleOf(code, bold, top)}"><v>${v}</v></c>`);

    const widths = new Array(grid.columnCount).fill(6);
    /** valueIndex -> { cells: [[r, c]], min, max } */
    const conditional = new Map();
    const rowsXml = grid.rows.map((row, r) => {
        const isHeader = r < grid.headerRows;
        const cells = row.map((cell, c) => {
            if (!cell) {
                return "";
            }
            const ref = cellRef(c, r);
            const bold = isHeader || cell.total > 0;
            if (!cell.colSpan || cell.colSpan === 1) {
                widths[c] = Math.max(widths[c], Math.min(60, cell.text.length + 2));
            }
            if (cell.kind === "value" && typeof cell.value === "number" && Number.isFinite(cell.value)) {
                if (cell.total === 0 && cell.valueIndex !== undefined && grid.conditional && grid.conditional[cell.valueIndex]) {
                    const cf = conditional.get(cell.valueIndex) ?? { cells: [], min: Infinity, max: -Infinity };
                    cf.cells.push([r, c]);
                    cf.min = Math.min(cf.min, cell.value);
                    cf.max = Math.max(cf.max, cell.value);
                    conditional.set(cell.valueIndex, cf);
                }
                if (cell.valueType === "date") {
                    const serial = excelSerial(cell.value);
                    return serial === null ? textCell(ref, cell.text, bold) : numberCell(ref, serial, excelNumberFormat(cell.format, cell.value, locale), bold);
                }
                return numberCell(ref, cell.value, excelNumberFormat(cell.format, cell.value, locale), bold);
            }
            const top = (cell.rowSpan ?? 1) > 1;
            if ((cell.kind === "rowHeader" || cell.kind === "colHeader") && isNumberLabel(cell.text, cell.value)) {
                // a label that is a plain number (a year, a number key, "1234,5" in German) stays a number
                return numberCell(ref, cell.value, "General", bold, top);
            }
            if (cell.text === "") {
                // keeps the bold total style on empty cells of a total row
                return bold ? `<c r="${ref}" s="${styleOf("General", true)}"/>` : "";
            }
            return textCell(ref, cell.text, bold, top, cell.list);
        });
        return `<row r="${r + 1}">${cells.join("")}</row>`;
    });

    if (cut.cells) {
        options.onCut?.(cut);
    }

    let priority = 1;
    const cfXml = [...conditional.entries()].map(([vi, { cells, min, max }]) => {
        const rule = conditionalRule(grid.conditional[vi], min, max, theme, priority++);
        return `<conditionalFormatting sqref="${sqref(cells)}">${rule}</conditionalFormatting>`;
    });

    const pane = grid.headerRows > 0 || grid.rowHeaderColumns > 0
        ? `<pane${grid.rowHeaderColumns ? ` xSplit="${grid.rowHeaderColumns}"` : ""}${grid.headerRows ? ` ySplit="${grid.headerRows}"` : ""} topLeftCell="${cellRef(grid.rowHeaderColumns, grid.headerRows)}" activePane="${grid.rowHeaderColumns && grid.headerRows ? "bottomRight" : grid.headerRows ? "bottomLeft" : "topRight"}" state="frozen"/>`
        : "";
    const cols = widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("");
    const merges = grid.merges.length
        ? `<mergeCells count="${grid.merges.length}">${grid.merges
            .map((m) => `<mergeCell ref="${cellRef(m.col, m.row)}:${cellRef(m.col + m.colSpan - 1, m.row + m.rowSpan - 1)}"/>`)
            .join("")}</mergeCells>`
        : "";
    const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n`;
    const sheet = `${xml}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0">${pane}</sheetView></sheetViews>${cols ? `<cols>${cols}</cols>` : ""}<sheetData>${rowsXml.join("")}</sheetData>${merges}${cfXml.join("")}</worksheet>`;

    const fmtXml = [...numFmts.entries()].map(([code, id]) => `<numFmt numFmtId="${id}" formatCode="${xmlEscape(code)}"/>`).join("");
    const styles = `${xml}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${numFmts.size ? `<numFmts count="${numFmts.size}">${fmtXml}</numFmts>` : ""}<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs
        .map((x) => `<xf numFmtId="${x.fmt}" fontId="${x.bold ? 1 : 0}"${x.fmt ? ` applyNumberFormat="1"` : ""}${x.bold ? ` applyFont="1"` : ""}${x.top ? ` applyAlignment="1"><alignment vertical="top"/></xf>` : "/>"}`)
        .join("")}</cellXfs><dxfs count="0"/></styleSheet>`;

    const name = xmlEscape(sheetName(options.sheetName));
    const files = {
        "[Content_Types].xml": `${xml}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${asOf ? `<Override PartName="/docProps/custom.xml" ContentType="application/vnd.openxmlformats-officedocument.custom-properties+xml"/>` : ""}</Types>`,
        "_rels/.rels": `${xml}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>${asOf ? `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/custom-properties" Target="docProps/custom.xml"/>` : ""}</Relationships>`,
        "xl/workbook.xml": `${xml}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${name}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
        "xl/_rels/workbook.xml.rels": `${xml}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
        "xl/styles.xml": styles,
        "xl/worksheets/sheet1.xml": sheet,
        // the property set Office uses for custom properties, pid 2 the first a document may use
        ...(asOf ? { "docProps/custom.xml": `${xml}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><property fmtid="{D5CDD505-2E9C-101B-9397-08002B2CF9AE}" pid="2" name="DataAsOf"><vt:filetime>${asOf}</vt:filetime></property></Properties>` } : {})
    };
    const zipped = {};
    for (const [path, content] of Object.entries(files)) {
        zipped[path] = strToU8(content);
    }
    return zipSync(zipped, { level: 6, mtime: entryTime() });
}

