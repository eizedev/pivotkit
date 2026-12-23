/*
 * The attributes of <pivot-report> and how each maps to a property and a prop of <PivotReport>. One
 * table: the element reads it for observedAttributes, its accessors and the props it renders. Pure,
 * no DOM: tested with node --test.
 *
 * - "string", "number", "theme", "height": the attribute is the property's storage (reflected), as
 *   with a native element: setting the property sets the attribute, null or undefined removes it.
 * - Every boolean attribute reads "false" (any case, trimmed) as off, so a page that writes
 *   `share-link="false"` does not switch it on. Any other value is on, as HTML reads it,
 *   but for "on-or-off".
 * - "flag": present = true, absent or "false" = false. "on-unless-false": true unless the attribute
 *   is "false" (drill-down defaults to on).
 * - "on-or-off": true without the attribute, empty or "true"; any other value is off, and said once in
 *   the console unless it is "false" (unchanged-csv: a mistake must not hand out the unguarded file).
 *   The property is off for anything but true and undefined.
 * - "flag-or-url": present = true, a value other than "" and "true" is a URL ("false" turns it
 *   off).
 * - "flag-or-json": present = true, "false" off, a JSON object that object (Source data's
 *   `{ "columns": [...] }`); any other text is off, so a mistake hands out nothing, and said once
 *   in the console.
 * - "on-off": "on" or "off" (any case, trimmed); anything else, or no attribute, leaves the report's
 *   default.
 * - "session": "session" (any case, trimmed) keeps the view for the tab; anything else is off.
 * - "none": "none" (any case, trimmed), or the property false, turns a part off; anything else is
 *   ignored (loading-indicator).
 * - "on-unless-false-or-more": absent is the report's default (on), "false" off, "more" (any case,
 *   trimmed) that word, any other value on (help).
 * - "url-or-false": a URL, "false" for none, absent or empty the report's default (docs-url, help-link).
 * - "json": the attribute is parsed into the property (a view); setting the property does not write
 *   the attribute back, since a view is an object.
 */

/**
 * @typedef {"string" | "number" | "theme" | "height" | "flag" | "on-unless-false" | "on-or-off" | "flag-or-url" | "flag-or-json" | "session" | "none" | "on-off" | "on-unless-false-or-more" | "url-or-false" | "json"} AttributeKind
 * @typedef {{ attr: string, prop: string, kind: AttributeKind }} AttributeDef
 */

/** @type {readonly AttributeDef[]} */
export const ATTRIBUTES = Object.freeze([
    { attr: "locale", prop: "locale", kind: "string" },
    { attr: "theme", prop: "theme", kind: "theme" },
    { attr: "height", prop: "height", kind: "height" },
    { attr: "time-zone", prop: "timeZone", kind: "string" },
    { attr: "file-name", prop: "fileName", kind: "string" },
    { attr: "label", prop: "label", kind: "string" },
    { attr: "drill-down", prop: "drillDown", kind: "on-unless-false" },
    { attr: "drill-down-limit", prop: "drillDownLimit", kind: "number" },
    { attr: "export-data", prop: "exportData", kind: "flag-or-json" },
    { attr: "drill-down-export", prop: "drillDownExport", kind: "flag" },
    { attr: "unchanged-csv", prop: "unchangedCsv", kind: "on-or-off" },
    { attr: "save-templates", prop: "saveTemplates", kind: "flag" },
    { attr: "template-store", prop: "templateStore", kind: "string" },
    { attr: "can-publish", prop: "canPublish", kind: "flag" },
    { attr: "tips", prop: "tips", kind: "string" },
    { attr: "storage-key", prop: "storageKey", kind: "string" },
    { attr: "share-link", prop: "shareLink", kind: "flag-or-url" },
    { attr: "persist-view", prop: "persistView", kind: "session" },
    { attr: "loading", prop: "loading", kind: "flag" },
    { attr: "loading-indicator", prop: "loadingIndicator", kind: "none" },
    { attr: "field-info", prop: "fieldInfo", kind: "on-off" },
    { attr: "zone-info", prop: "zoneInfo", kind: "on-off" },
    { attr: "setting-info", prop: "settingInfo", kind: "on-off" },
    { attr: "help", prop: "help", kind: "on-unless-false-or-more" },
    { attr: "docs-url", prop: "docsUrl", kind: "url-or-false" },
    { attr: "help-link", prop: "helpLink", kind: "url-or-false" },
    { attr: "source-id", prop: "sourceId", kind: "string" },
    { attr: "source-name", prop: "sourceName", kind: "string" },
    { attr: "schema-url", prop: "schemaUrl", kind: "string" },
    { attr: "grow", prop: "grow", kind: "on-off" },
    { attr: "field-list", prop: "fieldList", kind: "string" },
    { attr: "zones", prop: "zones", kind: "string" },
    { attr: "allow-import", prop: "allowImport", kind: "flag" },
    { attr: "server-url", prop: "serverUrl", kind: "string" },
    { attr: "server-source", prop: "serverSource", kind: "string" },
    { attr: "server-params", prop: "serverParams", kind: "string" },
    { attr: "view", prop: "view", kind: "json" },
    { attr: "default-view", prop: "defaultView", kind: "json" }
]);

