import { test } from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { ISSUE_CAP, LIMITS, OUTSIDE_LIMITS, PivotkitError, validate, computePivot, describeSource, describeView, encode, normalize, outsideLimits, toEChartsOption, toGrid, toSeries, toViewFile, viewFromLayout } from "../src/index.js";
import { encodeViewLink } from "../src/link.js";
import { limitText } from "../src/internal.js";
import { rowsToCsv, rowsToCsvBytes, rowsToXlsx, toCsv, toCsvBytes, toJson, toTsv, toXlsx } from "../src/export.js";
import { derivedColumn } from "../src/derive.js";
import { ITEM_LENGTH } from "../src/limits.js";
import { cpuClock } from "../../../tests/cpu-time.js";
import { random } from "./fixtures.js";

const isError = (code, limit) => (e) => e instanceof PivotkitError && e.code === code && (limit === undefined || e.details.limit === limit);

/** n rows with a distinct row key and a distinct column key each: an n x n pivot. */
function square(n) {
    return encode(Array.from({ length: n }, (_, i) => ({ A: `a${i}`, W: `w${i}`, v: i })));
}

test("limitText: one wording of a limit for every package, numbers in en-US whatever the runtime's locale", () => {
    assert.equal(limitText(1001, 1000, "rows", "limits.rows"), "1,001 rows exceed the limit of 1,000 (limits.rows)");
    assert.equal(limitText(2_500_000, 2_000_000, "grid cells", "limits.cells"), "2,500,000 grid cells exceed the limit of 2,000,000 (limits.cells)");
    // the view link says it alike: names that do not compress make the deflated link run over LINK_LIMITS.text
    const rnd = random(1);
    const name = () => Array.from({ length: 43 }, () => String.fromCharCode(33 + Math.floor(rnd() * 94))).join("");
    const long = { rows: Array.from({ length: 1000 }, name) };
    assert.throws(() => encodeViewLink(long), (e) => e instanceof PivotkitError && /^[\d,]+ (bytes of the view|characters of the link) exceed the limit of [\d,]+ \(LINK_LIMITS\)$/.test(e.message));
});

test("a 5k x 5k pivot is refused before the dense grid is allocated", () => {
    const result = computePivot(square(5000), { rows: ["A"], cols: ["W"], values: [{ agg: "count" }] });
    const before = process.memoryUsage().heapUsed;
    const cpu = cpuClock();
    assert.throws(() => toGrid(result), isError("LIMIT_EXCEEDED", "cells"));
    assert.throws(() => toSeries(result), isError("LIMIT_EXCEEDED", "cells"));
    assert.throws(() => toEChartsOption(result), isError("LIMIT_EXCEEDED", "cells"));
    // nothing of the 25 million cells was built: they would take seconds and gigabytes
    assert.ok(cpu() < 1000, `${Math.round(cpu())} ms of CPU`);
    assert.ok(process.memoryUsage().heapUsed - before < 200e6, `${Math.round((process.memoryUsage().heapUsed - before) / 1e6)} MB`);
});

test("the cell limit is configurable and names itself in the error", () => {
    const result = computePivot(square(30), { rows: ["A"], cols: ["W"], values: [{ agg: "count" }] });
    // (2 header rows + 31 body rows) x (1 label column + 31 value columns)
    const grid = toGrid(result);
    assert.equal(grid.rows.length * grid.columnCount, 33 * 32);
    assert.throws(() => toGrid(result, { limits: { cells: 1000 } }), (e) => {
        assert.ok(isError("LIMIT_EXCEEDED", "cells")(e));
        assert.deepEqual(e.details, { limit: "cells", value: 1056, max: 1000 });
        assert.match(e.message, /limits\.cells/);
        return true;
    });
    assert.doesNotThrow(() => toGrid(result, { limits: { cells: 1056 } }));
    assert.equal(LIMITS.cells, 2_000_000);
});

/** n rows of 16 text fields with n distinct values each, every row a combination of its own. */
function wide(n) {
    return encode(Array.from({ length: n }, (_, i) => Object.fromEntries(Array.from({ length: 16 }, (_, j) => [`f${j}`, `v${(i * (j + 7)) % n}`]))));
}

