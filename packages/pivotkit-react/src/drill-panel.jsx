/*
 * The rows behind a clicked value, in a side panel over the report: the cell's labels as the title,
 * the number of rows, and the first rows (the limit of the drill-down) as a table, its headers with the
 * fields' display names and descriptions (fieldDefaults). Each column is as wide as its content needs,
 * a long text wraps, so the table scrolls sideways less. It is modal: the focus moves in, Tab stays
 * inside, Escape (wherever the focus is) and the close button close it, and the focus goes back to the
 * value that opened it. Enlarge lets the panel fill the report (Escape or Reduce brings it back; the
 * focus stays on the button; not part of the view). Export copies the rows or downloads them
 * (drill-export.js).
 */

import React, { useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { useModal } from "./dom.js";
import { exportDrill } from "./drill-export.js";
import { dataExportFor, drillExportOn } from "./export-scope.js";
import { drillOf } from "./drill-table.js";
import { Icon } from "./icons.jsx";
import { fill, plural } from "./labels.js";
import { LayerContext, MenuButton } from "./popover.jsx";
import { CsvOptions, ExportOption } from "./toolbar-panels.jsx";
import { Section } from "./section.jsx";
import { prepareExporters } from "./export-run.js";

/** @typedef {import("./drill-table.js").Drill} Drill */

/**
 * @param {{ drill: import("./drill-table.js").DrillSource | null, onClose: () => void, labels: import("./labels.js").UiLabels, locale: string,
 *   exportContext?: { encoded: import("pivotkit-core").Encoded, onExport?: (file: import("./export-run.js").ExportFile) => unknown,
 *     announce: (text: string, extra?: { tone?: "error" }) => void, root: React.RefObject<HTMLElement | null>, exportData?: unknown, drillDownExport?: boolean, unchangedCsv?: boolean, limits?: Partial<import("pivotkit-core").Limits> } }} props
 *   `exportContext`: the panel's exports: offered with the host's exportData, or with drillDownExport
 *   while exportData is off (#263); exportData's `{ columns }` keeps them to those (#259)
 */
export function DrillPanel({ drill: source, onClose, labels, locale, exportContext: context }) {
    // the host's columns: only those in every export (#259); exportData off without drillDownExport,
    // or no column left: the rows on screen, no Export menu (#263)
    const scope = context ? dataExportFor(context.exportData, context.encoded) : undefined;
    const columns = scope?.columns;
    const exportContext = context && scope && drillExportOn(scope, { drillDownExport: context.drillDownExport }) ? context : undefined;
    const id = useId();
    // the rows as the table shows them, the title from the cell's labels (drill-table.js)
    const drill = useMemo(() => (source ? drillOf(source, labels) : null), [source, labels]);
    const panel = useRef(/** @type {HTMLDivElement | null} */ (null));
    const [big, setBig] = useState(false);
    // whether the press of a click on the scrim started on it
    const pressed = useRef(false);
    // a narrow report's panel fills it already: no Enlarge there
    const narrow = useContext(LayerContext).size === "narrow";
    // Escape: an enlarged panel goes back to its size first, the next one closes it
    const { onKeyDown } = useModal(panel, Boolean(drill), big ? () => setBig(false) : onClose);
    useEffect(() => {
        // the export module, before a click asks for it: a copy right in the click is allowed everywhere
        if (drill && exportContext) {
            prepareExporters();
        }
    }, [drill, exportContext]);
    if (!drill) {
        return null;
    }
    const n = drill.count.toLocaleString(locale);
    const partial = drill.rows.length < drill.count;
    const run = (close) => (kind) => () => {
        close();
        if (exportContext) {
            void exportDrill(kind, { ...exportContext, drill, labels, columns, root: exportContext.root.current });
        }
    };
    return (
        <>
            {/* closes on a press that starts on it: the click a phone sends after the tap that opened the panel lands here too */}
            <div className="pk-scrim pk-drill-scrim" onPointerDown={(e) => (pressed.current = e.target === e.currentTarget)} onClick={() => pressed.current && onClose()} aria-hidden="true" />
            <div
                className={`pk-drill${big && !narrow ? " pk-drill-big" : ""}`}
                role="dialog"
                aria-modal="true"
                aria-labelledby={id}
                data-testid="drill-panel"
                data-pk-enlarged={big && !narrow ? "" : undefined}
                ref={panel}
                tabIndex={-1}
                // Tab stays inside, but not for the keys of the Export menu (a popover of its own outside)
                onKeyDown={(e) => {
                    if (e.target instanceof Node && panel.current?.contains(e.target)) {
                        onKeyDown(e);
                    }
                }}
            >
                <div className="pk-drill-head">
                    <div className="pk-drill-heading">
                        <h2 id={id}>{labels.drillTitle}</h2>
                        <p className="pk-drill-path">{drill.title}</p>
                        <p className="pk-muted" data-testid="drill-count">
                            {partial ? fill(labels.drillShown, { shown: drill.rows.length.toLocaleString(locale), count: n }) : plural(labels.drillCount, drill.count, { lang: labels.lang, locale })}
                        </p>
                    </div>
                    <div className="pk-drill-actions">
                        {exportContext ? (
                            <MenuButton label={labels.exportLabel} icon="download" text={labels.exportLabel} role="dialog" align="end" testId="drill-export" className="pk-btn pk-small-btn">
                                {(close) => (
                                    <>
                                        {partial ? (
                                            <p className="pk-hint pk-menu-hint" data-testid="drill-export-note">
                                                {fill(labels.drillExportNote, { shown: drill.rows.length.toLocaleString(locale), count: n })}
                                            </p>
                                        ) : null}
                                        {/* the same sections as the toolbar's Export menu, folded or open with them */}
                                        <Section title={labels.exportDownload}>
                                            <CsvOptions labels={labels} name="drillCsv" kind="drill-csv" run={run(close)} unchangedCsv={exportContext.unchangedCsv} testId="drill-csv" />
                                            <ExportOption icon="file" text={labels.drillXlsx} onSelect={run(close)("drill-xlsx")} testId="drill-xlsx" />
                                        </Section>
                                        <Section title={labels.exportCopy}>
                                            <ExportOption icon="copy" text={labels.drillCopy} info="drillCopy" onSelect={run(close)("drill-copy")} testId="drill-copy" />
                                            <ExportOption icon="copy" text={labels.drillJson} info="drillJson" onSelect={run(close)("drill-json")} testId="drill-json" />
                                        </Section>
                                    </>
                                )}
                            </MenuButton>
                        ) : null}
                        {/* as the result's Enlarge: says what a click does, Enlarge or Reduce; a changing name is no
                            toggle (no aria-pressed), the highlight shows the state (data-pk-on) */}
                        {narrow ? null : (
                            <button type="button" className="pk-btn pk-pressable pk-small-btn" data-pk-on={big ? "" : undefined} onClick={() => setBig((on) => !on)} data-testid="drill-enlarge">
                                <Icon name="enlarge" size={14} />
                                <span className="pk-btn-text">{big ? labels.reduce : labels.enlarge}</span>
                            </button>
                        )}
                        <button type="button" className="pk-icon-btn" onClick={onClose} data-autofocus="" aria-label={labels.close} title={labels.close}>
                            <Icon name="x" />
                        </button>
                    </div>
                </div>
                <div className="pk-drill-body" tabIndex={0} aria-label={drill.title}>
                    <table className="pk-drill-table">
                        <thead>
                            <tr>
                                {drill.columns.map((c) => (
                                    <th key={c.name} scope="col" className={c.numeric ? "pk-num" : undefined} title={c.description} aria-description={c.description}>
                                        {c.label ?? c.name}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {drill.rows.map((row, i) => (
                                <tr key={i}>
                                    {drill.columns.map((c, k) => (
                                        <td key={c.name} className={c.numeric ? "pk-num" : undefined}>
                                            {/* a long text wraps inside the cell's widest width (styles.css) */}
                                            {c.numeric || row[k].length < 24 ? row[k] : <div className="pk-drill-text">{row[k]}</div>}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </>
    );
}
