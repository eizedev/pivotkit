// What the note of an error in the result offers (recover.js): Undo and Start over as the toolbar's.
import { test } from "node:test";
import assert from "node:assert/strict";
import { recoverOf } from "../src/recover.js";

test("Undo is there for a step of the view or of the data; Start over is Reset, or New at the start view", () => {
    const reset = () => {};
    const newReport = () => {};
    const of = (history, past = []) => recoverOf({ history: { viewKey: "v", canUndo: false, canReset: true, startEmpty: false, ...history }, encoded: {}, dataSteps: { past }, undo: () => {}, reset, newReport, focusReport: () => {} });
    assert.equal(of({}).canUndo, false);
    assert.equal(of({ canUndo: true }).canUndo, true);
    assert.equal(of({}, ["a file"]).canUndo, true);
    assert.equal(of({}).startOver, reset);
    assert.equal(of({ canReset: false }).startOver, newReport);
    assert.equal(of({ startEmpty: true }).startOver, newReport);
});
