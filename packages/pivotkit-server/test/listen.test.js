// What the HTTP server lets in before a request reaches a route: connections in all and per address
// with room kept for loopback, slow clients, and request targets that are not a path; and the
// sign-in settings checked at start (a static token no request could send, OAuth without scopes),
// and an issuer whose jwks_uri moves while the server runs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { connect } from "node:net";
import { request as httpRequest } from "node:http";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { SignJWT, generateKeyPair } from "jose";
import { CONNECTION_LIMITS, connectionGate, connectionLimitsOf, refusedText } from "../src/listen.js";
import { allowIdle } from "../src/answer-body.js";
import { requestScope } from "../src/request-id.js";
import { checkConfig, serveFetch, validateOptions } from "pivotkit-server";
import { call, factsOf, rawExchange, restServer, TOKEN, untilReady, workspace, runBin } from "./helpers.js";
import { localIssuer, signingKey } from "./auth/local-issuer.js";
import { stalledClientWarning } from "../../../tests/stalled-client.js";
import { until } from "../../../tests/until.js";

test("CONNECTION_LIMITS: the defaults", () => {
    assert.deepEqual({ ...CONNECTION_LIMITS }, { total: 256, perAddress: 32, loopback: 16, headersMs: 5_000, requestMs: 30_000, idleMs: 60_000, checkMs: 1_000 });
});

test("connections: one address gets perAddress, the network gets all but the loopback slots, loopback the rest", () => {
    const gate = connectionGate({ total: 6, perAddress: 2, loopback: 2 });
    assert.equal(gate.admit("203.0.113.1"), true);
    assert.equal(gate.admit("203.0.113.1"), true);
    assert.equal(gate.admit("203.0.113.1"), false, "a third from one address");
    assert.equal(gate.refusedBy, "perAddress");
    assert.equal(gate.admit("203.0.113.2"), true);
    assert.equal(gate.admit("::ffff:203.0.113.3"), true);
    assert.equal(gate.admit("203.0.113.4"), false, "the network may not take the loopback slots");
    assert.equal(gate.refusedBy, "loopbackReserve");
    assert.equal(gate.admit("::ffff:127.0.0.1"), true, "a health check still gets in");
    assert.equal(gate.admit("::1"), true);
    assert.equal(gate.admit("127.0.0.1"), false, "every slot taken");
    gate.release("203.0.113.1");
    assert.equal(gate.admit("203.0.113.1"), true, "a freed slot of the network");
    assert.equal(gate.admit("127.0.0.1"), false);
    assert.equal(gate.open(), 6);
    // the bound counts the socket's peer: 32 where clients reach the server directly; behind a proxy
    // the server trusts (http.trustProxy) every client has the proxy's address, so none by default
    assert.deepEqual(connectionLimitsOf({}), { perAddress: 32, idleMs: 60_000 });
    assert.deepEqual(connectionLimitsOf({ http: { trustProxy: false } }), { perAddress: 32, idleMs: 60_000 });
    assert.deepEqual(connectionLimitsOf({ http: { trustProxy: true } }), { perAddress: 0, idleMs: 60_000 });
    // the operator's number wins either way; 0 switches the bound off
    assert.deepEqual(connectionLimitsOf({ http: { maxConnectionsPerAddress: 8 } }), { perAddress: 8, idleMs: 60_000 });
    assert.deepEqual(connectionLimitsOf({ http: { maxConnectionsPerAddress: 0 } }), { perAddress: 0, idleMs: 60_000 });
    assert.deepEqual(connectionLimitsOf({ http: { trustProxy: true, maxConnectionsPerAddress: 16 } }), { perAddress: 16, idleMs: 60_000 });
    assert.deepEqual(connectionLimitsOf({ http: { trustProxy: true, maxConnectionsPerAddress: 0 } }), { perAddress: 0, idleMs: 60_000 });
    // by default one address on the network cannot take every slot
    const direct = connectionGate({ ...CONNECTION_LIMITS, ...connectionLimitsOf({}) });
    for (let i = 0; i < 32; i++) {
        assert.equal(direct.admit("203.0.113.7"), true);
    }
    assert.equal(direct.admit("203.0.113.7"), false, "a 33rd from one address");
    assert.equal(direct.refusedBy, "perAddress");
    assert.equal(direct.admit("203.0.113.8"), true, "another address still gets in");
    const open = connectionGate({ ...CONNECTION_LIMITS, total: 6, loopback: 2 });
    for (let i = 0; i < 4; i++) {
        assert.equal(open.admit("203.0.113.9"), true, "one address may take every slot of the network");
    }
    assert.equal(open.admit("203.0.113.9"), false);
    assert.equal(open.admit("127.0.0.1"), true, "loopback keeps its slots");
});