/** Properties without an attribute: objects and arrays a host sets from script, the import worker's URL, and the server's getToken. */
export const OBJECT_PROPS = Object.freeze(["data", "dataKey", "templates", "labels", "fieldDefaults", "limits", "importLimits", "dismissedTips", "chartOptions", "colorMap", "sources", "plugins", "importWorkerUrl", "getToken", "helpTopics"]);

const THEMES = new Set(["auto", "light", "dark"]);

/** What the console was told already, so a page's mistake is said once. */
const warned = new Set();
/** @param {string} text */
function warnOnce(text) {
    if (!warned.has(text)) {
        warned.add(text);
        console.warn(text);
    }
}

/**
 * Whether a boolean attribute's value says off: "false" in any case, with spaces around it.
 * @param {string} value
 */
const isFalse = (value) => value.trim().toLowerCase() === "false";

/**
 * The kinds read by a function of their own, the others by fromAttribute's switch.
 * @type {Readonly<Record<string, (value: string | null) => unknown>>}
 */
const READERS = Object.freeze({
    "on-off": (value) => {
        const v = value?.trim().toLowerCase();
        return v === "on" || v === "off" ? v : undefined;
    },
    // a switch for safety: a value that is neither on nor off turns it off
    "on-or-off": (value) => {
        const v = value?.trim().toLowerCase() ?? "";
        if (v !== "" && v !== "true" && v !== "false") {
            warnOnce(`pivotkit: unchanged-csv=${JSON.stringify(v.slice(0, 40))} is neither true nor false; it is off`);
        }
        return v === "" || v === "true";
    },
    session: (value) => (value?.trim().toLowerCase() === "session" ? "session" : undefined),
    none: (value) => (value?.trim().toLowerCase() === "none" ? "none" : undefined),
    "on-unless-false-or-more": (value) => (value === null ? undefined : isFalse(value) ? false : value.trim().toLowerCase() === "more" ? "more" : true),
    "url-or-false": (value) => {
        const text = value?.trim();
        return !text ? undefined : isFalse(text) ? false : text;
    }
});

/**
 * The property value of an attribute value.
 * @param {AttributeDef} def
 * @param {string | null} value  the attribute, null when absent
 * @returns {unknown}
 */
