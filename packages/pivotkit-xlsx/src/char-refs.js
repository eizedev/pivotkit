/*
 * Character references to a character XML does not allow (`&#11;`, `&#x1F;`, `&#0;`). Some programs
 * write them for control characters in a text, and read-excel-file refuses the whole sheet for one.
 *
 * Not part of the public API.
 */

import { ascii } from "./xml-bytes.js";

const AMP = 0x26;
const SEMICOLON = 0x3b;
/** The longest reference looked at, `&#x10FFFF;`: a longer one goes on as it is. */
const MAX_REF = 10;
const REF = /^&#(?:x([0-9a-fA-F]+)|([0-9]+));$/;

/** What stands for a reference XML does not allow, or null for any other text. */
function substitute(ref) {
    const [, hex, decimal] = REF.exec(ref) ?? [];
    if (hex === undefined && decimal === undefined) return null;
    const code = hex === undefined ? Number(decimal) : parseInt(hex, 16);
    if (code === 9 || code === 10 || code === 13 || (code >= 0x20 && code < 0xd800) || (code > 0xdfff && code < 0xfffe) || (code > 0xffff && code <= 0x10ffff)) return null;
    // no zero byte: xml.js takes one for another encoding
    return Uint8Array.of(code > 0 && code < 0x20 ? code : 1);
}

/**
 * Passes an XML part on to `out` with every reference to a character XML does not allow written as
 * a control character, which the parser reads and `cleanText` takes out of the value. It comes before
 * the checks of tags and rows, so those see the bytes the parser sees. The part never gets longer. A
 * CDATA section, where such text is no reference, is not told apart.
 * @param {{ write: (bytes: Uint8Array) => void }} out
 */
export function createCharRefs(out) {
    let held = ""; // a reference that goes on in the next piece
    return {
        /** @param {Uint8Array} bytes */
        write(bytes) {
            let start = 0; // the range not yet passed on
            let i = held ? 0 : bytes.indexOf(AMP);
            while (i !== -1) {
                const from = i;
                const before = held;
                while (i < bytes.length && held.length < MAX_REF && bytes[i] !== SEMICOLON && !(held && bytes[i] === AMP)) held += String.fromCharCode(bytes[i++]);
                if (i === bytes.length && held.length < MAX_REF) {
                    if (start < from) out.write(bytes.subarray(start, from));
                    return;
                }
                const other = bytes[i] === SEMICOLON ? substitute(`${held};`) : null;
                if (other) {
                    if (start < from) out.write(bytes.subarray(start, from));
                    out.write(other);
                    start = ++i;
                } else if (before) {
                    out.write(ascii(before));
                }
                held = "";
                i = bytes.indexOf(AMP, i);
            }
            if (start < bytes.length) out.write(bytes.subarray(start));
        },
        end() {
            if (held) out.write(ascii(held));
            held = "";
        }
    };
}

/** A whole XML part with its references as createCharRefs writes them. */
export function replaceCharRefs(bytes) {
    const out = new Uint8Array(bytes.length);
    let length = 0;
    const refs = createCharRefs({
        write(piece) {
            out.set(piece, length);
            length += piece.length;
        }
    });
    refs.write(bytes);
    refs.end();
    return out.subarray(0, length);
}
