/*
 * Whether the row beside the tabs Table and Chart takes its next shorter form (view-tabs.jsx, #706,
 * #943). On a report that is not narrow, the buttons take their short form ("Settings" and the icons
 * of Enlarge and Full screen, as in the narrow layout) when the row has no room for their whole
 * names. On a narrow report, the tabs drop their icons when the row has no room for them and would
 * fit without them.
 *
 * On every resize of the row, the tabs or the buttons (a font that loads, a zoom), the hook compares
 * the width the longer form needs with the row's. It measures that width only while the longer form
 * shows. A font that loads while the shorter form shows is therefore not measured. The longer form
 * shows again, and is measured anew, when what the row holds changes, when the row grows wide enough
 * for the longer form, or, for the tabs' icons, when the row gets too narrow even without them.
 * Only when even the shortest form has no room do the buttons move to a line above the tabs
 * (styles.css).
 */

import { useRef, useState } from "react";
import { useIsoLayoutEffect } from "./iso.js";

/** The gap (px) between the items of a flex box. */
const gap = (/** @type {Element} */ el) => parseFloat(getComputedStyle(el).columnGap) || 0;

/**
 * The width (px) the row needs for the tabs and every button beside them on one line, as they show
 * now.
 * @param {HTMLElement} row  the row, `.pk-result-head`
 */
function oneLine(row) {
    const tabs = row.querySelector(".pk-tabs");
    const actions = row.querySelector(".pk-result-actions");
    if (!tabs || !actions) {
        return 0;
    }
    const buttons = [...actions.children];
    const width = buttons.reduce((sum, b) => sum + b.getBoundingClientRect().width, 0);
    return tabs.getBoundingClientRect().width + gap(row) + width + gap(actions) * Math.max(0, buttons.length - 1);
}

/**
 * The width (px) the tabs' icons take, each with the gap to its tab's name: what the row saves
 * without them.
 * @param {HTMLElement} row  the row, `.pk-result-head`
 */
export function tabIcons(row) {
    return [...row.querySelectorAll('[role="tab"]')].reduce((sum, tab) => {
        const icon = tab.querySelector(".pk-icon");
        return icon ? sum + icon.getBoundingClientRect().width + gap(tab) : sum;
    }, 0);
}

/**
 * @param {React.RefObject<HTMLElement | null>} row  the row, `.pk-result-head`
 * @param {boolean} measure  false where this form does not apply
 * @param {string} contents  what the row holds, as one text: a change measures the longer form anew
 * @param {(row: HTMLElement) => number} [saves]  the width (px) the shorter form saves, measured with
 *   the longer one; given, the shorter form shows only where it brings the row onto one line
 * @returns {boolean} whether the row takes the shorter form
 */
export function useTabsFit(row, measure, contents, saves = () => Infinity) {
    const [short, setShort] = useState(false);
    // the width the longer form needs and what the shorter one saves, measured while the longer showed
    const need = useRef(0);
    const saved = useRef(0);
    const measured = useRef("");
    useIsoLayoutEffect(() => {
        const el = row.current;
        if (!el || !measure || typeof ResizeObserver !== "function") {
            return undefined;
        }
        if (measured.current !== contents && short) {
            // the whole names show again first, to be measured
            setShort(false);
            return undefined;
        }
        const check = () => {
            if (!short) {
                need.current = oneLine(el);
                saved.current = saves(el);
                measured.current = contents;
            }
            // the row's border box, as the parts are measured: both scale alike under a host's transform
            const room = el.getBoundingClientRect().width + 0.5;
            setShort(need.current > room && need.current - saved.current <= room);
        };
        check();
        const ro = new ResizeObserver(check);
        for (const part of [el, el.querySelector(".pk-tabs"), el.querySelector(".pk-result-actions")]) {
            if (part) {
                ro.observe(part);
            }
        }
        return () => ro.disconnect();
    }, [row, measure, contents, short]);
    return measure && short;
}
