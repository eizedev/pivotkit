// The menus in levels as data (menu-topics.js): what each topic shows on the first level, what its
// choices change and how the search works over every level.
import { test } from "node:test";
import assert from "node:assert/strict";
import { encode, normalize } from "pivotkit-core";
// the German first-load texts: pivotkit-react adds them as it loads (deferred.js)
import "../src/deferred.js";
import { setItemFilter, setTopFilter, setValueFilter } from "../src/menu-ops.js";
import { setSort, withHostOrders } from "../src/view-ops.js";
import { afterDelete, axisTopics, entryIds, formatLabel, moreTopics, rowFoldTexts, rowName, searchEntries, searchHits, SEARCH_HITS, tableTopics, TOP_COUNTS, topText, valueTopics } from "../src/menu-topics.js";
import { sortGlyph } from "../src/names.js";
import { MENU } from "./helpers.js";

const data = encode([
    { Region: "North", Product: "A", Units: 3, Date: "2026-01-05" },
    { Region: "South", Product: "B", Units: 7, Date: "2026-02-14" },
    { Region: "West", Product: "A", Units: 1, Date: "2026-02-20" }
]);
const norm = (v) => normalize(v, data).view;
const types = new Map([["region", "string"], ["product", "string"], ["units", "number"], ["date", "date"]]);
const byId = (topics, id) => topics.find((t) => t.id === id);
const choice = (topic, id) => topic.groups.flatMap((g) => g.choices).find((c) => c.id === id);
const units = { field: "Units", agg: "sum" };

const axis = (view, field = "Region", extra = {}) => axisTopics({ view, zone: "rows", index: view.rows.indexOf(field), field, types, labels: MENU.en, locale: "en-US", ...extra });

test("a field's first level: sort side by side, by its one value inline, Default order, Filter, Top items, Name, Move to; each says what is set", () => {
    const view = norm({ rows: ["Region"], values: [units] });
    const topics = axis(view);
    assert.deepEqual(topics.map((t) => [t.id, t.kind]), [["sort", "segmented"], ["sortValue", "inline"], ["sortDefault", "inline"], ["filter", "panel"], ["top", "panel"], ["name", "panel"], ["move", "menu"]]);
    const sort = byId(topics, "sort");
    assert.deepEqual(sort.groups[0].choices.map((c) => [c.text, c.checked]), [["A to Z", true], ["Z to A", false]]);
    assert.deepEqual(byId(topics, "sortValue").groups[0].choices.map((c) => c.text), ["Largest Sum of Units first", "Smallest Sum of Units first"]);
    // nothing set: the defaults in words, no dot
    assert.deepEqual([byId(topics, "filter").state, byId(topics, "filter").changed], ["All", false]);
    assert.deepEqual([byId(topics, "top").state, byId(topics, "top").changed], ["Off", false]);
    // an action row says nothing on its right
    assert.equal(byId(topics, "move").state, undefined);
    assert.deepEqual(choice(byId(topics, "move"), "move-cols").closes, true);
});

test("a choice changes the view as the menu did: sort, and the history's note", () => {
    const view = norm({ rows: ["Region"], values: [units] });
    const { view: z, note } = choice(byId(axis(view), "sort"), "sort-label-desc").change();
    assert.deepEqual(z.sort, [{ field: "Region", by: "label", order: "desc" }]);
    assert.deepEqual(note, { step: "sort", field: "Region" });
    const largest = choice(byId(axis(view), "sortValue"), "sort-value-desc-0").change().view;
    assert.deepEqual(largest.sort, [{ field: "Region", by: "value", order: "desc", value: units }]);
    // A to Z again: no sort entry (the natural order)
    assert.deepEqual(choice(byId(axis(z), "sort"), "sort-label-asc").change().view.sort, []);
    // the current sort is visible: the radio, and the value sort's own state with its dot
    const topics = axis(largest);
    assert.equal(choice(byId(topics, "sortValue"), "sort-value-desc-0").checked, true);
    assert.equal(choice(byId(topics, "sort"), "sort-label-asc").checked, false);
    assert.deepEqual([byId(topics, "sortValue").state, byId(topics, "sortValue").changed], ["Largest Sum of Units first", true]);
});

test("every sort in the field's menu has the glyph of its chip and the table's header: by a value, a custom order, by label (#1087)", () => {
    // a custom order in use: its two choices join the ones by the value
    const view = norm({ rows: ["Region"], values: [units], sort: [{ field: "Region", by: "custom", order: "asc", items: ["West", "North", "South"] }] });
    const topics = axis(view);
    const topic = byId(topics, "sortValue");
    for (const id of ["sort-value-desc-0", "sort-value-asc-0", "sort-custom", "sort-custom-desc"]) {
        const c = choice(topic, id);
        assert.equal(c.icon, sortGlyph(c.change().view.sort[0]), id);
    }
    assert.equal(topic.icon, sortGlyph({ by: "value", order: "desc" }));
    // the segments A to Z and Z to A have no icon; their topic shows A to Z's
    assert.equal(byId(topics, "sort").icon, sortGlyph({ by: "label", order: "asc" }));
});

