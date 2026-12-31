// pivotkit-server's viewer page in a real browser (record 0021): a live link opened at /live/<source>,
// the sign-in at a local OpenID provider whose sign-in page lets the person in at once (the code
// flow with PKCE, checked for real), and the report on the server's own origin with its rows. Under
// the page's own Content-Security-Policy header: no violation in any engine. The link's view comes
// back after the sign-in, the address never holds the token, the page's data block is gone once read.
// A sign-in that ended says so and waits for Sign in again, which keeps the person's view; the
// report's other link opens with its own view.
// Then the states: a link not shared with this account, a cancelled sign-in and its Sign in again,
// in German too; light and dark, wide and at 390 px, every text 4.5:1 or more. The operator's colours
// and support link (branding.colors, branding.support): the page and its report take the accent,
// under the same policy. With PIVOTKIT_SHOTS_DIR set, that test saves its Chromium screenshots there.
// The report's help links to the operator's documentation (branding.docsUrl), or nowhere with null.
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { SignJWT } from "jose";
import { encodeViewLink } from "pivotkit-core/link";
import { restServer } from "../../packages/pivotkit-server/test/helpers.js";
import { TEXTS as VIEWER } from "../../packages/pivotkit-server/src/viewer/pages.js";
import { fill } from "../../packages/pivotkit-react/src/labels.js";
import { withViewerIssuer } from "../viewer-issuer.js";
import { DE, TEXTS, animationsSettled, expect, test, textOf, toolbar, watchConsole } from "./fixtures.js";
import { HELP_TOPICS } from "../../packages/pivotkit-react/src/help-topics.js";
import { measure, rgb } from "./report-contrast.js";
import { removeTempDirs, tempDir } from "../temp-dir.js";

test.afterAll(removeTempDirs);

/** What a browser logs for a page the server answers with an error on purpose (a cancelled sign-in, a refusal). */
const REFUSED_PAGE = /^Failed to load resource: the server responded with a status of 40[034] \(.+\)$/;
/**
 * Firefox's warning when Playwright's driver evaluates its own code in a page whose stylesheet is
 * still loading: the file is "debugger eval code", not the page's script. The page's files are
 * checked again on every use (no-cache), so a page of the sign-in can be read before its stylesheet
 * came; fixtures.js ignores the same warning from the driver's own file.
 */
const DRIVER_LAYOUT = /^\[JavaScript Warning: "Layout was forced before the page was fully loaded\. If stylesheets are not yet loaded this may cause a flash of unstyled content\." \{file: "debugger eval code" line: \d+\}\]$/;
/** Both, as one: Playwright reads a list of two objects in test.use as a value and its fixture options. */
const EXPECTED = new RegExp(`${REFUSED_PAGE.source}|${DRIVER_LAYOUT.source}`);
test.use({ ignoreConsole: [EXPECTED] });

const brand = (labels) => fill(labels.brand, { name: "Example Corp" });
// A missing viewer text must fail here: getByRole ignores an undefined name.
function named(name) {
    expect(name).toBeTruthy();
    return { name, exact: true };
}

const CLIENT_ID = "pivotkit-web";
const AUDIENCE = "pivotkit-viewer-test";
/** A field whose name tries to become markup: the report shows it as text. */
const HOSTILE_FIELD = "Note <img src=x onerror=window.pwned=1>";
const SALES = `Region,Customer,Sales,${HOSTILE_FIELD}\nNorth,acme,10,a\nSouth,acme,20,b\nWest,beta,7,c\n`;
const VIEW = { rows: ["Region"], values: [{ field: "Sales", agg: "sum" }] };
/** The view as a link carries it, in the fragment. */
const FRAGMENT = `#pivot=${encodeViewLink(VIEW)}`;

/**
 * A provider whose sign-in page lets `who.sub` in at once, or refuses when `who.deny`; and a
 * pivotkit-server on loopback with the viewer page on, its sign-in that provider's.
 */
