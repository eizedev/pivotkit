/*
 * The questions of the report's "How do I…?" help as data: each with its group, its question and
 * steps in English and German, the docs page that owns the topic, and what "Show me" marks
 * (help-show.js). The help's own words are HELP_TEXTS. Loaded with the help (help-module.js), not in
 * the first load.
 *
 * Steps name the report's controls by their labels: `{rows}`, `{filter}` and the other names of
 * helpNames() come from labels.js and menu-labels.js in the report's language, so a step never names
 * a control by a word the control does not show. test/help.test.js fails on a name it cannot fill.
 * A step with `needs` shows only where the host offers that feature.
 *
 * The host's `helpTopics` picks the built-in questions and adds its own (helpTopicsOf): an own
 * question has its answer as text, and "Show me" only where it names an element of the page by its
 * id (`show`, help-show.js: hostElement). The list shows the first HELP_LIST questions; the search
 * finds the rest (helpList).
 */

import { fill } from "./labels.js";
import { warnOnce } from "./warn-once.js";

/** @typedef {{ en: string, de: string }} Text */
/** @typedef {{ en: string, de: string, needs?: "save" | "link" }} Step */
/**
 * @typedef {object} HelpTopic
 * @property {string} id
 * @property {"fields" | "filter" | "calculate" | "output"} group
 * @property {Text} question
 * @property {Step[]} steps
 * @property {string} docs  the page under docs/ and its heading anchor (tests/help-docs.test.js checks both)
 * @property {"drillDown" | "share" | "import"} [needs]  shown only where the report offers it
 */

/** The groups of the list, in order. */
export const HELP_GROUPS = Object.freeze(["fields", "filter", "calculate", "output"]);

/** The help's own words. */
export const HELP_TEXTS = Object.freeze({
    en: {
        search: "Search the questions",
        nothing: "No question matches.",
        groups: { general: "General", fields: "Fields", filter: "Filter and sort", calculate: "Calculate", output: "Chart, details, export" },
        more: "Search to find more questions.",
        showMe: "Show me",
        readMore: "Read more in the docs",
        newTab: "(opens in a new tab)",
        noAxis: "There is no field in {rows} or {columns} yet. Add one first.",
        noRows: "There is no field in {rows} yet. Add one first.",
        noValue: "There is no value in {values} yet. Add one first.",
        noDate: "This data has no date field.",
        noDateAxis: "There is no date field in {rows} or {columns} yet. Add one first.",
        noField: "This report has no fields.",
        noTarget: "There is nothing to show on this page.",
        moved: "Help is now under {more}."
    },
    de: {
        search: "Fragen durchsuchen",
        nothing: "Keine Frage passt.",
        groups: { general: "Allgemein", fields: "Felder", filter: "Filtern und sortieren", calculate: "Berechnen", output: "Diagramm, Details, Export" },
        more: "Weitere Fragen findest du über die Suche.",
        showMe: "Zeig es mir",
        readMore: "Mehr in der Doku (Englisch)",
        newTab: "(öffnet in einem neuen Tab)",
        noAxis: "In {rows} oder {columns} steht noch kein Feld. Füge zuerst eines hinzu.",
        noRows: "In {rows} steht noch kein Feld. Füge zuerst eines hinzu.",
        noValue: "In {values} steht noch kein Wert. Füge zuerst einen hinzu.",
        noDate: "Diese Daten haben kein Datumsfeld.",
        noDateAxis: "In {rows} oder {columns} steht noch kein Datumsfeld. Füge zuerst eines hinzu.",
        noField: "Dieser Bericht hat keine Felder.",
        noTarget: "Auf dieser Seite gibt es dazu nichts zu zeigen.",
        moved: "Die Hilfe ist jetzt unter {more}."
    }
});

