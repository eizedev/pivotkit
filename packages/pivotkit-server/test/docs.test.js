// The documentation pages under /docs (src/docs.js), from a small site in a temporary folder in place
// of the image's: open to everyone like /icon.png, every answer with a policy that loads nothing from
// another origin and allows the site's inline code by its hashes, folders by their index.html, 404
// for anything else; docs.serve and branding.name decide whether the server serves them, and the
// started line and check-config say what it does.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readdirSync, readlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { request as httpRequest } from "node:http";
import { join } from "node:path";
import { checkConfig } from "pivotkit-server";
import { docsState, readDocsSite } from "../src/docs.js";
import { policyOf } from "../src/docs-policy.js";
import { hashOf } from "../src/style-hash.js";
import { raw, restServer, tempDir, TOKEN } from "./helpers.js";

const SCHEME = "document.body.dataset.scheme = localStorage.scheme ?? 'light'";
const CELL = "text-align: right;";
// a stylesheet the site's script writes into a shadow root, with an at-rule around a rule
const SEARCH_CSS = ".result{color:red}@media(max-width:700px){.result{display:none;margin:0 auto}}";
// a clip of 300 bytes, each byte its index modulo 256, so a range's bytes say where they are from
const CLIP = Buffer.from(Array.from({ length: 300 }, (_, i) => i % 256));
// a file far larger than one chunk of a stream, for a client that leaves early
const BIG_BYTES = 6 * 1024 * 1024;
const PAGE = `<!doctype html><html><head><script>${SCHEME}</script><link rel="stylesheet" href="assets/site.css"></head><body><h1>pivotkit</h1><table><tr><td style="${CELL}">1</td></tr></table><script src="assets/bundle.js"></script></body></html>`;

/** The site's folder: a start page, a page in a folder, a stylesheet, a script and llms.txt. */
let site;
before(() => {
    site = tempDir();
    mkdirSync(join(site, "assets"));
    mkdirSync(join(site, "concepts", "limits"), { recursive: true });
    writeFileSync(join(site, "index.html"), PAGE);
    writeFileSync(join(site, "concepts", "limits", "index.html"), "<!doctype html><h1>Limits</h1>");
    writeFileSync(join(site, "assets", "site.css"), "h1{color:#123}");
    writeFileSync(join(site, "assets", "bundle.js"), `var a="it's",b='${SEARCH_CSS}',c="a short text";`);
    writeFileSync(join(site, "llms.txt"), "# pivotkit\n\n- [Limits](concepts/limits/index.md)\n");
    writeFileSync(join(site, "assets", "clip.webm"), CLIP);
    writeFileSync(join(site, "assets", "gone.png"), "soon gone");
    writeFileSync(join(site, "assets", "empty.txt"), "");
    writeFileSync(join(site, "assets", "big.webm"), Buffer.alloc(BIG_BYTES, 7));
});

/** The server with the site, its options otherwise those given. */
const withSite = (options = {}) => restServer(options, { docsDir: site });

test("the pages: a folder by its index.html, without sign-in, with the policy and the headers of every answer", async () => {
    const server = await withSite();
    try {
        const page = await fetch(`${server.url}/docs/`);
        assert.equal(page.status, 200);
        assert.equal(await page.text(), PAGE);
        assert.equal(page.headers.get("content-type"), "text/html; charset=utf-8");
        for (const [name, value] of Object.entries({ "cache-control": "no-cache", "x-content-type-options": "nosniff", "cross-origin-resource-policy": "same-origin", "referrer-policy": "no-referrer", "x-robots-tag": "noindex" })) {
            assert.equal(page.headers.get(name), value, name);
        }
        const policy = page.headers.get("content-security-policy") ?? "";
        assert.match(policy, /^default-src 'none'; /);
        assert.ok(policy.includes(`script-src 'self' ${hashOf(SCHEME)};`), policy);
        for (const style of [CELL, SEARCH_CSS]) {
            assert.ok(policy.includes(hashOf(style)), `style-src allows ${style}`);
        }
        assert.doesNotMatch(policy, /unsafe-inline|unsafe-eval|https?:|\*/, "nothing from another origin, no inline code but by its hash");
        assert.match(policy, /frame-ancestors 'none'/);

        const css = await fetch(`${server.url}/docs/assets/site.css`);
        assert.equal(css.headers.get("content-type"), "text/css; charset=utf-8");
        assert.equal(css.headers.get("content-security-policy"), policy, "every answer has the site's policy");
        assert.equal((await fetch(`${server.url}/docs/llms.txt`)).headers.get("content-type"), "text/plain; charset=utf-8");
        assert.equal(await (await fetch(`${server.url}/docs/concepts/limits/`)).text(), "<!doctype html><h1>Limits</h1>");
    } finally {
        await server.close();
    }
});