function serveViewer(provider, who, branding, browser) {
    const codes = new Map();
    provider.routes["/authorize"] = (req, res) => {
        const p = Object.fromEntries(new URL(req.url ?? "/", provider.url).searchParams);
        const back = new URL(p.redirect_uri);
        back.searchParams.set("state", p.state);
        if (who.deny) {
            back.searchParams.set("error", "access_denied");
        } else {
            const code = randomBytes(16).toString("base64url");
            codes.set(code, { ...p, sub: who.sub });
            back.searchParams.set("code", code);
        }
        res.writeHead(302, { location: back.href });
        res.end();
    };
    provider.routes["/token"] = (req, res) => {
        const chunks = [];
        req.on("data", (c) => chunks.push(c));
        req.on("end", async () => {
            const form = new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
            const grant = codes.get(form.get("code"));
            codes.delete(form.get("code"));
            if (!grant || createHash("sha256").update(form.get("code_verifier") ?? "").digest("base64url") !== grant.code_challenge || form.get("redirect_uri") !== grant.redirect_uri) {
                res.writeHead(400, { "content-type": "application/json" });
                res.end(JSON.stringify({ error: "invalid_grant" }));
                return;
            }
            const idToken = await new SignJWT({ nonce: grant.nonce }).setProtectedHeader({ alg: "RS256", kid: "k1" }).setIssuer(provider.url).setAudience(CLIENT_ID).setSubject(grant.sub).setIssuedAt().setExpirationTime("5m").sign(provider.key.privateKey);
            const accessToken = await provider.token({ claims: { client_id: CLIENT_ID }, aud: AUDIENCE, sub: grant.sub });
            res.writeHead(200, { "content-type": "application/json" });
            res.end(JSON.stringify({ access_token: accessToken, token_type: "Bearer", id_token: idToken }));
        });
    };
    const dir = tempDir("viewer");
    mkdirSync(join(dir, "data"));
    writeFileSync(join(dir, "data", "sales.csv"), SALES);
    return restServer(
        {
            // the link's origin is the server's, whose port is known only once it listens: the test swaps it
            sources: { sales: { title: "Sales by region", file: "data/sales.csv", link: "http://127.0.0.1/live/sales" } },
            policy: { profiles: { staff: { records: ["sales"], default: "show" } } },
            auth: { mode: "oauth", issuer: provider.url, resource: "http://127.0.0.1/mcp", allowInsecureIssuer: true, requiredScopes: ["pivotkit"], defaultProfile: "staff" },
            // the download links are one-time ones here: their sign-in needs an https address
            output: { dir: "out", downloads: { bind: "once", key: { env: "DL_KEY" }, signIn: { clientId: CLIENT_ID, scopes: ["openid", "pivotkit"] } } },
            rest: { audience: [AUDIENCE], browser: { key: { env: "BROWSER_KEY" }, viewer: true, ...browser, levels: ["me", "signedIn"] } },
            branding: { name: "Example Corp", ...branding },
            log: "off",
            baseDir: dir
        },
        { env: { DL_KEY: "a-download-key-for-tests-that-is-long-enough-0123456789", BROWSER_KEY: "a-browser-key-of-the-test-0123456789abcdef" } }
    );
}

/** @param {Record<string, unknown>} [branding]  more of branding (colors, support) */
async function viewerServer(branding = {}, browser = {}) {
    const who = { sub: "alice", deny: false };
    const { provider, server, close } = await withViewerIssuer(
        (issuer) => serveViewer(issuer, who, branding, browser),
        // the sign-in's issuer loads in the background: the sign-in answers 503 until then
        (viewer) => expect.poll(async () => (await fetch(`${viewer.url}/live/_/sign-in?to=%2Flive%2Fsales`, { redirect: "manual" })).status, { timeout: 10_000 }).toBe(302)
    );
    return {
        server,
        who,
        close,
        /** A link of `sub` made through the REST service, as create_link makes it. */
        async linkOf(sub, access) {
            const token = await provider.token({ claims: { client_id: "host-app" }, aud: AUDIENCE, sub });
            const r = await fetch(`${server.url}/api/v1/views/link`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ source: "sales", view: VIEW, access }) });
            return /** @type {string} */ ((await r.json()).url);
        }
    };
}

