/*
 * The report's exports, loaded with the menus (menus.js): the table as an Excel workbook (its colour
 * scales and data bars in the theme's colours where the view names none) or a CSV file
 * (pivotkit-core/export, loaded on first use), the chart as a PNG image, an HTML report, the chart as
 * SVG and the HTML report printed (pivotkit-report with ECharts' SVG renderer, report-run.js, loaded on
 * first use), the source data (every row of the data shown as it is, CSV or JSON: pivotkit-core's
 * dataToCsvBytes and dataToJson, so a view file renders it again on the command line), and the table on the clipboard: as the table shows it, tab-separated (a spreadsheet
 * takes it as columns), or its data as JSON. The file name is the host's fileName made safe
 * (files.js). The host's onExport sees every file, every copy and the report before it is printed
 * first and may take it over by returning false. use-export.js calls it.
 */

import { PivotkitError, chartThemeFrom, toGrid } from "pivotkit-core";
import { dataExportFor, offersUnchangedCsv } from "./export-scope.js";
import { copyImage, copyText, dataUrlToBlob, fileNameWith, safeFileName, saveBlob } from "./files.js";
import { dropPrintFrame, preparePrintFrame, printHtml, releasePrintFrame, takePrintFrame } from "./print-frame.js";
import { lazy } from "./lazy.js";
import { themeTokens } from "./theme-tokens.js";
import { fill, messageOf, plural } from "./labels.js";
import { menuLabels } from "./menu-labels.js";

export const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/**
 * The words of the HTML report's filters and summary in the UI's language, as its table's words are
 * (labels.core), not the locale's: German for a German UI under "en-US". pivotkit-report writes
 * English for a language it has no such words for. A host's `lang` that is no language tag ("de_DE")
 * leaves the locale's words, as pivotkit-report would refuse it (the check of `isLanguage` in
 * pivotkit-core's describe-labels.js). (DESCRIBE_LABELS is not imported
 * here: pivotkit-element keeps pivotkit-core's describe words in the report's chunk.)
 * @param {string} lang  the UI's language (labels.lang)
 * @returns {{ lang: string } | undefined}
 */
function describeLabelsOf(lang) {
    try {
        if (Intl.getCanonicalLocales(lang).length === 1) {
            return { lang };
        }
    } catch {
        // no language tag: the locale's words
    }
    return undefined;
}

/** @typedef {import("./index.js").ExportFile} ExportFile */

/** @type {string} */
export const CSV_TYPE = "text/csv;charset=utf-8";

/**
 * What a CSV entry of the menus writes, by its kind: guarded against formulas, or every text as it is
 * ("csv-unchanged"). The unchanged file says so in its name, as a spreadsheet should not open it. The
 * host's onExport gets the same kind for both and tells them apart by formulaGuard. Where the host
 * turns unchangedCsv off, the menus have no such entry, and whatever asks for one gets the guarded file.
 * @template {"csv" | "data-csv" | "drill-csv"} K
 * @param {K | `${K}-unchanged`} kind
 * @param {string} base  the file's name
 * @param {boolean} [unchangedCsv]  the host's switch
 * @returns {{ kind: K, formulaGuard: boolean, fileName: string }}
 */
export function csvFile(kind, base, unchangedCsv) {
    const formulaGuard = !kind.endsWith("-unchanged") || !offersUnchangedCsv(unchangedCsv);
    const fileName = fileNameWith(base, "csv");
    return { kind: /** @type {K} */ (kind.replace("-unchanged", "")), formulaGuard, fileName: formulaGuard ? fileName : fileName.replace(/\.csv$/i, "-unchanged.csv") };
}

/**
 * pivotkit-core/export, imported once (lazy.js). A menu that copies calls it when it opens: a copy
 * right in the click (no import to wait for) is allowed in every browser.
 */
const exportModule = lazy(() => import("pivotkit-core/export"));
export const loadExporters = exportModule.load;

/** @type {Promise<[typeof import("./report-run.js"), any]> | null} */
let reportPending = null;
/** @type {[typeof import("./report-run.js"), any] | null} */
let reportModules = null;

