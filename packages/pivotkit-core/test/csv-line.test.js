// The formula guard of a CSV or TSV line (csv-line.js), read as a spreadsheet reads the file: at the
// file's separator and at every other one it may split at.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { computePivot, encode, toGrid } from "../src/index.js";
import { dataToCsv, dataToCsvBytes, dataToCsvParts, rowsToCsv, rowsToCsvBytes, toCsv, toCsvBytes, toTsv } from "../src/export.js";
import { readFile } from "../src/import.js";
import { guardedFirstLine, guardedLine, plainLine } from "../src/csv-line.js";
import { libreOfficeCells } from "./libreoffice-csv.js";
import { cpuClock } from "../../../tests/cpu-time.js";

/** Texts with what a file holds of them, apart from this test so that other projects can use them. */
const VALUES = JSON.parse(readFileSync(new URL("./formula-guard-values.json", import.meta.url), "utf8"));

/**
 * The cells a program reads. A quote opens a quoted cell at the start of a cell, for `blanks` also
 * after blanks. `keepsBreaks` is false for a program that ends a line inside quotes too.
 */
function cellsOf(file, separators, { blanks = false, keepsBreaks = true } = {}) {
    const cells = [];
    for (let i = 0; i < file.length; i++) {
        let cell = "";
        let opened = false;
        for (; i < file.length && !separators.includes(file[i]) && !/[\r\n]/.test(file[i]); i++) {
            if (file[i] !== '"' || opened || !(cell === "" || (blanks && cell.trim() === ""))) {
                cell += file[i];
                continue;
            }
            opened = true;
            cell = "";
            for (i++; i < file.length && (keepsBreaks || !/[\r\n]/.test(file[i])); i++) {
                if (file[i] !== '"') cell += file[i];
                else if (file[i + 1] === '"') cell += file[i++];
                else break;
            }
            if (!keepsBreaks && /[\r\n]/.test(file[i])) break;
        }
        cells.push(cell);
    }
    return cells;
}

/**
 * Whether the cell can do something as a formula: it starts with "=", or with a sign or @ and calls a
 * function, starts a program or reads another sheet or file. What a text in quotes after the file's own
 * separator holds is a string to it. A "|" the file is written with starts a program only after a name:
 * behind the number -5 it starts none.
 */
