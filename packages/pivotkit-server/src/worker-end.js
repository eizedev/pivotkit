/*
 * How a worker of the pool (compute.js) ends. A worker ends only once its file calls have come back.
 * One that reads from a drive that does not answer stays, with a file thread, after it was stopped: its
 * file is not read again until it is gone, else each further request would take another of the process's
 * file threads, until no source could be read.
 */

import { orLate } from "./late.js";

/** How long a stopped worker may take to end before it counts as held by a file call. */
const END_MS = 1000;

/**
 * Stops a worker for good: over its time, its callers went away, or the pool closes.
 * @param {{ worker: import("node:worker_threads").Worker, stopped: boolean }} slot
 * @returns {Promise<boolean>}  whether it still runs after END_MS, held by a file call
 */
export function endWorker(slot) {
    slot.stopped = true;
    // terminate() refs it: it keeps the process until it is gone (exit.js)
    return orLate(slot.worker.terminate().then(() => false, () => false), END_MS, true);
}

/**
 * An idle worker does not keep the process. A stopped one does.
 * @param {{ worker: import("node:worker_threads").Worker, stopped: boolean }} slot
 */
export function idleWorker(slot) {
    if (!slot.stopped) {
        slot.worker.unref();
    }
}

/**
 * The files that stopped workers were reading, until each worker is gone.
 * @param {(spec: any, held: boolean) => void} [onHeld]  told once when a file's read holds a worker, and once when none is held by it any more
 */
export function createHeldFiles(onHeld = () => undefined) {
    /** @type {Set<{ path: string, held: Promise<boolean> }>} */
    const reading = new Set();
    /** What onHeld was told of, by path: both times the same source, also where several share the file. */
    const told = new Map();
    const readsOf = (path) => [...reading].filter((r) => r.path === path);
    return {
        /**
         * Ends a worker that ran a job, and notes the file it may be reading.
         * @param {Parameters<typeof endWorker>[0]} slot
         * @param {{ path?: string } | undefined} spec  the job's source; without a path it reads no file
         */
        endReader(slot, spec) {
            const held = endWorker(slot);
            const path = spec?.path;
            if (!path) {
                return;
            }
            const file = { path, held };
            reading.add(file);
            held.then((still) => {
                if (still && !told.has(path)) {
                    told.set(path, spec);
                    onHeld(spec, true);
                }
            });
            slot.worker.once("exit", () => {
                reading.delete(file);
                if (!readsOf(path).length && told.has(path)) {
                    onHeld(told.get(path), false);
                    told.delete(path);
                }
            });
        },
        /**
         * Whether a stopped worker is held by its read of this file.
         * @param {string | undefined} path
         */
        async has(path) {
            return (await Promise.all(readsOf(path).map((r) => r.held))).includes(true);
        }
    };
}
