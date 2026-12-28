// What a cell of a workbook becomes: dates by the cell's format or as ISO text, truth values, text,
// and the cells that are refused because no workbook has them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { strToU8 } from "fflate";
import { computePivot, encode, toGrid } from "pivotkit-core";
import { toXlsx } from "pivotkit-core/export";
import { read, sheets } from "pivotkit-xlsx/reader";
import { isDateFormat } from "../src/date-format.js";
import { XLSXWRITER_CALC, makeXlsx } from "./make-xlsx.js";
import { MAIN, col, fileOf, makeXlsxWithSheet, rebuild, rejects } from "./workbooks.js";

const text = (address, value) => `<c r="${address}" t="inlineStr"><is><t>${value}</t></is></c>`;
/** A workbook with a column "n" of these cells: each a function of its address. */
const book = (cells, parts = {}) => fileOf(rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"]] }], level: 0 }), {
    "xl/worksheets/sheet1.xml": strToU8(`<worksheet xmlns="${MAIN}"><sheetData><row r="1">${text("A1", "n")}</row>${cells.map((cell, i) => `<row r="${i + 2}">${cell(`A${i + 2}`)}</row>`).join("")}</sheetData></worksheet>`),
    ...parts
}));
/** The cell with a 1 beside it: a row of empty cells is left out. */
const kept = (cell) => (address) => `${cell(address)}<c r="${address.replace("A", "B")}"><v>1</v></c>`;
const typed = (type, value) => (address) => `<c r="${address}" t="${type}"><v>${value}</v></c>`;

test("ISO dates without a zone are wall clock whatever the machine's zone is; with one they are UTC", () => {
    const cases = [
        ["2026-03-04T08:30:00", "2026-03-04T08:30:00"], ["2026-03-04", "2026-03-04"], ["2026-03-04 08:30", "2026-03-04T08:30:00"],
        ["2026-03-29T02:30:00", "2026-03-29T02:30:00"], ["2026-03-04T08:30:00Z", "2026-03-04T08:30:00"], ["2026-03-04T08:30:00+02:00", "2026-03-04T06:30:00"]
    ];
    const script = `
        import { read, sheets } from "pivotkit-xlsx/reader";
        const file = new File([Buffer.from(process.env.BOOK, "base64")], "b.xlsx");
        console.log(JSON.stringify((await read(file)).data[0]));
    `;
    for (const [written, value] of cases) {
        const sheet = `<worksheet xmlns="${MAIN}"><sheetData><row r="1">${text("A1", "n")}</row><row r="2">${typed("d", written)("A2")}</row></sheetData></worksheet>`;
        const bytes = rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"]] }], level: 0 }), { "xl/worksheets/sheet1.xml": strToU8(sheet) });
        for (const TZ of written === cases[0][0] ? ["UTC", "Europe/Berlin", "America/New_York"] : ["Europe/Berlin"]) {
            const run = spawnSync(process.execPath, ["--input-type=module", "-e", script], { cwd: fileURLToPath(new URL(".", import.meta.url)), encoding: "utf8", env: { ...process.env, TZ, BOOK: Buffer.from(bytes).toString("base64") } });
            assert.equal(run.status, 0, run.stderr);
            assert.deepEqual(JSON.parse(run.stdout), [value], `${written} in ${TZ}`);
        }
    }
});

test("which number formats show a date", () => {
    for (const id of [14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47]) assert.equal(isDateFormat(id, undefined), true, `built-in ${id}`);
    for (const id of [0, 1, 2, 9, 10, 11, 12, 13, 37, 38, 48, 49]) assert.equal(isDateFormat(id, undefined), false, `built-in ${id}`);
    for (const code of ["yyyy-mm-dd", "[h]:mm", "[$-407]d. mmmm yyyy", "m/d/yy h:mm AM/PM", '"on" dd.mm.', "mm:ss.0", "yyyymmdd", "hhmm", "ggge", 'ggge"\u5e74"m"\u6708"', "[$-41E]d mmm bbbb", "yyyy-mm-dd;@", "yyyy;0", '[=0]"";yyyy-mm-dd', "y".repeat(255)]) assert.equal(isDateFormat(200, code), true, code);
    for (const code of ["General", "0.00", "#,##0 [$EUR]", '0 "days"', "0\\d", "[Red]0", "0.00E+00", "@", "[Red]0;yyyy", "General;yyyy", `${"y".repeat(254)}0`]) assert.equal(isDateFormat(200, code), false, code);
});