/** Records every Content-Security-Policy violation of the page, in every document it opens. */
const watchPolicy = (page) => page.addInitScript(() => document.addEventListener("securitypolicyviolation", (e) => sessionStorage.setItem(`pk-csp:${Date.now()}:${Math.random()}`, `${e.violatedDirective} ${e.blockedURI}`)));
const violations = (page) => page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith("pk-csp:")).map((k) => sessionStorage.getItem(k)));

/**
 * The report imports the menus after the first render. Leaving sooner can cancel one of their
 * modules, which Firefox reports as a warning (#1879). The menus install this rule once their
 * imports have loaded (element-first-load.spec.js), in the adopted sheet or the style fallback.
 */
async function menusReady(report) {
    const loaded = (el) => {
        const root = el.shadowRoot;
        const sheets = [...(root.adoptedStyleSheets ?? []), ...root.styleSheets];
        return sheets.some((sheet) => [...sheet.cssRules].some((rule) => rule.selectorText === ".pk-level-menu"));
    };
    await expect.poll(() => report.evaluate(loaded), { message: "the report's menus have loaded" }).toBe(true);
}

test("a live link: the page signs in at the provider, shows the report with the link's view, under its own policy, with nothing of the token in the address", async ({ page, browser }) => {
    const viewer = await viewerServer();
    try {
        await watchPolicy(page);
        const fragment = FRAGMENT;
        const answered = page.waitForResponse((r) => r.url().includes("/live/_/callback"));
        await page.goto(`${viewer.server.url}/live/sales${fragment}`);
        const callback = await answered;
        expect(callback.headers()["content-security-policy"]).toContain("script-src 'self'; style-src 'self'");
        const report = page.locator("pivot-report");
        await expect(report.getByTestId("pivot-table")).toContainText("North");
        await expect(report.getByTestId("pivot-table")).toContainText("37");
        await expect(page.getByRole("heading", { level: 1, name: "Sales by region" })).toBeVisible();
        await expect(page.getByText(brand(VIEWER.en))).toBeVisible();
        await expect(page).toHaveTitle(`Sales by region - ${brand(VIEWER.en)}`);
        // the link's address and view, never the callback's code or a token
        expect(page.url()).toBe(`${viewer.server.url}/live/sales${fragment}`);
        await expect(page.locator("#pk-live")).toHaveCount(0);
        // a stored label stays text
        await expect(page.locator("pivot-report").getByText(HOSTILE_FIELD, { exact: true }).first()).toBeVisible();
        expect(await page.evaluate(() => /** @type {any} */ (window).pwned)).toBeUndefined();
        expect(await page.locator("pivot-report img[src='x']").count()).toBe(0);
        expect(await violations(page)).toEqual([]);
        // the policy is in force: an inline style is refused (in a page of its own, whose console says so)
        const other = await browser.newContext();
        const probe = await other.newPage();
        await probe.goto(`${viewer.server.url}/live/no-such-source-but-a-page`);
        const refused = await probe.evaluate(() => new Promise((done) => {
            document.addEventListener("securitypolicyviolation", (e) => done(e.violatedDirective), { once: true });
            const style = document.createElement("style");
            style.textContent = "body { color: red }";
            document.head.append(style);
            setTimeout(() => done("none"), 2000);
        }));
        await other.close();
        expect(refused).toMatch(/^style-src/);
    } finally {
        await viewer.close();
    }
});

