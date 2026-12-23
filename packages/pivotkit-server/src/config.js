/*
 * The server's options, shared by the MCP server and the REST service: one table of every key with
 * its type (OPTION_KEYS, composed from this module's keys and each feature's fragment in options/), the check of an options object against it (validateOptions: an unknown key
 * is an error with "did you mean"), and the configuration file (loadConfig: JSON, paths relative to
 * the file). The runners' flags are made from the same table, so the docs' configuration reference,
 * the help and the checks cannot drift apart.
 */

import { readFileSync } from "node:fs";
import { dirname, isAbsolute, resolve } from "node:path";
import { LIMITS, closest } from "pivotkit-core";
import { OPERATION_NAMES } from "pivotkit-report/operations";
import { REST_BASE, SOURCE_ID } from "pivotkit-node/rest";
import { POLICY_LEVELS } from "./policy.js";
import { STATS_DISTINCT } from "./stats.js";
import { expiryOf } from "./signed-tokens.js";
import { FRAGMENTS, composeSlots } from "./options/index.js";
import { ANSWER_IDLE_RANGE, CONNECTION_LIMITS } from "./listen.js";
import { SERVER_LIMITS } from "./server-limits.js";
import { PAGE } from "./options/branding.js";
import { CREATE_NEEDS_FILE, ConfigError, checkOrigins, configErrorOf } from "./options/shared.js";
import { parseJson } from "./json-text.js";
import { linkParamsProblem } from "./link-params.js";

/** The error of a wrong option (options/shared.js, so a fragment can throw it without importing this module). */
export { ConfigError } from "./options/shared.js";

/**
 * @typedef {object} PolicyOptions
 * @property {"show" | "values" | "summary" | "hide"} [default]  the level of a field without its own (default "summary")
 * @property {Record<string, "show" | "values" | "summary" | "hide">} [fields]  levels by field name (case-insensitive)
 * @property {number} [items]  values listed per "show" field (default 20)
 * @property {number} [valuesMax]  server and source only: the most distinct values a "values" field may have (default 50, at most 1000)
 * @property {boolean | { maxDistinct?: number, minRowsPerValue?: number, minRows?: number, deny?: string[] }} [autoValues]  server and source only: the automatic "values" level for text fields that look like categories, where no default is written (default false)
 * @property {boolean} [rows]  show the row count (default true)
 * @property {boolean} [counts]  show distinct and blank counts (default true)
 * @property {{ cells?: number, bytes?: number } | false} [inline]  results that may come back in the tool result (default 500 cells, 32 KiB)
 * @property {boolean} [results]  REST: the caller may download a rendered file (POST /api/v1/views/render/file; default false)
 * @property {boolean} [data]  server and profiles only: the caller may send its own data (source "inline:"); REST only with true, MCP unless false
 * @property {string[]} [records]  profiles only: the source ids whose rows the profile's callers may read (POST /api/v1/sources/records; off by default)
 * @property {Record<string, PolicyOptions>} [profiles]  server level only: named policies bound to tokens, OAuth clients, groups or scopes (auth.tokens[].profile, auth.clientProfiles, auth.groupProfiles, auth.scopeProfiles, auth.defaultProfile)
 */

/**
 * @typedef {object} SourceOptionsBase  what every source takes; SourceOptions adds load, version and cacheShared
 * @property {string} [file]  a CSV, TSV, JSON or XLSX file (relative to the config file)
 * @property {string} [title]
 * @property {string} [description]
 * @property {string} [sheet]  a workbook's sheet
 * @property {string} [link]  the address of the page that shows this source's reports (create_link)
 * @property {string} [linkKey]  the report's key on that page, when it has more than one
 * @property {string[]} [linkParams]  the params a link from create_link may carry in the page's query string (link-params.js)
 * @property {string} [template]  an HTML print template file for render_view's html
 * @property {Record<string, string | Record<string, unknown>>} [views]  named views: a view file's path or a view, by name (options/views.js)
 * @property {string} [viewsDir]  a folder of view files, each a named view (options/views.js)
 * @property {string[]} [scopes]  OAuth scopes a caller needs to see and use the source
 * @property {PolicyOptions} [policy]
 * @property {Record<string, { type: "string" | "integer" | "number" | "boolean", required?: boolean, title?: string, description?: string, example?: string | number | boolean, enum?: Array<string | number>, pattern?: string, minLength?: number, maxLength?: number, minimum?: number, maximum?: number, format?: "date", default?: string | number | boolean, claim?: string }>} [params]  values a caller passes with the source (a code source gets them: load(params, { caller })); claim: filled from that claim of the caller's verified token, never from the caller; title: the name a live report shows for it (record 0022)
 * @property {Record<string, { description?: string }>} [fields]  the operator's words about fields, shown by describe_source (at most 500 characters each)
 * @property {import("./options/http.js").HttpSourceOptions} [http]  an HTTP source: the backend's address and how to read its answer (instead of file or load)
 * @property {number} [ttl]  code and HTTP sources: seconds a load is reused (code: default only while version() gives the same; HTTP: 60)
 * @property {number} [maxStale]  code and HTTP sources: seconds the last good data stands in after a transient failure (default 3600; 0: never)
 * @property {{ maxRows?: number }} [records]  the rows route: a lower row limit for this source than rest.records.maxRows
 * @property {number} [timeMs]  code and HTTP sources: the longest load, in ms (code: default 30000, HTTP: 15000; the signal is aborted then)
 */

