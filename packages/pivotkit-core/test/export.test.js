import { test } from "node:test";
import assert from "node:assert/strict";
import { strFromU8, unzipSync } from "fflate";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import { readSheet } from "read-excel-file/node";
import { COLOR_SCALES, DEFAULT_THEME, computePivot, encode, reportLabels, toGrid } from "../src/index.js";
import { toCsv, toCsvBytes, toJson, toTsv, toXlsx } from "../src/export.js";
import { csvSeparator } from "../src/csv.js";
import { neutralizeFormula } from "../src/csv-line.js";
import { SALES } from "./fixtures.js";

const data = encode(SALES);
const view = {
    rows: ["Region", "Product"],
    cols: ["Rep"],
    values: [
        { field: "Units", agg: "sum", format: "number:1", conditional: { type: "colorScale" } },
        { field: "Date", agg: "max" }
    ],
    filters: [{ field: "Rep", type: "include", items: ["Ann", "Cid"] }]
};
const grid = toGrid(computePivot(data, view), { locale: "en-US" });
const bytes = toXlsx(grid, { sheetName: "Sales: 2026 [draft]" });
const parts = unzipSync(bytes);
const xml = (name) => strFromU8(parts[name]);
const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "" });

test("the workbook is a zip of well-formed XML parts", () => {
    assert.ok(bytes instanceof Uint8Array);
    assert.deepEqual(Object.keys(parts).sort(), ["[Content_Types].xml", "_rels/.rels", "xl/_rels/workbook.xml.rels", "xl/styles.xml", "xl/workbook.xml", "xl/worksheets/sheet1.xml"]);
    for (const name of Object.keys(parts)) {
        assert.equal(XMLValidator.validate(xml(name)), true, name);
    }
    assert.match(xml("xl/workbook.xml"), /<sheet name="Sales {2}2026 {2}draft" sheetId="1"/);
});

test("merged headers, frozen panes, column widths and native conditional formatting", () => {
    const sheet = parser.parse(xml("xl/worksheets/sheet1.xml")).worksheet;
    const merges = [].concat(sheet.mergeCells.mergeCell).map((m) => m.ref);
    assert.equal(Number(sheet.mergeCells.count), grid.merges.length);
    // "Ann" spans her two values in the first header row
    assert.ok(merges.includes("C1:D1"), merges.join(" "));
    const pane = sheet.sheetViews.sheetView.pane;
    assert.deepEqual([pane.xSplit, pane.ySplit, pane.state, pane.topLeftCell], ["2", "2", "frozen", "C3"]);
    assert.equal([].concat(sheet.cols.col).length, grid.columnCount);
    const cf = sheet.conditionalFormatting;
    assert.equal(cf.cfRule.type, "colorScale");
    // no colours of its own: the default theme's, low to high
    assert.deepEqual([].concat(cf.cfRule.colorScale.color).map((c) => c.rgb), DEFAULT_THEME.colorScale.map(onPaper));
});

test("values are typed numbers and dates; totals are bold; a reader gets them back", async () => {
    const styles = parser.parse(xml("xl/styles.xml")).styleSheet;
    const fmts = [].concat(styles.numFmts.numFmt).map((f) => f.formatCode);
    assert.ok(fmts.includes("#,##0.0"));
    // the grid's date format in Excel's terms: "Jan 5, 2026"
    assert.ok(fmts.includes('mmm d"," yyyy'), fmts.join(" | "));
    const sheet = await readSheet(Buffer.from(bytes));
    // the column field's name sits next to its labels, above the row field names
    assert.deepEqual(sheet[0].slice(0, 3), [null, "Rep", "Ann"]);
    const north = sheet.find((row) => row[0] === "North");
    assert.equal(north[1], "A");
    assert.equal(north[2], 3);
    assert.ok(north[3] instanceof Date);
    assert.equal(north[3].toISOString(), "2026-01-05T00:00:00.000Z");
    const grand = sheet.at(-1);
    assert.equal(grand[0], "Grand Total");
    assert.equal(typeof grand[2], "number");
    // bold font on the total row
    const fonts = [].concat(styles.fonts.font);
    const boldXfs = [].concat(styles.cellXfs.xf).map((x, i) => (fonts[Number(x.fontId)]?.b !== undefined ? i : -1)).filter((i) => i >= 0);
    assert.ok(boldXfs.length > 0, "a bold style exists");
    const lastRow = [].concat(parser.parse(xml("xl/worksheets/sheet1.xml")).worksheet.sheetData.row).at(-1);
    assert.ok([].concat(lastRow.c).every((c) => boldXfs.includes(Number(c.s))));
});

test("text never becomes a formula in XLSX and control characters are removed", () => {
    const d = encode([{ k: "=HYPERLINK(\"x\")", v: 1 }, { k: "a\u0001b<&>", v: 2 }]);
    const parts2 = unzipSync(toXlsx(toGrid(computePivot(d, { rows: ["k"], values: [{ field: "v", agg: "sum" }] }))));
    const sheet = strFromU8(parts2["xl/worksheets/sheet1.xml"]);
    assert.equal(XMLValidator.validate(sheet), true);
    assert.ok(!sheet.includes("<f>"));
    assert.ok(sheet.includes("ab&lt;&amp;&gt;"));
    assert.ok(sheet.includes('t="inlineStr"'));
    // bidi controls are left out, as in the CSV: no name reads as another one in Excel
    const bidi = unzipSync(toXlsx(toGrid(computePivot(encode([{ k: "invoice\u202E\u206Atxt.exe", v: 1 }]), { rows: ["k"], values: [{ field: "v", agg: "sum" }] })), { sheetName: "Q\u2066\u206F4" }));
    assert.ok(!/[\u202a-\u202e\u2066-\u206f]/.test(strFromU8(bidi["xl/worksheets/sheet1.xml"]) + strFromU8(bidi["xl/workbook.xml"])));
    assert.ok(strFromU8(bidi["xl/worksheets/sheet1.xml"]).includes("invoicetxt.exe"));
});