/** @type {ReadonlyArray<HelpTopic>} */
export const HELP_TOPICS = Object.freeze([
    {
        id: "add-field",
        group: "fields",
        question: { en: "How do I add a field?", de: "Wie füge ich ein Feld hinzu?" },
        steps: [
            { en: "Drag a field from the field list into {rows}, {columns} or {values}.", de: "Ziehe ein Feld aus der Feldliste in {rows}, {columns} oder {values}." },
            { en: "Or open “{optionsFor}” (⋯) next to the field and choose “{addToRows}”.", de: "Oder öffne „{optionsFor}“ (⋯) neben dem Feld und wähle „{addToRows}“." }
        ],
        docs: "use/fields.md#adding-fields"
    },
    {
        id: "filter",
        group: "filter",
        question: { en: "How do I filter?", de: "Wie filtere ich?" },
        steps: [
            { en: "Click a field in {rows} or {columns}: its menu opens.", de: "Klicke auf ein Feld in {rows} oder {columns}: Sein Menü öffnet sich." },
            { en: "Choose “{filter}”.", de: "Wähle „{filter}“." },
            { en: "Untick the values to leave out. Each change applies at once, and {undo} takes it back.", de: "Entferne die Haken bei den Werten, die wegfallen sollen. Jede Änderung gilt sofort, {undo} nimmt sie zurück." }
        ],
        docs: "use/filters.md#filter-by-values"
    },
    {
        id: "date-range",
        group: "filter",
        question: { en: "How do I show only a date range?", de: "Wie zeige ich nur einen Zeitraum?" },
        steps: [
            { en: "Click a date field in {rows} or {columns}: its menu opens.", de: "Klicke auf ein Datumsfeld in {rows} oder {columns}: Sein Menü öffnet sich." },
            { en: "Choose “{filter}”, then a choice under “{quickChoices}”, such as the last 3 months.", de: "Wähle „{filter}“ und dann unter „{quickChoices}“ etwa die letzten 3 Monate." },
            { en: "Is the date not in the report? Open “{optionsFor}” (⋯) in the field list and choose “{addToFilters}”.", de: "Steht das Datum nicht im Bericht? Öffne „{optionsFor}“ (⋯) in der Feldliste und wähle „{addToFilters}“." }
        ],
        docs: "use/filters.md#quick-choices-for-dates"
    },
    {
        id: "top-n",
        group: "filter",
        question: { en: "How do I show only the top 10?", de: "Wie zeige ich nur die obersten 10?" },
        steps: [
            { en: "Click a field in {rows}: its menu opens.", de: "Klicke auf ein Feld in {rows}: Sein Menü öffnet sich." },
            { en: "Choose “{topItems}”, then “{top10}” or a count of your own.", de: "Wähle „{topItems}“ und dann „{top10}“ oder eine eigene Anzahl." }
        ],
        docs: "use/filters.md#top-n"
    },
    {
        id: "sort-value",
        group: "filter",
        question: { en: "How do I sort by a value?", de: "Wie sortiere ich nach einem Wert?" },
        steps: [
            { en: "Click a field in {rows} or {columns}: its menu opens.", de: "Klicke auf ein Feld in {rows} oder {columns}: Sein Menü öffnet sich." },
            { en: "Choose “{sortByValue}”.", de: "Wähle „{sortByValue}“." },
            { en: "Or click the header of a value's column in the table.", de: "Oder klicke in der Tabelle auf den Kopf der Spalte eines Werts." }
        ],
        docs: "use/filters.md#sorting"
    },
    {
        id: "percent",
        group: "calculate",
        question: { en: "How do I show percentages?", de: "Wie zeige ich Prozente?" },
        steps: [
            { en: "Click a value in {values}: its menu opens.", de: "Klicke auf einen Wert in {values}: Sein Menü öffnet sich." },
            { en: "Choose “{showAs}”, then “{grandTotal}”.", de: "Wähle „{showAs}“ und dann „{grandTotal}“." }
        ],
        docs: "use/values.md#show-as"
    },
    {
        id: "group-dates",
        group: "calculate",
        question: { en: "How do I group dates by month or year?", de: "Wie fasse ich Daten nach Monat oder Jahr zusammen?" },
        steps: [
            { en: "Click a date field in {rows} or {columns}: its menu opens.", de: "Klicke auf ein Datumsfeld in {rows} oder {columns}: Sein Menü öffnet sich." },
            { en: "Choose “{group}”, then a unit such as months or years.", de: "Wähle „{group}“ und dann eine Einheit wie Monate oder Jahre." }
        ],
        docs: "use/values.md#dates-and-number-ranges"
    },
    {
        id: "chart",
        group: "output",
        question: { en: "How do I make a chart?", de: "Wie mache ich ein Diagramm?" },
        steps: [
            { en: "Switch to the tab “{chart}”, or on a wide report “{both}”.", de: "Wechsle zum Tab „{chart}“, auf einem breiten Bericht auch „{both}“." },
            { en: "Open “{chartSettings}” and pick a chart type under “{chartType}”.", de: "Öffne „{chartSettings}“ und wähle unter „{chartType}“ eine Art." }
        ],
        docs: "use/charts.md#chart-types"
    },
    {
        id: "drill-down",
        group: "output",
        question: { en: "Which rows are behind a number?", de: "Welche Zeilen stecken hinter einer Zahl?" },
        steps: [
            { en: "Click a number in the table, or move to it with the arrow keys and press Enter.", de: "Klicke auf eine Zahl in der Tabelle, oder gehe mit den Pfeiltasten hin und drücke Enter." },
            { en: "The panel “{drillTitle}” lists them.", de: "Der Bereich „{drillTitle}“ listet sie auf." }
        ],
        docs: "use/drill-down.md#open-and-close-the-panel",
        needs: "drillDown"
    },
    {
        id: "export",
        group: "output",
        question: { en: "How do I export to Excel?", de: "Wie exportiere ich nach Excel?" },
        steps: [
            { en: "Open “{exportLabel}” and choose “{xlsx}”.", de: "Öffne „{exportLabel}“ und wähle „{xlsx}“." },
            { en: "The same menu has CSV, a web page, printing and the chart as a picture.", de: "Im selben Menü gibt es CSV, eine Webseite, Drucken und das Diagramm als Bild." }
        ],
        docs: "use/export.md#what-each-one-holds"
    },
    {
        id: "share",
        group: "output",
        question: { en: "How do I save or share a view?", de: "Wie speichere oder teile ich eine Ansicht?" },
        steps: [
            { en: "Open “{views}” and choose “{saveView}…” to keep this view.", de: "Öffne „{views}“ und wähle „{saveView}…“, um diese Ansicht zu behalten.", needs: "save" },
            { en: "“{copyLink}” under “{views}” copies an address that opens the same report.", de: "„{copyLink}“ unter „{views}“ kopiert eine Adresse, die denselben Bericht öffnet.", needs: "link" }
        ],
        docs: "use/views.md#share-a-view",
        needs: "share"
    },
    {
        id: "load-data",
        group: "output",
        question: { en: "How do I use my own file?", de: "Wie nutze ich meine eigene Datei?" },
        steps: [
            { en: "Drop a CSV, JSON or Excel file onto the report, or open “{data}” and choose “{loadData}”.", de: "Ziehe eine CSV-, JSON- oder Excel-Datei auf den Bericht, oder öffne „{data}“ und wähle „{loadData}“." },
            { en: "The file is read in this browser. Nothing is uploaded.", de: "Die Datei wird in diesem Browser gelesen. Nichts wird hochgeladen." }
        ],
        docs: "use/load-data.md#load-a-file",
        needs: "import"
    }
]);

