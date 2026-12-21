/*
 * The bar at the top of the report after "Load data" in the preview: what was loaded (the file, a
 * workbook's sheet, rows and columns), where its fields are, Show fields and Undo. It stays until the
 * next step of the report (a change of the view, Undo, other data) or until it is closed, and it stays
 * in sight while the page scrolls (styles.css: .pk-loaded). Loading data has no status note besides
 * it. A screen reader hears its text once, from the status notes' live region (import-steps.js).
 */

import React, { useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useFocusKept } from "./dom.js";
import { Icon } from "./icons.jsx";
import { importLabels } from "./import-labels.js";
import { isNews, loadedTitle, noNews } from "./import-steps.js";

/**
 * Shows the field list and puts the focus into its search: out of Enlarge, which hides the list, out
 * of its drawer (a narrow report) or its rail. Each through the report's own button for it, whose
 * change is on the page before the next one is looked for.
 * @param {HTMLElement} root  the report
 */
function showFields(root) {
    const press = (/** @type {string} */ button) => flushSync(() => /** @type {HTMLElement | null} */ (root.querySelector(button))?.click());
    if (root.hasAttribute("data-pk-enlarged")) {
        press('[data-testid="enlarge"]');
    }
    press(root.dataset.pkSize === "narrow" ? '[data-pk-opener="fields"]' : '[data-testid="rail-search"]');
    /** @type {HTMLElement | null} */ (root.querySelector('[data-pk-focus="search"] input'))?.focus();
}

/**
 * @param {{ title: string, texts: import("./import-labels.js").ImportTexts, labels: any,
 *   onUndo: () => void, onClose: () => void }} props
 */
function Bar({ title, texts, labels, onUndo, onClose }) {
    const bar = useRef(/** @type {HTMLDivElement | null} */ (null));
    const titleId = useId();
    useFocusKept(bar);
    return (
        // a tip's layout: on a narrow report the buttons go below the text (styles.css: .pk-tip)
        <div ref={bar} className="pk-note pk-tip pk-has-action pk-loaded" role="group" aria-labelledby={titleId} data-testid="load-bar">
            <Icon name="check" size={18} />
            <span className="pk-tip-text">
                <strong id={titleId}>{title}</strong>
                <br />
                {texts.loadedHint}
            </span>
            <button
                type="button"
                className="pk-btn pk-small-btn pk-primary"
                onClick={(e) => {
                    const root = /** @type {HTMLElement} */ (e.currentTarget.closest(".pk-root"));
                    flushSync(onClose);
                    showFields(root);
                }}
                data-testid="load-bar-fields"
            >
                <span className="pk-btn-text">{texts.showFields}</span>
            </button>
            <button type="button" className="pk-btn pk-small-btn" onClick={onUndo} data-testid="load-bar-undo">
                <span className="pk-btn-text">{labels.undo}</span>
            </button>
            <button type="button" className="pk-icon-btn pk-tip-x" aria-label={labels.close} title={labels.close} onClick={onClose} data-testid="load-bar-close">
                <Icon name="x" size={14} />
            </button>
        </div>
    );
}

/** @param {{ api: import("./import-host.jsx").ImportApi }} props */
export function LoadBar({ api }) {
    const { imported: data, history, labels, locale } = api;
    // the data whose bar was closed: a render of its own, as isNews is no state
    const [closed, setClosed] = useState(/** @type {object | null} */ (null));
    // the view's history starts anew with the data, so a step in it is one the user took since
    const shown = data !== null && data !== closed && isNews(data) && !history.canUndo && !history.canRedo ? data : null;
    const close = () => {
        noNews(data);
        setClosed(data);
    };
    return shown ? <Bar key={shown.key} title={loadedTitle(labels, locale, shown)} texts={importLabels(labels)} labels={labels} onUndo={api.undo} onClose={close} /> : null;
}
