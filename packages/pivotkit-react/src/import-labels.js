/*
 * The texts of loading data (the Data menu, the drop overlay, the preview, the notes of the readers),
 * English and German. They load with the import UI (import-ui.js), never in the first load; a host's
 * texts for them go into the `labels` prop under `dataImport` and are merged by importLabels(), as the
 * menus' texts are. {name} placeholders are filled by fill(); counts are plural forms.
 */

import { MENU_TEXTS, fill, mergeLabels, messageOf, plural } from "./labels.js";

export const en = {
    dataSource: "Data source",
    hostData: "The report's data",
    rows: { one: "{count} row", other: "{count} rows" },
    columns: { one: "{count} column", other: "{count} columns" },
    fromFile: "From a file, only in this browser",
    load: "Load",
    loadFile: "Load data…",
    backToOriginal: "Back to original data",
    backHint: "Undo brings the file back",
    // under Load; {keys} here and in pasteHint is the paste key, Ctrl+V with labels.ctrlKey, or ⌘V on a Mac
    dropHint: "or drop a file onto the report, or paste cells with {keys}",
    // pasting data (Ctrl+V on the report, the Data menu's "Paste data…", with its keys on the right)
    pasteData: "Paste data…",
    pasteHint: "Cells from Excel or Google Sheets, or lines of a CSV or text file. {keys} on the report pastes them too.",
    pasteField: "Data to paste",
    pastePreview: "Show preview",
    // the name pasted data is shown and saved views are kept by, as a file's name
    pastedName: "Pasted data",
    // a view or a link pasted: "Open view file…" under {views} (the Views button) opens it
    pasteNotData: "This is a view or a link, not data: open it under {views}.",
    // the texts of a file that read otherwise for pasted data (textsOf)
    paste: { previewTitle: "Load pasted data", reading: "Reading the pasted data…", noRows: "The pasted data holds no rows.", fromFile: "Pasted, only in this browser", backHint: "Undo brings the pasted data back" },
    formats: "Reads {formats}",
    // the formats of the built-in readers and pivotkit-xlsx by the reader's name; a plugin's own label otherwise
    formatNames: { csv: "CSV or text", json: "JSON", xlsx: "Excel workbook" },
    dropTitle: "Drop the file to load it",
    dropOne: "Drop one file at a time.",
    reading: "Reading {name}…",
    phases: { read: "Reading the file", unpack: "Unpacking the workbook", parse: "Reading the rows", type: "Checking the columns" },
    cancel: "Cancel",
    previewTitle: "Load {name}",
    sheet: "Sheet",
    hiddenSheet: "{name} (hidden)",
    firstRows: "The first rows",
    someColumns: "Showing the first {shown} of {count} columns. The others keep their types.",
    typeOf: "Type of {column}",
    types: { string: "Text", number: "Number", date: "Date", boolean: "Yes/No" },
    // a number column whose values fit both decimal marks: the question above its choice and the
    // choice's two options; docs/reference/localisation.md has their placeholders. The decimal reading
    // is spelt out: "1,234" next to “1,234” means would read as "1,234 means 1,234"
    markOf: "(decimal mark of {column})",
    markQuestion: "“{example}” means",
    markOption: { decimal: "{whole} point {fraction}", thousands: "{value} (thousands)" },
    yes: "Yes",
    no: "No",
    noRows: "The file holds no rows.",
    notesTitle: { one: "{count} note", other: "{count} notes" },
    apply: "Load data",
    // the bar at the top of the report after a load (load-bar.jsx); loadedSheet: a sheet of a workbook
    loaded: "{name} loaded: {rows}, {columns}",
    loadedSheet: "{name} loaded, sheet “{sheet}”: {rows}, {columns}",
    loadedShowFields: "Show fields",
    stepLoaded: "{name} loaded",
    originalShown: "The original data is shown",
    failed: "{name} could not be loaded: {message}",
    refused: "{name} was not loaded: {message}",
    // a limit of pivotkit-core the file is over; {key} the limit's key, as the reader names it
    overLimit: "it has more than {max} {what} ({key}): load a smaller extract of it, or ask the people who run this application to raise it",
    // the limits a reader stops a file at (archiveEntries and unpackedBytes: pivotkit-xlsx's ZIP checks)
    limitWhat: { rows: "rows", columns: "columns", fileBytes: "bytes", importCells: "values (rows x columns)", archiveEntries: "parts in its ZIP directory", unpackedBytes: "bytes unpacked", repeatedText: "characters in repeated texts" },
    // importCells reached by a workbook's shared strings and formats (pivotkit-xlsx's details.what),
    // not by its rows x columns
    workbookCells: "different texts and formats",
    sourceLine: "{name}, only in this browser",
    sourceSheet: "{name}, sheet “{sheet}”, only in this browser",
    // a saved view made on a workbook's sheet that the workbook loaded now does not have (it loads on the sheet shown)
    sheetMissing: "“{name}” was made for the sheet “{sheet}”, which {file} does not have.",
    // the host refused the sheet a saved view was made on (onDataLoad): the view is not opened
    sheetRefused: "“{name}” was not opened: the sheet “{sheet}” was not loaded.",
    // the preview of a sheet a saved view needs: which view and sheet; another sheet loaded there does not open the view
    sheetForView: "Opening “{name}” needs the sheet “{sheet}”.",
    sheetOther: "“{name}” was not opened: it was made for the sheet “{sheet}”.",
    // the separators of a delimited file, as {name} of the note SEPARATOR; `other`: one without a name
    separatorNames: { ",": "commas", ";": "semicolons", "\t": "tabs", "|": "vertical bars", other: "“{separator}”" },
    notes: {
        ENCODING: "Read as {encoding}.",
        SEPARATOR: "Values separated by {name}.",
        LINES_SKIPPED: { one: "{count} line above the column names was skipped (a title block).", other: "{count} lines above the column names were skipped (a title block)." },
        COLUMN_RENAMED: "Column “{from}” is named “{to}”.",
        COLUMN_UNNAMED: "Column {position} has no name; it is named “{to}”.",
        COLUMNS_RENAMED_MORE: { one: "{count} more column was renamed.", other: "{count} more columns were renamed." },
        COLUMN_DROPPED: "Column {position} has no name and no values and was left out.",
        COLUMNS_ADDED: { one: "{count} row has more values than there are column names; the extra values are in columns named “Column …”.", other: "{count} rows have more values than there are column names; the extra values are in columns named “Column …”." },
        ROWS_EMPTY: { one: "{count} empty row was left out.", other: "{count} empty rows were left out." },
        TEXT_CUT: { one: "{count} value longer than {max} characters was cut.", other: "{count} values longer than {max} characters were cut." },
        CHARACTERS_REMOVED: { one: "Control or text direction characters were removed from {count} value.", other: "Control or text direction characters were removed from {count} values." },
        DATE_ORDER: "Dates in “{column}” were read as {order}; the values fit both.",
        DECIMAL_MARK: "“{column}” uses “{decimal}” as the decimal mark. “{example}” fits both marks.",
        VALUES_NOT_CONVERTED: { one: "{count} value in “{column}” cannot be read as {type} and is empty.", other: "{count} values in “{column}” cannot be read as {type} and are empty." },
        NUMBERS_TOO_LARGE: "Numbers in “{column}” too large to hold are empty: {count}.",
        NUMBERS_ROUNDED: "Long whole numbers in “{column}” may have lost digits: {count}. Write IDs as text in the file.",
        JSON_PROPERTY: "The rows were read from “{property}”.",
        JSON_FLATTENED: "Nested values became columns named with a dot (“{example}”).",
        JSON_KEYS_MERGED: "A key with a dot and a nested key both give the column “{column}”; where a row has both, the later value is kept.",
        SHEET: "Read the sheet “{sheet}”.",
        SHEETS: "Read the sheet “{sheet}” of {count} sheets.",
        USED_RANGE: "The sheet's used range reaches row {usedRow}; the values end at row {lastRow}, the empty rows below were skipped.",
        ERROR_CELLS: "Cells with an Excel error (such as #N/A) or an impossible date are empty: {count}.",
        CELLS_LEFT_OUT: "Cells that lack content for some versions of Excel only: {count}.",
        FORMULAS_WITHOUT_VALUE: "Formulas without a saved result are empty: {count}. Open the file in Excel, save it, then import it again.",
        FORMULAS_ALL_ZERO: { one: "The only formula has 0 saved as its result. The value may be missing. Open the file in Excel, save it, then import it again.", other: "All {count} formulas have 0 saved as their result. The values may be missing. Open the file in Excel, save it, then import it again." }
    },
    dateOrders: { dmy: "day/month/year", mdy: "month/day/year" }
};