/**
 * The names a step may use, from the report's labels with the menus' texts: what each control shows.
 * @param {any} labels
 * @param {string} field  the field a step is about, for "Options for {field}"
 */
export function helpNames(labels, field) {
    const zone = (z) => fill(labels.addTo, { zone: labels.zones[z] });
    return {
        rows: labels.zones.rows,
        columns: labels.zones.cols,
        values: labels.zones.values,
        optionsFor: fill(labels.fieldMenu, { field }),
        addToRows: zone("rows"),
        addToFilters: zone("filters"),
        filter: labels.filterTopic,
        undo: labels.undo,
        quickChoices: labels.quickTitle,
        topItems: labels.topN,
        top10: fill(labels.topBadge, { count: 10 }),
        sortByValue: labels.sortByValue,
        showAs: labels.showAs,
        grandTotal: labels.showAsNames?.percentOfGrandTotal,
        group: labels.groupTopic,
        chart: labels.chart,
        both: labels.both,
        chartSettings: labels.chartSettings,
        chartType: labels.chartType,
        drillTitle: labels.drillTitle,
        exportLabel: labels.exportLabel,
        xlsx: labels.exportXlsx,
        views: labels.views,
        saveView: labels.saveView,
        copyLink: labels.copyLink,
        data: labels.data,
        loadData: labels.loadData
    };
}