test("open under token auth, as /icon.png; the Host check and the body limit of the other pages", async () => {
    const server = await restServer({ auth: { mode: "token" } }, { env: { PIVOTKIT_TOKEN: TOKEN }, docsDir: site, enable: ["rest", "mcp"] });
    try {
        assert.equal((await fetch(`${server.api}/sources`)).status, 401, "the REST service needs the token");
        assert.equal((await fetch(`${server.url}/docs/`)).status, 200, "the pages do not");
        const host = await raw(`${server.url}/docs/`, { headers: { host: "elsewhere.example" } });
        assert.equal(host.status, 403);
        assert.equal(server.log.find((line) => line.event === "refused" && line.path === "/docs")?.status, 403, "the refusal is on the log");
        const big = await raw(`${server.url}/docs/`, { method: "POST", headers: { "content-length": "4096" }, body: "x".repeat(4096) });
        assert.equal(big.status, 413);
        const refused = server.log.find((line) => line.event === "refused" && line.status === 413);
        assert.deepEqual([refused.path, refused.limit, refused.max, refused.size], ["/docs", "body", 1024, 4096]);
    } finally {
        await server.close();
    }
});

test("the redirects: /docs and a folder without its slash get it, as the pages' relative links need", async () => {
    const server = await withSite();
    try {
        for (const [from, to] of [["/docs", "/docs/"], ["/docs/concepts/limits", "/docs/concepts/limits/"]]) {
            const answer = await fetch(`${server.url}${from}`, { redirect: "manual" });
            assert.equal(answer.status, 308, from);
            assert.equal(answer.headers.get("location"), to, from);
        }
    } finally {
        await server.close();
    }
});

test("files stream with their ranges: one range of bytes as 206, a range past the end as 416, several ranges or another If-Range as the whole file", async () => {
    const server = await withSite();
    const clip = `${server.url}/docs/assets/clip.webm`;
    try {
        const whole = await fetch(clip);
        assert.equal(whole.status, 200);
        assert.equal(whole.headers.get("accept-ranges"), "bytes");
        assert.equal(whole.headers.get("content-type"), "video/webm");
        assert.deepEqual(Buffer.from(await whole.arrayBuffer()), CLIP);
        const etag = whole.headers.get("etag") ?? "";
        for (const [range, first, last] of [["bytes=10-19", 10, 19], ["bytes=290-", 290, 299], ["bytes=-5", 295, 299], ["bytes=250-999", 250, 299], ["bytes=-999", 0, 299]]) {
            const part = await fetch(clip, { headers: { range } });
            assert.equal(part.status, 206, range);
            assert.equal(part.headers.get("content-range"), `bytes ${first}-${last}/300`, range);
            assert.equal(part.headers.get("content-length"), String(last - first + 1), range);
            assert.ok(part.headers.get("content-security-policy"), `${range}: the policy on a part too`);
            assert.deepEqual(Buffer.from(await part.arrayBuffer()), CLIP.subarray(first, last + 1), range);
        }
        for (const range of ["bytes=300-", "bytes=-0"]) {
            const past = await fetch(clip, { headers: { range } });
            assert.equal(past.status, 416, range);
            assert.equal(past.headers.get("content-range"), "bytes */300", range);
        }
        for (const headers of [{ range: "bytes=0-1,5-6" }, { range: "items=0-1" }, { range: "bytes=9-3" }, { range: "bytes=0-1", "if-range": '"another"' }]) {
            const full = await fetch(clip, { headers });
            assert.equal(full.status, 200, JSON.stringify(headers));
            assert.equal((await full.arrayBuffer()).byteLength, 300, JSON.stringify(headers));
        }
        assert.equal((await fetch(clip, { headers: { range: "bytes=0-1", "if-range": etag } })).status, 206, "the If-Range of the file the client holds");
        assert.equal((await fetch(clip, { headers: { range: "Bytes=0-1" } })).status, 206, "the unit's name in any case");
    } finally {
        await server.close();
    }
});

