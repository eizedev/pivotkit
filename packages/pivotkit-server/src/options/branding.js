/*
 * The options of branding (branding.js) and of the page at / they shape:
 *
 *   "branding": { "name": "Team reports", "docsUrl": null, "icon": "team-icon.png" }
 *   "http": { "page": { "url": "https://intranet.example/reports" } }
 *
 * - `branding.name`: 1 to 60 characters, no control or direction characters.
 * - `branding.docsUrl`: an http:// or https:// address without query or fragment, the base the
 *   documentation's paths are added to; `null` for no documentation links.
 * - `branding.schemaUrl`: the folder that holds the view file's schema (an address under docsUrl's
 *   rules), written into `$schema` of the view files the server makes.
 * - `branding.icon`: a PNG file of at most 64 KiB, relative to the configuration file. It is read at
 *   start (branding.js iconOf), so a missing file stops the start.
 * - `branding.colors.light` and `.dark`: an `accent` and an `accentText`, both `#rrggbb`
 *   (brand-colors.js); a scheme left out keeps the default colours.
 * - `branding.support`: a `name` (the rules of branding.name) and a `url` (an absolute http:// or
 *   https:// address), the help the viewer page names.
 * - `http.page`: the quick-start page. `false` turns it off, `{ "sources": true }` lists the source
 *   ids, `{ "url": "..." }` sends / to the operator's page instead (an absolute http:// or https://
 *   address). `sources` and `url` exclude each other: the redirect shows no page.
 *
 * Every key is optional; without them every surface says pivotkit and links pivotkit's site. A key is
 * declared here once, never also in config.js or another fragment (options/index.js refuses a second
 * declaration). `http.page` is the exception: config.js declares it with this file's schema (PAGE).
 */

import { createRequire } from "node:module";
import { viewFileSchemaAt } from "pivotkit-core/internal";
import { ConfigError } from "./shared.js";

export const NAME = "branding";

/** The documentation site: the origin of this package's homepage ("https://pivotkit.eize.dev/"). */
export const DOCS_SITE = new URL("/", createRequire(import.meta.url)("../../package.json").homepage).href;

/** The longest name. */
export const NAME_MAX = 60;

/** Control, format (direction marks among them) and line separator characters: never in a name. */
const NOT_IN_NAME = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;

/** What is wrong with a name. */
function nameProblems(value) {
    if (typeof value !== "string") {
        return ["must be a text"];
    }
    if (!value.trim() || value.length > NAME_MAX) {
        return [`1 to ${NAME_MAX} characters`];
    }
    return NOT_IN_NAME.test(value) ? ["no control or direction characters"] : [];
}

/** A colour as the settings take it: #rrggbb, so it carries no CSS and its contrast can be checked. */
const COLOR = /^#[0-9a-f]{6}$/i;

/** What is wrong with a colour. */
const colorProblems = (value) => (typeof value === "string" && COLOR.test(value) ? [] : ["must be a colour written #rrggbb, such as #0b6e4f"]);

/** A scheme's colours: the accent and the text on it. */
const SCHEME_COLORS = { object: { accent: { custom: colorProblems }, accentText: { custom: colorProblems } } };

/**
 * Characters never in an address the server writes into a header or a link as it is, each with the
 * words that name it in a refusal.
 * @type {[RegExp, string][]}
 */
