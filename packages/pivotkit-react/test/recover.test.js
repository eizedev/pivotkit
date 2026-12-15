// What the note of an error in the result offers (recover.js): Start over as the toolbar's, left out
// where it would do nothing (#1450), and a hint that names only the buttons shown.
import { test } from "node:test";
import assert from "node:assert/strict";
import { hintOf, startOverOf } from "../src/recover.js";

const reset = () => {};
const newReport = () => {};
const report = (history = {}, more = {}) => ({ history: { canReset: true, startEmpty: false, ...history }, empty: false, canUndo: false, undo: () => {}, reset, newReport, ...more });

test("Start over is Reset, or New at the start view or with an empty start view", () => {
    assert.equal(startOverOf(report()), reset);
    assert.equal(startOverOf(report({ canReset: false })), newReport);
    assert.equal(startOverOf(report({ startEmpty: true })), newReport);
});

test("on an empty view, Start over is Reset to a start view with fields, or left out: New keeps an empty view", () => {
    assert.equal(startOverOf(report({}, { empty: true })), reset);
    assert.equal(startOverOf(report({ canReset: false }, { empty: true })), null);
    assert.equal(startOverOf(report({ startEmpty: true }, { empty: true })), null);
});

test("the hint names only what the note offers", () => {
    assert.equal(hintOf(report({}, { canUndo: true })), "resultFailedHint");
    assert.equal(hintOf(report()), "resultFailedHintStartOver");
    assert.equal(hintOf(report({ canReset: false }, { empty: true, canUndo: true })), "resultFailedHintUndo");
    assert.equal(hintOf(report({ canReset: false }, { empty: true })), "resultFailedHintNone");
});