/** @typedef {typeof en} ImportTexts */

/** @type {ImportTexts} */
export const de = {
    dataSource: "Datenquelle",
    hostData: "Die Daten des Berichts",
    rows: { one: "{count} Zeile", other: "{count} Zeilen" },
    columns: { one: "{count} Spalte", other: "{count} Spalten" },
    fromFile: "Aus einer Datei, nur in diesem Browser",
    load: "Laden",
    loadFile: "Daten laden…",
    backToOriginal: "Zurück zu den Originaldaten",
    backHint: "Rückgängig holt die Datei zurück",
    dropHint: "oder eine Datei auf den Bericht ziehen oder Zellen mit {keys} einfügen",
    pasteData: "Daten einfügen…",
    pasteHint: "Zellen aus Excel oder Google Sheets, oder Zeilen einer CSV- oder Textdatei. {keys} auf dem Bericht fügt sie auch ein.",
    pasteField: "Einzufügende Daten",
    pastePreview: "Vorschau zeigen",
    pastedName: "Eingefügte Daten",
    pasteNotData: "Das ist eine Ansicht oder ein Link, keine Daten: Öffne sie unter {views}.",
    paste: { previewTitle: "Eingefügte Daten laden", reading: "Die eingefügten Daten werden gelesen…", noRows: "Die eingefügten Daten enthalten keine Zeilen.", fromFile: "Eingefügt, nur in diesem Browser", backHint: "Rückgängig holt die eingefügten Daten zurück" },
    formats: "Liest {formats}",
    formatNames: { csv: "CSV oder Text", json: "JSON", xlsx: "Excel-Arbeitsmappe" },
    dropTitle: "Loslassen, um die Datei zu laden",
    dropOne: "Bitte nur eine Datei auf einmal ziehen.",
    reading: "{name} wird gelesen…",
    phases: { read: "Datei wird gelesen", unpack: "Arbeitsmappe wird entpackt", parse: "Zeilen werden gelesen", type: "Spalten werden geprüft" },
    cancel: "Abbrechen",
    previewTitle: "{name} laden",
    sheet: "Blatt",
    hiddenSheet: "{name} (ausgeblendet)",
    firstRows: "Die ersten Zeilen",
    someColumns: "Vorschau der ersten {shown} von {count} Spalten. Die anderen behalten ihren Typ.",
    typeOf: "Typ von {column}",
    types: { string: "Text", number: "Zahl", date: "Datum", boolean: "Ja/Nein" },
    markOf: "(Dezimalzeichen von {column})",
    markQuestion: "„{example}“ bedeutet",
    markOption: { decimal: "{whole} Komma {fraction}", thousands: "{value} (Tausender)" },
    yes: "Ja",
    no: "Nein",
    noRows: "Die Datei enthält keine Zeilen.",
    notesTitle: { one: "{count} Hinweis", other: "{count} Hinweise" },
    apply: "Daten laden",
    loaded: "{name} geladen: {rows}, {columns}",
    loadedSheet: "{name} geladen, Blatt „{sheet}“: {rows}, {columns}",
    loadedShowFields: "Felder zeigen",
    stepLoaded: "{name} geladen",
    originalShown: "Die Originaldaten werden gezeigt",
    failed: "{name} konnte nicht geladen werden: {message}",
    refused: "{name} wurde nicht geladen: {message}",
    overLimit: "sie hat mehr als {max} {what} ({key}): eine kleinere Auswahl daraus laden oder die Betreiber dieser Anwendung bitten, die Grenze anzuheben",
    limitWhat: { rows: "Zeilen", columns: "Spalten", fileBytes: "Bytes", importCells: "Werte (Zeilen x Spalten)", archiveEntries: "Teile in ihrem ZIP-Verzeichnis", unpackedBytes: "entpackte Bytes", repeatedText: "Zeichen in wiederholten Texten" },
    workbookCells: "verschiedene Texte und Formate",
    sourceLine: "{name}, nur in diesem Browser",
    sourceSheet: "{name}, Blatt „{sheet}“, nur in diesem Browser",
    sheetMissing: "„{name}“ wurde für das Blatt „{sheet}“ gemacht, das {file} nicht hat.",
    sheetRefused: "„{name}“ wurde nicht geöffnet: das Blatt „{sheet}“ wurde nicht geladen.",
    sheetForView: "Zum Öffnen von „{name}“ wird das Blatt „{sheet}“ gebraucht.",
    sheetOther: "„{name}“ wurde nicht geöffnet: es wurde für das Blatt „{sheet}“ gemacht.",
    separatorNames: { ",": "Kommas", ";": "Semikolons", "\t": "Tabs", "|": "senkrechte Striche", other: "„{separator}“" },
    notes: {
        ENCODING: "Gelesen als {encoding}.",
        SEPARATOR: "Werte getrennt durch {name}.",
        LINES_SKIPPED: { one: "{count} Zeile über den Spaltennamen wurde übersprungen (ein Titelblock).", other: "{count} Zeilen über den Spaltennamen wurden übersprungen (ein Titelblock)." },
        COLUMN_RENAMED: "Die Spalte „{from}“ heißt jetzt „{to}“.",
        COLUMN_UNNAMED: "Spalte {position} hat keinen Namen; sie heißt jetzt „{to}“.",
        COLUMNS_RENAMED_MORE: { one: "{count} weitere Spalte wurde umbenannt.", other: "{count} weitere Spalten wurden umbenannt." },
        COLUMN_DROPPED: "Spalte {position} hat weder Namen noch Werte und wurde weggelassen.",
        COLUMNS_ADDED: { one: "{count} Zeile hat mehr Werte als Spaltennamen; die zusätzlichen Werte stehen in Spalten namens „Column …“.", other: "{count} Zeilen haben mehr Werte als Spaltennamen; die zusätzlichen Werte stehen in Spalten namens „Column …“." },
        ROWS_EMPTY: { one: "{count} leere Zeile wurde weggelassen.", other: "{count} leere Zeilen wurden weggelassen." },
        TEXT_CUT: { one: "{count} Wert mit mehr als {max} Zeichen wurde gekürzt.", other: "{count} Werte mit mehr als {max} Zeichen wurden gekürzt." },
        CHARACTERS_REMOVED: { one: "Aus {count} Wert wurden Steuer- oder Richtungszeichen entfernt.", other: "Aus {count} Werten wurden Steuer- oder Richtungszeichen entfernt." },
        DATE_ORDER: "Datumswerte in „{column}“ wurden als {order} gelesen; die Werte passen zu beidem.",
        DECIMAL_MARK: "In „{column}“ ist „{decimal}“ das Dezimalzeichen. „{example}“ ist mehrdeutig.",
        VALUES_NOT_CONVERTED: { one: "{count} Wert in „{column}“ lässt sich nicht als {type} lesen und bleibt leer.", other: "{count} Werte in „{column}“ lassen sich nicht als {type} lesen und bleiben leer." },
        NUMBERS_TOO_LARGE: "Zu große Zahlen in „{column}“ bleiben leer: {count}.",
        NUMBERS_ROUNDED: "Lange ganze Zahlen in „{column}“ haben vielleicht Stellen verloren: {count}. Schreib Kennungen in der Datei als Text.",
        JSON_PROPERTY: "Die Zeilen wurden aus „{property}“ gelesen.",
        JSON_FLATTENED: "Verschachtelte Werte wurden zu Spalten mit Punkt im Namen („{example}“).",
        JSON_KEYS_MERGED: "Ein Schlüssel mit Punkt und ein verschachtelter Schlüssel ergeben beide die Spalte „{column}“; hat eine Zeile beide, gilt der spätere Wert.",
        SHEET: "Gelesen wurde das Blatt „{sheet}“.",
        SHEETS: "Gelesen wurde das Blatt „{sheet}“ von {count} Blättern.",
        USED_RANGE: "Der benutzte Bereich des Blatts reicht bis Zeile {usedRow}; die Werte enden in Zeile {lastRow}, die leeren Zeilen darunter wurden übersprungen.",
        ERROR_CELLS: "Zellen mit einem Excel-Fehler (etwa #NV) oder einem unmöglichen Datum bleiben leer: {count}.",
        CELLS_LEFT_OUT: "Zellen, denen Inhalt nur für manche Excel-Versionen fehlt: {count}.",
        FORMULAS_WITHOUT_VALUE: "Formeln ohne gespeichertes Ergebnis bleiben leer: {count}. Datei in Excel öffnen und speichern, dann neu importieren.",
        FORMULAS_ALL_ZERO: { one: "Bei der einzigen Formel ist 0 als Ergebnis gespeichert. Vielleicht fehlt der Wert. Datei in Excel öffnen und speichern, dann neu importieren.", other: "Bei allen {count} Formeln ist 0 als Ergebnis gespeichert. Vielleicht fehlen die Werte. Datei in Excel öffnen und speichern, dann neu importieren." }
    },
    dateOrders: { dmy: "Tag/Monat/Jahr", mdy: "Monat/Tag/Jahr" }
};

