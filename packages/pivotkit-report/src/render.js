/*
 * render(): a view over data as a file - JSON, CSV, XLSX, SVG or a printable HTML report. Every step
 * is pivotkit-core's (fromViewFile, normalize, computePivot, toGrid and its exporters, chartPlan and
 * the chart's marks); this module only joins them. A bad view never throws: its issues come back with
 * the result (`ok` is false with an error among them); a programmer error, a limit and a refused
 * template throw PivotkitError.
 */

import { PivotkitError, closest, computePivot, describeLabels, describeView, encode, fromViewFile, normalize, outsideLimits, reportLabels, toGrid } from "pivotkit-core";
import { isDataAsOf, toCsvBytes, toJson, toXlsx } from "pivotkit-core/export";
import { DEFAULT_TEMPLATE } from "./default-template.js";
import { htmlTable } from "./html-table.js";
import { reportCss } from "./report-css.js";
import { chartSvg } from "./svg.js";
import { TEMPLATE_LIMIT, escapeHtml, fillTemplate, parseTemplate } from "./template.js";
import { countText, fill, textsFor } from "./texts.js";
import { BASE_TOKENS, DARK_TOKENS, REPORT_FONT, TOKEN_LENGTH, cleanTokens, conditionalColors, reportTokens, tokenStyle } from "./tokens.js";

const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** The formats: media type, file extension, and whether the body is text (`text` is set). */
export const RENDER_FORMATS = Object.freeze({
    json: Object.freeze({ mediaType: "application/json", extension: "json", text: true }),
    csv: Object.freeze({ mediaType: "text/csv;charset=utf-8", extension: "csv", text: true }),
    xlsx: Object.freeze({ mediaType: XLSX_TYPE, extension: "xlsx", text: false }),
    svg: Object.freeze({ mediaType: "image/svg+xml", extension: "svg", text: true }),
    html: Object.freeze({ mediaType: "text/html;charset=utf-8", extension: "html", text: true })
});

/**
 * What a report allows at most, besides pivotkit-core's LIMITS: the characters of a template, the size
 * of a chart in px, the cells of a report's table (a larger table is cut after the last whole row, and
 * says so), the categories of a chart (the first ones, as on the screen).
 */
export const REPORT_LIMITS = Object.freeze({ template: TEMPLATE_LIMIT, chartWidth: 8_000, chartHeight: 8_000, tableCells: 200_000, categories: 50 });

/** The default size of a chart in px. */
export const CHART_SIZE = Object.freeze({ width: 800, height: 480 });

/** Issues of a report itself (warnings), besides a view's (VIEW_ISSUES). */
export const REPORT_ISSUE_CODES = Object.freeze(["chartUnavailable", "chartNotInXlsx", "cellsCut", "tableCut", "chartCut", "viewFile"]);

/** Languages written from right to left. */
const RTL = new Set(["ar", "he", "fa", "ur", "ps", "sd", "ug", "yi", "dv", "ckb"]);

