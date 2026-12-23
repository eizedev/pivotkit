/*
 * The print template: an HTML document with placeholders `{{name}}` from a fixed table (PLACEHOLDERS).
 * A template is trusted like code (the host's file or the CLI user's), so its own markup is not
 * filtered; what pivotkit fills in is not: every text is escaped, and the markup placeholders are built
 * by pivotkit from escaped parts. The check runs once, before anything is rendered: a small tokenizer
 * finds where each placeholder sits, and only two places are allowed:
 *
 * - text content (also inside <title> and <textarea>, whose text the browser never reads as markup;
 *   a markup placeholder only in plain text content);
 * - a quoted value of an attribute of ATTRIBUTES (text placeholders only), or the `content` of a
 *   <meta name="description">.
 *
 * Anything else is refused with PivotkitError INVALID_TEMPLATE, `details.reason` and the placeholder:
 * a placeholder in a comment or a doctype, right after "<" or "</" (where a tag's name starts), in <title>
 * and <textarea> also after the start of an end tag ("</ti"), in raw text (<script>, <style>, ...;
 * an element ends at its end tag as HTML reads it: "</script" then HTML whitespace, "/" or ">"), anywhere
 * after a <script> that holds "<!--" or after <plaintext>, after markup whose end depends on whether a
 * browser reads it as SVG or as HTML (see `inForeign` below), in an attribute's name,
 * an unquoted value or any other attribute (href, src, style, on..., srcdoc, ...), an unknown name
 * (with a "did you mean"), a "{{" without "}}", a NUL character, or a template over TEMPLATE_LIMIT
 * characters (LIMIT_EXCEEDED).
 *
 *   import { parseTemplate, fillTemplate } from "pivotkit-report/template";
 */

import { PivotkitError, closest } from "pivotkit-core";
import { BIDI_CONTROLS } from "./texts.js";

/** Characters a template may have. */
export const TEMPLATE_LIMIT = 262_144;

/**
 * The placeholders: text (escaped) and markup (built by pivotkit from escaped parts).
 * @type {Readonly<Record<string, "text" | "markup">>}
 */
export const PLACEHOLDERS = Object.freeze({
    title: "text",
    description: "text",
    source: "text",
    generated: "text",
    dataAsOf: "text",
    rows: "text",
    filters: "text",
    summary: "text",
    lang: "text",
    dir: "text",
    style: "markup",
    chart: "markup",
    table: "markup",
    details: "markup"
});

/** Attributes whose quoted value may hold a text placeholder. */
export const ATTRIBUTES = Object.freeze(["lang", "dir", "title", "alt", "class", "aria-label", "aria-description"]);

/** Elements whose content the browser does not read as markup: no placeholder inside. */
const RAW_TEXT = new Set(["script", "style", "xmp", "iframe", "noembed", "noframes", "noscript", "plaintext"]);
/** Elements whose content is text, entities read: an escaped text placeholder is safe there. */
const RCDATA = new Set(["title", "textarea"]);

/** Where a comment ends, after its "<!--": also right there as "<!-->" and "<!--->", and at "--!>". */
const COMMENT_END = /^-?>|--!?>/;
/** Elements that change how a browser reads what is in them. */
const CONTEXTS = new Set(["template", "svg", "math"]);
/** Elements inside <svg> or <math> whose content is HTML again. */
const HTML_INSIDE = new Set(["foreignobject", "desc", "title", "mi", "mo", "mn", "ms", "mtext", "annotation-xml"]);
/** A CDATA section, as drawing programs write it around an SVG's styles. */
const CDATA = /<!\[CDATA\[[\s\S]*?\]\]>/g;
/** Text that markup starts in: a tag, a comment or a declaration. */
const MARKUP = /<[a-zA-Z/!?]/;

/**
 * HTML's whitespace (tab, line feed, form feed, carriage return, space): where a tag's name, an
 * attribute and an end tag stop. Not JavaScript's `\s`, which also matches a no-break space and other
 * characters a browser reads as part of a name: "</script\u00A0>" ends no script.
 */
const WS = "\\t\\n\\f\\r ";
const TAG_NAME = new RegExp(`^<(/?)([a-zA-Z][^${WS}/>]*)`);
const WS_OR_SLASH = new RegExp(`[${WS}/]`);
const ATTRIBUTE_NAME = new RegExp(`^[^${WS}/>=]+`);
const SPACES = new RegExp(`^[${WS}]*`);
const UNQUOTED_VALUE = new RegExp(`^[^${WS}>]*`);