/**
 * pivotkit-report with ECharts (the report's chart parts, through the first load's loader, and the SVG
 * renderer), imported once; a failed import is forgotten, so the next call tries again.
 * @param {() => Promise<any>} loadECharts  chart.jsx's: dist/echarts.js is a file next to dist/index.js
 */
function loadReport(loadECharts) {
    reportPending ??= Promise.all([import("./report-run.js"), loadECharts()]).then(
        (modules) => (reportModules = modules),
        (error) => {
            reportPending = null;
            throw error;
        }
    );
    return reportPending;
}

/** The export module, at once when it is loaded. */
export const exportersNow = exportModule.now;

/** Starts loading the export module (a menu that copies, when it opens); a failure waits for the click. */
export const prepareExporters = () => void loadExporters().catch(() => undefined);

/**
 * Makes the Export menu's exports ready to happen in the click (use-export.js). When the menu opens
 * ("menu"): the export module (a copy) and an empty print frame (print-frame.js); the function it
 * returns removes the frame when the menu closes without a print. When Print is pointed at or focused
 * ("print"): the report's modules, ECharts with them (a chunk too large to load whenever the menu
 * opens). A failure waits for the click.
 * @param {"menu" | "print"} what
 * @param {React.RefObject<HTMLElement | null>} root  the report's root
 * @param {(() => Promise<any>) | undefined} loadECharts  chart.jsx's
 * @returns {(() => void) | undefined}
 */
export function prepareExport(what, root, loadECharts) {
    if (what === "print") {
        if (loadECharts) {
            void loadReport(loadECharts).catch(() => undefined);
        }
        return undefined;
    }
    prepareExporters();
    const container = root.current;
    if (!container) {
        return undefined;
    }
    preparePrintFrame(container);
    return () => releasePrintFrame(container);
}

/**
 * What the cells of a workbook lost: collects toXlsx's onCut, and adds it to the note of the export.
 * @param {{ labels: import("./labels.js").UiLabels, locale: string }} context
 */
export function cutNote({ labels, locale }) {
    let said = "";
    return {
        onCut: (/** @type {{ cells: number, max: number }} */ { cells, max }) => {
            said = `. ${fill(plural(labels.cellsCut, cells, { lang: labels.lang, locale }), { max: max.toLocaleString(locale) })}`;
        },
        /** @param {string} note  "Exported pivot.xlsx" */
        after: (note) => note + said
    };
}

/**
 * Hands the file to the host's onExport, then downloads it unless onExport returned false.
 * @returns {boolean} whether the report downloaded it
 * @param {Blob} blob
 * @param {Omit<ExportFile, "blob"> & { doc?: Document, onExport?: (file: ExportFile) => unknown }} options
 */
export function deliver(blob, { doc, onExport, ...file }) {
    if (onExport?.({ ...file, blob }) === false) {
        return false;
    }
    saveBlob(blob, file.fileName, doc);
    return true;
}

/**
 * Hands the text to the host's onExport, then puts it on the clipboard unless onExport returned
 * false.
 * @param {string} text
 * @param {Omit<ExportFile, "blob" | "text"> & { type: string, container: HTMLElement | null, onExport?: (file: ExportFile) => unknown }} options
 * @returns {Promise<"copied" | "kept" | "blocked">}  kept: the host took it; blocked: the browser refused
 */
export async function copyOut(text, { type, container, onExport, ...file }) {
    if (onExport?.({ ...file, blob: new Blob([text], { type }), text }) === false) {
        return "kept";
    }
    return (await copyText(text, container)) ? "copied" : "blocked";
}

/** Whether the browser reads a text as a CSS colour (CSS.supports); false without it. */
const isColor = (/** @type {string} */ text) => typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports("color", text);

/**
 * A CSS colour as "#rrggbb", or null: through a canvas's fillStyle, which writes an opaque sRGB colour
 * that way whatever syntax it was given (a name, rgb(), hsl()). A text that is no colour is refused
 * first (a canvas would keep the colour it had).
 * @param {string} text
 * @param {{ fillStyle: unknown } | null} ctx  a 2D context
 * @param {(text: string) => boolean} [supports]  whether the text is a colour
 */
