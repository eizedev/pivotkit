// Sharing a view without a DOM: the link in the fragment, the tab's stored view, a view loaded from
// JSON (what was left out is unused.test.js), and the host's chartOptions.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { encode, linkFragment, linkParam, toViewFile, viewFileText, withLinkFragment } from "pivotkit-core";
import { decodeViewLink, encodeViewLink } from "pivotkit-core/link";
import { CHART_OPTIONS_CAPS, CSS_KEYS, cleanChartOptions, mergeChartOptions } from "../src/chart-options.js";
import { LABELS } from "../src/labels.js";
import { readLink } from "../src/link-open.js";
import { shareActions } from "../src/share-actions.js";
// the German first-load texts: pivotkit-react adds them as it loads (deferred.js)
import "../src/deferred.js";
import { VIEW_TEXT_MAX, loadCheck, readStoredView, shareBase, viewFromObject, viewStorageName, writeStoredView } from "../src/share.js";

const data = encode([
    { Region: "North", Product: "A", Units: 3 },
    { Region: "South", Product: "B", Units: 7 }
]);

test("the link's place in the fragment: pivot, or pivot-<storageKey>; other entries stay", () => {
    assert.equal(linkParam(undefined), "pivot");
    assert.equal(linkParam("sales"), "pivot-sales");
    const text = encodeViewLink({ rows: ["Region"] });
    const url = withLinkFragment("https://example.com/report?x=1", undefined, text);
    assert.equal(url, `https://example.com/report?x=1#pivot=${text}`);
    const two = withLinkFragment(url, "ops", "1.abc");
    assert.equal(linkFragment(new URL(two).hash, undefined), text);
    assert.equal(linkFragment(new URL(two).hash, "ops"), "1.abc");
    // the rest of the fragment stays byte for byte: an anchor, a hash route with its own query
    assert.equal(withLinkFragment("https://example.com/#top", undefined, "1.x"), "https://example.com/#top&pivot=1.x");
    const routed = withLinkFragment("https://h/app#/reports/a?tab=2", undefined, "1.abc");
    assert.equal(routed, "https://h/app#/reports/a?tab=2&pivot=1.abc");
    assert.equal(withLinkFragment(routed, undefined, "1.def"), "https://h/app#/reports/a?tab=2&pivot=1.def");
    assert.equal(withLinkFragment(routed, undefined, null), "https://h/app#/reports/a?tab=2");
    assert.equal(linkFragment(new URL(routed).hash, undefined), "1.abc");
    assert.equal(withLinkFragment("https://h/#x=%2F&pivot=1.a&y=a+b", undefined, "1.b"), "https://h/#x=%2F&y=a+b&pivot=1.b");
    // null removes the entry
    assert.equal(withLinkFragment(two, undefined, null), "https://example.com/report?x=1#pivot-ops=1.abc");
    assert.equal(withLinkFragment("https://example.com/#pivot=1.x", undefined, null), "https://example.com/");
    assert.equal(linkFragment("", undefined), null);
    assert.equal(linkFragment("#top", undefined), null);
    // the text survives the fragment unchanged
    assert.deepEqual(decodeViewLink(linkFragment(new URL(url).hash, undefined)).view, { rows: ["Region"] });
});

test("the link's address: the page's own for true, the host's base URL, none when off", () => {
    assert.equal(shareBase(true, "https://example.com/a#pivot=1.x"), "https://example.com/a#pivot=1.x");
    // the page's query (tokens, ids) is not shared unless the host gives its URL
    assert.equal(shareBase(true, "https://example.com/a?token=secret#/r"), "https://example.com/a#/r");
    assert.equal(shareBase("https://example.com/a?data=x", "https://other"), "https://example.com/a?data=x");
    assert.equal(shareBase(" https://example.com/r ", "https://other"), "https://example.com/r");
    for (const off of [undefined, false, "", "  ", 1, {}]) {
        assert.equal(shareBase(off, "https://example.com"), null);
    }
});

