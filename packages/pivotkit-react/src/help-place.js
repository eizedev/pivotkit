/*
 * Where "Show me"'s card goes and what the guide leaves undimmed (help-guide.jsx draws them): the card
 * beside the box it must not cover (the open menu with the marked control, else the control), with its
 * arrow at the control, clear of what it must never cover (the origin and its ring); the holes of
 * the dimmed report around the control, its menu, the origin and the card. Pure, in the window's
 * coordinates, tested without a DOM.
 */

/** The room between the card's edge and what it stands beside (its arrow is in it), and to the window's edge. */
const GAP = 12;
const EDGE = 8;
/** How far the arrow stays from the card's corners (its rounding). */
const CORNER = 16;

/**
 * @typedef {{ top: number, left: number, right: number, bottom: number }} Box
 * @typedef {"right" | "left" | "below" | "above"} Side  where the card is, seen from what it stands beside
 */

/** Whether two boxes overlap. @param {Box} a @param {Box} b */
export const overlap = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/**
 * The card's place beside `beside`: the first side of `order` with room, its middle at the control's
 * where the window lets it, else moved along that side just before or after a box of `avoid`, the
 * first spot that covers none of them; the arrow at the control's middle along the card's edge
 * (`arrow`, from the card's top or left). Without such a spot on any side, without an arrow: at the
 * window's top edge, or at its bottom edge where the top covers a box of `avoid` (above a bottom sheet
 * too short for the card: over the end of the sheet's list, which scrolls, not over its head).
 * @param {Box} control  the marked control
 * @param {Box} beside  what the card must not cover: the menu the control is in, else the control
 * @param {{ width: number, height: number }} size  the card's
 * @param {{ width: number, height: number }} viewport
 * @param {Side[]} order  the sides to try: beside a menu first right and left, beside a control first below and above
 * @param {Box[]} [avoid]  what the card must never cover: the origin, its ring (on a menu's head where the menu covers it)
 * @returns {{ top: number, left: number, side: Side | null, arrow: number }}
 */
export function placeCard(control, beside, size, viewport, order, avoid = []) {
    const inside = (/** @type {number} */ v, /** @type {number} */ room, /** @type {number} */ own) => Math.max(EDGE, Math.min(v, room - own - EDGE));
    const along = (/** @type {number} */ at, /** @type {number} */ start, /** @type {number} */ own) => Math.max(CORNER, Math.min(at - start, own - CORNER));
    // the card at a spot covers nothing of `avoid`
    const clear = (/** @type {{ top: number, left: number }} */ { top, left }) => !avoid.some((a) => overlap({ top, left, right: left + size.width, bottom: top + size.height }, a));
    const room = { right: viewport.width - beside.right - GAP - EDGE, left: beside.left - GAP - EDGE, below: viewport.height - beside.bottom - GAP - EDGE, above: beside.top - GAP - EDGE };
    for (const side of order) {
        const across = side === "right" || side === "left";
        if (room[side] < (across ? size.width : size.height)) {
            continue;
        }
        // along the side: the control's start and end, the card's own length, the window's
        const [start, end, own, extent] = across ? (/** @type {const} */ (["top", "bottom", size.height, viewport.height])) : (/** @type {const} */ (["left", "right", size.width, viewport.width]));
        const spot = (/** @type {number} */ v) => (across ? { top: v, left: side === "right" ? beside.right + GAP : beside.left - GAP - size.width } : { top: side === "below" ? beside.bottom + GAP : beside.top - GAP - size.height, left: v });
        const mid = (control[start] + control[end]) / 2;
        // the first spot that covers nothing of `avoid`: the middle, else before or after a box of it
        const at = [mid - own / 2, ...avoid.flatMap((a) => [a[start] - GAP - own, a[end] + GAP])].map((v) => inside(v, extent, own)).find((v) => clear(spot(v)));
        if (at !== undefined) {
            return { ...spot(at), side, arrow: along(mid, at, own) };
        }
    }
    const left = inside((control.left + control.right) / 2 - size.width / 2, viewport.width, size.width);
    const bottom = viewport.height - EDGE - size.height;
    return { top: clear({ top: EDGE, left }) ? EDGE : bottom, left, side: null, arrow: 0 };
}

/**
 * The parts of box `b` outside box `a`: none, `b` itself, or up to four boxes (above, below, left and
 * right of `a`).
 * @param {Box} b
 * @param {Box} a
 * @returns {Box[]}
 */
function minus(b, a) {
    if (!overlap(a, b)) {
        return [b];
    }
    const top = Math.max(a.top, b.top);
    const bottom = Math.min(a.bottom, b.bottom);
    return [
        { top: b.top, left: b.left, right: b.right, bottom: a.top },
        { top: a.bottom, left: b.left, right: b.right, bottom: b.bottom },
        { top, left: b.left, right: a.left, bottom },
        { top, left: a.right, right: b.right, bottom }
    ].filter((p) => p.right > p.left && p.bottom > p.top);
}

/**
 * The holes of the dimmed report: each box grown by `pad` and cut to the report's box, as boxes that
 * do not overlap (two holes over each other would dim their overlap again, filled even-odd).
 * @param {Box[]} boxes
 * @param {Box} report
 * @param {number} pad
 * @returns {Box[]}
 */
export function dimHoles(boxes, report, pad) {
    /** @type {Box[]} */
    let holes = [];
    for (const b of boxes) {
        const grown = { top: Math.max(report.top, b.top - pad), left: Math.max(report.left, b.left - pad), right: Math.min(report.right, b.right + pad), bottom: Math.min(report.bottom, b.bottom + pad) };
        if (grown.right <= grown.left || grown.bottom <= grown.top) {
            continue;
        }
        holes = [...holes, ...holes.reduce((parts, h) => parts.flatMap((p) => minus(p, h)), [grown])];
    }
    return holes;
}

/**
 * The dimmed area as an SVG path, relative to the report's box: the box, then each hole, filled
 * even-odd so the holes stay clear.
 * @param {Box} report
 * @param {Box[]} holes  inside it, none overlapping (dimHoles)
 */
export function dimPath(report, holes) {
    const r = (/** @type {Box} */ b) => `M${b.left - report.left},${b.top - report.top}H${b.right - report.left}V${b.bottom - report.top}H${b.left - report.left}Z`;
    return [r(report), ...holes.map(r)].join("");
}
