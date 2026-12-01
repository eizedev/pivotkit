// The report's "How do I…?" help (#919): its topics name the report's controls by their labels in
// English and German, "Show me" plans what to open and mark for the report as it is, the card goes
// beside what it marks, the docs links follow the host's docsUrl, and the host's `helpTopics` picks
// the built-in questions and adds its own, checked, with the list's first HELP_LIST shown; an own
// question's Show me finds the page's element by its id only, in the report's tree and outwards.
import { test } from "node:test";
import assert from "node:assert/strict";
import { encode, normalize } from "pivotkit-core";
import "../src/deferred.js";
import { HELP_GROUPS, HELP_LIST, HELP_TEXTS, HELP_TOPICS, OWN_LIMITS, docsHref, helpList, helpMatch, helpNames, helpSections, helpText, helpTopicsOf, ownCardText, textLang } from "../src/help-topics.js";
import { hostElement, offered, offeredSteps, placeBeside, showPlan } from "../src/help-show.js";
import { MENU } from "./helpers.js";

const data = encode([
    { Region: "North", Product: "A", Date: "2024-01-05", Units: 3 },
    { Region: "South", Product: "B", Date: "2024-02-07", Units: 5 }
]);
const norm = (v) => normalize(v, data).view;
const types = { Region: "string", Product: "string", Date: "date", Units: "number" };
const FEATURES = { drillDown: true, save: true, link: true, import: true, fullScreen: true, viewsInMore: false, dataInMore: false, startOverInMore: false, zonesFolded: false, tableHidden: false, chartHidden: false };
/** The report as Show me reads it. */
const state = (view, extra = {}) => ({ view: norm(view), typeOf: (f) => types[f.replace(/ \(.*\)$/, "")] ?? "string", fields: Object.keys(types), display: "table", features: FEATURES, ...extra });

const FIRST = ["add-field", "filter", "date-range", "top-n", "sort-value", "group-dates", "drill-down", "chart", "percent", "export", "share", "load-data"];

test("the questions in six groups, the twelve asked most marked first, every text in English and German, every step a whole sentence", () => {
    assert.deepEqual(HELP_GROUPS, ["fields", "filter", "table", "chart", "values", "export"]);
    assert.deepEqual(HELP_TOPICS.filter((t) => t.top).map((t) => t.id), FIRST);
    assert.ok(FIRST.length <= HELP_LIST);
    // the questions added with the list's level "All questions" (#919)
    assert.deepEqual(HELP_TOPICS.filter((t) => !t.top).map((t) => t.id), ["filter-rule", "number-ranges", "subtotals", "grand-totals", "expand-collapse", "swap", "chart-type", "value-labels", "legend", "chart-title", "reference-line", "chart-image", "summarize", "number-format", "highlight", "rename", "export-csv", "print", "undo", "start-over", "full-screen"]);
    assert.deepEqual(HELP_TOPICS.filter((t) => t.needs).map((t) => [t.id, t.needs]), [["drill-down", "drillDown"], ["share", "share"], ["load-data", "import"], ["full-screen", "fullScreen"]]);
    assert.equal(new Set(HELP_TOPICS.map((t) => t.id)).size, HELP_TOPICS.length, "topic ids are unique");
    // in the order of their groups, so the list and All questions read top down
    assert.deepEqual(HELP_TOPICS.map((t) => HELP_GROUPS.indexOf(t.group)), HELP_TOPICS.map((t) => HELP_GROUPS.indexOf(t.group)).sort((a, b) => a - b));
    assert.deepEqual(Object.keys(HELP_TEXTS.de).sort(), Object.keys(HELP_TEXTS.en).sort());
    assert.deepEqual(Object.keys(HELP_TEXTS.de.groups), ["general", ...HELP_GROUPS]);
    for (const topic of HELP_TOPICS) {
        assert.ok(HELP_GROUPS.includes(topic.group), topic.id);
        assert.ok(topic.keywords, `${topic.id}: words the search finds it by`);
        for (const lang of ["en", "de"]) {
            assert.match(topic.question[lang], /\?$/, `${topic.id}: question in ${lang}`);
            assert.ok(topic.keywords[lang].trim(), `${topic.id}: keywords in ${lang}`);
            for (const step of topic.steps) {
                // a whole sentence: never one that goes on from the step before ("Or …")
                assert.match(step[lang], /^[^a-zäöü].*[.?]$/u, `${topic.id}: a step in ${lang}`);
                assert.doesNotMatch(step[lang], /^(Or|Oder) /, `${topic.id}: ${step[lang]}`);
            }
        }
    }
});