test("CSV: separator by locale, quoting, repeated row labels", () => {
    assert.equal(csvSeparator("en-US"), ",");
    assert.equal(csvSeparator("de-DE"), ";");
    const d = encode([
        { name: "Smith, John", note: 'say "hi"', v: 1.5 },
        { name: "Line\nbreak", note: "x", v: -2 },
        { name: "Smith, John", note: "y", v: 1000.25 }
    ]);
    const view = { rows: ["name", "note"], values: [{ field: "v", agg: "sum" }], totals: { rowSubtotals: false } };
    const g = toGrid(computePivot(d, view), { locale: "en-US" });
    const lines = toCsv(g).split("\r\n");
    assert.deepEqual(lines, [
        "name,note,Sum of v",
        '"Line\nbreak",x,-2',
        '"Smith, John","say ""hi""",1.5',
        '"Smith, John",y,1000.25',
        "Grand Total,,999.75",
        ""
    ]);
    // the grid's locale decides separator and decimal mark
    const de = toCsv(toGrid(computePivot(d, view), { locale: "de-DE" })).split("\r\n");
    assert.equal(de[3], "Smith, John;y;1000,25");
});

test("rows without values export their labels only: no empty column, no total row (#155, #156)", () => {
    const g = toGrid(computePivot(data, { rows: ["Region", "Product"] }), { locale: "en-US" });
    assert.deepEqual(toCsv(g, { bom: false }).split("\r\n"), ["Region,Product", "North,A", "North,B", "South,A", "South,B", "West,A", "(blank),A", ""]);
    const json = JSON.parse(toJson(g));
    assert.deepEqual(json.columns, []);
    assert.deepEqual(json.rows.map((r) => r.labels), [["North", "A"], ["North", "B"], ["South", "A"], ["South", "B"], ["West", "A"], ["(blank)", "A"]]);
    const sheet = strFromU8(unzipSync(toXlsx(g))["xl/worksheets/sheet1.xml"]);
    assert.equal(sheet.match(/<col /g).length, 2);
    assert.doesNotMatch(sheet, / r="C\d+"/);
    assert.doesNotMatch(sheet, /Total/);
});

test("CSV formula injection: formulas get a leading quote, numbers and number ranges do not", () => {
    for (const s of ["=1+1", "+1+1", "-2+3", "-1+cmd|' /C calc'!A0", "@SUM(A1)", "\tx", "\rx", "  =1+1", "\n=1", "\u0001@x", "-x", "+A1"]) {
        assert.equal(neutralizeFormula(s), `'${s}`, JSON.stringify(s));
    }
    for (const s of ["a=1", "-1", "+1", "-5%", "-1,234.5", "-10 – 0", "-0.5 – 0", "1 – 2", "(blank)"]) {
        assert.equal(neutralizeFormula(s), s, JSON.stringify(s));
    }
    const d = encode([{ k: "=cmd|' /C calc'!A0", v: -5 }, { k: "@x", v: 1 }]);
    const csv = toCsv(toGrid(computePivot(d, { rows: ["k"], values: [{ field: "v", agg: "sum" }] }), { locale: "en-US" }));
    assert.ok(csv.includes("'=cmd|' /C calc'!A0,-5"), csv);
    assert.ok(csv.includes("'@x,1"), csv);
});

test("CSV and TSV leave out bidi controls, as the import does: no text reads as another, no formula hides behind one", () => {
    const formula = "\u2066\u206A\u206B\u206C=1+1\u206D\u206E\u206F\u2069";
    const d = encode([{ k: "invoice\u202Etxt.exe", v: 1 }, { k: formula, v: 2 }, { k: "a\u200Fb\u061Cc\u202Ad\u202Ce", v: 3 }]);
    const g = toGrid(computePivot(d, { rows: ["k"], values: [{ field: "v", agg: "sum" }] }), { locale: "en-US" });
    const bidi = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u206f]/;
    for (const text of [toCsv(g), toTsv(g), toTsv([["\u202E=2+2", "x\u2067y"]])]) {
        assert.ok(!bidi.test(text), JSON.stringify(text));
    }
    const csv = toCsv(g);
    assert.ok(csv.includes("invoicetxt.exe,1"), csv);
    assert.ok(csv.includes("'=1+1,2"), csv);
    assert.ok(csv.includes("abcde,3"), csv);
    assert.ok(toTsv([["\u202E=2+2"]]).startsWith("'=2+2"));
    assert.ok(toCsv(g, { formulaGuard: false }).includes(formula));
    assert.ok(toJson(g).includes(formula));
});

test("CSV formula guard looks past invisible characters to the first visible one", () => {
    for (const s of ["\u200b=1", "\u2060=1", "\u00ad=1", "\u206a=1", "\u180e=1", "\u0085=1", "\ufeff@x", "\u200b-2+3"]) {
        assert.equal(neutralizeFormula(s), `'${s}`, JSON.stringify(s));
    }
    assert.equal(neutralizeFormula("\u200b-5"), "\u200b-5");
});

