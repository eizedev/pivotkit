// Long texts as keys of Maps and Sets: one key per text, and fast to find wherever the core uses them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { computePivot, encode, normalize, toEChartsOption, toGrid, validate } from "../src/index.js";
import { withShownNames } from "../src/chart-names.js";
import { textKey } from "../src/text-key.js";
import { keysMade, longKeys, longTexts } from "../../../tests/long-keys.js";

test("textKey: a short text is its own key, and two texts have one key only when they are the same", () => {
    const long = "a".repeat(20_000);
    for (const text of ["", "a", "a".repeat(16_383)]) assert.equal(textKey(text), text);
    assert.equal(textKey(long), textKey(`${"a".repeat(19_999)}a`));
    const texts = [long, ` ${long}`, `|${long}`, ` |${long}`, `|${" ".repeat(20_000)}`, " ".repeat(20_001), `${long}|`, ...longTexts(50)];
    assert.equal(new Set(texts.map(textKey)).size, texts.length);
});

test("long texts of one length are found fast: encoding, filters, hints, sorts, collapsed groups and charts", async () => {
    const texts = longTexts(60);
    const rows = texts.map((a, i) => ({ a, b: texts[(i + 1) % 60], n: i }));
    const items = [texts[0], "Short", "other"];
    const absent = longTexts(120).slice(60);
    const data = encode([...rows, { a: "short", b: null, n: 1 }]);
    const pivot = (view) => toGrid(computePivot(data, { rows: ["a"], values: [{ agg: "count" }], ...view }));
    const chart = (view, how) => toEChartsOption(computePivot(data, { values: [{ field: "n", agg: "sum" }], display: "chart", chart: how, ...view }), { colorMap: { another: "#00ff00" } });
    for (const [name, work] of Object.entries({
        encode: () => encode(rows),
        "an in filter": () => pivot({ filters: [{ field: "a", type: "in", items }] }),
        "a text filter": () => pivot({ filters: [{ field: "a", type: "text", op: "contains", value: "1" }] }),
        normalize: () => normalize({ rows: ["a"], filters: [{ field: "a", type: "in", items }] }, data),
        validate: () => validate({ rows: ["a"], filters: [{ field: "a", type: "in", items }] }, data),
        "a custom sort": () => pivot({ sort: [{ field: "a", by: "custom", items }] }),
        "collapsed groups": () => pivot({ rows: ["a", "b"], collapsed: { rows: [["other"]], cols: [] } }),
        "colours of bars": () => chart({ cols: ["a"] }, { type: "bar", hidden: ["other"], colors: { other: "#ff0000" } }),
        "bars stacked to 100 %": () => chart({ cols: ["a"] }, { type: "bar", stacked: true, stackPercent: true, hidden: ["other"] }),
        // each of these names a colour or hides an entry, so each is looked up among the entries shown
        "many colours and hidden bars": () => toEChartsOption(computePivot(data, { cols: ["a"], values: [{ field: "n", agg: "sum" }], display: "chart", chart: { type: "bar" } }), { chart: { hidden: absent }, colorMap: Object.fromEntries(absent.map((name) => [name, "#ff0000"])) }),
        "colours of slices": () => chart({ rows: ["a"] }, { type: "pie", colors: { other: "#ff0000" } }),
        "two levels and lists": () => pivot({ rows: ["a", "b"], values: [{ field: "b", agg: "countUnique" }, { field: "b", agg: "listUnique" }] })
    })) {
        const { ofOneLength } = await longKeys(work);
        assert.ok(ofOneLength <= 4, `${name}: ${ofOneLength} keys of one length`);
    }
    // the filter and the hint still find what they look for
    const filtered = computePivot(data, { rows: ["a"], values: [{ agg: "count" }], filters: [{ field: "a", type: "in", items: ["short"] }] });
    assert.deepEqual(filtered.rowRoot.children.map((node) => node.key), ["short"]);
    assert.equal(normalize({ rows: ["a"], filters: [{ field: "a", type: "in", items: ["Short"] }] }, data).issues[0].params.suggestion, "short");
});