test("serveFetch: stalled sockets past the limit are cut; a client that sends no headers is cut after headersMs", async () => {
    const listening = await serveFetch({ fetch: async () => Response.json({ ok: true }) }, { host: "127.0.0.1", port: 0, bodyBytes: 1024, limits: { total: 3, loopback: 0, perAddress: 3, headersMs: 500, requestMs: 1000, checkMs: 100 } });
    try {
        const stalled = [];
        for (let i = 0; i < 3; i++) {
            const socket = connect(listening.port, "127.0.0.1");
            await new Promise((r) => socket.once("connect", r));
            socket.write("GET / HTTP/1.1\r\n");
            socket.resume();
            stalled.push(socket);
        }
        // a fourth is cut at once
        const extra = await rawExchange(listening.port, "GET / HTTP/1.1\r\nHost: localhost\r\n\r\n", 400);
        assert.equal(extra, "");
        // the stalled ones are timed out; then a request gets in again
        await Promise.all(stalled.map((s) => new Promise((r) => (s.destroyed ? r(undefined) : s.once("close", r)))));
        const answer = await rawExchange(listening.port, "GET / HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n");
        assert.match(answer, /^HTTP\/1\.1 200/);
    } finally {
        await listening.close();
    }
});

test("refused connections are told once a minute with the address and counts; http.maxConnectionsPerAddress is checked", async () => {
    const told = [];
    const listening = await serveFetch({ fetch: async () => Response.json({ ok: true }) }, { host: "127.0.0.1", port: 0, bodyBytes: 1024, limits: { total: 1, loopback: 0, headersMs: 2000, requestMs: 3000, checkMs: 100 }, onRefused: (entry) => told.push(entry) });
    const held = connect(listening.port, "127.0.0.1");
    try {
        await new Promise((r) => held.once("connect", r));
        held.write("GET / HTTP/1.1\r\n");
        held.resume();
        for (let i = 0; i < 3; i++) {
            assert.equal(await rawExchange(listening.port, "GET / HTTP/1.1\r\nHost: localhost\r\n\r\n", 300), "");
        }
        assert.equal(told.length, 1, JSON.stringify(told));
        assert.equal(told[0].open, 1);
        assert.equal(told[0].fromAddress, 1);
        assert.equal(told[0].refused, 1);
        assert.deepEqual(told[0].limits, ["total"]);
        assert.match(told[0].address, /127\.0\.0\.1/);
    } finally {
        held.destroy();
        await listening.close();
    }
    // the rest of the minute is told at close, not lost
    assert.equal(told.length, 2, JSON.stringify(told));
    assert.equal(told[1].refused, 2);
    assert.match(refusedText(told[1]), /every connection the server may hold was open/);
    const dir = workspace();
    await assert.rejects(restServer({ sources: { sales: { file: "data/sales.csv" } }, http: { maxConnectionsPerAddress: -1 }, baseDir: dir }), /http\.maxConnectionsPerAddress/);
    await assert.rejects(restServer({ sources: { sales: { file: "data/sales.csv" } }, http: { maxConnectionsPerAddress: 300 }, baseDir: dir }), /http\.maxConnectionsPerAddress: 0 \(no bound\) to 256/);
    const bounded = await restServer({ sources: { sales: { file: "data/sales.csv" } }, http: { maxConnectionsPerAddress: 8 }, baseDir: dir });
    await bounded.close();
});

test("a request target that is not a path: the absolute form by its path, '*' 400, a tunnel nothing", async () => {
    const dir = workspace();
    const server = await restServer({ sources: { sales: { file: "data/sales.csv" } }, baseDir: dir });
    try {
        const port = new URL(server.url).port;
        const absolute = await rawExchange(port, `GET http://localhost:${port}/api/v1/sources HTTP/1.1\r\nHost: localhost:${port}\r\nConnection: close\r\n\r\n`);
        assert.match(absolute, /^HTTP\/1\.1 200/);
        assert.match(absolute, /"id":"sales"/);
        const star = await rawExchange(port, `OPTIONS * HTTP/1.1\r\nHost: localhost:${port}\r\nConnection: close\r\n\r\n`);
        assert.match(star, /^HTTP\/1\.1 400/);
        // a tunnel (CONNECT host:port) nobody listens for: node:http closes the connection, nothing is served
        const authority = await rawExchange(port, `CONNECT localhost:${port} HTTP/1.1\r\nHost: localhost:${port}\r\n\r\n`);
        assert.doesNotMatch(authority, /^HTTP\/1\.1 [23]/);
    } finally {
        await server.close();
    }
});

test("a static token with characters a bearer token cannot carry is refused at start and in check-config", async () => {
    const dir = workspace();
    const bad = "a-test-token:that-is-long-enough!0123456789";
    await assert.rejects(restServer({ sources: { sales: { file: "data/sales.csv" } }, auth: { mode: "token", tokens: [{ name: "bot", env: "BOT" }] }, baseDir: dir }, { env: { BOT: bad } }), (e) => /the token "bot".*cannot carry.*make one with: pivotkit-server token new/.test(e.message));
    const config = join(dir, "pivotkit.json");
    writeFileSync(config, JSON.stringify({ sources: { sales: { file: "data/sales.csv" } }, auth: { mode: "token", tokens: [{ name: "bot", env: "BOT" }] } }));
    const check = runBin(["check-config", "--config", config], { env: { BOT: bad } });
    assert.equal(check.status, 1, check.stdout);
    assert.match(check.stdout, /PROBLEM: the token bot \(\$BOT\) has characters a bearer token cannot carry/);
    // a good token still starts
    const ok = await restServer({ sources: { sales: { file: "data/sales.csv" } }, auth: { mode: "token", tokens: [{ name: "bot", env: "BOT" }] }, baseDir: dir }, { env: { BOT: TOKEN } });
    await ok.close();
});

