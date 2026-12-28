/*
 * `pivotkit-server serve`: one HTTP server on one port for the REST service (/api/v1,
 * /openapi.json) and, when pivotkit-mcp is installed and enabled, the MCP endpoint (/mcp, its
 * quick-start page at /), the server's own download links (/downloads, downloads.js), the
 * documentation the container image brings (/docs, docs.js), with /healthz (the process answers)
 * and /readyz (it can take work: the issuer loaded, workers up, the output directory writable).
 */

import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ConfigError, noRouteDetail } from "./config.js";
import { fitsRange } from "./version-range.js";
import { importInstalled, missingPackageText } from "./installed.js";
import { TOKEN_ENV, VERSION, createContext } from "./context.js";
import { allowedHosts, hostRefusal } from "./checks.js";
import { BODY_BYTES, connectionLimitsOf, idleText, isLoopback, refusedText, serveFetch } from "./listen.js";
import { bodyBytesOf } from "./limits.js";
import { DOWNLOAD_BODY_BYTES, createDownloadHandler } from "./downloads.js";
import { createRestHandler } from "./rest/handler.js";
import { createViewerHandler } from "./viewer.js";
import { createDocsHandler, docsState, readDocsSite } from "./docs.js";
import { bytesText } from "./text.js";
import { problemsFor } from "./rest/problem.js";
import { brandingAnswer, docsOf } from "./branding.js";
import { fixedBodyLimit, noteAnswered, refusalReason, startFields } from "./log.js";
import { createRouteHandler } from "./route-handler.js";
import { logNotes, openAddressRefusal, prepareHttpServe } from "./state.js";

/** The variable of the one static token when the configuration names none. */
export { TOKEN_ENV };

/** The default port. */
export const DEFAULT_PORT = 3333;

/** The answer to a body over BODY_BYTES that no front end answers itself. */
const BODY_TOO_LARGE_TEXT = `the body is larger than ${bytesText(BODY_BYTES)}, the most this service takes`;

/** The MCP server's package: imported by name at run time, so pivotkit-server does not depend on it. */
export const MCP_PACKAGE = "pivotkit-mcp";

/**
 * pivotkit-mcp, when it is installed beside this package; null when not. A pivotkit-mcp of another
 * release is a ConfigError that names both versions (releaseMismatch): one whose declared range of
 * pivotkit-server does not hold this version, and one that imports a name this pivotkit-server does
 * not export. A range that cannot be read (a path, a tag) is not refused.
 * @param {string | null} [docs]  the documentation's base for the message (branding.js docsOf)
 * @returns {Promise<any>}
 */
export async function loadMcp(docs = undefined) {
    let mcp;
    try {
        mcp = await importInstalled(MCP_PACKAGE);
    } catch (e) {
        // a missing export is a SyntaxError of the import, before any of pivotkit-mcp runs; only one
        // of pivotkit-server's (or a subpath's, pivotkit-server/policy) is a mismatch of the two
        if (e instanceof SyntaxError && /requested module 'pivotkit-server(?:\/[^']*)?'/.test(String(e.message))) {
            throw await releaseMismatch(e, installedVersions(), docs);
        }
        // an entry point a later pivotkit-mcp imports (pivotkit-server/internal) that this release lacks;
        // named without the installed package's path
        const entry = missingEntry(e);
        if (entry) {
            throw await releaseMismatch({ message: `this pivotkit-server has no entry point pivotkit-server/${entry}` }, installedVersions(), docs);
        }
        throw e;
    }
    if (!mcp) {
        return null;
    }
    const versions = installedVersions();
    const needs = versions.mcp?.dependencies?.["pivotkit-server"];
    if (typeof needs === "string" && fitsRange(needs, VERSION) === false) {
        throw await releaseMismatch(null, { ...versions, server: { version: VERSION } }, docs);
    }
    return mcp;
}

/**
 * The entry point of pivotkit-server that an import asked for and this package does not export, or
 * null for any other error.
 * @param {any} e
 */
