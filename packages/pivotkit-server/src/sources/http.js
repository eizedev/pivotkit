/*
 * HTTP sources (sources.<id>.http): pivotkit requests an operator's backend with a caller's checked
 * values and reads the rows from its answer. The caller never gives an address: the operator's
 * template (sources/template.js) fixes the host and the path's shape, a value only fills its segment
 * or query value.
 *
 * Where it runs: the requests (guardedFetch, sources/fetch.js), parsing JSON (nested at most
 * MAX_DEPTH deep) and finding the rows (a JSON Pointer, own properties only) in the main thread,
 * where a backend's credentials would stay; the rows as plain values (a nested value as JSON text)
 * go to a worker, which encodes them and runs the operation as a table job. A JSON answer is read
 * while it streams (sources/json-rows.js): each row becomes a row of the table (tableBuilder) as it
 * arrives, so the page's bytes and its parsed objects are never held whole. Where the asOf or next
 * pointer reaches into the rows, the page is read whole instead (parsed). A CSV answer's bytes are
 * read in a worker (compute.js read), which gives back a packed table (packed.js) without the hidden
 * columns; that table is kept and goes to the operation's worker.
 *
 * Loading goes through sources/run.js like a code source's: the source's timeMs for all pages, one
 * load in flight per key, the load limits, kept data for ttl seconds per caller (the identity is
 * part of the key; a caller without one keeps and shares nothing; for a token exchange or a claim
 * the client and its scopes too; the caller's values and identity only as a keyed digest), an
 * answer kept without the columns the caller's levels hide (JSON and CSV alike), last good data
 * after a transient failure only.
 *
 * The backend's sign-in (http.auth) is sources/auth.js's: its headers go on every page, after the
 * static ones; a 401 drops the token it was sent and the page is asked once more with a new one.
 *
 * A backend's answer never reaches a caller in words: a status becomes a SourceError (BACKEND_ANSWERS)
 * whose text is pivotkit's, a GuardedFetchError's message goes to the log at debug only, and a body is
 * read for its rows and nothing else.
 */

import { randomBytes } from "node:crypto";
import { cleanText } from "pivotkit-core/import";
import { LIMITS } from "pivotkit-core";
import { retryAfterSeconds } from "pivotkit-node/net";
import { OperationError } from "pivotkit-report/operations";
import { identityKey } from "../auth.js";
import { overLimit } from "../data.js";
import { isPacked, packedBytes } from "../packed.js";
import { httpSettingsOf } from "../options/http.js";
import { requestId } from "../request-id.js";
import { settingError } from "../result-limits.js";
import { jsonDepth } from "../input-depth.js";
import { asOfText } from "./as-of.js";
import { backendHeaders, dropToken } from "./auth.js";
import { guardedFetch, GuardedFetchError, upstreamCauseOf } from "./fetch.js";
import { shapeFailure, shownOf, tableBuilder } from "./http-table.js";
import { AnswerShapeError, INDEX, rowsReader } from "./json-rows.js";
import { canonicalJson, configHashOf, envIdOf, privatePart, tableKeyOf } from "./keys.js";
import { SourceError, loadRunner, ownError } from "./run.js";
import { expandUrl, loggedPath } from "./template.js";

export { upstreamCauseOf };
export { tableBuilder, tableOf } from "./http-table.js";

/** The deepest a JSON answer may be nested. */
export const MAX_DEPTH = 64;

/** The longest Retry-After pivotkit passes on, in seconds. */
const RETRY_AFTER_MAX = 3600;

/** The words of the answers a caller may read (pivotkit's own; a backend's text never reaches a caller). */
export const BACKEND_TEXT = Object.freeze({
    rejected: "the backend did not accept these parameters",
    nothing: (values) => `nothing you may see for ${values}: check the value${values.includes(",") ? "s" : ""}`
});

/**
 * What a guardedFetch is: the server's, or a test's own (createGuardedFetch with a certificate and a
 * lookup of its own); and the table builder a load uses, which a test may wrap to see what it keeps.
 * Not part of the package's API; no option reaches it.
 */
export const httpMeans = { fetch: guardedFetch, tableBuilder: (/** @type {Parameters<typeof tableBuilder>} */ ...args) => tableBuilder(...args) };

/** How deeply a JSON text is nested: input-depth.js, the one count of it. */
export { jsonDepth };

/**
 * The value at a JSON Pointer's keys, own properties only (a key of an object's prototype matches
 * nothing); undefined when nothing is there.
 * @param {unknown} value
 * @param {string[]} keys
 */
