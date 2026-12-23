// pivotkit-xlsx on workbooks built as Excel writes them (make-xlsx.js): types from cell formats, the
// first visible sheet, the used range of formatted empty cells, and every refusal.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { strFromU8, strToU8, unzipSync } from "fflate";
import { LIMITS, PivotkitError, computePivot, encode, toGrid } from "pivotkit-core";
import { readFile, readerFor, validatePlugin } from "pivotkit-core/import";
import xlsxReader from "pivotkit-xlsx";
import { read, sheets } from "pivotkit-xlsx/reader";
import { TICKET_COLUMNS, makeXlsx, random, ticketRows } from "./make-xlsx.js";
import { MAIN, col, directory, fileOf, makeXlsxWithSheet, rebuild, rejects, zipOf } from "./workbooks.js";
import { createNamespaces } from "../src/namespaces.js";
import { createRows } from "../src/rows.js";
import { readDirectory, unpackStream } from "../src/zip.js";
import { costsAtMost, cpuClock } from "../../../tests/cpu-time.js";

const tickets = (count, extra = {}) =>
    makeXlsx({ sheets: [{ name: "Notes", hidden: true, rows: [["internal"], ["x"]] }, { name: "Tickets", rows: () => ticketRows(count), ...extra }, { name: "Summary", rows: [["Total"], [count]] }] });

/**
 * The most CPU time a read may take, as a multiple of unpacking the same sheet alone (the fastest of
 * three): a ratio of two measurements in one process, so a slow runner and coverage change it little.
 * Measured with Node 26: 3 to 8.
 */
const READ_PER_UNPACK = 25;

/** How long one part takes to unpack alone, in ms of CPU. */
async function unpackTime(bytes, path) {
    const entry = readDirectory(bytes, "book.xlsx", { archiveEntries: 100, unpackedBytes: 1e9 }).find((e) => e.name === path);
    let fastest = Infinity;
    for (let k = 0; k < 3; k++) {
        const cpu = cpuClock();
        await unpackStream(bytes, entry, "book.xlsx", () => {}, () => {});
        fastest = Math.min(fastest, cpu());
    }
    return fastest;
}

test("a ticket export: the first visible sheet below its title block, types from the cell formats", async () => {
    const t = await read(fileOf(tickets(2_000)));
    assert.deepEqual(t.columns, TICKET_COLUMNS);
    assert.equal(t.rowCount, 2_000);
    assert.equal(t.notes[0].message, 'Read sheet "Tickets" of 3 sheets.');
    assert.equal(t.notes[1].message, "2 line(s) above the column names were skipped (a title block).");
    assert.deepEqual(t.types, [
        "number", "string", "date", "date", "string", "number", "string", "string", "string", "number",
        "number", "boolean", "string", "string", "string", "string", "boolean", "string", "string", "date"
    ]);
    assert.equal(col(t, "ID")[0], 27_000);
    assert.equal(col(t, "Number")[0], "INC1000000");
    // a date and time to the second, a date without a time, both wall clock
    assert.match(col(t, "Opened")[0], /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);
    assert.ok(col(t, "Closed").some((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)));
    assert.ok(col(t, "Closed").includes(null));
    // a formula's saved value, never the formula
    assert.equal(typeof col(t, "Cost")[0], "number");
    // postcodes stored as text keep their leading zero
    assert.ok(col(t, "Postcode").includes("01067"));
    assert.ok(col(t, "Location").includes("München"));
    // into the engine as it is
    const data = encode(t);
    const grid = toGrid(computePivot(data, { version: 1, rows: ["Region"], values: [{ field: "Hours", agg: "sum" }] }));
    assert.equal(grid.rows.length > 4, true);
});

test("sheets: names, order and visibility; read one by name or by index", async () => {
    const bytes = tickets(10);
    assert.deepEqual(await sheets(fileOf(bytes)), [
        { name: "Notes", index: 0, visible: false },
        { name: "Tickets", index: 1, visible: true },
        { name: "Summary", index: 2, visible: true }
    ]);
    assert.deepEqual((await read(fileOf(bytes), { sheet: "Summary" })).data, [[10]]);
    assert.deepEqual((await read(fileOf(bytes), { sheet: 0 })).columns, ["internal"]);
    await rejects(read(fileOf(bytes), { sheet: "Missing" }), "NO_SHEET", (e) => e.message === '"book.xlsx": the workbook has no sheet "Missing".');
    await rejects(read(fileOf(bytes), { sheet: 7 }), "NO_SHEET");
});

test("the used range: formatted empty cells to row 900,000 are left out, with a note", async (ctx) => {
    // two formatted columns down to row 900,000 (the benchmark, bench.js, formats all 20)
    const bytes = tickets(500, { usedRangeTo: 900_000, emptyCells: 2 });
    const cpu = cpuClock();
    const t = await read(fileOf(bytes));
    const readMs = cpu();
    assert.equal(t.rowCount, 500);
    const used = t.notes.find((n) => n.code === "USED_RANGE");
    assert.deepEqual(used.params, { usedRow: 900_000, lastRow: 503 });
    assert.equal(used.message, "The sheet's used range reaches row 900,000; values end at row 503, the empty rows below were skipped.");
    assert.ok(!t.notes.some((n) => n.code === "ROWS_EMPTY"), "no empty rows reached the table");
    const unpackMs = await unpackTime(bytes, "xl/worksheets/sheet2.xml");
    ctx.diagnostic(`read ${Math.round(readMs)} ms, unpack ${Math.round(unpackMs)} ms`);
    assert.ok(readMs < READ_PER_UNPACK * unpackMs, `read ${Math.round(readMs)} ms, unpack ${Math.round(unpackMs)} ms`);
});

test("cells with an Excel error are empty, with a note", async () => {
    const bytes = makeXlsx({ sheets: [{ name: "S", rows: [["Name", "Ratio"], ["a", { error: "#DIV/0!" }], ["b", 0.5], ["#N/A", { error: "#N/A" }]] }] });
    const t = await read(fileOf(bytes));
    assert.deepEqual(t.data, [["a", "b", "#N/A"], [null, 0.5, null]]);
    assert.equal(t.notes.find((n) => n.code === "ERROR_CELLS").params.count, 2);
});

test("a number in a text cell that both notations read reads in the locale's: 1,234 and 1.500 are German in a German locale", async () => {
    const bytes = makeXlsx({ sheets: [{ name: "S", rows: [["Name", "Amount"], ["a", "1,234"], ["b", "2,5"]] }] });
    const de = await read(fileOf(bytes), { locale: "de-DE" });
    assert.deepEqual(de.data[1], [1.234, 2.5]);
    assert.equal(de.notes.find((n) => n.code === "DECIMAL_MARK"), undefined);
    const en = await read(fileOf(bytes), { locale: "en-US" });
    assert.deepEqual(en.data[1], [1.234, 2.5]);
    const both = makeXlsx({ sheets: [{ name: "S", rows: [["Name", "Amount"], ["a", "1,234"]] }] });
    assert.deepEqual((await read(fileOf(both), { locale: "de-DE" })).data[1], [1.234]);
    const english = await read(fileOf(both), { locale: "en-US" });
    assert.deepEqual(english.data[1], [1234]);
    assert.equal(english.notes.find((n) => n.code === "DECIMAL_MARK").params.decimal, ".");
    // a point is a German group, as in a comma-separated file of a German locale
    const points = makeXlsx({ sheets: [{ name: "S", rows: [["Name", "Amount"], ["a", "1.500"], ["b", "2.000"]] }] });
    assert.deepEqual((await read(fileOf(points), { locale: "de-DE" })).data[1], [1500, 2000]);
    assert.deepEqual((await read(fileOf(points), { locale: "en-US" })).data[1], [1.5, 2]);
});

test("inline strings, booleans, a sheet name with an ampersand, a name with direction characters", async () => {
    const bytes = makeXlsx({ sheets: [{ name: "R&D", rows: [[{ inline: "Te\u{202E}am" }, "Done"], [{ inline: " A " }, true], ["B", false]] }] });
    const t = await read(fileOf(bytes));
    assert.equal(t.notes[0].params.sheet, "R&D");
    assert.deepEqual(t.columns, ["Team", "Done"]);
    assert.deepEqual(t.data, [["A", "B"], [true, false]]);
});

test("no worker is started (a strict CSP blocks blob: workers)", async () => {
    const before = globalThis.Worker;
    let started = 0;
    globalThis.Worker = class {
        constructor() {
            started++;
            throw new Error("blocked by the Content-Security-Policy");
        }
    };
    try {
        // a sheet of several megabytes: fflate's own unzip would start a worker for it
        const t = await read(fileOf(tickets(5_000)));
        assert.equal(t.rowCount, 5_000);
        assert.equal(started, 0);
    } finally {
        if (before === undefined) delete globalThis.Worker;
        else globalThis.Worker = before;
    }
});

// ---------------------------------------------------------------------------------------------------
// refusals

/** The bytes with the 32-bit value at `at` replaced. */
function patch32(bytes, at, value) {
    const out = bytes.slice();
    new DataView(out.buffer).setUint32(at, value, true);
    return out;
}

test("a ZIP bomb: the unpacked size from the directory is refused before anything is unpacked", async () => {
    // 200 MB of one repeated row compress to a fraction of a megabyte
    const row = strToU8("<row><c><v>1</v></c></row>".repeat(4096));
    const big = new Uint8Array(200 * 1024 * 1024);
    for (let at = 0; at < big.length; at += row.length) big.set(row.subarray(0, Math.min(row.length, big.length - at)), at);
    const bytes = makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], extra: { "xl/media/padding.xml": big } });
    assert.ok(bytes.length < 2_000_000, `${bytes.length} bytes`);
    const cpu = cpuClock();
    // LIMIT_EXCEEDED as for every other limit (#208), with the limit, the values and the file
    await assert.rejects(read(fileOf(bytes), { limits: { unpackedBytes: 100 * 1024 * 1024 } }), (e) => e instanceof PivotkitError && e.code === "LIMIT_EXCEEDED" && e.details.limit === "unpackedBytes" && e.details.max === 100 * 1024 * 1024 && e.details.value > e.details.max && e.details.file === "book.xlsx" && /ZIP bomb/.test(e.message) && /limits\.unpackedBytes/.test(e.message));
    assert.ok(cpu() < 1_000, "refused without unpacking");
    // a forged directory that understates a part: unpacking stops at the stated size
    const small = makeXlsx({ sheets: [{ name: "S", rows: Array.from({ length: 20_000 }, (_, i) => [i]) }] });
    const at = directory(small).get("xl/worksheets/sheet1.xml");
    await rejects(read(fileOf(patch32(small, at + 24, 1000))), "DAMAGED", (e) => /unpacks to more than the 1,000 bytes its directory states/.test(e.message));
});

test("a ZIP directory that does not fit the file is refused, whatever is wrong with it", async () => {
    const bytes = makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 });
    const changed = (change) => {
        const copy = bytes.slice();
        change(new DataView(copy.buffer), [...directory(copy)].find(([name]) => name === "xl/worksheets/sheet1.xml")[1], copy.length - 22);
        return read(fileOf(copy));
    };
    const says = (what) => (e) => e.message.includes(what) || assert.fail(e.message);
    await rejects(changed((v, _, end) => v.setUint32(end + 16, bytes.length, true)), "DAMAGED", says("directory outside the file"));
    await rejects(changed((v, entry) => v.setUint32(entry, 0, true)), "DAMAGED", says("directory entry"));
    await rejects(changed((v, entry) => v.setUint16(entry + 10, 12, true)), "DAMAGED", says("compression method 12"));
    await rejects(changed((v, entry) => v.setUint32(entry + 20, bytes.length, true)), "DAMAGED", says('is cut off (part "xl/worksheets/sheet1.xml")'));
});

test("a relationship to something outside the workbook is none of its parts", async () => {
    const bytes = makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 });
    const at = [...directory(bytes)].find(([name]) => name === "xl/_rels/workbook.xml.rels")[1];
    const view = new DataView(bytes.buffer, bytes.byteOffset);
    const start = view.getUint32(at + 42, true) + 30 + "xl/_rels/workbook.xml.rels".length;
    const rels = new TextDecoder().decode(bytes.subarray(start, start + view.getUint32(at + 20, true)));
    const external = rels.replace(/(<Relationship )([^>]*worksheet")/, '$1TargetMode="External" $2');
    assert.notEqual(external, rels);
    await rejects(read(fileOf(rebuild(bytes, { "xl/_rels/workbook.xml.rels": strToU8(external) }))), "NO_TABLE");
});

test("too many parts in the directory are refused", async () => {
    const bytes = tickets(3);
    await assert.rejects(read(fileOf(bytes), { limits: { archiveEntries: 5 } }), (e) => e instanceof PivotkitError && e.code === "LIMIT_EXCEEDED" && e.details.limit === "archiveEntries" && e.details.value === 9 && e.details.max === 5 && e.details.file === "book.xlsx");
});