function missingEntry(e) {
    const m = e?.code === "ERR_PACKAGE_PATH_NOT_EXPORTED" && /^Package subpath '\.\/([^']+)' is not defined by "exports" in .*[\\/]pivotkit-server[\\/]package\.json/.exec(String(e.message));
    return m ? m[1] : null;
}

/** The package.json nearest above a file, or null. */
function packageOf(file) {
    for (let dir = dirname(file); ; dir = dirname(dir)) {
        const path = join(dir, "package.json");
        if (existsSync(path)) {
            return JSON.parse(readFileSync(path, "utf8"));
        }
        if (dirname(dir) === dir) {
            return null;
        }
    }
}

/**
 * The package.json of the installed pivotkit-mcp and of the pivotkit-server it imports, where they
 * can be read.
 * @returns {{ mcp: any, server: any }}
 */
function installedVersions() {
    let mcp = null;
    let server = null;
    try {
        const entry = fileURLToPath(import.meta.resolve(MCP_PACKAGE));
        mcp = packageOf(entry);
        server = packageOf(createRequire(entry).resolve("pivotkit-server"));
    } catch {
        // the versions it could read
    }
    return { mcp, server };
}

/**
 * The error for a pivotkit-mcp that does not fit the pivotkit-server it finds: its version, that
 * pivotkit-server's version, the range pivotkit-mcp declares, and the update guide. A version it
 * cannot read is left out; an import's own message is kept.
 * @param {{ message: string } | null} e  the import's error; null when only the declared range does not fit
 * @param {{ mcp: any, server: any }} [versions]
 * @param {string | null} [docs]  the documentation's base (branding.js docsOf); pivotkit's site when left out
 */
async function releaseMismatch(e, { mcp, server } = installedVersions(), docs = undefined) {
    const needs = mcp?.dependencies?.["pivotkit-server"];
    const why = [...(needs ? [`it needs pivotkit-server ${needs}`] : []), ...(e ? [e.message] : [])].join("; ");
    const { upgradingUrlOf } = await import("./check/index.js");
    const guide = upgradingUrlOf(docs === undefined ? docsOf(undefined) : docs);
    return new ConfigError(
        `pivotkit-mcp ${mcp?.version ?? "(version unknown)"} does not fit pivotkit-server ${server?.version ?? VERSION}${why ? ` (${why})` : ""}. ` +
            `Install pivotkit-server and pivotkit-mcp of one release in one command${guide ? `: ${guide}#update` : "."}`
    );
}

/**
 * The log lines of /readyz's answers, each only when it changes: whether the server is ready (it
 * starts out so), and which OAuth issuers are not loaded yet (their tokens get 503, the others' pass).
 * @param {any} log
 * @returns {(ready: { ok: boolean, reason?: string, waiting?: string[] }) => void}
 */
function readinessNotes(log) {
    let wasReady = true;
    let wasWaiting = "";
    return (ready) => {
        if (ready.ok !== wasReady) {
            wasReady = ready.ok;
            if (ready.ok) {
                log.info("ready again: the server takes work");
            } else {
                log.warn(`not ready: ${ready.reason}`);
            }
        }
        const waiting = (ready.waiting ?? []).join(", ");
        if (waiting !== wasWaiting) {
            wasWaiting = waiting;
            if (waiting) {
                log.warn(`oauth: the tokens of these issuers get 503 until their metadata loads (the lines before name their addresses): ${waiting}`);
            } else {
                log.info("oauth: every issuer's metadata is loaded");
            }
        }
    };
}

/**
 * The problem answer to a body that cannot be read (400) or is too large (413), from the family of
 * its path: the server's own pages (download links, viewer page), MCP, REST, else the server's own.
 * @param {{ pages: any[], mcp: any, rest: any, problem: (code: string, detail: string) => Response }} families
 * @param {400 | 413} status
 * @param {string} path
 * @param {Record<string | symbol, any>} [info]
 */