test("truth values, text and empty cells as other programs write them", async () => {
    const values = async (...cells) => col(await read(book(cells), { types: { n: "string" } }), "n");
    assert.deepEqual(await values(typed("b", 1), typed("b", "true"), typed("b", " 0 "), typed("b", "false")), ["true", "true", "false", "false"]);
    // Excel's own escapes, CDATA, runs without their phonetic text
    assert.deepEqual(await values(typed("str", "a_x0041_b"), (a) => `<c r="${a}" t="inlineStr"><is><t><![CDATA[<x>]]></t></is></c>`, (a) => `<c r="${a}" t="inlineStr"><is><r><t>a</t></r><rPh sb="0" eb="1"><t>no</t></rPh><r><t>b</t></r></is></c>`), ["aAb", "<x>", "ab"]);
    // a text without a type, and cells and rows without an address
    const t = await read(fileOf(rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"]] }], level: 0 }), {
        "xl/worksheets/sheet1.xml": strToU8(`<worksheet xmlns="${MAIN}"><sheetData><row><c t="inlineStr"><is><t>n</t></is></c><c><is><t>m</t></is></c></row><row><c><v>1</v></c><c><v>2</v></c></row></sheetData></worksheet>`)
    })));
    assert.deepEqual([t.columns, t.data], [["n", "m"], [[1], [2]]]);
});

test("a cell that names no format has the first one of the workbook", async () => {
    const styles = (first) => strToU8(`<styleSheet xmlns="${MAIN}"><cellXfs><xf numFmtId="${first}"/><xf numFmtId="0"/></cellXfs></styleSheet>`);
    const cells = [(a) => `<c r="${a}"><v>45000</v></c>`];
    assert.deepEqual((await read(book(cells, { "xl/styles.xml": styles(14) }))).data[0], ["2023-03-15"]);
    assert.deepEqual((await read(book(cells, { "xl/styles.xml": styles(0) }))).data[0], [45_000]);
});

test("a day the calendar does not have is refused, never read as another day", async () => {
    for (const day of ["2024-02-30", "2023-02-29", "2024-04-31T10:00:00", "2024-13-01"]) await rejects(read(book([typed("d", day)])), "DAMAGED", (e) => e.message.includes(`the cell A2 with the date "${day}"`));
    assert.deepEqual((await read(book([typed("d", "2024-02-29")]))).data[0], ["2024-02-29"]);
});

test("a number is read in every way a workbook writes one", async () => {
    const written = ["1", "-1.5", "+2", ".5", "5.", "1E3", "1.5e-3", "-0.1E+2", " 7 ", "007"];
    assert.deepEqual(col(await read(book(written.map((value) => typed("n", value)))), "n"), [1, -1.5, 2, 0.5, 5, 1000, 0.0015, -10, 7, 7]);
});

test("a number in a date format that is no date is an empty cell with a note, and the column stays one of dates", async () => {
    const styles = { "xl/styles.xml": strToU8(`<styleSheet xmlns="${MAIN}"><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>`) };
    const date = (serial) => (address) => `<c r="${address}" s="1"><v>${serial}</v></c>`;
    const t = await read(book([46_000, 2_958_465, 2_958_466, 1e300, -1e7, -693_593].map(date), styles));
    assert.deepEqual(col(t, "n"), ["2025-12-09", "9999-12-31", "0001-01-01"]);
    assert.equal(t.notes.find((n) => n.code === "ERROR_CELLS")?.params.count, 3);
});

