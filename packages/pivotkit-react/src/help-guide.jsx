/*
 * "Show me" of a help topic in the report (help-show.js has the plan): it opens what is folded away
 * (the zones, the field list), then opens the menu with a click on its button as a reader would (a
 * chip, Export, Views), and marks the control of the step there (HelpContext's `guide`: the control
 * draws its ring, [data-pk-guided]). A small card beside it says the step until the reader acts: a
 * press or a key that runs it, or the menu closing - one Escape closes the menu and ends it with it.
 * The card is in the browser's top layer, shown after the menu (a bottom sheet too), so it is above
 * it; it takes no focus, the marked control has it. An own question's "Show me" marks an element of
 * the page instead (`target`, help-show.js: hostElement): the report's styles do not reach it, so a
 * ring of the same look is drawn over it in the report's layer, below the card. Loaded with the help
 * (help-module.js).
 */

import React, { useContext, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { hasTopLayer, LayerContext, useTopLayer } from "./popover.jsx";
import { fromOrigin, viewportOf } from "./place.js";
import { hostElement, placeBeside } from "./help-show.js";

/** How long "Show me" waits for what it opens (a menu loads on demand), in ms. */
const WAIT_MS = 4000;

/**
 * Waits a frame at a time until `find` gives an element, at most WAIT_MS.
 * @param {() => Element | null | undefined} find
 * @returns {Promise<Element | null>}
 */
function whenThere(find) {
    const start = performance.now();
    return new Promise((done) => {
        const look = () => {
            const el = find();
            if (el || performance.now() - start > WAIT_MS) {
                done(el ?? null);
            } else {
                requestAnimationFrame(look);
            }
        };
        look();
    });
}

/**
 * Opens what the plan's control is in: the zones while they are folded, the field list (its drawer
 * on a narrow report, else from its rail). Each by its own button, as a reader opens it.
 * @param {HTMLElement} root  the report
 * @param {"zones" | "fields" | null | undefined} first
 */
function openFirst(root, first) {
    /** @param {string} selector */
    const click = (selector) => /** @type {HTMLElement | null} */ (root.querySelector(selector))?.click();
    if (first === "zones" && !root.querySelector('[data-testid="zone-section"][data-pk-open]')) {
        click('[data-testid="layout-summary"]');
    } else if (first === "fields" && root.dataset.pkSize === "narrow") {
        click('[data-pk-opener="fields"]');
    } else if (first === "fields" && root.dataset.pkFields === "collapsed") {
        click('[data-testid="expand-fields"]');
    }
}

/**
 * The key a control is marked by: the plan's, and for "value-cell" the number of the table the arrow
 * keys start from (its tab stop), by its row and column (table.jsx).
 * @param {HTMLElement} root
 * @param {string} mark
 */
function markKey(root, mark) {
    const cell = mark === "value-cell" ? /** @type {HTMLElement | null} */ (root.querySelector('[data-testid="pivot-table"] td[tabindex="0"]')) : null;
    return cell ? `cell-${cell.dataset.r}-${cell.dataset.c}` : mark;
}

/**
 * Runs "Show me": what is folded away opens, the control is marked (`mark` or `select`), and the
 * menu it is in opens with a click on its button.
 * @param {import("./help-show.js").ShowPlan} plan  one with a `mark` or a `select`
 * @param {string} text  the step the card says
 * @param {{ root: HTMLElement, setGuide: (guide: import("./use-help.js").Guide | null) => void }} report
 */
export async function startGuide(plan, text, { root, setGuide }) {
    openFirst(root, plan.first);
    // a control that draws no mark of its own is marked by its selector (GuideCard)
    setGuide(plan.select ? { key: `select:${plan.select}`, text, select: plan.select } : { key: markKey(root, /** @type {string} */ (plan.mark)), text });
    if (!plan.open) {
        return;
    }
    // a selector the page cannot read (a field name it cannot hold) finds nothing: no card points into the void
    const find = () => {
        try {
            return root.querySelectorAll(/** @type {string} */ (plan.open))[plan.at ?? 0];
        } catch {
            return null;
        }
    };
    const opener = /** @type {HTMLElement | null} */ (await whenThere(find));
    if (!opener) {
        setGuide(null);
        return;
    }
    opener.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    if (opener.getAttribute("aria-expanded") !== "true") {
        opener.click();
    }
}

/**
 * The control "Show me" marks: found once the menu shows it (`[data-pk-guided]`, or the plan's
 * `select`, which gets that mark here), the page's element of an own question (`target`); the end
 * when it goes (the menu closes), or when nothing came within WAIT_MS (the menus did not load).
 * @param {HTMLElement | null} root
 * @param {HTMLElement | null} layer
 * @param {import("./use-help.js").Guide} guide
 * @param {React.MutableRefObject<() => void>} end
 */
function useMarked(root, layer, { key, target, select }, end) {
    const [marked, setMarked] = useState(/** @type {HTMLElement | null} */ (null));
    useEffect(() => {
        if (!root) {
            return undefined;
        }
        const mark = select ?? "[data-pk-guided]";
        const find = () => (target ? hostElement(root, target) : /** @type {HTMLElement | null} */ (layer?.querySelector(mark) ?? root.querySelector(mark)));
        let found = /** @type {HTMLElement | null} */ (null);
        const check = () => {
            const el = find();
            if (found && (!el || !el.isConnected)) {
                end.current();
            } else if (el && el !== found) {
                // a control marked by its selector gets the mark the others draw themselves
                if (select) {
                    found?.removeAttribute("data-pk-guided");
                    el.setAttribute("data-pk-guided", "");
                }
                found = el;
                setMarked(el);
            }
        };
        const mo = new MutationObserver(check);
        mo.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-pk-guided"] });
        if (layer && !root.contains(layer)) {
            mo.observe(layer, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-pk-guided"] });
        }
        check();
        const timer = setTimeout(() => found || end.current(), WAIT_MS);
        return () => {
            mo.disconnect();
            clearTimeout(timer);
            if (select) {
                found?.removeAttribute("data-pk-guided");
            }
        };
    }, [root, layer, key, target, select, end]);
    return marked;
}

/**
 * The card of "Show me" beside the marked control, while it is there and until the reader acts, and
 * the ring over a marked element of the page.
 * @param {{ guide: import("./use-help.js").Guide, root: HTMLElement | null, onEnd: () => void }} props
 */
export function GuideCard({ guide, root, onEnd }) {
    const { layer } = useContext(LayerContext);
    const [said, setSaid] = useState("");
    const ref = useRef(/** @type {HTMLDivElement | null} */ (null));
    const ring = useRef(/** @type {HTMLDivElement | null} */ (null));
    const [pos, setPos] = useState(/** @type {{ top: number, left: number } | null} */ (null));
    const [box, setBox] = useState(/** @type {{ top: number, left: number, width: number, height: number } | null} */ (null));
    const { target } = guide;
    const cardId = useId();
    const end = useRef(onEnd);
    useEffect(() => {
        end.current = onEnd;
    });
    const marked = useMarked(root, layer, guide, end);
    // the reader acts: a press anywhere, Enter or Space, Escape
    useEffect(() => {
        if (!marked) {
            return undefined;
        }
        const doc = marked.ownerDocument;
        // a control in no menu (a tab, a number of the table) takes the focus here; a menu gives it
        // to the marked entry itself (data-autofocus)
        if (!marked.closest(".pk-popover")) {
            marked.focus({ preventScroll: true });
        }
        // in a menu to its middle: the edge of a long menu fades out (levels.jsx: useMoreBelow)
        marked.scrollIntoView?.({ block: marked.closest(".pk-popover") ? "center" : "nearest", inline: "nearest" });
        const onKey = (/** @type {KeyboardEvent} */ e) => {
            if (e.key === "Enter" || e.key === " " || e.key === "Escape") {
                end.current();
            }
        };
        const onDown = () => end.current();
        // the card describes the report's control, for a screen reader that comes back to it; an
        // element of the page stays as the page made it
        const described = target ? null : marked.getAttribute("aria-describedby");
        if (!target) {
            marked.setAttribute("aria-describedby", [described, cardId].filter(Boolean).join(" "));
        }
        doc.addEventListener("keydown", onKey, true);
        doc.addEventListener("pointerdown", onDown, true);
        // said a moment after it shows, so a screen reader announces it (a live region filled later)
        const t = setTimeout(() => setSaid(guide.text), 50);
        return () => {
            doc.removeEventListener("keydown", onKey, true);
            doc.removeEventListener("pointerdown", onDown, true);
            clearTimeout(t);
            if (target) {
                return;
            }
            if (described === null) {
                marked.removeAttribute("aria-describedby");
            } else {
                marked.setAttribute("aria-describedby", described);
            }
        };
    }, [marked, guide.text, target, cardId]);
    // beside the menu the control is in (or the control), placed again while it moves
    useEffect(() => {
        const el = ref.current;
        if (!marked || !el) {
            return undefined;
        }
        let frame = 0;
        const place = () => {
            // a page's element taken away or hidden (no box): nothing left to point at
            if (!marked.isConnected || !marked.getClientRects().length) {
                end.current();
                return;
            }
            const beside = (marked.closest(".pk-popover") ?? marked).getBoundingClientRect();
            const next = placeBeside(beside, { width: el.offsetWidth, height: el.offsetHeight }, viewportOf(el.ownerDocument));
            const probe = el.hasAttribute("popover") ? null : layer?.querySelector(".pk-origin");
            const origin = probe ? probe.getBoundingClientRect() : { top: 0, left: 0 };
            const at = fromOrigin(next, origin);
            setPos((p) => (p && p.top === at.top && p.left === at.left ? p : at));
            if (target) {
                const r = fromOrigin({ top: beside.top, left: beside.left, width: beside.width, height: beside.height }, origin);
                setBox((b) => (b && b.top === r.top && b.left === r.left && b.width === r.width && b.height === r.height ? b : r));
            }
            frame = requestAnimationFrame(place);
        };
        place();
        return () => cancelAnimationFrame(frame);
    }, [marked, layer, target]);
    const [top] = useState(() => hasTopLayer());
    // after the menu: drawn above it, a bottom sheet too; the ring before the card, so the card is above it
    useTopLayer(Boolean(marked), [ring, ref], marked, layer);
    if (!marked || !layer) {
        return null;
    }
    const hidden = { top: 0, left: 0, visibility: /** @type {const} */ ("hidden") };
    const inTopLayer = top ? { popover: "manual" } : {};
    return createPortal(
        <>
            {target ? <div ref={ring} {...inTopLayer} className="pk-guide-ring" style={box ?? hidden} data-testid="help-ring" /> : null}
            <div ref={ref} {...inTopLayer} id={cardId} className="pk-guide-card" role="status" style={pos ?? hidden} data-testid="help-card">
                {said}
            </div>
        </>,
        layer
    );
}