/** The import texts of each language. */
export const IMPORT_TEXTS = Object.freeze({ en, de });

/** Merged once per labels object. */
const done = /* @__PURE__ */ new WeakMap();

/**
 * The import texts of the report's language (English for a language of a host's own), a host's own
 * texts (`labels.dataImport`, kept aside by resolveLabels) merged over them.
 * @param {import("./labels.js").UiLabels} labels
 * @returns {ImportTexts}
 */
export function importLabels(labels) {
    const known = done.get(labels);
    if (known) {
        return known;
    }
    const base = Object.hasOwn(IMPORT_TEXTS, labels.lang) ? IMPORT_TEXTS[/** @type {"en" | "de"} */ (labels.lang)] : en;
    const own = /** @type {any} */ (labels)[MENU_TEXTS]?.dataImport;
    const out = /** @type {ImportTexts} */ (mergeLabels(base, own));
    done.set(labels, out);
    return out;
}

/**
 * The texts of data from a file, or of pasted data: its own `paste` texts over a file's.
 * @param {ImportTexts} texts
 * @param {boolean | undefined} pasted
 * @returns {ImportTexts}
 */
export const textsOf = (texts, pasted) => (pasted ? { ...texts, ...texts.paste } : texts);

/**
 * The texts of a column's decimal mark choice from its note DECIMAL_MARK: the mark read, the question with the note's
 * example, the full text for a tooltip and the two options, what the example reads as with each mark.
 * Null when the params lack a finite number for either mark or a mark of "." or "," (a plugin's own
 * note), or the texts lack `markQuestion`, `markOption` or `markOf`: such a note offers no choice.
 * @param {Record<string, unknown>} params  the note's params: decimal, example, point, comma
 * @param {ImportTexts} texts
 * @returns {{ decimal: "." | ",", question: string, title: string, options: Array<{ value: "." | ",", text: string }> } | null}
 */
