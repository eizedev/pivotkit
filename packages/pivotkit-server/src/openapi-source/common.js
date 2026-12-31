// Bounds, errors and the shared rules for reading a document's properties and text.
import { CodedError } from "pivotkit-core/internal";
import { FIELD_DESCRIPTION_MAX } from "../options/base.js";
import { docsLink } from "../options/branding.js";

/**
 * The bounds on a document: 5 MiB, 10 s for a URL, nesting of the JSON text, a chain of references,
 * allOf within allOf, the nodes the whole run may visit, the fields taken from a row, the length of a source's title.
 */
export const OPENAPI_LIMITS = Object.freeze({ bytes: 5_242_880, timeMs: 10_000, nesting: 128, refChain: 32, allOfDepth: 8, nodes: 100_000, paths: 200_000, fields: 500, merged: 1000, title: 200, path: 2000 });

/**
 * A document or an operation that gives no source; the command exits 2 with the message.
 * @extends {CodedError<undefined, undefined>}
 */
export class OpenApiError extends CodedError {
    /** @param {string} message */
    constructor(message) {
        // no code: the runner's command prints the message
        super(undefined, message);
        this.name = "OpenApiError";
    }
}

/** @returns {value is Record<string, any>} */
export function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** An own property of an object, or undefined. */
export const own = (object, key) => (isObject(object) && Object.hasOwn(object, key) ? object[key] : undefined);

/** An own property that is an object, or undefined. */
export const ownObject = (object, key) => {
    const value = own(object, key);
    return isObject(value) ? value : undefined;
};

/** Names that are no plain key of an object in JavaScript; a document's name like these is skipped. */
export const UNSAFE_NAMES = new Set(["__proto__", "constructor", "prototype"]);

/** A terminal's escape sequence (CSI or OSC), which a text from the document loses whole. */
// eslint-disable-next-line no-control-regex
const ESCAPES = /\u001b(?:\[[0-9;?]*[ -/]*[@-~]|\][^\u0007\u001b]*(?:\u0007|\u001b\\)?)/g;

/** Characters a text from the document loses: control characters (C0, C1) and line or paragraph separators (as a space). */
const BREAKS = /[\p{Cc}\p{Zl}\p{Zp}]+/gu;

/**
 * The invisible characters: the format characters (bidi controls, zero-width spaces, Unicode tags) and what
 * Unicode says is drawn as nothing (variation selectors, fillers). Not the joiners ZWNJ and ZWJ (JOINERS),
 * nor a text or emoji selector in an emoji or a keycap. The exceptions stand behind the character, so they
 * are looked at only where one is.
 */
const INVISIBLE = /[\p{Cf}\p{Default_Ignorable_Code_Point}](?<![\u200c\u200d]|\p{Extended_Pictographic}[\ufe0e\ufe0f]|\ufe0f(?=\u20e3))/gu;
const JOINERS = /[\u200c\u200d]+/g;
// not [\ufe0f\p{Emoji_Modifier}]?: Node.js then finds no emoji with a skin tone
const EMOJI_BEFORE = /\p{Extended_Pictographic}(?:\ufe0f|\p{Emoji_Modifier})?$/u;
const EMOJI_AFTER = /^\p{Extended_Pictographic}/u;
/** A letter or mark of a script a joiner can have a meaning in: any but Latin, Greek and Cyrillic. */
const JOINED = String.raw`(?![\p{scx=Latin}\p{scx=Greek}\p{scx=Cyrillic}\p{scx=Common}\p{scx=Inherited}])[\p{L}\p{M}]`;
const JOINED_BEFORE = new RegExp(`${JOINED}$`, "u");
const JOINED_AFTER = new RegExp(`^${JOINED}`, "u");

/**
 * `text` without its invisible characters. Then, with nothing hidden left beside them, each run of joiners:
 * a single one stays between two parts of an emoji (ZWJ) or beside a letter of JOINED.
 * @param {string} text
 */
const withoutInvisible = (text) =>
    text.replace(INVISIBLE, "").replace(JOINERS, (run, /** @type {number} */ at, /** @type {string} */ all) => {
        if (run.length > 1) return "";
        const [before, after] = [all.slice(Math.max(0, at - 4), at), all.slice(at + 1, at + 3)];
        return JOINED_BEFORE.test(before) || JOINED_AFTER.test(after) || (run === "\u200d" && EMOJI_BEFORE.test(before) && EMOJI_AFTER.test(after)) ? run : "";
    });

/**
 * A text of the document as it may be shown: no terminal escape sequences, control characters and
 * separators as one space, no bidi controls or other invisible characters, trimmed, at most `max` characters.
 * Cleaning it again changes nothing: the cut can part an emoji, so its end is cleaned once more.
 * @param {unknown} text
 * @param {number} [max]
 */
export const cleanText = (text, max = FIELD_DESCRIPTION_MAX) =>
    withoutInvisible(
        withoutInvisible(String(text).replace(ESCAPES, "").replace(BREAKS, " "))
            .replace(/ {2,}/g, " ")
            .trim()
            .slice(0, max)
    ).trim();

/** A name of the document in a message: cleaned, short, quoted. */
export const shown = (text) => JSON.stringify(cleanText(text, 80));

/** Whether a document's name may be a key of the block. */
export const plainName = (name) => typeof name === "string" && name.length > 0 && name.length <= 200 && !UNSAFE_NAMES.has(name) && cleanText(name, 200) === name;

/**
 * A section of the sources page under the documentation's base (branding.docsUrl, read with
 * --config), or null without documentation.
 * @param {string | null} docs  branding.js docsOf's
 * @param {string} anchor
 */
export const sourcesDocs = (docs, anchor) => docsLink(docs, `reference/sources/#${anchor}`);

/** A note's pointer to a section of the sources page: " (address)", or nothing without documentation. */
export const docsRef = (docs, anchor) => (docs === null ? "" : ` (${sourcesDocs(docs, anchor)})`);