test("a document type or entity declaration in an XML part is refused", async () => {
    const entity = '<!DOCTYPE workbook [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;&a;&a;&a;&a;&a;&a;">]>';
    await rejects(read(fileOf(makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], doctype: entity }))), "XML_DECLARATION", (e) => e.details.part === "xl/workbook.xml");
    await rejects(read(fileOf(makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], doctype: '<!doctype workbook SYSTEM "http://example.invalid/x.dtd">' }))), "XML_DECLARATION");
    // in the sheet, which is streamed: the check sees across the pieces
    const withEntity = makeXlsxWithSheet('<?xml version="1.0"?>\n<!ENTITY x SYSTEM "file:///etc/passwd"><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1"><v>1</v></c></row></sheetData></worksheet>');
    await rejects(read(fileOf(withEntity)), "XML_DECLARATION", (e) => e.details.part === "xl/worksheets/sheet1.xml");
});

test("macros: vbaProject.bin, the macro content type and the .xlsm name are refused", async () => {
    const rows = [["A"], [1]];
    await rejects(read(fileOf(makeXlsx({ sheets: [{ name: "S", rows }], macros: true }))), "MACROS", (e) => /vbaProject\.bin/.test(e.message));
    // the macro content type without the macros themselves
    const contentTypeOnly = rebuild(makeXlsx({ sheets: [{ name: "S", rows }], level: 0, macros: true }), { "xl/vbaProject.bin": null });
    await rejects(read(fileOf(contentTypeOnly)), "MACROS", (e) => /\.xlsm/.test(e.message));
    await rejects(read(fileOf(makeXlsx({ sheets: [{ name: "S", rows }] }), "book.xlsm")), "MACROS");
});

test("only the workbook part's own content type makes a macro workbook, not one for .bin files (SheetJS)", async () => {
    const base = makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 });
    const types = new TextDecoder().decode(unzipSync(base)["[Content_Types].xml"]);
    const withTypes = (xml) => fileOf(rebuild(base, { "[Content_Types].xml": strToU8(xml) }));
    const bin = '<Default Extension="bin" ContentType="application/vnd.ms-excel.sheet.binary.macroEnabled.main"/>';
    assert.deepEqual((await read(withTypes(types.replace(/(<Types[^>]*>)/, `$1${bin}`)))).data, [[1]]);
    const main = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml";
    const macro = "application/vnd.ms-excel.sheet.macroEnabled.main+xml";
    assert.ok(types.includes(main));
    await rejects(read(withTypes(types.replace(main, macro))), "MACROS", (e) => /\.xlsm/.test(e.message));
    // named by the type of every .xml part
    await rejects(read(withTypes(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="XML" ContentType="${macro}"/></Types>`)), "MACROS");
});

test("an .xls, a password-protected workbook, a binary .xlsb, an encrypted ZIP: refused with what to do", async () => {
    // the compound file header that .xls and encrypted workbooks share (synthetic, no real content)
    const cfb = (extra = []) => new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, ...new Array(504).fill(0), ...extra]);
    const encryptedName = [..."EncryptedPackage"].flatMap((c) => [c.charCodeAt(0), 0]);
    await rejects(read(fileOf(cfb(), "old.xlsx")), "XLS", (e) => e.message === '"old.xlsx": this is an Excel 97-2003 workbook (.xls); save it as an Excel workbook (.xlsx) or as CSV, then load it.');
    await rejects(read(fileOf(cfb(encryptedName), "secret.xlsx")), "ENCRYPTED", (e) => /password/.test(e.message));
    await rejects(read(fileOf(zipOf({ "xl/workbook.bin": new Uint8Array(10), "[Content_Types].xml": strToU8("<Types/>") }), "b.xlsx")), "XLSB");
    await rejects(read(fileOf(zipOf({ "xl/workbook.xml": strToU8("<workbook/>") }, { flags: 1 }))), "ENCRYPTED");
    await rejects(read(fileOf(zipOf({ "word/document.xml": strToU8("<w/>") }))), "WRONG_TYPE", (e) => /no xl\/workbook\.xml/.test(e.message));
});

test("a truncated file and a file with the wrong extension", async () => {
    const bytes = tickets(200);
    await rejects(read(fileOf(bytes.subarray(0, Math.floor(bytes.length / 2)))), "DAMAGED", (e) => /damaged or cut off/.test(e.message));
    const csv = readFileSync(new URL("../../pivotkit-core/test/import-fixtures/usgs-earthquakes.csv", import.meta.url));
    await rejects(readFile(fileOf(csv, "quakes.xlsx"), { plugins: [xlsxReader] }), "WRONG_TYPE", (e) => e.message === '"quakes.xlsx": this is no Excel workbook (.xlsx); check the file, or load a CSV file with the CSV reader.');
    // and the other way round: a workbook named .csv is refused by the CSV reader
    await rejects(readFile(fileOf(bytes, "book.csv"), { plugins: [xlsxReader] }), "WRONG_TYPE", (e) => /Excel workbook/.test(e.message));
});

test("limits: the file size before reading; rows of the table", async () => {
    let read = false;
    const big = new (class extends Blob {
        get size() {
            return 2_000_000;
        }
        async arrayBuffer() {
            read = true;
            return new ArrayBuffer(0);
        }
    })([]);
    await assert.rejects(readFile(Object.assign(big, { name: "big.xlsx" }), { plugins: [xlsxReader], limits: { fileBytes: 1_000_000 } }), (e) => e.details.limit === "fileBytes");
    assert.equal(read, false);
    await assert.rejects(readFile(fileOf(tickets(50)), { plugins: [xlsxReader], limits: { rows: 40 } }), (e) => e.code === "LIMIT_EXCEEDED" && e.details.limit === "rows" && e.details.file === "book.xlsx");
});

test("the plugin: contract v1, chosen for .xlsx, its reader loaded on first use only", async () => {
    assert.equal(validatePlugin(xlsxReader).name, "xlsx");
    assert.equal(readerFor({ name: "Report.XLSX" }, [xlsxReader]), xlsxReader);
    assert.equal(readerFor({ name: "x", type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }, [xlsxReader]), xlsxReader);
    const index = readFileSync(new URL("../src/index.js", import.meta.url), "utf8");
    assert.ok(!/^import\s/m.test(index), "the descriptor imports nothing up front");
    const t = await readFile(fileOf(tickets(5)), { plugins: [xlsxReader] });
    assert.equal(t.rowCount, 5);
});

test("abort and progress", async () => {
    const controller = new AbortController();
    const phases = [];
    await read(fileOf(tickets(3_000)), { onProgress: (p) => phases.push(p.phase) });
    assert.deepEqual([...new Set(phases)], ["read", "unpack", "parse"]);
    controller.abort();
    await assert.rejects(read(fileOf(tickets(10)), { signal: controller.signal }), (e) => e.name === "AbortError");
    const late = new AbortController();
    await assert.rejects(read(fileOf(tickets(3_000)), { signal: late.signal, onProgress: (p) => p.phase === "unpack" && late.abort() }), (e) => e.name === "AbortError");
});

test("a click on Cancel arrives during a read: a timer aborts it, and others run meanwhile", async () => {
    const file = fileOf(tickets(40_000));
    const controller = new AbortController();
    let ticks = 0;
    const ticking = setInterval(() => ++ticks === 3 && controller.abort(), 20);
    try {
        await assert.rejects(read(file, { signal: controller.signal }), (e) => e.name === "AbortError");
    } finally {
        clearInterval(ticking);
    }
    assert.equal(ticks, 3);
});

test("no step of a read holds the page for long, also where a small file unpacks to much", async (ctx) => {
    const rows = `<row>${'<c t="s"><v>0</v></c>'.repeat(20)}</row>`.repeat(100_000);
    const file = fileOf(rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"]] }], level: 0 }), {
        "xl/worksheets/sheet1.xml": strToU8(`<worksheet xmlns="${MAIN}"><sheetData>${rows}</sheetData></worksheet>`),
        "xl/sharedStrings.xml": strToU8(`<sst xmlns="${MAIN}"><si><t>a</t></si></sst>`)
    }));
    const turns = [];
    let last = performance.now();
    const ticking = setInterval(() => turns.push(-last + (last = performance.now())), 1);
    const started = performance.now();
    const { rowCount } = await read(file, { onProgress: ({ phase }) => phase === "parse" && clearInterval(ticking) });
    clearInterval(ticking);
    ctx.diagnostic(`${turns.length} turns, the longest wait ${Math.round(Math.max(...turns))} ms of ${Math.round(performance.now() - started)} ms`);
    assert.equal(rowCount, 99_999);
    assert.ok(turns.length >= 3, `${turns.length} turns`);
});

// findings of the security review of the readers

test("a small sheet with a value far out (row 300,000, column XFD) is refused before its rows are filled up", async () => {
    const sheet = (rows) => makeXlsxWithSheet(`<?xml version="1.0"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows}</sheetData></worksheet>`);
    const wide = sheet('<row r="1"><c r="XFD1"><v>1</v></c></row><row r="300000"><c r="A300000"><v>1</v></c></row>');
    assert.ok(wide.length < 10_000, `${wide.length} bytes`);
    const cpu = cpuClock();
    await assert.rejects(read(fileOf(wide)), (e) => e.code === "LIMIT_EXCEEDED" && e.details.limit === "columns" && e.details.file === "book.xlsx");
    await assert.rejects(read(fileOf(sheet('<row r="1"><c r="A1"><v>1</v></c></row><row r="999999999"><c r="A999999999"><v>1</v></c></row>'))), (e) => e.details.limit === "rows");
    await assert.rejects(read(fileOf(sheet('<row r="1"><c r="ALL1"><v>1</v></c></row><row r="200000"><c r="A200000"><v>1</v></c></row>'))), (e) => e.details.limit === "importCells");
    assert.ok(cpu() < 2_000, "refused at once");
});

test("a sheet name with a raw \">\" in its quoted value (legal XML; Excel writes &gt;) names the sheet whole", async () => {
    const base = makeXlsx({ sheets: [{ name: "AxB", rows: [["H"], [1]] }], level: 0 });
    for (const quoted of ['name="A>B"', "name='A>B'"]) {
        const workbook = new TextDecoder().decode(unzipSync(base)["xl/workbook.xml"]).replace('name="AxB"', quoted);
        assert.ok(workbook.includes(quoted));
        const bytes = rebuild(base, { "xl/workbook.xml": strToU8(workbook) });
        assert.deepEqual(await sheets(fileOf(bytes)), [{ name: "A>B", index: 0, visible: true }], quoted);
        assert.deepEqual((await read(fileOf(bytes))).data, [[1]], quoted);
    }
});

test("a list of sheets with <sheet repeated and never closed is refused at once", async () => {
    // and no ">" after them; then with a quote that never closes in each
    for (const open of ["<sheet", '<sheet name="a', "<sheet name='a"]) {
        const workbook = `<?xml version="1.0"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${open.repeat(40_000)}`;
        const bytes = rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"]] }], level: 0 }), { "xl/workbook.xml": strToU8(workbook) });
        const cpu = cpuClock();
        await rejects(read(fileOf(bytes)), "DAMAGED", (e) => /"<" in a tag/.test(e.message));
        assert.ok(cpu() < 2_000, `${open}: ${Math.round(cpu())} ms of CPU`);
    }
});

test("a row that never ends and names one column again and again is refused at its second cell", async () => {
    const open = `<?xml version="1.0"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1">`;
    // short cells and no </row>
    const cell = strToU8('<c r="A1" t="inlineStr"><is><t>aaaaaaaaaaaaaaaa</t></is></c>');
    const body = new Uint8Array(65 * 1024 * 1024);
    for (let at = 0; at < body.length; at += cell.length) body.set(cell.subarray(0, Math.min(cell.length, body.length - at)), at);
    // other texts in the first cells, so the sheet is not refused for how well it compresses
    const rnd = random(1);
    for (let at = 0; at < 100_000 * cell.length; at += cell.length) {
        for (let i = 0; i < 16; i++) body[at + cell.indexOf(0x61) + i] = 0x61 + Math.floor(rnd() * 26);
    }
    const xml = new Uint8Array(open.length + body.length);
    xml.set(strToU8(open));
    xml.set(body, open.length);
    const bytes = rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"]] }], level: 0 }), { "xl/worksheets/sheet1.xml": xml });
    const cpu = cpuClock();
    await rejects(read(fileOf(bytes)), "DAMAGED", (e) => /the cell A1 after A1/.test(e.message));
    assert.ok(cpu() < 1_000, `${Math.round(cpu())} ms of CPU`);
});

