/*
 * The result with its tabs Table and Chart (view-tabs.jsx) and the status line under it: the table,
 * the chart, or both side by side (#51), in the tabs' panel. In their place the skeleton while the
 * data or a link loads (or the import UI, for a paste), the error when the pivot failed, or the start screen of an empty view.
 * An error while the panel renders shows a note in its place, with Undo and Start over (result-boundary.jsx).
 */

import React, { useState } from "react";
import { PivotChart } from "./chart.jsx";
import { EmptyState } from "./empty-state.jsx";
import { Icon } from "./icons.jsx";
import { errorText } from "./labels.js";
import { valueLabels } from "./names.js";
import { SPLIT, SideBySide } from "./side-by-side.jsx";
import { Skeleton } from "./skeleton.jsx";
import { StatusLine } from "./status-line.jsx";
import { ResultBoundary } from "./result-boundary.jsx";
import { PivotTable } from "./table.jsx";
import { ViewTabs, tabId } from "./view-tabs.jsx";

/**
 * The result panel while loading, on a failure and when ready. Changes to `viewKey` or `encoded`
 * let the boundary try again. `empty` supplies the start screen, `recover` the error's actions.
 * @typedef {{ id: string, labels: import("./labels.js").UiLabels, locale: string, encoded: import("pivotkit-core").Encoded,
 *   waiting: boolean, loadingIndicator: React.ReactNode, viewKey: string, empty: Omit<Parameters<typeof EmptyState>[0], "labels">,
 *   recover: import("./recover.js").Recover }} ResultPanel
 */

/**
 * @param {ResultPanel & { shown: "table" | "chart" | "both", error: unknown, start: boolean,
 *   table: React.ReactNode, chart: React.ReactNode }} props
 *   `waiting`: the data, a link or the import UI for a paste loads. The boundary stays unmounted
 *   so the result starts afresh. `loadingIndicator`: the host's, in the skeleton's place.
 *   `start`: an empty view with the table. Each of `table` and `chart` is null when absent.
 */
function ResultSection({ id, shown, waiting, loadingIndicator, error, start, labels, locale, table, chart, empty, viewKey, encoded, recover }) {
    // the table's share of Both, kept while the report is shown (side-by-side.jsx)
    const [split, setSplit] = useState(/** @type {number} */ (SPLIT.start));
    return (
        <section className="pk-result" id={id} role="tabpanel" aria-labelledby={tabId(id, shown)}>
            <span aria-hidden="true" className="pk-least" />
            {waiting ? (
                // outside the boundary: a wait shows even after an error (boundary-state.js)
                <Skeleton text={labels.loadingReport} indicator={loadingIndicator} />
            ) : (
                <ResultBoundary labels={labels} resetKey={viewKey} data={encoded} recover={recover}>
                    {error ? (
                        <div className="pk-message pk-error" role="alert">
                            <Icon name="info" />
                            <p>{errorText(error, labels, locale)}</p>
                        </div>
                    ) : start ? (
                        <EmptyState {...empty} labels={labels} />
                    ) : shown === "both" ? (
                        <SideBySide labels={labels} split={split} onSplit={setSplit} table={table} chart={chart} />
                    ) : shown === "chart" && chart ? (
                        chart
                    ) : (
                        table
                    )}
                </ResultBoundary>
            )}
        </section>
    );
}

/**
 * @param {{ view: import("pivotkit-core").View, panel: ResultPanel, hintId: string, size: string,
 *   big: ReturnType<typeof import("./use-big-result.js").useBigResult>,
 *   table: { fields: Pick<ReturnType<typeof import("./use-fields.js").useFields>, "infoOf" | "typeOf" | "ownOrder">,
 *     showInfo: boolean, onSort: ReturnType<typeof import("./use-placing.js").usePlacing>["sortFromHeader"] },
 *   onShowResult: (() => void) | null,
 *   chartHost: Pick<Parameters<typeof PivotChart>[0], "themeName" | "root" | "chartOptions" | "colorMap">,
 *   pivot: ReturnType<typeof import("./use-pivot-result.js").usePivotResult>, chart: ReturnType<typeof import("./use-chart-state.js").useChartState>,
 *   drill: ReturnType<typeof import("./use-drill.js").useDrill>, steps: ReturnType<typeof import("./result-steps.js").resultSteps>,
 *   source: React.ReactNode }} props
 *   `panel.id` links the tabs to the panel. `hintId` names the cells' hint (above-result.jsx).
 *   `table` supplies field descriptions and sorting. `onShowResult` folds the zones. `chartHost` supplies the chart's root,
 *   theme and host options. `source` is the import UI's line of the data shown, or null.
 */
export function ResultArea({ view, panel, table: { fields, showInfo, onSort }, onShowResult, hintId, size, big, pivot, chart, chartHost, drill, steps, source }) {
    const { id, labels, locale, encoded } = panel;
    // the whole label of the row in use while the table is virtual (table.jsx: onRowLabel)
    const [rowLabel, setRowLabel] = useState(/** @type {string | null} */ (null));
    const chartEl = pivot.chartResult ? (
        <PivotChart result={pivot.chartResult} plan={pivot.plan} series={pivot.series} labels={pivot.context.labels} locale={locale} {...chartHost} valueNames={valueLabels(view.values, labels)} {...chart.events} onPoint={drill.onChartPoint} menuOpen={Boolean(drill.point)} />
    ) : null;
    const tableEl = pivot.grid ? (
        <PivotTable grid={pivot.grid} view={view} labels={pivot.context.labels} version={panel.viewKey} hintId={view.values.length ? hintId : undefined} onRowLabel={setRowLabel} infoOf={fields.infoOf} showInfo={showInfo} typeOf={fields.typeOf} ownOrder={fields.ownOrder} onSort={onSort} onToggle={steps.onToggle} onCell={(cell) => drill.openCell(cell)} />
    ) : null;
    // The fold button takes the focus when Show table or Show chart goes away.
    const show = () => {
        const button = /** @type {HTMLButtonElement | null} */ (chartHost.root.current?.querySelector(".pk-section-fold"));
        button?.focus({ preventScroll: true });
        onShowResult?.();
    };
    return (
        <>
            {/* side by side needs a wide report (#51) */}
            <ViewTabs view={view} labels={labels} panelId={id} narrow={size === "narrow"} shown={pivot.shown} both={size === "wide"} big={big} plan={pivot.plan} encoded={encoded} lineChecks={chart.lineChecks} locale={locale} chartSeries={pivot.series} chartColors={{ chart: chart.chartRef }} {...steps.tabs} />
            <ResultSection {...panel} shown={pivot.shown} error={pivot.error} start={pivot.start} table={tableEl} chart={chartEl} />
            <StatusLine result={pivot.result} ranges={pivot.context.ranges} labels={labels} locale={locale} rowLabel={pivot.tableOnScreen ? rowLabel : null} source={source} />
            {onShowResult && (tableEl || chartEl) && !big.enlarged ? (
                <button type="button" className="pk-btn pk-primary pk-show-result" onClick={show}>
                    {pivot.shown === "chart" ? labels.showChart : labels.showTable}
                </button>
            ) : null}
        </>
    );
}
