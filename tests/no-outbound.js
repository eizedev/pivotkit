// A preload module that refuses every outbound connection, datagram and name lookup but loopback, to
// back the list of requests in docs/security.md#network. Load it into a process with `node --import
// <this file's URL>`; worker threads take the flag over from their process.
//
// It wraps net.Socket.prototype.connect, which net.connect, net.createConnection, tls.connect, the
// http, https and http2 modules and the global fetch (undici) all go through; dgram's createSocket,
// send and connect; and the lookups and queries of dns, dns/promises and their Resolver classes.
// Allowed: a Unix socket or Windows pipe (a path), 127.0.0.0/8, ::1, the IPv4-mapped form of
// 127.0.0.0/8, and the name "localhost", whose addresses a lookup function of the caller's (TCP or
// UDP) must keep in loopback. Any other attempt writes REFUSED, the target and the caller's stack to
// stderr at once, and throws, so the test fails even where the code catches the error and goes on.
//
// It is strict on purpose: "0.0.0.0", "127.1", "localhost." and "foo.localhost" count as outside.
// "localhost" without a lookup function of the caller's trusts the system's resolver to answer with a
// loopback address. Each thread that loads it writes ACTIVE with its thread id, so a test can check
// that the guard runs where it expects it, a worker thread included.
//
// What it does not see: native modules, child processes that are not started with the flag, and
// worker threads made from code text (`eval: true`). The container test with `--network none`
// covers those (#1478).
import { BlockList, Socket, isIP } from "node:net";
import dgram from "node:dgram";
import dns from "node:dns";
import { writeSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { threadId } from "node:worker_threads";

/** The start of the line each refused attempt writes to stderr; a test looks for it. */
export const REFUSED = "pivotkit-no-outbound: refused";

/** The start of the line each thread writes when it loads the guard, followed by its thread id. */
export const ACTIVE = "pivotkit-no-outbound: active in thread";

const loopback = new BlockList();
loopback.addSubnet("127.0.0.0", 8, "ipv4");
loopback.addAddress("::1", "ipv6");
loopback.addSubnet("::ffff:127.0.0.0", 104, "ipv6");

/** A host without the brackets of an IPv6 address in a URL. */
const bare = (/** @type {string} */ host) => host.replace(/^\[|\]$/g, "");

/**
 * Whether a host is loopback: "localhost", or an address in the loopback ranges. Any other name is
 * not, since it needs a lookup first.
 * @param {string} host
 */
function isLoopback(host) {
    if (bare(host).toLowerCase() === "localhost") return true;
    const family = isIP(bare(host));
    return family !== 0 && loopback.check(bare(host), family === 4 ? "ipv4" : "ipv6");
}

/**
 * The refusal, written with the caller's stack at once.
 * @param {string} what
 */
function refusal(what) {
    const error = new Error(`${REFUSED} ${what}`);
    writeSync(2, `${error.stack}\n`);
    return error;
}

/**
 * Writes the refusal and throws it.
 * @param {string} what
 * @returns {never}
 */
function refuse(what) {
    throw refusal(what);
}

/** Marks a lookup function this module wrapped already. */
const WRAPPED = Symbol("pivotkit-no-outbound");

/**
 * A caller's lookup function for a connection (net.connect's `lookup` option, which pivotkit-server's
 * guarded fetch uses), wrapped: an address it gives outside loopback fails the connection.
 * @param {Function} lookup
 * @param {string} what  what the refusal names: "a connection to localhost"
 */
function guardedLookupOption(lookup, what) {
    if (/** @type {any} */ (lookup)[WRAPPED]) return lookup;
    const wrapped = function (/** @type {string} */ name, /** @type {any} */ options, /** @type {Function} */ callback) {
        const done = typeof options === "function" ? options : callback;
        const answer = (/** @type {Error | null} */ error, /** @type {any} */ address, /** @type {unknown[]} */ ...rest) => {
            const addresses = Array.isArray(address) ? address.map((a) => a.address) : [address];
            const outside = !error && addresses.find((a) => typeof a === "string" && !isLoopback(a));
            return outside ? done(refusal(`${what}, which a lookup turned into ${outside}`)) : done(error, address, ...rest);
        };
        return typeof options === "function" ? lookup.call(this, name, answer) : lookup.call(this, name, options, answer);
    };
    Object.defineProperty(wrapped, WRAPPED, { value: true });
    return wrapped;
}

/**
 * The target of Socket#connect's arguments: a path, or a host (Node's default "localhost"), its port
 * and the caller's lookup function. net.connect hands its arguments over normalized, as an array
 * whose first item is the options.
 * @param {unknown[]} args
 * @returns {{ path: string } | { host: string, port: unknown, lookup?: unknown }}
 */
function targetOf(args) {
    const first = Array.isArray(args[0]) ? args[0][0] : args[0];
    if (first !== null && typeof first === "object") {
        const options = /** @type {{ path?: string, host?: string, port?: unknown, lookup?: unknown }} */ (first);
        return typeof options.path === "string" ? { path: options.path } : { host: options.host ?? "localhost", port: options.port, lookup: options.lookup };
    }
    if (typeof first === "string" && Number.isNaN(Number(first))) return { path: first };
    return { host: typeof args[1] === "string" ? args[1] : "localhost", port: first };
}

const connect = Socket.prototype.connect;
Socket.prototype.connect = function guardedConnect(...args) {
    const target = targetOf(args);
    if ("host" in target) {
        if (!isLoopback(target.host)) refuse(`a connection to ${target.host}:${String(target.port)}`);
        // a lookup function of the caller's can turn "localhost" into any address
        if (typeof target.lookup === "function") {
            const options = /** @type {{ lookup: Function }} */ (Array.isArray(args[0]) ? args[0][0] : args[0]);
            options.lookup = guardedLookupOption(target.lookup, `a connection to ${target.host}`);
        }
    }
    return connect.apply(this, /** @type {any} */ (args));
};

const createSocket = dgram.createSocket;
dgram.createSocket = function guardedCreateSocket(/** @type {any} */ type, /** @type {unknown[]} */ ...rest) {
    // createSocket({ type, lookup }): the lookup resolves every address a send names
    if (type !== null && typeof type === "object" && typeof type.lookup === "function") {
        type = { ...type, lookup: guardedLookupOption(type.lookup, "a datagram") };
    }
    return createSocket.call(this, type, ...rest);
};

const send = dgram.Socket.prototype.send;
dgram.Socket.prototype.send = function guardedSend(...args) {
    // send(msg, [offset, length,] port, [address], [callback]): the address is the first text after
    // the message; without one, a connected socket's peer (checked at connect) or localhost
    const address = args.slice(1).find((a) => typeof a === "string");
    if (address !== undefined && !isLoopback(address)) refuse(`a datagram to ${address}`);
    return send.apply(this, /** @type {any} */ (args));
};
const connectDatagram = dgram.Socket.prototype.connect;
dgram.Socket.prototype.connect = function guardedDatagramConnect(...args) {
    const address = typeof args[1] === "string" ? args[1] : "localhost";
    if (!isLoopback(address)) refuse(`a datagram socket to ${address}`);
    return connectDatagram.apply(this, /** @type {any} */ (args));
};

/**
 * Wraps each lookup and query of a dns module or of a Resolver prototype: a name other than
 * "localhost" or a loopback address is refused.
 * @param {Record<string, unknown>} target
 * @param {string} label
 */
function guardLookups(target, label) {
    for (const name of Object.getOwnPropertyNames(target)) {
        const original = target[name];
        if (typeof original !== "function" || !/^(lookup|resolve|reverse)/.test(name)) continue;
        target[name] = function guardedLookup(/** @type {unknown} */ host, /** @type {unknown[]} */ ...rest) {
            if (typeof host !== "string" || !isLoopback(host)) refuse(`${label}.${name}(${JSON.stringify(host)})`);
            return original.call(this, host, ...rest);
        };
    }
}

guardLookups(/** @type {any} */ (dns), "dns");
guardLookups(/** @type {any} */ (dns.promises), "dns.promises");
for (const [Resolver, label] of /** @type {const} */ ([[dns.Resolver, "dns.Resolver"], [dns.promises.Resolver, "dns.promises.Resolver"]])) {
    for (let proto = Resolver.prototype; proto && proto !== Object.prototype; proto = Object.getPrototypeOf(proto)) {
        guardLookups(/** @type {any} */ (proto), label);
    }
}
// named imports (`import { lookup } from "node:dns"`) see the wrapped functions too
syncBuiltinESMExports();

writeSync(2, `${ACTIVE} ${threadId}\n`);