test("a negative number in a date format is a day before 1900, no date with a time, and a number where the format has a section for it", async () => {
    const codes = ["yyyy-mm-dd", "yyyy-mm-dd;@", "yyyy-mm-dd;;", "[h]:mm", "yyyy-mm-dd;-#,##0", "yyyy-mm-dd;General", "yyyy-mm-dd;[Red]dd.mm."];
    const styles = { "xl/styles.xml": strToU8(`<styleSheet xmlns="${MAIN}"><numFmts>${codes.map((code, i) => `<numFmt numFmtId="${200 + i}" formatCode="${code}"/>`).join("")}</numFmts><cellXfs>${codes.map((_, i) => `<xf numFmtId="${200 + i}"/>`).join("")}</cellXfs></styleSheet>`) };
    const values = async (serial, parts) => {
        const t = await read(book(codes.map((_, i) => kept((address) => `<c r="${address}" s="${i}"><v>${serial}</v></c>`)), parts), { types: { n: "string" } });
        return [col(t, "n"), t.notes.find((n) => n.code === "ERROR_CELLS")?.params.count];
    };
    const before = "1850-05-05";
    assert.deepEqual(await values(-18_136, styles), [[before, before, before, before, "-18136", "-18136", before], undefined]);
    assert.deepEqual(await values(-5.5, styles), [[null, null, null, null, "-5.5", "-5.5", null], 5]);
    // Excel shows negative dates in the 1904 system
    const workbook = strToU8(`<workbook xmlns="${MAIN}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><workbookPr date1904="1"/><sheets><sheet name="S" sheetId="1" r:id="rId1"/></sheets></workbook>`);
    const day = "1903-12-27";
    assert.deepEqual(await values(-5, { ...styles, "xl/workbook.xml": workbook }), [[day, day, day, day, "-5", "-5", day], undefined]);
});

test("a number format of the workbook counts only where its number is not one of Excel's own", () => {
    assert.equal(isDateFormat(0, "yyyy"), false);
    assert.equal(isDateFormat(99, "yyyy"), false);
    assert.equal(isDateFormat(100, "yyyy"), true);
});

test("a cell no workbook has is refused with its address, never read as something else", async () => {
    const refused = (cell, what) => rejects(read(book([typed("n", 1), cell])), "DAMAGED", (e) => e.message.includes(what) && e.message.includes("A3") || assert.fail(e.message));
    await refused(typed("n", "abc"), 'the number "abc"');
    for (const number of ["0x1F", "0b11", "0o7", "Infinity", "-Infinity", "1e999", "1_000", "1,5", "1 2", "."]) await refused(typed("n", number), `the number "${number}"`);
    await refused(typed("b", "2"), 'the truth value "2"');
    await refused(typed("d", "04.03.2026"), 'the date "04.03.2026"');
    await refused(typed("zz", "1"), 'the type "zz"');
    await refused(typed("s", "x"), 'the shared string "x"');
    await refused(typed("s", "99"), "names the shared string 99");
    await refused((a) => `<c r="${a}" s="99"><v>1</v></c>`, 'the cell format "99"');
    await refused((a) => `<c r="${a}"><v>1</v><v>2</v></c>`, "two values");
    await refused((a) => `<c r="${a}" t="inlineStr"><is><t>a</t></is><is><t>b</t></is></c>`, "two texts");
    await refused((a) => `<c r="${a}"/><c r="${a}"/>`, "the cell A3 after A3");
});

test("many empty elements in a cell, a row and a text are refused or read in linear time", { timeout: 20_000 }, async () => {
    const many = 300_000;
    await rejects(read(book([(a) => `<c r="${a}">${"<v/>".repeat(many)}</c>`])), "DAMAGED", (e) => /two values/.test(e.message));
    const runs = await read(book([(a) => `<c r="${a}" t="inlineStr"><is>${"<r><t/></r>".repeat(many)}<r><t>x</t></r></is></c>`]));
    assert.deepEqual(col(runs, "n"), ["x"]);
});

