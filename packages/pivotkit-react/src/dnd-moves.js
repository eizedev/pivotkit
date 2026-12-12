/*
 * The pure parts of drag and drop, tested without a DOM: which target the item is over, where a
 * keyboard move goes, how the chips of a zone make room, where a drop goes, and what a screen reader
 * hears ("Region is over Rows, position 2 of 3"). dnd.jsx and dnd-run.js wire them to @dnd-kit.
 */

import { fill } from "./labels.js";

/** The zones in the order Up and Down step through them (the order they are shown in). */
const ZONE_ORDER = ["filters", "cols", "rows", "values"];

/**
 * Where a keyboard move goes, from the drop targets (zones and the chips in them) and the target the
 * item is over: Left and Right step through the positions of a zone (before each chip, then the end),
 * Up and Down go to the zone above or below. A field from the field list starts in Rows. The field
 * list is never a keyboard target (removing is the x button or the menu).
 * @param {string} key  "ArrowLeft", "ArrowRight", "ArrowUp" or "ArrowDown"
 * @param {Array<{ id: any, zone: string, kind: "zone" | "chip", index?: number }>} targets  without the item itself
 * @param {{ zone?: string, kind?: string, index?: number } | null} over  the target the item is over
 * @param {{ kind: string, zone?: string, index?: number }} active  the item
 * @returns {any} the id of the next target, or null to stay
 */
export function nextTarget(key, targets, over, active) {
    const inZone = (zone) =>
        targets.filter((t) => t.zone === zone).sort((a, b) => (a.kind === "zone" ? Infinity : (a.index ?? 0)) - (b.kind === "zone" ? Infinity : (b.index ?? 0)));
    const endOf = (zone) => inZone(zone).find((t) => t.kind === "zone")?.id ?? null;
    const zone = over?.zone ?? (active.kind === "chip" ? active.zone : null);
    if (!zone) {
        return endOf("rows");
    }
    if (key === "ArrowUp" || key === "ArrowDown") {
        const at = ZONE_ORDER.indexOf(zone) + (key === "ArrowUp" ? -1 : 1);
        return at >= 0 && at < ZONE_ORDER.length ? endOf(ZONE_ORDER[at]) : null;
    }
    const list = inZone(zone);
    let pos = list.findIndex((t) => over && t.zone === over.zone && t.kind === over.kind && t.index === over.index);
    if (pos === -1) {
        // not over anything of this zone yet (the chip at its own place): the position it holds
        const after = list.findIndex((t) => t.kind === "zone" || (t.index ?? 0) > (active.index ?? -1));
        pos = key === "ArrowLeft" ? after : after - 1;
    }
    const next = list[pos + (key === "ArrowLeft" ? -1 : 1)];
    return next ? next.id : null;
}

/**
 * Whether and how strongly the dragged item is over one target: a target under the pointer before one
 * the item only overlaps, and a chip before its zone or the field list (the pointer is inside a chip
 * and its zone at once; the chip gives the position). The manager takes the highest priority, then
 * the highest value: the target whose centre is nearest the pointer, or that the item overlaps most.
 * @param {{ left: number, top: number, width: number, height: number }} box  the target's box
 * @param {{ x: number, y: number }} pointer
 * @param {{ left: number, top: number, width: number, height: number }} dragged  the dragged item's box
 * @param {boolean} chip  the target is a chip
 * @returns {{ priority: number, value: number } | null}
 */
export function collisionRank(box, pointer, dragged, chip) {
    const right = box.left + box.width;
    const bottom = box.top + box.height;
    if (pointer.x >= box.left && pointer.x <= right && pointer.y >= box.top && pointer.y <= bottom) {
        const distance = Math.hypot(box.left + box.width / 2 - pointer.x, box.top + box.height / 2 - pointer.y);
        return { priority: chip ? 3 : 2, value: 1 / (distance + 1) };
    }
    const width = Math.min(right, dragged.left + dragged.width) - Math.max(box.left, dragged.left);
    const height = Math.min(bottom, dragged.top + dragged.height) - Math.max(box.top, dragged.top);
    if (width <= 0 || height <= 0) {
        return null;
    }
    const overlap = width * height;
    return { priority: chip ? 1 : 0, value: overlap / (box.width * box.height + dragged.width * dragged.height - overlap) };
}

/**
 * Where the chips of a zone stand while one of them is dragged over another of the same zone: each
 * takes the place of the position it will have after the drop, so the zone makes room where the chip
 * goes (a sortable list). The dragged chip's own place moves there too.
 * @param {ReadonlyArray<{ id: string, left: number, top: number }>} places  the zone's chips in order,
 *   where each stood when the drag started
 * @param {number} from  the dragged chip's index
 * @param {number | null} to  the index of the chip it is over; null over none of the zone's chips
 * @returns {Map<string, { x: number, y: number }>}  the shift of each chip that moves
 */
export function shiftsOf(places, from, to) {
    const shifts = new Map();
    if (to === null || to === from || !places[from] || !places[to]) {
        return shifts;
    }
    const order = places.map((_, i) => i);
    order.splice(to, 0, ...order.splice(from, 1));
    order.forEach((was, now) => {
        if (was !== now) {
            shifts.set(places[was].id, { x: places[now].left - places[was].left, y: places[now].top - places[was].top });
        }
    });
    return shifts;
}

/**
 * Where a drop on a target goes: the field list removes, a zone takes it at its end, a chip at its place.
 * @param {{ kind?: string, zone?: string, index?: number } | null} over  the target's data
 * @returns {{ zone: string, index?: number } | null}
 */
export function targetOf(over) {
    if (over?.kind === "panel") {
        return { zone: "panel" };
    }
    if (over?.kind === "zone" && over.zone) {
        return { zone: over.zone };
    }
    if (over?.kind === "chip" && over.zone) {
        return { zone: over.zone, index: over.index };
    }
    return null;
}

/**
 * What a screen reader hears while dragging: the zone and the position ("Rows, position 2 of 3").
 * Each takes the dragged item's data (DragSource) and the data of the target it is over, or null.
 * A chip dropped on the field list ends in silence: the report's note of the removal says it, with
 * its Undo, once (use-steps.js).
 * @param {import("./labels.js").UiLabels} labels
 */
export function announcementsOf(labels) {
    const nameOf = (source) => source?.label ?? source?.field ?? "";
    const where = (source, over, at, end, panel) => {
        const field = nameOf(source);
        if (!over) {
            return null;
        }
        if (over.kind === "panel") {
            // a field of the list is not over a zone yet; a chip over the list is about to leave
            return source?.kind === "field" ? null : fill(panel, { field });
        }
        const zone = labels.zones[over.zone] ?? over.zone;
        if (over.kind === "chip") {
            const same = source?.kind === "chip" && source.zone === over.zone;
            const count = (over.count ?? over.index + 1) + (same ? 0 : 1);
            return fill(at, { field, zone, position: over.index + 1, count });
        }
        return fill(end, { field, zone });
    };
    return {
        start: (source) => fill(labels.dragStart, { field: nameOf(source) }),
        over: (source, over) => where(source, over, labels.dragOverAt, labels.dragOverEnd, labels.dragRemove) ?? fill(labels.dragOverNone, { field: nameOf(source) }),
        end: (source, over) => where(source, over, labels.dragEndAt, labels.dragEndEnd, "") ?? fill(labels.dragCancel, { field: nameOf(source) }),
        cancel: (source) => fill(labels.dragCancel, { field: nameOf(source) })
    };
}
