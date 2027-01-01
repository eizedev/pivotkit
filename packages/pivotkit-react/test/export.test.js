// The report's exports without a browser: what the host's onExport gets for the table's copies and
// for the drill-down panel's exports, what the note says, and the texts in both languages.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cellRows, computePivot, encode } from "pivotkit-core";
import { exportDrill, rowsText } from "../src/drill-export.js";
import { dataExportOf, drillExportOn, offersUnchangedCsv, pickColumns } from "../src/export-scope.js";
import { strFromU8, unzipSync } from "fflate";
import { drillTable } from "../src/drill-table.js";
import { LABELS } from "../src/labels.js";
// the German first-load texts: pivotkit-react adds them as it loads (deferred.js)
import "../src/deferred.js";
import { de as menuDe } from "../src/menu-labels-de.js";
import { addMenuTexts, menuLabels } from "../src/menu-labels.js";
import { hexColor, loadExporters, runExport, xlsxThemeOf } from "../src/export-run.js";

// the German menu texts, as lazy-menus.jsx adds them once their chunk has loaded
addMenuTexts("de", menuDe);
const en = menuLabels(LABELS.en);
const de = menuLabels(LABELS.de);

const ROWS = [
    { Region: "Central", Month: "2026-07-01", Units: 1234.5, Note: "=cmd()", Paid: true },
    { Region: "Central", Month: "2026-07-01", Units: 2, Note: "plain", Paid: false },
    { Region: "North", Month: "2026-08-01", Units: 3, Note: "", Paid: true }
];
const encoded = encode(ROWS);
const result = computePivot(encoded, { rows: ["Region"], values: [{ field: "Units", agg: "sum" }] });

/** A drill state as PivotReport builds it, for the rows behind Central. */
function drillOf(limit, locale = "en-US", labels = en) {
    const all = cellRows(result, { row: ["Central"] });
    const indices = all.slice(0, limit);
    const table = drillTable(encoded, indices, { locale, labels: labels.core });
    return { title: "Region: Central", name: "Central – Jul 2026", count: all.length, locale, indices, formats: { Units: "number:1" }, columns: table.columns.map((c) => ({ ...c, label: c.name === "Units" ? "Units sold" : undefined })), rows: table.rows };
}

/** Runs one export with an onExport that keeps everything, and returns what it got and what was said. */
async function run(kind, drill, labels = en, columns = undefined) {
    const seen = [];
    const said = [];
    await exportDrill(kind, { drill, encoded, labels, columns, onExport: (file) => (seen.push(file), false), announce: (text, extra) => said.push({ text, extra }), root: null });
    return { file: seen[0], said };
}

test("rowsText: all rows, or the first of more", () => {
    assert.equal(rowsText({ shown: 2, count: 2 }, en, "en-US"), "2 rows");
    assert.equal(rowsText({ shown: 1000, count: 4212 }, en, "en-US"), "1,000 of 4,212 rows");
    assert.equal(rowsText({ shown: 1000, count: 4212 }, de, "de-DE"), "1.000 von 4.212 Zeilen");
});

test("drill-down Copy: the rows as the panel shows them, tab-separated, a header row, formulas guarded", async () => {
    const { file, said } = await run("drill-copy", drillOf(1000));
    assert.equal(file.kind, "drill-copy");
    assert.equal(file.fileName, "Central – Jul 2026.tsv");
    assert.deepEqual(file.rows, { shown: 2, count: 2 });
    const lines = file.text.trimEnd().split("\r\n");
    assert.equal(lines[0], "Region\tMonth\tUnits sold\tNote\tPaid");
    assert.equal(lines[1], "Central\tJul 1, 2026\t1,234.5\t'=cmd()\tYes");
    assert.equal(await file.blob.text(), file.text);
    // the host kept it: the report says nothing
    assert.deepEqual(said, []);
});

test("drill-down Copy as JSON: row objects with the data's field names and raw values", async () => {
    const { file } = await run("drill-json", drillOf(1000));
    assert.equal(file.fileName, "Central – Jul 2026.json");
    assert.deepEqual(JSON.parse(file.text), [
        { Region: "Central", Month: "2026-07-01", Units: 1234.5, Note: "=cmd()", Paid: true },
        { Region: "Central", Month: "2026-07-01", Units: 2, Note: "plain", Paid: false }
    ]);
});