test("a hostile view of many high-cardinality fields is refused quickly, with bounded memory", () => {
    const data = wide(50_000);
    const fields = Array.from({ length: 16 }, (_, j) => `f${j}`);
    const view = { rows: fields.slice(0, 8), cols: fields.slice(8), values: [{ agg: "count" }] };
    const before = process.memoryUsage().heapUsed;
    const cpu = cpuClock();
    // without the limits this builds 800,000 nodes and 4 million cells (gigabytes) and returns
    assert.throws(() => computePivot(data, view), isError("LIMIT_EXCEEDED", "groups"));
    assert.ok(cpu() < 3000, `${Math.round(cpu())} ms of CPU`);
    // up to the 500,000 nodes the limit allows (about 200 MB of trees) plus what the build leaves to
    // the garbage collector, which runs when it likes; the gigabytes of an unbounded build stay far above
    assert.ok(process.memoryUsage().heapUsed - before < 400e6, `${Math.round((process.memoryUsage().heapUsed - before) / 1e6)} MB`);
});

test("computePivot counts groups and cells against options.limits", () => {
    const data = square(30);
    const view = { rows: ["A"], cols: ["W"], values: [{ agg: "count" }] };
    // 31 row nodes + 31 column nodes; 30 (row leaf, column leaf) pairs of 2 x 2 cells each
    assert.throws(() => computePivot(data, view, { limits: { groups: 61 } }), (e) => {
        assert.ok(isError("LIMIT_EXCEEDED", "groups")(e));
        assert.match(e.message, /limits\.groups/);
        return true;
    });
    assert.doesNotThrow(() => computePivot(data, view, { limits: { groups: 62 } }));
    assert.throws(() => computePivot(data, view, { limits: { pivotCells: 119 } }), isError("LIMIT_EXCEEDED", "pivotCells"));
    assert.doesNotThrow(() => computePivot(data, view, { limits: { pivotCells: 120 } }));
    // the row tree alone already exceeds the limit: refused before the column tree is built
    assert.throws(() => computePivot(data, { rows: ["A"] }, { limits: { groups: 30 } }), isError("LIMIT_EXCEEDED", "groups"));
});

test("the lower bound of the groups is exact for axes without fields", () => {
    const data = encode([{ a: "x" }, { a: "y" }]);
    // rows: the root and two items; columns: the root alone
    assert.doesNotThrow(() => computePivot(data, { rows: ["a"] }, { limits: { groups: 4 } }));
    assert.throws(() => computePivot(data, { rows: ["a"] }, { limits: { groups: 3 } }), isError("LIMIT_EXCEEDED", "groups"));
    // no fields at all: one root per axis
    assert.doesNotThrow(() => computePivot(data, {}, { limits: { groups: 2 } }));
    assert.throws(() => computePivot(data, {}, { limits: { groups: 1 } }), isError("LIMIT_EXCEEDED", "groups"));
});

test("computePivot counts its cell updates before it builds anything, heavier for median and unique counts", () => {
    const data = encode(Array.from({ length: 30 }, (_, i) => ({ A: `a${i}`, W: `w${i}`, v: i })));
    // 30 rows x (1 row field + 1) x (1 column field + 1) x 1 measure
    const view = { rows: ["A"], cols: ["W"], values: [{ agg: "count" }] };
    assert.throws(() => computePivot(data, view, { limits: { work: 119 } }), (e) => {
        assert.ok(isError("LIMIT_EXCEEDED", "work")(e));
        assert.deepEqual(e.details, { limit: "work", value: 120, max: 119 });
        return true;
    });
    assert.doesNotThrow(() => computePivot(data, view, { limits: { work: 120 } }));
    // a median keeps every value: KEEPS_VALUES_WEIGHT, 10 updates each; a sort by a value adds a measure
    const heavy = { ...view, values: [{ field: "v", agg: "median" }], sort: [{ field: "A", by: "value", value: { field: "v", agg: "sum" } }] };
    assert.throws(() => computePivot(data, heavy, { limits: { work: 1319 } }), isError("LIMIT_EXCEEDED", "work"));
    assert.doesNotThrow(() => computePivot(data, heavy, { limits: { work: 1320 } }));
});