test("Excel's _xHHHH_ escapes are decoded once, in every kind of text and in the sheet's name", async () => {
    const cases = [
        ["_x005F_x0041_", "_x0041_"], ["id_x005F_x0041_b", "id_x0041_b"], ["a_x0041_b", "aAb"], ["_x005F_x005F_", "_x005F_"],
        ["_x0041_x0042_", "Ax0042_"], ["_x41_ _X0041_ _x004G_", "_x41_ _X0041_ _x004G_"],
        // cleaned like the same characters written plainly
        ["a_x000D__x000A_b", "a b"], ["a_x202E_b_x0000_c_xD800_", "abc"], ["a&#95;x0041_b", "aAb"]
    ];
    const name = "id_x005F_x0041_b";
    const kinds = {
        "a shared string": (raw, i) => (a) => `<c r="${a}" t="s"><v>${i}</v></c>`,
        "an inline string": (raw) => (a) => `<c r="${a}" t="inlineStr"><is><t>${raw}</t></is></c>`,
        "runs that split an escape": (raw) => (a) => `<c r="${a}" t="inlineStr"><is><r><t>${raw.slice(0, 1)}</t></r><r><t>${raw.slice(1)}</t></r></is></c>`,
        "a formula's text": (raw) => (a) => `<c r="${a}" t="str"><v>${raw}</v></c>`
    };
    const base = makeXlsx({ sheets: [{ name, rows: [["A"]] }], level: 0 });
    const strings = strToU8(`<sst xmlns="${MAIN}">${cases.map(([raw]) => `<si><t>${raw}</t></si>`).join("")}</sst>`);
    for (const [kind, cell] of Object.entries(kinds)) {
        const file = fileOf(rebuild(base, {
            "xl/worksheets/sheet1.xml": strToU8(`<worksheet xmlns="${MAIN}"><sheetData><row r="1">${text("A1", "n")}</row>${cases.map(([raw], i) => `<row r="${i + 2}">${cell(raw, i)(`A${i + 2}`)}</row>`).join("")}</sheetData></worksheet>`),
            "xl/sharedStrings.xml": strings
        }));
        assert.deepEqual((await sheets(file)).map((s) => s.name), ["id_x0041_b"]);
        // by the name the list gives
        const table = await read(file, { sheet: "id_x0041_b", types: { n: "string" } });
        assert.deepEqual(table.data[0], cases.map(([, value]) => value), kind);
    }
});

test("a value where the cell's type has no place for it is refused, never read as an empty cell", async () => {
    for (const [type, inside, place] of [["inlineStr", "<v>x</v>", "v"], ["inlineStr", "<is><t/></is><v>0</v>", "v"], ["s", "<is><t>x</t></is>", "is"], ["n", "<is><t>5</t></is>", "is"], ["b", "<v/><is><t>1</t></is>", "is"], ["str", "<is><t>x</t></is>", "is"]]) {
        await rejects(read(book([typed("n", 1), (a) => `<c r="${a}" t="${type}">${inside}</c>`])), "DAMAGED", (e) => e.message.includes(`the cell A3 with a value in <${place}>, where the type "${type}" has none`) || assert.fail(e.message));
    }
    // nothing is lost: an empty cell, and a formula that was saved without its value
    const empty = ['t="inlineStr"/>', 't="inlineStr"><v></v></c>', 't="s"/>', 't="n"><is/></c>', "><f>1+1</f></c>", 't="str"><f>A1</f><v></v></c>'];
    assert.deepEqual(col(await read(book([...empty.map((rest) => (a) => `<c r="${a}" ${rest}`).map(kept), typed("n", 1)])), "n"), [...empty.map(() => null), 1]);
});

test("a cell without a value that holds a text elsewhere is refused, and so is an element inside a value", async () => {
    const cases = [
        ['t="inlineStr"><t>x</t>', "<t> where none belongs"], ["><t>5</t>", "<t> where none belongs"], ['t="inlineStr"><r><t>x</t></r>', "<r> where none belongs"],
        [">5", "the cell A2 with a text outside"], ['t="s">x', "the cell A2 with a text outside"], ['t="inlineStr"><is>x</is>', "the cell A2 with a text outside"], ['t="inlineStr"><is><r>x</r></is>', "the cell A2 with a text outside"],
        ["><v><t>5</t></v>", "<t> inside a text"], ["><v>1<e>2</e></v>", "<e> inside a text"], ['t="inlineStr"><is><t>a<b>x</b></t></is>', "<b> inside a text"]
    ];
    for (const [rest, what] of cases) await rejects(read(book([kept((a) => `<c r="${a}" ${rest}</c>`)])), "DAMAGED", (e) => e.message.includes(what) || assert.fail(`${rest}: ${e.message}`));
    const strings = (item) => read(book([kept(typed("s", 0))], { "xl/sharedStrings.xml": strToU8(`<sst xmlns="${MAIN}">${item}</sst>`) }));
    for (const [item, what] of [["<si>x</si>", "the shared string 0 with a text outside"], ["<si><r>x</r></si>", "the shared string 0 with a text outside"], ["<si><t>a<b>x</b></t></si>", "<b> inside a text"]]) {
        await rejects(strings(item), "DAMAGED", (e) => e.message.includes(what) || assert.fail(`${item}: ${e.message}`));
    }
    // a text outside beside a value is left out, and says nothing about the cell after it
    assert.deepEqual((await read(book([(a) => `<c r="${a}">x<v>5</v></c>`, kept((a) => `<c r="${a}"/>`)]))).raw[0], [5, null]);
    // white space between the elements is no text, and what an extension adds to a cell is none either
    const table = await read(book([(a) => `<c r="${a}">\n <v>1</v>\n</c>`, kept((a) => `<c r="${a}">\n <extLst><ext>x</ext></extLst></c>`), (a) => `<c r="${a}" t="inlineStr"> <is> <r> <t>2</t> </r> </is> </c>`]));
    assert.deepEqual(table.raw[0], [1, null, "2"]);
});