/**
 * The local issuer (auth/local-issuer.js) with three more key sets, kid "a", "b" and "c", each at its
 * own path; moveTo() points its jwks_uri at one of them.
 */
async function movingIssuer() {
    const issuer = await localIssuer();
    const pairs = {};
    for (const kid of ["a", "b", "c"]) {
        const { key, jwk } = await signingKey(kid);
        pairs[kid] = key;
        issuer.routes[`/jwks-${kid}`] = { keys: [jwk] };
    }
    const moveTo = (kid) => {
        issuer.metadata = { jwks_uri: `${issuer.url}/jwks-${kid}` };
    };
    moveTo("a");
    const sign = (kid) => issuer.token({ claims: { client_id: "bot" }, header: { kid }, aud: "https://pk.example.com/api/v1", signWith: pairs[kid].privateKey });
    return {
        url: issuer.url,
        moveTo,
        /** How often the issuer's metadata was read. */
        metadataReads: () => issuer.asked.filter((path) => path === "/.well-known/openid-configuration").length,
        close: issuer.close,
        tokenA: () => sign("a"),
        tokenB: () => sign("b"),
        tokenC: () => sign("c")
    };
}

test("oauth: a token signed with a key of a moved jwks_uri works without a restart; unknown keys do not read the metadata on every request", async () => {
    const issuer = await movingIssuer();
    const dir = workspace();
    const server = await restServer({ sources: { sales: { file: "data/sales.csv" } }, auth: { mode: "oauth", issuer: issuer.url, resource: "https://pk.example.com/mcp", allowInsecureIssuer: true, requiredScopes: ["pivotkit"] }, baseDir: dir });
    try {
        await untilReady(server, 100);
        assert.equal((await call(`${server.api}/sources`, { token: await issuer.tokenA() })).status, 200);
        issuer.moveTo("b");
        const reads = issuer.metadataReads();
        assert.equal((await call(`${server.api}/sources`, { token: await issuer.tokenB() })).status, 200, "the new key set is found");
        assert.equal(issuer.metadataReads(), reads + 1);
        // a stream of tokens with unknown keys reads the metadata once, then not again within a minute
        const stranger = await generateKeyPair("RS256");
        for (let i = 0; i < 5; i++) {
            const token = await new SignJWT({ scope: "pivotkit" }).setProtectedHeader({ alg: "RS256", kid: `x${i}` }).setIssuer(issuer.url).setAudience("https://pk.example.com/api/v1").setExpirationTime("5m").sign(stranger.privateKey);
            assert.equal((await call(`${server.api}/sources`, { token })).status, 401);
        }
        assert.equal(issuer.metadataReads(), reads + 2);
    } finally {
        await server.close();
        await issuer.close();
    }
});

test("oauth: a made-up key that triggers a read which finds a new key set does not hold back the next rotation", async () => {
    const issuer = await movingIssuer();
    const dir = workspace();
    const server = await restServer({ sources: { sales: { file: "data/sales.csv" } }, auth: { mode: "oauth", issuer: issuer.url, resource: "https://pk.example.com/mcp", allowInsecureIssuer: true, requiredScopes: ["pivotkit"] }, baseDir: dir });
    try {
        await untilReady(server, 100);
        issuer.moveTo("b");
        const stranger = await generateKeyPair("RS256");
        const made = await new SignJWT({ scope: "pivotkit" }).setProtectedHeader({ alg: "RS256", kid: "made-up" }).setIssuer(issuer.url).setAudience("https://pk.example.com/api/v1").setExpirationTime("5m").sign(stranger.privateKey);
        assert.equal((await call(`${server.api}/sources`, { token: made })).status, 401, "its read finds jwks-b, but the token is still not signed by it");
        issuer.moveTo("c");
        assert.equal((await call(`${server.api}/sources`, { token: await issuer.tokenC() })).status, 200, "the next rotation is read at once");
    } finally {
        await server.close();
        await issuer.close();
    }
});

test("oauth without required scopes or tool scopes: REST warns at start, as MCP does", async () => {
    const dir = workspace();
    const server = await restServer({ sources: { sales: { file: "data/sales.csv" } }, auth: { mode: "oauth", issuer: "http://127.0.0.1:9", resource: "https://pk.example.com/mcp", allowInsecureIssuer: true }, baseDir: dir });
    try {
        assert.ok(server.log.some((l) => l.event === "warning" && /REST/.test(l.message) && /scopes/.test(l.message)), JSON.stringify(server.log));
    } finally {
        await server.close();
    }
    const scoped = await restServer({ sources: { sales: { file: "data/sales.csv" } }, auth: { mode: "oauth", issuer: "http://127.0.0.1:9", resource: "https://pk.example.com/mcp", allowInsecureIssuer: true, requiredScopes: ["pivotkit"] }, baseDir: dir });
    try {
        assert.ok(!scoped.log.some((l) => l.event === "warning" && /REST: no required scopes/.test(l.message)));
    } finally {
        await scoped.close();
    }
});

