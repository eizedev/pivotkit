// Files the report writes (files.js): a safe file name, and a data: URL as a Blob.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BIDI_CONTROLS, dataUrlToBlob, fileNameWith, safeFileName } from "../src/files.js";
import { cpuClock } from "../../../tests/cpu-time.js";

test("file names: no path, no reserved characters or names", () => {
    assert.equal(safeFileName("report"), "report");
    assert.equal(safeFileName(" .report. . "), "report");
    // trailing dots and spaces are trimmed in linear time (a regex for them backtracked quadratically)
    const cpu = cpuClock();
    assert.equal(safeFileName(`a${". ".repeat(200_000)}x`), `a${". ".repeat(200_000)}x`.slice(0, 120).replace(/[\s.]+$/, ""));
    assert.equal(safeFileName(`a${". ".repeat(200_000)}`), "a");
    assert.ok(cpu() < 200, `${Math.round(cpu())} ms of CPU`);
    assert.equal(safeFileName("../../etc/passwd"), "etc-passwd");
    assert.equal(safeFileName("C:\\\\temp\\\\x"), "C-temp-x");
    assert.equal(safeFileName('a<b>c:"d|e?*'), "a-b-c-d-e-");
    assert.equal(safeFileName("CON"), "pivot");
    // Windows reserves a device name before any extension: "aux.x" + ".csv" is AUX as well
    assert.equal(safeFileName("aux.x"), "pivot");
    assert.equal(safeFileName("Nul.tar"), "pivot");
    assert.equal(safeFileName("COM¹"), "pivot");
    assert.equal(safeFileName("console"), "console");
    // no character that turns the direction of text, before the checks of the name's start
    assert.equal(safeFileName("sales\u202Evsc.exe"), "salesvsc.exe");
    assert.equal(safeFileName("\u061c\u200e\u200f\u202a\u2066.x\u2069"), "x");
    assert.equal(safeFileName("N\u200eUL"), "pivot");
    assert.equal(safeFileName("com1-sales"), "com1-sales");
    assert.equal(safeFileName(""), "pivot");
    assert.equal(safeFileName(42), "pivot");
    assert.equal(safeFileName("x".repeat(300)).length, 120);
});

test("pivotkit-react's bidi controls are pivotkit-core's export set", () => {
    const core = readFileSync(new URL("../../pivotkit-core/src/csv.js", import.meta.url), "utf8");
    const set = /const BIDI_CONTROLS = (\/\[[^\]]+\]\/g);/.exec(core)?.[1];
    assert.ok(set, "BIDI_CONTROLS in pivotkit-core/src/csv.js");
    assert.equal(String(BIDI_CONTROLS), set);
});

test("a file's name gets its format's extension once, in any case of the name (#1420)", () => {
    assert.equal(fileNameWith("sales", "csv"), "sales.csv");
    assert.equal(fileNameWith("sales.csv", "csv"), "sales.csv");
    assert.equal(fileNameWith("SALES.CSV", "csv"), "SALES.csv");
    // another format's extension is part of the name
    assert.equal(fileNameWith("sales.csv", "xlsx"), "sales.csv.xlsx");
    assert.equal(fileNameWith("csv", "csv"), "csv.csv");
});

test("a data: URL becomes a Blob without fetch()", async () => {
    const png = dataUrlToBlob("data:image/png;base64,iVBORw0KGgo=");
    assert.equal(png.type, "image/png");
    assert.deepEqual([...new Uint8Array(await png.arrayBuffer())].slice(1, 4).map((c) => String.fromCharCode(c)).join(""), "PNG");
    assert.equal(await dataUrlToBlob("data:text/plain,a%20b").text(), "a b");
    assert.throws(() => dataUrlToBlob("https://example.com/x.png"), TypeError);
});