test("an XML part in UTF-16 is refused", async () => {
    const utf16 = (text) => {
        const out = new Uint8Array(2 + text.length * 2);
        out.set([0xff, 0xfe]);
        for (let i = 0; i < text.length; i++) out[2 + i * 2] = text.charCodeAt(i);
        return out;
    };
    const bytes = rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"]] }], level: 0 }), {
        "xl/sharedStrings.xml": utf16('<?xml version="1.0" encoding="UTF-16"?><!DOCTYPE sst [<!ENTITY a "b">]><sst/>')
    });
    await rejects(read(fileOf(bytes)), "XML_DECLARATION", (e) => /not UTF-8/.test(e.message));
});

test("the list of sheets has their names cleaned and cut as column names are, and a sheet is found by either name", async () => {
    const long = "y".repeat(500);
    const file = fileOf(makeXlsx({ sheets: [{ name: "Q\u{202E}4\ndata ", rows: [["A"], [1]] }, { name: long, rows: [["B"], [2]] }] }));
    assert.deepEqual((await sheets(file)).map((s) => s.name), ["Q4 data", long.slice(0, LIMITS.name)]);
    assert.deepEqual((await sheets(file, { limits: { name: 20 } })).map((s) => s.name), ["Q4 data", long.slice(0, 20)]);
    for (const [sheet, column] of [["Q4 data", "A"], ["Q\u{202E}4\ndata ", "A"], [long, "B"], [long.slice(0, LIMITS.name), "B"]]) {
        assert.deepEqual((await read(file, { sheet })).columns, [column]);
    }
    // names that look the same are told apart
    const alike = fileOf(makeXlsx({ sheets: ["Q4", "Q4\u200b", "Q\u200b4"].map((name, i) => ({ name, rows: [["ABC"[i]], [1]] })) }));
    assert.deepEqual((await sheets(alike)).map((s) => s.name), ["Q4", "Q4 (2)", "Q4 (3)"]);
    for (const [sheet, column] of [["Q4", "A"], ["Q4 (2)", "B"], ["Q\u200b4", "C"]]) assert.deepEqual((await read(alike, { sheet })).columns, [column]);
});

test("a workbook lists at most 10,000 sheets; one with more is refused, none is left out in silence", async () => {
    const base = makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 });
    const parts = unzipSync(base);
    const workbook = new TextDecoder().decode(parts["xl/workbook.xml"]);
    const [sheet] = /<sheet [^>]*>/.exec(workbook);
    const listing = (count) => fileOf(rebuild(base, { "xl/workbook.xml": strToU8(workbook.replace(sheet, sheet.repeat(count))) }));
    // all of one name: each gets its number at once
    const cpu = cpuClock();
    const list = await sheets(listing(10_000));
    assert.deepEqual([list.length, new Set(list.map((s) => s.name)).size, list.at(-1).name], [10_000, 10_000, "S (10000)"]);
    assert.ok(cpu() < 500, `${Math.round(cpu())} ms of CPU`);
    for (const work of [sheets, read]) await rejects(work(listing(10_001)), "DAMAGED", (e) => /more than 10,000 sheets/.test(e.message));
});

test("a part is found in any letter case; styles the workbook names but does not hold are refused", async () => {
    const day = makeXlsx({ sheets: [{ name: "S", rows: [["Day"], [{ date: new Date(Date.UTC(2024, 1, 29)) }]] }], level: 0 });
    const parts = unzipSync(day);
    const without = (left) => Object.fromEntries(Object.entries(parts).filter(([name]) => name !== left));
    for (const [name, other] of [["xl/styles.xml", "xl/Styles.XML"], ["xl/workbook.xml", "XL/Workbook.xml"], ["xl/worksheets/sheet1.xml", "xl/worksheets/Sheet1.xml"], ["xl/_rels/workbook.xml.rels", "xl/_rels/Workbook.xml.rels"], ["[Content_Types].xml", "[content_types].xml"]]) {
        assert.deepEqual((await read(fileOf(zipOf({ ...without(name), [other]: parts[name] })))).data, [["2024-02-29"]], other);
    }
    await rejects(read(fileOf(zipOf(without("xl/styles.xml")))), "DAMAGED", (e) => e.details.part === "xl/styles.xml" && /is missing/.test(e.message));
    // a workbook that names no styles has no dates by format
    const plain = relationships(relationship("rId1", `${DOCUMENT}/worksheet`, "worksheets/sheet1.xml"));
    const [[number]] = (await read(fileOf(zipOf({ ...without("xl/styles.xml"), "xl/_rels/workbook.xml.rels": plain, "xl/worksheets/sheet1.xml": strToU8(`<worksheet xmlns="${MAIN}"><sheetData><row r="1"><c r="A1" t="str"><v>n</v></c></row><row r="2"><c r="A2"><v>45351</v></c></row></sheetData></worksheet>`) })))).data;
    assert.equal(number, 45351);
});

/** A workbook of two sheets with shared strings and formats, as a list of its parts. */
const twoSheets = () => {
    const parts = unzipSync(makeXlsx({ sheets: [{ name: "One", rows: [["n"], ["a"]] }, { name: "Two", rows: [["m"], ["b"]] }] }));
    return Object.entries({ ...parts, "docProps/app.xml": strToU8("<a/>") });
};
const otherCase = (name) => name.replace(/[a-z]/g, (letter) => letter.toUpperCase());

test("a part that is read and is in the file twice, in any case, is refused: programs differ in which one they read", async () => {
    const parts = twoSheets();
    const ofWorkbook = ["[Content_Types].xml", "xl/workbook.xml", "xl/_rels/workbook.xml.rels"];
    for (const path of [...ofWorkbook, "xl/sharedStrings.xml", "xl/styles.xml", "xl/worksheets/sheet1.xml"]) {
        const [, content] = parts.find(([name]) => name === path);
        const others = parts.filter(([name]) => name !== path);
        const read1 = [path, content];
        for (const twice of [[path, strToU8("<a/>")], [otherCase(path), strToU8("<a/>")], [path, content]]) {
            for (const [where, all] of [["the part first", [read1, ...others, twice]], ["the part last", [twice, ...others, read1]], ["side by side", [...others, twice, read1]]]) {
                const file = fileOf(zipOf(all));
                const isIt = (e) => e.details.part.toLowerCase() === path.toLowerCase() && e.message.includes(`the part "${e.details.part}" twice`);
                await rejects(read(file), "DAMAGED", isIt);
                // the list of sheets needs no sheet, no texts and no formats
                if (ofWorkbook.includes(path)) await rejects(sheets(file), "DAMAGED", isIt);
                else assert.deepEqual((await sheets(file)).map((s) => s.name), ["One", "Two"], `${path}, ${where}`);
            }
        }
    }
});

test("a part that is not read may be in the file twice, a sheet until it is chosen", async () => {
    const parts = twoSheets();
    for (const path of ["docProps/app.xml", "xl/worksheets/sheet2.xml", "xl/media/image1.png"]) {
        for (const name of [path, otherCase(path)]) {
            for (const all of [[...parts, [path, strToU8("x")], [name, strToU8("y")]], [[path, strToU8("x")], [name, strToU8("y")], ...parts]]) {
                const file = fileOf(zipOf(all));
                assert.deepEqual((await sheets(file)).map((s) => s.name), ["One", "Two"], name);
                assert.deepEqual((await read(file)).data, [["a"]], name);
                const second = read(file, { sheet: "Two" });
                if (path.includes("sheet2")) await rejects(second, "DAMAGED", (e) => /sheet2.xml" twice/i.test(e.message));
                else assert.deepEqual((await second).data, [["b"]], name);
            }
        }
    }
});

test("as many parts of one name as a file may hold are read or refused at once", async () => {
    const parts = twoSheets();
    const free = LIMITS.archiveEntries - parts.length;
    const long = "n".repeat(990);
    /** `i` as the case of the last 14 letters: as many names that are one in any case */
    const cased = (i) => long.slice(14) + Array.from({ length: 14 }, (_, bit) => ((i >> bit) & 1 ? "N" : "n")).join("");
    const named = (name) => Array.from({ length: free }, (_, i) => [name(i), strToU8("")]);
    const sheet = "xl/worksheets/sheet1.xml";
    for (const [what, more, refused] of [
        ["one unread name", named(() => long), false],
        ["one unread name in every case", named(cased), false],
        ["pairs of unread names", named((i) => `${long}${i >> 1}`), false],
        ["the name of the sheet", named(() => sheet), true],
        ["the name of the sheet in every case", named((i) => sheet.replace(/[a-z]/g, (letter, at) => ((i >> at % 14) & 1 ? letter.toUpperCase() : letter))), true]
    ]) {
        for (const all of [[...parts, ...more], [...more, ...parts]]) {
            const file = fileOf(zipOf(all, { level: 0 }));
            const cpu = cpuClock();
            const run = read(file);
            if (refused) await rejects(run, "DAMAGED", (e) => /twice/.test(e.message));
            else assert.deepEqual((await run).data, [["a"]], what);
            const used = Math.round(cpu());
            assert.ok(used < 1_500, `${what}: ${used} ms of CPU`);
        }
    }
});

test("a relationship that is not read may have a target of any length", async () => {
    const base = makeXlsx({ sheets: [{ name: "S", rows: [["n"], [1]] }], level: 0 });
    const path = "xl/_rels/workbook.xml.rels";
    const link = (type, mode = "") => `<Relationship Id="x" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="https://example.com/?q=${"y".repeat(5_000)}"${mode}/></Relationships>`;
    const withLink = (xml) => read(fileOf(rebuild(base, { [path]: strToU8(strFromU8(unzipSync(base)[path]).replace("</Relationships>", xml)) })));
    for (const xml of [link("hyperlink", ' TargetMode="External"'), link("customXml"), link("worksheet", ' TargetMode="External"')]) assert.deepEqual((await withLink(xml)).data, [[1]]);
    await rejects(withLink(link("worksheet")), "DAMAGED", (e) => e.details.part === path && e.message.includes('an attribute "Target" of more than 1,000 characters'));
});

test("a shared string, a format and a cell's style are named by decimal digits only", async () => {
    const styled = (styles, cell = '<c r="A2" s="1"><v>45351</v></c>') => read(fileOf(rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 }), {
        "xl/styles.xml": strToU8(`<styleSheet xmlns="${MAIN}"><numFmts>${styles[0]}</numFmts><cellXfs><xf numFmtId="0"/>${styles[1]}</cellXfs></styleSheet>`),
        "xl/worksheets/sheet1.xml": strToU8(`<worksheet xmlns="${MAIN}"><sheetData><row r="1"><c r="A1" t="str"><v>n</v></c></row><row r="2">${cell}</row></sheetData></worksheet>`)
    })));
    const formats = ['<numFmt numFmtId="164" formatCode="yyyy-mm-dd"/>', '<xf numFmtId="164"/>'];
    assert.deepEqual((await styled(formats)).data, [["2024-02-29"]]);
    for (const written of ["0x1", "1e0", "+1", "1.0", "-1"]) {
        await rejects(styled(formats, `<c r="A2" s="${written}"><v>45351</v></c>`), "DAMAGED");
        await rejects(read(sharing("<si><t>a</t></si><si><t>b</t></si>", 1, () => written)), "DAMAGED");
        await rejects(styled([formats[0], `<xf numFmtId="${written}"/>`]), "DAMAGED", (e) => e.details.part === "xl/styles.xml");
        await rejects(styled([`<numFmt numFmtId="${written}" formatCode="0"/>`, formats[1]]), "DAMAGED", (e) => e.details.part === "xl/styles.xml");
    }
});

test("a sheet or the date system for some versions of Excel only is refused", async () => {
    const base = makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 });
    const workbook = new TextDecoder().decode(unzipSync(base)["xl/workbook.xml"]);
    const some = (xml) => `<mc:AlternateContent xmlns:mc="urn:mc"><mc:Choice Requires="y">${xml}</mc:Choice></mc:AlternateContent>`;
    const [sheet] = /<sheet [^>]*>/.exec(workbook);
    const [list] = /<sheets>.*<\/sheets>/s.exec(workbook);
    const changed = (from, to) => fileOf(rebuild(base, { "xl/workbook.xml": strToU8(workbook.replace(from, to)) }));
    for (const file of [changed(sheet, `${sheet}${some(sheet)}`), changed(list, `${some(list)}${list}`), changed(list, `${some('<workbookPr date1904="1"/>')}${list}`)]) {
        await rejects(sheets(file), "DAMAGED", (e) => e.details.part === "xl/workbook.xml" && /for some versions of Excel only/.test(e.message));
    }
    // Excel itself writes the path of the file this way
    assert.equal((await sheets(changed(list, `${some("<absPath/>")}${list}`))).length, 1);
});