/**
 * @typedef {object} RenderOptions
 * @property {"json" | "csv" | "xlsx" | "svg" | "html"} [format]  default "html"
 * @property {string} [locale]  used when the view names none; default "en-US"
 * @property {string} [timeZone]  of rows that are not encoded yet (encode()), and of the "generated" time; default "UTC"
 * @property {Date | number | string} [now]  "today" of relative date filters and the "generated" time; fix it for output that is the same on every run
 * @property {Partial<import("pivotkit-core").Limits>} [limits]  pivotkit-core's limits
 * @property {boolean} [trusted]  the view is the host's own: the host's limits instead of outsideLimits() (default false)
 * @property {boolean} [strict]  no body when the view has an error (default false: the normalized view is rendered)
 * @property {Partial<import("pivotkit-core").Labels>} [labels]  pivotkit-core's texts (totals, value names)
 * @property {import("pivotkit-core").DescribeLabelsInput} [describeLabels]  html: the words of the filters and the summary (describeView); default those of the locale's language, and words given in part go over them
 * @property {import("./texts.js").ReportTextsInput} [texts]  the report's words around the table; a count (rowsCount, rowsFiltered) as one text or its plural forms
 * @property {boolean} [rowCount]  html: false leaves the data's row count out of {{rows}} and the details (default true)
 * @property {import("pivotkit-core").ItemHints} [itemHints]  whether a field's items are looked up in the data for an issue of this code; default every field's (normalize()'s itemHints)
 * @property {Record<string, string>} [tokens]  --pk-* colours over the light ones (the chart and the report); html: a template's own CSS over them
 * @property {Record<string, string>} [darkTokens]  html: --pk-* colours over the dark ones, for a screen in dark mode (paper stays light); a template's own CSS over them
 * @property {string} [title]  the report's title; default the view file's name, the chart's title, "Report"
 * @property {string} [description]  default the view file's description
 * @property {string} [source]  where the data comes from, for the report's details (a file name)
 * @property {string} [dataAsOf]  when the data is from, ISO 8601 in UTC to the second ("2026-11-15T08:00:00Z"): html prints it in the details ("Data as of") and as {{dataAsOf}}, xlsx keeps it as the document property DataAsOf
 * @property {string} [template]  html: a print template (parseTemplate), default DEFAULT_TEMPLATE
 * @property {boolean | "auto"} [chart]  html: with the chart; "auto" (default) when the view shows the chart
 *   (display "chart" or "both")
 * @property {"image" | "inline"} [chartEmbed]  html: the chart as a data: image (default) or as inline SVG
 * @property {{ init: Function }} [echarts]  the ECharts module (with its SVG renderer): svg, and html with a chart
 * @property {{ width?: number, height?: number }} [size]  of the chart in px, default 800 x 480
 * @property {Record<string, string | [string, string]>} [colorMap]  svg and html: a fixed colour per series or slice name (hex, rgb(), hsl() or a CSS name), or a pair for light and dark as pivotkit-react takes it: the light one on paper and in an SVG, the dark one on a dark screen; the view's chart.colors win over it
 * @property {number} [tableCells]  html: cells of the table at most, default REPORT_LIMITS.tableCells
 * @property {boolean} [bom]  csv: start with a byte order mark, so Excel reads it as UTF-8 (default true)
 * @property {boolean} [formulaGuard]  csv: a ' before text a spreadsheet would run as a formula (default true); false writes every text as it is, for a program that is no spreadsheet
 * @property {"full" | "shown"} [numbers]  csv and json: "full" (default) writes numbers with full precision, "shown" rounds each to the decimals the view shows
 * @property {boolean} [flatHeader]  csv: one header row instead of one per column field (default false)
 */

/** @type {Readonly<Record<string, ReadonlyArray<unknown>>>} The options that take one of a few values. */
const OPTION_VALUES = Object.freeze({ chart: [true, false, "auto"], chartEmbed: ["image", "inline"], bom: [true, false], formulaGuard: [true, false], strict: [true, false], trusted: [true, false], numbers: ["full", "shown"], flatHeader: [true, false], rowCount: [true, false] });

/** The names of RenderOptions: any other is refused, so a misspelt option is not ignored. */
const OPTION_KEYS = Object.freeze(["format", "locale", "timeZone", "now", "limits", "trusted", "strict", "labels", "describeLabels", "texts", "tokens", "darkTokens", "title", "description", "source", "template", "chart", "chartEmbed", "echarts", "size", "colorMap", "tableCells", "bom", "formulaGuard", "dataAsOf", "numbers", "flatHeader", "rowCount", "itemHints"]);

/**
 * @typedef {object} RenderResult
 * @property {string} format
 * @property {string} mediaType
 * @property {string} extension
 * @property {Uint8Array | null} body  the file; null when `strict` and the view has an error
 * @property {string} [text]  the body as text, for json, csv, svg and html
 * @property {import("pivotkit-core").Issue[]} issues  the view's issues, then the report's (REPORT_ISSUE_CODES)
 * @property {boolean} ok  no issue of severity "error"
 * @property {{ rows: number, columns: number, sourceRows: number, keptRows: number, truncated: boolean } | null} summary  the table's body rows and columns, the data's rows, the rows its filters keep, whether a part was cut
 * @property {import("pivotkit-core").View | null} view  the normalized view that was rendered
 * @property {import("pivotkit-core").Grid} [grid]  the table as pivotkit-core's toGrid made it, for another export of the same result (toCsv, toJson); absent when `strict` gave no body
 */