test("the tab's view: stored per storageKey, read back as a normalized view, quietly nothing when storage is blocked", () => {
    const map = new Map();
    const storage = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
    writeStoredView("sales", storage, { rows: ["region"] });
    assert.equal(map.get(viewStorageName("sales")), JSON.stringify({ rows: ["region"] }));
    assert.deepEqual(readStoredView("sales", storage, data)?.rows, ["Region"]);
    assert.equal(readStoredView("ops", storage, data), null);
    assert.equal(viewStorageName(undefined), "pivotkit:view:");
    const blocked = { getItem: () => { throw new Error("SecurityError"); }, setItem: () => { throw new Error("QuotaExceeded"); } };
    assert.equal(readStoredView("sales", blocked, data), null);
    assert.doesNotThrow(() => writeStoredView("sales", blocked, {}));
    assert.equal(readStoredView("sales", null, data), null);
});

test("the tab's view: a stored text that is no view, or longer than a view file, is not read (storage is outside input)", () => {
    const view = JSON.stringify({ rows: ["Region"] });
    const map = new Map([
        [viewStorageName("fits"), view + " ".repeat(VIEW_TEXT_MAX - view.length)],
        [viewStorageName("big"), view + " ".repeat(VIEW_TEXT_MAX)],
        [viewStorageName("hand"), "{ rows: Region"]
    ]);
    const storage = { getItem: (k) => map.get(k) ?? null };
    assert.deepEqual(readStoredView("fits", storage, data)?.rows, ["Region"]);
    assert.equal(readStoredView("big", storage, data), null);
    assert.equal(readStoredView("hand", storage, data), null);
});

test("a loaded view is normalized against the data; a template file gives its view", () => {
    const ok = viewFromObject(JSON.stringify({ rows: ["region"], values: [{ field: "Units", agg: "sum" }] }), data);
    assert.deepEqual([ok.failed, ok.view.rows, ok.issues], [null, ["Region"], []]);
    const template = viewFromObject(JSON.stringify({ name: "Mine", view: { cols: ["Product"] } }), data);
    assert.deepEqual(template.view.cols, ["Product"]);
    const partly = viewFromObject({ rows: ["Region", "Country"], cols: ["City"], chart: { legend: "left" } }, data);
    assert.deepEqual(partly.view.rows, ["Region"]);
    assert.deepEqual(partly.issues.map((i) => i.code), ["unknownField", "unknownField", "unknownSetting"]);
    // the view as given stays with it: the plain words of what was left out name its parts
    assert.deepEqual(partly.file?.view, { rows: ["Region", "Country"], cols: ["City"], chart: { legend: "left" } });
    // a compare value beyond what a Date holds loads with an issue, never a throw
    const dated = encode([{ When: new Date("2026-01-05T00:00:00Z") }]);
    const beyond = viewFromObject(JSON.stringify({ filters: [{ field: "When", type: "compare", op: ">", value: 1e300 }] }), dated);
    assert.deepEqual([beyond.failed, beyond.view.filters, beyond.issues.map((i) => i.code)], [null, [], ["filterCompareValue"]]);
    assert.deepEqual(viewFromObject("", data).failed, "empty");
    assert.deepEqual(viewFromObject("not json", data).failed, "notJson");
    assert.deepEqual(viewFromObject("[1]", data).failed, "notView");
    assert.deepEqual(viewFromObject(JSON.stringify({ version: 99, rows: ["Region"] }), data).failed, "newer");
    assert.deepEqual(viewFromObject("x".repeat(1_000_001), data).failed, "tooLarge");
});