export function pointerValue(value, keys) {
    let at = value;
    for (const key of keys) {
        if (Array.isArray(at)) {
            if (!INDEX.test(key) || Number(key) >= at.length) {
                return undefined;
            }
            at = at[Number(key)];
        } else if (at !== null && typeof at === "object" && Object.hasOwn(at, key)) {
            at = /** @type {Record<string, unknown>} */ (at)[key];
        } else {
            return undefined;
        }
    }
    return at;
}

/**
 * A Retry-After header in seconds, capped at RETRY_AFTER_MAX (a longer wait is passed on as the cap);
 * undefined without one.
 */
function retryAfterOf(value) {
    const seconds = retryAfterSeconds(value);
    return seconds === null ? undefined : Math.min(seconds, RETRY_AFTER_MAX);
}

/**
 * A backend's status as the caller gets it (every kind of source answers alike):
 *
 *   400, 422                        INVALID_INPUT "the backend did not accept these parameters"
 *   401, 403, 404 with params       DATA_NOT_AVAILABLE "nothing you may see for customer=xyz: check the value"
 *                                   (one answer for the three, so other tenants' names cannot be probed;
 *                                   it names only parameters a caller sets: none with a default or a claim)
 *   401, 403 without params         SOURCE_UNAVAILABLE, reason "refused"
 *   404 without params              SOURCE_UNAVAILABLE, reason "setup" (the address is wrong)
 *   429, 502, 503, 504              SOURCE_UNAVAILABLE, transient, Retry-After passed on
 *   anything else                   SOURCE_UNAVAILABLE
 *
 * @param {number} status
 * @param {Record<string, any> | undefined} declared  the source's params
 * @param {Record<string, string | number | boolean> | null} values  the caller's checked values
 * @param {Record<string, string>} headers
 * @returns {SourceError}
 */
export function backendAnswer(status, declared, values, headers) {
    if (status === 400 || status === 422) {
        return new SourceError("INVALID_INPUT", { publicMessage: BACKEND_TEXT.rejected, status });
    }
    if ((status === 401 || status === 403 || status === 404) && declaresParams(declared)) {
        // a default is the operator's and a claim's value the sign-in's: neither is said back
        const given = Object.entries(values ?? {})
            .filter(([k]) => declared?.[k]?.default === undefined && declared?.[k]?.claim === undefined)
            .map(([k, v]) => `${k}=${v}`);
        return new SourceError("DATA_NOT_AVAILABLE", { publicMessage: BACKEND_TEXT.nothing(given.length ? given.join(", ") : "these parameters"), status });
    }
    if (status === 401 || status === 403) {
        return new SourceError("SOURCE_UNAVAILABLE", { status, transient: false, reason: "refused" });
    }
    if (status === 404) {
        return new SourceError("SOURCE_UNAVAILABLE", { status, transient: false, reason: "setup" });
    }
    const retryAfter = retryAfterOf(headers["retry-after"]);
    return new SourceError("SOURCE_UNAVAILABLE", { status, ...(retryAfter !== undefined ? { retryAfter } : {}) });
}

/**
 * Whether a source declares parameters.
 * @param {Record<string, any> | undefined} declared  sources.<id>.params
 */
export const declaresParams = (declared) => Boolean(declared && Object.keys(declared).length);

/** A system error code of a certificate that the server's trusted authorities do not cover. */
const CERTIFICATE = /CERT|SELF_SIGNED|UNABLE_TO_VERIFY|ALTNAME|UNABLE_TO_GET_ISSUER/;

/** The codes of a certificate whose signer the server does not know (not an expired one, not another host's name). */
const UNKNOWN_SIGNER = /SELF_SIGNED|UNABLE_TO_VERIFY|UNABLE_TO_GET_ISSUER/;

/**
 * What the operator does about a certificate the server does not trust. Node reads
 * NODE_EXTRA_CA_CERTS once, at start: with it set and a signer the server does not know, that file
 * holds no authority that signed the certificate.
 * @param {Record<string, string | undefined>} env
 * @param {string} failure  the error's message and system code
 */
export const certificateHint = (env, failure) =>
    env.NODE_EXTRA_CA_CERTS && UNKNOWN_SIGNER.test(failure)
        ? "a certificate error: NODE_EXTRA_CA_CERTS is set, but no certificate in that file signed this server's certificate; add the certificate authority that did and start the server again"
        : "a certificate error: for an internal certificate authority start the server with NODE_EXTRA_CA_CERTS set to its certificate file";

