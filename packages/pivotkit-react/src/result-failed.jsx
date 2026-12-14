/*
 * The note in the result's place after an error while the table or the chart rendered
 * (result-boundary.jsx): what happened, what still works, and Undo and Start over (recover.js). It
 * loads with the menus (menus.js), as only an error shows it; its texts are the menus'
 * (menu-labels.js).
 *
 * Focus: where it dropped to the page with the table or the chart, the note takes it. Undo and Start
 * over leave it on the report, as their button is gone after the step and Undo's keys work there.
 */

import React, { useEffect, useRef } from "react";
import { focusReportOf } from "./dom.js";
import { recoverOf } from "./recover.js";

/**
 * @param {{ labels: any, recover: import("./recover.js").Recover, onDone: () => void }} props  onDone: the result renders again
 */
export function ResultFailed({ labels, recover, onDone }) {
    const note = useRef(/** @type {HTMLDivElement | null} */ (null));
    useEffect(() => {
        // the page's own activeElement, on purpose: it is the body only when the focus dropped, also from
        // inside a shadow root (pivotkit-element); focus elsewhere on the page stays where it is
        const doc = note.current?.ownerDocument;
        if (doc && (!doc.activeElement || doc.activeElement === doc.body)) {
            note.current?.focus({ preventScroll: true });
        }
    }, []);
    const { canUndo, startOver } = recoverOf(recover);
    /** @param {() => void} step */
    const run = (step) => {
        focusReportOf(note.current);
        step();
        onDone();
    };
    return (
        <div ref={note} className="pk-empty" role="alert" tabIndex={-1} data-testid="result-failed">
            <h2>{labels.resultFailed}</h2>
            <p>{labels.resultFailedHint}</p>
            <div className="pk-empty-actions">
                {canUndo ? (
                    <button type="button" className="pk-btn" onClick={() => run(recover.undo)}>
                        <span className="pk-btn-text">{labels.undo}</span>
                    </button>
                ) : null}
                <button type="button" className="pk-btn" onClick={() => run(startOver)}>
                    <span className="pk-btn-text">{labels.startOver}</span>
                </button>
            </div>
        </div>
    );
}