test("Default order takes the field back to the order of a new view, from a sort by a value, by one column or by label; greyed out with the reason while it is in it (#917)", () => {
    const sortDefault = (view, field = "Region", extra) => choice(byId(axis(view, field, extra), "sortDefault"), "sort-default");
    // a text field: A to Z without a sort entry
    const fresh = norm({ rows: ["Region"], cols: ["Product"], values: [units] });
    const off = sortDefault(fresh);
    assert.deepEqual([off.text, off.icon, off.disabled, off.reason], ["Default order", "reset", true, "Already the default order."]);
    assert.equal(byId(axis(fresh), "sortDefault").title, "Sort order");
    for (const sort of [{ by: "value", order: "desc", value: units }, { by: "value", order: "asc", value: units, column: ["A"] }, { by: "label", order: "desc" }]) {
        const sorted = norm(setSort(fresh, "Region", sort));
        const on = sortDefault(sorted);
        assert.deepEqual([on.disabled, on.reason], [false, undefined]);
        const { view, note } = on.change();
        assert.deepEqual(view, fresh);
        // its own undo text: "default order of Region"
        assert.deepEqual(note, { step: "sortDefault", field: "Region" });
        // the search finds it by "reset" and "unsorted" too
        assert.equal(on.keywords, "reset unsorted");
    }
    // A to Z written as an entry (a loaded view) is the default too
    assert.equal(sortDefault(norm(setSort(fresh, "Region", { by: "label", order: "asc" }))).disabled, true);
    // a date: oldest first
    const dates = norm({ rows: ["Date"], values: [units] });
    const newest = choice(byId(axis(dates, "Date"), "sort"), "sort-label-desc").change().view;
    const back = sortDefault(newest, "Date").change().view;
    assert.deepEqual(back.sort, []);
    assert.deepEqual([choice(byId(axis(back, "Date"), "sort"), "sort-label-asc").checked, sortDefault(back, "Date").disabled], [true, true]);
    // a field in the host's order (fieldDefaults.order): it comes back once the entry is gone, as every view shown gets it (withHostOrders)
    const order = ["West", "North", "South"];
    const host = { defaultsOf: (f) => (f === "Region" ? { order } : undefined) };
    const orderOf = (f) => host.defaultsOf(f)?.order;
    const hosted = norm(withHostOrders(fresh, orderOf));
    assert.equal(sortDefault(hosted, "Region", host).disabled, true);
    const az = norm(choice(byId(axis(hosted, "Region", host), "sort"), "sort-label-asc").change().view);
    assert.deepEqual(az.sort, [{ field: "Region", by: "label", order: "asc" }]);
    const reset = sortDefault(az, "Region", host);
    assert.equal(reset.disabled, false);
    assert.deepEqual(norm(withHostOrders(reset.change().view, orderOf)), hosted);
    // another custom order is not the host's: compared item by item, as the field's type writes them
    assert.equal(sortDefault(norm(setSort(hosted, "Region", { by: "custom", order: "asc", items: ["North", "West", "South"] })), "Region", host).disabled, false);
    const years = { defaultsOf: () => ({ order: ["3", "1", "7"] }) };
    const numbers = norm({ rows: ["Units"], values: [{ field: "Region", agg: "count" }], sort: [{ field: "Units", by: "custom", order: "asc", items: [3, 1, 7] }] });
    assert.equal(sortDefault(numbers, "Units", years).disabled, true);
    // German
    const de = choice(byId(axisTopics({ view: fresh, zone: "rows", index: 0, field: "Region", types, labels: MENU.de, locale: "de-DE" }), "sortDefault"), "sort-default");
    assert.deepEqual([de.text, de.reason, de.keywords], ["Standardreihenfolge", "Bereits die Standardreihenfolge.", "zurücksetzen unsortiert"]);
});