/** The guardedFetch codes that mean the source's settings are wrong (an address it may not reach, a redirect). */
const SETUP_CODES = new Set(["BAD_URL", "NOT_HTTPS", "USERINFO", "BAD_HEADER", "BAD_METHOD", "BAD_BODY", "IP_LITERAL", "REFUSED_ADDRESS", "REDIRECT"]);

/**
 * The fields of an upstream warning: why (upstreamCauseOf's words), the backend's name (never its
 * address), its status where it answered, and the time since the source's request started. Only
 * the line of a status the backend answered adds the URL template: the operator's own setting,
 * without a caller's value.
 * @param {import("../options/http.js").HttpSettings} settings
 * @param {number} started
 * @param {string} cause
 * @param {number} [status]
 */
const upstreamFields = (settings, started, cause, status) => ({ cause, ...(settings.backend ? { backend: settings.backend } : {}), ...(status ? { upstreamStatus: status } : {}), upstreamMs: Date.now() - started });

/**
 * A GuardedFetchError as the source's failure: never with its message (it can name a host or a
 * system error code), which goes to the log at debug with the request's id; at warn its cause.
 * @param {GuardedFetchError} error
 * @param {{ id: string, log: any, maxBytes: number, settings: import("../options/http.js").HttpSettings, started: number }} how
 */
function fetchFailure(error, how) {
    // what the operator does about it, for the debug log and check-source
    const hint =
        error.code === "REFUSED_ADDRESS" && !how.settings.intranet && /private/.test(error.message)
            ? `; for an internal API set intranet: true on ${how.settings.backend ? `the backend (httpSources.backends.${how.settings.backend}.intranet)` : `the source (sources.${how.id}.http.intranet)`}`
            : error.code === "NETWORK" && CERTIFICATE.test(`${error.message} ${/** @type {any} */ (error.cause)?.code ?? ""}`)
              ? `; ${certificateHint(process.env, `${error.message} ${/** @type {any} */ (error.cause)?.code ?? ""}`)}`
              : "";
    how.log.debug(`the source ${how.id}: the request failed (${error.code}): ${String(error.message).slice(0, 300)}${hint}`, { source: how.id, requestId: requestId() });
    if (error.code !== "ABORTED") {
        const fields = upstreamFields(how.settings, how.started, upstreamCauseOf(error), error.status);
        how.log.warn(`the source ${how.id}: the backend failed (${fields.cause})`, { source: how.id, ...fields });
    }
    if (error.code === "TOO_LARGE") {
        return sourceLimit(new OperationError("LIMIT_EXCEEDED", `the source ${how.id} answered more than ${how.maxBytes.toLocaleString("en-US")} bytes (http.maxBytes)`));
    }
    if (error.code === "ABORTED") {
        // the caller went away or the time limit fired: sources/run.js says which
        return error;
    }
    if (SETUP_CODES.has(error.code)) {
        return new SourceError("SOURCE_UNAVAILABLE", { transient: false, reason: "setup" });
    }
    return new SourceError("SOURCE_UNAVAILABLE", { transient: error.code === "TIMEOUT" || error.transient === true });
}

/** An error over one of the source's own limits (http.maxBytes, http.maxPages): the request line's `limit` says "source". */
const sourceLimit = (error) => ownError(Object.assign(error, { limit: "source" }));

/** A source with a page after http.maxPages. */
const morePages = (id, max) => sourceLimit(new OperationError("LIMIT_EXCEEDED", `the source ${id} has more than ${max} pages (http.maxPages)`));

/** A streamed answer past limits.rows, said at its first row over it: the total is not counted. */
const moreRows = (max) => ownError(settingError("limits.rows", `more rows than the limit of ${max.toLocaleString("en-US")} (limits.rows)`));

/**
 * Whether a JSON answer is read while it streams: not where the asOf or next pointer reaches into
 * the rows, which the streamed body leaves out.
 * @param {import("../options/http.js").HttpSettings} settings
 */
export function streamsRows(settings) {
    if (settings.format === "csv") {
        return false;
    }
    const next = settings.paging && "next" in settings.paging ? settings.paging.next : null;
    const inside = (/** @type {string[] | null | undefined} */ keys) => Boolean(keys) && /** @type {string[]} */ (keys).length > settings.rows.length && settings.rows.every((k, i) => /** @type {string[]} */ (keys)[i] === k);
    return !inside(settings.asOf) && !inside(next);
}

