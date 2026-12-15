/*
 * Popovers and menus: anchored to a button, placed inside the viewport (place.js), shown as a bottom
 * sheet on narrow reports. Escape (wherever the focus is), a click outside and the focus leaving
 * close them, and focus goes back to the button; arrow keys move between the options. A bottom sheet
 * is modal: Tab stays inside. They render into the report's own layer element, so the --pk-* tokens
 * and the theme apply, also inside a shadow root, and from there into the browser's top layer
 * (popover="manual" with showPopover(), where the Popover API is there): above the host page's own
 * layout whatever its z-indexes and stacking contexts (a fixed navigation drawer), never clipped,
 * placed against the window. "manual" leaves closing to this module: no light dismiss,
 * Escape through dom.js. Without the API the layer is stacked by --pk-layer-z (styles.css). A
 * popover keeps the mouse wheel to itself: what it cannot scroll further never scrolls the table or
 * the page behind it (wheelStays).
 */

import React, { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FOCUSABLE, activeIn, eventWithin, tabWithin, trapTab, useEscapeLayer } from "./dom.js";
import { useIsoLayoutEffect } from "./iso.js";
import { Icon } from "./icons.jsx";
import { fromOrigin, keepPlace, placePopover, viewportOf } from "./place.js";
import { HelpContext, guided } from "./help.js";

/**
 * How long after a press on a popover's button (its pointerdown, or its release) the focus moving to
 * the report around it is taken for that press, in ms: a press that never ends in a click (the
 * window left while the button is held) does not keep the popover open for longer.
 */
const PRESS_MS = 1000;

/** The layer element and the size class of the report ("wide", "medium", "narrow"). */
export const LayerContext = createContext({ layer: /** @type {HTMLElement | null} */ (null), size: "wide" });

const OPTION = "[data-pk-option]:not([disabled])";

/**
 * Whether the browser has the Popover API, so a popover goes into the top layer. Read when a popover
 * opens (a page may load a polyfill or lack the API; a server has no HTMLElement).
 */
export const hasTopLayer = () => typeof HTMLElement === "function" && typeof HTMLElement.prototype.showPopover === "function";

/**
 * Shows elements in the top layer while a popover is open, in order (the scrim, then the sheet above
 * it); a popover opened later from this one is shown later, so it is above. Hidden again when it
 * closes (an element removed from the page has left the top layer by itself).
 * @param {boolean} open
 * @param {Array<React.RefObject<HTMLElement | null>>} refs
 * @param {unknown} key  what re-shows them (the sheet's scrim coming or going)
 * @param {unknown} layer  the report's layer: the elements are there only once it is
 */
export function useTopLayer(open, refs, key, layer) {
    useIsoLayoutEffect(() => {
        if (!open || !hasTopLayer()) {
            return undefined;
        }
        const shown = /** @type {HTMLElement[]} */ (refs.map((r) => r.current).filter((el) => el && el.isConnected && el.hasAttribute("popover")));
        for (const el of shown) {
            try {
                el.showPopover();
            } catch {
                // already shown, or another popover is being shown at this moment: it stays in the layer
            }
        }
        return () => {
            for (const el of shown) {
                try {
                    el.hidePopover();
                } catch {
                    // gone from the page or not shown: nothing to hide
                }
            }
        };
        // the refs are stable objects
    }, [open, key, layer]);
}

/**
 * Whether a wheel turn inside a popover may scroll something there: an element on its way from the
 * target up to the popover that scrolls in that direction and is not at its end. Else the popover
 * keeps it (preventDefault), so the table or the page behind never scrolls.
 * @param {EventTarget[]} path  the event's composed path
 * @param {Element} popover
 * @param {number} dx
 * @param {number} dy
 */
