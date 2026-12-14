// The toolbar's buttons that go into "More" (overflow.js): a fixed priority, the room each button
// takes in the report's language, and never more than needed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { MORE_GROUPS, OVERFLOW_ORDER, TOOLBAR_ROOM, overflowHidden, toolbarFit, toolbarRoom, toolbarTexts } from "../src/overflow.js";
import { LABELS } from "../src/labels.js";
// the German first-load texts: pivotkit-react adds them as it loads (deferred.js)
import "../src/deferred.js";

test("toolbar: which buttons go into More follows a fixed priority and the room left, never more than needed; More is always there (#580)", () => {
    // Redo stays with Undo: it never moves; a Data button goes first; Start over (where New is) and
    // Views, where the report is saved, go last. Table | Chart, the chart type, Layout and Options are
    // no toolbar buttons any more
    assert.deepEqual(OVERFLOW_ORDER, ["data", "startOver", "views"]);
    // More's groups hold every entry of the order once
    assert.deepEqual(MORE_GROUPS.flat().sort(), [...OVERFLOW_ORDER].sort());
    for (const gone of ["display", "chartType", "layout", "options"]) {
        assert.equal(Object.hasOwn(TOOLBAR_ROOM, gone), false, `${gone} takes no room`);
    }
    const present = ["startOver", "views"];
    // More is always in the toolbar: its room counts with every button shown too
    const all = TOOLBAR_ROOM.undo + TOOLBAR_ROOM.redo + TOOLBAR_ROOM.export + TOOLBAR_ROOM.more + present.reduce((n, id) => n + TOOLBAR_ROOM[id], 0);
    assert.deepEqual(overflowHidden(all, false, present), [], "room for every button");
    assert.deepEqual(overflowHidden(all - 0.1, false, present), ["startOver"], "a little less: Start over goes first");
    assert.deepEqual(overflowHidden(0, false, present), present, "no room: all of them");
    // a narrow report has the Fields button too: what goes makes room for it
    const narrowHidden = overflowHidden(all, true, present);
    const freed = narrowHidden.reduce((n, id) => n + TOOLBAR_ROOM[id], 0);
    assert.ok(freed >= TOOLBAR_ROOM.fields, "the Fields button fits");
    assert.ok(freed - Math.min(...narrowHidden.map((id) => TOOLBAR_ROOM[id])) < TOOLBAR_ROOM.fields, "no button more than needed");
    // a Data button's place costs nothing while there is none: the same as without it in the order
    for (let w = 20; w <= all + 1; w += 0.5) {
        assert.deepEqual(overflowHidden(w, false, present, { ...TOOLBAR_ROOM, data: 50 }), overflowHidden(w, false, present));
    }
    // ... and with one, it goes before Start over and Views
    assert.deepEqual(overflowHidden(all + 0.4, false, [...present, "data"], { ...TOOLBAR_ROOM, data: 0.5 }), ["data"]);
    assert.deepEqual(overflowHidden(0, false, [...present, "data"], { ...TOOLBAR_ROOM, data: 3 }), ["data", "startOver", "views"]);
});

test("toolbar: a button the room left holds stays, even when one before it in the order had to go", () => {
    const present = ["data", "startOver", "views"];
    // fixed parts 100 (More among them); Data is wide: once it has gone, the rest fits
    const room = { undo: 18, redo: 18, export: 59, data: 30, startOver: 5, views: 10, more: 5 };
    const fixed = 100;
    assert.deepEqual(overflowHidden(fixed + 20, false, present, room), ["data"]);
    // a little less: the order takes Start over too (110 fits in 112); neither comes back (115 and 140 do not fit)
    assert.deepEqual(overflowHidden(fixed + 12, false, present, room), ["data", "startOver"]);
    // every button is in the toolbar or in More, never both, and the result is in the order
    for (let w = 0; w <= fixed + 60; w += 1) {
        const hidden = overflowHidden(w, false, present, room);
        assert.deepEqual(hidden, present.filter((id) => hidden.includes(id)));
        const shown = present.filter((id) => !hidden.includes(id));
        const need = fixed + shown.reduce((n, id) => n + room[id], 0);
        assert.ok(need <= w || shown.length === 0, `${w}: the buttons shown fit`);
        // nothing in More would fit in the room left
        for (const id of hidden) {
            assert.ok(need + room[id] > w, `${w}: ${id} would fit`);
        }
    }
});

test("toolbar room: the texts of the report's language, plus what a button has around it", () => {
    const chrome = { text: 30, menu: 40, sep: 9, gap: 6 };
    // one px per character
    const en = toolbarRoom(toolbarTexts(LABELS.en), (t) => t.length, chrome);
    const de = toolbarRoom(toolbarTexts(LABELS.de), (t) => t.length, chrome);
    assert.equal(en.undo, 30 + "Undo".length + 6);
    assert.equal(de.undo, 30 + "Rückgängig".length + 6);
    assert.equal(en.startOver, 40 + "Start over".length + 6);
    assert.equal(de.startOver, 40 + "Neu beginnen".length + 6);
    assert.equal(en.more, 40 + "More".length + 6);
    // Table | Chart and the chart type are on the result's tabs, not in the toolbar
    assert.deepEqual([en.display, en.chartType, en.layout, en.options], [undefined, undefined, undefined, undefined]);
    // a host's own texts are measured as they are
    assert.equal(toolbarRoom(toolbarTexts({ ...LABELS.en, views: "Saved reports" }), (t) => t.length, chrome).views, 40 + "Saved reports".length + 6);
});

