/*
 * Turns for the event loop during a read: without them a page would neither paint nor hear a click on
 * Cancel until the whole workbook is read.
 *
 * Not part of the public API.
 */

import { pause } from "pivotkit-core/internal";

/**
 * How long a read runs before the event loop gets a turn, in ms: short enough that a page answers a
 * click at once. A turn costs up to 4 ms in a browser, so shorter slices would slow the read.
 */
const SLICE = 100;

/**
 * @param {AbortSignal} [signal]
 * @returns {() => Promise<void>} called between two steps: rejects once the read is aborted
 */
export function createTurns(signal) {
    let since = performance.now();
    return async () => {
        if (performance.now() - since >= SLICE) {
            await pause();
            since = performance.now();
        }
        signal?.throwIfAborted();
    };
}