test("a sheet name from the file is cleaned in notes and messages", async () => {
    const t = await read(fileOf(makeXlsx({ sheets: [{ name: "Q\u{202E}4 data", rows: [["A"], [1]] }] })));
    assert.equal(t.notes[0].params.sheet, "Q4 data");
    assert.equal(t.notes[0].message, 'Read sheet "Q4 data".');
});

// a workbook a few dozen kilobytes large whose XML is padded with whitespace: it unpacks to tens of
// megabytes and passes every default limit
test("a sheet padded with whitespace is read in linear time and memory, with its values", async (ctx) => {
    const MiB = 1024 * 1024;
    const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
    const pad = (n) => " ".repeat(n);
    const sheetXml =
        `<?xml version="1.0"?>\n<worksheet ${NS}>${pad(26 * MiB)}<dimension ref="A1:B3"/><sheetData>` +
        '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="inlineStr"><is><t>n</t></is></c></row>' +
        `<row r="2"><c r="A2" t="s"><v>1</v></c>${pad(4 * MiB)}<c r="B2"${pad(200 * 1024)}><v>1</v></c></row>` +
        '<row r="3"><c r="A3" t="inlineStr"><is><t xml:space="preserve">  y </t></is></c><c r="B3"><v>2</v></c></row>' +
        `</sheetData>${pad(16 * MiB)}<mergeCells count="1"><mergeCell ref="A1:B1"/></mergeCells></worksheet>`;
    const sst = `<?xml version="1.0"?>\n<sst ${NS} count="2" uniqueCount="2"><si><t>name</t></si>${pad(4 * MiB)}<si><t>x</t></si></sst>`;
    const bytes = rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"]] }], level: 0 }), { "xl/worksheets/sheet1.xml": strToU8(sheetXml), "xl/sharedStrings.xml": strToU8(sst) });
    assert.ok(bytes.length < 200_000, `${bytes.length} bytes`);
    const rss = process.memoryUsage().rss;
    let peak = rss;
    const timer = setInterval(() => (peak = Math.max(peak, process.memoryUsage().rss)), 2);
    const cpu = cpuClock();
    try {
        const t = await read(fileOf(bytes), { onProgress: () => (peak = Math.max(peak, process.memoryUsage().rss)) });
        assert.deepEqual(t.columns, ["name", "n"]);
        assert.deepEqual(col(t, "name"), ["x", "y"]);
        assert.deepEqual(col(t, "n"), [1, 2]);
    } finally {
        clearInterval(timer);
    }
    const ms = cpu();
    peak = Math.max(peak, process.memoryUsage().rss);
    // 50 MiB unpacked: the reader never holds the padding as one text
    const unpackMs = (await unpackTime(bytes, "xl/worksheets/sheet1.xml")) + (await unpackTime(bytes, "xl/sharedStrings.xml"));
    ctx.diagnostic(`read ${Math.round(ms)} ms, unpack ${Math.round(unpackMs)} ms`);
    assert.ok(ms < READ_PER_UNPACK * unpackMs, `read ${Math.round(ms)} ms, unpack ${Math.round(unpackMs)} ms`);
    assert.ok(peak - rss < 300 * MiB, `${Math.round((peak - rss) / MiB)} MiB more resident memory`);
});

test("a text of more than 1 MiB or a tag of more than 256 KiB in a sheet is refused at once, however it is padded", async () => {
    const MiB = 1024 * 1024;
    const sheet = (body) => makeXlsxWithSheet(`<?xml version="1.0"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1">${body}</row></sheetData></worksheet>`);
    const cpu = cpuClock();
    // an Excel cell holds at most 32,767 characters
    await rejects(read(fileOf(sheet(`<c r="A1" t="inlineStr"><is><t>${"a".repeat(2 * MiB)}</t></is></c>`))), "DAMAGED", (e) => /1 MiB/.test(e.message));
    // a quoted attribute value of ">" is one tag to an XML parser
    await rejects(read(fileOf(sheet(`<c r="A1" x="${">".repeat(2 * MiB)}"><v>1</v></c>`))), "DAMAGED", (e) => /256 KiB/.test(e.message));
    await rejects(read(fileOf(sheet(`<c r="A1"><v>1</v></c><!--${"->".repeat(MiB)}-->`))), "DAMAGED", (e) => /1 MiB/.test(e.message));
    assert.ok(cpu() < 5_000, `${Math.round(cpu())} ms of CPU`);
});

test("cell and row positions are read however the attribute is quoted or spaced, in linear time", async () => {
    const sheet = (rows) => makeXlsxWithSheet(`<?xml version="1.0"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows}</sheetData></worksheet>`);
    const far = [
        "<row r='3000000'><c r='A3000000'><v>1</v></c></row>",
        '<row r = "3000000"><c\nr="A3000000"><v>1</v></c></row>',
        "<row\tr='3000000'><c\tr = 'A3000000' s=\"1\"><v>1</v></c></row>"
    ];
    for (const row of far) {
        await assert.rejects(read(fileOf(sheet(`<row r="1"><c r="A1"><v>1</v></c></row>${row}`))), (e) => e.code === "LIMIT_EXCEEDED" && e.details.limit === "rows", row);
    }
    await assert.rejects(read(fileOf(sheet("<row r='1'><c r='XFD1'><v>1</v></c></row>"))), (e) => e.code === "LIMIT_EXCEEDED" && e.details.limit === "columns");
    // a quoted value holding ' r="' is no position
    const t = await read(fileOf(sheet(`<row r="1"><c r="A1" t="inlineStr"><is><t>n</t></is></c></row><row r="2"><c x=' r="A3000000"' r="A2"><v>7</v></c></row>`)));
    assert.deepEqual(col(t, "n"), [7]);
    // a row of half a megabyte of "<c " without a ">": the filter scans each tag once (it was
    // quadratic) and refuses the "<" in a tag the parser would read as one long tag
    const cpu = cpuClock();
    await rejects(read(fileOf(sheet(`<row r="1"><c r="A1"><v>1</v></c></row><row r="2">${"<c ".repeat(170_000)}</c></row>`))), "DAMAGED", (e) => /"<" in a tag/.test(e.message));
    assert.ok(cpu() < 3_000, `${Math.round(cpu())} ms of CPU`);
});

test("rows inside a comment or CDATA section between rows are not read", async () => {
    const book = makeXlsxWithSheet(
        '<?xml version="1.0"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
            '<row r="1"><c r="A1" t="inlineStr"><is><t>n</t></is></c></row><row r="2"><c r="A2"><v>1</v></c></row>' +
            '<!-- <row r="3"><c r="A3"><v>9</v></c></row><row r="4"><c r="A4"><v>5</v></c></row> -->' +
            '<![CDATA[ <row r="5"><c r="A5"><v>6</v></c></row> ]]><?pi <row r="6"><c r="A6"><v>8</v></c></row> ?>' +
            '<row r="7"><c r="A7"><v>2</v></c></row></sheetData></worksheet>'
    );
    const t = await read(fileOf(book));
    assert.deepEqual(col(t, "n").filter((v) => v !== null), [1, 2]);
});

// a row holds a comment, CDATA section or processing instruction with "</row>" in it: it does not end
// at that "</row>" (#238)
test("a </row> inside a comment, CDATA section or processing instruction in a row does not end the row", async () => {
    const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
    const head = '<row r="1"><c r="A1" t="inlineStr"><is><t>n</t></is></c><c r="B1" t="inlineStr"><is><t>m</t></is></c></row>';
    const hidden = '</row><row r="3"><c r="A3"><v>9</v></c><c r="B3"><v>9</v></c></row>';
    for (const markup of [`<![CDATA[ ${hidden} ]]>`, `<!-- ${hidden} -->`, `<?pi ${hidden} ?>`]) {
        const book = makeXlsxWithSheet(`<?xml version="1.0"?>\n<worksheet ${NS}><sheetData>${head}<row r="2"><c r="A2"><v>1</v></c>${markup}<c r="B2"><v>2</v></c></row><row r="4"><c r="A4"><v>3</v></c><c r="B4"><v>4</v></c></row></sheetData></worksheet>`);
        const t = await read(fileOf(book));
        assert.deepEqual(col(t, "n"), [1, 3], markup.slice(0, 4));
        assert.deepEqual(col(t, "m"), [2, 4], markup.slice(0, 4));
    }
    // a row with many sections in it ends in linear time
    const many = `<row r="1"><c r="A1"><v>1</v></c></row><row r="2"><c r="A2"><v>2</v></c>${"<!----><?a?>".repeat(150_000)}</row>`;
    const cpu = cpuClock();
    const t = await read(fileOf(makeXlsxWithSheet(`<?xml version="1.0"?>\n<worksheet ${NS}><sheetData>${many}</sheetData></worksheet>`)));
    assert.deepEqual(t.columns, ["1"]);
    assert.ok(cpu() < 3_000, `${Math.round(cpu())} ms of CPU`);
});

// 100 MiB of one-letter shared strings fit in a workbook of 257 KB: only those a cell names are
// worth keeping (#237)
test("shared strings: only those up to the highest one a cell names are kept, and they count against importCells", async () => {
    const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
    const strings = (n) => strToU8(`<?xml version="1.0"?>\n<sst ${NS}>${"<si><t>a</t></si>".repeat(n - 2)}<si><t>name</t></si><si><t>x</t></si></sst>`);
    const book = (sheetXml, sst) => rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"]] }], level: 0 }), { "xl/worksheets/sheet1.xml": strToU8(sheetXml), "xl/sharedStrings.xml": sst });
    const sheetNaming = (a, b) => `<?xml version="1.0"?>\n<worksheet ${NS}><sheetData><row r="1"><c r="A1" t="s"><v>${a}</v></c></row><row r="2"><c r="A2" t="s"><v>${b}</v></c></row></sheetData></worksheet>`;
    const limits = { importCells: 1_000, columns: 10 }; // 11,000 cells with the rows of a title block
    // a sheet of two cells naming the first two of 50,000 strings: read under the low limit
    const near = book(sheetNaming(0, 1), strings(50_000));
    const t = await read(fileOf(near), { limits });
    assert.deepEqual(t.columns, ["a"]);
    assert.deepEqual(col(t, "a"), ["a"]);
    // a cell naming the last one: all 50,000 are needed, more than the limit
    await assert.rejects(read(fileOf(book(sheetNaming(49_998, 49_999), strings(50_000))), { limits }), (e) => e.code === "LIMIT_EXCEEDED" && e.details.limit === "importCells" && e.details.max === 11_000 && /shared strings and formats/.test(e.message));
    // under the default limits the strings the cells name are read as before
    const all = await read(fileOf(book(sheetNaming(49_998, 49_999), strings(50_000))));
    assert.deepEqual(col(all, "name"), ["x"]);
    // a sheet without shared strings keeps none of them
    const inline = await read(fileOf(book(`<?xml version="1.0"?>\n<worksheet ${NS}><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>v</t></is></c></row><row r="2"><c r="A2"><v>5</v></c></row></sheetData></worksheet>`, strings(50_000))), { limits });
    assert.deepEqual(col(inline, "v"), [5]);
});

test("styles: cell and number formats count against importCells, together with the shared strings", async () => {
    const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
    const styles = (n) => strToU8(`<?xml version="1.0"?>\n<styleSheet ${NS}><numFmts><numFmt numFmtId="164" formatCode="0.0"/></numFmts><cellXfs>${'<xf numFmtId="0"/>'.repeat(n)}</cellXfs></styleSheet>`);
    const book = (n) => rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 }), { "xl/styles.xml": styles(n) });
    const limits = { importCells: 1_000, columns: 10 };
    // the sheet's one shared string ("A") and the one number format count too: 11,000 in all
    assert.equal((await read(fileOf(book(10_998)), { limits })).rowCount, 1);
    await assert.rejects(read(fileOf(book(10_999)), { limits }), (e) => e.code === "LIMIT_EXCEEDED" && e.details.limit === "importCells" && e.details.value === 11_001 && /shared strings and formats/.test(e.message));
});

