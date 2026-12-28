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
 * - Every page and file carries a Content-Security-Policy that allows the server's own origin and
 *   nothing else, and the site's inline code by its hashes (docs-policy.js).
 * - A file is streamed from the disk, never read whole into memory, and a request may ask for one
 *   range of its bytes, as a browser does to play and seek the clips (#1513).
 */

import { open, readdir, readFile, stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { extname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_NAME } from "./branding.js";
import { allowedHosts, hostRefusal, hostRefusedLine } from "./checks.js";
import { problemsFor } from "./rest/problem.js";
import { fixedBodyLimit } from "./log.js";
import { createRouteHandler } from "./route-handler.js";
import { policyOf } from "./docs-policy.js";
import { FILE_HEADERS, holdsEtag } from "./static-files.js";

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

/** The headers of every page and file: those of the server's files, and kept out of search engines: the public site is the one to find. */
const PAGE_HEADERS = Object.freeze({ ...FILE_HEADERS, "x-robots-tag": "noindex" });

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
 * @param {import("./context.js").ServerContext} context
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
            context.log.refused({ status: 413, path: DOCS_PATH, reason: "body_too_large", ...fixedBodyLimit(DOCS_BODY_BYTES), size: Number(request.headers.get("content-length")) });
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
        const headers = { ...PAGE_HEADERS, etag: file.etag, "content-security-policy": site.policy };
        const known = request.headers.get("if-none-match");
        if (holdsEtag(known, file.etag)) {
            return new Response(null, { status: 304, headers });
        }
        // a file gone since the start, which nobody should do to the image, is no page
        const handle = await open(file.path).catch((e) => (e?.code === "ENOENT" ? null : Promise.reject(e)));
        if (!handle) {
            return notFound();
        }
        try {
            const { size } = await handle.stat();
            const type = TYPES[/** @type {keyof typeof TYPES} */ (extname(key).slice(1))] ?? "application/octet-stream";
            // a range only of the file the client holds a part of (If-Range), else the whole file
            const asked = request.headers.get("range");
            const ifRange = request.headers.get("if-range");
            const range = asked !== null && (ifRange === null || ifRange === file.etag) ? rangeOf(asked, size) : null;
            if (range === "unsatisfiable") {
                await handle.close();
                return new Response(null, { status: 416, headers: { ...headers, "content-range": `bytes */${size}`, "accept-ranges": "bytes" } });
            }
            const [start, end] = range ?? [0, size - 1];
            const length = size === 0 ? 0 : end - start + 1;
            const answerHeaders = { ...headers, "content-type": type, "content-length": String(length), "accept-ranges": "bytes", ...(range ? { "content-range": `bytes ${start}-${end}/${size}` } : {}) };
            if (request.method === "HEAD" || length === 0) {
                await handle.close();
                return new Response(null, { status: range ? 206 : 200, headers: answerHeaders });
            }
            // from here the stream owns the file: it closes it at its end, on an error and when the
            // client goes away
            const body = /** @type {ReadableStream<Uint8Array>} */ (Readable.toWeb(handle.createReadStream({ start, end })));
            return new Response(body, { status: range ? 206 : 200, headers: answerHeaders });
        } catch (e) {
            await handle.close().catch(() => {});
            throw e;
        }
    }

    const routes = createRouteHandler(context, {
        check: async (request) => check(request),
        answer: async (request) => check(request) ?? (await answer(request)),
        familyOf: () => ({ path: DOCS_PATH }),
        unreadable: {
            path: DOCS_PATH,
            limitOf: () => fixedBodyLimit(DOCS_BODY_BYTES),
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

/**
 * The one range of bytes a Range header asks for, as [first, last] within `size`; null for a header
 * this server does not serve a range for (another unit, several ranges, a syntax error), which gets
 * the whole file as RFC 9110 allows; "unsatisfiable" for a range that starts after the end.
 * @param {string} header
 * @param {number} size
 * @returns {[number, number] | null | "unsatisfiable"}
 */
function rangeOf(header, size) {
    // the unit's name is case-insensitive (RFC 9110, 14.1)
    const match = /^bytes=(\d*)-(\d*)$/i.exec(header.trim());
    if (!match || (match[1] === "" && match[2] === "")) {
        return null;
    }
    if (match[1] === "") {
        // the last n bytes
        const last = Number(match[2]);
        return last === 0 || size === 0 ? "unsatisfiable" : [Math.max(0, size - last), size - 1];
    }
    const first = Number(match[1]);
    const last = match[2] === "" ? size - 1 : Math.min(Number(match[2]), size - 1);
    if (match[2] !== "" && Number(match[2]) < first) {
        return null;
    }
    return first >= size ? "unsatisfiable" : [first, last];
}

/** The answer 308: the same path with a slash, as the pages' relative links need. */
const redirect = (location) => new Response(null, { status: 308, headers: { location, "cache-control": "no-cache" } });
