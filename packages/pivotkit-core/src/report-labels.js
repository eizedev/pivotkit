/*
 * The texts of a report by language: English (labels.js) and German. A file of its own, so a page
 * loads the German ones only with a German report or an HTML report (pivotkit-element's BARREL_OFF).
 */

import { DEFAULT_LABELS, ENGLISH_REPORT_LABELS } from "./labels.js";

/** @typedef {import("./labels.js").Labels} Labels */

const GERMAN_REPORT_LABELS = Object.freeze({
    ...DEFAULT_LABELS,
    blank: "(Leer)",
    total: "{label} gesamt",
    grandTotal: "Gesamtergebnis",
    values: "Werte",
    valueName: "{agg} von {field}",
    countRows: "Anzahl",
    true: "Ja",
    false: "Nein",
    aggregators: Object.freeze({
        count: "Anzahl",
        countUnique: "Anzahl verschiedener Werte",
        listUnique: "Liste verschiedener Werte",
        sum: "Summe",
        average: "Durchschnitt",
        median: "Median",
        min: "Minimum",
        max: "Maximum",
        stdev: "Standardabweichung (Stichprobe)",
        stdevp: "Standardabweichung (Grundgesamtheit)",
        var: "Varianz (Stichprobe)",
        varp: "Varianz (Grundgesamtheit)",
        first: "Erster Wert",
        last: "Letzter Wert"
    }),
    showAsName: "{showAs} von {value}",
    showAs: Object.freeze({
        percentOfGrandTotal: "% des Gesamtergebnisses",
        percentOfRowTotal: "% der Zeilensumme",
        percentOfColumnTotal: "% der Spaltensumme",
        percentOfParentRow: "% der übergeordneten Zeile",
        percentOfParentColumn: "% der übergeordneten Spalte",
        differenceFromPrevious: "Differenz zum vorherigen",
        percentDifferenceFromPrevious: "% Differenz zum vorherigen",
        runningTotal: "Laufende Summe",
        percentRunningTotal: "% laufende Summe",
        rankAscending: "Rang (kleinster zuerst)",
        rankDescending: "Rang (größter zuerst)"
    }),
    referenceLines: { average: "Durchschnitt", trend: "Trend", target: "Ziel" },
    otherSlices: "Andere ({count})",
    listMore: "… ({count} weitere)"
});

/**
 * The texts of a report in a language, as pivotkit-react's report shows them and pivotkit-report
 * writes them. Every text can still be replaced through toGrid's `labels` option.
 * @type {Readonly<Record<"en" | "de", Labels>>}
 */
export const REPORT_LABELS = Object.freeze({ en: ENGLISH_REPORT_LABELS, de: GERMAN_REPORT_LABELS });

/**
 * The REPORT_LABELS of a locale's language ("de-DE": German), English for any other.
 * @param {string} [locale]
 * @returns {Labels}
 */
export function reportLabels(locale) {
    const lang = String(locale ?? "").split("-")[0].toLowerCase();
    return lang === "de" ? REPORT_LABELS.de : REPORT_LABELS.en;
}
