// pivotkit-core/import: the CSV and JSON readers on real public exports (test/import-fixtures/,
// sources in SOURCES.md), the shared table (header, names, cleaning, types, limits), retyping, the
// plugin contract, and the columnar input of encode.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { BUILT_IN_READERS, PLUGIN_API_VERSION, csvReader, jsonReader, loadReader, readFile, readerFor, retype, validatePlugin } from "../src/import.js";
import { LIMITS, PivotkitError, computePivot, encode, toGrid } from "../src/index.js";

import { createTable, dateToIso, fileError, fileName, noteMessage } from "../src/import-table.js";
import { cpuClock } from "../../../tests/cpu-time.js";
import { longKeys, longTexts } from "../../../tests/long-keys.js";

const fixture = (name) => readFileSync(new URL(`./import-fixtures/${name}`, import.meta.url));
const fileOf = (name, bytes = fixture(name)) => new File([bytes], name);
const text = (name, content) => new File([new TextEncoder().encode(content)], name);
const col = (table, name) => table.data[table.columns.indexOf(name)];
const typeOf = (table, name) => table.types[table.columns.indexOf(name)];
const codes = (table) => table.notes.map((n) => n.code);
const rejects = (promise, check) => assert.rejects(promise, (e) => e instanceof PivotkitError && check(e));

test("the note of the separator names it in English from its character; another one stands in quotes (#940)", () => {
    assert.equal(noteMessage("SEPARATOR", { separator: "," }), "Values separated by commas.");
    assert.equal(noteMessage("SEPARATOR", { separator: ";" }), "Values separated by semicolons.");
    assert.equal(noteMessage("SEPARATOR", { separator: "\t" }), "Values separated by tabs.");
    assert.equal(noteMessage("SEPARATOR", { separator: "|" }), "Values separated by vertical bars.");
    assert.equal(noteMessage("SEPARATOR", { separator: ":" }), 'Values separated by ":".');
    assert.equal(noteMessage("SEPARATOR", {}), "Values separated by another character.", "a plugin's note without it");
});

test("the note of the separator holds the character alone: a front end names it (#940)", async () => {
    const t = await readFile(new File(["Region\tUnits\nNorth\t1\nSouth\t2\n"], "units.tsv"));
    assert.deepEqual(t.notes.find((n) => n.code === "SEPARATOR"), { code: "SEPARATOR", params: { separator: "\t" }, message: "Values separated by tabs." });
});

test("German election results: BOM, semicolons, a title block, German numbers and dates, leading zeros", async () => {
    const t = await readFile(fileOf("kerg2-btw25.csv"));
    assert.equal(t.columns[0], "Wahlart");
    assert.equal(t.columns.at(-1), "Gewählt");
    assert.equal(t.rowCount, 110);
    assert.deepEqual(codes(t).slice(0, 3), ["ENCODING", "SEPARATOR", "LINES_SKIPPED"]);
    assert.equal(t.notes[0].message, "Read as UTF-8.");
    assert.equal(t.notes[1].message, "Values separated by semicolons.");
    assert.equal(t.notes[2].message, "9 line(s) above the column names were skipped (a title block).");
    // 23.02.2025 is a date, not the number 23022025
    assert.equal(typeOf(t, "Wahltag"), "date");
    assert.equal(col(t, "Wahltag")[0], "2025-02-23");
    // 82,5122 is 82.5122; 60510631 stays whole
    assert.equal(typeOf(t, "Prozent"), "number");
    assert.equal(col(t, "Prozent")[1], 82.5122);
    assert.equal(col(t, "Anzahl")[0], 60_510_631);
    assert.equal(col(t, "DiffProzent")[0], -1.08241);
    // "01" (Schleswig-Holstein) keeps the column as text
    assert.equal(typeOf(t, "Gebietsnummer"), "string");
    assert.ok(col(t, "Gebietsnummer").includes("01"));
    // the table is encode's columnar input as it is
    const data = encode(t);
    assert.equal(data.length, 110);
    assert.equal(data.column("Wahltag").type, "date");
});

test("Excel's sep= line names the separator and is not the header", async () => {
    const body = new TextDecoder().decode(fixture("kerg2-btw25.csv")).replace(/^\u{FEFF}/u, "");
    const t = await readFile(text("kerg2.csv", `sep=;\r\n${body}`));
    assert.equal(t.columns[0], "Wahlart");
    assert.equal(t.notes[1].params.separator, ";");
    assert.equal(t.rowCount, 110);
});

test("a separator that is a quote or a line break is not used: the reader finds one itself", async () => {
    for (const separator of ["\n", '"', ",,"]) {
        const t = await readFile(text("a.csv", "a,b\n1,2\n"), { separator });
        assert.deepEqual([t.columns, t.notes.find((n) => n.code === "SEPARATOR").params.separator], [["a", "b"], ","], JSON.stringify(separator));
    }
    const hinted = await readFile(text("q.csv", 'sep="\na;b\n1;2\n'));
    assert.deepEqual(hinted.columns, ["a", "b"]);
    assert.equal((await readFile(text("t.csv", "a|b\n1|2\n"), { separator: "|" })).columns.length, 2);
});

test("charging points register: quotes with semicolons and line breaks, decimals, postcodes; UTF-8 and Windows-1252 read alike", async () => {
    const utf8 = await readFile(fileOf("ladesaeulen-bnetza.csv"));
    const cp1252 = await readFile(fileOf("ladesaeulen-bnetza-1252.csv"));
    assert.equal(utf8.notes[0].message, "Read as UTF-8.");
    assert.equal(cp1252.notes[0].message, "Read as Windows-1252.");
    assert.deepEqual(cp1252.columns, utf8.columns);
    assert.deepEqual(cp1252.types, utf8.types);
    assert.deepEqual(cp1252.data, utf8.data);
    const t = utf8;
    assert.equal(t.rowCount, 60);
    assert.equal(t.notes.find((n) => n.code === "LINES_SKIPPED").params.count, 10);
    assert.equal(t.columns[0], "Ladeeinrichtungs-ID");
    assert.ok(t.columns.includes("Straße"));
    assert.equal(col(t, "Betreiber")[1], "smopi® - Multi Chargepoint Solution GmbH");
    // a semicolon inside quotes is part of the value
    assert.equal(col(t, "Bezahlsysteme")[0], "RFID-Karte;Onlinezahlungsverfahren");
    // a line break inside quotes is a space; no value keeps one
    for (const values of t.data) for (const v of values) if (typeof v === "string") assert.ok(!/[\r\n]/.test(v), v);
    // German decimals, German dates, postcodes as text
    assert.equal(typeOf(t, "Breitengrad"), "number");
    assert.equal(col(t, "Breitengrad")[0], 48.442398);
    assert.equal(col(t, "Inbetriebnahmedatum")[0], "2020-01-11");
    assert.equal(typeOf(t, "Postleitzahl"), "string");
    assert.ok(col(t, "Postleitzahl").some((p) => /^0\d{4}$/.test(p)));
    // the identifier keeps its type: a number field named ...-ID is the UI's identifier rule, not the reader's
    assert.equal(typeOf(t, "Ladeeinrichtungs-ID"), "number");
});

test("earthquakes: commas, quoted commas, ISO times with an offset; the same rows as UTF-16 with tabs", async () => {
    const csv = await readFile(fileOf("usgs-earthquakes.csv"));
    const utf16 = await readFile(fileOf("usgs-earthquakes-utf16.txt"));
    assert.equal(csv.notes[1].params.separator, ",");
    assert.equal(utf16.notes[0].message, "Read as UTF-16 (little endian).");
    assert.equal(utf16.notes[1].params.separator, "\t");
    assert.deepEqual(utf16.columns, csv.columns);
    assert.deepEqual(utf16.data, csv.data);
    assert.equal(csv.rowCount, 60);
    assert.equal(typeOf(csv, "time"), "date");
    assert.equal(col(csv, "time")[0], "2026-11-10T19:54:18.279Z");
    assert.equal(col(csv, "place")[0], "207 km NW of Port-Olry, Vanuatu");
    assert.equal(typeOf(csv, "mag"), "number");
    assert.equal(col(csv, "depth")[0], 11.705);
    // an instant: encode reads it in the data's time zone
    const berlin = encode(csv, { timeZone: "Europe/Berlin" });
    assert.equal(berlin.column("time").type, "date");
});

