// The names the report gives things (names.js): a value's name, what a field of the field list says,
// the compact layout's line and a date grouping in words.
import { test } from "node:test";
import assert from "node:assert/strict";
import { LABELS, fill } from "../src/labels.js";
// the German first-load texts: pivotkit-react adds them as it loads (deferred.js)
import "../src/deferred.js";
import { fieldAction, groupingName, keptText, layoutCount, layoutSummary, sortGlyph, sortText, valueLabel } from "../src/names.js";

const en = LABELS.en;

test("value names: plain aggregator words, show-as renames the value", () => {
    assert.equal(valueLabel({ field: "Revenue", agg: "sum" }, en), "Sum of Revenue");
    assert.equal(valueLabel({ field: "Revenue", agg: "sum", showAs: { type: "percentOfGrandTotal" } }, en), "% of grand total of Revenue");
    assert.equal(valueLabel({ field: "Hours", agg: "stdev" }, en), "Standard deviation (sample) of Hours");
    assert.equal(valueLabel({ field: "Umsatz", agg: "average", showAs: { type: "rankDescending" } }, LABELS.de), "Rang (größter zuerst) von Durchschnitt von Umsatz");
    assert.equal(valueLabel({ field: "X", agg: "sum", label: "Own" }, en), "Own");
    // no Excel abbreviations in either language
    for (const lang of [LABELS.en, LABELS.de]) {
        for (const name of Object.values(lang.core.aggregators)) assert.doesNotMatch(name, /StdAbw|StdDev|VarP|VarianzN|^Min$|^Max$/, name);
    }
});

test("a field of the field list says where it is and what a click on it does", () => {
    const at = (type, zones, labels = en) => {
        const a = fieldAction("Priority", type, zones, labels);
        return [a.kind, a.zone, a.name, a.description];
    };
    assert.deepEqual(at("string", []), ["add", "rows", "Priority", "Add to Rows"]);
    // in Columns: a click moves it to Rows, it is not added a second time
    assert.deepEqual(at("string", ["cols"]), ["move", "rows", "Priority, in Columns", "Move to Rows"]);
    assert.deepEqual(at("date", ["filters"]), ["move", "rows", "Priority, in Filters", "Move to Rows"]);
    // in Rows already: a click does nothing, so there is nothing to describe
    assert.deepEqual(at("string", ["rows"]), [null, "rows", "Priority, in Rows", ""]);
    // counted in Values, not on an axis: a click adds it to Rows
    assert.deepEqual(at("string", ["values"]), ["add", "rows", "Priority, in Values", "Add to Rows"]);
    // a number goes to Values; in Values already, a click adds no second value (that is the menu's
    // "Add to Values again"), so a repeated Enter cannot pile up "Count of Ticket 2", "3", ...
    assert.deepEqual(at("number", ["rows"]), ["add", "values", "Priority, in Rows", "Add to Values"]);
    assert.deepEqual(at("number", ["cols"]), ["add", "values", "Priority, in Columns", "Add to Values"]);
    assert.deepEqual(at("number", ["values", "rows"]), [null, "values", "Priority, in Values, Rows", ""]);
    assert.deepEqual(at("number", ["values"], LABELS.de), [null, "values", "Priority, im Bereich Werte", ""]);
    // a field in two zones: the zones in the plural (#1146); English keeps "in Values, Rows" above
    assert.deepEqual(at("number", ["values", "rows"], LABELS.de), [null, "values", "Priority, in den Bereichen Werte, Zeilen", ""]);
    // a language without inZones (a host's, built from English) keeps its inZone for several zones
    assert.deepEqual(at("number", ["values", "rows"], { ...en, inZone: "dans {zone}" }), [null, "values", "Priority, dans Values, Rows", ""]);
    assert.deepEqual(at("string", ["cols"], LABELS.de), ["move", "rows", "Priority, im Bereich Spalten", "In den Bereich Zeilen verschieben"]);
});

test("the compact layout's one line names every zone with fields, rows first", () => {
    const entries = { filters: [{ text: "Status" }], cols: [{ text: "Priority" }], rows: [{ text: "Team" }, { text: "Channel" }], values: [] };
    assert.deepEqual(layoutSummary(entries, en), [
        { zone: "rows", title: "Rows", fields: "Team, Channel" },
        { zone: "cols", title: "Columns", fields: "Priority" },
        { zone: "filters", title: "Filters", fields: "Status" }
    ]);
    assert.deepEqual(layoutSummary({ filters: [], cols: [], rows: [], values: [] }, LABELS.de), []);
});

test("the count where the line would be cut: every field placed, in the language's plural forms", () => {
    const one = { filters: [], cols: [], rows: [{ text: "Team" }], values: [] };
    const four = { filters: [{ text: "Status" }], cols: [{ text: "Priority" }], rows: [{ text: "Team" }], values: [{ text: "Count of Ticket" }] };
    const none = { filters: [], cols: [], rows: [], values: [] };
    assert.equal(layoutCount(one, en, "en-US"), "1 field");
    assert.equal(layoutCount(four, en, "en-US"), "4 fields");
    assert.equal(layoutCount(none, en, "en-US"), "0 fields");
    assert.equal(layoutCount(one, LABELS.de, "de-DE"), "1 Feld");
    assert.equal(layoutCount(four, LABELS.de, "de-DE"), "4 Felder");
});