// review findings of #314: a namespace prefix, markup in the shared strings, a value written otherwise
test("shared strings with a prefix count, markup in them does not, and a number is read however it is written", async () => {
    const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
    const XNS = 'xmlns:x="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
    const book = (sheetXml, sst) => rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"]] }], level: 0 }), { "xl/worksheets/sheet1.xml": strToU8(sheetXml), "xl/sharedStrings.xml": strToU8(sst) });
    const sheetOf = (a, b) => `<?xml version="1.0"?>\n<worksheet ${NS}><sheetData><row r="1"><c r="A1" t="s">${a}</c></row><row r="2"><c r="A2" t="s">${b}</c></row></sheetData></worksheet>`;
    const limits = { importCells: 1_000, columns: 10 };
    // 50,000 string items with a prefix, a cell naming the last: counted as without one
    const prefixed = `<x:sst ${XNS}>${"<x:si><x:t>a</x:t></x:si>".repeat(49_998)}<x:si><x:t>name</x:t></x:si><x:si><x:t>x</x:t></x:si></x:sst>`;
    await assert.rejects(read(fileOf(book(sheetOf("<v>49998</v>", "<v>49999</v>"), prefixed)), { limits }), (e) => e.code === "LIMIT_EXCEEDED" && e.details.limit === "importCells");
    assert.deepEqual(col(await read(fileOf(book(sheetOf("<v>49998</v>", "<v>49999</v>"), prefixed))), "name"), ["x"]);
    // a sheet with a prefix too
    const both = rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"]] }], level: 0 }), {
        "xl/worksheets/sheet1.xml": strToU8(`<x:worksheet ${XNS}><x:sheetData><x:row r="1"><x:c r="A1" t="s"><x:v>0</x:v></x:c></x:row><x:row r="2"><x:c r="A2" t="s"><x:v>1</x:v></x:c></x:row></x:sheetData></x:worksheet>`),
        "xl/sharedStrings.xml": strToU8(`<x:sst ${XNS}><x:si><x:t>n</x:t></x:si><x:si><x:t>v</x:t></x:si></x:sst>`)
    });
    assert.deepEqual(col(await read(fileOf(both)), "n"), ["v"]);
    // "<si>" in a CDATA section is text: the strings the cells name are all there
    const cdata = `<sst ${NS}><si><t><![CDATA[<si>]]></t></si><si><t>second</t></si><si><t>third</t></si></sst>`;
    assert.deepEqual(col(await read(fileOf(book(sheetOf("<v>1</v>", "<v>2</v>"), cdata))), "second"), ["third"]);
    // <v > is a value; so is a CDATA section in one
    const two = `<sst ${NS}><si><t>n</t></si><si><t>v</t></si></sst>`;
    assert.deepEqual(col(await read(fileOf(book(sheetOf("<v>0</v>", "<v >1</v>"), two))), "n"), ["v"]);
    assert.deepEqual(col(await read(fileOf(book(sheetOf("<v>0</v>", "<v><![CDATA[1]]></v>"), two))), "n"), ["v"]);
    assert.deepEqual(col(await read(fileOf(book(sheetOf("<v>&#48;</v>", "<v> 1 </v>"), two))), "n"), ["v"]);
    // strings cut after the one a cell names end with the root's own end tag, prefix and all
    const pfxRoot = `<x:sst ${XNS}><x:si><x:t>hello</x:t></x:si><x:si><x:t>w</x:t></x:si><x:si><x:t>z</x:t></x:si></x:sst>`;
    const named = book(`<?xml version="1.0"?>\n<worksheet ${NS}><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c></row><row r="2"><c r="A2"><v>5</v></c></row></sheetData></worksheet>`, pfxRoot);
    assert.deepEqual(col(await read(fileOf(named)), "hello"), [5]);
});

// XML knows four kinds of whitespace: a form feed or a vertical tab is part of the name before it
test("a form feed or vertical tab after a name makes it another name: left out, or refused where its end tag differs", async () => {
    const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
    const limits = { importCells: 1_000, columns: 10 };
    const styled = rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 }), { "xl/styles.xml": strToU8(`<styleSheet ${NS}><cellXfs>${"<xf\f/>".repeat(12_000)}</cellXfs></styleSheet>`) });
    assert.deepEqual((await read(fileOf(styled), { limits })).data, [[1]]);
    const strings = rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"]] }], level: 0 }), {
        "xl/worksheets/sheet1.xml": strToU8(`<worksheet ${NS}><sheetData><row r="1"><c r="A1" t="s"><v>11999</v></c></row></sheetData></worksheet>`),
        "xl/sharedStrings.xml": strToU8(`<sst ${NS}>${"<si\v/>".repeat(12_000)}</sst>`)
    });
    await rejects(read(fileOf(strings), { limits }), "DAMAGED", (e) => /the cell A1 names the shared string 11999/.test(e.message));
    for (const row of ['<row r="2000"><c\fr="J2000"><v>1</v></c></row>', '<row\vr="5000"><c><v>1</v></c></row>']) {
        const sheet = makeXlsxWithSheet(`<?xml version="1.0"?>\n<worksheet ${NS}><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>n</t></is></c></row>${row}</sheetData></worksheet>`);
        await rejects(read(fileOf(sheet)), "DAMAGED", (e) => /an end tag that does not match/.test(e.message));
    }
});

test("a sheet named as the shared strings or the styles of its workbook is refused", async () => {
    const base = makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 });
    const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    const rels = (type) => strToU8(`<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/${type}" Target="worksheets/sheet1.xml"/></Relationships>`);
    for (const type of ["sharedStrings", "styles"]) {
        await rejects(read(fileOf(rebuild(base, { "xl/_rels/workbook.xml.rels": rels(type) }))), "DAMAGED", (e) => /missing or not a sheet/.test(e.message));
    }
});

// #324: the end of a row tag was found by its first ">", so a quoted ">" or "/>" in it cut the tag
test("a quoted '>' or '/>' in a row tag does not end the tag: the row is read and checked", async () => {
    const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
    const sheet = (row2) => makeXlsxWithSheet(`<?xml version="1.0"?>\n<worksheet ${NS}><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>n</t></is></c></row>${row2}</sheetData></worksheet>`);
    for (const tag of ['<row r="2" x="/>">', "<row r='2' x='a>b'>"]) {
        const t = await read(fileOf(sheet(`${tag}<c r="A2"><v>1</v></c></row>`)));
        assert.deepEqual(col(t, "n"), [1], tag);
    }
    await assert.rejects(read(fileOf(sheet('<row r="2" x="/>"><c r="XFD2"><v>1</v></c></row>'))), (e) => e.details?.limit === "columns");
});

test("a sheet with namespace prefixes is checked and read as one without", async () => {
    const XNS = 'xmlns:x="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
    const prefixed = (rows) => makeXlsxWithSheet(`<?xml version="1.0"?>\n<x:worksheet ${XNS}><x:sheetData>${rows}</x:sheetData></x:worksheet>`);
    const head = '<x:row r="1"><x:c r="A1" t="inlineStr"><x:is><x:t>n</x:t></x:is></x:c></x:row>';
    const cpu = cpuClock();
    await assert.rejects(read(fileOf(prefixed(`${head}<x:row r="300000"><x:c r="ALL300000"><x:v>1</x:v></x:c></x:row>`))), (e) => e.code === "LIMIT_EXCEEDED" && e.details.limit === "importCells");
    await assert.rejects(read(fileOf(prefixed(`${head}<x:row r="2"><x:c r="XFD2"><x:v>1</x:v></x:c></x:row>`))), (e) => e.code === "LIMIT_EXCEEDED" && e.details.limit === "columns");
    // only the sheet's data with a prefix
    const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
    await assert.rejects(read(fileOf(makeXlsxWithSheet(`<worksheet ${NS} ${XNS}><x:sheetData><row r="1"><c r="A1"><v>1</v></c></row><row r="2"><c r="XFD2"><v>1</v></c></row></x:sheetData></worksheet>`))), (e) => e.details?.limit === "columns");
    assert.ok(cpu() < 3_000, `${Math.round(cpu())} ms of CPU`);
    // a sheet with prefixes reads as before; its rows without a value are left out with a note
    const empty = Array.from({ length: 200 }, (_, k) => `<x:row r="${k + 3}"><x:c r="A${k + 3}" s="1"/></x:row>`).join("");
    const t = await read(fileOf(prefixed(`${head}<x:row r="2" ><x:c r="A2"><x:v>7</x:v></x:c></x:row >${empty}`)));
    assert.deepEqual(col(t, "n"), [7]);
    assert.ok(t.notes.some((note) => note.code === "USED_RANGE"), JSON.stringify(t.notes));
    // a cell of another namespace is none of the sheet's; a prefix nobody declares is the sheet's own
    const foreign = await read(fileOf(prefixed(`${head}<x:row r="2"><x:c r="A2"><x:v>7</x:v></x:c><y:c xmlns:y="urn:y" r="XFD2"><x:v>1</x:v></y:c></x:row><z:row r="3"><c r="A3"><v>8</v></c></z:row>`)));
    assert.deepEqual(col(foreign, "n"), [7, 8]);
});

test("a row whose cells name one column again and again is refused", async () => {
    const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
    const oneColumn = Array.from({ length: 50 }, () => `<c r="A1"><v>1</v></c>`).join("");
    await rejects(read(fileOf(makeXlsxWithSheet(`<worksheet ${NS}><sheetData><row r="1">${oneColumn}</row></sheetData></worksheet>`))), "DAMAGED", (e) => /the cell A1 after A1/.test(e.message));
});

test("a cell whose address names another row than its own is refused", async () => {
    const sheet = (row) => fileOf(makeXlsxWithSheet(`<worksheet xmlns="${MAIN}"><sheetData>${row}</sheetData></worksheet>`));
    await rejects(read(sheet('<row r="1"><c r="A1"><v>1</v></c><c r="B2"><v>1</v></c></row>')), "DAMAGED", (e) => /the cell "B2" in row 1/.test(e.message));
    // without a number of its own the row has that of its first cell
    await rejects(read(sheet('<row><c r="A3"><v>1</v></c><c r="B4"><v>1</v></c></row>')), "DAMAGED", (e) => /the cell "B4" in row 3/.test(e.message));
});

test("a row or cell number out of bounds is refused however it is written, and only the r of the sheet's namespace is one", async () => {
    const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
    const sheet = (rows) => makeXlsxWithSheet(`<?xml version="1.0"?>\n<worksheet ${NS}><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>n</t></is></c></row>${rows}</sheetData></worksheet>`);
    const cpu = cpuClock();
    for (const tag of ['<row r="999999999">', '<row r=" 999999999 ">', '<row r="&#57;99999999">', '<row x:r="999999999">']) {
        await assert.rejects(read(fileOf(sheet(`${tag}<c><v>1</v></c></row>`))), (e) => e.code === "LIMIT_EXCEEDED" && e.details.limit === "rows", tag);
    }
    await assert.rejects(read(fileOf(sheet('<row><c r="A999999999"><v>1</v></c></row>'))), (e) => e.code === "LIMIT_EXCEEDED" && e.details.limit === "rows");
    // a number is decimal digits only
    for (const row of ['<row r="1e9"><c r="A2">', '<row r="0x2"><c r="A2">', '<row r="+2"><c r="A2">', '<row r="2.0"><c r="A2">', '<row r="Infinity"><c r="A2">', '<row r="-1"><c r="A2">', '<row r="2.5"><c r="A2">', '<row r="x"><c r="A2">', '<row><c r="A2e8">', '<row><c r="A0">', '<row r="2"><c r="~~~~~~~2">', '<row r="2"><c r="ZZZZZZZZ2">', '<row r="2"><c r="&#90;ZZZZZZZ2">', '<row r="2"><c r="A\u00a02">', '<row a=x"y r="999999999" b="><c r="A2">']) {
        await rejects(read(fileOf(sheet(`${row}<v>1</v></c></row>`))), "DAMAGED");
    }
    assert.ok(cpu() < 3_000, `${Math.round(cpu())} ms of CPU`);
    for (const row of ['<row r="2" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><c r="A2" xmlns:t="urn:t">', '<row xmlns:r="999999999"><c>', '<row xmlns:q="urn:q" q:r="999999999"><c>', '<row r="2"><c x:r="ZZZZZZZZ2" r="A2">']) {
        assert.deepEqual(col(await read(fileOf(sheet(`${row}<v>7</v></c></row>`))), "n"), [7], row);
    }
});

test("a row in a row, a '<' in a tag and a row the sheet does not end are refused", async () => {
    const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
    const head = '<row r="1"><c r="A1" t="inlineStr"><is><t>n</t></is></c></row>';
    const sheet = (rows, end = "</sheetData></worksheet>") => makeXlsxWithSheet(`<?xml version="1.0"?>\n<worksheet ${NS}><sheetData>${head}${rows}${end}`);
    for (const row of ['<row r="999999999"></row>', "<row/>".repeat(100)]) {
        await rejects(read(fileOf(sheet(`<row r="2"><c r="A2"><v>1</v></c>${row}</row>`))), "DAMAGED", (e) => /<row> where none belongs/.test(e.message));
    }
    await rejects(read(fileOf(sheet('<row r="2"><c a="<" r="XFD2"><v>1</v></c></row><row r="600000"><c r="A600000"><v>1</v></c></row>'))), "DAMAGED", (e) => /"<"/.test(e.message));
    await rejects(read(fileOf(sheet('<row r="2"><c r="A2" <v>1</v></c></row>'))), "DAMAGED", (e) => /"<"/.test(e.message));
    const cpu = cpuClock();
    await rejects(read(fileOf(sheet('<row r="2"><c r="ZZZZZZZZ2"><v>1</v></c>', ""))), "DAMAGED");
    assert.ok(cpu() < 1_000, `${Math.round(cpu())} ms of CPU`);
    // the sheet's data starts where its tag is: not in a comment or CDATA section before it
    for (const before of ["<!-- <sheetData> -->", "<![CDATA[<sheetData>]]>"]) {
        const t = await read(fileOf(makeXlsxWithSheet(`<worksheet ${NS}>${before}<sheetData>${head}<row r="2"><c r="A2"><v>7</v></c></row></sheetData></worksheet>`)));
        assert.deepEqual(col(t, "n"), [7], before);
    }
});

