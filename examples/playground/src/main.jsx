// The pivotkit playground: <PivotReport> with real public data (snapshots) and generated data, presets
// per data set (the real ones with field descriptions), a language and a theme switch, the shared
// views (the presets, and for endoflife.date the views of its OpenAPI document), the user's own views
// in the browser store (templateStore="browser"), views published as shared ones (the playground lets
// everyone publish, kept in this browser too: it has no server), and the engine timings of the last change. The report
// is controlled (view + onViewChange) and the page renders again on every timing, as a host like
// PowerShell Universal does: undo must survive that. The address is the share link: the data set and
// the start template in the query (?data=weather&start=<slug of the template's name>; these two are the
// playground's own), the current view in the fragment (#pivot-playground=..., pivotkit's share format,
// written on every change and read by the report through shareLink), so a reload keeps the view and
// "Copy link" copies all three. Each data set is a source (its key and label): views shared from one
// name it, and loading one made for another data set offers to switch to it.
import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { PivotReport } from "pivotkit-react";
import { toViewFile, viewFileName } from "pivotkit-core";
import { encodeViewLink } from "pivotkit-core/link";
import xlsxReader from "pivotkit-xlsx";
import "pivotkit-react/styles.css";
import "./playground.css";
import { DATASETS, REAL } from "./data.js";
import { withDescriptions } from "./descriptions.js";
import { sharedViews } from "./shared-views.js";

/* global PIVOTKIT_SITE_URL */

const SIZES = [2000, 4000, 100000];
// where the report's help links: on the docs site the playground is its folder playground/, so the
// links stay on that copy of the site (a preview too); served on its own, the published site
const DOCS_URL = /\/playground\/$/.test(location.pathname) ? new URL("../", location.href).href : PIVOTKIT_SITE_URL;
// every data set as a source the report can switch to (a view made for one names it)
const SOURCES = Object.keys(DATASETS).filter((k) => k !== "markup").map((k) => ({ id: k, name: DATASETS[k].label }));
const params = new URLSearchParams(location.search);
// the report's storageKey; its view is in the fragment under "pivot-<storageKey>" (pivotkit-react's rule)
const STORAGE_KEY = "playground";
// the report's help: its button and More's entry, unless ?help=off (none, More → Help) or ?help=more
const HELP = params.get("help") === "off" ? false : params.get("help") === "more" ? "more" : undefined;
// loading data (allowImport), on unless ?import=off: Excel workbooks with pivotkit-xlsx, CSV and JSON
// read in a module worker, nothing uploaded; ?import=off shows the report as a host without it does
const IMPORT = params.get("import") !== "off"
    ? { allowImport: true, plugins: [xlsxReader], importWorker: () => new Worker(new URL("./import-worker.js", import.meta.url), { type: "module" }) }
    : {};
const LINK_PARAM = `pivot-${STORAGE_KEY}`;

// the page's own texts in the report's two languages (the report has its own); the data sets' names
// and the start questions stay English (lang="en"): they are the data's, and the questions' slugs are
// in the address
const TEXTS = {
    en: {
        data: "Data",
        rows: "Rows",
        start: "Start",
        language: "Language",
        theme: "Theme",
        real: "Real data",
        generated: "Generated data",
        empty: "Empty report",
        themes: { auto: "Auto", light: "Light", dark: "Dark" },
        file: "Your file {file}, read in this browser: nothing is uploaded. Data → Back to original data shows the playground's again.",
        source: "Data:",
        asOf: ", as of {date}",
        pick: "Pick a question under Start, then change it.",
        generatedIntro: "Generated data with a fixed seed. Drag fields, click values, export.",
        help: "The report’s help (How do I…?, or only ? where its toolbar is short of room) shows each step."
    },
    de: {
        data: "Daten",
        rows: "Zeilen",
        start: "Start",
        language: "Sprache",
        theme: "Design",
        real: "Echte Daten",
        generated: "Erzeugte Daten",
        empty: "Leerer Bericht",
        themes: { auto: "Auto", light: "Hell", dark: "Dunkel" },
        file: "Die Datei {file}, in diesem Browser gelesen: nichts wird hochgeladen. Daten → Zurück zu den Originaldaten zeigt wieder die des Playgrounds.",
        source: "Daten:",
        asOf: ", Stand {date}",
        pick: "Unter Start eine Frage wählen, dann ändern.",
        generatedIntro: "Erzeugte Daten, fester Startwert. Felder ziehen, Werte anklicken, exportieren.",
        help: "Die Hilfe des Berichts (Wie geht …?, bei wenig Platz nur ?) zeigt jeden Schritt."
    }
};

/** A template's name as it stands in the address: "Which teams are slowest?" -> "which-teams-are-slowest". */
const slug = (name) => name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/**
 * The start template from the address: start=<slug>, else preset=<n> (its place in the list), -1 for
 * "Empty report" (start=empty or empty), else the first.
 */
