/*
 * DOM helpers that also work inside a shadow root (the web component mounts the report in one):
 * the focused element is read from the node's own root, clicks outside are decided on the event's
 * composed path, and Escape closes only the topmost layer (popover, dialog, drawer) of a page.
 */

import { createContext, useContext, useEffect, useId, useRef, useSyncExternalStore } from "react";
import { useIsoLayoutEffect } from "./iso.js";

/**
 * The prefix of the names of a report's form fields (useFormPrefix sets one per report instance, after
 * mounting: React's useId is unique inside one React root only, and two web components are two roots).
 */
export const FormNameContext = createContext("pk");

/** A subscription to something that never changes (useSyncExternalStore of a value chosen once). */
const staysTheSame = () => () => undefined;

/**
 * The prefix of this report's form field names, for FormNameContext: chosen in the browser, so a server
 * render and its hydration agree (the server's snapshot is the plain prefix).
 * @returns {string}
 */
export function useFormPrefix() {
    const own = useRef(/** @type {string | null} */ (null));
    return useSyncExternalStore(staysTheSame, () => (own.current ??= `pk-${Math.random().toString(36).slice(2, 8)}`), () => "pk");
}

/**
 * A name for a form field (input, select, textarea) of this report: browsers autofill and restore by
 * name, and list a field without a name or id as a problem of the page. A component with several
 * fields adds a suffix of its own to it (`${name}-op`); a group of radios or checkboxes shares one.
 * @returns {string}
 */
export function useFormName() {
    const prefix = useContext(FormNameContext);
    return `${prefix}-${useId().replace(/[^A-Za-z0-9_-]/g, "")}`;
}

/**
 * True while a popover or menu of the report is open in its layer (the layer also holds a probe).
 * @param {HTMLElement | null | undefined} layer
 */
export const layerOpen = (layer) => Boolean(layer && [...layer.children].some((c) => !c.classList.contains("pk-origin")));

/** True on a Mac, an iPhone or an iPad, where shortcuts take ⌘. */
const apple = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/** How the shortcuts write their modifier key: "⌘" on a Mac, an iPhone or an iPad, else the language's Ctrl key. */
export const modKey = (ctrl = "Ctrl+") => (apple() ? "⌘" : ctrl);

/** The modifier key as aria-keyshortcuts names it, in every language: "Meta+" where modKey is ⌘, else "Control+". */
export const ariaModKey = () => (apple() ? "Meta+" : "Control+");

/** Elements that can take the focus (by Tab or not: tabStops says which Tab stops at). */
export const FOCUSABLE = "button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])";

/**
 * The document or shadow root a node is in.
 * @param {Node | null | undefined} node
 * @returns {Document | ShadowRoot | null}
 */
export function rootOf(node) {
    const root = node && typeof node.getRootNode === "function" ? node.getRootNode() : null;
    if (root && (root.nodeType === 9 || root.nodeType === 11)) {
        return /** @type {Document | ShadowRoot} */ (root);
    }
    return typeof document !== "undefined" ? document : null;
}

/**
 * The focused element of a node's root: inside a shadow root its own activeElement, not the host.
 * @param {Node | null | undefined} node
 * @returns {Element | null}
 */
export function activeIn(node) {
    return rootOf(node)?.activeElement ?? null;
}

/**
 * Focuses the report an element is in. A control that is disabled or goes away while it has the focus
 * (Undo with no step left, a status note closed or timed out) would drop the focus to the page,
 * outside the report and its keys.
 * @param {Element | null | undefined} el
 */
export function focusReportOf(el) {
    /** @type {HTMLElement | null | undefined} */ (el?.closest(".pk-root"))?.focus({ preventScroll: true });
}

/**
 * An element that goes while it has the focus gives it to the report first, so the report's keys keep
 * working: the browser would drop it to the page. Call it in a component that leaves with the element.
 * @param {React.RefObject<HTMLElement | null>} ref
 */
