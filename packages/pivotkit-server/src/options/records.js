/*
 * The options of the rows route (POST /api/v1/sources/records, records.js). Three keys share the
 * name `records`; they govern one route:
 *
 * - `policy.profiles.<p>.records`: the source ids a profile may read the rows of. Off by default.
 *   The server's policy, a source's policy and files.policy do not take it: the right is a
 *   profile's, per source.
 * - `rest.records`: the server's bounds of the route: rows and cells per answer, rows requests at
 *   once, the wait for a place, the time a source's load gets, the idle time of a reader and the
 *   time to write an answer.
 * - `sources.<id>.records.maxRows`: a lower row limit for one source, never above the server's.
 *
 * A key is declared here once, never also in config.js or another fragment (options/index.js refuses a
 * second declaration).
 */

import { ConfigError, throwRange } from "./shared.js";
import { COMPUTE_DEFAULTS } from "../compute-defaults.js";

export const NAME = "records";

/** @type {Readonly<Partial<Record<import("./shared.js").Slot, Record<string, any>>>>} */
export const KEYS = Object.freeze({
    policy: { records: "strings" },
    rest: { records: { object: { maxRows: "integer", maxCells: "integer", concurrency: "integer", waitMs: "integer", loadMs: "integer", idleMs: "integer", writeMs: "integer" } } },
    source: { records: { object: { maxRows: "integer" } } }
});

/**
 * The route's bounds where the operator sets none. Each is a first guess until real row counts and
 * the measurement in the docs (docs/reference/rest.md, "Sizing") say more.
 */
export const RECORDS_DEFAULTS = Object.freeze({ maxRows: 50_000, maxCells: 1_000_000, concurrency: 1, waitMs: 5_000, loadMs: 10_000, idleMs: 30_000, writeMs: 10_000 });

/**
 * The largest value each bound takes: well above a source's rows (limits.rows) and an HTTP request's
 * life. loadMs reaches the longest timeMs a source takes (ten minutes); a source's own shorter
 * timeMs ends its load first.
 */
export const RECORDS_MAX = Object.freeze({ maxRows: 10_000_000, maxCells: 100_000_000, concurrency: 64, waitMs: 60_000, loadMs: 600_000, idleMs: 600_000, writeMs: 600_000 });

/** The least time a source's load gets on the rows route. */
export const RECORDS_LOAD_MIN = 1_000;

/** The least idle time: a reader that reads a piece within it keeps its slot. */
export const RECORDS_IDLE_MIN = 1_000;

/** The least time to write an answer. */
export const RECORDS_WRITE_MIN = 1_000;

/** The least value each bound takes: 0 for waitMs, no wait. */
const RECORDS_MIN = Object.freeze({ maxRows: 1, maxCells: 1, concurrency: 1, waitMs: 0, loadMs: RECORDS_LOAD_MIN, idleMs: RECORDS_IDLE_MIN, writeMs: RECORDS_WRITE_MIN });

/** The server's compute.timeMs: the whole rows job ends within it. */
const computeTimeOf = (options) => options.compute?.timeMs ?? COMPUTE_DEFAULTS.timeMs;

/**
 * The route's bounds for a server: the operator's over the defaults. writeMs by default is never
 * above compute.timeMs, which ends the whole job anyway.
 * @param {import("../config.js").ServerOptions} options
 * @returns {{ maxRows: number, maxCells: number, concurrency: number, waitMs: number, loadMs: number, idleMs: number, writeMs: number }}
 */
export const recordsBoundsOf = (options) => ({ ...RECORDS_DEFAULTS, writeMs: Math.min(RECORDS_DEFAULTS.writeMs, computeTimeOf(options)), ...(options.rest?.records ?? {}) });

/**
 * The row limit of one source and the setting it comes from: the server's, or the source's own
 * where it is lower (a source id is a configured one, SOURCE_ID).
 * @param {import("../config.js").ServerOptions} options
 * @param {string} id
 * @returns {{ maxRows: number, setting: string }}
 */
export function sourceMaxRowsOf(options, id) {
    const server = recordsBoundsOf(options).maxRows;
    const own = Object.hasOwn(options.sources ?? {}, id) ? /** @type {any} */ (options.sources?.[id])?.records?.maxRows : undefined;
    return own === undefined || own >= server ? { maxRows: server, setting: "rest.records.maxRows" } : { maxRows: own, setting: `sources.${id}.records.maxRows` };
}

/**
 * The source ids a profile may read the rows of (an empty list without the right).
 * @param {import("../config.js").ServerOptions} options
 * @param {string | null | undefined} profile
 * @returns {string[]}
 */
export function recordsOfProfile(options, profile) {
    const profiles = options.policy?.profiles ?? {};
    if (!profile || !Object.hasOwn(profiles, profile)) {
        return [];
    }
    return [.../** @type {any} */ (profiles[profile]).records ?? []];
}

/**
 * Checks the rules between these keys; throws ConfigError. A bound out of its range goes to `range`.
 * @param {import("../config.js").ServerOptions} options
 * @param {import("./shared.js").RangeProblem} [range]
 */
export function validate(options, range = throwRange) {
    const places = /** @type {Array<[string, any]>} */ ([["policy", options.policy], ["files.policy", options.files?.policy], ...Object.entries(options.sources ?? {}).map(([id, source]) => [`sources.${id}.policy`, source.policy])]);
    for (const [path, policy] of places) {
        if (policy?.records !== undefined) {
            throw new ConfigError(`${path}.records: the rows of a source are granted per profile (policy.profiles.<name>.records), never to every caller or per source`);
        }
    }
    const bounds = options.rest?.records ?? {};
    /** The bounds out of their range: a rule between keys skips them, so it never says more of one. */
    const out = new Set();
    for (const key of /** @type {Array<keyof typeof RECORDS_MAX>} */ (["maxRows", "maxCells", "concurrency", "waitMs", "loadMs", "idleMs", "writeMs"])) {
        const value = bounds[key];
        const least = RECORDS_MIN[key];
        if (value !== undefined && (value < least || value > RECORDS_MAX[key])) {
            out.add(key);
            range(`rest.records.${key}: from ${least} to ${RECORDS_MAX[key]}`);
        }
    }
    const computeTime = options.compute?.timeMs;
    if (bounds.writeMs !== undefined && !out.has("writeMs") && (computeTime === undefined || computeTime >= 1) && bounds.writeMs > computeTimeOf(options)) {
        throw new ConfigError(`rest.records.writeMs: ${bounds.writeMs} is above compute.timeMs (${computeTimeOf(options)}), which cuts the answer first`);
    }
    const server = recordsBoundsOf(options).maxRows;
    for (const [id, source] of Object.entries(options.sources ?? {})) {
        const own = /** @type {any} */ (source).records?.maxRows;
        if (own === undefined) {
            continue;
        }
        if (own < 1) {
            range(`sources.${id}.records.maxRows: 1 or more`);
            continue;
        }
        if (!out.has("maxRows") && own > server) {
            throw new ConfigError(`sources.${id}.records.maxRows: ${own} is above the server's limit rest.records.maxRows (${server}); a source's limit can only be lower`);
        }
    }
}
