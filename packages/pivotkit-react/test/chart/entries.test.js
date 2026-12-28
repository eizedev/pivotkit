// The topic Entries of Chart settings, and the format of a chart's lines.
import { test } from "node:test";
import assert from "node:assert/strict";
import { computePivot, encode, normalize, toSeries } from "pivotkit-core";
import { chartLines } from "../../src/chart-tooltip.js";
import { chartTopics } from "../../src/menu-topics.js";
import { MENU } from "../helpers.js";
import { keysMade, longTexts } from "../../../../tests/long-keys.js";

const COUNT = 400;
const names = Array.from({ length: COUNT }, (_, i) => `Item ${i}`);
const others = Array.from({ length: COUNT }, (_, i) => `Gone ${i}`);

/** What `run` returns, and its steps. */
function counted(t, run) {
    const { includes } = Array.prototype;
    const { toLowerCase } = String.prototype;
    let steps = 0;
    const restore = () => {
        Array.prototype.includes = includes;
        String.prototype.toLowerCase = toLowerCase;
    };
    t.after(restore);
    Array.prototype.includes = function (...args) {
        steps += this.length;
        return includes.apply(this, args);
    };
    String.prototype.toLowerCase = function () {
        steps++;
        return toLowerCase.call(this);
    };
    const result = run();
    restore();
    return { result, steps };
}

test("Entries shows each entry's switch and colour, and the colours of names the chart lacks", (t) => {
    const colors = [...others, ...names.slice(1).map((n) => n.toUpperCase()), names[1]].map((name, i) => ({ name, color: `#${String(i).padStart(6, "0")}` }));
    const data = encode([{ Kind: "a", Name: "b" }]);
    const { view } = normalize({ rows: ["Kind"], cols: ["Name"], values: [{ agg: "count" }], chart: { type: "bar", hidden: [...others, ...names.slice(2)], colors } }, data);
    const entries = names.map((name) => ({ name, stored: name }));
    const { result, steps } = counted(t, () => chartTopics({ view, drawn: "bar", labels: MENU.en, entries, act: { display: () => {} } }).find((topic) => topic.id === "series"));
    const [shown, stale] = result.groups.map((g) => g.choices);
    assert.deepEqual(shown.filter((c) => c.checked).map((c) => c.text), names.slice(0, 2));
    // the first colour of a name counts, whatever its case
    assert.deepEqual(shown.slice(0, 3).map((c) => c.color.value), ["", colors[COUNT].color, colors[COUNT + 1].color]);
    assert.deepEqual(stale.map((c) => c.text), others);
    assert.ok(steps < 20 * COUNT, `${steps} steps`);
});

test("a colour is set and removed for an entry with a long name", (t) => {
    const name = "N".repeat(20_000);
    const colors = others.map((other) => ({ name: other, color: "#123456" }));
    const patches = [];
    const data = encode([{ Kind: "a", Name: "b" }]);
    const { view } = normalize({ rows: ["Kind"], cols: ["Name"], values: [{ agg: "count" }], chart: { type: "bar", colors } }, data);
    const topic = chartTopics({ view, drawn: "bar", labels: MENU.en, entries: [{ name, stored: name }, { name: "b", stored: "b" }], act: { display: (patch) => patches.push(patch) } }).find((x) => x.id === "series");
    const { charCodeAt } = String.prototype;
    const restore = () => (String.prototype.charCodeAt = charCodeAt);
    t.after(restore);
    let read = 0;
    String.prototype.charCodeAt = function (i) {
        read++;
        return charCodeAt.call(this, i);
    };
    topic.groups[0].choices[0].color.pick("#abcdef");
    topic.groups[1].choices[0].run();
    restore();
    assert.deepEqual(patches, [{ colors: [...colors, { name, color: "#abcdef" }] }, { colors: colors.slice(1) }]);
    assert.ok(read <= 2 * name.length, `${read} characters`);
});

test("the lines of a chart take the format of the first series shown", (t) => {
    const data = encode(names.map((Name, i) => ({ Name, Value: i + 1, Kind: "a" })));
    const result = computePivot(data, { rows: ["Kind"], cols: ["Name"], values: [{ field: "Value", agg: "sum", format: "number:1" }], chart: { type: "bar", hidden: [...others, ...names.slice(0, -1)] } });
    const series = toSeries(result);
    const drawn = counted(t, () => chartLines(result, { series, labels: MENU.en, locale: "en-US" }));
    assert.equal(drawn.result.checks.format, "number:1");
    assert.ok(drawn.steps < 20 * COUNT, `${drawn.steps} steps`);
});

test("Entries: the key of a name is made once per build, of a shown entry and of a stored colour", () => {
    const long = longTexts(20);
    const { view } = normalize({ rows: ["Kind"], values: [{ agg: "count" }], chart: { type: "bar" } }, encode([{ Kind: "a" }]));
    const build = (chart) => keysMade(() => chartTopics({ view: { ...view, chart: { ...view.chart, ...chart } }, drawn: "bar", labels: MENU.en, entries: long.map((name) => ({ name, stored: name })), act: { display: () => {} } }));
    // the colour the chart draws is looked up by name too
    const plain = build({});
    const colors = long.map((name) => ({ name, color: "#112233" }));
    assert.equal(build({ colors }) - plain, 40);
    assert.equal(build({ hidden: long }) - plain, 40);
});

test("the lines of a chart make the key of each name a fixed number of times", () => {
    const long = longTexts(20);
    const result = computePivot(encode(long.map((Name, i) => ({ Name, Value: i + 1, Kind: "a" }))), { rows: ["Kind"], cols: ["Name"], values: [{ field: "Value", agg: "sum" }], chart: { type: "bar" } });
    result.view.chart.hidden = long.slice(1);
    const series = toSeries(result);
    const made = keysMade(() => assert.deepEqual(chartLines(result, { series, labels: MENU.en, locale: "en-US" }).hidden, long.slice(1)));
    assert.ok(made <= 10 * long.length, `${made} keys made for ${long.length} names`);
});