function familyProblem({ pages, mcp, rest, problem }, status, path, info) {
    const route = path.split("?")[0];
    const page = pages.find((p) => p.handles(route));
    if (page) {
        return page.problem(status, path, info);
    }
    if (mcp && !rest?.handles(route) && mcp.problem) {
        return mcp.problem(status, path, info);
    }
    if (rest) {
        return rest.problem(status, path, info);
    }
    return status === 413 ? problem("BODY_TOO_LARGE", BODY_TOO_LARGE_TEXT) : problem("INVALID_INPUT", "the request cannot be read");
}

/**
 * /healthz and /readyz, after the Host check: a probe writes no line; /readyz one when readiness changes.
 * @param {any} context
 * @param {ReturnType<typeof allowedHosts>} hosts
 * @param {ReturnType<typeof problemsFor>["hostProblem"]} hostProblem
 * @returns {(request: Request) => Promise<Response | null>}  null for every other request
 */
function healthRoute(context, hosts, hostProblem) {
    const noteReadiness = readinessNotes(context.log);
    return async (request) => {
        const path = new URL(request.url).pathname;
        if ((request.method !== "GET" && request.method !== "HEAD") || (path !== "/healthz" && path !== "/readyz")) {
            return null;
        }
        const refused = hostRefusal(request, hosts);
        if (refused) {
            return hostProblem(context.log, request, refused);
        }
        // a probe's answer is not a refusal: no line of its own, none from the HTTP edge's check
        noteAnswered();
        if (path === "/healthz") {
            return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
        }
        const ready = await context.ready();
        noteReadiness(ready);
        return Response.json(ready, { status: ready.ok ? 200 : 503, headers: { "cache-control": "no-store" } });
    };
}

/**
 * The combined fetch handler of a set of options: REST and, if enabled, MCP over one context.
 * @param {import("./config.js").ServerOptions} options
 * @param {{ env: Record<string, string | undefined>, stderr: { write(t: string): unknown }, loopback: boolean, viewerFiles?: { ownDir?: string, elementDir?: string | null }, docsDir?: string }} runtime
 *   docsDir: where the documentation's pages are, in place of the image's (tests)
 * @returns {Promise<import("./listen.js").FetchHandler & { context: import("./context.js").ServerContext, enable: string[], docs: ReturnType<typeof docsState>, downloads: ReturnType<typeof createDownloadHandler>, pages: Array<{ handles(path: string): boolean }>, listening(url: string): void, close(): Promise<void> }>}
 */
