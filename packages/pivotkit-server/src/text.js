/*
 * Small text helpers the server's modules share: a number of bytes in KiB or MiB, a count with its
 * noun in the singular or the plural, and the rule for a title the operator gives something people see.
 */

/** The longest title: what a live report shows for a parameter (record 0022), or create_link takes for a group (rest.browser.groupTitles); pivotkit-react's share.js caps it too. */
export const TITLE_MAX = 80;

/** A character that breaks a line, controls a terminal or turns the text's direction: none in a title (as log.js strips them). */
const CONTROL = /[\p{Cc}\p{Zl}\p{Zp}\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u;

/**
 * Whether a value is a title: a text of 1 to TITLE_MAX characters on one line, not only spaces,
 * without control or bidi characters.
 * @param {unknown} value
 * @returns {value is string}
 */
export const isTitle = (value) => typeof value === "string" && Boolean(value.trim()) && value.length <= TITLE_MAX && !CONTROL.test(value);

/**
 * "256 KiB", "20 MiB" of a number of bytes.
 * @param {number} bytes
 */
export function bytesText(bytes) {
    /** @type {Array<[string, number]>} */
    const units = [["MiB", 1_048_576], ["KiB", 1024]];
    for (const [unit, size] of units) {
        if (bytes >= size) {
            const n = bytes / size;
            return `${Number.isInteger(n) ? n : n.toFixed(1)} ${unit}`;
        }
    }
    return `${bytes} bytes`;
}

/**
 * "1 day", "30 days": a count with its noun, which takes an "s" in the plural.
 * @param {number} n
 * @param {string} noun  in the singular
 */
export const countText = (n, noun) => `${n} ${noun}${n === 1 ? "" : "s"}`;
