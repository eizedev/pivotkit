// Runs the REST service as a program meets it: serve() on a free port, requests with fetch or raw
// node:http (for what fetch will not send: two Authorization headers, a lying Content-Length), the
// command as an operator runs it, and a certificate for TLS on loopback.
import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { request as httpRequest } from "node:http";
import { connect } from "node:net";
import { createServer as createHttpsServer } from "node:https";
import { fileURLToPath } from "node:url";
import { tempDir as sharedTempDir } from "../../../tests/temp-dir.js";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { callerOf, serve } from "pivotkit-server";
import { createGuardedFetch } from "../src/sources/fetch.js";
import { until } from "../../../tests/until.js";

export const BIN = fileURLToPath(new URL("../bin/pivotkit-server.js", import.meta.url));

/** Mode bits and symbolic links are POSIX facts: tests of them are left out on Windows. */
export const POSIX = process.platform !== "win32";

/**
 * The environment of the command as an operator runs it (the container image runs it the same way):
 * only PATH, HOME and SystemRoot of this process's environment, plus `env`.
 * @param {Record<string, string>} [env]
 */
export const binEnv = (env = {}) => ({ PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", SystemRoot: process.env.SystemRoot ?? "", ...env });

/**
 * The command as an operator runs it: Node (with `node`, its own flags before the command, such as a
 * loader hook), the command's file and `args`, and the options of the process.
 * @param {string[]} args
 * @param {{ env?: Record<string, string>, cwd?: string, node?: string[] }} [options]
 * @returns {[string, string[], { cwd?: string, env: Record<string, string>, timeout: number }]}
 */
const binProcess = (args, { env = {}, cwd, node = [] } = {}) => [process.execPath, [...node, BIN, ...args], { cwd, env: binEnv(env), timeout: 30_000 }];

/**
 * Runs the command as an operator does, in a fresh process with binEnv(env), and waits for it. It
 * blocks this process: a test that keeps a server of this process open takes runBinAsync.
 * @param {string[]} args
 * @param {{ env?: Record<string, string>, cwd?: string, node?: string[] }} [options]
 */
export const runBin = (args, options) => {
    const [file, argv, opts] = binProcess(args, options);
    return spawnSync(file, argv, { ...opts, encoding: "utf8" });
};

/**
 * runBin without blocking this process: for runs at the same time, and for a test that keeps a
 * server of this process open. runBin stops its event loop; when the command takes longer than the
 * server's keep-alive time (a busy machine), the server's timer and the next request on the kept
 * connection run at the same moment, and the request fails with ECONNRESET (#958).
 * @param {string[]} args
 * @param {{ env?: Record<string, string>, cwd?: string, node?: string[] }} [options]
 * @returns {Promise<{ status: number | null, stdout: string, stderr: string }>}
 */
export const runBinAsync = (args, options) =>
    new Promise((resolve, reject) => {
        const child = spawn(...binProcess(args, options));
        let stdout = "";
        let stderr = "";
        child.stdout.setEncoding("utf8").on("data", (c) => (stdout += c));
        child.stderr.setEncoding("utf8").on("data", (c) => (stderr += c));
        child.on("error", reject);
        child.on("close", (status) => resolve({ status, stdout, stderr }));
    });

/**
 * `pivotkit-server serve` as an operator starts it, in a process of its own (runBin's environment
 * and `node` flags), until its `started` line. `stderr()` is what it wrote so far; `jsonLines()` its
 * complete JSON lines (a piece can end in the middle of a line, and a line may be no JSON, such as a
 * Node warning). The caller stops `child`.
 * @param {string[]} args  serve's arguments after "serve"
 * @param {{ env?: Record<string, string>, cwd?: string, node?: string[] }} [options]
 */
export async function startServe(args, options) {
    // no time limit of the process: a server runs until the test stops it
    const [file, argv, spawnOptions] = binProcess(["serve", ...args], options);
    // stdout unread would fill its pipe and stop the server; the log is on stderr
    const child = spawn(file, argv, { ...spawnOptions, timeout: undefined, stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    child.stderr.setEncoding("utf8").on("data", (c) => (stderr += c));
    const jsonLines = () => stderr.split("\n").slice(0, -1).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l));
    try {
        const started = await new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error(`not started: ${stderr}`)), 20_000);
            child.once("exit", (code) => {
                clearTimeout(timer);
                reject(new Error(`ended with ${code} before it started: ${stderr}`));
            });
            child.stderr.on("data", () => {
                const line = jsonLines().find((l) => l.message === "started");
                if (line) {
                    clearTimeout(timer);
                    resolve(line);
                }
            });
        });
        return { child, started, stderr: () => stderr, jsonLines };
    } catch (e) {
        child.kill("SIGKILL");
        throw e;
    }
}

