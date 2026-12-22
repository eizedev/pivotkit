// The check of the documentation the image serves under /docs/ (#1477), run by the image's job in
// CI (.github/workflows/image.yml): Playwright's browser opens the home page, pages with tables,
// clips and an embedded frame, and the search, from a container on a network without a way out.
// It fails on any request to another origin and on any report of the pages' Content-Security-Policy,
// so a page that loads a script, a font or an image from elsewhere, such as a theme feature fetched
// from a CDN, fails here and not only offline at an operator's. It reads every page llms.txt lists
// for a tag that would load from another origin, and checks that the view file's schema is there, that
// the pages name no address of their own, that every link of llms.txt is relative, and that every
// relative link of the pages' Markdown copies and of llms-full.txt leads to a file the image has.
//
//   node docker/docs-check.mjs http://pivotkit:3333
/* global document */
import { chromium } from "@playwright/test";
import { VIEW_FILE_SCHEMA } from "pivotkit-core";

const base = new URL(process.argv[2] ?? "http://127.0.0.1:3333");
const failures = [];

const browser = await chromium.launch();
try {
    const context = await browser.newContext();
    const page = await context.newPage();
    // the context's requests: the pages' and their workers', such as the search's
    context.on("request", (request) => {
        const url = new URL(request.url());
        if (url.protocol !== "data:" && url.origin !== base.origin) {
            failures.push(`a request to another origin: ${url.origin}${url.pathname}`);
        }
    });
    const reports = (message) => {
        if (/Content.Security.Policy/i.test(message.text())) {
            failures.push(`${page.url()}: ${message.text()}`);
        }
    };
    page.on("console", reports);
    page.on("worker", (worker) => worker.on("console", reports));
    await page.addInitScript(() => {
        document.addEventListener("securitypolicyviolation", (event) => {
            console.error(`Content Security Policy: ${event.violatedDirective} ${event.blockedURI} ${event.sample}`);
        });
    });

    // the home page with its clip, a table with aligned columns, a reference page, the demo page with its frame
    for (const path of ["/docs/", "/docs/concepts/limits/", "/docs/reference/rest/", "/docs/demo/"]) {
        const response = await page.goto(new URL(path, base).href, { waitUntil: "networkidle" });
        if (response?.status() !== 200) {
            failures.push(`${path}: ${String(response?.status())}`);
        }
        if ((await page.locator("h1").count()) === 0) {
            failures.push(`${path}: no heading`);
        }
        // built with a placeholder site_url (docker/Dockerfile), a page names no address as its home
        if ((await page.locator('link[rel="canonical"], meta[property^="og:"]').count()) > 0) {
            failures.push(`${path}: a canonical link or link preview tags`);
        }
    }
    // a folder without its slash is sent to it, as the pages' relative links need
    const bare = await fetch(new URL("/docs/reference/rest", base), { redirect: "manual" });
    if (bare.status !== 308 || bare.headers.get("location") !== "/docs/reference/rest/") {
        failures.push(`/docs/reference/rest: ${bare.status} ${bare.headers.get("location")}`);
    }

    // the view file's schema, for editors in a network without internet access (branding.schemaUrl)
    const schemaPath = `/docs${new URL(VIEW_FILE_SCHEMA).pathname}`;
    const schema = await fetch(new URL(schemaPath, base));
    const described = schema.ok ? await schema.json() : {};
    if (!schema.headers.get("content-type")?.startsWith("application/json") || described.$id !== VIEW_FILE_SCHEMA) {
        failures.push(`${schemaPath}: ${schema.status} ${schema.headers.get("content-type")}, $id ${described.$id}`);
    }

    // llms.txt for agents, with relative links to the pages' Markdown copies
    const llms = await fetch(new URL("/docs/llms.txt", base));
    const index = llms.ok ? await llms.text() : "";
    const links = [...index.matchAll(/\]\(<?([^)>\s]+)>?\)/g)].map((match) => match[1]);
    const absolute = links.filter((link) => /^[a-z]+:|^\//i.test(link));
    if (links.length === 0 || absolute.length > 0) {
        failures.push(`/docs/llms.txt: ${llms.status}, ${links.length} links, not relative: ${absolute.slice(0, 5).join(" ")}`);
    } else {
        const markdown = await fetch(new URL(links[0], llms.url));
        if (!markdown.ok || !markdown.headers.get("content-type")?.startsWith("text/markdown")) {
            failures.push(`${links[0]}: ${markdown.status} ${markdown.headers.get("content-type")}`);
        }
        // every page llms.txt lists, read as text: nothing that loads from another origin when the
        // browser opens it (the pages above are only some), and no address of its own
        for (const link of links) {
            const url = new URL(link.replace(/index\.md$/, "").replace(/\.md$/, "/"), llms.url);
            const answer = await fetch(url);
            const html = answer.ok ? await answer.text() : "";
            const elsewhere = [...html.matchAll(/<(?:img|script|iframe|video|audio|source|embed|object|link)\b[^>]*\s(?:src|srcset|poster|data|href)="(?:https?:)?\/\/[^"]*"[^>]*>/gi)]
                // a link to another site is no load: only a stylesheet, an icon or a preload is
                .filter(([tag]) => !/^<link\b/i.test(tag) || /\srel="[^"]*(?:stylesheet|icon|preload|modulepreload|manifest)[^"]*"/i.test(tag));
            if (!answer.ok || elsewhere.length > 0 || /<link\s[^>]*rel="canonical"/i.test(html)) {
                failures.push(`${url.pathname}: ${answer.status}${elsewhere.length > 0 ? `, loads from another origin: ${elsewhere[0][0].slice(0, 200)}` : ""}${/rel="canonical"/i.test(html) ? ", a canonical link" : ""}`);
            }
        }
    }

    // the Markdown copies link each other as <file>, relative (docker/Dockerfile rewrites them)
    const targets = new Map();
    for (const source of [...links, "llms-full.txt"]) {
        const url = new URL(source, llms.url);
        const answer = await fetch(url);
        const text = answer.ok ? await answer.text() : "";
        if (!answer.ok) {
            failures.push(`${url.pathname}: ${answer.status}`);
        }
        for (const [, link] of text.matchAll(/\]\(<([^>]*)>\)/g)) {
            if (!/^[a-z]+:/i.test(link)) {
                const target = new URL(link, url);
                target.hash = "";
                targets.set(target.href, `${url.pathname} links ${link}`);
            }
        }
    }
    if (targets.size === 0) {
        failures.push("the Markdown copies have no relative link as <file>: does Zensical write them another way now?");
    }
    for (const [target, where] of targets) {
        const answer = await fetch(target, { method: "HEAD" });
        if (!answer.ok) {
            failures.push(`${where}: ${answer.status}`);
        }
    }

    // the search runs in a worker of the site and reads its index from the server
    await page.goto(new URL("/docs/", base).href, { waitUntil: "networkidle" });
    await page.keyboard.press("/");
    await page.keyboard.type("graceMs");
    await page
        .getByText(/^[1-9]\d* (matching documents?|results?)$/i)
        .first()
        .waitFor({ timeout: 15_000 })
        .catch(() => failures.push("the search found nothing for graceMs"));
    await page.waitForLoadState("networkidle");
} finally {
    await browser.close();
}

if (failures.length > 0) {
    console.error(failures.join("\n"));
    process.exit(1);
}
console.log("The documentation loads from the server alone, and the search answers.");
