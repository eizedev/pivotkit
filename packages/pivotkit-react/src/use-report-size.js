/*
 * The report's size classes, from its own box, not the window: the width class ("narrow", "medium",
 * "wide", data-pk-size) and whether it is low (short), which folds the zones (use-zone-fold.js). Also
 * the report's least height (useFitHeight) and Enlarge and Full screen (useBigResult), which the
 * height check reads. The skeleton's frame takes the classes alone (useSizeClass).
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { layerOpen } from "./dom.js";
import { useIsoLayoutEffect } from "./iso.js";
import { useBigResult } from "./use-big-result.js";
import { useFitHeight } from "./use-fit-height.js";

/** Width classes of the report (its own width, not the window's). */
const sizeOf = (/** @type {number} */ width) => (width < 640 ? "narrow" : width < 1024 ? "medium" : "wide");

/**
 * Below this height (px, border box) the report starts with its zones folded into one line, the
 * compact layout; a narrow report (its zones stacked, one line each) below COMPACT_HEIGHT_NARROW.
 */
const COMPACT_HEIGHT = 600;
const COMPACT_HEIGHT_NARROW = 820;

/** Whether a report of this width class and height starts compact. */
const compactAt = (size, height) => height < (size === "narrow" ? COMPACT_HEIGHT_NARROW : COMPACT_HEIGHT);
// how long the pointer rests before a waiting fold check runs (watchSize)
const REST_MS = 250;

/**
 * Watches the report's box: sets the width class and the measured height class before the first
 * paint, so a low report never shows its zones open for a frame, and again on every resize. A box
 * lower than the open zones need (fit) is low too. `checkLow` gets the check for a change inside a box
 * of the same size (useFitHeight calls it), `hold` what a drop calls. Returns the cleanup.
 * @param {HTMLElement} el  the report's root
 * @param {{ fit: React.MutableRefObject<import("./use-fit-height.js").FitState>, checkLow: React.MutableRefObject<() => void>,
 *   hold: React.MutableRefObject<() => void>, setSize: (size: string) => void, setMeasuredShort: (short: boolean) => void,
 *   setShort: (short: boolean) => void }} report
 */
function watchSize(el, { fit, checkLow, hold, setSize, setMeasuredShort, setShort }) {
    const box = el.getBoundingClientRect();
    // the width class before the first paint too: never a frame of the wide layout on a phone
    setSize(sizeOf(box.width));
    const first = compactAt(sizeOf(box.width), box.height);
    setMeasuredShort(first);
    // the layout follows the first measure at once, not once a popover closes
    setShort(first);
    // low: below the size class's height, or too low for what the open zones need (then the
    // report would grow past its box; folded, it fits)
    const low = (/** @type {"narrow" | "medium" | "wide"} */ width, /** @type {number} */ height) => compactAt(width, height) || (fit.current.open > 0 && height <= fit.current.open + 1);
    // what the open zones need changed inside a box of the same size (an edit of the fields, a
    // language, a font): while the user works in the zones' section or the Fields list (a drag, the
    // focus or the pointer in them, or a menu open, such as one of its "+ Add") the check waits, and runs once
    // they have left both, so the area never folds under their hand. A resize of the box and the
    // load decide at once (below).
    let waiting = false;
    // where the user last pressed or put the focus: in the section or a menu (the layer), a pick
    // that closed its menu leaves the focus nowhere for a moment before it reaches the new chip
    let lastInArea = false;
    // a drop just landed: the zones stay open under the hand that dropped (the height fold is lifted
    // if it was on: the drag had opened them), though neither the pointer nor the focus says the user
    // is there (the drag held the pointer, so the section is not hovered until it moves; the focus
    // stays where the drag started, or drops to the page with the dragged chip). It lasts until the
    // user moves the pointer, presses or moves the focus: then those say where they are.
    let dropped = false;
    // the work area: the zones' section and the Fields list (open, a rail or the phone's drawer, and
    // the toolbar's Fields button that opens the drawer), where the next field comes from, so a
    // series of drags never folds the zones between them
    const work = () => [el.querySelector(".pk-zone-section"), el.querySelector(".pk-panel"), el.querySelector('[data-pk-opener="fields"]')];
    const inArea = (/** @type {EventTarget | null} */ t) => t instanceof Node && Boolean(work().some((part) => part?.contains(t)) || el.querySelector(".pk-layer")?.contains(t));
    const note = (/** @type {Event} */ e) => {
        lastInArea = inArea(e.composedPath()[0] ?? e.target);
    };
    el.addEventListener("pointerdown", note, true);
    el.addEventListener("focusin", note, true);
    const doc = el.ownerDocument;
    const LEAVE_EVENTS = ["pointermove", "pointerdown", "focusin"];
    const moved = () => {
        dropped = false;
        LEAVE_EVENTS.forEach((type) => doc.removeEventListener(type, moved, true));
        retry();
    };
    hold.current = () => {
        dropped = true;
        LEAVE_EVENTS.forEach((type) => doc.addEventListener(type, moved, true));
        setMeasuredShort(false);
        setShort(false);
        // waits from now (busy), so the check runs once the user leaves, though the box may not change
        checkLow.current();
    };
    const busy = () => {
        const section = el.querySelector(".pk-zone-section");
        if (!section) {
            return false;
        }
        const active = /** @type {Document | ShadowRoot} */ (el.getRootNode()).activeElement;
        const focusGone = !active || active === el.ownerDocument.body;
        const here = work().some((part) => part?.matches(":hover") || part?.matches(":focus-within"));
        return Boolean(dropped || layerOpen(el.querySelector(".pk-layer")) || here || section.querySelector(".pk-dropping") || (lastInArea && focusGone));
    };
    let again = 0;
    const retry = () => {
        clearTimeout(again);
        // once the focus or the pointer has moved on and the pointer rests: on its way from the
        // zones to the field list it may cross the result, which is no reason to fold
        again = window.setTimeout(() => waiting && checkLow.current(), REST_MS);
    };
    const watch = (on) => {
        const how = on ? "addEventListener" : "removeEventListener";
        el[how]("pointerout", retry);
        el[how]("focusout", retry);
        // A menu can remove its focused button without focusout, then restore focus to the toolbar.
        el[how]("focusin", retry);
        doc[how]("pointerup", retry);
        doc[how]("pointermove", retry);
    };
    checkLow.current = () => {
        if (busy()) {
            if (!waiting) {
                waiting = true;
                watch(true);
            }
            return;
        }
        if (waiting) {
            waiting = false;
            watch(false);
        }
        const now = el.getBoundingClientRect();
        setMeasuredShort(low(sizeOf(now.width), now.height));
    };
    const release = () => {
        el.removeEventListener("pointerdown", note, true);
        el.removeEventListener("focusin", note, true);
        LEAVE_EVENTS.forEach((type) => doc.removeEventListener(type, moved, true));
        clearTimeout(again);
        if (waiting) {
            waiting = false;
            watch(false);
        }
    };
    if (typeof ResizeObserver !== "function") {
        return release;
    }
    // Two observers on purpose: this one reads the report's box in its callback, so the width
    // class and the fold follow a resize in the same frame. useFitHeight's measures the column a
    // frame later (setting min-height in the callback would loop) and calls checkLow when what
    // the open zones need changes inside a box of the same size. A box at most 1 px higher than
    // what they need counts as too low (`<= open + 1`): measures round, and a growing report's
    // min-height makes its box exactly as high as it needs. Right after a drop the box changes with
    // the zones the drop opened: that waits as an edit does.
    const ro = new ResizeObserver(([entry]) => {
        const width = sizeOf(entry.contentRect.width);
        setSize(width);
        if (dropped) {
            checkLow.current();
            return;
        }
        setMeasuredShort(low(width, entry.borderBoxSize?.[0]?.blockSize ?? el.getBoundingClientRect().height));
    });
    ro.observe(el);
    return () => {
        checkLow.current = () => {};
        hold.current = () => {};
        release();
        ro.disconnect();
    };
}