export function hexColor(text, ctx, supports = isColor) {
    if (!text || !ctx || !supports(text)) {
        return null;
    }
    ctx.fillStyle = text;
    const hex = String(ctx.fillStyle).toLowerCase();
    return /^#[0-9a-f]{6}$/.test(hex) ? hex : null;
}

/** The tokens of a workbook's colours: its colour scale (--pk-scale-mid only when a host sets it) and data bars. */
export const XLSX_TOKENS = Object.freeze(["--pk-scale-low", "--pk-scale-mid", "--pk-scale-high", "--pk-heat-high"]);

/**
 * The colours of the theme the workbook gets for a conditional format whose view names none, as the
 * report resolves its tokens (pivotkit-core's chartThemeFrom): the colour scale (--pk-scale-low, the
 * host's --pk-scale-mid, -high) and the data bars (--pk-heat-high). Each one missing or not a colour
 * stays pivotkit-core's default; a middle colour that is none is left out.
 * @param {{ getPropertyValue(name: string): string }} style  the report's light tokens
 * @param {(text: string) => string | null} toHex
 * @returns {{ colorScale?: string[], dataBar?: string }}
 */
export function xlsxThemeOf(style, toHex) {
    const { colorScale = [], dataBar = "" } = chartThemeFrom(style);
    const scale = colorScale.map(toHex);
    const [low, high, mid] = [scale[0], scale.at(-1), scale.length === 3 ? scale[1] : null];
    const bar = toHex(dataBar);
    return {
        ...(low && high ? { colorScale: mid ? [low, mid, high] : [low, high] } : {}),
        ...(bar ? { dataBar: bar } : {})
    };
}

/**
 * The theme of the workbook from the report's root: the light theme's tokens in either theme (a
 * workbook is light, with Excel's black text), so a host's theme reaches it from a dark report too.
 * @param {HTMLElement | null} root
 */
function xlsxTheme(root) {
    if (!root) {
        return undefined;
    }
    const tokens = themeTokens(root, "light", XLSX_TOKENS);
    const ctx = root.ownerDocument.createElement("canvas").getContext("2d");
    return xlsxThemeOf({ getPropertyValue: (name) => tokens[name] ?? "" }, (text) => hexColor(text, ctx));
}

/**
 * The tokens of an HTML report and an SVG from the report's root, in either theme it shows: the light
 * theme's (report-run.js's REPORT_TOKENS) with the chart's lengths and the report's font sizes in px
 * (the chart's module resolves them: LENGTH_TOKENS, report-run.js's REPORT_LENGTHS) as `tokens`, and
 * for an HTML report the dark theme's colours (REPORT_DARK_TOKENS) as `darkTokens`, for a reader
 * whose screen is dark (paper, a print and the SVG are light).
 * @param {HTMLElement | null} root
 * @param {{ REPORT_TOKENS: readonly string[], REPORT_DARK_TOKENS: readonly string[], REPORT_LENGTHS: readonly string[] }} report
 * @param {{ LENGTH_TOKENS: readonly string[], tokenLengths: (root: HTMLElement, names: readonly string[]) => Record<string, string>,
 *   screenColor: (doc: Document, parse: (color: string) => unknown) => (color: string) => string | null }} chart
 *   the chart's module (echarts.js); the heatmap's colours go as the screen draws them (screenColor)
 * @param {boolean} dark  whether the file is shown on a screen (the HTML report)
 * @returns {{ tokens?: Record<string, string>, darkTokens?: Record<string, string> }}
 */