test("Nobel laureates: the rows under a property, nested objects as dotted columns, strings stay text", async () => {
    const t = await readFile(fileOf("nobel-laureates.json"));
    assert.deepEqual(codes(t).slice(0, 2), ["JSON_PROPERTY", "JSON_FLATTENED"]);
    assert.equal(t.notes[0].message, 'The rows were read from "laureates".');
    assert.equal(t.rowCount, 8);
    assert.equal(col(t, "knownName.en")[0], "A. Michael Spence");
    assert.equal(col(t, "birth.place.country.en")[0], "USA");
    // "745" is a string in the JSON and stays text, as encode does
    assert.equal(typeOf(t, "id"), "string");
    assert.equal(col(t, "id")[0], "745");
    // an array is JSON text
    const prizes = col(t, "nobelPrizes")[0];
    assert.ok(prizes.startsWith("[{"), prizes);
});

test("endoflife.date: dates, booleans, and a column of dates mixed with false is text", async () => {
    const t = await readFile(fileOf("endoflife-nodejs.json"));
    assert.equal(t.rowCount, 26);
    assert.equal(typeOf(t, "releaseDate"), "date");
    assert.equal(typeOf(t, "extendedSupport"), "boolean");
    assert.equal(typeOf(t, "lts"), "string");
    assert.equal(col(t, "lts")[1], "false");
    assert.equal(typeOf(t, "cycle"), "string");
});

test("JSON shapes: array of arrays, { columns, rows }, columnar { columns, data }", async () => {
    const arrays = await readFile(text("a.json", '[["Team","Hours"],["A",1],["B",2.5]]'));
    const header = await readFile(text("b.json", '{"columns":["Team","Hours"],"rows":[["A",1],["B",2.5]]}'));
    const columnar = await readFile(text("c.json", '{"columns":["Team","Hours"],"data":[["A","B"],[1,2.5]]}'));
    for (const t of [arrays, header, columnar]) {
        assert.deepEqual(t.columns, ["Team", "Hours"]);
        assert.deepEqual(t.types, ["string", "number"]);
        assert.deepEqual(t.data, [["A", "B"], [1, 2.5]]);
    }
    await rejects(readFile(text("d.json", '{"columns":["A"],"data":[[1,2],[3]]}')), (e) => e.code === "INVALID_FILE");
    await rejects(readFile(text("e.json", '{"a":1}')), (e) => e.details.reason === "NO_TABLE" && e.message.startsWith('"e.json": no table found'));
    await rejects(readFile(text("f.json", '[{"a":1},')), (e) => e.details.reason === "INVALID_JSON" && e.details.file === "f.json");
    // the place and what is wrong there, never more of the file than one character
    for (const [json, wrong] of [
        ["AKIAFAKEKEY=1", 'unexpected "A" at line 1 column 1'],
        ['[{"name": "secret"},\n {"name": NaN}]', 'unexpected "N" at line 2 column 11'],
        ['[{"name": "secret"},]', 'unexpected "," at line 1 column 20'],
        ["<html>secret</html>", 'unexpected "<" at line 1 column 1']
    ]) {
        await rejects(readFile(text("f.json", json)), (e) => e.message === `"f.json": this is no valid JSON (${wrong}).`);
    }
    // where the engine says the place itself, its words stay
    await rejects(readFile(text("f.json", '[{"name": "secret"}\n {"name": 1}]')), (e) => /JSON \(.*line 2 column 2\)*\.$/.test(e.message) && !e.message.includes("secret"));
});

test("JSON: an empty object is a blank cell in every shape; other objects stay JSON text", async () => {
    const objects = await readFile(text("o.json", '[{"a":{},"b":1},{"a":"x","b":2}]'));
    assert.deepEqual([objects.columns, col(objects, "a")], [["a", "b"], [null, "x"]]);
    const arrays = await readFile(text("a.json", '[["a","b"],[{},1],[{"k":1},2]]'));
    assert.deepEqual(col(arrays, "a"), [null, '{"k":1}']);
    const header = await readFile(text("h.json", '{"columns":["a","b"],"rows":[[{},1],["x",2]]}'));
    assert.deepEqual(col(header, "a"), [null, "x"]);
    const columnar = await readFile(text("c.json", '{"columns":["a","b"],"data":[[{},"x"],[1,2]]}'));
    assert.deepEqual(col(columnar, "a"), [null, "x"]);
    const nested = await readFile(text("n.json", '[{"m":{"e":{}},"k":1},{"m":{"e":"y"},"k":2}]'));
    assert.deepEqual(col(nested, "m.e"), [null, "y"]);
});

test("JSON: a key with a dot and a nested key that give one name share its column, with a note", async () => {
    const merged = (t) => t.notes.filter((n) => n.code === "JSON_KEYS_MERGED").map((n) => n.params);
    // in different rows: one column holds both
    const rows = await readFile(text("r.json", '[{"a":{"b":1}},{"a.b":2}]'));
    assert.deepEqual([rows.columns, rows.data, merged(rows)], [["a.b"], [[1, 2]], [{ column: "a.b" }]]);
    // in one row: the later value is kept, unless it is blank
    const one = await readFile(text("o.json", '[{"a.b":1,"a":{"b":2}}]'));
    assert.deepEqual([one.data, merged(one)], [[[2]], [{ column: "a.b" }]]);
    assert.deepEqual((await readFile(text("e.json", '[{"a.b":5,"a":{"b":{}}},{"a.b":6,"a":{"b":null}}]'))).data, [[5, 6]]);
    // a listed column is a key of its own
    const listed = await readFile(text("l.json", '{"columns":["a.b"],"rows":[{"a":{"b":1}}]}'));
    assert.deepEqual(merged(listed), [{ column: "a.b" }]);
    // the same key in every row is no collision
    for (const json of ['[{"a.b":1},{"a.b":2}]', '[{"a":{"b":1}},{"a":{"b":2}}]', '{"columns":["a.b"],"rows":[{"a.b":1}]}', '[{"a.b":{"c":1}},{"a.b":{"c":2}}]']) {
        assert.deepEqual(merged(await readFile(text("s.json", json))), [], json);
    }
    // two dotted spellings of one name collide too
    assert.deepEqual(merged(await readFile(text("d.json", '[{"a.b":{"c":1}},{"a":{"b.c":2}}]'))), [{ column: "a.b.c" }]);
});

test("column names: trimmed, control characters out, empty ones numbered, repeated ones counted case-insensitively", async () => {
    const t = await readFile(text("names.csv", "Name; name ;;Te\u{202E}am\u{7};NAME;;\nA;B;C;D;E;;\nF;G;H;I;J;;\n"));
    assert.deepEqual(t.columns, ["Name", "name (2)", "Column 3", "Team", "NAME (3)"]);
    const renamed = t.notes.filter((n) => n.code === "COLUMN_RENAMED").map((n) => n.message);
    assert.deepEqual(renamed, ['Column "name" is named "name (2)".', 'Column 3 has no name; it is named "Column 3".', 'Column "NAME" is named "NAME (3)".']);
    const again = await readFile(text("again.csv", "A,a,A (2),A,B,A (2)\n1,2,3,4,5,6\n"));
    assert.deepEqual(again.columns, ["A", "a (2)", "A (2) (2)", "A (3)", "B", "A (2) (3)"]);
    // the two columns without a name and without a value are left out
    assert.deepEqual(t.notes.filter((n) => n.code === "COLUMN_DROPPED").map((n) => n.params.position), [6, 7]);
});

