// A preload module that refuses every outbound connection and name lookup but loopback, to back the
// list of requests in docs/security.md#network. Load it into a process with `node --import <this
// file's URL>`; worker threads take the flag over from their process.
//
// It wraps net.Socket.prototype.connect, which net.connect, net.createConnection, tls.connect, the
// http and https modules and the global fetch (undici) all go through, and the lookups and queries of
// dns and dns/promises. Allowed: a Unix socket or Windows pipe (a path), 127.0.0.0/8, ::1, the
// IPv4-mapped form of 127.0.0.0/8, and the name "localhost". Any other attempt writes REFUSED, the
// target and the caller's stack to stderr at once, and throws, so the test fails even where the code
// catches the error and goes on.
//
// What it does not see: UDP (dgram), native modules, child processes that are not started with the
// flag, worker threads made from code text (`eval: true`), and dns.Resolver instances. The container test with `--network none` covers those (#1478).
import { BlockList, Socket, isIP } from "node:net";
import dns from "node:dns";
import { writeSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";

/** The start of the line each refused attempt writes to stderr; a test looks for it. */
export const REFUSED = "pivotkit-no-outbound: refused";

const loopback = new BlockList();
loopback.addSubnet("127.0.0.0", 8, "ipv4");
loopback.addAddress("::1", "ipv6");
loopback.addSubnet("::ffff:127.0.0.0", 104, "ipv6");

/**
 * Whether a host is loopback: "localhost", or an address in the loopback ranges. Any other name is
 * not, since it needs a lookup first.
 * @param {string} host
 */
export function isLoopback(host) {
    const bare = host.replace(/^\[|\]$/g, "");
    if (bare.toLowerCase() === "localhost") return true;
    const family = isIP(bare);
    return family !== 0 && loopback.check(bare, family === 4 ? "ipv4" : "ipv6");
}

/**
 * Writes the refusal with the caller's stack and throws it.
 * @param {string} what
 * @returns {never}
 */
function refuse(what) {
    const error = new Error(`${REFUSED} ${what}`);
    writeSync(2, `${error.stack}\n`);
    throw error;
}

/**
 * The target of Socket#connect's arguments: a path, or a host (Node's default "localhost") and port.
 * net.connect hands its arguments over normalized, as an array whose first item is the options.
 * @param {unknown[]} args
 * @returns {{ path: string } | { host: string, port: unknown }}
 */
function targetOf(args) {
    const first = Array.isArray(args[0]) ? args[0][0] : args[0];
    if (first !== null && typeof first === "object") {
        const options = /** @type {{ path?: string, host?: string, port?: unknown }} */ (first);
        return typeof options.path === "string" ? { path: options.path } : { host: options.host ?? "localhost", port: options.port };
    }
    if (typeof first === "string" && Number.isNaN(Number(first))) return { path: first };
    return { host: typeof args[1] === "string" ? args[1] : "localhost", port: first };
}

const connect = Socket.prototype.connect;
Socket.prototype.connect = function guardedConnect(...args) {
    const target = targetOf(args);
    if ("host" in target && !isLoopback(target.host)) refuse(`a connection to ${target.host}:${String(target.port)}`);
    return connect.apply(this, /** @type {any} */ (args));
};

/**
 * Wraps each lookup and query of a dns module: a name other than "localhost" or a loopback address is
 * refused.
 * @param {Record<string, unknown>} module
 */
function guardLookups(module) {
    for (const name of Object.keys(module)) {
        const original = module[name];
        if (typeof original !== "function" || !/^(lookup|resolve|reverse)/.test(name) || name === "Resolver") continue;
        module[name] = function guardedLookup(/** @type {unknown} */ host, /** @type {unknown[]} */ ...rest) {
            if (typeof host !== "string" || !isLoopback(host)) refuse(`dns.${name}(${JSON.stringify(host)})`);
            return original.call(this, host, ...rest);
        };
    }
}

guardLookups(/** @type {any} */ (dns));
guardLookups(/** @type {any} */ (dns.promises));
// named imports (`import { lookup } from "node:dns"`) see the wrapped functions too
syncBuiltinESMExports();