test("a view file loads with its envelope; a newer format asks to update the application", () => {
    const view = { rows: ["Region"], values: [{ field: "Units", agg: "sum" }] };
    const text = viewFileText(toViewFile(view, { name: "Units", source: { id: "sales" }, data }));
    const loaded = viewFromObject(text, data, { sourceId: "sales" });
    assert.equal(loaded.failed, null);
    assert.deepEqual(loaded.view?.rows, ["Region"]);
    assert.equal(loaded.file?.name, "Units");
    assert.equal(loaded.file?.compatible?.ok, true);
    const newer = viewFromObject(JSON.stringify({ format: "pivotkit-view", formatVersion: 3, view }), data);
    assert.equal(newer.failed, "newer");
    assert.match(LABELS.en.viewFailed.newer, /Update the application to open it/);
    assert.match(LABELS.de.viewFailed.newer, /Zum Öffnen die Anwendung aktualisieren/);
});

test("a link as the report reads it: damaged, newer, for other data, for this data (readLink, #854)", () => {
    const report = { encoded: data, limits: undefined, labels: LABELS.en, sourceId: "sales", sources: [{ id: "weather", name: "Weather" }] };
    assert.deepEqual(readLink("not a link", report), { failed: "badLink" });
    assert.deepEqual(readLink("", report), { failed: "badLink" });
    assert.deepEqual(readLink(encodeViewLink({ format: "pivotkit-view", formatVersion: 3, view: { rows: ["Region"] } }), report), { failed: "newer" });
    // a link made for this data opens at once
    const own = readLink(encodeViewLink(toViewFile({ rows: ["Region"] }, { source: { id: "sales" }, data })), report);
    assert.equal(own.failed, null);
    assert.deepEqual(own.failed === null && own.loaded.view?.rows, ["Region"]);
    assert.equal(own.failed === null && own.check, null);
    // one made for other data asks first, and offers the host's source it was made for
    const other = encode([{ Region: "North", Country: "DE", Units: 3 }]);
    const file = toViewFile({ rows: ["Region", "Country"], values: [{ field: "Units", agg: "sum" }] }, { source: { id: "weather", name: "Weather" }, data: other });
    const asks = readLink(encodeViewLink(file), report);
    assert.equal(asks.failed, null);
    assert.deepEqual(asks.failed === null && asks.check, { lines: ["It was made for “Weather”.", "Fields this data does not have: “Country”."], switchTo: { id: "weather", name: "Weather" } });
});

test("a view for other data asks first: its source, the fields this data does not have, another type", () => {
    const view = { rows: ["Region", "Country"], values: [{ field: "Units", agg: "sum" }] };
    const other = encode([{ Region: "North", Country: "DE", Units: 3 }]);
    const file = toViewFile(view, { name: "By country", source: { id: "weather", name: "Weather <b>" }, data: other });
    // the same data: nothing to ask
    assert.equal(loadCheck(viewFromObject(file, other, { sourceId: "weather" }), LABELS.en), null);
    // another source, a field missing; the host can switch to it
    const loaded = viewFromObject(file, data, { sourceId: "sales" });
    const check = loadCheck(loaded, LABELS.en, [{ id: "weather", name: "Weather" }]);
    assert.deepEqual(check?.lines, ["It was made for “Weather”.", "Fields this data does not have: “Country”."]);
    assert.deepEqual(check?.switchTo, { id: "weather", name: "Weather" });
    // no such source with the host: the file's name for it, as text, and no switch
    const unknown = loadCheck(loaded, LABELS.en, []);
    assert.equal(unknown?.lines[0], "It was made for “Weather <b>”.");
    assert.equal(unknown?.switchTo, null);
    // a field of another type
    const typed = encode([{ Region: "North", Country: "DE", Units: "many" }]);
    assert.deepEqual(loadCheck(viewFromObject(file, typed, { sourceId: "weather" }), LABELS.en)?.lines, ["Fields of another type here: “Units”."]);
    // in German
    assert.equal(loadCheck(loaded, LABELS.de, [])?.lines[0], "Sie wurde für „Weather <b>“ gemacht.");
    // the fields in the language's quotation marks
    assert.equal(loadCheck(loaded, LABELS.de, [])?.lines[1], "Felder, die diese Daten nicht haben: „Country“.");
});