test("formulas saved without a result are empty and counted; one whose result is an empty text is not", async () => {
    const count = (t) => t.notes.find((n) => n.code === "FORMULAS_WITHOUT_VALUE")?.params.count;
    // as ImportExcel writes them (EPPlus, without -Calculate), and with -Calculate
    const exported = (value) => fileOf(makeXlsx({ sheets: [{ name: "Sheet1", rows: [["Item", "Units", "Price", "Total"], ...[1, 2, 3].map((n) => [`A${n}`, n, 2.5, { formula: `B${n + 1}*C${n + 1}`, value: value?.(n) }])] }] }));
    const table = await read(exported());
    assert.deepEqual([col(table, "Total"), count(table)], [[null, null, null], 3]);
    assert.equal(table.notes.at(-1).message, "Formulas without a saved result are empty: 3. Open the file in Excel, save it, then import it again.");
    const calculated = await read(exported((n) => n * 2.5));
    assert.deepEqual([col(calculated, "Total"), count(calculated)], [[2.5, 5, 7.5], undefined]);

    const some = (xml) => `<mc:AlternateContent xmlns:mc="urn:mc"><mc:Choice Requires="y">${xml}</mc:Choice></mc:AlternateContent>`;
    for (const [rest, counted] of [
        ["><f>1+1</f></c>", 1], ["><f>1+1</f><v/></c>", 1], ['><f t="shared" si="0"/></c>', 1], ['t="str"><f>A1</f></c>', 1], ['t="b"><f>A1</f><v></v></c>', 1],
        ['t="str"><f>""</f><v></v></c>', undefined], ['t="str"><f>""</f><v/></c>', undefined], ['t="inlineStr"><f>""</f><is><t/></is></c>', undefined], ["><f>1+1</f><v>2</v></c>", undefined],
        ['t="e"><f>1/0</f></c>', undefined], [`><f>1+1</f>${some("<v>2</v>")}</c>`, undefined], ["/>", undefined]
    ]) {
        assert.equal(count(await read(book([kept((a) => `<c r="${a}" ${rest}`)]))), counted, rest);
    }
});