/**
 * A source: a file, or a library host's code source (load instead of file; sources/code.js), whose
 * load gets the caller unless cacheShared is true (then null: one copy of the data for all callers).
 * version is called at once on every call (never awaited) and must be cheap; kept data is reused
 * while it gives the same value. perPerson: true says its data differs per caller, so its reports
 * get only links the person who asked can open (delivery.js).
 * @typedef {SourceOptionsBase & ({ load?: import("./sources/code.js").SourceLoad, version?: import("./sources/code.js").SourceVersion, cacheShared?: false, perPerson?: boolean } | { load: import("./sources/code.js").SharedSourceLoad, version?: import("./sources/code.js").SharedSourceVersion, cacheShared: true })} SourceOptions
 */

/**
 * @typedef {object} ServerOptions
 * @property {Record<string, SourceOptions>} [sources]
 * @property {{ allowDirs?: string[], list?: boolean, hardLinks?: boolean, scopes?: string[], policy?: PolicyOptions }} [files]
 * @property {{ dir?: string, create?: boolean, baseUrl?: string, maxFiles?: number, maxMb?: number, maxAgeDays?: number, draftMaxAgeDays?: number, template?: string, downloads?: import("./options/downloads.js").DownloadOptions, upload?: import("./options/upload.js").UploadOptions }} [output]  create: make a missing dir at start (default true); draftMaxAgeDays: delete schedule drafts that still wait for approval after that many days (0: never, the default); template: the print template of every html report whose source has none (inline: and file: data too); downloads: the server's own download links; upload: the operator's store
 * @property {PolicyOptions} [policy]
 * @property {Partial<import("pivotkit-core").Limits>} [limits]
 * @property {string} [locale]
 * @property {string} [timeZone]
 * @property {{ workers?: number, timeMs?: number, memoryMb?: number, queueMs?: number }} [compute]
 * @property {{ host?: string, port?: number, publicUrl?: string, allowHosts?: string[], allowOrigins?: string[], page?: boolean | { sources?: boolean, url?: string }, enable?: Array<"mcp" | "rest">, trustProxy?: boolean, graceMs?: number, maxConnectionsPerAddress?: number, answerIdleMs?: number }} [http]
 * @property {{ name?: string, docsUrl?: string | null, schemaUrl?: string, icon?: string, colors?: { light?: { accent: string, accentText: string }, dark?: { accent: string, accentText: string } }, support?: { name: string, url: string } }} [branding]  the operator's name, documentation, schema address, icon, colours and support (options/branding.js)
 * @property {{ serve?: "auto" | "on" | "off" }} [docs]  whether /docs/ serves the documentation the container image brings (options/docs.js)
 * @property {AuthOptions} [auth]
 * @property {RestOptions} [rest]
 * @property {{ rateLimit?: { perMinute?: number, burst?: number, failedAuthPerMinute?: number }, concurrency?: number, data?: false | { rows?: number, cells?: number, bytes?: number } }} [mcp]  the MCP endpoint over HTTP: its limits per caller, and per address for refused tokens; data: inline data off, or a lower cap
 * @property {import("./options/http.js").HttpSourcesOptions} [httpSources]  HTTP sources on or off, IP addresses as hosts, backends defined once
 * @property {{ maxMb?: number }} [sourceCache]  the loaded data of code and HTTP sources the process keeps (default 256 MiB; one owner a quarter)
 * @property {"debug" | "info" | "warn" | "error" | "off" | { level?: "debug" | "info" | "warn" | "error" | "off", format?: "auto" | "text" | "json", address?: "on" | "off" }} [log]  the log's level, or its level, format and addresses (options/log.js)
 * @property {{ subject?: "off" | "hash" | "plain", key?: { env?: string, file?: string, create?: boolean } }} [audit]  the person in the log lines of calls, requests and downloads (default off)
 * @property {string} [baseDir]  where relative paths start (loadConfig sets the config file's directory; default the working directory)
 */