export function markTexts(params, texts) {
    const { decimal, example, point, comma } = params;
    if (typeof point !== "number" || typeof comma !== "number" || !Number.isFinite(point) || !Number.isFinite(comma)) {
        return null;
    }
    if (decimal !== "." && decimal !== ",") {
        return null;
    }
    const forms = /** @type {Record<string, unknown>} */ (texts.markOption ?? {});
    if (typeof texts.markQuestion !== "string" || typeof texts.markOf !== "string" || typeof forms.decimal !== "string" || typeof forms.thousands !== "string") {
        return null;
    }
    // the separator in the example (it has one: only "1,234" or "1.234" with a sign read as different
    // numbers): the decimal mark when the option's mark is that character. Both readings are built from
    // the example as written, sign and trailing zeros kept: "-2.500" is "-2 point 500" or "-2500", not
    // the -2.5 of `point` in the locale's notation. The question and both options then show the same
    // digits and signs, and no locale puts its mark back in
    const text = String(example);
    const separator = text.includes(",") ? "," : ".";
    const at = text.lastIndexOf(separator);
    const sides = { whole: text.slice(0, at) || "0", fraction: text.slice(at + 1), value: text.slice(0, at) + text.slice(at + 1) };
    const option = (/** @type {"." | ","} */ mark) => ({ value: mark, text: fill(texts.markOption[separator === mark ? "decimal" : "thousands"], sides) });
    const options = [option("."), option(",")];
    const question = fill(texts.markQuestion, { example: text });
    const chosen = options.find((o) => o.value === decimal);
    return { decimal, question, title: `${question} ${chosen?.text}`, options };
}

