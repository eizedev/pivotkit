/*
 * check-config on files.allowDirs beside the configured sources. A problem for a source whose file
 * cannot be looked up: no file is read by path then (sources/source-files.js). A warning for a source
 * whose file lies in a folder that is less strict than the source: a "file:" path to the source's own
 * file is the source (sources/file.js), but every other version of it in the folder (an older export,
 * a copy, the file a link pointed at before) is a file under files.scopes and files.policy.
 *
 *   WARNING (Files by path): sources.pay.file: lies in a folder of files.allowDirs, which is less strict
 *     than the source (files.scopes does not ask for payroll): ...
 *
 * "Less strict" is read from the configuration alone, not from today's data: a scope of the source
 * that files.scopes lacks, or, for callers without a profile and under each profile, a setting of
 * files.policy that shows more than the source's (COMPARED). A difference that needs a column the data
 * does not have now counts: another version of the file may have it.
 */

import { realpath } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { isInside } from "pivotkit-node/files";
import { pathOf } from "../config.js";
import { plannedPath } from "../context.js";
import { configuredLevel, mayList, resolvePolicy, stricter } from "../policy.js";
import { nameText, problem, warning } from "./format.js";

/**
 * Whether a source's file lies in an allowed folder: by its path as configured, by that path with its
 * folder's links resolved (a link in the folder to a file elsewhere) and by the file's real path (a
 * link elsewhere to a file in the folder). A file that is not there yet counts by its folder.
 * @param {import("../config.js").ServerOptions} options
 * @param {string} file  sources.<id>.file
 * @param {string[]} allow  the allowed folders' real paths
 */
async function inAllowedFolder(options, file, allow) {
    const path = pathOf(options, file);
    const places = [path, join(await plannedPath(dirname(path)), basename(path)), await realpath(path).catch(() => null)];
    const folders = [...allow, ...(options.files?.allowDirs ?? []).map((d) => pathOf(options, d))];
    return places.some((place) => place !== null && folders.some((folder) => isInside(place, folder)));
}

/** Whether a level is more open than another. */
const opener = (there, here) => there !== here && stricter(there, here) === here;

/** A setting that is on or off, in words. */
const given = (key, what) => (source, folder) => (folder[key] && !source[key] ? `gives ${what}, the source does not` : null);

/** One limit of what an answer may hold itself; `inline: false` is none of it. */
const inlineLimit = (key) => (source, folder) => {
    const [there, here] = [folder, source].map((p) => (p.inline ? p.inline[key] : 0));
    return there > here ? `gives results of up to ${there} ${key} in the answer, the source ${here || "none"}` : null;
};

/**
 * How each setting of a policy is compared: what the folder's shows and the source's keeps back, in
 * words, or null. A limit of its own has its own entry. A setting is here or in NOT_COMPARED (a test
 * compares both with the options).
 * @type {Readonly<Record<string, (source: import("../policy.js").Policy, folder: import("../policy.js").Policy) => string | null>>}
 */
export const COMPARED = Object.freeze({
    default: (source, folder) => (opener(folder.default, source.default) ? `gives a field without a rule ${folder.default}, the source ${source.default}` : null),
    fields(source, folder) {
        const levels = [...new Set([...source.fields.keys(), ...folder.fields.keys()])].map((key) => ({ key, there: configuredLevel(folder, key), here: configuredLevel(source, key) }));
        const more = levels.find(({ there, here }) => opener(there, here));
        return more ? `gives ${nameText(more.key)} ${more.there}, the source ${more.here}` : null;
    },
    rows: given("rows", "the row count"),
    counts: given("counts", "distinct counts"),
    results: given("results", "downloads of whole results"),
    // the two lists: of a field at values, and of one at show
    valuesMax: (source, folder) => (mayList(folder) && folder.valuesMax > source.valuesMax ? `lists up to ${folder.valuesMax} values, the source ${source.valuesMax}` : null),
    items: (source, folder) => ([folder.default, ...folder.fields.values()].includes("show") && folder.items > source.items ? `lists up to ${folder.items} values of a field at show, the source ${source.items}` : null),
    "inline.cells": inlineLimit("cells"),
    "inline.bytes": inlineLimit("bytes")
});

/** The settings that cannot make a folder less strict than a source, with the reason. */
export const NOT_COMPARED = Object.freeze({
    autoValues: "the automatic rule never holds for a file: path",
    profiles: "each profile is laid over both policies, and those are compared",
    data: "it is about data the caller sends",
    records: "it names sources; a file: path has no rows route"
});

/** Why the allowed folders are less strict than a source, in words, or null. */
function lessStrict(options, source) {
    const missing = (source.scopes ?? []).filter((s) => !(options.files?.scopes ?? []).includes(s));
    if (missing.length) {
        return `files.scopes does not ask for ${missing.join(" ")}`;
    }
    for (const [name, profile] of [[null, undefined], ...Object.entries(options.policy?.profiles ?? {})]) {
        const own = resolvePolicy(options.policy, source.policy, profile);
        const folder = resolvePolicy(options.policy, options.files?.policy, profile, { file: true });
        const shown = Object.values(COMPARED).map((compare) => compare(own, folder)).find(Boolean);
        if (shown) {
            return `files.policy ${shown}${name === null ? "" : ` (under the profile ${name})`}`;
        }
    }
    return null;
}

/**
 * The problems and the warnings, at most one of each per source.
 * @param {import("../config.js").ServerOptions} options
 * @param {string[]} allow  the allowed folders' real paths (registry.allow)
 * @param {Array<{ id: string, cause?: string }>} checked  registry.check's sources
 * @returns {Promise<import("./format.js").Item[]>}
 */
export async function allowedFolderItems(options, allow, checked) {
    const unavailable = new Map(checked.flatMap(({ id, cause }) => (cause ? [[id, cause]] : [])));
    const items = [...unavailable].map(([id, cause]) => problem(`sources.${id}.file: cannot be looked up (${cause}), so any file could be this source's`, { effect: "the server starts; no file is read or listed by path until it can" }));
    for (const [id, source] of Object.entries(options.sources ?? {})) {
        // its place on a drive that does not answer cannot be asked for either
        const why = source.file && unavailable.get(id) !== "TIMEOUT" ? lessStrict(options, source) : null;
        if (why && (await inAllowedFolder(options, /** @type {string} */ (source.file), allow))) {
            items.push(warning(`sources.${id}.file: lies in a folder of files.allowDirs, which is less strict than the source (${why}): callers can read an older version or a copy of the file there without the source's rules; keep the source's files outside files.allowDirs, or make files.scopes and files.policy as strict as the source's`));
        }
    }
    return items;
}
