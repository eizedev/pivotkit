/*
 * What the note of an error in the result offers (result-failed.jsx), as the toolbar does. Pure, so
 * node --test checks it; it loads with the menus.
 *
 * - Undo takes back the last step, the view's or the data's, as the toolbar's Undo does.
 * - Start over goes back to the start view, or to an empty report where the report shows the start
 *   view already (or the start view is empty), as the toolbar's Start over menu offers.
 */

/**
 * The report's parts the note needs (PivotReport.jsx).
 * @typedef {{ history: { viewKey: string, canUndo: boolean, canReset: boolean, startEmpty: boolean }, encoded: unknown,
 *   dataSteps: { past: readonly unknown[] }, undo: () => void, reset: () => void, newReport: () => void, focusReport: () => void }} Recover
 */

/**
 * Whether Undo has a step to take back, and the step Start over takes.
 * @param {Recover} report
 * @returns {{ canUndo: boolean, startOver: () => void }}
 */
export function recoverOf({ history, dataSteps, reset, newReport }) {
    return { canUndo: history.canUndo || dataSteps.past.length > 0, startOver: history.canReset && !history.startEmpty ? reset : newReport };
}