/** @typedef {ServerOptions} McpOptions  the same options under the MCP server's name */

/**
 * @typedef {object} RestOptions
 * @property {string} [resource]  OAuth: the REST service's resource (default the origin of auth.resource with /api/v1)
 * @property {string[]} [audience]  OAuth: the audiences a REST token may carry (default the resource)
 * @property {{ clientId: string }} [signIn]  OAuth: the public client pivotkit login signs in with, published in the metadata (options/issuer.js)
 * @property {string[]} [requiredScopes]  OAuth: scopes every REST call needs (default auth.requiredScopes)
 * @property {{ origins?: string[], maxAge?: number }} [cors]  browser origins allowed to call (exact origins; none by default)
 * @property {"auth" | "public" | "off"} [openapi]  /openapi.json: for authenticated callers (default), for anyone, or not served
 * @property {boolean} [inline]  csv and json results may come back in the JSON answer (default false)
 * @property {{ perMinute?: number, burst?: number, failedAuthPerMinute?: number }} [rateLimit]  per caller, and per address for refused tokens
 * @property {number} [concurrency]  requests of one caller at once (default 4)
 * @property {{ maxBytes?: number }} [data]  the largest body of a caller that may send data (default 10 MiB, at most 64 MiB)
 * @property {{ maxRows?: number, maxCells?: number, concurrency?: number, waitMs?: number, loadMs?: number, idleMs?: number, writeMs?: number }} [records]  the rows route's bounds (options/records.js RECORDS_DEFAULTS)
 * @property {{ origins?: string[], minutes?: number, key?: { env?: string, file?: string, create?: boolean }, levels?: string[], viewer?: boolean, unchangedCsv?: boolean }} [browser]  the browser path: browser tokens, the pages that read rows with them and the viewer page (options/browser.js)
 */

/**
 * @typedef {object} AuthOptions
 * @property {"none" | "token" | "oauth"} [mode]
 * @property {boolean} [allowUnauthenticated]  "none" on an address other than loopback
 * @property {Array<{ name: string, env?: string, file?: string, create?: boolean, scopes?: string[], profile?: string, expires?: string }>} [tokens]  create: make a missing file at start (state.js); expires: a date or date-time with a zone, refused from then on
 * @property {{ dir?: string, maxDays?: number }} [signedTokens]  the signed tokens the server issues itself (options/signed.js)
 * @property {Array<{ issuer: string, typ: string, maxMinutes?: number, scopes: string[], profiles?: string[], profile?: string, keys: Array<{ kid: string, publicKey: { env?: string, file?: string } }> }>} [externalIssuers]  tokens another system issues for its signed-in person (options/external.js)
 * @property {string} [issuer]  the one issuer; auth.issuers lists more (options/issuer.js)
 * @property {Array<{ issuer: string, jwksUri?: string, audience?: string[], requiredScopes?: string[] }>} [issuers]  the issuers whose tokens the server accepts, the first the one it names to clients (options/issuer.js)
 * @property {string} [resource]
 * @property {string[]} [audience]
 * @property {string[]} [algorithms]
 * @property {string} [jwksUri]
 * @property {string[]} [scopesSupported]
 * @property {string[]} [requiredScopes]
 * @property {Record<string, string[]>} [toolScopes]
 * @property {string} [scopeClaim]
 * @property {string} [subjectClaim]  the claim that names the person (default "sub"): the identity caches and bindings use
 * @property {number} [clockTolerance]
 * @property {string} [requireTyp]
 * @property {boolean} [allowInsecureIssuer]
 * @property {boolean} [intranet]  the issuer may be on a loopback or private address (options/issuer.js)
 * @property {Record<string, string>} [clientProfiles]  OAuth client id to policy profile
 * @property {Record<string, string>} [scopeProfiles]  OAuth scope to policy profile
 * @property {string} [groupsClaim]  the claim with a person's groups, a list (default "groups")
 * @property {string} [groupsSeparator]  also accept a text groups claim, split by this separator
 * @property {Array<{ group: string, profile: string }>} [groupProfiles]  a person's group to policy profile; the first matching entry wins
 * @property {string} [defaultProfile]  the profile of a signed-in caller no token, client, group or scope entry names
 * @property {boolean} [offerSourceScopes]  offer the sources' scopes in the OAuth metadata (default false)
 */

export { SERVER_LIMITS };

/**
 * The limits a server's sources are read with: SERVER_LIMITS under the operator's `limits` (the
 * registry's, check-config's and check-source's alike).
 * @param {ServerOptions} options
 * @returns {{ fileBytes: number, unpackedBytes: number, [limit: string]: number }}
 */
export const serverLimitsOf = (options) => ({ ...SERVER_LIMITS, ...(options.limits ?? {}) });

