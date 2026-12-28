// The viewer page (record 0021): a live link opened on the server's own origin. GET of the link
// signs nobody in; the sign-in is the download links' (code flow with PKCE, state and nonce) against
// a local OpenID provider that checks PKCE for real; the callback reads the person's rights from the
// access token of the same answer and answers the page with a browser token for the link's source,
// parameters and access level. No session outlives it, the token is never in an address, a cookie
// or the log, and the person's access token never reaches the page. Stored titles and branding
// cannot break out of the page, whose policy allows no inline script or style.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkConfig, validateOptions } from "pivotkit-server";
import { ACCESS_PARAM } from "../src/link-access.js";
import { DOCS_SITE } from "../src/options/branding.js";
import { TEXTS, VIEWER_CSP } from "../src/viewer/pages.js";
import { ELEMENT_INSTALL, elementProblem, viewerAssets } from "../src/viewer/assets.js";
import { cookieJar } from "../src/downloads/tokens.js";
import { assertSignInCookie, call, factsOf, restServer, tempDir, untilReady, workspace } from "./helpers.js";
import { codeGrants } from "./auth/code-grants.js";
import { localIssuer } from "./auth/local-issuer.js";
import { until } from "../../../tests/until.js";

const PUBLIC = "https://reports.example.com";
const REST_RESOURCE = `${PUBLIC}/api/v1`;
const CLIENT_ID = "pivotkit-downloads";
const DL_KEY = "a-download-key-for-tests-that-is-long-enough-0123456789";
const BROWSER_KEY = "a-browser-key-of-the-test-0123456789abcdef";
const CSV = ["Region,Customer,Sales", "North,acme,10", "South,acme,20", "West,beta,7"].join("\n") + "\n";
/** A title and a name that try to leave their place in the page. */
const HOSTILE = `Sales </script><script>alert(1)</script> "><img src=x onerror=alert(2)> &amp; \u2028`;
/** branding.name takes 60 characters at most. */
const HOSTILE_NAME = `</script><script>alert(3)</script>"><img src=x onerror=1>`;

let provider;
/** The codes the provider gave out (auth/code-grants.js). */
let codes;

before(async () => {
    provider = await localIssuer();
    codes = codeGrants(provider, REST_RESOURCE);
});
after(() => provider.close());

/** Fake built files of the element and the page's own, so the tests do not need a build. */
function viewerFiles() {
    const dir = tempDir("viewer-files");
    mkdirSync(join(dir, "own"));
    mkdirSync(join(dir, "element", "chunks"), { recursive: true });
    writeFileSync(join(dir, "own", "viewer.js"), "// the page's script\n");
    writeFileSync(join(dir, "own", "viewer.css"), "body{}\n");
    writeFileSync(join(dir, "element", "index.js"), 'import "./chunks/a.js";\n');
    writeFileSync(join(dir, "element", "chunks", "a.js"), "export {};\n");
    writeFileSync(join(dir, "element", "secret.txt"), "not served\n");
    return { ownDir: join(dir, "own"), elementDir: join(dir, "element") };
}

/** A server with the viewer page on, its sign-in client the download links', its issuer loaded. */
async function viewerServer({ browser = {}, top = {}, rest = {}, files = viewerFiles() } = {}) {
    const dir = workspace({ "sales.csv": CSV });
    const server = await restServer(
        {
            sources: {
                sales: { title: HOSTILE, file: "data/sales.csv", link: `${PUBLIC}/live/sales`, policy: { fields: { Customer: "hide" } } },
                team: { title: "Team", load: async (params) => [{ Region: String(params.team), Sales: 1 }], params: { team: { type: "string" } }, link: `${PUBLIC}/live/team`, linkParams: ["team"], policy: { default: "show" } }
            },
            policy: { profiles: { staff: { records: ["sales", "team"], fields: { Region: "show", Sales: "show" } }, plain: { fields: { Region: "show" } } } },
            auth: { mode: "oauth", issuer: provider.url, resource: `${PUBLIC}/mcp`, allowInsecureIssuer: true, requiredScopes: ["pivotkit"], defaultProfile: "staff", groupProfiles: [{ group: "plain", profile: "plain" }] },
            output: { dir: "out", downloads: { key: { env: "DL_KEY" }, signIn: { clientId: CLIENT_ID, scopes: ["openid", "pivotkit"] } } },
            rest: { browser: { key: { env: "BROWSER_KEY" }, viewer: true, levels: ["me", "signedIn"], ...browser }, ...rest },
            branding: { name: HOSTILE_NAME },
            http: { publicUrl: PUBLIC },
            baseDir: dir,
            ...top
        },
        { env: { DL_KEY, BROWSER_KEY }, viewerFiles: files }
    );
    await untilReady(server, 100);
    const local = (url) => url.replace(PUBLIC, server.url);
    /** Starts the sign-in of a link: the redirect to the provider (after the issuer loaded). */
    const start = (link) =>
        until(async () => {
            const to = new URL(link, PUBLIC);
            const r = await fetch(`${server.url}/live/_/sign-in?to=${encodeURIComponent(to.pathname + to.search)}`, { redirect: "manual" });
            return r.status !== 503 && r;
        }, { message: "the sign-in issuer did not load", tries: 100, every: 30 });
    const callback = (code, state, cookie, headers = {}) => fetch(`${server.url}/live/_/callback?code=${encodeURIComponent(code)}&state=${encodeURIComponent(state)}`, { headers: { cookie, ...headers } });
    return { server, dir, local, start, callback };
}

