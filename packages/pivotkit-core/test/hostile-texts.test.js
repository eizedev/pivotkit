// Every place where a text of a CSV or JSON file reaches the readers' code, each with long texts made to
// be slow: a new place belongs in this table.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cpuClock } from "../../../tests/cpu-time.js";
import { readFile, retype } from "../src/import.js";
import { readsHostileTexts } from "../../../tests/hostile-texts.js";

const csv = (text) => ["a.csv", text];
const json = (value) => ["a.json", JSON.stringify(value)];
const quoted = (text) => `"${text.replaceAll('"', '""')}"`;

const PLACES = {
    "a CSV value": (t) => csv(`a,b\n${t},1\n2,3\n`),
    "a quoted CSV value": (t) => csv(`a,b\n${quoted(t)},1\n2,3\n`),
    "a CSV value after a semicolon": (t) => csv(`a;b\n1;${quoted(t)}\n2;3\n`),
    "a CSV header": (t) => csv(`${quoted(t)},b\n1,2\n`),
    "a line before the CSV header": (t) => csv(`${quoted(t)}\n\na,b\n1,2\n3,4\n`),
    "a whole CSV file": (t) => csv(t),
    "a JSON value": (t) => json([{ a: t, b: 1 }, { a: "2", b: 3 }]),
    "a JSON key": (t) => json([{ [t]: 1 }]),
    "a nested JSON key": (t) => json([{ a: { [t]: 1 } }]),
    "a whole JSON file": (t) => ["a.json", t]
};

for (const [place, contentOf] of Object.entries(PLACES)) {
    test(`a long text is read or refused at once: ${place}`, async () => {
        await readsHostileTexts(place, (text) => {
            const [name, content] = contentOf(text);
            const file = new File([content], name);
            return async () => {
                const table = await readFile(file);
                for (const type of ["number", "date", "boolean"]) retype(table, table.columns.map(() => type));
            };
        });
    });
}

test("a long name that every column has is numbered at once", async () => {
    // it takes long to make this letter lower case
    const file = new File([`${Array(1_000).fill("\u0130".repeat(256)).join(",")}\n1\n`], "a.csv");
    const cpu = cpuClock();
    assert.equal(new Set((await readFile(file)).columns).size, 1_000);
    const used = Math.round(cpu());
    assert.ok(used < 700, `${used} ms of CPU`);
});