test("a text field of month names (#1297): in calendar order with no sort entry, A to Z an entry of its own; the host's order wins", () => {
    const months = encode(["Mar", "Jan", "Feb", "Apr"].map((Month, i) => ({ Month, Units: i })));
    const monthTypes = new Map([["month", "string"], ["units", "number"]]);
    const topics = (v, defaultsOf) => axisTopics({ view: v, zone: "rows", index: 0, field: "Month", types: monthTypes, labels: MENU.en, locale: "en-US", defaultsOf, encoded: months });
    const view = normalize({ rows: ["Month"], values: [{ field: "Units", agg: "sum" }] }, months).view;
    // no entry: the menu says Calendar order, Default order is greyed out
    assert.equal(choice(byId(topics(view), "sortValue"), "sort-custom").checked, true);
    assert.equal(choice(byId(topics(view), "sortValue"), "sort-custom").text, "Calendar order");
    // reversed (#1410): an entry without today's months, checked and said in words; back again removes it
    assert.equal(choice(byId(topics(view), "sortValue"), "sort-custom-desc").text, "Calendar order, reversed");
    const reversed = normalize(choice(byId(topics(view), "sortValue"), "sort-custom-desc").change().view, months).view;
    assert.deepEqual(reversed.sort, [{ field: "Month", by: "custom", order: "desc" }]);
    assert.deepEqual(["sort-custom", "sort-custom-desc"].map((id) => choice(byId(topics(reversed), "sortValue"), id).checked), [false, true]);
    assert.equal(byId(topics(reversed), "sort").state, "Calendar order, reversed");
    assert.equal(choice(byId(topics(reversed), "sortDefault"), "sort-default").disabled, false);
    assert.deepEqual(choice(byId(topics(reversed), "sortValue"), "sort-custom").change().view.sort, []);
    // the same entry while the data has two months, which are no calendar yet: Z to A, as the table shows it
    const two = encode([{ Month: "Jan", Units: 1 }, { Month: "Feb", Units: 2 }]);
    const early = axisTopics({ view: reversed, zone: "rows", index: 0, field: "Month", types: monthTypes, labels: MENU.en, locale: "en-US", encoded: two });
    assert.deepEqual([byId(early, "sort").state, choice(byId(early, "sort"), "sort-label-desc").checked, choice(byId(early, "sortValue"), "sort-custom")], [null, true, undefined]);
    assert.equal(choice(byId(topics(view), "sort"), "sort-label-asc").checked, false);
    assert.equal(byId(topics(view), "sort").state, "Calendar order");
    // one value: its two choices and Calendar order stay inline, as Largest and Smallest first do on any field
    assert.equal(byId(topics(view), "sortValue").kind, "inline");
    assert.deepEqual(byId(topics(view), "sortValue").groups[0].choices.map((c) => c.id), ["sort-value-desc-0", "sort-value-asc-0", "sort-custom", "sort-custom-desc"]);
    assert.equal(axisTopics({ view, zone: "rows", index: 0, field: "Month", types: monthTypes, labels: MENU.de, locale: "de-DE", encoded: months }).find((t) => t.id === "sort").state, "Kalenderreihenfolge");
    assert.equal(choice(byId(topics(view), "sortDefault"), "sort-default").disabled, true);
    // A to Z stays an entry; Default order and Calendar order remove it, and core sorts the calendar again
    const az = normalize(choice(byId(topics(view), "sort"), "sort-label-asc").change().view, months).view;
    assert.deepEqual(az.sort, [{ field: "Month", by: "label", order: "asc" }]);
    assert.equal(choice(byId(topics(az), "sortDefault"), "sort-default").disabled, false);
    assert.deepEqual(choice(byId(topics(az), "sortDefault"), "sort-default").change().view.sort, []);
    assert.deepEqual(choice(byId(topics(az), "sortValue"), "sort-custom").change().view.sort, []);
    // a custom order the view stores (a fiscal year) stays: "Custom order" keeps its items, and its name
    const fiscal = ["Apr", "Jan", "Feb", "Mar"];
    const stored = normalize({ ...view, sort: [{ field: "Month", by: "custom", order: "desc", items: fiscal }] }, months).view;
    assert.equal(choice(byId(topics(stored), "sortValue"), "sort-custom").text, "Custom order");
    assert.deepEqual(choice(byId(topics(stored), "sortValue"), "sort-custom").change().view.sort, [{ field: "Month", by: "custom", order: "asc", items: fiscal }]);
    assert.ok(choice(byId(topics(stored), "sortValue"), "sort-custom-desc").checked);
    // the host's order wins: an entry with its items, as for any field (withHostOrders)
    const hostOrder = ["Apr", "Mar"];
    const hosted = normalize(withHostOrders(view, (f) => (f === "Month" ? hostOrder : undefined)), months).view;
    assert.deepEqual(hosted.sort, [{ field: "Month", by: "custom", order: "asc", items: hostOrder }]);
    assert.equal(choice(byId(topics(hosted, () => ({ order: hostOrder })), "sortValue"), "sort-custom-desc").checked, false);
    assert.equal(choice(byId(topics(hosted, () => ({ order: hostOrder })), "sortValue"), "sort-custom").text, "Custom order", "a host's order keeps its name");
    assert.equal(byId(topics(hosted, () => ({ order: hostOrder })), "sortValue").kind, "menu", "a custom order and its reverse: a level of their own");
});

test("several values to sort by: a level of their own; dates sort Oldest and Newest", () => {
    const view = norm({ rows: ["Date"], values: [units, { field: "Units", agg: "max" }] });
    const topics = axis(view, "Date");
    assert.equal(byId(topics, "sortValue").kind, "menu");
    assert.equal(byId(topics, "sortValue").groups[0].choices.length, 4);
    assert.deepEqual(byId(topics, "sort").groups[0].choices.map((c) => c.text), ["Oldest", "Newest"]);
});

test("the Filter row says what the filter keeps: the items picked and the value condition, as the chip does", () => {
    let view = norm({ rows: ["Region"], values: [units] });
    view = setItemFilter(view, "Region", ["North"], ["North", "South", "West"]);
    view = norm(setValueFilter(view, "Region", { by: units, op: ">", value: 10 }));
    const filter = byId(axis(view, "Region", { state: { summary: { shown: 1, total: 3 } } }), "filter");
    assert.deepEqual([filter.state, filter.changed], ["1 of 3, Sum of Units > 10", true]);
});

test("Top items: Off, or what is set in words; the quick counts", () => {
    const view = norm(setTopFilter(norm({ rows: ["Region"], values: [units] }), "Region", { count: 5, bottom: true, by: units }));
    assert.deepEqual([byId(axis(view), "top").state, byId(axis(view), "top").changed], ["Bottom 5 by Sum of Units", true]);
    assert.equal(topText(view, { count: 10 }, MENU.de, "de-DE"), "Top 10 nach Summe von Units");
    assert.deepEqual(TOP_COUNTS, [3, 5, 10]);
});

test("a date's Group level: one column with hints, under the two group headings, and None; a choice closes the menu", () => {
    const view = norm({ rows: ["Date"], values: [units] });
    const group = byId(axis(view, "Date"), "group");
    assert.equal(group.kind, "menu");
    assert.deepEqual(group.groups.map((g) => g.title), ["One item per period", "Same period, years combined", undefined]);
    assert.deepEqual([group.state, group.changed], ["None", false]);
    const month = choice(group, "group-month");
    assert.deepEqual([month.text, month.hint, month.closes], ["Month of year", "Jan of every year", true]);
    const grouped = month.change().view;
    assert.deepEqual(grouped.rows, ["Date by month of year"]);
    const again = byId(axis(grouped, "Date by month of year"), "group");
    assert.deepEqual([again.state, again.changed], ["Month of year", true]);
    assert.equal(choice(again, "group-month").checked, true);
});

test("a number field has Number ranges as a level; Off says nothing is set", () => {
    const view = norm({ rows: ["Units"], values: [{ field: null, agg: "count" }] });
    const bins = byId(axis(view, "Units"), "bins");
    assert.deepEqual([bins.kind, bins.state, bins.changed], ["panel", "Off", false]);
});