test("toolbar: the help's button shows its ? alone before any button moves into More (#919)", () => {
    const present = ["data", "startOver", "views"];
    const room = { undo: 18, redo: 18, export: 59, data: 30, startOver: 5, views: 10, more: 5, help: 25, helpShort: 8, fields: 12 };
    const fixed = 100;
    const all = fixed + 45;
    // room for everything: the help keeps its text, nothing moves; without the help nothing of it counts
    assert.deepEqual(toolbarFit(all + 25, false, present, room, true), { hidden: [], short: false, bare: false });
    assert.deepEqual(toolbarFit(all, false, present, room, false), { hidden: [], short: false, bare: false });
    // a little less: the "?" alone, and nothing moves
    assert.deepEqual(toolbarFit(all + 24, false, present, room, true), { hidden: [], short: true, bare: false });
    assert.deepEqual(toolbarFit(all + 8, false, present, room, true), { hidden: [], short: true, bare: false });
    // less than that: the buttons go in their order, beside the "?"
    assert.deepEqual(toolbarFit(all + 7, false, present, room, true), { hidden: ["data"], short: true, bare: false });
    // a narrow report has the Fields button too
    assert.equal(toolbarFit(all + 25, true, present, room, true).short, true);
    // for every width: the "?" alone only while the help's text does not fit beside every button, and
    // a button gone only where it does not fit beside the "?"
    for (let w = 0; w <= all + 40; w += 1) {
        const { hidden, short } = toolbarFit(w, false, present, room, true);
        const shown = present.filter((id) => !hidden.includes(id));
        const need = (help, ids) => fixed + help + ids.reduce((n, id) => n + room[id], 0);
        assert.equal(short, need(room.help, present) > w, `${w}: short`);
        assert.ok(need(short ? room.helpShort : room.help, shown) <= w || shown.length === 0, `${w}: what shows fits`);
        if (hidden.length) assert.equal(short, true, `${w}: a button moved before the help went short`);
        for (const id of hidden) assert.ok(need(room.helpShort, shown) + room[id] > w, `${w}: ${id} would fit beside the "?"`);
    }
    // the estimate and the measured room both know the "?" alone: as drawn, else a button with its
    // icon alone, at least a button's least width (a finger's on a touch screen)
    assert.ok(TOOLBAR_ROOM.helpShort < TOOLBAR_ROOM.help);
    const chrome = { text: 30, menu: 40, gap: 6, icon: 25 };
    const measured = toolbarRoom(toolbarTexts(LABELS.de), (t) => t.length, chrome);
    assert.deepEqual([measured.help, measured.helpShort], [30 + "Wie geht …?".length + 6, 31]);
    assert.equal(toolbarRoom(toolbarTexts(LABELS.de), (t) => t.length, { ...chrome, least: 44 }).helpShort, 50);
    assert.equal(toolbarRoom(toolbarTexts(LABELS.de), (t) => t.length, { ...chrome, alone: 20 }).helpShort, 26);
});

test("toolbar: Undo and Redo show their icons alone last, where every button is in More and that is enough for one line (#1429)", () => {
    const present = ["data", "startOver", "views"];
    const room = { undo: 18, redo: 18, export: 59, data: 30, startOver: 5, views: 10, more: 5, help: 25, helpShort: 8, fields: 12, undoBare: 6, redoBare: 6 };
    // Undo, Redo, Export, More and the "?": 108 with Undo's and Redo's texts, 84 without
    const [rest, bareRest] = [108, 84];
    assert.deepEqual(toolbarFit(rest, false, present, room, true), { hidden: present, short: true, bare: false });
    assert.deepEqual(toolbarFit(rest - 1, false, present, room, true), { hidden: present, short: true, bare: true });
    assert.deepEqual(toolbarFit(bareRest, false, present, room, true), { hidden: present, short: true, bare: true });
    // too narrow even so: two lines, with their texts
    assert.deepEqual(toolbarFit(bareRest - 1, false, present, room, true), { hidden: present, short: true, bare: false });
    assert.equal(toolbarFit(rest + 11, true, present, room, true).bare, true, "a narrow report: the Fields button too");
    // without the help's button: the same, with nothing of it
    assert.deepEqual(toolbarFit(rest - 8, false, present, room, false), { hidden: present, short: false, bare: false });
    assert.equal(toolbarFit(rest - 9, false, present, room, false).bare, true);
    // for every width: bare only after every button moved and the help went short, only where the
    // texts do not fit beside them, and only where bare is enough
    for (let w = 0; w <= rest + 60; w += 1) {
        const { hidden, short, bare } = toolbarFit(w, false, present, room, true);
        if (bare) {
            assert.deepEqual(hidden, present, `${w}: every button in More first`);
            assert.equal(short, true, `${w}: the "?" first`);
        }
        assert.equal(bare, rest > w && w >= bareRest, `${w}: bare`);
    }
    // the measured room: Undo with its icon alone as drawn, else an icon button at its least width
    const chrome = { text: 30, menu: 40, gap: 6, icon: 25 };
    assert.equal(toolbarRoom(toolbarTexts(LABELS.en), (t) => t.length, chrome).undoBare, 31);
    assert.equal(toolbarRoom(toolbarTexts(LABELS.en), (t) => t.length, { ...chrome, least: 44 }).redoBare, 50);
    assert.equal(toolbarRoom(toolbarTexts(LABELS.en), (t) => t.length, { ...chrome, bare: 29 }).undoBare, 35);
});
