/*
 * Which target a dragged item is over, by the boxes alone, and which one an arrow key goes to next,
 * tested without a DOM. Only a drag needs them, so they load with dnd-run.js and not with the report.
 */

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
