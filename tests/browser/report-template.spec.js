// #369, #988: the light and the dark values pivotkit-report reads from a print template's own CSS for
// its charts are the ones the browser computes for the report on a light and on a dark screen: each template below rendered, opened as a page, and
// getComputedStyle(.pk-report) compared with what the reader gives. A colour is compared as the page
// draws it (both put into `color` of a probe), so a var() or light-dark() is compared by its colour;
// a property the browser computes no value for (a cycle, `initial`) is the reader's default.
import { PivotkitError } from "pivotkit-core";
import { DARK_TOKENS, DEFAULT_TEMPLATE, LIGHT_TOKENS, render } from "pivotkit-report";
import { parseTemplate } from "pivotkit-report/template";
// internals on purpose: the test compares templateThemes(), which no entry exports, with the browser
import { templateThemes } from "../../packages/pivotkit-report/src/template-style.js";
import { BASE_TOKENS, REPORT_FONT, TOKEN_LENGTH, cleanTokens, unsetInDark } from "../../packages/pivotkit-report/src/tokens.js";
import { expect, test } from "./fixtures.js";

/** tokens.js's parts, as render() passes them. */
const KIT = { base: BASE_TOKENS, dark: DARK_TOKENS, font: REPORT_FONT, maxLength: TOKEN_LENGTH, clean: cleanTokens, unsetInDark, PivotkitError };

/** The default template with the template's own CSS before and after {{style}}. */
const wrap = (before, after) => DEFAULT_TEMPLATE.replace("{{style}}", `${before}{{style}}${after}`);

const TEMPLATES = {
    "after {{style}}": wrap("", "<style>:root{--brand:#7a1f5c;--pk-chart-1:var(--brand);--pk-surface:#fffdf7}</style>"),
    ":root before {{style}}: a property of its own counts, a report token not": wrap("<style>:root{--brand:#7a1f5c;--pk-chart-2:#010101}</style>", "<style>:root{--pk-chart-1:var(--brand)}</style>"),
    "a body property is not seen by :root": wrap("", "<style>body{--brand:#7a1f5c}:root{--pk-chart-1:var(--brand)}</style>"),
    ":root resolves its var() before .pk-report overrides it": wrap("", "<style>:root{--pk-chart-1:var(--pk-chart-2)}.pk-report{--pk-chart-2:#00aa55}</style>"),
    "a cycle is no value, its fallbacks too": wrap("", "<style>:root{--pk-chart-1:var(--b,#ff0000);--b:var(--pk-chart-1,#0000ff)}</style>"),
    "!important before {{style}}": wrap("<style>:root{--pk-chart-1:#123456 !important}</style>", ""),
    initial: wrap("", "<style>:root{--pk-chart-1:initial}</style>"),
    inherit: wrap("", "<style>.pk-report{--pk-chart-1:inherit}:root{--pk-chart-1:#abcdef}</style>"),
    "upper case selectors": wrap("", "<style>BODY{--pk-chart-1:#111111}:ROOT{--pk-chart-2:#222222}</style>"),
    "html under :root": wrap("", "<style>html{--brand:#336699;--pk-chart-2:#020202}:root{--pk-chart-1:var(--brand)}</style>"),
    "<!--> ends a comment": wrap("", "<!--><style>:root{--pk-chart-1:#445566}</style>-->"),
    "a font from var()": wrap("", "<style>:root{--f:Georgia, serif}.pk-report{font-family:var(--f)}</style>"),
    "the font shorthand": wrap("", "<style>.pk-report{font:16px/1.4 'Brand Sans', serif}</style>"),
    'media=""': wrap("", "<style media=''>:root{--pk-chart-1:#778899}</style>"),
    "@layer below the rest": wrap("", "<style>@layer t{.pk-report{--pk-chart-1:#987654} :root{--pk-chart-2:#030303}}</style>"),
    "type text/plain": wrap("", "<style type='text/plain'>:root{--pk-chart-1:#987654}</style>"),
    "stray text before a rule makes its selector invalid": wrap("", "<style>foo bar; :root{--pk-chart-1:#654321}</style>"),
    "/* inside a string": wrap("", "<style>.pk-report{--x:\"/*\"} :root{--pk-chart-1:#654321} /* */</style>"),
    "light-dark()": wrap("", "<style>:root{--pk-chart-1:light-dark(#111111,#eeeeee)}</style>"),
    "nested rules": wrap("", "<style>.pk-report{--pk-chart-1:#112233; & h1{color:red} --pk-chart-2:#445566}</style>"),
    "at-rules and other media left out": wrap("", "<style>@media (prefers-color-scheme: dark){:root{--pk-chart-1:#030303}}</style><style media='print'>:root{--pk-chart-1:#060606}</style>"),
    "dark: the report's own selector, before and after {{style}}": wrap(`<style>@media screen and (prefers-color-scheme: dark){:root:not([data-pk-theme="light"]){--pk-chart-1:#030303;--night:#ffee00}}</style>`, `<style>:root{--pk-chart-1:#7a1f5c}@media screen and (prefers-color-scheme: dark){:root:not([data-pk-theme='light']){--pk-surface:#1b1712;--pk-chart-2:var(--night)}}</style>`),
    "dark: html is below the report's dark tokens, .pk-report over them": wrap("", `<style>@media (prefers-color-scheme:dark){html:not([data-pk-theme="light"]){--pk-chart-1:#030303}.pk-report{--pk-chart-2:#ffee00}}</style>`),
    "dark: @media screen and @layer in it": wrap("", "<style>@media screen{@layer t{.pk-report{--pk-surface:#1b1712}}@media (prefers-color-scheme:dark){.pk-report{--pk-chart-1:#ffee00}}}</style>"),
    "dark: a query with more to it is left out": wrap("", "<style>@media (prefers-color-scheme:dark) and (max-width:10px){.pk-report{--pk-chart-1:#030303}}</style>"),
    "dark: a root that pins dark": wrap("", `<style>@media screen{:root[data-pk-theme="dark"]{--pk-chart-1:#ffee00}}</style>`).replace("<html ", '<html data-pk-theme="dark" ')
};

