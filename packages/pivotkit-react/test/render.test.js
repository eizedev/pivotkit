// The built package renders without a browser: a server render of <PivotReport> must not touch
// window or document, and its markup must hold the zones, the fields and the computed table.
import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToString } from "react-dom/server";
import { PivotReport } from "pivotkit-react";
import { LABELS } from "pivotkit-react/labels";
import { NOTICE_IDS, TIP_IDS } from "../src/tip-state.js";

const rows = [
    { Region: "North", Product: "A", Units: 3 },
    { Region: "South", Product: "B", Units: 7 },
    { Region: "North", Product: "B", Units: 2 }
];

function render(props) {
    const errors = [];
    const original = console.error;
    console.error = (...args) => errors.push(args.join(" "));
    try {
        return { html: renderToString(React.createElement(PivotReport, props)), errors };
    } finally {
        console.error = original;
    }
}

test("the package exports the component and the tip ids, and the labels from pivotkit-react/labels with every text", async () => {
    const mod = await import("pivotkit-react");
    assert.deepEqual(Object.keys(mod).sort(), ["NOTICE_IDS", "PivotReport", "TIP_IDS"]);
    // the ids of the tips' table, for a host that checks a `tips` list (#720)
    assert.deepEqual([mod.TIP_IDS, mod.NOTICE_IDS], [TIP_IDS, NOTICE_IDS]);
    // the report's languages; a new one is added here too (AGENTS.md, "Adding a language")
    assert.deepEqual(Object.keys(LABELS), ["en", "de"]);
    // the first load's texts and the menus' (loaded with the menus) in one object
    assert.deepEqual([LABELS.en.zones.rows, LABELS.en.cancel, LABELS.de.showAsNames.runningTotal], ["Rows", "Cancel", "Laufende Summe"]);
});

test("a report renders its zones, fields and table, with no React warning", () => {
    const { html, errors } = render({ data: rows, view: { rows: ["Region"], cols: ["Product"], values: [{ field: "Units", agg: "sum" }] }, theme: "dark" });
    assert.deepEqual(errors, []);
    assert.match(html, /data-pk-theme="dark"/);
    for (const zone of ["Rows", "Columns", "Values", "Filters"]) {
        assert.match(html, new RegExp(`aria-label="${zone}"`));
    }
    assert.match(html, /data-field="Units"/);
    assert.match(html, /Sum of Units/);
    // North: A 3, B 2, total 5; grand total 12
    assert.match(html, /<td[^>]*>5<\/td>/);
    assert.match(html, /<td[^>]*>12<\/td>/);
});

test("German labels and locale, and the empty state with its three steps", () => {
    const { html, errors } = render({ data: rows, locale: "de-DE" });
    assert.deepEqual(errors, []);
    assert.match(html, /Den Bericht in drei Schritten bauen/);
    assert.equal(html.match(/class="pk-step-n"/g).length, 3);
    assert.match(html, /aria-label="Zeilen"/);
});

test("a view that makes too many cells shows the limit message instead of throwing", () => {
    const many = Array.from({ length: 50 }, (_, i) => ({ A: `a${i}`, B: `b${i}`, V: i }));
    const { html } = render({ data: many, view: { rows: ["A"], cols: ["B"], values: [{ field: "V", agg: "sum" }] }, limits: { cells: 100 } });
    assert.match(html, /role="alert"/);
    assert.match(html, /more than the limit of 100/);
});

