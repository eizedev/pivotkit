import { test } from "node:test";
import assert from "node:assert/strict";
import { encode, fieldItems, normalize, computePivot, PivotkitError } from "../src/index.js";
import { SALES } from "./fixtures.js";

const data = encode(SALES);

test("the values of a field with their row counts, in label order and blank last", () => {
    const r = fieldItems(data, "region");
    assert.equal(r.field, "Region");
    assert.equal(r.type, "string");
    assert.deepEqual(r.items, [
        { value: "North", label: "North", count: 3, kept: true },
        { value: "South", label: "South", count: 3, kept: true },
        { value: "West", label: "West", count: 1, kept: true },
        { value: null, label: "(blank)", count: 1, kept: true }
    ]);
    assert.equal(r.truncated, false);
    assert.equal(fieldItems(data, "Region", { labels: { blank: "(leer)" } }).items.at(-1).label, "(leer)");
});

test("a list that fits the limit exactly, including its blank, is complete", () => {
    const list = fieldItems(data, " region ", { limits: { items: 4 } });
    assert.equal(list.field, "Region");
    assert.deepEqual(list.items.map((item) => item.value), ["North", "South", "West", null]);
    assert.equal(list.truncated, false);
    assert.equal(list.blanks, 1);
    const cut = fieldItems(data, "Region", { limits: { items: 3 } });
    assert.deepEqual([cut.truncated, cut.items.some((item) => item.value === null), cut.blanks], [true, false, 1]);
});

test("a derived field of the view lists its groups, and its values filter the pivot", () => {
    const view = { derived: [{ name: "Month", field: "Date", by: "yearMonth" }] };
    const r = fieldItems(data, " Month ", { view });
    assert.equal(r.field, "Month");
    // The source name Date fits the host limit, but the derived name Month does not.
    assert.equal(fieldItems(data, "Month", { view, limits: { name: 4 } }), null);
    assert.deepEqual(r.items.map((i) => [i.label, i.count]), [["Dec 2025", 1], ["Jan 2026", 2], ["Feb 2026", 2], ["Mar 2026", 2], ["Apr 2026", 1]]);
    // an item value names the group in an include filter
    const pivot = computePivot(data, { ...view, rows: ["Month"], filters: [{ field: "Month", type: "include", items: [r.items[1].value] }] });
    assert.deepEqual(pivot.rowRoot.children.map((n) => n.key), [202601]);
});

test("dates are listed as wall-clock milliseconds that an include filter accepts", () => {
    const r = fieldItems(data, "Date", { locale: "de-DE" });
    assert.equal(r.items[0].value, Date.UTC(2025, 11, 31));
    assert.equal(r.items[0].label, "31.12.2025");
    const { view, issues } = normalize({ filters: [{ field: "Date", type: "include", items: [r.items[0].value] }] }, data);
    assert.deepEqual(issues, []);
    assert.deepEqual(view.filters[0].items, [Date.UTC(2025, 11, 31)]);
});

test("numbers sort by value; the list is cut at limits.items", () => {
    const r = fieldItems(data, "Units", { limits: { items: 3 } });
    assert.deepEqual(r.items.map((i) => i.value), [1, 2, 3]);
    assert.equal(r.truncated, true);
});

test("a number's label is the table's: the locale's decimal mark, which a rule on the label reads (#1481)", () => {
    const sizes = encode([{ Size: 1.5 }, { Size: 1234.5 }, { Size: 2024 }]);
    const labels = (options) => fieldItems(sizes, "Size", options).items.map((i) => i.label);
    assert.deepEqual(labels({ locale: "de-DE" }), ["1,5", "1234,5", "2024"]);
    assert.deepEqual(labels({}), ["1.5", "1234.5", "2024"]);
    const view = { version: 2, rows: ["Size"], values: [{ field: "Size", agg: "listUnique" }], filters: [{ field: "Size", type: "text", on: "label", op: "endsWith", value: ",5" }] };
    const result = computePivot(sizes, view, { locale: "de-DE" });
    assert.deepEqual(result.rowRoot.children.map((n) => n.key), [1.5, 1234.5]);
    assert.equal(result.value(result.rowRoot, result.colRoot, 0), "1,5; 1234,5", "a comma between them would read as one more item");
    assert.equal(computePivot(sizes, { ...view, filters: [] }).value(result.rowRoot, result.colRoot, 0), "1.5, 1234.5, 2024");
});

test("a rule on a number's label reads it with the locale's mark and with a dot, as older views name it (#1481)", () => {
    const sizes = encode([{ Size: 1.5 }, { Size: 2 }, { Size: 2.5 }]);
    const kept = (filter, locale = "de-DE") => computePivot(sizes, { version: 2, rows: ["Size"], values: [], filters: [{ field: "Size", type: "text", on: "label", ...filter }] }, { locale }).rowRoot.children.map((n) => n.key);
    for (const value of ["1.5", "1,5"]) {
        assert.deepEqual(kept({ op: "equals", value }), [1.5], value);
        assert.deepEqual(kept({ op: "contains", value, not: true }), [2, 2.5], `not ${value}`);
    }
    assert.deepEqual(kept({ op: "equals", value: "1,5" }, "en-US"), [], "no comma where the report shows none");
    // a text that looks like a number is its text alone
    const codes = encode([{ Code: "1,5" }, { Code: "x" }]);
    assert.deepEqual(computePivot(codes, { version: 2, rows: ["Code"], values: [], filters: [{ field: "Code", type: "text", on: "label", op: "equals", value: "1.5" }] }, { locale: "de-DE" }).rowRoot.children, []);
});

test("an unknown field gives null; data that is not encoded throws", () => {
    assert.equal(fieldItems(data, "Nope"), null);
    assert.equal(fieldItems(data, 42), null);
    assert.throws(() => fieldItems([], "Region"), (e) => e instanceof PivotkitError && e.code === "INVALID_ARGUMENT" && /^fieldItems\(/.test(e.message));
    assert.throws(() => fieldItems(data, "Region", 0), { code: "INVALID_OPTION", message: /^fieldItems:/ });
});

test("kept: the items the field's own rules keep; picks and conditions on totals are not counted", () => {
    const view = {
        derived: [{ name: "Year", field: "Date", by: "year" }],
        filters: [
            { field: "Region", type: "exclude", items: ["North"] },
            { field: "Region", type: "label", op: "contains", value: "th" },
            { field: "Region", type: "value", op: ">", value: 100 },
            { field: "Year", type: "relative", unit: "month", count: 3 },
            { field: "Price", type: "compare", op: ">=", value: 20 }
        ]
    };
    const kept = (field, options = {}) => fieldItems(data, field, { view, ...options }).items.map((i) => [i.value, i.kept]);
    // North is kept by its rule (contains "th"), though not picked; West and blank have no "th"
    assert.deepEqual(kept("Region"), [["North", true], ["South", true], ["West", false], [null, false]]);
    // a year is kept when a row of it is in the range: 2025-12-31 with today 2026-02-01
    assert.deepEqual(kept("Year", { now: "2026-02-01" }), [[2025, true], [2026, true]]);
    assert.deepEqual(kept("Year", { now: "2026-05-01" }), [[2025, false], [2026, true]]);
    assert.deepEqual(kept("Price").filter(([, k]) => k).map(([v]) => v), [20, 25, 30]);
    // no rule: every item kept
    assert.ok(fieldItems(data, "Product", { view }).items.every((i) => i.kept));
});