/** The next page's address of a Link header (rel="next"), or null. */
function linkNext(value) {
    for (const part of String(value ?? "").split(/,(?=\s*<)/)) {
        const m = /^\s*<([^>]*)>\s*;(.*)$/s.exec(part);
        if (m && /(?:^|;)\s*rel\s*=\s*"?(?:[^";]*\s)?next(?:\s[^";]*)?"?\s*(?:;|$)/i.test(m[2])) {
            return m[1];
        }
    }
    return null;
}

/**
 * What a load saw, for check-source (never values): each page's status, content type and bytes, the
 * body's top-level keys when the rows' pointer matched nothing.
 * @typedef {{ pages: Array<{ status: number, type: string, bytes: number }>, keys?: string[], found?: string, asOfRaw?: boolean, auth?: import("./auth.js").AuthTrace }} LoadTrace
 */

/**
 * @typedef {{ signal: AbortSignal, limits: import("pivotkit-core").Limits, log: any, env?: Record<string, string | undefined>, declared: Record<string, any> | undefined, caller: import("../registry.js").Caller, fetch?: typeof guardedFetch, trace?: LoadTrace, levels?: import("../data.js").SourceSpec["levels"] }} LoadOptions  levels: the caller's, whose hidden columns are never kept
 */

/**
 * Loads an HTTP source's data: every page, its rows as a table, when the data is from.
 * @param {import("../options/http.js").HttpSettings} settings
 * @param {Record<string, string | number | boolean> | null} values  the caller's checked values
 * @param {LoadOptions} how
 * @returns {Promise<{ table: { columns: string[], rows: unknown[][] } | null, upload: { bytes: Uint8Array, format: "csv" } | null, asOf: string, pages: number, bytes: number }>}
 */
export async function loadHttp(settings, values, how) {
    const fetch = how.fetch ?? httpMeans.fetch;
    const { id, template } = settings;
    const started = Date.now();
    const maxBytes = Math.min(settings.maxBytes, how.limits.fileBytes ?? settings.maxBytes);
    const fixed = { accept: settings.format === "csv" ? "text/csv" : "application/json", ...settings.headers };
    const signIn = (trace) => backendHeaders(settings.auth, how.caller, { signal: how.signal, id, log: how.log, env: how.env, fetch, ...(settings.backend ? { backend: settings.backend } : {}), ...(trace ? { trace } : {}) });
    // the sign-in's headers last: a static header never stands in for them
    if (how.trace && settings.auth) {
        how.trace.auth = { kind: settings.auth.kind };
    }
    let headers = { ...fixed, ...(await signIn(how.trace?.auth)) };
    let retried = false;
    const rows = pageTable(settings, how);
    const streams = streamsRows(settings);
    let bytes = 0;
    let pages = 0;
    const seen = new Set();
    let extra = pageParams(settings.paging) ?? {};
    /** @type {URL | null} */
    let url = expandUrl(template, values, extra);
    // page and offset paging cannot know a page is the last until the next one is empty: after
    // maxPages pages one more is asked for, which must have no rows
    let probing = false;
    while (url) {
        seen.add(url.href);
        /** This page's rows while it streams (a 2xx answer only), and how many it had. */
        let reader = /** @type {ReturnType<typeof rowsReader> | null} */ (null);
        let status = 0;
        const consume = (/** @type {number} */ code) => {
            status = code;
            if (code < 200 || code > 299) {
                return null;
            }
            reader = rows.reader(probing);
            return reader.push;
        };
        let answer;
        try {
            answer = await fetch(url, { headers, signal: how.signal, maxBytes: maxBytes - bytes, timeMs: Math.max(settings.timeMs - (Date.now() - started), 1), allowPrivate: settings.intranet, allowIpLiterals: settings.allowIpLiterals, ...(streams ? { consume } : {}) });
        } catch (e) {
            if (e instanceof AnswerShapeError) {
                throw shapeFailure(id, how.log, e.message, upstreamFields(settings, started, "bad_body", status));
            }
            throw e instanceof GuardedFetchError ? fetchFailure(e, { id, log: how.log, maxBytes, settings, started }) : e;
        }
        if (answer.status === 401 && !retried && dropToken(settings.auth, how.caller, headers, how.env)) {
            // the backend no longer takes the kept token: once more with a new one
            retried = true;
            how.log.debug(`the source ${id}: the backend answered 401; its token is asked for again`, { source: id, requestId: requestId() });
            headers = { ...fixed, ...(await signIn(undefined)) };
            continue;
        }
        pages++;
        bytes += answer.size;
        checkAnswer(settings, values, how, answer, extra, started);
        if (settings.format === "csv") {
            return { table: null, upload: { bytes: answer.body, format: "csv" }, asOf: asOfText(new Date()) ?? "", pages, bytes };
        }
        const upstream = () => upstreamFields(settings, started, "bad_body", answer.status);
        const body = reader ? endOf(reader, { id, log: how.log, upstream }) : parsed(answer.body, { id, log: how.log, upstream });
        const count = rows.addPage(body, reader, pages, probing, upstream);
        if (probing) {
            break;
        }
        url = nextPage(settings, body, answer.headers, url, count, seen, how.log);
        if (!url) {
            break;
        }
        const params = pageParams(settings.paging, extra);
        if (params) {
            extra = params;
            url = expandUrl(template, values, extra);
        }
        if (pages >= settings.maxPages) {
            if (!params) {
                throw morePages(id, settings.maxPages);
            }
            probing = true;
        }
    }
    const { table, asOf } = rows.finish();
    return { table, upload: null, asOf, pages, bytes };
}

