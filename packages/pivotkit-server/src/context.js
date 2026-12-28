/*
 * The server's context: what every request of every front end shares (the options, the source
 * registry, the compute pool with its caches, the output directory, the log, the authentication).
 * Build it once; the MCP server (pivotkit-mcp) and the REST service (pivotkit-server/rest) both take
 * it.
 *
 *   const context = await createContext(options);
 *   const rest = await createRestHandler(context);   // pivotkit-server/rest
 */

import { brandingOf } from "./branding.js";
import { colorWarnings } from "./brand-colors.js";
import { createRequire } from "node:module";
import { ConfigError, validateOptions } from "./config.js";
import { COMPUTE_HOOKS, createComputer } from "./compute.js";
import { createLog } from "./log.js";
import { FILE_PREFIX, createRegistry } from "./registry.js";
import { checkTemplates } from "./print-template.js";
import { checkViews } from "./views.js";
import { callerOf, createAuthCore, identityKey } from "./auth.js";
import { createBrowserTokens } from "./browser-tokens.js";
import { offersOf } from "./sources/input.js";
import { httpSettingsOf } from "./options/http.js";
import { sourceCacheOf } from "./options/code.js";
import { loadRunner } from "./sources/run.js";
import { warnUnreadableSecrets } from "./sources/auth.js";
import { prune } from "./output.js";
import { outputOf, writable } from "./output-dir.js";
import { noteAutoValues, noteMissedRules } from "./data-notes.js";
import { resolvePolicy, withStats } from "./policy.js";

/** The caller the start reads a source as: every scope, no profile. */
const START_CALLER = Object.freeze({ scopes: null, client: "start", profile: null });

/** Why the server cannot take work yet, by /readyz check: fixed texts, never an address. */
const NOT_READY = Object.freeze({ auth: "the OAuth issuer's metadata is not loaded", workers: "no compute worker is running", output: "the output directory is not writable" });

/**
 * /readyz's answer: ok when every check passed, else why not in fixed words without an address (the
 * log has the details); `waiting` names the options of the OAuth issuers not loaded yet, whose
 * tokens get 503.
 * @param {Record<keyof typeof NOT_READY, boolean>} checks
 * @param {string[]} waiting
 */
function readyAnswer(checks, waiting) {
    const ok = Object.values(checks).every(Boolean);
    const reason = Object.entries(checks)
        .filter(([, passed]) => !passed)
        .map(([name]) => NOT_READY[/** @type {keyof typeof NOT_READY} */ (name)])
        .join("; ");
    return { ok, checks, ...(ok ? {} : { reason: `${reason}; see the log` }), ...(waiting.length ? { waiting } : {}) };
}

export { callerOf, identityKey };

/** The variable of the one static token when auth.tokens is empty. */
export const TOKEN_ENV = "PIVOTKIT_TOKEN";

/** pivotkit-mcp's variable of its one static token, defined here so `token show` knows it too. */
export const MCP_TOKEN_ENV = "PIVOTKIT_MCP_TOKEN";

/** The package's version. */
export const VERSION = createRequire(import.meta.url)("../package.json").version;

/**
 * @typedef {object} ContextRuntime
 * @property {boolean} [showPaths]  tell the caller a written file's full path (a local stdio server)
 * @property {{ write(text: string): unknown }} [stderr]  where the log goes (default process.stderr)
 * @property {string} [tokenEnv]  the variable of the one static token when auth.tokens is empty (default PIVOTKIT_TOKEN; pivotkit-mcp: PIVOTKIT_MCP_TOKEN)
 * @property {{ name: string, version: string }} [service]  the program every log line names (default pivotkit-server and its version)
 * @property {Record<string, string | undefined>} [env]  the environment the log reads NO_COLOR from and a backend's sign-in its { env } secrets (default process.env)
 */