test("the report reads again after its token ran out: it says the sign-in ended and waits; Sign in again brings back the view the person had", async ({ page }) => {
    const viewer = await viewerServer();
    try {
        await page.clock.install();
        await page.goto(`${viewer.server.url}/live/sales${FRAGMENT}`);
        const report = page.locator("pivot-report");
        await expect(report.getByTestId("pivot-table")).toContainText("37");
        // the person changes the view: Region moves to the columns
        await report.getByTestId("swap").click();
        await expect(report.getByTestId("zones-sub")).toContainText(`${TEXTS.zones.cols}: Region`);
        const signIns = [];
        page.on("request", (r) => r.url().includes("/live/_/sign-in") && signIns.push(r.url()));
        // past the token's 5 minutes the report keeps its rows; reading them again needs a new
        // sign-in: the report says so over its rows, and the page stays
        await page.clock.runFor("06:00");
        await report.evaluate((el) => /** @type {any} */ (el).refresh());
        const banner = report.getByTestId("server-banner");
        await expect(banner).toHaveAttribute("data-state", "expired");
        await expect(banner).toContainText(VIEWER.en.report.expired.title);
        await expect(banner).toContainText(new RegExp(VIEWER.en.report.expiredData.text.split("{time}").map(RegExp.escape).join(/\d{1,2}:\d{2}( [AP]M)?/.source)));
        await page.clock.runFor("01:00");
        expect(signIns).toHaveLength(0);
        await expect(report.getByTestId("pivot-table")).toContainText("37");
        await menusReady(report);
        const back = page.waitForResponse((r) => r.url().includes("/live/_/callback"));
        await banner.getByRole("button", named(VIEWER.en.report.expired.action)).click();
        await back;
        expect(signIns).toHaveLength(1);
        await expect(page.locator("pivot-report").getByTestId("pivot-table")).toContainText("37");
        // the view is the one the person had (persist-view), not the link's fragment, which is gone
        await expect(page.locator("pivot-report").getByTestId("zones-sub")).toContainText(`${TEXTS.zones.cols}: Region`);
        expect(page.url()).toBe(`${viewer.server.url}/live/sales`);
        // ended again, but the person opens another link to the report instead: its own view
        await page.clock.runFor("06:00");
        await page.locator("pivot-report").evaluate((el) => /** @type {any} */ (el).refresh());
        await expect(page.locator("pivot-report").getByTestId("server-banner")).toHaveAttribute("data-state", "expired");
        await menusReady(report);
        // (a page in between: a link that differs only in its fragment would not load the page anew)
        await page.goto("about:blank");
        await page.goto(`${viewer.server.url}/live/sales#pivot=${encodeViewLink({ ...VIEW, rows: ["Customer"] })}`);
        await expect(page.locator("pivot-report").getByTestId("zones-sub")).toContainText(`${TEXTS.zones.rows}: Customer`);
    } finally {
        await viewer.close();
    }
});

test("a later link in the same tab opens with its own view or the source's default, not the view of the link before; a reload keeps the view shown", async ({ page }) => {
    const viewer = await viewerServer();
    try {
        const report = page.locator("pivot-report");
        // the source's default view: the empty report, which says how to start; the field list shows that the rows came
        const empty = report.getByRole("heading", { name: textOf("emptyTitle") });
        /** Opens an address of the server anew (a page in between: a change of only the fragment loads no page). */
        const open = async (address) => {
            if (page.url() !== "about:blank") {
                await menusReady(report);
            }
            await page.goto("about:blank");
            await page.goto(`${viewer.server.url}${address}`);
            await expect(report.getByRole("button", { name: textOf("dragHandle", { field: "Region" }) })).toBeVisible();
        };
        // a link with a view, which the person changes; a reload keeps the view shown, not the link's
        await open(`/live/sales${FRAGMENT}`);
        await menusReady(report);
        await report.getByTestId("swap").click();
        await expect(report.getByTestId("zones-sub")).toContainText(`${TEXTS.zones.cols}: Region`);
        await page.reload();
        await expect(report.getByTestId("zones-sub")).toContainText(`${TEXTS.zones.cols}: Region`);
        expect(page.url()).toBe(`${viewer.server.url}/live/sales`);
        // the same link with its view opened anew after another address: the link's view; without its
        // view it is another link again: the source's default
        await open("/live/sales?other=1");
        await open(`/live/sales${FRAGMENT}`);
        await expect(report.getByTestId("zones-sub")).toContainText(`${TEXTS.zones.rows}: Region`);
        await open("/live/sales");
        await expect(empty).toBeVisible();
        await expect(report.getByTestId("pivot-table")).toHaveCount(0);
        // the person builds a view there; a reload of that address keeps it
        await report.getByTestId("add-field-rows").click();
        await report.getByTestId("add-pick-Customer").click();
        await expect(report.getByTestId("zones-sub")).toContainText(`${TEXTS.zones.rows}: Customer`);
        await page.reload();
        await expect(report.getByTestId("zones-sub")).toContainText(`${TEXTS.zones.rows}: Customer`);
        // a link with another query (its access level) and no view: the source's default too
        const link = new URL(await viewer.linkOf("alice", { level: "me" }));
        await open(`${link.pathname}${link.search}`);
        await expect(empty).toBeVisible();
        await expect(report.getByTestId("pivot-table")).toHaveCount(0);
    } finally {
        await viewer.close();
    }
});

