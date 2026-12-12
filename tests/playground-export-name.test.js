// The name the playground gives the report's exports (its fileName prop,
// examples/playground/src/export-name.js): the data set's, or the loaded file's without its extension.
import { test } from "node:test";
import assert from "node:assert/strict";
import { exportName } from "../examples/playground/src/export-name.js";

test("the playground's exports are named after the data set while it shows", () => {
    assert.equal(exportName(null, "weather"), "pivotkit-weather");
});

test("the playground's exports are named after a loaded file, without its extension (#1379)", () => {
    assert.equal(exportName("weather.xlsx", "weather"), "weather");
    assert.equal(exportName("Sales 2024.2.csv", "weather"), "sales-2024-2");
    // pasted data has a name without an extension
    assert.equal(exportName("Pasted data", "weather"), "pasted-data");
    // only a short last part is an extension
    assert.equal(exportName("Q1 v2.5 report", "weather"), "q1-v2-5-report");
    assert.equal(exportName("sales.pivotkit.json", "weather"), "sales-pivotkit");
    // no Latin letter or digit left: not "view", which every such file would share
    assert.equal(exportName("数据.csv", "weather"), "pivotkit-data");
    assert.equal(exportName(".csv", "weather"), "pivotkit-data");
    assert.equal(exportName("données été.csv", "weather"), "donnees-ete");
});
