/*
 * Whether a line of text fits its box whole: the zones' folded summary shows its list of fields where
 * it fits, else a count (zones.jsx). The text's own width is measured while it shows whole, before the
 * first paint and whenever it changes (a font that loads); a resize of the box compares that width
 * with the width the box has now. use-tabs-fit.js measures the tabs' long form the same way.
 */

import { useRef, useState } from "react";
import { useIsoLayoutEffect } from "./iso.js";

/**
 * @param {React.RefObject<HTMLElement | null>} box  the line: one line high, as wide as its place
 *   gives it (so its own widths say nothing about the text)
 * @param {React.RefObject<HTMLElement | null>} text  the whole text inside it, inline, as wide as the
 *   text; there while the text shows
 * @param {string} key  the text: a new one is shown and measured whole first
 * @returns {boolean}  true while the whole text fits
 */
export function useFits(box, text, key) {
    const [state, setState] = useState({ key, fits: true });
    // the width the whole text needs, measured while it showed
    const need = useRef(0);
    const fits = state.key === key ? state.fits : true;
    useIsoLayoutEffect(() => {
        const el = box.current;
        if (!el) {
            return undefined;
        }
        // no text to measure (the key of a line that never turns into a count): it always fits
        if (fits) {
            need.current = text.current ? text.current.getBoundingClientRect().width : 0;
        }
        const check = () => {
            if (text.current) {
                need.current = text.current.getBoundingClientRect().width;
            }
            // half a pixel for rounding: clientWidth is whole pixels
            const now = need.current <= el.clientWidth + 0.5;
            setState((old) => (old.key === key && old.fits === now ? old : { key, fits: now }));
        };
        check();
        if (typeof ResizeObserver !== "function") {
            return undefined;
        }
        const ro = new ResizeObserver(check);
        ro.observe(el);
        if (text.current) {
            ro.observe(text.current);
        }
        return () => ro.disconnect();
    }, [key, fits]);
    return fits;
}