/** The defaults of the compute pool: compute-defaults.js. */
export { COMPUTE_DEFAULTS } from "./compute-defaults.js";

/**
 * The output directory's defaults: at most 1000 files and 1024 MiB of pivotkit's, and reports older
 * than 30 days deleted (maxAgeDays; 0: no age limit; a schedule draft waits for approval and stays,
 * unless the operator sets draftMaxAgeDays). The age limit applies by default
 * only to a directory of the reports' own (context.js), never where the operator's files lie.
 */
export const OUTPUT_DEFAULTS = Object.freeze({ maxFiles: 1000, maxMb: 1024, maxAgeDays: 30, draftMaxAgeDays: 0 });

/** The JWT signature algorithms accepted by default: asymmetric only. */
export const DEFAULT_ALGORITHMS = Object.freeze(["RS256", "PS256", "ES256", "EdDSA"]);

// A small schema language for the options: "string", "boolean", "integer", "strings" (array of
// strings), "function", { enum: [...] }, { object: {...} } (known keys), { map: <schema> } (any keys),
// { custom: (value) => problems } (a check of its own, each problem "<key path>: <what>").
//
// The table is composed: config.js's own keys below, grouped by slot (options/shared.js SLOTS), and
// each feature's fragment (options/<feature>.js) adds its keys to a slot. A key is declared once.

/** The parts of the HTTP server the runner of pivotkit-server can serve. */
export const ENDPOINTS = Object.freeze(["mcp", "rest"]);

/** A key whose schema is built from the composed slots (a top-level object, a source's policy). */
const SLOT = Symbol("slot");

/** A request limit's keys, the same for rest.* and mcp.*. */
const RATE_LIMIT = { object: { perMinute: "integer", burst: "integer", failedAuthPerMinute: "integer" } };

/** config.js's own keys by slot; the order is the one "known: ..." lists print. */
const BASE_SLOTS = {
    top: { sources: SLOT, files: SLOT, output: SLOT, policy: SLOT, limits: { map: "integer" }, locale: "string", timeZone: "string", compute: { object: { workers: "integer", timeMs: "integer", memoryMb: "integer", queueMs: "integer" } }, http: SLOT, auth: SLOT, mcp: SLOT, rest: SLOT, baseDir: "string" },
    source: { file: "string", load: "function", version: "function", title: "string", description: "string", sheet: "string", link: "string", linkKey: "string", linkParams: "strings", template: "string", scopes: "strings", policy: SLOT },
    // a profile's and files.policy's keys; a source's and the server's add the "values" settings,
    // which belong to the data, not to a caller (a profile never gets the automatic rule) or a file: path
    policy: { default: { enum: POLICY_LEVELS }, fields: { map: { enum: POLICY_LEVELS } }, items: "integer", rows: "boolean", counts: "boolean", inline: { or: [{ const: false }, { object: { cells: "integer", bytes: "integer" } }] }, results: "boolean" },
    http: { host: "string", port: "integer", publicUrl: "string", allowHosts: "strings", allowOrigins: "strings", page: PAGE, enable: { list: { enum: ENDPOINTS } }, trustProxy: "boolean", graceMs: "integer", maxConnectionsPerAddress: "integer", answerIdleMs: "integer" },
    auth: {
        mode: { enum: ["none", "token", "oauth"] },
        allowUnauthenticated: "boolean",
        tokens: { list: { object: { name: "string", env: "string", file: "string", create: "boolean", scopes: "strings", profile: "string", expires: "string" } } },
        issuer: "string",
        resource: "string",
        audience: "strings",
        algorithms: "strings",
        jwksUri: "string",
        scopesSupported: "strings",
        requiredScopes: "strings",
        toolScopes: { map: "strings" },
        scopeClaim: "string",
        subjectClaim: "string",
        clockTolerance: "integer",
        requireTyp: "string",
        allowInsecureIssuer: "boolean",
        clientProfiles: { map: "string" },
        scopeProfiles: { map: "string" }
    },
    mcp: { rateLimit: RATE_LIMIT, concurrency: "integer" },
    rest: { resource: "string", audience: "strings", requiredScopes: "strings", cors: { object: { origins: "strings", maxAge: "integer" } }, openapi: { enum: ["auth", "public", "off"] }, inline: "boolean", rateLimit: RATE_LIMIT, concurrency: "integer" },
    output: { dir: "string", create: "boolean", baseUrl: "string", maxFiles: "integer", maxMb: "integer", maxAgeDays: "integer", draftMaxAgeDays: "integer", template: "string" }
};

