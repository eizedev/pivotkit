/*
 * "Show me" of a help topic in the report (help-show.js plans its steps): it marks one control at a
 * time, in the order a reader clicks them, with a card at it - "Step 2 of 3", what to do there, and
 * "Do it for me" (the guide clicks the control) or, at the last step, "Done". The reader's click on the
 * marked control, or Enter on it, takes the step; nothing that changes the report happens otherwise.
 * The control a menu opens from (the origin: a field's chip, a toolbar button) keeps a ring of its own
 * to the end; in a bottom sheet, which covers it, the sheet's head carries it. The rest of the report
 * is dimmed. Escape, "Done", a click elsewhere or the marked control going away (its menu closed) ends
 * it. A step that opens what the next one needs (the zones folded away, the field list, the other tab)
 * is skipped where that shows already; a step whose menu closed meanwhile (a view saved) opens it again.
 * A single step (an own question's, Swap, Undo) is a card alone: the reader's next press or key ends it.
 *
 * Controls draw their mark themselves by their key (HelpContext's `guide`); one found by its selector
 * gets the mark here. The card, the dimming and an own question's ring over the page's element are in
 * the browser's top layer, shown after the menu, so they are above it. The card takes no focus: the
 * marked control has it. Loaded with the help (help-module.js).
 */

