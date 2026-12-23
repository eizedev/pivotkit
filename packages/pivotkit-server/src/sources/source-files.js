/*
 * Which configured source a file on the server is right now. A "file:" path to a source's file is
 * that source (sources/file.js) and the list of files leaves such a file out (registry.js), so this
 * is asked on every request, never remembered: a link moves to another file, a mounted folder is
 * swapped, an export appears after the start.
 *
 * A file is a source's when its real path is the source's, or when both paths lead to the same file
 * (its device and file number: a hard link, a second mount, another spelling where case does not
 * matter). Where the system gives no file number, the path alone decides.
 *
 * It fails closed: where a source's own path cannot be looked up (no permission, a network drive that
 * does not answer), any file could be that source's, so none is taken for a free one.
 */

import { realpath, stat } from "node:fs/promises";
import { pathOf } from "../config.js";

/** The calls and the time tests replace. */
export const sourceFileMeans = { realpath, stat, lookupMs: 5000 };

/** Errors that say nothing is at a path; any other leaves open what is. */
export const NOTHING_THERE = new Set(["ENOENT", "ENOTDIR", "ELOOP"]);

/** @typedef {{ real: string, identity: string | null, names: number, isFile: boolean }} FileNow  a file's real path, what tells it from every other file (null where the system does not say) how many names it has and whether it is a file (not a folder) */

/** What tells a file from every other one, as text; null where the file system gives no file number. */
const identityText = (info) => (info.ino ? `${info.dev}:${info.ino}` : null);

/** identityText of what is at a path now. File numbers as bigint: Windows' do not fit a number. */
export const identityAt = async (path) => identityText(await sourceFileMeans.stat(path, { bigint: true }));

/**
 * What a path leads to now. Throws the system's error.
 * @param {string} path
 * @returns {Promise<FileNow>}
 */
export async function fileNow(path) {
    const real = await sourceFileMeans.realpath(path);
    const info = await sourceFileMeans.stat(real, { bigint: true });
    return { real, identity: identityText(info), names: Number(info.nlink), isFile: info.isFile() };
}

/** The sources whose path could not be looked up. */
class SourcesUnknown extends Error {}

/** @typedef {{ id: string, file: FileNow | null, cause?: string }} Found  what a source's lookup gives; file null: nothing is there or, with `cause`, that is not known */

/**
 * The lookups of one source's file, shared by every request: at most one runs, so on a drive that does
 * not answer they hold one of the process's few file threads for a source, however many requests come.
 * That is true of these lookups only: a "file:" path (sources/file.js), the list of files (registry.js)
 * and a worker's read (data.js) ask the file system themselves. A request never takes the answer of a lookup that began before it, which may be older than a change
 * it must see: it waits for the next one, with every other request that came meanwhile.
 * @param {{ id: string, path: string }} source
 * @returns {() => Promise<Found>}
 */
function sharedLookup({ id, path }) {
    /** @type {Promise<Found> | null} */
    let running = null;
    /** @type {Promise<Found> | null} */
    let next = null;
    /** The running lookup is out of time: nobody waits for it any more. */
    let stuck = false;
    /** @type {Found} */
    const late = { id, file: null, cause: "TIMEOUT" };

    function start() {
        /** @type {ReturnType<typeof setTimeout> | undefined} */
        let timer;
        const asked = fileNow(path)
            .then(
                (file) => ({ id, file }),
                (e) => ({ id, file: null, ...(NOTHING_THERE.has(e?.code) ? {} : { cause: String(e?.code ?? "unknown error") }) })
            )
            .finally(() => {
                clearTimeout(timer);
                // whoever comes from here on is not among those who wait for the next one
                running = null;
                next = null;
                stuck = false;
            });
        const timeout = new Promise((resolve) => {
            timer = setTimeout(() => {
                stuck = true;
                resolve(late);
            }, sourceFileMeans.lookupMs);
        });
        running = /** @type {Promise<Found>} */ (Promise.race([asked, timeout]));
        return running;
    }

    return () => {
        if (stuck) {
            return Promise.resolve(late);
        }
        if (!running) {
            return start();
        }
        // one that began after the running one ended began after everybody who waits here
        next ??= running.then(() => (stuck ? late : (running ?? start())));
        return next;
    };
}

/**
 * The files of the configured sources.
 * @param {import("../config.js").ServerOptions} options
 * @param {Map<string, any>} sources  the configured sources by id
 * @param {any} log
 */
export function createSourceFiles(options, sources, log) {
    const lookups = new Map([...sources].filter(([, s]) => s.file).map(([id, s]) => [id, sharedLookup({ id, path: pathOf(options, s.file) })]));
    /** The sources last found unknown: the log says it once. */
    const unknown = new Set();

    /** Says in the log that a source's file cannot be looked up, and that it can again: each once. */
    function note(/** @type {Found} */ { id, cause }) {
        if (!cause) {
            if (unknown.delete(id)) {
                // the file itself may be gone by now
                log?.info(`the file of the source ${id} can be looked up again: the source is available if the file is there`, { source: id });
            }
        } else if (!unknown.has(id)) {
            unknown.add(id);
            log?.warn(`the file of the source ${id} cannot be looked up (${cause}): the source and files by path are not available until it can, since any file could be this source's`, { source: id, cause });
        }
    }

    /**
     * What a source's own file is now: `file` null where nothing is there or, with `cause`, where that
     * is not known.
     * @param {string} id  a source with a file
     * @returns {Promise<Found>}
     */
    async function of(id) {
        const found = await /** @type {() => Promise<Found>} */ (lookups.get(id))();
        note(found);
        return found;
    }

    /** What every source's file is now, together: drives that do not answer cost the wait once. */
    const all = () => Promise.all([...lookups.keys()].map(of));

    /**
     * Where the sources' files are now, as a function that names the source of a file: the last one in
     * the configuration where several have it, one with the same path before one with the same file.
     * Throws where a source's path cannot be looked up; the log then names it.
     * @returns {Promise<(file: FileNow) => { id: string, samePath: boolean } | null>}
     */
    async function now() {
        const found = await all();
        if (found.some((f) => f.cause)) {
            throw new SourcesUnknown();
        }
        return (file) => {
            const byPath = found.findLast((f) => f.file?.real === file.real);
            const own = byPath ?? found.findLast((f) => file.identity !== null && f.file?.identity === file.identity);
            return own ? { id: own.id, samePath: Boolean(byPath) } : null;
        };
    }

    return { now, of, all };
}
