/*
 * The topics of the Export menu (level-menu.jsx draws them, as every toolbar menu in levels): the first
 * level has a group per way out of the report (Download, Copy, Source data), and what comes in more
 * than one kind (CSV, the chart, the source data) opens a level of its own. Loaded with the menus.
 */

import { offersUnchangedCsv } from "./export-scope.js";
import { fill } from "./labels.js";

/**
 * @typedef {{ disabled?: boolean, reason?: string }} Off  that an entry does nothing now, and why; empty while it does something
 * @typedef {import("./levels.jsx").MenuChoice} Choice
 * @typedef {import("./levels.jsx").MenuTopic} Topic
 */

/**
 * The CSV entries of an export menu: the one for Excel, whose texts are guarded against formulas, and
 * the unchanged one for other programs, unless the host switches it off (unchangedCsv).
 * @param {any} labels
 * @param {"csv" | "data-csv" | "drill-csv"} kind
 * @param {unknown} unchangedCsv
 */
export function csvEntries(labels, kind, unchangedCsv) {
    // the text of the one entry; beside the unchanged one it says "for Excel"
    const name = { csv: "exportCsv", "data-csv": "exportDataCsv", "drill-csv": "drillCsv" }[kind];
    if (!offersUnchangedCsv(unchangedCsv)) {
        return [{ kind, text: labels[name], note: labels.csvForExcel, info: name }];
    }
    return [
        { kind, text: labels[`${name}ForExcel`], note: labels.csvForExcel, info: name, infoMore: fill(labels.settingInfo.csvOther, { name: labels[`${name}Unchanged`] }) },
        { kind: `${kind}-unchanged`, text: labels[`${name}Unchanged`], note: labels.csvForPrograms, info: `${name}Unchanged` }
    ];
}

/**
 * The Export menu's topics. An empty report (no field placed) has no table to export: those entries
 * are off, and say so; the source data is there all the same, while the data have rows (#585). The
 * chart's images are off while the table is shown; the PNG and the copy also wait for the chart to be
 * drawn, the SVG is drawn anew.
 * @param {{ labels: any, chartState: string | null, display: string, empty: boolean, source: boolean, noRows: boolean, unchangedCsv?: boolean,
 *   run: (kind: string) => void, onPrintIntent: () => void }} input
 *   `source`: the host lets the source data out (export-scope.js); `onPrintIntent`: Print is pointed at, pressed or focused
 * @returns {Topic[]}
 */
export function exportTopics({ labels, chartState, display, empty, source, noRows, unchangedCsv, run, onPrintIntent }) {
    /** @type {(why: string | false) => Off} */
    const offFor = (why) => (why ? { disabled: true, reason: why } : {});
    const off = offFor(empty && labels.exportNeedsField);
    const dataOff = offFor(noRows && labels.exportNeedsRows);
    const chartOff = empty ? off : offFor(display === "table" && labels.exportPngNeedsChart);
    // no reason when no chart is mounted: the result shows its error instead
    const drawnOff = chartOff.disabled || chartState === "ready" ? chartOff : { disabled: true, reason: chartState === "loading" ? labels.loadingChart : chartState === "failed" ? labels.chartFailed : undefined };
    /** @type {(icon: string, why: Off, kind: string, text: string, info?: string, more?: Partial<Choice>) => Choice} */
    const entry = (icon, why, kind, text, info, more) => ({ id: `export-${kind}`, icon, text, info, closes: true, run: () => run(kind), ...more, ...why });
    /** @type {(why: Off, kind: "csv" | "data-csv") => Choice[]} */
    const csvs = (why, kind) => csvEntries(labels, kind, unchangedCsv).map((c) => entry("file", why, c.kind, c.text, c.info, c));
    /** @type {(id: string, icon: string, why: Off, title: string, levelTitle: string, state: string, choices: Choice[]) => Topic} */
    const level = (id, icon, why, title, levelTitle, state, choices) => ({ id, icon, title, levelTitle, state, kind: "menu", hidden: true, groups: [{ choices }], ...why });
    /** The entry of a group that opens a level: drawn as the level's row. @type {(topic: Topic) => Choice} */
    const row = ({ id, title }) => ({ id: `open-${id}`, text: title, open: id });
    /** @type {(id: string, title: string, choices: Choice[]) => Topic} */
    const group = (id, title, choices) => ({ id, title, kind: "inline", titled: true, groups: [{ choices }] });

    const tableCsvs = csvs(off, "csv");
    const csv = level("csv", "file", off, labels.exportCsv, "CSV", labels.exportCsvKinds, tableCsvs);
    const chart = level("chart", "image", chartOff, labels.exportChart, labels.exportChart, labels.exportChartKinds, [entry("image", drawnOff, "png", labels.exportPng, "exportPng"), entry("image", chartOff, "svg", labels.exportSvg, "exportSvg")]);
    const data = level("data", "file", dataOff, labels.exportAllRows, labels.exportDataGroup, "CSV, JSON", [...csvs(dataOff, "data-csv"), entry("file", dataOff, "data-json", labels.exportDataJson, "exportDataJson")]);
    return [
        group("download", labels.exportDownload, [
            entry("file", off, "xlsx", labels.exportXlsx, "exportXlsx"),
            // one CSV needs no level
            tableCsvs.length === 1 ? tableCsvs[0] : row(csv),
            entry("file", off, "html", labels.exportHtml, "exportHtml"),
            row(chart),
            entry("print", off, "print", labels.exportPrint, "exportPrint", { onIntent: onPrintIntent })
        ]),
        group("copy", labels.exportCopy, [entry("copy", off, "copy-table", labels.copyTable, "copyTable"), entry("copy", off, "copy-json", labels.copyDataJson, "copyDataJson"), entry("image", drawnOff, "copy-chart", labels.copyChart)]),
        ...(source ? [group("source", labels.exportDataGroup, [row(data)])] : []),
        csv,
        chart,
        data
    ];
}