const SLOTS = composeSlots(/** @type {any} */ (BASE_SLOTS), FRAGMENTS);
const POLICY = { object: SLOTS.policy };
const AUTO_VALUES_OPTION = { or: ["boolean", { object: { maxDistinct: "integer", minRowsPerValue: "integer", minRows: "integer", deny: "strings" } }] };
/** A source's policy. */
const SOURCE_POLICY = { object: { ...POLICY.object, valuesMax: "integer", autoValues: AUTO_VALUES_OPTION } };
/** The server's policy: a source's, plus the named profiles. */
const SERVER_POLICY = { object: { ...SOURCE_POLICY.object, profiles: { map: POLICY } } };
/** The schemas of the top-level keys built from a slot. */
const FROM_SLOTS = {
    sources: { map: { object: Object.fromEntries(Object.entries(SLOTS.source).map(([key, schema]) => [key, schema === SLOT ? SOURCE_POLICY : schema])) } },
    files: { object: { allowDirs: "strings", list: "boolean", hardLinks: "boolean", scopes: "strings", policy: POLICY } },
    output: { object: SLOTS.output },
    policy: SERVER_POLICY,
    http: { object: SLOTS.http },
    auth: { object: SLOTS.auth },
    mcp: { object: SLOTS.mcp },
    rest: { object: SLOTS.rest }
};

/** Every option, nested as the options object is. */
export const OPTION_KEYS = Object.freeze(Object.fromEntries(Object.entries(SLOTS.top).map(([key, schema]) => [key, schema === SLOT ? FROM_SLOTS[/** @type {keyof typeof FROM_SLOTS} */ (key)] : schema])));

/** A source id: letters, digits, "_", "-", "." (no "file:", no path); pivotkit-node/rest's, which the CLI checks an id against. */
export { SOURCE_ID } from "pivotkit-node/rest";

/** Checks a value against a schema of the small language above; throws ConfigError with the key's path. */
function check(value, schema, path) {
    const fail = (what) => {
        throw new ConfigError(path ? `${path}: ${what}` : `the options: ${what}`);
    };
    if (schema === "string") {
        return typeof value === "string" || fail("must be a text");
    }
    if (schema === "boolean") {
        return typeof value === "boolean" || fail("must be true or false");
    }
    if (schema === "integer") {
        return (Number.isSafeInteger(value) && value >= 0) || fail("must be a whole number of 0 or more");
    }
    if (schema === "function") {
        return typeof value === "function" || fail("must be a function (a library host's option; not in a config file)");
    }
    if (schema === "strings") {
        return (Array.isArray(value) && value.every((v) => typeof v === "string")) || fail("must be a list of texts");
    }
    if (schema.custom) {
        const problems = schema.custom(value);
        return !problems.length || fail(problems.join("; "));
    }
    if (schema.enum) {
        return schema.enum.includes(value) || fail(`must be one of ${schema.enum.join(", ")}${typeof value === "string" && closest(value, schema.enum) ? `; did you mean ${closest(value, schema.enum)}?` : ""}`);
    }
    if ("const" in schema) {
        return value === schema.const || fail(`must be ${JSON.stringify(schema.const)}`);
    }
    if (schema.or) {
        const errors = [];
        for (const option of schema.or) {
            try {
                return check(value, option, path);
            } catch (e) {
                errors.push(e.message);
            }
        }
        // a nested key's problem keeps its own path (log.level: ...); the key's own loses the repeated one
        return fail(errors.map((e) => (e.startsWith(`${path}: `) ? e.slice(path.length + 2) : e)).join(", or "));
    }
    if (schema.list) {
        if (!Array.isArray(value)) {
            fail("must be a list");
        }
        value.forEach((v, i) => check(v, schema.list, `${path}[${i}]`));
        return true;
    }
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
        return fail("must be an object");
    }
    for (const [key, v] of Object.entries(value)) {
        const inner = schema.map ?? (Object.hasOwn(schema.object, key) ? schema.object[key] : null);
        if (!inner) {
            const near = closest(key, Object.keys(schema.object));
            fail(`unknown key "${key.slice(0, 60)}"${near ? `; did you mean "${near}"?` : ""} (known: ${Object.keys(schema.object).join(", ")})`);
        }
        if (v !== undefined) {
            check(v, inner, path ? `${path}.${key}` : key);
        }
    }
    return true;
}

/**
 * Checks an options object: every key known, every value of its type, and the rules between keys.
 * Throws ConfigError with the key's path and what to do. The keys and their types stop at the first
 * problem. A value out of its range (a number below or above its bounds) does not stop the check:
 * the error names every such value at once, with the problem that stopped the check, if any.
 * @param {ServerOptions} options
 * @returns {ServerOptions}  the same object
 */