test("a '<' in a tag of the shared strings is refused, so no item is hidden from the count", async () => {
    const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
    const strings = rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 }), {
        "xl/worksheets/sheet1.xml": strToU8(`<worksheet ${NS}><sheetData><row r="1"><c r="A1" t="s"><v>11999</v></c></row></sheetData></worksheet>`),
        "xl/sharedStrings.xml": strToU8(`<sst ${NS}><x a="<!--"/>${"<si><t>a</t></si>".repeat(12_000)}<x b="-->"/></sst>`)
    });
    await rejects(read(fileOf(strings), { limits: { importCells: 1_000, columns: 10 } }), "DAMAGED", (e) => /"<"/.test(e.message));
});

test("a number format has at most 255 characters, a reference counted as one", async () => {
    const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
    const book = (tag, end = "") => fileOf(rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"]] }], level: 0 }), {
        "xl/worksheets/sheet1.xml": strToU8(`<worksheet ${NS}><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>n</t></is></c></row><row r="2"><c r="A2" s="0"><v>45000</v></c></row></sheetData></worksheet>`),
        "xl/styles.xml": strToU8(`<styleSheet ${NS}>${end}<numFmts>${tag}</numFmts><cellXfs><xf numFmtId="200"/></cellXfs></styleSheet>`)
    }));
    const refused = (tag, end) => rejects(read(book(tag, end)), "DAMAGED", (e) => /number format of more than 255 characters.*shorten the format in Excel/.test(e.message) && e.details.part === "xl/styles.xml");
    const quoted = (n, c) => `&quot;${c.repeat(n)}&quot;`;

    for (const c of ["x", "\u5E74", "&amp;", "&#x5B;", "&#091;"]) {
        const t = await read(book(`<numFmt numFmtId="200" formatCode="yyyy-mm-dd${quoted(243, c)}"/>`));
        assert.deepEqual(col(t, "n"), ["2023-03-15"], c);
        await refused(`<numFmt numFmtId="200" formatCode="yyyy-mm-dd${quoted(244, c)}"/>`);
    }
    const long = "[".repeat(256);
    await refused(`<x:numFmt numFmtId="200" formatCode="${long}"/>`);
    await refused(`<numFmt numFmtId='200' x:formatCode='${long}'></numFmt>`);
    await refused(`<numFmt a=">" formatCode="${long}" numFmtId="200"/>`);
    // the attribute without a prefix is the format; the formats of conditional formatting are not read
    assert.deepEqual(col(await read(book(`<numFmt formatCode="0" x:formatCode="${long}" numFmtId="200"/>`)), "n"), [45000]);
    const other = await read(book('<numFmt numFmtId="200" formatCode="yyyy-mm-dd"/>', `<dxfs><dxf><numFmt numFmtId="200" formatCode="${long}"/></dxf></dxfs>`));
    assert.deepEqual(col(other, "n"), ["2023-03-15"]);
    // a reference that is none counts whole
    await refused(`<numFmt numFmtId="200" formatCode="&${"a".repeat(260)};"/>`);
});

test("the list of sheets is read in time that grows with its length, whatever its attributes are named", async () => {
    const base = makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 });
    const workbook = new TextDecoder().decode(unzipSync(base)["xl/workbook.xml"]);
    for (const name of ["a".repeat(120_000), "a.-".repeat(40_000), "a:".repeat(60_000)]) {
        const bytes = rebuild(base, { "xl/workbook.xml": strToU8(workbook.replace("<sheets>", `<sheets><sheet ${name}="x"/>`)) });
        const cpu = cpuClock();
        assert.deepEqual((await sheets(fileOf(bytes))).map((x) => x.name), ["S"]);
        assert.ok(cpu() < 2_000, `${name.slice(0, 3)}: ${Math.round(cpu())} ms of CPU`);
    }
});

const DOCUMENT = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const relationship = (id, type, target) => `<Relationship Id="${id}" Type="${type}" Target="${target}"/>`;
const relationships = (...list) => strToU8(`<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.join("")}</Relationships>`);
/** A sheet of the column "n" with the value 1, `before` in front of its rows. */
const smallSheet = (before = "") => strToU8(`<worksheet xmlns="${MAIN}">${before}<sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>n</t></is></c></row><row r="2"><c r="A2" s="0"><v>1</v></c></row></sheetData></worksheet>`);

/**
 * Workbooks whose relationships name one part by the exact type and another by a type that only ends
 * alike, or name one in a comment.
 */
const TWO_READINGS = {
    "the sheet named as the styles": () => ({
        "xl/worksheets/sheet1.xml": smallSheet(`<numFmts><numFmt numFmtId="200" formatCode="${"[".repeat(60_000)}"/></numFmts><cellXfs><xf numFmtId="200"/></cellXfs>`),
        "xl/_rels/workbook.xml.rels": relationships(relationship("rId1", `${DOCUMENT}/worksheet`, "worksheets/sheet1.xml"), relationship("a", `${DOCUMENT}/styles`, "worksheets/sheet1.xml"), relationship("b", "x/styles", "styles.xml"))
    }),
    "the styles named as the sheet": () => ({
        "xl/worksheets/sheet1.xml": smallSheet(),
        "xl/styles.xml": strToU8(`<styleSheet xmlns="${MAIN}"><cellXfs><xf numFmtId="0"/></cellXfs><sheetData><row r="1"><c r="A1"><v>7</v></c></row><row r="300"><c r="XFD300"><v>1</v></c></row></sheetData></styleSheet>`),
        "xl/_rels/workbook.xml.rels": relationships(relationship("rId1", `${DOCUMENT}/worksheet`, "styles.xml"), relationship("rId1", "x/worksheet", "worksheets/sheet1.xml"), relationship("b", `${DOCUMENT}/styles`, "styles.xml"))
    }),
    "the sheet named as the shared strings": () => ({
        "xl/worksheets/sheet1.xml": smallSheet("<si><t>a</t></si>".repeat(50_000)),
        "xl/_rels/workbook.xml.rels": relationships(relationship("rId1", `${DOCUMENT}/worksheet`, "worksheets/sheet1.xml"), relationship("a", `${DOCUMENT}/sharedStrings`, "worksheets/sheet1.xml"), relationship("b", "x/sharedStrings", "sharedStrings.xml"))
    }),
    "another part named in a comment": () => ({
        "xl/worksheets/sheet1.xml": smallSheet(),
        "xl/other.xml": smallSheet("<other/>"),
        "xl/_rels/workbook.xml.rels": relationships(relationship("rId1", `${DOCUMENT}/worksheet`, "worksheets/sheet1.xml"), `<!-- ${relationship("rId1", `${DOCUMENT}/worksheet`, "other.xml")} --><?x ${relationship("rId1", `${DOCUMENT}/worksheet`, "other.xml")}?>`)
    })
};
for (const [name, replaced] of Object.entries(TWO_READINGS)) {
    test(`each part is read as what the workbook names it: ${name}`, async () => {
        const base = makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], extra: { "xl/other.xml": strToU8("<other/>") }, level: 0 });
        const bytes = rebuild(base, replaced());
        const cpu = cpuClock();
        const table = await read(fileOf(bytes), { limits: { importCells: 100, columns: 10 } });
        assert.ok(cpu() < 1_000, `${Math.round(cpu())} ms of CPU`);
        assert.deepEqual([table.columns, table.data], [["n"], [[1]]]);
    });
}

test("dates count from 1900 or from 1904, as the first workbookPr outside a comment says", async () => {
    const base = makeXlsx({ sheets: [{ name: "S", rows: [["Day"], [{ date: new Date(Date.UTC(2024, 1, 29)) }]] }], level: 0 });
    const workbook = new TextDecoder().decode(unzipSync(base)["xl/workbook.xml"]);
    for (const [properties, day] of [
        ["<workbookPr/>", "2024-02-29"],
        ['<workbookPr date1904="0"/>', "2024-02-29"],
        ['<workbookPr codeName="W" date1904="1"/>', "2028-03-01"],
        ["<x:workbookPr date1904='1'></x:workbookPr>", "2028-03-01"],
        ['<workbookPr date1904="true"/>', "2028-03-01"],
        ['<workbookPr date1904="false"/>', "2024-02-29"],
        ['<!-- <workbookPr date1904="1"/> --><workbookPr/>', "2024-02-29"],
        ['<workbookPr date1904="1"/><workbookPr date1904="0"/>', "2028-03-01"]
    ]) {
        const t = await read(fileOf(rebuild(base, { "xl/workbook.xml": strToU8(workbook.replace("<workbookPr/>", properties)) })));
        assert.deepEqual(t.data, [[day]], properties);
    }
});

test("a workbook has at most 5,000 number formats, far more than Excel allows", async () => {
    const book = (n) => fileOf(rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 }), {
        "xl/styles.xml": strToU8(`<styleSheet xmlns="${MAIN}"><numFmts>${Array.from({ length: n }, (_, k) => `<numFmt numFmtId="${164 + k}" formatCode="0.0"/>`).join("")}</numFmts><cellXfs><xf numFmtId="164"/></cellXfs></styleSheet>`)
    }));
    assert.equal((await read(book(5_000))).rowCount, 1);
    await rejects(read(book(5_001)), "DAMAGED", (e) => /more than 5,000 number formats/.test(e.message) && e.details.part === "xl/styles.xml");
});

test("a workbook has at most 150,000 cell formats, more than twice what Excel allows", async () => {
    const book = (n) => fileOf(rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 }), {
        "xl/styles.xml": strToU8(`<styleSheet xmlns="${MAIN}"><cellXfs>${'<xf numFmtId="0"/>'.repeat(n)}</cellXfs></styleSheet>`)
    }));
    assert.equal((await read(book(150_000))).rowCount, 1);
    await rejects(read(book(150_001)), "DAMAGED", (e) => /more than 150,000 cell formats/.test(e.message) && e.details.part === "xl/styles.xml");
});

test("a million tags without a value or comments cost little, wherever they stand", async () => {
    const base = makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 });
    const row = (n, more = "") => `<row r="${n}"><c r="A${n}"><v>${n}</v></c>${more}</row>`;
    const sheet = (head, between, tail, inRow = "") => ({ "xl/worksheets/sheet1.xml": strToU8(`<worksheet xmlns="${MAIN}">${head}<sheetData>${row(1)}${between}${row(3, inRow)}</sheetData>${tail}</worksheet>`) });
    const strings = `<worksheet xmlns="${MAIN}"><sheetData><row r="1"><c r="A1" t="s"><v>1</v></c></row></sheetData></worksheet>`;
    const places = {
        "before the rows": (x) => sheet(x, "", ""),
        "between the rows": (x) => sheet("", x, ""),
        "after the rows": (x) => sheet("", "", x),
        "in a row": (x) => sheet("", "", "", x),
        "in a row without a value": (x) => sheet("", `<row>${x}</row>`, ""),
        "in the styles": (x) => ({ "xl/styles.xml": strToU8(`<styleSheet xmlns="${MAIN}">${x}</styleSheet>`) }),
        "in the shared strings": (x) => ({ "xl/worksheets/sheet1.xml": strToU8(strings), "xl/sharedStrings.xml": strToU8(`<sst xmlns="${MAIN}"><si>${x}<t>a</t></si><si><t>b</t></si></sst>`) })
    };
    for (const [place, parts] of Object.entries(places)) {
        for (const piece of ["<a/>", "<!---->"]) {
            const [file, small] = [1_000_000, 250_000].map((n) => fileOf(rebuild(base, parts(piece.repeat(n)))));
            await costsAtMost(2_000, () => read(file), () => read(small), { what: `${piece} ${place}: ` });
        }
    }
    // many merged cells are read
    assert.equal((await read(fileOf(rebuild(base, sheet("", "", '<mergeCell ref="C1:D1"/>'.repeat(300_000)))))).rowCount, 1);
});

test("a workbook that names one part as its shared strings and its styles is refused", async () => {
    const base = makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 });
    const rels = relationships(relationship("rId1", `${DOCUMENT}/worksheet`, "worksheets/sheet1.xml"), relationship("a", `${DOCUMENT}/styles`, "styles.xml"), relationship("b", `${DOCUMENT}/sharedStrings`, "styles.xml"));
    await rejects(read(fileOf(rebuild(base, { "xl/_rels/workbook.xml.rels": rels }))), "DAMAGED", (e) => /one part as its shared strings and its styles/.test(e.message));
});