test("lists of distinct values: every character counts, in subtotals, totals and repeated values, before a list is joined", () => {
    const data = encode(Array.from({ length: 12 }, (_, i) => ({ A: `a${i % 2}`, B: `b${i % 3}`, C: `c${i % 2}`, id: `N-${100 + (i % 6)}`, n: 1000.5 + i })));
    const shown = (grid) => grid.rows.slice(grid.headerRows).flatMap((row) => row.filter((c) => c?.kind === "value")).reduce((sum, c) => sum + c.text.length, 0);
    const list = { field: "id", agg: "listUnique" };
    for (const [view, options] of [
        [{ rows: ["A", "B"], cols: ["C"], values: [list] }],
        // the same list three times is written three times
        [{ rows: ["A"], values: [list, { ...list, label: "again" }, { ...list, label: "more" }] }],
        // numbers as they are shown, with "; " between them in German
        [{ rows: ["A"], values: [{ field: "n", agg: "listUnique" }] }, { locale: "de-DE" }]
    ]) {
        const exact = shown(toGrid(computePivot(data, view, options)));
        assert.ok(exact > 50);
        assert.doesNotThrow(() => computePivot(data, view, { ...options, limits: { listText: exact } }));
        assert.throws(() => computePivot(data, view, { ...options, limits: { listText: exact - 1 } }), isError("LIMIT_EXCEEDED", "listText"), JSON.stringify(view));
    }
    // only lists count: the other aggregations of a text, and a list that is counted
    assert.doesNotThrow(() => computePivot(data, { rows: ["A"], values: [{ field: "id", agg: "countUnique" }, { field: "id", agg: "first" }] }, { limits: { listText: 1 } }));
});

test("lists of distinct values: 5,000 order numbers with subtotals pass, a report of gigabytes stops early", () => {
    const rows = (n, length) => encode(Array.from({ length: n }, (_, i) => ({ a: i % 5, b: (i >> 2) % 5, c: (i >> 3) % 4, d: (i >> 4) % 4, id: String(i).padStart(length, "x") })));
    const view = (values) => ({ rows: ["a", "b"], cols: ["c", "d"], values: Array.from({ length: values }, (_, i) => ({ field: "id", agg: "listUnique", label: `v${i}` })) });
    assert.doesNotThrow(() => toGrid(computePivot(rows(5_000, 10), view(3))));
    const large = rows(100_000, 100);
    const before = process.memoryUsage().heapUsed;
    assert.throws(() => computePivot(large, view(16)), isError("LIMIT_EXCEEDED", "listText"));
    assert.ok(process.memoryUsage().heapUsed - before < 100e6, `${Math.round((process.memoryUsage().heapUsed - before) / 1e6)} MB`);
});

test("an export counts the characters its cells hold, after quoting and escaping, and stops over limits.exportText", () => {
    const data = encode(Array.from({ length: 20 }, (_, i) => ({ id: `r${i}`, t: '"<&\n'.repeat(50) })));
    const view = { rows: ["t", "id"], values: [{ field: "t", agg: "first" }] };
    const grid = toGrid(computePivot(data, view));
    const indices = Array.from({ length: 20 }, (_, i) => i);
    const writers = {
        toCsv: (limits) => toCsv(grid, { limits }),
        flat: (limits) => toCsv(grid, { limits, flatHeader: true }),
        toCsvBytes: (limits) => toCsvBytes(grid, { limits }),
        toTsv: (limits) => toTsv(grid, { limits }),
        rows: (limits) => toTsv([["a", "x".repeat(20_000)]], { limits }),
        toJson: (limits) => toJson(grid, { limits }),
        toXlsx: (limits) => toXlsx(grid, { limits }),
        rowsToCsv: (limits) => rowsToCsv(data, indices, { limits }),
        rowsToCsvBytes: (limits) => rowsToCsvBytes(data, indices, { limits }),
        rowsToXlsx: (limits) => rowsToXlsx(data, indices, { limits })
    };
    for (const [name, write] of Object.entries(writers)) {
        assert.throws(() => write({ exportText: 5_000 }), isError("LIMIT_EXCEEDED", "exportText"), name);
        assert.doesNotThrow(() => write({ exportText: 100_000 }), name);
    }
    // for the CSV all of it but the separators and line ends, a quote written twice; a cell's own two
    // quotes may count or not
    const csv = toCsv(grid);
    const cells = csv.length - 2 * grid.rows.length - (grid.columnCount - 1) * grid.rows.length;
    assert.ok(cells > 2 * 20 * 245, "every row holds the text twice, as a label and as a value");
    assert.doesNotThrow(() => toCsv(grid, { limits: { exportText: cells } }));
    assert.throws(() => toCsv(grid, { limits: { exportText: cells - 2 * grid.rows.length * grid.columnCount - 1 } }), isError("LIMIT_EXCEEDED", "exportText"));
    // the column labels of the JSON, which the grid holds once
    const wide = toGrid(computePivot(data, { cols: ["t", "id"], values: [{ agg: "count" }] }));
    assert.throws(() => toJson(wide, { limits: { exportText: 5_000 } }), isError("LIMIT_EXCEEDED", "exportText"));
});

