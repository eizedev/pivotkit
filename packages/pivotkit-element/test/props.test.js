// The attribute table of <pivot-report>: how an attribute becomes a property (and a prop of
// <PivotReport>) and back.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ATTRIBUTES, OBJECT_PROPS, fromAttribute, localeOf, parseJson, toAttribute } from "../src/props.js";

const def = (attr) => ATTRIBUTES.find((d) => d.attr === attr);

test("every attribute has its own property, none is also an object property", () => {
    const props = ATTRIBUTES.map((d) => d.prop);
    assert.equal(new Set(props).size, props.length);
    assert.deepEqual(props.filter((p) => OBJECT_PROPS.includes(p)), []);
    // data-* names are the page's own (dataset): no attribute of the element may take one
    assert.deepEqual(ATTRIBUTES.filter((d) => d.attr.startsWith("data-")), []);
});

test("theme: light, dark or auto; anything else is auto", () => {
    assert.equal(fromAttribute(def("theme"), "dark"), "dark");
    assert.equal(fromAttribute(def("theme"), " Light "), "light");
    assert.equal(fromAttribute(def("theme"), "blue"), "auto");
    assert.equal(fromAttribute(def("theme"), null), "auto");
});

test("height: a number of pixels or a CSS length; empty is the default", () => {
    assert.equal(fromAttribute(def("height"), "480"), 480);
    assert.equal(fromAttribute(def("height"), "100%"), "100%");
    assert.equal(fromAttribute(def("height"), " 40rem "), "40rem");
    assert.equal(fromAttribute(def("height"), ""), undefined);
    assert.equal(fromAttribute(def("height"), null), undefined);
    assert.equal(toAttribute(def("height"), 480), "480");
    assert.equal(toAttribute(def("height"), undefined), null);
});

test("drill-down is on unless it says false; save-templates is a boolean attribute", () => {
    assert.equal(fromAttribute(def("drill-down"), null), true);
    assert.equal(fromAttribute(def("drill-down"), ""), true);
    assert.equal(fromAttribute(def("drill-down"), "FALSE"), false);
    assert.equal(toAttribute(def("drill-down"), false), "false");
    assert.equal(toAttribute(def("drill-down"), true), null);
    // the menus' unchanged CSV is on until the host takes it away
    assert.equal(fromAttribute(def("unchanged-csv"), null), true);
    assert.equal(fromAttribute(def("unchanged-csv"), "false"), false);
    assert.equal(toAttribute(def("unchanged-csv"), false), "false");
    // the source data in the Export menu: off unless the page sets the boolean attribute
    assert.equal(fromAttribute(def("export-data"), null), false);
    assert.equal(fromAttribute(def("export-data"), ""), true);
    assert.equal(toAttribute(def("export-data"), true), "");
    assert.equal(toAttribute(def("export-data"), false), null);
    // with some columns only (#259): a JSON object as the attribute; anything else it cannot read is off
    assert.equal(fromAttribute(def("export-data"), "true"), true);
    assert.equal(fromAttribute(def("export-data"), "false"), false);
    assert.deepEqual(fromAttribute(def("export-data"), '{"columns":["Region","Revenue"]}'), { columns: ["Region", "Revenue"] });
    const warnings = [];
    const warn = console.warn;
    console.warn = (text) => warnings.push(text);
    try {
        assert.equal(fromAttribute(def("export-data"), "{broken"), false);
        assert.equal(fromAttribute(def("export-data"), "Region"), false);
        assert.equal(fromAttribute(def("export-data"), "Region"), false);
    } finally {
        console.warn = warn;
    }
    // said once per text
    assert.deepEqual(warnings, ['pivotkit: export-data="{broken" is neither true, false nor a JSON object; it stays off', 'pivotkit: export-data="Region" is neither true, false nor a JSON object; it stays off']);
    assert.equal(toAttribute(def("export-data"), { columns: ["Region"] }), '{"columns":["Region"]}');
    // the drill-down's copy and download while export-data is off (#263): a boolean attribute
    assert.equal(fromAttribute(def("drill-down-export"), null), false);
    assert.equal(fromAttribute(def("drill-down-export"), ""), true);
    // it lets rows out: "false" is off, as export-data="false"
    assert.equal(fromAttribute(def("drill-down-export"), "false"), false);
    assert.equal(fromAttribute(def("drill-down-export"), " FALSE "), false);
    assert.equal(fromAttribute(def("drill-down-export"), "true"), true);
    assert.equal(toAttribute(def("drill-down-export"), true), "");
    assert.equal(toAttribute(def("drill-down-export"), false), null);
    assert.equal(fromAttribute(def("save-templates"), ""), true);
    assert.equal(fromAttribute(def("save-templates"), null), false);
    assert.equal(toAttribute(def("save-templates"), true), "");
    assert.equal(toAttribute(def("save-templates"), false), null);
});

test("numbers: a finite number or nothing", () => {
    assert.equal(fromAttribute(def("drill-down-limit"), "250"), 250);
    assert.equal(fromAttribute(def("drill-down-limit"), "many"), undefined);
    assert.equal(fromAttribute(def("drill-down-limit"), ""), undefined);
    assert.equal(toAttribute(def("drill-down-limit"), 250), "250");
});