test("CSV formula guard reads full-width and small formula characters as their ASCII forms", () => {
    // \uff1d \uff20 \uff0b \uff0d and the small forms \ufe66 \ufe6b \ufe62 \ufe63, alone and after invisible characters
    for (const s of ["\uff1d1+1", "\uff20SUM(A1)", "\uff0b1+1", "\uff0d2+3", "\ufe661+1", "\ufe6bx", "\ufe621+1", "\ufe632+3", "\u200b\uff1d1", " \uff1dcmd|' /C calc'!A0"]) {
        assert.equal(neutralizeFormula(s), `'${s}`, JSON.stringify(s));
    }
    // a number in full-width digits and signs stays data, as its ASCII form does
    for (const s of ["\uff0d\uff15", "\uff0b\uff11\uff10%", "a\uff1d1", "\uff21\uff11"]) {
        assert.equal(neutralizeFormula(s), s, JSON.stringify(s));
    }
    const d = encode([{ k: "\uff1dcmd|' /C calc'!A0", v: 1 }]);
    const csv = toCsv(toGrid(computePivot(d, { rows: ["k"], values: [{ field: "v", agg: "sum" }] }), { locale: "en-US" }));
    assert.ok(csv.includes("'\uff1dcmd|' /C calc'!A0,1"), csv);
});

test("CSV bytes start with a byte order mark unless switched off", () => {
    const g = toGrid(computePivot(data, { values: [{ agg: "count" }] }));
    const b = toCsvBytes(g);
    assert.deepEqual([...b.slice(0, 3)], [0xef, 0xbb, 0xbf]);
    assert.notEqual(toCsvBytes(g, { bom: false })[0], 0xef);
});

test("CSV dates are ISO dates", () => {
    const g = toGrid(computePivot(data, { values: [{ field: "Date", agg: "max" }] }), { locale: "en-US" });
    assert.match(toCsv(g), /Grand Total,2026-04-30\r\n$/);
});

/** The worksheet XML, the number format code per cell reference and the cells by reference. */
function sheetOf(xlsxBytes) {
    const files = unzipSync(xlsxBytes);
    const sheetXml = strFromU8(files["xl/worksheets/sheet1.xml"]);
    const styles = parser.parse(strFromU8(files["xl/styles.xml"])).styleSheet;
    const codes = new Map([].concat(styles.numFmts?.numFmt ?? []).map((f) => [f.numFmtId, f.formatCode]));
    const xfs = [].concat(styles.cellXfs.xf);
    const cells = new Map();
    for (const row of [].concat(parser.parse(sheetXml).worksheet.sheetData.row)) {
        for (const c of [].concat(row.c ?? [])) {
            cells.set(c.r, { ...c, code: codes.get(xfs[Number(c.s ?? 0)].numFmtId) ?? "General" });
        }
    }
    return { sheetXml, cells, workbook: strFromU8(files["xl/workbook.xml"]) };
}

const gridOf = (rows, view, locale = "en-US") => toGrid(computePivot(encode(rows), view), { locale });

test("XLSX number formats show cells as the grid does", () => {
    const rows = [{ k: "a", v: 28 }, { k: "b", v: 1.5 }, { k: "c", v: 2.345 }];
    const value = (format, locale) => {
        const { cells } = sheetOf(toXlsx(gridOf(rows, { rows: ["k"], values: [{ field: "v", agg: "sum", format }], totals: { grandTotalRow: false } }, locale)));
        return ["B2", "B3", "B4"].map((ref) => cells.get(ref).code);
    };
    // "number": up to two decimals, per cell, without a trailing dot
    assert.deepEqual(value("number"), ["#,##0", "#,##0.0", "#,##0.00"]);
    // the automatic format: the same decimals in the whole column, those of the data (at most two)
    assert.deepEqual(value(undefined), ["#,##0.00", "#,##0.00", "#,##0.00"]);
    assert.deepEqual(value("number:1"), ["#,##0.0", "#,##0.0", "#,##0.0"]);
    // the currency symbol and its place as the locale writes it
    assert.deepEqual(value("currency:eur").slice(0, 1), ['"€"#,##0.00']);
    // (de-DE puts a no-break space before the symbol and the percent sign)
    assert.deepEqual(value("currency:eur", "de-DE").slice(0, 1), ['#,##0.00"\u00a0€"']);
    assert.deepEqual(value("percent:1", "de-DE").slice(0, 1), ['#,##0.0"\u00a0"%']);
    // percent100 keeps its value and shows a literal percent sign
    assert.deepEqual(value("percent100"), ['#,##0"%"', '#,##0.0"%"', '#,##0.0"%"']);
    assert.deepEqual(value("compact").slice(0, 1), ["#,##0"]);
    const big = sheetOf(toXlsx(gridOf([{ k: "a", v: 1_234_567 }], { rows: ["k"], values: [{ field: "v", agg: "sum", format: "compact" }] }))).cells;
    assert.equal(big.get("B2").code, '#,##0.0,,"M"');
    const pct = sheetOf(toXlsx(gridOf([{ k: "a", v: 1 }, { k: "b", v: 3 }], { rows: ["k"], values: [{ field: "v", agg: "sum", showAs: "percentOfGrandTotal" }] }))).cells;
    // a calculation's own percent: one decimal in every cell
    assert.deepEqual([pct.get("B2").code, pct.get("B4").code], ["#,##0.0%", "#,##0.0%"]);
    // "percent" chosen in the view: up to one decimal per cell
    const own = sheetOf(toXlsx(gridOf([{ k: "a", v: 1 }, { k: "b", v: 3 }], { rows: ["k"], values: [{ field: "v", agg: "sum", showAs: "percentOfGrandTotal", format: "percent" }] }))).cells;
    assert.deepEqual([own.get("B2").code, own.get("B4").code], ["#,##0%", "#,##0%"]);
    const pct3 = sheetOf(toXlsx(gridOf([{ k: "a", v: 1 }, { k: "b", v: 2 }], { rows: ["k"], values: [{ field: "v", agg: "sum", showAs: "percentOfGrandTotal", format: "percent" }] }))).cells;
    assert.equal(pct3.get("B2").code, "#,##0.0%");
});

