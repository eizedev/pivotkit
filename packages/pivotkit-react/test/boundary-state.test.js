// When the note of an error in the result goes (boundary-state.js): a new view or new data, never a
// render of the host with the same ones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { boundaryState } from "../src/boundary-state.js";

const data = { rows: 3 };
const failed = { error: true, resetKey: "view-a", data };

test("the note stays while the view and the data stay, also on a new props object", () => {
    assert.equal(boundaryState({ resetKey: "view-a", data }, failed), null);
});

test("a new view or new data shows the result again", () => {
    assert.deepEqual(boundaryState({ resetKey: "view-b", data }, failed), { error: false, resetKey: "view-b", data });
    const next = { rows: 3 };
    assert.deepEqual(boundaryState({ resetKey: "view-a", data: next }, failed), { error: false, resetKey: "view-a", data: next });
});

test("a result without an error keeps its state on the same view and takes the new keys on another", () => {
    const fine = { error: false, resetKey: "view-a", data };
    assert.equal(boundaryState({ resetKey: "view-a", data }, fine), null);
    assert.deepEqual(boundaryState({ resetKey: "view-b", data }, fine), { error: false, resetKey: "view-b", data });
});