/** Orders of a made-up shop: a personal field (Customer), dates over two years, a one-letter field. */
export const SALES_CSV = ["Region,Product,Customer,Sales,OrderDate,Q", "North,A,Alice Example,10,2025-11-05,1", "South,B,Bob Example,20,2026-09-01,2", "North,B,Carol Example,5,2026-10-01,3", "West,A,Dan Example,7,2026-10-20,1", ",A,Eve Example,3,2024-12-31,2"].join("\n") + "\n";

/** A token long enough for auth.mode "token". */
export const TOKEN = "a-test-token-that-is-long-enough-0123456789";
export const OTHER_TOKEN = "another-test-token-long-enough-9876543210";

/** A new empty directory (its real path), removed when the test file ends (tests/temp-dir.js). */
export const tempDir = (prefix = "pivotkit-server-") => sharedTempDir(prefix);

/** A directory with data/sales.csv and an empty out/. */
export function workspace(files = { "sales.csv": SALES_CSV }) {
    const dir = tempDir();
    mkdirSync(join(dir, "data"));
    mkdirSync(join(dir, "out"));
    for (const [name, text] of Object.entries(files)) {
        writeFileSync(join(dir, "data", name), text);
    }
    return dir;
}

/** A directory as workspace() makes it, with the given print templates (or other files) beside data/sales.csv. */
export const withTemplates = (files = {}) => workspace({ "sales.csv": SALES_CSV, ...files });

/** A print template as an operator writes one: its own header, a typo on line 7; and the parser's message for it. */
export const TYPO_TEMPLATE = ["<!doctype html>", "<html>", "<head>", "<title>{{title}}</title>", "</head>", "<body>", "<h1>{{titel}}</h1>", "{{table}}", "</body>", "</html>"].join("\n");
export const TYPO = "unknown placeholder {{titel}} (line 7); did you mean {{title}}?";

/** A text as a regular expression's source that matches it as it is. */
export const literal = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * check-config's text with each wrapped fact joined back into one line (check/format.js: a wrapped
 * line goes on four spaces further in than the fact it continues), so a test can match a fact
 * whatever the width cuts it at.
 * @param {string} text
 */
export function factsOf(text) {
    const out = [];
    let indent = -1;
    for (const line of text.split("\n")) {
        const own = line.length - line.trimStart().length;
        if (out.length && line.trim() && indent >= 0 && own >= indent + 4) {
            out[out.length - 1] += ` ${line.trim()}`;
            continue;
        }
        out.push(line);
        indent = line.trim() ? own : -1;
    }
    return out.join("\n");
}

/**
 * A certificate and its key for TLS on loopback, made for this run with the openssl command (it must
 * be on the PATH), so no key is kept in the repository. The first name is the subject; every name
 * goes into subjectAltName, an IP address as one.
 * @param {...string} names
 */
export function loopbackCert(...names) {
    const dir = tempDir();
    const keyFile = join(dir, "key.pem");
    const certFile = join(dir, "cert.pem");
    const alt = names.map((n) => (/^[\d.]+$|:/.test(n) ? `IP:${n}` : `DNS:${n}`)).join(",");
    execFileSync("openssl", ["req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-nodes", "-keyout", keyFile, "-out", certFile, "-days", "2", "-subj", `/CN=${names[0]}`, "-addext", `subjectAltName=${alt}`], { stdio: "ignore" });
    return { key: readFileSync(keyFile), cert: readFileSync(certFile), certFile };
}

