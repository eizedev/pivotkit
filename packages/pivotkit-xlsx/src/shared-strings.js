/*
 * The shared strings of a workbook: sst > si, an item with plain text (t) or text in runs (r > t).
 * Phonetic text (rPh) is left out. Only the strings the cells of the sheet name are kept.
 *
 * Not part of the public API.
 */

import { limitError } from "pivotkit-core/import";
import { decodeEscapes, ownText } from "./text.js";
import { SKIP, STOP, damaged, refuseLeftOut } from "./xml-reader.js";

/** The characters of a string that are kept: pivotkit-core cuts it to far fewer. */
const MAX_TEXT = 1024 * 1024;
/**
 * @param {string} file
 * @param {string} part
 * @param {object} options
 * @param {{ of: (index: number) => number, highest: () => number }} options.named  how often the cells name each string
 * @param {() => void} options.count  counts an item against the limit it shares with the formats
 * @param {number} options.maxRepeated  limits.repeatedText: in the file a text stands once, however many
 *   cells name it, but a table that is copied to a worker or written to a file holds it once per cell
 * @param {(index: number, text: string) => number} options.keep  returns the characters each cell adds
 * @param {(cells: number) => void} options.textLeftOut  told of a string without a part of its text, by how many cells name it
 * @param {(index: number, max: number) => string[]} [options.cellsOf]  the first cells that name a string
 */
export function createSharedStrings(file, part, { named, count, maxRepeated, keep, textLeftOut, cellsOf = () => [] }) {
    const highest = named.highest();
    let index = -1;
    let inItem = false;
    let size = 0;
    let repeated = 0;
    let lacksText = false;
    /** whether the item has a text outside its `t` */
    let hasStray = false;
    const stray = (raw) => {
        hasStray ||= raw.trim() !== "";
    };
    /** @type {string[]} */
    let pieces = [];
    const leftOut = (name) => {
        if (name === "t") lacksText = true;
    };
    const t = {
        text(raw, decode) {
            const room = MAX_TEXT - size;
            size += raw.length;
            if (room > 0) pieces.push(decode(raw.slice(0, room)));
        }
    };
    const si = {
        open() {
            if (index === highest) return STOP;
            index++;
            count();
            if (named.of(index) === 0) return SKIP;
            inItem = true;
            pieces = [];
            size = 0;
            lacksText = false;
            hasStray = false;
        },
        close() {
            inItem = false;
            if (lacksText) textLeftOut(named.of(index));
            const text = pieces.length === 1 ? pieces[0] : pieces.join("");
            if (hasStray && text.trim() === "") throw damaged(file, part, `the shared string ${index} with a text outside the elements for one`);
            repeated += keep(index, ownText(decodeEscapes(text))) * (named.of(index) - 1);
            if (repeated > maxRepeated) throw limitError("repeatedText", repeated, maxRepeated, file, "characters in repeated texts");
        },
        text: stray,
        leftOut,
        holds: { t, r: { text: stray, leftOut, holds: { t } } }
    };
    return {
        root: { sst: { open: () => (highest < 0 ? STOP : undefined), close: () => STOP, leftOut: refuseLeftOut((what) => damaged(file, part, what), ["si"]), holds: { si } } },
        fixed: ["si", "r", "t"],
        place: () => (inItem ? { key: index, count: named.of(index), cells: ((i) => (max) => cellsOf(i, max))(index) } : null)
    };
}
