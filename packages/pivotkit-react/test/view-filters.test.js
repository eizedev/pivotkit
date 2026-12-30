// Picking items and filtering a view by labels, values and Top N.
import { test } from "node:test";
import assert from "node:assert/strict";
import { computePivot, normalize } from "pivotkit-core";
import {
    addField, filterZoneFields, itemKey, isFiltered, selectedItems, ruleOp, opOf, hiddenNot, pickFilter, emptyPick, numericResult,
    sameRef
} from "../src/view-ops.js";
import {
    RULE_OPS, searchItems, filterState, measureChoices, removeRules, dropsUnlisted, setItemFilter, setLabelFilter, setListedItems, setTopFilter,
    setValueFilter, withMeasure
} from "../src/menu-ops.js";
import { refLabel, valueConditionText } from "../src/names.js";
import { LABELS } from "../src/labels.js";
import { MENU } from "./helpers.js";
import { data, norm } from "./view-data.js";

test("item filters exclude what is not selected; selectedItems reads them back", () => {
    const all = ["North", "South", "West"];
    let v = setItemFilter(norm({ rows: ["Region"] }), "Region", ["North", "West"], all);
    assert.deepEqual(norm(v).filters, [{ field: "Region", type: "in", items: ["South"], not: true, blanks: "include" }]);
    assert.deepEqual(selectedItems(norm(v), "Region", all), ["North", "West"]);
    assert.equal(isFiltered(v, "Region"), true);
    v = setItemFilter(v, "Region", all, all);
    assert.deepEqual(v.filters, [], "everything selected is no filter");
    const inc = norm({ filters: [{ field: "Region", type: "include", items: ["South"] }] });
    assert.deepEqual(selectedItems(inc, "Region", all), ["South"]);
    // a field in the Filters zone stays there when its filter is cleared
    const zone = setItemFilter(inc, "Region", all, all);
    assert.deepEqual(filterZoneFields(zone), ["Region"]);
});

/** A list cut after two values, and what the picks of Region become when `ticked` is ticked in it. */
const cut = { truncated: true, items: ["North", null].map((value) => ({ value })) };
const tick = (view, ticked, options = {}) => setListedItems(view, "Region", new Set(ticked.map(itemKey)), cut, { everything: false, max: 3, ...options });
const pickView = (pick) => norm({ rows: ["Region"], filters: [{ field: "Region", type: "in", ...pick }] });

test("a tick in a list cut at the limit changes only its value (#1840)", () => {
    const out = pickView({ items: ["West"], not: true, blanks: "include" });
    const both = tick(out, [null]);
    assert.deepEqual(both.filters, [{ field: "Region", type: "in", items: ["West", "North"], not: true, blanks: "include" }]);
    assert.deepEqual(tick(both, ["North", null]).filters, out.filters, "and back");
    assert.equal(tick(out, ["North"]).filters[0].blanks, "exclude");
    assert.deepEqual(tick(norm({ rows: ["Region"] }), [null]).filters, pickView({ items: ["North"], not: true, blanks: "include" }).filters);
    assert.deepEqual(tick(pickView({ items: ["North"], not: true, blanks: "include" }), ["North", null]).filters, [], "nothing left out is no filter");
    // Select all lets every value in, listed or not
    assert.deepEqual(tick(out, ["North", null], { everything: true }).filters, []);
});

test("a list of values to keep stays one after a tick in a cut list (#1840)", () => {
    const keep = pickView({ items: ["West"], not: false, blanks: "exclude" });
    assert.deepEqual(tick(keep, ["North"]).filters, [{ field: "Region", type: "in", items: ["West", "North"], not: false, blanks: "exclude" }]);
    assert.deepEqual(tick(tick(keep, ["North"]), []).filters, keep.filters);
    const blanks = pickView({ items: [], not: false, blanks: "only" });
    assert.deepEqual(tick(blanks, ["North", null]).filters, [{ field: "Region", type: "in", items: ["North"], not: false, blanks: "include" }]);
    // two picks of one field: a value passes both or none
    const two = { ...keep, filters: [...keep.filters, ...pickView({ items: ["North"], not: true, blanks: "include" }).filters] };
    assert.deepEqual(selectedItems(tick(two, ["North"]), "Region", ["North", "South", "West"]), ["North", "West"]);
});

test("a tick that does not fit a full pick changes nothing; one that takes a value off does (#1840)", () => {
    const full = pickView({ items: ["West", "South"], not: true, blanks: "include" });
    assert.equal(tick(full, [null], { max: 2 }), null);
    assert.equal(tick(full, ["North"], { max: 2 }).filters[0].blanks, "exclude", "a blank takes no room");
    const listed = pickView({ items: ["West", "North"], not: true, blanks: "include" });
    assert.deepEqual(tick(listed, ["North", null], { max: 2 }).filters[0].items, ["West"]);
});