export async function createServerHandler(options, runtime) {
    const asked = options.http?.enable;
    const mcpModule = !asked || asked.includes("mcp") ? await loadMcp(docsOf(options)) : null;
    if (asked?.includes("mcp") && !mcpModule) {
        throw new ConfigError(missingPackageText('http.enable: "mcp"', MCP_PACKAGE));
    }
    const enable = asked ?? ["rest", ...(mcpModule ? ["mcp"] : [])];
    /** @type {any} */
    const own = { showPaths: false, stderr: runtime.stderr, tokenEnv: TOKEN_ENV, env: runtime.env, service: { name: "pivotkit-server", version: VERSION } };
    /** @type {import("./context.js").ServerContext} */
    const context = mcpModule ? await mcpModule.createMcpContext(options, own) : await createContext(options, own);
    // what is made so far, closed again when a later step fails (their timers would run on)
    /** @type {ReturnType<typeof createDownloadHandler> | null} */
    let made = null;
    /** @type {any} */
    let rest = null;
    /** @type {any} */
    let viewer = null;
    try {
        // the download links' route: before REST and MCP (a browser's form POST carries an Origin
        // that is not an MCP client's), shared with pivotkit-mcp's handler on this context
        const downloads = createDownloadHandler(context, { env: runtime.env, loopback: runtime.loopback });
        made = downloads;
        rest = enable.includes("rest") ? await createRestHandler(context, { env: runtime.env, loopback: runtime.loopback }) : null;
        // the viewer page of live links (rest.browser.viewer): it reads the person's rights as the REST service does
        viewer = rest ? await createViewerHandler(context, rest.viewer, { env: runtime.env, loopback: runtime.loopback, files: runtime.viewerFiles }) : null;
        // the documentation the image brings (docs.serve), open to everyone as /icon.png is
        const site = await readDocsSite(runtime.docsDir);
        const docs = docsState(options, site);
        // the server's own pages, each with its own sign-in and answers
        const pages = [downloads, ...(viewer ? [viewer] : []), ...(site && docs === "served" ? [createDocsHandler(context, site)] : [])];
        const pageOf = (request) => pages.find((p) => p.handles(new URL(request.url).pathname));
        // the answers of this handler name the operator's documentation (branding.js)
        const { problem, hostProblem } = problemsFor(context.branding.docs);
        // a path nobody serves names the REST service and its OpenAPI document by their full address;
        // pivotkit-mcp's handler answers such a path with the same problem
        const noRoute = rest ? noRouteDetail(options) : "no such route";
        const notFound = () => problem("NOT_FOUND", noRoute);
        const mcp = enable.includes("mcp") && mcpModule ? await mcpModule.createHttpHandler(context, { env: runtime.env, loopback: runtime.loopback, notFound }) : null;
        const hosts = allowedHosts(options);
        const isRest = (request) => rest?.handles(new URL(request.url).pathname) ?? false;

        const health = healthRoute(context, hosts, hostProblem);

        /** The routes, in order: health, the server's own pages, REST, MCP. */
        const routes = {
            async precheck(request, info) {
                const page = pageOf(request);
                if (page) {
                    return page.precheck(request, info);
                }
                if (rest && isRest(request)) {
                    return rest.precheck(request, info);
                }
                if (!mcp) {
                    const refused = hostRefusal(request, hosts);
                    if (refused) {
                        return hostProblem(context.log, request, refused);
                    }
                    const declared = Number(request.headers.get("content-length") ?? 0);
                    if (declared > BODY_BYTES) {
                        context.log.refused({ status: 413, reason: refusalReason("BODY_TOO_LARGE"), ...fixedBodyLimit(BODY_BYTES), size: declared });
                        return problem("BODY_TOO_LARGE", BODY_TOO_LARGE_TEXT);
                    }
                    return null;
                }
                return mcp.precheck(request, info);
            },
            async fetch(request, info) {
                const early = await health(request);
                if (early) {
                    return early;
                }
                const page = pageOf(request);
                if (page) {
                    return page.fetch(request, info);
                }
                if (rest && isRest(request)) {
                    return rest.fetch(request, info);
                }
                if (mcp) {
                    return mcp.fetch(request, info);
                }
                const refused = hostRefusal(request, hosts);
                if (refused) {
                    return hostProblem(context.log, request, refused);
                }
                // without MCP, the icon and the operator's page at / (http.page.url) are answered here
                const branded = brandingAnswer(context.branding, request);
                if (branded) {
                    return branded;
                }
                // a path nobody serves: on the debug log only, so a scan does not fill the log
                context.log.refused({ status: 404, reason: refusalReason("NOT_FOUND") }, { level: "debug" });
                return problem("NOT_FOUND", noRoute);
            }
        };

        const hosted = createRouteHandler(context, { check: routes.precheck, answer: routes.fetch });

        return {
            context,
            enable,
            docs,
            downloads,
            // the server's own pages: test/every-way.test.js needs a case for each
            pages,
            // every 4xx answer has a line: the routes' own (each family names its path), or a refused line by its
            // status; a body that cannot be read goes to the family of its path (problem below)
            precheck: hosted.precheck,
            fetch: hosted.fetch,
            /** @type {import("./listen.js").FetchHandler["release"]} */
            release: (info) => rest?.release(info),
            problem: (status, path, info) => familyProblem({ pages, mcp, rest, problem }, status, path, info),
            /** @param {string} url  the address the server listens on: the pages' base on loopback without http.publicUrl */
            listening(url) {
                pages.forEach((p) => p.listening(url));
            },
            async close() {
                pages.forEach((p) => p.close());
                await rest?.close();
                await mcp?.close();
                await context.close();
            }
        };
    } catch (e) {
        made?.close();
        viewer?.close();
        await rest?.close().catch(() => undefined);
        await context.close();
        throw e;
    }
}

