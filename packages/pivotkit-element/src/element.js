/*
 * <pivot-report>: pivotkit-react's <PivotReport> in an open shadow root, on a React of its own (bundled
 * by build.js), for pages without React. Properties and attributes become the report's props (the
 * table in props.js), the report's callbacks become events (events.js). One React root per element:
 * mounted when the element is connected, unmounted when it stays disconnected (a move to another
 * place in the same task keeps it). Without customElements (Node, a server render) importing this
 * module defines nothing and touches no DOM.
 *
 *   import { define } from "pivotkit-element/element";
 *   define("my-report");    // <my-report>, without defining <pivot-report>
 */

import React from "react";
import { createRoot } from "react-dom/client";
import { PivotReport } from "pivotkit-react";
import { EVENTS, emit, request } from "./events.js";
import { ATTRIBUTES, OBJECT_PROPS, fromAttribute, localeOf, paramNames, toAttribute } from "./props.js";
import { adoptStyles } from "./styles.js";

// the event names, so this entry has the same exports as the one that defines the tag
export { EVENTS };

/**
 * A view of pivotkit-core (the report template): plain JSON with field names only, normalized against
 * the data by the report; anything unknown is dropped. The full type is pivotkit-core's `View`.
 * @typedef {{ rows?: string[], cols?: string[], values?: Array<{ field?: string | null, agg?: string, format?: string | null, [key: string]: unknown }>, [key: string]: unknown }} PivotView
 */

/**
 * @typedef {object} Template  a saved view of the Views menu: a view, or a view file (its text or object)
 * @property {string} [name]  shown in the menu; default the view file's name
 * @property {PivotView} [view]
 * @property {Record<string, unknown> | string} [file]  a view file ("pivotkit-view") instead of `view`
 * @property {"shared" | "user"} [scope]  the group: "Shared views" or "My views"; default "user"
 *   for a deletable entry, else "shared"
 * @property {boolean} [deletable]  offers a delete button (pivot-template-delete)
 */

/**
 * @typedef {object} FieldDefaults  the host's settings for a field, as pivotkit-react's
 * @property {string} [agg]  aggregator of a new value, when it fits the field's type ("average" for durations)
 * @property {string} [format]  a format of pivotkit-core ("duration:h", "currency:EUR") for a new value,
 *   and for the field's own numbers in the drill-down unless `drillFormat` is set
 * @property {string} [drillFormat]  the format of the field's values in the drill-down ("text": an identifier as it is)
 * @property {Array<string | number | boolean | null>} [order]  the field's own order of items on Rows or Columns
 * @property {string} [label]  the name shown for the field; views keep the field's own name
 * @property {string} [description]  plain text shown with an "i" next to the field, in its menu and on its headers
 * @property {string} [href]  an https link shown as "Learn more" with the description
 * @property {"string" | "number" | "date" | "boolean"} [type]  the type the field's column is read as
 */

/**
 * @typedef {object} TipDismiss  the detail of pivot-tip-dismiss
 * @property {string | null} id  the tip dismissed, "*" when every tip was switched off, null when tips came back
 * @property {string[]} dismissed  every dismissed id now: set it as `dismissedTips` next time
 */

/**
 * @typedef {object} CellClick  the detail of pivot-cell-click
 * @property {any[]} row  key path of the row ([] is the grand total)
 * @property {any[]} col  key path of the column
 * @property {unknown} value  the raw value of the cell
 * @property {number | undefined} valueIndex
 * @property {string | undefined} text  the value as shown
 * @property {number} count  source rows behind the cell
 * @property {object[]} rows  the first `drillDownLimit` of them: the host's row objects
 */

/**
 * @typedef {object} ExportFile  the detail of pivot-export: a file before its download, or a text
 *   before it goes on the clipboard
 * @property {"xlsx" | "csv" | "png" | "html" | "svg" | "print" | "json" | "data-csv" | "data-json" | "copy-table" | "copy-json" | "copy-chart" | "drill-copy" | "drill-json" | "drill-csv" | "drill-xlsx"} kind
 *   "html": the HTML report; "svg": the chart as SVG; "print": the HTML report before it is printed
 *   (respondWith(false) prints nothing); "json": the view file (Views, "Download view"); "data-csv",
 *   "data-json": Export → Source data, every row of the data shown as it is; "copy-table",
 *   "copy-json": Export → Copy table, Copy data as JSON; "copy-chart": Export → Copy chart image, the
 *   PNG before it goes on the clipboard; "drill-*": the drill-down panel's Export menu
 * @property {boolean} [formulaGuard]  a CSV file ("csv", "data-csv", "drill-csv"): false for "CSV,
 *   unchanged", whose texts a spreadsheet may run as formulas
 * @property {string} fileName  with the extension ("pivot.xlsx"); for a copy the name it would have as a file
 * @property {Blob} blob
 * @property {string} [text]  a copy's text
 * @property {{ shown: number, count: number }} [rows]  a drill-down export: the rows it holds and the rows behind the value
 */

/**
 * @typedef {object} TemplateSave  the detail of pivot-template-save
 * @property {string} name
 * @property {PivotView} view  the normalized view to store
 * @property {"shared" | "user"} scope  where it goes: "user", the user's own views
 * @property {{ id: string, name?: string, params?: Record<string, string> } | null} source  the data
 *   shown, as a view file names it (a loaded workbook's sheet in `params.sheet`); null without a source id
 * @property {(result: unknown) => void} respondWith  call it in the listener with the promise of the
 *   host's save: "Saved" shows when it resolves, the error's message when it rejects
 */

