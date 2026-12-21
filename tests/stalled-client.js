// A client that asks and never reads, against a server started in this process: what the server does
// with it after the minute it allows (pivotkit-server's CONNECTION_LIMITS.idleMs), without the wait.
import { once } from "node:events";
import { connect } from "node:net";
import { until } from "./until.js";

/** More than the system buffers for one connection on loopback, so the answers wait in the server. */
const ENOUGH_BYTES = 32 * 1024 * 1024;

/**
 * The warning a server logs when it closes the connection of a client that stopped reading.
 * @param {import("node:test").TestContext} t
 * @param {() => Promise<{ url: string, log: any[], close(): Promise<void> }>} start  starts the server, after the test took over setInterval
 * @param {string} path  a page the server gives without sign-in; asked for as often as it takes to fill the connection
 */
export async function stalledClientWarning(t, start, path) {
    t.mock.timers.enable({ apis: ["setInterval"] });
    const server = await start();
    const { port } = new URL(server.url);
    const socket = connect(Number(port), "127.0.0.1");
    socket.on("error", () => undefined);
    socket.pause();
    try {
        await once(socket, "connect");
        const size = (await (await fetch(new URL(path, server.url))).arrayBuffer()).byteLength;
        socket.write(`GET ${path} HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n`.repeat(Math.ceil(ENOUGH_BYTES / size)));
        const warning = () => {
            t.mock.timers.tick(61_000);
            return server.log.find((line) => line.event === "warning" && /its client read nothing/.test(line.msg));
        };
        return await until(warning, { message: "no warning of the client that stopped reading" });
    } finally {
        socket.destroy();
        t.mock.timers.reset();
        await server.close();
    }
}