test("the one header row of flatHeader counts each label once per column that repeats it, and no more", () => {
    const label = "L".repeat(1_000);
    const grid = toGrid(computePivot(encode(Array.from({ length: 40 }, (_, i) => ({ group: label, id: i }))), { cols: ["group", "id"], values: [{ agg: "count" }], totals: { rows: false, cols: false, subtotals: false } }));
    const csv = toCsv(grid, { flatHeader: true });
    assert.ok(csv.length > 40_000, "every column's header holds the label");
    // all characters but the separators and the line ends
    const cells = csv.split("\r\n").reduce((sum, line) => sum + line.replaceAll(",", "").length, 0);
    assert.doesNotThrow(() => toCsv(grid, { flatHeader: true, limits: { exportText: cells } }));
    assert.throws(() => toCsv(grid, { flatHeader: true, limits: { exportText: cells - 1 } }), isError("LIMIT_EXCEEDED", "exportText"));
});

test("a long text that sixteen values repeat in every row is refused before the file is built", () => {
    const text = "L".repeat(5_000);
    const grid = toGrid(computePivot(encode(Array.from({ length: 20_000 }, (_, i) => ({ id: i, t: text }))), { rows: ["id"], values: Array.from({ length: 16 }, (_, i) => ({ field: "t", agg: "first", label: `v${i}` })) }));
    for (const write of [toCsv, toJson, toXlsx]) {
        assert.throws(() => write(grid), isError("LIMIT_EXCEEDED", "exportText"), write.name);
    }
});

test("many low-cardinality fields with many medians are refused before any work", () => {
    // 16 constant fields pass groups and pivotCells; 8 x 8 levels x 16 medians would keep about
    // 650 million values (gigabytes, minutes) without the work limit
    const data = encode(Array.from({ length: 50_000 }, (_, i) => Object.fromEntries([...Array.from({ length: 16 }, (_, j) => [`f${j}`, "c"]), ...Array.from({ length: 16 }, (_, j) => [`v${j}`, (i * (j + 1)) % 1000])])));
    const fields = Array.from({ length: 16 }, (_, j) => `f${j}`);
    const view = { rows: fields.slice(0, 8), cols: fields.slice(8), values: Array.from({ length: 16 }, (_, j) => ({ field: `v${j}`, agg: "median" })) };
    const before = process.memoryUsage().heapUsed;
    const cpu = cpuClock();
    assert.throws(() => computePivot(data, view), isError("LIMIT_EXCEEDED", "work"));
    assert.ok(cpu() < 500, `${Math.round(cpu())} ms of CPU`);
    assert.ok(process.memoryUsage().heapUsed - before < 50e6, `${Math.round((process.memoryUsage().heapUsed - before) / 1e6)} MB`);
});

test("the limits page states every default as LIMITS holds it", () => {
    // docs/concepts/limits.md owns the numbers and why they are what they are; a change edits both
    const page = readFileSync(new URL("../../../docs/concepts/limits.md", import.meta.url), "utf8");
    const documented = new Map([...page.matchAll(/^\| `(\w+)` \| ([\d,]+)/gm)].map((m) => [m[1], Number(m[2].replaceAll(",", ""))]));
    for (const [name, value] of Object.entries(LIMITS)) {
        assert.equal(documented.get(name), value, name);
    }
});