export function validateOptions(options) {
    check(options, { object: OPTION_KEYS }, "");
    /** @type {string[]} */
    const ranges = [];
    try {
        rules(options, (message) => {
            ranges.push(message);
        });
    } catch (e) {
        throw e instanceof ConfigError && ranges.length ? configErrorOf([...ranges, ...e.problems]) : e;
    }
    if (ranges.length) {
        throw configErrorOf(ranges);
    }
    return options;
}

/**
 * The rules between keys (validateOptions), each fragment's after the table's own.
 * @param {ServerOptions} options  of the right keys and types
 * @param {import("./options/shared.js").RangeProblem} range
 */
function rules(options, range) {
    for (const [id, source] of Object.entries(options.sources ?? {})) {
        if (!SOURCE_ID.test(id)) {
            throw new ConfigError(`sources.${id.slice(0, 60)}: an id is letters, digits, "_", "-" and "." (at most 64), starting with a letter or digit`);
        }
        if ([source.file, source.load, /** @type {any} */ (source).http].filter(Boolean).length !== 1) {
            throw new ConfigError(`sources.${id}: give either file or load, or http (exactly one of them)`);
        }
        if (source.link !== undefined) {
            urlOf(source.link, `sources.${id}.link`);
        }
        const linkProblem = linkParamsProblem(source, id);
        if (linkProblem) {
            throw new ConfigError(linkProblem);
        }
    }
    for (const key of Object.keys(options.limits ?? {})) {
        if (!Object.hasOwn(LIMITS, key)) {
            const near = closest(key, Object.keys(LIMITS));
            throw new ConfigError(`limits.${key}: unknown limit${near ? `; did you mean "${near}"?` : ""}`);
        }
    }
    for (const tool of Object.keys(options.auth?.toolScopes ?? {})) {
        if (!OPERATION_NAMES.includes(tool)) {
            const near = closest(tool, [...OPERATION_NAMES]) ?? OPERATION_NAMES.find((n) => n.split("_").includes(tool.toLowerCase()));
            throw new ConfigError(`auth.toolScopes.${tool}: no such tool${near ? `; did you mean "${near}"?` : ""}`);
        }
    }
    for (const [i, token] of (options.auth?.tokens ?? []).entries()) {
        if (!token.name || Boolean(token.env) === Boolean(token.file)) {
            throw new ConfigError(`auth.tokens[${i}]: a token has a name and either env (the variable that holds it) or file`);
        }
        if (token.create !== undefined && token.env) {
            throw new ConfigError(`auth.tokens[${i}].create: ${CREATE_NEEDS_FILE}`);
        }
        if (token.expires !== undefined && expiryOf(token.expires, { durations: false }) === null) {
            throw new ConfigError(`auth.tokens[${i}].expires: a date (2027-01-31, from 00:00 UTC) or a date-time with a zone (2027-01-31T08:00:00Z), not ${JSON.stringify(token.expires.slice(0, 40))}`);
        }
    }
    if (options.auth?.mode === "oauth") {
        // the issuer, auth.issuer or the list auth.issuers, is options/issuer.js's
        if (!options.auth.resource) {
            throw new ConfigError('auth.resource: needed for auth.mode "oauth"');
        }
        resourceUrlOf(options.auth.resource, "auth.resource");
        for (const alg of options.auth.algorithms ?? []) {
            if (/^(none|HS\d+)$/i.test(alg)) {
                throw new ConfigError(`auth.algorithms: ${alg} is not accepted (no "none", no shared-secret HMAC)`);
            }
        }
    }
    const profiles = Object.keys(options.policy?.profiles ?? {});
    const profileRefs = [...(options.auth?.tokens ?? []).map((t, i) => [`auth.tokens[${i}].profile`, t.profile]), ...Object.entries(options.auth?.clientProfiles ?? {}).map(([k, v]) => [`auth.clientProfiles.${k}`, v]), ...Object.entries(options.auth?.scopeProfiles ?? {}).map(([k, v]) => [`auth.scopeProfiles.${k}`, v])];
    for (const [path, name] of profileRefs) {
        if (name !== undefined && !profiles.includes(name)) {
            const near = closest(String(name), profiles);
            throw new ConfigError(`${path}: no profile "${String(name).slice(0, 60)}" in policy.profiles${near ? `; did you mean "${near}"?` : ""}`);
        }
    }
    for (const [name, profile] of Object.entries(options.policy?.profiles ?? {})) {
        if (!SOURCE_ID.test(name)) {
            throw new ConfigError(`policy.profiles.${name.slice(0, 60)}: a profile's name is letters, digits, "_", "-" and "." (at most 64)`);
        }
        if (profile.default === "hide") {
            throw new ConfigError(`policy.profiles.${name}.default: "hide" would drop every field; list the fields to hide in fields`);
        }
    }
    for (const [path, policy] of /** @type {Array<[string, any]>} */ ([["policy", options.policy], ...Object.entries(options.sources ?? {}).map(([id, source]) => [`sources.${id}.policy`, source.policy])])) {
        for (const [key, value] of /** @type {Array<[string, number | undefined]>} */ ([["valuesMax", policy?.valuesMax], ["autoValues.maxDistinct", policy?.autoValues?.maxDistinct]])) {
            if (value !== undefined && (value < 1 || value > STATS_DISTINCT)) {
                range(`${path}.${key}: 1 to ${STATS_DISTINCT}`);
            }
        }
        for (const key of ["minRows", "minRowsPerValue"]) {
            if (policy?.autoValues?.[key] !== undefined && policy.autoValues[key] < 1) {
                range(`${path}.autoValues.${key}: must be 1 or more`);
            }
        }
    }
    if (options.rest?.resource) {
        resourceUrlOf(options.rest.resource, "rest.resource");
    }
    checkOrigins(options.rest?.cors?.origins, "rest.cors.origins", "https://app.example.com");
    if (options.http?.publicUrl) {
        publicUrlOf(options.http.publicUrl);
    }
    if (options.output?.baseUrl) {
        urlOf(options.output.baseUrl, "output.baseUrl");
    }
    connectionRules(options.http, range);
    if (options.compute?.workers !== undefined && options.compute.workers > 16) {
        range("compute.workers: at most 16");
    }
    for (const [path, value] of /** @type {Array<[string, number | undefined]>} */ ([["compute.workers", options.compute?.workers], ["compute.timeMs", options.compute?.timeMs], ["compute.memoryMb", options.compute?.memoryMb], ["output.maxFiles", options.output?.maxFiles], ["output.maxMb", options.output?.maxMb], ["rest.concurrency", options.rest?.concurrency], ["rest.rateLimit.perMinute", options.rest?.rateLimit?.perMinute], ["rest.rateLimit.burst", options.rest?.rateLimit?.burst], ["rest.rateLimit.failedAuthPerMinute", options.rest?.rateLimit?.failedAuthPerMinute], ["mcp.concurrency", options.mcp?.concurrency], ["mcp.rateLimit.perMinute", options.mcp?.rateLimit?.perMinute], ["mcp.rateLimit.burst", options.mcp?.rateLimit?.burst], ["mcp.rateLimit.failedAuthPerMinute", options.mcp?.rateLimit?.failedAuthPerMinute], ["http.port", options.http?.port === 0 ? undefined : options.http?.port]])) {
        if (value !== undefined && value < 1) {
            range(`${path}: must be 1 or more`);
        }
    }
    // 0 switches the age limit off (the default is OUTPUT_DEFAULTS.maxAgeDays)
    if (options.output?.maxAgeDays !== undefined && options.output.maxAgeDays < 0) {
        range("output.maxAgeDays: 0 (no age limit) or more");
    }
    // each feature's own rules, in the fragments' order
    for (const fragment of FRAGMENTS) {
        fragment.validate(options, range);
    }
}

