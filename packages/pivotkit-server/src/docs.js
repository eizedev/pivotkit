/*
 * The documentation that comes with the container image, served under /docs/ (#1477): the site of
 * pivotkit.eize.dev, built in the image build from the same commit (docker/Dockerfile, stage docs),
 * with the same file names. The npm package holds no site, so an installation from npm serves none.
 *
 * - `docs.serve` (options/docs.js): `auto` serves the site while the branding keeps the name
 *   pivotkit, since the pages name it throughout; `on` serves it under any name; `off` never.
 * - The list of files is read once at start, so no path a request sends reaches the file system:
 *   a request names a file of the list or gets 404. Only regular files count, never a link.
 * - Like /icon.png, the pages need no sign-in: they are the documentation of the software, not
 *   data of the installation.
 * - Every answer carries a Content-Security-Policy that allows the server's own origin and nothing
 *   else. Inline code and style are allowed by their hashes (style-hash.js), never by
 *   'unsafe-inline': the theme's inline scripts, the pages' style attributes, and the stylesheet the
 *   theme's search writes into its shadow root, a text its script holds as it is. A page that would
 *   load anything from another host, or a style the hashes miss after a theme update, fails in the
 *   browser, which the image's check in CI notices (docker/docs-check.mjs).
 */

import { readdir, readFile, stat } from "node:fs/promises";
import { extname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_NAME } from "./branding.js";
import { allowedHosts, hostRefusal, hostRefusedLine } from "./checks.js";
import { problemsFor } from "./rest/problem.js";
import { createRouteHandler } from "./route-handler.js";
import { hashOf } from "./style-hash.js";

/** The path the site is served under, without its slash. */
const DOCS_PATH = "/docs";

/** Where the image puts the site: site/ beside the package's src/. */
const DOCS_DIR = fileURLToPath(new URL("../site/", import.meta.url));

/** The largest body a request of the site may carry: it sends none. */
const DOCS_BODY_BYTES = 1024;

/** The media type of each kind of file the site holds, by its name's ending; another kind is sent as bytes. */
const TYPES = Object.freeze({
    html: "text/html; charset=utf-8",
    css: "text/css; charset=utf-8",
    js: "text/javascript; charset=utf-8",
    json: "application/json; charset=utf-8",
    xml: "application/xml; charset=utf-8",
    txt: "text/plain; charset=utf-8",
    // the Markdown copy of each page, which llms.txt links
    md: "text/markdown; charset=utf-8",
    csv: "text/csv; charset=utf-8",
    svg: "image/svg+xml",
    png: "image/png",
    gif: "image/gif",
    webm: "video/webm",
    ico: "image/x-icon",
    woff2: "font/woff2",
    gz: "application/gzip"
});

/**
 * The headers of every file: asked again on every use (the pages' names carry no version), never
 * sniffed, for this origin only, and kept out of search engines: the public site is the one to find.
 */
const FILE_HEADERS = Object.freeze({ "cache-control": "no-cache", "x-content-type-options": "nosniff", "cross-origin-resource-policy": "same-origin", "referrer-policy": "no-referrer", "x-robots-tag": "noindex" });

/** A script written into a page, without `src` or `type`: the theme's own, such as its colour scheme. */
const INLINE_SCRIPT = /<script>([\s\S]*?)<\/script\s*>/gi;

/** A style attribute of a page's element, such as a table cell's alignment. */
const STYLE_ATTRIBUTE = /\sstyle="([^"]*)"/gi;

/**
 * The texts in quotes in a script that are long enough to be a stylesheet, without escapes or a
 * template's ${. Every quote is tried as an opening one: a minified script puts quotes of one kind
 * inside texts of another, so reading the quotes in pairs from the start would miss texts.
 * @param {string} script
 */