/** The REST service on a free port, its log kept as parsed lines. */
export async function restServer(options, { env = {}, enable = ["rest"], viewerFiles, docsDir } = {}) {
    const log = [];
    const server = await serve({ ...options, http: { port: 0, enable, ...options.http } }, { env, viewerFiles, docsDir, stderr: { write: (t) => log.push(...String(t).trim().split("\n").filter(Boolean).map((l) => JSON.parse(l))) } });
    return { ...server, log, api: `${server.url}/api/v1` };
}

/**
 * A request: JSON in, the status, headers and body (parsed when JSON) out.
 * @param {string} url
 * @param {{ method?: string, body?: unknown, token?: string, headers?: Record<string, string> }} [init]
 */
export async function call(url, { method, body, token, headers = {} } = {}) {
    const response = await fetch(url, {
        method: method ?? (body === undefined ? "GET" : "POST"),
        headers: { ...(body !== undefined ? { "content-type": "application/json" } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
        body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body)
    });
    const type = response.headers.get("content-type") ?? "";
    const data = type.includes("json") ? await response.json() : new Uint8Array(await response.arrayBuffer());
    return { status: response.status, headers: response.headers, data };
}

/** Sends raw bytes to a port on loopback and gives back what the server answers, until it closes or `ms` pass. */
export function rawExchange(port, text, ms = 3000) {
    return new Promise((resolve) => {
        let got = "";
        const socket = connect(port, "127.0.0.1", () => socket.write(text));
        socket.on("data", (c) => {
            got += c.toString("latin1");
        });
        const done = () => resolve(got);
        socket.on("close", done);
        socket.on("error", done);
        setTimeout(() => {
            socket.destroy();
            done();
        }, ms).unref();
    });
}

/** A raw HTTP request with any headers (repeated ones as arrays) and body. */
export function raw(url, { method = "GET", headers = {}, body } = {}) {
    return new Promise((resolve, reject) => {
        const u = new URL(url);
        const req = httpRequest({ host: u.hostname, port: u.port, path: `${u.pathname}${u.search}`, method, headers }, (res) => {
            const chunks = [];
            res.on("data", (c) => chunks.push(c));
            res.on("end", () => {
                const text = Buffer.concat(chunks).toString("utf8");
                let data = text;
                try {
                    data = JSON.parse(text);
                } catch {
                    // not JSON
                }
                resolve({ status: res.statusCode, headers: res.headers, data });
            });
        });
        req.on("error", reject);
        if (body !== undefined) {
            req.write(body);
        }
        req.end();
    });
}

/**
 * Waits until the server is ready (/readyz answers 200), such as after it loaded its OAuth issuer.
 * Throws when it is not ready after `tries` polls 50 ms apart.
 */
export async function untilReady(server, tries = 50) {
    await until(async () => (await call(`${server.url}/readyz`)).status === 200, { message: "the server did not get ready", tries, every: 50 });
}

/** An MCP initialize request's JSON body. */
export const MCP_INITIALIZE = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } });

/**
 * An MCP initialize request to the server's /mcp with a bearer token, sent with fetch: its Response.
 * @param {{ url: string }} server
 * @param {string} token
 */