test("values: control and direction characters out, line breaks and tabs as spaces, long text cut, empty rows dropped", async () => {
    const long = "x".repeat(50);
    const t = await readFile(text("v.csv", `A,B\n"invoice\u{202E}fdp.exe","two\nlines\tand tab"\n,\n\n${long},=1+1\n`), { limits: { textLength: 20 } });
    assert.deepEqual(t.columns, ["A", "B"]);
    assert.deepEqual(col(t, "A"), ["invoicefdp.exe", "x".repeat(20)]);
    // text that looks like a formula stays as it is: the exports guard it
    assert.deepEqual(col(t, "B"), ["two lines and tab", "=1+1"]);
    assert.ok(t.notes.some((n) => n.code === "ROWS_EMPTY" && n.params.count === 2));
    assert.ok(t.notes.some((n) => n.code === "TEXT_CUT" && n.params.count === 1 && n.params.max === 20));
    assert.ok(t.notes.some((n) => n.code === "CHARACTERS_REMOVED" && n.params.count === 1));
});

test("rows with more values than names get columns named Column N", async () => {
    const t = await readFile(text("x.csv", "A;B\n1;2\n3;4;5\n"));
    assert.deepEqual(t.columns, ["A", "B", "Column 3"]);
    assert.deepEqual(col(t, "Column 3"), [null, 5]);
    assert.ok(t.notes.some((n) => n.code === "COLUMNS_ADDED" && n.params.rows === 1));
});

test("the header: a wide row in the first rows leaves the first row the header; a title block above it is still skipped", async () => {
    const shape = async (csv) => {
        const t = await readFile(text("h.csv", csv));
        return { columns: t.columns, rows: t.rowCount, skipped: t.notes.find((n) => n.code === "LINES_SKIPPED")?.params.count ?? 0 };
    };
    // one wide row: its extra values go to "Column …" columns
    const wide = await readFile(text("w.csv", "a,b\n1,2,3,4,5,6\n7,8\n"));
    assert.deepEqual(wide.columns, ["a", "b", "Column 3", "Column 4", "Column 5", "Column 6"]);
    assert.deepEqual([col(wide, "a"), col(wide, "Column 6")], [[1, 7], [6, null]]);
    assert.ok(!codes(wide).includes("LINES_SKIPPED"));
    assert.equal(wide.notes.find((n) => n.code === "COLUMNS_ADDED")?.params.rows, 1);
    // two wide rows among a few more
    assert.deepEqual(await shape("a,b\n1,2,3,4,5,6\n1,2,3,4,5,6\n7,8\n9,10\n"), { columns: ["a", "b", "Column 3", "Column 4", "Column 5", "Column 6"], rows: 4, skipped: 0 });
    // a header narrower than most data rows
    assert.deepEqual(await shape("a,b\n1,2,3\n4,5,6\n7,8,9\n"), { columns: ["a", "b", "Column 3"], rows: 3, skipped: 0 });
    // title blocks of one to seven lines, with no, one and two data rows below the header
    for (const lines of [1, 2, 3, 4, 7]) {
        for (const data of [0, 1, 2]) {
            const csv = `${Array.from({ length: lines }, (_, i) => `Title ${i}`).join("\n")}\nA,B,C,D\n${"1,2,3,4\n".repeat(data)}`;
            assert.deepEqual(await shape(csv), { columns: ["A", "B", "C", "D"], rows: data, skipped: lines }, `${lines} title line(s), ${data} row(s)`);
        }
    }
    // title lines with a few values above sparse rows that keep their separators
    assert.deepEqual(await shape("Report,2026,x\nA,B,C,D,E,F,G,H\n1,,,,,,,\n2,,,,,,,\n"), { columns: ["A", "B", "C", "D", "E", "F", "G", "H"], rows: 2, skipped: 1 });
    // a title line above a long header with short rows below reads as #898's wide row: the documented limit
    assert.deepEqual((await shape("Report,2026\nA,B,C,D,E\n1,2\n3,4\n")).columns, ["Report", "2026", "Column 3", "Column 4", "Column 5"]);
    // a wide last row has no rows below it to tell it from a header below a title line: it is the header
    assert.deepEqual(await shape("a,b\n1,2\n3,4\n1,2,3,4,5,6\n"), { columns: ["1", "2", "3", "4", "5", "6"], rows: 0, skipped: 3 });
    // a title block above rows of different widths
    const ragged = await shape("Title\nx\ny\nA,B,C,D,E\n1,2,3,4\n1,2,3\n1,2\n1,2,3,4,5,6\n");
    assert.deepEqual([ragged.columns, ragged.skipped], [["A", "B", "C", "D", "E", "Column 6"], 3]);
});

test("unnamed lists the columns the file gives no name: a blank header cell and a row longer than the header, not a renamed repeat", async () => {
    const t = await readFile(text("x.csv", "A;;B;B\n1;2;3;4\n5;6;7;8;9\n"));
    assert.deepEqual(t.columns, ["A", "Column 2", "B", "B (2)", "Column 5"]);
    assert.deepEqual(t.unnamed, ["Column 2", "Column 5"]);
    assert.deepEqual(t.longRows, [1], "the second row is longer than the header");
    const y = await readFile(text("y.csv", "A;B\n1;2\n"));
    assert.deepEqual([y.unnamed, y.longRows], [[], []]);
    // a row longer only by an empty last cell, where the other rows are not, is long: its values may be shifted
    assert.deepEqual((await readFile(text("z.csv", "A,B,C\n1,2,3\nb,12,3,\n"))).longRows, [1]);
    // every row ending with a separator the header lacks is a trailing separator, no shift
    assert.deepEqual((await readFile(text("t.csv", "A,B,C\n1,2,3,\n4,5,6,\n7,8,9,\n"))).longRows, []);
    // a header that ends with one too: a uniform file keeps its rows
    assert.deepEqual((await readFile(text("v.csv", "A,B,C,\n1,2,3,\n7,8,9,\n"))).longRows, []);
    // where rows differ in width, every row wider than the named header counts (which one shifted cannot be told)
    assert.deepEqual((await readFile(text("u.csv", "A,B,C,\n1,2,3,\nb,12,3,x,\n7,8,9,\n"))).longRows, [0, 1, 2]);
    // a value beyond the named header in a file of one width is a shift
    assert.deepEqual((await readFile(text("w.csv", "A,B,C\n1,2,3,\nSm,ith,9,x\n"))).longRows, [0, 1]);
});

test("types from text: dates before numbers, leading zeros and long numbers stay text, the notation per column", async () => {
    const t = await readFile(text("t.csv", [
        "Day;Zip;Long;De;En;Int;Flag;Mixed",
        "10.11.2026;01067;12345678901234567;1.234,5;1234.5;1.234;true;1",
        "1.2.2026 08:30;04109;1;2,25;0.5;2;FALSE;x"
    ].join("\n")));
    assert.deepEqual(t.types, ["date", "string", "string", "number", "number", "number", "boolean", "string"]);
    assert.deepEqual(col(t, "Day"), ["2026-11-10", "2026-02-01T08:30:00"]);
    assert.deepEqual(col(t, "De"), [1234.5, 2.25]);
    assert.deepEqual(col(t, "En"), [1234.5, 0.5]);
    // with a semicolon, 1.234 is German: one thousand two hundred thirty-four
    assert.deepEqual(col(t, "Int"), [1234, 2]);
    // with a comma, 1.5 is English; a German "1,5" in quotes is still read (1,5 is never 15)
    const c = await readFile(text("c.csv", 'Int,De\n1.234,"1,5"\n2,"2,5"\n'));
    assert.deepEqual(col(c, "Int"), [1.234, 2]);
    assert.deepEqual(col(c, "De"), [1.5, 2.5]);
});