/** The provider's sign-in page, as a person passes it: a code for `sub`, with what `grant` changes. */
function signInAt(location, sub, grant = {}) {
    const url = new URL(location);
    const p = Object.fromEntries(url.searchParams);
    assert.equal(url.origin + url.pathname, `${provider.url}/authorize`);
    assert.equal(p.redirect_uri, `${PUBLIC}/live/_/callback`);
    assert.equal(p.client_id, CLIENT_ID);
    assert.equal(p.code_challenge_method, "S256");
    assert.equal(p.scope, "openid pivotkit");
    const code = randomBytes(16).toString("base64url");
    codes.set(code, { clientId: p.client_id, redirectUri: p.redirect_uri, challenge: p.code_challenge, nonce: p.nonce, sub, scope: "pivotkit", ...grant });
    return { code, state: p.state };
}

const cookieOf = (response) => (response.headers.get("set-cookie") ?? "").split(";")[0];

/** The page's data block, as its script reads it. */
function dataOf(html) {
    const m = /<script type="application\/json" id="pk-live">([^<]*)<\/script>/.exec(html);
    assert.ok(m, "the page has its data block");
    return JSON.parse(m[1]);
}

/** Signs `sub` in for a link: the callback's answer and its page's data. */
async function signedIn(viewer, link, sub, grant) {
    const redirect = await viewer.start(link);
    assert.equal(redirect.status, 302);
    const { code, state } = signInAt(/** @type {string} */ (redirect.headers.get("location")), sub, grant);
    const page = await viewer.callback(code, state, cookieOf(redirect));
    const html = await page.text();
    return { redirect, page, html, data: dataOf(html), code, state };
}

test("viewer: the link's page signs nobody in; the sign-in's callback answers the report's page with a browser token for the link's source and parameters", async () => {
    const viewer = await viewerServer();
    const { server } = viewer;
    try {
        // the link itself: a page that starts nothing and names nothing of the source
        for (const method of ["GET", "HEAD"]) {
            const opened = await fetch(`${server.url}/live/team?team=north`, { method });
            assert.equal(opened.status, 200);
            assert.equal(opened.headers.get("content-security-policy"), VIEWER_CSP);
            assert.equal(opened.headers.get("cache-control"), "no-store");
            assert.equal(opened.headers.get("referrer-policy"), "no-referrer");
            assert.equal(opened.headers.get("set-cookie"), null, "opening a link starts no sign-in");
            if (method === "GET") {
                const html = await opened.text();
                assert.deepEqual(dataOf(html), { lang: "en", step: "start" });
                assert.doesNotMatch(html, /Team/, "the report's title shows only after the sign-in");
            }
        }

        const before = Date.now();
        const { redirect, page, html, data, code, state } = await signedIn(viewer, "/live/team?team=north", "alice");
        assertSignInCookie(redirect.headers.get("set-cookie"), "__Host-pivotkit-live", 600, before, Date.now());
        assert.equal(page.status, 200);
        assert.equal(page.headers.get("content-security-policy"), VIEWER_CSP);
        assert.equal(page.headers.get("cache-control"), "no-store");
        assert.match(page.headers.get("set-cookie") ?? "", /^__Host-pivotkit-live=; Max-Age=0/, "no session outlives the sign-in");
        assert.equal(data.step, "report");
        assert.equal(data.to, "/live/team?team=north");
        assert.equal(data.source, "team");
        assert.deepEqual(data.params, ["team"]);
        // the report's words for a sign-in that ended: Sign in again, as this page says it
        assert.deepEqual(data.texts, TEXTS.en.report);
        assert.equal(data.texts.expired.action, TEXTS.en.again);
        assert.match(html, /<h1 class="title">Team<\/h1>/);
        assert.match(data.token.token, /^[A-Za-z0-9_-]+\.\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/, "a browser token (an encrypted JWT)");
        assert.doesNotMatch(html, /eyJhbGciOiJSUzI1Ni/, "the person's access token never reaches the page");

        // the token reads this source with the link's parameters, and nothing else
        const rows = await call(`${server.api}/sources/records`, { token: data.token.token, body: { source: "team", params: { team: "north" } } });
        assert.equal(rows.status, 200, JSON.stringify(rows.data));
        assert.equal((await call(`${server.api}/sources/records`, { token: data.token.token, body: { source: "team", params: { team: "south" } } })).status, 403);
        assert.equal((await call(`${server.api}/sources`, { token: data.token.token })).status, 401);

        // the log: the token's id, never the token, a code, a state or a cookie
        const line = server.log.find((l) => l.event === "viewer" && l.ok === true);
        assert.ok(line, JSON.stringify(server.log.filter((l) => l.event === "viewer")));
        assert.match(String(line.token), /^[A-Za-z0-9_-]{8,}$/);
        const logged = JSON.stringify(server.log);
        assert.equal(logged.includes(data.token.token), false);
        assert.equal(logged.includes(cookieOf(redirect).split("=")[1]), false);

        // the state is used once: replayed with the cookie from before the callback, it is refused
        const replay = await viewer.callback(code, state, cookieOf(redirect));
        assert.equal(replay.status, 400);
        assert.equal(dataOf(await replay.text()).answer, "SIGN_IN_STALE");
        // marked in this process, never in the output directory: nothing there for the download links' sweep
        const markers = join(viewer.dir, "out", ".pivotkit-downloads");
        assert.deepEqual(existsSync(markers) ? readdirSync(markers).filter((f) => f.endsWith(".state")) : [], []);
        // a download's sign-in never completes here: each route has its own cookie
        assert.equal((await viewer.callback(code, state, cookieOf(redirect).replace("pivotkit-live", "pivotkit-dl"))).status, 400);
    } finally {
        await server.close();
    }
});

