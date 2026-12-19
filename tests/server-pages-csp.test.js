// The table of the server's pages and their Content-Security-Policy in docs/security.md
// (#server-pages) against the policies the code sends: each row's policy, with a page's style and
// script hashes written <hash>, is the one its page answers with. The documentation's policy comes
// from the docs handler serving a small site with the kinds of inline code the theme writes. The
// table is the one place in the docs that writes these policies out; other pages link to it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { VIEWER_CSP } from "../packages/pivotkit-server/src/viewer/pages.js";
import { pageOf } from "../packages/pivotkit-server/src/downloads/pages.js";
import { FILE_CSP } from "../packages/pivotkit-server/src/downloads/files.js";
import { pageCsp } from "../packages/pivotkit-mcp/src/page.js";
import { createDocsHandler, readDocsSite } from "../packages/pivotkit-server/src/docs.js";
import { tempDir } from "./temp-dir.js";

const SECURITY = readFileSync(new URL("../docs/security.md", import.meta.url), "utf8");

/** A policy with each list of hashes of styles or scripts written as the table writes it. */
const withoutHashes = (csp) => csp.replace(/'sha256-[A-Za-z0-9+/=]+'(?: 'sha256-[A-Za-z0-9+/=]+')*/g, "<hash>");

/**
 * The policy the docs handler sends for a site with two inline scripts, a style attribute and a
 * script that writes a stylesheet, as the theme of the image's site does.
 */
async function docsPolicy() {
    const dir = tempDir("csp");
    writeFileSync(join(dir, "index.html"), '<!doctype html><script>a=1</script><script>b=2</script><p style="color: red">x</p>');
    writeFileSync(join(dir, "search.js"), 'var css=".result{color:red}@media(max-width:700px){.result{display:none;margin:0 auto}}";');
    const site = await readDocsSite(dir);
    assert.ok(site);
    const handler = createDocsHandler({ options: {}, log: { refused() {} } }, site);
    const answer = await handler.fetch(new Request("http://localhost/docs/"));
    assert.equal(answer.status, 200);
    const policy = answer.headers.get("content-security-policy") ?? "";
    // both scripts, the style attribute and the search's stylesheet, each by its hash
    const hashes = (directive) => (new RegExp(`${directive} [^;]*`).exec(policy)?.[0].match(/'sha256-/g) ?? []).length;
    assert.deepEqual([hashes("script-src"), hashes("style-src")], [2, 2], policy);
    return policy;
}

/** The table's rows: the page's words and its policy (the code span of the second cell). */
function tableRows() {
    const section = SECURITY.slice(SECURITY.indexOf("{ #server-pages }"));
    const table = section.slice(0, section.indexOf("\n\n", section.indexOf("| Page |")));
    return table
        .split("\n")
        .filter((line) => line.startsWith("| ") && !line.startsWith("| Page") && !line.startsWith("| ---"))
        .map((line) => {
            const [page, policy] = line.slice(2, -2).split(" | ");
            return { page, policy: /^`(.+)`$/.exec(policy)?.[1] };
        });
}

test("docs/security.md lists every page's policy as the code sends it", async () => {
    const branding = (icon) => ({ name: "pivotkit", slug: "pivotkit", docs: null, icon, colors: null });
    const icon = { src: "data:image/png;base64,AA", width: 1, height: 1 };
    const downloadPage = (brand) => withoutHashes(pageOf(brand, "Download the report", "<p>x</p>", { form: true }).headers.get("content-security-policy") ?? "");
    // a page's policy is the same with and without the operator's icon
    assert.equal(downloadPage(branding(icon)), downloadPage(branding(null)));
    assert.equal(withoutHashes(pageCsp(/** @type {any} */ (branding(icon)))), withoutHashes(pageCsp(/** @type {any} */ (branding(null)))));
    const sent = {
        "viewer page": VIEWER_CSP,
        "download pages": downloadPage(branding(null)),
        "report file": FILE_CSP,
        "MCP page": withoutHashes(pageCsp(/** @type {any} */ (branding(null)))),
        documentation: withoutHashes(await docsPolicy())
    };
    const rows = tableRows();
    assert.equal(rows.length, Object.keys(sent).length, "one row per page");
    for (const [words, policy] of Object.entries(sent)) {
        const row = rows.find((r) => r.page.includes(words));
        assert.ok(row, `a row for the ${words}`);
        assert.equal(row.policy, policy, `the ${words}`);
    }
});