test("limits.groups is at most 2^27, where cell keys (row node id x column count + column node id) stay exact", () => {
    const half = 2 ** 27 / 2;
    assert.ok(half * half + half < Number.MAX_SAFE_INTEGER);
    assert.throws(() => computePivot(square(2), {}, { limits: { groups: 2 ** 27 + 1 } }), isError("INVALID_OPTION"));
    assert.doesNotThrow(() => computePivot(square(2), {}, { limits: { groups: 2 ** 27 } }));
});

test("invalid limits are a programmer error", () => {
    const result = computePivot(square(2), { rows: ["A"] });
    for (const limits of [{ cells: 0 }, { cells: 1.5 }, { cells: "10" }, { nope: 1 }, "x", [], [5]]) {
        assert.throws(() => toGrid(result, { limits }), isError("INVALID_OPTION"), JSON.stringify(limits));
    }
});

test("encode refuses more rows than limits.rows", () => {
    const rows = Array.from({ length: 11 }, () => ({ a: 1 }));
    assert.throws(() => encode(rows, { limits: { rows: 10 } }), isError("LIMIT_EXCEEDED", "rows"));
    assert.equal(encode(rows, { limits: { rows: 11 } }).length, 11);
});

test("XLSX: more columns or rows than an Excel sheet holds is a clear error", () => {
    // 16,384 value columns plus the label column
    const wide = toGrid(computePivot(square(16_384), { cols: ["W"], values: [{ agg: "count" }], totals: { grandTotalColumn: false } }));
    assert.equal(wide.columnCount, 16_385);
    assert.throws(() => toXlsx(wide), isError("LIMIT_EXCEEDED", "xlsxColumns"));
    // a grid of 1,048,577 rows; sparse, so the test needs no memory
    const tall = { ...wide, rows: new Array(1_048_577), columnCount: 1 };
    assert.throws(() => toXlsx(tall), isError("LIMIT_EXCEEDED", "xlsxRows"));
    // Excel's size is no setting: the message names none
    assert.throws(() => toXlsx(tall), { message: "1,048,577 rows exceed the limit of 1,048,576 (an Excel sheet)" });
});

test("wrong arguments throw PivotkitError, not a TypeError deep inside", () => {
    const data = square(2);
    const cases = {
        "computePivot(null)": () => computePivot(null, {}),
        "computePivot({})": () => computePivot({}, {}),
        "toGrid(null)": () => toGrid(null),
        "toGrid({})": () => toGrid({}),
        "toSeries(null)": () => toSeries(null),
        "toEChartsOption(undefined)": () => toEChartsOption(undefined),
        "toXlsx({})": () => toXlsx({}),
        "toCsv(null)": () => toCsv(null),
        "encode({ length: 4e9 })": () => encode({ length: 4e9 }),
        "toViewFile(null)": () => toViewFile(null),
        "viewFromLayout with a filter in a cycle": () => {
            const filter = { field: "A", type: "in", items: [] };
            filter.self = filter;
            return viewFromLayout({ rows: ["A"], filters: [filter] }, describeSource(data));
        },
        "viewFromLayout with a BigInt in a filter": () => viewFromLayout({ rows: ["A"], filters: [{ field: "A", type: "in", items: [1n] }] }, describeSource(data))
    };
    for (const [name, fn] of Object.entries(cases)) {
        assert.throws(fn, isError("INVALID_ARGUMENT"), name);
    }
    // a bad view is never an error
    assert.doesNotThrow(() => toGrid(computePivot(data, { rows: 5, values: "x", formatting: { locale: "<script>" } })));
});

test("an invalid locale or time zone in the options is a programmer error", () => {
    const data = square(2);
    assert.throws(() => computePivot(data, {}, { locale: "xx_invalid" }), isError("INVALID_OPTION"));
    assert.throws(() => toGrid(computePivot(data, {}), { locale: 5 }), isError("INVALID_OPTION"));
    assert.throws(() => encode([], { timeZone: "Mars/Olympus" }), isError("INVALID_OPTION"));
});

