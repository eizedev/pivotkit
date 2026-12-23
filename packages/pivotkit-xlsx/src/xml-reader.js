/*
 * The reader of a workbook's XML parts: the only code that reads their bytes, so what is checked is
 * what is read. It takes a part piece by piece and walks it along a grammar, a tree of the elements a
 * part may hold; any other element is left out with all it holds. Its time grows with the part's length.
 *
 * Not part of the public API.
 */

import { fileError } from "pivotkit-core/import";
import { createNamespaces } from "./namespaces.js";
import { decodeXml } from "./text.js";
import { INVALID, createDecoder } from "./utf8.js";
import { MAX_TAG, createTagReader } from "./xml-tag.js";

/**
 * An element of a grammar.
 * @typedef {object} Element
 * @property {(attr: (name: string, any?: boolean) => string | undefined) => (symbol | void)} [open]  may return SKIP or STOP
 * @property {(raw: string, decode: (raw: string) => string) => void} [text]  a piece of its text as written, and what decodes it
 * @property {() => (symbol | void)} [close]  may return STOP
 * @property {(name: string | null) => void} [leftOut]  told of each element inside one of another namespace that
 *   is left out here (mc:AlternateContent, for some versions of Excel): its name without prefix, or null
 * @property {Record<string, Element>} [holds]  the elements it may hold, by name without prefix; one with a
 *   text and without this holds none, and any in it is refused
 *
 * @typedef {object} Grammar
 * @property {Record<string, Element>} root
 * @property {string[]} [fixed]  elements that are refused, not left out, where the grammar has no place for them
 */

/**
 * What an element does whose children are numbered by their order: one that only some versions of Excel
 * read would shift the numbers of those after it.
 * @param {(what: string) => Error} refuse
 * @param {string[]} names
 */
export const refuseLeftOut = (refuse, names) => (name) => {
    if (name !== null && names.includes(name)) throw refuse(`<${name}> for some versions of Excel only`);
};

/** What `open` returns to leave the element out with all it holds. */
export const SKIP = Symbol("skip");
/** What `open` and `close` return when nothing after it is needed. */
export const STOP = Symbol("stop");

const MAX_DEPTH = 256;
/** The longest CDATA section or processing instruction kept until its end comes, in characters. */
const MAX_SECTION = 1024 * 1024;
const LT = "<";
const CDATA = "<![CDATA[";
/** The longest text after "&" that can still become a reference. */
const REFERENCE = 12;

/** DAMAGED: the part `part` holds `what`. */
export const damaged = (file, part, what) => fileError("DAMAGED", file, `the part "${part}" holds ${what}; open the workbook in Excel and save it again.`, { part });

const asWritten = (raw) => raw;

/** Follows a grammar down and up again as elements open and close. */
function createWalk(grammar, refuse, namespaces) {
    const fixed = new Set(grammar.fixed);
    /** @type {Array<{ element: Element, outer: import("./namespaces.js").Scope }>} */
    const path = [{ element: { holds: grammar.root }, outer: namespaces.scope() }];
    let skipped = 0;
    /** whether the element that is left out is of another namespace */
    let foreign = false;
    const walk = {
        done: false,
        open(tag) {
            if (skipped > 0) {
                skipped++;
                const { leftOut } = path[path.length - 1].element;
                if (foreign && leftOut) leftOut(namespaces.enter(tag.name, null));
                return;
            }
            const outer = namespaces.scope();
            const name = namespaces.enter(tag.name, tag.declared());
            const { holds, text } = path[path.length - 1].element;
            if (text && !holds) throw refuse(`<${tag.name}> inside a text`);
            const element = name !== null && holds && Object.hasOwn(holds, name) ? holds[name] : undefined;
            if (!element && path.length === 1) throw refuse(`no <${Object.keys(grammar.root)[0]}>`);
            if (!element && name !== null && fixed.has(name)) throw refuse(`<${name}> where none belongs`);
            const answer = element ? element.open?.(tag.attr) : SKIP;
            if (element && answer !== SKIP) {
                path.push({ element, outer });
            } else {
                namespaces.restore(outer);
                skipped = 1;
                foreign = name === null;
            }
            if (answer === STOP) walk.done = true;
        },
        close() {
            if (skipped > 0) {
                skipped--;
                return;
            }
            const last = path.pop();
            if (!last) return;
            namespaces.restore(last.outer);
            if (last.element.close?.() === STOP) walk.done = true;
        },
        text(raw, decode) {
            if (skipped === 0) path[path.length - 1].element.text?.(raw, decode);
        }
    };
    return walk;
}

