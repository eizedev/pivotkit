/*
 * Sharing a view, without a DOM: the link (pivotkit-core/link, loaded on first use, in the URL
 * fragment under "pivot" or "pivot-<storageKey>"), the view kept per tab (sessionStorage), a view
 * loaded from a view file or JSON (pivotkit-core's fromViewFile), what to ask before a view for other
 * data is applied, and what normalize() left out in plain words. Every view that comes in this way is
 * user input: it goes through normalize() against the data before the report shows it.
 */

import { VIEW_FILE_LIMITS, fromViewFile, linkFragment, normalize, outsideLimits, withLinkFragment } from "pivotkit-core";
import { fill } from "./labels.js";
import { lazy } from "./lazy.js";

/** pivotkit-core/link (fflate) with opening a link's view (link-open.js), loaded on first use. */
const link = lazy(() => import("./link-open.js"));

/** Loads the link module; a failed import is tried again on the next call (lazy.js). */
export const loadLink = link.load;

/** The link module once loaded, else null: a click can then encode without waiting (a browser may allow a copy only within the click). */
export const linkNow = link.now;

/**
 * The link text of a report's entry in a fragment ("#pivot=1.abc&pivot-sales=1.def"), or null:
 * pivotkit-core's linkFragment. `key` is the report's storageKey: its entry is "pivot-<key>", else
 * "pivot". The fragment is read as it is, so a hash route next to it does not matter.
 * @param {string} hash  location.hash, with or without "#"
 * @param {string | undefined} key
 */
export const readLinkParam = (hash, key) => linkFragment(hash, key);

/**
 * A URL with the report's link text in its fragment (pivotkit-core's withLinkFragment): only that
 * entry is added, replaced or removed (null), the rest of the fragment stays byte for byte.
 * @param {string} url
 * @param {string | undefined} key  the report's storageKey
 * @param {string | null} encoded
 */
export const withLinkParam = (url, key, encoded) => withLinkFragment(url, key, encoded);

/**
 * The address a shared link points to: the host's base URL as given, or for `true` the page's own
 * address without its query (it may hold tokens or ids the host did not mean to share) and with its
 * fragment (other entries, a hash route); null when links are off.
 * @param {unknown} shareLink  the prop: true, a URL, or anything else for off
 * @param {string | undefined} here  the page's address (location.href)
 * @returns {string | null}
 */
export function shareBase(shareLink, here) {
    if (shareLink === true) {
        if (!here) {
            return null;
        }
        try {
            const url = new URL(here);
            return `${url.origin}${url.pathname}${url.hash}`;
        } catch {
            return null;
        }
    }
    return typeof shareLink === "string" && shareLink.trim() ? shareLink.trim() : null;
}

/** The sessionStorage key of a report's view: one per storageKey. */
export const viewStorageName = (key) => `pivotkit:view:${key ?? ""}`;

/**
 * The stored view of a report (persistView="session"), read as the text of a view file and normalized
 * as every view from outside is (viewFromObject: too long a text is not parsed). Null when there is
 * none, storage is blocked, or the text is no view (changed by hand): the start view stays.
 * @param {string | undefined} key
 * @param {Pick<Storage, "getItem"> | null | undefined} storage
 * @param {import("pivotkit-core").Encoded} encoded
 * @param {{ limits?: object }} [options]
 * @returns {LoadedView["view"]}
 */
export function readStoredView(key, storage, encoded, options) {
    try {
        const text = storage?.getItem(viewStorageName(key));
        return text ? viewFromObject(text, encoded, options).view : null;
    } catch {
        // storage blocked, or a text that cannot be read as a view: the start view stays
        return null;
    }
}

/**
 * Stores a report's view; quietly nothing when the browser refuses (private mode, quota).
 * @param {string | undefined} key
 * @param {Pick<Storage, "setItem"> | null | undefined} storage
 * @param {object} view
 */
export function writeStoredView(key, storage, view) {
    if (!storage) {
        return;
    }
    try {
        storage.setItem(viewStorageName(key), JSON.stringify(view));
    } catch {
        // storage blocked or full: the view lasts until the tab is closed or reloaded
    }
}

/** The characters a view file or pasted JSON may have (pivotkit-core's VIEW_FILE_LIMITS.text). */
export const VIEW_TEXT_MAX = VIEW_FILE_LIMITS.text;

/**
 * Field names in the language's quotes (labels.quote), the first five, as the report's notes write them.
 * @param {string[]} names
 * @param {import("./labels.js").UiLabels} labels
 */
const quoteNames = (names, labels) => {
    const shown = names.slice(0, 5).map((n) => fill(labels.quote, { text: n.length > 60 ? `${n.slice(0, 59)}…` : n })).join(", ");
    return names.length > 5 ? `${shown} …` : shown;
};

/**
 * @typedef {object} LoadedView
 * @property {import("pivotkit-core").View | null} view  normalized against the data; null when nothing can be used
 * @property {import("pivotkit-core").Issue[]} issues  what normalize() left out
 * @property {string | null} failed  why nothing can be used: "empty", "tooLarge", "notJson", "notView", "newer"
 * @property {import("pivotkit-core").ViewFileRead | null} file  the view file as read (name, source, compatible)
 */