test("XLSX: compact scales and decimal places follow the digits, including non-Latin ones", () => {
    const compact = (locale, v) => {
        const view = { rows: ["k"], values: [{ field: "v", agg: "sum", format: "compact" }] };
        const { cells } = sheetOf(toXlsx(gridOf([{ k: "a", v }], view, locale)));
        const cell = cells.get("B2");
        assert.equal(cell.v, v);
        return cell.code;
    };
    assert.equal(compact("en-US-u-nu-arab", 1_234_000), '#,##0.0,,"M"');
    assert.equal(compact("en-US-u-nu-mathbold", -1_200), '#,##0.0,"K"');
    // Keep the locale's unit. A step of ten thousand still has no equivalent in Excel.
    assert.equal(compact("ar-EG", 1_234_000), '#,##0.0,,"\u00a0مليون"');
    assert.equal(compact("ja-JP-u-nu-arab", 12_345), "General");
});

test("XLSX: a numeric month stays numeric and a single digit can take two UTF-16 code units", () => {
    const date = (locale) => {
        const view = { rows: ["k"], values: [{ field: "d", agg: "max", format: "date" }] };
        const { cells } = sheetOf(toXlsx(gridOf([{ k: "a", d: "2026-01-05" }], view, locale)));
        return cells.get("B2").code;
    };
    assert.equal(date("de-DE-u-nu-arab"), 'dd"."mm"."yyyy');
    assert.equal(date("de-DE-u-nu-hanidec"), 'dd"."mm"."yyyy');
    assert.equal(date("de-DE-u-nu-mathbold"), 'dd"."mm"."yyyy');
    assert.equal(date("en-US-u-nu-mathbold"), 'mmm d"," yyyy');
});

test("XLSX: dates before 1900-03-01 get Excel's serials, earlier than 1900 is text", () => {
    const { cells } = sheetOf(toXlsx(gridOf(
        [{ d: "1900-02-28" }, { d: "1900-03-01" }, { d: "1899-12-31" }, { d: "1900-01-01" }],
        { rows: ["d"], values: [{ field: "d", agg: "max" }], totals: { grandTotalRow: false } }
    )));
    // body rows in date order: 1899-12-31, 1900-01-01, 1900-02-28, 1900-03-01
    assert.equal(cells.get("B2").t, "inlineStr");
    assert.equal(cells.get("B3").v, 1);
    assert.equal(cells.get("B4").v, 59);
    assert.equal(cells.get("B5").v, 61);
});

test("XLSX: text is cut at Excel's 32,767 characters, a number label stays a number", () => {
    const { sheetXml } = sheetOf(toXlsx(gridOf([{ k: "x".repeat(40_000), v: 1 }, { k: "y", v: 2 }], { rows: ["k"], values: [{ field: "v", agg: "sum" }] })));
    const longest = Math.max(...[...sheetXml.matchAll(/<t xml:space="preserve">([^<]*)<\/t>/g)].map((m) => m[1].length));
    assert.equal(longest, 32_767);
    const years = sheetOf(toXlsx(gridOf([{ d: "2026-01-01", v: 1 }], { derived: [{ name: "Year", field: "d", by: "year" }], rows: ["Year"], values: [{ field: "v", agg: "sum" }] }))).cells;
    assert.equal(years.get("A2").v, 2026);
    assert.equal(years.get("A2").t, undefined);
});

/** The texts of a workbook of one report, and what onCut was told. */
function textsOf(rows, view, locale) {
    const cuts = [];
    const { sheetXml } = sheetOf(toXlsx(gridOf(rows, view, locale), { onCut: (cut) => cuts.push(cut) }));
    return { texts: [...sheetXml.matchAll(/<t xml:space="preserve">([^<]*)<\/t>/g)].map((m) => m[1]), cuts };
}

test("XLSX: a list too long for a cell ends with a whole value and how many more there are (#1563)", () => {
    const orders = Array.from({ length: 5_000 }, (_, i) => ({ order: `ORD-${String(i).padStart(6, "0")}` }));
    const view = { values: [{ field: "order", agg: "listUnique" }] };
    for (const [locale, separator, end] of [["en-US", ", ", / more\)$/], ["de-DE", ", ", / weitere\)$/]]) {
        const grid = toGrid(computePivot(encode(orders), view, { locale }), { labels: reportLabels(locale) });
        const cuts = [];
        const { sheetXml } = sheetOf(toXlsx(grid, { onCut: (cut) => cuts.push(cut) }));
        const list = /** @type {RegExpMatchArray} */ (sheetXml.match(/>(ORD-[^<]*)</))[1];
        assert.match(list, end);
        assert.ok(list.length <= 32_767 && list.length > 32_767 - 40, String(list.length));
        const values = list.split(separator);
        const mark = /** @type {string} */ (values.pop());
        assert.deepEqual(values, orders.slice(0, values.length).map((o) => o.order));
        assert.equal(mark, `… (${(5_000 - values.length).toLocaleString(locale)} ${locale === "de-DE" ? "weitere" : "more"})`);
        assert.deepEqual(cuts, [{ cells: 1, first: "B2", max: 32_767 }]);
        // the CSV has every value
        assert.ok(toCsv(grid).includes("ORD-004999"));
    }
});