test("a step names each control by the label it shows, in the report's language: every name fills in", () => {
    for (const lang of ["en", "de"]) {
        const names = helpNames(MENU[lang], "Date", "Sum of Units", "⌘");
        for (const [name, text] of Object.entries(names)) {
            assert.ok(typeof text === "string" && text.trim(), `${lang}: ${name} has no label`);
        }
        const texts = [...HELP_TOPICS.flatMap((t) => t.steps.map((s) => s[lang])), ...Object.values(HELP_TEXTS[lang]).filter((v) => typeof v === "string")];
        for (const text of texts) {
            assert.doesNotMatch(helpText(text, names), /\{\w+\}/, `${lang}: ${text}`);
        }
    }
    // the menu paths of the steps are the menus' own words
    const en = helpNames(MENU.en, "Date", "Sum of Units", "⌘");
    assert.deepEqual([en.filter, en.topItems, en.sortByValue, en.showAs, en.grandTotal, en.group, en.xlsx, en.optionsFor, en.addToFilters, en.loadData], ["Filter", "Top items", "Sort by value", "Show as", "% of grand total", "Group", "Excel workbook (.xlsx)", "Options for Date", "Add to Filters", "Load data…"]);
    // sorting by a value: the entries of a field's menu, by the value's name (H1 of the review)
    assert.deepEqual([en.sortLargest, en.sortSmallest, en.undoKeys], ["Largest Sum of Units first", "Smallest Sum of Units first", "⌘Z"]);
    assert.deepEqual([en.tableSettings, en.rowSubtotals, en.collapseAll, en.swap, en.chartSettings, en.valueLabels, en.referenceLines, en.average, en.png, en.aggregation, en.sum, en.format, en.conditional, en.rename, en.addRuleTotal, en.bins, en.csv, en.print, en.startOver, en.reset, en.fullScreen], ["Table settings", "Row subtotals", "Collapse all", "Swap rows and columns", "Chart settings", "Value labels", "Reference lines", "Average", "Chart image (.png)", "Summarize by", "Sum", "Number format", "Highlight", "Name", "Filter by total", "Number ranges", "Table as CSV (.csv)", "Print or save as PDF…", "Start over", "Reset", "Full screen"]);
    const de = helpNames(MENU.de, "Datum", "Summe von Menge");
    assert.deepEqual([de.filter, de.topItems, de.optionsFor, de.addToFilters, de.sortLargest, de.undoKeys], ["Filter", "Oberste Einträge", "Optionen für Datum", "Zu Filter hinzufügen", "Größte Summe von Menge zuerst", "Ctrl+Z"]);
    assert.equal(helpText(HELP_TOPICS.find((t) => t.id === "percent").steps[2].en, en), "Choose “Show as”, then “% of grand total”.");
    // the German questions as decided (#919)
    assert.deepEqual(["sort-value", "group-dates"].map((id) => HELP_TOPICS.find((t) => t.id === id).question.de), ["Wie sortiere ich nach den Zahlen?", "Wie gruppiere ich Daten nach Monat oder Jahr?"]);
});

