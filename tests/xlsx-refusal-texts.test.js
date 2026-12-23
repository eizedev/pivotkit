// pivotkit-xlsx's refusals of a workbook over limits.importCells, in the words of pivotkit-react's
// import texts: the report says by details.what whether the shared strings and formats or the
// values (rows x columns) were too many (issue #325). Here because it reads both packages.
import { test } from "node:test";
import assert from "node:assert/strict";
import { strToU8, unzipSync, zipSync } from "fflate";
import { readFile } from "pivotkit-core/import";
import xlsxReader from "pivotkit-xlsx";
import { de, en, errorText } from "../packages/pivotkit-react/src/import-labels.js";
import { makeXlsx } from "../packages/pivotkit-xlsx/test/make-xlsx.js";

const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
const limits = { importCells: 1_000, columns: 10 };
const read = (bytes, name, type = "") => readFile(new File([bytes], name, { type }), { plugins: [xlsxReader], limits }).catch((e) => e);

test("the report says a refusal of shared strings and formats, or of values, in its own words", async () => {
    const parts = unzipSync(makeXlsx({ sheets: [{ name: "S", rows: [["A"]] }], level: 0 }));
    parts["xl/worksheets/sheet1.xml"] = strToU8(`<worksheet ${NS}><sheetData><row r="1"><c r="A1" t="s"><v>11999</v></c></row></sheetData></worksheet>`);
    parts["xl/sharedStrings.xml"] = strToU8(`<sst ${NS}>${"<si><t>x</t></si>".repeat(12_000)}</sst>`);
    // a workbook taken by its media type, without an extension in its name
    const strings = await read(zipSync(parts), "export", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    assert.equal(strings.code, "LIMIT_EXCEEDED", String(strings));
    assert.equal(strings.details.limit, "importCells");
    assert.equal(errorText(strings, "export", en, { lang: "en", locale: "en-US" }), "it has more than 11,000 different texts and formats (limits.importCells): load a smaller extract of it, or ask the people who run this application to raise it");
    assert.equal(errorText(strings, "export", de, { lang: "de", locale: "de-DE" }), "sie hat mehr als 11.000 verschiedene Texte und Formate (limits.importCells): eine kleinere Auswahl daraus laden oder die Betreiber dieser Anwendung bitten, die Grenze anzuheben");
    // a sheet whose values span too much stays rows x columns
    const wide = await read(makeXlsx({ sheets: [{ name: "S", rows: Array.from({ length: 1_200 }, (_, r) => Array.from({ length: 10 }, (_, c) => r * 10 + c)) }] }), "book.xlsx");
    assert.equal(wide.details?.limit, "importCells", String(wide));
    assert.equal(errorText(wide, "book.xlsx", en, { lang: "en", locale: "en-US" }), "it has more than 11,000 values (rows x columns) (limits.importCells): load a smaller extract of it, or ask the people who run this application to raise it");
});