test("XLSX: the count of a cut list goes by the values, also when they hold the separator or are long (#1563)", () => {
    const list = { values: [{ field: "k", agg: "listUnique" }], totals: { grandTotalRow: true } };
    const pairs = Array.from({ length: 4_000 }, (_, i) => ({ k: `${String(i).padStart(5, "0")}, east` }));
    const { texts } = textsOf(pairs, list);
    const cut = /** @type {string} */ (texts.find((t) => t.startsWith("00000")));
    const [, kept, more] = /** @type {RegExpMatchArray} */ (cut.match(/(\d{5}), east, … \(([\d,]+) more\)$/));
    assert.equal(Number(kept) + 1 + Number(more.replace(",", "")), 4_000);
    // no whole value fits: the first one is cut, the rest counted
    const long = textsOf([{ k: `a${"x".repeat(40_000)}` }, { k: "b" }], list).texts.find((t) => t.startsWith("ax"));
    assert.equal(long?.length, 32_767);
    assert.match(String(long), /x…, … \(1 more\)$/);
    // the only value is a text like any other
    const only = textsOf([{ k: "x".repeat(40_000) }], list).texts.find((t) => t.startsWith("x"));
    assert.match(String(only), /x…$/);
});

test("XLSX: a long text ends with an ellipsis and no half character, 32,767 characters stay (#1563)", () => {
    const of = (k) => {
        const { texts, cuts } = textsOf([{ k, v: 1 }], { rows: ["k"], values: [{ field: "v", agg: "sum" }], totals: { grandTotalRow: false } });
        return { text: texts.find((t) => t.startsWith("x")), cuts };
    };
    const full = "x".repeat(32_767);
    assert.deepEqual(of(full), { text: full, cuts: [] });
    assert.deepEqual(of(`${full}x`), { text: `${full.slice(1)}…`, cuts: [{ cells: 1, first: "A2", max: 32_767 }] });
    // the pair would start at the last place before the ellipsis: it goes whole
    assert.equal(of(`${"x".repeat(32_765)}\u{1F600}abc`).text, `${"x".repeat(32_765)}…`);
    // characters the export leaves out do not count
    assert.deepEqual(of(`${full}\u202E`), { text: full, cuts: [] });
});

test("a number item in a heading has the locale's decimal mark and no grouping, in every output (#1481)", async () => {
    const data = encode([{ Size: 1234.5, Plz: 10115, Units: 1 }, { Size: -0.5, Plz: 2024, Units: 2 }]);
    const view = { rows: ["Size"], cols: ["Plz"], values: [{ field: "Units", agg: "sum" }] };
    const german = toGrid(computePivot(data, view, { locale: "de-DE" }));
    const texts = (grid) => grid.rows.slice(grid.headerRows, -1).map((row) => row[0].text);
    assert.deepEqual(texts(german), ["-0,5", "1234,5"]);
    assert.deepEqual(german.rows[0].slice(1, 3).map((cell) => cell.text), ["2024", "10115"]);
    // the raw value stays the number
    assert.deepEqual(german.rows.slice(2, 4).map((row) => row[0].value), [-0.5, 1234.5]);
    assert.deepEqual(texts(toGrid(computePivot(data, view))), ["-0.5", "1234.5"]);
    assert.match(toCsv(german), /\r\n1234,5;/);
    assert.match(toTsv(german), /\r\n1234,5\t/);
    assert.deepEqual(JSON.parse(toJson(german)).rows.slice(0, 2).map((row) => row.labels), [["-0,5"], ["1234,5"]]);
    // a German workbook keeps the headings as numbers, as an English one does
    const sheet = await readSheet(Buffer.from(toXlsx(german)));
    assert.deepEqual(sheet.slice(2, 4).map((row) => row[0]), [-0.5, 1234.5]);
    assert.deepEqual(sheet[0].slice(1, 3), [2024, 10115]);
});

test("XLSX sheet names: control characters go, History is reserved", () => {
    const grid = gridOf([{ k: "a" }], { rows: ["k"] });
    assert.match(sheetOf(toXlsx(grid, { sheetName: "History" })).workbook, /<sheet name="History 1"/);
    assert.match(sheetOf(toXlsx(grid, { sheetName: "history" })).workbook, /<sheet name="history 1"/);
    assert.match(sheetOf(toXlsx(grid, { sheetName: "a\u0001b\nc" })).workbook, /<sheet name="a b c"/);
    assert.match(sheetOf(toXlsx(grid, { sheetName: "'''" })).workbook, /<sheet name="Pivot"/);
    // the cut at 31 characters leaves no apostrophe at the end, nor does a blank keep one at the start
    assert.match(sheetOf(toXlsx(grid, { sheetName: `${"a".repeat(30)}'b` })).workbook, /<sheet name="a{30}"/);
    assert.match(sheetOf(toXlsx(grid, { sheetName: " 'a' " })).workbook, /<sheet name="a"/);
    // the rules hold for the name that is written: a character that goes hides nothing from them
    for (const [name, written] of [
        [`${"a".repeat(29)}'\u{1F600}`, "a".repeat(29)],
        ["a'\u200E", "a"], ["\u200E'a", "a"], ["\u200E", "Pivot"], ["Hi\u200Estory", "History 1"],
        ["_x0041_", "_x005F_x0041_"],
    ]) assert.ok(sheetOf(toXlsx(grid, { sheetName: name })).workbook.includes(`<sheet name="${written}"`), written);
});