const KEYS = ["--pk-chart-1", "--pk-chart-2", "--pk-surface", "--pk-text"];
const font = (value) => value.replace(/["']/g, "").replace(/\s+/g, "");

for (const [name, template] of Object.entries(TEMPLATES)) {
    test(`a template's values for the chart are the page's: ${name}`, async ({ page }) => {
        const themes = templateThemes(parseTemplate(template), {}, {}, KIT);
        const report = await render({ rows: ["Region"], values: [{ field: "Units", agg: "sum" }] }, [{ Region: "North", Units: 3 }], { format: "html", template, chart: false, now: "2026-11-13T10:00:00Z" });
        // the light chart is the one on paper too, so its values leave @media screen out: a template
        // that has one is compared on paper
        const paper = template.includes("@media screen{");
        for (const [scheme, theme, defaults] of /** @type {const} */ ([["light", themes.light, LIGHT_TOKENS], ["dark", themes.dark, DARK_TOKENS]])) {
            await page.emulateMedia({ colorScheme: scheme, media: scheme === "light" && paper ? "print" : "screen" });
            await page.setContent(report.text);
            const seen = await page.evaluate(({ keys, theme, defaults }) => {
                const report = document.querySelector(".pk-report");
                const style = getComputedStyle(report);
                const probe = document.createElement("i");
                report.append(probe);
                const colourOf = (value) => {
                    probe.style.color = "";
                    probe.style.color = value;
                    return getComputedStyle(probe).color;
                };
                return {
                    // no value on the page: the reader's default stands in
                    page: Object.fromEntries(keys.map((k) => [k, colourOf(style.getPropertyValue(k).trim() ? `var(${k})` : defaults[k])])),
                    reader: Object.fromEntries(keys.map((k) => [k, colourOf(theme[k])])),
                    font: style.fontFamily
                };
            }, { keys: KEYS, theme, defaults });
            expect(seen.reader, scheme).toEqual(seen.page);
            expect(font(theme["font-family"]), scheme).toBe(font(seen.font));
        }
    });
}
