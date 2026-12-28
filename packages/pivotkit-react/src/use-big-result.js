/*
 * More room for the result. "Enlarge" lets the result fill the report (the field list, the zones and
 * the tips step aside; Escape inside the report, once no menu of it is open, or the same button brings
 * them back - report-keys.js); "Full screen" puts the whole report on the screen (the Fullscreen
 * API on the report's root, also inside a shadow root; Escape leaves it, the browser's own key, before
 * a menu would close;
 * not offered where the browser has no such API, such as Safari on an iPhone). Neither is part of the
 * view.
 */

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { rootOf } from "./dom.js";

/** Whether the browser can put an element of the page on the full screen. */
export function fullScreenSupported() {
    return typeof document !== "undefined" && Boolean(document.fullscreenEnabled) && typeof HTMLElement !== "undefined" && typeof HTMLElement.prototype.requestFullscreen === "function";
}

const never = () => () => {};

/**
 * The report's Enlarge and Full screen states and their toggles.
 * @param {React.RefObject<HTMLElement | null>} root
 */
export function useBigResult(root) {
    const [enlarged, setEnlarged] = useState(false);
    const [full, setFull] = useState(false);
    // read after hydration (the server snapshot is "no"), so a server render and its hydration match
    const fullOk = useSyncExternalStore(never, fullScreenSupported, () => false);
    useEffect(() => {
        const el = root.current;
        if (!el) {
            return undefined;
        }
        const doc = el.ownerDocument;
        // inside a shadow root the document names the host; the shadow root names the report's root
        const sync = () => setFull(/** @type {any} */ (rootOf(el))?.fullscreenElement === el);
        doc.addEventListener("fullscreenchange", sync);
        return () => doc.removeEventListener("fullscreenchange", sync);
    }, [root]);
    const toggleEnlarged = useCallback(() => setEnlarged((on) => !on), []);
    const toggleFull = () => {
        const el = root.current;
        if (!el) {
            return;
        }
        if (/** @type {any} */ (rootOf(el))?.fullscreenElement === el) {
            el.ownerDocument.exitFullscreen?.().catch(() => undefined);
        } else {
            el.requestFullscreen?.().catch(() => undefined);
        }
    };
    return { enlarged, setEnlarged, toggleEnlarged, full, fullOk, toggleFull };
}
