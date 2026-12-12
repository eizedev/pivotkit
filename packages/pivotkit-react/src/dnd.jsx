/*
 * Drag and drop. Sources are fields of the field list, chips in the zones and header cells of the
 * table; targets are the four zones (and the chips in them, for the position) and the field list
 * (drop there to remove).
 *
 * This module is in the first load and holds no drag library: the items and targets register here,
 * and dnd-run.js, the only module with @dnd-kit, loads on the first sign of a drag (a pointer over an
 * item, a press on one, the focus on one) and takes them over. A press or a keyboard drag that comes
 * before it carries on once it is there, while the pointer is down or the grip has the focus. Menus
 * and "x" move fields without it. When it cannot load, the console says so once, and a later press
 * or focus tries again after a pause (useDragLibrary).
 *
 * - The dragged item is drawn in an overlay above everything, so it is never cut off by a scrolling
 *   list; on a drop it moves to its new place, in --pk-duration.
 * - The chips of a zone make room while one of them moves inside it (shiftsOf).
 * - Screen reader instructions and announcements come from the labels, in the report's own elements,
 *   so they work inside a shadow root too.
 */

import React, { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { unstable_batchedUpdates } from "react-dom";
import { announcementsOf, shiftsOf, targetOf } from "./dnd-moves.js";
import { activeIn } from "./dom.js";
import { useIsoLayoutEffect } from "./iso.js";
import { lazy } from "./lazy.js";
import { warnOnce } from "./warn-once.js";

/**
 * @typedef {{ kind: "field" | "chip" | "table", field: string, zone?: string, index?: number, count?: number, type?: string, label?: string }} DragSource
 * @typedef {{ zone: string, index?: number }} DropTarget  zone "panel" removes
 * @typedef {ReturnType<typeof import("./dnd-run.js").createDrag>} Drag
 * @typedef {{ id: string, source: DragSource, box: DOMRect, keyboard: boolean, places: Array<{ id: string, left: number, top: number }>,
 *   overId: string | null, over: any }} Dragging
 */

/** @dnd-kit with the drag's manager (dnd-run.js), imported once (lazy.js). */
const library = lazy(() => import("./dnd-run.js"));

const NO_SHIFTS = new Map();

const DragContext = createContext({
    /** @type {Drag | null} */ drag: null,
    /** @type {Dragging | null} */ dragging: null,
    shifts: NO_SHIFTS,
    /** @type {string | undefined} */ describedBy: undefined,
    /** @type {(id: string, event: KeyboardEvent) => void} */ startKeyboard: () => undefined,
    /** @type {Map<string, HTMLElement>} */ grips: new Map(),
    /** @type {(event: Event) => void} */ wake: () => undefined
});

/** The source being dragged, or null. */
export function useActiveDrag() {
    return useContext(DragContext).dragging?.source ?? null;
}

/** The value of --pk-duration on `element`, in ms. */
function durationOf(element) {
    const value = getComputedStyle(element).getPropertyValue("--pk-duration").trim();
    const n = parseFloat(value);
    return Number.isFinite(n) ? (value.endsWith("ms") ? n : n * 1000) : 0;
}

/**
 * The dragged item above everything, moved by dnd-run.js's moves (`moveRef`) without a render. On a
 * drop it goes to the place of the item it shows, if that is still there, and then away.
 * @param {{ shown: { source: DragSource, box: DOMRect, to: (() => Element | null) | null } | null, moveRef: React.MutableRefObject<(by: { x: number, y: number }) => void>,
 *   onGone: () => void, children: React.ReactNode }} props
 */
function Overlay({ shown, moveRef, onGone, children }) {
    const node = useRef(/** @type {HTMLDivElement | null} */ (null));
    const at = useRef({ x: 0, y: 0 });
    useIsoLayoutEffect(() => {
        moveRef.current = (by) => {
            at.current = by;
            if (node.current) {
                node.current.style.transform = `translate3d(${by.x}px, ${by.y}px, 0)`;
            }
        };
    }, [moveRef]);
    const box = shown?.box;
    const to = shown?.to;
    useIsoLayoutEffect(() => {
        const el = node.current;
        if (!el || !box) {
            return undefined;
        }
        if (!to) {
            at.current = { x: 0, y: 0 };
            el.style.transform = "translate3d(0, 0, 0)";
            return undefined;
        }
        // dropped: to the place of the item, after the drop's render
        const target = to()?.getBoundingClientRect();
        const ms = durationOf(el);
        if (!target || !ms) {
            onGone();
            return undefined;
        }
        const from = at.current;
        const end = { x: target.left - box.left, y: target.top - box.top };
        const animation = el.animate([{ transform: `translate3d(${from.x}px, ${from.y}px, 0)` }, { transform: `translate3d(${end.x}px, ${end.y}px, 0)` }], { duration: ms, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" });
        animation.finished.then(onGone, () => undefined);
        return () => animation.cancel();
    }, [box, to, onGone]);
    if (!shown || !box) {
        return null;
    }
    return (
        <div ref={node} className="pk-drag-overlay" style={{ left: box.left, top: box.top, width: box.width, height: box.height }}>
            {children}
        </div>
    );
}

/** The events on an item that load dnd-run.js: a pointer over it, a press on it, the focus on it. */
const WAKE_EVENTS = Object.freeze(["pointerover", "pointerdown", "focusin"]);

/**
 * @typedef {{ again: () => void }} Press
 *   a press on an item before dnd-run.js was there: again() gives it to the drag, if the pointer is still down
 */

/**
 * A press, kept until the pointer goes up: again() sends a press like it (the event as the new one's
 * init: its pointer, buttons and place) to where it was, which the drag's pointer sensor takes as its
 * start, so a drag that began before the library carries on.
 * @param {PointerEvent} event
 * @returns {Press}
 */
function pressOf(event) {
    const target = /** @type {Element} */ (event.composedPath()[0]);
    const doc = target.ownerDocument;
    let down = true;
    const up = (/** @type {Event} */ e) => {
        // another pointer that goes up ends nothing
        if (e instanceof PointerEvent && e.pointerId !== event.pointerId) {
            return;
        }
        down = false;
        doc.removeEventListener("pointerup", up, true);
        doc.removeEventListener("pointercancel", up, true);
    };
    doc.addEventListener("pointerup", up, true);
    doc.addEventListener("pointercancel", up, true);
    return {
        again: () => {
            const still = down && target.isConnected;
            up(event);
            if (still) {
                target.dispatchEvent(new PointerEvent("pointerdown", event));
            }
        }
    };
}

/**
 * @typedef {{ onStart: (id: string, data: any, box: DOMRect, keyboard: boolean) => void, onOver: (id: string | null, data: any) => void,
 *   onMove: (by: { x: number, y: number }) => void, onEnd: (data: any, target: any, canceled: boolean, keyboard: boolean) => void }} DragEvents
 */

/**
 * dnd-run.js and its manager, from the first sign of a drag on an item (wake) for as long as the
 * report lives. What came before it carries on once its items have registered (in a microtask,
 * dnd-run.js): a keyboard drag while its grip still has the focus, a press while the pointer is
 * still down.
 * @param {Map<string, HTMLElement>} grips
 * @param {(manager: () => Drag | null) => DragEvents} events  what the manager's events do
 */
function useDragLibrary(grips, events) {
    const [drag, setDrag] = useState(/** @type {Drag | null} */ (null));
    const [wanted, setWanted] = useState(false);
    // a keyboard drag asked for before dnd-run.js was there
    const pending = useRef(/** @type {string | null} */ (null));
    // a press on an item before dnd-run.js was there, while it lasts
    const pressed = useRef(/** @type {Press | null} */ (null));
    // after a failed load: how many failed, and the time from which a press or the focus tries again
    const failed = useRef({ count: 0, after: 0 });
    /** Whether a sign of a drag of `type` may load the library: after a failure, not a pointer passing over, and not too soon. */
    const mayTry = useCallback((/** @type {string} */ type) => failed.current.count === 0 || (type !== "pointerover" && Date.now() >= failed.current.after), []);
    const wake = useCallback((/** @type {Event} */ event) => {
        if (!mayTry(event.type)) {
            return;
        }
        if (event.type === "pointerdown") {
            pressed.current = pressOf(/** @type {PointerEvent} */ (event));
        }
        setWanted(true);
    }, [mayTry]);

    useEffect(() => {
        if (!wanted) {
            return undefined;
        }
        let manager = /** @type {Drag | null} */ (null);
        let live = true;
        library.load().then(
            (m) => {
                if (live) {
                    manager = m.createDrag(events(() => manager), grips);
                    setDrag(manager);
                }
            },
            (error) => {
                warnOnce(`pivotkit: drag and drop did not load, fields move through their menus only: ${error instanceof Error ? error.message : String(error)}`);
                // the next press or focus on an item tries again, after a pause that doubles with each
                // failure (2 s up to a minute), so a missing file is not asked for on every move
                const count = failed.current.count + 1;
                failed.current = { count, after: Date.now() + Math.min(60_000, 1000 * 2 ** count) };
                if (live) {
                    // nothing carries on (lazy.js forgets a failed import; WebKit keeps a failed file a chunk
                    // imports until the page reloads)
                    pending.current = null;
                    pressed.current = null;
                    setWanted(false);
                }
            }
        );
        return () => {
            live = false;
            manager?.destroy();
        };
    }, [events, wanted, grips]);

    useEffect(() => {
        if (!drag) {
            return;
        }
        const id = pending.current;
        const press = pressed.current;
        pending.current = null;
        pressed.current = null;
        queueMicrotask(() => {
            const grip = id ? grips.get(id) : null;
            if (id && grip && activeIn(grip) === grip) {
                drag.startKeyboard(id, new KeyboardEvent("keydown", { code: "Space" }));
            }
            press?.again();
        });
    }, [drag, grips]);

    const startKeyboard = useCallback(
        (/** @type {string} */ id, /** @type {KeyboardEvent} */ event) => {
            if (drag) {
                drag.startKeyboard(id, event);
            } else if (mayTry(event.type)) {
                pending.current = id;
                setWanted(true);
            }
        },
        [drag, mayTry]
    );
    return { drag, wake, startKeyboard };
}

/**
 * @param {{ labels: import("./labels.js").UiLabels, onDrop: (source: DragSource, target: DropTarget) => void,
 *   onDragStart?: (source: DragSource) => void, renderOverlay: (source: DragSource) => React.ReactNode, children: React.ReactNode }} props
 */
export function PivotDnd({ labels, onDrop, onDragStart, renderOverlay, children }) {
    const [dragging, setDragging] = useState(/** @type {Dragging | null} */ (null));
    const [overlay, setOverlay] = useState(/** @type {{ source: DragSource, box: DOMRect, to: (() => Element | null) | null } | null} */ (null));
    const [said, setSaid] = useState("");
    const describedBy = useId();
    // the grips by item id: the focus goes back to one after a keyboard drop
    const [grips] = useState(() => /** @type {Map<string, HTMLElement>} */ (new Map()));
    const moveRef = useRef((/** @type {{ x: number, y: number }} */ by) => void by);
    // the drag under way, for the manager's events
    const current = useRef(/** @type {{ id: string, source: DragSource } | null} */ (null));
    const props = useRef({ labels, onDrop, onDragStart });
    useEffect(() => {
        props.current = { labels, onDrop, onDragStart };
    });

    /** What the manager's events do to the report. @type {(manager: () => Drag | null) => DragEvents} */
    const events = useCallback(
        (manager) => ({
            onStart: (id, source, box, keyboard) => {
                current.current = { id, source };
                const places = source?.kind === "chip" ? (manager()?.placesOf(source.zone) ?? []) : [];
                unstable_batchedUpdates(() => {
                    setDragging({ id, source, box, keyboard, places, overId: null, over: null });
                    setOverlay({ source, box, to: null });
                    setSaid(announcementsOf(props.current.labels).start(source));
                    props.current.onDragStart?.(source);
                });
            },
            onOver: (id, over) =>
                unstable_batchedUpdates(() => {
                    setDragging((d) => (d ? { ...d, overId: id, over } : d));
                    setSaid(announcementsOf(props.current.labels).over(current.current?.source, over));
                }),
            onMove: (by) => moveRef.current(by),
            onEnd: (source, over, canceled, byKeys) => {
                const a = announcementsOf(props.current.labels);
                const target = canceled ? null : targetOf(over);
                const id = current.current?.id ?? null;
                current.current = null;
                // one render for the drop and the end of the drag, also under a legacy root
                unstable_batchedUpdates(() => {
                    setDragging(null);
                    setSaid(canceled ? a.cancel(source) : a.end(source, over));
                    setOverlay((o) => (o ? { ...o, to: () => (id ? (manager()?.elementOf(id) ?? null) : null) } : o));
                    if (source && target) {
                        props.current.onDrop(source, target);
                    }
                });
                if (byKeys && id) {
                    // back to the grip of the item, if it is still there (a chip that moved within its zone);
                    // a drag that a press or the focus outside the report ended leaves the focus there
                    requestAnimationFrame(() => {
                        const grip = grips.get(id);
                        if (grip?.isConnected) {
                            grip.focus();
                        }
                    });
                }
            }
        }),
        [grips]
    );
    const { drag, wake, startKeyboard } = useDragLibrary(grips, events);
    const gone = useCallback(() => setOverlay(null), []);
    const shifts = useMemo(() => {
        const s = dragging?.source;
        const over = dragging?.over;
        return dragging && s?.kind === "chip" && over?.kind === "chip" && over.zone === s.zone ? shiftsOf(dragging.places, s.index ?? 0, over.index) : NO_SHIFTS;
    }, [dragging]);
    const value = useMemo(() => ({ drag, dragging, shifts, describedBy, startKeyboard, grips, wake }), [drag, dragging, shifts, describedBy, startKeyboard, grips, wake]);
    return (
        <DragContext.Provider value={value}>
            {children}
            <Overlay shown={overlay} moveRef={moveRef} onGone={gone}>
                {overlay ? renderOverlay(overlay.source) : null}
            </Overlay>
            <div id={describedBy} hidden>
                {labels.dragInstructions}
            </div>
            <div className="pk-sr" role="status" aria-live="assertive" aria-atomic="true" data-testid="drag-status">
                {said}
            </div>
        </DragContext.Provider>
    );
}

/** Two data objects with the same values (a source's or a target's: plain values only). */
const same = (a, b) => a === b || (Boolean(a) && Boolean(b) && Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => a[k] === b[k]));

/**
 * One item or target of the drag's manager while dnd-run.js is there: created with its id, given its
 * element and data as they change.
 * @param {"draggable" | "droppable"} kind
 * @param {string} id
 * @param {any} data
 * @param {boolean} [disabled]
 * @returns {(element: HTMLElement | null) => void}  the element's ref
 */
function useEntity(kind, id, data, disabled = false) {
    const { drag, wake } = useContext(DragContext);
    const node = useRef(/** @type {HTMLElement | null} */ (null));
    const entity = useRef(/** @type {any} */ (null));
    const first = useRef(data);
    // until dnd-run.js is there, an item asks for it on the first sign of a drag
    useEffect(() => {
        const el = node.current;
        if (drag || kind !== "draggable" || !el) {
            return undefined;
        }
        for (const type of WAKE_EVENTS) {
            el.addEventListener(type, wake);
        }
        return () => {
            for (const type of WAKE_EVENTS) {
                el.removeEventListener(type, wake);
            }
        };
    }, [drag, kind, wake]);
    // in the commit that brings the manager, not after it: React 19 may run passive effects later,
    // and a Space on a grip in between found no item to drag and was lost
    useIsoLayoutEffect(() => {
        if (!drag) {
            return undefined;
        }
        const item = drag[kind](id, node.current, first.current);
        entity.current = item;
        return () => {
            entity.current = null;
            item.destroy();
        };
    }, [drag, kind, id]);
    useEffect(() => {
        const e = entity.current;
        if (e && !same(e.data, data)) {
            e.data = data;
        }
        if (e && e.disabled !== disabled) {
            e.disabled = disabled;
        }
    });
    return useCallback((element) => {
        node.current = element;
        // an item that goes away while it is dragged keeps its element until the drop
        if (entity.current && (element || !entity.current.isDragSource)) {
            entity.current.element = element ?? undefined;
        }
    }, []);
}

/**
 * The grip of an item: a button for the keyboard drag (Space or Enter), described by the instructions.
 * @param {string} id
 * @param {string} roleDescription  "draggable", or "sortable" for a chip
 */
function useGrip(id, roleDescription) {
    const { dragging, describedBy, startKeyboard, grips } = useContext(DragContext);
    const ref = useCallback(
        (element) => {
            if (element) {
                grips.set(id, element);
            } else {
                grips.delete(id);
            }
        },
        [grips, id]
    );
    /** @param {React.KeyboardEvent} event */
    const onKeyDown = (event) => {
        // the grip's own keys only, not those of a button inside it
        if (event.target !== event.currentTarget || (event.code !== "Space" && event.code !== "Enter") || dragging) {
            return;
        }
        event.preventDefault();
        startKeyboard(id, event.nativeEvent);
    };
    return { ref, role: "button", tabIndex: 0, "aria-roledescription": roleDescription, "aria-describedby": describedBy, "aria-disabled": false, "aria-pressed": dragging?.id === id ? true : undefined, onKeyDown };
}

/** A field of the field list or a table header cell: `handleProps` go on its grip (a header has none). */
export function useDragSource(id, source, disabled = false) {
    const { dragging } = useContext(DragContext);
    const setNodeRef = useEntity("draggable", id, source, disabled);
    return { setNodeRef, isDragging: dragging?.id === id, handleProps: useGrip(id, "draggable") };
}

/** A chip in a zone: draggable, a target for the position, and shifted while its zone makes room. */
export function useChip(id, source) {
    const { dragging, shifts } = useContext(DragContext);
    const dragRef = useEntity("draggable", id, source);
    const dropRef = useEntity("droppable", id, source);
    const setNodeRef = useCallback(
        (element) => {
            dragRef(element);
            dropRef(element);
        },
        [dragRef, dropRef]
    );
    const shift = shifts.get(id);
    // moved in --pk-duration while a drag is on (styles.css, .pk-zone.pk-dropping); no glide back after the drop
    const style = shift ? { transform: `translate3d(${Math.round(shift.x)}px, ${Math.round(shift.y)}px, 0)` } : undefined;
    return { setNodeRef, isDragging: dragging?.id === id, style, handleProps: useGrip(id, "sortable") };
}

/** A drop zone: `kind` "zone" with its zone name, or "panel". */
export function useDropTarget(id, data) {
    const { dragging } = useContext(DragContext);
    const setNodeRef = useEntity("droppable", id, data);
    return { setNodeRef, isOver: dragging?.overId === id };
}