/**
 * A view given as an object, as the JSON text fromViewFile reads; a view JSON cannot write (one that
 * holds itself, a BigInt) is no view, so the text is one fromViewFile refuses with an issue.
 * @param {unknown} view
 */
function viewText(view) {
    try {
        return JSON.stringify(view ?? null);
    } catch {
        return "not JSON: the view holds itself or a value JSON cannot write";
    }
}

/** What a wrong option is, for its message: "null", "a list", "an object", "a number". */
const kindOf = (value) => (value === null ? "null" : Array.isArray(value) ? "a list" : typeof value === "object" ? "an object" : `a ${typeof value}`);

/** @param {string} key  @param {string} message */
const badOption = (key, message) => new PivotkitError("INVALID_OPTION", `render: ${message}`, { option: key });

/** A report issue (a warning). */
const reportIssue = (code, message, params = {}) => ({ path: "", code, message, severity: /** @type {"warning"} */ ("warning"), params });

/** The data as encoded data: rows and columnar data are encoded, encoded data is used as it is. */
function encoded(data, options) {
    if (Array.isArray(data) || (data && typeof data === "object" && Array.isArray(/** @type {any} */ (data).columns) && Array.isArray(/** @type {any} */ (data).data))) {
        const columnar = /** @type {any} */ (data);
        return encode(Array.isArray(data) ? data : { columns: columnar.columns, types: columnar.types, data: columnar.data }, { timeZone: options.timeZone ?? "UTC", ...(options.limits ? { limits: options.limits } : {}) });
    }
    if (data && typeof data === "object" && typeof (/** @type {any} */ (data).column) === "function") {
        return /** @type {import("pivotkit-core").Encoded} */ (data);
    }
    throw new PivotkitError("INVALID_ARGUMENT", "render(view, data): data must be rows, columnar data ({ columns, types, data }) or encode()'s result");
}

/** The chart's size, checked against REPORT_LIMITS. */
function sizeOf(size) {
    const width = size?.width ?? CHART_SIZE.width;
    const height = size?.height ?? CHART_SIZE.height;
    for (const [key, value, max] of [["width", width, REPORT_LIMITS.chartWidth], ["height", height, REPORT_LIMITS.chartHeight]]) {
        if (!Number.isInteger(value) || value < 100 || value > max) {
            throw badOption("size", `size.${key} must be a whole number from 100 to ${max}`);
        }
    }
    return { width, height };
}

/** The words of the filters and the summary: the locale's language, as the report's other words, with the host's over them; their numbers follow the locale. */
const describeWords = (options, locale) => describeLabels(locale, options.describeLabels);

/** "Nov 13, 2026, 10:00 AM" of `now` in the locale and time zone. */
function generatedText(now, locale, timeZone) {
    const date = now === undefined ? new Date() : new Date(/** @type {any} */ (now));
    if (Number.isNaN(date.getTime())) {
        throw badOption("now", "now must be a date, a time in ms or an ISO text");
    }
    return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone }).format(date);
}

/** "Nov 15, 2026, 8:00 AM UTC" of a dataAsOf in the locale and time zone, with the zone named: the data's age is read without the report's "generated" time. */
function dataAsOfText(asOf, locale, timeZone) {
    return new Intl.DateTimeFormat(locale, { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone, timeZoneName: "short" }).format(new Date(asOf));
}

/**
 * Refuses an option render cannot use, with INVALID_OPTION naming it, before any work: an unknown name
 * (with the closest one), an unknown format, a value of the wrong kind. A misspelt or mistyped option
 * is never ignored.
 * @param {RenderOptions} options
 * @returns {keyof typeof RENDER_FORMATS}  the format, "html" when none is given
 */