test("viewer: a link only for its maker, opened by another person, says it is not shared with this account; the person's rights decide the rest", async () => {
    const viewer = await viewerServer();
    const { server } = viewer;
    try {
        const made = await call(`${server.api}/views/link`, { token: await provider.token({ claims: { client_id: "host-app" }, aud: REST_RESOURCE, sub: "ana" }), body: { source: "sales", view: { rows: ["Region"] }, access: { level: "me" } } });
        assert.equal(made.status, 200, JSON.stringify(made.data));
        const link = new URL(made.data.url);
        assert.equal(link.origin + link.pathname, `${PUBLIC}/live/sales`);
        assert.ok(link.searchParams.get(ACCESS_PARAM));
        const to = link.pathname + link.search;

        const ana = await signedIn(viewer, to, "ana");
        assert.ok(ana.data.token?.token, JSON.stringify(ana.data));
        const bob = await signedIn(viewer, to, "bob");
        assert.equal(bob.page.status, 200, "the page shows the report's state");
        assert.equal(bob.data.token, undefined);
        assert.equal(bob.data.problem.code, "NOT_ALLOWED");
        assert.equal(bob.data.problem.linkAccess, "refused");
        assert.ok(bob.data.problem.requestId);
        // the refused person learns nothing of the report beyond the link they hold: no title, no
        // parameters of the source, no text of the refusal (the report shows its own)
        assert.doesNotMatch(bob.html, /class="title"/);
        assert.deepEqual([bob.data.source, bob.data.params, bob.data.texts], [undefined, undefined, undefined]);
        assert.deepEqual(Object.keys(bob.data.problem).sort(), ["code", "linkAccess", "requestId", "status"]);
        assert.equal(bob.data.problem.status, 403);
        // a person whose profile reads no rows is refused by their rights, with or without the link
        const plain = await signedIn(viewer, "/live/sales", "carol", { groups: ["plain"] });
        assert.equal(plain.data.problem.code, "NOT_ALLOWED");
        assert.equal(plain.data.problem.linkAccess, undefined);
    } finally {
        await server.close();
    }
});

test("viewer: an access token the REST service refuses, a missing one, or one of another person gives no browser token", async () => {
    const viewer = await viewerServer();
    const { server } = viewer;
    try {
        // another audience: the sign-in client's token is not one for this service
        const audience = await signedIn(viewer, "/live/sales", "alice", { aud: "someone-else" });
        assert.deepEqual([audience.data.failed, audience.data.token, audience.data.texts], [true, undefined, undefined]);
        // no access token in the answer: the operator's setup, on the log as a warning
        const none = await signedIn(viewer, "/live/sales", "alice", { access: null });
        assert.equal(none.data.failed, true);
        assert.ok(server.log.some((l) => l.level === "warn" && /gave no access token/.test(l.message)));
        // without the service's scope: refused by the person's rights
        const scope = await signedIn(viewer, "/live/sales", "alice", { scope: "openid" });
        assert.equal(scope.data.problem.code, "INSUFFICIENT_SCOPE");
        // the page gets the code, never the refusal's text, which names the service's scopes
        assert.deepEqual(Object.keys(scope.data.problem).sort(), ["code", "requestId", "status"]);
        assert.doesNotMatch(scope.html, /pivotkit|"detail"|"title"/, "the required scope's name and the refusal's text stay out");
        assert.deepEqual([scope.data.source, scope.data.params], [undefined, undefined]);
        assert.ok(server.log.some((l) => l.event === "viewer" && l.code === "INSUFFICIENT_SCOPE" && l.reason), "the log keeps why");
        // the access token names another person than the ID token: never read with either
        const crossed = await signedIn(viewer, "/live/sales", "alice", { accessSub: "mallory" });
        assert.equal(crossed.data.failed, true);
        assert.ok(server.log.some((l) => l.event === "viewer" && l.reason === "subject"));
    } finally {
        await server.close();
    }
});