test("the cache of derived columns and sort orders is bounded", () => {
    const rows = Array.from({ length: 1000 }, (_, i) => ({ a: `x${i % 5}`, v: i }));
    const data = encode(rows);
    for (let size = 1; size <= 300; size++) {
        computePivot(data, { rows: ["b"], derived: [{ name: "b", field: "v", by: "bin", size }], values: [{ field: "v", agg: "sum" }] });
    }
    assert.ok(data.cache.size <= LIMITS.cacheEntries, `${data.cache.size} entries`);
    const small = encode(rows, { limits: { cacheEntries: 4 } });
    for (let size = 1; size <= 20; size++) {
        derivedColumn(small, { name: "b", field: "v", by: "bin", size, origin: 0 });
    }
    assert.equal(small.cache.size, 4);
    // an evicted column is rebuilt with the same content
    const again = computePivot(small, { rows: ["b"], derived: [{ name: "b", field: "v", by: "bin", size: 1 }], values: [{ agg: "count" }] });
    assert.equal(again.rowRoot.children.length, 1000);
});

test("a view from outside gets the tighter preset: the host's lower value stays lower, its other limits stay", () => {
    assert.deepEqual(OUTSIDE_LIMITS, { filters: 50, json: 1_000_000 });
    assert.deepEqual(outsideLimits(), { filters: 50, json: 1_000_000 });
    assert.deepEqual(outsideLimits({ filters: 10, rows: 5 }), { filters: 10, json: 1_000_000, rows: 5 });
    assert.deepEqual(outsideLimits({ filters: 500, json: 2_000 }), { filters: 50, json: 2_000 });
    // a view as large as a link or a view file may be is the most a view from outside is
    const long = { chart: { title: "x".repeat(1_000_001) } };
    assert.deepEqual(normalize(long, null, { limits: outsideLimits() }).issues.map((i) => i.code), ["tooLarge"]);
    assert.equal(normalize(long, null).issues.some((i) => i.code === "tooLarge"), false);
    const sales = encode([{ Region: "North" }]);
    const view = { filters: Array.from({ length: 60 }, () => ({ field: "Region", type: "include", items: ["North"] })) };
    const { view: kept, issues } = normalize(view, sales, { limits: outsideLimits() });
    assert.equal(kept.filters.length, 50);
    assert.deepEqual(issues.map((i) => [i.code, i.params]), [["tooMany", { max: 50 }]]);
    assert.equal(normalize(view, sales).view.filters.length, 60);
});

test("the text a text filter compares with is capped by limits.textValue", () => {
    const sales = encode([{ Region: "North" }]);
    const filter = (value) => ({ filters: [{ field: "Region", type: "label", op: "contains", value }] });
    assert.equal(normalize(filter("x".repeat(LIMITS.textValue)), sales).issues.length, 0);
    assert.deepEqual(normalize(filter("x".repeat(LIMITS.textValue + 1)), sales).issues.map((i) => [i.code, i.params]), [["filterText", { max: LIMITS.textValue }]]);
    assert.equal(normalize(filter("xx"), sales, { limits: { textValue: 1 } }).issues[0].code, "filterText");
});

test("the issues of one view are capped per code and in all, the rest counted in one last issue", () => {
    const sales = encode([{ Region: "North" }]);
    // one unknown key per entry: a small view that would give an issue per key
    const keys = Object.fromEntries(Array.from({ length: 5_000 }, (_, i) => [`k${i}`, 1]));
    const { issues } = normalize(keys, sales);
    assert.equal(issues.length, ISSUE_CAP.perCode + 1);
    assert.deepEqual(issues.at(-1), {
        path: "", message: `${5_000 - ISSUE_CAP.perCode} more issues left out`, code: "tooManyIssues", severity: "warning",
        params: { value: String(5_000 - ISSUE_CAP.perCode), max: ISSUE_CAP.perCode }
    });
    // many codes: at most ISSUE_CAP.total in all, the errors still make the view invalid
    const bad = [
        { field: "Nope", type: "in", items: [] }, { field: "Region", type: "include" }, { field: "Region", type: "in" },
        { field: "Region", type: "text", op: "has", value: "N" }, { field: "Region", type: "text", op: "contains" },
        { field: "Region", type: "in", items: [], not: 1 }, { field: "Region", type: "in", items: [], blanks: "some" },
        { field: "Region", type: "top", count: -1 }, { field: "Region", type: "value", op: "=" },
        { field: "Region", type: "compare", op: ">", value: 1 }, { field: "Region", type: "in", items: [], extra: 1 }
    ];
    const many = { version: 2, filters: Array.from({ length: 1_200 }, (_, i) => bad[i % bad.length]) };
    const result = validate(many, sales, { limits: { filters: 2_000 } });
    assert.equal(result.errors.length + result.warnings.length, ISSUE_CAP.total + 1);
    assert.equal(result.valid, false);
    assert.equal(result.warnings.at(-1).code, "tooManyIssues");
});

