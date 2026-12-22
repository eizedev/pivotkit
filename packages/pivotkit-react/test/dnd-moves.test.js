// The pure parts of drag and drop (dnd-moves.js, dnd-collision.js): which target a dragged field is over, where the arrow
// keys move it, how a zone makes room, where a drop goes, and what a screen reader hears.
import { test } from "node:test";
import assert from "node:assert/strict";
import { collisionRank, nextTarget } from "../src/dnd-collision.js";
import { announcementsOf, shiftsOf, targetOf } from "../src/dnd-moves.js";
import { LABELS } from "../src/labels.js";

const en = LABELS.en;

test("keyboard drag: left and right through a zone's positions, up and down through the zones", () => {
    const targets = [
        { id: "zone:filters", zone: "filters", kind: "zone" },
        { id: "zone:cols", zone: "cols", kind: "zone" },
        { id: "chip:rows:A", zone: "rows", kind: "chip", index: 0 },
        { id: "chip:rows:C", zone: "rows", kind: "chip", index: 2 },
        { id: "zone:rows", zone: "rows", kind: "zone" },
        { id: "zone:values", zone: "values", kind: "zone" }
    ];
    const field = { kind: "field" };
    // a field from the field list starts in Rows, at the end
    assert.equal(nextTarget("ArrowRight", targets, null, field), "zone:rows");
    assert.equal(nextTarget("ArrowLeft", targets, { zone: "rows", kind: "zone" }, field), "chip:rows:C");
    assert.equal(nextTarget("ArrowLeft", targets, { zone: "rows", kind: "chip", index: 2 }, field), "chip:rows:A");
    assert.equal(nextTarget("ArrowLeft", targets, { zone: "rows", kind: "chip", index: 0 }, field), null, "the first position");
    assert.equal(nextTarget("ArrowUp", targets, { zone: "rows", kind: "chip", index: 0 }, field), "zone:cols");
    assert.equal(nextTarget("ArrowUp", targets, { zone: "cols", kind: "zone" }, field), "zone:filters");
    assert.equal(nextTarget("ArrowDown", targets, { zone: "rows", kind: "zone" }, field), "zone:values");
    assert.equal(nextTarget("ArrowDown", targets, { zone: "values", kind: "zone" }, field), null);
    // the chip B (index 1) of Rows, not over anything yet: left is before A, right is before C
    const chip = { kind: "chip", zone: "rows", index: 1 };
    assert.equal(nextTarget("ArrowLeft", targets, null, chip), "chip:rows:A");
    assert.equal(nextTarget("ArrowRight", targets, null, chip), "chip:rows:C");
    assert.equal(nextTarget("ArrowUp", targets, null, chip), "zone:cols");
});

test("drag announcements name the zone and the position", () => {
    const a = announcementsOf(en);
    const field = { kind: "field", field: "Region", label: "Region" };
    assert.equal(a.over(field, { kind: "chip", zone: "rows", index: 1, count: 2 }), "Region is over Rows, position 2 of 3.");
    assert.equal(a.over(field, { kind: "zone", zone: "cols", count: 0 }), "Region is over Columns, at the end.");
    assert.equal(a.over(field, null), "Region is not over a zone.");
    assert.equal(a.over(field, { kind: "panel" }), "Region is not over a zone.", "a field still in the list");
    const chip = { kind: "chip", field: "Region", zone: "rows", index: 0, label: "Region" };
    assert.equal(a.end(chip, { kind: "chip", zone: "rows", index: 1, count: 2 }), "Region dropped in Rows, position 2 of 2.");
    assert.equal(a.end(chip, { kind: "panel" }), "", "a removal: the report's note says it, once");
    assert.equal(a.cancel(chip), a.end(chip, null), "no target: as a cancel");
    assert.match(en.dragInstructions, /menu/, "the instructions name the menu as the other way");
});

test("the target under the pointer wins, a chip before its zone; else the one the item overlaps most", () => {
    const zone = { left: 0, top: 0, width: 400, height: 100 };
    const chip = { left: 10, top: 10, width: 100, height: 30 };
    const dragged = { left: 50, top: 20, width: 100, height: 30 };
    const pointer = { x: 60, y: 25 };
    const overChip = collisionRank(chip, pointer, dragged, true);
    const overZone = collisionRank(zone, pointer, dragged, false);
    assert.ok(overChip && overZone && overChip.priority > overZone.priority, "the chip gives the position");
    // the pointer is outside both: the overlap decides, a chip still before a zone
    const away = { x: 900, y: 900 };
    const a = collisionRank(chip, away, dragged, true);
    const b = collisionRank(zone, away, dragged, false);
    assert.ok(a && b && a.priority > b.priority && b.priority < overZone.priority);
    assert.equal(collisionRank(chip, away, { left: 500, top: 500, width: 10, height: 10 }, true), null, "neither under the pointer nor overlapped");
    // two zones the item overlaps: the larger share wins
    const near = collisionRank({ left: 40, top: 0, width: 100, height: 60 }, away, dragged, false);
    const far = collisionRank({ left: 140, top: 0, width: 100, height: 60 }, away, dragged, false);
    assert.ok(near && far && near.value > far.value);
});

test("a zone makes room where its chip goes, as a sortable list", () => {
    const places = [
        { id: "a", left: 0, top: 0 },
        { id: "b", left: 100, top: 0 },
        { id: "c", left: 0, top: 40 }
    ];
    // a over c: b and c move one place back, a takes c's place
    assert.deepEqual(
        [...shiftsOf(places, 0, 2)],
        [
            ["b", { x: -100, y: 0 }],
            ["c", { x: 100, y: -40 }],
            ["a", { x: 0, y: 40 }]
        ]
    );
    // c over a: the others move one place on
    assert.deepEqual([...shiftsOf(places, 2, 0)].map(([id]) => id).sort(), ["a", "b", "c"]);
    assert.equal(shiftsOf(places, 1, 1).size, 0, "over its own place");
    assert.equal(shiftsOf(places, 1, null).size, 0, "over no chip of its zone");
});

test("a drop goes to the field list, a zone's end or a chip's place", () => {
    assert.deepEqual(targetOf({ kind: "panel" }), { zone: "panel" });
    assert.deepEqual(targetOf({ kind: "zone", zone: "cols", count: 1 }), { zone: "cols" });
    assert.deepEqual(targetOf({ kind: "chip", zone: "rows", index: 1 }), { zone: "rows", index: 1 });
    assert.equal(targetOf(null), null);
});