function startOf(presets) {
    if (params.has("empty") || params.get("start") === "empty") return -1;
    const bySlug = params.has("start") ? presets.findIndex((p) => slug(p.name) === params.get("start")) : -1;
    if (bySlug >= 0) return bySlug;
    const n = Number(params.get("preset") ?? 0) || 0;
    return Math.max(0, Math.min(presets.length - 1, n));
}

/** The page's address with other query parameters (null removes one) and, optionally, without the view. */
function address(query, { keepView = true } = {}) {
    const url = new URL(location.href);
    for (const [k, v] of Object.entries(query)) {
        if (v === null) url.searchParams.delete(k);
        else url.searchParams.set(k, String(v));
    }
    if (!keepView) url.hash = withoutView(url.hash);
    return url.toString();
}

/** A fragment without the view's entry; every other entry stays as it is. */
function withoutView(hash) {
    return hash.replace(/^#/, "").split("&").filter((e) => e && !e.startsWith(`${LINK_PARAM}=`)).join("&");
}

/** Writes the view into the fragment without a new history entry: reload keeps it, the address shares it. */
function writeView(view, sourceId) {
    let text;
    try {
        // the link profile of a view file, as "Copy link" writes it
        text = encodeViewLink(toViewFile(view, { source: { id: sourceId } }, { link: true }));
    } catch {
        // too large for a link (long filter lists): the address keeps no view
        text = null;
    }
    // only the view's entry changes; the rest of the fragment stays as it is (pivotkit's rule)
    const kept = withoutView(location.hash);
    const hash = [kept, text ? `${LINK_PARAM}=${text}` : ""].filter(Boolean).join("&");
    history.replaceState(history.state, "", `${location.pathname}${location.search}${hash ? `#${hash}` : ""}`);
}
// ?height=480: the report at a fixed height in px, as a host card gives it (else the window's height);
// ?grow=on lets it grow past that height when it needs more (the default of a report without a height)
const fixedHeight = /^\d{3,4}$/.test(params.get("height") ?? "") ? Number(params.get("height")) : null;
const grow = params.get("grow") === "on" ? "on" : undefined;

function stored(key, fallback) {
    try {
        const v = localStorage.getItem(key);
        return v === null ? fallback : JSON.parse(v);
    } catch {
        return fallback;
    }
}

function store(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // private mode or storage switched off: published views last for this page only
    }
}

/** The last engine timings from the performance timeline (pivotkit:encode, :computePivot, :toGrid). */
function useTimings() {
    const [t, setT] = useState({});
    useEffect(() => {
        if (typeof PerformanceObserver !== "function") return undefined;
        const po = new PerformanceObserver((list) => {
            const next = {};
            for (const e of list.getEntries()) {
                if (e.name.startsWith("pivotkit:")) next[e.name.slice(9)] = e.duration;
            }
            setT((old) => ({ ...old, ...next }));
        });
        po.observe({ type: "measure", buffered: true });
        return () => po.disconnect();
    }, []);
    return t;
}

const later = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * The rows of a data set: generated ones at once, a real one's snapshot after its chunk has loaded
 * (null until then), with the day the snapshot was fetched (null for generated data).
 */
function useRows(dataset, size) {
    const set = DATASETS[dataset];
    const generated = useMemo(() => (set.make ? set.make(size) : null), [set, size]);
    const [loaded, setLoaded] = useState({ dataset: null, rows: null, fetched: null });
    useEffect(() => {
        if (!set.load) return undefined;
        let live = true;
        set.load().then(({ rows, fetched }) => {
            if (live) setLoaded({ dataset, rows, fetched });
        });
        return () => {
            live = false;
        };
    }, [set, dataset]);
    if (set.make) return { rows: generated, fetched: null };
    return loaded.dataset === dataset ? { rows: loaded.rows, fetched: loaded.fetched } : { rows: null, fetched: null };
}

/** The report with its view in this page's state, as a host keeps a saved view, and in the address. */
function Report({ start, ...props }) {
    const [view, setView] = useState(start);
    const change = (next) => {
        setView(next);
        writeView(next, props.source?.id);
    };
    return <PivotReport view={view} onViewChange={change} {...props} />;
}

function App() {
    const [dataset, setDataset] = useState(Object.hasOwn(DATASETS, params.get("data") ?? "") ? params.get("data") : "tickets");
    const [size, setSize] = useState(SIZES.includes(Number(params.get("rows"))) ? Number(params.get("rows")) : 4000);
    const [lang, setLang] = useState(params.get("lang") === "de" ? "de" : "en");
    const [theme, setTheme] = useState(["light", "dark"].includes(params.get("theme")) ? params.get("theme") : "auto");
    const [preset, setPreset] = useState(() => startOf(DATASETS[dataset].presets));
    // a view loaded for another data set ("Switch to … and load"): the report starts on it there
    const [switched, setSwitched] = useState(null);
    // views published as shared ones: a host keeps them on its server, the playground in this browser
    const [published, setPublished] = useState(() => stored(`pivotkit-published-${dataset}`, []));
    const [lastClick, setLastClick] = useState(null);
    const [lastLoad, setLastLoad] = useState(null);
    // the name of a file loaded into the report (onDataLoad), null while the data set shows: the top
    // bar names it, the data set's start view and shared views go, files are named after it (#295)
    const [file, setFile] = useState(null);
    const timings = useTimings();

    const { rows, fetched } = useRows(dataset, size);
    const { presets, source } = DATASETS[dataset];
    // the host decides what can be deleted: the published views (the playground's user is its admin),
    // not the presets; the user's own views are the report's browser store. A view published under a
    // preset's name (Save on a shared view) takes the preset's place until it is deleted
    const templates = useMemo(() => file !== null ? [] : [...sharedViews(dataset, presets).filter((p) => !published.some((t) => t.name === p.name)), ...published.map((t) => ({ ...t, scope: "shared", deletable: true }))], [dataset, presets, published, file]);
    const start = switched?.dataset === dataset ? switched.view : preset >= 0 ? presets[preset].view : undefined;
    // the address says which data and template the report starts from, in words (the view stays)
    const startName = preset >= 0 ? slug(presets[preset].name) : "empty";
    useEffect(() => {
        history.replaceState(history.state, "", address({ data: dataset, start: startName, preset: null, empty: null }));
    }, [dataset, startName]);
    // Copy link: this page with the data set and the start (and the generated rows), the view is added
    // by the report; the language, theme and height stay the viewer's own
    // (the rest of the fragment, a hash route say, stays in the link as the report keeps it)
    const routeHash = withoutView(location.hash);
    const shareUrl = `${location.origin}${location.pathname}?${new URLSearchParams({ data: dataset, start: startName, ...(DATASETS[dataset].make ? { rows: String(size) } : {}) })}${routeHash ? `#${routeHash}` : ""}`;

    useEffect(() => {
        // the host page's theme, as PowerShell Universal sets it; "auto" leaves it to the system
        if (theme === "auto") document.documentElement.removeAttribute("data-theme");
        else document.documentElement.setAttribute("data-theme", theme);
    }, [theme]);

    // asynchronous, as a host that keeps shared views on a server: the report waits for the promise
    const publishTemplate = async (name, view) => {
        await later(30);
        const next = [...published.filter((t) => t.name !== name), { name, view }];
        setPublished(next);
        store(`pivotkit-published-${dataset}`, next);
    };
    // only published views are the host's to delete (the browser store deletes the user's own)
    const deleteTemplate = async (name, { scope }) => {
        await later(30);
        if (scope === "shared") {
            const next = published.filter((t) => t.name !== name);
            setPublished(next);
            store(`pivotkit-published-${dataset}`, next);
        }
    };
    const ms = (k) => (timings[k] === undefined ? "–" : `${timings[k].toFixed(1)} ms`);
    const t = TEXTS[lang];
    const locale = lang === "de" ? "de-DE" : "en-US";

    return (
        <div className={source?.credit && file === null ? "pg pg-has-credit" : "pg"} lang={lang}>
            <header className="pg-head">
                <div className="pg-title">
                    <img className="pg-logo" src="./icon.svg" alt="" width="34" height="34" />
                    <div>
                        <h1>pivotkit playground</h1>
                        {file !== null ? (
                            <p data-testid="pg-file">{t.file.replace("{file}", () => file)}</p>
                        ) : source ? (
                            <p data-testid="pg-source">
                                {t.source} <a href={source.href} target="_blank" rel="noopener">{source.text}</a>, <a href={source.licenceHref} target="_blank" rel="noopener">{source.licence}</a>
                                {fetched ? <span data-testid="pg-as-of">{t.asOf.replace("{date}", fetched)}</span> : null}. {t.pick} {t.help}
                                {source.credit ? <small className="pg-credit" data-testid="pg-credit">{source.credit}</small> : null}
                            </p>
                        ) : (
                            <p>{t.generatedIntro} {t.help}</p>
                        )}
                    </div>
                </div>
                <div className="pg-controls">
                    <label>
                        {t.data}
                        <select value={file !== null ? "" : dataset} onChange={(e) => { history.replaceState(history.state, "", address({ data: e.target.value, start: null, preset: null, rows: null, empty: null }, { keepView: false })); setDataset(e.target.value); setPreset(0); setSwitched(null); setPublished(stored(`pivotkit-published-${e.target.value}`, [])); setFile(null); }} data-testid="pg-dataset">
                            {file !== null ? <option value="" disabled>{file}</option> : null}
                            <optgroup label={t.real}>
                                {Object.keys(REAL).map((k) => <option key={k} value={k} lang="en">{DATASETS[k].label}</option>)}
                            </optgroup>
                            <optgroup label={t.generated}>
                                {["tickets", "sales", "assets"].map((k) => <option key={k} value={k} lang="en">{DATASETS[k].label}</option>)}
                            </optgroup>
                        </select>
                    </label>
                    {DATASETS[dataset].make && file === null ? (
                        <label>
                            {t.rows}
                            <select value={size} onChange={(e) => { history.replaceState(history.state, "", address({ rows: e.target.value }, { keepView: false })); setSize(Number(e.target.value)); }} data-testid="pg-size">
                                {SIZES.map((s) => <option key={s} value={s}>{s.toLocaleString(locale)}</option>)}
                            </select>
                        </label>
                    ) : null}
                    {file !== null ? null : <label className="pg-wide">
                        {t.start}
                        <select value={preset} onChange={(e) => { const p = Number(e.target.value); history.replaceState(history.state, "", address({ start: p < 0 ? "empty" : slug(presets[p].name), preset: null, empty: null }, { keepView: false })); setPreset(p); setSwitched(null); }} data-testid="pg-preset">
                            <option value={-1}>{t.empty}</option>
                            {presets.map((p, i) => <option key={p.name} value={i} lang="en">{p.name}</option>)}
                        </select>
                    </label>}
                    <label className="pg-wide">
                        {t.language}
                        <select value={lang} onChange={(e) => setLang(e.target.value)} data-testid="pg-lang">
                            <option value="en">English</option>
                            <option value="de">Deutsch</option>
                        </select>
                    </label>
                    <label className="pg-wide">
                        {t.theme}
                        <select value={theme} onChange={(e) => setTheme(e.target.value)} data-testid="pg-theme">
                            {Object.entries(t.themes).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                        </select>
                    </label>
                </div>
            </header>
            {/* while a real data set's snapshot loads, the report shows its skeleton (loading) */}
            <Report
                key={`${dataset}:${size}:${preset}:${switched?.n ?? 0}`}
                source={{ id: dataset, name: DATASETS[dataset].label }}
                sources={SOURCES}
                onSourceSwitch={({ source: to, view }) => {
                    if (!Object.hasOwn(DATASETS, to.id)) return;
                    history.replaceState(history.state, "", address({ data: to.id, start: "empty", preset: null, rows: null, empty: null }, { keepView: false }));
                    setSwitched((old) => ({ dataset: to.id, view, n: (old?.n ?? 0) + 1 }));
                    setDataset(to.id);
                    setPreset(-1);
                    setPublished(stored(`pivotkit-published-${to.id}`, []));
                }}
                start={start}
                data={rows ?? []}
                loading={!rows}
                templates={templates}
                templateStore="browser"
                onDeleteTemplate={deleteTemplate}
                canPublish
                onPublishTemplate={publishTemplate}
                fieldDefaults={withDescriptions(DATASETS[dataset].fieldDefaults, dataset)}
                storageKey={STORAGE_KEY}
                shareLink={shareUrl}
                help={HELP}
                docsUrl={DOCS_URL}
                onCellClick={(c) => setLastClick({ row: c.row, col: c.col, count: c.count })}
                locale={locale}
                height={fixedHeight ?? "calc(100vh - var(--pg-head-h))"}
                grow={grow}
                className={fixedHeight ? "pg-fixed" : undefined}
                fileName={file !== null ? viewFileName(file).replace(/\.pivotkit\.json$/, "") : `pivotkit-${dataset}`}
                // Export → Source data: the rows a view file renders again on the command line
                exportData
                {...IMPORT}
                onDataLoad={(d) => {
                    setLastLoad({ cause: d.cause, name: d.source?.name ?? null, rows: d.rows, columns: d.columns.length });
                    setFile(d.file ? d.file.name : null);
                }}
            />
            <footer className="pg-foot" aria-live="off">
                <span data-testid="pg-timings">encode {ms("encode")} · computePivot {ms("computePivot")} · toGrid {ms("toGrid")}</span>
                <span data-testid="pg-last-click">{lastClick ? `onCellClick: ${JSON.stringify(lastClick.row)} × ${JSON.stringify(lastClick.col)}, ${lastClick.count} rows` : ""}</span>
                <span data-testid="pg-last-load">{lastLoad ? `onDataLoad: ${lastLoad.cause}, ${lastLoad.name ?? "the playground's data"}, ${lastLoad.rows} rows, ${lastLoad.columns} columns` : ""}</span>
            </footer>
        </div>
    );
}

// the React the page runs on, for the browser test of the React 19 job
window.__pivotkitReact = React.version;
createRoot(document.getElementById("app")).render(<App />);