test("a loaded view cannot pollute prototypes", () => {
    const loaded = viewFromObject('{"rows":["Region"],"__proto__":{"polluted":true},"constructor":{"prototype":{"bad":1}}}', data);
    assert.deepEqual(loaded.view.rows, ["Region"]);
    assert.equal(/** @type {any} */ ({}).polluted, undefined);
    assert.equal(/** @type {any} */ ({}).bad, undefined);
});

test("chartOptions: plain JSON passes, functions and other values are left out and named", () => {
    const fine = { title: { textStyle: { fontSize: 20 } }, grid: { left: 40 }, series: { barMaxWidth: 24 }, color: ["#123456"], legend: { show: false, data: null } };
    assert.deepEqual(cleanChartOptions(fine), { options: fine, problems: [] });
    assert.deepEqual(cleanChartOptions(undefined), { options: null, problems: [] });
    assert.deepEqual(cleanChartOptions([1]).options, null);
    assert.deepEqual(cleanChartOptions(new Date(0)).options, null);
    const bad = cleanChartOptions({ tooltip: { formatter: () => "x" }, grid: { top: Infinity, left: 2 }, when: new Date(0), list: [1, () => 2], ["__proto__"]: { polluted: true }, s: Symbol("s") });
    assert.deepEqual(bad.options, { tooltip: {}, grid: { left: 2 }, list: [1, null] });
    assert.deepEqual(bad.problems.sort(), [
        "chartOptions.__proto__: not allowed",
        "chartOptions.grid.top: not a finite number",
        "chartOptions.list[1]: a function, not allowed",
        "chartOptions.s: a symbol, not allowed",
        "chartOptions.tooltip.formatter: a function, not allowed",
        "chartOptions.when: not plain JSON, not allowed"
    ]);
    assert.equal(/** @type {any} */ ({}).polluted, undefined);
    // JSON.parse keeps "__proto__" as an own key: it is dropped, not merged
    const parsed = cleanChartOptions(JSON.parse('{"__proto__":{"polluted":true},"grid":{"left":1}}'));
    assert.deepEqual([parsed.options, parsed.problems], [{ grid: { left: 1 } }, ["chartOptions.__proto__: not allowed"]]);
    let deep = {};
    const root = deep;
    for (let i = 0; i < CHART_OPTIONS_CAPS.depth + 2; i++) {
        deep.a = {};
        deep = deep.a;
    }
    assert.match(cleanChartOptions(root).problems[0], /nested deeper/);
    const wide = Object.fromEntries(Array.from({ length: CHART_OPTIONS_CAPS.entries + 5 }, (_, i) => [`k${i}`, i]));
    assert.equal(Object.keys(cleanChartOptions(wide).options).length, CHART_OPTIONS_CAPS.entries);
    // past the cap one problem says so, not one per object or list still to come
    const many = { a: wide, b: [1, 2], c: { d: 1 }, e: [{ f: 1 }] };
    assert.deepEqual(cleanChartOptions(many).problems, [`chartOptions.a: more than ${CHART_OPTIONS_CAPS.entries} entries in all`]);
});

test("chartOptions: a getter is not called, it is dropped and named", () => {
    let calls = 0;
    const title = Object.defineProperty({ text: "Sales" }, "subtext", { enumerable: true, get: () => (calls++, "from a getter") });
    const list = Object.defineProperty([1, 2], 1, { get: () => (calls++, 3) });
    const { options, problems } = cleanChartOptions({ title, series: [{ data: list }] });
    assert.equal(calls, 0);
    assert.deepEqual(options, { title: { text: "Sales" }, series: [{ data: [1, null] }] });
    assert.deepEqual(problems, ["chartOptions.title.subtext: a getter, not allowed", "chartOptions.series[0].data[1]: a getter, not allowed"]);
});