function checkOptions(options) {
    for (const key of Object.keys(options)) {
        if (!OPTION_KEYS.includes(key)) {
            const near = closest(key, OPTION_KEYS);
            throw badOption(key, `unknown option ${JSON.stringify(key.slice(0, 40))}${near ? `; did you mean ${JSON.stringify(near)}?` : ""}`);
        }
    }
    const format = options.format ?? "html";
    if (!Object.hasOwn(RENDER_FORMATS, format)) {
        throw badOption("format", `unknown format ${JSON.stringify(String(format)).slice(0, 40)}; one of ${Object.keys(RENDER_FORMATS).join(", ")}`);
    }
    // options that take one of a few values: anything else (a CLI's "on") would be read as the default
    for (const [key, allowed] of Object.entries(OPTION_VALUES)) {
        const value = /** @type {Record<string, unknown>} */ (options)[key];
        if (value !== undefined && !allowed.includes(value)) {
            throw badOption(key, `${key} takes ${allowed.map((v) => JSON.stringify(v)).join(", ")}, not ${JSON.stringify(String(value)).slice(0, 40)}`);
        }
    }
    if ((format === "svg" || (format === "html" && options.chart === true)) && typeof options.echarts?.init !== "function") {
        throw badOption("echarts", `${format === "svg" ? "an SVG" : "a report with chart: true"} needs ECharts: pass the echarts module (with its SVG renderer) as options.echarts`);
    }
    checkValues(options);
    return format;
}

/**
 * The part of checkOptions for options whose value has a kind of its own: an object, a text, a number,
 * a time.
 * @param {RenderOptions} options
 */
function checkValues(options) {
    if (options.colorMap !== undefined && (options.colorMap === null || typeof options.colorMap !== "object" || Array.isArray(options.colorMap))) {
        throw badOption("colorMap", "colorMap must be an object of a colour per name");
    }
    if (options.dataAsOf !== undefined && !isDataAsOf(options.dataAsOf)) {
        throw badOption("dataAsOf", 'dataAsOf is a time in UTC to the second: "2026-11-15T08:00:00Z"');
    }
    if (options.itemHints !== undefined && typeof options.itemHints !== "function") {
        throw badOption("itemHints", `itemHints is a function of a field's name and an issue's code, not ${kindOf(options.itemHints)}`);
    }
    // the colours are an object: another type would give the default colours without a word (a token
    // in it that cannot be used is still left out on its own: tokens.js cleanTokens)
    for (const key of /** @type {const} */ (["tokens", "darkTokens"])) {
        const value = options[key];
        if (value !== undefined && (value === null || typeof value !== "object" || Array.isArray(value))) {
            throw badOption(key, `${key} is an object of --pk-* names and their values, not ${kindOf(value)}`);
        }
    }
    checkKinds(options);
}

/**
 * The part of checkValues for texts, objects of texts and the table's size. null is "not given", as
 * the defaults read it.
 * @param {RenderOptions} options
 */
function checkKinds(options) {
    // another type would throw deep inside (title.trim),
    // print "[object Object]" or give a table of headers only
    for (const key of /** @type {const} */ (["title", "description", "source"])) {
        const value = options[key];
        if (value !== undefined && value !== null && typeof value !== "string") {
            throw badOption(key, `${key} is a text, not ${kindOf(value)}`);
        }
    }
    for (const key of /** @type {const} */ (["labels", "describeLabels", "texts"])) {
        const value = options[key];
        if (value !== undefined && value !== null && (typeof value !== "object" || Array.isArray(value))) {
            throw badOption(key, `${key} is an object of texts by name, not ${kindOf(value)}`);
        }
    }
    try {
        describeLabels("en", options.describeLabels);
    } catch (error) {
        // a key describeView does not know or a word of the wrong kind: the core's words, render's code
        throw badOption("describeLabels", `describeLabels.${/** @type {any} */ (error).details?.problem ?? /** @type {Error} */ (error).message}`);
    }
    const cells = options.tableCells;
    if (cells !== undefined && cells !== null && !(typeof cells === "number" && cells >= 1 && (Number.isInteger(cells) || cells === Infinity))) {
        throw badOption("tableCells", `tableCells is a whole number of at least 1 (Infinity: no limit), not ${typeof cells === "number" ? String(cells) : kindOf(cells)}`);
    }
    if (options.now !== undefined) {
        // checked here, so a wrong one is named as an option before any work
        generatedText(options.now, "en-US", "UTC");
    }
}