/**
 * @typedef {object} ServerContext
 * @property {import("./config.js").ServerOptions} options
 * @property {any} registry  the sources (registry.js)
 * @property {any} computer  the compute pool (compute.js)
 * @property {{ dir: string, baseUrl: string | null, maxFiles: number, maxMb: number, maxAgeDays: number, draftMaxAgeDays: number, cleanUp: boolean, unknownFiles: boolean, showPath: boolean } | null} output  cleanUp: the oldest reports may be deleted to make room (not where the operator's own files lie, or may lie: unknownFiles)
 * @property {import("./log.js").Log} log
 * @property {import("./sources/input.js").Offers} offers  the extra inputs each surface offers (fixed at start)
 * @property {import("./branding.js").Branding} branding  the operator's name, documentation links, icon and page (fixed at start)
 * @property {string} authMode
 * @property {string} version
 * @property {Record<string, string | undefined>} env  where a backend's sign-in reads its { env } secrets (runtime.env, default process.env)
 * @property {(how: { env?: Record<string, string | undefined>, loopback: boolean }) => Promise<any>} auth
 * @property {ReturnType<typeof createBrowserTokens>} browserTokens  the browser tokens and the key of the link access levels (browser-tokens.js), one per context: REST makes the tokens, and create_link over REST and MCP signs the levels with the same key
 * @property {() => Promise<{ ok: boolean, checks: Record<string, boolean> }>} ready
 * @property {() => Promise<void>} countAutoValues  after start: read each file source the automatic rule applies to and log its "values" fields
 * @property {() => Promise<void>} close
 */

/**
 * A source's print templates and named views, checked at start: what the parser refuses stops the
 * start; a file that is not there yet is a warning.
 * @param {any} options
 * @param {any} log
 */
async function refuseTemplatesAndViews(options, log) {
    // a source's print template the parser refuses: refused now, not first on an html report; one
    // that is not there yet (a deploy that copies it later) is a warning, as a missing source file
    for (const { key, reports, missing, problem } of await checkTemplates(options)) {
        if (problem) {
            throw new ConfigError(`${key}: ${problem}`);
        }
        if (missing) {
            log.warn(`${key}: ${missing}; ${reports} fail until it can be read`);
        }
    }
    // a source's named views that are no view: refused now, not first when a caller asks for one; a
    // file or folder that is not there yet is a warning, as a missing template
    for (const { id, problems } of await checkViews(options)) {
        for (const { key, text, missing, skipped } of problems) {
            if (!missing && !skipped) {
                throw new ConfigError(`sources.${id}.${key}: ${text}`);
            }
            log.warn(`sources.${id}.${key}: ${text}; ${skipped ? "the file is skipped" : "those views are left out; check-config says more"}`);
        }
    }
}

/** Says in the log that the read of a source's file does not end, and that it has: each once (worker-end.js). */
const heldReadLog = (log, registry) => (spec, held) => {
    const source = registry.logName(spec.id);
    const file = source === FILE_PREFIX ? "a file by path" : `the file of the source ${source}`;
    if (held) {
        log.warn(`${file} was not read in time and its read still hangs: it is not available until that ends`, { source });
    } else {
        log.info(`the read of ${file} has ended: it is available if it can be read`, { source });
    }
};

/**
 * Builds the shared context.
 * @param {import("./config.js").ServerOptions} options
 * @param {ContextRuntime} [runtime]
 * @returns {Promise<ServerContext>}
 */
