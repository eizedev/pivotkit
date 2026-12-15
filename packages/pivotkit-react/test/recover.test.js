// What Start over does (start-over.js), for the toolbar and the note of an error in the result, and
// what the note offers (recover.js): Start over left out where it would do nothing (#1450), a hint that
// names only the buttons shown.
import { test } from "node:test";
import assert from "node:assert/strict";
import { noteOffer } from "../src/recover.js";
import { startOverStep } from "../src/start-over.js";

test("Start over is Reset, New at the start view or with an empty start view, and nothing on an empty view without a start view to go back to", () => {
    const step = (state) => startOverStep({ canReset: true, startEmpty: false, empty: false, ...state });
    assert.equal(step({}), "reset");
    assert.equal(step({ canReset: false }), "new");
    assert.equal(step({ startEmpty: true }), "new");
    assert.equal(step({ empty: true }), "reset");
    assert.equal(step({ canReset: false, empty: true }), null);
    assert.equal(step({ startEmpty: true, empty: true }), null);
});

test("the note offers Undo and Start over where each does something, and its hint names only those", () => {
    const undo = () => {};
    const reset = () => {};
    const newReport = () => {};
    const offer = (history, more) => noteOffer({ history: { canReset: true, startEmpty: false, ...history }, empty: false, canUndo: false, undo, reset, newReport, ...more });
    assert.deepEqual(offer({}, { canUndo: true }), { undo, startOver: reset, hint: "resultFailedHint" });
    assert.deepEqual(offer({ canReset: false }), { undo: null, startOver: newReport, hint: "resultFailedHintStartOver" });
    assert.deepEqual(offer({ canReset: false }, { empty: true, canUndo: true }), { undo, startOver: null, hint: "resultFailedHintUndo" });
    assert.deepEqual(offer({ startEmpty: true }, { empty: true }), { undo: null, startOver: null, hint: "resultFailedHintNone" });
});