/**
 * @typedef {object} TemplateDelete  the detail of pivot-template-delete
 * @property {string} name
 * @property {"shared" | "user"} scope  the entry's group
 * @property {(result: unknown) => void} respondWith  as for pivot-template-save: the entry goes when
 *   the promise resolves (the host then sets `templates` without it)
 */

/**
 * @typedef {object} TemplatePublish  the detail of pivot-template-publish (with `can-publish`)
 * @property {string} name
 * @property {PivotView} view  the user's view to publish as a shared view
 * @property {{ id: string, name?: string, params?: Record<string, string> } | null} source  the data shown, as for pivot-template-save
 * @property {(result: unknown) => void} respondWith  as for pivot-template-save: "Published" shows
 *   when the promise resolves (the host then sets `templates` with the new shared entry)
 */

/**
 * @typedef {object} SourceEntry  data the page can show (`sources`), as the report names it
 * @property {string} id
 * @property {string} [name]
 */

/**
 * @typedef {object} DataLoad  the detail of pivot-data-load: the data shown changed (with allow-import)
 * @property {"load" | "original" | "undo" | "redo" | "restore"} cause  a file loaded ("load": preventDefault()
 *   refuses it, the data stays), the page's data shown again, one of those undone or redone, or the
 *   file shown again by an element with storage-key put back into the page ("restore")
 * @property {{ id?: string, name?: string } | null} source  the data shown now: the file's (its id names
 *   the views kept for it), or the element's source-id and source-name
 * @property {{ name: string, size: number, type: string, pasted?: true } | null} file  `pasted`: pasted text, not a file
 * @property {string | null} sheet  the sheet of a workbook
 * @property {number} rows
 * @property {Array<{ name: string, type: string }>} columns
 * @property {Array<{ code: string, params: Record<string, unknown>, message: string }>} notes  the readers' notes ("load")
 */

/**
 * @typedef {object} ServerState  the detail of pivot-server-state: a report with server-url, what it does now
 * @property {"loading" | "ready" | "refused" | "linkRefused" | "linkInvalid" | "unfit" | "expired" | "signIn" | "signInLarge" | "large" | "unreachable" | "busy"} state
 *   the failed states as docs/reference/live-rows.md lists them
 * @property {string} source
 * @property {boolean} shown  the report shows rows from an earlier read meanwhile
 * @property {string} [code]  the server's error code
 * @property {number} [status]
 * @property {string} [requestId]  to quote to IT support
 * @property {number} [rows]  "ready": the rows read
 * @property {string} [dataAsOf]  "ready": as the server says
 */

/**
 * @typedef {object} ReaderPlugin  a reader plugin of pivotkit-core/import, contract version 1 (pivotkit-xlsx)
 * @property {1} apiVersion
 * @property {"reader"} kind
 * @property {string} name
 * @property {string} label
 * @property {readonly string[]} accept
 * @property {() => Promise<unknown>} load
 */

/**
 * @typedef {{ columns: string[], types?: Array<"string" | "number" | "date" | "boolean" | null>, data: unknown[][] }} ColumnarData
 *   one array per column, as pivotkit-core's encode takes it
 */

/**
 * @typedef {object} SourceSwitch  the detail of pivot-source-switch: the user chose to switch to the
 *   data a loaded view was made for; show that data and set `defaultView` to `view`
 * @property {SourceEntry} source  the entry of `sources`
 * @property {PivotView} view  the view as the file has it (made for that data, not normalized here)
 * @property {string} [name]  the view's name in the file
 */

/**
 * @typedef {string | { en: string, de?: string }} HelpText  one text for every language, or English and German
 * @typedef {object} HelpTopicInput  a question of the page's own in the help
 * @property {string} id  letters, digits, "-" and "_"; not a built-in question's id
 * @property {HelpText} question
 * @property {HelpText} answer  shown as text; a line break starts a paragraph
 * @property {HelpText} [group]  a heading of its own, or a built-in group's id; without it "General"
 * @property {string | false} [docs]  the address "Read more" opens, or false for none
 * @property {{ target: string, text?: HelpText }} [show]  "Show me" rings the page's element with the id `target` (like `id`) and its card says `text`, else the answer's first paragraph
 * @typedef {object} HelpTopicsInput  the help's questions (helpTopics)
 * @property {boolean | string[]} [builtIn]  true (default) every built-in question, false none, a list of ids only those
 * @property {HelpTopicInput[]} [own]  the page's own questions, listed first
 */

/** The worker URLs of another origin said once in the console. */
const refusedWorkers = new Set();

/** Where the worker is from the module this code lands in (build.js: the bundle's layout). */
const IMPORT_WORKER = typeof __PIVOTKIT_IMPORT_WORKER__ === "string" ? __PIVOTKIT_IMPORT_WORKER__ : "./import-worker.js";

