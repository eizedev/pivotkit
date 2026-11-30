// The shadow root's stylesheet split at build time (src/css-split.js): which rules wait for the menus.
import { test } from "node:test";
import assert from "node:assert/strict";
import { classesIn, joinStyles, splitStyles, topRules } from "../src/css-split.js";

test("the top-level rules: blocks, at-rules with their blocks, statements; braces in strings and comments do not count", () => {
    const css = '@charset "utf-8";.a{content:"}"}@media (width>1px){.b{color:red}.c{color:blue}}/* { */.d{}';
    assert.deepEqual(topRules(css), ['@charset "utf-8";', '.a{content:"}"}', "@media (width>1px){.b{color:red}.c{color:blue}}", "/* { */.d{}"]);
    assert.throws(() => topRules(".a{"), /braces/);
});

test("the classes code writes: whole names and the prefixes of names built from parts, not the bare pk-", () => {
    const { names, prefixes } = classesIn('className="pk-chip pk-over" x={`pk-zone-${z}`} y={`pk-${kind}`} z={" pk-flash"}');
    assert.deepEqual([...names].sort(), ["pk-chip", "pk-flash", "pk-over", "pk-zone-"]);
    assert.deepEqual(prefixes, ["pk-zone-"]);
});

test("a rule waits for the menus only when each selector names a class only the menus write", () => {
    const first = 'className="pk-table pk-option" c={`pk-type-${t}`}';
    const menus = 'className="pk-level pk-option pk-type-date-extra" t={`pk-topic${open ? " pk-open" : ""}`}';
    const css = [
        ".pk-table{a:1}",
        ".pk-level{a:2}", // menus only
        ".pk-level .pk-option{a:3}", // the option inside a level: menus only
        ".pk-option{a:4}", // both write it: first
        ".pk-level,.pk-table{a:5}", // one selector of the first load: first
        ".pk-type-date-extra{a:6}", // a name the first load builds from parts: first
        ".pk-unknown{a:7}", // nobody writes it: first
        "@media (hover:none){.pk-level{a:8}}", // an at-rule: first
        ".pk-topic{a:9}"
    ].join("");
    const { first: runs, slots, groups } = splitStyles(css, first, { menus: { code: menus } });
    assert.deepEqual(runs, [".pk-table{a:1}", ".pk-option{a:4}.pk-level,.pk-table{a:5}.pk-type-date-extra{a:6}.pk-unknown{a:7}@media (hover:none){.pk-level{a:8}}", ""]);
    assert.deepEqual(slots, ["menus", "menus"]);
    assert.deepEqual(groups.menus, [".pk-level{a:2}.pk-level .pk-option{a:3}", ".pk-topic{a:9}"]);
    // the runs in their order are the stylesheet again; without the menus' the first load's alone
    assert.equal(joinStyles(runs, slots, groups), css);
    assert.equal(joinStyles(runs, slots, {}), runs.join(""));
});

test("several groups: each takes the rules only it writes, in their places; one that loads after another leaves their shared classes to it", () => {
    const first = 'className="pk-table"';
    const menus = 'className="pk-level pk-level-head"';
    const server = 'className="pk-server-mark pk-spin"';
    // the help loads after the menus and writes some of their classes
    const help = 'className="pk-guide-card pk-level-head pk-spin"';
    const css = [
        ".pk-table{a:1}",
        ".pk-level-head{a:2}", // the menus' and the help's: the menus', which are there whenever the help is
        ".pk-server-mark{a:3}", // the server's
        ".pk-guide-card{a:4}", // the help's
        ".pk-spin{a:5}", // the server's and the help's: neither loads after the other, so first
        ".pk-level{a:6}" // the menus'
    ].join("");
    const out = splitStyles(css, first, { menus: { code: menus }, server: { code: server }, help: { code: help, after: "menus" } });
    assert.deepEqual(out.first, [".pk-table{a:1}", "", "", ".pk-spin{a:5}", ""]);
    assert.deepEqual(out.slots, ["menus", "server", "help", "menus"]);
    assert.deepEqual(out.groups, { menus: [".pk-level-head{a:2}", ".pk-level{a:6}"], server: [".pk-server-mark{a:3}"], help: [".pk-guide-card{a:4}"] });
    assert.equal(joinStyles(out.first, out.slots, out.groups), css);
    // a group not here yet leaves its places empty; the others are in theirs
    assert.equal(joinStyles(out.first, out.slots, { server: out.groups.server }), ".pk-table{a:1}.pk-server-mark{a:3}.pk-spin{a:5}");
    // without `after`, the menus and the help both write .pk-level-head: it stays first
    const plain = splitStyles(css, first, { menus: { code: menus }, server: { code: server }, help: { code: help } });
    assert.ok(joinStyles(plain.first, plain.slots, {}).includes(".pk-level-head{a:2}"));
});
