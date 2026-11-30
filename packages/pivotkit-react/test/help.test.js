// The report's "How do I…?" help (#919): its topics name the report's controls by their labels in
// English and German, "Show me" plans what to open and mark for the report as it is, the card goes
// beside what it marks, and the docs links follow the host's docsUrl.
import { test } from "node:test";
import assert from "node:assert/strict";
import { encode, normalize } from "pivotkit-core";
import "../src/deferred.js";
import { HELP_GROUPS, HELP_TEXTS, HELP_TOPICS, docsHref, helpNames, helpText } from "../src/help-topics.js";
import { offered, offeredSteps, placeBeside, showPlan } from "../src/help-show.js";
import { MENU } from "./helpers.js";

const data = encode([
    { Region: "North", Product: "A", Date: "2024-01-05", Units: 3 },
    { Region: "South", Product: "B", Date: "2024-02-07", Units: 5 }
]);
const norm = (v) => normalize(v, data).view;
const types = { Region: "string", Product: "string", Date: "date", Units: "number" };
const FEATURES = { drillDown: true, save: true, link: true, import: true, viewsInMore: false, dataInMore: false };
/** The report as Show me reads it. */
const state = (view, extra = {}) => ({ view: norm(view), typeOf: (f) => types[f.replace(/ \(.*\)$/, "")] ?? "string", fields: Object.keys(types), display: "table", features: FEATURES, ...extra });

test("the ten questions in four groups, two more where the host offers them, every text in English and German", () => {
    assert.deepEqual(HELP_GROUPS, ["fields", "filter", "calculate", "output"]);
    const always = HELP_TOPICS.filter((t) => t.needs === undefined || t.needs === "drillDown").map((t) => t.id);
    assert.deepEqual(always, ["add-field", "filter", "date-range", "top-n", "sort-value", "percent", "group-dates", "chart", "drill-down", "export"]);
    assert.deepEqual(HELP_TOPICS.filter((t) => t.needs === "share" || t.needs === "import").map((t) => t.id), ["share", "load-data"]);
    assert.equal(new Set(HELP_TOPICS.map((t) => t.id)).size, HELP_TOPICS.length, "topic ids are unique");
    assert.deepEqual(Object.keys(HELP_TEXTS.de).sort(), Object.keys(HELP_TEXTS.en).sort());
    for (const topic of HELP_TOPICS) {
        assert.ok(HELP_GROUPS.includes(topic.group), topic.id);
        for (const lang of ["en", "de"]) {
            assert.ok(topic.question[lang].trim(), `${topic.id}: question in ${lang}`);
            for (const step of topic.steps) {
                assert.ok(step[lang].trim(), `${topic.id}: a step in ${lang}`);
            }
        }
    }
});

test("a step names each control by the label it shows, in the report's language: every name fills in", () => {
    for (const lang of ["en", "de"]) {
        const names = helpNames(MENU[lang], "Date");
        for (const [name, text] of Object.entries(names)) {
            assert.ok(typeof text === "string" && text.trim(), `${lang}: ${name} has no label`);
        }
        const texts = [...HELP_TOPICS.flatMap((t) => t.steps.map((s) => s[lang])), ...Object.values(HELP_TEXTS[lang]).filter((v) => typeof v === "string")];
        for (const text of texts) {
            assert.doesNotMatch(helpText(text, { ...names, more: MENU[lang].more }), /\{\w+\}/, `${lang}: ${text}`);
        }
    }
    // the menu paths of the steps are the menus' own words
    const en = helpNames(MENU.en, "Date");
    assert.deepEqual([en.filter, en.topItems, en.sortByValue, en.showAs, en.grandTotal, en.group, en.xlsx, en.optionsFor, en.addToFilters, en.loadData], ["Filter", "Top items", "Sort by value", "Show as", "% of grand total", "Group", "Excel workbook (.xlsx)", "Options for Date", "Add to Filters", "Load data…"]);
    const de = helpNames(MENU.de, "Datum");
    assert.deepEqual([de.filter, de.topItems, de.optionsFor, de.addToFilters], ["Filter", "Oberste Einträge", "Optionen für Datum", "Zu Filter hinzufügen"]);
    assert.equal(helpText(HELP_TOPICS.find((t) => t.id === "percent").steps[1].en, en), "Choose “Show as”, then “% of grand total”.");
});