test("a value's first level: Summarize by, Show as and Number format as levels, Highlight side by side, Name, Move to", () => {
    const view = norm({ rows: ["Region"], values: [units] });
    const topics = valueTopics({ view, index: 0, types, labels: MENU.en, locale: "en-US" });
    assert.deepEqual(topics.map((t) => [t.id, t.kind]), [["summarize", "menu"], ["showAs", "menu"], ["format", "menu"], ["highlight", "segmented"], ["name", "panel"], ["move", "menu"]]);
    assert.equal(byId(topics, "summarize").state, "Sum");
    // another aggregator is another chip: the menu closes
    assert.equal(choice(byId(topics, "summarize"), "agg-average").closes, true);
    assert.deepEqual(choice(byId(topics, "summarize"), "agg-average").change().view.values[0].agg, "average");
    // each format with an example in the report's locale
    const format = byId(topics, "format");
    // pivotkit-core's currency is the euro unless the view says another
    assert.equal(choice(format, "format-currency").hint, "€1,234.50");
    // Percent reads the value as a share: its example says so
    assert.equal(choice(format, "format-percent").hint, "0.25 → 25%");
    // Compact's example is shortened in every language: German does not shorten thousands (#773)
    const formatDe = byId(valueTopics({ view, index: 0, types, labels: MENU.de, locale: "de-DE" }), "format");
    assert.deepEqual([choice(format, "format-compact").hint, choice(formatDe, "format-compact").hint], ["1.2M", "1,2\u00a0Mio."]);
    assert.deepEqual(format.groups.map((g) => g.title), [undefined, "More formats"]);
    // no two entries look the same: each example is its own
    const hints = format.groups.flatMap((g) => g.choices).filter((c) => c.hint).map((c) => c.hint);
    assert.deepEqual(hints, [...new Set(hints)]);
    // a choice applies at once and the menu stays open
    const scaled = choice(byId(topics, "highlight"), "cond-colorScale");
    assert.equal(scaled.closes, undefined);
    const next = scaled.change().view;
    assert.deepEqual(next.values[0].conditional, { type: "colorScale" });
    const highlight = byId(valueTopics({ view: next, index: 0, types, labels: MENU.en, locale: "en-US" }), "highlight");
    assert.equal(highlight.changed, true);
    assert.equal(choice(highlight, "cond-colorScale").checked, true);
    assert.deepEqual([byId(topics, "name").state, byId(topics, "name").changed], ["Sum of Units", false]);
});

test("Show as: a calculation along an axis adds the Along choices; a text value has no number settings", () => {
    const view = norm({ rows: ["Region"], values: [{ ...units, showAs: { type: "runningTotal", axis: "rows" } }] });
    const showAs = byId(valueTopics({ view, index: 0, types, labels: MENU.en, locale: "en-US" }), "showAs");
    assert.deepEqual([showAs.state, showAs.changed], ["Running total", true]);
    assert.equal(showAs.groups.at(-1).title, "Along");
    assert.deepEqual(choice(showAs, "along-cols").change().view.values[0].showAs, { type: "runningTotal", axis: "cols" });
    const list = norm({ rows: ["Product"], values: [{ field: "Region", agg: "listUnique" }] });
    assert.deepEqual(valueTopics({ view: list, index: 0, types, labels: MENU.en, locale: "en-US" }).map((t) => t.id), ["summarize", "name", "move"]);
});

test("Table settings: totals as switches (off with the reason where they change nothing), then Expand all and Collapse all with what Collapse all keeps (#580)", () => {
    const calls = [];
    const act = new Proxy({}, { get: (_, name) => (...args) => calls.push([name, ...args]) });
    const view = norm({ rows: ["Region"], values: [units] });
    const topics = tableTopics({ view, labels: MENU.en, folding: { canExpand: false, canCollapse: false, why: { expand: "expandNothing", collapse: "collapseNeedsRows" } }, act });
    assert.deepEqual(topics.map((t) => [t.id, t.kind]), [["totals", "inline"], ["rows", "inline"]]);
    const col = choice(byId(topics, "totals"), "total-grandTotalColumn");
    // on in the view, but disabled: no tick, since the table has no such column (#156)
    assert.equal(view.totals.grandTotalColumn, true);
    assert.deepEqual([col.checkbox, col.checked, col.disabled, col.reason, col.info], [true, false, true, "Needs a field in Columns.", "grandTotalColumn"]);
    const row = choice(byId(topics, "totals"), "total-grandTotalRow");
    assert.deepEqual([row.checked, row.disabled], [true, false]);
    row.run();
    assert.deepEqual(calls.splice(0), [["total", "grandTotalRow", false]]);
    assert.deepEqual([choice(byId(topics, "rows"), "expand-all").disabled, choice(byId(topics, "rows"), "expand-all").reason], [true, "Nothing is collapsed."]);
    // one field in Rows: Collapse all says why, and names no field
    const lone = choice(byId(topics, "rows"), "collapse-all");
    assert.deepEqual([lone.text, lone.disabled, lone.reason, lone.hint], ["Collapse all", true, "Needs two or more fields in Rows.", undefined]);
    // two fields: Collapse all says what it keeps, in the chart's words
    const two = norm({ rows: ["Region", "Product"], values: [units] });
    const named = tableTopics({ view: two, labels: MENU.en, folding: { canExpand: false, canCollapse: true, why: { expand: "expandNothing", collapse: null } }, act });
    const collapse = choice(byId(named, "rows"), "collapse-all");
    assert.deepEqual([collapse.text, collapse.hint, collapse.closes], ["Collapse all", "Show Region only", true]);
    collapse.run();
    choice(byId(named, "rows"), "expand-all").run();
    assert.deepEqual(calls, [["collapse"], ["expand"]]);
    assert.equal(choice(byId(tableTopics({ view: two, labels: MENU.de, folding: { canExpand: true, canCollapse: true, why: {} }, act }), "rows"), "collapse-all").hint, "Nur Region zeigen");
});