test("ranges with HEAD, 304 and an empty file; a file removed after the start is no page", async () => {
    const server = await withSite();
    const clip = `${server.url}/docs/assets/clip.webm`;
    try {
        const head = await fetch(clip, { method: "HEAD", headers: { range: "bytes=0-9" } });
        assert.equal(head.status, 206);
        assert.equal(head.headers.get("content-length"), "10");
        assert.equal(await head.text(), "");
        assert.equal((await fetch(clip, { method: "HEAD", headers: { range: "bytes=999-" } })).status, 416);
        const etag = (await fetch(clip, { method: "HEAD" })).headers.get("etag") ?? "";
        assert.equal((await fetch(clip, { headers: { range: "bytes=0-9", "if-none-match": etag } })).status, 304, "the client holds the file: no part of it");
        const empty = `${server.url}/docs/assets/empty.txt`;
        const whole = await fetch(empty);
        assert.equal(whole.status, 200);
        assert.equal(whole.headers.get("content-length"), "0");
        assert.equal(await whole.text(), "");
        assert.equal((await fetch(empty, { headers: { range: "bytes=0-" } })).status, 416, "an empty file has no byte to give");
        unlinkSync(join(site, "assets", "gone.png"));
        assert.equal((await fetch(`${server.url}/docs/assets/gone.png`)).status, 404);
    } finally {
        await server.close();
    }
});

// where the system lists a process's open files: /proc on Linux, lsof on macOS
const CAN_COUNT_FILES = existsSync("/proc/self/fd") || process.platform === "darwin";

test("a client that stops reading and leaves while a large file streams: the server closes the file and goes on answering", { skip: CAN_COUNT_FILES ? false : "no way to count this process's open files here" }, async () => {
    const server = await withSite();
    // how often this process holds big.webm open
    const openFiles = () => {
        if (existsSync("/proc/self/fd")) {
            return readdirSync("/proc/self/fd").filter((fd) => {
                try {
                    return readlinkSync(`/proc/self/fd/${fd}`).endsWith("big.webm");
                } catch {
                    return false;
                }
            }).length;
        }
        return spawnSync("lsof", ["-p", String(process.pid), "-Fn"], { encoding: "utf8" }).stdout.split("\n").filter((line) => line.endsWith("big.webm")).length;
    };
    try {
        await new Promise((resolve, reject) => {
            const req = httpRequest(`${server.url}/docs/assets/big.webm`, (res) => {
                assert.equal(res.headers["content-length"], String(BIG_BYTES));
                res.once("data", () => {
                    // the client stops reading, so the server's stream waits on a full socket with
                    // the file open, then the client goes away
                    res.pause();
                    setTimeout(() => {
                        assert.equal(openFiles(), 1, "the file is open while the answer waits");
                        req.destroy();
                        resolve(undefined);
                    }, 100);
                });
            });
            req.on("error", (e) => (/** @type {NodeJS.ErrnoException} */ (e).code === "ECONNRESET" ? undefined : reject(e)));
            req.end();
        });
        let left = Infinity;
        for (let i = 0; i < 100 && left > 0; i += 1) {
            await new Promise((resolve) => setTimeout(resolve, 20));
            left = openFiles();
        }
        assert.equal(left, 0, "the file stays open after the client left");
        const next = await fetch(`${server.url}/docs/assets/clip.webm`, { headers: { range: "bytes=0-0" } });
        assert.equal(next.status, 206);
        assert.equal((await next.arrayBuffer()).byteLength, 1);
    } finally {
        await server.close();
    }
});