/**
 * The values the charts and the cells' colours are drawn with: the host's tokens, and over them the
 * template's own (its CSS is the one place of its design). `dark` is undefined where the page never
 * shows the report's dark theme. template-style.js is loaded only for a template of the host's: a page
 * that renders with the default one, as pivotkit-react's Export menu, never loads it.
 * @param {import("./template.js").Template | null} template
 * @param {RenderOptions} options
 * @returns {Promise<{ light: Record<string, string>, dark: Record<string, string> | undefined }>}
 */
async function themesOf(template, { template: own, tokens = {}, darkTokens = {} }) {
    if (template && own !== undefined) {
        const { templateThemes } = await import("./template-style.js");
        return templateThemes(template, tokens, darkTokens, { base: BASE_TOKENS, dark: DARK_TOKENS, font: REPORT_FONT, maxLength: TOKEN_LENGTH, clean: cleanTokens, PivotkitError });
    }
    const light = reportTokens(tokens);
    // the host's axis colour is a light one: in dark the axis takes the border's, unless darkTokens sets it
    return { light, dark: template ? reportTokens(darkTokens, { ...light, ...DARK_TOKENS, "--pk-chart-axis": "var(--pk-border)" }) : undefined };
}

/**
 * The chart's card: the light chart and, where the page has a dark theme, the dark one, of which the
 * stylesheet shows one (report-css.js), so a screen reader reads one text. A program that takes the
 * stylesheet out shows the light one: the dark one is hidden in the markup too, an SVG by `display`
 * (a browser reads `hidden` on HTML elements only).
 * @param {{ svg: string, dark?: string, note: string, alt: string, size: { width: number, height: number } | null, inline: boolean }} parts
 *   note: the cut chart's, as HTML; alt: escaped
 */
function chartFigure({ svg, dark, note, alt, size, inline }) {
    const embed = (/** @type {string} */ chart, /** @type {string} */ name, hide = "") => {
        const cls = dark ? ` class="${name}"${hide}` : "";
        return inline
            ? chart.replace(/^<svg/, `<svg${cls}`)
            : `<img alt="${alt}" width="${size?.width}" height="${size?.height}"${cls} src="data:image/svg+xml;base64,${base64(new TextEncoder().encode(chart))}">`;
    };
    return `<figure class="pk-report-chart">${embed(svg, "pk-chart-light")}${dark ? embed(dark, "pk-chart-dark", inline ? ' display="none"' : " hidden") : ""}${note}</figure>`;
}

/**
 * An options key of this package's own: the view as fromViewFile read it, where the render operation
 * read it already, so render() does not write it to JSON and read it again. Not exported to hosts.
 */
export const VIEW_READ = Symbol("viewRead");

/** The view as fromViewFile reads it, or the read the caller made of it already. */
const viewRead = (view, read) => read ?? fromViewFile(typeof view === "string" ? view : viewText(view));

/**
 * Renders a view over data as a file.
 * @param {unknown} view  a view, a view file or a template { name, view }, as an object or JSON text
 * @param {unknown} data  rows, columnar data ({ columns, types, data }) or encode()'s result
 * @param {RenderOptions} [options]
 * @returns {Promise<RenderResult>}
 */