test("More with the report's help: the group Tips and help, the help first, its button's switch, the tips' switches (#919)", () => {
    const calls = [];
    const act = new Proxy({}, { get: (_, name) => (...args) => calls.push([name, ...args]) });
    const topics = moreTopics({ labels: MENU.en, tips: { controls: true, on: true, canReset: true }, explanations: { on: true }, help: { inToolbar: true }, act });
    assert.deepEqual(topics.map((t) => [t.id, t.kind, t.titled, t.title]), [["tipsHelp", "inline", true, "Tips and help"]]);
    const group = topics[0];
    assert.deepEqual(group.groups[0].choices.map((c) => c.id), ["open-help", "help-in-toolbar", "show-tips", "show-explanations", "reset-tips"]);
    // the help keeps More's test id of its first entry, opens a dialog (the help) and closes More
    assert.deepEqual([choice(group, "open-help").testId, choice(group, "open-help").text, choice(group, "open-help").closes], ["more-help", "How do I…?", true]);
    // the keyboard shortcuts are the help's (its list's last row), not More's
    assert.equal(byId(topics, "shortcuts"), undefined);
    // the switch closes More both ways: taking the button out, so the note on More shows the first time, and putting it back
    assert.deepEqual([choice(group, "help-in-toolbar").checkbox, choice(group, "help-in-toolbar").checked, choice(group, "help-in-toolbar").closes], [true, true, true]);
    choice(group, "help-in-toolbar").run();
    choice(group, "open-help").run();
    assert.deepEqual(calls, [["helpInToolbar", false], ["openHelp"]]);
    const off = moreTopics({ labels: MENU.en, tips: { controls: true, on: true, canReset: true }, explanations: null, help: { inToolbar: false }, act });
    assert.deepEqual([choice(off[0], "help-in-toolbar").checked, choice(off[0], "help-in-toolbar").closes], [false, true]);
    // help="more": no button, no switch; in German
    const more = moreTopics({ labels: MENU.de, tips: { controls: false, on: true, canReset: false }, explanations: null, help: { inToolbar: null }, act });
    assert.deepEqual(more[0].groups[0].choices.map((c) => [c.id, c.text]), [["open-help", "Wie geht …?"]]);
    assert.equal(more[0].title, "Tipps und Hilfe");
});

test("More: Help first, a level with the tips' switches and the keyboard shortcuts as a level of its own (#580)", () => {
    const calls = [];
    const act = new Proxy({}, { get: (_, name) => (...args) => calls.push([name, ...args]) });
    const topics = moreTopics({ labels: MENU.en, tips: { controls: true, on: true, canReset: false }, explanations: { on: false }, act });
    assert.deepEqual(topics.map((t) => [t.id, t.kind, Boolean(t.hidden)]), [["help", "menu", false], ["shortcuts", "panel", true]]);
    const help = byId(topics, "help");
    // its row names both, its level says Help (#580 review)
    assert.deepEqual([help.title, help.levelTitle, help.testId], ["Help and keyboard shortcuts", "Help", "more-help"]);
    assert.equal(byId(moreTopics({ labels: MENU.de, tips: { controls: true, on: true, canReset: false }, explanations: null, act }), "help").title, "Hilfe und Tastenkürzel");
    assert.deepEqual(help.groups[0].choices.map((c) => c.id), ["show-tips", "show-explanations", "reset-tips", "shortcuts"]);
    assert.deepEqual([choice(help, "show-tips").checkbox, choice(help, "show-tips").checked], [true, true]);
    assert.equal(choice(help, "reset-tips").disabled, true);
    // the shortcuts open their own level, titled under Help
    assert.deepEqual([choice(help, "shortcuts").open, byId(topics, "shortcuts").levelTitle], ["shortcuts", "Help › Keyboard shortcuts"]);
    choice(help, "show-explanations").run();
    choice(help, "show-tips").run();
    assert.deepEqual(calls, [["explain", true], ["tipsOn", false]]);
    // a host that decides the tips and explanations itself: only the shortcuts
    const hosted = moreTopics({ labels: MENU.en, tips: { controls: false, on: true, canReset: false }, explanations: null, act });
    assert.deepEqual(byId(hosted, "help").groups[0].choices.map((c) => c.id), ["shortcuts"]);
});

test("More: a toolbar button that moved is a row that opens its own menu, its state on the right with the mark (#1414)", () => {
    const act = new Proxy({}, { get: () => () => undefined });
    const reset = { id: "reset", text: "Reset", closes: true, run: () => undefined };
    /** @type {import("../src/menu-topics.js").MovedButton[]} */
    const moved = [
        { id: "startOver", title: "Start over", icon: "reset", testId: "more-start-over", kind: "menu", choices: [reset], state: (l) => l.atStartView, words: true, rule: true },
        { id: "data", title: "Data", icon: "file", testId: "more-data", kind: "panel", panel: () => null, state: () => "sales.csv · 3 rows", changed: true, changedWord: (l) => l.dataLoaded },
        { id: "views", title: "Views", icon: "bookmark", testId: "more-views", kind: "nested", panel: () => null, state: (l) => l.noViewLoaded, words: true, changed: false, changedWord: (l) => l.unsavedChanges }
    ];
    const topics = moreTopics({ labels: MENU.en, tips: { controls: true, on: true, canReset: false }, explanations: null, help: { inToolbar: true }, moved, act });
    // after Help, one row each, in the order given, a rule above the first of a group
    assert.deepEqual(
        topics.map((t) => [t.id, t.kind, t.testId ?? null, Boolean(t.rule)]),
        [["tipsHelp", "inline", null, false], ["startOver", "menu", "more-start-over", true], ["data", "panel", "more-data", false], ["views", "nested", "more-views", false]]
    );
    // Start over's level holds the same choices as its button's menu
    assert.equal(byId(topics, "startOver").groups[0].choices[0], reset);
    // the states, in the menus' words of the report's language
    assert.deepEqual(topics.slice(1).map((t) => [t.state, t.changed]), [["At the start view", false], ["sales.csv · 3 rows", true], ["No view loaded", false]]);
    // each row's name is one sentence: words read lower-case after the title, a name as it is, the mark in the button's own words
    assert.deepEqual(topics.slice(1).map((t) => t.spoken), ["Start over, at the start view", "Data, sales.csv · 3 rows, your own data", "Views, no view loaded"]);
    const de = moreTopics({ labels: MENU.de, tips: { controls: false, on: true, canReset: false }, explanations: null, moved, act });
    assert.deepEqual([byId(de, "startOver").state, byId(de, "views").state, byId(de, "data").spoken], ["In der Startansicht", "Keine Ansicht geladen", "Data, sales.csv · 3 rows, eigene Daten"]);
});

