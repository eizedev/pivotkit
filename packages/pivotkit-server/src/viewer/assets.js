/*
 * The viewer page's files: its own script and style (packages/pivotkit-server/viewer/), the
 * operator's colours (brand.css, made from branding.colors) and the built pivot-report element
 * (pivotkit-element's dist/, installed next to pivotkit-server). The list is made once, at start,
 * from those two directories and the colours: a request names a file of the list or
 * gets 404, so no path of a request ever reaches the file system.
 *
 * The files' names carry no version, so a browser asks again on every use (no-cache) and gets 304
 * while the file is the same (its ETag, a digest of its bytes): after an upgrade it never mixes the
 * element's old chunks with new ones.
 */

import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { fitsRange } from "../version-range.js";

/** The viewer's own files, next to src/. */
const OWN_DIR = fileURLToPath(new URL("../../viewer/", import.meta.url));

/** The types of the files served. */
const TYPES = Object.freeze({ ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" });

/** The headers of every file: checked again on every use, never sniffed, for this origin's pages only. */
const FILE_HEADERS = Object.freeze({ "cache-control": "no-cache", "x-content-type-options": "nosniff", "cross-origin-resource-policy": "same-origin", "referrer-policy": "no-referrer" });

/** The versions of pivotkit-element the viewer page takes: pivotkit-server's optional peer dependency. */
const ELEMENT_RANGE = createRequire(import.meta.url)("../../package.json").peerDependencies["pivotkit-element"];

/**
 * How to install pivotkit-element for the viewer page, as check-config and the log say it: in the
 * range it takes (the newest release may be outside it for an older server), and with --global for
 * a global pivotkit-server, which a local install does not reach.
 */
export const ELEMENT_INSTALL = `install it where pivotkit-server is installed: npm install pivotkit-element@"${ELEMENT_RANGE}" (add --global if pivotkit-server is installed globally)`;

/** pivotkit-element's package.json where it is installed next to pivotkit-server, or null. */
function elementPackage() {
    try {
        return createRequire(import.meta.url).resolve("pivotkit-element/package.json");
    } catch {
        return null;
    }
}

/** Where pivotkit-element's built files are, or null when it is not installed. */
function elementDir() {
    const file = elementPackage();
    return file ? join(dirname(file), "dist") : null;
}

/**
 * The warning for an installed pivotkit-element outside the range this pivotkit-server was tested
 * with (its optional peer dependency), or null. Such a version may well work, so the warning says
 * it is untested and what to do if its reports show no rows. Null too where it is not installed
 * (viewerAssets' `ready` says that).
 * @param {string | null} [file]  its package.json (tests); the one installed next to pivotkit-server
 * @returns {string | null}
 */
export function elementProblem(file = elementPackage()) {
    const version = file ? createRequire(import.meta.url)(file).version : null;
    return version && fitsRange(ELEMENT_RANGE, version) === false ? `pivotkit-element ${version} is installed; this pivotkit-server was tested with ${ELEMENT_RANGE}. The viewer page may work, but it is not tested with this version: if its reports show no rows, ${ELEMENT_INSTALL}` : null;
}

/**
 * The .js and .css files of a directory and its subdirectories, by their path below it.
 * @param {string} dir
 * @returns {Promise<string[]>}
 */
async function filesOf(dir) {
    const entries = await readdir(dir, { recursive: true, withFileTypes: true });
    return entries
        .filter((e) => e.isFile() && /\.(js|css)$/.test(e.name) && e.name !== "import-worker.js")
        .map((e) => relative(dir, join(e.parentPath, e.name)).split(sep).join("/"));
}

/** A file's bytes and its ETag, a digest of them. */
const fileOf = (/** @type {Buffer} */ bytes) => ({ bytes, etag: `"${createHash("sha256").update(bytes).digest("base64url").slice(0, 27)}"` });

/**
 * The viewer's files: `ready` tells whether the element is there (the page cannot show a report
 * without it); `answer(name)` is a file's answer, or null for a name the list does not hold.
 * @param {{ ownDir?: string, elementDir?: string | null }} [where]  other directories (tests)
 * @param {Record<string, string>} [made]  files made at start, by name: their text (brand.css)
 */
export async function viewerAssets(where = {}, made = {}) {
    const own = where.ownDir ?? OWN_DIR;
    const element = where.elementDir === undefined ? elementDir() : where.elementDir;
    /** @type {Map<string, string>} the published name and the file it is */
    const list = new Map();
    for (const name of await filesOf(own).catch(() => [])) {
        list.set(name, join(own, name));
    }
    const elementFiles = element ? await filesOf(element).catch(() => []) : [];
    for (const name of elementFiles) {
        list.set(`element/${name}`, join(/** @type {string} */ (element), name));
    }
    /** @type {Map<string, Promise<{ bytes: Buffer, etag: string }>>} */
    const read = new Map();
    for (const [name, text] of Object.entries(made)) {
        list.set(name, name);
        read.set(name, Promise.resolve(fileOf(Buffer.from(text))));
    }
    return {
        ready: elementFiles.includes("index.js") && list.has("viewer.js"),
        /**
         * @param {string} name  the path below /live/_/
         * @param {boolean} head
         * @param {string | null} [known]  the request's If-None-Match
         * @returns {Promise<Response | null>}
         */
        async answer(name, head, known = null) {
            const file = list.get(name);
            if (!file) {
                return null;
            }
            if (!read.has(name)) {
                const reading = readFile(file).then(fileOf);
                // a failed read (too many open files, the file away for a moment) is tried again by the next request, not kept until a restart
                reading.catch(() => read.get(name) === reading && read.delete(name));
                read.set(name, reading);
            }
            const { bytes, etag } = await /** @type {Promise<{ bytes: Buffer, etag: string }>} */ (read.get(name));
            if (known !== null && known.split(",").some((t) => t.trim().replace(/^W\//, "") === etag)) {
                return new Response(null, { status: 304, headers: { ...FILE_HEADERS, etag } });
            }
            const type = TYPES[/** @type {".js" | ".css"} */ (name.slice(name.lastIndexOf(".")))];
            return new Response(head ? null : new Uint8Array(bytes), { headers: { ...FILE_HEADERS, etag, "content-type": type, "content-length": String(bytes.length) } });
        }
    };
}