/**
 * Starts the import worker: the package's (dist/import-worker.js, next to this module's chunk), or
 * the app's own copy at `url` (importWorkerUrl, relative to the page) where a bundle moved the module
 * away from it (#194). CSV and JSON files are read off the page. A file of the page's origin, never
 * blob:, so a policy with script-src 'self' allows it; a URL of another origin is refused here (a
 * browser would refuse it too, Firefox with a SecurityError in the console). Where it cannot start,
 * the report reads on the page.
 * @param {string | URL | null | undefined} url
 */
const startImportWorker = (url) => {
    const at = url ? new URL(String(url), document.baseURI) : new URL(IMPORT_WORKER, import.meta.url);
    if (url && at.origin !== location.origin) {
        if (!refusedWorkers.has(at.href)) {
            refusedWorkers.add(at.href);
            console.warn(`pivotkit: importWorkerUrl ${JSON.stringify(at.href.slice(0, 80))} is not of the page's origin; files are read on the page`);
        }
        throw new Error("import worker of another origin");
    }
    return new Worker(at, { type: "module" });
};

/** The tag the package defines. */
export const TAG = "pivot-report";

/** This package's version, from its package.json (build.js). */
const VERSION = typeof __PIVOTKIT_ELEMENT_VERSION__ === "string" ? __PIVOTKIT_ELEMENT_VERSION__ : "0.0.0-source";

// in Node there is no HTMLElement: a plain base keeps the module importable
const Base = /** @type {typeof HTMLElement} */ (typeof HTMLElement === "undefined" ? /** @type {any} */ (class {}) : HTMLElement);
const BY_ATTR = new Map(ATTRIBUTES.map((def) => [def.attr, def]));
/** Every property a page may have set before the element was defined. */
const UPGRADED = [...ATTRIBUTES.map((def) => def.prop), ...OBJECT_PROPS];
/** Where the page's own loading indicator shows, a child of the element with slot="loading". */
const LOADING_SLOT = React.createElement("slot", { name: "loading" });

/**
 * PivotReport's loadingIndicator: null for "none", the slot for a child with slot="loading", else
 * undefined (the grey shapes).
 * @param {unknown} value the property loadingIndicator: "none" or undefined
 * @param {HTMLElement} host
 */
function indicatorOf(value, host) {
    if (value === "none") return null;
    return host.querySelector(':scope > [slot="loading"]') ? LOADING_SLOT : undefined;
}

export class PivotReportElement extends Base {
    static get observedAttributes() {
        return [...BY_ATTR.keys(), "lang"];
    }

    /** @type {ShadowRoot} */
    #shadow;
    /** @type {import("react-dom/client").Root | null} */
    #root = null;
    /** @type {HTMLDivElement | null} */
    #container = null;
    /** @type {MutationObserver | null} */
    #observer = null;
    /**
     * The element's children: a child with slot="loading" added, removed or (re)named renders the
     * report again.
     * @type {MutationObserver | null}
     */
    #children = null;
    #queued = false;
    /** The values of the object properties and of the JSON attributes. */
    #values = /** @type {Record<string, any>} */ ({});
    /** The last view the report reported: the start view when the element is connected again. */
    /** @type {PivotView | undefined} */
    #lastView;
    /** The React key of the report: a new start view (defaultView) mounts a new report. */
    #start = { key: 0, json: "null" };
    /** refresh() calls: a new count reads the server's rows again */
    #refreshes = 0;

