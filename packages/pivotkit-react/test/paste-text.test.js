// Text pasted into the report as data (paste-text.js): cells, lines of a text file and JSON are data,
// cells with a tab as their separator; a view or a link is none; and the texts of pasted data
// (import-labels.js: textsOf).
import { test } from "node:test";
import assert from "node:assert/strict";
import { isTable, pastedKind } from "../src/paste-text.js";
import { IMPORT_TEXTS, textsOf } from "../src/import-labels.js";

const CELLS = { kind: "data", type: "text/plain", separator: "\t" };

test("cells copied in a spreadsheet are read with a tab between values; lines of a text file leave the separator to the reader", () => {
    assert.deepEqual(pastedKind("Region\tSales\r\nNorth\t1,5\r\n"), CELLS);
    // one column of cells has no tab: the HTML table next to it says they are cells
    assert.deepEqual(pastedKind("Sales\n1,5\n2,5\n", true), CELLS);
    assert.deepEqual(pastedKind("Sales\n1,5\n2,5\n"), { kind: "data", type: "text/plain" });
    assert.deepEqual(pastedKind("Region;Sales\nNorth;1,5\n"), { kind: "data", type: "text/plain" });
    assert.deepEqual(pastedKind('[{"Region":"North","Sales":1.5}]'), { kind: "data", type: "application/json" });
});

test("a view or a link is no data, and white space is nothing", () => {
    assert.deepEqual(pastedKind('  {"format":"pivotkit-view","view":{}}\n'), { kind: "view" });
    for (const link of ["https://example.com/report#pivot=1.abc", "#pivot=1.abc", "#pivot-sales=1.abc", "1.eJyrVkrOz0nVUQ8x"]) {
        assert.deepEqual(pastedKind(link), { kind: "link" }, link);
    }
    // one number pasted is data, not the encoded view of a link
    assert.deepEqual(pastedKind("1.5"), { kind: "data", type: "text/plain" });
    // a column of addresses is data
    assert.deepEqual(pastedKind("Site\nhttps://example.com\nhttps://example.org\n"), { kind: "data", type: "text/plain" });
    assert.deepEqual(pastedKind(" \r\n\t "), { kind: "none" });
});

test("the clipboard's HTML says cells only when it is a table", () => {
    assert.equal(isTable('<html><body><table border=0 class="x"><tr><td>1,5</td></tr></table>'), true);
    assert.equal(isTable("<TABLE><tr><td>a</td></tr></TABLE>"), true);
    assert.equal(isTable("<p>Sales</p><tablet>"), false);
    assert.equal(isTable(""), false);
});

test("pasted data reads as pasted, not as a file, in every language; a file's texts stay", () => {
    for (const [lang, texts] of Object.entries(IMPORT_TEXTS)) {
        // each text of pasted data takes the place of a file's
        for (const key of Object.keys(texts.paste)) {
            assert.equal(typeof texts[key], "string", `${lang}: ${key}`);
            assert.equal(textsOf(texts, true)[key], texts.paste[key], `${lang}: ${key}`);
            assert.equal(textsOf(texts, false)[key], texts[key], `${lang}: ${key}`);
        }
    }
    assert.equal(textsOf(IMPORT_TEXTS.en, true).previewTitle, "Load pasted data");
});