function* quotedTexts(script) {
    for (const { 0: quote, index: start } of script.matchAll(/['"`]/g)) {
        const end = script.indexOf(quote, start + 1);
        const text = end === -1 ? "" : script.slice(start + 1, end);
        if (text.length >= 64 && !/[\\\n]/.test(text) && !(quote === "`" && text.includes("${"))) {
            yield text;
        }
    }
}

/**
 * Whether a text is a stylesheet: it starts with a selector or an at-rule, ends with a rule's
 * brace, its braces pair up (at-rules nest), and it declares something.
 * @param {string} text
 */
function isStylesheet(text) {
    if (!/^[.#@:*[a-z]/i.test(text) || !text.endsWith("}") || !/\{[^{}]*:[^{}]*\}/.test(text)) {
        return false;
    }
    let depth = 0;
    for (const c of text) {
        depth += c === "{" ? 1 : c === "}" ? -1 : 0;
        if (depth < 0) {
            return false;
        }
    }
    return depth === 0;
}

/**
 * The policy of the site: its own origin only, the inline scripts and style attributes of `pages`
 * and the stylesheets `scripts` write by their hashes. The theme draws its icons from data: images
 * in its stylesheets; the search runs in a worker of the site and reads search.json.
 * @param {string[]} pages  the text of every page
 * @param {string[]} [scripts]  the text of every script of the site
 */
export function policyOf(pages, scripts = []) {
    const inline = new Set();
    const styles = new Set();
    for (const script of scripts) {
        for (const text of quotedTexts(script)) {
            if (isStylesheet(text)) {
                styles.add(hashOf(text));
            }
        }
    }
    for (const page of pages) {
        for (const [, script] of page.matchAll(INLINE_SCRIPT)) {
            inline.add(hashOf(script));
        }
        for (const [, style] of page.matchAll(STYLE_ATTRIBUTE)) {
            // the attribute as the browser reads it: an entity of the HTML is a character of the style
            styles.add(hashOf(style.replaceAll("&quot;", '"').replaceAll("&#39;", "'").replaceAll("&amp;", "&")));
        }
    }
    const sorted = (set) => [...set].sort().join(" ");
    return [
        "default-src 'none'",
        `script-src 'self' ${sorted(inline)}`.trimEnd(),
        `style-src 'self'${styles.size ? ` 'unsafe-hashes' ${sorted(styles)}` : ""}`,
        "img-src 'self' data:",
        "media-src 'self'",
        "font-src 'self'",
        "connect-src 'self'",
        "worker-src 'self'",
        "frame-src 'self'",
        "manifest-src 'self'",
        "base-uri 'self'",
        "form-action 'none'",
        "frame-ancestors 'none'"
    ].join("; ");
}

/**
 * @typedef {object} DocsSite
 * @property {ReadonlyMap<string, { path: string, etag: string }>} files  each file by its path below /docs/
 * @property {string} policy  the Content-Security-Policy of every answer
 */

/**
 * The site in `dir`, or null when there is none, as in an installation from npm.
 * @param {string} [dir]
 * @returns {Promise<DocsSite | null>}
 */
export async function readDocsSite(dir = DOCS_DIR) {
    const entries = await readdir(dir, { recursive: true, withFileTypes: true }).catch((e) => {
        // no folder, or a file in its place: no site
        if (e?.code === "ENOENT" || e?.code === "ENOTDIR") {
            return null;
        }
        throw e;
    });
    /** @type {Map<string, { path: string, etag: string }>} */
    const files = new Map();
    for (const entry of entries ?? []) {
        if (!entry.isFile()) {
            continue;
        }
        const path = join(entry.parentPath, entry.name);
        const info = await stat(path);
        files.set(relative(dir, path).split(sep).join("/"), { path, etag: `"${info.size.toString(36)}-${Math.trunc(info.mtimeMs).toString(36)}"` });
    }
    if (!files.has("index.html")) {
        return null;
    }
    const textsOf = (ending) => Promise.all([...files].filter(([name]) => name.endsWith(ending)).map(([, file]) => readFile(file.path, "utf8")));
    return { files, policy: policyOf(await textsOf(".html"), await textsOf(".js")) };
}

/**
 * What the server does with its docs, as the `started` line's `docs` says it: `served`, `off` (the
 * site is there, the settings keep it off) or `none` (this installation has no site).
 * @param {import("./config.js").ServerOptions} options
 * @param {DocsSite | null} site
 * @returns {"served" | "off" | "none"}
 */
export function docsState(options, site) {
    if (!site) {
        return "none";
    }
    const serve = options.docs?.serve ?? "auto";
    const named = (options.branding?.name ?? DEFAULT_NAME) !== DEFAULT_NAME;
    return serve === "on" || (serve === "auto" && !named) ? "served" : "off";
}

/** A path below /docs/ as the list names it, or null for one that cannot name a file. */
function nameOf(rest) {
    try {
        const name = decodeURIComponent(rest);
        return name.startsWith("/") || name.split("/").some((part) => part === ".." || part === ".") ? null : name;
    } catch {
        return null;
    }
}

/**
 * The route family of the docs (serve.js's pages): a folder by its index.html, a folder without its
 * slash by a redirect, and anything else 404.
 * @param {any} context
 * @param {DocsSite} site
 */
export function createDocsHandler(context, site) {
    const hosts = allowedHosts(context.options);
    const { problem } = problemsFor(context.branding?.docs ?? null);
    const notFound = () => problem("NOT_FOUND", "the documentation has no such page");

    /** The Host check and the body's size, before anything else. */
    function check(request) {
        const refused = hostRefusal(request, hosts);
        if (refused) {
            context.log.refused(hostRefusedLine(request, refused, { path: DOCS_PATH }));
            return problem("FORBIDDEN_HOST", refused);
        }
        if (Number(request.headers.get("content-length") ?? 0) > DOCS_BODY_BYTES) {
            context.log.refused({ status: 413, path: DOCS_PATH, reason: "body_too_large", limit: DOCS_BODY_BYTES, size: Number(request.headers.get("content-length")) });
            return problem("BODY_TOO_LARGE", "the documentation takes no body");
        }
        return null;
    }

    /** @param {Request} request */
    async function answer(request) {
        if (request.method !== "GET" && request.method !== "HEAD") {
            return problem("METHOD_NOT_ALLOWED", "the documentation answers GET and HEAD", { headers: { allow: "GET, HEAD" } });
        }
        const path = new URL(request.url).pathname;
        if (path === DOCS_PATH) {
            return redirect(`${DOCS_PATH}/`);
        }
        const rest = path.slice(DOCS_PATH.length + 1);
        const name = nameOf(rest);
        if (name === null) {
            return notFound();
        }
        const key = name === "" || name.endsWith("/") ? `${name}index.html` : name;
        const file = site.files.get(key);
        if (!file) {
            // the pages' relative links need the folder's slash
            return site.files.has(`${name}/index.html`) ? redirect(`${DOCS_PATH}/${rest}/`) : notFound();
        }
        const headers = { ...FILE_HEADERS, etag: file.etag, "content-security-policy": site.policy };
        const known = request.headers.get("if-none-match");
        if (known !== null && known.split(",").some((t) => t.trim().replace(/^W\//, "") === file.etag)) {
            return new Response(null, { status: 304, headers });
        }
        // a file gone since the start, which nobody should do to the image, is no page
        const bytes = await readFile(file.path).catch((e) => (e?.code === "ENOENT" ? null : Promise.reject(e)));
        if (!bytes) {
            return notFound();
        }
        const type = TYPES[/** @type {keyof typeof TYPES} */ (extname(key).slice(1))] ?? "application/octet-stream";
        return new Response(request.method === "HEAD" ? null : new Uint8Array(bytes), { headers: { ...headers, "content-type": type, "content-length": String(bytes.length) } });
    }

    const routes = createRouteHandler(context, {
        check: async (request) => check(request),
        answer: async (request) => check(request) ?? (await answer(request)),
        familyOf: () => ({ path: DOCS_PATH }),
        unreadable: {
            path: DOCS_PATH,
            limitOf: () => DOCS_BODY_BYTES,
            answer: (status) => problem(status === 413 ? "BODY_TOO_LARGE" : "INVALID_INPUT", status === 413 ? "the documentation takes no body" : "the request cannot be read")
        }
    });

    return {
        /** Whether a path is the site's (anything under /docs). */
        handles: (path) => path === DOCS_PATH || path.startsWith(`${DOCS_PATH}/`),
        ...routes,
        listening() {},
        close() {}
    };
}

/** The answer 308: the same path with a slash, as the pages' relative links need. */
const redirect = (location) => new Response(null, { status: 308, headers: { location, "cache-control": "no-cache" } });