export function wheelScrollsInside(path, popover, dx, dy) {
    for (const node of path) {
        if (!(node instanceof Element)) {
            continue;
        }
        const style = node.ownerDocument.defaultView?.getComputedStyle(node);
        const scrolls = (overflow) => overflow === "auto" || overflow === "scroll";
        if (style && scrolls(style.overflowY) && ((dy < 0 && node.scrollTop > 0) || (dy > 0 && node.scrollTop + node.clientHeight < node.scrollHeight - 1))) {
            return true;
        }
        if (style && scrolls(style.overflowX) && ((dx < 0 && node.scrollLeft > 0) || (dx > 0 && node.scrollLeft + node.clientWidth < node.scrollWidth - 1))) {
            return true;
        }
        if (node === popover) {
            return false;
        }
    }
    return false;
}

/**
 * @param {{ open: boolean, anchor: React.RefObject<HTMLElement>, onClose: () => void, label?: string,
 *   role?: "menu" | "dialog" | "tooltip", align?: "start" | "end", className?: string, id?: string,
 *   passive?: boolean, fill?: boolean, onPointerEnter?: (e: React.PointerEvent) => void, onPointerLeave?: (e: React.PointerEvent) => void,
 *   children: React.ReactNode }} props
 *   `fill`: a popover with a scrolling middle and a foot that stays in view (the filter, a chip menu)
 *   may cover its anchor when it fits on neither side (place.js)
 *   `passive`: shown on hover or focus of its button (a description): the focus stays where it is,
 *   never a bottom sheet
 */
