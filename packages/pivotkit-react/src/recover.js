/*
 * What the note of an error in the result offers (result-failed.jsx), as the toolbar does. Pure, so
 * node --test checks it; it loads with the menus.
 *
 * - Undo, where the report has a step to take back (use-steps.js: canUndo, as the toolbar's Undo).
 * - Start over goes back to the start view, or to an empty report where the report shows the start
 *   view already (or the start view is empty), as the toolbar's Start over menu offers.
 */

/**
 * The report's parts the note needs (PivotReport.jsx).
 * @typedef {{ history: { canReset: boolean, startEmpty: boolean }, canUndo: boolean, undo: () => void, reset: () => void, newReport: () => void }} Recover
 */

/**
 * The step Start over takes.
 * @param {Recover} report
 * @returns {() => void}
 */
export function startOverOf({ history, reset, newReport }) {
    return history.canReset && !history.startEmpty ? reset : newReport;
}