test("viewer: stored titles and branding are escaped in every page; the sign-in takes back only a link of this page; files only from the list", async () => {
    const viewer = await viewerServer();
    const { server } = viewer;
    try {
        const { html } = await signedIn(viewer, "/live/sales", "alice");
        for (const page of [html, await (await fetch(`${server.url}/live/sales`)).text(), await (await fetch(`${server.url}/live/_/callback?state=x`)).text()]) {
            assert.doesNotMatch(page, /<script>alert/);
            assert.doesNotMatch(page, /<img src=x/);
            assert.doesNotMatch(page, /<script(?![^>]*(?:type="module" src="\/live\/_\/viewer\.js"|type="application\/json" id="pk-live"))/, "the page's only scripts are its file and its data block");
            assert.doesNotMatch(page, /<style|style=/, "no inline style");
            assert.equal(page.match(/<\/script>/g)?.length, 2, "no text closes the data block");
        }
        // the link's query is the person's text in the data block: it cannot end the block or start markup
        const hostileTo = "/live/sales?x=</script><script>alert(9)</script>&y=<!--&z=%E2%80%A8";
        // as a hand-made request sends it: a browser would encode the "<"
        const raw = await fetch(`${server.url}/live/_/sign-in?to=${encodeURIComponent(hostileTo)}`, { redirect: "manual" });
        const grant = signInAt(/** @type {string} */ (raw.headers.get("location")), "alice");
        const blockHtml = await (await viewer.callback(grant.code, grant.state, cookieOf(raw))).text();
        assert.equal(dataOf(blockHtml).to, hostileTo);
        assert.equal(blockHtml.match(/<\/script>/g)?.length, 2);
        assert.doesNotMatch(blockHtml, /<!--|alert\(9\)<\/script>/);
        assert.match(html, /<h1 class="title">Sales &#60;\/script&#62;&#60;script&#62;alert\(1\)&#60;\/script&#62; &#34;&#62;&#60;img/);
        // the sign-in returns to a page of this route only: never another address
        for (const to of ["https://evil.example/live/sales", "//evil.example/live/sales", "/live/../api/v1/sources", "/live/_/callback", "/downloads/x", "/live/sales#x"]) {
            const r = await fetch(`${server.url}/live/_/sign-in?to=${encodeURIComponent(to)}`, { redirect: "manual" });
            assert.equal(r.status, 404, to);
            assert.equal(r.headers.get("location"), null);
        }
        // a link too long for the sign-in's cookie: said as such, before any sign-in starts
        const long = await fetch(`${server.url}/live/_/sign-in?to=${encodeURIComponent(`/live/sales?${"a".repeat(2100)}`)}`, { redirect: "manual" });
        assert.equal(long.status, 414);
        assert.equal(long.headers.get("location"), null);
        assert.equal(long.headers.get("set-cookie"), null);
        assert.match(await long.text(), /Link too long/);
        assert.ok(server.log.some((l) => l.event === "viewer" && l.status === 414));
        // the page takes no body
        const large = await fetch(`${server.url}/live/sales`, { method: "POST", body: "x".repeat(2048) });
        assert.equal(large.status, 413);
        const refused = server.log.find((l) => l.event === "refused" && l.status === 413);
        assert.deepEqual([refused.path, refused.limit, refused.max, refused.size], ["/live", "body", 1024, 2048]);
        // files: the page's own and the element's built ones, nothing else
        for (const [path, status] of [["/live/_/viewer.js", 200], ["/live/_/viewer.css", 200], ["/live/_/element/index.js", 200], ["/live/_/element/chunks/a.js", 200], ["/live/_/element/secret.txt", 404], ["/live/_/element/../own/viewer.js", 404], ["/live/_/element/%2e%2e/own/viewer.js", 404]]) {
            const r = await fetch(`${server.url}${path}`);
            assert.equal(r.status, status, path);
            if (status === 200) {
                assert.match(r.headers.get("content-type") ?? "", /^text\/(javascript|css)/);
                assert.equal(r.headers.get("x-content-type-options"), "nosniff");
            }
        }
        // the names carry no version: asked again on every use, 304 while the file is the same
        const first = await fetch(`${server.url}/live/_/element/index.js`);
        assert.equal(first.headers.get("cache-control"), "no-cache");
        const etag = first.headers.get("etag") ?? "";
        assert.match(etag, /^"[A-Za-z0-9_-]{27}"$/);
        const same = await fetch(`${server.url}/live/_/element/index.js`, { headers: { "if-none-match": `W/${etag}` } });
        assert.equal(same.status, 304);
        assert.equal(await same.text(), "");
        const other = await fetch(`${server.url}/live/_/element/index.js`, { headers: { "if-none-match": '"an-older-build"' } });
        assert.equal(other.status, 200);
        assert.notEqual((await fetch(`${server.url}/live/_/element/chunks/a.js`)).headers.get("etag"), etag, "each file its own");
        // a POST is not the page's
        assert.equal((await fetch(`${server.url}/live/sales`, { method: "POST" })).status, 405);
        // German where the browser's first language is
        const de = await fetch(`${server.url}/live/sales`, { headers: { "accept-language": "de-DE,de;q=0.9,en;q=0.5" } });
        assert.match(await de.text(), /<html lang="de">.*Sie werden angemeldet/s);
    } finally {
        await server.close();
    }
});

test("viewer: the operator's colours are a file of the page, brand.css; the support link is at the report's top right and above a message's request id", async () => {
    const support = { name: `</a><script>alert(4)</script>"><img src=x>`, url: "https://intranet.example/help?a=1&b=2" };
    const colors = { light: { accent: "#0b6e4f", accentText: "#ffffff" }, dark: { accent: "#5fd6ac", accentText: "#0d1117" } };
    const viewer = await viewerServer({ top: { branding: { name: HOSTILE_NAME, colors, support } } });
    const { server } = viewer;
    const line = (lang) => `<p class="support">${lang}: <a href="https://intranet.example/help?a=1&#38;b=2" target="_blank" rel="noopener">&#60;/a&#62;&#60;script&#62;alert(4)&#60;/script&#62;&#34;&#62;&#60;img src=x&#62;<span class="hidden"> (${lang === "Help" ? "opens in a new tab" : "öffnet in einem neuen Tab"})</span></a></p>`;
    try {
        const { html } = await signedIn(viewer, "/live/sales", "alice");
        assert.ok(html.includes('<link rel="stylesheet" href="/live/_/viewer.css"><link rel="stylesheet" href="/live/_/brand.css">'), "brand.css after the page's own style");
        assert.match(html, new RegExp(`<h1 class="title">[^<]*</h1>${line("Help").replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}</header>`), "the support link ends the header");
        assert.doesNotMatch(html, /<script>alert\(4\)|<img src=x/);
        assert.doesNotMatch(html, /<style|style=/, "still no inline style");
        const css = await fetch(`${server.url}/live/_/brand.css`);
        assert.equal(css.status, 200);
        assert.match(css.headers.get("content-type") ?? "", /^text\/css/);
        assert.equal(css.headers.get("x-content-type-options"), "nosniff");
        const text = await css.text();
        assert.match(text, /:root\{--accent:#0b6e4f;--on-accent:#ffffff\}/);
        assert.match(text, /pivot-report:not\(\[data-pk-theme="dark"\]\)\{--pk-accent:#0b6e4f;--pk-accent-text:#ffffff;--pk-focus:#0b6e4f;/);
        assert.match(text, /pivot-report\[data-pk-theme="dark"\]\{--pk-accent:#5fd6ac;--pk-accent-text:#0d1117;/);
        assert.equal((await fetch(`${server.url}/live/_/brand.css`, { headers: { "if-none-match": css.headers.get("etag") ?? "" } })).status, 304);
        // a message page: the support above the request id, the header without it
        const failed = await (await fetch(`${server.url}/live/_/callback?state=x`)).text();
        assert.ok(failed.includes(line("Help")), "a message page names the support");
        assert.doesNotMatch(failed.slice(0, failed.indexOf("</header>")), /class="support"/);
        // in German
        const de = await (await fetch(`${server.url}/live/_/callback?state=x`, { headers: { "accept-language": "de" } })).text();
        assert.ok(de.includes(line("Hilfe")));
    } finally {
        await server.close();
    }
    const unavailable = await viewerServer({ top: { branding: { name: "Example Co.", support } }, files: { ownDir: viewerFiles().ownDir, elementDir: null } });
    try {
        const page = await (await fetch(`${unavailable.server.url}/live/sales`)).text();
        assert.match(page, /<p class="support">Help: .*<\/p><p class="ref">Request id: /, "above the request id");
        assert.doesNotMatch(page, /brand\.css/, "no colours, no file");
        assert.equal((await fetch(`${unavailable.server.url}/live/_/brand.css`)).status, 404);
    } finally {
        await unavailable.server.close();
    }
    // without branding.colors and branding.support the page is as before
    const plain = await viewerServer();
    try {
        const { html } = await signedIn(plain, "/live/sales", "alice");
        assert.doesNotMatch(html, /brand\.css|class="support"/);
    } finally {
        await plain.server.close();
    }
});

test("viewer: the report's page names the operator's schema address for the view files it saves, and none without branding.schemaUrl", async () => {
    for (const [branding, schema] of [[{ schemaUrl: "http://reports.intranet/schema/" }, "http://reports.intranet/schema/view-file-2.json"], [{ name: "Team" }, undefined]]) {
        const viewer = await viewerServer({ top: { branding } });
        try {
            assert.equal((await signedIn(viewer, "/live/sales", "alice")).data.schema, schema);
            assert.equal(dataOf(await (await fetch(`${viewer.server.url}/live/sales`)).text()).schema, undefined, "no report before the sign-in");
        } finally {
            await viewer.server.close();
        }
    }
});

test("viewer: rest.browser.unchangedCsv false tells the report's page to offer the guarded CSV only; on by default", async () => {
    for (const [browser, unchangedCsv] of [[{ unchangedCsv: false }, false], [{ unchangedCsv: true }, undefined], [{}, undefined]]) {
        const viewer = await viewerServer({ browser });
        try {
            assert.equal((await signedIn(viewer, "/live/sales", "alice")).data.unchangedCsv, unchangedCsv);
        } finally {
            await viewer.server.close();
        }
    }
});

test("rest.browser.unchangedCsv takes true or false only", () => {
    const options = (unchangedCsv) => ({ auth: { mode: "token", tokens: [{ name: "a", env: "A" }] }, rest: { browser: { unchangedCsv } } });
    for (const value of ["false", "off", 0, null, {}]) {
        assert.throws(() => validateOptions(options(value)), /rest\.browser\.unchangedCsv/, JSON.stringify(value));
    }
    validateOptions(options(false));
    validateOptions(options(true));
});

test("viewer: the report's help links follow branding.docsUrl: the operator's base, none for null, pivotkit's site by default; refused pages too", async () => {
    const cases = [
        { docsUrl: undefined, docs: undefined },
        { docsUrl: "https://docs.intranet.example/pivot", docs: "https://docs.intranet.example/pivot/" },
        { docsUrl: "http://docs.intranet/", docs: "http://docs.intranet/" },
        { docsUrl: null, docs: false }
    ];
    for (const { docsUrl, docs } of cases) {
        const viewer = await viewerServer({ top: { branding: { name: HOSTILE_NAME, ...(docsUrl === undefined ? {} : { docsUrl }) } } });
        const { server } = viewer;
        try {
            const shown = await signedIn(viewer, "/live/sales", "alice");
            assert.ok(shown.data.token, "signed in");
            assert.equal(shown.data.docs, docs, `docsUrl ${docsUrl}`);
            assert.equal("docs" in shown.data, docs !== undefined, "the default leaves the report's own");
            assert.equal(shown.page.headers.get("content-security-policy"), VIEWER_CSP);
            if (docsUrl === null) {
                assert.ok(!shown.html.includes(DOCS_SITE), "no link to pivotkit's site on the page");
            }
            // a refused person's report shows the refusal, with the same help
            const refused = await signedIn(viewer, "/live/sales", "alice", { scope: "openid" });
            assert.equal(refused.data.problem.code, "INSUFFICIENT_SCOPE");
            assert.equal(refused.data.docs, docs);
            // the pages before the sign-in and the messages hold no report: nothing to name
            assert.equal("docs" in dataOf(await (await fetch(`${server.url}/live/sales`)).text()), false);
            assert.equal("docs" in dataOf(await (await fetch(`${server.url}/live/_/callback?state=x`)).text()), false);
        } finally {
            await server.close();
        }
    }
});

test("viewer: a long link signs in; parallel sign-ins keep the newest in a cookie a browser keeps", async () => {
    const viewer = await viewerServer();
    const { server } = viewer;
    try {
        const long = (n) => `/live/team?team=north&x${n}=${"a".repeat(2030)}`.slice(0, 2048);
        const alone = await signedIn(viewer, long(0), "alice");
        assert.equal(alone.data.to, long(0));
        assert.ok(alone.data.token?.token);
        // three tabs sign in at once: the browser sends the cookie of the ones before
        let cookie = "";
        const started = [];
        for (const n of [1, 2, 3]) {
            const r = await fetch(`${server.url}/live/_/sign-in?to=${encodeURIComponent(long(n))}`, { redirect: "manual", headers: { cookie } });
            assert.equal(r.status, 302);
            const set = r.headers.get("set-cookie") ?? "";
            assert.ok(set.split(";")[0].length <= 4096, `the cookie fits a browser: ${set.length}`);
            cookie = cookieOf(r);
            started.push(signInAt(/** @type {string} */ (r.headers.get("location")), "alice"));
        }
        // the newest completes; the oldest made room for it
        const newest = dataOf(await (await viewer.callback(started[2].code, started[2].state, cookie)).text());
        assert.equal(newest.to, long(3));
        assert.ok(newest.token?.token);
        assert.equal((await viewer.callback(started[0].code, started[0].state, cookie)).status, 400);
    } finally {
        await server.close();
    }
});

test("viewer: a sign-in counts against the person's REST rate limit, as the exchange route does", async () => {
    const viewer = await viewerServer({ rest: { rateLimit: { perMinute: 1, burst: 1 } } });
    const { server } = viewer;
    try {
        const first = await signedIn(viewer, "/live/sales", "alice");
        assert.ok(first.data.token?.token, JSON.stringify(first.data));
        const second = await signedIn(viewer, "/live/sales", "alice");
        assert.equal(second.data.token, undefined);
        assert.equal(second.data.problem.code, "RATE_LIMITED");
        assert.equal(second.data.problem.status, 429);
        assert.ok(Number.isFinite(second.data.problem.retryAfter), "the report waits as the server says");
        // counted per person: another one still gets a token
        assert.ok((await signedIn(viewer, "/live/sales", "bob")).data.token?.token);
    } finally {
        await server.close();
    }
});

test("viewer: an entry too large for the sign-in's cookie alone is dropped, not sent in a cookie a browser refuses", async () => {
    const jar = cookieJar(async () => ({ cookie: Buffer.alloc(32, 1) }), true, "live");
    const x = Math.floor(Date.now() / 1000) + 600;
    assert.match(await jar.write({ a: { x, to: "a".repeat(5000) } }), /^__Host-pivotkit-live=; Max-Age=0/);
    const kept = await jar.write({ a: { x: x - 1, to: "a".repeat(5000) }, b: { x, to: "b" } });
    assert.ok(kept.split(";")[0].length <= 4096);
    assert.deepEqual(Object.keys(await jar.read(new Request("https://x/", { headers: { cookie: kept.split(";")[0] } }))), ["b"]);
});

// #1093: a version outside the range may work; the warning says it is untested, never that it cannot read rows
test("viewer: a pivotkit-element outside the range pivotkit-server was tested with is named as untested, with both versions", () => {
    const dir = tempDir("old-element");
    writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "pivotkit-element", version: "0.1.0" }));
    const range = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).peerDependencies["pivotkit-element"];
    const text = String(elementProblem(join(dir, "package.json")));
    assert.equal(text, `pivotkit-element 0.1.0 is installed; this pivotkit-server was tested with ${range}. The viewer page may work, but it is not tested with this version: if its reports show no rows, ${ELEMENT_INSTALL}`);
    assert.doesNotMatch(text, /cannot read rows/);
    // the one of this repository is in the range
    assert.equal(elementProblem(fileURLToPath(new URL("../../pivotkit-element/package.json", import.meta.url))), null);
    assert.equal(elementProblem(null), null, "not installed: viewerAssets says so");
});

// #1060: the command names the range pivotkit-server takes (a plain install can be newer than an older
// server takes) and --global, where pivotkit-server is often installed
test("check-config: without pivotkit-element it names the install command with the range of the peer dependency, --global and the docs", async () => {
    const range = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).peerDependencies["pivotkit-element"];
    const command = `install it where pivotkit-server is installed: npm install pivotkit-element@"${range}" (add --global if pivotkit-server is installed globally)`;
    assert.equal(ELEMENT_INSTALL, command);
    const options = {
        sources: { sales: { file: "data/sales.csv" } },
        policy: { profiles: { staff: { records: ["sales"] } } },
        auth: { mode: "oauth", issuer: "https://idp.example.com", resource: `${PUBLIC}/mcp`, defaultProfile: "staff" },
        output: { dir: "out", downloads: { signIn: { clientId: "pivotkit-web", scopes: ["openid", "pivotkit"] } } },
        rest: { browser: { viewer: true, key: { env: "BROWSER_KEY" } } },
        http: { publicUrl: PUBLIC },
        baseDir: workspace({ "sales.csv": CSV })
    };
    // the page's files from directories of the test's own: the result does not depend on whether
    // this workspace's pivotkit-element is built
    const run = async (given, viewerFiles) => factsOf((await checkConfig(given, { http: true, rest: true, env: { BROWSER_KEY }, name: "pivotkit-server", viewerFiles })).text).split("\n");
    const without = { ownDir: viewerFiles().ownDir, elementDir: null };
    const missing = `WARNING (Browser path): the viewer page needs pivotkit-element and answers 503 until it is there; ${command}`;
    const said = await run(options, without);
    assert.ok(said.includes(`${missing}; see ${DOCS_SITE}reference/records/#records-viewer`), said.join("\n"));
    const undocumented = await run({ ...options, branding: { docsUrl: null } }, without);
    assert.ok(undocumented.includes(missing), undocumented.join("\n"));
    const installed = await run(options, viewerFiles());
    assert.ok(!installed.some((l) => /needs pivotkit-element/.test(l)), installed.join("\n"));
});

test("viewer: the page's own files and pivotkit-element's built ones, from where they are installed", async () => {
    const assets = await viewerAssets();
    for (const name of ["viewer.js", "viewer.css"]) {
        const file = await assets.answer(name, true);
        assert.equal(file?.status, 200, name);
    }
    // the element is a workspace package here; built only after npm run build:playground
    const built = existsSync(new URL("../../pivotkit-element/dist/index.js", import.meta.url));
    assert.equal(assets.ready, built);
    assert.equal((await assets.answer("element/index.js", true))?.status ?? 404, built ? 200 : 404);
    assert.equal(await assets.answer("element/import-worker.js", true), null, "the import worker is not the page's");
});

test("viewer: a file that cannot be read for a moment is read again by the next request", async () => {
    const dir = tempDir("viewer-reread");
    writeFileSync(join(dir, "viewer.js"), "// one");
    const assets = await viewerAssets({ ownDir: dir, elementDir: null });
    rmSync(join(dir, "viewer.js"));
    await assert.rejects(assets.answer("viewer.js", false), { code: "ENOENT" });
    writeFileSync(join(dir, "viewer.js"), "// two");
    const again = await assets.answer("viewer.js", false);
    assert.equal(await again?.text(), "// two");
});

test("viewer: off by default; without pivotkit-element the page says it is not available; the options need the sign-in client", async () => {
    const off = await restServer({ sources: { sales: { file: "data/sales.csv" } }, baseDir: workspace({ "sales.csv": CSV }) });
    try {
        assert.equal((await fetch(`${off.url}/live/sales`)).status, 404);
    } finally {
        await off.close();
    }
    const viewer = await viewerServer({ files: { ownDir: viewerFiles().ownDir, elementDir: null } });
    try {
        const r = await fetch(`${viewer.server.url}/live/sales`);
        assert.equal(r.status, 503);
        assert.match(await r.text(), /This server cannot show reports in the browser yet/);
        assert.ok(viewer.server.log.some((l) => l.level === "warn" && /pivotkit-element is not installed/.test(l.message) && l.message.endsWith(ELEMENT_INSTALL)));
    } finally {
        await viewer.server.close();
    }
    assert.throws(() => validateOptions({ auth: { mode: "token", tokens: [{ name: "a", env: "A" }] }, rest: { browser: { viewer: true } } }), /rest\.browser\.viewer: needs auth\.mode "oauth" and output\.downloads\.signIn\.clientId/);
    assert.throws(() => validateOptions({ auth: { mode: "oauth", issuer: "https://idp.example.com", resource: "https://reports.example.com/mcp" }, output: { downloads: { bind: "once", signIn: { clientId: "c" } } }, http: { publicUrl: "http://reports.example.com" }, rest: { browser: { viewer: true } } }), /rest\.browser\.viewer: needs http\.publicUrl with https:\/\//);
});

test("check-config: the viewer page's address, what to register at the provider, what its sign-in asks for", async () => {
    const options = {
        sources: { sales: { file: "data/sales.csv", link: `${PUBLIC}/live/sales` } },
        policy: { profiles: { staff: { records: ["sales"] } } },
        auth: { mode: "oauth", issuer: "https://idp.example.com", resource: `${PUBLIC}/mcp`, defaultProfile: "staff" },
        output: { dir: "out", downloads: { signIn: { clientId: "pivotkit-web", scopes: ["openid", "pivotkit"] } } },
        rest: { browser: { viewer: true, key: { env: "BROWSER_KEY" } } },
        branding: { support: { name: "IT Service Desk", url: "https://intranet.example/help" } },
        http: { publicUrl: PUBLIC, trustProxy: true },
        baseDir: workspace({ "sales.csv": CSV })
    };
    const text = factsOf((await checkConfig(options, { http: true, rest: true, env: { BROWSER_KEY }, name: "pivotkit-server" })).text);
    assert.match(text, /^ {2}viewer page: https:\/\/reports\.example\.com\/live\/<source> \(rest\.browser\.viewer\); a source's link opens it when it is that address\n {4}register https:\/\/reports\.example\.com\/live\/_\/callback at the provider for the client pivotkit-web\n {4}the sign-in asks for openid pivotkit \(output\.downloads\.signIn\.scopes\): its access token must be one the REST service accepts: its aud in rest\.audience, with rest\.requiredScopes$/m);
    assert.doesNotMatch(text, /http\.enable|does not ask for|rest\.browser\.viewer is off|trustProxy is off/);
    assert.match(text, /support: IT Service Desk, https:\/\/intranet\.example\/help \(on the viewer page\)/);

    // the page's CSV: said where the operator leaves the unchanged one out, a warning where no page has it
    assert.doesNotMatch(text, /unchangedCsv/);
    const report = async (browser) => factsOf((await checkConfig({ ...options, sources: { sales: { file: "data/sales.csv" } }, rest: { browser: { key: { env: "BROWSER_KEY" }, unchangedCsv: false, ...browser } } }, { http: true, rest: true, env: { BROWSER_KEY }, name: "pivotkit-server" })).text);
    assert.match(await report({ viewer: true }), /^ {4}its Export menu has only the CSV with the guard against formulas \(rest\.browser\.unchangedCsv is off\)$/m);
    assert.match(await report({}), /WARNING \(Browser path\): rest\.browser\.unchangedCsv acts on the viewer page only, and rest\.browser\.viewer is off/);

    // behind the proxy of an https address without http.trustProxy: all sign-ins share the proxy's address
    const proxied = factsOf((await checkConfig({ ...options, http: { publicUrl: PUBLIC } }, { http: true, rest: true, env: { BROWSER_KEY }, name: "pivotkit-server" })).text);
    assert.match(proxied, /WARNING \(Browser path\): http\.trustProxy is off behind the proxy of https:\/\/reports\.example\.com: every person's sign-in on the viewer page counts as the proxy's address, so all of them share its 20 sign-ins a minute; set http\.trustProxy when the proxy writes X-Forwarded-For/);

    // not served, a sign-in without the REST service's scopes
    const unserved = factsOf((await checkConfig({ ...options, rest: { ...options.rest, requiredScopes: ["pivotkit", "reports.read"] } }, { http: true, rest: false, env: { BROWSER_KEY }, name: "pivotkit-server" })).text);
    assert.match(unserved, /WARNING \(Browser path\): the viewer page is part of the REST service, which this server does not serve \(http\.enable\)/);
    assert.match(unserved, /WARNING \(Browser path\): output\.downloads\.signIn\.scopes does not ask for reports\.read \(rest\.requiredScopes\)/);

    // a source's link to the page while it is off, with the browser path on or off
    const off = { ...options, rest: { browser: { key: { env: "BROWSER_KEY" } } } };
    for (const given of [off, { ...off, rest: {}, policy: { profiles: { staff: {} } } }]) {
        const said = factsOf((await checkConfig(given, { http: true, rest: true, env: { BROWSER_KEY }, name: "pivotkit-server" })).text);
        assert.match(said, /WARNING \(Browser path\): the link of sales is an address of the viewer page \(\/live\/<source>\), but rest\.browser\.viewer is off: the link answers 404/);
    }
});

test("the report's words on the viewer page: English and German have the same keys and placeholders, and the button says Sign in again", () => {
    /** Each text's key path with its placeholders. */
    const holes = (o, at = "") => Object.entries(o).flatMap(([k, v]) => (typeof v === "string" ? [`${at}${k}:${(v.match(/\{\w+\}/g) ?? []).join("")}`] : holes(v, `${at}${k}.`)));
    assert.deepEqual(holes(TEXTS.de.report), holes(TEXTS.en.report));
    for (const lang of /** @type {const} */ (["en", "de"])) {
        assert.equal(TEXTS[lang].report.expired.action, TEXTS[lang].again);
    }
});