export function useFocusKept(ref) {
    useIsoLayoutEffect(() => {
        const el = ref.current;
        // runs before the element leaves the page, while it still has the focus
        return () => {
            if (el?.contains(activeIn(el))) {
                focusReportOf(el);
            }
        };
    }, [ref]);
}

/**
 * Whether an event happened inside one of the elements, across shadow root boundaries.
 * @param {Event} event
 * @param {Array<Element | null | undefined>} elements
 */
export function eventWithin(event, elements) {
    const path = typeof event.composedPath === "function" ? event.composedPath() : [];
    return elements.some((el) => el && (path.includes(el) || (event.target instanceof Node && el.contains(event.target))));
}

/**
 * The stops Tab makes in a container, in order - the one definition of a Tab stop in the report:
 * what can take the focus (FOCUSABLE) with a tabindex of 0 or more (a roving list's other items are
 * -1), shown (a box, not visibility: hidden) and not inert, and of a group of radios the checked one
 * (else its first), as the browser steps.
 * @param {Element | ShadowRoot} container
 * @returns {HTMLElement[]}
 */
export function tabStops(container) {
    const all = /** @type {HTMLElement[]} */ ([...container.querySelectorAll(FOCUSABLE)]).filter(
        (el) => el.tabIndex >= 0 && !el.closest("[inert]") && el.getClientRects().length > 0 && el.ownerDocument.defaultView?.getComputedStyle(el).visibility !== "hidden"
    );
    const radio = (/** @type {Element} */ el) => el instanceof HTMLInputElement && el.type === "radio" && el.name !== "";
    return all.filter((el) => {
        if (!radio(el)) {
            return true;
        }
        const group = all.filter((o) => radio(o) && /** @type {HTMLInputElement} */ (o).name === /** @type {HTMLInputElement} */ (el).name);
        const checked = group.find((o) => /** @type {HTMLInputElement} */ (o).checked);
        return el === (checked ?? group[0]);
    });
}

/**
 * The stop Tab goes to from an element of the page or its shadow root, popovers left out (the one it
 * leaves closes); null at the end of the root.
 * @param {HTMLElement} el
 * @returns {HTMLElement | null}
 */
export function stopAfter(el) {
    const root = rootOf(el);
    const scope = root && root.nodeType === 9 ? /** @type {Document} */ (root).body : root;
    if (!scope) {
        return null;
    }
    const stops = tabStops(/** @type {Element | ShadowRoot} */ (scope)).filter((s) => !s.closest(".pk-popover"));
    const at = stops.indexOf(el);
    return at === -1 ? null : stops[at + 1] ?? null;
}

/*
 * Who takes Tab: the innermost handler that moves the focus itself calls preventDefault(), and every
 * handler further out leaves a Tab that is defaultPrevented alone. Inside a menu, tabLeaves
 * (levels.jsx) leaves the menu; inside a popover, Popover's onKeyDown moves between its stops
 * (tabWithin; past the ends it closes) or, in a bottom sheet, keeps Tab inside (trapTab), as useModal
 * does for the drawer and the drill-down. The focus is always moved by pivotkit, by tabStops, never
 * left to the browser inside a layer: WebKit leaves a popover in the top layer for the page's body.
 */

/**
 * Tab and Shift+Tab inside a popover: moves the focus to the next (or previous) stop inside and
 * returns "moved", or returns "out" when the focus is at the last (first) stop, for the caller to
 * decide; null for any other key, a Tab taken already, or a focus outside the container.
 * @param {KeyboardEvent | React.KeyboardEvent} event
 * @param {Element | null} container
 * @returns {"moved" | "out" | null}
 */
export function tabWithin(event, container) {
    const active = activeIn(container);
    if (event.key !== "Tab" || event.defaultPrevented || !container || !active || !container.contains(active)) {
        return null;
    }
    const stops = tabStops(container);
    const at = stops.indexOf(/** @type {HTMLElement} */ (active));
    const next = at === -1 ? (event.shiftKey ? stops.length - 1 : 0) : at + (event.shiftKey ? -1 : 1);
    if (next < 0 || next >= stops.length) {
        return "out";
    }
    event.preventDefault();
    stops[next].focus();
    return "moved";
}