/**
 * The size classes alone, for the report's frame while it waits (the skeleton): the width class and
 * whether the report is low, by the same rules as the report, set before the first paint and on every
 * resize, so the skeleton lays out as the report will. watchSize does more for the report itself (what
 * the open zones need, waiting while the user works in them), so it keeps its own observer.
 * @param {React.RefObject<HTMLElement | null>} root  the frame's root
 * @returns {{ size: "narrow" | "medium" | "wide", short: boolean }}
 */
export function useSizeClass(root) {
    const [classes, setClasses] = useState(/** @type {{ size: "narrow" | "medium" | "wide", short: boolean }} */ ({ size: "wide", short: false }));
    useIsoLayoutEffect(() => {
        const el = root.current;
        if (!el) {
            return undefined;
        }
        const measure = () => {
            const box = el.getBoundingClientRect();
            const size = sizeOf(box.width);
            const short = compactAt(size, box.height);
            setClasses((old) => (old.size === size && old.short === short ? old : { size, short }));
        };
        measure();
        if (typeof ResizeObserver !== "function") {
            return undefined;
        }
        const ro = new ResizeObserver(measure);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);
    return classes;
}

/**
 * @param {{ root: React.RefObject<HTMLElement | null>, main: React.RefObject<HTMLElement | null>, grow: boolean,
 *   layer: HTMLElement | null }} options  main: the column with the toolbar, the zones and the result;
 *   grow: the report may grow past its box; layer: the report's layer of popovers
 */
export function useReportSize({ root, main, grow, layer }) {
    const [size, setSize] = useState("wide");
    // the measured height class, and the one the layout follows: a change waits while a popover is
    // open, so a resize never pulls the zones (and a chip menu's anchor) from under the user
    const [measuredShort, setMeasuredShort] = useState(false);
    const [short, setShort] = useState(false);
    // the low check, also when the open zones need more in a box that keeps its size (#93)
    const checkLow = useRef(() => {});
    // a drop placed a field: the zones wait to fold until the user has left them (watchSize)
    const hold = useRef(() => {});
    const holdFold = useCallback(() => hold.current(), []);
    // the report's least height: it grows past a host box too low for it (use-fit-height.js)
    const fit = useFitHeight(root, main, grow, checkLow);
    const big = useBigResult(root);
    useIsoLayoutEffect(() => {
        const el = root.current;
        if (!el) {
            return undefined;
        }
        return watchSize(el, { fit, checkLow, hold, setSize, setMeasuredShort, setShort });
    }, []);
    useEffect(() => {
        if (measuredShort === short) {
            return undefined;
        }
        const apply = () => {
            if (!layerOpen(layer)) {
                setShort(measuredShort);
            }
        };
        apply();
        if (!layer || typeof MutationObserver !== "function") {
            return undefined;
        }
        // a popover is open: apply when it closes
        const mo = new MutationObserver(apply);
        mo.observe(layer, { childList: true });
        return () => mo.disconnect();
    }, [measuredShort, short, layer]);
    return { size, short, big, holdFold };
}