test("dropsUnlisted: whether the picks leave out values a cut list does not show (#1840)", () => {
    const drops = (pick, list = cut) => dropsUnlisted(pickView(pick), "Region", list);
    assert.equal(drops({ items: ["West"], not: true, blanks: "include" }), true);
    assert.equal(drops({ items: ["North"], not: true, blanks: "include" }), false);
    assert.equal(drops({ items: ["North"], not: false, blanks: "exclude" }), true);
    assert.equal(drops({ items: [], not: false, blanks: "only" }), true);
    assert.equal(drops({ items: ["West"], not: true, blanks: "include" }, { ...cut, truncated: false }), false);
    // blank items come last, so a cut list does not show them: named only where the field has some
    const noBlank = { ...cut, items: cut.items.filter((i) => i.value !== null) };
    assert.equal(drops({ items: [], not: true, blanks: "exclude" }, { ...noBlank, blanks: 3 }), true);
    assert.equal(drops({ items: [], not: true, blanks: "exclude" }, { ...noBlank, blanks: 0 }), false);
});

test("a rule on blank items is named in the field menu (#1901)", () => {
    const view = (not) => norm({ rows: ["Region"], filters: [{ field: "Region", type: "blank", not }] });
    assert.equal(filterState(view(false), "Region", null, MENU.en, "en-US"), "is (blank)");
    assert.equal(filterState(view(true), "Region", null, MENU.en, "en-US"), "is not (blank)");
});

test("a new condition after × goes before the next name rule (#1850)", () => {
    const filters = ["o", "th"].map((value) => ({ field: "Region", type: "text", op: "contains", value }));
    const saved = norm({ rows: ["Region"], filters });
    const cleared = setLabelFilter(saved, "Region", null);
    const changed = setLabelFilter(cleared, "Region", { op: "beginsWith", value: "N", on: "value" }, null);
    assert.deepEqual(changed.filters.map((f) => f.value), ["N", "th"]);
    assert.deepEqual(changed.filters[1], saved.filters[1]);
});

test("label conditions and top N", () => {
    let v = setLabelFilter(norm({ rows: ["Region"] }), "Region", { op: "contains", value: "th" });
    assert.deepEqual(computePivot(data, v).rowRoot.children.map((n) => n.key), ["North", "South"]);
    v = setLabelFilter(v, "Region", null);
    v = setTopFilter(norm({ ...v, values: [{ field: "Units", agg: "sum" }] }), "Region", { count: 1, by: { field: "Units", agg: "sum" } });
    assert.deepEqual(computePivot(data, v).rowRoot.children.map((n) => n.key), ["South"]);
    assert.deepEqual(setTopFilter(v, "Region", null).filters, []);
});

test("the menu says what a filter keeps, in short: shown of total, the text condition, the value condition", () => {
    const labels = MENU.en;
    let v = norm({ rows: ["Region"], values: [{ field: "Units", agg: "sum" }] });
    assert.equal(filterState(v, "Region", null, labels, "en-US"), null);
    v = setLabelFilter(v, "Region", { op: "contains", value: "or" });
    assert.equal(filterState(v, "Region", { summary: { shown: 15, total: 1045 } }, labels, "en-US"), "15 of 1,045, contains “or”");
    // each language its own quotation marks (labels.quote)
    assert.equal(filterState(v, "region", null, MENU.de, "de-DE"), "enthält „or“");
    assert.equal(filterState(v, "Region", null, { ...MENU.en, quote: "«{text}»" }, "fr-FR"), "contains «or»");
    v = norm(setValueFilter(v, "Region", { by: { field: "Units", agg: "sum" }, op: ">", value: 1000 }));
    assert.equal(filterState(v, "Region", null, labels, "en-US"), "Sum of Units > 1,000, contains “or”");
    assert.equal(filterState(v, "Region", null, MENU.de, "de-DE"), "Summe von Units > 1.000, enthält „or“");
});