export function fromAttribute(def, value) {
    if (Object.hasOwn(READERS, def.kind)) {
        return READERS[def.kind](value);
    }
    switch (def.kind) {
        case "flag":
            return value !== null && !isFalse(value);
        case "on-unless-false":
            return value === null || !isFalse(value);
        case "flag-or-json": {
            const text = value?.trim() ?? null;
            if (text === null || isFalse(text)) {
                return false;
            }
            if (text === "" || text.toLowerCase() === "true") {
                return true;
            }
            const parsed = parseJson(text);
            if (parsed === undefined) {
                warnOnce(`pivotkit: ${def.attr}=${JSON.stringify(text.slice(0, 40))} is neither true, false nor a JSON object; it stays off`);
            }
            return parsed ?? false;
        }
        case "flag-or-url": {
            const text = value?.trim() ?? null;
            if (text === null || isFalse(text)) {
                return undefined;
            }
            return text === "" || text.toLowerCase() === "true" ? true : text;
        }
        case "theme": {
            const theme = value?.trim().toLowerCase();
            return theme && THEMES.has(theme) ? theme : "auto";
        }
        case "number": {
            const n = value === null || value.trim() === "" ? NaN : Number(value);
            return Number.isFinite(n) ? n : undefined;
        }
        case "height": {
            if (value === null || value.trim() === "") {
                return undefined;
            }
            // "480" is pixels like the prop's number; "100%", "40rem" stay CSS lengths
            const n = Number(value);
            return Number.isFinite(n) ? n : value.trim();
        }
        case "json":
            return parseJson(value);
        default:
            return value === null ? undefined : value;
    }
}

/**
 * The kinds whose attribute a function of their own writes, the others toAttribute's switch: on by
 * default, so false writes "false".
 * @type {Readonly<Record<string, (value: unknown) => string | null>>}
 */
const WRITERS = Object.freeze({
    "on-unless-false": (value) => (value === false ? "false" : null),
    "on-or-off": (value) => {
        if (value !== undefined && typeof value !== "boolean") {
            warnOnce(`pivotkit: unchangedCsv ${JSON.stringify(String(value)).slice(0, 40)} is neither true nor false; it is off`);
        }
        return value === undefined || value === true ? null : "false";
    },
    "on-unless-false-or-more": (value) => (value === false ? "false" : value === "more" ? "more" : null),
    "url-or-false": (value) => (value === false ? "false" : typeof value === "string" && value.trim() ? value.trim() : null),
    none: (value) => (value === false || (typeof value === "string" && value.trim().toLowerCase() === "none") ? "none" : null)
});

/**
 * The attribute value a property value writes, or null to remove the attribute. Not used for "json".
 * @param {AttributeDef} def
 * @param {unknown} value
 * @returns {string | null}
 */
export function toAttribute(def, value) {
    if (Object.hasOwn(WRITERS, def.kind)) {
        return WRITERS[def.kind](value);
    }
    switch (def.kind) {
        case "flag":
            return value ? "" : null;
        case "flag-or-url":
            return value === true ? "" : typeof value === "string" && value.trim() ? value.trim() : null;
        case "flag-or-json":
            return value === true ? "" : value && typeof value === "object" ? JSON.stringify(value) : null;
        case "number":
        case "height":
            return value === null || value === undefined || value === "" ? null : String(value);
        default:
            return value === null || value === undefined ? null : String(value);
    }
}

/**
 * A JSON attribute: an object, or undefined when the text is empty or not a JSON object. A view is
 * user input either way; pivotkit-core normalizes it.
 * @param {string | null} text
 * @returns {object | undefined}
 */
export function parseJson(text) {
    if (text === null || text.trim() === "") {
        return undefined;
    }
    try {
        const value = JSON.parse(text);
        return value !== null && typeof value === "object" && !Array.isArray(value) ? value : undefined;
    } catch {
        return undefined;
    }
}

/**
 * The locale of the report: the `locale` attribute, else the element's own `lang`, else the
 * report's default ("en-US"). The page's language is not read: a report on a German page with an
 * English element stays English unless it says otherwise.
 * @param {string | undefined} locale
 * @param {string | undefined | null} lang
 */
export function localeOf(locale, lang) {
    return locale?.trim() || lang?.trim() || undefined;
}

/**
 * The names of server-params ("customer, year"): the parameters the page's query string may set.
 * @param {string | undefined} text
 * @returns {string[]}
 */
export const paramNames = (text) => (typeof text === "string" ? text.split(",").map((n) => n.trim()).filter(Boolean) : []);