    constructor() {
        super();
        this.#shadow = this.attachShadow({ mode: "open" });
        adoptStyles(this.#shadow);
    }

    /** The version of pivotkit-element this class comes from (two copies on a page tell each other apart). */
    static get version() {
        return VERSION;
    }

    connectedCallback() {
        // a property set on the element before it was defined is an own property that hides the
        // accessor: take its value through the setter
        for (const prop of UPGRADED) {
            if (Object.hasOwn(this, prop)) {
                const value = /** @type {any} */ (this)[prop];
                delete (/** @type {any} */ (this)[prop]);
                /** @type {any} */ (this)[prop] = value;
            }
        }
        if (!this.#root) {
            this.#mount();
        }
        this.#update();
    }

    disconnectedCallback() {
        // removed and inserted again in the same task (a move): keep the report and its history
        queueMicrotask(() => {
            if (!this.isConnected) {
                this.#unmount();
            }
        });
    }

    /**
     * @param {string} name
     * @param {string | null} _old
     * @param {string | null} value
     */
    attributeChangedCallback(name, _old, value) {
        const def = BY_ATTR.get(name);
        // an address set as the attribute takes the place of a function or an object set as the property
        const kept = name === "docs-url" ? "docsUrl" : name === "help-link" ? "helpLink" : null;
        if (kept && value !== null) {
            this.#values[kept] = undefined;
        }
        if (def?.kind === "json") {
            const parsed = fromAttribute(def, value);
            if (parsed === undefined && value !== null && value.trim() !== "") {
                console.warn(`<${this.localName}>: the ${name} attribute is not a JSON object and is ignored`);
            }
            if (def.prop === "defaultView") {
                this.#restart(parsed);
            }
            this.#values[def.prop] = parsed;
        }
        this.#update();
    }

    // ---- attributes, reflected ----

    /** Numbers, dates, sorting and the language of the labels ("de-DE"); else the element's `lang`, else "en-US". */
    get locale() {
        return /** @type {string | undefined} */ (this.#read("locale"));
    }
    set locale(value) {
        this.#write("locale", value);
    }

    /** "auto" (default) follows the nearest data-theme above the report, then the system. */
    get theme() {
        return /** @type {"auto" | "light" | "dark"} */ (this.#read("theme"));
    }
    set theme(value) {
        this.#write("theme", value);
    }

    /** The report's height: a number of pixels or a CSS length (default 640). */
    get height() {
        return /** @type {number | string | undefined} */ (this.#read("height"));
    }
    set height(value) {
        this.#write("height", value);
    }

    /** The zone `data` is encoded in (default "UTC"). */
    get timeZone() {
        return /** @type {string | undefined} */ (this.#read("time-zone"));
    }
    set timeZone(value) {
        this.#write("time-zone", value);
    }

    /** Name of exported files (default "pivot"); an export adds its extension unless the name ends with it. */
    get fileName() {
        return /** @type {string | undefined} */ (this.#read("file-name"));
    }
    set fileName(value) {
        this.#write("file-name", value);
    }

    /** The name of the report's region landmark (default the labels' `report`, "Pivot report"). */
    get label() {
        return /** @type {string | undefined} */ (this.#read("label"));
    }
    set label(value) {
        this.#write("label", value);
    }

    /** The panel with the rows behind a clicked value (default true; attribute drill-down="false"). */
    get drillDown() {
        return /** @type {boolean} */ (this.#read("drill-down"));
    }
    set drillDown(value) {
        this.#write("drill-down", value);
    }

    /**
     * Export → Source data and the drill-down's copy and download: true for every column,
     * `{ columns }` for those only (default false; attribute export-data, present or a JSON object).
     */
    get exportData() {
        return /** @type {boolean | { columns?: string[] }} */ (this.#read("export-data"));
    }
    set exportData(value) {
        this.#write("export-data", value);
    }

    /**
     * The drill-down's copy and download while export-data is off, with every column (default false;
     * attribute drill-down-export). With export-data set, the panel has them anyway.
     */
    get drillDownExport() {
        return /** @type {boolean} */ (this.#read("drill-down-export"));
    }
    set drillDownExport(value) {
        this.#write("drill-down-export", value);
    }

    /**
     * The menus' "CSV, unchanged" next to "CSV for Excel": every text as it is, without the formula
     * guard (default true; attribute unchanged-csv="false" takes it away). Any value but true and
     * undefined turns it off, null too.
     */
    get unchangedCsv() {
        return /** @type {boolean} */ (this.#read("unchanged-csv"));
    }
    set unchangedCsv(value) {
        this.#write("unchanged-csv", value);
    }

    /** Rows passed to the panel and to pivot-cell-click (default 1000). */
    get drillDownLimit() {
        return /** @type {number | undefined} */ (this.#read("drill-down-limit"));
    }
    set drillDownLimit(value) {
        this.#write("drill-down-limit", value);
    }

    /** Offers "Save current view" in the Views menu; a save is a pivot-template-save event. */
    get saveTemplates() {
        return /** @type {boolean} */ (this.#read("save-templates"));
    }
    set saveTemplates(value) {
        this.#write("save-templates", value);
    }

    /**
     * "browser": the user's own views ("My views") are kept in this browser's localStorage under the
     * storage key, when the page does not take the saves (save-templates).
     */
    get templateStore() {
        return /** @type {string | undefined} */ (this.#read("template-store"));
    }
    set templateStore(value) {
        this.#write("template-store", value);
    }

    /**
     * "open" or "collapsed": the field list of a wide report open or collapsed to a rail; without it
     * the user's choice (remembered with the tips) decides.
     */
    get fieldList() {
        return /** @type {string | undefined} */ (this.#read("field-list"));
    }
    set fieldList(value) {
        this.#write("field-list", value);
    }

    /**
     * "open" or "folded": the zones' start state; without it the report's height decides. The user
     * can fold or open them until the page is loaded again.
     */
    get zones() {
        return /** @type {string | undefined} */ (this.#read("zones"));
    }
    set zones(value) {
        this.#write("zones", value);
    }

    /** Offers "Publish as shared view" on the user's views; a publish is a pivot-template-publish event. */
    get canPublish() {
        return /** @type {boolean} */ (this.#read("can-publish"));
    }
    set canPublish(value) {
        this.#write("can-publish", value);
    }

    /** "on" (default), "off", or a comma-separated list of the tip ids allowed. */
    get tips() {
        return /** @type {string | undefined} */ (this.#read("tips"));
    }
    set tips(value) {
        this.#write("tips", value);
    }

    /**
     * Remembers dismissed tips in localStorage under this key (and, with template-store="browser",
     * the user's views); give each report on a page its own.
     */
    get storageKey() {
        return /** @type {string | undefined} */ (this.#read("storage-key"));
    }
    set storageKey(value) {
        this.#write("storage-key", value);
    }

    /** "Copy link" and shared links: true for the page's address, or a base URL (attribute share-link). */
    get shareLink() {
        return /** @type {boolean | string | undefined} */ (this.#read("share-link"));
    }
    set shareLink(value) {
        this.#write("share-link", value);
    }

    /** "session": the view is kept for this tab (sessionStorage, per storage-key). */
    get persistView() {
        return /** @type {"session" | undefined} */ (this.#read("persist-view"));
    }
    set persistView(value) {
        this.#write("persist-view", value);
    }

    /** "on" or "off" decides the "i" of the field descriptions; unset, the user switches it in Options. */
    get fieldInfo() {
        return /** @type {"on" | "off" | undefined} */ (this.#read("field-info"));
    }
    set fieldInfo(value) {
        this.#write("field-info", value);
    }

    /** "on" or "off" decides the "i" next to the zone titles; unset, the user switches it in Options. */
    get zoneInfo() {
        return /** @type {"on" | "off" | undefined} */ (this.#read("zone-info"));
    }
    set zoneInfo(value) {
        this.#write("zone-info", value);
    }

    /** "on" or "off" decides the "i" next to the settings ("Show explanations"); unset, the user switches it. */
    get settingInfo() {
        return /** @type {"on" | "off" | undefined} */ (this.#read("setting-info"));
    }
    set settingInfo(value) {
        this.#write("setting-info", value);
    }

    /** The help "How do I…?": its button and More's entry (default), "more" (More's entry only), or false (none; attribute help). */
    get help() {
        return /** @type {boolean | "more" | undefined} */ (this.#read("help"));
    }
    set help(value) {
        this.#write("help", value);
    }

    /**
     * Where the help's "Read more in the docs" links go: a base URL, false for none (attribute docs-url,
     * "false" for none), or as a property a function of a topic's id (default: the pivotkit docs site).
     */
    get docsUrl() {
        return /** @type {string | false | ((topic: string) => string | null | false | undefined) | undefined} */ (this.#values.docsUrl ?? this.#read("docs-url"));
    }
    set docsUrl(value) {
        // a function is no attribute: it is kept as the property
        this.#values.docsUrl = typeof value === "function" ? value : undefined;
        this.#write("docs-url", typeof value === "function" ? null : value);
        this.#update();
    }

    /**
     * The link to the documentation below the help's list: an address, false for none (attribute
     * help-link, "false" for none), or as a property `{ url, text }` with a text of its own (default:
     * docsUrl's base, none with false, else the pivotkit docs site; "Documentation").
     */
    get helpLink() {
        return /** @type {string | false | { url?: string, text?: HelpText } | undefined} */ (this.#values.helpLink ?? this.#read("help-link"));
    }
    set helpLink(value) {
        // an object is no attribute: it is kept as the property
        const object = typeof value === "object" && value !== null;
        this.#values.helpLink = object ? value : undefined;
        this.#write("help-link", object ? null : value);
        this.#update();
    }

    /**
     * The help's questions (a property only): `builtIn` true (default) all built-in ones, false none,
     * a list of ids only those; `own` the page's own questions, listed first.
     */
    get helpTopics() {
        return /** @type {HelpTopicsInput | undefined} */ (this.#values.helpTopics);
    }
    set helpTopics(value) {
        this.#set("helpTopics", value);
    }

    /** The id of the data shown ("sales"): it goes into the view files and links, a view for another source asks first. */
    get sourceId() {
        return /** @type {string | undefined} */ (this.#read("source-id"));
    }
    set sourceId(value) {
        this.#write("source-id", value);
    }

    /**
     * The `$schema` of the view files the report writes: a URL (a self-hosted copy of the schema), or
     * "" to leave it out; unset, pivotkit's published schema.
     */
    get schemaUrl() {
        return /** @type {string | undefined} */ (this.#read("schema-url"));
    }
    set schemaUrl(value) {
        this.#write("schema-url", value);
    }

    /**
     * "on": the report grows past its height to keep the result's least height (the page scrolls);
     * "off": it stays inside its height and the result scrolls. Unset: "on" without a height attribute.
     */
    get grow() {
        return /** @type {"on" | "off" | undefined} */ (this.#read("grow"));
    }
    set grow(value) {
        this.#write("grow", value);
    }

    /** The name of the data shown, for people ("Sales 2026"); with source-id. */
    get sourceName() {
        return /** @type {string | undefined} */ (this.#read("source-name"));
    }
    set sourceName(value) {
        this.#write("source-name", value);
    }

    /**
     * People may load a file into the report (attribute allow-import): a Data button with "Load
     * data…", a file dropped onto the report, a preview first. Read in the browser, nothing uploaded.
     */
    get allowImport() {
        return /** @type {boolean} */ (this.#read("allow-import"));
    }
    set allowImport(value) {
        this.#write("allow-import", value);
    }

    /** The page is loading the data: the report shows its skeleton (attribute loading). */
    get loading() {
        return /** @type {boolean} */ (this.#read("loading"));
    }
    set loading(value) {
        this.#write("loading", value);
    }

    /**
     * While the report waits: "none" (or false) shows no grey shapes, only the status message for
     * assistive technology (attribute loading-indicator). A child element with `slot="loading"` shows
     * in their place, the page's own indicator. Anything else, or no attribute, keeps the shapes.
     */
    get loadingIndicator() {
        return /** @type {"none" | undefined} */ (this.#read("loading-indicator"));
    }
    /** @param {"none" | false | null | undefined} value  false is "none", as in React, and reads back as "none" */
    set loadingIndicator(value) {
        this.#write("loading-indicator", value);
    }

    // ---- views: properties, also set by the JSON attributes view and default-view ----

    /** Controlled: the view to show; set it again from every pivot-view-change. Undefined: uncontrolled. */
    get view() {
        return /** @type {PivotView | undefined} */ (this.#values.view);
    }
    set view(value) {
        this.#set("view", value);
    }

    /**
     * Uncontrolled: the start view. A different one (by value) starts the report again on it, with a
     * new undo history; frameworks often set it only after the element is in the page.
     */
    get defaultView() {
        return /** @type {PivotView | undefined} */ (this.#values.defaultView);
    }
    set defaultView(value) {
        this.#restart(value);
        this.#set("defaultView", value);
    }

    // ---- properties without an attribute ----

    /**
     * The rows: an array of objects, or columnar data ({ columns, types, data }, one array per column);
     * encoded once per array or object, or once per `dataKey`.
     */
    get data() {
        return /** @type {object[] | ColumnarData | undefined} */ (this.#values.data);
    }
    set data(value) {
        this.#set("data", value);
    }

    /** The identity of `data`: a new array with the same key is not encoded again. */
    get dataKey() {
        return /** @type {string | number | undefined} */ (this.#values.dataKey);
    }
    set dataKey(value) {
        this.#set("dataKey", value);
    }

    /** The Templates menu; the first three are also offered in the empty state. */
    get templates() {
        return /** @type {Template[] | undefined} */ (this.#values.templates);
    }
    set templates(value) {
        this.#set("templates", value);
    }

    /** Texts merged over the locale's labels (pivotkit-react's LABELS.en has every key). */
    get labels() {
        return /** @type {Record<string, unknown> | undefined} */ (this.#values.labels);
    }
    set labels(value) {
        this.#set("labels", value);
    }

    /** Per field name: the aggregator and format of a new value, display name, description, column type. */
    get fieldDefaults() {
        return /** @type {Record<string, FieldDefaults> | undefined} */ (this.#values.fieldDefaults);
    }
    set fieldDefaults(value) {
        this.#set("fieldDefaults", value);
    }

    /** Dismissed tip ids from the page's own storage (from pivot-tip-dismiss); "*" switches every tip off. */
    get dismissedTips() {
        return /** @type {string[] | undefined} */ (this.#values.dismissedTips);
    }
    set dismissedTips(value) {
        this.#set("dismissedTips", value);
    }

    /**
     * Plain JSON merged over the chart's ECharts option (a font size, axis names); it wins over the
     * view's chart settings. Functions and values that are not JSON are left out.
     */
    get chartOptions() {
        return /** @type {Record<string, unknown> | undefined} */ (this.#values.chartOptions);
    }
    set chartOptions(value) {
        this.#set("chartOptions", value);
    }

    /**
     * A fixed colour per series or slice name across charts: `{ Failed: "#e3000f", Success:
     * ["#287233", "#4caf50"] }`, one colour or one for light and one for dark. The view's own colours win.
     */
    get colorMap() {
        return /** @type {Record<string, string | [string, string]> | undefined} */ (this.#values.colorMap);
    }
    set colorMap(value) {
        this.#set("colorMap", value);
    }

    /**
     * The other data the page can show, as { id, name }: a view made for one of them offers "Switch to
     * <name> and load" (event pivot-source-switch).
     */
    get sources() {
        return /** @type {SourceEntry[] | undefined} */ (this.#values.sources);
    }
    set sources(value) {
        this.#set("sources", value);
    }

    /**
     * The address of the pivotkit-server the report reads its rows from (https://reports.example.com),
     * with `server-source` and `getToken`: the page names it in its own markup or code, never from a
     * link. The server's rows take the place of `data`.
     */
    get serverUrl() {
        return /** @type {string | undefined} */ (this.#read("server-url"));
    }
    set serverUrl(value) {
        this.#write("server-url", value);
    }

    /** The source whose rows the report reads from `server-url` ("sales"). */
    get serverSource() {
        return /** @type {string | undefined} */ (this.#read("server-source"));
    }
    set serverSource(value) {
        this.#write("server-source", value);
    }

    /**
     * The source's parameters the page's query string may set, comma-separated ("customer, year"):
     * the report reads only these of it. None by default.
     */
    get serverParams() {
        return /** @type {string | undefined} */ (this.#read("server-params"));
    }
    set serverParams(value) {
        this.#write("server-params", value);
    }

    /**
     * Gives a browser token for the report's request `{ source, params, access }`: its text, or the
     * exchange route's answer, or a promise of either. Called at the start and when the token
     * expired; nothing (null, "") means the person must sign in again. A property only.
     */
    get getToken() {
        return /** @type {((request: { source: string, params: Record<string, string>, access?: string }) => unknown) | null} */ (this.#values.getToken ?? null);
    }
    /** @param {((request: { source: string, params: Record<string, string>, access?: string }) => unknown) | null | undefined} value */
    set getToken(value) {
        this.#set("getToken", value);
    }

    /** Reads the server's rows again (`server-url`); the report shows the rows it has until the new ones are there. */
    refresh() {
        this.#refreshes++;
        this.#update();
    }

    /**
     * Where the import worker of allow-import is served (a URL, relative to the page, of the page's
     * origin): for an app that bundles the element and serves dist/import-worker.js at a path of its
     * own (a base href). Default (null): next to the element's own module. A property only.
     */
    get importWorkerUrl() {
        return /** @type {string | URL | null} */ (this.#values.importWorkerUrl ?? null);
    }
    /** @param {string | URL | null | undefined} value */
    set importWorkerUrl(value) {
        this.#set("importWorkerUrl", value);
    }

    /**
     * Reader plugins for more formats with allow-import (pivotkit-xlsx for Excel workbooks); CSV, TSV,
     * text and JSON are built in.
     */
    get plugins() {
        return /** @type {ReaderPlugin[] | undefined} */ (this.#values.plugins);
    }
    set plugins(value) {
        this.#set("plugins", value);
    }

    /** pivotkit-core's limits (rows, cells, ...) for the host's data. */
    get limits() {
        return /** @type {Record<string, number> | undefined} */ (this.#values.limits);
    }
    set limits(value) {
        this.#set("limits", value);
    }

    /**
     * The limits a file loaded with allow-import is read and shown with, merged key by key over
     * `limits` (default: `limits`), so uploads can be kept small without capping the host's data.
     */
    get importLimits() {
        return /** @type {Record<string, number> | undefined} */ (this.#values.importLimits);
    }
    set importLimits(value) {
        this.#set("importLimits", value);
    }

    // ---- internals ----

    /** @param {string} attr */
    #read(attr) {
        return fromAttribute(/** @type {import("./props.js").AttributeDef} */ (BY_ATTR.get(attr)), this.getAttribute(attr));
    }

    /** @param {string} attr @param {unknown} value */
    #write(attr, value) {
        const text = toAttribute(/** @type {import("./props.js").AttributeDef} */ (BY_ATTR.get(attr)), value);
        if (text === null) {
            this.removeAttribute(attr);
        } else {
            this.setAttribute(attr, text);
        }
    }

    /** @param {string} prop @param {unknown} value */
    #set(prop, value) {
        this.#values[prop] = value ?? undefined;
        this.#update();
    }

    /**
     * A new start view of an uncontrolled report: the report is mounted again (a new React key) and
     * starts on it. The same view again, or any start view of a controlled report, changes nothing.
     * @param {unknown} value
     */
    #restart(value) {
        const json = JSON.stringify(value ?? null);
        // the view the report reported, given back (a page that stores every change and binds it as
        // the start view): the report shows it already, a new mount would lose the history
        const shown = this.#lastView !== undefined && json === JSON.stringify(this.#lastView);
        if (shown) {
            this.#start = { key: this.#start.key, json };
        } else if (json !== this.#start.json && this.#values.view === undefined) {
            this.#start = { key: this.#start.key + 1, json };
            this.#lastView = undefined;
        }
    }

    #mount() {
        const container = this.ownerDocument.createElement("div");
        // fills the element, so height="100%" is a share of the element's own height
        container.className = "pk-mount";
        this.#shadow.append(container);
        this.#container = container;
        this.#root = createRoot(container);
        // the report's resolved theme on the element, for the dark token rules (host-css.js) and for
        // the page: the root element is observed once it exists
        const observer = new MutationObserver(() => this.#syncTheme());
        observer.observe(container, { childList: true });
        this.#observer = observer;
        // only the element's own children: one added or removed (childList on the element), or its slot
        // attribute changed. Changes inside a slotted spinner do not count.
        this.#children = new MutationObserver((records) => {
            const own = (/** @type {MutationRecord} */ r) => (r.type === "childList" ? r.target === this : r.target.parentNode === this);
            if (records.some(own)) this.#update();
        });
        this.#children.observe(this, { childList: true, subtree: true, attributeFilter: ["slot"] });
    }

    #unmount() {
        this.#observer?.disconnect();
        this.#observer = null;
        this.#children?.disconnect();
        this.#children = null;
        this.#root?.unmount();
        this.#root = null;
        this.#container?.remove();
        this.#container = null;
    }

    #syncTheme() {
        const report = this.#container?.firstElementChild;
        if (!report) {
            return;
        }
        this.#observer?.observe(report, { attributes: true, attributeFilter: ["data-pk-theme"] });
        const theme = report.getAttribute("data-pk-theme");
        if (theme && this.getAttribute("data-pk-theme") !== theme) {
            this.setAttribute("data-pk-theme", theme);
        }
    }

    /** Renders once per task, however many properties changed. */
    #update() {
        if (!this.#root || this.#queued) {
            return;
        }
        this.#queued = true;
        queueMicrotask(() => {
            this.#queued = false;
            this.#root?.render(React.createElement(PivotReport, { key: this.#start.key, ...this.#props() }));
        });
    }

    /** The props of <PivotReport>. */
    #props() {
        const v = this.#values;
        const controlled = v.view !== undefined;
        return {
            // rows or columnar data; anything else the report reads as no data
            data: v.data,
            dataKey: v.dataKey,
            view: v.view,
            defaultView: controlled ? undefined : (this.#lastView ?? v.defaultView),
            onViewChange: this.#onViewChange,
            templates: Array.isArray(v.templates) ? v.templates : [],
            onSaveTemplate: this.saveTemplates ? this.#onSaveTemplate : undefined,
            onDeleteTemplate: this.#onDeleteTemplate,
            onPublishTemplate: this.#onPublishTemplate,
            canPublish: this.canPublish,
            templateStore: this.templateStore === "browser" ? /** @type {const} */ ("browser") : undefined,
            fieldDefaults: v.fieldDefaults,
            onCellClick: this.#onCellClick,
            onExport: this.#onExport,
            drillDown: this.drillDown,
            drillDownLimit: this.drillDownLimit,
            exportData: this.exportData,
            drillDownExport: this.drillDownExport,
            unchangedCsv: this.unchangedCsv,
            locale: localeOf(this.locale, this.getAttribute("lang")),
            timeZone: this.timeZone,
            labels: v.labels,
            theme: this.theme,
            height: this.height,
            limits: v.limits,
            importLimits: v.importLimits,
            fileName: this.fileName,
            label: this.label,
            tips: this.tips,
            storageKey: this.storageKey,
            dismissedTips: Array.isArray(v.dismissedTips) ? v.dismissedTips : undefined,
            onTipDismiss: this.#onTipDismiss,
            chartOptions: v.chartOptions,
            colorMap: v.colorMap,
            shareLink: this.shareLink,
            persistView: this.persistView,
            loading: this.loading,
            loadingIndicator: indicatorOf(this.loadingIndicator, this),
            fieldInfo: this.fieldInfo,
            zoneInfo: this.zoneInfo,
            settingInfo: this.settingInfo,
            help: this.help,
            docsUrl: this.docsUrl,
            helpLink: this.helpLink,
            helpTopics: v.helpTopics,
            source: this.sourceId ? { id: this.sourceId, name: this.sourceName } : undefined,
            sources: Array.isArray(v.sources) ? v.sources : undefined,
            schemaUrl: this.schemaUrl,
            grow: this.grow,
            // another value reaches the report, which ignores it with a warning
            fieldList: /** @type {any} */ (this.fieldList),
            zones: /** @type {any} */ (this.zones),
            onSourceSwitch: this.#onSourceSwitch,
            allowImport: this.allowImport,
            plugins: Array.isArray(v.plugins) ? v.plugins : undefined,
            onDataLoad: this.#onDataLoad,
            importWorker: this.#startImportWorker,
            server: this.serverUrl ? { url: this.serverUrl, source: this.serverSource ?? "", getToken: /** @type {any} */ (v.getToken), allowParams: paramNames(this.serverParams), refreshKey: this.#refreshes } : undefined,
            onServerState: this.#onServerState
        };
    }

    /** The import worker, from importWorkerUrl as it is when a file is read. */
    #startImportWorker = () => startImportWorker(/** @type {string | URL | null | undefined} */ (this.#values.importWorkerUrl));

    /** @param {PivotView} view */
    #onViewChange = (view) => {
        this.#lastView = view;
        emit(this, EVENTS.viewChange, { view });
    };

    /** @param {CellClick} cell */
    #onCellClick = (cell) => {
        emit(this, EVENTS.cellClick, cell);
    };

    /** @param {string} name @param {PivotView} view @param {{ scope: "shared" | "user", source?: TemplateSave["source"] }} where */
    #onSaveTemplate = (name, view, where) => request(this, EVENTS.templateSave, { name, view, scope: where.scope, source: where.source ?? null });

    /** @param {string} name @param {{ scope: "shared" | "user" }} where */
    #onDeleteTemplate = (name, where) => request(this, EVENTS.templateDelete, { name, scope: where.scope });

    /** @param {string} name @param {PivotView} view @param {{ source?: TemplatePublish["source"] }} [where] */
    #onPublishTemplate = (name, view, where) => request(this, EVENTS.templatePublish, { name, view, source: where?.source ?? null });

    /** @param {TipDismiss} change */
    #onTipDismiss = (change) => {
        emit(this, EVENTS.tipDismiss, change);
    };

    /** @param {SourceSwitch} request */
    #onSourceSwitch = (request) => {
        emit(this, EVENTS.sourceSwitch, request);
    };

    /** Every state of a report with a server: loading, ready, or why no rows came; never the token. @param {ServerState} state */
    #onServerState = (state) => emit(this, EVENTS.serverState, state);

    /** false (the file is not loaded) when a listener called preventDefault() on a load @param {DataLoad} load */
    #onDataLoad = (load) => emit(this, EVENTS.dataLoad, load, { cancelable: load.cause === "load" });

    /** false (no download, no copy) when a listener called preventDefault() @param {ExportFile} file */
    #onExport = (file) => emit(this, EVENTS.export, file, { cancelable: true });
}

/** Whether PivotReportElement itself is registered (a constructor is defined once per registry). */
let registered = false;

/**
 * Defines the element under a tag name (default "pivot-report"). A name that is already defined is
 * left alone, so loading the package twice does not throw; its constructor is returned, and a warning
 * names both versions when the definition is not this copy's.
 * @param {string} [name]
 * @returns {CustomElementConstructor | undefined} undefined without customElements (Node)
 */
export function define(name = TAG) {
    if (typeof customElements === "undefined") {
        return undefined;
    }
    const existing = customElements.get(name);
    if (existing) {
        if (existing !== PivotReportElement && !(existing.prototype instanceof PivotReportElement)) {
            const other = /** @type {any} */ (existing).version;
            console.warn(`<${name}> is defined already${typeof other === "string" ? ` by pivotkit-element ${other}` : " by another script"}; pivotkit-element ${VERSION} loaded again is not used for it`);
        }
        return existing;
    }
    const ctor = registered ? class extends PivotReportElement {} : PivotReportElement;
    customElements.define(name, ctor);
    registered = true;
    return ctor;
}