test("404 for what the site does not have, also a path out of its folder; 405 for other methods; HEAD and 304", async () => {
    const server = await withSite();
    try {
        for (const path of ["/docs/nothing/", "/docs/assets/missing.js", "/docs/../package.json", "/docs/%2e%2e/package.json", "/docs/assets/..%2f..%2fpackage.json", "/docs//etc/passwd", "/docs/%E0%A4%A"]) {
            const answer = await raw(`${server.url}${path}`);
            assert.equal(answer.status, 404, path);
            assert.match(answer.headers["content-type"] ?? "", /application\/problem\+json/, path);
        }
        const post = await fetch(`${server.url}/docs/`, { method: "POST" });
        assert.equal(post.status, 405);
        assert.equal(post.headers.get("allow"), "GET, HEAD");

        const head = await fetch(`${server.url}/docs/assets/site.css`, { method: "HEAD" });
        assert.equal(head.status, 200);
        assert.equal(head.headers.get("content-length"), "14");
        assert.equal(await head.text(), "");
        const etag = head.headers.get("etag") ?? "";
        const again = await fetch(`${server.url}/docs/assets/site.css`, { headers: { "if-none-match": `W/${etag}` } });
        assert.equal(again.status, 304);
    } finally {
        await server.close();
    }
});

test("docs.serve: auto serves while the branding keeps the name, on serves anyway, off answers 404 everywhere; the started line says which", async () => {
    for (const [options, state] of [[{}, "served"], [{ branding: { name: "Reports" } }, "off"], [{ branding: { name: "Reports" }, docs: { serve: "on" } }, "served"], [{ docs: { serve: "off" } }, "off"]]) {
        const server = await withSite(options);
        try {
            const label = JSON.stringify(options);
            assert.equal(server.log.find((line) => line.msg === "started")?.docs, state, label);
            for (const path of ["/docs", "/docs/", "/docs/assets/site.css"]) {
                const status = (await fetch(`${server.url}${path}`, { redirect: "manual" })).status;
                assert.ok(state === "served" ? status !== 404 : status === 404, `${label} ${path}: ${status}`);
            }
        } finally {
            await server.close();
        }
    }
});

test("an installation without the site, as from npm: none on the started line, 404 under /docs", async () => {
    const empty = tempDir();
    assert.equal(await readDocsSite(empty), null, "a folder without index.html is no site");
    assert.equal(await readDocsSite(join(empty, "missing")), null);
    assert.equal(docsState({}, null), "none");
    const server = await restServer({}, { docsDir: empty });
    try {
        assert.equal(server.log.find((line) => line.msg === "started")?.docs, "none");
        assert.equal((await fetch(`${server.url}/docs/`)).status, 404);
    } finally {
        await server.close();
    }
});

test("the policy: a text in a script is allowed as a style only when it is a stylesheet", () => {
    const script = `x="${"word ".repeat(20)}";y='a{b:c}${"d".repeat(60)}';z='${SEARCH_CSS}';w=\`${SEARCH_CSS}\${q}\`;`;
    const policy = policyOf([], [script]);
    assert.ok(policy.includes(hashOf(SEARCH_CSS)));
    assert.equal(policy.match(/'sha256-/g)?.length, 1, "prose, a text that does not end with a rule and a template with ${} stay out");
});

test("check-config says what the server does with the docs", async () => {
    const text = async (options, docsDir) => (await checkConfig(options, { http: true, env: {}, name: "pivotkit-server", rest: true, docsDir })).text;
    assert.match(await text({}, site), /Documentation:\s+served at \/docs\/, without sign-in/);
    assert.match(await text({ branding: { name: "Reports" } }, site), /off: branding\.name is set and the pages name pivotkit; docs\.serve "on"\s+serves them anyway/);
    assert.match(await text({ docs: { serve: "off" } }, site), /off \(docs\.serve off\)/);
    assert.match(await text({ docs: { serve: "on" } }, tempDir()), /none: this installation has no documentation\s+pages/);
    assert.doesNotMatch(await text({}, tempDir()), /Documentation:/, "nothing to say without a site and without docs.serve");
});