test("strings are kept; null removes the attribute", () => {
    assert.equal(fromAttribute(def("locale"), "de-DE"), "de-DE");
    assert.equal(fromAttribute(def("locale"), null), undefined);
    assert.equal(toAttribute(def("file-name"), "tickets"), "tickets");
    assert.equal(toAttribute(def("file-name"), null), null);
});

test("JSON attributes: an object, else nothing (never evaluated)", () => {
    assert.deepEqual(fromAttribute(def("view"), '{"rows":["Region"]}'), { rows: ["Region"] });
    assert.equal(parseJson("[1, 2]"), undefined);
    assert.equal(parseJson("null"), undefined);
    assert.equal(parseJson("{rows: 1}"), undefined);
    assert.equal(parseJson("  "), undefined);
    assert.equal(parseJson(null), undefined);
    // a key named like a prototype property is plain data
    assert.equal(Object.getPrototypeOf(parseJson('{"__proto__": {"x": 1}}')), Object.prototype);
});

test("the locale: the locale attribute, then the element's lang, then the report's default", () => {
    assert.equal(localeOf("de-DE", "en"), "de-DE");
    assert.equal(localeOf(undefined, "de"), "de");
    assert.equal(localeOf(" ", ""), undefined);
    assert.equal(localeOf(undefined, null), undefined);
});

test("label names the report's region and is reflected", () => {
    assert.deepEqual(def("label"), { attr: "label", prop: "label", kind: "string" });
    assert.equal(toAttribute(def("label"), "Tickets"), "Tickets");
});

test("tips and storage-key are text attributes; the tip list is read by the report", () => {
    assert.equal(fromAttribute(def("tips"), "off"), "off");
    assert.equal(fromAttribute(def("tips"), "top,cells"), "top,cells");
    assert.equal(fromAttribute(def("tips"), null), undefined);
    assert.equal(toAttribute(def("storage-key"), "sales"), "sales");
    assert.ok(OBJECT_PROPS.includes("dismissedTips"), "a list is a property");
});

test("share-link: present is the page's address, a value a base URL, false off; persist-view only session; loading a flag", () => {
    assert.equal(fromAttribute(def("share-link"), null), undefined);
    assert.equal(fromAttribute(def("share-link"), ""), true);
    assert.equal(fromAttribute(def("share-link"), "true"), true);
    assert.equal(fromAttribute(def("share-link"), " FALSE "), undefined);
    assert.equal(fromAttribute(def("share-link"), " https://example.com/report "), "https://example.com/report");
    assert.equal(toAttribute(def("share-link"), true), "");
    assert.equal(toAttribute(def("share-link"), "https://example.com/r"), "https://example.com/r");
    assert.equal(toAttribute(def("share-link"), false), null);
    assert.equal(fromAttribute(def("persist-view"), "session"), "session");
    assert.equal(fromAttribute(def("persist-view"), "local"), undefined);
    assert.equal(fromAttribute(def("persist-view"), null), undefined);
    assert.equal(fromAttribute(def("loading-indicator"), " None "), "none");
    assert.equal(fromAttribute(def("loading-indicator"), "spinner"), undefined, "any other value is ignored");
    assert.equal(fromAttribute(def("loading-indicator"), null), undefined);
    assert.equal(toAttribute(def("loading-indicator"), false), "none", "false as in React: none");
    assert.equal(toAttribute(def("loading-indicator"), "NONE"), "none");
    assert.equal(toAttribute(def("loading-indicator"), "spinner"), null);
    assert.equal(toAttribute(def("loading-indicator"), null), null);
    assert.equal(fromAttribute(def("loading"), ""), true);
    assert.equal(fromAttribute(def("loading"), null), false);
    assert.ok(OBJECT_PROPS.includes("chartOptions"), "an object is a property");
    assert.ok(OBJECT_PROPS.includes("sources"), "a list is a property");
    assert.equal(fromAttribute(def("source-id"), "sales"), "sales");
    assert.equal(fromAttribute(def("source-name"), null), undefined);
    // "" leaves $schema out of the view files; unset is pivotkit's published schema
    assert.equal(fromAttribute(def("schema-url"), ""), "");
    assert.equal(fromAttribute(def("schema-url"), null), undefined);
});

test("field-info, zone-info and setting-info: on or off decide, anything else leaves it to the user", () => {
    for (const attr of ["field-info", "zone-info", "setting-info", "grow"]) {
        assert.equal(fromAttribute(def(attr), " OFF "), "off");
        assert.equal(fromAttribute(def(attr), "on"), "on");
        assert.equal(fromAttribute(def(attr), "maybe"), undefined);
        assert.equal(fromAttribute(def(attr), null), undefined);
        assert.equal(toAttribute(def(attr), "off"), "off");
    }
});