export async function render(view, data, options = {}) {
    if (options === null || typeof options !== "object" || Array.isArray(options)) {
        throw badOption("options", "options must be an object");
    }
    const format = checkOptions(options);
    const kind = RENDER_FORMATS[format];
    const base = { format, mediaType: kind.mediaType, extension: kind.extension };
    // a template is checked before any work
    const template = format === "html" ? parseTemplate(options.template ?? DEFAULT_TEMPLATE) : null;
    const size = format === "svg" || format === "html" ? sizeOf(options.size) : null;
    const issues = [];
    const read = viewRead(view, /** @type {any} */ (options)[VIEW_READ]);
    if (read.failed) {
        issues.push({ path: "", code: "viewFile", message: `not a view: ${read.issues.at(-1)?.message ?? read.failed}`, severity: "error", params: { value: read.failed } });
    }
    const data2 = encoded(data, options);
    const limits = options.trusted ? options.limits : outsideLimits(options.limits);
    const { itemHints } = options;
    const normalized = normalize(read.view ?? {}, data2, { ...(limits ? { limits } : {}), itemHints });
    issues.push(...normalized.issues);
    const pivotOptions = { locale: options.locale ?? "en-US", ...(options.limits ? { limits: options.limits } : {}), ...(options.now !== undefined ? { now: options.now } : {}), itemHints };
    const result = computePivot(data2, normalized.view, pivotOptions);
    for (const issue of result.issues) {
        if (!issues.some((i) => i.code === issue.code && i.path === issue.path)) {
            issues.push(issue);
        }
    }
    const ok = !issues.some((i) => i.severity === "error");
    if (!ok && options.strict) {
        return { ...base, body: null, issues, ok, summary: null, view: normalized.view };
    }
    // the report's own words in the language of its locale (pivotkit-core's REPORT_LABELS, as the report on a page shows them), unless given
    const words = options.labels ?? reportLabels(result.locale ?? pivotOptions.locale);
    const grid = toGrid(result, { labels: words, ...(options.limits ? { limits: options.limits } : {}) });
    const summary = { rows: grid.bodyRows.length, columns: grid.columnCount, sourceRows: data2.length, keptRows: result.rows.length, truncated: false };
    const texts = textsFor(grid.locale, options.texts);
    const title = (options.title ?? (read.name || normalized.view.chart.title || texts.untitled)).trim() || texts.untitled;
    const { light: theme, dark: darkTheme } = await themesOf(template, options);
    const chartOf = (palette = theme) =>
        chartSvg(result, {
            echarts: /** @type {any} */ (options.echarts),
            style: tokenStyle(palette),
            // set for the formats that draw a chart (svg, html), the only callers of chartOf
            .../** @type {{ width: number, height: number }} */ (size),
            locale: grid.locale,
            // the chart's words as the table's: "Other (n)", the reference lines, totals
            labels: words,
            limits: options.limits,
            now: options.now,
            // a pair is light and dark; toEChartsOption leaves out any other list (as pivotkit-react's colorMap)
            colorMap: options.colorMap ? Object.fromEntries(Object.entries(options.colorMap).map(([name, c]) => [name, Array.isArray(c) && c.length === 2 ? c[palette === theme ? 0 : 1] : c])) : undefined,
            maxCategories: REPORT_LIMITS.categories
        });
    const chartCut = (chart) => {
        if (chart.categories < chart.of) {
            summary.truncated = true;
            issues.push(reportIssue("chartCut", fill(REPORT_TEXTS_EN.chartCut, { shown: chart.categories, count: chart.of }), { value: String(chart.categories), max: chart.of }));
        }
    };
    /** @type {Uint8Array} */
    let body;
    if (format === "json") {
        body = new TextEncoder().encode(toJson(grid, { numbers: options.numbers, limits: options.limits }));
    } else if (format === "csv") {
        body = toCsvBytes(grid, { bom: options.bom !== false, formulaGuard: options.formulaGuard, numbers: options.numbers, flatHeader: options.flatHeader, limits: options.limits });
    } else if (format === "xlsx") {
        // a workbook is the table: a view that shows the chart says where the chart is
        if (normalized.view.display === "chart") {
            issues.push(reportIssue("chartNotInXlsx", REPORT_TEXTS_EN.chartNotInXlsx));
        }
        body = toXlsx(grid, { sheetName: title, theme: conditionalColors(theme), ...(options.dataAsOf ? { dataAsOf: options.dataAsOf } : {}), limits: options.limits, onCut: (cut) => issues.push(cellsCut(cut)) });
    } else if (format === "svg") {
        const chart = chartOf();
        chartCut(chart);
        body = new TextEncoder().encode(chart.svg);
    } else {
        const number = new Intl.NumberFormat(grid.locale);
        const table = htmlTable(grid, { maxCells: options.tableCells ?? REPORT_LIMITS.tableCells, ...conditionalColors(theme), limits: options.limits });
        let tableNote = "";
        if (table.cut) {
            summary.truncated = true;
            issues.push(reportIssue("tableCut", fill(REPORT_TEXTS_EN.tableCut, { shown: table.cut.rows, count: table.cut.of }), { value: String(table.cut.rows), max: table.cut.of }));
            tableNote = `<p class="pk-report-note">${escapeHtml(fill(texts.tableCut, { shown: number.format(table.cut.rows), count: number.format(table.cut.of) }))}</p>`;
        }
        const wantChart = options.chart === true || ((options.chart ?? "auto") === "auto" && normalized.view.display !== "table");
        let chartHtml = "";
        if (wantChart && typeof options.echarts?.init !== "function") {
            issues.push(reportIssue("chartUnavailable", REPORT_TEXTS_EN.chartUnavailable));
        } else if (wantChart) {
            const chart = chartOf();
            chartCut(chart);
            const note = chart.categories < chart.of ? `<figcaption class="pk-report-note">${escapeHtml(fill(texts.chartCut, { shown: number.format(chart.categories), count: number.format(chart.of) }))}</figcaption>` : "";
            const dark = darkTheme && chartOf(darkTheme).svg;
            chartHtml = chartFigure({ svg: chart.svg, dark, note, alt: escapeHtml(`${texts.chart}: ${title}`), size, inline: options.chartEmbed === "inline" });
        }
        const filterWords = describeWords(options, grid.locale);
        const described = describeView(normalized.view, data2, { labels: filterWords, locale: grid.locale, ...(limits ? { limits } : {}), itemHints: () => false });
        const timeZone = options.timeZone ?? grid.timeZone ?? "UTC";
        // "6 of 8 rows" while a filter leaves rows out, as pivotkit-react's row count says; the data's
        // row count picks the form. With rowCount false neither {{rows}} nor the details say it.
        const counted = options.rowCount !== false;
        const filtered = summary.keptRows < summary.sourceRows;
        const total = number.format(summary.sourceRows);
        const kept = { shown: number.format(summary.keptRows), count: total };
        const rowsText = !counted ? "" : filtered ? countText(texts.rowsFiltered, summary.sourceRows, texts.countLang.rowsFiltered, kept) : countText(texts.rowsCount, summary.sourceRows, texts.countLang.rowsCount, { count: total });
        const values = {
            title,
            description: options.description ?? read.description ?? "",
            source: options.source ?? "",
            generated: generatedText(options.now, grid.locale, timeZone),
            dataAsOf: options.dataAsOf ? dataAsOfText(options.dataAsOf, grid.locale, timeZone) : "",
            rows: rowsText,
            filters: described.filters.length ? described.filters.map((f) => f.text).join(filterWords.filterList) : texts.noFilters,
            summary: described.text,
            lang: grid.locale,
            dir: RTL.has(grid.locale.split("-")[0].toLowerCase()) ? "rtl" : "ltr"
        };
        const detail = (label, value) => (value ? `<dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd>` : "");
        const markup = {
            style: `<style>${reportCss(grid.columnCount, options, table.css)}</style>`,
            chart: chartHtml,
            table: table.html + tableNote,
            details: `<dl class="pk-report-details">${detail(texts.source, values.source)}${detail(texts.dataAsOf, values.dataAsOf)}${counted ? detail(texts.rows, filtered ? fill(texts.rowsKept, kept) : total) : ""}${detail(texts.filters, values.filters)}${detail(texts.generated, values.generated)}</dl>`
        };
        body = new TextEncoder().encode(fillTemplate(/** @type {any} */ (template), { ...values, ...markup }));
    }
    const out = { ...base, body, issues, ok, summary, view: normalized.view, grid };
    return kind.text ? { ...out, text: new TextDecoder().decode(body) } : out;
}

/** The issue of a workbook whose cells were cut to Excel's limit. */
function cellsCut({ cells, first, max }) {
    return reportIssue("cellsCut", `${cells.toLocaleString("en")} ${cells === 1 ? "cell was" : "cells were"} cut to ${max.toLocaleString("en")} characters, Excel's limit (first: ${first}). The whole text is in csv.`, { value: String(cells), max });
}

/** The English texts, for the issues (a program reads them, not the report's reader). */
const REPORT_TEXTS_EN = textsFor("en");

/** Bytes as base64, in browsers and Node alike. */
function base64(bytes) {
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary);
}
