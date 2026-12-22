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

/** Per body, how long its client may take nothing of it (allowIdle). */
const allowed = new WeakMap();

/**
 * Lets the client of one body take nothing of it for longer than the server's limit, for a route
 * whose own setting says so. A shorter time changes nothing here: the route keeps it itself.
 * @template {ReadableStream} T
 * @param {T} body
 * @param {number} ms
 * @returns {T}
 */
export function allowIdle(body, ms) {
    allowed.set(body, ms);
    return body;
}

/**
 * Writes a body to a response while it streams; a full connection is waited for. A client that leaves
 * (`gone`) gives the body up, so whatever waits for its end (a caller's slot, an open file) is freed.
 * Rejects when the body fails, also while it waits, so the connection ends then and not at the
 * client's next read. The caller ends the response.
 * @param {import("node:http").ServerResponse} res
 * @param {ReadableStream} body
 * @param {AbortSignal} gone  aborted when the response or its connection closes
 */
async function sendBody(res, body, gone) {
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
 * Closes connections whose client takes nothing for `idleMs` while bytes wait for it (0: closes none).
 * A connection with nothing waiting is never idle here, however long its answer takes to make. Bytes
 * the client sends do not count as progress. The connection is reset, not ended: an answer without a
 * length would look complete, and the system would keep what waits for the client. Time is counted in
 * checks, not by the clock, so a machine that slept does not close every connection when it wakes.
 * @param {{ idleMs: number, checkMs: number }} limits
 */
export function watchUnread({ idleMs, checkMs }) {
    /**
     * Per connection: what its client took, for how long it took nothing, whether that closed it, and
     * its answers under way in the order of their requests, each with the time its route allows.
     * @type {Map<import("node:net").Socket, { taken: number, idleFor: number, cut: boolean, answers: Map<() => void, number> }>}
     */
    const watched = new Map();
    const timer = setInterval(() => {
        for (const [socket, seen] of watched) {
            if (seen.cut) {
                continue; // its close is on the way, and idleFor is what the log names
            }
            const taken = socket.bytesWritten - socket.writableLength;
            if (socket.writableLength === 0 || taken !== seen.taken) {
                seen.taken = taken;
                seen.idleFor = 0;
                continue;
            }
            seen.idleFor += checkMs;
            // the answer the client reads now is the oldest; what waits behind it allows it nothing
            const [allowedMs = 0] = seen.answers.values();
            if (idleMs > 0 && seen.idleFor >= Math.max(idleMs, allowedMs)) {
                seen.cut = true;
                socket.resetAndDestroy();
            }
        }
    }, checkMs);
    timer.unref();
    return {
        /** Watches a connection until it closes. @param {import("node:net").Socket} socket */
        add(socket) {
            const seen = { taken: 0, idleFor: 0, cut: false, answers: new Map() };
            watched.set(socket, seen);
            socket.once("close", () => {
                watched.delete(socket);
                [...seen.answers.keys()].forEach((tell) => tell());
            });
        },
        /**
         * Follows an answer until it is over: sent, or its connection closed. An answer that waits
         * behind another on its connection (pipelining) may get no "close" of its own then, so the
         * connection tells it.
         * @param {import("node:net").Socket} socket
         * @param {import("node:http").ServerResponse} res
         * @param {(idleFor: number) => void} onOver  told once; idleFor: how long the client had taken nothing (ms) when that closed the connection, for the answer it was reading; else 0
         * @returns {(body: ReadableStream, gone: AbortSignal) => Promise<void>}  sends the answer's body (sendBody), with the time its route allows (allowIdle)
         */
        follow(socket, res, onOver) {
            const seen = watched.get(socket);
            const tell = () => {
                if (!seen || seen.answers.delete(tell)) {
                    onOver(seen?.cut ? seen.idleFor : 0);
                    // only the first told, the answer the client was reading, names the cut: one
                    // connection can have hundreds waiting behind it
                    if (seen) {
                        seen.cut = false;
                    }
                }
            };
            seen?.answers.set(tell, 0);
            res.once("close", tell);
            return (body, gone) => {
                if (seen?.answers.has(tell)) {
                    seen.answers.set(tell, allowed.get(body) ?? 0);
                }
                return sendBody(res, body, gone);
            };
        },
        stop: () => clearInterval(timer)
    };
}