/**
 * A reader's note in the report's language: the text of its code with its params (numbers in the
 * locale's digits, a count in its plural form), else the reader's own English message (a plugin's
 * code this version has no text for). Params come from the file: text, never markup.
 * @param {{ code: string, params?: Record<string, unknown>, message?: string }} note
 * @param {ImportTexts} texts
 * @param {{ lang: string, locale: string }} where
 */
export function noteText(note, texts, where) {
    const p = note.params && typeof note.params === "object" ? note.params : {};
    let code = note.code;
    if (code === "COLUMN_RENAMED" && p.from === "") {
        code = "COLUMN_UNNAMED";
    } else if (code === "SHEET" && Number(p.count) > 1) {
        code = "SHEETS";
    }
    const form = Object.hasOwn(texts.notes, code) ? /** @type {any} */ (texts.notes)[code] : null;
    // a plugin's note may name no separator: its own message
    if (!form || (code === "SEPARATOR" && !p.separator)) {
        return String(note.message ?? code);
    }
    const values = Object.fromEntries(Object.entries(p).map(([k, v]) => [k, typeof v === "number" ? v.toLocaleString(where.locale) : String(v ?? "")]));
    if (code === "SEPARATOR") {
        const names = /** @type {Record<string, string>} */ (texts.separatorNames);
        values.name = fill(names[Object.hasOwn(names, values.separator) ? values.separator : "other"], values);
    } else if (code === "DATE_ORDER") {
        values.order = Object.hasOwn(texts.dateOrders, String(p.order)) ? /** @type {any} */ (texts.dateOrders)[String(p.order)] : values.order;
    } else if (code === "VALUES_NOT_CONVERTED") {
        values.type = Object.hasOwn(texts.types, String(p.type)) ? /** @type {any} */ (texts.types)[String(p.type)] : values.type;
    }
    return fill(typeof form === "string" ? form : plural(form, Number(p.count) || 0, where), values);
}

