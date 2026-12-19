// The table of the server's pages and their Content-Security-Policy in docs/security.md
// (#server-pages) against the policies the code sends: each row's policy, with a page's style and
// script hashes written <hash>, is the one its page answers with. The table is the one place in the
// docs that writes these policies out; other pages link to it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { VIEWER_CSP } from "../packages/pivotkit-server/src/viewer/pages.js";
import { pageOf } from "../packages/pivotkit-server/src/downloads/pages.js";
import { FILE_CSP } from "../packages/pivotkit-server/src/downloads/files.js";
import { pageCsp } from "../packages/pivotkit-mcp/src/page.js";

const SECURITY = readFileSync(new URL("../docs/security.md", import.meta.url), "utf8");

/** A policy with each hash of a style or script written as the table writes it. */
const withoutHashes = (csp) => csp.replace(/'sha256-[A-Za-z0-9+/=]+'/g, "<hash>");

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

test("docs/security.md lists every page's policy as the code sends it", () => {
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
        "MCP page": withoutHashes(pageCsp(/** @type {any} */ (branding(null))))
    };
    const rows = tableRows();
    assert.equal(rows.length, Object.keys(sent).length, "one row per page");
    for (const [words, policy] of Object.entries(sent)) {
        const row = rows.find((r) => r.page.includes(words));
        assert.ok(row, `a row for the ${words}`);
        assert.equal(row.policy, policy, `the ${words}`);
    }
});
