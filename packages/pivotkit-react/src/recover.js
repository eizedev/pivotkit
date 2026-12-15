/*
 * What the note of an error in the result offers (result-failed.jsx), as the toolbar does. Pure, so
 * node --test checks it; it loads with the menus.
 *
 * - Undo, where the report has a step to take back (use-steps.js: canUndo, as the toolbar's Undo).
 * - Start over goes back to the start view, or to an empty report where the report shows the start
 *   view already (or the start view is empty), as the toolbar's Start over menu offers. On an empty
 *   view without a start view to go back to it would do nothing (New keeps an empty view), so the
 *   note leaves it out (#1450).
 * - The hint names only what the note offers: both, Undo alone, Start over alone, or neither.
 */

/**
 * The report's parts the note needs (PivotReport.jsx). empty: the view has no field in Rows, Columns or Values.
 * @typedef {{ history: { canReset: boolean, startEmpty: boolean }, empty: boolean, canUndo: boolean, undo: () => void, reset: () => void, newReport: () => void }} Recover
 */

/**
 * The step Start over takes, or null where it would do nothing.
 * @param {Recover} report
 * @returns {(() => void) | null}
 */
export function startOverOf({ history, empty, reset, newReport }) {
    if (history.canReset && !history.startEmpty) {
        return reset;
    }
    return empty ? null : newReport;
}

/**
 * The key of the hint's text (menu-labels.js) for what the note offers.
 * @param {Recover} report
 * @returns {"resultFailedHint" | "resultFailedHintUndo" | "resultFailedHintStartOver" | "resultFailedHintNone"}
 */
export function hintOf(report) {
    if (startOverOf(report)) {
        return report.canUndo ? "resultFailedHint" : "resultFailedHintStartOver";
    }
    return report.canUndo ? "resultFailedHintUndo" : "resultFailedHintNone";
}