test("formulas that all have the placeholder 0 of XlsxWriter are counted; a 0 that may be a result is not", async () => {
    const notes = (t) => t.notes.filter((n) => n.code.startsWith("FORMULAS_")).map((n) => [n.code, n.params.count]);
    const totals = (calcPr, ...values) => read(fileOf(makeXlsx({ calcPr, sheets: [{ name: "Sheet1", rows: [["Item", "Units", "Total"], ...values.map((value, i) => [`A${i}`, i, { formula: `B${i + 2}*2`, value }])] }] })));
    const table = await totals(XLSXWRITER_CALC, 0, 0, 0);
    assert.deepEqual([col(table, "Total"), notes(table)], [[0, 0, 0], [["FORMULAS_ALL_ZERO", 3]]]);
    assert.equal(table.notes.at(-1).message, "All 3 formulas have 0 saved as their result. The values may be missing. Open the file in Excel, save it, then import it again.");
    assert.equal((await totals(XLSXWRITER_CALC, 0)).notes.at(-1).message, "The only formula has 0 saved as its result. The value may be missing. Open the file in Excel, save it, then import it again.");
    for (const [what, calcPr, values, expected] of [
        ["results given", XLSXWRITER_CALC, [2, 4, 6], []],
        ["some results 0", XLSXWRITER_CALC, [2, 0, 0], []],
        ["true zeros of ImportExcel", '<calcPr fullCalcOnLoad="1" />', [0, 0, 0], []],
        ["true zeros of Excel", '<calcPr calcId="191029"/>', [0, 0, 0], []],
        ["true zeros of Excel 2007, which has the same engine", '<calcPr calcId="124519"/>', [0, 0, 0], []],
        ["no calcPr", "", [0, 0, 0], []],
        ["openpyxl, which saves no result", XLSXWRITER_CALC, [undefined, undefined], [["FORMULAS_WITHOUT_VALUE", 2]]],
        ["some without a result", XLSXWRITER_CALC, [0, undefined], [["FORMULAS_WITHOUT_VALUE", 1]]],
        ["no formula", XLSXWRITER_CALC, [], []]
    ]) assert.deepEqual(notes(await totals(calcPr, ...values)), expected, what);
    // a placeholder in a date format, which is 1899-12-30 or no date, is one too; a formula with an error has a result
    const mixed = (rest) => read(fileOf(rebuild(makeXlsx({ calcPr: XLSXWRITER_CALC, sheets: [{ name: "S", rows: [["n"]] }], level: 0 }), { "xl/worksheets/sheet1.xml": strToU8(`<worksheet xmlns="${MAIN}"><sheetData><row r="1">${text("A1", "n")}${text("B1", "m")}</row><row r="2"><c r="A2"><f>1</f><v>0</v></c><c r="B2" ${rest}</c></row></sheetData></worksheet>`) })));
    assert.deepEqual(notes(await mixed('s="1"><f>1</f><v>0</v>')), [["FORMULAS_ALL_ZERO", 2]]);
    assert.deepEqual(notes(await mixed('t="e"><f>1/0</f><v>#DIV/0!</v>')), []);
});

test("formulas without a result count wherever their row is, also where no other cell has a value", async () => {
    const f = (address) => `<c r="${address}"><f>1+1</f></c>`;
    const one = (address) => `<c r="${address}"><v>1</v></c>`;
    const head = text("A1", "n") + text("B1", "m");
    const file = (rows) => fileOf(makeXlsxWithSheet(`<worksheet xmlns="${MAIN}"><sheetData>${rows.map((cells, i) => `<row r="${i + 1}">${cells}</row>`).join("")}</sheetData></worksheet>`));
    for (const [what, rows, rowCount, count] of [
        ["a header and formulas", [head, f("A2") + f("B2"), f("A3") + f("B3")], 0, 4],
        ["one row with a value, formulas below", [head, one("A2") + f("B2"), f("A3") + f("B3"), f("A4") + f("B4")], 1, 5],
        ["a row of totals", [head, one("A2") + one("B2"), one("A3") + one("B3"), f("B4")], 2, 1],
        ["one computed column alone", [text("A1", "n"), f("A2"), f("A3")], 0, 2],
        ["formulas only", [f("A1") + f("B1"), f("A2") + f("B2")], 0, 4],
        ["rows with values between them", [head, f("B2"), one("A3"), f("B4"), one("A5") + f("B5"), f("B6")], 2, 4],
        ["a column without a name", [text("A1", "n"), one("A2") + f("C2")], 1, 1]
    ]) {
        const table = await read(file(rows));
        assert.deepEqual([table.rowCount, table.notes.find((n) => n.code === "FORMULAS_WITHOUT_VALUE")?.params.count], [rowCount, count], what);
    }
});

test("formulas without a result beyond the column limit are read past, without a number for each", async () => {
    // a cell without an address stands beside the one before
    const row = `<row>${"<c><f/></c>".repeat(100_000)}</row>`;
    const sheet = (...rows) => fileOf(makeXlsxWithSheet(`<worksheet xmlns="${MAIN}"><sheetData>${rows.join("")}</sheetData></worksheet>`));
    const limits = { columns: 2, rows: 10, importCells: 20 };
    for (const rows of [[row], [row, "<row><c><v>1</v></c></row>"], [`<row>${text("A1", "n")}</row>`, row, row]]) {
        const table = await read(sheet(...rows), { limits });
        assert.equal(table.notes.find((n) => n.code === "FORMULAS_WITHOUT_VALUE").params.count, 2 * rows.filter((x) => x === row).length);
    }
});

