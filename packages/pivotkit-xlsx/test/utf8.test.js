// A part that is not valid UTF-8 refuses the whole workbook, and the message says which cells hold
// such text. Nothing is replaced without a word.
import { test } from "node:test";
import assert from "node:assert/strict";
import { strToU8 } from "fflate";
import { read } from "pivotkit-xlsx/reader";
import { createSheet } from "../src/sheet.js";
import { createXmlReader } from "../src/xml-reader.js";
import { makeXlsx } from "./make-xlsx.js";
import { MAIN, col, fileOf, rebuild, rejects } from "./workbooks.js";

/** "~" as the byte 0xE9: "é" in Windows-1252, no UTF-8. */
const latin1 = (xml) => strToU8(xml).map((byte) => (byte === 0x7e ? 0xe9 : byte));
const base = () => makeXlsx({ sheets: [{ name: "S", rows: [["n"], ["x"]] }], level: 0 });
const book = (parts) => fileOf(rebuild(base(), parts));
const sheet = (rows) => latin1(`<worksheet xmlns="${MAIN}"><sheetData>${rows}</sheetData></worksheet>`);
const text = (address, value) => `<c r="${address}" t="inlineStr"><is><t>${value}</t></is></c>`;
const refused = (parts, where) => rejects(read(book(parts)), "DAMAGED", (e) => e.message.includes(`holds text that is not valid UTF-8${where}; the workbook is refused.`) || assert.fail(e.message));

test("the first five cells are named, the others counted", async () => {
    const rows = (bad) => sheet(Array.from({ length: 12 }, (_, i) => `<row r="${i + 1}">${text(`A${i + 1}`, "ok")}${text(`B${i + 1}`, i > 0 && i <= bad ? "caf~ ~" : "ok")}</row>`).join(""));
    const part = "xl/worksheets/sheet1.xml";
    await refused({ [part]: rows(1) }, " in the cell B2");
    await refused({ [part]: rows(2) }, " in the cells B2, B3");
    await refused({ [part]: rows(5) }, " in the cells B2, B3, B4, B5, B6");
    await refused({ [part]: rows(8) }, " in the cells B2, B3, B4, B5, B6 and 3 more");
});

test("a shared string is named by the cells that show it", async () => {
    const strings = latin1(`<sst xmlns="${MAIN}"><si><t>n</t></si><si><t>caf~</t></si><si><t>not shown ~</t></si><si><t>~</t></si></sst>`);
    const cells = [0, 1, 3, 1, 1, 1, 1].map((k, i) => `<row r="${i + 1}"><c r="A${i + 1}" t="s"><v>${k}</v></c></row>`).join("");
    await refused({ "xl/sharedStrings.xml": strings, "xl/worksheets/sheet1.xml": sheet(cells) }, " in the cells A2, A4, A5, A6, A7 and 1 more");
});

test("outside a cell the part alone is named", async () => {
    await refused({ "xl/styles.xml": latin1(`<styleSheet xmlns="${MAIN}"><numFmts><numFmt numFmtId="200" formatCode="0 ~"/></numFmts></styleSheet>`) }, "");
    await refused({ "xl/worksheets/sheet1.xml": sheet(`<!-- ~ --><row r="1">${text("A1", "n")}</row>`) }, "");
});

test("invalid bytes that break the XML too are still named as what they are", async () => {
    await refused({ "xl/worksheets/sheet1.xml": sheet(`<row r="1">${text("A1", "n~")}</row><row r="1"/>`) }, " in the cells A1 and maybe more");
});

test("the replacement character is text like any other, also next to invalid bytes", async () => {
    const good = await read(book({ "xl/worksheets/sheet1.xml": sheet(`<row r="1">${text("A1", "n")}</row><row r="2">${text("A2", "a\ufffdb")}</row>`) }));
    assert.deepEqual(col(good, "n"), ["a\ufffdb"]);
    await refused({ "xl/worksheets/sheet1.xml": sheet(`<row r="1">${text("A1", "n")}</row><row r="2">${text("A2", "a\ufffdb")}</row><row r="3">${text("A3", "~")}</row>`) }, " in the cell A3");
});

test("the cells are the same wherever a piece of the part ends", () => {
    const bytes = sheet(`<row r="1">${text("A1", "\ufffd")}${text("B1", "~")}</row><row r="2">${text("A2", "\u6f22")}${text("B2", "\u6f22~\ufffd")}</row>`);
    for (let size = 1; size <= bytes.length; size++) {
        const grammar = createSheet("b.xlsx", "p", { rows: 9, columns: 9, cells: 99 }, { isDate: () => false, date1904: false }, { value() {}, shared() {} });
        const found = new Set();
        const reader = createXmlReader("b.xlsx", "p", grammar, () => found.add(grammar.place()?.key));
        for (let i = 0; i < bytes.length; i += size) reader.push(bytes.slice(i, i + size));
        reader.end();
        assert.deepEqual([...found], ["B1", "B2"], `pieces of ${size} bytes`);
    }
});

test("the sheet and the shared strings are checked to their end, also where nothing more is read", async () => {
    const rows = `<row r="1">${text("A1", "n")}</row><row r="2"><c r="A2" t="s"><v>0</v></c></row>`;
    const after = " ".repeat(200_000);
    await refused({ "xl/worksheets/sheet1.xml": latin1(`<worksheet xmlns="${MAIN}"><sheetData>${rows}</sheetData>${after}<!-- ~ --></worksheet>`) }, "");
    await refused({ "xl/worksheets/sheet1.xml": sheet(rows), "xl/sharedStrings.xml": latin1(`<sst xmlns="${MAIN}"><si><t>a</t></si>${`<si><t>${after}</t></si>`}<si><t>~</t></si></sst>`) }, "");
    // cut off inside a character
    await refused({ "xl/worksheets/sheet1.xml": Uint8Array.of(...sheet(rows), 0xc3) }, "");
});