test("Show me opens a field's menu and marks its entry, or says in one sentence that there is nothing to show", () => {
    const view = { rows: ["Region", "Date"], cols: ["Product"], values: [{ field: "Units", agg: "sum" }] };
    // the first field of Rows: its chip's menu, the zones opened first where they are folded; the
    // card says the step after "the zones are folded" and "click a field"
    assert.deepEqual(showPlan("filter", state(view)), { first: "zones", open: '[data-zone="rows"] [data-testid^="chip-menu-"]', at: 0, mark: "topic-filter", step: 2, field: "Region" });
    assert.deepEqual(showPlan("filter-rule", state(view)).mark, "topic-filter");
    assert.deepEqual(showPlan("top-n", state(view)).mark, "topic-top");
    // one value: its entry "Largest … first" right in the menu, exactly one row; more: the row Sort by value
    assert.deepEqual([showPlan("sort-value", state(view)).mark, showPlan("sort-value", state(view)).measure], ["sort-value-desc-0", { field: "Units", agg: "sum" }]);
    const two = { ...view, values: [...view.values, { field: "Units", agg: "average" }] };
    assert.equal(showPlan("sort-value", state(two)).mark, "topic-sortValue");
    // a date: the second chip of Rows
    assert.deepEqual([showPlan("group-dates", state(view)).at, showPlan("group-dates", state(view)).field, showPlan("group-dates", state(view)).mark], [1, "Date", "topic-group"]);
    assert.deepEqual([showPlan("date-range", state(view)).field, showPlan("date-range", state(view)).mark], ["Date", "topic-filter"]);
    // a number: its ranges; a number grouped already is still that number
    assert.deepEqual(showPlan("number-ranges", state({ rows: ["Region"], cols: ["Units"] })), { first: "zones", open: '[data-zone="cols"] [data-testid^="chip-menu-"]', at: 0, mark: "topic-bins", step: 2, field: "Units" });
    const binned = norm({ rows: ["Units (by 2)"], derived: [{ name: "Units (by 2)", field: "Units", by: "bin", size: 2 }] });
    assert.equal(showPlan("number-ranges", { ...state({}), view: binned }).field, "Units (by 2)");
    // a value's menu: Show as, Summarize by, Number format, Highlight (its row by its selector), Name
    assert.deepEqual(showPlan("percent", state(view)), { first: "zones", open: '[data-zone="values"] [data-testid^="chip-menu-"]', at: 0, mark: "topic-showAs", step: 2, field: "Units" });
    assert.deepEqual(["summarize", "number-format"].map((id) => showPlan(id, state(view)).mark), ["topic-summarize", "topic-format"]);
    assert.deepEqual([showPlan("highlight", state(view)).mark, showPlan("highlight", state(view)).select], [undefined, '[data-testid="topic-highlight"]']);
    assert.deepEqual([showPlan("rename", state(view)).mark, showPlan("rename", state(view)).open], ["topic-name", '[data-zone="rows"] [data-testid^="chip-menu-"]']);
    assert.equal(showPlan("rename", state({ values: [{ field: "Units", agg: "sum" }] })).open, '[data-zone="values"] [data-testid^="chip-menu-"]');
    // nothing placed: the field list's first field into Rows; the date into Filters
    const empty = {};
    assert.deepEqual(showPlan("add-field", state(empty)), { first: "fields", open: '[data-testid="field-menu-Region"]', mark: "field-rows-Region", step: 1, field: "Region" });
    assert.deepEqual(showPlan("date-range", state(empty)), { first: "fields", open: '[data-testid="field-menu-Date"]', mark: "field-filter-Date", step: 3, field: "Date" });
    // the first field not yet placed
    assert.equal(showPlan("add-field", state({ rows: ["Region", "Product"] })).field, "Date");
    // nothing to point at: a sentence instead
    assert.deepEqual(["filter", "filter-rule", "top-n", "sort-value", "percent", "summarize", "highlight", "drill-down", "group-dates", "number-ranges", "rename"].map((id) => showPlan(id, state(empty)).none), ["noAxis", "noAxis", "noRows", "noValue", "noValue", "noValue", "noValue", "noValue", "noDateAxis", "noNumberAxis", "noAxis"]);
    assert.equal(showPlan("top-n", state({ cols: ["Product"] })).none, "noRows");
    const noDates = state(view, { typeOf: () => "string" });
    assert.deepEqual([showPlan("group-dates", noDates).none, showPlan("date-range", noDates).none, showPlan("number-ranges", noDates).none], ["noDate", "noDate", "noNumber"]);
    assert.equal(showPlan("add-field", state(empty, { fields: [] })).none, "noField");
    // a selector names a field as a quoted value, whatever it holds
    assert.equal(showPlan("add-field", state(empty, { fields: ['Say "hi"'] })).open, '[data-testid="field-menu-Say \\"hi\\""]');
    // a line break, which a CSV header can hold, as CSS escapes it
    assert.equal(showPlan("add-field", state(empty, { fields: ["Two\nlines"] })).open, '[data-testid="field-menu-Two\\a lines"]');
});

