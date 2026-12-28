/*
 * The viewer page (record 0021): the server's own page for a live link, at
 * http.publicUrl + /live/<source>?<params>&pk-access=…#pivot=<view>. Off unless rest.browser.viewer.
 *
 * 1. GET /live/<source> answers the page without starting anything: a link preview or a HEAD signs
 *    nobody in. Its script keeps the view (the fragment, which never reaches the server) in the
 *    tab's sessionStorage and goes to /live/_/sign-in?to=<the link's path and query>.
 * 2. The sign-in is the download links' (downloads/sign-in.js): the same client
 *    (output.downloads.signIn), the code flow with PKCE, state and nonce in a short cookie of this
 *    route's own, cleared with the answer. No session outlives it. A used state is marked in this
 *    process only, never in the output directory: nothing there is left for the download links'
 *    sweep, which runs only while they are on (a replica's replay still fails at the issuer, which
 *    takes a code once).
 * 3. The callback checks the ID token as a download's does, then reads the person's rights from the
 *    access token of the same answer, as the REST service reads a bearer's (audience, scopes,
 *    groups), for the same issuer and subject. With them it asks the exchange route's own steps
 *    (browser.js) for a browser token of the link's source, parameters and access level.
 * 4. The answer is the page with the report: the token is in its data block, never in an address,
 *    a cookie or the log. The script takes it into memory, puts the link's address and view back in
 *    the address bar, and gives it to the report as its getToken(). When the report asks for
 *    another, the report says that the sign-in ended, with Sign in again (TEXTS' report); that
 *    button loads the page again, which signs in again (step 1) and keeps the view the person had.
 *    The person's access token never reaches the browser.
 *
 * /live/_/ holds the page's script and style, the operator's colours (brand.css) and the built
 * pivot-report element (viewer/assets.js).
 */

import { SOURCE_ID } from "pivotkit-node/rest";
import { OperationError } from "pivotkit-report/operations";
import { publicOriginOf } from "./config.js";
import { subjectOf } from "./auth.js";
import { allowedHosts, hostRefusal, hostRefusedLine } from "./checks.js";
import { brandingOfContext } from "./branding.js";
import { issuerRulesOf, issuersOf } from "./issuer.js";
import { isLoopback } from "./listen.js";
import { browserSettingsOf } from "./options/browser.js";
import { settingsOf } from "./options/downloads.js";
import { newRequestId, requestId } from "./request-id.js";
import { fixedBodyLimit } from "./log.js";
import { createRouteHandler } from "./route-handler.js";
import { problemsFor } from "./rest/problem.js";
import { linkParamsOf } from "./link-params.js";
import { ACCESS_PARAM } from "./link-access.js";
import { cookieJar, keySource } from "./downloads/tokens.js";
import { createSignInSteps, signInIssuer } from "./downloads/sign-in.js";
import { BRAND_CSS, OWN_PATH, STATUSES, TEXTS, VIEWER_PATH, answerPage, languageOf, viewerPage } from "./viewer/pages.js";
import { pageColorsCss, reportColorsCss } from "./brand-colors.js";
import { ELEMENT_INSTALL, elementProblem, viewerAssets } from "./viewer/assets.js";

export { VIEWER_PATH } from "./viewer/pages.js";

/** Where the sign-in starts and returns. */
const SIGN_IN_PATH = `${OWN_PATH}/sign-in`;
export const VIEWER_CALLBACK_PATH = `${OWN_PATH}/callback`;

/** The largest body a request of the page may carry: it sends none. */
const VIEWER_BODY_BYTES = 1024;

/** The longest link the sign-in takes back (its path and query): with it, a sign-in's entry still fits the cookie. */
const LINK_CHARS = 2048;

