/*
 * What the server's log says when a read of a source's data changes what the policy covers: the
 * fields of the automatic "values" rule (noteAutoValues), and rules that match no column
 * (noteMissedRules). Each is a line for the operator, once per change; no answer to a caller says it,
 * and no line holds a name or a value from the data.
 */

import { fieldKey, levelInfo, resolvePolicy, stricter } from "./policy.js";

/** Something kept per context, made on first use: two servers of one process never share it. */
const perContext = (make) => {
    const kept = new WeakMap();
    return (context) => {
        if (!kept.has(context)) {
            kept.set(context, make());
        }
        return kept.get(context);
    };
};

/** The fields the automatic rule gives "values" under a policy with statistics, sorted. */
const autoValuesFields = (policy) => (policy.auto && policy.stats ? Object.keys(policy.stats.fields).filter((key) => levelInfo(policy, key).auto).sort() : []);

/** The automatic "values" fields last seen per source: a change after a reload is logged. */
const autoSeenOf = perContext(() => new Map());

/**
 * Keeps a source's automatic "values" fields and logs a warning when a read of the data changes them
 * (a new file, a new version of a code source); the first time they are known it only keeps them
 * (the start log counts them). Counts only: no field name, no value (check-config names the fields).
 * @param {any} context
 * @param {{ id: string, kind: string }} spec
 * @param {import("./policy.js").Policy} policy  with statistics
 * @returns {number}  how many fields the rule gives "values"
 */
export function noteAutoValues(context, spec, policy) {
    if (spec.kind !== "source" || !policy.auto || !policy.stats) {
        return 0;
    }
    const seen = autoSeenOf(context);
    const now = autoValuesFields(policy);
    const before = seen.get(spec.id);
    seen.set(spec.id, now);
    if (before !== undefined && before.join("\n") !== now.join("\n")) {
        context.log.warn(`the source ${spec.id}: the data changed which fields the automatic rule puts at values (check-config names them)`, { source: spec.id, added: now.filter((f) => !before.includes(f)).length, removed: before.filter((f) => !now.includes(f)).length });
    }
    return now.length;
}

/** The most "file:" paths whose rules are remembered, the oldest going first: a caller names them. */
const FILES_SEEN = 1000;

/** Per context: whether each rule matched a column, by the rule's path and then by the source's id; the same for "file:" paths. */
const rulesSeenOf = perContext(() => ({ sources: new Map(), files: new Map() }));

/**
 * The rule that gives a field its level, as the configuration spells it: a profile's before the
 * source's before the server's, except that a profile never lifts a field the others hide.
 * `shared`: the rule holds for more than this source.
 * @param {any} context
 * @param {any} resolved  registry.resolve's
 * @param {import("./registry.js").Caller} caller
 * @param {string} key  the field's key
 * @returns {{ path: string, shared: boolean } | null}
 */
function ruleOf({ options }, { spec }, caller, key) {
    const file = spec.kind === "file";
    const own = file ? options.files?.policy : options.sources?.[spec.id]?.policy;
    const profiles = options.policy?.profiles ?? {};
    const profile = caller.profile && Object.hasOwn(profiles, caller.profile) ? profiles[caller.profile] : undefined;
    const parts = [
        ...(resolvePolicy(options.policy, own).fields.get(key) === "hide" ? [] : [{ at: `policy.profiles.${caller.profile}`, policy: profile, shared: true }]),
        { at: file ? "files.policy" : `sources.${spec.id}.policy`, policy: own, shared: file },
        { at: "policy", policy: options.policy, shared: true }
    ];
    for (const { at, policy, shared } of parts) {
        // of two spellings of one name the stricter rule holds
        const names = Object.keys(policy?.fields ?? {}).filter((name) => fieldKey(name) === key);
        if (names.length) {
            const name = names.reduce((a, b) => (stricter(policy.fields[a], policy.fields[b]) === policy.fields[a] ? a : b));
            return { path: `${at}.fields.${name}`, shared };
        }
    }
    return null;
}

/**
 * Logs a warning when loaded data has no column for a rule that keeps a field back: the column may
 * have another name now, and then has the default level. A rule counts when it is stricter than what
 * a column without a rule gets, so not where the default is "hide".
 *
 * - A source's own rule: when it matches no column, and again after it matched in between.
 * - A rule for several sources (the server's, a profile's, files.policy): a source without the column
 *   is normal, so only when it matched in this source before, or once no configured source has it.
 * - Data that differs by caller or parameter (`resolved.varies`): once per rule until a restart, or
 *   every other call could log.
 *
 * @param {any} context
 * @param {any} resolved  registry.resolve's
 * @param {import("./registry.js").Caller} caller
 * @param {string[] | null | undefined} missed  data.js missedOf's: null where the data cannot tell
 */
export function noteMissedRules(context, resolved, caller, missed) {
    const { spec, policy } = resolved;
    if (!missed || spec.kind === "inline") {
        return;
    }
    const file = spec.kind === "file";
    const seen = rulesSeenOf(context)[file ? "files" : "sources"];
    const place = file ? spec.path : spec.id;
    const open = policy.auto ? "values" : policy.default;
    for (const [key, level] of policy.fields) {
        const rule = level !== open && stricter(level, open) === level ? ruleOf(context, resolved, caller, key) : null;
        if (!rule) {
            continue;
        }
        const matchedIn = seen.get(rule.path) ?? new Map();
        seen.set(rule.path, matchedIn);
        const before = matchedIn.get(place);
        const matched = !missed.includes(key);
        if (before === matched || (before === false && resolved.varies)) {
            continue;
        }
        matchedIn.set(place, matched);
        if (file && matchedIn.size > FILES_SEEN) {
            matchedIn.delete(matchedIn.keys().next().value);
        }
        const nowhere = !file && context.registry.ids().every((id) => matchedIn.get(id) === false);
        if (!matched && (!rule.shared || before === true || nowhere)) {
            const where = rule.shared && before === undefined ? "any source" : "the source";
            context.log.warn(`a policy rule (${level}) matches no column of ${where}; if the column was renamed, it now has the default level, ${policy.default}`, { source: context.registry.logName(spec.id), rule: rule.path });
        }
    }
}