test("parts that unpack to more than 64 MiB and 100 times their size in the file are refused before they are unpacked", async () => {
    const text = "a".repeat(30_000);
    const sheet = (rows) => strToU8(`<worksheet xmlns="${MAIN}"><sheetData>${Array.from({ length: rows }, (_, i) => `<row r="${i + 1}"><c r="A${i + 1}" t="inlineStr"><is><t>${text}</t></is></c></row>`).join("")}</sheetData></worksheet>`);
    const book = (rows) => fileOf(rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 }), { "xl/worksheets/sheet1.xml": sheet(rows) }));
    assert.equal((await read(book(500))).rowCount, 499);
    const large = book(2_400);
    const cpu = cpuClock();
    await rejects(read(large), "DAMAGED", (e) => /more than 100 times their size in the file/.test(e.message));
    assert.ok(cpu() < 500, `${Math.round(cpu())} ms of CPU`);
});

test("a long text named by many cells is read once, and refused where it is too long for that", async () => {
    const book = (texts, cells) => fileOf(rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 }), {
        "xl/worksheets/sheet1.xml": strToU8(`<worksheet xmlns="${MAIN}"><sheetData>${Array.from({ length: cells }, (_, i) => `<row r="${i + 1}"><c r="A${i + 1}" t="s"><v>${i % texts.length}</v></c></row>`).join("")}</sheetData></worksheet>`),
        "xl/sharedStrings.xml": strToU8(`<sst xmlns="${MAIN}">${texts.map((t) => `<si><t>${t}</t></si>`).join("")}</sst>`)
    }));
    const timed = async (file) => {
        const cpu = cpuClock();
        const table = await read(file).catch((e) => e);
        assert.ok(cpu() < 4_000, `${Math.round(cpu())} ms of CPU`);
        return table;
    };
    const text = `\u202e${"a".repeat(16_000)}`;
    const table = await timed(book([text], 16_000));
    assert.equal(table.rowCount, 15_999);
    assert.equal(table.data[0][15_998], text.slice(1));
    const over = (e) => e.code === "LIMIT_EXCEEDED" && e.details.limit === "repeatedText" && /more than 512,000,000 characters in repeated texts/.test(e.message);
    // this file is a few kilobytes, and its table would be a gigabyte
    assert.ok(over(await timed(book([text], 60_000))));
    assert.equal((await timed(book(["d".repeat(500), "e".repeat(500)], 200_000))).rowCount, 199_999);
    assert.ok(over(await timed(book([`\u202e${"a".repeat(1_000_000)}`], 20_000))));
    // Excel's longest text, once in each of a few thousand cells
    assert.equal((await timed(book(["a".repeat(32_767)], 3_000))).rowCount, 2_999);
});

test("texts with formatted runs count against the file's size, not against a fixed number of tags", async () => {
    const rnd = random(3);
    const word = () => Math.floor(rnd() * 2 ** 48).toString(36);
    const run = (bold) => `<r><rPr>${bold}<sz val="11"/><color theme="1"/><rFont val="Calibri"/><family val="2"/><scheme val="minor"/></rPr><t>${word()}</t></r>`;
    const count = 200_000;
    const book = rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 }), {
        "xl/worksheets/sheet1.xml": strToU8(`<worksheet xmlns="${MAIN}"><sheetData>${Array.from({ length: count }, (_, i) => `<row r="${i + 1}"><c r="A${i + 1}" t="s"><v>${i}</v></c></row>`).join("")}</sheetData></worksheet>`),
        "xl/sharedStrings.xml": strToU8(`<sst xmlns="${MAIN}">${Array.from({ length: count }, () => `<si>${run("<b/>")}${run("<i/>")}</si>`).join("")}</sst>`)
    });
    assert.equal((await read(fileOf(book))).rowCount, count - 1);
});

test("parts in UTF-16 are refused, and a part's name counts as it is written", async () => {
    const base = makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 });
    const xml = `<worksheet xmlns="${MAIN}"><sheetData/></worksheet>`;
    const wide = (mark) => Uint8Array.from([...mark, ...Array.from(xml, (c) => c.charCodeAt(0)).flatMap((c) => (mark[0] === 0xfe ? [0, c] : [c, 0]))]);
    for (const mark of [[0xff, 0xfe], [0xfe, 0xff], []]) {
        await rejects(read(fileOf(rebuild(base, { "xl/worksheets/sheet1.xml": wide(mark) }))), "XML_DECLARATION");
    }
    // the mark of UTF-8 is read
    const marked = strToU8(`\ufeff<worksheet xmlns="${MAIN}"><sheetData><row r="1"><c r="A1"><v>1</v></c></row><row r="2"><c r="A2"><v>2</v></c></row></sheetData></worksheet>`);
    assert.equal((await read(fileOf(rebuild(base, { "xl/worksheets/sheet1.xml": marked })))).rowCount, 1);
    const sheet = strToU8(xml);
    await rejects(read(fileOf(rebuild(base, { "xl/worksheets/sheet1.xml": null, "xl/worksheets/Sheet1.xml": sheet }))), "DAMAGED");
});

test("whitespace around and in cells gives the table of the trimmed values", async () => {
    const rnd = random(11);
    const values = ["a", " b ", "\u00a0c", "d\u00a0\u00a0", " ", "\u00a0", "\u3000 \ufeff", "\n", "", "\u202e ", "1", " 2 ", null, null, null];
    // each cell twice: as it is, and with its text trimmed
    const cell = (c, r) => {
        const v = values[Math.floor(rnd() * values.length)];
        const at = `${String.fromCharCode(65 + c)}${r}`;
        if (v === null) return ["", ""];
        const kind = rnd();
        if (kind < 0.2) return Array(2).fill(`<c r="${at}"><v>${r}</v></c>`);
        if (kind < 0.5) return [0, values.length].map((from) => `<c r="${at}" t="s"><v>${from + values.indexOf(v)}</v></c>`);
        return [v, v.trim()].map((text) => (kind < 0.75 ? `<c r="${at}" t="str"><v>${text}</v></c>` : `<c r="${at}" t="inlineStr"><is><t>${text}</t></is></c>`));
    };
    // U+FEFF at a cell's edge counts as a removed character, as in a CSV file: only that note differs
    const withoutCount = (t) => ({ ...t, notes: t.notes.filter((n) => n.code !== "CHARACTERS_REMOVED") });
    const outcome = (file, hasMark) => read(file).then((t) => (hasMark ? withoutCount(t) : t), (e) => (assert.ok(e.code, e.stack), e.message));
    let whole = 0;
    for (let k = 0; k < 300; k++) {
        const cells = Array.from({ length: 1 + Math.floor(rnd() * 6) }, (_, r) => Array.from({ length: 5 }, (_, c) => cell(c, r + 1)));
        const [raw, trimmed] = [0, 1].map((which) => {
            const rows = cells.map((row, r) => `<row r="${r + 1}">${row.map((c) => c[which]).join("")}</row>`).join("");
            return { rows, file: fileOf(rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 }), {
                "xl/worksheets/sheet1.xml": strToU8(`<worksheet xmlns="${MAIN}"><sheetData>${rows}</sheetData></worksheet>`),
                "xl/sharedStrings.xml": strToU8(`<sst xmlns="${MAIN}">${[...values, ...values.map((v) => v?.trim())].map((v) => `<si><t>${v ?? ""}</t></si>`).join("")}</sst>`)
            })) };
        });
        const hasMark = /\ufeff|<v>6</.test(raw.rows);
        const now = await outcome(raw.file, hasMark);
        assert.deepEqual(now, await outcome(trimmed.file, hasMark), raw.rows);
        if (!hasMark && typeof now === "object") whole++;
    }
    assert.ok(whole > 5, `${whole} compared with every note`);
});

/** A workbook whose cells A1, A2 ... name shared strings: `names(row)` gives the number, `items` the strings' XML. */
const sharing = (items, cells, names = () => 0) => fileOf(rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 }), {
    "xl/worksheets/sheet1.xml": strToU8(`<worksheet xmlns="${MAIN}"><sheetData>${Array.from({ length: cells }, (_, i) => `<row r="${i + 1}"><c r="A${i + 1}" t="s"><v>${names(i)}</v></c></row>`).join("")}</sheetData></worksheet>`),
    "xl/sharedStrings.xml": strToU8(`<sst xmlns="${MAIN}">${items}</sst>`)
}));

test("limits.repeatedText counts what the cells add to a table by naming one text again", async () => {
    const over = (e) => e.code === "LIMIT_EXCEEDED" && e.details.limit === "repeatedText";
    const limits = { repeatedText: 10_000 };
    const item = (text) => `<si><t>${text}</t></si>`;
    // the text of the first cell is the file's own
    assert.equal((await read(sharing(item("a".repeat(100)), 101), { limits })).rowCount, 100);
    await assert.rejects(read(sharing(item("a".repeat(100)), 102), { limits }), over);
    // whichever way its text and its number are written
    const runs = `<si>${`<r><rPr><b/></rPr><t>${"\u6f22".repeat(25)}</t></r>`.repeat(4)}</si>`;
    for (const items of [runs, `<x:si><x:t>${"a".repeat(100)}</x:t></x:si>`]) await assert.rejects(read(sharing(items, 102), { limits }), over);
    await assert.rejects(read(sharing(item("a".repeat(100)), 102, () => "&#48;"), { limits }), over);
    // as the table keeps it: cut and trimmed
    assert.equal((await read(sharing(item("a".repeat(1_000)), 101), { limits: { ...limits, textLength: 100 } })).rowCount, 100);
    assert.equal((await read(sharing(item(`${"\u00a0".repeat(8_000)}x`), 3_000), { limits })).rowCount, 2_999);
    // an item in an item: its number would be anyone's guess
    await rejects(read(sharing("<si><t>a</t><si><t>a</t></si></si>", 100)), "DAMAGED");
});

test("an ordinary table passes: many rows with ten columns of labels", async () => {
    // a hundredth of 500,000 rows, and of the default limit
    const label = (i) => `Label ${i} `.padEnd(55, "x");
    const rows = Array.from({ length: 5_001 }, (_, r) => `<row r="${r + 1}">${Array.from({ length: 10 }, (_, c) => `<c r="${"ABCDEFGHIJ"[c]}${r + 1}" t="s"><v>${r === 0 ? c : (r * 7 + c) % 40}</v></c>`).join("")}</row>`).join("");
    const file = fileOf(rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"]] }], level: 0 }), {
        "xl/worksheets/sheet1.xml": strToU8(`<worksheet xmlns="${MAIN}"><sheetData>${rows}</sheetData></worksheet>`),
        "xl/sharedStrings.xml": strToU8(`<sst xmlns="${MAIN}">${Array.from({ length: 40 }, (_, i) => `<si><t>${label(i)}</t></si>`).join("")}</sst>`)
    }));
    assert.equal((await read(file, { limits: { repeatedText: LIMITS.repeatedText / 100 } })).rowCount, 5_000);
});

test("a shared string is cleaned once, however many cells name it", async () => {
    const replace = String.prototype.replace;
    let cleaned = 0;
    String.prototype.replace = function (...args) {
        if (this.length > 10_000) cleaned++;
        return replace.apply(this, args);
    };
    let table;
    try {
        table = await read(sharing(`<si><t>\u202e${"a\n".repeat(400_000)}</t></si>`, 1_000), { limits: { textLength: 12_000 } });
    } finally {
        String.prototype.replace = replace;
    }
    assert.ok(cleaned < 20, `${cleaned} times`);
    assert.equal(table.data[0][998].length, 12_000);
    assert.equal(table.notes.find((n) => n.code === "TEXT_CUT")?.params.count, 999);
});

test("a shared string of more than 1 MiB is cut", async () => {
    const table = await read(sharing(`<si><t>n</t></si><si>${`<r><t>${"a".repeat(500_000)}</t></r>`.repeat(4)}</si>`, 2, (i) => i), { limits: { textLength: 5_000_000 } });
    assert.equal(table.data[0][0].length, 1024 * 1024);
});

test("the formatted runs of one cell are kept up to the run that reaches 1 MiB", async () => {
    const runs = `<r><t>${"a".repeat(500_000)}</t></r>`.repeat(4);
    const sheet = makeXlsxWithSheet(`<worksheet xmlns="${MAIN}"><sheetData><row r="1"><c r="A1"><v>1</v></c></row><row r="2"><c r="A2" t="inlineStr"><is>${runs}</is></c></row></sheetData></worksheet>`);
    assert.equal((await read(fileOf(sheet), { limits: { textLength: 5_000_000 } })).data[0][0].length, 1_500_000);
});