test("a client that leaves before the answer starts: its streamed body is given up as soon as it comes, so what waits for its end (a caller's slot) is freed", async () => {
    let cancelled = false;
    const listening = await serveFetch(
        {
            // the answer comes 300 ms after the client left; its body would stream until a call ends
            fetch: async () => {
                await new Promise((resolve) => setTimeout(resolve, 300));
                return new Response(new ReadableStream({ cancel: () => void (cancelled = true) }), { headers: { "content-type": "text/event-stream" } });
            }
        },
        { host: "127.0.0.1", port: 0, bodyBytes: 1024 }
    );
    try {
        await new Promise((resolve) => {
            const socket = connect(listening.port, "127.0.0.1", () => {
                socket.write("POST / HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Type: application/json\r\nContent-Length: 2\r\n\r\n{}");
                setTimeout(() => {
                    socket.destroy();
                    resolve(undefined);
                }, 30);
            });
        });
        await until(() => cancelled, { message: "the body of an answer whose client already left is cancelled" });
    } finally {
        await listening.close();
    }
});

test("a body that fails in the middle of an answer ends the connection, never a clean answer cut short", async () => {
    const listening = await serveFetch(
        {
            fetch: async () =>
                new Response(
                    new ReadableStream({
                        start(controller) {
                            controller.enqueue(new TextEncoder().encode("part"));
                            setTimeout(() => controller.error(new Error("the source failed")), 50);
                        }
                    }),
                    { headers: { "content-type": "text/event-stream" } }
                )
        },
        { host: "127.0.0.1", port: 0, bodyBytes: 1024 }
    );
    try {
        const ended = await new Promise((resolve) => {
            const socket = connect(listening.port, "127.0.0.1", () => socket.write("GET / HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n"));
            let text = "";
            socket.on("data", (d) => (text += d));
            socket.on("error", () => resolve({ text, how: "error" }));
            socket.on("close", () => resolve({ text, how: "close" }));
        });
        assert.match(ended.text, /part/);
        // chunked transfer: a clean end is the zero-length chunk; a failed body must not send it
        assert.doesNotMatch(ended.text, /\r\n0\r\n\r\n$/, "no terminating chunk: the client sees the answer was cut");
    } finally {
        await listening.close();
    }
});

// the write loop waits for drain while the socket is full: a body that fails during that wait must
// end the connection then, not at the client's next read (#637)
test("a body that fails while the socket is full ends the connection at once, also when the client never reads", async () => {
    const listening = await serveFetch(
        {
            fetch: async () =>
                new Response(
                    new ReadableStream({
                        start(controller) {
                            // more than the socket takes: the write waits for a drain the client never gives
                            controller.enqueue(new Uint8Array(32 * 1024 * 1024));
                            setTimeout(() => controller.error(new Error("the source failed")), 100);
                        }
                    }),
                    { headers: { "content-type": "application/octet-stream" } }
                )
        },
        { host: "127.0.0.1", port: 0, bodyBytes: 1024, graceMs: 30_000 }
    );
    const socket = connect(listening.port, "127.0.0.1", () => socket.write("GET / HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n"));
    socket.on("error", () => undefined);
    // the client reads nothing
    socket.pause();
    try {
        const open = () => new Promise((resolve) => listening.server.getConnections((_e, n) => resolve(n)));
        await until(async () => (await open()) === 0, { message: "the server closed the connection after the body failed", every: 20 });
    } finally {
        socket.destroy();
        await listening.close();
    }
});

// a body the parser refuses while a slow precheck still runs: the connection is gone before the body
// is read, so the read must end too, or a stop waits the whole graceMs for it (#655)
test("a broken chunked body after a slow precheck: the request ends, and a stop does not wait graceMs", async () => {
    let problems = 0;
    const listening = await serveFetch(
        {
            // as an OAuth check of the token: the body is read only after it
            precheck: () => new Promise((resolve) => setTimeout(() => resolve(null), 200)),
            fetch: async () => new Response("read"),
            problem: (status) => {
                problems++;
                return new Response(null, { status });
            }
        },
        { host: "127.0.0.1", port: 0, bodyBytes: 1024, graceMs: 8_000 }
    );
    await new Promise((resolve) => {
        const socket = connect(listening.port, "127.0.0.1", () => socket.write("POST / HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Type: application/json\r\nTransfer-Encoding: chunked\r\n\r\nzz\r\n"));
        socket.on("error", () => undefined);
        socket.on("close", resolve);
        socket.resume();
    });
    // the precheck is still running here; once it ends, the unread body is answered as one the server
    // cannot read, which frees what the precheck took
    await until(() => problems === 1, { message: "the unread body is answered as one the server cannot read" });
    const started = performance.now();
    await listening.close();
    const ms = performance.now() - started;
    assert.ok(ms < 5_000, `close took ${Math.round(ms)} ms`); // wall time: a stop waits on timers and sockets
    assert.equal(problems, 1);
});