test("the words of folding the groups of Rows: the fields' names, the plain words with one field (#580)", () => {
    const two = norm({ rows: ["Region", "Product"], values: [units] });
    assert.deepEqual(rowFoldTexts(two, MENU.en), { expand: "Show each Product", collapse: "Show Region only", named: true });
    const three = norm({ rows: ["Region", "Product", "Date"], values: [units] });
    // Collapse all keeps the first field, Expand all shows the last one's items
    assert.deepEqual(rowFoldTexts(three, MENU.en), { expand: "Show each Date", collapse: "Show Region only", named: true });
    assert.deepEqual(rowFoldTexts(norm({ rows: ["Region"], values: [units] }), MENU.en), { expand: "Show details", collapse: "Show group totals only", named: false });
    assert.deepEqual(rowFoldTexts(norm({ values: [units] }), MENU.de), { expand: "Details zeigen", collapse: "Nur Gruppensummen zeigen", named: false });
});

test("search: every choice of every level with its path, and the panels; all words must match; the start of a text first", () => {
    const view = norm({ rows: ["Region"], values: [units] });
    const entries = searchEntries(valueTopics({ view, index: 0, types, labels: MENU.en, locale: "en-US" }));
    const hit = (q) => searchHits(entries, q, "en-US").hits.map((e) => `${e.text} | ${e.path}`);
    assert.deepEqual(hit("currency"), ["Currency | Number format"]);
    assert.deepEqual(hit("compact"), ["Compact | Number format › More formats"]);
    // its name has no example: the search finds it by the short forms' words too
    assert.deepEqual(hit("million"), ["Compact | Number format › More formats"]);
    // the path counts: "format" finds the formats, the words in any order
    assert.ok(hit("format whole").includes("Number, no decimals | Number format"));
    assert.deepEqual(hit("name"), ["Name | "]);
    assert.deepEqual(hit("   "), []);
    assert.deepEqual(hit("nothing like this"), []);
    assert.ok(searchHits(entries, "o", "en-US").hits.length <= SEARCH_HITS);
    assert.ok(searchHits(entries, "o", "en-US").more > 0);
    assert.equal(searchHits(entries, "currency", "en-US").more, 0);
    assert.equal(searchHits(entries, "   ", "en-US").more, 0);
    // more than SEARCH_HITS matching: exactly that many is all of them, one more leaves 1 (#1037)
    const many = (n) => Array.from({ length: n }, (_, i) => /** @type {any} */ ({ id: `e${i}`, text: `Entry ${i}`, path: "", topic: {} }));
    assert.deepEqual([SEARCH_HITS, SEARCH_HITS + 1, SEARCH_HITS + 12].map((n) => searchHits(many(n), "entry", "en-US")).map((r) => [r.hits.length, r.more]), [[SEARCH_HITS, 0], [SEARCH_HITS, 1], [SEARCH_HITS, 12]]);
    // a field's: the Filter panel is an entry that opens it
    const field = searchEntries(axis(view));
    // the Filter panel's own entries (its rules) are found by its title too
    // ("Filter by name" and "Filter by total" start with the words, the rules have them in their path)
    assert.deepEqual(searchHits(field, "filt", "en-US").hits.map((e) => [e.id, Boolean(e.choice)]), [["open-filter", false], ["open-filter-text", false], ["open-filter-value", false], ["open-filter-rules", false], ["move-filters", true]]);
    assert.deepEqual(searchHits(field, "move col", "en-US").hits.map((e) => e.id), ["move-cols"]);
});

test("a row's name says its state and a change in words, not only with the dot", () => {
    assert.equal(rowName("Filter", "1 of 3", true, MENU.en.sectionChanged), "Filter, 1 of 3, changed");
    assert.equal(rowName("Move to", undefined, false, MENU.en.sectionChanged), "Move to");
    assert.equal(rowName("Filter", "Alle", false, MENU.de.sectionChanged), "Filter, Alle");
});

test("the Views menu's entries: ids by group, name and repeat; after a delete the focus goes to the next entry, else the one before", () => {
    const ids = entryIds([{ scope: "shared", name: "Sales" }, { scope: "user", name: "Sales" }, { scope: "user", name: "Sales" }, { scope: "user", name: "Mine" }]);
    assert.deepEqual(ids, ["entry:shared:Sales:1", "entry:user:Sales:1", "entry:user:Sales:2", "entry:user:Mine:1"]);
    // the entries after a deleted one keep their ids
    assert.deepEqual(entryIds([{ scope: "user", name: "Mine" }]), ["entry:user:Mine:1"]);
    assert.equal(afterDelete([4, 5, 6], 1), 6);
    assert.equal(afterDelete([4, 5, 6], 2), 5);
    assert.equal(afterDelete([4], 0), undefined);
});

