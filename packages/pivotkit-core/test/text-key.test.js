// Long texts as keys of Maps and Sets: one key per text, and fast to find wherever the core uses them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { computePivot, encode, normalize, toEChartsOption, toGrid, validate } from "../src/index.js";
import { textKey } from "../src/text-key.js";
import { longKeys, longTexts } from "../../../tests/long-keys.js";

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