/**
 * Page numbers and offsets fill the template, starting with the configured page or offset zero.
 * A next pointer or Link supplies the address itself.
 * @param {import("../options/http.js").HttpSettings["paging"]} paging
 * @param {Record<string, string | number>} [previous]
 * @returns {Record<string, string | number> | null}
 */
function pageParams(paging, previous) {
    if (paging && "page" in paging) {
        return { [paging.page]: previous ? Number(previous[paging.page]) + 1 : paging.start };
    }
    if (paging && "offset" in paging) {
        return { [paging.offset]: previous ? Number(previous[paging.offset]) + paging.size : 0, [paging.limit]: paging.size };
    }
    return null;
}

/**
 * Record the answer for check-source and report a backend error before reading its body.
 * @param {import("../options/http.js").HttpSettings} settings
 * @param {Record<string, string | number | boolean> | null} values
 * @param {LoadOptions} how
 * @param {import("./fetch.js").GuardedResponse} answer
 * @param {Record<string, string | number>} extra
 * @param {number} started
 */
function checkAnswer(settings, values, how, answer, extra, started) {
    const { id, template } = settings;
    how.trace?.pages.push({ status: answer.status, type: cleanText(String(answer.headers["content-type"] ?? "")).slice(0, 100), bytes: answer.size });
    how.log.debug(`the source ${id}: GET ${loggedPath(template, extra)} answered ${answer.status}`, { source: id, status: answer.status, requestId: requestId() });
    if (answer.status < 200 || answer.status > 299) {
        how.log.warn(`the source ${id}: the backend answered ${answer.status}`, { source: id, status: answer.status, template: template.text, ...upstreamFields(settings, started, "http_status", answer.status) });
        if (answer.status === 401 && settings.auth?.kind === "header") {
            // a caller of a source with params reads DATA_NOT_AVAILABLE: this line says where to look
            how.log.warn(`the source ${id}: the backend answered 401 to the header from ${settings.auth.at}.value: check the secret behind it`, { source: id, requestId: requestId() });
        }
        throw backendAnswer(answer.status, how.declared, values, answer.headers);
    }
}

/**
 * One table across the pages. A streamed row goes straight into it; a whole page adds its rows
 * once its body has been read. The first page gives the table's time.
 * @param {import("../options/http.js").HttpSettings} settings
 * @param {LoadOptions} how
 */