test("Back from another live link in the same tab signs in again and shows the first link's view (#1079)", async ({ page }) => {
    const viewer = await viewerServer();
    try {
        const first = `${viewer.server.url}/live/sales${FRAGMENT}`;
        const report = page.locator("pivot-report");
        const table = report.getByTestId("pivot-table");
        const zones = report.getByTestId("zones-sub");
        await page.goto(first);
        await expect(table).toContainText("North");
        await expect(zones).toContainText(`${TEXTS.zones.rows}: Region`);
        await report.getByTestId("swap").click();
        await expect(zones).toContainText(`${TEXTS.zones.cols}: Region`);
        await menusReady(report);
        // A different query opens a new document even though both links use the same source.
        await page.goto(`${viewer.server.url}/live/sales?other=1#pivot=${encodeViewLink({ ...VIEW, rows: ["Customer"] })}`);
        await expect(table).toContainText("acme");
        await expect(zones).toContainText(`${TEXTS.zones.rows}: Customer`);
        await menusReady(report);
        // In all three Playwright engines Back loads the first link anew. A cached page would
        // still have Region in the columns and make no sign-in request.
        let signIns = 0;
        page.on("request", (r) => {
            if (new URL(r.url()).pathname === "/live/_/sign-in") {
                signIns++;
            }
        });
        await page.goBack();
        await expect(table).toContainText("North");
        await expect(page).toHaveURL(first);
        await expect(zones).toContainText(`${TEXTS.zones.rows}: Region`);
        expect(signIns).toBe(1);
    } finally {
        await viewer.close();
    }
});

test("after a sign-in that ended, a refused sign-in and reloads keep the view the person had", async ({ page }) => {
    const viewer = await viewerServer();
    try {
        await page.clock.install();
        const link = (await viewer.linkOf("alice", { level: "me" })).replace(/^https?:\/\/[^/]+/, viewer.server.url);
        await page.goto(link);
        const report = page.locator("pivot-report");
        await expect(report.getByTestId("pivot-table")).toContainText("37");
        await report.getByTestId("swap").click();
        await expect(report.getByTestId("zones-sub")).toContainText(`${TEXTS.zones.cols}: Region`);
        // the sign-in ends; another account signs in again and is refused
        await page.clock.runFor("06:00");
        await report.evaluate((el) => /** @type {any} */ (el).refresh());
        await expect(report.getByTestId("server-banner")).toHaveAttribute("data-state", "expired");
        await menusReady(report);
        viewer.who.sub = "bob";
        await report.getByTestId("server-banner").getByRole("button", named(VIEWER.en.report.expired.action)).click();
        const state = page.locator("pivot-report").getByTestId("server-state");
        await expect(state).toHaveAttribute("data-state", "linkRefused");
        // two reloads that are still refused, then the person who may read it
        await page.reload();
        await expect(state).toHaveAttribute("data-state", "linkRefused");
        await page.reload();
        await expect(state).toHaveAttribute("data-state", "linkRefused");
        viewer.who.sub = "alice";
        await page.reload();
        await expect(page.locator("pivot-report").getByTestId("pivot-table")).toContainText("37");
        await expect(page.locator("pivot-report").getByTestId("zones-sub")).toContainText(`${TEXTS.zones.cols}: Region`);
    } finally {
        await viewer.close();
    }
});