/**
 * Why a file could not be read, after "{name} could not be loaded:", which names the file: a limit of
 * pivotkit-core (`LIMIT_EXCEEDED` with a limit this version has words for; `importCells` reached
 * by a workbook's shared strings and formats, as `details.what` says, in the words of
 * `workbookCells`) in the report's language with its key (`limits.rows`, whose words fit
 * `importLimits` too), else the reader's own English message without the file's name in front
 * (`"name": ` of `fileError`, `"name" ` of `limitError`).
 * @param {unknown} error
 * @param {string} name  the file's name
 * @param {ImportTexts} texts
 * @param {{ lang: string, locale: string }} where
 */
export function errorText(error, name, texts, where) {
    const e = /** @type {any} */ (error);
    const d = e && typeof e === "object" && e.code === "LIMIT_EXCEEDED" && e.details && typeof e.details === "object" ? e.details : null;
    if (d && typeof d.limit === "string" && Object.hasOwn(texts.limitWhat, d.limit) && typeof d.max === "number") {
        // importCells counts a workbook's shared strings and formats too: the reader's `what` says
        // which of the two counts it reached
        const counted = typeof d.what === "string" ? d.what : "";
        const strings = d.limit === "importCells" && /shared strings/i.test(counted);
        const what = strings ? texts.workbookCells : /** @type {any} */ (texts.limitWhat)[d.limit];
        return fill(texts.overLimit, { max: d.max.toLocaleString(where.locale), what, key: `limits.${d.limit}` });
    }
    const text = messageOf(error);
    for (const prefix of [`"${name}": `, `"${name}" `]) {
        if (text.startsWith(prefix)) {
            return text.slice(prefix.length);
        }
    }
    return text;
}