function pageTable(settings, how) {
    const { id } = settings;
    const table = httpMeans.tableBuilder(how.limits, { id, log: how.log, ...(how.levels ? { levels: how.levels } : {}) });
    /** The rows of the pages read so far (a list's header counted). */
    let total = 0;
    /** @type {unknown} */
    let asOfValue;

    /** @param {boolean} probing */
    function reader(probing) {
        let count = 0;
        return rowsReader(settings.rows, {
            maxDepth: MAX_DEPTH,
            // the first row past limits.rows, or any row of the page after maxPages, ends the read:
            // the rest of the answer is not counted (a total would cost time for nothing)
            onRow: (row) => {
                count++;
                if (probing) {
                    throw morePages(id, settings.maxPages);
                }
                if (total + count > how.limits.rows) {
                    throw moreRows(how.limits.rows);
                }
                table.add(row);
            }
        });
    }

    /**
     * @param {unknown} body
     * @param {ReturnType<typeof rowsReader> | null} stream
     * @param {number} pages
     * @param {boolean} probing
     * @param {() => Record<string, unknown>} upstream
     */
    function addPage(body, stream, pages, probing, upstream) {
        if (pages === 1 && settings.asOf) {
            asOfValue = pointerValue(body, settings.asOf);
        }
        const found = pageRows(settings, body, how, upstream);
        // a streamed page's list is empty in its body: its rows went to the table as they arrived
        const count = stream ? stream.rows : found.length;
        if (probing) {
            if (count) {
                throw morePages(id, settings.maxPages);
            }
            return 0;
        }
        if (total + count > how.limits.rows) {
            throw overLimit("rows", total + count, how.limits.rows, "rows");
        }
        if (!stream) {
            for (const row of found) {
                table.add(row);
            }
        }
        total += count;
        return count;
    }

    function finish() {
        const given = asOfValue !== undefined ? asOfText(typeof asOfValue === "string" || typeof asOfValue === "number" ? asOfValue : null, { epoch: "s" }) : null;
        if (how.trace && settings.asOf) {
            how.trace.asOfRaw = asOfValue !== undefined;
        }
        if (asOfValue !== undefined && given === null) {
            how.log.debug(`the source ${id}: its asOf did not parse; the time it arrived stands in`, { source: id });
        }
        return { table: table.finish(), asOf: given ?? asOfText(new Date()) ?? "" };
    }

    return { reader, addPage, finish };
}

/**
 * The rows at the configured pointer, with a description for check-source when it finds no list.
 * @param {import("../options/http.js").HttpSettings} settings
 * @param {unknown} body
 * @param {LoadOptions} how
 * @param {() => Record<string, unknown>} upstream
 */
function pageRows(settings, body, how, upstream) {
    const { id } = settings;
    const found = pointerValue(body, settings.rows);
    if (Array.isArray(found)) {
        return found;
    }
    const kind = found === undefined ? "nothing" : found === null ? "null" : typeof found === "object" ? "an object" : `a ${typeof found}`;
    // the keys of what was found (or of the body), so check-source can say where the rows are
    const shown = found !== null && typeof found === "object" ? found : body;
    if (how.trace && shown !== null && typeof shown === "object") {
        how.trace.keys = Object.keys(shown).slice(0, 30).map((k) => cleanText(k).slice(0, 60));
        how.trace.found = kind;
    }
    const what = found === undefined ? "has no rows at" : `has ${kind}, not a list of rows, at`;
    how.log.warn(`the source ${id}: the answer ${what} ${settings.rowsText || '"" (the whole body)'} (http.rows)`, { source: id, ...upstream() });
    throw shapeFailure(id, how.log, `the rows' pointer ${settings.rowsText || '""'} matched ${found === undefined ? "nothing" : "no list"}`);
}

/**
 * A streamed JSON answer's body around its rows (the rows' list empty), parsed; a body that is no
 * JSON is the source's failure, as parsed() says.
 * @param {ReturnType<typeof rowsReader>} reader
 * @param {{ id: string, log: any, upstream: () => Record<string, unknown> }} how
 */
function endOf(reader, how) {
    try {
        return reader.end();
    } catch (e) {
        throw e instanceof AnswerShapeError ? shapeFailure(how.id, how.log, e.message, how.upstream()) : e;
    }
}

/**
 * A JSON answer parsed; a body that is no UTF-8 text, no JSON or nested too deeply is the source's
 * failure (its words never reach a caller).
 * @param {Uint8Array} bytes
 * @param {{ id: string, log: any, upstream: () => Record<string, unknown> }} how  upstream: the fields of the warning for a body that cannot be read
 */
function parsed(bytes, how) {
    let text;
    try {
        text = new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^\uFEFF/, "");
    } catch {
        throw shapeFailure(how.id, how.log, "the answer is no UTF-8 text", how.upstream());
    }
    if (jsonDepth(text, MAX_DEPTH) > MAX_DEPTH) {
        throw shapeFailure(how.id, how.log, `the answer is nested deeper than ${MAX_DEPTH} levels`, how.upstream());
    }
    try {
        return JSON.parse(text);
    } catch {
        throw shapeFailure(how.id, how.log, "the answer is no JSON", how.upstream());
    }
}

/**
 * The next page's address, or null: by the paging setting; a `next` or `link` address only on the
 * same origin and path as the page just read (only its query may differ).
 * @param {import("../options/http.js").HttpSettings} settings
 * @param {unknown} body
 * @param {Record<string, string>} headers
 * @param {URL} current
 * @param {number} count  the rows of this page
 * @param {Set<string>} seen
 * @param {any} log
 * @returns {URL | null}
 */
