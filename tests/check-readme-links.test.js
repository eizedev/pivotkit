// scripts/check-readme-links.js finds the links and images of the docs site in READMEs and CHANGELOGs,
// in Markdown and in HTML, and only those, and names the ones a built site does not have.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deadSiteLinks, siteLinks } from "../scripts/check-readme-links.js";
import { tempDir } from "./temp-dir.js";

test("a README's links to the site: [text](url) and href=\"url\", each once, no other site", () => {
    const text = [
        '<a href="https://pivotkit.example/demo/"><img src="docs/a.png"></a>',
        "[Limits](https://pivotkit.example/concepts/limits/#limits) and [again](https://pivotkit.example/concepts/limits/#limits)",
        "[npm](https://www.npmjs.com/package/pivotkit-core), <a href=\"https://pivotkit.example.org/x/\">other</a>"
    ].join("\n");
    assert.deepEqual(siteLinks(text, "https://pivotkit.example"), ["https://pivotkit.example/demo/", "https://pivotkit.example/concepts/limits/#limits"]);
});

test("a README's images of the site: ![alt](url) and src=\"url\" or src='url', as npm shows them", () => {
    const text = [
        "![The report](https://pivotkit.example/assets/screenshots/report-light.png)",
        '<picture><img src="https://pivotkit.example/assets/screenshots/chart-light.png" alt="A chart"></picture>',
        "<img src='https://pivotkit.example/assets/screenshots/chart-dark.png' alt='A chart'>",
        '<img data-src="https://pivotkit.example/assets/lazy.png"> ![badge](https://img.shields.io/badge/x)'
    ].join("\n");
    assert.deepEqual(siteLinks(text, "https://pivotkit.example"), ["https://pivotkit.example/assets/screenshots/report-light.png", "https://pivotkit.example/assets/screenshots/chart-light.png", "https://pivotkit.example/assets/screenshots/chart-dark.png"]);
});

test("a link to a section the built page no longer has is named, as is one to a missing page", () => {
    const site = tempDir("site-links-");
    mkdirSync(join(site, "upgrading"));
    writeFileSync(join(site, "upgrading", "index.html"), '<h3 id="from-0-17">From 0.17 to 0.18</h3>');
    const changelog = [
        "- **Breaking**: a new name ([upgrading](https://pivotkit.example/upgrading/#from-0-17))",
        "- **Breaking**: an old one ([upgrading](https://pivotkit.example/upgrading/#from-0-16))",
        "- a page ([gone](https://pivotkit.example/gone/)), and [the page](https://pivotkit.example/upgrading/)"
    ].join("\n");
    assert.deepEqual(deadSiteLinks(changelog, "https://pivotkit.example", site), {
        checked: 4,
        problems: ["no anchor for https://pivotkit.example/upgrading/#from-0-16", "no page or file for https://pivotkit.example/gone/"]
    });
});