/**
 * A text of the help with its names filled in.
 * @param {string} text
 * @param {Record<string, string>} names
 */
export const helpText = (text, names) => fill(text, names);

/**
 * The most questions the list shows; the search finds the rest. Every built-in question fits
 * (test/help.test.js), so a report without own questions lists them all.
 */
export const HELP_LIST = 12;

/** The most own questions of a host, and the longest texts of one. */
export const OWN_LIMITS = Object.freeze({ count: 50, id: 64, question: 200, answer: 2000, group: 60 });

/**
 * @typedef {string | { en: string, de?: string }} HelpText  one text for every language, or English and German
 * @typedef {object} HelpTopicInput  a question of the host's own
 * @property {string} id  letters, digits, "-" and "_"; not a built-in question's id
 * @property {HelpText} question
 * @property {HelpText} answer  shown as text; a line break starts a paragraph
 * @property {HelpText} [group]  a heading of its own, or a built-in group's id; without it "General"
 * @property {string | false} [docs]  the address "Read more" opens, or false for none
 * @property {{ target: string, text?: HelpText }} [show]  "Show me" rings the page's element with the id `target` (like `id`) and its card says `text`, else the answer's first paragraph
 * @typedef {{ builtIn?: boolean | string[], own?: HelpTopicInput[] }} HelpTopicsInput
 * @typedef {{ target: string, text: Text | null }} OwnShow
 * @typedef {{ id: string, own: true, group: string | Text, question: Text, answer: Text, docs?: string | false, show?: OwnShow }} OwnTopic
 */

/** The help's own test ids after "help-" (help-*.jsx), which no question may take. */
export const HELP_RESERVED = Object.freeze(["shortcuts", "search", "list", "more", "nothing", "panel", "title", "back", "steps", "answer", "none", "show", "card", "moved", "in-toolbar", "ring", "docs"]);

/** Markup in a host's text ("<" and a letter, "/", "!" or "?"): the help shows text as it is, so a tag would show as written. */
const MARKUP = /<[a-z!/?]/i;

/**
 * A host's text as { en, de } (one text for both, or `de` taken from `en`), or null where it is not
 * 1 to `max` characters of text without markup.
 * @param {any} value
 * @param {number} max
 * @returns {Text | null}
 */
function hostText(value, max) {
    const text = typeof value === "string" ? { en: value, de: value } : { en: value?.en, de: value?.de ?? value?.en };
    return [text.en, text.de].every((t) => typeof t === "string" && t.trim() && t.length <= max && !MARKUP.test(t)) ? text : null;
}

/** One id: what an own question's `id` and its `show.target` may be. */
const ID = /^[\w-]+$/;

/** Whether a value is an id of 1 to OWN_LIMITS.id letters, digits, "-" or "_". @param {unknown} value */
const isId = (value) => typeof value === "string" && ID.test(value) && value.length <= OWN_LIMITS.id;

