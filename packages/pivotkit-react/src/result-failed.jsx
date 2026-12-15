/*
 * The note in the result's place after an error while the table or the chart rendered
 * (result-boundary.jsx): what happened, what still works, and Undo and Start over (recover.js). It
 * loads with the menus (menus.js), as only an error shows it; its texts are the menus'
 * (menu-labels.js).
 *
 * Focus: where it dropped to the page with the table or the chart, the note takes it, also when it
 * offers no button. After Undo or Start over, whose button is gone, the report has it, where Undo's
 * keys work.
 */

import React, { useEffect, useRef } from "react";
import { focusReportOf } from "./dom.js";
import { hintOf, startOverOf } from "./recover.js";

/**
 * @param {{ labels: any, recover: import("./recover.js").Recover, onDone: () => void }} props  onDone: the result renders again
 */
export function ResultFailed({ labels, recover, onDone }) {
    const note = useRef(/** @type {HTMLDivElement | null} */ (null));
    useEffect(() => {
        // the focus dropped to the page with the table or the chart: the note takes it. Not on a page
        // nobody used yet, whose body has the focus from the start. The page's own activeElement, also in
        // a shadow root (pivotkit-element): focus elsewhere on the page stays where it is
        const doc = note.current?.ownerDocument;
        const used = doc?.defaultView?.navigator.userActivation?.hasBeenActive ?? true;
        if (doc && used && (!doc.activeElement || doc.activeElement === doc.body)) {
            note.current?.focus({ preventScroll: true });
        }
    }, []);
    const startOver = startOverOf(recover);
    /** @param {() => void} step */
    const run = (step) => {
        focusReportOf(note.current);
        step();
        onDone();
    };
    return (
        <div ref={note} className="pk-empty" role="alert" tabIndex={-1} data-testid="result-failed">
            <h2>{labels.resultFailed}</h2>
            <p>{labels[hintOf(recover)]}</p>
            {recover.canUndo || startOver ? (
                <div className="pk-empty-actions">
                    {recover.canUndo ? (
                        <button type="button" className="pk-btn" onClick={() => run(recover.undo)}>
                            <span className="pk-btn-text">{labels.undo}</span>
                        </button>
                    ) : null}
                    {startOver ? (
                        <button type="button" className="pk-btn" onClick={() => run(startOver)}>
                            <span className="pk-btn-text">{labels.startOver}</span>
                        </button>
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}