/**
 * @param {string} file
 * @param {string} part
 * @param {Grammar} grammar
 * @param {() => void} [onInvalid]  called for each tag or text with invalid UTF-8, while the grammar is
 *   where it stands; without it the first one throws InvalidUtf8
 */
export function createXmlReader(file, part, grammar, onInvalid) {
    const refuse = (what) => damaged(file, part, what);
    const decode = createDecoder(file, part, onInvalid !== undefined);
    const namespaces = createNamespaces();
    const tag = createTagReader(refuse, namespaces.isOwn);
    const walk = createWalk(grammar, refuse, namespaces);
    /** @type {string[]} the elements open now, as written */
    const open = [];
    let rest = "";
    let started = false;

    const invalidIn = (raw) => {
        if (onInvalid && raw.includes(INVALID)) onInvalid();
    };
    const text = (raw, decoder) => {
        if (raw === "") return;
        walk.text(raw, decoder);
        invalidIn(raw);
    };
    const startTag = (buf, lt) => {
        const end = tag.read(buf, lt);
        if (end === -1) return -1;
        started = true;
        walk.open(tag);
        if (onInvalid) invalidIn(buf.slice(lt, end));
        if (tag.closed) walk.close();
        else if (open.push(tag.name) > MAX_DEPTH) throw refuse("elements nested more than 256 deep");
        return end;
    };
    const endTag = (buf, lt) => {
        const gt = buf.indexOf(">", lt);
        if ((gt === -1 ? buf.length : gt) - lt > MAX_TAG) throw refuse("a tag of more than 256 KiB");
        if (gt === -1) return -1;
        const name = open.pop();
        const written = buf.slice(lt + 2, gt);
        if (name === undefined || (written !== name && written.trimEnd() !== name)) throw refuse("an end tag that does not match its start tag");
        walk.close();
        return gt + 1;
    };
    /** A comment, CDATA section or processing instruction. */
    const section = (buf, lt, last) => {
        if (buf.length - lt < CDATA.length && !last) return -1;
        const kind = [["<!--", "-->"], [CDATA, "]]>"], ["<?", "?>"]].find(([start]) => buf.startsWith(start, lt));
        if (!kind) {
            throw fileError("XML_DECLARATION", file, `the part "${part}" declares a document type or entities, which a workbook never needs; it is refused.`, { part });
        }
        const [start, stop] = kind;
        const end = buf.indexOf(stop, lt + start.length);
        if ((end === -1 ? buf.length : end) - lt > MAX_SECTION) throw refuse("a comment or section of more than 1 MiB");
        if (end === -1) return -1;
        if (start === CDATA) text(buf.slice(lt + CDATA.length, end), asWritten);
        return end + stop.length;
    };
    const markup = (buf, lt, last) => {
        const second = buf[lt + 1];
        if (second === undefined) return -1;
        if (second === "/") return endTag(buf, lt);
        return second === "!" || second === "?" ? section(buf, lt, last) : startTag(buf, lt);
    };
    /** Reads what `buf` holds in full and returns the rest. */
    const run = (buf, last) => {
        let i = 0;
        while (i < buf.length && !walk.done) {
            const lt = buf.indexOf(LT, i);
            if (lt === -1) {
                const amp = last ? -1 : buf.lastIndexOf("&");
                const stop = amp >= i && buf.length - amp < REFERENCE ? amp : buf.length;
                text(buf.slice(i, stop), decodeXml);
                return buf.slice(stop);
            }
            text(buf.slice(i, lt), decodeXml);
            i = markup(buf, lt, last);
            if (i === -1) {
                if (last) throw refuse("XML that ends inside a tag");
                return buf.slice(lt);
            }
        }
        return "";
    };
    return {
        /** @param {Uint8Array} bytes */
        push(bytes) {
            // decoded to the part's end, also when nothing after this is needed: it is all valid UTF-8, or refused
            const added = decode(bytes);
            if (walk.done) invalidIn(added);
            else rest = run(rest + added, false);
            tag.forget();
        },
        end() {
            const added = decode(new Uint8Array(0), true);
            if (walk.done) return invalidIn(added);
            run(rest + added, true);
            if (!walk.done && (open.length > 0 || !started)) throw refuse("XML that ends too early");
        }
    };
}