/**
 * An own question's `show` checked: { target, text } (text null: the answer's), or null where it is
 * wrong. Only an id, never a selector: the report looks it up with getElementById.
 * @param {any} show
 * @returns {OwnShow | null}
 */
function ownShow(show) {
    const text = show?.text === undefined ? null : hostText(show.text, OWN_LIMITS.question);
    return isId(show?.target) && (show.text === undefined || text) ? { target: show.target, text } : null;
}

/**
 * An own question checked, or what is wrong with it.
 * @param {any} entry
 * @param {Set<string>} taken  the ids so far
 * @returns {OwnTopic | string}
 */
function ownTopic(entry, taken) {
    const { id, group = "general", docs, show } = entry ?? {};
    if (!isId(id)) {
        return `id must be 1 to ${OWN_LIMITS.id} letters, digits, "-" or "_"`;
    }
    if (taken.has(id)) {
        return `id "${id}" is taken: by a built-in question, a part of the help or an own question before it`;
    }
    const topic = {
        id,
        own: /** @type {const} */ (true),
        group: typeof group === "string" && Object.hasOwn(HELP_TEXTS.en.groups, group) ? group : hostText(group, OWN_LIMITS.group),
        question: hostText(entry.question, OWN_LIMITS.question),
        answer: hostText(entry.answer, OWN_LIMITS.answer),
        docs
    };
    const wrong = /** @type {Array<"group" | "question" | "answer">} */ (["question", "answer", "group"]).find((key) => !topic[key]);
    if (wrong) {
        return `${wrong} must be 1 to ${OWN_LIMITS[wrong]} characters of text or { en, de }, without markup${wrong === "group" ? ", or a built-in group's id" : ""}`;
    }
    if (docs !== undefined && docs !== false && typeof docs !== "string") {
        return "docs must be an address or false";
    }
    if (show === undefined) {
        return /** @type {OwnTopic} */ (topic);
    }
    const checked = ownShow(show);
    return checked ? /** @type {OwnTopic} */ ({ ...topic, show: checked }) : `show must be { target, text? }: target an element's id of 1 to ${OWN_LIMITS.id} letters, digits, "-" or "_", text 1 to ${OWN_LIMITS.question} characters of text or { en, de }, without markup`;
}

/**
 * What the card of an own question's "Show me" says: its `show.text`, else the answer's first
 * paragraph, cut after a word to the length of a question (OWN_LIMITS.question) with "…".
 * @param {OwnTopic & { show: OwnShow }} topic
 * @param {"en" | "de"} lang
 */
export function ownCardText(topic, lang) {
    if (topic.show.text) {
        return topic.show.text[lang];
    }
    const first = topic.answer[lang].split(/\n+/).find((line) => line.trim()) ?? "";
    if (first.length <= OWN_LIMITS.question) {
        return first;
    }
    const cut = first.lastIndexOf(" ", OWN_LIMITS.question - 1);
    return `${first.slice(0, cut > 0 ? cut : OWN_LIMITS.question - 1)}…`;
}

/**
 * The questions of the help for the host's `helpTopics`: its own first, then the built-in ones
 * (`builtIn`: true all, false none, a list only those). What is wrong is left out and said once in
 * the console; a wrong shape gives the built-in questions.
 * @param {unknown} input
 * @returns {Array<HelpTopic | OwnTopic>}
 */