test("XLSX keeps a text that reads like Excel's escape of a character", () => {
    const xml = (text) => sheetOf(toXlsx(gridOf([{ k: text }], { rows: ["k"] }))).sheetXml;
    // Excel reads _x0041_ as "A" and _x005F_ as "_"
    assert.ok(xml("id_x0041_b").includes(">id_x005F_x0041_b<"));
    assert.ok(xml("_x0041_x0042_").includes(">_x005F_x0041_x005F_x0042_<"));
    // a character that goes leaves no such part behind
    assert.ok(xml("_x00\u000141_").includes(">_x005F_x0041_<"));
    // anything else stays as it is
    for (const text of ["_x41_", "_xyz1_", "x0041_", "_X0041_", "snake_case_name"]) assert.ok(xml(text).includes(`>${text}<`), text);
});

test("XLSX data bars start at zero as in the grid", () => {
    const bar = (values) => {
        const rows = values.map((v, i) => ({ k: `k${i}`, v }));
        const g = gridOf(rows, { rows: ["k"], values: [{ field: "v", agg: "sum", conditional: { type: "dataBar" } }] });
        return sheetOf(toXlsx(g)).sheetXml.match(/<dataBar>(.*?)<color/)[1];
    };
    assert.equal(bar([5, 10]), '<cfvo type="num" val="0"/><cfvo type="max"/>');
    assert.equal(bar([-5, 10]), '<cfvo type="min"/><cfvo type="max"/>');
    assert.equal(bar([-5, -10]), '<cfvo type="min"/><cfvo type="num" val="0"/>');
});

test("XLSX theme: default colours of conditional formats can be replaced", () => {
    const g = gridOf([{ k: "a", v: 1 }, { k: "b", v: 2 }], { rows: ["k"], values: [{ field: "v", agg: "sum", conditional: { type: "dataBar" } }] });
    assert.match(sheetOf(toXlsx(g, { theme: { dataBar: "#123456" } })).sheetXml, /<color rgb="FF123456"\/>/);
});

/** A scale's colour as a workbook has it: 48 % of it over white, as the light screen shows it. */
const onPaper = (hex) => `FF${[1, 3, 5].map((i) => Math.round(255 + (parseInt(hex.slice(i, i + 2), 16) - 255) * 0.48).toString(16).padStart(2, "0")).join("").toUpperCase()}`;

/** Relative luminance (WCAG) of a #rrggbb colour. */
const luminance = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

// #212: the default scale said "low = bad (red), high = good (green)", wrong for a temperature or a cost
test("XLSX colour scale without colours of its own: a light low end and a strong high end, no red for low", () => {
    const g = gridOf([{ k: "cold", v: -5 }, { k: "mild", v: 10 }, { k: "warm", v: 30 }], { rows: ["k"], values: [{ field: "v", agg: "average", conditional: { type: "colorScale" } }] });
    const rule = (options) => sheetOf(toXlsx(g, options)).sheetXml.match(/<colorScale>(.*?)<\/colorScale>/)[1];
    const [low, high] = DEFAULT_THEME.colorScale;
    assert.ok(luminance(low) > luminance(high) * 2, `${low} is not lighter than ${high}`);
    assert.ok(!DEFAULT_THEME.colorScale.includes("#f8696b"), "Excel's red is no default low colour");
    // the lowest value (min) gets the first colour
    assert.equal(rule(), `<cfvo type="min"/><cfvo type="max"/><color rgb="${onPaper(low)}"/><color rgb="${onPaper(high)}"/>`);
    // a host's colours (the report's resolved theme) replace them, in their order
    assert.equal(rule({ theme: { colorScale: ["#0000ff", "#ffffff", "#ff0000"] } }), `<cfvo type="min"/><cfvo type="percent" val="50"/><cfvo type="max"/><color rgb="FF8585FF"/><color rgb="FFFFFFFF"/><color rgb="FFFF8585"/>`);
    // a view's own colours win over the theme's
    const own = gridOf([{ k: "a", v: 1 }, { k: "b", v: 2 }], { rows: ["k"], values: [{ field: "v", agg: "sum", conditional: { type: "colorScale", colors: ["#5a8dee", "#e8554e"] } }] });
    assert.match(sheetOf(toXlsx(own, { theme: { colorScale: ["#000000", "#111111"] } })).sheetXml, /<color rgb="FFB0C8F7"\/><color rgb="FFF4ADAA"\/>/);
});

