/*
 * The bar at the top of the report after "Load data" in the preview: what was loaded (the file, a
 * workbook's sheet, rows and columns), where its fields are, Show fields and Undo. An empty report
 * says the first steps itself (empty-state.jsx), so the bar leaves them out there. It stays until the
 * next step of the report (a change of the view, Undo, other data) or until it is closed. Loading
 * data has no status note besides it. A screen reader hears it once, from the status notes' live region.
 */

import React, { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { focusReportOf, useFocusKept } from "./dom.js";
import { Icon } from "./icons.jsx";
import { importLabels } from "./import-labels.js";
import { firstSight, isNews, loadedTitle, noNews } from "./import-steps.js";

/**
 * Shows the field list, all of it, lights it up for a moment and puts the focus into its search: out
 * of Enlarge, which hides the list, out of its drawer (a narrow report) or its rail, and without an
 * earlier search. The list's search text and its light are set on the page, not through its state: that
 * would put the code for it into the first load, for a button that only shows after a load.
 * @param {import("./import-host.jsx").ImportApi} api
 */
function showFields({ big, drawer, dismissed, root }) {
    const find = (/** @type {string} */ part) => /** @type {HTMLElement | null | undefined} */ (root.current?.querySelector(part));
    // the drawer gives the focus back to where it was: its own button, as the bar may be gone by then
    find('[data-pk-opener="fields"]')?.focus({ preventScroll: true });
    // on the page before the search is looked for
    flushSync(() => {
        big.setEnlarged(false);
        if (drawer.narrow) {
            drawer.show();
        } else if (dismissed.railed) {
            dismissed.collapseFields(false);
        }
    });
    // cleared with its "x", there while the search holds a text
    flushSync(() => find('[data-pk-focus="search"] button')?.click());
    find('[data-pk-focus="search"] input')?.focus();
    const list = find(".pk-panel");
    list?.classList.add("pk-flash");
    // its own animation only, as a zone's (zones.jsx): one of a field in it bubbles up
    const dark = (/** @type {AnimationEvent} */ e) => {
        if (e.target === list) {
            list?.classList.remove("pk-flash");
            list?.removeEventListener("animationend", dark);
        }
    };
    list?.addEventListener("animationend", dark);
}

/**
 * What the bar has beside a tip's look. Set here and not in styles.css, which is in the first load:
 * room for a fixed bar of the host's page when it scrolls into view, and a break in a long file name
 * without a space.
 */
const LOOK = { margin: "var(--pk-space-6)", scrollMarginTop: "5em", overflowWrap: /** @type {const} */ ("anywhere") };

/** @param {{ api: import("./import-host.jsx").ImportApi, data: import("./import-steps.js").ShownData, onClose: () => void }} props */
function Bar({ api, data, onClose }) {
    const { labels } = api;
    const texts = importLabels(labels);
    const title = loadedTitle(labels, api.locale, data);
    const hint = api.empty ? "" : texts.loadedHint;
    const bar = useRef(/** @type {HTMLDivElement | null} */ (null));
    const titleId = useId();
    useFocusKept(bar);
    useEffect(() => {
        // once per load: a report mounted again neither moves the page nor says it again
        if (firstSight(data)) {
            // a load may start at the report's end, on a phone below the window
            bar.current?.scrollIntoView({ block: "nearest" });
            api.say(hint ? `${title}. ${hint}` : title);
        }
    });
    /** The report takes the focus: Safari does not focus a clicked button, so useFocusKept sees none. */
    const leave = (/** @type {() => void} */ step) => (/** @type {React.MouseEvent} */ e) => {
        focusReportOf(e.currentTarget);
        step();
    };
    return (
        // a tip's layout: on a narrow report the buttons go below the text (styles.css: .pk-tip)
        <div ref={bar} className="pk-note pk-tip pk-has-action" style={LOOK} role="group" aria-labelledby={titleId} data-testid="load-bar">
            <Icon name="check" size={18} />
            <span className="pk-tip-text">
                <strong id={titleId}>{title}</strong>
                {hint ? <br /> : null}
                {hint}
            </span>
            <button
                type="button"
                className="pk-btn pk-small-btn pk-primary"
                onClick={() => showFields(api)}
                data-testid="load-bar-fields"
            >
                <span className="pk-btn-text">{texts.loadedShowFields}</span>
            </button>
            <button type="button" className="pk-btn pk-small-btn" onClick={leave(api.undo)} data-testid="load-bar-undo">
                <span className="pk-btn-text">{labels.undo}</span>
            </button>
            <button type="button" className="pk-icon-btn pk-tip-x" aria-label={labels.close} title={labels.close} onClick={leave(onClose)} data-testid="load-bar-close">
                <Icon name="x" size={14} />
            </button>
        </div>
    );
}

/** @param {{ api: import("./import-host.jsx").ImportApi }} props */
export function LoadBar({ api }) {
    const { imported: data, history } = api;
    // the data whose bar was closed: a render of its own, as isNews is no state
    const [closed, setClosed] = useState(/** @type {object | null} */ (null));
    // the view's history starts anew with the data, so a step in it is one the user took since
    const shown = data !== null && data !== closed && isNews(data) && !history.canUndo && !history.canRedo ? data : null;
    const close = () => {
        noNews(data);
        setClosed(data);
    };
    return shown ? <Bar key={shown.key} api={api} data={shown} onClose={close} /> : null;
}