/** pivotkit-core's reasons, as the texts of labels.viewFailed name them. */
const FAILED = Object.freeze({ newerFormat: "newer", newerView: "newer" });

/**
 * A view from text someone pasted or a file they chose: a view file (pivotkit-core's fromViewFile), a
 * bare view or a template { name, view }, normalized against the data.
 * @param {string} text
 * @param {import("pivotkit-core").Encoded} encoded
 * @param {{ limits?: object, sourceId?: string }} [options]
 * @returns {LoadedView}
 */
export function viewFromText(text, encoded, options = {}) {
    return viewFromObject(text, encoded, options);
}

/**
 * A view from a parsed object (a link's) or a text, read as a view file and normalized against the
 * data; `file.compatible` says how it fits (the same source by `options.sourceId`, its fields there).
 * Every view that comes in this way (a link, a file, pasted JSON, the tab's stored view) comes from
 * outside the host's code: it is normalized with pivotkit-core's outsideLimits() over the host's
 * `options.limits` (at most 50 filters, or the host's lower value).
 * @param {unknown} input
 * @param {import("pivotkit-core").Encoded} encoded
 * @param {{ limits?: object, sourceId?: string }} [options]
 * @returns {LoadedView}
 */
export function viewFromObject(input, encoded, options = {}) {
    const file = fromViewFile(input, { data: encoded, sourceId: options.sourceId });
    if (file.failed || !file.view) {
        const failed = file.failed ?? "notView";
        return { view: null, issues: file.issues, failed: Object.hasOwn(FAILED, failed) ? FAILED[failed] : failed, file };
    }
    const { view, issues } = normalize(file.view, encoded, { limits: outsideLimits(options.limits) });
    if (issues.some((i) => i.path === "version")) {
        return { view: null, issues, failed: "newer", file };
    }
    return { view, issues, failed: null, file };
}

/**
 * What to ask before a view for other data is applied, or null when it fits: the lines that say why
 * (the source it was made for, the fields missing, the fields of another type) and, when the host
 * can switch to that source (`sources`), its entry. Names from the file are plain text.
 * @param {LoadedView} loaded
 * @param {import("./labels.js").UiLabels} labels
 * @param {Array<{ id: string, name?: string }>} [sources]  the sources the host can switch to
 * @returns {{ lines: string[], switchTo: { id: string, name: string } | null } | null}
 */
export function loadCheck(loaded, labels, sources = []) {
    const fit = loaded.file?.compatible;
    if (!loaded.view || !fit || fit.ok) {
        return null;
    }
    const lines = [];
    const fileSource = loaded.file?.source;
    const target = fit.source === "other" && fileSource?.id ? sources.find((s) => s && s.id === fileSource.id) : undefined;
    if (fit.source === "other") {
        const name = target?.name || fileSource?.name || fileSource?.id;
        lines.push(name ? fill(labels.loadCheckSource, { source: name }) : labels.loadCheckOtherSource);
    }
    if (fit.missing.length) {
        lines.push(fill(labels.loadCheckMissing, { fields: quoteNames(fit.missing, labels) }));
    }
    if (fit.changed.length) {
        lines.push(fill(labels.loadCheckChanged, { fields: quoteNames(fit.changed.map((c) => c.name), labels) }));
    }
    return { lines, switchTo: target ? { id: target.id, name: target.name || target.id } : null };
}

/** The query parameter of a live link's access level (pivotkit-server's link-access.js). */
export const ACCESS_PARAM = "pk-access";

/**
 * The parameters as people read them: "Customer number: 4711, year: 2026". A parameter's name is the
 * server's title for it (paramTitles), a text of one line, else the name itself.
 * @param {Array<[string, string]>} entries
 * @param {unknown} [titles]
 */
export const paramsText = (entries, titles) =>
    entries
        .filter(([name]) => name !== ACCESS_PARAM)
        .map(([name, value]) => `${titleOf(titles, name)}: ${value}`)
        .join(", ");

/**
 * A parameter's title as the page shows it: one line without characters that turn the text's
 * direction, at most 80 characters (pivotkit-server's TITLE_MAX); else the name.
 * @param {unknown} titles
 * @param {string} name
 */
function titleOf(titles, name) {
    const title = titles && typeof titles === "object" && Object.hasOwn(titles, name) ? /** @type {any} */ (titles)[name] : null;
    const text = typeof title === "string" ? Array.from(title.replace(/[\p{Cc}\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, "").replace(/\s+/g, " ").trim()).slice(0, 80).join("") : "";
    return text || name;
}

/**
 * A URL with these query entries set (each replaces one of its name), the rest of it as it is.
 * @param {string} url
 * @param {Array<[string, string]>} entries
 */
export function withQuery(url, entries) {
    if (!entries.length) {
        return url;
    }
    try {
        const u = new URL(url);
        for (const [name, value] of entries) {
            u.searchParams.set(name, value);
        }
        return u.toString();
    } catch {
        return url;
    }
}