export function helpTopicsOf(input) {
    const warn = (/** @type {string} */ text) => warnOnce(`pivotkit: helpTopics${text}`);
    const shaped = input === undefined || input === null || (typeof input === "object" && !Array.isArray(input));
    if (!shaped) {
        warn(" must be { builtIn, own }; the built-in questions show");
    }
    let { builtIn = true, own = [] } = shaped ? /** @type {any} */ (input ?? {}) : {};
    if (typeof builtIn !== "boolean" && !Array.isArray(builtIn)) {
        warn(".builtIn must be true, false or a list of ids; every built-in question shows");
        builtIn = true;
    }
    if (!Array.isArray(own)) {
        warn(".own must be a list of questions");
        own = [];
    }
    for (const id of Array.isArray(builtIn) ? builtIn : []) {
        if (!HELP_TOPICS.some((t) => t.id === id)) {
            warn(`.builtIn has no question "${id}"`);
        }
    }
    if (own.length > OWN_LIMITS.count) {
        warn(`.own holds more than ${OWN_LIMITS.count} questions; the first ${OWN_LIMITS.count} show`);
    }
    // the built-in ids, and the help's own parts: a row's test id is help-<id>
    const taken = new Set([...HELP_RESERVED, ...HELP_TOPICS.map((t) => t.id)]);
    /** @type {OwnTopic[]} */
    const mine = [];
    own.slice(0, OWN_LIMITS.count).forEach((entry, i) => {
        const topic = ownTopic(entry, taken);
        if (typeof topic === "string") {
            warn(`.own[${i}]${typeof entry?.id === "string" ? ` "${entry.id.slice(0, OWN_LIMITS.id)}"` : ""} is left out: ${topic}`);
        } else {
            taken.add(topic.id);
            mine.push(topic);
        }
    });
    return [...mine, ...HELP_TOPICS.filter((t) => builtIn === true || (Array.isArray(builtIn) && builtIn.includes(t.id)))];
}

/**
 * The list for what is searched: the questions whose text holds it, in sections by group in the
 * order of their first question, at most HELP_LIST of them; `more`: more questions match.
 * @param {Array<HelpTopic | OwnTopic>} topics
 * @param {string} query
 * @param {"en" | "de"} lang
 */
export function helpList(topics, query, lang) {
    const words = query.trim().toLocaleLowerCase(lang);
    /** @type {Map<string, Array<HelpTopic | OwnTopic>>} */
    const groups = new Map();
    for (const topic of topics) {
        if (topic.question[lang].toLocaleLowerCase(lang).includes(words)) {
            const key = typeof topic.group === "string" ? topic.group : `:${topic.group.en}`;
            groups.set(key, [...(groups.get(key) ?? []), topic]);
        }
    }
    let room = HELP_LIST;
    const sections = [...groups].map(([key, list]) => {
        const shown = list.slice(0, Math.max(room, 0));
        room -= list.length;
        return { key, title: list[0].group, topics: shown };
    });
    return { sections: sections.filter((s) => s.topics.length), more: room < 0 };
}

/**
 * The address of a topic's docs. A built-in topic: the host's `docsUrl` - a base address (the page's
 * path and anchor follow it), a function of the topic's id, or false for none - else the pivotkit
 * docs site. An own topic: its own `docs`, else the host's function, else none. Only an http(s)
 * address, or one relative to the page, is a link; anything else (javascript:) gives none.
 * @param {HelpTopic | OwnTopic} topic
 * @param {string | ((id: string) => unknown) | false | undefined} docsUrl
 * @param {string} site  the pivotkit docs site, with a trailing slash
 * @returns {string | null}
 */
export function docsHref(topic, docsUrl, site) {
    const fromHost = typeof docsUrl === "function" ? docsUrl(topic.id) : null;
    let href;
    if ("own" in topic) {
        href = topic.docs ?? fromHost;
    } else if (docsUrl !== false) {
        const [page, anchor] = topic.docs.split("#");
        const path = `${page.replace(/(^|\/)index\.md$/, "$1").replace(/\.md$/, "/")}#${anchor}`;
        href = typeof docsUrl === "function" ? fromHost : `${(typeof docsUrl === "string" && docsUrl.trim() ? docsUrl.trim() : site).replace(/\/?$/, "/")}${path}`;
    }
    if (typeof href !== "string") {
        return null;
    }
    try {
        return /^https?:$/.test(new URL(href, "https://relative.invalid/").protocol) ? href : null;
    } catch {
        return null;
    }
}