test("dates with slashes: the values decide the order, else the locale, with a note", async () => {
    const clear = await readFile(text("a.csv", "When\n13/02/2026\n01/03/2026\n"));
    assert.deepEqual(col(clear, "When"), ["2026-02-13", "2026-03-01"]);
    assert.ok(!codes(clear).includes("DATE_ORDER"));
    const us = await readFile(text("b.csv", "When\n02/03/2026\n"));
    assert.deepEqual(col(us, "When"), ["2026-02-03"]);
    assert.equal(us.notes.find((n) => n.code === "DATE_ORDER").message, 'Dates in "When" were read as month/day/year; the values fit both.');
    const de = await readFile(text("c.csv", "When\n02/03/2026\n"), { locale: "de-DE" });
    assert.deepEqual(col(de, "When"), ["2026-03-02"]);
});

test("numbers that both notations read differently: the separator or locale decides, with a note", async () => {
    // "1,234" is 1234 in English and 1.234 in German: never read as one without saying so
    const en = await readFile(text("a.csv", 'Sales\n"1,234"\n"5,678"\n'));
    assert.deepEqual(col(en, "Sales"), [1234, 5678]);
    assert.equal(en.notes.find((n) => n.code === "DECIMAL_MARK").message, 'Numbers in "Sales" were read with "." as the decimal mark; some, such as "1,234", also fit the other mark.');
    const de = await readFile(text("b.csv", 'Sales\n"1,234"\n"5,678"\n'), { locale: "de-DE" });
    assert.deepEqual(col(de, "Sales"), [1.234, 5.678]);
    assert.equal(de.notes.find((n) => n.code === "DECIMAL_MARK").params.decimal, ",");
    // English groups of three are read; a value only one notation fits decides without a note
    const grouped = await readFile(text("c.csv", 'Sales\n"1,234,567"\n"2.5"\n'));
    assert.deepEqual(col(grouped, "Sales"), [1234567, 2.5]);
    assert.ok(!codes(grouped).includes("DECIMAL_MARK"));
    // whole numbers without a mark are the same in both: no note
    const plain = await readFile(text("d.csv", "Count\n12\n345\n"));
    assert.ok(!codes(plain).includes("DECIMAL_MARK"));
    // a first group never starts with 0: "0,125" and "0.500" are decimals in either file
    const zero = await readFile(text("e.csv", 'Kg\n"0,125"\n"0,250"\n'));
    assert.deepEqual(col(zero, "Kg"), [0.125, 0.25]);
    assert.ok(!codes(zero).includes("DECIMAL_MARK"));
    assert.deepEqual(col(await readFile(text("f.csv", "Kg;N\n0.500;1\n")), "Kg"), [0.5]);
    // a value only German fits decides the column, in any order of rows: "1,234" is 1.234, no note
    for (const rows of ['"1,234"\n"5,5"', '"5,5"\n"1,234"']) {
        const mixed = await readFile(text("g.csv", `Kg\n${rows}\n`));
        assert.deepEqual(col(mixed, "Kg").toSorted(), [1.234, 5.5]);
        assert.ok(!codes(mixed).includes("DECIMAL_MARK"));
    }
    // grouped digits beyond what a number holds stay text, as ungrouped ones do
    const long = await readFile(text("h.csv", 'Id\n"1,234,567,890,123,456,789"\n'));
    assert.equal(typeOf(long, "Id"), "string");
});

test("retype: a column made a number reads in its values' notation, and notes of a column follow its type", async () => {
    const t = await readFile(text("a.csv", 'Kg,Day\n"1,234",02/03/2026\n"2,500",x\n'), { types: { Kg: "string", Day: "string" } });
    // the column is text: no note about how it would read as a number or a date
    assert.ok(!codes(t).includes("DECIMAL_MARK") && !codes(t).includes("DATE_ORDER"));
    const n = retype(t, { Kg: "number" });
    assert.deepEqual(col(n, "Kg"), [1234, 2500]);
    assert.equal(n.notes.find((x) => x.code === "DECIMAL_MARK").params.column, "Kg");
    assert.ok(!codes(retype(n, { Kg: "string" })).includes("DECIMAL_MARK"));
    // a value that is no number does not decide the notation of the others
    const junk = retype(await readFile(text("b.csv", 'Kg\n"1,234"\n"5,5"\nx\n'), { types: { Kg: "string" } }), { Kg: "number" });
    assert.deepEqual(col(junk, "Kg"), [1.234, 5.5, null]);
    const both = retype(await readFile(text("c.csv", 'Kg\n"1,234"\n"2,500"\nx\n'), { types: { Kg: "string" } }), { Kg: "number" });
    assert.deepEqual(col(both, "Kg"), [1234, 2500, null]);
    assert.deepEqual(codes(both).filter((c) => c === "DECIMAL_MARK" || c === "VALUES_NOT_CONVERTED"), ["DECIMAL_MARK", "VALUES_NOT_CONVERTED"]);
});

test("retype with decimal: a caller picks a number column's mark; the note stays, with the mark picked and the example's two numbers", async () => {
    const t = await readFile(text("a.csv", 'Sales,Kg\n"1,234","1,5"\n"-5,678",\n'));
    assert.deepEqual(col(t, "Sales"), [1234, -5678]);
    assert.deepEqual(t.notes.find((n) => n.code === "DECIMAL_MARK").params, { column: "Sales", decimal: ".", example: "1,234", point: 1234, comma: 1.234 });
    // by name, case-insensitively: the comma is the decimal mark, the sign stays, the other column keeps its values
    const de = retype(t, {}, { decimal: { sales: "," } });
    assert.deepEqual(col(de, "Sales"), [1.234, -5.678]);
    assert.equal(col(de, "Kg"), col(t, "Kg"));
    const mark = de.notes.filter((n) => n.code === "DECIMAL_MARK");
    assert.deepEqual(mark.map((n) => n.params), [{ column: "Sales", decimal: ",", example: "1,234", point: 1234, comma: 1.234 }]);
    assert.equal(mark[0].message, 'Numbers in "Sales" were read with "," as the decimal mark; some, such as "1,234", also fit the other mark.');
    // and back, by position; the mark stays while the column keeps its type, a type change reads the values again
    assert.deepEqual(col(retype(de, {}, { decimal: ["."] }), "Sales"), [1234, -5678]);
    assert.deepEqual(col(retype(de, { Kg: "string" }), "Sales"), [1.234, -5.678]);
    assert.deepEqual(col(retype(retype(de, { Sales: "string" }), { Sales: "number" }), "Sales"), [1234, -5678]);
    // a column made a number and its mark in one call; a mark for a column that is no number is ignored
    const asText = retype(t, { Sales: "string" });
    assert.deepEqual(col(retype(asText, { Sales: "number" }, { decimal: { Sales: "," } }), "Sales"), [1.234, -5.678]);
    assert.deepEqual(col(retype(asText, {}, { decimal: { Sales: "," } }), "Sales"), ["1,234", "-5,678"]);
    // invalid marks are ignored, as invalid types are
    assert.deepEqual(col(retype(t, {}, { decimal: { Sales: ";" } }), "Sales"), [1234, -5678]);
    assert.deepEqual(col(retype(t, {}, { decimal: "," }), "Sales"), [1234, -5678]);
});