test("a value condition: set, changed, removed; it keeps the field's other filters and names its value", () => {
    const units = { field: "Units", agg: "sum" };
    let v = norm({ rows: ["Region"], values: [units, { field: "Units", agg: "max", label: "Biggest" }] });
    v = setItemFilter(v, "Region", ["North", "South"], ["North", "South", "West"]);
    v = setValueFilter(v, "Region", { by: units, op: ">=", value: 3 });
    const checked = normalize(v, data);
    assert.deepEqual(checked.issues, []);
    assert.deepEqual(checked.view.filters.map((f) => f.type).sort(), ["in", "value"]);
    // what the engine keeps: North 3, South 7; West is excluded by the item filter
    const r = computePivot(data, v);
    assert.deepEqual(r.rowRoot.children.map((n) => n.key), ["North", "South"]);
    // between takes a second number; a new condition replaces the old one
    v = setValueFilter(v, "Region", { by: { field: "Units", agg: "max" }, op: "between", value: 2, value2: 5 });
    assert.deepEqual(v.filters.filter((f) => f.type === "value"), [{ field: "Region", type: "value", by: { field: "Units", agg: "max" }, op: "between", value: 2, value2: 5, not: false }]);
    // "is not between" of the menu is between with not
    const notBetween = setValueFilter(v, "Region", { by: { field: "Units", agg: "max" }, op: "notBetween", value: 2, value2: 5 });
    assert.deepEqual(computePivot(data, notBetween).rowRoot.children.map((n) => n.key), ["South"]);
    assert.equal(valueConditionText(notBetween, notBetween.filters.find((f) => f.type === "value"), LABELS.en, "en-US"), "Biggest not between 2 and 5");
    assert.deepEqual(computePivot(data, v).rowRoot.children.map((n) => n.key), ["North"]);
    assert.equal(valueConditionText(v, v.filters.find((f) => f.type === "value"), LABELS.en, "en-US"), "Biggest between 2 and 5");
    assert.equal(valueConditionText(v, { op: "=", not: true, value: 0.5 }, LABELS.de, "de-DE"), "Summe von Units ≠ 0,5");
    // Remove the rules takes it and keeps the picks; Clear takes it alone
    assert.deepEqual(removeRules(v, "Region").filters.map((f) => f.type), ["in"]);
    assert.deepEqual(setValueFilter(v, "Region", null).filters.map((f) => f.type), ["in"]);
});

test("editing one value condition or top N keeps the field's other ones of that type", () => {
    const units = { field: "Units", agg: "sum" };
    const v = norm({
        rows: ["Region"],
        values: [units],
        filters: [
            { field: "Region", type: "value", op: ">", value: 1, by: units },
            { field: "Region", type: "value", op: "<", value: 9, by: units },
            { field: "Region", type: "top", count: 2, by: units },
            { field: "Region", type: "top", count: 1, bottom: true, by: units }
        ]
    });
    const [first, second] = v.filters.filter((f) => f.type === "value");
    const edited = setValueFilter(v, "Region", { by: units, op: ">=", value: 2 }, first);
    assert.deepEqual(edited.filters.filter((f) => f.type === "value").map((f) => [f.op, f.value]), [[">=", 2], ["<", 9]]);
    const cleared = setValueFilter(v, "Region", null, first);
    assert.deepEqual(cleared.filters.filter((f) => f.type === "value"), [second]);
    const [top] = v.filters.filter((f) => f.type === "top");
    const topEdited = setTopFilter(v, "Region", { count: 5, bottom: false, by: units }, top);
    assert.deepEqual(topEdited.filters.filter((f) => f.type === "top").map((f) => [f.count, f.bottom]), [[5, false], [1, true]]);
    // a new one, without a previous entry, goes after the field's filters
    const added = setValueFilter(norm({ rows: ["Region"], values: [units] }), "Region", { by: units, op: ">", value: 0 }, undefined);
    assert.equal(added.filters.length, 1);
    // the last filter of a field in the Filters zone leaves it there, filtering nothing
    let z = addField(norm({ values: [units] }), "Product", "filters");
    z = norm(setValueFilter(z, "Product", { by: units, op: ">", value: 0 }));
    assert.deepEqual(setValueFilter(z, "Product", null, z.filters.find((f) => f.type === "value")).filters, [{ field: "Product", type: "in", items: [], not: true, blanks: "include" }]);
});

test("a measure the view no longer shows stays a choice, so applying again keeps it", () => {
    const choices = [{ field: "Units", agg: "sum" }];
    assert.equal(withMeasure(choices, { field: "units", agg: "sum" }), choices);
    assert.deepEqual(withMeasure(choices, { field: "Units", agg: "max" }), [...choices, { field: "Units", agg: "max" }]);
    assert.equal(withMeasure(choices, null), choices);
});

test("between is written with the smaller number first, as the engine compares", () => {
    const v = norm({ rows: ["Region"], values: [{ field: "Units", agg: "sum" }] });
    assert.equal(valueConditionText(v, { op: "between", value: 10, value2: 2 }, LABELS.en, "en-US"), "Sum of Units between 2 and 10");
    assert.equal(valueConditionText(v, { op: "between", not: true, value: 1000.5, value2: -3 }, LABELS.de, "de-DE"), "Summe von Units nicht zwischen -3 und 1.000,5");
});

