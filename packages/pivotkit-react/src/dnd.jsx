/*
 * Drag and drop. Sources are fields of the field list, chips in the zones and header cells of the
 * table; targets are the four zones (and the chips in them, for the position) and the field list
 * (drop there to remove).
 *
 * This module is in the first load and holds no drag library: the items and targets register here,
 * and dnd-run.js, the only module with @dnd-kit, loads after the first render and takes them over.
 * A keyboard drag started before it is there starts once it is.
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
import { activeIn, rootOf } from "./dom.js";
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

/** Whether the page's focus is on something outside the report of `el`: not on the page's body, not inside the report. */
function focusLeft(el) {
    const doc = el.ownerDocument;
    const active = doc.activeElement;
    const root = rootOf(el);
    if (!active || active === doc.body || (root && "host" in root && root.host === active)) {
        return false;
    }
    return !el.closest(".pk-root")?.contains(active);
}

/** @dnd-kit with the drag's manager (dnd-run.js), imported once (lazy.js). */
const library = lazy(() => import("./dnd-run.js"));

const NO_SHIFTS = new Map();

const DragContext = createContext({
    /** @type {Drag | null} */ drag: null,
    /** @type {Dragging | null} */ dragging: null,
    shifts: NO_SHIFTS,
    /** @type {string | undefined} */ describedBy: undefined,
    /** @type {(id: string, event: KeyboardEvent) => void} */ startKeyboard: () => undefined,
    /** @type {Map<string, HTMLElement>} */ grips: new Map()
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

/**
 * @param {{ labels: import("./labels.js").UiLabels, onDrop: (source: DragSource, target: DropTarget) => void,
 *   onDragStart?: (source: DragSource) => void, renderOverlay: (source: DragSource) => React.ReactNode, children: React.ReactNode }} props
 */
export function PivotDnd({ labels, onDrop, onDragStart, renderOverlay, children }) {
    const [drag, setDrag] = useState(/** @type {Drag | null} */ (null));
    const [dragging, setDragging] = useState(/** @type {Dragging | null} */ (null));
    const [overlay, setOverlay] = useState(/** @type {{ source: DragSource, box: DOMRect, to: (() => Element | null) | null } | null} */ (null));
    const [said, setSaid] = useState("");
    const describedBy = useId();
    // the grips by item id: the focus goes back to one after a keyboard drop
    const [grips] = useState(() => /** @type {Map<string, HTMLElement>} */ (new Map()));
    const moveRef = useRef((/** @type {{ x: number, y: number }} */ by) => void by);
    // the drag under way, for the manager's events
    const current = useRef(/** @type {{ id: string, source: DragSource } | null} */ (null));
    // a keyboard drag asked for before dnd-run.js was there
    const pending = useRef(/** @type {string | null} */ (null));
    const props = useRef({ labels, onDrop, onDragStart });
    useEffect(() => {
        props.current = { labels, onDrop, onDragStart };
    });

    // dnd-run.js after the first render; its manager lives as long as the report
    useEffect(() => {
        let manager = /** @type {Drag | null} */ (null);
        let live = true;
        library.load().then(
            (m) => {
                if (!live) {
                    return;
                }
                manager = m.createDrag({
                    onStart: (id, source, box, keyboard) => {
                        current.current = { id, source };
                        const places = source?.kind === "chip" && manager ? manager.placesOf(source.zone) : [];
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
                    onEnd: (source, over, canceled, keyboard) => {
                        const a = announcementsOf(props.current.labels);
                        const target = canceled ? null : targetOf(over);
                        const id = current.current?.id ?? null;
                        current.current = null;
                        // one render for the drop and the end of the drag, also under a legacy root
                        unstable_batchedUpdates(() => {
                            setDragging(null);
                            setSaid(canceled ? a.cancel(source) : a.end(source, over));
                            setOverlay((o) => (o ? { ...o, to: () => (id && manager ? manager.elementOf(id) : null) } : o));
                            if (source && target) {
                                props.current.onDrop(source, target);
                            }
                        });
                        if (keyboard && id) {
                            // back to the grip of the item, if it is still there (a chip that moved within its zone)
                            // and the focus did not go elsewhere on the page (which cancelled the drag)
                            requestAnimationFrame(() => {
                                const grip = grips.get(id);
                                if (grip?.isConnected && !focusLeft(grip)) {
                                    grip.focus();
                                }
                            });
                        }
                    }
                });
                setDrag(manager);
            },
            (error) => warnOnce(`pivotkit: drag and drop did not load, fields move through their menus only: ${error instanceof Error ? error.message : String(error)}`)
        );
        return () => {
            live = false;
            manager?.destroy();
        };
    }, [grips]);

    // a keyboard drag asked for before: once the items have registered (in a microtask, dnd-run.js),
    // and only while its grip still has the focus
    useEffect(() => {
        const id = pending.current;
        if (drag && id) {
            pending.current = null;
            queueMicrotask(() => {
                const grip = grips.get(id);
                if (grip && activeIn(grip) === grip) {
                    drag.startKeyboard(id, new KeyboardEvent("keydown", { code: "Space" }));
                }
            });
        }
    }, [drag, grips]);

    const startKeyboard = useCallback(
        (id, event) => {
            if (drag) {
                drag.startKeyboard(id, event);
            } else {
                pending.current = id;
            }
        },
        [drag]
    );
    const gone = useCallback(() => setOverlay(null), []);
    const shifts = useMemo(() => {
        const s = dragging?.source;
        const over = dragging?.over;
        return dragging && s?.kind === "chip" && over?.kind === "chip" && over.zone === s.zone ? shiftsOf(dragging.places, s.index ?? 0, over.index) : NO_SHIFTS;
    }, [dragging]);
    const value = useMemo(() => ({ drag, dragging, shifts, describedBy, startKeyboard, grips }), [drag, dragging, shifts, describedBy, startKeyboard, grips]);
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
    const { drag } = useContext(DragContext);
    const node = useRef(/** @type {HTMLElement | null} */ (null));
    const entity = useRef(/** @type {any} */ (null));
    const first = useRef(data);
    useEffect(() => {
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