test("retype with decimal: the picked mark reads text in that mark alone; what does not fit it is empty, with a note", async () => {
    // both notations, a sign, a leading zero, a column that mixes them, an empty value
    const t = await readFile(text("a.csv", 'Kg,N\n"1,234",1\n"-2.500",2\n"0,125",3\n"5,5",4\n,5\n"1.234,5",6\n'), { types: { Kg: "string" } });
    const cases = [
        // "." alone: "1,234" groups thousands; "0,125", "5,5" and "1.234,5" are no number with a decimal point
        [".", [1234, -2.5, null, null, null, null], 3],
        // "," alone: "-2.500" groups thousands; "0,125" is a decimal, a first group never starts with 0
        [",", [1.234, -2500, 0.125, 5.5, null, 1234.5], 0]
    ];
    for (const [mark, values, failed] of cases) {
        const n = retype(t, { Kg: "number" }, { decimal: [mark] });
        assert.deepEqual(col(n, "Kg"), values, mark);
        // the empty value stays empty and is not counted
        assert.equal(n.notes.find((x) => x.code === "VALUES_NOT_CONVERTED")?.params.count ?? 0, failed, mark);
        // "5,5" fits only the comma: the column does not fit both, so no note about the mark
        assert.ok(!codes(n).includes("DECIMAL_MARK"), mark);
    }
    // without a mark, the same column reads each value as it fits ("5,5" decides German)
    assert.deepEqual(col(retype(t, { Kg: "number" }), "Kg"), [1.234, -2500, 0.125, 5.5, null, 1234.5]);
});

test("a number with an exponent is read with a decimal comma too, as pivotkit's own CSV writes it", async () => {
    const t = await readFile(text("a.csv", "A;B;C\n1,5e+21;1e-7;1.234e5\n-3;0,25;1.5\n2,5E-3;1;2\n"));
    assert.deepEqual(col(t, "A"), [1.5e21, -3, 0.0025]);
    assert.deepEqual(col(t, "B"), [1e-7, 0.25, 1]);
    // with a point it is English, never a group of three
    assert.deepEqual(col(t, "C"), [123400, 1.5, 2]);
});

test("JSON numbers a double cannot hold are noted: too large ones are empty, long whole numbers may have lost digits", async () => {
    const big = await readFile(text("a.json", '[{"a":1e999,"b":1},{"a":5,"b":2}]'));
    assert.deepEqual(col(big, "a"), [null, 5]);
    assert.deepEqual(big.notes.find((n) => n.code === "NUMBERS_TOO_LARGE").params, { column: "a", count: 1 });
    const ids = await readFile(text("b.json", '[{"id":12345678901234567890,"n":6.02e23},{"id":9007199254740993,"n":1},{"id":1,"n":2}]'));
    // the note names the column; a measurement written with an exponent is no identifier
    assert.deepEqual(ids.notes.filter((n) => n.code === "NUMBERS_ROUNDED").map((n) => n.params), [{ column: "id", count: 2 }]);
    // the same ids as strings keep every digit and need no note
    const strings = await readFile(text("c.json", '[{"id":"12345678901234567890"}]'));
    assert.deepEqual(col(strings, "id"), ["12345678901234567890"]);
    assert.ok(!codes(strings).includes("NUMBERS_ROUNDED"));
});

test("retype: another type from the values as read, without reading the file again", async () => {
    const t = await readFile(fileOf("kerg2-btw25.csv"));
    const asText = retype(t, { Prozent: "string", Wahltag: "string" });
    // the text as the file wrote it, not the number
    assert.equal(col(asText, "Prozent")[1], "82,5122");
    assert.equal(col(asText, "Wahltag")[0], "23.02.2025");
    assert.equal(typeOf(asText, "Prozent"), "string");
    // other columns unchanged, the table read once
    assert.equal(col(asText, "Anzahl"), col(t, "Anzahl"));
    const back = retype(asText, { Prozent: "number" });
    assert.deepEqual(col(back, "Prozent"), col(t, "Prozent"));
    // a text column as numbers: what is no number is blank, with a note
    const n = retype(t, { Gebietsname: "number" });
    assert.ok(col(n, "Gebietsname").every((v) => v === null));
    assert.equal(n.notes.at(-1).message, `110 value(s) in "Gebietsname" are no number and are empty.`);
    // by position too; the override of read() is the same
    const byPosition = retype(t, [undefined, "string"]);
    assert.equal(col(byPosition, "Wahltag")[0], "23.02.2025");
    const read = await readFile(fileOf("kerg2-btw25.csv"), { types: { Prozent: "string" } });
    assert.deepEqual(col(read, "Prozent"), col(asText, "Prozent"));
    assert.throws(() => retype({ columns: ["a"] }, {}), (e) => e.code === "INVALID_ARGUMENT");
});

test("an unclosed quote names its line; files that are no text are refused with what they are", async () => {
    await rejects(readFile(text("q.csv", 'A,B\n1,2\n3,"open\nstill open\n')), (e) => e.details.reason === "UNCLOSED_QUOTE" && e.details.line === 3 && e.message === '"q.csv": the quote that opens a value in line 3 is never closed.');
    // a quote closed after line breaks: the line counted is the one it opened in
    await rejects(readFile(text("r.csv", 'A\n"a\nb"\n"c\n')), (e) => e.details.line === 4);
    const zip = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]);
    await rejects(readFile(fileOf("book.csv", zip)), (e) => e.details.reason === "WRONG_TYPE" && /Excel workbook/.test(e.message));
    const xls = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0]);
    await rejects(readFile(fileOf("old.csv", xls)), (e) => e.details.reason === "WRONG_TYPE" && /\.xls/.test(e.message));
    await rejects(readFile(fileOf("bin.txt", new Uint8Array([65, 0, 0, 0, 66, 67, 0, 1, 2]))), (e) => e.details.reason === "BINARY");
    // a long run of zeros before a character is refused in time: each zero is looked at once
    const cpu = cpuClock();
    await rejects(readFile(fileOf("zeros.csv", new Uint8Array([...new Uint8Array(400_000), 120]))), (e) => e.details.reason === "BINARY");
    assert.ok(cpu() < 2_000, `${Math.round(cpu())} ms of CPU`);
});

test("text encodings: UTF-16 big endian without a byte order mark, zeros as padding at the end, a byte order mark is final", async () => {
    const ascii = new TextEncoder().encode("Name,Units\nNorth,3\n");
    const be = new Uint8Array(ascii.length * 2);
    ascii.forEach((b, i) => (be[i * 2 + 1] = b));
    const utf16be = await readFile(fileOf("be.csv", be));
    assert.equal(utf16be.notes[0].message, "Read as UTF-16 (big endian).");
    // the table is columnar: one list of values per column
    assert.deepEqual([utf16be.columns, utf16be.data], [["Name", "Units"], [["North"], [3]]]);
    const padded = await readFile(text("pad.csv", "Name,Units\nNorth,3\n\0\0\0"));
    assert.deepEqual(padded.data, [["North"], [3]]);
    // after a UTF-8 byte order mark a byte that is no UTF-8 becomes U+FFFD; the file is not read as Windows-1252
    const marked = await readFile(fileOf("bom.csv", new Uint8Array([0xef, 0xbb, 0xbf, 0x41, 0xe4, 0x0a, 0x31, 0x0a])));
    assert.deepEqual([marked.notes[0].message, marked.columns], ["Read as UTF-8.", ["A\ufffd"]]);
});