test("a sign-in that ended before any rows came says so in place of the report, in German", async ({ browser }) => {
    const viewer = await viewerServer();
    const de = await browser.newContext({ locale: "de-DE" });
    try {
        const page = await de.newPage();
        // the browser logs the 401 the test answers on purpose
        const problems = watchConsole(page, { ignore: [new RegExp(`${EXPECTED.source}|^Failed to load resource: the server responded with a status of 401`)] });
        await page.clock.install();
        // the rows route refuses the first token as ended: the report asks for another and gets none
        let refused = true;
        await page.route("**/api/v1/sources/records", (route) => (refused ? route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ code: "INVALID_TOKEN" }) }) : route.continue()));
        await page.goto(`${viewer.server.url}/live/sales${FRAGMENT}`);
        const state = page.locator("pivot-report").getByTestId("server-state");
        await expect(state).toHaveAttribute("data-state", "expired");
        await expect(state).toContainText(VIEWER.de.report.expired.title);
        await expect(state).toContainText(VIEWER.de.report.expired.text);
        refused = false;
        await state.getByRole("button", named(VIEWER.de.report.expired.action)).click();
        await expect(page.locator("pivot-report").getByTestId("pivot-table")).toContainText(DE.core.grandTotal);
        expect(problems).toEqual([]);
    } finally {
        await de.close();
        await viewer.close();
    }
});

test("a link only for its maker says to another account that it is not shared with it; a cancelled sign-in offers Sign in again, in German", async ({ page, browser }) => {
    const viewer = await viewerServer();
    try {
        const link = await viewer.linkOf("ana", { level: "me" });
        viewer.who.sub = "bob";
        await page.goto(link.replace(/^https?:\/\/[^/]+/, viewer.server.url));
        const state = page.locator("pivot-report").getByTestId("server-state");
        await expect(state).toHaveAttribute("data-state", "linkRefused");
        await expect(state).toContainText(TEXTS.server.linkRefused.title);
        const support = fill(TEXTS.server.support, { code: "NOT_ALLOWED" });
        await expect(state).toContainText(new RegExp(support.split("{id}").map(RegExp.escape).join(/[A-Za-z0-9_-]{11}/.source)));
        // the refused person learns nothing of the report: no title in the page
        await expect(page.getByRole("heading", { name: "Sales by region" })).toHaveCount(0);

        const de = await browser.newContext({ locale: "de-DE" });
        try {
            const tab = await de.newPage();
            const problems = watchConsole(tab, { ignore: [EXPECTED] });
            viewer.who.deny = true;
            await tab.goto(`${viewer.server.url}/live/sales${FRAGMENT}`);
            await expect(tab.getByRole("heading", named(VIEWER.de.answers.SIGN_IN_DENIED.heading))).toBeVisible();
            await expect(tab).toHaveTitle(`${VIEWER.de.answers.SIGN_IN_DENIED.heading} - ${brand(VIEWER.de)}`);
            viewer.who.deny = false;
            viewer.who.sub = "alice";
            await tab.getByRole("button", named(VIEWER.de.again)).click();
            await expect(tab.locator("pivot-report").getByTestId("pivot-table")).toContainText("North");
            await expect(tab.locator("pivot-report")).toHaveAttribute("locale", "de-DE");
            await expect(tab.locator("html")).toHaveAttribute("lang", "de");
            expect(tab.url()).toBe(`${viewer.server.url}/live/sales${FRAGMENT}`);
            expect(problems).toEqual([]);
        } finally {
            await de.close();
        }
    } finally {
        await viewer.close();
    }
});

