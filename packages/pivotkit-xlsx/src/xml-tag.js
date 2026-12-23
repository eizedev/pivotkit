/*
 * A start tag: its name and attributes.
 *
 * Not part of the public API.
 */

import { decodeXml } from "./text.js";

/** The longest tag, in characters: Excel's are a few hundred. */
export const MAX_TAG = 256 * 1024;
/**
 * The longest name of an element and the longest prefix, in characters: Excel's have under 50. They are
 * looked up in Maps and objects, and V8 finds a text of more than 16,383 characters by its length alone:
 * it would compare each of thousands with all others.
 */
const MAX_NAME = 1_000;
/**
 * The longest value of an attribute that is read, in characters: many cells, sheets or elements may use one,
 * a relationship's target or a namespace. Excel's own limits are lower: 255 for a number format, 31 for a
 * sheet's name. It counts the decoded text, since a format may write each quote as `&quot;`.
 */
const MAX_VALUE = 1_000;

const GT = 0x3e;
const SLASH = 0x2f;
const EQUALS = 0x3d;
const isSpace = (c) => c === 0x20 || c === 0x0a || c === 0x0d || c === 0x09;

/**
 * Reads start tags one after the other. After `read` it holds the last one: `name`, `closed` (`<a/>`),
 * `attr` and `declared`.
 * @param {(what: string) => Error} refuse
 * @param {(prefix: string) => boolean} isOwn  whether a prefix stands for the part's own namespace
 */
export function createTagReader(refuse, isOwn) {
    /** @type {string[]} */
    const names = [];
    /** @type {string[]} */
    const values = [];
    let count = 0;
    /** whether an attribute has a prefix, and whether one declares a namespace */
    let prefixed = false;
    let declares = false;

    const skipSpace = (buf, i, limit) => {
        while (i < limit && isSpace(buf.charCodeAt(i))) i++;
        return i;
    };
    /** Reads the attribute at `i`: the index after it, or -1 when it goes on after `limit`. */
    const readAttribute = (buf, i, limit) => {
        const from = i;
        for (let c; i < limit && (c = buf.charCodeAt(i)) !== EQUALS && c !== GT && !isSpace(c); ) i++;
        const name = buf.slice(from, i);
        i = skipSpace(buf, i, limit);
        if (i >= limit) return -1;
        if (buf.charCodeAt(i) !== EQUALS) throw refuse("an attribute without a value");
        i = skipSpace(buf, i + 1, limit);
        if (i >= limit) return -1;
        const quote = buf[i];
        if (quote !== '"' && quote !== "'") throw refuse("an attribute without quotes");
        const end = buf.indexOf(quote, i + 1);
        if (end === -1 || end >= limit) return -1;
        const declared = name === "xmlns" || name.startsWith("xmlns:");
        if ((declared ? name.length : name.indexOf(":")) > MAX_NAME) throw refuse("a prefix of more than 1,000 characters");
        if (declared) declares = true;
        else if (name.includes(":")) prefixed = true;
        names[count] = name;
        values[count++] = buf.slice(i + 1, end);
        return end + 1;
    };

    /** The value of attribute `k`, decoded: the one place that hands values out. */
    const valueOf = (k) => {
        const value = decodeXml(values[k]);
        if (value.length > MAX_VALUE) throw refuse(`an attribute "${names[k]}" of more than 1,000 characters`);
        return value;
    };

    const tag = {
        name: "",
        closed: false,
        /**
         * Reads the start tag at `buf[lt]`.
         * @returns {number} the index after it, or -1 while the rest of it is not there yet
         */
        read(buf, lt) {
            const next = buf.indexOf("<", lt + 1);
            const limit = next === -1 ? buf.length : next;
            const end = readUpTo(buf, lt + 1, limit);
            if (end === -1 && next !== -1) throw refuse('a "<" in a tag');
            if (end === -1 ? buf.length - lt > MAX_TAG : end - lt > MAX_TAG) throw refuse("a tag of more than 256 KiB");
            return end;
        },
        /**
         * An attribute's value, decoded. `any`: with any prefix (`r:id`), else without one or with one
         * of the part's own namespace.
         * @returns {string | undefined}
         */
        attr(name, any = false) {
            for (let k = 0; k < count; k++) if (names[k] === name) return valueOf(k);
            for (let k = 0; k < count && prefixed; k++) {
                const colon = names[k].indexOf(":");
                const prefix = names[k].slice(0, Math.max(0, colon));
                if (prefix !== "" && prefix !== "xmlns" && names[k].slice(colon + 1) === name && (any || isOwn(prefix))) return valueOf(k);
            }
            return undefined;
        },
        /** Lets go of the last tag: its texts would keep the piece of the part they are from in memory. */
        forget() {
            names.length = values.length = count = 0;
        },
        /** The namespaces the tag declares by prefix, "" for the default; null for none. */
        declared() {
            if (!declares) return null;
            let found = null;
            for (let k = 0; k < count; k++) {
                if (names[k] === "xmlns" || names[k].startsWith("xmlns:")) (found ??= new Map()).set(names[k].slice(6), valueOf(k));
            }
            return found;
        }
    };
    const readUpTo = (buf, from, limit) => {
        let i = from;
        for (let c; i < limit && (c = buf.charCodeAt(i)) !== GT && c !== SLASH && !isSpace(c); ) i++;
        if (i >= limit) return -1;
        if (i === from) throw refuse("a tag without a name");
        if (i - from > MAX_NAME) throw refuse("an element with a name of more than 1,000 characters");
        tag.name = buf.slice(from, i);
        count = 0;
        prefixed = false;
        declares = false;
        for (;;) {
            i = skipSpace(buf, i, limit);
            if (i >= limit) return -1;
            const c = buf.charCodeAt(i);
            tag.closed = c === SLASH;
            if (c === GT) return i + 1;
            if (c === SLASH) {
                if (i + 1 >= limit) return -1;
                if (buf.charCodeAt(i + 1) !== GT) throw refuse("a broken tag");
                return i + 2;
            }
            i = readAttribute(buf, i, limit);
            if (i === -1) return -1;
        }
    };
    return tag;
}