function reportTokens(root, report, chart, dark) {
    if (!root) {
        return {};
    }
    // a mixed colour in a form the file cannot mix (oklch()) as the screen draws it, so the file shows it too
    // (as #rrggbb: what both ECharts and the report's table take)
    const mix = chart.screenColor(root.ownerDocument, (c) => /^#[\da-f]{6}$/i.test(c));
    const mixable = (/** @type {Record<string, string>} */ found) => Object.fromEntries(Object.entries(found).map(([name, value]) => [name, MIXED_TOKENS.includes(name) ? (mix(value) ?? value) : value]));
    const tokens = mixable(themeTokens(root, "light", report.REPORT_TOKENS, () => chart.tokenLengths(root, [...chart.LENGTH_TOKENS, ...report.REPORT_LENGTHS])));
    const darkTokens = dark ? mixable(themeTokens(root, "dark", report.REPORT_DARK_TOKENS)) : {};
    return { ...(Object.keys(tokens).length ? { tokens } : {}), ...(Object.keys(darkTokens).length ? { darkTokens } : {}) };
}

/**
 * @typedef {{ fileName: string, result: import("pivotkit-core").PivotResult | null, encoded?: import("pivotkit-core").Encoded | null, exportData?: unknown, drillDownExport?: boolean, unchangedCsv?: boolean, locale: string,
 *   labels: import("./labels.js").UiLabels, limits: object | undefined, root: React.RefObject<HTMLElement | null>,
 *   chartRef: React.RefObject<any>, announce: (text: string, extra?: { tone?: "error", action?: { label: string, run: () => void } }) => void,
 *   onExport?: (file: ExportFile) => unknown, valueLocale?: string | null, title?: string | null, source?: string | null, loadECharts?: () => Promise<any>, colorMap?: unknown }} ExportContext
 *   `valueLocale`: the locale of the report's values: the view's own, else `locale`;
 *   `title`: the report's title in an HTML report (the loaded view's name); `source`: the data's name;
 *   `encoded`: the data shown (the host's or a loaded file's), which the source data exports, only
 *   with the host's `exportData` (read by export-scope.js: the menu hides it otherwise, and no other
 *   way reaches it; `{ columns }`: only those);
 *   `loadECharts`: chart.jsx's loader of dist/echarts.js (passed in: a module of the menus that
 *   imported chart.jsx would move it out of the first load into a shared chunk);
 *   `colorMap`: the host's colour per series or slice name; the HTML
 *   report's dark chart takes the dark colour of a pair, everything else the light one
 */

/**
 * The colours that are mixed rather than written as they are: a heatmap's (ECharts mixes them) and a
 * colour scale's in the HTML report's table (pivotkit-report takes #rgb and #rrggbb only).
 */
const MIXED_TOKENS = Object.freeze(["--pk-heat-low", "--pk-heat-high", "--pk-scale-low", "--pk-scale-mid", "--pk-scale-high"]);

/**
 * One export of the Export menu.
 * @param {"xlsx" | "csv" | "csv-unchanged" | "png" | "html" | "svg" | "print" | "copy-table" | "copy-json" | "copy-chart" | "data-csv" | "data-csv-unchanged" | "data-json"} kind
 * @param {ExportContext} context
 */
export async function runExport(kind, context) {
    let { labels } = context;
    const { fileName, result, locale, limits, root, chartRef, announce, onExport, loadECharts } = context;
    // the menus' texts (the copies' notes) over the report's
    labels = menuLabels(labels);
    const base = safeFileName(fileName);
    // the page of the report (a download in a shadow root, a frame); the global one by default
    const doc = root.current?.ownerDocument;
    try {
        if (kind === "png" || kind === "copy-chart") {
            const surface = root.current ? getComputedStyle(root.current).getPropertyValue("--pk-surface").trim() : "";
            // the picture of what is drawn, without the zoom slider (a control, not part of the chart)
            const url = chartRef.current?.getDataURL({ type: "png", pixelRatio: 2, backgroundColor: surface || undefined, excludeComponents: ["dataZoom"] });
            const file = fileNameWith(base, "png");
            if (kind === "copy-chart") {
                if (!url) {
                    announce(labels.toastChartNotDrawn, { tone: "error" });
                    return;
                }
                // the image is made in the click (getDataURL is synchronous), so the clipboard takes it
                const blob = dataUrlToBlob(url);
                if (onExport?.({ kind, fileName: file, blob }) === false) {
                    return;
                }
                if (await copyImage(blob)) {
                    announce(labels.toastChartCopied);
                    return;
                }
                // refused: the same picture as a download, one click away
                const download = () => {
                    if (deliver(blob, { kind: "png", fileName: file, doc, onExport })) {
                        announce(fill(labels.toastExported, { file }));
                    }
                };
                announce(labels.toastImageCopyBlocked, { tone: "error", action: { label: labels.downloadPng, run: download } });
                return;
            }
            // the host that kept the file says itself what became of it
            if (url && deliver(dataUrlToBlob(url), { kind, fileName: file, doc, onExport })) {
                announce(fill(labels.toastExported, { file }));
            }
            return;
        }
        if (kind === "data-csv" || kind === "data-csv-unchanged" || kind === "data-json") {
            await exportSource(kind, { ...context, labels }, base, doc);
            return;
        }
        if (!result) {
            return;
        }
        if (kind === "html" || kind === "svg" || kind === "print") {
            // the print's frame, taken in the click before anything is awaited (print-frame.js). With
            // the modules loaded, what is awaited is resolved already (render() is async, its work is
            // not), so print() comes in the microtasks right after the click's listener, still inside
            // the click's dispatch; a click before the modules have loaded prints after it
            const slot = kind === "print" && root.current ? takePrintFrame(root.current) : null;
            let printing = false;
            try {
                const [report, echarts] = reportModules ?? (await loadReport(/** @type {() => Promise<any>} */ (loadECharts)));
                const rendered = await report.render(result.view, result.encoded, reportOptions(kind, { ...context, result, labels }, report, echarts));
                const file = fileNameWith(base, kind === "svg" ? "svg" : "html");
                const blob = new Blob([/** @type {BlobPart} */ (rendered.body)], { type: rendered.mediaType });
                if (kind !== "print") {
                    if (deliver(blob, { kind, fileName: file, doc, onExport })) {
                        announce(fill(labels.toastExported, { file }));
                    }
                    return;
                }
                // the host may print itself (a PDF on its server): it gets the report first
                if (onExport?.({ kind, fileName: file, blob }) === false) {
                    return;
                }
                printing = true;
                if (!slot || !(await printHtml(/** @type {string} */ (rendered.text), slot))) {
                    announce(labels.toastPrintBlocked, { tone: "error" });
                }
                return;
            } finally {
                // no print came of it (the host took the report, or it failed): its frame goes
                if (slot && !printing) {
                    dropPrintFrame(slot);
                }
            }
        }
        const m = exportModule.now() ?? (await loadExporters());
        const grid = toGrid(result, { locale, labels: labels.core, limits });
        if (kind === "copy-table" || kind === "copy-json") {
            const json = kind === "copy-json";
            const done = await copyOut(json ? m.toJson(grid, { limits }) : m.toTsv(grid, { limits }), { kind, fileName: fileNameWith(base, json ? "json" : "tsv"), type: json ? "application/json" : "text/tab-separated-values", container: root.current, onExport });
            if (done !== "kept") {
                announce(done === "copied" ? (json ? labels.toastDataCopied : labels.toastTableCopied) : labels.toastCopyBlocked, done === "copied" ? undefined : { tone: "error" });
            }
            return;
        }
        const csv = kind === "xlsx" ? null : csvFile(kind, base, context.unchangedCsv);
        const file = csv ?? { kind: /** @type {const} */ ("xlsx"), fileName: fileNameWith(base, "xlsx") };
        const cut = cutNote({ labels, locale });
        const bytes = csv ? m.toCsvBytes(grid, { bom: true, formulaGuard: csv.formulaGuard, limits }) : m.toXlsx(grid, { sheetName: base, theme: xlsxTheme(root.current), limits, onCut: cut.onCut });
        if (deliver(new Blob([/** @type {BlobPart} */ (bytes)], { type: csv ? CSV_TYPE : XLSX_TYPE }), { ...file, doc, onExport })) {
            announce(cut.after(fill(labels.toastExported, { file: file.fileName })));
        }
    } catch (e) {
        announce(exportFailure(e, labels, locale), { tone: "error" });
    }
    }

/**
 * Export → Source data: every row as it is, also while no field is placed: what a view file is applied
 * to. The CSV for Excel has the separator and the decimal mark of the report's language, as the table's
 * has; the unchanged one is the machine format. Nothing while the host's exportData keeps it off.
 * @param {"data-csv" | "data-csv-unchanged" | "data-json"} kind
 * @param {Pick<ExportContext, "result" | "encoded" | "exportData" | "unchangedCsv" | "locale" | "valueLocale" | "limits" | "labels" | "announce" | "onExport">} context
 * @param {string} base  the files' name
 * @param {Document | undefined} doc
 */
async function exportSource(kind, { result, encoded, exportData, unchangedCsv, locale, valueLocale, limits, labels, announce, onExport }, base, doc) {
    const data = encoded ?? result?.encoded;
    const scope = data ? dataExportFor(exportData, data) : null;
    if (!data || !scope?.source) {
        return;
    }
    const m = exportModule.now() ?? (await loadExporters());
    const options = { ...(limits ? { limits } : {}), ...(scope.columns ? { columns: scope.columns } : {}) };
    const csv = kind === "data-json" ? null : csvFile(kind, `${base}-data`, unchangedCsv);
    // the CSV in pieces of whole lines: the text is never held whole (#260)
    const blob = csv ? new Blob(/** @type {BlobPart[]} */ (m.dataToCsvParts(data, { ...options, formulaGuard: csv.formulaGuard, ...(csv.formulaGuard ? { spreadsheetLocale: valueLocale ?? locale } : {}) })), { type: CSV_TYPE }) : new Blob([m.dataToJson(data, options)], { type: "application/json" });
    const file = csv ?? { kind: /** @type {const} */ ("data-json"), fileName: `${base}-data.json` };
    if (deliver(blob, { ...file, doc, onExport })) {
        announce(fill(labels.toastExported, { file: file.fileName }));
    }
}

/**
 * The note for an export that failed: the limit of its characters in words, any other error's message.
 * @param {unknown} error
 * @param {import("./labels.js").UiLabels} labels
 * @param {string} locale  for the number
 */
export function exportFailure(error, labels, locale) {
    const details = error instanceof PivotkitError ? error.details : undefined;
    const message = details?.limit === "exportText" ? fill(labels.exportTooLong, { max: Number(details.max).toLocaleString(locale) }) : messageOf(error);
    return fill(labels.toastExportFailed, { message });
}

/**
 * The options of pivotkit-report's render() for the HTML report, the chart as SVG and the report to
 * print: the report's words, numbers and theme, the chart at its size on the screen.
 * @param {"html" | "svg" | "print"} kind
 * @param {Pick<ExportContext, "locale" | "labels" | "limits" | "root" | "chartRef" | "title" | "source" | "colorMap"> & { result: import("pivotkit-core").PivotResult }} context
 * @param {typeof import("./report-run.js")} report
 * @param {any} echarts
 * @returns {Parameters<typeof report.render>[2]}
 */
function reportOptions(kind, { result, locale, labels, limits, root, chartRef, title, source, colorMap }, report, echarts) {
    const chart = chartRef.current;
    // the chart's size on the screen, when it is drawn
    const size = chart ? { width: clampSize(chart.getWidth()), height: clampSize(chart.getHeight()) } : undefined;
    return {
        format: /** @type {"svg" | "html"} */ (kind === "svg" ? "svg" : "html"),
        echarts,
        locale,
        trusted: true,
        labels: labels.core,
        describeLabels: describeLabelsOf(labels.lang),
        ...(limits ? { limits } : {}),
        timeZone: result.timeZone,
        ...(title ? { title } : {}),
        ...(source ? { source } : {}),
        ...(size ? { size } : {}),
        ...reportTokens(root.current, report, echarts, kind === "html"),
        // the host's fixed colours, pairs too: render() takes the light one, and the dark one for its dark chart
        ...(echarts.colorMapFor(colorMap, "light") ? { colorMap: /** @type {any} */ (colorMap) } : {}),
        chartEmbed: /** @type {"inline" | "image"} */ (kind === "print" ? "inline" : "image")
    };
}

/** A chart's size as pivotkit-report takes it: whole px from 100 to 8000. */
const clampSize = (px) => Math.max(100, Math.min(8000, Math.round(Number(px) || 0)));