test("chartOptions merge: key by key, lists entry by entry, an object into every entry of a list", () => {
    const fmt = () => "";
    const base = { legend: { top: 0, textStyle: { color: "#111" } }, series: [{ type: "bar", data: [1] }, { type: "bar", data: [2] }], xAxis: { axisLabel: { formatter: fmt } } };
    const merged = mergeChartOptions(base, { legend: { textStyle: { fontSize: 16 } }, series: { barMaxWidth: 24 }, xAxis: { name: "Region" } });
    assert.deepEqual(merged.legend, { top: 0, textStyle: { color: "#111", fontSize: 16 } });
    assert.deepEqual(merged.series.map((s) => [s.type, s.data, s.barMaxWidth]), [["bar", [1], 24], ["bar", [2], 24]]);
    assert.equal(merged.xAxis.axisLabel.formatter, fmt, "the report's own formatters stay");
    assert.equal(merged.xAxis.name, "Region");
    const byIndex = mergeChartOptions(base, { series: [{ label: { show: true } }] });
    assert.deepEqual([byIndex.series[0].label, byIndex.series[1].label], [{ show: true }, undefined]);
    // the host wins over a view's setting: legend off from the host hides the legend a view placed
    assert.equal(mergeChartOptions({ legend: { bottom: 0 } }, { legend: { show: false } }).legend.show, false);
    // nothing is changed in place
    assert.equal(base.series[0].barMaxWidth, undefined);
    assert.deepEqual(mergeChartOptions(base, undefined), base);
});

test("chartOptions: markup, addresses and text templates are left out wherever they are", () => {
    const { options, problems } = cleanChartOptions({
        tooltip: { formatter: "<img src=x onerror=alert(1)>", extraCssText: "background:url(https://x)", className: "x", appendTo: "body", renderMode: "html", backgroundColor: "#fff" },
        title: { text: "Sales", link: "javascript:alert(1)", sublink: "https://x", target: "blank", subtarget: "self" },
        series: [{ label: { formatter: "{a|x}", rich: { a: { color: "#f00" } } }, symbol: "image://https://x/p.png", tooltip: { content: "<b>x</b>" } }],
        legend: { formatter: "{name}" },
        backgroundColor: { image: "https://x/p.png" },
        xAxis: { axisLabel: { formatter: 12 } }
    });
    assert.deepEqual(options, { tooltip: { backgroundColor: "#fff" }, title: { text: "Sales" }, series: [{ label: {}, tooltip: {} }], legend: {}, backgroundColor: {}, xAxis: { axisLabel: { formatter: 12 } } });
    assert.equal(problems.length, 15);
    assert.ok(problems.includes("chartOptions.tooltip.formatter: a text template (written as markup), not allowed"));
    assert.ok(problems.includes("chartOptions.series[0].symbol: an image address, not allowed"));
    assert.ok(problems.includes("chartOptions.title.link: markup, an address or the tooltip's element, not allowed"));
});

