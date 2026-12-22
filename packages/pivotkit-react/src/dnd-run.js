/*
 * Drag and drop's library part, the only module that imports @dnd-kit. dnd.jsx loads it on the first
 * sign of a drag and wires the report's items to it; the first load holds none of it.
 *
 * - A pointer drag starts anywhere on an item: with a mouse or a pen after 5 px, so a click stays a
 *   click; with a finger after a short press, so a swipe still scrolls the list.
 * - A keyboard drag starts on an item's grip (dnd.jsx) and steps through the targets (nextTarget).
 * - The lists and the page scroll near their edges while a pointer drags: a mouse within 15 % of
 *   the edge; a finger or a pen, once it has moved, within 5 % of the page and 32 px of a
 *   list (SCROLL_*). A drag selects no text.
 * - Where the item goes: collisionRank (dnd-collision.js) over the targets' boxes as they stand, without
 *   the shift of the chips that make room (dnd.jsx moves them with a transform).
 */

import { AutoScroller, DragDropManager, Draggable, Droppable, PointerActivationConstraints, PointerSensor } from "@dnd-kit/dom";
import { collisionRank } from "./dnd-collision.js";
import { nextTarget, targetOf } from "./dnd-moves.js";

/** The keys of a keyboard drag, by `KeyboardEvent.code`. */
const KEYS = Object.freeze({ drop: ["Space", "Enter", "Tab"], cancel: ["Escape"], move: ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"] });

/** A mouse or a pen drags after 5 px; a finger after 180 ms held within 8 px, so a swipe scrolls. */
const pointer = PointerSensor.configure({
    activationConstraints: (event) =>
        event.pointerType === "touch" ? [new PointerActivationConstraints.Delay({ value: 180, tolerance: 8 })] : [new PointerActivationConstraints.Distance({ value: 5 })],
    // any press on the item: its buttons too (a menu a chip opened is no part of it, see dnd.jsx)
    preventActivation: () => false
});

/**
 * Where the page and the lists scroll by themselves while an item is dragged: within this share of
 * their size from an edge. A finger takes only the strip right at the edge, and only once it has
 * moved SCROLL_STILL px from where the drag started: a phone's zones reach the lower part of the screen,
 * and a finger held there to drop into one, or resting on a field low in the Fields drawer as the
 * drag starts, must not scroll the page, so another zone slides under it (#1290).
 */
const SCROLL_POINTER = 0.15;
const SCROLL_TOUCH = 0.05;
const SCROLL_STILL = 16;
const SCROLL_LIST = 32;

/**
 * The share of its height that gives the list under a finger a strip of `SCROLL_LIST` px at its
 * edge, when the finger is in that strip and the list can still scroll that way; else 0. The
 * AutoScroller takes one threshold for every scroller, the page too: given only then, the list
 * scrolls first (the innermost scroller does) and the page keeps its 5 %. 5 % of a list of 300 px
 * would be 15 px, too thin for a finger.
 * @param {Element | undefined} from  the dragged item, for the document or shadow root it is in
 * @param {{ x: number, y: number }} at
 */
function listStrip(from, at) {
    // the page's own scroller has a visible overflow, so it is no list
    for (let el = /** @type {Document | ShadowRoot | undefined} */ (from?.getRootNode())?.elementFromPoint?.(at.x, at.y); el; el = el.parentElement) {
        if (el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY)) {
            const { top, bottom, height } = el.getBoundingClientRect();
            // up, or down: the list can still scroll that way
            return (at.y < top + SCROLL_LIST && el.scrollTop > 0) || (at.y > bottom - SCROLL_LIST && el.scrollTop + el.clientHeight < el.scrollHeight - 1) ? SCROLL_LIST / height : 0;
        }
    }
    return 0;
}

/**
 * A box for the drag operation's shape. Each new shape makes the manager look for the target again,
 * so it moves with the item (equals() tells it when nothing moved). Only the manager's own plugins
 * and sensors, which the report does not use, read more of a shape than this.
 * @param {{ left: number, top: number, width: number, height: number }} box
 * @returns {any}
 */
const shapeOf = ({ left, top, width, height }) => ({ left, top, width, height, equals: (/** @type {any} */ o) => o.left === left && o.top === top && o.width === width && o.height === height });

/** An element's box as laid out, without the transform of a chip that makes room. */
function boxOf(element) {
    const r = element.getBoundingClientRect();
    if (!element.style?.transform) {
        return r;
    }
    const m = new DOMMatrixReadOnly(getComputedStyle(element).transform);
    return { left: r.left - m.e, top: r.top - m.f, width: r.width, height: r.height };
}

/**
 * A drag selects no text: keep(doc) clears what a press started to select, and what the pointer
 * passes over, until keep(null).
 */
function selectionGuard() {
    let release = /** @type {(() => void) | null} */ (null);
    return (/** @type {Document | null} */ doc) => {
        release?.();
        release = null;
        if (doc) {
            const clear = () => doc.getSelection()?.removeAllRanges();
            clear();
            doc.addEventListener("selectionchange", clear, true);
            release = () => doc.removeEventListener("selectionchange", clear, true);
        }
    };
}

/**
 * The keyboard part of a drag: it starts on a grip and steps through the targets with the arrow keys.
 * `aim(id)` tells the collision detector which target the keyboard is on.
 * @param {DragDropManager} manager
 * @param {(id: string | null) => void} aim
 */
function keyboardDrag(manager, aim) {
    const operation = manager.dragOperation;

    /** The target the item `id` is on at the start: itself (a chip), else the one it is inside. */
    function startTarget(id, element) {
        return manager.registry.droppables.get(id) ?? [...manager.registry.droppables].find((d) => d.element && d.element !== element && d.element.contains(element)) ?? null;
    }

    /** The next target of a keyboard drag, with the arrow key `code`: its centre is where the item goes. */
    function step(code, event) {
        const active = operation.source;
        const targets = [...manager.registry.droppables]
            .filter((d) => !d.disabled && d.id !== active?.id && (d.data?.kind === "zone" || d.data?.kind === "chip"))
            .map((d) => ({ id: d.id, zone: d.data.zone, kind: d.data.kind, index: d.data.index }));
        const over = operation.target?.data ?? null;
        const id = nextTarget(code, targets, over, /** @type {{ kind: string }} */ (active?.data ?? { kind: "field" }));
        const element = id === null ? null : manager.registry.droppables.get(id)?.element;
        if (!element) {
            return;
        }
        const box = boxOf(element);
        aim(String(id));
        manager.actions.move({ event, to: { x: box.left + box.width / 2, y: box.top + box.height / 2 } });
    }

    /** A keyboard drag of the item `id`, started by `event` (Space or Enter on its grip). */
    function startKeyboard(id, event) {
        const source = manager.registry.draggables.get(id);
        if (!source?.element || !operation.status.idle) {
            return;
        }
        source.element.scrollIntoView?.({ block: "nearest", inline: "nearest" });
        const box = source.element.getBoundingClientRect();
        const controller = manager.actions.start({ event, source, coordinates: { x: box.left + box.width / 2, y: box.top + box.height / 2 } });
        if (controller.signal.aborted) {
            return;
        }
        const doc = source.element.ownerDocument;
        const keys = (/** @type {KeyboardEvent} */ e) => {
            const end = KEYS.drop.includes(e.code);
            const cancel = KEYS.cancel.includes(e.code);
            if (!end && !cancel && !KEYS.move.includes(e.code)) {
                return;
            }
            // the keys of the drag drive the drag only, not the report's own keys (Undo, the table's arrows)
            e.preventDefault();
            e.stopPropagation();
            if (end || cancel) {
                manager.actions.stop({ event: e, canceled: cancel });
            } else {
                step(e.code, e);
            }
        };
        const view = doc.defaultView;
        const root = source.element.closest(".pk-root") ?? source.element;
        /**
         * The drag is cancelled when the page is resized or hidden, as @dnd-kit/core's keyboard sensor
         * did, and when the person turns to something outside the report: a press there, or the focus
         * going to another element or to the page itself. The drag's keys are then the page's again.
         * Another app or window taking the focus keeps the drag: the focus is still on the grip.
         */
        const cancel = (/** @type {Event} */ e) => manager.actions.stop({ event: e, canceled: true });
        const focusIn = () => {
            // the focused element of the report's root: inside a shadow root its own, not the host
            // (dom.js's activeIn, not imported: it would split dom.js out of the first load's chunk)
            const at = /** @type {Document | ShadowRoot} */ (root.getRootNode()).activeElement;
            return !doc.hasFocus() || (at !== null && root.contains(at));
        };
        const abandon = (/** @type {Event} */ e) => {
            if (e.type !== "focusout") {
                cancel(e);
                return;
            }
            const to = /** @type {FocusEvent} */ (e).relatedTarget;
            if (to) {
                if (!root.contains(/** @type {Node} */ (to))) {
                    cancel(e);
                }
                return;
            }
            // no element takes the focus: the page itself does (a click on an empty area), or another
            // window; which one shows once the focus has moved
            view?.setTimeout(() => {
                if (!controller.signal.aborted && !focusIn()) {
                    cancel(e);
                }
            });
        };
        const pressed = (/** @type {PointerEvent} */ e) => {
            if (!e.composedPath().includes(root)) {
                cancel(e);
            }
        };
        doc.addEventListener("keydown", keys, true);
        doc.addEventListener("pointerdown", pressed, true);
        view?.addEventListener("resize", abandon);
        doc.addEventListener("visibilitychange", abandon);
        root.addEventListener("focusout", abandon);
        // a drag that ends, also otherwise (the item went away), takes its listeners along
        controller.signal.addEventListener("abort", () => {
            doc.removeEventListener("keydown", keys, true);
            doc.removeEventListener("pointerdown", pressed, true);
            view?.removeEventListener("resize", abandon);
            doc.removeEventListener("visibilitychange", abandon);
            root.removeEventListener("focusout", abandon);
        });
    }

    return { startTarget, startKeyboard };
}

/**
 * After a drop that took the dragged item away with the focus in it (a chip moved to another zone, or
 * removed on the field list): the focus goes to the chip in its new place; for a removed one, as for its
 * x (zones.jsx), to the chip now at its place, the one before it, or the zone (#1288). Not when the item
 * is still there, or something else has taken the focus meanwhile.
 * @param {DragDropManager} manager
 * @param {Map<string, HTMLElement>} grips
 * @param {string} id  the dragged item
 * @param {any} source  its data
 * @param {{ zone: string, index?: number }} target
 */
function focusAfterDrop(manager, grips, id, source, target) {
    if (grips.get(id)?.isConnected) {
        return;
    }
    const removed = target.zone === "panel";
    const zone = removed ? source.zone : target.zone;
    const chips = [...manager.registry.draggables].filter((d) => d.element?.isConnected && d.data?.kind === "chip" && d.data.zone === zone).sort((a, b) => a.data.index - b.data.index);
    const own = chips.filter((d) => d.data.field === source.field);
    const chip = removed ? chips[Math.min(source.index ?? 0, chips.length - 1)] : (own.find((d) => d.data.index === target.index) ?? own.at(-1));
    const element = (chip && grips.get(String(chip.id))) ?? [...manager.registry.droppables].find((d) => d.element && d.data?.kind === "zone" && d.data.zone === zone)?.element;
    // the page's: a shadow root's activeElement is null also when an element outside it has the focus
    const active = element?.ownerDocument.activeElement;
    if (element instanceof HTMLElement && (!active || active === element.ownerDocument.body)) {
        element.focus();
    }
}

/**
 * The manager of one report's drag and drop.
 * @param {{ onStart: (id: string, data: any, box: DOMRect, keyboard: boolean) => void, onOver: (id: string | null, data: any) => void,
 *   onMove: (by: { x: number, y: number }) => void, onEnd: (data: any, target: any, canceled: boolean, byKeys: boolean) => void }} on
 *   `byKeys`: a keyboard drag its own keys ended (Space, Enter, Escape), not something outside the report
 * @param {Map<string, HTMLElement>} [grips]  the items' grips by id (dnd.jsx)
 */
export function createDrag(on, grips = new Map()) {
    // the AutoScroller reads its threshold on every move: the one of the drag under way
    const scrolling = {
        acceleration: 14,
        /** @returns {{ x: number, y: number }} */
        get threshold() {
            const { activatorEvent, position, source } = manager.dragOperation;
            // a pen on a tablet or a phone rests where a finger would: it scrolls as a finger does
            if (!/touch|pen/.test(/** @type {PointerEvent | undefined} */ (activatorEvent)?.pointerType ?? "")) {
                return { x: SCROLL_POINTER, y: SCROLL_POINTER };
            }
            if (Math.hypot(position.delta.x, position.delta.y) <= SCROLL_STILL) {
                return { x: 0, y: 0 };
            }
            // the lists scroll up and down
            return { x: SCROLL_TOUCH, y: Math.max(SCROLL_TOUCH, listStrip(source?.element, position.current)) };
        }
    };
    const manager = new DragDropManager({ plugins: [AutoScroller.configure(scrolling)], sensors: [pointer], modifiers: [] });
    const { dragOperation: operation } = manager;
    /** Where a keyboard drag is: the id of its target, which alone collides while it lasts. */
    let keyboardAt = /** @type {string | null} */ (null);
    /** The box of the dragged item when it started. */
    let startBox = /** @type {DOMRect | null} */ (null);
    /** Whether the focus was in the dragged item when it started. */
    let focused = false;
    // by type, not instanceof: a report in another frame has events of another window
    const isKeyboard = () => operation.activatorEvent?.type === "keydown";
    const keepUnselected = selectionGuard();
    const { startTarget, startKeyboard } = keyboardDrag(manager, (id) => {
        keyboardAt = id;
    });

    /**
     * The collision detector of every target: the one a keyboard drag steps to, else collisionRank.
     * @param {{ droppable: Droppable }} input
     * @returns {any}  a Collision of @dnd-kit/abstract (id, value, type, priority), or null
     */
    const detect = ({ droppable }) => {
        if (isKeyboard()) {
            return droppable.id === keyboardAt ? { id: droppable.id, value: 1, type: 0, priority: 0 } : null;
        }
        const element = droppable.element;
        const dragged = /** @type {{ left: number, top: number, width: number, height: number } | undefined} */ (operation.shape?.current);
        const rank = element && dragged ? collisionRank(boxOf(element), operation.position.current, dragged, droppable.data?.kind === "chip") : null;
        return rank ? { id: droppable.id, value: rank.value, type: 0, priority: rank.priority } : null;
    };

    manager.monitor.addEventListener("dragstart", (event) => {
        const source = event.operation.source;
        const element = source && manager.registry.draggables.get(source.id)?.element;
        if (!source || !element) {
            return;
        }
        startBox = element.getBoundingClientRect();
        const active = /** @type {Document | ShadowRoot} */ (element.getRootNode()).activeElement;
        focused = Boolean(active && element.contains(active));
        operation.shape = shapeOf(startBox);
        keepUnselected(element.ownerDocument);
        // a keyboard drag starts over where the item is: a chip over its own place, a field over the field list
        keyboardAt = isKeyboard() ? String(startTarget(source.id, element)?.id ?? "") || null : null;
        on.onStart(String(source.id), source.data, startBox, isKeyboard());
    });
    manager.monitor.addEventListener("dragover", (event) => {
        const target = event.operation.target;
        on.onOver(target ? String(target.id) : null, target?.data ?? null);
    });
    /** The shape to where the position is now: the manager looks for the target again. */
    const follow = () => {
        if (!startBox || !operation.status.dragging) {
            return;
        }
        const by = { x: operation.position.current.x - operation.position.initial.x, y: operation.position.current.y - operation.position.initial.y };
        operation.shape = shapeOf({ left: startBox.left + by.x, top: startBox.top + by.y, width: startBox.width, height: startBox.height });
        on.onMove(by);
    };
    /**
     * The target under the pointer at `pointer`, for an item that started at `from`: the one
     * collisionRank puts first, as the manager orders its collisions (priority, then value).
     * @param {{ x: number, y: number }} pointer
     * @param {DOMRect} from
     */
    function targetAt(pointer, from) {
        const at = operation.position.initial;
        const dragged = { left: from.left + pointer.x - at.x, top: from.top + pointer.y - at.y, width: from.width, height: from.height };
        let best = /** @type {Droppable | null} */ (null);
        let bestRank = /** @type {{ priority: number, value: number } | null} */ (null);
        for (const droppable of manager.registry.droppables) {
            const rank = droppable.disabled || !droppable.element ? null : collisionRank(boxOf(droppable.element), pointer, dragged, droppable.data?.kind === "chip");
            if (rank && (!bestRank || rank.priority > bestRank.priority || (rank.priority === bestRank.priority && rank.value > bestRank.value))) {
                best = droppable;
                bestRank = rank;
            }
        }
        return best;
    }

    // DragActions.move sets the position in a microtask it queues after this event: follow it in the next
    manager.monitor.addEventListener("dragmove", () => queueMicrotask(() => queueMicrotask(follow)));
    manager.monitor.addEventListener("dragend", (event) => {
        const keyboard = isKeyboard();
        // a pointer drops where it is released: the manager follows the pointer on animation frames, so
        // after a quick release its target can still be one the pointer has left
        const release = /** @type {PointerEvent | undefined} */ (event.nativeEvent);
        const target = keyboard || !release || !startBox ? event.operation.target : targetAt({ x: release.clientX, y: release.clientY }, startBox);
        keyboardAt = null;
        startBox = null;
        keepUnselected(null);
        on.onEnd(event.operation.source?.data ?? null, target?.data ?? null, event.canceled, keyboard && event.nativeEvent?.type === "keydown");
        const source = event.operation.source;
        const to = event.canceled ? null : targetOf(target?.data ?? null);
        if (focused && source && to) {
            // once the report has drawn the drop
            requestAnimationFrame(() => focusAfterDrop(manager, grips, String(source.id), source.data, to));
        }
        focused = false;
    });

    return {
        /** An item that can be dragged: its element, its data (DragSource). */
        draggable: (id, element, data) => new Draggable({ id, element: element ?? undefined, data }, manager),
        /** A target: its element, its data (DropTarget's kind, zone, index, count). */
        droppable: (id, element, data) => new Droppable({ id, element: element ?? undefined, data, collisionDetector: /** @type {any} */ (detect) }, manager),
        /** Where the chips of `zone` stand, in their order: for the room they make (shiftsOf). */
        placesOf: (zone) =>
            [...manager.registry.draggables]
                .filter((d) => d.data?.kind === "chip" && d.data.zone === zone && d.element)
                .sort((a, b) => a.data.index - b.data.index)
                .map((d) => {
                    const box = boxOf(/** @type {Element} */ (d.element));
                    return { id: String(d.id), left: box.left, top: box.top };
                }),
        /** The element of the item `id`, while it is there. */
        elementOf: (id) => manager.registry.draggables.get(id)?.element ?? null,
        startKeyboard,
        destroy: () => {
            keepUnselected(null);
            manager.destroy();
        }
    };
}
