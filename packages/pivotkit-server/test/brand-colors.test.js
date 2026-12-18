// The operator's colours and support (branding.colors, branding.support; #1054): only #rrggbb and an
// http(s) address are taken, check-config and the start warn about colours below 4.5:1 and the
// server starts, and the download pages carry the colours in a style their policy allows by its hash.
// The viewer page's file and support line are in viewer.test.js, the MCP page's style in
// pivotkit-mcp's branding.test.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { checkConfig, validateOptions } from "pivotkit-server";
import { BACKGROUNDS, colorWarnings, colorsOf, pageColorsCss, reportColorsCss } from "../src/brand-colors.js";
import { pageOf } from "../src/downloads/pages.js";
import { factsOf, restServer, workspace } from "./helpers.js";

const SOURCES = { sales: { file: "data/sales.csv", policy: { default: "show" } } };
/** The example of the docs: a green that reads well in both schemes. */
const GREEN = { light: { accent: "#0B6E4F", accentText: "#ffffff" }, dark: { accent: "#5fd6ac", accentText: "#0d1117" } };
/** An orange with white text: 2:1, below 4.5:1 both on the button and as text on white. */
const ORANGE = { light: { accent: "#f5a623", accentText: "#ffffff" } };

test("branding.colors and branding.support: only #rrggbb, both colours of a scheme, an http(s) address and a name", () => {
    const base = { sources: SOURCES };
    const refused = [
        [{ colors: { light: { accent: "green", accentText: "#ffffff" } } }, /branding\.colors\.light\.accent: must be a colour written #rrggbb/],
        [{ colors: { light: { accent: "#fff", accentText: "#ffffff" } } }, /branding\.colors\.light\.accent/],
        [{ colors: { dark: { accent: "#0b6e4f", accentText: "#ffffff;--x:url(a)" } } }, /branding\.colors\.dark\.accentText/],
        [{ colors: { dark: { accent: "rgb(0 0 0)", accentText: "#ffffff" } } }, /branding\.colors\.dark\.accent/],
        [{ colors: { light: { accent: "#0b6e4f" } } }, /branding\.colors\.light: give both accent and accentText/],
        [{ colors: { sepia: { accent: "#0b6e4f", accentText: "#ffffff" } } }, /branding\.colors: unknown key "sepia"/],
        [{ support: { name: "IT Service Desk" } }, /branding\.support: give both name and url/],
        [{ support: { name: "", url: "https://intranet.example/help" } }, /branding\.support\.name/],
        [{ support: { name: "IT\u202eDesk", url: "https://intranet.example/help" } }, /branding\.support\.name/]
    ];
    for (const [branding, message] of refused) {
        assert.throws(() => validateOptions({ ...base, branding }), message, JSON.stringify(branding));
    }
    validateOptions({ ...base, branding: { colors: GREEN, support: { name: "IT Service Desk", url: "http://intranet.example/help" } } });
    validateOptions({ ...base, branding: { colors: { dark: GREEN.dark } } });
});

test("a refused address names every cause it has, and never repeats a part of the address but a known scheme", () => {
    const base = { sources: SOURCES };
    const ABSOLUTE = "branding.support.url: must be an absolute http:// or https:// address";
    const DOCS = "branding.docsUrl: must be an http:// or https:// address without query or fragment, or null for no documentation links";
    const refused = [
        [{ branding: { support: { name: "IT", url: "/help" } } }, ABSOLUTE],
        // without "//", the text before ":" may be a user name or a host: never named as a scheme
        [{ branding: { support: { name: "IT", url: "desk:secret@intranet.example/help" } } }, `${ABSOLUTE}; it has a user name or password`],
        [{ branding: { support: { name: "IT", url: "intranet.example:8080/help" } } }, ABSOLUTE],
        [{ branding: { support: { name: "IT", url: "javascript:alert(1)" } } }, `${ABSOLUTE}; it has the scheme javascript:`],
        [{ branding: { support: { name: "IT", url: "mailto:help@example.com" } } }, `${ABSOLUTE}; it has the scheme mailto:`],
        [{ branding: { support: { name: "IT", url: 'https://intranet.example/"><b>' } } }, `${ABSOLUTE}; it has a quote; it has an angle bracket`],
        [{ branding: { support: { name: "IT", url: "https://intranet.example/it help" } } }, `${ABSOLUTE}; it has a space or a control character`],
        [{ branding: { support: { name: "IT", url: "https://intranet.example/help\u0007" } } }, `${ABSOLUTE}; it has a space or a control character`],
        [{ branding: { support: { name: "IT", url: "https://desk:secret@intranet.example/help" } } }, `${ABSOLUTE}; it has a user name or password`],
        [{ branding: { support: { name: "IT", url: "ftp://desk:secret@intranet.example/<help>" } } }, `${ABSOLUTE}; it has an angle bracket; it has the scheme ftp:; it has a user name or password`],
        [{ branding: { docsUrl: "https://reader:secret@docs.intranet.example/pivot" } }, `${DOCS}; it has a user name or password`],
        [{ branding: { docsUrl: "https://docs.intranet.example/pivot?lang=en" } }, `${DOCS}; it has a query or fragment`],
        [{ http: { page: { url: "https://intranet.example/it\\help" } } }, "http.page.url: must be an absolute http:// or https:// address; it has a backslash"]
    ];
    for (const [options, message] of refused) {
        assert.throws(
            () => validateOptions({ ...base, ...options }),
            // the whole message, up to the end of its line: no cause more, none less
            (/** @type {Error} */ e) => `${e.message}\n`.includes(`${message}\n`) && !/secret|desk|intranet/.test(e.message),
            `${JSON.stringify(options)}: ${message}`
        );
    }
});

test("the colours' CSS: the pages' accent per preferred scheme, the report's tokens per its own theme, nothing without colours", () => {
    const colors = colorsOf({ branding: { colors: GREEN } });
    assert.deepEqual(colors, { light: { accent: "#0b6e4f", accentText: "#ffffff" }, dark: GREEN.dark });
    assert.equal(colorsOf({ branding: {} }), null);
    assert.equal(pageColorsCss(null), "");
    assert.equal(reportColorsCss(null), "");
    assert.equal(pageColorsCss(colors), "@media (prefers-color-scheme:light){:root{--accent:#0b6e4f;--on-accent:#ffffff}}@media (prefers-color-scheme:dark){:root{--accent:#5fd6ac;--on-accent:#0d1117}}");
    const report = reportColorsCss(colors);
    // the light rule never reaches a report in its dark theme, so a dark scheme left out keeps the defaults
    assert.match(report, /^pivot-report:not\(\[data-pk-theme="dark"\]\)\{--pk-accent:#0b6e4f;--pk-accent-text:#ffffff;--pk-focus:#0b6e4f;--pk-accent-soft:#[0-9a-f]{6};--pk-drop:#[0-9a-f]{6};--pk-note:#[0-9a-f]{6}\}pivot-report\[data-pk-theme="dark"\]\{--pk-accent:#5fd6ac;/);
    assert.doesNotMatch(reportColorsCss(colorsOf({ branding: { colors: { light: GREEN.light } } })), /dark"\]\{/);
    // the mixed tokens are hex (the chart reads --pk-accent-soft as a colour), and the report's own blue
    // mixed this way gives its own defaults within a few steps (pivotkit-react's styles.css)
    const styles = readFileSync(new URL("../../pivotkit-react/src/styles.css", import.meta.url), "utf8");
    const blue = reportColorsCss({ light: { accent: "#2b5fd9", accentText: "#ffffff" } });
    for (const token of ["--pk-accent-soft", "--pk-drop", "--pk-note"]) {
        const made = new RegExp(`${token}:(#[0-9a-f]{6})`).exec(blue)?.[1];
        const own = new RegExp(`${token}: (#[0-9a-f]{6});`).exec(styles)?.[1];
        assert.ok(made && own, token);
        const channels = (hex) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
        assert.ok(channels(made).every((v, i) => Math.abs(v - channels(own)[i]) <= 6), `${token}: ${made} is near ${own}`);
    }
});

test("the backgrounds the contrast is measured on are the pages' and the report's", async () => {
    const viewer = readFileSync(new URL("../viewer/viewer.css", import.meta.url), "utf8");
    const styles = readFileSync(new URL("../../pivotkit-react/src/styles.css", import.meta.url), "utf8");
    const [viewerLight, viewerDark] = [...viewer.matchAll(/^ +--bg: (#[0-9a-f]{6});$/gm)].map((m) => m[1]);
    const [reportLight, reportDark] = [...styles.matchAll(/^ {4}--pk-surface: (#[0-9a-f]{6});$/gm)].map((m) => m[1]);
    assert.deepEqual([...BACKGROUNDS.light].sort(), [...new Set([viewerLight, reportLight])].sort());
    assert.deepEqual([...BACKGROUNDS.dark].sort(), [...new Set([viewerDark, reportDark])].sort());
    // the download and MCP pages use the viewer page's backgrounds
    const download = /<style>([^<]*)<\/style>/.exec(await pageOf({ name: "x", icon: null }, "h", "").text())?.[1] ?? "";
    assert.match(download, /--bg:#fff[;}]/);
    assert.match(download, new RegExp(`--bg:${viewerDark}`));
});

test("contrast below 4.5:1 is a warning in check-config and the start log; the server starts", async () => {
    assert.deepEqual(colorWarnings(colorsOf({ branding: { colors: GREEN } })), []);
    const warnings = colorWarnings(colorsOf({ branding: { colors: ORANGE } }));
    assert.deepEqual(warnings, [
        "branding.colors.light: accentText #ffffff on accent #f5a623 is 2:1, below 4.5:1; the buttons' text is hard to read",
        "branding.colors.light: accent #f5a623 on the report's tint #fef6e9 is 1.8:1, below 4.5:1; links and the report's accent text are hard to read"
    ]);
    // the report's tint mixed from the accent is a background of accent text too: a blue that reads on
    // white (4.7:1) is below 4.5:1 there
    assert.deepEqual(colorWarnings({ light: { accent: "#1f7aa8", accentText: "#ffffff" } }), ["branding.colors.light: accent #1f7aa8 on the report's tint #e9f2f6 is 4.1:1, below 4.5:1; links and the report's accent text are hard to read"]);
    // the report's own colours pass
    assert.deepEqual(colorWarnings({ light: { accent: "#2b5fd9", accentText: "#ffffff" }, dark: { accent: "#84a3ff", accentText: "#0d1426" } }), []);
    // dark: measured on the lighter of the page's and the report's backgrounds
    assert.match(colorWarnings({ dark: { accent: "#3a8fe0", accentText: "#0d1117" } }).join("\n"), /accent #3a8fe0 on the report's tint #1c2b3c is 4\.2:1/);

    const dir = workspace();
    const options = { sources: SOURCES, branding: { colors: ORANGE, support: { name: "IT Service Desk", url: "https://intranet.example/help" } }, baseDir: dir };
    const { text, problems } = await checkConfig(options, { http: true, rest: true });
    assert.equal(problems, 0, text);
    const facts = factsOf(text);
    assert.match(facts, /colors: light accent #f5a623, text #ffffff; dark the default/);
    // the support shows on the viewer page only, which is off here (viewer.test.js has it on)
    assert.match(facts, /support: IT Service Desk, https:\/\/intranet\.example\/help \(shown nowhere: rest\.browser\.viewer is off\)/);
    assert.match(facts, /WARNING \(Branding\): branding\.colors\.light: accentText #ffffff on accent #f5a623 is 2:1/);
    assert.match(facts, /WARNING \(Branding\): branding\.colors\.light: accent #f5a623 on the report's tint #fef6e9/);
    const server = await restServer(options);
    try {
        assert.deepEqual(
            server.log.filter((l) => l.level === "warn" && /^branding\.colors/.test(l.message)).map((l) => l.message),
            warnings,
            "said once at start"
        );
        assert.equal((await fetch(`${server.url}/healthz`)).status, 200);
    } finally {
        await server.close();
    }
});

test("download pages: the operator's colours in the style, whose hash is the policy's; without them the style is the built-in one", async () => {
    const sha = (text) => `'sha256-${createHash("sha256").update(text).digest("base64")}'`;
    const styleOf = async (response) => /<style>([^<]*)<\/style>/.exec(await response.text())?.[1] ?? "";
    const plain = pageOf({ name: "Example Co.", icon: null }, "Link expired", "<p>x</p>");
    const plainStyle = await styleOf(plain.clone());
    assert.doesNotMatch(plainStyle, /prefers-color-scheme:light/);
    assert.ok(plain.headers.get("content-security-policy")?.includes(`style-src ${sha(plainStyle)};`));
    const branded = pageOf({ name: "Example Co.", icon: null, colors: colorsOf({ branding: { colors: GREEN } }) }, "Link expired", "<p>x</p>");
    const style = await styleOf(branded.clone());
    assert.ok(style.startsWith(plainStyle), "the built-in style first, the colours after it");
    assert.ok(style.endsWith(pageColorsCss(colorsOf({ branding: { colors: GREEN } }))));
    const csp = branded.headers.get("content-security-policy") ?? "";
    assert.ok(csp.includes(`style-src ${sha(style)};`), csp);
    assert.doesNotMatch(csp, /unsafe-inline/);
});
