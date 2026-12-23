/*
 * Keys under which a Map or Set finds long texts as fast as short ones. Every Map and Set that is asked
 * for the texts of a column is asked for `textKey(text)` instead, also where it holds few or none of
 * them: V8 compares a text it looks up with every other long one of its length, wherever that is.
 */

/**
 * The longest text a Map finds by its content. V8 (Node, Chrome) hashes a longer one by its length
 * alone, so thousands of texts of one length are each compared with all others.
 */
const HASHED_TEXT = 16_383;
/** A long text's key is up to 2 ** 13 characters longer than the text: that many lengths tell texts apart. */
const LENGTH_BITS = 13;
/** Different in every process, so no file can hold texts made to get keys of one length. */
const SEED = Math.trunc(Math.random() * 2 ** 32);

/**
 * The key of a value: any other value is its own, and so is a short text; a long text stands behind spaces,
 * their number from its content. Two texts have the same key only when they are the same: the first
 * "|" after the spaces ends the front.
 * @template T
 * @param {T} text
 * @returns {T | string}
 */
export function textKey(text) {
    if (typeof text !== "string" || text.length <= HASHED_TEXT) return text;
    let hash = SEED;
    for (let i = 0; i < text.length; i++) {
        hash = Math.imul(hash ^ text.charCodeAt(i), 0x9e3779b1);
        hash ^= hash >>> 15;
    }
    return `${" ".repeat(hash >>> (32 - LENGTH_BITS))}|${text}`;
}