test("a table keeps its texts, not the parts of the workbook they are from", () => {
    const run = spawnSync(process.execPath, ["--expose-gc", "--input-type=module", "-e", `
        import { strToU8 } from "fflate";
        import { read } from "pivotkit-xlsx/reader";
        import { makeXlsx } from "./make-xlsx.js";
        import { MAIN, rebuild } from "./workbooks.js";
        const far = "<e/>".repeat(250_000);
        const each = (one) => Array.from({ length: 30 }, (_, i) => one(i) + far).join("");
        const sheet = (rows) => strToU8(\`<worksheet xmlns="\${MAIN}"><sheetData><row><c t="str"><v>n</v></c></row>\${rows}</sheetData></worksheet>\`);
        const kinds = {
            str: () => ({ "xl/worksheets/sheet1.xml": sheet(each((i) => \`<row><c t="str"><v>the text of cell \${i}</v></c></row>\`)) }),
            inline: () => ({ "xl/worksheets/sheet1.xml": sheet(each((i) => \`<row><c t="inlineStr"><is><t>the text of cell \${i}</t></is></c></row>\`)) }),
            shared: () => ({
                "xl/worksheets/sheet1.xml": sheet(Array.from({ length: 30 }, (_, i) => \`<row><c t="s"><v>\${i}</v></c></row>\`).join("")),
                "xl/sharedStrings.xml": strToU8(\`<sst xmlns="\${MAIN}">\${each((i) => \`<si><t>the text of cell \${i}</t></si>\`)}</sst>\`)
            })
        };
        const base = makeXlsx({ sheets: [{ name: "S", rows: [["A"]] }], level: 0 });
        const tables = [];
        const used = async (kind) => {
            tables.push(await read(rebuild(base, kinds[kind]())));
            await new Promise((resolve) => setTimeout(resolve, 10));
            globalThis.gc();
            return process.memoryUsage().heapUsed;
        };
        let before = await used("str");
        const grown = {};
        for (const kind of Object.keys(kinds)) {
            const now = await used(kind);
            grown[kind] = Math.round((now - before) / 1e6);
            before = now;
        }
        console.log(JSON.stringify([tables.map((t) => t.rowCount), grown]));
    `], { cwd: fileURLToPath(new URL(".", import.meta.url)), encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    const [rows, grown] = JSON.parse(run.stdout);
    assert.deepEqual(rows, [30, 30, 30, 30]);
    // the XML of each has 30 MB
    for (const [kind, mb] of Object.entries(grown)) assert.ok(mb < 5, `${kind}: ${mb} MB`);
});

test("a cell without a type that holds a value and an inline text has the value", async () => {
    const sheet = (cell) => fileOf(makeXlsxWithSheet(`<worksheet xmlns="${MAIN}"><sheetData><row r="1">${text("A1", "n")}</row><row r="2">${cell}</row></sheetData></worksheet>`));
    for (const [cell, value] of [['<c r="A2"><v>7</v><is><t>x</t></is></c>', 7], ['<c r="A2"><is><t>x</t></is><v>7</v></c>', 7], ['<c r="A2"><is><t>x</t></is></c>', "x"], ['<c r="A2" t="inlineStr"><v>7</v><is><t>x</t></is></c>', "x"]]) {
        assert.deepEqual((await read(sheet(cell))).data, [[value]], cell);
    }
});

test("texts that look like Excel's escapes come back from pivotkit's own export as they were, and so does the sheet's name", async () => {
    const texts = ["id_x0041_b", "_x000D_", "_x005F_", "_x0041_x0042_", "a_b", "_x41_"];
    for (const name of ["id_x0041_b", "_x000D_"]) {
        const grid = toGrid(computePivot(encode(texts.map((text) => ({ [name]: text }))), { rows: [name], values: [{ agg: "count" }] }));
        const file = new File([toXlsx(grid, { sheetName: name })], "export.xlsx");
        assert.deepEqual((await sheets(file)).map((s) => s.name), [name]);
        const table = await read(file, { sheet: name });
        assert.equal(table.columns[0], name);
        assert.deepEqual(table.data[0].filter((text) => texts.includes(text)).sort(), [...texts].sort());
    }
});