test("itemHints: the items of a field it says no for are not looked up, in every function that lists issues", () => {
    const data = encode([{ Region: "North", Product: "Pear" }]);
    const items = Array.from({ length: ISSUE_CAP.perCode + 5 }, () => "north");
    const view = { version: 2, filters: [{ field: "region", type: "in", items, blanks: "exclude" }, { field: "Product", type: "in", items: ["pear"], blanks: "exclude" }] };
    const told = (issues) => issues.map((i) => [i.code, i.params?.field]);
    assert.deepEqual(told(normalize(view, data).issues).at(-1), ["tooManyIssues", undefined]);
    const asked = [];
    const options = { itemHints: (field) => asked.push(field) && field !== "Region" };
    for (const list of [() => normalize(view, data, options).issues, () => validate(view, data, options).warnings, () => computePivot(data, view, options).issues, () => describeView(view, data, options).warnings]) {
        asked.length = 0;
        assert.deepEqual(told(list()), [["itemCase", "Product"]]);
        // once per field and pass (describeView checks and normalizes), not once per item
        assert.deepEqual([...new Set(asked)], ["Region", "Product"]);
        assert.ok(asked.length <= 4, String(asked.length));
        // only true is a yes
        assert.deepEqual(told(normalize(view, data, { itemHints: () => /** @type {any} */ (undefined) }).issues), []);
    }
    for (const itemHints of [null, false, true]) {
        assert.throws(() => normalize(view, data, { itemHints: /** @type {any} */ (itemHints) }), (e) => e instanceof PivotkitError && e.code === "INVALID_OPTION");
    }
});

test("itemHints: a field's own order is looked up only for a yes to sortNoItems", () => {
    const encoded = encode([{ Region: "North", Product: "Pear" }]);
    const looked = [];
    const data = Object.assign(Object.create(encoded), { column: (name) => looked.push(name) && encoded.column(name) });
    const view = { version: 2, sort: ["Region", "Product"].map((field) => ({ field, by: "custom" })) };
    const asked = [];
    const options = { itemHints: (field, code) => asked.push([field, code]) && field !== "Region" };
    for (const check of [validate, describeView]) {
        asked.length = looked.length = 0;
        assert.deepEqual(check(view, data, options).warnings.map((i) => [i.code, i.params?.field]), [["sortNoItems", "Product"]], check.name);
        assert.deepEqual([asked, looked], [[["Region", "sortNoItems"], ["Product", "sortNoItems"]], ["Product"]], check.name);
    }
    assert.deepEqual(validate(view, data, { itemHints: () => /** @type {any} */ (undefined) }).warnings, []);
});

test("an item longer than ITEM_LENGTH is an issue, never cut to a shorter item", () => {
    const sales = encode([{ Region: "North" }]);
    const long = "x".repeat(ITEM_LENGTH + 1);
    const { view, issues } = normalize({ version: 2, filters: [{ field: "Region", type: "in", items: ["North", long], blanks: "exclude" }], sort: [{ field: "Region", by: "custom", items: [long] }] }, sales);
    assert.deepEqual(view.filters[0].items, ["North"]);
    assert.deepEqual(view.sort, [{ field: "Region", by: "custom", order: "asc", items: [] }]);
    assert.deepEqual(issues.map((i) => [i.path, i.code, i.params]), [
        ["filters[0].items", "itemTooLong", { max: ITEM_LENGTH }],
        ["sort[0].items", "itemTooLong", { max: ITEM_LENGTH }]
    ]);
    assert.equal(normalize({ filters: [{ field: "Region", type: "include", items: ["x".repeat(ITEM_LENGTH)] }] }, sales).issues.length, 0);
});