// the same with a complete body: the client leaves while the precheck runs, before anyone read it
test("a complete body whose client leaves during a slow precheck: the request ends, and a stop does not wait graceMs", async () => {
    let problems = 0;
    let prechecking = false;
    const listening = await serveFetch(
        {
            precheck: () => ((prechecking = true), new Promise((resolve) => setTimeout(() => resolve(null), 300))),
            fetch: async () => new Response("read"),
            problem: (status) => {
                problems++;
                return new Response(null, { status });
            }
        },
        { host: "127.0.0.1", port: 0, bodyBytes: 1024, graceMs: 8_000 }
    );
    const socket = connect(listening.port, "127.0.0.1", () => socket.write("POST / HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Type: application/json\r\nContent-Length: 2\r\n\r\nhi"));
    socket.on("error", () => undefined);
    await until(() => prechecking);
    socket.destroy();
    await until(() => problems === 1, { message: "the request whose client left is answered" });
    const started = performance.now();
    await listening.close();
    const ms = performance.now() - started;
    assert.ok(ms < 5_000, `close took ${Math.round(ms)} ms`); // wall time: a stop waits on timers and sockets
    assert.equal(problems, 1);
});

test("serveFetch: a client that leaves while the answer streams cancels it", async () => {
    let cancelled = 0;
    const listening = await serveFetch(
        {
            fetch: async () =>
                // an answer that would stream for ever: only a cancel ends it
                new Response(new ReadableStream({ start: (controller) => controller.enqueue(new TextEncoder().encode(": open\n\n")), pull: () => new Promise((resolve) => setTimeout(resolve, 60_000).unref()), cancel: () => void cancelled++ }), { headers: { "content-type": "text/event-stream" } })
        },
        { host: "127.0.0.1", port: 0, bodyBytes: 1024 }
    );
    try {
        await new Promise((resolve) => {
            const req = httpRequest({ host: "127.0.0.1", port: listening.port, path: "/", method: "GET" });
            req.on("error", () => resolve(undefined));
            req.on("response", () => {
                req.destroy();
                resolve(undefined);
            });
            req.end();
        });
        await until(() => cancelled, { tries: 50, every: 20 });
        assert.equal(cancelled, 1);
    } finally {
        await listening.close();
    }
});

/** A client on a raw socket that asks for "/" once per path given (pipelined) and reads nothing until told to. */
async function silentClient(port, paths = ["/"]) {
    const socket = connect(port, "127.0.0.1");
    socket.on("error", () => undefined);
    socket.pause();
    await once(socket, "connect");
    socket.write(paths.map((path) => `GET ${path} HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n`).join(""));
    return socket;
}

test("an idle answer: a client that stops reading loses its connection, its slot and the bodies that wait, also when it keeps sending; the log line has the request's id", async () => {
    const cancelled = [];
    const told = [];
    const ids = new Map();
    const endless = (path) => new ReadableStream({ pull: (controller) => controller.enqueue(new Uint8Array(65_536)), cancel: () => void cancelled.push(path) });
    const listening = await serveFetch(
        {
            fetch: async (request) => {
                const path = new URL(request.url).pathname;
                ids.set(path, requestScope()?.id);
                return path === "/small" ? Response.json({ ok: true }) : new Response(endless(path));
            }
        },
        { host: "127.0.0.1", port: 0, bodyBytes: 1024, limits: { total: 1, loopback: 0, idleMs: 300, checkMs: 50 }, onIdle: ({ message: text }) => told.push({ text, id: requestScope()?.id }) }
    );
    // the second of two answers on one connection waits for the first. Not every Node release tells such
    // an answer that its connection closed, so here none does
    listening.server.prependListener("request", (_req, res) => {
        if (!res.socket) {
            const emit = res.emit;
            res.emit = (name, ...args) => name !== "close" && emit.call(res, name, ...args);
        }
    });
    const client = await silentClient(listening.port, ["/first", "/second"]);
    // the start of a third request, a byte of its header at a time
    client.write("GET /third HTTP/1.1\r\nX-Slow: ");
    const sending = setInterval(() => client.write("a"), 50);
    try {
        await until(() => cancelled.length === 2, { message: "both bodies are given up" });
        assert.deepEqual(cancelled.sort(), ["/first", "/second"]);
        assert.equal(told.length, 1, "one line for a connection, however many answers waited");
        assert.match(told[0].text, /read nothing the server could see for 0\.3 s /);
        assert.equal(told[0].id, ids.get("/first"), "in the scope of the request whose answer was read");
        // the client must not take what it got for a whole answer
        client.resume();
        await until(() => client.errored, { message: "the client sees an error" });
        // the only slot is free again
        await until(() => fetch(`http://127.0.0.1:${listening.port}/small`).then((r) => r.ok, () => false), { message: "the slot is free" });
    } finally {
        clearInterval(sending);
        client.destroy();
        await listening.close();
    }
});

