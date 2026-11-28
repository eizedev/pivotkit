/*
 * Small text helpers the server's modules share: a number of bytes in KiB or MiB, a count with its
 * noun in the singular or the plural, and the rule for a title the operator gives something people see.
 */

/** The longest title: what a live report shows for a parameter (record 0022), or create_link takes for a group (rest.browser.groupTitles); pivotkit-react's share.js caps it too. */
export const TITLE_MAX = 80;

/**
 * A character that breaks a line, controls a terminal, turns the text's direction or is invisible
 * (format characters such as a zero-width space): none in a title, so two titles that look alike are alike.
 */
const CONTROL = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;

/**
 * Whether a value is a title: a text of 1 to TITLE_MAX characters (UTF-16 units) on one line, without
 * spaces at either end, control, bidi or other invisible characters.
 * @param {unknown} value
 * @returns {value is string}
 */
export const isTitle = (value) => typeof value === "string" && Boolean(value) && value.trim() === value && value.length <= TITLE_MAX && !CONTROL.test(value);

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
