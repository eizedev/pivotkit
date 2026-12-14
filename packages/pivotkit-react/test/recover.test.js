// The step the note of an error in the result takes for Start over (recover.js): as the toolbar's.
import { test } from "node:test";
import assert from "node:assert/strict";
import { startOverOf } from "../src/recover.js";

test("Start over is Reset, or New at the start view or with an empty start view", () => {
    const reset = () => {};
    const newReport = () => {};
    const of = (history) => startOverOf({ history: { canReset: true, startEmpty: false, ...history }, canUndo: false, undo: () => {}, reset, newReport });
    assert.equal(of({}), reset);
    assert.equal(of({ canReset: false }), newReport);
    assert.equal(of({ startEmpty: true }), newReport);
});