const NOT_IN_ADDRESS = [
    [/[\s\p{Cc}]/u, "a space or a control character"],
    [/["']/, "a quote"],
    [/[<>]/, "an angle bracket"],
    [/\\/, "a backslash"]
];

/**
 * Schemes a refusal may name. Any other text before a ":" is not named: without "//" it may be a
 * user name ("desk:secret@host") or a host ("host:8080"), and a refusal never repeats those.
 */
const NAMED_SCHEMES = new Set(["data", "file", "ftp", "javascript", "mailto", "ws", "wss"]);

/**
 * The causes of an http: or https: address, read by the URL parser (with or without "//", as before).
 * @param {string} value
 * @param {boolean} base  also without query and fragment
 * @param {string[]} causes  those found so far (characters), added to
 */
function webCauses(value, base, causes) {
    let url = null;
    try {
        url = new URL(value);
    } catch {
        if (!causes.length) {
            causes.push("is not a valid address");
        }
    }
    if (url?.username || url?.password) {
        causes.push("has a user name or password");
    }
    if (base && (url?.search || url?.hash || value.includes("?") || value.includes("#"))) {
        causes.push("has a query or fragment");
    }
}

/**
 * The causes of any other address, whose message already says it is not http:// or https://: a
 * known scheme by name, and a user name before an "@", never the text itself.
 * @param {string} value
 * @param {string[]} causes  added to
 */
function otherCauses(value, causes) {
    const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(value)?.[1].toLowerCase() ?? "";
    if (NAMED_SCHEMES.has(scheme)) {
        causes.push(`has the scheme ${scheme}:`);
    }
    if (scheme !== "mailto" && /^(?:[a-z][a-z0-9+.-]*:\/\/)?[^/?#]*@/i.test(value)) {
        causes.push("has a user name or password");
    }
}

/**
 * What is wrong with an address a browser or a client is sent to: absolute, http:// or https://,
 * no user name or password; with `base` also without query and fragment (paths are added to it), in
 * its words for what the key takes. The one
 * problem names every cause it finds, so an operator sees what to change. Of the address it repeats
 * only a named scheme: the address may hold a user name and password.
 * @param {unknown} value
 * @param {{ base?: string }} [how]
 */
function addressProblems(value, { base } = {}) {
    const words = base ?? "an absolute http:// or https:// address";
    if (typeof value !== "string") {
        return [`must be ${words}`];
    }
    const causes = NOT_IN_ADDRESS.filter(([chars]) => chars.test(value)).map(([, what]) => `has ${what}`);
    const web = /^https?:/i.test(value);
    if (web) {
        webCauses(value, base !== undefined, causes);
    } else {
        otherCauses(value, causes);
    }
    return web && !causes.length ? [] : [[`must be ${words}`, ...causes.map((cause) => `it ${cause}`)].join("; ")];
}

/** What branding.docsUrl and branding.schemaUrl take, as a refusal says it. */
const DOCS_BASE = "an http:// or https:// address without query or fragment, or null for no documentation links";
const SCHEMA_BASE = "the http:// or https:// address of the folder with the schema files, without query or fragment";

/**
 * What is wrong with a value of branding.docsUrl (none for null).
 * @param {unknown} value
 */
export const docsUrlProblems = (value) => (value === null ? [] : addressProblems(value, { base: DOCS_BASE }));

/**
 * What is wrong with a value of branding.schemaUrl.
 * @param {unknown} value
 */
function schemaUrlProblems(value) {
    const problems = addressProblems(value, { base: SCHEMA_BASE });
    return problems.length || viewFileSchemaAt(/** @type {string} */ (value)) ? problems : [`must be ${SCHEMA_BASE}; it names a file: leave out its name`];
}

export const KEYS = Object.freeze({
    top: {
        branding: {
            object: {
                name: { custom: nameProblems },
                docsUrl: { custom: docsUrlProblems },
                schemaUrl: { custom: schemaUrlProblems },
                icon: "string",
                colors: { object: { light: SCHEME_COLORS, dark: SCHEME_COLORS } },
                support: { object: { name: { custom: nameProblems }, url: { custom: (/** @type {unknown} */ v) => addressProblems(v) } } }
            }
        }
    }
});

/**
 * The schema of `http.page`. config.js declares the key among http's own, where it was first (its
 * place in the table and in messages stays); its rules are this file's.
 */
export const PAGE = Object.freeze({ or: [{ const: false }, { const: true }, { object: { sources: "boolean", url: { custom: (/** @type {unknown} */ v) => addressProblems(v) } } }] });

/**
 * The base of the documentation links: the operator's `branding.docsUrl` with a trailing slash,
 * null for none, or pivotkit's site when it is not set. It reads a value the checks have not seen
 * yet as pivotkit's site, so a message written before them can use it.
 * @param {{ branding?: { docsUrl?: string | null } } | undefined} options
 * @returns {string | null}
 */
export function docsOf(options) {
    const given = options?.branding?.docsUrl;
    if (given === null) {
        return null;
    }
    if (typeof given !== "string" || docsUrlProblems(given).length) {
        return DOCS_SITE;
    }
    // the parser's form: what a header or a link carries is the address as the URL standard writes it
    const href = new URL(given).href;
    return href.endsWith("/") ? href : `${href}/`;
}

/**
 * The `$schema` of the view files the server writes: the file in the operator's folder
 * (`branding.schemaUrl`), or null when it is not set and pivotkit's own address stays.
 * @param {{ branding?: { schemaUrl?: string } }} options
 */
export const schemaOf = (options) => (options.branding?.schemaUrl === undefined ? null : viewFileSchemaAt(options.branding.schemaUrl));

/**
 * A documentation link: the base and a path of pivotkit's site ("reference/rest/#errors"), or null
 * when the operator set no documentation.
 * @param {string | null} docs  docsOf's
 * @param {string} path  relative, without a leading slash
 */
export const docsLink = (docs, path) => (docs === null ? null : `${docs}${path}`);

/**
 * @param {import("../config.js").ServerOptions} options
 */
export function validate(options) {
    for (const [scheme, set] of Object.entries(options.branding?.colors ?? {})) {
        if (set && (set.accent === undefined || set.accentText === undefined)) {
            throw new ConfigError(`branding.colors.${scheme}: give both accent and accentText, so the text on the accent stays readable`);
        }
    }
    const support = options.branding?.support;
    if (support && (support.name === undefined || support.url === undefined)) {
        throw new ConfigError("branding.support: give both name and url (the viewer page names it as a link)");
    }
    const page = options.http?.page;
    if (page && typeof page === "object" && page.url !== undefined && page.sources === true) {
        throw new ConfigError("http.page: give url (/ goes to your page) or sources (the built-in page lists them), not both");
    }
}
