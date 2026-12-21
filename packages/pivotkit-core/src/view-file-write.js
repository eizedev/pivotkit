/*
 * Writing a view file (view-file.js has the format and reading it): the file of a view, its text and
 * its file name. A file of its own, so a report's first load, which only
 * reads links and files, does without it (pivotkit-element's build).
 */

import { LIMITS } from "./limits.js";
import { expect } from "./errors.js";
import { isPlainObject } from "./util.js";
import { VIEW_FILE_FORMAT, VIEW_FILE_LIMITS, VIEW_FILE_SCHEMA, VIEW_FILE_VERSION, fieldsOf, newerChartKeys, paramsOf, textOrEmpty, viewFileFields } from "./view-file.js";

/**
 * The address of the view file's schema in another folder than pivotkit's site, for `schemaUrl` below:
 * the folder with the name of the current version's file. Null for what is no such folder: not
 * http(s), with a user name, a query or a fragment, with a character the URL parser would drop or
 * rewrite (a space, a control character, a quote, an angle bracket, a backslash), or the address of a .json file itself.
 * @param {string} folder  with or without its slash
 * @returns {string | null}
 */
export function viewFileSchemaAt(folder) {
    const url = URL.canParse(folder) ? new URL(folder) : null;
    if (!url || !/^https?:$/.test(url.protocol) || url.username || url.password || /[?#\s\p{Cc}"'<>\\]/u.test(folder) || /\.json\/*$/i.test(url.pathname)) {
        return null;
    }
    return `${url.href.replace(/\/*$/, "")}/${VIEW_FILE_SCHEMA.split("/").at(-1)}`;
}

/**
 * A view as a view file (an object; viewFileText() writes it). Keys in their canonical order:
 * $schema (unless `meta.schemaUrl` is null), format, formatVersion, name, description (only when not empty), createdAt (only when
 * given), generator (when given), source, extensions, view. `options.link` gives the profile a link
 * carries: format, formatVersion, source.id and source.params, name (when not empty) and view; nothing
 * that grows with the data (fields) or changes on every export (createdAt). source.params are written
 * with a source id only, as text, within LIMITS.srcParams and srcParamLength (the rest left out).
 * @param {object} view  the view (normalized: it is written as it is)
 * @param {import("./view-file.js").ViewFileMeta} [meta]
 * @param {{ link?: boolean }} [options]
 * @returns {Record<string, unknown>}
 */
export function toViewFile(view, meta = {}, options = {}) {
    expect(isPlainObject(view), "toViewFile(view): view must be an object");
    view = newerChartKeys(view, false);
    const name = textOrEmpty(meta.name, VIEW_FILE_LIMITS.name);
    const sourceId = textOrEmpty(meta.source?.id, VIEW_FILE_LIMITS.name);
    const params = sourceId ? paramsOf(meta.source?.params, LIMITS, () => {}) : null;
    const withParams = params && Object.keys(params).length ? { params } : {};
    if (options.link) {
        return {
            format: VIEW_FILE_FORMAT,
            formatVersion: VIEW_FILE_VERSION,
            ...(sourceId ? { source: { id: sourceId, ...withParams } } : {}),
            ...(name ? { name } : {}),
            view
        };
    }
    const description = textOrEmpty(meta.description, VIEW_FILE_LIMITS.description);
    const when = meta.createdAt instanceof Date ? meta.createdAt : typeof meta.createdAt === "string" && meta.createdAt ? new Date(meta.createdAt) : null;
    const created = when && !Number.isNaN(when.getTime()) ? when.toISOString() : null;
    const generator = meta.generator && typeof meta.generator.name === "string" ? { name: textOrEmpty(meta.generator.name, VIEW_FILE_LIMITS.name), version: textOrEmpty(meta.generator.version, VIEW_FILE_LIMITS.name) } : null;
    const sourceName = textOrEmpty(meta.source?.name, VIEW_FILE_LIMITS.name);
    const schema = meta.schemaUrl === undefined ? VIEW_FILE_SCHEMA : typeof meta.schemaUrl === "string" ? meta.schemaUrl.trim() : "";
    const known = fieldsOf(meta.data);
    const fields = meta.data
        ? viewFileFields(view)
              .map((f) => known.get(f.toLowerCase()))
              .filter(Boolean)
              .map((f) => ({ name: f.name, type: typeof f.type === "string" ? f.type : "string" }))
        : null;
    return {
        ...(schema ? { $schema: schema } : {}),
        format: VIEW_FILE_FORMAT,
        formatVersion: VIEW_FILE_VERSION,
        name,
        ...(description ? { description } : {}),
        ...(created ? { createdAt: created } : {}),
        ...(generator ? { generator } : {}),
        ...(sourceId || sourceName || fields ? { source: { ...(sourceId ? { id: sourceId } : {}), ...(sourceName ? { name: sourceName } : {}), ...(fields ? { fields } : {}), ...withParams } } : {}),
        extensions: {},
        view
    };
}

/**
 * The text of a view file: JSON with a 2-space indent and a trailing newline, in the key order
 * toViewFile() gives (so two exports of the same view without createdAt are the same bytes).
 * @param {Record<string, unknown>} file
 */
export function viewFileText(file) {
    return `${JSON.stringify(file, null, 2)}\n`;
}

/**
 * A loaded file's name without its extension, for the names of files made from it: "quarter.csv"
 * gives "quarter", "報告.csv" gives "報告". A rule of thumb: a dot and 1 to 8 Latin letters or digits
 * at the end count as the extension (".ndjson", ".geojson"), so "Q1 v2.5 report" stays as it is but
 * "Q1.2024" gives "Q1". "" when nothing is left (".csv"). Only for a file's name: a view's or a
 * source's own name ("orders.v2") is not a file name. A caller that makes a slug of the stem checks
 * it with sluggable().
 * @param {unknown} name
 */
export function withoutExtension(name) {
    return typeof name === "string" ? name.replace(/\.[a-z0-9]{1,8}$/i, "") : "";
}

/** A name as a slug: Latin letters and digits in lower case, accents off, "-" between, at most 80 characters. */
const slugOf = (name) =>
    (typeof name === "string" ? name : "")
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 80)
        .replace(/-+$/, "");

/**
 * Whether a slug of the name keeps a letter A to Z or a digit once accents are removed: false for
 * "報告" or "…", whose slugs would all be the same empty one, so the caller takes a name of its own.
 * @param {unknown} name
 */
export const sluggable = (name) => slugOf(name) !== "";

/**
 * The suggested file name of a view file: "<slug>.pivotkit.json" ("Revenue by region" ->
 * "revenue-by-region.pivotkit.json"), "view.pivotkit.json" when no letter or digit is left.
 * @param {unknown} name
 */
export function viewFileName(name) {
    return `${slugOf(name) || "view"}.pivotkit.json`;
}