function nextPage(settings, body, headers, current, count, seen, log) {
    const paging = settings.paging;
    if (!paging) {
        return null;
    }
    if ("page" in paging) {
        return count > 0 ? current : null;
    }
    if ("offset" in paging) {
        return count >= paging.size ? current : null;
    }
    const given = "next" in paging ? pointerValue(body, paging.next) : linkNext(headers.link);
    if (given === undefined || given === null || given === "" || given === false) {
        return null;
    }
    if (typeof given !== "string" || given.length > 4096) {
        throw shapeFailure(settings.id, log, "the next page's address is no text");
    }
    let next;
    try {
        next = new URL(given, current);
    } catch {
        throw shapeFailure(settings.id, log, "the next page's address does not parse");
    }
    if (next.origin !== current.origin || next.pathname !== current.pathname || next.username || next.password) {
        throw shapeFailure(settings.id, log, "the next page's address is on another host or path; pages must differ only in their query");
    }
    next.hash = "";
    return seen.has(next.href) ? null : next;
}

/**
 * A CSV answer read in a worker into a packed table without the hidden columns: the reader's and the
 * pool's errors (a limit, a body that is no CSV, BUSY, TIMEOUT) reach the caller as they are. The
 * worker keeps the data set by `tableKey`, so
 * the operation's job goes to it without the table.
 */
async function readCsv(computer, spec, upload, tableKey, asOf, signal) {
    try {
        return await computer.read(spec, upload, tableKey, asOf, signal);
    } catch (e) {
        throw e instanceof OperationError ? ownError(e) : e;
    }
}

/** A random name per configured source object, so two servers' sources of the same id never share data. */
const names = new WeakMap();
const nameOf = (source) => {
    if (!names.has(source)) {
        names.set(source, randomBytes(9).toString("base64url"));
    }
    return names.get(source);
};

/** The hash of a configured source object's settings, made once: the same object has the same settings (httpSettingsOf). */
const configHashes = new WeakMap();
const configHashFor = (source, settings) => {
    if (!configHashes.has(source)) {
        configHashes.set(source, configHashOf({ http: source.http, settings }));
    }
    return configHashes.get(source);
};

/**
 * About the bytes a kept table takes in the main thread's cache: a packed one (a CSV answer's) as
 * packed.js counts it; rows by their texts' length, other values as 8.
 */
function tableBytes(loaded) {
    if (loaded.upload) {
        // never kept (a caller without an identity), measured all the same
        return loaded.upload.bytes.byteLength;
    }
    if (isPacked(loaded.table)) {
        return packedBytes(loaded.table);
    }
    let bytes = 0;
    for (const c of loaded.table.columns) {
        bytes += 2 * c.length + 16;
    }
    for (const row of loaded.table.rows) {
        for (const v of row) {
            bytes += typeof v === "string" ? 2 * v.length + 16 : 8;
        }
    }
    return bytes;
}

/**
 * An HTTP source's data for a caller (or what is kept of it): sources/run.js with the source's
 * settings. The key holds the source, its settings' hash with the env its secrets are read from, the caller's values and identity (as a
 * keyed digest), the levels that decide the hidden columns, and the time zone and limits a CSV
 * answer is read with; without an identity nothing is kept or shared. What is kept never holds a
 * hidden column: a JSON answer's rows without them, a CSV answer read in a worker into a packed
 * table without them (for a caller without an identity, whose load is never kept, the bytes go to
 * the operation's worker as they are). `tableKey` names this load's table for the worker (a new load has a new one,
 * so a worker never answers from an older table).
 * @param {{ read: (spec: any, upload: { bytes: Uint8Array, format: "csv" }, tableKey: string | null, asOf: string | null, signal?: AbortSignal) => Promise<{ table: import("../packed.js").PackedTable, notes: any[], missed: string[] | null }> }} computer  compute.js's pool
 * @param {any} resolved  registry.resolve's
 * @param {import("../registry.js").Caller} caller
 * @param {any} log
 * @param {AbortSignal} [signal]
 * @param {Record<string, string | undefined>} [env]  where the sign-in reads its { env } secrets (default process.env)
 * @param {{ ms: number, setting: string }} [wait]  the most the caller waits for the load (run.js runLoad)
 * @param {(missed: string[] | null) => void} [noteMissed]  told of each new load's rules without a column (data.js missedOf), where this thread knows them
 */