test("search: the shares of Show as come first for percent and %; the conditions and Top 5 are entries; rename finds Name", () => {
    const view = norm({ rows: ["Region"], values: [units] });
    const value = searchEntries(valueTopics({ view, index: 0, types, labels: MENU.en, locale: "en-US" }));
    const first = (q) => searchHits(value, q, "en-US").hits.map((e) => e.text);
    assert.equal(first("percent")[0], "% of grand total");
    assert.ok(first("percent").includes("Percent"), "the format of that name is still found");
    assert.equal(first("%")[0], "% of grand total");
    assert.deepEqual(first("rename"), ["Name"]);
    const field = searchEntries(axis(view));
    const hits = (q) => searchHits(field, q, "en-US").hits;
    assert.deepEqual(hits("filter by name").map((e) => [e.id, e.focus]), [["open-filter-text", "conditions"]]);
    assert.ok(hits("filter by total").some((e) => e.id === "open-filter-value" && e.focus === "conditions"));
    // "rule" finds the rules, and opens the level on them
    assert.equal(hits("rule")[0].id, "open-filter-rules");
    assert.ok(hits("rule").some((e) => e.id === "open-filter-text"));
    assert.ok(hits("rule").some((e) => e.id === "open-filter-value"));
    const top5 = hits("top 5")[0];
    assert.equal(top5.text, "Top 5");
    assert.deepEqual(top5.choice.change().view.filters.map((f) => [f.type, f.count]), [["top", 5]]);
    assert.equal(hits("5")[0].text, "Top 5");
});

test("a format the menu does not offer (number:1) is a checked entry of its own, named in words", () => {
    const view = norm({ rows: ["Region"], values: [{ ...units, format: "number:1" }] });
    const format = byId(valueTopics({ view, index: 0, types, labels: MENU.en, locale: "en-US" }), "format");
    assert.deepEqual([format.state, choice(format, "format-current").text, choice(format, "format-current").checked], ["Number, 1 decimal", "Number, 1 decimal", true]);
    assert.equal(formatLabel("number:3", MENU.de, "de-DE"), "Zahl, 3 Dezimalstellen");
    assert.equal(formatLabel("currency:USD", MENU.en, "en-US"), "Currency (USD)");
    // an offered one has no such entry
    assert.equal(choice(byId(valueTopics({ view: norm({ rows: ["Region"], values: [units] }), index: 0, types, labels: MENU.en, locale: "en-US" }), "format"), "format-current"), undefined);
});

test("a currency of the view is listed once: the euro (pivotkit-core's default) is Currency, another one a checked entry with its example", () => {
    const formatOf = (f) => byId(valueTopics({ view: norm({ rows: ["Region"], values: [{ ...units, format: f }] }), index: 0, types, labels: MENU.en, locale: "en-US" }), "format");
    const euro = formatOf("currency:EUR");
    const all = euro.groups.flatMap((g) => g.choices);
    assert.deepEqual(all.filter((c) => c.text === "Currency").map((c) => [c.id, c.checked]), [["format-currency", true]]);
    assert.equal(euro.state, "Currency");
    const dollar = formatOf("currency:USD");
    const current = choice(dollar, "format-current");
    assert.deepEqual([current.text, current.checked, current.hint], ["Currency (USD)", true, "$1,234.50"]);
    assert.equal(dollar.state, "Currency (USD)");
    assert.equal(choice(dollar, "format-currency").checked, false);
});

test("a view's integer format is the menu's Number, no decimals: one entry checked, named as it is", () => {
    const view = norm({ rows: ["Region"], values: [{ ...units, format: "integer" }] });
    const format = byId(valueTopics({ view, index: 0, types, labels: MENU.en, locale: "en-US" }), "format");
    const checked = format.groups.flatMap((g) => g.choices).filter((c) => c.checked);
    assert.deepEqual(checked.map((c) => c.id), ["format-number:0"]);
    assert.equal(format.state, "Number, no decimals");
    assert.equal(choice(format, "format-current"), undefined);
});

test("Highlight: the checked choice changes nothing; None or Data bars and back bring the value's own colours back", () => {
    const own = { type: "colorScale", colors: ["#2166ac", "#b2182b"] };
    const view = norm({ rows: ["Region"], values: [{ ...units, conditional: own }] });
    const highlight = (v, earlier) => byId(valueTopics({ view: v, index: 0, types, labels: MENU.en, locale: "en-US", earlier }), "highlight");
    // the colour scale again: no change, the view keeps its colours
    assert.equal(choice(highlight(view), "cond-colorScale").change(), null);
    // None, then the colour scale: the colours of the earlier step, not the theme's
    const none = norm(choice(highlight(view), "cond-none").change().view);
    assert.equal(none.values[0].conditional, null);
    const back = choice(highlight(none, () => [view]), "cond-colorScale").change().view;
    assert.deepEqual(back.values[0].conditional, own);
    // through data bars too; without such a step it is the theme's scale
    const bars = norm(choice(highlight(view), "cond-dataBar").change().view);
    assert.deepEqual(choice(highlight(bars, () => [view]), "cond-colorScale").change().view.values[0].conditional, own);
    assert.deepEqual(choice(highlight(bars), "cond-colorScale").change().view.values[0].conditional, { type: "colorScale" });
});