/**
 * @typedef {{ name: string, kind: "text" | "markup" }} Slot
 * @typedef {{ parts: Array<string | Slot>, names: string[] }} Template  the template's text cut at its placeholders
 */

/** Escapes text for HTML text content and quoted attribute values; bidi controls are left out. */
export function escapeHtml(text) {
    return String(text)
        .replace(BIDI_CONTROLS, "")
        .replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

/**
 * @param {string} reason
 * @param {string} message
 * @param {Record<string, unknown>} [details]
 */
function refuse(reason, message, details = {}) {
    return new PivotkitError("INVALID_TEMPLATE", `template: ${message}`, { reason, ...details });
}

/** The line of a position, for messages. */
const lineOf = (source, at) => source.slice(0, at).split("\n").length;

/**
 * Refuses a placeholder at `at` where its text would start a tag or go on with the name of an end tag:
 * "<" + "img src=x onerror=...", and in <title> and <textarea>, whose text ends at their end tag, also
 * "</ti" + "tle ".
 * @param {string} source
 * @param {number} at
 */
function noTagStart(source, at) {
    if (/<(?:\/[a-zA-Z]*)?$/.test(source.slice(Math.max(0, at - 12), at))) {
        throw refuse("tagName", `a placeholder is not allowed where a tag's name starts (line ${lineOf(source, at)})`, { line: lineOf(source, at) });
    }
}

/** The name of the placeholder at `at` ("{{") and its end; refused without "}}" or with a name PLACEHOLDERS lacks. */
function placeholderAt(source, at) {
    const end = source.indexOf("}}", at + 2);
    const next = source.indexOf("{{", at + 2);
    if (end === -1 || (next !== -1 && next < end)) {
        throw refuse("unclosed", `"{{" without "}}" (line ${lineOf(source, at)})`, { line: lineOf(source, at) });
    }
    const name = source.slice(at + 2, end).trim();
    if (!Object.hasOwn(PLACEHOLDERS, name)) {
        const near = /^[\w-]{1,64}$/.test(name) ? closest(name, Object.keys(PLACEHOLDERS)) : null;
        throw refuse("unknownPlaceholder", `unknown placeholder {{${name.slice(0, 64)}}} (line ${lineOf(source, at)})${near ? `; did you mean {{${near}}}?` : ""}`, { placeholder: name.slice(0, 64), line: lineOf(source, at), ...(near ? { suggestion: near } : {}) });
    }
    return { name, end: end + 2 };
}

/**
 * The comment, doctype or declaration at `at`, which a browser skips: its end and how a placeholder in
 * it is refused; null for anything else. "</" and no letter is a comment up to ">", as "<!" and "<?" are
 * ("</{{" is the placeholder's to refuse). `unclear`: a CDATA section that ends elsewhere in HTML.
 * @param {string} source
 * @param {number} at
 */
function skippedAt(source, at) {
    const after = (/** @type {number} */ close, /** @type {number} */ length) => (close === -1 ? source.length : close + length);
    if (source.startsWith("<!--", at)) {
        const close = COMMENT_END.exec(source.slice(at + 4));
        return { end: close ? at + 4 + close.index + close[0].length : source.length, reason: "comment", what: "in a comment", unclear: false };
    }
    if (!/^<(?:[!?]|\/(?!\{\{)[^a-zA-Z])/.test(source.slice(at, at + 4))) {
        return null;
    }
    const end = after(source.indexOf(">", at), 1);
    return { end, reason: "markup", what: "in a doctype or declaration", unclear: source.startsWith("<![CDATA[", at) && after(source.indexOf("]]>", at), 3) !== end };
}

/** Where the content of a RAW_TEXT or RCDATA element ends that starts at `from`: at its end tag. */
function contentEnd(source, from, name) {
    const found = new RegExp(`</${name}[${WS}/>]`, "i").exec(source.slice(from));
    // <plaintext> has no end: the rest of the document is its text
    return found && name !== "plaintext" ? from + found.index : source.length;
}

/**
 * Checks a template and cuts it at its placeholders. Throws INVALID_TEMPLATE (see above).
 * @param {string} source
 * @returns {Template}
 */
export function parseTemplate(source) {
    if (typeof source !== "string") {
        throw new PivotkitError("INVALID_ARGUMENT", "parseTemplate(source): source must be a string");
    }
    if (source.length > TEMPLATE_LIMIT) {
        throw new PivotkitError("LIMIT_EXCEEDED", `the template has ${source.length.toLocaleString("en-US")} characters, more than the limit of ${TEMPLATE_LIMIT.toLocaleString("en-US")}`, { limit: "template", value: source.length, max: TEMPLATE_LIMIT });
    }
    if (source.includes("\u0000")) {
        throw refuse("nul", "the template holds a NUL character");
    }
    /** @type {Array<string | Slot>} */
    const parts = [];
    const names = new Set();
    /**
     * The elements open here that change how a browser reads what is in them: <template> (a script's to
     * use, so no placeholder goes in), <svg>, <math> and what holds HTML in those.
     * @type {string[]}
     */
    const open = [];
    let text = "";
    let i = 0;
    const n = source.length;
    /** A placeholder may not be in `what`: refused when "{{" is in source[from, to). */
    const noSlot = (from, to, reason, what) => {
        const at = source.indexOf("{{", from);
        if (at !== -1 && at < to) {
            const name = /^\{\{\s*([^}\s]*)/.exec(source.slice(at, at + 64))?.[1] ?? "";
            throw refuse(reason, `a placeholder ${name ? `{{${name}}} ` : ""}is not allowed ${what} (line ${lineOf(source, at)})`, { placeholder: name, line: lineOf(source, at) });
        }
    };
    /** Reads the placeholder at i ("{{"), checks its name and kind, returns its end. */
    const slotAt = (at, allowMarkup, where) => {
        const { name, end } = placeholderAt(source, at);
        if (open.includes("template")) {
            throw refuse("rawText", `a placeholder {{${name}}} is not allowed inside <template> (line ${lineOf(source, at)})`, { placeholder: name, line: lineOf(source, at) });
        }
        const kind = PLACEHOLDERS[name];
        if (kind === "markup" && !allowMarkup) {
            throw refuse("markupInText", `{{${name}}} is markup and is allowed in the document's text only, not ${where} (line ${lineOf(source, at)})`, { placeholder: name, line: lineOf(source, at) });
        }
        return { slot: { name, kind }, end };
    };
    const flush = () => {
        if (text) {
            parts.push(text);
            text = "";
        }
    };
    const pushSlot = (slot) => {
        flush();
        parts.push(slot);
        names.add(slot.name);
    };
    // In <svg> and <math> a browser reads <style>, <script> or <title> as
    // any element, its content as markup, and "<![CDATA[" up to "]]>". Where that differs from HTML's
    // reading, no placeholder may follow: which reading holds is not modelled.
    const inForeign = () => open.includes("svg") || open.includes("math");
    const unclear = (from) => noSlot(from, n, "foreign", "after markup that a browser reads differently in <svg> or <math>");
    /** Copies source[from, to), text with placeholders for text; `inElement`: the content of an RCDATA element. */
    const copyText = (from, to, where, inElement = false) => {
        for (let j = from; j < to; ) {
            if (source.startsWith("{{", j)) {
                if (inElement) {
                    noTagStart(source, j);
                }
                const { slot, end } = slotAt(j, false, where);
                pushSlot(slot);
                j = end;
            } else {
                text += source[j++];
            }
        }
    };
    while (i < n) {
        if (source.startsWith("{{", i)) {
            noTagStart(source, i);
            const { slot, end } = slotAt(i, true, "here");
            pushSlot(slot);
            i = end;
            continue;
        }
        if (source[i] !== "<") {
            text += source[i++];
            continue;
        }
        const skipped = skippedAt(source, i);
        if (skipped) {
            noSlot(i, skipped.end, skipped.reason, skipped.what);
            if (skipped.unclear) {
                unclear(i);
            }
            text += source.slice(i, skipped.end);
            i = skipped.end;
            continue;
        }
        const tag = TAG_NAME.exec(source.slice(i, i + 256));
        if (!tag) {
            // a "<" that starts no tag is text
            text += source[i++];
            continue;
        }
        const closing = tag[1] === "/";
        const name = tag[2].toLowerCase();
        // the tag is built on its own: its quoted values are marked until every attribute is known
        flush();
        noSlot(i, i + tag[0].length, "tagName", "in a tag's name");
        text += tag[0];
        i += tag[0].length;
        // the attributes, up to the tag's end
        /** @type {Array<{ name: string, value: string | null }>} */
        const attrs = [];
        /** @type {Array<{ attr: string, start: number, end: number, quote: string }>} */
        const valueRanges = [];
        while (i < n && source[i] !== ">") {
            if (WS_OR_SLASH.test(source[i])) {
                text += source[i++];
                continue;
            }
            const attr = ATTRIBUTE_NAME.exec(source.slice(i, i + 1024))?.[0] ?? source[i];
            noSlot(i, i + attr.length, "attributeName", "in an attribute's name");
            text += attr;
            i += attr.length;
            let ws = SPACES.exec(source.slice(i))?.[0] ?? "";
            if (source[i + ws.length] !== "=") {
                attrs.push({ name: attr.toLowerCase(), value: null });
                continue;
            }
            text += ws + "=";
            i += ws.length + 1;
            ws = SPACES.exec(source.slice(i))?.[0] ?? "";
            text += ws;
            i += ws.length;
            const quote = source[i];
            if (quote === '"' || quote === "'") {
                const close = source.indexOf(quote, i + 1);
                const end = close === -1 ? n : close;
                valueRanges.push({ attr: attr.toLowerCase(), start: i + 1, end, quote });
                attrs.push({ name: attr.toLowerCase(), value: source.slice(i + 1, end) });
                // the value is copied below, with its placeholders, once the tag is known
                i = Math.min(n, end + 1);
                text += "\u0000" + (valueRanges.length - 1) + "\u0000";
                continue;
            }
            const value = UNQUOTED_VALUE.exec(source.slice(i))?.[0] ?? "";
            noSlot(i, i + value.length, "unquoted", `in an unquoted attribute value (${attr})`);
            attrs.push({ name: attr.toLowerCase(), value });
            text += value;
            i += value.length;
        }
        // the quoted values, now that every attribute of the tag is known
        // a <meta> with http-equiv (a refresh, a cookie) reads its content as an instruction, not text
        const metaDescription =
            name === "meta" && attrs.some((a) => a.name === "name" && (a.value ?? "").trim().toLowerCase() === "description") && !attrs.some((a) => a.name === "http-equiv");
        const pending = text;
        text = "";
        // eslint-disable-next-line no-control-regex
        const marker = /\u0000(\d+)\u0000/g;
        let last = 0;
        let m;
        while ((m = marker.exec(pending))) {
            text += pending.slice(last, m.index);
            last = m.index + m[0].length;
            const range = valueRanges[Number(m[1])];
            const allowed = ATTRIBUTES.includes(range.attr) || (metaDescription && range.attr === "content");
            if (!allowed) {
                noSlot(range.start, range.end, "attribute", `in the attribute "${range.attr}" (only ${ATTRIBUTES.join(", ")} and the content of <meta name="description"> without http-equiv)`);
            }
            text += range.quote;
            copyText(range.start, range.end, "in an attribute");
            text += range.quote;
        }
        text += pending.slice(last);
        if (i < n) {
            text += ">";
            i++;
        }
        if (closing && open.at(-1) === name) {
            open.pop();
        } else if (!closing && (CONTEXTS.has(name) || (HTML_INSIDE.has(name) && inForeign()))) {
            open.push(name);
        }
        if (!closing && (RAW_TEXT.has(name) || RCDATA.has(name))) {
            const end = contentEnd(source, i, name);
            if (name === "script" && source.slice(i, end).includes("<!--")) {
                // "<!--" in a script starts the "escaped" states, in which a "<script" inside it moves
                // the script's end past the next "</script>": not modelled here, so nothing after it
                noSlot(i, n, "scriptComment", 'after a <script> that holds "<!--"');
            }
            if (inForeign() && MARKUP.test(source.slice(i, end).replace(CDATA, ""))) {
                unclear(i);
            }
            if (RAW_TEXT.has(name)) {
                noSlot(i, end, "rawText", `inside <${name}>`);
                text += source.slice(i, end);
            } else {
                copyText(i, end, `inside <${name}>`, true);
            }
            i = end;
        }
    }
    flush();
    return { parts, names: [...names] };
}

/**
 * The template with its placeholders filled: text values escaped, markup values as given (built by
 * pivotkit). A placeholder without a value is empty.
 * @param {Template} template  from parseTemplate()
 * @param {Partial<Record<string, string>>} values
 * @returns {string}
 */
export function fillTemplate(template, values) {
    return template.parts
        .map((part) => {
            if (typeof part === "string") {
                return part;
            }
            const value = Object.hasOwn(values, part.name) ? values[part.name] ?? "" : "";
            return part.kind === "text" ? escapeHtml(value) : value;
        })
        .join("");
}