/**
 * Keeps Tab and Shift+Tab inside a container (a modal layer): to its next stop, from the last to the
 * first and back, a focus outside it to its first (last) stop. A Tab taken already is left alone.
 * @param {KeyboardEvent | React.KeyboardEvent} event
 * @param {Element | null} container
 */
export function trapTab(event, container) {
    if (event.key !== "Tab" || event.defaultPrevented || !container) {
        return;
    }
    event.preventDefault();
    const stops = tabStops(container);
    if (stops.length === 0) {
        return;
    }
    const at = stops.indexOf(/** @type {HTMLElement} */ (activeIn(container)));
    const step = event.shiftKey ? -1 : 1;
    const next = at === -1 ? (event.shiftKey ? stops.length - 1 : 0) : (at + step + stops.length) % stops.length;
    stops[next].focus();
}

/** Open layers, newest last: Escape closes the newest one only. */
const layers = [];

/**
 * Escape closes this layer while it is open and the newest one, wherever the focus is (also on the
 * page around the report).
 * @param {boolean} open
 * @param {() => void} onClose
 */
export function useEscapeLayer(open, onClose) {
    const close = useRef(onClose);
    useEffect(() => {
        close.current = onClose;
    });
    useEffect(() => {
        if (!open || typeof document === "undefined") {
            return undefined;
        }
        const token = {};
        layers.push(token);
        const onKey = (e) => {
            if (e.key === "Escape" && layers[layers.length - 1] === token && !e.defaultPrevented) {
                e.preventDefault();
                close.current();
            }
        };
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("keydown", onKey);
            layers.splice(layers.indexOf(token), 1);
        };
    }, [open]);
}

/**
 * A modal layer (drill-down, field drawer, bottom sheet): focus moves into it when it opens (unless a
 * control inside has it by then) and back to where it was when it closes; Tab stays inside
 * (`onKeyDown`); Escape closes it.
 * @param {React.RefObject<HTMLElement | null>} ref
 * @param {boolean} open
 * @param {() => void} onClose
 * @param {string} [opener]  a selector for the button that opens the layer, inside the report: the
 *   focus goes there when there was no focused control before (Safari does not focus a clicked button)
 * @returns {{ onKeyDown: (e: React.KeyboardEvent) => void }}
 */
export function useModal(ref, open, onClose, opener) {
    useEscapeLayer(open, onClose);
    useEffect(() => {
        const el = ref.current;
        if (!open || !el) {
            return undefined;
        }
        const was = activeIn(el);
        const plain = !was || was === el.ownerDocument.body || was.classList.contains("pk-root");
        const back = plain && opener ? el.closest(".pk-root")?.querySelector(opener) ?? was : was;
        // on the next frame: the layer may still be inert or hidden in this one. That frame can come late
        // (WebKit, a busy page): a control inside that has the focus by then keeps it (issue #136)
        const t = requestAnimationFrame(() => {
            const now = activeIn(el);
            if (now && now !== el && el.contains(now)) {
                return;
            }
            const first = /** @type {HTMLElement | null} */ (el.querySelector("[data-autofocus]")) ?? tabStops(el)[0] ?? el;
            first.focus({ preventScroll: true });
        });
        return () => {
            cancelAnimationFrame(t);
            const target = /** @type {HTMLElement | null} */ (back);
            const now = activeIn(el);
            // back to where the focus was, unless the user moved it elsewhere on purpose
            if (target && target.isConnected && (!now || el.contains(now) || now === el.ownerDocument.body)) {
                target.focus({ preventScroll: true });
            }
        };
    }, [ref, open, opener]);
    return { onKeyDown: (e) => trapTab(e, ref.current) };
}