/** The ranges of the options that bound connections (listen.js connectionLimitsOf); 0 switches either off. */
function connectionRules({ maxConnectionsPerAddress = 0, answerIdleMs = 0 } = {}, range) {
    if (maxConnectionsPerAddress > CONNECTION_LIMITS.total) {
        range(`http.maxConnectionsPerAddress: 0 (no bound) to ${CONNECTION_LIMITS.total}`);
    }
    const { min, max } = ANSWER_IDLE_RANGE;
    if (answerIdleMs !== 0 && (answerIdleMs < min || answerIdleMs > max)) {
        range(`http.answerIdleMs: 0 (no limit), or from ${min} to ${max}`);
    }
}

/** An http(s) address, or a ConfigError. */
function urlOf(text, path) {
    let url;
    try {
        url = new URL(text);
    } catch {
        throw new ConfigError(`${path}: not an address (https://...)`);
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
        throw new ConfigError(`${path}: must start with https:// (or http://)`);
    }
    return url;
}

/**
 * http.publicUrl, checked: an http(s) origin, with a trailing "/" at most. The server serves at the
 * root of its host, and every address it names (REST, OpenAPI, download links, the MCP page, OAuth
 * resources) is built from the origin. A path, a user name, a password, a query or a fragment is a
 * ConfigError that never repeats the value.
 * @param {string} text
 */
function publicUrlOf(text) {
    const url = resourceUrlOf(text, "http.publicUrl (or --public-url)");
    if (url.pathname !== "/") {
        throw new ConfigError("http.publicUrl (or --public-url): the address has a path, and pivotkit serves at the root of its host. Write the origin only, such as https://reports.example.com. On a shared host, give pivotkit a host name of its own, such as a subdomain, or route its paths at the root: /mcp, /.well-known/, /api/v1, /openapi.json, /downloads/, /live/ and /, /icon.png with branding.icon, and /docs/ in the container image");
    }
    return url;
}