test("the measures to sort, rank and filter by: each value that gives numbers, once, the row count without one", () => {
    const typeOf = (f) => data.column(f)?.type;
    const v = norm({ rows: ["Region"], values: [{ field: "Units", agg: "sum" }, { field: "Units", agg: "sum", showAs: { type: "percentOfGrandTotal" } }, { field: "Region", agg: "listUnique" }, { field: "Date", agg: "max" }, { field: "Region", agg: "count" }] });
    assert.deepEqual(measureChoices(v, typeOf), [{ field: "Units", agg: "sum" }, { field: "Region", agg: "count" }]);
    assert.deepEqual(measureChoices(norm({ rows: ["Region"] }), typeOf), [{ field: null, agg: "count" }]);
    assert.equal(numericResult({ agg: "first" }, "string"), false);
    assert.equal(numericResult({ agg: "first" }, "number"), true);
    assert.equal(sameRef({ field: "units", agg: "sum" }, { field: "Units", agg: "sum" }), true);
    assert.equal(sameRef({ field: null, agg: "count" }, { field: "Units", agg: "count" }), false);
    // the name of a measure is the value's, without its "show as"
    assert.equal(refLabel(v, { field: "units", agg: "sum" }, LABELS.en), "Sum of Units");
    // the row count the view does not show is named in full (#90); placed, it has the value's name
    assert.equal(refLabel(v, { field: null, agg: "count" }, LABELS.en), "Count of rows");
    assert.equal(refLabel(v, null, LABELS.de), "Anzahl der Zeilen");
    assert.equal(refLabel(norm({ values: [{ agg: "count" }] }), { field: null, agg: "count" }, LABELS.en), LABELS.en.core.countRows);
});

test("the picker's search finds an item whatever its case and whitespace (#159)", () => {
    // data copied from a web page holds a no-break space; what is typed holds a plain one
    const items = [{ label: "ACTIVE\u00A0DIRECTORY" }, { label: "Active  Directory admins" }, { label: "Other" }];
    assert.deepEqual(searchItems(items, "ACTIVE DIRECTORY").map((i) => i.label), ["ACTIVE\u00A0DIRECTORY", "Active  Directory admins"]);
    assert.equal(searchItems(items, " active directory ").length, 2);
    // no search: the list itself, which filter.jsx reads as "no search is on"
    assert.equal(searchItems(items, ""), items);
    assert.equal(searchItems(items, " \u00A0 "), items);
    assert.equal(searchItems(items, "  ").length, 3);
});

test("the menus' operators and version 2's: a negation is the positive operator with not; picks drop what is not ticked", () => {
    for (const op of [...RULE_OPS.text, ...RULE_OPS.compare]) {
        assert.equal(ruleOp(opOf(op)), op, op);
    }
    assert.deepEqual(opOf("notContains"), { op: "contains", not: true });
    assert.deepEqual(opOf(">="), { op: ">=", not: false });
    // a not the menus have no word for: said in words
    assert.equal(hiddenNot({ op: "beginsWith", not: true }), false);
    assert.equal(hiddenNot({ op: "endsWith", not: true }), false);
    assert.equal(hiddenNot({ op: ">", not: true }), true);
    assert.deepEqual(opOf("notBeginsWith"), { op: "beginsWith", not: true });
    assert.deepEqual(opOf("notEndsWith"), { op: "endsWith", not: true });
    assert.equal(hiddenNot({ op: "contains", not: true }), false);
    // the blank is a pick like the others: ticked off, the blanks are dropped
    assert.deepEqual(pickFilter("Region", ["South", null]), { field: "Region", type: "in", items: ["South"], not: true, blanks: "exclude" });
    const all = ["North", "South", null];
    const v = norm({ filters: [pickFilter("Region", ["South", null])] });
    assert.deepEqual(selectedItems(v, "Region", all), ["North"]);
    // a loaded view's in list, with its blanks: read back as the values it keeps
    const kept = norm({ version: 2, filters: [{ field: "Region", type: "in", items: ["South"], blanks: "include" }] });
    assert.deepEqual(selectedItems(kept, "Region", all), ["South", null]);
    const only = norm({ version: 2, filters: [{ field: "Region", type: "in", items: ["South"], blanks: "only" }] });
    assert.deepEqual(selectedItems(only, "Region", all), [null]);
    assert.equal(isFiltered(norm({ filters: [emptyPick("Region")] }), "Region"), false);
    assert.equal(isFiltered(kept, "Region"), true);
});
