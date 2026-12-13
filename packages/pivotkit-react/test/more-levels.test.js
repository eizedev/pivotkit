// More on a narrow toolbar holds a row for each button that moved (#1414). Rendered on the server from
// the built menus: More opened at a row (`start`) shows that button's menu as its level, and a button
// whose menu is itself in levels (`nested`, Views) shows one head, More's, not a second one of its own.
import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToString } from "react-dom/server";
import { LABELS } from "pivotkit-react/labels";

const { MorePanel, ViewsPanel } = await import("../dist/menus.js");
const labels = LABELS.en;
const tips = { on: true, onOn() {}, onReset() {} };
const reset = { id: "reset", text: labels.resetView, testId: "reset", run() {} };

/** More's markup with Start over and Views moved into it, opened at `start`. */
function more(start) {
    const views = (close) => React.createElement(ViewsPanel, { templates: [], labels, onLoad() {}, actions: { loaded: null, empty: false }, close });
    const moved = [
        { id: "startOver", title: labels.startOver, icon: "reset", testId: "more-start-over", kind: "menu", choices: [reset], rule: true },
        { id: "views", title: labels.views, icon: "bookmark", testId: "more-views", kind: "nested", panel: views }
    ];
    // a server render warns about each layout effect; those are the browser's, not this test's
    const original = console.error;
    console.error = () => {};
    try {
        return renderToString(React.createElement(MorePanel, { labels, tips, mod: "Ctrl", close() {}, moved, start }));
    } finally {
        console.error = original;
    }
}

const count = (html, re) => (html.match(re) ?? []).length;
const title = (html) => html.match(/data-testid="level-title"[^>]*>([^<]*)</)?.[1];

test("More opens at a row: Start over's menu as More's level, under More's head", () => {
    const html = more("startOver");
    assert.equal(count(html, /class="pk-level-head/g), 1);
    assert.equal(title(html), "More › Start over");
    assert.match(html, /data-testid="reset"/);
    // the first level's rows are not there
    assert.doesNotMatch(html, /data-testid="more-views"/);
});

test("More opens at a nested menu: Views' first level under More's one head, titled More › Views", () => {
    const html = more("views");
    assert.equal(count(html, /class="pk-level-head/g), 1);
    assert.equal(title(html), "More › Views");
    assert.match(html, /aria-label="Back to the menu of More"/);
    assert.doesNotMatch(html, /data-testid="more-start-over"/);
});

test("More without a start, or one that did not move, shows its first level with the rows", () => {
    for (const start of [null, "data"]) {
        const html = more(start);
        assert.equal(count(html, /class="pk-level-head/g), 0);
        assert.match(html, /data-testid="more-start-over"/);
        assert.match(html, /data-testid="more-views"[^>]*aria-haspopup="menu"|aria-haspopup="menu"[^>]*data-testid="more-views"/);
    }
});