import React, { useContext, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { hasTopLayer, LayerContext, useTopLayer } from "./popover.jsx";
import { fromOrigin, viewportOf } from "./place.js";
import { hostElement, shows } from "./help-show.js";
import { dimHoles, dimPath, placeCard } from "./help-place.js";
import { HELP_TEXTS } from "./help-topics.js";
import { fill } from "./labels.js";

/** How long "Show me" waits for a step's control (a menu loads on demand), in ms. */
const WAIT_MS = 4000;

/** The attributes the guide writes: the mark of a control found by its selector, the origin's, and the zone a sheet's head names. */
const MARK = "data-pk-guided";
const ORIGIN = "data-pk-guide-origin";
const FROM = "data-pk-guide-from";

/** The room the dimming leaves around what it keeps clear, in px. */
const HOLE_PAD = 6;

/**
 * A step's control in the report (or in its layer, where that is outside it), or the page's element of
 * an own question; null where it is not there or shows no box.
 * @param {HTMLElement} root
 * @param {HTMLElement | null} layer
 * @param {import("./use-help.js").GuideStep} step
 * @param {boolean} current  the step marked now: its key draws the mark (else it is found by its test id)
 * @returns {HTMLElement | null}
 */
function stepElement(root, layer, step, current) {
    if (step.target) {
        return hostElement(root, step.target);
    }
    const selector = step.select ?? (current ? `[${MARK}]` : `[data-testid="${String(step.key).replace(/["\\]/g, "\\$&")}"]`);
    /** @type {HTMLElement[]} */
    let found = [];
    try {
        found = /** @type {HTMLElement[]} */ ([...root.querySelectorAll(selector), ...(layer && !root.contains(layer) ? layer.querySelectorAll(selector) : [])]);
    } catch {
        // a selector the page cannot read (a field's name it cannot hold) finds nothing
    }
    const el = found[step.select ? (step.nth ?? 0) : 0] ?? null;
    return el && shows(el) ? el : null;
}

/**
 * Whether what a step that opens something opens shows already: its control is not there (the field
 * list open, no button for it), or says it is open or chosen (the zones, a tab).
 * @param {HTMLElement | null} el
 */
const done = (el) => !el || el.getAttribute("aria-expanded") === "true" || el.getAttribute("aria-selected") === "true";

/** A visible popover of the report's layer, or null. @param {HTMLElement | null} layer */
const openMenu = (layer) => /** @type {HTMLElement | null} */ (layer?.querySelector(".pk-popover:not(.pk-guide-card)") ?? null);

/**
 * The control the current step marks, once it shows: a step that opens what the next one needs is
 * skipped where that shows already, a step's menu that closed meanwhile is opened again by its `via`
 * buttons, and the guide ends when nothing came within WAIT_MS (while the reader works in the menu of
 * a `via` step, it waits) or when the control goes away.
 * @param {HTMLElement | null} root
 * @param {HTMLElement | null} layer
 * @param {import("./use-help.js").Guide} guide
 * @param {{ current: { end: () => void, skip: () => void } }} act
 */
function useMarked(root, layer, guide, act) {
    // the control with the guide it was found for: a new step has none until its own shows, from its
    // first render on (an effect would leave the last step's control for one frame)
    const [marked, setMarked] = useState(/** @type {{ el: HTMLElement | null, guide: unknown }} */ ({ el: null, guide: null }));
    const step = guide.steps[guide.at];
    useEffect(() => {
        if (!root) {
            return undefined;
        }
        if (step.prep && done(stepElement(root, layer, step, false))) {
            act.current.skip();
            return undefined;
        }
        let found = /** @type {HTMLElement | null} */ (null);
        let since = performance.now();
        const clicked = new Set();
        const check = () => {
            const el = stepElement(root, layer, step, true);
            if (found && (!el || !el.isConnected || el !== found)) {
                act.current.end();
                return;
            }
            if (el && !found) {
                found = el;
                // a control found by its selector gets the mark the others draw themselves
                if (step.select) {
                    el.setAttribute(MARK, "");
                }
                setMarked({ el, guide });
                return;
            }
            if (!el && step.via && !openMenu(layer)) {
                // the menu closed (a view saved): opened again, by the last of its buttons that shows
                const button = step.via.map((v) => /** @type {HTMLElement | null} */ (root.querySelector(v) ?? layer?.querySelector(v) ?? null)).filter((b) => b && b.getClientRects().length && !clicked.has(b)).pop();
                if (button) {
                    clicked.add(button);
                    since = performance.now();
                    button.click();
                }
            } else if (!el && step.via && openMenu(layer)) {
                since = performance.now();
            }
        };
        const mo = new MutationObserver(check);
        const watch = { subtree: true, childList: true, attributes: true, attributeFilter: [MARK, "hidden", "aria-expanded", "data-pk-open"] };
        mo.observe(root, watch);
        if (layer && !root.contains(layer)) {
            mo.observe(layer, watch);
        }
        check();
        const timer = setInterval(() => {
            check();
            if (!found && performance.now() - since > WAIT_MS) {
                act.current.end();
            }
        }, 250);
        return () => {
            mo.disconnect();
            clearInterval(timer);
            if (step.select) {
                found?.removeAttribute(MARK);
            }
        };
        // a new step, or the report's layer: the steps are fixed while the guide runs
    }, [root, layer, guide, step, act]);
    return marked.guide === guide ? marked.el : null;
}

/**
 * The origin: from the step that names one, its control's closest match (the whole chip, the field's
 * row) carries a ring of its own to the end; where the marked control is in a bottom sheet that covers
 * it, the sheet's head carries it, with the zone it is in.
 * @param {import("./use-help.js").Guide} guide
 * @param {HTMLElement | null} marked
 * @param {Record<string, string>} zones  the zones' names
 */
function useOrigin(guide, marked, zones) {
    const origin = useRef(/** @type {{ el: HTMLElement, from?: string } | null} */ (null));
    const step = guide.steps[guide.at];
    useEffect(() => {
        if (marked && step.origin) {
            const el = /** @type {HTMLElement} */ (marked.closest(step.origin) ?? marked);
            if (origin.current?.el !== el) {
                origin.current?.el.removeAttribute(ORIGIN);
                el.setAttribute(ORIGIN, "");
                origin.current = { el, from: step.from };
            }
        }
        const sheet = marked?.closest(".pk-sheet");
        const head = sheet && origin.current && !sheet.contains(origin.current.el) ? sheet.querySelector('[data-testid="menu-head"]') : null;
        if (!head || !origin.current) {
            return undefined;
        }
        head.setAttribute(ORIGIN, "");
        const from = origin.current.from && Object.hasOwn(zones, origin.current.from) ? zones[origin.current.from] : null;
        if (from) {
            head.setAttribute(FROM, from);
        }
        return () => {
            head.removeAttribute(ORIGIN);
            head.removeAttribute(FROM);
        };
    }, [marked, step, zones]);
    // the guide's end takes the origin's ring away
    useEffect(() => () => origin.current?.el.removeAttribute(ORIGIN), []);
    return origin;
}

/**
 * What the reader does while a control is marked: a click on it (or Enter on a control that is no
 * button) takes the step, at the last step ends the guide (not where the reader picks several, `keep`);
 * a click elsewhere, outside the card, and Escape end it. A single step ends at the next press or key.
 * The marked control outside a menu takes the focus (a menu gives it to its marked entry itself); the
 * card describes it for a screen reader.
 * @param {HTMLElement | null} marked
 * @param {import("./use-help.js").Guide} guide
 * @param {React.RefObject<HTMLElement | null>} card
 * @param {string} textId  the card's text
 * @param {{ current: { end: () => void, next: () => void } }} act
 */
function useReader(marked, guide, card, textId, act) {
    const step = guide.steps[guide.at];
    const single = guide.steps.length === 1;
    useEffect(() => {
        if (!marked) {
            return undefined;
        }
        const doc = marked.ownerDocument;
        if (!marked.closest(".pk-popover")) {
            marked.focus({ preventScroll: true });
        }
        // in a menu to its middle: the edge of a long menu fades out (levels.jsx: useMoreBelow); in
        // a bottom sheet's to its top, under the card above the sheet
        marked.scrollIntoView?.({ block: marked.closest(".pk-sheet") ? "start" : marked.closest(".pk-popover") ? "center" : "nearest", inline: "nearest" });
        const on = (/** @type {Event} */ e) => e.composedPath().includes(marked);
        const onCard = (/** @type {Event} */ e) => Boolean(card.current && e.composedPath().includes(card.current));
        const onKey = (/** @type {KeyboardEvent} */ e) => {
            if (e.key === "Escape" || (single && (e.key === "Enter" || e.key === " "))) {
                act.current.end();
            } else if ((e.key === "Enter" || e.key === " ") && on(e) && !marked.matches("button, input, select, textarea, a")) {
                // a control that acts on its keys, not on a click (a number of the table)
                act.current.next();
            }
        };
        const onDown = () => act.current.end();
        const onClick = (/** @type {MouseEvent} */ e) => {
            if (onCard(e)) {
                return;
            }
            if (!on(e)) {
                act.current.end();
            } else if (!(step.keep && guide.at === guide.steps.length - 1)) {
                act.current.next();
            }
        };
        // the card describes the report's control, for a screen reader that comes back to it; an
        // element of the page stays as the page made it
        const described = step.target ? null : marked.getAttribute("aria-describedby");
        if (!step.target) {
            marked.setAttribute("aria-describedby", [described, textId].filter(Boolean).join(" "));
        }
        doc.addEventListener("keydown", onKey, true);
        doc.addEventListener(single ? "pointerdown" : "click", single ? onDown : onClick, true);
        return () => {
            doc.removeEventListener("keydown", onKey, true);
            doc.removeEventListener(single ? "pointerdown" : "click", single ? onDown : onClick, true);
            if (step.target) {
                return;
            }
            if (described === null) {
                marked.removeAttribute("aria-describedby");
            } else {
                marked.setAttribute("aria-describedby", described);
            }
        };
    }, [marked, guide, step, single, card, textId, act]);
}

/** The words a control shows (its first line), else its name for a screen reader. @param {HTMLElement} el */
const nameOf = (el) => (el.innerText || el.textContent || "").trim().split("\n")[0] || el.getAttribute("aria-label") || el.title;

/**
 * The card's place beside the marked control (beside its menu, not over it), its arrow, the dimmed
 * report with its holes, and an own question's ring over the page's element: placed again every frame
 * while they move. A page's element taken away or hidden ends the guide.
 * @param {HTMLElement | null} marked
 * @param {HTMLElement | null} root
 * @param {HTMLElement | null} layer
 * @param {React.RefObject<HTMLElement | null>} card
 * @param {React.MutableRefObject<{ el: HTMLElement } | null>} origin
 * @param {boolean} hostTarget
 * @param {{ current: { end: () => void } }} act
 */
function usePlace(marked, root, layer, card, origin, hostTarget, act) {
    const [place, setPlace] = useState(/** @type {null | { marked: HTMLElement, card: { top: number, left: number }, side: string | null, arrow: number, ring: { top: number, left: number, width: number, height: number } | null, dim: { top: number, left: number, width: number, height: number, path: string } | null }} */ (null));
    useEffect(() => {
        const el = card.current;
        if (!marked || !el || !root) {
            return undefined;
        }
        let frame = 0;
        let last = "";
        const run = () => {
            if (!marked.isConnected || !marked.getClientRects().length) {
                act.current.end();
                return;
            }
            const menu = marked.closest(".pk-popover");
            const box = marked.getBoundingClientRect();
            const sheet = Boolean(menu?.classList.contains("pk-sheet"));
            const size = { width: el.offsetWidth, height: el.offsetHeight };
            const viewport = viewportOf(el.ownerDocument);
            // beside a menu, not over it; a bottom sheet's full width leaves room only above it, over the
            // dimmed report, so the card covers none of its entries; else at the control
            let beside = menu ? menu.getBoundingClientRect() : box;
            let at = placeCard(box, beside, size, viewport, menu && !sheet ? ["right", "left", "below", "above"] : sheet ? ["above"] : ["below", "above", "right", "left"]);
            if (sheet && !at.side) {
                beside = box;
                at = placeCard(box, box, size, viewport, ["below", "above"]);
            }
            const probe = el.hasAttribute("popover") ? null : layer?.querySelector(".pk-origin");
            const zero = probe ? probe.getBoundingClientRect() : { top: 0, left: 0 };
            const report = root.getBoundingClientRect();
            // the card is drawn above the dimming: no hole for it
            const kept = [beside, ...(origin.current?.el.isConnected ? [origin.current.el.getBoundingClientRect()] : [])];
            // a bottom sheet has its scrim: no second dimming over it
            const dim = sheet || hostTarget ? null : { ...fromOrigin({ top: report.top, left: report.left }, zero), width: report.width, height: report.height, path: dimPath(report, dimHoles(kept, report, HOLE_PAD)) };
            const ring = hostTarget ? { ...fromOrigin({ top: box.top, left: box.left }, zero), width: box.width, height: box.height } : null;
            const next = { marked, card: fromOrigin({ top: at.top, left: at.left }, zero), side: at.side, arrow: at.arrow, ring, dim };
            const key = JSON.stringify({ ...next, marked: null });
            if (key !== last) {
                last = key;
                setPlace(next);
            }
            frame = requestAnimationFrame(run);
        };
        run();
        return () => cancelAnimationFrame(frame);
    }, [marked, root, layer, card, origin, hostTarget, act]);
    // the place of this control, none yet for the next one's
    return place?.marked === marked ? place : null;
}

/**
 * The card of "Show me" at the marked control, while the guide runs, with the dimmed report and an own
 * question's ring over the page's element.
 * @param {{ guide: import("./use-help.js").Guide, root: HTMLElement | null, zones: Record<string, string>,
 *   onStep: (at: number) => void, onEnd: () => void }} props
 */
export function GuideCard({ guide, root, zones, onStep, onEnd }) {
    const { layer } = useContext(LayerContext);
    const [said, setSaid] = useState({ text: "", el: /** @type {HTMLElement | null} */ (null) });
    const card = useRef(/** @type {HTMLDivElement | null} */ (null));
    const ring = useRef(/** @type {HTMLDivElement | null} */ (null));
    const dimEl = useRef(/** @type {HTMLDivElement | null} */ (null));
    const textId = useId();
    const step = guide.steps[guide.at];
    const count = guide.steps.length;
    const last = guide.at === count - 1;
    // the latest guide for the listeners made once per step
    const act = useRef({ end: onEnd, next: () => {}, skip: () => {} });
    useEffect(() => {
        act.current = { end: onEnd, next: () => (last ? onEnd() : onStep(guide.at + 1)), skip: () => onStep(guide.at + 1) };
    });
    const marked = useMarked(root, layer, guide, act);
    const origin = useOrigin(guide, marked, zones);
    useReader(marked, guide, card, textId, act);
    const place = usePlace(marked, root, layer, card, origin, Boolean(step.target), act);
    // the control's own words fill `{name}`: what it shows, else its name for a screen reader
    const text = marked && step.text.includes("{name}") ? fill(step.text, { name: nameOf(marked) }) : step.text;
    // said a moment after it shows, so a screen reader announces it (a live region filled later)
    useEffect(() => {
        if (!marked) {
            return undefined;
        }
        const t = setTimeout(() => setSaid({ text, el: marked }), 50);
        return () => clearTimeout(t);
    }, [marked, text]);
    const saidNow = said.el === marked && said.text === text ? text : "";
    const [top] = useState(() => hasTopLayer());
    // after the menu: drawn above it, a bottom sheet too; the dimming first, the card last
    useTopLayer(Boolean(marked), [dimEl, ring, card], `${guide.at}:${Boolean(place?.dim)}`, layer);
    if (!marked || !layer) {
        return null;
    }
    const t = HELP_TEXTS[guide.lang];
    const hidden = { top: 0, left: 0, visibility: /** @type {const} */ ("hidden") };
    const inTopLayer = top ? { popover: "manual" } : {};
    // a press on the card is inside the menu the control is in: it stays open (popover.jsx: data-pk-parent)
    const parent = marked.closest(".pk-popover")?.id;
    const keep = (/** @type {React.MouseEvent} */ e) => e.preventDefault();
    return createPortal(
        <>
            {place?.dim ? (
                <div ref={dimEl} {...inTopLayer} className="pk-guide-dim" style={{ top: place.dim.top, left: place.dim.left, width: place.dim.width, height: place.dim.height }} aria-hidden="true" data-testid="help-dim">
                    <svg width={place.dim.width} height={place.dim.height} focusable="false">
                        <path d={place.dim.path} fillRule="evenodd" />
                    </svg>
                </div>
            ) : null}
            {step.target ? <div ref={ring} {...inTopLayer} className="pk-guide-ring" style={place?.ring ?? hidden} data-testid="help-ring" /> : null}
            {count === 1 ? (
                <div ref={card} {...inTopLayer} id={textId} className="pk-guide-card" role="status" lang={step.lang} style={place?.card ?? hidden} data-testid="help-card">
                    {saidNow}
                </div>
            ) : (
                <div ref={card} {...inTopLayer} className="pk-guide-card pk-guide-steps" data-pk-parent={parent} style={place?.card ?? hidden} data-testid="help-card">
                    {place?.side ? <span className={`pk-guide-arrow pk-guide-arrow-${place.side}`} style={place.side === "right" || place.side === "left" ? { top: place.arrow } : { left: place.arrow }} aria-hidden="true" /> : null}
                    <p id={textId} role="status" className="pk-guide-text">
                        <span className="pk-guide-count" data-testid="help-card-count">
                            {fill(t.stepOf, { n: guide.at + 1, m: count })}
                        </span>
                        <span lang={step.lang} data-testid="help-card-text">
                            {saidNow}
                        </span>
                    </p>
                    {last ? (
                        <button type="button" className="pk-btn pk-guide-btn" onMouseDown={keep} onClick={onEnd} data-testid="help-done">
                            {t.done}
                        </button>
                    ) : (
                        <button type="button" className="pk-btn pk-guide-btn" onMouseDown={keep} onClick={() => marked.click()} data-testid="help-do">
                            {t.doIt}
                        </button>
                    )}
                </div>
            )}
        </>,
        layer
    );
}