export function Popover({ open, anchor, onClose, label, role = "dialog", align = "start", className, id, passive = false, fill = false, onPointerEnter, onPointerLeave, children }) {
    const { layer, size } = useContext(LayerContext);
    const ref = useRef(/** @type {HTMLDivElement | null} */ (null));
    // its own id, and the id of the popover its button stands in (a rule's item picker in a menu):
    // a press or the focus inside a popover opened from this one keeps this one open
    const ownId = useId();
    const elId = id ?? ownId;
    const parentId = anchor.current?.closest?.(".pk-popover")?.id;
    const within = (/** @type {Element} */ n) => n === ref.current || n.getAttribute("data-pk-parent") === elId;
    const [pos, setPos] = useState(/** @type {null | { top: number, left: number, maxHeight: number, side: string }} */ (null));
    const sheet = size === "narrow" && !passive;
    const scrim = useRef(/** @type {HTMLDivElement | null} */ (null));
    const scrimPressed = useRef(false);
    // whether this popover goes into the top layer: read when it mounts, the same in every render of
    // it. A description shown on hover (passive) stays in the report's layer: in CI's WebKit (Linux)
    // the pointer moving from its "i" onto it in the top layer closed it, so its link could not be
    // reached; a click shows it as a dialog, which goes into the top layer. A description of an "i"
    // inside a menu that is in the top layer goes there too, shown after the menu, so it is drawn
    // above it, not behind it (#213)
    const [top] = useState(() => hasTopLayer() && (!passive || Boolean(anchor.current?.closest?.(".pk-popover")?.hasAttribute("popover"))));
    // the attribute as a spread: React 18's types do not know it yet (React passes it on as it is)
    const inTopLayer = /** @type {any} */ (top ? { popover: "manual" } : {});
    // into the top layer before it is placed: there it is fixed to the window, whatever its ancestors
    useTopLayer(open, [scrim, ref], sheet, layer);

    useIsoLayoutEffect(() => {
        if (!open) {
            setPos(null);
            return undefined;
        }
        /** @type {{ top: number, side: "below" | "above", anchorTop: number } | null} */
        let last = null;
        // the content's height at the last placement: content that grows inside a popover already as
        // tall as its room changes no box a ResizeObserver sees
        let placedHeight = -1;
        const place = () => {
            const el = ref.current;
            const a = anchor.current;
            if (!el || !a || sheet) {
                return;
            }
            const r = a.getBoundingClientRect();
            // its own width (max-content, styles.css), whatever room its last place left it: a size
            // measured at that place would narrow it a little on every placement
            const size = { width: el.offsetWidth, height: (placedHeight = el.scrollHeight) };
            const viewport = viewportOf(el.ownerDocument);
            // a level opening in a menu does not move it to the anchor's other side
            const place = keepPlace(last, placePopover(r, size, viewport, align, { fill }), r, size, viewport);
            last = { top: place.top, side: place.side, anchorTop: r.top };
            // the origin of the fixed containing block: not the viewport inside a transformed ancestor
            // (in the top layer it is the viewport, whatever the ancestors)
            const probe = el.hasAttribute("popover") ? null : layer?.querySelector(".pk-origin");
            setPos(probe ? fromOrigin(place, probe.getBoundingClientRect()) : place);
        };
        place();
        const el = ref.current;
        const ro = typeof ResizeObserver === "function" && el ? new ResizeObserver(place) : null;
        if (ro && el) {
            ro.observe(el);
        }
        // the anchor can move or change size while the popover is open (the zones' open animation, a
        // transition of the host page, a move at once with reduced motion): its box is compared once a
        // frame and the popover placed again when it changed, as when its content grew or shrank. A
        // sheet does not follow an anchor.
        let frame = 0;
        let rect = anchor.current?.getBoundingClientRect();
        const follow = () => {
            const next = anchor.current?.getBoundingClientRect();
            if ((next && rect && (next.x !== rect.x || next.y !== rect.y || next.width !== rect.width || next.height !== rect.height)) || ref.current?.scrollHeight !== placedHeight) {
                place();
            }
            rect = next;
            frame = requestAnimationFrame(follow);
        };
        if (!sheet) {
            frame = requestAnimationFrame(follow);
        }
        // a scroll of the page or of a box around the anchor moves the anchor; one inside the popover
        // (its list, a level) does not, and placing the popover then would move it under the pointer
        // between the press and the release of a click (#222)
        // (a scroll event fired on the window has the window as its target, no node)
        const onScroll = (/** @type {Event} */ e) => (e.target instanceof Node && ref.current?.contains(e.target)) || place();
        window.addEventListener("resize", place);
        window.addEventListener("scroll", onScroll, true);
        return () => {
            cancelAnimationFrame(frame);
            ro?.disconnect();
            window.removeEventListener("resize", place);
            window.removeEventListener("scroll", onScroll, true);
        };
    }, [open, anchor, align, sheet, layer, fill]);

    useEscapeLayer(open, onClose);
    // when its button was last pressed or released (0: no press now), until the click: WebKit does
    // not focus a button that is clicked, so the press moves the focus out of the popover to the
    // report around the button. The focus leaving that way must not close it: the click toggles it,
    // and would open it again (#393). Trusted only for PRESS_MS and only for a move to an element
    // around the button (pressedAway), so a focus moved by assistive technology or a script after a
    // press that got no click still closes it.
    const pressedAt = useRef(0);
    /** @param {Node} to  where the focus went */
    const pressedAway = (to) => pressedAt.current > 0 && performance.now() - pressedAt.current < PRESS_MS && Boolean(anchor.current && to.contains(anchor.current));
    // the latest onClose without re-running the open effect: a caller's inline arrow is new on
    // every render, and a re-run would move the focus back to the first control
    const closeRef = useRef(onClose);
    useEffect(() => {
        closeRef.current = onClose;
    });
    useEffect(() => {
        if (!open || passive) {
            return undefined;
        }
        const el = ref.current;
        // After placement, which can be a late frame on a busy page. Resolve the target then:
        // a control the person already reached inside keeps its focus (#139).
        const t = requestAnimationFrame(() => {
            if (!el?.isConnected) return;
            const now = activeIn(el);
            if (now && now !== el && (el.contains(now) || now.closest(".pk-popover")?.getAttribute("data-pk-parent") === elId)) return;
            const shown = (/** @type {Element} */ o) => o.getClientRects().length > 0;
            const first =
                el.querySelector("[data-autofocus]") ??
                [...el.querySelectorAll(OPTION)].find(shown) ??
                [...el.querySelectorAll(FOCUSABLE)].find((o) => shown(o) && !o.classList.contains("pk-info")) ??
                (el.querySelector("[data-pk-option]") ? el : null);
            /** @type {HTMLElement | null} */ (first)?.focus({ preventScroll: true });
        });
        // a press inside a popover opened from this one (a rule's item picker) is inside
        const onDown = (e) => {
            pressedAt.current = eventWithin(e, [anchor.current]) ? performance.now() : 0;
            if (!eventWithin(e, [el, anchor.current]) && !e.composedPath().some((n) => n instanceof Element && n !== el && n.getAttribute("data-pk-parent") === elId)) {
                closeRef.current();
            }
        };
        // on a touch screen the focus moves at the mouse events that follow the pointer's release,
        // also after a long press: the window counts from the release too
        const onUp = () => {
            if (pressedAt.current) pressedAt.current = performance.now();
        };
        // after the click, a press that ends without one, or the window losing the focus while held
        const onPressEnd = () => {
            pressedAt.current = 0;
        };
        const doc = el?.ownerDocument ?? document;
        const win = doc.defaultView;
        doc.addEventListener("pointerdown", onDown, true);
        doc.addEventListener("pointerup", onUp, true);
        doc.addEventListener("click", onPressEnd, true);
        doc.addEventListener("pointercancel", onPressEnd, true);
        win?.addEventListener("blur", onPressEnd);
        // the wheel stays in the popover (not passive: React's onWheel cannot prevent the scroll)
        const onWheel = (/** @type {WheelEvent} */ e) => {
            if (el && !e.ctrlKey && !wheelScrollsInside(e.composedPath(), el, e.deltaX, e.deltaY)) {
                e.preventDefault();
            }
        };
        el?.addEventListener("wheel", onWheel, { passive: false });
        const button = anchor.current;
        return () => {
            cancelAnimationFrame(t);
            doc.removeEventListener("pointerdown", onDown, true);
            doc.removeEventListener("pointerup", onUp, true);
            doc.removeEventListener("click", onPressEnd, true);
            doc.removeEventListener("pointercancel", onPressEnd, true);
            win?.removeEventListener("blur", onPressEnd);
            pressedAt.current = 0;
            el?.removeEventListener("wheel", onWheel);
            // focus goes back to the button unless the user moved it somewhere else
            const now = activeIn(button);
            if (button && button.isConnected && (!now || now === doc.body || el?.contains(now) || !now.isConnected)) {
                button.focus({ preventScroll: true });
            }
        };
    }, [open, anchor, passive, elId]);

    if (!open || !layer) {
        return null;
    }
    const onKeyDown = (e) => {
        if (role === "menu" && e.key === "Tab") {
            // a menu is left with Tab: it closes and the focus goes back to its button
            e.preventDefault();
            onClose();
            return;
        }
        // Tab (dom.js: who takes it): a sheet is modal, Tab stays inside; a popover moves between
        // its stops and closes past its last (or before its first), the focus back on its button
        if (sheet) {
            trapTab(e, ref.current);
        } else if (tabWithin(e, ref.current) === "out") {
            e.preventDefault();
            onClose();
            return;
        }
        if (role === "menu" && e.key.length === 1 && e.key !== " " && !e.altKey && !e.ctrlKey && !e.metaKey) {
            // type-ahead: a letter moves to the next entry whose text starts with it
            const options = /** @type {HTMLElement[]} */ ([...(ref.current?.querySelectorAll(OPTION) ?? [])]).filter((o) => o.getClientRects().length > 0);
            const at = options.indexOf(/** @type {HTMLElement} */ (activeIn(ref.current)));
            const texts = options.map((o) => (o.querySelector(".pk-option-text")?.firstChild?.textContent ?? "").trim().toLowerCase());
            const want = e.key.toLowerCase();
            for (let i = 1; i <= options.length; i++) {
                const k = (Math.max(0, at) + i) % options.length;
                if (texts[k].startsWith(want)) {
                    e.preventDefault();
                    options[k].focus();
                    break;
                }
            }
            return;
        }
        if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Home" || e.key === "End") {
            const options = /** @type {HTMLElement[]} */ ([...(ref.current?.querySelectorAll(OPTION) ?? [])]).filter((o) => o.getClientRects().length > 0);
            if (options.length === 0 || (e.target instanceof HTMLInputElement && e.target.type !== "checkbox")) {
                return;
            }
            e.preventDefault();
            const at = options.indexOf(/** @type {HTMLElement} */ (activeIn(ref.current)));
            const next = e.key === "Home" ? 0 : e.key === "End" ? options.length - 1 : (at + (e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;
            options[next].focus();
        }
    };
    // Tab out of a popover closes it; a click on its button toggles it instead (in WebKit too, where
    // the press on the button moves the focus to the report: pressedAway)
    const onBlur = (e) => {
        const to = /** @type {Node | null} */ (e.relatedTarget);
        // the focus moving into a popover opened from this one (a rule's item picker) keeps it open
        if (to && !pressedAway(to) && !ref.current?.contains(to) && !anchor.current?.contains(to) && !(to instanceof Element && [...to.ownerDocument.querySelectorAll(".pk-popover")].some((p) => p.contains(to) && within(p)))) {
            onClose();
        }
    };
    const style = sheet ? undefined : pos ? { top: pos.top, left: pos.left, maxHeight: pos.maxHeight } : { top: 0, left: 0, visibility: /** @type {const} */ ("hidden") };
    return createPortal(
        <>
            {/* a click on the scrim closes the sheet only when its press started there: the click a phone
                sends after the tap that opened the sheet (a chart's point, #53) lands on it too */}
            {sheet ? <div ref={scrim} className="pk-scrim" {...inTopLayer} onPointerDown={(e) => (scrimPressed.current = e.target === e.currentTarget)} onClick={() => scrimPressed.current && onClose()} aria-hidden="true" /> : null}
            <div
                ref={ref}
                {...inTopLayer}
                id={elId}
                data-pk-parent={parentId}
                role={role}
                aria-label={passive ? undefined : label}
                aria-modal={sheet && role === "dialog" ? true : undefined}
                className={`pk-popover${sheet ? " pk-sheet" : ""}${pos?.side === "above" ? " pk-above" : ""}${className ? ` ${className}` : ""}`}
                style={style}
                onKeyDown={onKeyDown}
                onBlur={sheet || passive ? undefined : onBlur}
                onPointerEnter={onPointerEnter}
                onPointerLeave={onPointerLeave}
                // a click on text inside keeps the focus here, not on the report around it
                tabIndex={passive ? undefined : -1}
            >
                {children}
            </div>
        </>,
        layer
    );
}

/**
 * A button that opens a popover. `children` is a function of `close`.
 * @param {{ label: string, icon?: string, text?: React.ReactNode, showText?: boolean, className?: string,
 *   role?: "menu" | "dialog", align?: "start" | "end", popoverClass?: string, disabled?: boolean,
 *   title?: string, children: (close: () => void) => React.ReactNode, testId?: string, name?: string,
 *   buttonRef?: React.RefObject<HTMLButtonElement>, tabIndex?: number, slot?: string, fill?: boolean, mark?: React.ReactNode, arrowOpens?: boolean, off?: string }} props
 *   `tabIndex`: -1 where a list moves the focus itself (the field list); `mark`: after the text (the
 *   dot for unsaved changes on "More"); `arrowOpens`: the down arrow opens it (a toolbar's menu);
 *   `off`: why it opens nothing now (every entry of its menu is off): it stays focusable
 *   (aria-disabled) with the reason as its description and tooltip
 */
export function MenuButton({ label, icon, text, showText = true, className, role = "menu", align, popoverClass, disabled, title, children, testId, buttonRef, name, tabIndex, slot, fill, mark, arrowOpens = false, off }) {
    const [open, setOpen] = useState(false);
    const offId = useId();
    // an open menu closes once every entry in it is off (New right in it)
    if (off && open) {
        setOpen(false);
    }
    const own = useRef(/** @type {HTMLButtonElement | null} */ (null));
    const ref = buttonRef ?? own;
    const id = useId();
    const close = useCallback(() => setOpen(false), []);
    return (
        <>
            <button
                ref={ref}
                type="button"
                aria-haspopup={role === "menu" ? "menu" : "dialog"}
                aria-expanded={open}
                aria-controls={open ? id : undefined}
                aria-label={name ?? (showText && text ? undefined : label)}
                aria-disabled={off ? true : undefined}
                aria-describedby={off ? offId : undefined}
                title={off ?? title ?? (showText && text ? undefined : label)}
                className={`${className ?? "pk-btn"}${off ? " pk-off" : ""}`}
                disabled={disabled}
                tabIndex={tabIndex}
                data-pk-slot={slot}
                data-testid={testId}
                onClick={() => (off ? undefined : setOpen((o) => !o))}
                // the menu button pattern: the down arrow opens the menu too (Enter and Space click)
                onKeyDown={arrowOpens ? (e) => {
                    if (e.key === "ArrowDown" && !open && !off) {
                        e.preventDefault();
                        setOpen(true);
                    }
                } : undefined}
            >
                {icon ? <Icon name={/** @type {any} */ (icon)} /> : null}
                {showText && text ? <span className="pk-btn-text">{text}</span> : null}
                {mark}
                {showText && text ? <Icon name="chevronDown" size={14} className="pk-caret" /> : null}
                {off ? (
                    <span id={offId} hidden>
                        {off}
                    </span>
                ) : null}
            </button>
            <Popover open={open} anchor={ref} onClose={close} label={label} role={role} align={align} className={popoverClass} id={id} fill={fill}>
                {children(close)}
            </Popover>
        </>
    );
}

/**
 * A group of a menu's entries, the one way every menu draws its groups (the toolbar's menus, More,
 * a chip menu's levels; section.jsx's Section adds the "i"): its title in bold above it, a rule
 * between it and what comes before (styles.css: .pk-section), none above the first. In a dialog the
 * group is the whole block, named by its title. In an ARIA menu (`menu`) the block is presentational
 * and the group holds only the items, as a menu may own groups of items but no other text; a group
 * without a title (More) is named by `label`.
 * @param {{ title?: React.ReactNode, label?: string, menu?: boolean, head?: React.ReactNode, after?: React.ReactNode, children: React.ReactNode, testId?: string, titleTestId?: string }} props
 *   `head`: next to the title (an "i"); `after`: under the entries, inside the block (a note);
 *   `testId`: the group's, `titleTestId`: the title's
 */
export function Group({ title, label, menu = false, head, after, children, testId, titleTestId }) {
    const titleId = useId();
    const top = title ? (
        <div className="pk-section-head">
            <div className="pk-section-title" id={titleId} role={menu ? "presentation" : undefined} data-testid={titleTestId}>
                {title}
            </div>
            {head}
        </div>
    ) : null;
    const name = title ? { "aria-labelledby": titleId } : { "aria-label": label };
    if (menu) {
        // a group without a name is only the rule for a screen reader: no unnamed group
        return (
            <div className="pk-section" role="none">
                {top}
                <div role={title || label ? "group" : "none"} {...(title || label ? name : {})} data-testid={testId}>
                    {children}
                </div>
                {after}
            </div>
        );
    }
    return (
        <div className="pk-section" role="group" {...name} data-testid={testId}>
            {top}
            {children}
            {after}
        </div>
    );
}

/**
 * The role of a menu's item: a plain item, a toggle of its own (`checkbox`) or one of a set of choices.
 * @param {boolean | undefined} checked  undefined for an item that is not checked or unchecked
 * @param {boolean} [checkbox]
 */
export const menuItemRole = (checked, checkbox) => (checked === undefined ? "menuitem" : checkbox ? "menuitemcheckbox" : "menuitemradio");

/**
 * The line under an option's text that a screen reader reads as the option's description: hidden
 * from its name (aria-hidden), the option points to it with aria-describedby and this `id`. Option and
 * levels.jsx's MenuItem share it; `describes={false}` keeps the line in the name.
 * @param {{ id: string, describes?: boolean, testId?: string, children: React.ReactNode }} props
 */
export function OptionLine({ id, describes = true, testId, children }) {
    return (
        <span id={id} className="pk-option-hint" aria-hidden={describes || undefined} data-testid={testId}>
            {children}
        </span>
    );
}

/**
 * An option's second line: its reason while it is disabled, else its hint; and whether a screen reader
 * reads it as the option's description (a reason always, a hint unless `hintInName`). Option and
 * levels.jsx's MenuItem (its `note` as the hint, left out while it is disabled) share it.
 * @param {{ hint?: React.ReactNode, hintInName: boolean, reason?: React.ReactNode, disabled?: boolean }} option
 */
export function secondLineOf({ hint, hintInName, reason, disabled }) {
    if (disabled && reason) {
        return { second: reason, describes: true };
    }
    return { second: hint, describes: Boolean(hint) && !hintInName };
}

/**
 * One option of a menu or of a chip's settings, with an optional second line. `hint` is a short line
 * that goes with the option (what it does, what it is now); `reason` says why a disabled option does
 * nothing and takes the hint's place while it is disabled (it is state, not an explanation: those go
 * into an "i"). A screen reader reads the second line as the option's description, not as part of its
 * name; `hintInName` keeps the hint in the name where it says what the option acts on (the field
 * that the point menu's "Only North" filters). `keys` shows a shortcut on its right, as desktop menus do;
 * it is only seen, so the shortcut needs words a screen reader reads elsewhere too.
 * @param {{ onSelect: () => void, icon?: string, checked?: boolean, checkbox?: boolean, children: React.ReactNode, hint?: React.ReactNode, hintInName?: boolean,
 *   reason?: React.ReactNode, inMenu?: boolean, disabled?: boolean, danger?: boolean, tone?: "accent", testId?: string, current?: boolean,
 *   keys?: string }} props
 *   `checkbox`: a toggle of its own in a menu (menuitemcheckbox), not one of a set of choices;
 *   `tone`: "accent" for an option that says what is set (a filter); `current`: the entry shown now
 *   (the view loaded), with a check and aria-current
 */
export function Option({ onSelect, icon, checked, checkbox = false, children, hint, hintInName = false, reason, inMenu = false, disabled, danger, tone, testId, current, keys }) {
    const { second, describes } = secondLineOf({ hint, hintInName, reason, disabled });
    const secondId = useId();
    const role = inMenu ? menuItemRole(checked, checkbox) : undefined;
    const { guide } = useContext(HelpContext);
    // an item of a menu that does nothing now stays in the arrow keys' way (aria-disabled), so its
    // reason is heard (WAI-ARIA Authoring Practices: disabled menu items are focusable)
    const off = inMenu && disabled;
    return (
        <button
            type="button"
            role={role}
            aria-checked={inMenu && checked !== undefined ? checked : undefined}
            aria-pressed={!inMenu && checked !== undefined ? checked : undefined}
            aria-current={current ? "true" : undefined}
            aria-disabled={off || undefined}
            aria-describedby={describes ? secondId : undefined}
            className={`pk-option${checked ? " pk-checked" : ""}${danger ? " pk-danger" : ""}${tone === "accent" ? " pk-accent" : ""}${off ? " pk-disabled" : ""}`}
            data-pk-option=""
            data-testid={testId}
            {...guided(guide, testId)}
            disabled={off ? undefined : disabled}
            onClick={off ? undefined : onSelect}
        >
            <span className="pk-option-icon">{checked || current ? <Icon name="check" /> : icon ? <Icon name={/** @type {any} */ (icon)} /> : null}</span>
            <span className="pk-option-text">
                {children}
                {second ? (
                    <OptionLine id={secondId} describes={describes}>
                        {second}
                    </OptionLine>
                ) : null}
            </span>
            {keys ? (
                <kbd className="pk-option-keys" aria-hidden="true">
                    {keys}
                </kbd>
            ) : null}
        </button>
    );
}