/**
 * An http(s) address the server names to clients (http.publicUrl, an OAuth resource): no user name,
 * password, query or fragment, which it would show in pages, messages and metadata. The message never
 * repeats the value.
 * @param {string} text
 * @param {string} path
 */
function resourceUrlOf(text, path) {
    const url = urlOf(text, path);
    if (url.username || url.password) {
        throw new ConfigError(`${path}: no user name or password in the address`);
    }
    if (url.search || url.hash || /[?#]/.test(text)) {
        throw new ConfigError(`${path}: no query or fragment (? or #) in the address`);
    }
    return url;
}

/**
 * Reads a configuration file (JSON) into options: checked, `baseDir` set to the file's directory so
 * relative paths start there.
 * @param {string} file
 * @returns {Promise<ServerOptions>}
 */
export async function loadConfig(file) {
    let text;
    try {
        // synchronous: the file threads get their number from this file (file-threads.js)
        text = readFileSync(file, "utf8");
    } catch (e) {
        throw new ConfigError(`${file}: ${e?.code === "ENOENT" ? "not found" : "cannot be read"}`);
    }
    const options = parseJson(text, (problem) => new ConfigError(`${file}: ${problem}`));
    validateOptions(options);
    return { ...options, baseDir: options.baseDir ? resolve(dirname(resolve(file)), options.baseDir) : dirname(resolve(file)) };
}

/** The OpenAPI document's path. It sits at the server's root, not under REST_BASE. */
export const OPENAPI_PATH = "/openapi.json";

/**
 * The origin clients reach the server at, from http.publicUrl (https://reports.example.com, no
 * trailing "/"), else null. Every address the server names under http.publicUrl starts with it. It
 * holds no path, user name, password, query or fragment, also for options that skipped
 * validateOptions.
 * @param {ServerOptions} options
 * @returns {string | null}
 */
export const publicOriginOf = (options) => (options?.http?.publicUrl ? new URL(options.http.publicUrl).origin : null);

/**
 * Where people find the REST service and its OpenAPI document, for messages: full addresses under
 * http.publicUrl's origin (publicOriginOf), else the paths. Without a public URL the document's
 * place is said in words: a bare "/openapi.json" next to "/api/v1" reads as relative to it.
 * openapi is null where rest.openapi "off" serves no document.
 * @param {ServerOptions} options
 * @returns {{ rest: string, openapi: string | null }}
 */
export function restAddressesOf(options) {
    const base = publicOriginOf(options);
    if ((options.rest?.openapi ?? "auth") === "off") {
        return { rest: `${base ?? ""}${REST_BASE}`, openapi: null };
    }
    const openapi = base ? `${base}${OPENAPI_PATH}` : `${OPENAPI_PATH}, at the server's root`;
    return { rest: `${base ?? ""}${REST_BASE}`, openapi };
}

/**
 * The detail of a 404 for a path nobody serves: where the REST service and its OpenAPI document are.
 * @param {ServerOptions} options
 */
export function noRouteDetail(options) {
    const where = restAddressesOf(options);
    const rest = `no such route; the REST service is at ${where.rest}`;
    return where.openapi ? `${rest}, its OpenAPI document at ${where.openapi} (not under ${REST_BASE})` : rest;
}

/**
 * The REST service's OAuth resource: rest.resource, else the origin of auth.resource with /api/v1
 * (an audience of its own, so a token for the MCP endpoint does not reach REST), else
 * http.publicUrl's origin with /api/v1, else http://localhost/api/v1. A user name or password of
 * those addresses is left out.
 * @param {ServerOptions} options
 */
export const restResourceOf = (options) => options.rest?.resource ?? `${(options.auth?.resource ? new URL(options.auth.resource).origin : null) ?? publicOriginOf(options) ?? "http://localhost"}${REST_BASE}`;

/** A path of the options, relative to `baseDir` (or the working directory). */
export const pathOf = (options, path) => (isAbsolute(path) ? path : resolve(options.baseDir ?? process.cwd(), path));

/**
 * The age limit of reports in days (0: none): output.maxAgeDays as written, else
 * OUTPUT_DEFAULTS.maxAgeDays, except in a directory that holds the operator's own files (shared),
 * where only a written value applies (and createContext refuses it).
 * @param {ServerOptions} options
 * @param {boolean} shared
 */
export const maxAgeDaysOf = (options, shared) => options.output?.maxAgeDays ?? (shared ? 0 : OUTPUT_DEFAULTS.maxAgeDays);