test("drill-down downloads: CSV with the panel's headers and formats, an Excel workbook named after the cell", async () => {
    const csv = await run("drill-csv", drillOf(1000));
    assert.equal(csv.file.fileName, "Central – Jul 2026.csv");
    const text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(await csv.file.blob.arrayBuffer());
    assert.equal(text, "\uFEFFRegion,Month,Units sold,Note,Paid\r\nCentral,2026-07-01,1234.5,'=cmd(),Yes\r\nCentral,2026-07-01,2,plain,No\r\n");
    const xlsx = await run("drill-xlsx", drillOf(1000));
    assert.equal(xlsx.file.fileName, "Central – Jul 2026.xlsx");
    assert.equal(xlsx.file.blob.type, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    assert.ok(xlsx.file.blob.size > 0);
});

test("every copy and download of the drill-down keeps to the report's limits, the higher and the lower ones", async () => {
    const text = "x".repeat(400);
    const data = encode(Array.from({ length: 30 }, (_, i) => ({ Id: i, Note: text })));
    const indices = Array.from({ length: 30 }, (_, i) => i);
    const table = drillTable(data, indices, { locale: "en-US", labels: en.core });
    const drill = { ...drillOf(1000), count: 30, indices, formats: {}, columns: table.columns, rows: table.rows };
    for (const kind of ["drill-copy", "drill-json", "drill-csv", "drill-csv-unchanged", "drill-xlsx"]) {
        const files = [];
        const said = [];
        const context = { drill, encoded: data, labels: en, onExport: (f) => (files.push(f), false), announce: (t, extra) => said.push({ t, extra }), root: null };
        await exportDrill(kind, { ...context, limits: { exportText: 10_000 } });
        assert.equal(files.length, 0, kind);
        assert.match(said[0].t, /the cells hold more than 10,000 characters in all/, kind);
        assert.deepEqual(said[0].extra, { tone: "error" });
        await exportDrill(kind, { ...context, limits: { exportText: 20_000 } });
        assert.equal(files.length, 1, kind);
        await exportDrill(kind, context);
        assert.equal(files.length, 2, kind);
    }
});

test("\"CSV, unchanged\": every text as it is, a name and a mark of its own", async () => {
    await loadExporters();
    const read = async (file) => new TextDecoder("utf-8", { ignoreBOM: true }).decode(await file.blob.arrayBuffer());
    const files = [];
    const context = { fileName: "sales", result: computePivot(encoded, { rows: ["Note"], values: [{ field: "Units", agg: "sum" }] }), encoded, exportData: true, locale: "en-US", labels: LABELS.en, limits: undefined, root: { current: null }, chartRef: { current: null }, announce: () => undefined, onExport: (f) => (files.push(f), false) };
    for (const kind of ["csv", "csv-unchanged", "data-csv", "data-csv-unchanged"]) {
        await runExport(kind, context);
    }
    const drill = { drill: drillOf(1000), encoded, labels: en, onExport: (f) => (files.push(f), false), announce: () => undefined, root: null };
    await exportDrill("drill-csv", drill);
    await exportDrill("drill-csv-unchanged", drill);
    // the kind is the entry's group, so a host that keeps or uploads "csv" meets both files
    assert.deepEqual(files.map((f) => [f.kind, f.formulaGuard, f.fileName]), [
        ["csv", true, "sales.csv"],
        ["csv", false, "sales-unchanged.csv"],
        ["data-csv", true, "sales-data.csv"],
        ["data-csv", false, "sales-data-unchanged.csv"],
        ["drill-csv", true, "Central – Jul 2026.csv"],
        ["drill-csv", false, "Central – Jul 2026-unchanged.csv"]
    ]);
    for (let i = 0; i < files.length; i += 2) {
        const guarded = await read(files[i]);
        assert.match(guarded, /[\n,]'=cmd\(\)/);
        assert.equal(await read(files[i + 1]), guarded.replace("'=cmd()", "=cmd()"));
    }
    // the host's switch off: asked for another way than by the menus, each is the guarded
    const on = files.splice(0);
    // file. A value that is neither true nor false is a mistake of the host, and turns it off too
    const guarded = on.filter((f) => f.formulaGuard);
    for (const unchangedCsv of [false, "false", "off", 0, null, "", "true", {}]) {
        for (const kind of ["csv-unchanged", "data-csv-unchanged"]) {
            await runExport(kind, { ...context, unchangedCsv });
        }
        await exportDrill("drill-csv-unchanged", { ...drill, unchangedCsv });
        assert.deepEqual(files.map((f) => [f.kind, f.formulaGuard, f.fileName]), guarded.map((f) => [f.kind, true, f.fileName]), String(unchangedCsv));
        for (const [i, file] of files.entries()) {
            assert.equal(await read(file), await read(guarded[i]));
        }
        files.length = 0;
    }
    assert.equal(offersUnchangedCsv(undefined) && offersUnchangedCsv(true), true);
    // a file name that has the extension keeps it once, and only csv files carry formulaGuard
    await runExport("csv-unchanged", { ...context, fileName: "sales.csv" });
    await runExport("xlsx", context);
    assert.deepEqual(files.map((f) => [f.fileName, "formulaGuard" in f]), [["sales-unchanged.csv", true], ["sales.xlsx", false]]);
});

test("drill-down exports with the host's exportData columns: only those, in that order, in every export (#259)", async () => {
    // as PivotReport resolves them against the data: the data's own names
    const columns = dataExportOf({ columns: ["Units", "region"] }, encoded.columns.map((c) => c.name)).columns;
    assert.deepEqual(columns, ["Units", "Region"]);
    const copy = await run("drill-copy", drillOf(1000), en, columns);
    assert.deepEqual(copy.file.text.trimEnd().split("\r\n"), ["Units sold\tRegion", "1,234.5\tCentral", "2\tCentral"]);
    const json = await run("drill-json", drillOf(1000), en, columns);
    assert.deepEqual(JSON.parse(json.file.text), [{ Units: 1234.5, Region: "Central" }, { Units: 2, Region: "Central" }]);
    const csv = await run("drill-csv", drillOf(1000), en, columns);
    assert.equal(new TextDecoder().decode(await csv.file.blob.arrayBuffer()), "Units sold,Region\r\n1234.5,Central\r\n2,Central\r\n");
    const xlsx = await run("drill-xlsx", drillOf(1000), en, columns);
    const files = unzipSync(new Uint8Array(await xlsx.file.blob.arrayBuffer()));
    const sheet = Object.entries(files).filter(([name]) => name.startsWith("xl/")).map(([, bytes]) => strFromU8(bytes)).join("\n");
    for (const kept of ["Units sold", "Region", "Central"]) {
        assert.ok(sheet.includes(kept), kept);
    }
    for (const left of ["Note", "Paid", "Month", "plain"]) {
        assert.ok(!sheet.includes(`>${left}<`), left);
    }
});

test("drill-down exports of the first of more rows hold those rows and say so", async () => {
    const said = [];
    const files = [];
    // the host lets it through: the report saves the file itself (no DOM here, so the download fails
    // after the host saw it) or copies (no clipboard here: the note says it is blocked)
    await exportDrill("drill-copy", { drill: drillOf(1), encoded, labels: en, onExport: (f) => void files.push(f), announce: (text, extra) => said.push({ text, extra }), root: null });
    assert.deepEqual(files[0].rows, { shown: 1, count: 2 });
    assert.equal(files[0].text.trimEnd().split("\r\n").length, 2);
    assert.deepEqual(said, [{ text: en.toastCopyBlocked, extra: { tone: "error" } }]);
    // the toast of a done export names the rows it holds
    assert.equal(en.drillCopied.replace("{rows}", rowsText({ shown: 1, count: 2 }, en, "en-US")), "Copied 1 of 2 rows: tab-separated, pastes into Excel or Google Sheets as columns");
    assert.equal(de.drillExported.replace("{file}", "a.csv").replace("{rows}", rowsText({ shown: 1000, count: 4212 }, de, "de-DE")), "a.csv exportiert (1.000 von 4.212 Zeilen)");
});

test("drill-down exports in German: the report's words for yes/no and the locale's separator", async () => {
    const { file } = await run("drill-csv", drillOf(1000, "de-DE", de), de);
    const text = new TextDecoder().decode(await file.blob.arrayBuffer());
    assert.equal(text.split("\r\n")[1], "Central;2026-07-01;1234,5;'=cmd();Ja");
});

test("Export → Copy table and Copy data as JSON go to the host's onExport first", async () => {
    await loadExporters();
    const files = [];
    const said = [];
    const context = { fileName: "sales/2026", result, locale: "en-US", labels: LABELS.en, limits: undefined, root: { current: null }, chartRef: { current: null }, announce: (t) => said.push(t), onExport: (f) => (files.push(f), false) };
    await runExport("copy-table", context);
    await runExport("copy-json", context);
    assert.deepEqual(files.map((f) => [f.kind, f.fileName]), [["copy-table", "sales-2026.tsv"], ["copy-json", "sales-2026.json"]]);
    assert.equal(files[0].text.split("\r\n")[0], "Region\tSum of Units");
    assert.equal(files[0].blob.type, "text/tab-separated-values");
    const json = JSON.parse(files[1].text);
    assert.deepEqual(json.rows[0], { labels: ["Central"], total: 0, collapsed: false, values: [1236.5] });
    assert.deepEqual(said, []);
    // without a clipboard (Node) the copy is refused and the note says so
    const refused = [];
    await runExport("copy-table", { fileName: "x", result, locale: "en-US", labels: LABELS.en, limits: undefined, root: { current: null }, chartRef: { current: null }, announce: (t, extra) => refused.push([t, extra]) });
    assert.deepEqual(refused, [[en.toastCopyBlocked, { tone: "error" }]]);
});

test("an export over limits.exportText gives no file and says so in the report's language", async () => {
    await loadExporters();
    const said = [];
    const context = { fileName: "x", result, locale: "de-DE", labels: LABELS.de, limits: { exportText: 10 }, root: { current: null }, chartRef: { current: null }, announce: (t, extra) => said.push([t, extra]), onExport: () => assert.fail("no file") };
    for (const kind of ["csv", "xlsx", "copy-table", "copy-json"]) {
        await runExport(kind, context);
    }
    const note = "Export fehlgeschlagen: Die Zellen haben zusammen mehr als 10 Zeichen. Den Bericht filtern oder ein Feld oder einen Wert mit langen Texten entfernen.";
    assert.deepEqual(said, Array(4).fill([note, { tone: "error" }]));
});

test("a fileName that ends with the format's extension gets it once: sales.csv as CSV is sales.csv (#1420)", async () => {
    await loadExporters();
    const files = [];
    const context = { fileName: "sales.csv", result, locale: "en-US", labels: LABELS.en, limits: undefined, root: { current: null }, chartRef: { current: null }, announce: () => undefined, onExport: (f) => (files.push(f), false) };
    await runExport("csv", context);
    await runExport("xlsx", context);
    await runExport("xlsx", { ...context, fileName: "Sales.XLSX" });
    assert.deepEqual(files.map((f) => f.fileName), ["sales.csv", "sales.csv.xlsx", "Sales.xlsx"]);
});

test("Export → Source data: only with exportData; then every row through onExport as <fileName>-data", async () => {
    await loadExporters();
    const files = [];
    const said = [];
    const base = { fileName: "sales", result, encoded, locale: "en-US", labels: LABELS.en, limits: undefined, root: { current: null }, chartRef: { current: null }, announce: (t) => said.push(t), onExport: (f) => (files.push(f), false) };
    // off (the default): nothing is built, onExport is not called, nothing is said
    await runExport("data-csv", base);
    await runExport("data-json", { ...base, exportData: false });
    assert.deepEqual(files, []);
    assert.deepEqual(said, []);
    await runExport("data-csv", { ...base, exportData: true });
    await runExport("data-json", { ...base, exportData: true });
    assert.deepEqual(files.map((f) => [f.kind, f.fileName]), [["data-csv", "sales-data.csv"], ["data-json", "sales-data.json"]]);
    const csv = new TextDecoder("utf-8", { ignoreBOM: true }).decode(await files[0].blob.arrayBuffer());
    assert.equal(csv, "\uFEFFRegion,Month,Units,Note,Paid\r\nCentral,2026-07-01,1234.5,'=cmd(),true\r\nCentral,2026-07-01,2,plain,false\r\nNorth,2026-08-01,3,,true\r\n");
    assert.equal(JSON.parse(await files[1].blob.text()).length, 3);
    // for Excel in the report's language, the view's own before the host's; the unchanged one stays the machine format
    const read = async (kind, extra) => {
        files.length = 0;
        await runExport(kind, { ...base, exportData: { columns: ["Units", "Region"] }, ...extra });
        return new TextDecoder().decode(await files[0].blob.arrayBuffer());
    };
    const comma = "Units;Region\r\n1234,5;Central\r\n2;Central\r\n3;North\r\n";
    const point = "Units,Region\r\n1234.5,Central\r\n2,Central\r\n3,North\r\n";
    assert.equal(await read("data-csv", { locale: "de-DE" }), comma);
    assert.equal(await read("data-csv", { valueLocale: "de-DE" }), comma);
    assert.equal(await read("data-csv", { locale: "de-DE", valueLocale: "en-US" }), point);
    assert.equal(await read("data-csv-unchanged", { locale: "de-DE" }), point);
    // no unchanged one offered: the only CSV is the one for Excel
    assert.equal(await read("data-csv-unchanged", { locale: "de-DE", unchangedCsv: false }), comma);
    // the host's columns (#259): only those; none that matches, nothing at all
    files.length = 0;
    await runExport("data-csv", { ...base, exportData: { columns: ["units", "Region"] } });
    assert.equal(new TextDecoder().decode(await files[0].blob.arrayBuffer()), "Units,Region\r\n1234.5,Central\r\n2,Central\r\n3,North\r\n");
    const warn = console.warn;
    const warnings = [];
    console.warn = (text) => warnings.push(text);
    try {
        await runExport("data-json", { ...base, exportData: { columns: ["Nope"] } });
        await runExport("data-json", { ...base, exportData: { columns: ["Nope"] } });
        await runExport("data-csv", { ...base, exportData: { columns: [] } });
        await runExport("data-csv", { ...base, exportData: { columns: "Region" } });
        await runExport("data-csv", { ...base, exportData: { columns: () => ["Region"] } });
    } finally {
        console.warn = warn;
    }
    assert.equal(files.length, 1);
    assert.deepEqual(warnings, [
        'pivotkit: exportData.columns names no column of the data: "Nope"; no column is left, so Source data and the drill-down\'s exports are off',
        "pivotkit: exportData.columns is empty; no column is left, so Source data and the drill-down's exports are off",
        "pivotkit: exportData.columns is not a list; Source data and the drill-down's exports are off"
    ]);
});

test("the menus' export texts exist in English and German, distinct from the view's copy", () => {
    for (const labels of [en, de]) {
        for (const key of ["copyTable", "copyDataJson", "drillCopy", "drillJson", "drillCsv", "drillXlsx", "drillPart", "drillCopied", "drillCopiedJson", "drillExported", "drillExportNote", "exportDownload", "exportCopy"]) {
            assert.equal(typeof labels[key], "string", `${labels.lang} ${key}`);
        }
        assert.notEqual(labels.copyDataJson, labels.copyJson);
        for (const key of ["copyTable", "copyDataJson", "drillCopy", "drillJson"]) {
            assert.equal(typeof labels.settingInfo[key], "string", `${labels.lang} settingInfo.${key}`);
        }
    }
    assert.equal(de.copyDataJson, "Daten als JSON kopieren");
    for (const key of ["toastTableCopied", "toastDataCopied", "toastCopyBlocked"]) {
        assert.equal(typeof en[key], "string");
        assert.equal(typeof de[key], "string");
    }
});

/** The colours fakeContext takes by name. */
const NAMED = { white: "#ffffff", rebeccapurple: "#663399" };
/** CSS.supports("color", text) for what fakeContext takes. */
const supports = (t) => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(t.trim()) || Object.hasOwn(NAMED, t.trim().toLowerCase()) || /^oklch\(/.test(t);

/** A stand-in for a canvas's 2D context: fillStyle takes #rgb, #rrggbb and two names as hex, oklch as it is. */
function fakeContext() {
    const named = NAMED;
    let style = "#000000";
    return {
        get fillStyle() {
            return style;
        },
        set fillStyle(v) {
            const t = String(v).trim().toLowerCase();
            const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(t);
            if (short) style = `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`;
            else if (/^#[0-9a-f]{6}$/.test(t)) style = t;
            else if (Object.hasOwn(named, t)) style = named[t];
            else if (t.startsWith("oklch(")) style = t;
            // anything else: a canvas keeps the colour it had
        }
    };
}

// #212: the workbook's colours are the report's resolved tokens
test("hexColor: a colour the canvas takes as #rrggbb, else null (also black and white themselves)", () => {
    const ctx = fakeContext();
    const hex = (t, c = ctx) => hexColor(t, c, supports);
    assert.equal(hex("#EAF1FB"), "#eaf1fb");
    assert.equal(hex("#c00"), "#cc0000");
    assert.equal(hex("white"), "#ffffff");
    assert.equal(hex("#000000"), "#000000");
    // no colour: refused, not the colour the canvas had before
    assert.equal(hex("not a colour"), null);
    assert.equal(hex(""), null);
    // a colour the canvas does not write as hex (outside sRGB)
    assert.equal(hex("oklch(0.5 0.1 200)"), null);
    assert.equal(hex("#eaf1fb", null), null);
    // without CSS.supports (Node) nothing is taken
    assert.equal(hexColor("#eaf1fb", ctx), null);
});

test("xlsxThemeOf: the scale's low and high tokens (a middle one when set) and the bars' colour", () => {
    const ctx = fakeContext();
    const toHex = (t) => hexColor(t, ctx, supports);
    const style = (tokens) => ({ getPropertyValue: (name) => tokens[name] ?? "" });
    assert.deepEqual(xlsxThemeOf(style({ "--pk-scale-low": " #eaf1fb", "--pk-scale-high": "#2a78d6", "--pk-heat-high": "#2a78d6" }), toHex), { colorScale: ["#eaf1fb", "#2a78d6"], dataBar: "#2a78d6" });
    assert.deepEqual(xlsxThemeOf(style({ "--pk-scale-low": "#00f", "--pk-scale-mid": "white", "--pk-scale-high": "#c00" }), toHex), { colorScale: ["#0000ff", "#ffffff", "#cc0000"] });
    // one end missing or not a colour: pivotkit-core's default scale, not half of the theme's
    assert.deepEqual(xlsxThemeOf(style({ "--pk-scale-low": "#00f", "--pk-scale-high": "oklch(0.5 0.1 200)" }), toHex), {});
});

test("the HTML report, the chart as SVG and the report to print go through onExport first; a host may take them", async () => {
    const files = [];
    const said = [];
    const chartView = computePivot(encoded, { rows: ["Region"], values: [{ field: "Units", agg: "sum" }], display: "chart", chart: { type: "bar" } });
    const context = {
        fileName: "sales/2026",
        result: chartView,
        locale: "de-DE",
        labels: LABELS.de,
        limits: undefined,
        root: { current: null },
        chartRef: { current: { getWidth: () => 640.4, getHeight: () => 50 } },
        announce: (t, extra) => said.push([t, extra]),
        onExport: (f) => (files.push(f), false),
        title: "Units by region",
        source: "sales.csv",
        loadECharts: () => import("../src/echarts.js")
    };
    await runExport("html", context);
    await runExport("svg", context);
    await runExport("print", context);
    assert.deepEqual(files.map((f) => [f.kind, f.fileName, f.blob.type]), [["html", "sales-2026.html", "text/html;charset=utf-8"], ["svg", "sales-2026.svg", "image/svg+xml"], ["print", "sales-2026.html", "text/html;charset=utf-8"]]);
    const html = await files[0].blob.text();
    assert.match(html, /<html lang="de-DE"/);
    assert.match(html, /<h1>Units by region<\/h1>/);
    assert.match(html, /<dt>Quelle<\/dt><dd>sales\.csv<\/dd>/);
    // the table as the report shows it, the chart as an image since the view shows the chart
    assert.match(html, /<th scope="row" class="pk-th pk-row">Central<\/th><td class="pk-td pk-num">1\.236,5<\/td>/);
    assert.match(html, /<img alt="Diagramm: Units by region" width="640" height="100" class="pk-chart-light" src="data:image\/svg\+xml;base64,/);
    const svg = await files[1].blob.text();
    assert.match(svg, /^<svg width="640" height="100" /);
    assert.ok(svg.includes(">Central</text>"));
    // printing: the chart inline (no data: image a strict page would block)
    const print = await files[2].blob.text();
    assert.match(print, /<figure class="pk-report-chart"><svg class="pk-chart-light" /);
    assert.deepEqual(said, [], "a host that takes the file says itself what became of it");
});

// #988
test("a colorMap pair reaches the HTML report's light and dark chart; the SVG takes the light colour; a list of three is no colour, as on the screen", async () => {
    const files = [];
    const context = {
        fileName: "sales",
        result: computePivot(encoded, { rows: ["Region"], values: [{ field: "Units", agg: "sum" }], display: "chart", chart: { type: "pie" } }),
        locale: "en-US",
        labels: LABELS.en,
        limits: undefined,
        root: { current: null },
        chartRef: { current: { getWidth: () => 640, getHeight: () => 400 } },
        announce: () => undefined,
        onExport: (f) => (files.push(f), false),
        loadECharts: () => import("../src/echarts.js"),
        colorMap: { Central: ["#114488", "#66aaff"], East: ["#aa1100", "#aa2200", "#aa3300"] }
    };
    await runExport("html", context);
    await runExport("svg", context);
    const html = await files[0].blob.text();
    const [light, dark] = [...html.matchAll(/base64,([\w+/=]+)"/g)].map((m) => atob(m[1]));
    const svg = await files[1].blob.text();
    assert.ok(light.includes('fill="#114488"') && !light.includes("#66aaff"));
    assert.ok(dark.includes('fill="#66aaff"') && !dark.includes("#114488"));
    assert.ok(svg.includes('fill="#114488"') && !svg.includes("#66aaff"));
    for (const chart of [light, dark, svg]) assert.doesNotMatch(chart, /#aa[123]{2}00|#aa1100/);
});

// #950
test("the HTML report's filters and summary take the UI's language, as its table does, not the locale's", async () => {
    const files = [];
    const filtered = computePivot(encoded, { rows: ["Region"], values: [{ field: "Units", agg: "sum" }], filters: [{ field: "Region", type: "in", items: ["Central"], blanks: "exclude" }] });
    const exportWith = async (locale, labels) => {
        files.length = 0;
        const context = { fileName: "sales", result: filtered, locale, labels, limits: undefined, root: { current: null }, chartRef: { current: null }, announce: () => undefined, onExport: (f) => (files.push(f), false), loadECharts: () => import("../src/echarts.js") };
        await runExport("html", context);
        return files[0].blob.text();
    };
    // a German UI under an English locale: German words, as the table's
    const german = await exportWith("en-US", LABELS.de);
    assert.ok(german.includes("Region ist einer der Werte „Central“, ohne leere Werte"), "German filter words");
    assert.ok(!german.includes("blanks dropped"));
    // an English UI under a German locale: English words
    const english = await exportWith("de-DE", LABELS.en);
    assert.ok(english.includes("Region is one of &quot;Central&quot; (blanks dropped)"), "English filter words");
    // a UI language pivotkit-core has no such words for: English; a tag no language has: the locale's words, no error
    assert.match(await exportWith("de-DE", { ...LABELS.en, lang: "fr" }), /blanks dropped/);
    for (const lang of ["de_DE", ""]) {
        assert.match(await exportWith("de-DE", { ...LABELS.en, lang }), /ohne leere Werte/, lang);
    }
});

test("the new export texts exist in English and German", () => {
    for (const labels of [en, de]) {
        for (const key of ["exportHtml", "exportSvg", "exportPrintGroup", "exportPrint", "toastPrintBlocked"]) {
            assert.equal(typeof labels[key], "string", `${labels.lang} ${key}`);
        }
        for (const key of ["exportCsv", "exportDataCsv", "drillCsv"]) {
            assert.match(labels[`${key}ForExcel`], /Excel/);
            assert.doesNotMatch(labels[key], /Excel/);
            for (const name of [key, `${key}Unchanged`]) {
                assert.equal(typeof labels[name], "string", `${labels.lang} ${name}`);
                assert.equal(typeof labels.settingInfo[name], "string", `${labels.lang} settingInfo.${name}`);
            }
            // each says what the ' is, and only the unchanged one that Excel is no place for it
            assert.match(labels.settingInfo[key], /'@anna/);
            assert.match(labels.settingInfo[`${key}Unchanged`], /Excel/);
        }
        for (const key of ["exportHtml", "exportPrint"]) {
            assert.equal(typeof labels.settingInfo[key], "string", `${labels.lang} settingInfo.${key}`);
        }
    }
    assert.equal(en.exportPrint, "Print or save as PDF…");
    assert.equal(de.exportPrint, "Drucken oder als PDF speichern…");
});

test("the drill-down's copy and download: on with exportData, or with drillDownExport while exportData is off (#263)", () => {
    const names = ["Region", "Country", "Revenue"];
    // exportData off: no copy and no download, unless the host turns them on
    for (const off of [undefined, false, null, "yes", ["Region"]]) {
        assert.equal(drillExportOn(dataExportOf(off, names)), false, JSON.stringify(off));
        assert.equal(drillExportOn(dataExportOf(off, names), { drillDownExport: true }), true, JSON.stringify(off));
        assert.equal(drillExportOn(dataExportOf(off, names), { drillDownExport: false }), false, JSON.stringify(off));
    }
    // exportData on: the drill-down follows it, every column or the host's
    assert.equal(drillExportOn(dataExportOf(true, names)), true);
    assert.equal(drillExportOn(dataExportOf({}, names)), true);
    assert.equal(drillExportOn(dataExportOf({ columns: ["Region"] }, names)), true);
    // no column left, or columns that are no list: off, drillDownExport does not widen it
    assert.equal(drillExportOn(dataExportOf({ columns: [] }, names), { drillDownExport: true }), false);
    assert.equal(drillExportOn(dataExportOf({ columns: ["Nope"] }, names), { drillDownExport: true }), false);
    assert.equal(drillExportOn(dataExportOf({ columns: "Region" }, names), { drillDownExport: true }), false);
});

test("exportData against the data's columns: off, every column, or the host's columns; none left is off (#259)", () => {
    const names = ["Region", "Country", "Revenue"];
    for (const off of [undefined, false, null, 0, "", "yes", ["Region"]]) {
        assert.deepEqual(dataExportOf(off, names), { source: false, unknown: [] }, JSON.stringify(off));
    }
    // columns that are no list: both off, as an empty list (the drill-down's exports too)
    for (const columns of ["Region", () => ["Region"], { 0: "Region" }, null]) {
        assert.deepEqual(dataExportOf({ columns }, names), { source: false, columns: [], unknown: [], notList: true }, String(columns));
    }
    assert.deepEqual(dataExportOf(true, names), { source: true, unknown: [] });
    assert.deepEqual(dataExportOf({}, names), { source: true, unknown: [] });
    // the data's own names, in the host's order, each once; the names it lacks said
    assert.deepEqual(dataExportOf({ columns: ["revenue", 3, "Nope", "REGION", "Revenue"] }, names), { source: true, columns: ["Revenue", "Region"], unknown: ["Nope"] });
    // nothing to export: off, the drill-down's exports too (no column)
    assert.deepEqual(dataExportOf({ columns: [] }, names), { source: false, columns: [], unknown: [] });
    assert.deepEqual(dataExportOf({ columns: ["Nope"] }, names), { source: false, columns: [], unknown: ["Nope"] });
    // a function, a symbol or a bigint in the prop: no throw, plain JSON out
    assert.doesNotThrow(() => JSON.stringify(dataExportOf({ columns: ["Region"], extra: 1n, f: () => 1, s: Symbol("x") }, names)));
    assert.deepEqual(pickColumns(names, undefined), [0, 1, 2]);
    assert.deepEqual(pickColumns(names, ["revenue", "Nope", "REGION", "Revenue"]), [2, 0]);
    assert.deepEqual(pickColumns(names, []), []);
});

test("an Excel export that cut a text says how many cells, and that a CSV file has the whole text (#1563)", async () => {
    const orders = Array.from({ length: 5_000 }, (_, i) => ({ Order: `ORD-${i + 100_000}`, Note: i < 2 ? "x".repeat(40_000) : null }));
    const cutData = encode(orders);
    const report = computePivot(cutData, { values: [{ field: "Order", agg: "listUnique" }] });
    const doc = { createElement: () => ({ click() {}, remove() {}, getContext: () => null }), body: { appendChild() {} } };
    const root = /** @type {any} */ ({ current: null });
    const saved = globalThis.document;
    globalThis.document = /** @type {any} */ (doc);
    try {
        const said = async (kind, labels, locale) => {
            const texts = [];
            const context = { fileName: "orders", result: report, labels, locale, limits: undefined, root, chartRef: root, announce: (text) => texts.push(text) };
            await runExport(kind, /** @type {any} */ (context));
            return texts;
        };
        assert.deepEqual(await said("xlsx", LABELS.en, "en-US"), ["Exported orders.xlsx. 1 cell was cut to 32,767 characters, Excel's limit. A CSV file has the whole text."]);
        assert.deepEqual(await said("xlsx", LABELS.de, "de-DE"), ["orders.xlsx exportiert. 1 Zelle wurde auf 32.767 Zeichen gekürzt, die Grenze von Excel. Eine CSV-Datei enthält den ganzen Text."]);
        assert.deepEqual(await said("csv-unchanged", LABELS.en, "en-US"), ["Exported orders-unchanged.csv"]);
        // the rows behind a value
        const indices = cellRows(report, { row: [] }).slice(0, 3);
        const table = drillTable(cutData, indices, { locale: "en-US", labels: en.core });
        const drill = { name: "All", count: 3, locale: "en-US", indices, formats: {}, columns: table.columns, rows: table.rows };
        const texts = [];
        await exportDrill("drill-xlsx", { drill, encoded: cutData, labels: en, announce: (text) => texts.push(text), root: null });
        assert.deepEqual(texts, ["Exported All.xlsx (3 rows). 2 cells were cut to 32,767 characters, Excel's limit. A CSV file has the whole text."]);
    } finally {
        globalThis.document = saved;
    }
});
