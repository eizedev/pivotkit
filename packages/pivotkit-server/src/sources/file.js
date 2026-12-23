/*
 * File sources: an operator's source with a file (sources.<id>.file) and a file a caller names by
 * path ("file:" and a path inside files.allowDirs). A compute worker reads the file (data.js
 * fileData), so the main thread never parses it.
 */

import { realpath } from "node:fs/promises";
import { isAbsolute, resolve, sep } from "node:path";
import { isInside } from "pivotkit-node/files";
import { OperationError } from "pivotkit-report/operations";
import { pathOf } from "../config.js";
import { sourceNotAvailable } from "../data.js";
import { fileNow } from "./source-files.js";

/** The prefix of a file source. */
export const FILE_PREFIX = "file:";

/** The one answer for a file a caller may not read, whatever the reason; it names what the caller typed. */
const notAvailable = (path) => new OperationError("FILE_NOT_AVAILABLE", `${path.split(/[\\/]/).pop()?.slice(0, 80)}: not available (no such file in the allowed directories)`);

/** The path a file source's path stands for and its real path, inside an allowed directory. */
async function filePath(allow, path) {
    if (!allow.length) {
        throw new OperationError("FILES_NOT_ALLOWED", "this server reads no files by path: use a source id from list_sources");
    }
    if (!path || path.includes("\0")) {
        throw new OperationError("INVALID_INPUT", 'a file source is "file:" and a path');
    }
    const candidates = isAbsolute(path) ? [path] : allow.map((dir) => resolve(dir, path));
    for (const candidate of candidates) {
        const real = await realpath(candidate).catch(() => null);
        if (real && allow.some((dir) => isInside(real, dir))) {
            return { candidate, real };
        }
    }
    throw notAvailable(path);
}

/**
 * A "file:" source for a caller: the operator's source when the path leads to its file now (its scopes
 * and policy hold, source-files.js), else the file with files.policy. The worker reads a free file only
 * while it is the one decided about here (`identity`, data.js fileData).
 * @param {any} reg  the registry's internals (registry.js)
 * @param {string} ref
 * @param {import("../registry.js").Caller} caller
 * @param {any} how
 * @param {unknown} params
 * @param {(id: string) => Promise<any>} resolveId  resolves an operator's source id for the same caller
 */
export async function resolveFilePath(reg, ref, caller, how, params, resolveId) {
    if (!reg.holds(caller, reg.files.scopes)) {
        throw new OperationError("FILES_NOT_ALLOWED", "you may not read files by path: use a source id from list_sources");
    }
    const path = ref.slice(FILE_PREFIX.length);
    const { candidate, real } = await filePath(reg.allow, path);
    const unavailable = () => {
        throw notAvailable(path);
    };
    const file = await fileNow(real).catch(unavailable);
    const ownerOf = await reg.sourceFiles.now().catch(unavailable);
    // a link that moved while the sources were looked up: its old target says nothing about it
    if ((await realpath(candidate).catch(() => null)) !== real) {
        unavailable();
    }
    const owner = ownerOf(file);
    const name = real.split(sep).pop() ?? "file";
    if (owner && !owner.samePath && file.names > 1 && !reg.files.hardLinks) {
        // as the reader refuses any file with a second name
        throw new OperationError("HARD_LINK", `${name}: has more than one name (a hard link); not read`);
    }
    if (owner) {
        // its scopes and its policy hold: a caller without them gets what a missing file gets
        if (!reg.holds(caller, reg.sources.get(owner.id)?.scopes)) {
            unavailable();
        }
        return resolveId(owner.id);
    }
    if (params !== undefined && params !== null && Object.keys(params).length) {
        throw new OperationError("INVALID_INPUT", "a file: source takes no params");
    }
    const policy = reg.filePolicyOf(caller);
    return {
        sourceKind: "file",
        policy,
        source: null,
        link: null,
        template: reg.templateOf(null),
        params: null,
        descriptions: null,
        sourceClosed: reg.fileClosed,
        spec: { id: ref, kind: "file", path: real, identity: file.identity, allow: reg.allow, hardLinks: reg.files.hardLinks ?? false, name, levels: reg.levelsOf(policy), listing: reg.listingOf(policy), limits: reg.limits, timeZone: reg.options.timeZone, schedulable: false }
    };
}

/** An operator's file source: what a worker needs to read it. */
export const fileKind = Object.freeze({
    /**
     * The file's real path now, by the source's shared lookup (source-files.js): on a drive that does
     * not answer, no worker starts. Where it fails otherwise, the worker's read says why.
     * @param {any} reg
     * @param {string} id
     * @param {any} source
     */
    async specOf(reg, id, source) {
        const { file, cause } = await reg.sourceFiles.of(id);
        if (cause === "TIMEOUT") {
            throw sourceNotAvailable(source.title ?? id);
        }
        return { path: file?.real ?? pathOf(reg.options, source.file), allow: [], hardLinks: true, ...(source.sheet ? { sheet: source.sheet } : {}) };
    },

    /**
     * Runs an operation over the file in a worker.
     * @param {any} computer
     * @param {string} op
     * @param {any} input
     * @param {any} resolved
     * @param {any} base  link, template, locale, time zone
     */
    run(computer, op, input, resolved, base) {
        return computer.run(op, input, { ...base, spec: resolved.spec });
    }
});
