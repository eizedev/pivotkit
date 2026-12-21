/*
 * The import UI's part of the report: what the report renders through it once it is loaded (the file
 * input, the drop overlay, the dialog of the file being read, the Data menu's panel, the source line)
 * and what a file picked or dropped, or text pasted, starts. The report keeps only its state and hands it in as one
 * object (`ImportApi`), so its first load holds no more than the Data button, the drop handler and the
 * state; everything here loads on first use (lazy-import.js).
 */

import React from "react";
import { DataPanel, DropOverlay, ImportDialog, SourceLine as Line } from "./import-ui.jsx";
import { importLabels } from "./import-labels.js";
import { acceptOf } from "./import-run.js";
import { backToOriginal, loadData } from "./import-steps.js";
import { isTable, pastedKind } from "./paste-text.js";
import { sheetPlan } from "./sheet-views.js";
import { fill } from "./labels.js";
import { useFormName } from "./dom.js";

/**
 * @typedef {import("./import-steps.js").ImportContext & {
 *   job: ImportJob | null, setJob: React.Dispatch<React.SetStateAction<ImportJob | null>>,
 *   dismiss?: (id: number) => void,
 *   dragging: boolean, empty: boolean, encoded: import("pivotkit-core").Encoded, sourceName: string | undefined,
 *   plugins: any[], worker?: () => Worker, limits?: object, timeZone?: string,
 *   say: (text: string) => void, big: { setEnlarged: (on: boolean) => void },
 *   drawer: { narrow: boolean, show: () => void }, dismissed: { railed: boolean, collapseFields: (on: boolean) => void },
 *   root: React.RefObject<HTMLElement | null>, pick: () => void, afterData: (run: (() => void) | null) => void }} ImportApi
 *   `empty`: the view places no field; `say`: a screen reader hears the text, without a status note;
 *   `big`, `drawer`, `dismissed`: Enlarge, the field list's drawer and its rail; `root`: the report's element; `pick`: clicks the file input (ImportLayer's `input`)
 * @typedef {{ file: File, n: number, sheet?: string, auto?: boolean, view?: string, separator?: string, pasted?: boolean, done?: (loaded: boolean, refused?: boolean, other?: boolean) => void }} ImportJob
 *   a file being read: `sheet`, `auto`, `view`, `separator` and `pasted` as ImportDialog's job; `done`
 *   is told whether the sheet asked for was loaded, whether the host refused it, and whether another
 *   sheet was loaded
 */

let jobs = 0;

/**
 * The error notes of loading data each report shows (by its `dismiss`, one per report): a new file
 * closes them, so a note about an earlier file never stands next to the next one's.
 * @type {WeakMap<Function, number[]>}
 */
const shownErrors = new WeakMap();

/**
 * An error note of loading data, kept to be closed when the next file comes.
 * @param {ImportApi} api
 * @param {string} text
 */
function sayError(api, text) {
    const id = api.announce(text, { tone: "error" });
    if (typeof id === "number" && typeof api.dismiss === "function") {
        shownErrors.set(api.dismiss, [...(shownErrors.get(api.dismiss) ?? []), id]);
    }
}

/**
 * Files picked or dropped: one opens its preview, more than one is said to be too many. The error
 * notes of earlier files go.
 * @param {ImportApi} api
 * @param {File[]} files
 */
export function startFiles(api, files) {
    closeErrors(api);
    if (files.length === 1) {
        api.setJob({ file: files[0], n: ++jobs });
    } else if (files.length > 1) {
        sayError(api, importLabels(api.labels).dropOne);
    }
}

/**
 * Text pasted into the report (Ctrl+V on it, the Data menu's "Paste data…"): data opens its preview
 * as a file does, as a file named "Pasted data" in the report's language (paste-text.js says what the
 * text is); a view or a link is said to belong under Views. The error notes of earlier files go.
 * @param {ImportApi} api
 * @param {string} text  the clipboard's text/plain, or the text field's
 * @param {string} [html]  the clipboard's text/html: a table there says the text is cells
 */
export function startText(api, text, html = "") {
    const kind = pastedKind(text, isTable(html));
    if (kind.kind === "none") {
        return;
    }
    closeErrors(api);
    const t = importLabels(api.labels);
    if (kind.kind === "data") {
        api.setJob({ file: new File([text], t.pastedName, { type: kind.type }), n: ++jobs, separator: kind.separator, pasted: true });
    } else {
        api.announce(fill(t.pasteNotData, { views: api.labels.views }));
    }
}

/**
 * Reads another sheet of the file shown and loads it at once (a saved view made on that sheet was
 * opened, sheet-views.js): the dialog shows the progress and has Cancel, a sheet that cannot be read
 * says why there. `done` is told whether the sheet was loaded (Cancel, a failure, a host's refusal and
 * another sheet picked in the preview are not).
 * @param {ImportApi} api
 * @param {string} sheet
 * @param {string} view  the name of the view that needs the sheet, for the dialog
 * @param {(loaded: boolean, refused?: boolean, other?: boolean) => void} done  `refused`: the host
 *   refused it (onDataLoad); `other`: another sheet was picked in the preview and loaded
 */
