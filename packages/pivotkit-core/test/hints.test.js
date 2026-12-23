import { test } from "node:test";
import assert from "node:assert/strict";
import { encode, normalize } from "../src/index.js";
import { HINT_LIMITS, NAMES_PER_CHECK, closest, suggester } from "../src/hints.js";

test("closest: the name that folds to the same text, else the nearest within a third of its length", () => {
    assert.equal(closest("region", ["Product", "Region"]), "Region");
    assert.equal(closest("Regoin", ["Product", "Region"]), "Region");
    assert.equal(closest("ACTIVE DIRECTORY", ["Active\u00A0Directory"]), "Active\u00A0Directory");
    assert.equal(closest("Planet", ["Product", "Region"]), null);
    // a short name allows one edit only
    assert.equal(closest("ab", ["xy"]), null);
    assert.equal(closest("ab", ["ax"]), "ax");
    assert.equal(closest("", ["a"]), null);
    assert.equal(closest(7, ["7"]), null);
});

test("closest is bounded: candidates and lengths are capped", () => {
    const many = Array.from({ length: HINT_LIMITS.candidates + 10 }, (_, i) => `field${i}`);
    many.push("Region");
    assert.equal(closest("Region", many), null);
    assert.equal(closest("x".repeat(HINT_LIMITS.length + 1), ["x".repeat(HINT_LIMITS.length + 1)]), null);
    assert.equal(closest("Region", ["x".repeat(10_000), "Regoin"]), "Regoin");
});

test("closest: a swap of two neighbours is one edit; the first of two equally close wins; the distance stops at three", () => {
    // five letters allow one edit: as two replacements "lable" would be too far from "label"
    assert.equal(closest("lable", ["label"]), "label");
    assert.equal(closest("lable", ["lbael"]), null);
    assert.equal(closest("Region", ["Regiox", "Rxgion"]), "Regiox");
    assert.equal(closest("Region", ["Rxgion", "Regiox"]), "Rxgion");
    // 18 letters allow six edits by length, but never more than HINT_LIMITS.distance
    assert.equal(HINT_LIMITS.distance, 3);
    assert.equal(closest("abcdefghijklmnopqr", ["abcdefghijklmnxxxx"]), null);
    assert.equal(closest("abcdefghijklmnopqr", ["abcdefghijklmnoxxx"]), "abcdefghijklmnoxxx");
    // a candidate that is no text is skipped
    assert.equal(closest("Region", [null, 7, "Region"]), "Region");
});

test("an aggregator named as other tools name it is not accepted, but hinted: avg, mean, cnt", () => {
    const data = encode([{ R: "a", U: 1 }]);
    for (const [given, hint] of [["avg", "average"], ["Mean", "average"], ["cnt", "count"]]) {
        const { issues, view } = normalize({ rows: ["R"], values: [{ field: "U", agg: given }] }, data);
        const issue = issues.find((i) => i.code === "unknownAggregator");
        assert.equal(issue?.params.suggestion, hint, given);
        assert.equal(view.values.length, 0, given);
    }
});

test("all hints of one check share a bound: a few typos get theirs, thousands of unknown names cost no more than those", () => {
    const names = Array.from({ length: HINT_LIMITS.candidates }, (_, i) => `field number ${i}`);
    const wide = { fields: names.map((name) => ({ name, type: "string" })) };
    const typos = (count) => names.slice(0, count).map((name) => ({ field: name.replace("number", "nubmer"), type: "in", items: [] }));
    const hinted = (view) => normalize(view, wide).issues.filter((i) => i.code === "unknownField" && i.params.suggestion).length;
    const searches = NAMES_PER_CHECK / HINT_LIMITS.candidates;
    assert.equal(hinted({ filters: typos(5) }), 5);
    assert.equal(hinted({ filters: typos(searches + 30) }), searches);
    // each check starts anew
    assert.equal(hinted({ filters: typos(5) }), 5);
    // a search that no longer fits leaves room for a shorter list
    const nearest = suggester();
    for (let i = 0; i < searches - 1; i++) {
        nearest("Regoin", names);
    }
    nearest("Regoin", ["Region"]);
    assert.equal(nearest("field number 1", names), null);
    assert.equal(nearest("Regoin", ["Region"]), "Region");
});