test("limits: the file size before reading, rows, columns and cells while reading; each message names the file and the limit", async () => {
    let read = false;
    const big = new (class extends Blob {
        get size() {
            return LIMITS.fileBytes + 1;
        }
        get name() {
            return "huge.csv";
        }
        async arrayBuffer() {
            read = true;
            return new ArrayBuffer(0);
        }
    })([]);
    await rejects(readFile(big), (e) => e.code === "LIMIT_EXCEEDED" && e.details.limit === "fileBytes" && e.details.file === "huge.csv");
    assert.equal(read, false, "the bytes were not read");
    const rows = "A\n" + "1\n".repeat(11);
    await rejects(readFile(text("rows.csv", rows), { limits: { rows: 10 } }), (e) => e.details.limit === "rows" && e.message === '"rows.csv" has more than 10 rows (limits.rows): load a smaller extract of it, or raise this limit');
    await rejects(readFile(text("cols.csv", "A,B,C\n1,2,3\n"), { limits: { columns: 2 } }), (e) => e.details.limit === "columns");
    await rejects(readFile(text("cells.csv", "A,B\n1,2\n3,4\n5,6\n"), { limits: { importCells: 5 } }), (e) => e.details.limit === "importCells");
    await rejects(readFile(text("j.json", JSON.stringify(Array.from({ length: 11 }, (_, i) => ({ i })))), { limits: { rows: 10 } }), (e) => e.details.limit === "rows");
    await rejects(readFile(text("w.json", JSON.stringify([{ a: 1, b: 2, c: 3 }])), { limits: { columns: 2 } }), (e) => e.details.limit === "columns");
});

test("abort and progress", async () => {
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(readFile(fileOf("kerg2-btw25.csv"), { signal: controller.signal }), (e) => e.name === "AbortError");
    const phases = [];
    await readFile(fileOf("kerg2-btw25.csv"), { onProgress: (p) => phases.push(p.phase) });
    assert.deepEqual([...new Set(phases)], ["read", "parse"]);
    // a large file is read in steps: an abort between them stops it
    const many = "A,B\n" + "1,2\n".repeat(40_000);
    const late = new AbortController();
    const reading = readFile(text("many.csv", many), { signal: late.signal, onProgress: (p) => p.phase === "parse" && late.abort() });
    await assert.rejects(reading, (e) => e.name === "AbortError");
});

test("plugins: the contract is checked, another API version is refused with both versions named", async () => {
    assert.equal(PLUGIN_API_VERSION, 1);
    assert.deepEqual(BUILT_IN_READERS.map((p) => p.name), ["csv", "json"]);
    const plugin = { apiVersion: 1, kind: "reader", name: "demo", label: "Demo", accept: [".demo", "application/x-demo"], load: async () => ({ read: async () => ({ columns: [] }) }) };
    assert.equal(validatePlugin(plugin).name, "demo");
    assert.ok(Object.isFrozen(validatePlugin(plugin)));
    // a plugin that is an instance of a class: load() is called on it, so it reads its own fields
    class ClassPlugin {
        apiVersion = 1;
        kind = "reader";
        name = "class-demo";
        label = "Class demo";
        accept = [".cdemo"];
        module = { read: async () => ({ columns: [] }) };
        async load() {
            return this.module;
        }
    }
    const instance = new ClassPlugin();
    assert.equal(await loadReader(instance), instance.module);
    // the load() that was checked is the one that runs: one set on the plugin later is not
    const swapped = { ...plugin, name: "swapped" };
    const checked = validatePlugin(swapped);
    swapped.load = () => {
        throw new Error("not the checked load");
    };
    assert.equal(typeof (await checked.load()).read, "function");
    assert.throws(() => validatePlugin({ ...plugin, apiVersion: 2 }), (e) => e.code === "INVALID_ARGUMENT" && e.message === 'plugin "demo" uses plugin API version 2; this pivotkit-core supports version 1. Use a version of the plugin made for API 1, or update pivotkit.');
    assert.throws(() => validatePlugin({ ...plugin, kind: "chart" }), /kind "chart"/);
    assert.throws(() => validatePlugin({ ...plugin, name: "Bad Name" }), /name/);
    assert.throws(() => validatePlugin({ ...plugin, accept: ["xlsx"] }), /accept/);
    assert.throws(() => validatePlugin({ ...plugin, load: "./reader.js" }), /load/);
    assert.throws(() => validatePlugin(null), /must be an object/);
    // the host's plugins before the built-in ones; by extension, then by media type
    assert.equal(readerFor({ name: "a.CSV" }), csvReader);
    assert.equal(readerFor({ name: "a.json" }), jsonReader);
    assert.equal(readerFor({ name: "x.demo" }, [plugin]).name, "demo");
    assert.equal(readerFor({ name: "noext", type: "application/x-demo" }, [plugin]).name, "demo");
    assert.equal(readerFor({ name: "a.xlsx" }), undefined);
    await rejects(readFile(text("a.xlsx", "x")), (e) => e.details.reason === "NO_READER" && e.message === '"a.xlsx": no reader for this kind of file.');
    // a Blob has no name to pick a reader by; options.name only names it in messages
    await rejects(readFile(new Blob(["a\n1\n"]), { name: "x.csv" }), (e) => e.details.reason === "NO_READER" && /read a File, or pass options\.reader/.test(e.message));
    assert.equal((await readFile(new Blob(["a\n1\n"]), { name: "x.csv", reader: csvReader })).columns[0], "a");
    await rejects(readFile(text("a.csv", "a\n1\n"), { plugins: null }), (e) => e.code === "INVALID_OPTION");
    // a module without read() is refused when loaded
    await assert.rejects(loadReader({ ...plugin, name: "empty", load: async () => ({}) }), /read\(file, options\)/);
    // what a plugin's read() returns is checked
    const sloppy = { ...plugin, name: "sloppy", load: async () => ({ read: async () => ({ columns: ["a"], types: ["money"], data: [[1]], notes: [] }) }) };
    await assert.rejects(readFile(text("x.demo", "x"), { plugins: [sloppy] }), (e) => e.code === "INVALID_ARGUMENT" && /plugin "sloppy".*a type is none/.test(e.message));
    // a module's default export is accepted
    const viaDefault = await loadReader({ ...plugin, name: "dflt", load: async () => ({ default: { read: async () => "ok" } }) });
    assert.equal(await viaDefault.read(), "ok");
});

/** A plugin whose read() returns `table` (a function gives a fresh one per read). */
const pluginOf = (table, name = "mini") => ({ apiVersion: 1, kind: "reader", name, label: "Mini", accept: [".mini"], load: async () => ({ read: async () => (typeof table === "function" ? table() : structuredClone(table)) }) });
const MINIMAL = { columns: ["a", "b"], types: ["string", "string"], data: [["1", "2"], ["x", "y"]], notes: [{ code: "SHEET" }] };
const readMini = (table, options = {}) => readFile(text("x.mini", "x"), { plugins: [pluginOf(table)], ...options });
const refused = (pattern) => (e) => e.code === "INVALID_ARGUMENT" && /plugin "mini"/.test(e.message) && pattern.test(e.message);

test("a plugin's hand-built table (columns, types, data, notes) gets the rest from readFile, so retype works", async () => {
    const read = await readMini(MINIMAL);
    assert.equal(read.rowCount, 2);
    assert.deepEqual(read.raw, MINIMAL.data);
    assert.deepEqual(read.detected, ["string", "string"]);
    // the hints createTable takes: "." and the locale's order of day and month: month first for en-US
    // and without a locale, day first for every other locale
    assert.deepEqual(read.hints, { decimal: ".", dateOrder: "mdy" });
    assert.deepEqual((await readMini(MINIMAL, { locale: "en-us" })).hints, { decimal: ".", dateOrder: "mdy" });
    assert.deepEqual((await readMini(MINIMAL, { locale: "de-DE" })).hints, { decimal: ".", dateOrder: "dmy" });
    assert.deepEqual((await readMini(MINIMAL, { locale: "en-GB" })).hints, { decimal: ".", dateOrder: "dmy" });
    // a hint left out is derived
    assert.deepEqual((await readMini({ ...MINIMAL, hints: { decimal: "," } }, { locale: "de-DE" })).hints, { decimal: ",", dateOrder: "dmy" });
    assert.deepEqual((await readMini({ ...MINIMAL, hints: { decimal: ",", dateOrder: "mdy", textNumbers: false } })).hints, { decimal: ",", dateOrder: "mdy", textNumbers: false });
    assert.deepEqual(read.notes, [{ code: "SHEET", params: {}, message: "SHEET" }]);
    assert.deepEqual(retype(read, ["number", "string"]).data[0], [1, 2]);
    // what a plugin gives and is right stays as given
    const full = { ...MINIMAL, raw: [["1", "2"], ["x", "y"]], detected: ["number", "string"], rowCount: 2 };
    const kept = await readMini(full);
    assert.deepEqual([kept.raw, kept.detected, kept.rowCount], [full.raw, full.detected, 2]);
});