test("chartOptions: what ECharts writes into the tooltip's style and arrow is plain CSS", () => {
    const address = "#fff;background-image:url(https://example.com/x)";
    const markup = '"><img src=x onerror=alert(1)>';
    const strings = (/** @type {string} */ v) => [
        { tooltip: { backgroundColor: v } }, { tooltip: { borderWidth: v } }, { tooltip: { padding: [4, v] } }, { tooltip: { shadowColor: v } },
        { tooltip: { textStyle: { decoration: v } } }, { tooltip: { textStyle: { align: v } } }, { tooltip: { textStyle: { fontFamily: v } } },
        // a series' own tooltip, the fonts of the whole chart and the colours that become the tooltip's border
        { series: { tooltip: { textStyle: { textShadowColor: v } } } }, { textStyle: { fontFamily: v } }, { color: [v] }, { series: [{ itemStyle: { borderColor: v } }] },
        { series: [{ itemStyle: { color: { type: "linear", colorStops: [{ offset: 0, color: v }] } } }] }, { visualMap: { inRange: { color: ["#fff", v] } } },
        // the canvas's cursor, as a text and as a list (which becomes a text)
        { series: { cursor: v } }, { series: [{ data: [{ value: 1, cursor: [v] }] }] },
        // the tooltip takes what it does not set from the top of the option
        { padding: v }, { borderRadius: v }, { shadowBlur: v }, { transitionDuration: v }, { textStyle: { align: v } }, { textStyle: { decoration: v } }, { textStyle: { lineHeight: v } }
    ];
    for (const bad of [address, markup, "url(https://example.com/x)", "u\\72l(//example.com/x)", "image-set('//example.com/x' 1x)", "-webkit-image-set(x)", "var(--a, url(x))", "red;", "x' onclick=alert(1)", '"a;b"', '"a\nb"', "&quot"]) {
        for (const options of strings(bad)) {
            const { options: left, problems } = cleanChartOptions(options);
            assert.equal(problems.length, 1, JSON.stringify(options));
            assert.match(problems[0], /not a plain colour, font, size or cursor/);
            assert.ok(!JSON.stringify(left).includes(JSON.stringify(bad)), JSON.stringify(options));
        }
    }
    // a quote would end the style attribute of the tooltip's arrow, so only a font's name has one
    assert.equal(cleanChartOptions({ tooltip: { backgroundColor: '"Arial"' } }).problems.length, 1);
    // a data item's tooltip as text is its formatter
    assert.deepEqual(cleanChartOptions({ series: [{ data: [{ value: 1, tooltip: markup }] }] }).options, { series: [{ data: [{ value: 1 }] }] });
    const fine = {
        color: ["#abc", "rebeccapurple", "rgba(1, 2, 3, .5)", "hsl(200 50% 40% / 80%)", "oklch(0.7 0.1 200)", "color-mix(in srgb, red 20%, rgb(0 0 0))", "var(--brand)"],
        tooltip: { trigger: "axis", triggerOn: "mousemove|click", position: ["50%", "10%"], borderColor: "transparent", padding: [4, 8], axisPointer: { type: "cross", lineStyle: { type: "dashed" } }, textStyle: { fontFamily: "\"Segoe UI\", 'M+ (Rounded)', Meiryo, メイリオ, sans-serif", fontWeight: "bold", decoration: "underline", align: "right" } },
        // names and texts are no style: any character stays
        title: { text: 'Sales; "net" (<b>)', subtext: "url(x)", textStyle: { ellipsis: "…" } },
        series: [{ name: "A; b: {c}", cursor: "zoom-in", label: { align: "center", padding: [2, 4] }, data: [{ name: "url(x)", value: 1, cursor: "not-allowed" }] }]
    };
    assert.deepEqual(cleanChartOptions(fine), { options: fine, problems: [] });
});

test("chartOptions: every setting the installed ECharts reads for the tooltip's CSS counts as CSS", () => {
    const file = createRequire(import.meta.resolve("echarts")).resolve("echarts/lib/component/tooltip/TooltipHTMLContent.js");
    const source = readFileSync(file, "utf8");
    const body = (/** @type {string} */ name) => new RegExp(`function ${name}\\([\\s\\S]*?\\n}`).exec(source)?.[0] ?? "";
    const parts = [body("assembleArrow"), body("assembleFont"), body("assembleCssText")];
    assert.ok(parts.every(Boolean), "the functions that write the tooltip's CSS");
    const read = parts.flatMap((part) => [...part.matchAll(/\.get\('(\w+)'\)/g)].map((m) => m[1]));
    // names it builds: ['decoration', 'align'], and border- with ['width', 'color', 'radius']
    const lists = parts.flatMap((part) => [...part.matchAll(/each\(\[([^\]]+)\]/g)].map((m) => m[1].replaceAll("'", "").split(", ")));
    assert.deepEqual(lists, [["decoration", "align"], ["width", "color", "radius"]]);
    const names = [...new Set([...read, "padding", "decoration", "align", "borderWidth", "borderColor", "borderRadius"])];
    assert.ok(names.includes("transitionDuration") && names.includes("lineHeight"));
    assert.deepEqual(names.filter((name) => !CSS_KEYS.test(name)), []);
});

