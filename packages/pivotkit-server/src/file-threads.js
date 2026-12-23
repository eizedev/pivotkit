/*
 * The process's threads for files and DNS lookups (libuv's pool, 4 unless UV_THREADPOOL_SIZE says
 * otherwise). A drive that does not answer holds some for each source on it (heldThreads), so the
 * commands make the pool larger than that. Node reads the variable once, when the pool is first used:
 * the commands set it right after they have read their configuration, which they therefore read with
 * synchronous calls (config.js loadConfig, state.js configFrom).
 */

import { COMPUTE_DEFAULTS } from "./compute-defaults.js";

/** The variable that sets the pool's size. */
const THREADS_ENV = "UV_THREADPOOL_SIZE";

/** The threads beside those that file sources can hold: requests' reads, DNS lookups, reports. */
const ROOM = 16;

/** The most threads libuv starts, and how many it starts without a number. */
const MOST = 1024;
const WITHOUT_NUMBER = 4;

/**
 * Whether Node takes the number from its own process. On Windows it does since libuv 1.52.1 (Node 24.16
 * and 26): before, libuv reads only the environment the process was started with.
 * @param {{ platform: string, versions: { uv: string } }} node
 */
function takesOwnNumber({ platform, versions }) {
    const [major, minor, patch] = versions.uv.split(".").map((part) => Number.parseInt(part, 10));
    return platform !== "win32" || major > 1 || minor > 52 || (minor === 52 && patch >= 1);
}

/** How many sources read a file. */
const fileSources = (options) => Object.values(options.sources ?? {}).filter((s) => typeof s?.file === "string").length;

/**
 * How many threads the file sources can hold when none of their files answers. For each: a read in every
 * worker (they start before the first one is known to hang, worker-end.js), the start's count of
 * automatic values, and a lookup.
 */
function heldThreads(options) {
    const workers = options.compute?.workers;
    // the options are not checked yet
    return fileSources(options) * ((Number.isInteger(workers) ? workers : COMPUTE_DEFAULTS.workers) + 2);
}

/** The number the commands set. */
const threadsFor = (options) => Math.min(heldThreads(options) + ROOM, MOST);

/**
 * Sets the pool's size for these options, unless the operator did or it would do nothing.
 * @param {import("./config.js").ServerOptions} options
 * @param {Record<string, string | undefined>} env  process.env, which the pool reads
 * @param {Parameters<typeof takesOwnNumber>[0]} [node]
 */
export function sizeFileThreads(options, env, node = process) {
    // an empty value would leave a single thread
    if (!env[THREADS_ENV] && takesOwnNumber(node)) {
        env[THREADS_ENV] = String(threadsFor(options));
    }
}

/**
 * What check-config says of a pool that file sources alone can use up, or null: of a size the operator
 * set, or of Node's own where the command cannot set one.
 * @param {import("./config.js").ServerOptions} options
 * @param {Record<string, string | undefined>} env
 * @param {Parameters<typeof takesOwnNumber>[0]} [node]
 * @returns {string | null}
 */
export function fewThreadsText(options, env, node = process) {
    const set = env[THREADS_ENV];
    const files = fileSources(options);
    const own = takesOwnNumber(node);
    // as libuv reads it: no number is 0, and 0 is one thread
    const threads = set ? Math.max(1, Number.parseInt(set, 10) || 0) : WITHOUT_NUMBER;
    // more than libuv starts cannot be asked for
    const held = Math.min(heldThreads(options), MOST - 1);
    if (threads > held || (!set && own)) {
        return null;
    }
    const [their, sources] = files === 1 ? ["the source's file is", "it"] : ["the sources' files are", `the ${files} sources`];
    const what = `if ${their} on a network drive that does not answer, ${sources} can hold ${held} file threads, and no other file can be read then`;
    return set
        ? `${what}: ${THREADS_ENV} is ${set}; ${own ? `unset it (the server then takes ${threadsFor(options)}) or ` : ""}set more than ${held}`
        : `${what}: ${THREADS_ENV} is not set, and the server cannot set it on Windows with this version of Node.js, which starts ${WITHOUT_NUMBER} file threads; set more than ${held} for the service, or update Node.js`;
}