test("an idle answer: a route may allow its own body longer, and idleMs 0 cuts none", async () => {
    const size = 32 * 1024 * 1024;
    const told = [];
    const body = () => new Response(new Uint8Array(size)).body;
    for (const [idleMs, fetch] of /** @type {Array<[number, () => Promise<Response>]>} */ ([
        [200, async () => new Response(allowIdle(body(), 20_000))],
        [0, async () => new Response(body())]
    ])) {
        const listening = await serveFetch({ fetch }, { host: "127.0.0.1", port: 0, bodyBytes: 1024, limits: { idleMs, checkMs: 50 }, onIdle: ({ message: text }) => told.push(text) });
        try {
            const client = await silentClient(listening.port);
            await new Promise((resolve) => setTimeout(resolve, 600));
            let got = 0;
            client.on("data", (chunk) => (got += chunk.length));
            client.resume();
            await until(() => got >= size || client.destroyed, { message: "the whole answer arrives" });
            assert.ok(got >= size, `idleMs ${idleMs}: all of it, not ${got} bytes`);
            client.destroy();
        } finally {
            await listening.close();
        }
    }
    assert.deepEqual(told, []);
});

test("an idle answer: a longer time of the answer behind it on the connection does not count", async () => {
    const told = [];
    const listening = await serveFetch(
        { fetch: async (request) => new Response(new URL(request.url).pathname === "/longer" ? allowIdle(new Response("later").body, 600_000) : new Uint8Array(32 * 1024 * 1024)) },
        { host: "127.0.0.1", port: 0, bodyBytes: 1024, limits: { idleMs: 200, checkMs: 50 }, onIdle: (entry) => told.push(entry.idleMs) }
    );
    const client = await silentClient(listening.port, ["/large", "/longer"]);
    try {
        await until(() => told.length > 0, { message: "the answer is cut off" });
        assert.deepEqual(told, [200]);
    } finally {
        client.destroy();
        await listening.close();
    }
});

test("an idle answer: one without a length ends with an error, never as if it were whole", async () => {
    const told = [];
    const endless = () => new ReadableStream({ pull: (controller) => controller.enqueue(new Uint8Array(65_536)) });
    const listening = await serveFetch({ fetch: async () => new Response(endless()) }, { host: "127.0.0.1", port: 0, bodyBytes: 1024, limits: { idleMs: 200, checkMs: 50 }, onIdle: (entry) => told.push(entry) });
    const client = connect(listening.port, "127.0.0.1");
    client.on("error", () => undefined);
    client.pause();
    try {
        // HTTP/1.0 knows no chunks: the end of the connection is the end of the answer
        client.write("GET / HTTP/1.0\r\nHost: 127.0.0.1\r\n\r\n");
        await until(() => told.length === 1, { message: "the answer is cut off" });
        client.resume();
        await until(() => client.errored || client.readableEnded, { message: "the client learns of it" });
        assert.equal(client.errored?.code, "ECONNRESET");
    } finally {
        client.destroy();
        await listening.close();
    }
});

test("an idle answer: the server's log has a warning with the request's id", async (t) => {
    const warning = await stalledClientWarning(t, () => restServer({}), "/api/v1/openapi.json");
    assert.match(warning.msg, /^the connection was closed: its client read nothing the server could see for 60 s while an answer waited \(http\.answerIdleMs, for a rows answer rest\.records\.idleMs when that is longer\)$/);
    assert.ok(warning.requestId, JSON.stringify(warning));
});