export function loadSheet(api, sheet, view, done) {
    const file = api.imported?.blob;
    if (!file) {
        done(false);
        return;
    }
    closeErrors(api);
    api.setJob({ file, n: ++jobs, sheet, auto: true, view, done });
}

/**
 * A view that names a sheet (sheet-views.js: sheetPlan): another sheet of the workbook shown is read
 * first (loadSheet), and `then` runs once its data is shown (the report's `afterData`); a sheet the
 * workbook does not have is said, and the view loads on the sheet shown. A sheet the host refuses
 * (onDataLoad) is said too; Cancel is not. Returns what the plan was.
 * @param {ImportApi} api
 * @param {{ id?: string | null, sheet?: string | null }} made  the data and sheet the view names
 * @param {string} name  the view's name
 * @param {() => void} then
 */
export function openOnSheet(api, made, name, then) {
    const shown = api.imported;
    const plan = sheetPlan(made, { id: shown?.source.id, sheet: shown?.sheet ?? null, sheets: shown?.sheets ?? [] });
    const t = importLabels(api.labels);
    if (plan.kind === "switch") {
        api.afterData(null);
        loadSheet(api, plan.sheet, name, (loaded, refused, other) => {
            api.afterData(loaded ? then : null);
            if (refused || other) {
                sayError(api, fill(refused ? t.sheetRefused : t.sheetOther, { name, sheet: plan.sheet }));
            }
        });
    } else if (plan.kind === "missing") {
        sayError(api, fill(t.sheetMissing, { name, sheet: plan.sheet, file: shown?.file.name ?? "" }));
    }
    return plan.kind;
}

/** Closes the error notes of earlier files. @param {ImportApi} api */
function closeErrors(api) {
    const dismiss = api.dismiss;
    if (typeof dismiss === "function") {
        (shownErrors.get(dismiss) ?? []).forEach((id) => dismiss(id));
        shownErrors.delete(dismiss);
    }
}

/**
 * Opens the browser's file picker: the report's hidden file input.
 * @param {HTMLInputElement | null} input
 */
export function pickFile(input) {
    if (input) {
        input.value = "";
        input.click();
    }
}

/**
 * The file input, the overlay while a file is dragged over the report, the dialog of the file read.
 * @param {{ api: ImportApi, input: React.MutableRefObject<HTMLInputElement | null> }} props
 */
export function ImportLayer({ api, input }) {
    const name = useFormName();
    const job = api.job;
    return (
        <>
            <input
                ref={input}
                type="file"
                name={name}
                hidden
                tabIndex={-1}
                aria-hidden="true"
                accept={acceptOf(api.plugins)}
                onChange={(e) => startFiles(api, [...(e.target.files ?? [])])}
                data-testid="file-input"
            />
            {api.dragging ? <DropOverlay labels={api.labels} locale={api.locale} plugins={api.plugins} box={() => api.root.current?.getBoundingClientRect()} /> : null}
            {job ? (
                <ImportDialog
                    key={job.n}
                    job={job}
                    labels={api.labels}
                    locale={api.locale}
                    plugins={api.plugins}
                    worker={api.worker}
                    limits={api.limits}
                    timeZone={api.timeZone}
                    announce={(text, extra) => (extra?.tone === "error" ? sayError(api, text) : api.announce(text, extra))}
                    // only this dialog's job: a file dropped meanwhile has its own
                    onClose={() => {
                        api.setJob((j) => (j === job ? null : j));
                        job.done?.(false);
                    }}
                    onApply={(loaded) => {
                        // the sheet the job asked for, or another the person picked in its preview
                        const asked = job.sheet === undefined || loaded.sheet === job.sheet;
                        const ok = loadData(api, loaded, { forView: job.sheet !== undefined && asked });
                        api.setJob((j) => (j === job ? null : j));
                        job.done?.(ok && asked, !ok, ok && !asked);
                    }}
                />
            ) : null}
        </>
    );
}

/**
 * The Data menu's panel.
 * @param {{ api: ImportApi, close: () => void }} props
 */
export function DataMenuPanel({ api, close }) {
    const source = { name: api.sourceName ?? null, rows: api.encoded.length, columns: api.encoded.schema.fields.length, imported: Boolean(api.imported), pasted: Boolean(api.imported?.file.pasted) };
    return <DataPanel labels={api.labels} locale={api.locale} source={source} plugins={api.plugins} close={close} onPick={api.pick} onPaste={(text, html) => startText(api, text, html)} onBack={() => backToOriginal(api)} />;
}

/** Under the result while a file's data is shown. @param {{ api: ImportApi }} props */
export function SourceLine({ api }) {
    return api.imported ? <Line labels={api.labels} source={{ name: api.imported.source.name, sheet: api.imported.sheet }} /> : null;
}