test("a date grouping is named in words: Date by month, Datum nach Monat", () => {
    assert.equal(groupingName("Date", "yearMonth", LABELS.en), "Date by month");
    assert.equal(groupingName("Date", "month", LABELS.en), "Date by month of year");
    assert.equal(groupingName("Datum", "yearMonth", LABELS.de), "Datum nach Monat");
    assert.equal(groupingName("Amount", "bin", LABELS.en, 100), "Amount (by 100)");
    // a host's labels without unitInName: the unit's own name
    assert.equal(groupingName("Date", "year", { ...LABELS.en, unitInName: undefined }), "Date by Year");
});

test("one glyph for one order: up and down for A to Z and Z to A; a sort by a value bars beside its direction (#1087), a custom order a list (#920)", () => {
    const glyphs = [
        null,
        { by: "label", order: "asc" },
        { by: "label", order: "desc" },
        { by: "value", order: "asc" },
        { by: "value", order: "desc" },
        { by: "custom", order: "asc" },
        { by: "custom", order: "desc" }
    ].map(sortGlyph);
    // each order a glyph of its own: largest first does not read as Z to A
    assert.deepEqual(glyphs, ["arrowUp", "arrowUp", "arrowDown", "valueAsc", "valueDesc", "customAsc", "customDesc"]);
});

test("a sort in words, and as the state after sorted, mid-sentence: lower case in English, the German noun stays (#1087)", () => {
    const view = { rows: ["Team"], cols: [], values: [{ field: "Ticket", agg: "count" }], filters: [] };
    const count = { field: "Ticket", agg: "count" };
    const sorts = [
        { by: "value", order: "desc", value: count },
        { by: "value", order: "asc", value: count },
        { by: "custom", order: "asc" },
        { by: "custom", order: "desc" },
        { by: "label", order: "desc" }
    ];
    const say = (labels, state) => sorts.map((s) => sortText(view, s, labels, undefined, { state }));
    assert.deepEqual(say(LABELS.en, false), ["Largest Count of Ticket first", "Smallest Count of Ticket first", "Custom order", "Custom order, reversed", "Z to A"]);
    assert.deepEqual(say(LABELS.en, true), ["largest Count of Ticket first", "smallest Count of Ticket first", "custom order", "custom order, reversed", "Z to A"]);
    assert.deepEqual(say(LABELS.de, true), ["größte Anzahl von Ticket zuerst", "kleinste Anzahl von Ticket zuerst", "eigene Reihenfolge", "eigene Reihenfolge, umgekehrt", "Z bis A"]);
    // the chip's name: "Team, sortiert größte Anzahl von Ticket zuerst"
    assert.equal(fill(LABELS.de.stateSorted, { order: say(LABELS.de, true)[0] }), "sortiert größte Anzahl von Ticket zuerst");
});

test("a chip in Filters names what it keeps when that is short, else how many; all when nothing filters it (#1299)", () => {
    const en = LABELS.en;
    const none = { summary: null, rules: [], top: null, condition: null };
    assert.deepEqual(keptText(none, en, "en-US"), { text: "all", names: false });
    assert.deepEqual(keptText(none, LABELS.de, "de-DE"), { text: "alle", names: false });
    assert.deepEqual(keptText({ ...none, summary: { shown: 1, total: 2, kept: ["2025"] } }, en, "en-US"), { text: "2025", names: true });
    assert.deepEqual(keptText({ ...none, summary: { shown: 2, total: 4, kept: ["Nord", "Süd"] } }, en, "en-US"), { text: "Nord, Süd", names: true });
    // numbers with a decimal comma (#1481)
    assert.deepEqual(keptText({ ...none, summary: { shown: 2, total: 4, kept: ["1", "1,5"], separator: "; " } }, LABELS.de, "de-DE"), { text: "1; 1,5", names: true });
    // too many items, or names too long for the chip: how many of how many
    assert.deepEqual(keptText({ ...none, summary: { shown: 3, total: 12, kept: null } }, en, "en-US"), { text: "3 of 12", names: false });
    assert.deepEqual(keptText({ ...none, summary: { shown: 2, total: 1200, kept: ["Northern Territory", "Western Australia"] } }, LABELS.de, "de-DE"), { text: "2 von 1.200", names: false });
    assert.deepEqual(keptText({ ...none, summary: { shown: 0, total: 12, kept: [] } }, en, "en-US"), { text: "0 of 12", names: false });
    assert.deepEqual(keptText({ ...none, summary: { shown: 3, total: 3, kept: ["A", "B", "C"] } }, en, "en-US"), { text: "all", names: false }, "a pick that keeps every item");
    // a pick over the limits: its items are not counted, so what it keeps is not known; never "all"
    assert.equal(keptText({ ...none, picked: true }, en, "en-US"), null);
    // only a rule, a Top N or a value condition: their badges say it
    assert.equal(keptText({ ...none, rules: ["last 5 years"] }, en, "en-US"), null);
    assert.equal(keptText({ ...none, top: { count: 3 } }, en, "en-US"), null);
    assert.equal(fill(en.filterKept, { field: "Year", items: keptText(none, en, "en-US")?.text }), "Year: all");
});