test("Show me opens a field's menu and marks its entry, or says in one sentence that there is nothing to show", () => {
    const view = { rows: ["Region", "Date"], cols: ["Product"], values: [{ field: "Units", agg: "sum" }] };
    // the first field of Rows: its chip's menu, the zones opened first where they are folded
    assert.deepEqual(showPlan("filter", state(view)), { first: "zones", open: '[data-zone="rows"] [data-testid^="chip-menu-"]', at: 0, mark: "topic-filter", step: 1, field: "Region" });
    assert.deepEqual(showPlan("top-n", state(view)).mark, "topic-top");
    assert.deepEqual(showPlan("sort-value", state(view)).mark, "topic-sortValue");
    // a date: the second chip of Rows
    assert.deepEqual([showPlan("group-dates", state(view)).at, showPlan("group-dates", state(view)).field, showPlan("group-dates", state(view)).mark], [1, "Date", "topic-group"]);
    assert.deepEqual([showPlan("date-range", state(view)).field, showPlan("date-range", state(view)).mark], ["Date", "topic-filter"]);
    assert.deepEqual(showPlan("percent", state(view)), { first: "zones", open: '[data-zone="values"] [data-testid^="chip-menu-"]', at: 0, mark: "topic-showAs", step: 1, field: "Units" });
    // nothing placed: the field list's first field into Rows; the date into Filters
    const empty = {};
    assert.deepEqual(showPlan("add-field", state(empty)), { first: "fields", open: '[data-testid="field-menu-Region"]', mark: "field-rows-Region", step: 1, field: "Region" });
    assert.deepEqual(showPlan("date-range", state(empty)), { first: "fields", open: '[data-testid="field-menu-Date"]', mark: "field-filter-Date", step: 2, field: "Date" });
    // the first field not yet placed
    assert.equal(showPlan("add-field", state({ rows: ["Region", "Product"] })).field, "Date");
    // nothing to point at: a sentence instead
    assert.deepEqual(["filter", "top-n", "sort-value", "percent", "drill-down", "group-dates"].map((id) => showPlan(id, state(empty)).none), ["noAxis", "noRows", "noValue", "noValue", "noValue", "noDateAxis"]);
    assert.equal(showPlan("top-n", state({ cols: ["Product"] })).none, "noRows");
    const noDates = state(view, { typeOf: () => "string" });
    assert.deepEqual([showPlan("group-dates", noDates).none, showPlan("date-range", noDates).none], ["noDate", "noDate"]);
    assert.equal(showPlan("add-field", state(empty, { fields: [] })).none, "noField");
    // a selector names a field as a quoted value, whatever it holds
    assert.equal(showPlan("add-field", state(empty, { fields: ['Say "hi"'] })).open, '[data-testid="field-menu-Say \\"hi\\""]');
    // a line break, which a CSV header can hold, as CSS escapes it
    assert.equal(showPlan("add-field", state(empty, { fields: ["Two\nlines"] })).open, '[data-testid="field-menu-Two\\a lines"]');
});

