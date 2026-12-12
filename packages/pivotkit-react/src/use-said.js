/*
 * The words of a live region that a screen reader reads out: emptied first and filled a moment later,
 * so the same words (a second "Sum of Revenue added to Values") are announced again; emptied again
 * after a while, so a screen reader that walks the page later finds no stale words, and the region
 * holds one message, never an old one beside a new one.
 */

import { useCallback, useEffect, useRef, useState } from "react";

/** How long (ms) the region stays empty before it says its words, and how long it says them. */
const SAY_AFTER = 100;
const SAY_FOR = 8000;

/** @returns {[string, (text: string) => void]}  the region's words now, and what says new ones */
export function useSaid() {
    const [said, setSaid] = useState("");
    const timers = useRef(/** @type {ReturnType<typeof setTimeout>[]} */ ([]));
    useEffect(() => () => timers.current.forEach(clearTimeout), []);
    const say = useCallback((/** @type {string} */ text) => {
        timers.current.forEach(clearTimeout);
        setSaid("");
        timers.current = [setTimeout(() => setSaid(text), SAY_AFTER), setTimeout(() => setSaid(""), SAY_FOR)];
    }, []);
    return [said, say];
}