test("ECharts is a file of its own with named imports, loaded on the first chart only", async () => {
    const { readFile } = await import("node:fs/promises");
    const index = await readFile(new URL("../dist/index.js", import.meta.url), "utf8");
    const parts = await readFile(new URL("../dist/echarts.js", import.meta.url), "utf8");
    // no static import of echarts in the entry: a report without a chart does not load it
    assert.doesNotMatch(index, /^import[^;]*from\s*"echarts/m);
    assert.match(index, /import\("\.\/echarts\.js"\)/);
    // a namespace import (import("echarts/charts"), import * as) would keep every chart type in a bundle
    assert.doesNotMatch(parts, /import\s*\*|import\("echarts/);
    assert.match(parts, /import \{[^}]*\bBarChart\b[^}]*\} from "echarts\/charts"/);
    const mod = await import("../dist/echarts.js");
    assert.equal(typeof mod.init, "function");
});

test("the report is a named region, never a main landmark inside the host's page", () => {
    const { html } = render({ data: rows, view: { rows: ["Region"] } });
    assert.doesNotMatch(html, /<main[\s>]/);
    assert.match(html, /class="pk-root"[^>]*role="region"[^>]*aria-label="Pivot report"|role="region"[^>]*aria-label="Pivot report"[^>]*class="pk-root"/);
    const de = render({ data: rows, view: { rows: ["Region"] }, locale: "de-DE" }).html;
    assert.match(de, /aria-label="Pivot-Bericht"/);
});

test("a report takes its own region name; yes/no fields read Yes and No", () => {
    const { html } = render({ data: [{ Done: true, N: 1 }, { Done: false, N: 2 }], view: { rows: ["Done"], values: [{ field: "N", agg: "sum" }] }, label: "Tickets per team" });
    assert.match(html, /role="region"[^>]*aria-label="Tickets per team"/);
    assert.match(html, />Yes</);
    assert.match(html, />No</);
    const de = render({ data: [{ Done: true, N: 1 }], view: { rows: ["Done"], values: [{ field: "N", agg: "sum" }] }, locale: "de-DE" }).html;
    assert.match(de, />Ja</);
});

test("the built package names its own version as the generator of the view files it writes", async () => {
    const { readFile } = await import("node:fs/promises");
    // the view files are written by the Views menu (share-actions.js), which loads with the menus:
    // dist/menus.js and the chunks it imports (the help, which loads after the menus, shares them)
    const read = async (/** @type {URL} */ url, seen = new Set()) => {
        if (seen.has(url.href)) {
            return "";
        }
        seen.add(url.href);
        const code = await readFile(url, "utf8");
        const parts = await Promise.all([...code.matchAll(/from\s*"(\.[^"]+)"/g)].map((m) => read(new URL(m[1], url), seen)));
        return code + parts.join("");
    };
    const menus = await read(new URL("../dist/menus.js", import.meta.url));
    const pkg = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
    assert.ok(menus.includes(JSON.stringify(pkg.version)), "the version of package.json");
    assert.ok(!menus.includes("__PIVOTKIT_REACT_VERSION__"), "build.js replaced the placeholder");
});

test("a server render offers Enlarge but no Full screen (known in the browser only), and hydration can match", () => {
    const html = renderToString(React.createElement(PivotReport, { data: [{ Region: "North", Units: 3 }], defaultView: { rows: ["Region"], values: [{ field: "Units", agg: "sum" }] } }));
    assert.match(html, /data-testid="enlarge"/);
    assert.doesNotMatch(html, /data-testid="full-screen"/);
});

test("multiple footer ranges visibly name their host-labelled date sources", () => {
    const {html, errors} = render({
        data: [{Order:"2024-01-01",Ship:"2024-02-01",Units:1}],
        view: {rows:["Order"],filters:[{field:"Ship",type:"compare",op:">=",value:"2024-01-01"}],values:[{field:"Units",agg:"sum"}]},
        fieldDefaults: {Order:{label:"Order Date"},Ship:{label:"Ship Date"}}
    });
    assert.deepEqual(errors,[]);
    assert.match(html,/Order Date: /);
    assert.match(html,/Ship Date: /);
});

test("invalid locale with date fields renders the controlled error instead of throwing", () => {
    const {html} = render({data:[{Date:"2024-01-01",Amount:1}], locale:"invalid_locale", defaultView:{rows:["Date"],values:[{field:"Amount",agg:"sum"}]}});
    assert.match(html, /role="alert"/);
});

test("layout limit failures retain computed date field metadata", () => {
    const {html} = render({data:[{Date:"2024-01-01",Amount:1}], limits:{work:1}, defaultView:{rows:["Date"],values:[{field:"Amount",agg:"sum"}]}});
    assert.match(html, /role="alert"/);
    assert.match(html, /data-testid="field-info"/);
});

// A bundler (esbuild, Vite, webpack) drops an import of a file that package.json's "sideEffects"
// leaves out, and esbuild warns. dist/ imports some chunks only to keep its modules' order
// ("import './x.js'"): each of them must be listed.
test("every file dist/ imports for its effects is listed in sideEffects", async () => {
    const { readFile, readdir } = await import("node:fs/promises");
    const dist = new URL("../dist/", import.meta.url);
    const pkg = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
    const listed = pkg.sideEffects.map((pattern) => new RegExp(`^${pattern.replace(/[.]/g, "\\.").replace(/\*/g, "[^/]*")}$`));
    const files = (await readdir(dist, { recursive: true })).filter((f) => f.endsWith(".js"));
    const bare = [];
    for (const file of files) {
        const code = await readFile(new URL(file, dist), "utf8");
        for (const m of code.matchAll(/^import\s*"(\.{1,2}\/[^"]+)"/gm)) {
            bare.push(`./dist/${new URL(m[1], new URL(file, "file:///x/")).pathname.slice(3)}`);
        }
    }
    assert.ok(bare.length > 0, "dist/ imports no file for its effects: the check would prove nothing");
    for (const file of bare) {
        assert.ok(listed.some((re) => re.test(file)), `${file} is imported for its effects but not listed in sideEffects`);
    }
});

test("German texts and the tips' table are part of the package's first render: dist/index.js imports dist/deferred.js, which has them", async () => {
    const { readFile } = await import("node:fs/promises");
    const index = await readFile(new URL("../dist/index.js", import.meta.url), "utf8");
    // a file of its own next to index.js, so pivotkit-element can bundle deferred-late.js in its place
    assert.match(index, /^import \{[^}]*\bDEFERRED\b[^}]*\} from "\.\/deferred\.js";/m);
    const { DEFERRED } = await import("../dist/deferred.js");
    assert.equal(DEFERRED.loadTips, null);
    assert.deepEqual(Object.keys(DEFERRED.loadLabels), []);
    const late = await import("../dist/deferred-late.js");
    assert.equal(late.DEFERRED.tips, null);
    assert.deepEqual(Object.keys(late.DEFERRED.loadLabels), ["de"]);
});