test("a custom order makes the key of a text once per level", () => {
    const [long, other] = longTexts(2);
    const rows = Array.from({ length: 40 }, (_, i) => [{ g: i, t: long }, { g: i, t: other }, { g: i, t: "short" }]).flat();
    const data = encode(rows);
    const view = { rows: ["g", "t"], values: [{ agg: "count" }], sort: [{ field: "t", by: "custom", items: ["short"] }] };
    let result;
    const made = keysMade(() => (result = computePivot(data, view)));
    assert.ok(made <= 6, `${made} keys made for 2 long texts in 40 groups`);
    for (const group of result.rowRoot.children) assert.deepEqual(group.children.map((n) => n.key), ["short", long, other]);
});

test("a table makes keys only for the groups on a collapsed path", () => {
    const [long, other] = longTexts(2);
    const rows = Array.from({ length: 40 }, (_, i) => [{ t: long, g: i, n: 1 }, { t: long, g: i, n: 2 }, { t: other, g: i, n: 1 }, { t: "short", g: i, n: 1 }, { t: "short", g: i, n: 2 }]).flat();
    const data = encode(rows);
    const grid = (collapsed) => {
        const result = computePivot(data, { rows: ["t", "g", "n"], values: [{ agg: "count" }], collapsed: { rows: collapsed, cols: [] } });
        let lines;
        return { made: keysMade(() => (lines = toGrid(result).rows.length)), lines };
    };
    const open = grid([]);
    assert.equal(open.made, 0);
    // a group of the outer level, then one of the inner level
    const outer = grid([["short"]]);
    const inner = grid([["short", 3]]);
    assert.ok(outer.made <= 4 && inner.made <= 4, `${outer.made} and ${inner.made} keys made`);
    assert.ok(outer.lines < inner.lines && inner.lines < open.lines);
});

test("each level is ranked once", () => {
    const rows = Array.from({ length: 200 }, (_, i) => ({ a: `a${i % 5}`, b: `b${i % 8}`, c: `c${i % 25}` }));
    const data = encode(rows, { limits: { cacheEntries: 1 } });
    const ranked = [];
    const { getOrSet } = data.cache;
    data.cache.getOrSet = (key, make) => getOrSet.call(data.cache, key, () => {
        if (key.startsWith("ranks:")) ranked.push(key);
        return make();
    });
    const result = computePivot(data, { rows: ["a", "b", "c"], values: [{ agg: "count" }] });
    assert.equal(ranked.length, 3);
    assert.deepEqual(result.rowRoot.children.map((n) => n.key), ["a0", "a1", "a2", "a3", "a4"]);
});

test("a colour is kept once per name, whatever its case, and long names are found fast", async () => {
    // "\u0130" has two characters in lower case
    const names = Array.from({ length: 60 }, (_, i) => `${"\u0130".repeat(9_000)}${String(i).padStart(6, "0")}`);
    let view;
    const { ofOneLength } = await longKeys(() => {
        ({ view } = normalize({ chart: { colors: [...names, names[0].toLowerCase().slice(0, 100), names[1]].map((name) => ({ name, color: "#112233" })) } }, []));
    });
    assert.ok(ofOneLength <= 4, `${ofOneLength} keys of one length`);
    assert.equal(view.chart.colors.length, 61);
});

test("a chart's stored names are found with one key per name", () => {
    const names = longTexts(20);
    const series = { series: names.map((name) => ({ name })), categories: [] };
    const colors = names.map((name) => ({ name, color: "#112233" }));
    const made = (chart) => keysMade(() => assert.deepEqual(withShownNames(chart, series), chart));
    // the entries' names and the stored ones, once each
    assert.equal(made({ type: "bar", hidden: names }), 40);
    assert.equal(made({ type: "bar", colors }), 40);
    assert.equal(made({ type: "bar", hidden: [], colors: [] }), 0);
});
