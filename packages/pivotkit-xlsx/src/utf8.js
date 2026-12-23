/*
 * The bytes of an XML part as text. A workbook's parts are UTF-8: anything else is refused, never
 * replaced, so no name or value is changed without a word.
 *
 * Not part of the public API.
 */

import { fileError } from "pivotkit-core/import";

/** Thrown at the first byte that is no UTF-8; part.js reads the part again to say where such bytes are. */
export class InvalidUtf8 extends Error {}

/** What stands for an invalid byte in the text of a lenient decoder. */
export const INVALID = "\ufffd";

const isUtf16 = (bytes) => (bytes[0] === 0xfe && bytes[1] === 0xff) || (bytes[0] === 0xff && bytes[1] === 0xfe);

/**
 * U+FFFD that the part itself holds, as question marks: with it gone, each INVALID in the text is an
 * invalid byte. It holds back the start of one at the end of a piece.
 */
function createReplacementMask() {
    let held = new Uint8Array(0);
    return (bytes, last) => {
        const all = new Uint8Array(held.length + bytes.length);
        all.set(held);
        all.set(bytes, held.length);
        for (let i = all.indexOf(0xef); i !== -1; i = all.indexOf(0xef, i + 1)) {
            if (all[i + 1] === 0xbf && all[i + 2] === 0xbd) all.fill(0x3f, i, i + 3);
        }
        const n = all.length;
        const keep = last ? 0 : all[n - 1] === 0xef ? 1 : all[n - 2] === 0xef && all[n - 1] === 0xbf ? 2 : 0;
        held = all.slice(n - keep);
        return all.subarray(0, n - keep);
    };
}

/**
 * A decoder fed piece by piece.
 * @param {string} file
 * @param {string} part
 * @param {boolean} lenient  true: an invalid byte becomes INVALID instead of an InvalidUtf8 error
 * @returns {(bytes: Uint8Array, last?: boolean) => string}
 */
export function createDecoder(file, part, lenient) {
    const decoder = new TextDecoder("utf-8", { fatal: !lenient });
    const mask = lenient ? createReplacementMask() : null;
    let first = true;
    return (bytes, last = false) => {
        // UTF-16 without a byte order mark is valid UTF-8 with a zero byte beside each letter
        if ((first && isUtf16(bytes)) || bytes.includes(0)) {
            throw fileError("XML_DECLARATION", file, `the part "${part}" is not UTF-8 XML, which a workbook always is; it is refused.`, { part });
        }
        first = false;
        try {
            return decoder.decode(mask ? mask(bytes, last) : bytes, { stream: !last });
        } catch {
            throw new InvalidUtf8();
        }
    };
}