test("an end tag of more than 256 KiB and an address of too many digits are refused", async () => {
    const sheet = (cell) => fileOf(makeXlsxWithSheet(`<worksheet xmlns="${MAIN}"><sheetData><row r="1">${cell}</row></sheetData></worksheet>`));
    await rejects(read(sheet(`<c r="A1"><v>1</v${" ".repeat(300 * 1024)}></c>`)), "DAMAGED", (e) => /256 KiB/.test(e.message));
    await rejects(read(sheet(`<c r="A${"0".repeat(20)}1"><v>1</v></c>`)), "DAMAGED", (e) => /a cell with the address/.test(e.message));
});

test("what a sheet makes the reader remember is bounded: string numbers out of reach and names of elements", () => {
    const rows = createRows(10, (text) => ({ text }));
    rows.shared(1, 1, 9);
    rows.shared(2, 1, 50);
    assert.deepEqual([rows.named.of(9), rows.named.of(50), rows.named.highest()], [1, 0, 50]);
    const names = createNamespaces();
    for (let i = 0; i < 3_000; i++) assert.equal(names.enter(`n${i}`, null), `n${i}`);
    assert.equal(names.scope().locals.size, 1_000);
});

test("cells that wait for their shared string get it in steps, with a turn before each", async () => {
    const rows = createRows(1, (text) => ({ text }));
    for (let i = 1; i <= 150_000; i++) rows.shared(i, 1, 0);
    rows.keep(0, "a");
    let turns = 0;
    await rows.finish(() => new Error("missing"), async () => void turns++);
    assert.equal(turns, 3);
});

test("a shared string that no cell names is not read, one with a number no workbook reaches is refused", async () => {
    // the second one would add far more than the limit
    const items = `<si><t>n</t></si><si><t>${"b".repeat(900)}</t></si><si><t>c</t></si>`;
    assert.deepEqual((await read(sharing(items, 2, (i) => i * 2), { limits: { repeatedText: 1 } })).data, [["c"]]);
    // nor does it make room for the others
    const named = `<si><t>${"b".repeat(900)}</t></si><si><t>${"c".repeat(10)}</t></si>`;
    await assert.rejects(read(sharing(named, 20, () => 1), { limits: { repeatedText: 100 } }), (e) => e.details?.limit === "repeatedText");
    await rejects(read(sharing(items, 2, (i) => (i ? 4_000_000_000 : 0))), "DAMAGED", (e) => /names the shared string 4000000000/.test(e.message));
});

test("a workbook whose parts share bytes is refused", async () => {
    const bytes = makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 }).slice();
    const parts = [...directory(bytes)];
    const view = new DataView(bytes.buffer, bytes.byteOffset);
    // the last part claims to start where the one before it does
    view.setUint32(parts.at(-1)[1] + 42, view.getUint32(parts.at(-2)[1] + 42, true), true);
    await rejects(read(fileOf(bytes)), "DAMAGED", (e) => /parts that overlap/.test(e.message));
});

test("parts that share bytes only by the lengths in a local header are refused too", async () => {
    const bytes = makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 });
    const view = new DataView(bytes.buffer, bytes.byteOffset);
    const [, first] = [...directory(bytes)][0];
    // an extra field that is not there moves the first part's data into the second part
    view.setUint16(view.getUint32(first + 42, true) + 28, 40, true);
    await rejects(read(fileOf(bytes)), "DAMAGED", (e) => /parts that overlap/.test(e.message));
});

test("a part that unpacks to less than its directory states is refused as damaged", async () => {
    const bytes = rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 }), {});
    const at = directory(bytes).get("xl/worksheets/sheet1.xml");
    const view = new DataView(bytes.buffer, bytes.byteOffset);
    view.setUint32(at + 24, view.getUint32(at + 24, true) + 1, true);
    await rejects(read(fileOf(bytes)), "DAMAGED", (e) => /not the [\d,]+ its directory states/.test(e.message));
});

test("a list of sheets of more than 4 MiB is refused before it is unpacked", async () => {
    const pad = (size) => fileOf(rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 }), {
        "xl/workbook.xml": strToU8(`<workbook xmlns="${MAIN}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${" ".repeat(size)}<sheets><sheet name="S" sheetId="1" r:id="rId1"/></sheets></workbook>`)
    }));
    assert.equal((await sheets(pad(4_000_000))).length, 1);
    await rejects(sheets(pad(4 * 1024 * 1024)), "DAMAGED", (e) => /far more than a workbook's list of sheets holds/.test(e.message));
});

test("a name or value from the file is cleaned and cut in a message, and what to do still stands in it", async () => {
    const base = makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 });
    const long = `worksheets/\u202e${"x".repeat(900)}.xml`;
    const rels = new TextDecoder().decode(unzipSync(base)["xl/_rels/workbook.xml.rels"]);
    const parts = unzipSync(base);
    const zip = zipOf({ ...parts, "xl/_rels/workbook.xml.rels": strToU8(rels.replace("worksheets/sheet1.xml", long)), [`xl/${long}`]: strToU8("<worksheet><sheetData><row></sheetData></worksheet>") });
    const refused = await read(fileOf(zip)).catch((e) => e);
    assert.equal(refused.details.part.length, 256);
    assert.match(refused.message, /^"book\.xlsx": the part "xl\/worksheets\/x{200,}" holds .*; open the workbook in Excel and save it again\.$/);
    const value = await read(makeXlsxWithSheet(`<worksheet xmlns="${MAIN}"><sheetData><row r="1"><c r="A1"><v>1\u202e\u009b\u2066x</v></c></row></sheetData></worksheet>`)).catch((e) => e);
    assert.match(value.message, /the number "1x"/);
});

test("cells in markup for some versions of Excel are left out with a note", async () => {
    const mc = "http://schemas.openxmlformats.org/markup-compatibility/2006";
    const cell = (address, value) => `<c r="${address}"><v>${value}</v></c>`;
    const t = await read(makeXlsxWithSheet(`<worksheet xmlns="${MAIN}" xmlns:mc="${mc}" xmlns:y="urn:y"><sheetData><row r="1"><c r="A1" t="str"><v>n</v></c></row><mc:AlternateContent><mc:Choice Requires="y"><row r="2">${cell("A2", 1)}</row></mc:Choice></mc:AlternateContent><row r="3">${cell("A3", 3)}<mc:AlternateContent><mc:Fallback>${cell("B3", 4)}</mc:Fallback></mc:AlternateContent><extLst><ext><y:c/></ext></extLst></row></sheetData></worksheet>`));
    assert.deepEqual(t.data, [[3]]);
    assert.deepEqual(t.notes.find((n) => n.code === "CELLS_LEFT_OUT")?.params, { count: 2 });
});

test("markup for some versions of Excel around what counts by its order is refused, with the part's name", async () => {
    const some = (xml) => `<mc:AlternateContent xmlns:mc="urn:mc"><mc:Choice Requires="y">${xml}</mc:Choice></mc:AlternateContent>`;
    const item = "<si><t>a</t></si>";
    await rejects(read(sharing(`${item}${some(item)}<si><t>b</t></si>`, 2, (i) => i)), "DAMAGED", (e) => e.details.part === "xl/sharedStrings.xml" && /<si> for some versions of Excel only/.test(e.message));
    const styled = (styles) => read(fileOf(rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 }), { "xl/styles.xml": strToU8(`<styleSheet xmlns="${MAIN}">${styles}</styleSheet>`) })));
    const xf = '<xf numFmtId="0"/>';
    for (const styles of [`<cellXfs>${some(xf)}${xf}</cellXfs>`, some(`<cellXfs>${xf}</cellXfs>`), `<cellStyleXfs>${some(xf)}</cellStyleXfs><cellXfs>${xf}</cellXfs>`, `<numFmts>${some('<numFmt numFmtId="164" formatCode="0"/>')}</numFmts><cellXfs>${xf}</cellXfs>`]) {
        await rejects(styled(styles), "DAMAGED", (e) => e.details.part === "xl/styles.xml" && /for some versions of Excel only/.test(e.message));
    }
    // around anything else it is left out
    assert.equal((await styled(`${some("<fonts/>")}<cellXfs>${xf}</cellXfs>`)).rowCount, 1);
});

test("a cell or shared string without a part of its text says so, once per cell; phonetic text is none", async () => {
    const some = (xml) => `<mc:AlternateContent xmlns:mc="urn:mc"><mc:Choice Requires="y">${xml}</mc:Choice><mc:Fallback>${xml}</mc:Fallback></mc:AlternateContent>`;
    const leftOut = (t) => t.notes.find((n) => n.code === "CELLS_LEFT_OUT")?.params.count;
    const head = "<si><t>n</t></si>";
    for (const item of [`<si>${some("<t>b</t>")}<t>a</t></si>`, `<si><r><t>a</t></r>${some("<r><t>b</t></r>")}</si>`, `<si><r>${some("<t>b</t>")}<t>a</t></r></si>`]) {
        const t = await read(sharing(head + item, 4, (i) => Math.min(i, 1)));
        assert.deepEqual([t.data, leftOut(t)], [[["a", "a", "a"]], 3], item);
    }
    assert.equal(leftOut(await read(sharing(`${head}<si><t>a</t><rPh sb="0" eb="1"><t>b</t></rPh></si>`, 2, (i) => i))), undefined);
    const cells = (a2) => read(fileOf(makeXlsxWithSheet(`<worksheet xmlns="${MAIN}"><sheetData><row r="1"><c r="A1" t="str"><v>n</v></c></row><row r="2">${a2}</row><row r="3"><c r="A3" t="str"><v>z</v></c></row></sheetData></worksheet>`)));
    for (const cell of [`<c r="A2">${some("<v>1</v>")}</c>`, `<c r="A2" t="inlineStr"><is>${some("<t>b</t>")}</is></c>`, `<c r="A2" t="inlineStr"><is><r>${some("<t>b</t>")}</r></is></c>`]) assert.equal(leftOut(await cells(cell)), 1, cell);
    assert.equal(leftOut(await cells('<c r="A2"><v>1</v><extLst><ext><v>2</v></ext></extLst></c>')), undefined);
});

test("a second list of cells in a sheet is refused", async () => {
    const rows = '<sheetData><row r="1"><c r="A1"><v>1</v></c></row></sheetData>';
    await rejects(read(fileOf(makeXlsxWithSheet(`<worksheet xmlns="${MAIN}">${rows}<mergeCells/>${rows}</worksheet>`))), "DAMAGED", (e) => /the cells of the sheet twice/.test(e.message));
});

test("rows that are slow to take do not hold the page: each is a step of its own", async () => {
    // 200 rows of 10 ms are 2 s, however few they are; the first 50 are one step, the search for the header
    const rows = Array.from({ length: 200 }, (_, i) => `<row><c t="str"><v>text ${i}</v></c></row>`).join("");
    const file = fileOf(makeXlsxWithSheet(`<worksheet xmlns="${MAIN}"><sheetData>${rows}</sheetData></worksheet>`));
    const replace = String.prototype.replace;
    let ticks = 0;
    const ticking = setInterval(() => ticks++, 1);
    let parsing = false;
    String.prototype.replace = function (...args) {
        if (parsing && /^text \d+$/.test(this)) for (const until = performance.now() + 10; performance.now() < until; ); // wall time: makes each row slow, bounds nothing
        return replace.apply(this, args);
    };
    let before = 0;
    let after = 0;
    try {
        await read(file, { onProgress: ({ phase, done }) => {
            if (phase !== "parse") return;
            if (done === 0) (before = ticks), (parsing = true);
            else (after = ticks), (parsing = false);
        } });
    } finally {
        String.prototype.replace = replace;
        clearInterval(ticking);
    }
    assert.ok(after - before >= 5, `${after - before} turns`);
});

test("a cell whose formatted runs add up to millions of characters is cut, in little memory", async () => {
    const fileWith = (count) => {
        const runs = `<r><t>${"a\n".repeat(400_000)}</t></r>`.repeat(count);
        const rows = `<row r="1"><c r="A1" t="inlineStr"><is>${runs}</is></c></row><row r="2"><c r="A2" t="s"><v>0</v></c></row>`;
        return fileOf(rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"], [1]] }], level: 0 }), {
            "xl/worksheets/sheet1.xml": strToU8(`<worksheet xmlns="${MAIN}"><sheetData>${rows}</sheetData></worksheet>`),
            "xl/sharedStrings.xml": strToU8(`<sst xmlns="${MAIN}"><si>${runs}</si></sst>`)
        }));
    };
    const [file, small] = [fileWith(20), fileWith(5)];
    const table = await costsAtMost(2_000, () => read(file), () => read(small));
    assert.ok(table.data[0][0].length <= 32_767);
    assert.equal(table.notes.find((n) => n.code === "TEXT_CUT")?.params.count, 1);
});
