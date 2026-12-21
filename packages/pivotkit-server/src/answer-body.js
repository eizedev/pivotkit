/*
 * An answer's body on its way to the client: written with back-pressure (sendBody), and given up when
 * the client takes nothing of what waits for it (watchUnread). Progress is what the system took from a
 * connection's queue, so a client that goes on reading keeps its answer, and so does one that waits for
 * the server. The system takes more only once a part of its send buffer is free, so progress comes in
 * steps: a very slow client can look idle, as to any server that limits this (nginx's send_timeout).
 */

/**
 * The most bytes of a body in one write. Node reports a write only when all of it is taken: a large
 * body in one piece would look like no progress for as long as a slow client reads it.
 */
const PIECE_BYTES = 65_536;

/**
 * Writes a body to a response while it streams; a full connection is waited for. A client that leaves
 * (`gone`) gives the body up, so whatever waits for its end (a caller's slot, an open file) is freed.
 * Rejects when the body fails, also while it waits, so the connection ends then and not at the
 * client's next read. The caller ends the response.
 * @param {import("node:http").ServerResponse} res
 * @param {ReadableStream} body
 * @param {AbortSignal} gone  aborted when the response or its connection closes
 */
export async function sendBody(res, body, gone) {
    // the stream is read through a reader of its own, which its cancel ends at once (a cancel of the
    // locked stream itself would be refused), also when the client left before the answer came
    const reader = body.getReader();
    // one listener for all waits: a large body waits for the client hundreds of times
    let wake = () => {};
    const failure = { known: false, error: /** @type {unknown} */ (undefined) };
    const stop = () => {
        wake();
        return reader.cancel().catch(() => undefined);
    };
    reader.closed.catch((error) => {
        Object.assign(failure, { known: true, error });
        wake();
    });
    res.on("drain", () => wake());
    if (gone.aborted) {
        await stop();
    } else {
        gone.addEventListener("abort", stop, { once: true });
    }
    for (;;) {
        // a cancel (the client left) ends the read with done
        const { done, value } = await reader.read();
        if (done) {
            return;
        }
        const bytes = typeof value === "string" ? Buffer.from(value) : value;
        for (let at = 0; at < bytes.length; at += PIECE_BYTES) {
            if (!res.write(bytes.subarray(at, at + PIECE_BYTES)) && !gone.aborted && !failure.known) {
                await new Promise((resolve) => {
                    wake = () => resolve(undefined);
                });
            }
            if (gone.aborted) {
                return;
            }
            if (failure.known) {
                throw failure.error;
            }
        }
    }
}

/**
 * Closes connections whose client takes nothing for `idleMs` while bytes wait for it. A connection with
 * nothing waiting is never idle here, however long its answer takes to make. Bytes the client sends
 * do not count as progress. The connection is reset, not ended: an answer without a length would
 * look complete, and the system would keep what waits for the client. Time is counted in checks, not by the clock, so a machine that slept
 * does not close every connection when it wakes.
 * @param {{ idleMs: number, checkMs: number }} limits
 */
export function watchUnread({ idleMs, checkMs }) {
    /** @type {Map<import("node:net").Socket, { taken: number, idleFor: number, cut: boolean, over: Set<() => void> }>} */
    const watched = new Map();
    const timer = setInterval(() => {
        for (const [socket, seen] of watched) {
            const taken = socket.bytesWritten - socket.writableLength;
            if (socket.writableLength === 0 || taken !== seen.taken) {
                seen.taken = taken;
                seen.idleFor = 0;
                continue;
            }
            seen.idleFor += checkMs;
            if (seen.idleFor >= idleMs) {
                seen.cut = true;
                socket.resetAndDestroy();
            }
        }
    }, checkMs);
    timer.unref();
    return {
        /** Watches a connection until it closes. @param {import("node:net").Socket} socket */
        add(socket) {
            const seen = { taken: 0, idleFor: 0, cut: false, over: new Set() };
            watched.set(socket, seen);
            socket.once("close", () => {
                watched.delete(socket);
                seen.over.forEach((tell) => tell());
            });
        },
        /**
         * Tells once when an answer is over: sent, or its connection closed. An answer that waits
         * behind another on its connection (pipelining) may get no "close" of its own then, so the
         * connection tells it.
         * @param {import("node:net").Socket} socket
         * @param {import("node:http").ServerResponse} res
         * @param {(cut: boolean) => void} onOver  cut: the connection was closed here
         */
        whenOver(socket, res, onOver) {
            const seen = watched.get(socket);
            const tell = () => {
                if (!seen || seen.over.delete(tell)) {
                    onOver(seen?.cut === true);
                }
            };
            seen?.over.add(tell);
            res.once("close", tell);
        },
        stop: () => clearInterval(timer)
    };
}