test("chartOptions: a hollow image symbol is an image address too", () => {
    for (const symbol of ["emptyimage://https://example.com/x.png", "emptyImage://https://example.com/x.png"]) {
        assert.deepEqual(cleanChartOptions({ series: [{ symbol }], legend: { icon: symbol } }).options, { series: [{}], legend: {} });
    }
    const fine = { series: [{ symbol: "emptyCircle" }], legend: { icon: "path://M0,0L1,1" } };
    assert.deepEqual(cleanChartOptions(fine), { options: fine, problems: [] });
});

test("chartOptions: the toolbox's texts open no tag; its other features and plain texts stay", () => {
    const markup = "<img src=x onerror=alert(1)>";
    for (const toolbox of [{ feature: { dataView: { title: markup } } }, { feature: { dataView: { title: [markup] } } }, { feature: { dataView: { lang: ["Data", markup, "Refresh"] } } }, { feature: { dataView: { lang: { 0: markup } } } }, { lang: [markup], feature: { dataView: { lang: null } } }]) {
        const { options, problems } = cleanChartOptions({ toolbox });
        assert.deepEqual(problems.map((p) => p.split(": ")[1]), ["markup, not allowed"], JSON.stringify(toolbox));
        assert.ok(!JSON.stringify(options).includes("<"), JSON.stringify(options));
    }
    const fine = { toolbox: { feature: { dataView: { title: 'Data & "more"', lang: ["Datenansicht", "Schließen", "Aktualisieren"], readOnly: true }, saveAsImage: { title: "Save as image", name: "sales" }, magicType: { type: ["line", "bar"], title: { line: "Line", bar: "Bar" } }, restore: {} } } };
    assert.deepEqual(cleanChartOptions(fine), { options: fine, problems: [] });
});

test("a view from outside (link, file, pasted JSON, the tab's) keeps at most 50 filters, or the host's lower limit", () => {
    const many = { filters: Array.from({ length: 60 }, () => ({ field: "Region", type: "include", items: ["North"] })) };
    const sales = encode([{ Region: "North" }]);
    const loaded = viewFromObject(many, sales);
    assert.equal(loaded.view?.filters.length, 50);
    assert.deepEqual(loaded.issues.map((i) => i.code), ["tooMany"]);
    assert.equal(viewFromObject(many, sales, { limits: { filters: 5 } }).view?.filters.length, 5);
    assert.equal(viewFromObject(JSON.stringify(many), sales, { limits: { filters: 500 } }).view?.filters.length, 50);
});

test("Download view names the file after a loaded file without its extension, a source by its own name (#1389)", () => {
    /** the name Download view gives the file, taken from onExport, which keeps it from the download */
    const downloaded = (ctx) => {
        let name = null;
        const onExport = (file) => {
            name = file.fileName;
            return false;
        };
        shareActions({ view: { rows: ["Region"] }, viewName: null, sourceId: undefined, sourceName: undefined, loadedName: null, encoded: data, fileName: "pivot", onExport, announce: () => {}, ...ctx }, LABELS).download();
        return name;
    };
    assert.equal(downloaded({ sourceName: "quarter.csv", loadedName: "quarter.csv" }), "quarter.pivotkit.json");
    // a source's own name is no file name: "orders.v2" keeps its "v2"
    assert.equal(downloaded({ sourceName: "orders.v2" }), "orders-v2.pivotkit.json");
    // the view's name comes first, and a file of only an extension falls back to the host's fileName
    assert.equal(downloaded({ viewName: "Tickets.2024", sourceName: "quarter.csv", loadedName: "quarter.csv" }), "tickets-2024.pivotkit.json");
    assert.equal(downloaded({ sourceName: ".csv", loadedName: ".csv" }), "pivot.pivotkit.json");
    // a name with no Latin letter or digit left would be "view", like every such file: the host's fileName
    assert.equal(downloaded({ sourceName: "報告.csv", loadedName: "報告.csv" }), "pivot.pivotkit.json");
});