test("XLSX colour scale: a built-in scale in its light tones, also from a view with its former ones, readable under black text", () => {
    const ruleOf = (conditional, values = [-0.04, 0.02]) => sheetOf(toXlsx(gridOf(values.map((v, i) => ({ k: `k${i}`, v })), { rows: ["k"], values: [{ field: "v", agg: "sum", conditional: { type: "colorScale", ...conditional } }] }))).sheetXml.match(/<colorScale>(.*?)<\/colorScale>/)[1];
    const colors = COLOR_SCALES.blueOrange;
    const drawn = colors.map((c) => `<color rgb="${onPaper(c)}"/>`).join("");
    assert.equal(ruleOf({ colors }), `<cfvo type="min"/><cfvo type="percent" val="50"/><cfvo type="max"/>${drawn}`);
    assert.equal(ruleOf({ colors: ["#2a78d6", "#f2f2f2", "#eb6834"] }), ruleOf({ colors }), "the former tones");
    for (const c of [...Object.values(COLOR_SCALES).flat(), ...DEFAULT_THEME.colorScale]) {
        const ratio = (luminance(`#${onPaper(c).slice(2)}`) + 0.05) / 0.05;
        assert.ok(ratio >= 4.5, `black on ${c} as a workbook shows it: ${ratio.toFixed(2)}`);
    }
    // a middle of the view's own: the same distance on both sides, as on the screen
    assert.equal(ruleOf({ colors, midpoint: 0 }), `<cfvo type="num" val="-0.04"/><cfvo type="num" val="0"/><cfvo type="num" val="0.04"/>${drawn}`);
    // outside the values: one direction only; every value at the middle: still a scale Excel opens
    assert.match(ruleOf({ colors, midpoint: 10 }, [2, 4]), /^<cfvo type="num" val="2"\/><cfvo type="num" val="10"\/><cfvo type="num" val="18"\/>/);
    assert.match(ruleOf({ colors, midpoint: 3 }, [3, 3]), /^<cfvo type="num" val="2"\/><cfvo type="num" val="3"\/><cfvo type="num" val="4"\/>/);
    // the ends stay numbers Excel holds: up to 9.99999999999999E+307
    const ends = (midpoint, values) => [...ruleOf({ colors, midpoint }, values).matchAll(/val="([^"]*)"/g)].map((m) => m[1]);
    assert.deepEqual(ends(1e308, [1, 3]), ["0", "9.99999999999999e+307", "9.99999999999999e+307"]);
    assert.deepEqual(ends(1e308, [-1.7e308, 3]), ["-9.99999999999999e+307", "9.99999999999999e+307", "9.99999999999999e+307"]);
});

test("XLSX: a colour the workbook needs is #rgb or #rrggbb, else the option is named; one no format needs is not read", () => {
    const gridWith = (conditional) => gridOf([{ k: "a", v: 1 }, { k: "b", v: 2 }], { rows: ["k"], values: [{ field: "v", agg: "sum", ...(conditional ? { conditional } : {}) }] });
    const refused = (grid, theme, option) => assert.throws(() => toXlsx(grid, { theme: /** @type {any} */ (theme) }), (e) => e.code === "INVALID_ARGUMENT" && e.message.startsWith(`toXlsx: theme.${option} must be `), JSON.stringify(theme));
    const scale = gridWith({ type: "colorScale" });
    for (const colorScale of ["red", ["red", "#ffffff"], ["#1771be"], [], ["#000", "#111", "#222", "#333"], ["#000000", "#ffffff80"], ["#000000", '"/><x'], [["#000"], "#fff"], null, undefined]) refused(scale, { colorScale }, "colorScale");
    // a list with a gap, and one that is longer than its colours
    for (const colorScale of [Object.assign(["#000", "#111"], { 3: "#333" }), Object.assign(["#000", "#111"], { length: 3 }), Object.assign(["#000", "#111", "#222"], { length: 5 })]) refused(scale, { colorScale }, "colorScale");
    const bars = gridWith({ type: "dataBar" });
    for (const dataBar of ["red", "#12", "", '"/><x', null]) refused(bars, { dataBar }, "dataBar");
    // a grid whose colours were changed after toGrid()
    refused({ ...bars, conditional: [{ type: "dataBar", color: "red" }] }, {}, "dataBar");
    refused({ ...scale, conditional: [{ type: "colorScale", colors: ["red", "blue"] }] }, {}, "colorScale");
    assert.match(sheetOf(toXlsx(bars, { theme: { dataBar: "#abc", colorScale: ["red"] } })).sheetXml, /<color rgb="FFAABBCC"\/>/);
    assert.ok(toXlsx(gridWith(null), { theme: { dataBar: "red" } }).length > 0);
});

// #212: Excel draws a merged cell's text at its bottom, so a group's label stood next to its last row
test("XLSX: a row label merged over its group's rows sits at the top, as in the report", () => {
    const rows = [["Europe", "Berlin"], ["Europe", "Oslo"], ["Europe", "Rome"], ["Asia", "Tokyo"]].map(([Continent, City], i) => ({ Continent, City, v: i }));
    const g = gridOf(rows, { rows: ["Continent", "City"], values: [{ field: "v", agg: "sum" }] });
    const files = unzipSync(toXlsx(g));
    const sheet = parser.parse(strFromU8(files["xl/worksheets/sheet1.xml"])).worksheet;
    const merge = [].concat(sheet.mergeCells.mergeCell).map((m) => m.ref).find((ref) => /^A\d+:A\d+$/.test(ref));
    assert.ok(merge, "Europe's label is merged over its rows");
    const first = merge.split(":")[0];
    const cell = [].concat(sheet.sheetData.row).flatMap((r) => [].concat(r.c ?? [])).find((c) => c.r === first);
    assert.equal(cell.is.t["#text"], "Europe");
    const xf = [].concat(parser.parse(strFromU8(files["xl/styles.xml"])).styleSheet.cellXfs.xf)[Number(cell.s ?? 0)];
    assert.equal(xf.alignment?.vertical, "top");
    assert.equal(xf.applyAlignment, "1");
});

test("CSV numbers: tiny and huge values keep their value; minus zero is 0", () => {
    const csv = toCsv(gridOf([{ k: "a", v: -1.5e-20 }, { k: "b", v: 1e21 }, { k: "c", v: -0 }, { k: "d", v: 0.1 + 0.2 }], { rows: ["k"], values: [{ field: "v", agg: "sum" }], totals: { grandTotalRow: false } }));
    assert.deepEqual(csv.split("\r\n").slice(1, 5), ["a,-1.5e-20", "b,1e+21", "c,0", "d,0.3"]);
    const de = toCsv(gridOf([{ k: "a", v: -1.5e-20 }], { rows: ["k"], values: [{ field: "v", agg: "sum" }] }, "de-DE"));
    assert.equal(de.split("\r\n")[1], "a;-1,5e-20");
});