test("a plugin's table with a field given but wrong is refused, naming the plugin and the field", async () => {
    for (const [change, pattern] of [
        [{ rowCount: 999 }, /rowCount/],
        [{ rowCount: 2 ** 53 - 1 }, /rowCount/],
        [{ rowCount: -1 }, /rowCount/],
        [{ rowCount: 1.5 }, /rowCount/],
        [{ detected: ["money", "string"] }, /detected/],
        [{ detected: ["string"] }, /detected/],
        [{ raw: "1,2" }, /raw/],
        [{ raw: [["1", "2"]] }, /raw/],
        [{ raw: [["1"], ["x", "y"]] }, /raw/],
        [{ notes: [{ code: "SHEET" }, { nope: 1 }] }, /notes\[1\]/],
        [{ notes: [null] }, /notes\[0\]/],
        [{ hints: "dmy" }, /hints/],
        [{ hints: ["dmy"] }, /hints must be an object/],
        [{ hints: { decimal: "x" } }, /hints\.decimal/],
        [{ hints: { dateOrder: "ymd" } }, /hints\.dateOrder/]
    ]) {
        await assert.rejects(readMini({ ...MINIMAL, ...change }), refused(pattern), JSON.stringify(change));
    }
    // a getter that throws is the plugin's error too
    const throwing = () => ({ ...MINIMAL, get data() { throw new Error("boom"); } });
    await assert.rejects(readMini(throwing), refused(/boom/));
});

test("a plugin's table counts against the limits a reader keeps", async () => {
    const over = (limit) => (e) => e.code === "LIMIT_EXCEEDED" && e.details.limit === limit && e.details.file === "x.mini";
    await assert.rejects(readMini(MINIMAL, { limits: { rows: 1 } }), over("rows"));
    await assert.rejects(readMini(MINIMAL, { limits: { columns: 1 } }), over("columns"));
    await assert.rejects(readMini(MINIMAL, { limits: { importCells: 3 } }), over("importCells"));
    await assert.rejects(readMini({ ...MINIMAL, data: [["1", "2"], ["x", "long text"]] }, { limits: { textLength: 5 } }), over("textLength"));
    await assert.rejects(readMini({ ...MINIMAL, raw: [["1", "2"], ["x", "long text"]] }, { limits: { textLength: 5 } }), over("textLength"));
    // a table the size of the limits passes
    assert.equal((await readMini(MINIMAL, { limits: { rows: 2, columns: 2, importCells: 4, textLength: 1 } })).rowCount, 2);
});

test("encode: columnar input gives the same pivot as row objects (real data)", async () => {
    const t = await readFile(fileOf("kerg2-btw25.csv"));
    const rows = Array.from({ length: t.rowCount }, (_, r) => Object.fromEntries(t.columns.map((c, k) => [c, t.data[k][r]])));
    const view = { version: 1, rows: ["Gebietsname"], columns: ["Stimme"], values: [{ field: "Anzahl", agg: "sum" }, { field: "Prozent", agg: "average" }], filters: [] };
    const byColumns = encode(t);
    const byRows = encode(rows, { types: Object.fromEntries(t.columns.map((c, k) => [c, t.types[k]])) });
    assert.deepEqual(byColumns.schema, byRows.schema);
    assert.deepEqual(toGrid(computePivot(byColumns, view)), toGrid(computePivot(byRows, view)));
    // a date field grouped by month, from ISO text in both
    const dated = { version: 1, rows: ["Wahltag"], values: [{ field: "Anzahl", agg: "sum" }] };
    assert.deepEqual(toGrid(computePivot(byColumns, dated)), toGrid(computePivot(byRows, dated)));
});

test("encode: columnar input is checked, typed and selected like rows", () => {
    const input = { columns: ["Team", "Hours", "team"], types: ["string", null, "string"], data: [["A", "B"], new Float64Array([1, NaN]), ["x", "y"]] };
    const data = encode(input);
    assert.equal(data.length, 2);
    assert.deepEqual(data.columns.map((c) => c.name), ["Team", "Hours"]);
    assert.equal(data.column("Hours").type, "number");
    assert.equal(data.column("Hours").codes[1], -1);
    assert.match(data.issues[0].message, /the later column is left out/);
    // options.types wins over the input's types; options.columns selects
    assert.equal(encode(input, { types: { Team: "number" } }).column("Team").type, "number");
    assert.deepEqual(encode(input, { columns: ["hours"] }).columns.map((c) => c.name), ["Hours"]);
    const bad = (value, pattern) => assert.throws(() => encode(value), (e) => e.code === "INVALID_ARGUMENT" && pattern.test(e.message));
    bad({ columns: ["a", "b"], data: [[1]] }, /2 column names but 1 arrays/);
    bad({ columns: ["a", "b"], data: [[1], [1, 2]] }, /same length/);
    bad({ columns: ["a"], data: ["x"] }, /data\[0\] must be an array/);
    bad({ columns: ["a"], types: ["money"], data: [[1]] }, /types\[0\]/);
    bad({ columns: [1], data: [[1]] }, /columns\[0\] must be a string/);
    assert.throws(() => encode({ columns: ["a"], data: [[1, 2, 3]] }, { limits: { rows: 2 } }), (e) => e.code === "LIMIT_EXCEEDED" && e.details.limit === "rows");
    assert.equal(encode({ columns: [], data: [] }).length, 0);
});

// what a hostile file can make a reader allocate or keep

test("a wide row late in a long file is refused before a column of every row is allocated", async () => {
    const lines = "A\n" + "1\n".repeat(300_000) + Array.from({ length: 1_000 }, (_, i) => i).join(",") + "\n";
    const cpu = cpuClock();
    await rejects(readFile(text("late.csv", lines)), (e) => e.code === "LIMIT_EXCEEDED" && e.details.limit === "importCells" && e.details.file === "late.csv");
    assert.ok(cpu() < 5_000, `${Math.round(cpu())} ms of CPU`);
    // a row of more fields than limits.columns stops while it is split
    await rejects(readFile(text("commas.csv", "A\n" + ",".repeat(5_000) + "x\n")), (e) => e.details.limit === "columns");
});

test("invisible format characters and lone surrogates are removed; joiners stay", async () => {
    const t = await readFile(text("z.csv", "Name\nab\u{200B}c\u{2060}d\u{FEFF}e\u{AD}f\u{E0041}g\n\u{1F469}\u{200D}\u{1F4BB}\n"));
    assert.deepEqual(t.data[0], ["abcdefg", "\u{1F469}\u{200D}\u{1F4BB}"]);
    assert.equal(t.notes.find((n) => n.code === "CHARACTERS_REMOVED").params.count, 1);
});

test("a JSON key in a note is cleaned and cut", async () => {
    const key = `rows\u{202E}${"x".repeat(1_000)}`;
    const t = await readFile(text("k.json", JSON.stringify({ [key]: [{ a: 1 }] })));
    const p = t.notes.find((n) => n.code === "JSON_PROPERTY").params.property;
    assert.ok(!p.includes("\u{202E}"));
    assert.equal(p.length, 256);
});

