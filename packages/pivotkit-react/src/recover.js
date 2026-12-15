/*
 * What the note of an error in the result offers (result-failed.jsx). Pure, so node --test checks it;
 * it loads with the menus.
 *
 * - Undo, where the report has a step to take back (use-steps.js: canUndo, as the toolbar's Undo).
 * - Start over, where it does something (start-over.js, as the toolbar's Start over).
 * - A hint that names only those.
 */

import { startOverStep } from "./start-over.js";

/**
 * The report's parts the note needs (PivotReport.jsx).
 * @typedef {{ history: { canReset: boolean, startEmpty: boolean }, empty: boolean, canUndo: boolean, undo: () => void, reset: () => void, newReport: () => void }} Recover
 */

/** The hint's text (menu-labels.js) for each set of buttons. */
const HINTS = { both: "resultFailedHint", undo: "resultFailedHintUndo", startOver: "resultFailedHintStartOver", none: "resultFailedHintNone" };

/**
 * What the note offers: Undo and Start over, each the step it takes or null where the note leaves
 * it out, and the key of the hint that names them.
 * @param {Recover} report
 * @returns {{ undo: (() => void) | null, startOver: (() => void) | null, hint: (typeof HINTS)[keyof typeof HINTS] }}
 */
export function noteOffer({ history, empty, canUndo, undo, reset, newReport }) {
    const step = startOverStep({ ...history, empty });
    const startOver = step === "reset" ? reset : step === "new" ? newReport : null;
    const offered = canUndo ? undo : null;
    return { undo: offered, startOver, hint: HINTS[offered ? (startOver ? "both" : "undo") : startOver ? "startOver" : "none"] };
}