test("CSV: bin labels and negative numbers as text are not altered; the grid locale decides the separator", () => {
    const g = gridOf([{ x: -5 }, { x: 5 }], { derived: [{ name: "B", field: "x", by: "bin", size: 10 }], rows: ["B"], values: [{ agg: "count" }] });
    assert.deepEqual(toCsv(g).split("\r\n").slice(1, 3), ["-10 – 0,1", "0 – 10,1"]);
    const de = gridOf([{ k: "a", v: 1.5 }], { rows: ["k"], values: [{ field: "v", agg: "sum" }], formatting: { locale: "de-DE" } });
    assert.equal(toCsv(de).split("\r\n")[1], "a;1,5");
    assert.equal(toCsv(de, { separator: "\t" }).split("\r\n")[1], "a\t1,5");
});

test("CSV writes a percent and a show-as value as the table shows them; other numbers with full precision", () => {
    const view = { rows: ["k"], values: [{ field: "v", agg: "sum", showAs: "percentOfGrandTotal" }, { field: "v", agg: "sum", format: "percent100" }, { field: "v", agg: "sum" }] };
    const rows = [{ k: "a", v: 1 }, { k: "b", v: 2 }];
    const en = toCsv(gridOf(rows, view)).split("\r\n");
    // 33.3333...% is shown with one decimal
    assert.equal(en[1], "a,33.3%,1%,1");
    assert.equal(en[3], "Grand Total,100%,3%,3");
    const de = toCsv(gridOf(rows, view, "de-DE")).split("\r\n");
    assert.equal(de[1], "a;33,3%;1%;1");
    // a format of the view's choice sets the decimals; an average without show-as keeps all of them
    const third = { rows: ["k"], values: [{ field: "v", agg: "sum", showAs: "percentOfGrandTotal", format: "percent:3" }, { field: "v", agg: "average", format: "number:1" }, { field: "v", agg: "sum", format: "percent100:0" }] };
    const thirds = toCsv(gridOf([{ k: "a", v: 1 }, { k: "a", v: 1.5 }, { k: "b", v: 4 }], third)).split("\r\n");
    assert.equal(thirds[1], "a,38.462%,1.25,3%");
    // other calculations: a difference in the decimals of its number format, a rank whole, negative values rounded away from zero
    const diff = { rows: ["k"], values: [{ field: "v", agg: "sum", showAs: { type: "differenceFromPrevious", axis: "rows" }, format: "number:1" }, { field: "v", agg: "sum", showAs: { type: "percentDifferenceFromPrevious", axis: "rows" } }] };
    const d = toCsv(gridOf([{ k: "a", v: 3 }, { k: "b", v: 1.25 }], diff)).split("\r\n");
    assert.equal(d[2], "b,-1.8,-58.3%");
    // a fraction times 100 keeps 15 significant digits, without binary noise
    assert.equal(toCsv(gridOf([{ k: "a", v: 7 }, { k: "b", v: 93 }], { rows: ["k"], values: [{ field: "v", agg: "sum", showAs: "percentOfGrandTotal" }] })).split("\r\n")[1], "a,7%");
});

test("a date value before year 0 or after 9999 is written in its signed ISO form, guarded in the CSV", () => {
    const r = computePivot(encode([{ D: "-000001-01-11" }, { D: "+010000-02-29" }]), { values: [{ field: "D", agg: "min" }, { field: "D", agg: "max" }] });
    const g = toGrid(r);
    assert.equal(toCsv(g).split(/\r?\n/)[1], "Grand Total,'-000001-01-11,'+010000-02-29");
    assert.deepEqual(JSON.parse(toJson(g)).rows[0].values, ["-000001-01-11", "+010000-02-29"]);
    // years 0 to 9999 as before, a time with the day
    const plain = computePivot(encode([{ D: "0002-01-08T10:30" }]), { values: [{ field: "D", agg: "max" }] });
    assert.equal(toCsv(toGrid(plain)).split(/\r?\n/)[1], "Grand Total,0002-01-08 10:30:00");
});

test("toXlsx gives the same bytes for the same grid at any time of day and on any day (#163)", (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-03-01T08:00:00Z") });
    const first = toXlsx(grid, { sheetName: "Sales" });
    t.mock.timers.setTime(new Date("2026-11-15T17:42:13Z").getTime());
    const later = toXlsx(grid, { sheetName: "Sales" });
    assert.deepEqual(later, first);
    // every entry is dated 1980-01-01 00:00: DOS date 0x21 (year 0 from 1980, month 1, day 1), time 0.
    // The local file headers are read; the central directory repeats their dates
    const view = new DataView(first.buffer, first.byteOffset, first.byteLength);
    const dates = [];
    for (let at = 0; at + 30 <= first.length && view.getUint32(at, true) === 0x04034b50; at += 30 + view.getUint16(at + 26, true) + view.getUint16(at + 28, true) + view.getUint32(at + 18, true)) {
        dates.push([view.getUint16(at + 12, true), view.getUint16(at + 10, true)]);
    }
    assert.equal(dates.length, Object.keys(unzipSync(first)).length);
    assert.ok(dates.every(([date, time]) => date === 0x21 && time === 0));
});