/**
 * Serves REST (and MCP) over HTTP. With a state directory (runtime.stateDir, state.js) a token and
 * keys that are missing are made first.
 * @param {import("./config.js").ServerOptions} given
 * @param {{ env: Record<string, string | undefined>, stderr: { write(t: string): unknown }, stateDir?: string | null, viewerFiles?: { ownDir?: string, elementDir?: string | null }, docsDir?: string }} runtime
 *   viewerFiles: where the viewer page's files are, in place of its own and pivotkit-element's (tests);
 *   docsDir: where the documentation's pages are, in place of the image's (tests)
 * @returns {Promise<{ port: number, url: string, context: any, enable: string[], close(): Promise<void> }>}
 */
export async function serve(given, runtime) {
    const host = given.http?.host ?? "127.0.0.1";
    const port = given.http?.port ?? DEFAULT_PORT;
    const { options, notes } = await prepareHttpServe(given, { env: runtime.env, host, tokenEnv: TOKEN_ENV, stateDir: runtime.stateDir });
    if (!isLoopback(host) && (options.auth?.mode ?? "none") === "none" && !options.auth?.allowUnauthenticated) {
        throw new ConfigError(openAddressRefusal(host));
    }
    const handler = await createServerHandler(options, { env: runtime.env, stderr: runtime.stderr, loopback: isLoopback(host), viewerFiles: runtime.viewerFiles, docsDir: runtime.docsDir });
    logNotes(handler.context.log, notes);
    let listening;
    try {
        const bodyBytes = bodyBytesOf(options);
        // a download takes no body: the form of a one-time link sends none
        listening = await serveFetch(handler, { host, port, bodyBytes: (request, info) => (handler.downloads.handles(new URL(request.url).pathname) ? DOWNLOAD_BODY_BYTES : bodyBytes(request, info)), graceMs: options.http?.graceMs, limits: connectionLimitsOf(options), trustProxy: options.http?.trustProxy ?? false, onClientError: (entry) => handler.context.log.refused({ ...entry, reason: refusalReason("INVALID_INPUT") }), onInternalError: () => handler.context.log.refused({ status: 500, reason: refusalReason("INTERNAL") }), onRefused: (entry) => handler.context.log.warn(refusedText(entry), entry), onIdle: (entry) => handler.context.log.warn(idleText(entry)) });
    } catch (e) {
        await handler.close();
        throw e;
    }
    const url = `http://${host.includes(":") ? `[${host}]` : host}:${listening.port}`;
    handler.listening(url);
    // what would fail on the first call is said now: a source file that is not there, a test issuer
    for (const s of await handler.context.registry.check()) {
        // one that cannot be looked up is in the log already (source-files.js)
        if (!s.exists && !s.cause) {
            handler.context.log.warn(`the source ${s.id} names a file that is not there; its calls answer FILE_NOT_AVAILABLE`);
        }
    }
    if (options.auth?.mode === "oauth" && options.auth.allowInsecureIssuer) {
        handler.context.log.warn("auth.allowInsecureIssuer: an http:// issuer is accepted; for a test issuer on this machine only");
    }
    handler.context.log.started({ version: VERSION, transport: "http", url, serves: handler.enable, auth: options.auth?.mode ?? "none", sources: handler.context.registry.ids().length, output: Boolean(handler.context.output), docs: handler.docs, ...startFields(options, handler.context.registry, handler.context.log) });
    void handler.context.countAutoValues();
    return {
        port: listening.port,
        url,
        context: handler.context,
        enable: handler.enable,
        async close() {
            const started = Date.now();
            await listening.close();
            await handler.close();
            handler.context.log.stopped({ ms: Date.now() - started });
        }
    };
}
