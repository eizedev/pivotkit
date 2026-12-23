/*
 * The kinds of source and the dispatch to each: `file` (sources/file.js: a configured file and
 * "file:" paths, read in a worker), `code` (sources/code.js: a library host's load()), `http`
 * (sources/http.js) and data sent in the request under the reserved id "inline:" (sources/inline.js,
 * the kind "inline"). The registry resolves a source id to its kind; runResolved runs an operation
 * over it.
 */

import { OperationError } from "pivotkit-report/operations";
import { codeKind } from "./code.js";
import { fileKind } from "./file.js";
import { httpKind } from "./http.js";
import { inlineKind } from "./inline.js";
import { withoutExtras } from "./input.js";
import { takesParams } from "./params.js";
import { noteMissedRules } from "../data-notes.js";
import { exceededOf, withoutResultSize } from "../result-limits.js";

export { FILE_PREFIX } from "./file.js";
export { INLINE_ID } from "./inline.js";

/** The kinds of source by name: those of a configured source, and data sent in the request. */
export const KINDS = Object.freeze({ file: fileKind, code: codeKind, http: httpKind, inline: inlineKind });

/**
 * The kind of a configured source.
 * @param {{ file?: string, load?: Function, http?: unknown }} source
 * @returns {"file" | "code" | "http"}
 */
export const kindOf = (source) => (source.http ? "http" : source.load ? "code" : "file");

/**
 * Runs an operation over a resolved source (registry.resolve's) with its kind: the input without
 * the extra inputs (params), which the source already took. A limit's numbers that the caller's
 * policy keeps back (result-limits.js) go to the log instead of into the error.
 * @param {any} context  createContext's
 * @param {string} op
 * @param {Record<string, any>} input
 * @param {any} resolved
 * @param {import("../registry.js").Caller} caller
 * @param {{ signal?: AbortSignal, wait?: { ms: number, setting: string } }} [how]  signal: the caller's request; a load stops waiting for it when it fires. wait: the most the caller waits for a code or HTTP source's load (run.js runLoad)
 * @returns {Promise<{ outcome: import("pivotkit-report/operations").OperationOutcome, hidden: number, stats: import("../stats.js").SourceStats | null, asOf?: string | null, stale?: { since: string } | null, suppliedAsOf?: string | null }>}
 */
export async function runResolved(context, op, input, resolved, caller, how = {}) {
    if (op === "draft_schedule" && resolved.personBound) {
        // a schedule runs later without anyone signed in: no person's token, no person's claims
        throw new OperationError("NOT_SCHEDULABLE", `a schedule runs without a signed-in person, and the source ${resolved.spec.id} loads its data for the person who asks; render the report now instead`);
    }
    // the print template only where it is used: an html render (registry.js templateOf)
    const template = resolved.template && op === "render_view" && input.format === "html" ? await resolved.template() : undefined;
    const base = { link: resolved.link, template, locale: context.options.locale, timeZone: context.options.timeZone };
    // a worker that read the columns says it with its answer, a load in this thread when it is new
    const noteMissed = (/** @type {string[] | null} */ missed) => noteMissedRules(context, resolved, caller, missed);
    // the signal stays in this thread: base and the spec are posted to a worker
    try {
        const { missed, ...ran } = await KINDS[/** @type {keyof typeof KINDS} */ (resolved.sourceKind)].run(context.computer, op, withoutExtras(input), resolved, base, caller, context.log, { signal: how.signal, env: context.env, wait: how.wait, noteMissed });
        noteMissed(missed);
        return ran;
    } catch (e) {
        const answer = withoutResultSize(e, resolved.policy, { fixedLoad: !takesParams(resolved.source) });
        if (answer !== e) {
            const { limit, value, max } = /** @type {import("../result-limits.js").Exceeded} */ (exceededOf(e));
            context.log.info("a call ran into a limit; its answer keeps the numbers back", { source: context.registry.logName(resolved.spec.id), exceeded: limit, value, max });
        }
        throw answer;
    }
}
