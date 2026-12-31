/*
 * The built-in colour scales of a value (Highlight › Colour scale) and how a scale is drawn. A view
 * stores a scale's light tones as its `conditional.colors`. They lead back to the scale here, former
 * tones too, and the tones to draw are chosen from it: light or dark for the screen, light for paper
 * and a workbook. A module of its own: the grid needs it, so it is part of a report's first load, which
 * the other defaults (defaults.js) are not.
 */

import { hexToRgb } from "./util.js";

/** @typedef {readonly string[]} Tones  low to high */

/** A scale that nobody who is handed it can change. */
const scale = (/** @type {string[]} */ light, /** @type {string[]} */ dark, /** @type {string[]} */ former) =>
    Object.freeze({ light: /** @type {Tones} */ (Object.freeze(light)), dark: /** @type {Tones} */ (Object.freeze(dark)), former: /** @type {Tones} */ (Object.freeze(former)) });

/**
 * Each scale's tones: `light`, `dark` and `former`, those of `light` in earlier versions.
 * Blue to orange first: the pair that people with red-green colour blindness tell apart. A cell mixes
 * its tone into the surface (SCALE_MIX in defaults.js), so the text keeps 4.5:1 on every
 * step (pivotkit-react's contrast test). The lines are written by scripts/colours.js from scripts/colour-values.js.
 */
export const SCALES = Object.freeze({
    blueOrange: scale(["#1771be", "#e4e6e9", "#d97d00"], ["#4c93d6", "#3a3d42", "#f09a3e"], ["#2a78d6", "#f2f2f2", "#eb6834"]),
    blueRed: scale(["#1771be", "#e4e6e9", "#c8372d"], ["#4c93d6", "#3a3d42", "#e8605a"], ["#2a78d6", "#f2f2f2", "#e34948"]),
    redGreen: scale(["#c62828", "#e4e6e9", "#157554"], ["#e53935", "#3a3d42", "#31bf6a"], ["#e34948", "#f2d16b", "#1baf7a"])
});

/**
 * The built-in scale of a view's colours, or null for colours of the view's own.
 * @param {readonly string[]} colors  as the view stores them; a scale's former tones count too
 */
export function builtInScale(colors) {
    const key = colors.join().toLowerCase();
    for (const [name, { light, dark, former }] of Object.entries(SCALES)) {
        if (key === light.join() || key === former.join()) return { name: /** @type {keyof typeof SCALES} */ (name), light, dark };
    }
    return null;
}

/**
 * How far a scale's ends are from its middle: as far as the farthest value, so the same distance has the
 * same strength on both sides. Every value at the middle: any distance.
 * @param {number} min
 * @param {number} max
 * @param {number} middle
 */
export const scaleReach = (min, max, middle) => Math.max(middle - min, max - middle) || 1;

/**
 * A value's place (0..1) on a scale: 0.5 at the middle. Counted in halves, so the distance between two
 * finite numbers is finite too.
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @param {number} middle
 */
export const scalePlace = (value, min, max, middle) => 0.5 + (value / 2 - middle / 2) / scaleReach(min / 2, max / 2, middle / 2) / 2;

/** The colour at position t (0..1) of a scale of two or three colours. */
export function scaleColor(colors, t) {
    const place = t * (colors.length - 1);
    const i = Math.min(Math.floor(place), colors.length - 2);
    const [a, b] = [colors[i], colors[i + 1]].map(hexToRgb);
    return "#" + a.map((x, k) => Math.round(x + (b[k] - x) * (place - i)).toString(16).padStart(2, "0")).join("");
}
