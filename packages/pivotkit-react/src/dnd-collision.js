/*
 * Which target a dragged item is over, by the boxes alone, tested without a DOM. Only a drag needs it,
 * so it loads with dnd-run.js and not with the report.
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