test("Highlight › Colour scale offers its colours in a level: the theme's first, then blue to orange, blue to red, red to green", async () => {
    const { COLOR_SCALES } = await import("pivotkit-core");
    const off = valueTopics({ view: norm({ rows: ["Region"], values: [units] }), index: 0, types, labels: MENU.en, locale: "en-US" });
    assert.equal(byId(off, "scaleColors"), undefined, "no colours to pick without a colour scale");
    const view = norm({ rows: ["Region"], values: [{ ...units, conditional: { type: "colorScale" } }] });
    const topic = byId(valueTopics({ view, index: 0, types, labels: MENU.en, locale: "en-US" }), "scaleColors");
    const choices = topic.groups.flatMap((g) => g.choices);
    assert.deepEqual(choices.map((c) => [c.id, c.text, c.checked]), [
        ["scale-theme", "Theme colours, light to dark", true],
        ["scale-blueOrange", "Low blue, high orange", false],
        ["scale-blueRed", "Low blue, high red", false],
        ["scale-redGreen", "Low red, high green", false]
    ]);
    assert.equal(topic.state, "Theme colours, light to dark");
    assert.equal(topic.changed, false);
    // red and green: said that some people cannot tell them apart
    assert.ok(choices[3].note.length > 10);
    // a choice writes the view's own colours (conditional.colors); the theme's writes none
    const orange = choices[1].change().view;
    assert.deepEqual(orange.values[0].conditional, { type: "colorScale", colors: [...COLOR_SCALES.blueOrange] });
    const back = byId(valueTopics({ view: norm(orange), index: 0, types, labels: MENU.en, locale: "en-US" }), "scaleColors");
    assert.equal(back.state, "Low blue, high orange");
    assert.equal(back.changed, true);
    assert.deepEqual(back.groups.flatMap((g) => g.choices).find((c) => c.id === "scale-theme").change().view.values[0].conditional, { type: "colorScale", colors: [] });
    // colours of the view's own (from JSON) stay a choice of their own, checked
    const own = norm({ rows: ["Region"], values: [{ ...units, conditional: { type: "colorScale", colors: ["#000000", "#ffffff"] } }] });
    const ownTopic = byId(valueTopics({ view: own, index: 0, types, labels: MENU.en, locale: "en-US" }), "scaleColors");
    assert.deepEqual(ownTopic.groups.flatMap((g) => g.choices).filter((c) => c.checked).map((c) => c.id), ["scale-own"]);
    assert.equal(ownTopic.state, "The view's own colours");
    // German
    const de = byId(valueTopics({ view, index: 0, types, labels: MENU.de, locale: "de-DE" }), "scaleColors");
    assert.deepEqual(de.groups.flatMap((g) => g.choices).map((c) => c.text), ["Farben des Designs, hell bis dunkel", "Niedrig blau, hoch orange", "Niedrig blau, hoch rot", "Niedrig rot, hoch grün"]);
});

test("Highlight › Colour scale: a view with a scale's former tones names the scale, which a pick leaves as it is", () => {
    const former = norm({ rows: ["Region"], values: [{ ...units, conditional: { type: "colorScale", colors: ["#e34948", "#f2d16b", "#1baf7a"] } }] });
    const topic = byId(valueTopics({ view: former, index: 0, types, labels: MENU.en, locale: "en-US" }), "scaleColors");
    assert.equal(topic.state, "Low red, high green");
    assert.deepEqual(topic.groups.flatMap((g) => g.choices).filter((c) => c.checked).map((c) => c.id), ["scale-redGreen"]);
    assert.equal(choice(topic, "scale-redGreen").change(), null);
    assert.equal(choice(topic, "scale-own"), undefined);
});

test("Neutral middle: for three colours only, kept by another scale of three, gone with the theme's", async () => {
    const { COLOR_SCALES } = await import("pivotkit-core");
    const topicsOf = (conditional, spec = {}, lang = "en", locale = "en-US") => valueTopics({ view: norm({ rows: ["Region"], values: [{ ...units, ...spec, conditional: { type: "colorScale", ...conditional } }] }), index: 0, types, labels: MENU[lang], locale });
    const written = (c) => c.change().view.values[0].conditional;
    const colors = [...COLOR_SCALES.blueOrange];
    assert.equal(byId(topicsOf({}), "scaleMiddle"), undefined, "the theme's scale");
    assert.equal(byId(topicsOf({ colors: ["#000000", "#ffffff"] }), "scaleMiddle"), undefined, "two colours");
    const auto = byId(topicsOf({ colors }), "scaleMiddle");
    assert.deepEqual([auto.state, auto.changed], ["Automatic", false]);
    assert.equal(choice(auto, "middle-auto").change(), null);
    assert.deepEqual(written(choice(auto, "middle-zero")), { type: "colorScale", colors, midpoint: 0 });
    const zero = topicsOf({ colors, midpoint: 0 });
    assert.deepEqual([byId(zero, "scaleMiddle").state, byId(zero, "scaleMiddle").changed], ["At 0", true]);
    assert.deepEqual(written(choice(byId(zero, "scaleMiddle"), "middle-auto")), { type: "colorScale", colors });
    assert.deepEqual(written(choice(byId(zero, "scaleColors"), "scale-redGreen")), { type: "colorScale", colors: [...COLOR_SCALES.redGreen], midpoint: 0 });
    assert.deepEqual(written(choice(byId(zero, "scaleColors"), "scale-theme")), { type: "colorScale", colors: [] });
    // an own value as the value is shown: a share in percent, German with its comma
    assert.equal(byId(topicsOf({ colors, midpoint: 1234.5 }), "scaleMiddle").state, "1,234.5");
    assert.equal(byId(topicsOf({ colors, midpoint: 0.055 }, { format: "percent" }, "de", "de-DE"), "scaleMiddle").state, "5,5\u00a0%");
    assert.equal(byId(topicsOf({ colors, midpoint: 5 }, { format: "percent100" }), "scaleMiddle").state, "5");
    assert.equal(byId(topicsOf({ colors, midpoint: 0.05 }, { showAs: { type: "percentOfGrandTotal", axis: "rows" } }), "scaleMiddle").state, "5%");
    assert.equal(byId(topicsOf({ colors, midpoint: 2 }, { format: "percent", showAs: { type: "rankAscending", axis: "rows" } }), "scaleMiddle").state, "2");
});