test("the pages, light and dark, wide and at 390 px: contrast 4.5:1 for every text, nothing wider than the window", async ({ browser }) => {
    const viewer = await viewerServer();
    try {
        for (const colorScheme of /** @type {const} */ (["light", "dark"])) {
            for (const width of [1280, 390]) {
                const context = await browser.newContext({ colorScheme, viewport: { width, height: 844 } });
                try {
                    const page = await context.newPage();
                    const problems = watchConsole(page, { ignore: [EXPECTED] });
                    const pages = {
                        report: async () => {
                            await page.goto(`${viewer.server.url}/live/sales${FRAGMENT}`);
                            await expect(page.locator("pivot-report").getByTestId("pivot-table")).toContainText("North");
                        },
                        denied: async () => {
                            await menusReady(page.locator("pivot-report"));
                            viewer.who.deny = true;
                            await page.goto(`${viewer.server.url}/live/sales`);
                            await expect(page.getByRole("button", named(VIEWER.en.again))).toBeVisible();
                            viewer.who.deny = false;
                        },
                        notFound: async () => {
                            await page.goto(`${viewer.server.url}/live/no such page`);
                            await expect(page.getByRole("heading", named(VIEWER.en.answers.NOT_FOUND.heading))).toBeVisible();
                        }
                    };
                    for (const [name, open] of Object.entries(pages)) {
                        await open();
                        const where = `${name}, ${colorScheme}, ${width} px`;
                        const drawn = await measure(page);
                        expect(drawn.body, where).toBe(colorScheme === "dark" ? "rgb(31, 31, 31)" : "rgb(255, 255, 255)");
                        for (const t of drawn.texts) {
                            expect(t.ratio, `${where}: "${t.text}"`).toBeGreaterThanOrEqual(4.5);
                        }
                        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${where}: no sideways scrolling`).toBe(true);
                    }
                    expect(problems, `${colorScheme} ${width}: console errors and warnings`).toEqual([]);
                } finally {
                    await context.close();
                }
            }
        }
    } finally {
        await viewer.close();
    }
});

test("the operator's colours and support link: the page and its report take the accent in light and dark, wide and at 390 px, under the same policy", async ({ browser }, testInfo) => {
    const colors = { light: { accent: "#0b6e4f", accentText: "#ffffff" }, dark: { accent: "#5fd6ac", accentText: "#0d1117" } };
    const viewer = await viewerServer({ colors, support: { name: "IT Service Desk", url: "https://intranet.example/help" } });
    const shots = process.env.PIVOTKIT_SHOTS_DIR;
    try {
        for (const colorScheme of /** @type {const} */ (["light", "dark"])) {
            const { accent, accentText } = colors[colorScheme];
            for (const width of [1280, 390]) {
                const context = await browser.newContext({ colorScheme, viewport: { width, height: 844 } });
                try {
                    const page = await context.newPage();
                    const problems = watchConsole(page, { ignore: [EXPECTED] });
                    await watchPolicy(page);
                    const where = `${colorScheme}, ${width} px`;
                    await page.goto(`${viewer.server.url}/live/sales${FRAGMENT}`);
                    const report = page.locator("pivot-report");
                    await expect(report.getByTestId("pivot-table")).toContainText("North");
                    // the support link at the top right, in the accent
                    const help = page.getByRole("banner").getByRole("link", { name: "IT Service Desk" });
                    await expect(help).toHaveAttribute("href", "https://intranet.example/help");
                    await expect(help).toHaveCSS("color", rgb(accent));
                    await expect(page.getByRole("banner")).toContainText(`${VIEWER.en.support}: IT Service Desk`);
                    // the report takes the accent through its tokens, in its own theme
                    expect(await report.evaluate((el) => getComputedStyle(el).getPropertyValue("--pk-accent").trim()), where).toBe(accent);
                    expect(await report.evaluate((el) => getComputedStyle(el).getPropertyValue("--pk-accent-text").trim()), where).toBe(accentText);
                    const drawn = await measure(page);
                    for (const t of drawn.texts) {
                        expect(t.ratio, `${where}: "${t.text}"`).toBeGreaterThanOrEqual(4.5);
                    }
                    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${where}: no sideways scrolling`).toBe(true);
                    if (shots && testInfo.project.name === "chromium") {
                        await animationsSettled(page);
                        // a person's pace, for the picture only: the field list's slide and the tip's fade are transitions, which animationsSettled does not wait for
                        await page.waitForTimeout(1000);
                        await page.screenshot({ path: join(shots, `viewer-${colorScheme}-${width}.png`) });
                    }
                    await menusReady(report);
                    // a message page: the button in the accent, the support link above its end
                    viewer.who.deny = true;
                    await page.goto(`${viewer.server.url}/live/sales`);
                    const again = page.getByRole("button", named(VIEWER.en.again));
                    await expect(again).toBeVisible();
                    viewer.who.deny = false;
                    await expect(again).toHaveCSS("background-color", rgb(accent));
                    await expect(again).toHaveCSS("color", rgb(accentText));
                    await expect(page.getByRole("main").getByRole("link", { name: "IT Service Desk" })).toBeVisible();
                    await expect(page.getByRole("banner").getByRole("link")).toHaveCount(0);
                    for (const t of (await measure(page)).texts) {
                        expect(t.ratio, `${where}, message: "${t.text}"`).toBeGreaterThanOrEqual(4.5);
                    }
                    if (shots && testInfo.project.name === "chromium" && width === 1280) {
                        await page.screenshot({ path: join(shots, `viewer-message-${colorScheme}.png`) });
                    }
                    expect(await violations(page), `${where}: Content-Security-Policy violations`).toEqual([]);
                    expect(problems, `${where}: console errors and warnings`).toEqual([]);
                } finally {
                    await context.close();
                }
            }
        }
    } finally {
        await viewer.close();
    }
});