function runs(cell, own) {
    const text = cell.replace(/^[\s\u200b]+/, "");
    const outside = text.replace(/"(?:[^"]|"")*(?:"|$)/g, (quoted, at) => (text.slice(0, at).endsWith(own) ? "0" : quoted)).replace(own.includes("|") ? /(?<![A-Za-z]\s*)\|/g : /$^/, ",");
    return text[0] === "=" || (/^[+\-@]/.test(text) && /[A-Za-z]\s*\(|[|![#]/.test(outside));
}

const SPLITS = [",", ";", "\t", "|", ",;", ",;\t|"];
const PROGRAMS = [{}, { blanks: true }, { keepsBreaks: false }];

/** The programs' ways to read a file into cells: a quote as cellsOf takes it, and as LibreOffice does. */
const READERS = [...PROGRAMS.map((program) => ({ name: JSON.stringify(program), read: (file, split) => cellsOf(file, split, program) })), { name: "LibreOffice", read: libreOfficeCells }];

/** The cells of a file that some program runs. */
const formulasIn = (file, own) => SPLITS.flatMap((split) => READERS.flatMap(({ name, read }) => read(file, split).filter((cell) => runs(cell, own)).map((cell) => JSON.stringify({ split, name, cell }))));

/** Every text of up to `length` of the characters. */
const textsOf = (characters, length) => (length === 0 ? [""] : textsOf(characters, length - 1).flatMap((t) => (t.length === length - 1 ? [t, ...characters.map((c) => t + c)] : [t])));

/** Separators a file is written with; the last ones have a character another program splits at. */
const OWN = [",", ";", "\t", "|", "; ", ", ", " | "];

const CRITICAL = ["a", "=", "-", "F(1)", ",", ";", "\t", "\n", '"', " "];

test("the test's reader sees what a spreadsheet would run", () => {
    assert.deepEqual(cellsOf('1,"a,;"\r\n-2,F(1);x', ";"), ['1,"a,', "\r\n-2,F(1);x"]);
    for (const file of ["1,Meet;=2+3", "-5,2+F(1)", '1,"a,;"\r\n-2,F(1);x', '1,"a,;"\r\n"x;=1",2', 'x,"a\n=1"', "a;-1,5+F(1);z", "\t-5\t*F(1)"]) {
        assert.notDeepEqual(formulasIn(file, ","), [], file);
    }
    assert.deepEqual(formulasIn('-5,"2+F(1)",3\r\n-5%,x;-2+A1', ","), []);
});

test("no combination of separators, quotes and formulas gets through, also across cells and lines", () => {
    const texts = textsOf(CRITICAL, 2);
    for (const own of OWN) {
        for (const first of ["1", "-5", "", " "]) {
            for (const a of texts) {
                // every second text in one file: across cells, and across lines into the next number
                const file = texts.map((b) => `${guardedLine([first, a, b], own)}\r\n${guardedLine([a, "-5", b], own)}\r\n`);
                if (formulasIn(file.join(""), own).length) {
                    for (const [i, lines] of file.entries()) {
                        assert.deepEqual(formulasIn(`${lines}-2${own}"*F(1)"`, own), [], JSON.stringify({ own, first, a, b: texts[i], lines }));
                    }
                    assert.fail(JSON.stringify({ own, first, a }));
                }
            }
        }
    }
});

test("no text of three critical characters gets through, first in the line and after a cell", () => {
    for (const own of OWN) {
        for (const text of textsOf(CRITICAL, 3)) {
            const file = `${guardedLine([text, "x"], own)}\r\n${guardedLine(["x", text], own)}\r\n${guardedLine(["-2", "*F(1)"], own)}\r\n`;
            assert.deepEqual(formulasIn(file, own), [], JSON.stringify({ own, text, file }));
        }
    }
});

test("a text that ends with another program's separator does not take in the lines after it", () => {
    for (const own of [",", ";", "\t", "|"]) {
        for (const text of textsOf(CRITICAL.filter((c) => c !== "\n"), 3)) {
            const file = `${guardedLine(["1", text], own)}\r\n${guardedLine([text, "x"], own)}\r\n2${own}y\r\n`;
            const joined = SPLITS.flatMap((split) => [cellsOf, libreOfficeCells].flatMap((read) => read(file, split).filter((cell) => /[\r\n]/.test(cell))));
            assert.deepEqual(joined, [], JSON.stringify({ own, text, file }));
        }
    }
});

/** The second cell of a line, as a program reads it that splits at the file's separator. */
const secondOf = (line, own = ",") => cellsOf(line, own)[1];

test("the list of values: what gets a ', and what stays as it is", () => {
    for (const { text, written } of [...VALUES.atStart.marked, ...VALUES.inside.marked]) {
        assert.equal(secondOf(guardedLine(["x", text], ",")), written);
    }
    for (const text of [...VALUES.atStart.kept, ...VALUES.inside.kept]) {
        assert.equal(secondOf(guardedLine(["x", text], ",")), text);
    }
    for (const { cells, written } of VALUES.lines) {
        assert.deepEqual(cellsOf(guardedLine(cells, ","), ","), written);
    }
    // the same first in a line
    for (const { text, written } of [...VALUES.atStart.marked, ...VALUES.inside.marked]) {
        assert.equal(cellsOf(guardedLine([text, "x"], ","), ",")[0], written);
    }
    for (const text of [...VALUES.atStart.kept, ...VALUES.inside.kept]) {
        assert.equal(cellsOf(guardedLine([text, "x"], ","), ",")[0], text);
    }
});

test("inside a text, a cell that another program starts is read to its end, past the closing quote", () => {
    // the bracket, or the whole call, stands in a later cell
    assert.equal(guardedLine(["1", "a;-SUM", "(A1)"], ","), "1,a;-SUM,(A1)");
    assert.equal(guardedLine(["1", "a;-1", "F(1)"], ","), "1,a;'-1,F(1)");
    assert.equal(guardedLine(["1", "a;-1", "b", "x!A1"], ","), "1,a;'-1,b,x!A1");
    // the next separator of that program, or the line's end, ends it
    assert.equal(guardedLine(["1", "a;-1;b", "F(1)"], ","), "1,a;-1;b,F(1)");
    assert.equal(guardedLine(["1", "a;-1\nb", "F(1)"], ","), '1,"a;-1\nb",F(1)');
    // for a program that splits at "|" it goes on past the ";"
    assert.equal(guardedLine(["1", "a|-1;b", "F(1)"], ","), "1,a|'-1;b,F(1)");
    // some programs end a line inside quotes: after it the file's own separator starts a cell too
    assert.equal(guardedLine(["1", "a\nb,-F(1)"], ","), `1,"a\nb,'-F(1)"`);
    // a program that splits at the ";" of "; " finds a blank before the quote
    assert.equal(guardedLine(["1", "a; =1"], "; "), `1; "a; '=1"`);
    assert.equal(guardedLine(["1", "a,=2+3"], ";"), "1;a,'=2+3");
    // a file written with "|": to a program that splits at ";" that sign starts a program (DDE), in the
    // text and between the cells
    assert.equal(guardedLine(["1", ";-cmd|y"], "|"), `1|";'-cmd|y"`);
    assert.equal(guardedLine(["1", "a;-cmd", "y"], "|"), "1|a;'-cmd|y");
    assert.equal(guardedLine(["1", "a; -5;b", "y"], "|"), "1|a; -5;b|y");
});

test("the first line of a file: no sep= that sets the separator, and no ID that says SYLK", () => {
    for (const name of ["sep=:", "SEP=;", "Sep=", "sep=,x", " sep=|", "\u200bsep=;", "\uff53ep=;"]) {
        for (const bom of [true, false]) {
            const line = guardedFirstLine([name, "N"], ",", bom);
            assert.equal(cellsOf(line, ",")[0], `'${name}`);
        }
        assert.equal(cellsOf(guardedFirstLine(["N", name], ",", true), ",")[1], name);
    }
    assert.equal(guardedFirstLine(["separator", "sep"], ",", true), "separator,sep");
    assert.equal(guardedFirstLine(["ID", "Name"], ",", false), '"ID",Name');
    assert.equal(guardedFirstLine(["IDENT;x", "Name"], ",", false), '"IDENT;x",Name');
    assert.equal(guardedFirstLine(["ID,1", "Name"], ",", false), '"ID,1",Name');
    assert.equal(guardedFirstLine(["ID", "Name"], ",", true), "ID,Name");
    assert.equal(guardedFirstLine(["Id", "Name"], ",", false), "Id,Name");
    // every export: the first line only, and the byte order mark decides about ID
    const decode = (bytes) => new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
    for (const [name, bare, marked] of [["ID", '"ID"\r\n', "\uFEFFID\r\n"], ["sep=:", "'sep=:\r\n", "\uFEFF'sep=:\r\n"]]) {
        const data = encode([{ [name]: name }, { [name]: "x" }]);
        const grid = toGrid(computePivot(data, { rows: [name], values: [{ agg: "count" }] }), { locale: "en-US" });
        const start = (text) => text.replace(/[,\r].*$/s, "\r\n");
        for (const [text, first] of [
            [toCsv(grid), bare], [toCsv(grid, { flatHeader: true }), bare], [rowsToCsv(data, [0, 1]), bare], [dataToCsv(data), bare],
            [decode(toCsvBytes(grid)), marked], [decode(rowsToCsvBytes(data, [0, 1])), marked], [decode(dataToCsvBytes(data)), marked],
            [decode(toCsvBytes(grid, { bom: false })), bare], [decode(rowsToCsvBytes(data, [0, 1], { bom: false })), bare], [decode(dataToCsvParts(data, { bom: false })[0]), bare]
        ]) {
            assert.equal(start(text), first);
        }
        assert.equal(dataToCsv(data).split("\r\n")[1], name);
        assert.equal(dataToCsv(data, { formulaGuard: false }).split("\r\n")[0], name);
    }
});

test("a text's start: an invisible Hangul filler hides nothing", () => {
    for (const filler of ["\u115f", "\u1160", "\u3164", "\uffa0"]) {
        assert.equal(guardedLine([`${filler}-cmd()`, "x"], ","), `'${filler}-cmd(),x`);
        assert.equal(guardedLine([`${filler}=1`, "x"], ","), `'${filler}=1,x`);
    }
});

test("the first cell of a line: its quotes do not protect it, as LibreOffice reads them as text", () => {
    // no separator of its own behind the closing quote: the quote ends nothing
    assert.deepEqual(libreOfficeCells('";=1;",x\r\n', ";"), ['"', "=1", '",x']);
    assert.deepEqual(libreOfficeCells('"a;=1";x\r\n"b\nc";2\r\n', ";"), ["a;=1", "x", "b\nc", "2"]);
    assert.equal(guardedLine(["Meet;=2+3", "x"], ","), "Meet;'=2+3,x");
    assert.equal(guardedLine(["a,b;=2+3", "x"], ","), `"a,b;'=2+3",x`);
    // no quotes the format does not need
    assert.equal(guardedLine([";=1;", "x"], ","), ";'=1;,x");
    assert.equal(guardedFirstLine(["ID;=1;", "x"], ",", false), `"ID;'=1;'",x`);
});

test("a number with the minus sign − of its locale stays as it is, also with a unit", () => {
    for (const [locale, currency] of [["sv-SE", "SEK"], ["nb-NO", "NOK"], ["fi-FI", "EUR"]]) {
        for (const options of [{}, { style: "currency", currency }, { style: "percent" }, { notation: "compact" }, { notation: "compact", compactDisplay: "long" }, { style: "unit", unit: "kilometer" }]) {
            const text = new Intl.NumberFormat(locale, options).format(-1234567.5);
            assert.equal(text[0], "\u2212", `${locale} writes ${text}`);
            assert.equal(guardedLine(["x", text], ";"), `x;${text}`);
            assert.equal(guardedLine([text, "5"], ";"), `${text};5`);
            assert.equal(guardedLine(["x", text], "\t"), `x\t${text}`);
        }
    }
});

test("text that starts no formula stays as it is, in quotes where they are enough", () => {
    const line = (...cells) => guardedLine(cells, ",");
    // the file's own separator
    assert.equal(line("1", "Anna, +49 30 123"), '1,"Anna, +49 30 123"');
    assert.equal(line("1", "a,=2+3"), '1,"a,=2+3"');
    // also a text of plain letters, where the separator is one that such a text may hold
    assert.equal(guardedLine(["1", "a.b"], "."), '1."a.b"');
    assert.equal(guardedLine(["a.b", "1"], "."), '"a.b".1');
    for (const text of ["a; b", "a-b;c=d", "x@y.z;w", "10 \u2013 20; 30", "\u00e9t\u00e9;\u00fc"]) {
        assert.equal(line("1", text), `1,${text}`);
    }
});

test("a negative number first in a line: the texts after it are quoted, the numbers are not", () => {
    assert.equal(guardedLine(["-5", "2+A1", "3.5", "-2.6%", "", "North"], ","), '-5,"2+A1",3.5,-2.6%,,"North"');
    assert.equal(guardedLine(["5", "2+A1", "-5", "North"], ","), "5,2+A1,-5,North");
    // a tab is skipped as blank, so the number may come later
    assert.equal(guardedLine(["", "-5", "*A1"], "\t"), '\t-5\t"*A1"');
    assert.equal(guardedLine(["a,", "-5", "*A1"], "\t"), 'a,\t-5\t"*A1"');
    assert.equal(guardedLine(["a\t", "-5", "*A1"], " "), 'a\t -5 "*A1"');
    assert.equal(guardedLine([",=;", "-5", "a,"], "\t"), `,'=;\t-5\t"a,'"`);
    // not after a cell in quotes: the ' at its end starts the next cell
    assert.equal(guardedLine([",\t;", "-5", "a,"], "\t"), `",\t;'"\t-5\ta,`);
    assert.equal(guardedLine(["-1.5e-7", "1"], ","), "-1.5e-7,1");
});

test("a long run of separators, quotes or blanks takes no time", () => {
    const n = 200_000;
    const cpu = cpuClock();
    for (const text of ["\t".repeat(n), `${";".repeat(n)}x`, " ".repeat(n), '"'.repeat(n), `a;${'"\t '.repeat(n / 3)}x`, `-1${" ".repeat(n)}x`, `-${"1".repeat(n)}x`, `a;-${"b".repeat(n)}`, `a;-b${" ".repeat(n)}`, ";-b".repeat(n / 3), "\n-b".repeat(n / 3), ";|-1".repeat(n / 4)]) {
        guardedLine([text, text], ",");
        guardedLine([text, text], "\t");
    }
    // quadratic work takes minutes here
    assert.ok(cpu() < 5000);
});

test("every CSV export writes its lines this way", () => {
    const rows = [{ Units: 1, Note: "Meet;=2+3" }, { Units: 2, Note: "a,=2+3" }, { Units: 3, Note: "a\n=2+3" }, { Units: 4, Note: "a,;" }, { Units: -5, Note: "2+F(1)" }, { Units: -2, Note: "*F(1);x" }];
    const data = encode(rows);
    const all = rows.map((_, i) => i);
    const decode = (bytes) => new TextDecoder().decode(bytes);
    const byNote = computePivot(data, { rows: ["Units", "Note"], cols: ["Note"], values: [{ field: "Units", agg: "sum" }] });
    for (const locale of ["en-US", "de-DE", "sv-SE", "he-IL"]) {
        const grid = toGrid(byNote, { locale });
        const own = locale === "en-US" || locale === "he-IL" ? "," : ";";
        const files = [toCsv(grid), decode(toCsvBytes(grid)), toCsv(grid, { flatHeader: true }), toCsv(grid, { repeatLabels: false, numbers: "shown" }), rowsToCsv(data, all, { locale }), rowsToCsv(data, all, { locale, columns: ["Note", "Units"] })];
        for (const file of files) {
            assert.deepEqual(formulasIn(file, own), [], file);
        }
        assert.deepEqual(formulasIn(toCsv(grid, { separator: "|" }), "|"), []);
    }
    const parts = dataToCsvParts(data).map(decode).join("");
    assert.equal(parts, dataToCsv(data));
    assert.equal(decode(dataToCsvBytes(data)), dataToCsv(data));
    assert.deepEqual(formulasIn(dataToCsv(data), ","), []);
    // with a decimal comma: a program that splits at "," meets the numbers' own commas too
    const commas = encode([...rows, { Units: -5.5, Note: "2+F(1)" }, { Units: -0.5, Note: "=2+3" }, { Units: 1.5, Note: "a;=2+3" }]);
    for (const columns of [["Units", "Note"], ["Note", "Units"]]) {
        const german = dataToCsv(commas, { spreadsheetLocale: "de-DE", columns });
        assert.match(german, /-5,5/);
        assert.deepEqual(formulasIn(german, ";"), [], german);
    }
    assert.equal(rowsToCsv(data, [0], { locale: "en-US" }).split("\r\n")[1], "1,Meet;'=2+3");
    assert.equal(rowsToCsv(data, [4], { locale: "en-US" }).split("\r\n")[1], '-5,"2+F(1)"');
});

test("a copy has the ' at a text's start only, and no quotes a tab-separated text does not need", () => {
    const copied = (...cells) => toTsv([cells]).slice(0, -2);
    for (const { text, written } of VALUES.atStart.marked) {
        assert.equal(copied(text, "x"), /["\t\r\n]/.test(written) ? `"${written.replaceAll('"', '""')}"\tx` : `${written}\tx`);
    }
    for (const text of [...VALUES.inside.kept, ...VALUES.inside.marked.map((v) => v.text)]) {
        assert.equal(copied(text, "-5", text), [text, "-5", text].map((t) => (/[\n"]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t)).join("\t"));
    }
    assert.equal(copied("a\tb", "\u202ec"), '"a\tb"\tc');
    // the grid's copy too
    const data = encode([{ Note: "a;=1", N: 1 }, { Note: "=1", N: 2 }]);
    assert.match(toTsv(toGrid(computePivot(data, { rows: ["Note"], values: [{ field: "N", agg: "sum" }] }), { locale: "en-US" })), /\r\n'=1\t2\r\na;=1\t1\r\n/);
});

test("formulaGuard: false writes every text and field name as it is", () => {
    const texts = [...VALUES.atStart.marked, ...VALUES.inside.marked].map((v) => v.text).concat("a\u202eb", "\u200e=1");
    assert.equal(plainLine(["-5", "2+A1", "a,b", 'say "x"', "a\nb", ""], ","), '-5,2+A1,"a,b","say ""x""","a\nb",');
    const name = "=Note\u200e";
    const data = encode(texts.map((text, i) => ({ [name]: text, N: -i - 0.5 })));
    const all = texts.map((_, i) => i);
    const off = { formulaGuard: false };
    const decode = (bytes) => new TextDecoder().decode(bytes);
    const expected = [name, ...texts];
    const firsts = (file, own) => cellsOf(file, own).filter((_, i) => i % 2 === 0).slice(0, expected.length);
    assert.deepEqual(firsts(dataToCsv(data, off).replaceAll("\r\n", ","), ","), expected);
    assert.deepEqual(firsts(rowsToCsv(data, all, { ...off, separator: ";" }).replaceAll("\r\n", ";"), ";"), expected);
    const grid = toGrid(computePivot(data, { rows: [name], values: [{ field: "N", agg: "sum" }], grandTotals: { rows: false, cols: false } }), { locale: "en-US" });
    for (const options of [off, { ...off, flatHeader: true }]) {
        const read = cellsOf(toCsv(grid, options).replaceAll("\r\n", ","), ",");
        for (const text of expected) {
            assert.ok(read.includes(text), JSON.stringify(text));
        }
    }
    // the bytes and the parts too; numbers, separator and line ends as with the guard
    assert.equal(decode(toCsvBytes(grid, off)), toCsv(grid, off));
    assert.equal(decode(rowsToCsvBytes(data, all, off)), rowsToCsv(data, all, off));
    assert.equal(decode(dataToCsvBytes(data, off)), dataToCsv(data, off));
    assert.equal(dataToCsvParts(data, off).map(decode).join(""), dataToCsv(data, off));
    const plain = encode([{ A: "x", N: -1.5, D: new Date(0), Y: true }]);
    assert.equal(dataToCsv(plain, off), dataToCsv(plain));
    assert.equal(rowsToCsv(plain, [0], { ...off, locale: "de-DE" }), rowsToCsv(plain, [0], { locale: "de-DE" }));
});

test("formulaGuard is on unless it is false, and takes nothing else", () => {
    const data = encode([{ A: "=1" }]);
    const grid = toGrid(computePivot(data, { rows: ["A"], values: [{ agg: "count" }] }), { locale: "en-US" });
    for (const write of [(o) => dataToCsv(data, o), (o) => rowsToCsv(data, [0], o), (o) => toCsv(grid, o)]) {
        assert.equal(write({ formulaGuard: true }), write({}));
        assert.equal(write({ formulaGuard: undefined }), write({}));
        assert.match(write({}), /'=1/);
        for (const formulaGuard of [null, 0, "", "off", "false"]) {
            assert.throws(() => write({ formulaGuard }), { code: "INVALID_ARGUMENT" }, JSON.stringify(formulaGuard));
        }
    }
    // no option of a copy
    assert.match(toTsv(grid, /** @type {any} */ ({ formulaGuard: false })), /'=1/);
});

test("a separator that is a quote, a line break or a formula character is refused; a number that holds it is quoted", () => {
    const data = encode([{ A: "x", N: 1.5 }]);
    for (const separator of ['"', "\n", "=", "+", "-", "@", "", " = ", " - ", "->", "\uff20", "\u2212", 5, [","]]) {
        assert.throws(() => rowsToCsv(data, [0], { separator }), { code: "INVALID_ARGUMENT" }, JSON.stringify(separator));
    }
    assert.equal(rowsToCsv(data, [0], { separator: ",", locale: "de-DE" }).split("\r\n")[1], 'x,"1,5"');
    assert.equal(rowsToCsv(data, [0], { separator: " | " }).split("\r\n")[1], "x | 1.5");
});

test("a file of one column comes back as one column: what holds a separator is in quotes", async () => {
    const readBack = async (csv) => {
        const table = await readFile(new File([csv], "data.csv"));
        assert.equal(table.columns.length, 1, csv);
        return table.data[0];
    };
    for (const numbers of [[1.5, 2.25], [1, 2.5], [1, 2], [-1.5, 1.5e21]]) {
        const data = encode(numbers.map((n) => ({ n })));
        const all = numbers.map((_, i) => i);
        // a report of row items only has one column too
        const grid = toGrid(computePivot(data, { rows: ["n"], values: [], grandTotals: { rows: false, cols: false } }), { locale: "de-DE" });
        for (const formulaGuard of [true, false]) {
            assert.deepEqual(await readBack(dataToCsv(data, { spreadsheetLocale: "de-DE", formulaGuard })), numbers);
            assert.deepEqual(await readBack(rowsToCsv(data, all, { locale: "de-DE", formulaGuard })), numbers);
            assert.deepEqual(await readBack(toCsv(grid, { formulaGuard })), [...numbers].sort((a, b) => a - b));
        }
    }
    // texts and field names, whatever the file's own separator
    const texts = ["a, b", "c; d", "e|f", "g"];
    const data = encode(texts.map((text) => ({ "Name, first": text })));
    for (const options of [{}, { spreadsheetLocale: "de-DE" }, { formulaGuard: false }]) {
        assert.deepEqual(await readBack(dataToCsv(data, options)), texts);
    }
    assert.equal(dataToCsv(encode([{ n: 1.5 }, { n: 2 }]), { spreadsheetLocale: "de-DE" }), 'n\r\n"1,5"\r\n2\r\n');
    assert.deepEqual(formulasIn(dataToCsv(encode([{ n: "a;=1" }, { n: ";=1;" }, { n: "a,;" }, { n: "x" }]), { spreadsheetLocale: "de-DE" }), ";"), []);
    // a copy needs none: its separator is the tab
    assert.equal(toTsv([["a, b"]]), "a, b\r\n");
});

test("the only cell of a line gets no ' at its end and is one cell to every program", async () => {
    for (const own of [",", ";"]) {
        for (const text of textsOf(CRITICAL, 3)) {
            const line = guardedLine([text], own);
            const file = [line, "-2", guardedLine(["*F(1);x"], own), ""].join("\r\n");
            assert.deepEqual(formulasIn(file, own), [], JSON.stringify({ own, text, file }));
            // some programs end a line inside quotes, so a text with a line break is more than one cell to them
            if (text.includes("\n")) continue;
            for (const split of SPLITS) {
                for (const { name, read } of READERS) {
                    assert.ok(read(line, split).length <= 1 && !read(file, split).some((cell) => /[\r\n]/.test(cell)), JSON.stringify({ own, split, name, text, file }));
                }
            }
        }
    }
    for (const text of ["Regards,", "a;", "x|"]) {
        for (const formulaGuard of [true, false]) {
            const file = dataToCsv(encode([{ Note: text }, { Note: "z" }]), { formulaGuard });
            assert.equal(file, `Note\r\n"${text}"\r\nz\r\n`);
            assert.deepEqual((await readFile(new File([file], "data.csv"))).data, [[text, "z"]]);
        }
    }
    // with a line break the ' stays; the reader makes a blank of the break
    const letter = encode([{ Note: "Hello,\nRegards," }, { Note: "z" }]);
    assert.equal(dataToCsv(letter), 'Note\r\n"Hello,\nRegards,\'"\r\nz\r\n');
    assert.deepEqual((await readFile(new File([dataToCsv(letter, { formulaGuard: false })], "data.csv"))).data, [["Hello, Regards,", "z"]]);
});

test("data without columns give a file without cells, as without the guard", () => {
    for (const rows of [[], [{}]]) {
        const data = encode(rows);
        assert.equal(dataToCsv(data), dataToCsv(data, { formulaGuard: false }));
        assert.equal(rowsToCsv(data, rows.map((_, i) => i)), rowsToCsv(data, rows.map((_, i) => i), { formulaGuard: false }));
    }
});

test("read again, a ' inside a text stays, in the first column too, and the second time none is added", async () => {
    const data = encode([{ Note: "Meet;=2+3", Tag: "a;=1", N: 1 }, { Note: "Anna, +49 30", Tag: "b, -5", N: 2 }]);
    const back = encode(await readFile(new File([dataToCsv(data)], "data.csv")));
    const values = (name) => Array.from(back.column(name).codes, (code) => back.column(name).dict[code]);
    assert.deepEqual(values("Note"), ["Meet;'=2+3", "Anna, +49 30"]);
    assert.deepEqual(values("Tag"), ["a;'=1", "b, -5"]);
    assert.deepEqual(values("N"), [1, 2]);
    // written a second time, no ' is added
    assert.equal(dataToCsv(back), dataToCsv(data));
});

test("without the guard the data come back as they were", async () => {
    // the import trims a text, reads a line break in it as a blank and leaves invisible controls out
    const texts = [...VALUES.atStart.marked.map((v) => v.text), ...VALUES.inside.marked.map((v) => v.text), ...VALUES.inside.kept, "'=1"].filter((t) => t === t.trim() && !/[\p{Cc}\u200b\u3164]/u.test(t));
    assert.ok(texts.length > 30);
    const data = encode(texts.map((text, i) => ({ "@Note": text, N: i })));
    const back = encode(await readFile(new File([dataToCsv(data, { formulaGuard: false })], "data.csv")));
    const column = back.column("@Note");
    assert.deepEqual(Array.from(column.codes, (code) => column.dict[code]), texts);
});