export const mcpInitialize = (server, token) => fetch(`${server.url}/mcp`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${token}` }, body: MCP_INITIALIZE });

/**
 * An MCP tool call (describe_source of `source`) by an MCP client with a bearer token: whether it was
 * let in. A refusal of the token (401) is false; any other failure throws.
 * @param {{ url: string }} server
 * @param {string} token
 * @param {string} [source]
 */
export async function mcpToolWorks(server, token, source = "sales") {
    const client = new Client({ name: "pivotkit-server-test", version: "1.0.0" });
    try {
        await client.connect(new StreamableHTTPClientTransport(new URL(`${server.url}/mcp`), { requestInit: { headers: { authorization: `Bearer ${token}` } } }));
        return !(await client.callTool({ name: "describe_source", arguments: { source } })).isError;
    } catch (e) {
        if (/401|invalid_token|Unauthorized/i.test(String(e?.message ?? e))) {
            return false;
        }
        throw e;
    } finally {
        await client.close().catch(() => undefined);
    }
}

/**
 * A DNS lookup for createGuardedFetch: a name resolves to `addressOf(name)`, else to 127.0.0.1.
 * @param {(host: string) => string | undefined} [addressOf]
 */
export const fakeLookup =
    (addressOf = () => undefined) =>
    (host, options, callback) => {
        const address = addressOf(host) ?? "127.0.0.1";
        callback(null, options?.all ? [{ address, family: 4 }] : address, 4);
    };

/**
 * An https server on 127.0.0.1 that answers for `names` (loopbackCert), and a guardedFetch that
 * trusts its certificate and resolves names through fakeLookup(addressOf): a test's backend, store
 * or token endpoint.
 * @param {string[]} names
 * @param {import("node:http").RequestListener} handler
 * @param {(host: string) => string | undefined} [addressOf]
 */
export async function loopbackHttps(names, handler, addressOf) {
    const { key, cert } = loopbackCert(...names);
    const server = createHttpsServer({ key, cert }, handler);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(undefined)));
    const port = /** @type {import("node:net").AddressInfo} */ (server.address()).port;
    return { server, port, fetch: createGuardedFetch({ ca: cert, lookup: fakeLookup(addressOf) }) };
}

/**
 * A route of such a server that answers JSON.
 * @param {unknown} body  a text as it is, anything else as JSON
 */
export const json =
    (body, status = 200, headers = {}) =>
    (_request, res) => {
        res.writeHead(status, { "content-type": "application/json", ...headers });
        res.end(typeof body === "string" ? body : JSON.stringify(body));
    };

/** A guardedFetch that may use plain http to loopback (createGuardedFetch's test means). */
export const plainLoopbackFetch = createGuardedFetch({ allowHttpLoopback: true });

/** plainLoopbackFetch to a test's server on 127.0.0.1, by its IP address: a private address, so allowed here. */
export const loopbackFetch = (url, request = {}) => plainLoopbackFetch(url, { allowIpLiterals: true, allowPrivate: true, ...request });

/** A view of the sales data. */
export const BY_REGION = Object.freeze({ rows: ["Region"], values: [{ field: "Sales", agg: "sum" }] });

/** Every field of the sales data shown. */
export const ALL_SHOWN = Object.freeze({ default: "show" });

/** A static token's caller: an identity of its own. */
export const token = (name) => callerOf("token", { token: "", clientId: name, scopes: [], expiresAt: 0, extra: { allScopes: true } });
/** An OAuth caller without a usable subject: no identity. */
export const nobody = () => callerOf("oauth", { token: "jwt", clientId: "bot", scopes: [], expiresAt: 0, extra: { subject: null, issuer: "https://issuer.example" } });

/**
 * Checks a sign-in cookie's Set-Cookie header: its name, its attributes, and a Max-Age of the sign-in
 * window counted in whole seconds from when the server wrote it. The server counts from its own
 * second, so a second that ends during the request takes one off: the bounds come from the seconds
 * before and after the request, not from a fixed number.
 * @param {string | null} header  the Set-Cookie header
 * @param {string} name  the cookie's name
 * @param {number} seconds  the sign-in window
 * @param {number} before  `Date.now()` before the request
 * @param {number} after  `Date.now()` after it
 */
export function assertSignInCookie(header, name, seconds, before, after) {
    const match = new RegExp(`^${literal(name)}=.+; Max-Age=(\\d+); Path=/; HttpOnly; SameSite=Lax; Secure$`).exec(header ?? "");
    assert.ok(match, `a ${name} cookie with its attributes: ${header}`);
    const maxAge = Number(match[1]);
    const lag = Math.floor(after / 1000) - Math.floor(before / 1000);
    assert.ok(maxAge <= seconds && maxAge >= seconds - lag, `Max-Age ${maxAge} for a window of ${seconds} s, with ${lag} s passed during the request`);
}