test("the report writes the operator's schema address into its view files (branding.schemaUrl)", async ({ page }) => {
    const viewer = await viewerServer({ schemaUrl: "https://intranet.example/schema" });
    try {
        await page.goto(`${viewer.server.url}/live/sales${FRAGMENT}`);
        const report = page.locator("pivot-report");
        await expect(report.getByTestId("pivot-table")).toContainText("North");
        await toolbar(report, "views");
        const [download] = await Promise.all([page.waitForEvent("download"), report.getByTestId("download-view").click()]);
        expect(JSON.parse(readFileSync(await download.path(), "utf8")).$schema).toBe("https://intranet.example/schema/view-file-2.json");
    } finally {
        await viewer.close();
    }
});

test("the Export menu has the CSV for Excel and the unchanged one; rest.browser.unchangedCsv false leaves the guarded one", async ({ page }) => {
    for (const [browser, count] of [[{}, 1], [{ unchangedCsv: false }, 0]]) {
        const viewer = await viewerServer({}, browser);
        try {
            await page.goto(`${viewer.server.url}/live/sales${FRAGMENT}`);
            const report = page.locator("pivot-report");
            await expect(report.getByTestId("pivot-table")).toContainText("North");
            await toolbar(report, "export");
            // one CSV needs no level of its own
            await expect(report.getByTestId("topic-csv")).toHaveCount(count);
            if (count) await report.getByTestId("topic-csv").click();
            await expect(report.getByTestId("export-csv")).toContainText(count ? TEXTS.exportCsvForExcel : TEXTS.exportCsv);
            await expect(report.getByTestId("export-csv-unchanged")).toHaveCount(count);
        } finally {
            await viewer.close();
        }
    }
});

test("the report's help links to the operator's documentation (branding.docsUrl), and nowhere with null, under the same policy; its Documentation below the list follows docs-url (#1132)", async ({ page }) => {
    const topic = HELP_TOPICS.find((t) => t.id === "export");
    const [file, anchor] = topic.docs.split("#");
    for (const docsUrl of ["https://docs.intranet.example/pivot", null]) {
        const viewer = await viewerServer({ docsUrl });
        try {
            await watchPolicy(page);
            await page.goto(`${viewer.server.url}/live/sales${FRAGMENT}`);
            const report = page.locator("pivot-report");
            await expect(report.getByTestId("pivot-table")).toContainText("North");
            await toolbar(report, "more");
            await page.keyboard.press("Escape");
            await report.getByTestId("help").click();
            // the link below the list: the operator's documentation, or none
            if (docsUrl) {
                await expect(report.getByTestId("help-link")).toHaveAttribute("href", `${docsUrl}/`);
            } else {
                await expect(report.getByTestId("help-search")).toBeVisible();
                await expect(report.getByTestId("help-link")).toHaveCount(0);
                await expect(report.locator('a[href*="pivotkit.eize.dev"]')).toHaveCount(0);
            }
            await report.getByTestId("help-export").click();
            await expect(report.getByTestId("help-back")).toBeVisible();
            if (docsUrl) {
                await expect(report.getByTestId("help-docs")).toHaveAttribute("href", `${docsUrl}/${file.replace(/\.md$/, "/")}#${anchor}`);
            } else {
                await expect(report.getByTestId("help-docs")).toHaveCount(0);
                await expect(report.locator('a[href*="pivotkit.eize.dev"]')).toHaveCount(0);
            }
            expect(await violations(page), `docsUrl ${docsUrl}: Content-Security-Policy violations`).toEqual([]);
        } finally {
            await viewer.close();
        }
    }
});