test("file names capped at 256 units keep complete Unicode characters", () => {
    for (const prefix of [254, 255, 256]) {
        const name = "a".repeat(prefix) + "😀.csv";
        // 254 units and the emoji's two make 256; from 255 on the emoji would be cut in half, so it goes
        const expected = prefix === 254 ? "a".repeat(254) + "😀" : "a".repeat(prefix);
        assert.equal(fileName({ name }), expected);
        assert.equal(fileName(null, { name }), expected);
        assert.ok(fileName({ name }).isWellFormed(), "no lone surrogate");
    }
    assert.equal(fileName({ name: "" }), "file");
});

test("table.text: a text many cells have is cleaned once, and each cell counts in the notes", () => {
    const text = `\u202e${"a\n".repeat(500_000)}b`;
    const build = (rows, cell) => {
        const table = createTable({ file: "a.x", limits: { ...LIMITS, textLength: 10_000 } });
        table.header(["Text"]);
        const value = cell(table);
        for (let i = 0; i < rows; i++) table.row([value]);
        return table;
    };
    const replace = String.prototype.replace;
    let cleaned = 0;
    String.prototype.replace = function (...args) {
        if (this.length > 10_000) cleaned++;
        return replace.apply(this, args);
    };
    let table;
    try {
        table = build(30_000, (t) => t.text(text)).finish({ Text: "boolean" });
    } finally {
        String.prototype.replace = replace;
    }
    assert.ok(cleaned <= 2, `${cleaned} times`);
    const count = (t, code) => t.notes.find((n) => n.code === code)?.params.count;
    assert.equal(count(table, "CHARACTERS_REMOVED"), 30_000);
    assert.equal(count(table, "TEXT_CUT"), 30_000);
    assert.equal(count(table, "VALUES_NOT_CONVERTED"), 30_000);
    // the same table as from cells that hold the text themselves
    assert.deepEqual(build(3, (t) => t.text(text)).finish(), build(3, () => text).finish());
});

test("table.text: such a text can name a column, and nothing is left of one without visible characters", () => {
    const table = createTable({ file: "a.x", limits: LIMITS });
    const name = table.text(`\u202e${"n".repeat(300)}`);
    assert.equal(name.text, "n".repeat(300));
    assert.equal(table.text("\u202e").text, null);
    table.row([name, "b"]);
    table.row([table.text("x"), 1]);
    const { columns, data } = table.finish();
    assert.deepEqual(columns, ["n".repeat(256), "b"]);
    assert.deepEqual(data, [["x"], [1]]);
});

test("the last moments of the year 9999 stay in it, on every way a date takes into a pivot", async () => {
    const last = Date.parse("9999-12-31T23:59:59.999Z");
    assert.deepEqual([last, last - 1, last - 499].map((ms) => dateToIso(new Date(ms))), ["9999-12-31T23:59:59", "9999-12-31T23:59:59", "9999-12-31T23:59:59.500"]);
    // elsewhere a time that is off by a fraction of a second is the whole second
    assert.equal(dateToIso(new Date("2026-12-31T23:59:59.999Z")), "2027-01-01");
    assert.deepEqual(["+010000-01-01T00:00:00Z", "-000001-12-31T10:00:00Z"].map((text) => dateToIso(new Date(text))), ["+010000-01-01", "-000001-12-31T10:00:00"]);
    // numbers made dates, as Excel counts days
    const table = createTable({ file: "a.x", limits: LIMITS, hints: { serialDates: true } });
    for (const row of [["d"], [2_958_465.9999999884], [2_958_465.99999]]) table.row(row);
    assert.deepEqual(table.finish(["date"]).data, [["9999-12-31T23:59:59", "9999-12-31T23:59:59"]]);
    // files and rows
    const texts = ["9999-12-31", "9999-12-31T23:59:59.999", "9999-12-31T23:59:59.9999999", "9999-12-31T23:59:59.999Z"];
    const files = [["a.csv", `d,x\n${texts.map((text) => `${text},1`).join("\n")}`], ["a.json", JSON.stringify(texts.map((d) => ({ d })))]];
    for (const [name, text] of files) assert.deepEqual((await readFile(new File([text], name))).data[0], texts, name);
    for (const values of [texts, [new Date(last)], [last]]) {
        const grid = toGrid(computePivot(encode(values.map((d) => ({ d })), { types: { d: "date" } }), { derived: [{ name: "Year", field: "d", by: "year" }], rows: ["Year"], values: [{ agg: "count" }] }));
        const count = String(values.length);
        assert.deepEqual(grid.rows.map((row) => row.map((cell) => cell.text ?? cell)), [["Year", "Count"], ["9999", count], ["Grand Total", count]]);
    }
});

test("a cut or trimmed text does not keep the whole text it comes from in memory", () => {
    const run = spawnSync(process.execPath, ["--expose-gc", "--input-type=module", "-e", `
        import { createTable } from ${JSON.stringify(new URL("../src/import-table.js", import.meta.url).href)};
        import { LIMITS } from ${JSON.stringify(new URL("../src/index.js", import.meta.url).href)};
        const table = createTable({ file: "a.x", limits: LIMITS });
        table.header(["cut", "trimmed"]);
        gc();
        const before = process.memoryUsage().heapUsed;
        for (let i = 0; i < 100; i++) table.row([String(i).padStart(4, "0") + "a\\n".repeat(400_000), " ".repeat(800_000) + "twenty characters " + i]);
        gc();
        console.log(process.memoryUsage().heapUsed - before);
        table.finish();`], { encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    assert.ok(Number(run.stdout) < 20_000_000, `${run.stdout.trim()} bytes`);
});

test("a text of millions of characters is cut before it is cleaned", () => {
    const replace = String.prototype.replace;
    let longest = 0;
    const table = createTable({ file: "a.x", limits: LIMITS });
    table.header(["a"]);
    String.prototype.replace = function (...args) {
        longest = Math.max(longest, this.length);
        return replace.apply(this, args);
    };
    try {
        table.row(["a\n".repeat(4_000_000)]);
        table.row([`${" ".repeat(2_000_000)}a`]);
    } finally {
        String.prototype.replace = replace;
    }
    const { data, notes } = table.finish();
    assert.ok(longest <= 1024 * 1024, `${longest} characters`);
    assert.equal(data[0][0], "a ".repeat(LIMITS.textLength).slice(0, LIMITS.textLength));
    assert.equal(notes.find((n) => n.code === "TEXT_CUT")?.params.count, 2);
});

test("fileError: the message and the texts of details are cleaned and cut, and the advice stays", () => {
    const part = `a\u202e\u001b]0;title\u0007${"x".repeat(60_000)}`;
    const e = fileError("DAMAGED", "b.xlsx", `the part "${part}" is broken; save it again.`, { part, line: 3 });
    assert.equal(e.details.part, `a]0;title${"x".repeat(247)}`);
    assert.equal(e.details.line, 3);
    assert.equal(e.message, `"b.xlsx": the part "${e.details.part}" is broken; save it again.`);
    assert.equal(fileError("X", "f", "m".repeat(5_000)).message.length, 1_024);
    // half of an astral character is no text
    assert.equal(fileError("X", "f", "m", { name: `${"n".repeat(255)}\u{1f600}` }).details.name, "n".repeat(255));
    // what stands in a replacement pattern stays as it is
    assert.ok(fileError("X", "f", `"${"$&".repeat(200)}"`, { name: "$&".repeat(200) }).message.endsWith(`"${"$&".repeat(128)}"`));
});

test("createTable: thousands of different long texts are looked up in no Map or Set by their length", async () => {
    const table = createTable({ file: "a.x", limits: LIMITS });
    table.header(["t"]);
    const texts = longTexts(4_000);
    const { ofOneLength } = await longKeys(() => {
        for (const text of texts) table.row([text]);
        for (const text of texts) table.row([table.text(text)]);
        table.finish();
    });
    assert.ok(ofOneLength <= 4, `${ofOneLength} keys of one length`);
});