export async function loadFor(computer, resolved, caller, log, signal = undefined, env = undefined, wait = undefined, noteMissed = undefined) {
    const source = resolved.source;
    const settings = httpSettingsOf(source);
    const spec = resolved.spec;
    const values = resolved.params ?? null;
    // a token exchange or a claim: the person through this client with these scopes (sources/auth.js)
    const bound = resolved.personBound === true;
    const identity = identityKey(caller, { client: bound });
    if (settings.auth?.kind === "tokenExchange" && (identity === null || typeof caller.subject !== "string")) {
        throw new OperationError("NOT_ALLOWED", `the source ${spec.id} needs a signed-in person (an OAuth token with a subject)`);
    }
    const person = identity ?? `client:${caller.client}`;
    const name = nameOf(source);
    // the settings hash a secret by its reference ({ env: NAME }); the env it is read from counts too
    const configHash = canonicalJson([configHashFor(source, settings), envIdOf(env)]);
    // the values and the identity only as a keyed digest; the levels that decide which columns are
    // dropped before the answer is kept (a caller whose profile shows more gets its own copy)
    const key = identity === null ? null : canonicalJson(["http", name, configHash, privatePart([values ?? {}, identity]), { default: spec.levels.default, fields: spec.levels.fields }, spec.timeZone ?? null, spec.limits]);
    const limits = { ...LIMITS, ...spec.limits };
    // a load's table (its serial: a new load is a new key) under the caller's levels and limits
    const tableKeyFor = (serial) => tableKeyOf({ kind: "http", id: `${name}:${spec.id}`, configHash: canonicalJson([configHash, serial, spec.timeZone ?? null]), params: values, identity, levels: spec.levels, limits: spec.limits });
    // the caller's levels: the columns they hide are left out while the rows arrive (tableBuilder)
    const ran = await loadRunner.runLoad(key, (loadSignal) => loadHttp(settings, values, { signal: loadSignal, limits, log, env, declared: source.params, caller, levels: spec.levels }), {
        // hidden columns never kept: a JSON answer's rows without them, a CSV answer read in a worker
        // (outside the source's timeMs, within compute.timeMs) into a packed table without them
        prepare: async ({ table, upload, asOf, pages, bytes }, readSignal) => {
            const serial = randomBytes(9).toString("base64url");
            if (upload && key === null) {
                // a caller without an identity: nothing is kept (runLoad keeps nothing under a null
                // key), so the bytes go straight to the operation's worker, which drops the hidden columns
                return { table: null, upload, notes: [], asOf, pages, bytes, serial };
            }
            const { missed, ...read } = upload ? await readCsv(computer, spec, upload, tableKeyFor(serial), asOf, readSignal) : { table: shownOf(spec.levels, /** @type {any} */ (table)), notes: [], missed: /** @type {any} */ (table).missed };
            noteMissed?.(missed);
            return { ...read, asOf, pages, bytes, serial };
        },
        source: name,
        label: spec.id,
        bucket: person,
        owner: person,
        timeMs: settings.timeMs,
        ttl: settings.ttl,
        maxStale: settings.maxStale,
        version: null,
        sizeOf: tableBytes,
        log,
        ...(signal ? { signal } : {}),
        ...(wait ? { wait } : {})
    });
    return { value: ran.value, stale: ran.stale, tableKey: tableKeyFor(ran.value.serial) };
}

export const httpKind = Object.freeze({
    async specOf() {
        return {};
    },

    /**
     * Loads the backend's data in this thread and runs the operation over it in a worker.
     * @param {any} computer
     * @param {string} op
     * @param {any} input
     * @param {any} resolved
     * @param {any} base
     * @param {import("../registry.js").Caller} caller
     * @param {any} log
     * @param {{ signal?: AbortSignal, env?: Record<string, string | undefined>, wait?: { ms: number, setting: string }, noteMissed?: (missed: string[] | null) => void }} [how]  env: where the sign-in reads its { env } secrets (the context's); wait: the most the caller waits for the load; noteMissed: loadFor's
     */
    async run(computer, op, input, resolved, base, caller, log, how = {}) {
        const { value, stale, tableKey } = await loadFor(computer, resolved, caller, log, how.signal, how.env, how.wait, how.noteMissed);
        const job = { ...base, spec: resolved.spec, tableKey, asOf: value.asOf, ...(value.upload ? { upload: value.upload } : { table: value.table }), ...(value.notes.length ? { notes: value.notes } : {}) };
        const ran = await computer.run(op, input, job);
        return { ...ran, asOf: ran.asOf ?? value.asOf, stale };
    }
});