test("Show me of the toolbar and the result: what is in More now, what the result shows", () => {
    const view = { rows: ["Region"], values: [{ field: "Units", agg: "sum" }] };
    assert.deepEqual(showPlan("export", state(view)), { open: '[data-testid="export"]', mark: "export-xlsx", step: 0 });
    // the table shown: the tab Chart; a chart: its settings at the chart's type, Both's own button
    assert.deepEqual(showPlan("chart", state(view)), { open: null, mark: "show-chart", step: 0 });
    assert.deepEqual(showPlan("chart", state(view, { display: "chart" })), { open: '[data-testid="view-settings"]', mark: "chart-types", step: 1 });
    assert.equal(showPlan("chart", state(view, { display: "both" })).open, '[data-testid="chart-settings"]');
    // a number of the table, or the tab Table while the chart alone shows
    assert.equal(showPlan("drill-down", state(view)).mark, "value-cell");
    assert.equal(showPlan("drill-down", state(view, { display: "chart" })).mark, "show-table");
    // saving, or the link alone; Views in More: its entry there
    assert.deepEqual(showPlan("share", state(view)), { open: '[data-testid="views"]', mark: "save-as", step: 0 });
    assert.deepEqual(showPlan("share", state(view, { features: { ...FEATURES, save: false } })), { open: '[data-testid="views"]', mark: "copy-link", step: 1 });
    assert.equal(showPlan("share", state(view, { features: { ...FEATURES, viewsInMore: true } })).mark, "more-views");
    assert.equal(showPlan("load-data", state(view)).mark, "load-file");
    assert.equal(showPlan("load-data", state(view, { features: { ...FEATURES, dataInMore: true } })).mark, "more-data");
});

test("a question the report does not offer is not listed; a step about saving or a link only with it", () => {
    const share = HELP_TOPICS.find((t) => t.id === "share");
    const none = { ...FEATURES, drillDown: false, save: false, link: false, import: false };
    assert.deepEqual(HELP_TOPICS.filter((t) => offered(t, none)).map((t) => t.id), ["add-field", "filter", "date-range", "top-n", "sort-value", "percent", "group-dates", "chart", "export"]);
    assert.equal(offered(share, { ...none, link: true }), true);
    assert.deepEqual(offeredSteps(share, { ...none, link: true }).map((s) => s.needs), ["link"]);
    assert.deepEqual(offeredSteps(share, FEATURES).map((s) => s.needs), ["save", "link"]);
});

test("the card goes beside what it marks: right, left, below, above, else at the window's top", () => {
    const viewport = { width: 1280, height: 800 };
    const size = { width: 300, height: 80 };
    assert.deepEqual(placeBeside({ top: 100, left: 400, right: 800, bottom: 500 }, size, viewport), { top: 100, left: 808 });
    assert.deepEqual(placeBeside({ top: 100, left: 900, right: 1200, bottom: 500 }, size, viewport), { top: 100, left: 592 });
    // a phone: no side has room, below then above
    const phone = { width: 390, height: 844 };
    assert.deepEqual(placeBeside({ top: 100, left: 20, right: 370, bottom: 300 }, size, phone), { top: 308, left: 20 });
    assert.deepEqual(placeBeside({ top: 400, left: 0, right: 390, bottom: 844 }, size, phone), { top: 312, left: 8 });
    // a bottom sheet over nearly the whole window: at the top, over it
    assert.deepEqual(placeBeside({ top: 40, left: 0, right: 390, bottom: 844 }, size, phone), { top: 8, left: 8 });
    // never past the window's bottom beside a box low on the page
    assert.equal(placeBeside({ top: 760, left: 100, right: 400, bottom: 790 }, size, viewport).top, 712);
});

test("the docs links: the pivotkit site, the host's base URL or function, or none; never a script", () => {
    const topic = HELP_TOPICS.find((t) => t.id === "top-n");
    const site = "https://docs.example";
    assert.equal(docsHref(topic, undefined, site), "https://docs.example/use/filters/#top-n");
    assert.equal(docsHref(topic, "https://intranet.example/pivot", site), "https://intranet.example/pivot/use/filters/#top-n");
    assert.equal(docsHref(topic, "/docs/", site), "/docs/use/filters/#top-n");
    assert.equal(docsHref(topic, (id) => `https://wiki.example/pivot/${id}`, site), "https://wiki.example/pivot/top-n");
    assert.equal(docsHref(topic, () => null, site), null);
    assert.equal(docsHref(topic, false, site), null);
    assert.equal(docsHref(topic, () => "javascript:alert(1)", site), null);
    assert.equal(docsHref(topic, "javascript:alert(1)//", site), null);
    assert.equal(docsHref({ ...topic, docs: "use/index.md#where-to-start" }, undefined, site), "https://docs.example/use/#where-to-start");
});