test("allow-import is a boolean attribute; the plugins are a property", () => {
    assert.equal(fromAttribute(def("allow-import"), null), false);
    assert.equal(fromAttribute(def("allow-import"), ""), true);
    assert.equal(toAttribute(def("allow-import"), true), "");
    assert.equal(toAttribute(def("allow-import"), false), null);
    assert.equal(def("allow-import").prop, "allowImport");
    assert.ok(OBJECT_PROPS.includes("plugins"), "plugins hold functions: a property only");
    assert.ok(OBJECT_PROPS.includes("importWorkerUrl"), "the worker's URL: a property only, set by the app's code (#194)");
    assert.ok(OBJECT_PROPS.includes("importLimits"), "the limits of a loaded file are an object: a property only, as limits");
    assert.ok(OBJECT_PROPS.includes("limits"));
});

test("unchanged-csv: a value that is neither on nor off turns it off, as attribute and as property, and the console says so", () => {
    const said = [];
    const warn = console.warn;
    console.warn = (text) => said.push(text);
    try {
        for (const [value, on] of [["", true], [" TRUE ", true], ["off", false], ["0", false], ["null", false], ["no", false], ["unchanged-csv", false]]) {
            assert.equal(fromAttribute(def("unchanged-csv"), value), on, value);
        }
        for (const [value, text] of [[true, null], [undefined, null], [null, "false"], [0, "false"], ["false", "false"], ["off", "false"], ["", "false"], ["true", "false"]]) {
            assert.equal(toAttribute(def("unchanged-csv"), value), text, String(value));
        }
    } finally {
        console.warn = warn;
    }
    assert.ok(said.includes('pivotkit: unchanged-csv="off" is neither true nor false; it is off'), said.join());
    assert.ok(said.includes('pivotkit: unchangedCsv "0" is neither true nor false; it is off'), said.join());
});

test('every boolean attribute reads "false" as off, in any case and with spaces (#548)', () => {
    // a boolean attribute: present without a value is on. Found from the table: a new one fails the
    // list below until it is added, and is then checked like the others
    const booleans = ATTRIBUTES.filter((d) => d.kind !== "json" && fromAttribute(d, "") === true);
    assert.deepEqual(booleans.map((d) => d.attr).sort(), ["allow-import", "can-publish", "drill-down", "drill-down-export", "export-data", "help", "loading", "save-templates", "share-link", "unchanged-csv"]);
    for (const d of booleans) {
        for (const off of ["false", "FALSE", " False ", "\tfalse\n"]) {
            assert.ok(!fromAttribute(d, off), `${d.attr}=${JSON.stringify(off)} must be off`);
        }
        assert.equal(fromAttribute(d, "true"), true, `${d.attr}="true"`);
        // any other value stays on, as HTML reads a boolean attribute (share-link takes it as a URL,
        // export-data as JSON, unchanged-csv is off then: their own tests above)
        if (!["flag-or-url", "flag-or-json", "on-or-off"].includes(d.kind)) assert.equal(fromAttribute(d, d.attr), true, `${d.attr}="${d.attr}"`);
        // the property false removes the attribute, or writes "false" where on is the default
        assert.equal(toAttribute(d, false), ["on-unless-false", "on-unless-false-or-more", "on-or-off"].includes(d.kind) ? "false" : null, d.attr);
    }
});

test("help-link: a URL, or false for no link below the help's list (#1132)", () => {
    const link = /** @type {any} */ (ATTRIBUTES.find((d) => d.attr === "help-link"));
    assert.deepEqual([link?.prop, link?.kind], ["helpLink", "url-or-false"]);
    assert.deepEqual([null, " ", " https://intranet.example/reports ", "FALSE"].map((v) => fromAttribute(link, v)), [undefined, undefined, "https://intranet.example/reports", false]);
    assert.deepEqual(["https://intranet.example/", false, null].map((v) => toAttribute(link, v)), ["https://intranet.example/", "false", null]);
});

test("help: on unless false, or the word more; docs-url: a URL or false (#919)", () => {
    const help = /** @type {any} */ (ATTRIBUTES.find((d) => d.attr === "help"));
    const docs = /** @type {any} */ (ATTRIBUTES.find((d) => d.attr === "docs-url"));
    assert.deepEqual([help.prop, docs.prop], ["help", "docsUrl"]);
    // absent: the report's default (on, the pivotkit docs)
    assert.deepEqual([fromAttribute(help, null), fromAttribute(docs, null), fromAttribute(docs, " ")], [undefined, undefined, undefined]);
    assert.deepEqual(["", "true", "yes", " MORE ", "false"].map((v) => fromAttribute(help, v)), [true, true, true, "more", false]);
    assert.deepEqual([" https://docs.example.com/pivot/ ", "False"].map((v) => fromAttribute(docs, v)), ["https://docs.example.com/pivot/", false]);
    // the property writes the attribute back: on is the default, so true removes it
    assert.deepEqual([true, false, "more", undefined].map((v) => toAttribute(help, v)), [null, "false", "more", null]);
    assert.deepEqual(["https://docs.example.com/", false, "", null].map((v) => toAttribute(docs, v)), ["https://docs.example.com/", "false", null, null]);
});