test("Show me of the toolbar and the result: what is in More now, what the result shows, the settings above it", () => {
    const view = { rows: ["Region"], values: [{ field: "Units", agg: "sum" }] };
    assert.deepEqual(showPlan("export", state(view)), { open: '[data-testid="export"]', mark: "export-xlsx", step: 0 });
    assert.deepEqual(["export-csv", "print"].map((id) => showPlan(id, state(view)).mark), ["export-csv", "export-print"]);
    // the table shown: the tab Chart; a chart: its settings at the chart's type, Both's own button
    assert.deepEqual(showPlan("chart", state(view)), { open: null, mark: "show-chart", step: 0 });
    assert.deepEqual(showPlan("chart", state(view, { display: "chart" })), { open: '[data-testid="view-settings"]', mark: "chart-types", step: 1 });
    assert.equal(showPlan("chart", state(view, { display: "both" })).open, '[data-testid="chart-settings"]');
    // the chart's settings: their row, or the one chart type the step names; the table shown: the tab
    // Chart, and the card says the step that switches to it (UX review of round 3)
    const chart = state(view, { display: "chart" });
    assert.deepEqual(["value-labels", "legend", "chart-title", "reference-line"].map((id) => showPlan(id, chart).mark), ["topic-valueLabels", "topic-legend", "topic-title", "topic-lines"]);
    assert.equal(showPlan("chart-type", chart).select, '[data-testid="chart-line"]');
    assert.deepEqual(showPlan("legend", state(view)), { open: null, mark: "show-chart", step: 0 });
    assert.deepEqual(showPlan("legend", state(view, { display: "both" })), { open: '[data-testid="chart-settings"]', mark: "topic-legend", step: 2 });
    assert.deepEqual(showPlan("chart-image", chart), { open: '[data-testid="export"]', mark: "export-png", step: 1 });
    assert.deepEqual(showPlan("chart-image", state(view)), { open: null, mark: "show-chart", step: 0 });
    // the table's settings: one switch, the one that changes something in this layout
    assert.deepEqual(showPlan("subtotals", state(view)), { open: '[data-testid="view-settings"]', mark: "total-rowSubtotals", step: 2 });
    assert.equal(showPlan("subtotals", state({ rows: ["Region"], cols: ["Product", "Date"] })).mark, "total-colSubtotals");
    assert.equal(showPlan("grand-totals", state({ cols: ["Product"] })).mark, "total-grandTotalColumn");
    assert.equal(showPlan("expand-collapse", state(view, { display: "both" })).open, '[data-testid="table-settings"]');
    assert.deepEqual(showPlan("grand-totals", chart), { open: null, mark: "show-table", step: 0 });
    // a control that draws no mark of its own: by its selector
    assert.deepEqual(["swap", "undo", "full-screen"].map((id) => showPlan(id, state(view)).select), ['[data-testid="swap"]', '[data-testid="undo"]', '[data-testid="full-screen"]']);
    // a number of the table, or the tab Table while the chart alone shows
    assert.equal(showPlan("drill-down", state(view)).mark, "value-cell");
    assert.equal(showPlan("drill-down", state(view, { display: "chart" })).mark, "show-table");
    // saving, or the link alone; Views in More: its entry there
    assert.deepEqual(showPlan("share", state(view)), { open: '[data-testid="views"]', mark: "save-as", step: 1 });
    assert.deepEqual(showPlan("share", state(view, { features: { ...FEATURES, save: false } })), { open: '[data-testid="views"]', mark: "copy-link", step: 3 });
    assert.deepEqual(showPlan("share", state(view, { features: { ...FEATURES, viewsInMore: true } })), { open: '[data-testid="more"]', mark: "more-views", step: 0 });
    assert.equal(showPlan("load-data", state(view)).mark, "load-file");
    assert.equal(showPlan("load-data", state(view, { features: { ...FEATURES, dataInMore: true } })).mark, "more-data");
    assert.deepEqual(showPlan("start-over", state(view)), { open: '[data-testid="start-over"]', mark: "reset", step: 1 });
    assert.deepEqual(showPlan("start-over", state(view, { features: { ...FEATURES, startOverInMore: true } })).step, 0);
    assert.equal(showPlan("start-over", state(view, { features: { ...FEATURES, startOverInMore: true } })).mark, "more-reset");
});

test("every question's Show me: one mark, and a card that says one of the steps the answer shows", () => {
    const view = { rows: ["Region", "Date"], cols: ["Product", "Units"], values: [{ field: "Units", agg: "sum" }] };
    for (const display of ["table", "chart", "both"]) {
        for (const more of [false, true]) {
            const features = { ...FEATURES, viewsInMore: more, dataInMore: more, startOverInMore: more, zonesFolded: more, tableHidden: display === "chart", chartHidden: display === "table" };
            for (const topic of HELP_TOPICS) {
                const plan = showPlan(topic.id, state(view, { display, features }));
                assert.equal(plan.none, undefined, `${topic.id}: ${plan.none}`);
                assert.ok(Boolean(plan.mark) !== Boolean(plan.select), `${topic.id}: one mark`);
                const step = topic.steps[plan.step];
                assert.ok(step && offeredSteps(topic, features).includes(step), `${topic.id} (${display}, in More ${more}): step ${plan.step} is not in the answer`);
            }
        }
    }
});