test("http.answerIdleMs sets how long a client may stop reading its answer; rest.records.idleMs does not", async (t) => {
    assert.equal(connectionLimitsOf({ http: { answerIdleMs: 90_000 } }).idleMs, 90_000);
    assert.equal(connectionLimitsOf({ http: { answerIdleMs: 0 } }).idleMs, 0);
    assert.equal(connectionLimitsOf(/** @type {any} */ ({ rest: { records: { idleMs: 90_000 } } })).idleMs, CONNECTION_LIMITS.idleMs);
    const warning = await stalledClientWarning(t, () => restServer({ http: { answerIdleMs: 90_000 } }), "/api/v1/openapi.json");
    assert.match(warning.msg, /read nothing the server could see for 90 s while an answer waited \(http\.answerIdleMs/);
});

test("http.answerIdleMs is 0 or 30 seconds to an hour; another value stops the start and names the range", async () => {
    const optionsOf = (answerIdleMs) => ({ sources: { sales: { file: "data/sales.csv" } }, http: { answerIdleMs } });
    for (const good of [0, 30_000, 3_600_000]) {
        assert.doesNotThrow(() => validateOptions(optionsOf(good)), String(good));
    }
    for (const bad of [1, 60, 29_999, 3_600_001]) {
        assert.throws(() => validateOptions(optionsOf(bad)), /http\.answerIdleMs: 0 \(no limit\), or from 30000 to 3600000/, String(bad));
    }
    for (const bad of [-1, 30_000.5, "60000", null]) {
        assert.throws(() => validateOptions(optionsOf(bad)), /http\.answerIdleMs/, String(bad));
    }
    await assert.rejects(restServer({ http: { answerIdleMs: 60 } }), /http\.answerIdleMs: 0/);
});

test("an idle answer: only 0 switches the limit off", async () => {
    const start = (idleMs) => serveFetch({ fetch: async () => new Response(new Uint8Array(32 * 1024 * 1024)) }, { host: "127.0.0.1", port: 0, bodyBytes: 1024, limits: { idleMs } });
    for (const idleMs of [-1, Number.NaN, null, "60000"]) {
        await assert.rejects(start(idleMs), /limits\.idleMs takes milliseconds, or 0 for no limit/, String(idleMs));
    }
});

test("an idle answer: a limit given as undefined is the default", async (t) => {
    const log = [];
    const start = async () => {
        const listening = await serveFetch({ fetch: async () => new Response(new Uint8Array(1024 * 1024)) }, { host: "127.0.0.1", port: 0, bodyBytes: 1024, limits: { idleMs: undefined }, onIdle: ({ idleMs, message }) => log.push({ event: "warning", msg: message, idleMs }) });
        return { ...listening, log, url: `http://127.0.0.1:${listening.port}` };
    };
    assert.equal((await stalledClientWarning(t, start, "/")).idleMs, CONNECTION_LIMITS.idleMs);
});

test("an idle answer: a stop waits graceMs for a client that reads nothing, not longer", async () => {
    const listening = await serveFetch({ fetch: async () => new Response(new Uint8Array(32 * 1024 * 1024)) }, { host: "127.0.0.1", port: 0, bodyBytes: 1024, graceMs: 300 });
    let stalled = false;
    listening.server.on("request", (_req, res) => void until(() => res.writableNeedDrain).then(() => (stalled = true)));
    const client = await silentClient(listening.port);
    try {
        await until(() => stalled, { message: "the answer waits for its client" });
        const started = performance.now();
        await listening.close();
        const ms = performance.now() - started;
        assert.ok(ms < 10_000, `close took ${Math.round(ms)} ms`); // wall time: a stop waits on timers and sockets
    } finally {
        client.destroy();
    }
});

test("an idle answer: a client that reads with pauses gets a large answer whole, and so does one whose answer takes longer than the limit to make", async () => {
    const size = 48 * 1024 * 1024;
    const told = [];
    const warnings = [];
    const onWarning = (warning) => warnings.push(warning.message);
    process.on("warning", onWarning);
    const listening = await serveFetch(
        {
            fetch: async (request) => {
                if (new URL(request.url).pathname === "/large") {
                    return new Response(new Uint8Array(size)); // one piece: its size, not the client, is what makes it slow
                }
                await new Promise((resolve) => setTimeout(resolve, 900));
                const late = async (controller) => {
                    await new Promise((resolve) => setTimeout(resolve, 900));
                    controller.enqueue(new TextEncoder().encode("late"));
                    controller.close();
                };
                return new Response(new ReadableStream({ start: (controller) => controller.enqueue(new TextEncoder().encode("early ")), pull: late }));
            }
        },
        { host: "127.0.0.1", port: 0, bodyBytes: 1024, limits: { idleMs: 600, checkMs: 50 }, onIdle: ({ message: text }) => told.push(text) }
    );
    try {
        const late = fetch(`http://127.0.0.1:${listening.port}/late`).then((r) => r.text());
        const client = await silentClient(listening.port, ["/large"]);
        let got = 0;
        let sincePause = 0;
        client.on("data", (chunk) => {
            got += chunk.length;
            sincePause += chunk.length;
            if (sincePause >= size / 12) {
                sincePause = 0;
                client.pause();
                setTimeout(() => client.resume(), 150);
            }
        });
        const started = performance.now();
        client.resume();
        await until(() => got >= size || client.destroyed, { message: "the whole answer arrives" });
        assert.ok(got >= size, `all of it, not ${got} bytes`);
        assert.ok(performance.now() - started > 1200, "it took longer than the limit"); // wall time: a lower bound, the pauses are what the test is about
        client.destroy();
        assert.equal(await late, "early late");
        assert.deepEqual(told, []);
        // the answer waited for its client hundreds of times: no listener is left for each
        assert.deepEqual(warnings, []);
    } finally {
        process.off("warning", onWarning);
        await listening.close();
    }
});

/** What check-config says under HTTP, a line each, of the lines that start with `about`, with what is indented under them. */
async function httpLinesOf(http, about, more = {}, runtime = {}) {
    const text = factsOf((await checkConfig({ sources: { sales: { file: "data/sales.csv" } }, http, ...more, baseDir: workspace() }, { http: true, env: {}, ...runtime })).text);
    // the HTTP section's lines after its heading
    const lines = text.split("\nHTTP: ")[1].split("\n\n")[0].split("\n").slice(1);
    const from = lines.findIndex((line) => line.startsWith(`  ${about}`));
    const next = lines.slice(from + 1).findIndex((line) => !line.startsWith("    "));
    return lines.slice(from, next < 0 ? undefined : from + 1 + next);
}

test("check-config says which per-address bound applies: the default without and with http.trustProxy, the operator's number, or 0", async () => {
    const lineOf = (http) => httpLinesOf(http, "connections per address");
    assert.deepEqual(await lineOf({ host: "0.0.0.0" }), ["  connections per address: at most 32 (the default; clients reach the server directly)", "    behind NAT or a proxy, clients share one address: raise http.maxConnectionsPerAddress, or set http.trustProxy behind a proxy"]);
    // on loopback only, no client is bounded per address: the hint is left out
    assert.deepEqual(await lineOf({}), ["  connections per address: at most 32 (the default; clients reach the server directly)"]);
    assert.deepEqual(await lineOf({ trustProxy: true }), ["  connections per address: no bound (the default with http.trustProxy; the proxy limits its clients)"]);
    assert.deepEqual(await lineOf({ maxConnectionsPerAddress: 64 }), ["  connections per address: at most 64 (http.maxConnectionsPerAddress)"]);
    assert.deepEqual(await lineOf({ maxConnectionsPerAddress: 0 }), ["  connections per address: no bound (http.maxConnectionsPerAddress is 0)"]);
    // behind a trusted proxy the bound counts the proxy's address: every client shares it
    assert.deepEqual(await lineOf({ trustProxy: true, maxConnectionsPerAddress: 64 }), ["  connections per address: at most 64 (http.maxConnectionsPerAddress)", "    it counts the proxy's address, so all clients behind it share these 64"]);
});

test("check-config says how long a client may stop reading its answer: the default, the operator's time, or no limit and its cost", async () => {
    const lineOf = (http) => httpLinesOf(http, "a client that stops reading");
    assert.deepEqual(await lineOf({}), ["  a client that stops reading its answer: cut off after 60 s (the default)"]);
    assert.deepEqual(await lineOf({ answerIdleMs: 600_000 }), ["  a client that stops reading its answer: cut off after 600 s (http.answerIdleMs)"]);
    assert.deepEqual(await lineOf({ answerIdleMs: 0 }), ["  a client that stops reading its answer: no limit (http.answerIdleMs is 0)", "    until it leaves, each such client keeps one of the 256 connections, the memory of its answer and one of its caller's places (rest.concurrency, mcp.concurrency)"]);
    // the rows route ends its answers itself: the shorter of its two times counts, whatever http.answerIdleMs says
    const rows = (records) => ({ policy: { default: "show", profiles: { app: { records: ["sales"] } } }, compute: { timeMs: 300_000 }, rest: { records } });
    const rowsLine = async (http, records) => (await httpLinesOf(http, "a client that stops reading", rows(records), { rest: true })).at(-1);
    const byWriteMs = (s) => `    a rows answer: cut off when it is not read within ${s} s (rest.records.writeMs)`;
    assert.equal(await rowsLine({}, {}), byWriteMs(10));
    assert.equal(await rowsLine({}, { idleMs: 120_000 }), byWriteMs(10));
    assert.equal(await rowsLine({ answerIdleMs: 0 }, { idleMs: 120_000, writeMs: 200_000 }), "    a rows answer: cut off after 120 s (rest.records.idleMs)");
    assert.equal((await httpLinesOf({}, "a client that stops reading", {}, { rest: true })).length, 1, "no profile reads rows");
    assert.equal((await httpLinesOf({}, "a client that stops reading", rows({}), { rest: false })).length, 1, "REST is not served");
});

test("serveFetch: an answer with two Set-Cookie headers reaches the client with both", async () => {
    const listening = await serveFetch(
        {
            fetch: async () => {
                const headers = new Headers({ "content-type": "text/plain" });
                headers.append("set-cookie", "a=1; Path=/");
                headers.append("set-cookie", "b=2; Path=/");
                return new Response("ok", { headers });
            }
        },
        { host: "127.0.0.1", port: 0, bodyBytes: 1024 }
    );
    try {
        const cookies = await new Promise((resolve, reject) => {
            httpRequest({ host: "127.0.0.1", port: listening.port, path: "/" }, (res) => {
                res.resume();
                res.on("end", () => resolve(res.headers["set-cookie"]));
            })
                .on("error", reject)
                .end();
        });
        assert.deepEqual(cookies, ["a=1; Path=/", "b=2; Path=/"]);
    } finally {
        await listening.close();
    }
});

test("serveFetch: a client whose headers came but whose body never ends is cut after requestMs", async () => {
    const listening = await serveFetch({ fetch: async (request) => Response.json({ got: (await request.text()).length }) }, { host: "127.0.0.1", port: 0, bodyBytes: 1024, limits: { total: 8, loopback: 0, perAddress: 8, headersMs: 300, requestMs: 800, checkMs: 100 } });
    try {
        // 10 of the 100 bytes it declared, then nothing: the headers came in time, so only requestMs ends it
        const answer = await rawExchange(listening.port, `POST / HTTP/1.1\r\nHost: localhost\r\nContent-Type: application/json\r\nContent-Length: 100\r\n\r\n${"x".repeat(10)}`, 4000);
        assert.match(answer, /^HTTP\/1\.1 408/, JSON.stringify(answer));
    } finally {
        await listening.close();
    }
});
