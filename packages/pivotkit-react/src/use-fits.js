/*
 * Whether a line of text fits its box whole: the zones' folded summary shows its list of fields where
 * it fits, else a count (zones.jsx). The text is measured whole each time it changes, before the
 * first paint; a resize of the box compares the width it needed with the width the box has now.
 */

import { useRef, useState } from "react";
import { useIsoLayoutEffect } from "./iso.js";

/**
 * @param {React.RefObject<HTMLElement | null>} box  the line, one line high (white-space: nowrap) and
 *   as wide as its place gives it, not as its text
 * @param {string} key  the text: a new one is shown and measured whole first
 * @returns {boolean}  true while the whole text fits
 */
export function useFits(box, key) {
    const [state, setState] = useState({ key, fits: true });
    // the width the whole text needs, measured while it showed
    const need = useRef(0);
    const fits = state.key === key ? state.fits : true;
    useIsoLayoutEffect(() => {
        const el = box.current;
        if (!el) {
            return undefined;
        }
        if (fits) {
            need.current = el.scrollWidth;
        }
        const check = () => {
            const now = need.current <= el.clientWidth;
            setState((old) => (old.key === key && old.fits === now ? old : { key, fits: now }));
        };
        check();
        if (typeof ResizeObserver !== "function") {
            return undefined;
        }
        const ro = new ResizeObserver(check);
        ro.observe(el);
        return () => ro.disconnect();
    }, [key, fits]);
    return fits;
}