test("a question the report does not offer is not listed; a step only where the report is so now", () => {
    const share = HELP_TOPICS.find((t) => t.id === "share");
    const none = { ...FEATURES, drillDown: false, save: false, link: false, import: false, fullScreen: false };
    assert.deepEqual(HELP_TOPICS.filter((t) => !offered(t, none)).map((t) => t.id), ["drill-down", "share", "load-data", "full-screen"]);
    assert.equal(offered(share, { ...none, link: true }), true);
    assert.deepEqual(offeredSteps(share, { ...none, link: true }).map((s) => s.needs), ["link"]);
    assert.deepEqual(offeredSteps(share, FEATURES).map((s) => s.needs), ["save", "link"]);
    // Views in More (a phone): the answer says so first (H2 of the review)
    assert.deepEqual(offeredSteps(share, { ...FEATURES, viewsInMore: true }).map((s) => s.needs), ["viewsInMore", ["save", "viewsInMore"], "link"]);
    // Start over in More: one step says where, the toolbar's step does not show (UX review of round 3)
    const startOver = HELP_TOPICS.find((t) => t.id === "start-over");
    assert.deepEqual(offeredSteps(startOver, { ...FEATURES, startOverInMore: true }).map((s) => s.needs ?? s.unless), ["startOverInMore", undefined]);
    assert.deepEqual(offeredSteps(startOver, FEATURES).map((s) => s.unless ?? null), ["startOverInMore", null]);
    // the other tab shown: the answer says first to switch to it
    const legend = HELP_TOPICS.find((t) => t.id === "legend");
    assert.equal(helpText(offeredSteps(legend, { ...FEATURES, chartHidden: true })[0].en, helpNames(MENU.en, "Date")), "The chart is not shown now: switch to the tab “Chart” first.");
    assert.equal(offeredSteps(legend, FEATURES).length, 2);
    // the zones folded away: a field's menu is behind their heading, the answer says so first
    const filter = HELP_TOPICS.find((t) => t.id === "filter");
    assert.equal(offeredSteps(filter, FEATURES).length, 3);
    assert.equal(helpText(offeredSteps(filter, { ...FEATURES, zonesFolded: true })[0].en, helpNames(MENU.en, "Date")), "Rows, Columns and Values are folded away now: open “Fields in the report” first.");
    assert.ok(HELP_TOPICS.filter((t) => t.steps.some((s) => s.needs === "zonesFolded")).every((t) => t.steps[0].needs === "zonesFolded"));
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

/** Runs `fn` with console.warn caught: what it returned, and the warnings. */
function warnings(fn) {
    const said = [];
    const warn = console.warn;
    console.warn = (text) => said.push(text);
    try {
        return { value: fn(), said };
    } finally {
        console.warn = warn;
    }
}
const ids = (topics) => topics.map((t) => t.id);
const own = (extra = {}) => ({ id: "vpn", question: "How do I reach the VPN?", answer: "Open the portal.", ...extra });

test("helpTopics: every built-in question by default, none, only those listed, and the host's own first", () => {
    const all = ids(HELP_TOPICS);
    assert.deepEqual(ids(helpTopicsOf(undefined)), all);
    assert.deepEqual(ids(helpTopicsOf({})), all);
    assert.deepEqual(ids(helpTopicsOf({ builtIn: true })), all);
    assert.deepEqual(helpTopicsOf({ builtIn: false }), []);
    // a list: only those, in the built-in order; to hide one, list the others
    assert.deepEqual(ids(helpTopicsOf({ builtIn: ["export", "filter"] })), ["filter", "export"]);
    assert.deepEqual(ids(helpTopicsOf({ builtIn: all.filter((id) => id !== "share") })), all.filter((id) => id !== "share"));
    // own questions come first, then the built-in ones; only own ones with builtIn false
    assert.deepEqual(ids(helpTopicsOf({ own: [own(), own({ id: "printer" })] })), ["vpn", "printer", ...all]);
    assert.deepEqual(ids(helpTopicsOf({ builtIn: false, own: [own()] })), ["vpn"]);
    // a text in English and German, or one text for both; the group: a built-in one, a text, or "general"
    const [a, b, c] = helpTopicsOf({ builtIn: false, own: [own(), own({ id: "b", question: { en: "Where?", de: "Wo?" }, group: "filter" }), own({ id: "c", group: { en: "Network", de: "Netzwerk" } })] });
    assert.deepEqual([a.question, a.answer, a.group, a.own], [{ en: "How do I reach the VPN?", de: "How do I reach the VPN?" }, { en: "Open the portal.", de: "Open the portal." }, "general", true]);
    assert.deepEqual([b.question, b.group, c.group], [{ en: "Where?", de: "Wo?" }, "filter", { en: "Network", de: "Netzwerk" }]);
    // English alone: the German report shows it, marked as English (#1133); one text counts as every language
    assert.deepEqual(helpTopicsOf({ builtIn: false, own: [own({ question: { en: "Only English" } })] })[0].question, { en: "Only English", de: "Only English", from: "en" });
    assert.deepEqual(textLang({ en: "Only English", de: "Only English", from: "en" }, "de"), "en");
    assert.deepEqual([textLang({ en: "Only English", de: "Only English", from: "en" }, "en"), textLang(a.question, "de"), textLang(b.question, "de")], [undefined, undefined, undefined]);
});

test("helpTopics: an own group named like a built-in one joins it, in either language and any case (#1134)", () => {
    const groups = helpTopicsOf({ builtIn: false, own: [own({ id: "a", group: "Fields" }), own({ id: "b", group: { en: "Filter and sort", de: "Filtern und sortieren" } }), own({ id: "c", group: "  felder " }), own({ id: "d", group: "Fields of work" })] }).map((t) => t.group);
    assert.deepEqual(groups, ["fields", "filter", "fields", { en: "Fields of work", de: "Fields of work" }]);
    // one section, the built-in one, with the own question first
    const sections = helpSections(helpTopicsOf({ builtIn: ["add-field"], own: [own({ group: "Fields" })] }));
    assert.deepEqual(sections.map((s) => [s.key, ids(s.topics)]), [["fields", ["vpn", "add-field"]]]);
});

test("helpTopics: a wrong entry is left out with a warning that names it and why; the rest show", () => {
    const long = "x".repeat(OWN_LIMITS.answer + 1);
    const bad = [
        [own({ id: "with space" }), /own\[0\].*id/],
        [own({ id: "x".repeat(OWN_LIMITS.id + 1) }), new RegExp(`own\\[0\\] "x{${OWN_LIMITS.id}}" is left out: id must be 1 to ${OWN_LIMITS.id}`)],
        [own({ id: "filter" }), /own\[0\] "filter".*taken/],
        [own({ id: "shortcuts" }), /own\[0\] "shortcuts".*taken/],
        [own({ id: "search" }), /own\[0\] "search".*taken/],
        [own({ id: "a1", question: "" }), /own\[0\] "a1".*question/],
        [own({ id: "a2", question: "<b>Bold</b>?" }), /own\[0\] "a2".*question.*markup/],
        [own({ id: "a3", answer: long }), new RegExp(`own\\[0\\] "a3".*answer.*${OWN_LIMITS.answer}`)],
        [own({ id: "a4", answer: { en: "Yes", de: 1 } }), /own\[0\] "a4".*answer/],
        [own({ id: "a5", group: "x".repeat(OWN_LIMITS.group + 1) }), /own\[0\] "a5".*group/],
        [own({ id: "a6", docs: 3 }), /own\[0\] "a6".*docs/],
        // show: only an id, never a selector; its text as short as a question
        [own({ id: "s1", show: "vpn-box" }), /own\[0\] "s1".*show must be/],
        [own({ id: "s2", show: {} }), /own\[0\] "s2".*show must be/],
        [own({ id: "s3", show: { target: "#vpn-box" } }), /own\[0\] "s3".*show must be/],
        [own({ id: "s4", show: { target: "nav a" } }), /own\[0\] "s4".*show must be/],
        [own({ id: "s5", show: { target: "x".repeat(OWN_LIMITS.id + 1) } }), new RegExp(`own\\[0\\] "s5".*target.*1 to ${OWN_LIMITS.id}`)],
        [own({ id: "s6", show: { target: "vpn-box", text: "x".repeat(OWN_LIMITS.question + 1) } }), new RegExp(`own\\[0\\] "s6".*text 1 to ${OWN_LIMITS.question}`)],
        [own({ id: "s7", show: { target: "vpn-box", text: "<i>Here</i>" } }), /own\[0\] "s7".*markup/],
        [own({ id: "s8", show: { target: "vpn-box", text: "" } }), /own\[0\] "s8".*show must be/],
        ["text", /own\[0\]/]
    ];
    for (const [entry, why] of bad) {
        const { value, said } = warnings(() => helpTopicsOf({ builtIn: false, own: [entry, own({ id: "ok" })] }));
        assert.deepEqual(ids(value), ["ok"], JSON.stringify(entry).slice(0, 60));
        assert.equal(said.length, 1, JSON.stringify(entry).slice(0, 60));
        assert.match(said[0], /^pivotkit: helpTopics/);
        assert.match(said[0], why);
    }
    // the second of two with one id; a mistake is said once per page, however often the help shows
    const twice = warnings(() => helpTopicsOf({ builtIn: false, own: [own(), own({ answer: "Again" })] }));
    assert.deepEqual(ids(twice.value), ["vpn"]);
    assert.match(twice.said[0], /own\[1\] "vpn".*taken/);
    // more than OWN_LIMITS.count: the first ones, and a warning
    const many = Array.from({ length: OWN_LIMITS.count + 2 }, (_, i) => own({ id: `q${i}` }));
    const cut = warnings(() => helpTopicsOf({ builtIn: false, own: many }));
    assert.equal(cut.value.length, OWN_LIMITS.count);
    assert.match(cut.said[0], new RegExp(`own.*${OWN_LIMITS.count}`));
    // a wrong shape: the built-in questions, and one warning for the page; a wrong part alone: only that part is dropped
    const shapes = warnings(() => ["all", ["vpn"]].map((input) => ids(helpTopicsOf(input))));
    assert.deepEqual(shapes.value, Array(2).fill(ids(HELP_TOPICS)));
    assert.deepEqual(shapes.said, ["pivotkit: helpTopics must be { builtIn, own }; the built-in questions show"]);
    const parts = warnings(() => [ids(helpTopicsOf({ builtIn: "yes", own: [own()] })), ids(helpTopicsOf({ builtIn: false, own: { id: "vpn" } }))]);
    assert.deepEqual(parts.value, [["vpn", ...ids(HELP_TOPICS)], []]);
    assert.equal(parts.said.length, 2);
    assert.match(parts.said[0], /builtIn must be true, false or a list/);
    assert.match(parts.said[1], /own must be a list/);
    assert.deepEqual(warnings(() => ids(helpTopicsOf(null))), { value: ids(HELP_TOPICS), said: [] });
    // a built-in id that does not exist
    const unknown = warnings(() => helpTopicsOf({ builtIn: ["export", "nope"] }));
    assert.deepEqual(ids(unknown.value), ["export"]);
    assert.match(unknown.said[0], /builtIn.*"nope"/);
});

test("the list: the twelve asked most in their groups, every question under All questions, the search finds every question", () => {
    // without own questions: the questions marked top, in the groups' order; All questions holds more
    const builtIns = helpList(HELP_TOPICS, "", "en");
    assert.deepEqual(builtIns.sections.map((s) => s.key), HELP_GROUPS);
    assert.deepEqual(builtIns.sections.flatMap((s) => ids(s.topics)), FIRST);
    assert.equal(builtIns.more, true);
    // All questions: every one, in its group, in the groups' order
    assert.deepEqual(helpSections(HELP_TOPICS).map((s) => [s.key, s.topics.length]), [["fields", 1], ["filter", 7], ["table", 5], ["chart", 7], ["values", 5], ["export", 8]]);
    // the host's own first: they take the list's first places, in their groups
    const mine = Array.from({ length: 3 }, (_, i) => own({ id: `q${i}`, question: `Own question ${i}?`, group: i === 1 ? "filter" : undefined }));
    const topics = helpTopicsOf({ own: mine });
    const list = helpList(topics, "", "en");
    // the host's own groups first, then the built-in ones in their order, an own question first in its
    // group; three own questions leave room for the first nine built-in ones (Export and more is under All questions)
    assert.deepEqual(list.sections.map((s) => s.key), ["general", "fields", "filter", "table", "chart", "values"]);
    const shown = list.sections.flatMap((s) => ids(s.topics));
    assert.equal(shown.length, HELP_LIST);
    assert.deepEqual(shown.slice(0, 4), ["q0", "q2", "add-field", "q1"]);
    assert.equal(list.more, true);
    assert.deepEqual(helpSections(topics).find((s) => s.key === "filter").topics[0].id, "q1");
    // a host that lists only some built-in questions, all shown: no All questions
    assert.equal(helpList(helpTopicsOf({ builtIn: ["filter", "export"] }), "", "en").more, false);
    // none of them asked most: its first ones, not an empty list (neutral review of round 3)
    const picked = helpList(helpTopicsOf({ builtIn: ["undo", "print", "legend"] }), "", "en");
    assert.deepEqual([picked.sections.flatMap((s) => ids(s.topics)), picked.more], [["legend", "print", "undo"], false]);
    // the search: every question, not only those listed first, by its words or by more words (N1 of the review)
    const found = (query, lang = "en") => helpList(topics, query, lang).sections.flatMap((s) => ids(s.topics));
    assert.deepEqual(found("pdf"), ["print"]);
    assert.deepEqual(found("undo"), ["undo"]);
    assert.deepEqual(found("csv"), ["export-csv", "load-data"]);
    assert.ok(found("column").includes("swap"));
    assert.ok(found("rückgängig", "de").includes("undo"));
    // every word, in any order
    assert.deepEqual(found("save pdf"), ["print"]);
    assert.ok(found("Own question").length === 3 && found("Own question").includes("q2"));
    assert.equal(helpList(topics, "pdf", "en").more, false);
    // a group of the host's own: its text is the heading's key; nothing found: no sections
    const named = helpList(helpTopicsOf({ builtIn: false, own: [own({ group: { en: "Network", de: "Netzwerk" } })] }), "vpn", "en");
    assert.deepEqual(named.sections.map((s) => [s.key, s.title]), [[":Network", { en: "Network", de: "Netzwerk" }]]);
    assert.deepEqual(helpList(topics, "nothing like it", "en"), { sections: [], more: false });
    // a text is shown as it is: braces are not names to fill
    assert.equal(helpTopicsOf({ builtIn: false, own: [own({ answer: "Type {rows} as is." })] })[0].answer.en, "Type {rows} as is.");
});

test("the search matches the starts of words, umlauts folded both ways, the shortcuts' row the same (#1150)", () => {
    const found = (query, lang) => helpList(HELP_TOPICS, query, lang).sections.flatMap((s) => ids(s.topics));
    // a word's start, not its middle: "bild" finds the chart's picture ("Bild"), not "Vollbild"
    assert.deepEqual(found("bild", "de"), ["chart-image"]);
    assert.ok(found("voll", "de").includes("full-screen"));
    assert.deepEqual(found("creen", "en"), []);
    // umlauts as readers type them without the keys: ae, oe, ue, ss, and the other way round
    assert.ok(found("rueckgaengig", "de").includes("undo"));
    assert.deepEqual(found("rueckgaengig", "de"), found("rückgängig", "de"));
    assert.ok(found("groesste", "de").includes("sort-value"));
    assert.ok(found("RÜCK", "de").includes("undo"));
    // the shortcuts' row: by the same rule, every word
    assert.equal(helpMatch("Tastenkürzel", "tastenkuerzel", "de"), true);
    assert.equal(helpMatch("Keyboard shortcuts", "short key", "en"), true);
    assert.equal(helpMatch("Keyboard shortcuts", "cuts", "en"), false);
    assert.equal(helpMatch("Keyboard shortcuts", "", "en"), true);
});

test("an own question's link: its own address, else the host's function, never the pivotkit site or a script", () => {
    const site = "https://docs.example/";
    const [mine] = helpTopicsOf({ builtIn: false, own: [own({ docs: "https://intranet.example/vpn" })] });
    assert.equal(docsHref(mine, undefined, site), "https://intranet.example/vpn");
    // the question's own link wins over the host's docsUrl, also over false
    assert.equal(docsHref(mine, false, site), "https://intranet.example/vpn");
    assert.equal(docsHref(mine, "https://other.example/", site), "https://intranet.example/vpn");
    const [plain] = helpTopicsOf({ builtIn: false, own: [own()] });
    assert.equal(docsHref(plain, undefined, site), null);
    assert.equal(docsHref(plain, "https://other.example/", site), null);
    assert.equal(docsHref(plain, (id) => `https://wiki.example/${id}`, site), "https://wiki.example/vpn");
    const [none] = helpTopicsOf({ builtIn: false, own: [own({ docs: false })] });
    assert.equal(docsHref(none, (id) => `https://wiki.example/${id}`, site), null);
    const [script] = helpTopicsOf({ builtIn: false, own: [own({ docs: "javascript:alert(1)" })] });
    assert.equal(docsHref(script, undefined, site), null);
    const [relative] = helpTopicsOf({ builtIn: false, own: [own({ docs: "/wiki/vpn" })] });
    assert.equal(docsHref(relative, undefined, site), "/wiki/vpn");
});

test("an own question's Show me: an element's id, its card text or none; without show, no Show me", () => {
    const [plain, bare, said] = helpTopicsOf({
        builtIn: false,
        own: [own(), own({ id: "b", show: { target: "vpn-box" } }), own({ id: "c", show: { target: "vpn_box-2", text: { en: "Here it is.", de: "Hier ist es." } } })]
    });
    assert.equal(plain.show, undefined);
    assert.deepEqual(bare.show, { target: "vpn-box", text: null });
    assert.deepEqual(said.show, { target: "vpn_box-2", text: { en: "Here it is.", de: "Hier ist es." } });
    assert.deepEqual(helpTopicsOf({ builtIn: false, own: [own({ show: { target: "x", text: "One text" } })] })[0].show.text, { en: "One text", de: "One text" });
    // the card: its own text, else the answer's first paragraph, cut after a word to a question's length
    assert.equal(ownCardText(said, "de"), "Hier ist es.");
    assert.equal(ownCardText(bare, "en"), "Open the portal.");
    const word = "word ".repeat(OWN_LIMITS.answer / 10);
    const [long] = helpTopicsOf({ builtIn: false, own: [own({ answer: `\n${word}\nSecond.`, show: { target: "x" } })] });
    const card = ownCardText(long, "en");
    assert.ok(card.length <= OWN_LIMITS.question && card.endsWith("word…"), card);
    // the sentence where the page has no such element, in both languages
    assert.ok(HELP_TEXTS.en.noTarget && HELP_TEXTS.de.noTarget);
});

test("an own question's element: by its id in the report's tree, then outwards through each shadow host, never the report's own or a hidden one", () => {
    /** A tree (a document or a shadow root) holding elements by id; a shadow root has its host. */
    const tree = (ids, host = null) => ({ host, getElementById: (id) => ids[id] ?? null });
    const el = (name, root, shown = true) => ({ name, getRootNode: () => root, getClientRects: () => (shown ? [{}] : []) });
    const report = { contains: (n) => n?.name === "inside", getRootNode: () => null };
    // the report in the document (pivotkit-react on a page)
    const doc = tree({});
    doc.getElementById = (id) => ({ box: el("box", doc), mine: { name: "inside" }, folded: el("folded", doc, false) })[id] ?? null;
    report.getRootNode = () => doc;
    assert.equal(hostElement(report, "box")?.name, "box");
    assert.equal(hostElement(report, "nope"), null);
    // one the page does not show (display: none) has nothing to ring
    assert.equal(hostElement(report, "folded"), null);
    // one of the report's own is never marked
    assert.equal(hostElement(report, "mine"), null);
    // the report in a shadow root (pivotkit-element, or a React host's): the shadow root first, then the
    // page around its host; an element of the report's own there is passed over for the page's
    const page = tree({ box: el("page-box", null), shared: el("page-shared", null) });
    const host = el("host", page);
    const shadow = tree({ shared: { name: "inside" }, near: el("near", null) }, host);
    report.getRootNode = () => shadow;
    assert.equal(hostElement(report, "near")?.name, "near");
    assert.equal(hostElement(report, "box")?.name, "page-box");
    assert.equal(hostElement(report, "shared")?.name, "page-shared");
    // nested: a shadow root inside another one, out to the document
    const outer = tree({ mid: el("mid", null) }, el("outer-host", page));
    const inner = tree({}, el("inner-host", outer));
    report.getRootNode = () => inner;
    assert.equal(hostElement(report, "mid")?.name, "mid");
    assert.equal(hostElement(report, "box")?.name, "page-box");
});
