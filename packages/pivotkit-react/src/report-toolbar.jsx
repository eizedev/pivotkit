/*
 * The report's toolbar (toolbar.jsx) wired to the report's parts: the history's steps, the saved
 * views, sharing, the exports, the tips' and explanations' switches, the Data menu and the help
 * (use-help.js), which reads the view and its fields.
 */

import React from "react";
import { MenuPanel } from "./lazy-menus.jsx";
import { Toolbar } from "./toolbar.jsx";

/**
 * @param {{ view: import("pivotkit-core").View, labels: any, locale: string, size: string, shown: string, empty: boolean, exportData: import("./index.js").PivotReportProps["exportData"],
 *   history: any, data: ReturnType<typeof import("./use-shown-data.js").useShownData>, steps: ReturnType<typeof import("./use-steps.js").useSteps>,
 *   loads: ReturnType<typeof import("./use-view-loading.js").useViewLoading>, saved: ReturnType<typeof import("./use-saved-views.js").useSavedViews>,
 *   share: import("./share-actions.js").ShareContext, exporting: ReturnType<typeof import("./use-export.js").useExport>, chartState: "ready" | "loading" | "failed" | null,
 *   drawer: ReturnType<typeof import("./use-drawer.js").useDrawer>, dismissed: ReturnType<typeof import("./use-dismissed.js").useDismissed>,
 *   dataMenu: object | null, help: ReturnType<typeof import("./use-help.js").useHelp>, fields: ReturnType<typeof import("./use-fields.js").useFields> }} props
 *   shown: what the result shows; chartState: the chart shown is drawn, loading or failed to load, null when none is shown or mounted; dataMenu: the Data menu's props (allowImport), else null
 */
export function ReportToolbar({ view, labels, locale, size, shown, empty, exportData, history, data, steps, loads, saved, share, exporting, chartState, drawer, dismissed, dataMenu, help, fields }) {
    return (
        <Toolbar
            view={view}
            labels={labels}
            size={size}
            canUndo={steps.canUndo}
            canRedo={history.canRedo || data.steps.future.length > 0}
            canReset={history.canReset}
            startEmpty={history.startEmpty}
            canNew={!empty}
            onUndo={steps.undo}
            onRedo={steps.redo}
            onReset={steps.reset}
            onNew={loads.newReport}
            loadedView={saved.toolbar}
            share={share}
            templates={saved.entries}
            onLoadTemplate={loads.openTemplate}
            templateActions={saved.actions}
            onExport={exporting.run}
            prepareExport={exporting.prepare}
            dataExport={{ exportData, encoded: data.encoded }}
            chartState={chartState}
            display={shown}
            empty={empty}
            onShowFields={drawer.show}
            {...dismissed.toolbar}
            viewsRequest={saved.request}
            canSave={saved.canSave}
            help={help}
            fields={fields}
            data={dataMenu ? { loaded: Boolean(data.imported), name: data.sourceName ?? null, rows: data.encoded.length, locale, panel: (/** @type {() => void} */ close) => <MenuPanel name="DataMenu" loadingText={labels.loadingMenu} props={{ ...dataMenu, close, labels }} /> } : null}
        />
    );
}