export async function createContext(options, runtime = {}) {
    validateOptions(options);
    const service = runtime.service ?? { name: "pivotkit-server", version: VERSION };
    const env = runtime.env ?? process.env;
    const log = createLog(options.log ?? "info", runtime.stderr ?? process.stderr, { service: service.name, version: service.version, env });
    // the icon is read now: a file that is missing or no PNG stops the start, as check-config says
    const branding = await brandingOf(options);
    // colours that are hard to read: said once, as check-config says it; the server starts with them
    for (const text of colorWarnings(branding.colors)) {
        log.warn(text);
    }
    const registry = await createRegistry(options, { log }).catch((e) => {
        throw e?.code === "ALLOW_DIR_NOT_FOUND" || e?.code === "ALLOW_DIR_NOT_DIRECTORY" ? new ConfigError(`files.allowDirs: ${e.message.replace(/^--allow-dir /, "")}`) : e;
    });
    await refuseTemplatesAndViews(options, log);
    // a backend's sign-in whose secret cannot be read: said at start, not first to a caller
    await warnUnreadableSecrets(options, log, (source) => httpSettingsOf(source).auth, env);
    const output = options.output?.dir ? await outputOf(options, { registry, log, showPaths: runtime.showPaths ?? false }) : null;
    // the tests' look into the workers, by a key only code that imports compute.js can give (never a setting)
    const computer = createComputer(options.compute, { onHeld: heldReadLog(log, registry), ...(runtime[COMPUTE_HOOKS] === true ? { hooks: true } : {}) });
    /** Gives back this context's sourceCache.maxMb (set once the context is made, below). */
    let releaseCache = () => undefined;
    /** @type {Promise<any> | null} */
    let auth = null;
    /** @type {any} */
    let pruning = null;
    /** @type {any} the one-worker pool of countAutoValues while it runs */
    let counting = null;
    const context = {
        options,
        registry,
        computer,
        output,
        log,
        offers: offersOf(options),
        branding,
        authMode: options.auth?.mode ?? "none",
        version: VERSION,
        env,
        browserTokens: createBrowserTokens(options, { env }),

        /**
         * The authentication every HTTP front end of this context shares, built on first use.
         * @param {{ env?: Record<string, string | undefined>, loopback: boolean }} how
         */
        auth(how) {
            auth ??= createAuthCore(options, { env: how.env ?? process.env, log, loopback: how.loopback, tokenEnv: runtime.tokenEnv ?? TOKEN_ENV }).catch((e) => {
                auth = null;
                throw e;
            });
            return auth;
        },

        /**
         * Whether the server can take work: an issuer loaded (OAuth), workers up, output writable.
         * `waiting` names the issuers not loaded yet: their tokens get 503, the others' pass.
         */
        async ready() {
            const core = auth ? await auth.catch(() => null) : null;
            // by the option that names each, never its address (the log has that)
            const waiting = (core?.waiting?.() ?? []).map((/** @type {{ key: string }} */ e) => e.key);
            const checks = {
                auth: core ? core.ready() : !auth,
                workers: computer.size() > 0,
                output: output ? await writable(output.dir) : true
            };
            return readyAnswer(checks, waiting);
        },

        /**
         * Reads each file source the automatic "values" rule applies to (no default written,
         * policy.autoValues on) in a worker pool of its own, so the requests' workers and their time
         * limits are not touched, and logs how many fields it puts at "values" and how to turn it off.
         * A source that cannot be read is skipped: its calls say why. Never rejects.
         */
        async countAutoValues() {
            // file sources the rule applies to, decided from the options before anything is resolved
            const wanted = Object.entries(options.sources ?? {}).filter(([, s]) => s.file && resolvePolicy(options.policy, s.policy).auto);
            const ids = [];
            for (const [id] of wanted) {
                const resolved = await registry.resolve(id, START_CALLER).catch(() => null);
                if (resolved) {
                    ids.push(resolved);
                }
            }
            if (!ids.length) {
                return;
            }
            let fields = 0;
            try {
                counting = createComputer({ ...options.compute, workers: 1 });
                for (const resolved of ids) {
                    const ran = await counting.run("describe_source", { source: resolved.spec.id, items: 0 }, { spec: resolved.spec }).catch(() => null);
                    if (ran?.stats) {
                        // kept, so a later change of the data is logged
                        fields += noteAutoValues(context, resolved.spec, withStats(resolved.policy, ran.stats));
                        noteMissedRules(context, resolved, START_CALLER, ran.missed);
                    }
                }
                log.info(`the automatic rule puts ${fields} field${fields === 1 ? "" : "s"} of ${ids.length} source${ids.length === 1 ? "" : "s"} at values (their distinct values are listed); policy.autoValues false turns it off, check-config lists the fields`, { fields, sources: ids.length });
            } catch {
                // the count is a note for the operator, never a reason to stop
            } finally {
                await counting?.close();
                counting = null;
            }
        },

        async close() {
            await counting?.close();
            if (pruning) {
                clearInterval(pruning);
            }
            if (auth) {
                (await auth.catch(() => null))?.close();
            }
            await computer.close();
            releaseCache();
            releaseCache = () => undefined;
        }
    };
    if (output?.maxAgeDays || output?.draftMaxAgeDays) {
        // old reports and drafts go at start and every hour, also while nobody renders
        await prune(context);
        pruning = setInterval(() => prune(context).catch(() => undefined), 3_600_000);
        pruning.unref();
    }
    // one load cache per process: the largest sourceCache.maxMb of the open contexts sizes it
    releaseCache = loadRunner.claimCacheBytes(sourceCacheOf(options).bytes);
    return context;
}