test("Undo and Redo name their keys for assistive technology as ARIA does, in every language", () => {
    // the shown key is the language's Ctrl key or ⌘; ARIA's name is Control or Meta
    const own = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    const cases = [["Win32", "en-US", "Ctrl\\+", "Control"], ["Win32", "de-DE", "Strg\\+", "Control"], ["MacIntel", "de-DE", "⌘", "Meta"]];
    try {
        for (const [platform, locale, shown, aria] of cases) {
            Object.defineProperty(globalThis, "navigator", { value: { platform, userAgent: "" }, configurable: true });
            const { html } = render({ data: rows, view: { rows: ["Region"] }, locale });
            assert.match(html, new RegExp(`title="[^"]*\\(${shown}Z\\)" aria-keyshortcuts="${aria}\\+Z"`), `${platform} ${locale}`);
            assert.match(html, new RegExp(`aria-keyshortcuts="${aria}\\+Shift\\+Z"`), `${platform} ${locale}`);
        }
    } finally {
        if (own) Object.defineProperty(globalThis, "navigator", own);
        else delete globalThis.navigator;
    }
});

test("loadingIndicator: the host's element or nothing in the skeleton's place, beside the same status message", () => {
    const status = /<span class="pk-sr" role="status">Loading the report…<\/span>/;
    const own = render({ data: rows, loading: true, loadingIndicator: React.createElement("p", { className: "host-spinner" }, "Please wait") });
    assert.deepEqual(own.errors, []);
    assert.match(own.html, /<div class="pk-skeleton pk-skeleton-full pk-skeleton-own" data-testid="skeleton">/);
    assert.match(own.html, status);
    assert.match(own.html, /<p class="host-spinner">Please wait<\/p>/);
    assert.doesNotMatch(own.html, /pk-skel-/);
    for (const off of [null, false]) {
        const { html } = render({ data: rows, loading: true, loadingIndicator: off });
        assert.match(html, status);
        assert.doesNotMatch(html, /pk-skel-/);
    }
    // unset: the skeleton's shapes in the status region, as before
    const shapes = render({ data: rows, loading: true });
    assert.match(shapes.html, /<div class="pk-skeleton pk-skeleton-full" role="status" data-testid="skeleton"><span class="pk-sr">Loading the report…<\/span>/);
    assert.match(shapes.html, /pk-skel-table/);
});