/** A link's path and query as the sign-in takes it back: a page of this route, never another address. */
const LINK_SYNTAX = /^\/live\/([A-Za-z0-9][A-Za-z0-9_.-]{0,63})(\?[^#\s]*)?$/;

/**
 * The members of a refusal the report reads to show its state (pivotkit-react's server-rows.js):
 * the page gets those, never the problem's text, which may name the service's scopes or setup.
 */
const PAGE_PROBLEM = ["status", "code", "linkAccess", "limit", "maxRows", "maxCells", "retryAfter"];

/**
 * A refusal as the page gets it: PAGE_PROBLEM's members and the request's id.
 * @param {Record<string, unknown>} problem
 * @param {number} status  the answer's
 */
function pageProblem(problem, status) {
    const kept = Object.fromEntries(PAGE_PROBLEM.filter((k) => problem[k] !== undefined).map((k) => [k, problem[k]]));
    return { ...kept, status, requestId: requestId() ?? newRequestId() };
}

/** The route family of the page's refused lines. */
const VIEWER_FAMILY = Object.freeze({ path: VIEWER_PATH });

/**
 * The source, parameters and access level a link's path and query ask for, as the components read
 * them (pivotkit-react's server.js): the source's linkParams only, the first value of each.
 * @param {any} options
 * @param {string} to  LINK_SYNTAX's
 */
function linkInputOf(options, to) {
    const [, source, search = ""] = /** @type {RegExpExecArray} */ (LINK_SYNTAX.exec(to));
    const query = new URLSearchParams(search);
    const declared = Object.hasOwn(options.sources ?? {}, source) ? options.sources[source] : null;
    const names = declared ? (linkParamsOf(declared) ?? []) : [];
    /** @type {Record<string, string>} */
    const params = {};
    for (const name of names) {
        const value = query.get(name);
        if (value !== null) {
            Object.defineProperty(params, name, { value, enumerable: true, writable: true, configurable: true });
        }
    }
    const access = query.get(ACCESS_PARAM);
    return { source, params, names, title: declared?.title ?? source, ...(access !== null ? { access } : {}) };
}

/**
 * What the page needs of its context: its settings, the files, the sign-in route and its steps.
 * @param {import("./context.js").ServerContext} context
 * @param {{ env?: Record<string, string | undefined>, loopback?: boolean, files?: Parameters<typeof viewerAssets>[0] }} runtime
 */
async function viewerSetup(context, runtime) {
    const options = context.options;
    const brand = brandingOfContext(context);
    const enabled = browserSettingsOf(options).viewer;
    const downloads = settingsOf(options);
    const env = runtime.env ?? process.env;
    const loopback = runtime.loopback ?? isLoopback(options.http?.host ?? "127.0.0.1");
    // the operator's colours: the page's own and its report's, a file of the page (no inline style)
    const assets = enabled ? await viewerAssets(runtime.files, brand.colors ? { [BRAND_CSS]: pageColorsCss(brand.colors) + reportColorsCss(brand.colors) } : {}) : null;
    const state = { base: publicOriginOf(options) };
    const issuerRules = issuerRulesOf(options);
    const signInRules = downloads.signIn?.tokenUrl ? Object.freeze({ ...issuerRules, origins: [...issuerRules.origins, new URL(downloads.signIn.tokenUrl).origin] }) : issuerRules;
    const issuer = enabled && downloads.signIn ? signInIssuer(downloads.signIn, issuerRules, issuersOf(options)[0], context.log) : null;
    if (enabled && assets && !assets.ready) {
        context.log.warn(`viewer page: pivotkit-element is not installed next to pivotkit-server (or not built), so /live/ answers 503; ${ELEMENT_INSTALL}`);
    } else if (enabled && !runtime.files && elementProblem()) {
        context.log.warn(`viewer page: ${elementProblem()}`);
    }
    if (enabled && !state.base && !loopback) {
        context.log.warn("viewer page: http.publicUrl is not set and the server listens on an address other than loopback, so /live/ answers 404; set http.publicUrl");
    }
    /** A sign-in's log line: never the token, a code, a state or a cookie; its id where one was made. */
    /** @param {Record<string, any>} line  answer: the page's code, whose status the line takes */
    const log = ({ answer: shown, ...entry }) => context.log.viewer({ via: "viewer", requestId: requestId() ?? newRequestId(), ...entry, status: entry.ok ? 200 : (STATUSES[/** @type {keyof typeof STATUSES} */ (shown)] ?? entry.status ?? 400) });
    /** @type {import("./downloads/sign-in.js").SignInRoute} */
    const route = {
        name: "viewer page",
        context,
        settings: downloads,
        jar: cookieJar(keySource(downloads, options, env), (state.base ?? "").startsWith("https:"), "live"),
        log,
        answer: (request, code, headers) => answerPage(brand, request, code, headers),
        // in this process only (the file's header)
        markersDir: () => null,
        issuer,
        signInRules,
        env,
        loopback,
        callbackUrl: () => `${state.base}${VIEWER_CALLBACK_PATH}`
    };
    // a sign-in of this page holds the link it came from
    const steps = createSignInSteps(route, (entry) => entry.k === "live" && typeof entry.to === "string" && LINK_SYNTAX.test(entry.to));
    return { options, brand, enabled, loopback, assets, state, issuer, log, steps };
}

/**
 * The person's rights, read from the access token of the sign-in's answer as the REST service reads
 * a bearer's, for the person the ID token names. A page's data where they cannot be read.
 * @param {{ verifyToken(token: string): Promise<{ caller: any } | { refused: Response, reason: string }> }} rest
 * @param {{ claims: Record<string, any>, accessToken?: string }} verified  the sign-in's
 * @param {import("./context.js").ServerContext} context
 * @returns {Promise<{ caller: any } | { data: Record<string, unknown>, line: Record<string, unknown> }>}
 */
async function rightsOf(rest, verified, context) {
    const { claims, accessToken } = verified;
    if (!accessToken) {
        // the operator's setup: the sign-in client's answer has no access token for this server
        context.log.warn("viewer page: the sign-in's token endpoint gave no access token, so the page cannot read the person's rights; give output.downloads.signIn the scopes of this server (see the viewer page's setup)");
        return { data: { failed: true }, line: { status: 401, code: "SIGN_IN_FAILED", reason: "accessToken" } };
    }
    let signedIn;
    try {
        signedIn = await rest.verifyToken(accessToken);
    } catch (e) {
        // a token the REST service refuses (another audience, expired): the sign-in client's, not the person's doing
        context.log.debug("viewer page: the sign-in's access token was refused", { reason: String(/** @type {any} */ (e)?.message ?? "invalid").slice(0, 120) });
        return { data: { failed: true }, line: { status: 401, code: "INVALID_TOKEN", reason: "accessToken" } };
    }
    if ("refused" in signedIn) {
        // valid, without this service's scopes or the person's groups: the person may not read here
        const problem = await signedIn.refused.json();
        return { data: { problem: pageProblem(problem, signedIn.refused.status) }, line: { status: signedIn.refused.status, code: problem.code, reason: signedIn.reason } };
    }
    const subject = subjectOf(claims[context.options.auth?.subjectClaim ?? "sub"]);
    if (!subject || claims.iss !== signedIn.caller.issuer || subject !== signedIn.caller.subject) {
        // the ID token and the access token of one answer name another person: never read with either
        return { data: { failed: true }, line: { status: 401, code: "SIGN_IN_FAILED", reason: "subject" } };
    }
    return { caller: signedIn.caller };
}

/**
 * The browser token of a person who signed in, as the exchange route answers it: the page's data
 * with the token, or with a problem the report shows as its state (the link not shared with this
 * account, no access), and the log line.
 * @param {{ enter(caller: any): { leave: () => void } | { refused: Response }, exchange(input: Record<string, any>, caller: any, how: { entry: Record<string, unknown> }): Promise<Response> }} rest
 * @param {(e: unknown) => Response} problemOf
 * @param {ReturnType<typeof linkInputOf>} input
 * @param {any} caller
 */
async function tokenFor(rest, problemOf, input, caller) {
    const entry = /** @type {Record<string, unknown>} */ ({});
    // the person's rate limit and concurrency, as the exchange route counts them over REST
    const entered = rest.enter(caller);
    let answer;
    if ("refused" in entered) {
        answer = entered.refused;
    } else {
        try {
            answer = await rest.exchange({ source: input.source, params: input.params, ...(input.access !== undefined ? { access: input.access } : {}) }, caller, { entry });
        } catch (e) {
            if (!(e instanceof OperationError)) {
                throw e;
            }
            answer = problemOf(e);
        } finally {
            entered.leave();
        }
    }
    const body = await answer.json();
    if (answer.ok) {
        return { data: { token: { token: body.token, expiresAt: body.expiresAt } }, line: { ok: true, token: entry.token } };
    }
    const retryAfter = Number(answer.headers.get("retry-after") ?? NaN);
    const problem = pageProblem({ ...body, ...(Number.isFinite(retryAfter) ? { retryAfter } : {}) }, answer.status);
    return { data: { problem }, line: { ok: false, status: answer.status, code: body.code, ...(body.linkAccess ? { linkAccess: body.linkAccess } : {}) } };
}

/**
 * The viewer page of a context.
 * @param {import("./context.js").ServerContext} context
 * @param {{ verifyToken(token: string): Promise<{ caller: any } | { refused: Response, reason: string }>, enter(caller: any): { leave: () => void } | { refused: Response }, exchange(input: Record<string, any>, caller: any, how: { entry: Record<string, unknown> }): Promise<Response> }} rest  the REST service's sign-in, its limits and the exchange route (rest/handler.js)
 * @param {{ env?: Record<string, string | undefined>, loopback?: boolean, files?: Parameters<typeof viewerAssets>[0] }} [runtime]  files: other directories of the page's files (tests)
 */
export async function createViewerHandler(context, rest, runtime = {}) {
    const { options, brand, enabled, loopback, assets, state, issuer, log, steps } = await viewerSetup(context, runtime);
    const { problemOf } = problemsFor(brand.docs);
    const hosts = allowedHosts(options);

    /** The page of a link before the sign-in: nothing of the source in it yet, since nobody signed in. */
    function startPage(request) {
        const lang = languageOf(request);
        return viewerPage(brand, lang, { ...TEXTS[lang].signingIn, data: { step: "start" }, head: request.method === "HEAD" });
    }

    /** The callback: the person signed in, their rights read, a browser token made, the report's page. */
    async function callback(request) {
        const taken = await steps.callbackOf(request);
        if ("response" in taken) {
            return taken.response;
        }
        const { entry, cookie, code, fail } = taken;
        const verified = await steps.claimsOf(code, entry);
        if ("reason" in verified) {
            return verified.reason === "notReady" ? fail("SIGN_IN_NOT_READY") : fail("SIGN_IN_FAILED", { reason: verified.reason });
        }
        const input = linkInputOf(options, entry.to);
        const rights = await rightsOf(rest, verified, context);
        const shown = "caller" in rights ? await tokenFor(rest, problemOf, input, rights.caller) : { data: rights.data, line: { ok: false, ...rights.line } };
        log(shown.line);
        // a person refused learns nothing of the report beyond the link they hold: no title then (the
        // window's is the operator's name), and not the parameters the source takes
        const given = Boolean(shown.data.token);
        const heading = given ? input.title : brand.name;
        // texts: what the report says when this token ends; a page without a token needs none
        const lang = languageOf(request);
        const report = given ? { source: input.source, params: input.names, texts: TEXTS[lang].report } : {};
        return viewerPage(brand, lang, { heading, report: true, unchangedCsv: browserSettingsOf(options).unchangedCsv, title: given, headers: { "set-cookie": cookie }, data: { step: "report", to: entry.to, ...report, ...shown.data } });
    }

    /** The answer of a request after its precheck. */
    async function answer(request) {
        const url = new URL(request.url);
        const path = url.pathname;
        const head = request.method === "HEAD";
        if (!enabled || !state.base) {
            // without its colours: the page serves no file then, brand.css neither; the support line stays
            return answerPage({ ...brand, colors: null }, request, "NOT_FOUND");
        }
        if (request.method !== "GET" && !head) {
            return answerPage(brand, request, "METHOD_NOT_ALLOWED", { allow: "GET, HEAD" });
        }
        if (path.startsWith(`${OWN_PATH}/`)) {
            if (path === SIGN_IN_PATH && !head) {
                const to = url.searchParams.get("to") ?? "";
                if (!LINK_SYNTAX.test(to)) {
                    return answerPage(brand, request, "NOT_FOUND");
                }
                if (to.length > LINK_CHARS) {
                    // its entry would not fit the sign-in's cookie, so the sign-in could never complete
                    log({ ok: false, answer: "LINK_TOO_LONG", reason: "link" });
                    return answerPage(brand, request, "LINK_TOO_LONG");
                }
                return steps.start(request, { k: "live", to });
            }
            if (path === VIEWER_CALLBACK_PATH && !head) {
                return callback(request);
            }
            const file = await assets?.answer(path.slice(OWN_PATH.length + 1), head, request.headers.get("if-none-match"));
            return file ?? answerPage(brand, request, "NOT_FOUND");
        }
        const id = path.slice(VIEWER_PATH.length + 1);
        if (!SOURCE_ID.test(id)) {
            return answerPage(brand, request, "NOT_FOUND");
        }
        if (!assets?.ready) {
            return answerPage(brand, request, "UNAVAILABLE");
        }
        return startPage(request);
    }

    /** The Host check and the body's size, before anything else. */
    function check(request) {
        const refused = hostRefusal(request, hosts);
        if (refused) {
            context.log.refused(hostRefusedLine(request, refused, { path: VIEWER_PATH }));
            return answerPage(brand, request, "FORBIDDEN_HOST");
        }
        if (Number(request.headers.get("content-length") ?? 0) > VIEWER_BODY_BYTES) {
            context.log.refused({ status: 413, path: VIEWER_PATH, reason: "body_too_large", ...fixedBodyLimit(VIEWER_BODY_BYTES), size: Number(request.headers.get("content-length")) });
            return answerPage(brand, request, "BODY_TOO_LARGE");
        }
        return null;
    }

    const routes = createRouteHandler(context, {
        check: async (request) => check(request),
        answer: async (request) => {
            try {
                return check(request) ?? (await answer(request));
            } catch (e) {
                context.log.error(e, { where: "viewer", requestId: requestId() });
                return answerPage(brand, request, "INTERNAL");
            }
        },
        familyOf: () => VIEWER_FAMILY,
        unreadable: {
            path: VIEWER_PATH,
            limitOf: () => fixedBodyLimit(VIEWER_BODY_BYTES),
            answer: (status, _limit, id) => new Response(JSON.stringify({ code: status === 413 ? "BODY_TOO_LARGE" : "INVALID_INPUT", requestId: id }), { status, headers: { "content-type": "application/problem+json", "cache-control": "no-store", connection: "close" } })
        }
    });

    return {
        /** Whether a path is the page's (anything under /live). */
        handles: (path) => path === VIEWER_PATH || path.startsWith(`${VIEWER_PATH}/`),
        ...routes,
        /** The address the server listens on: the page's base on loopback without http.publicUrl. */
        listening(url) {
            if (!publicOriginOf(options) && loopback) {
                state.base = new URL(url).origin;
            }
        },
        close() {
            issuer?.close();
            steps.close();
        }
    };
}

