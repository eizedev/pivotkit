/*
 * The Content-Security-Policy of the documentation site (docs.js): the site's own origin only, and
 * the inline code its pages and scripts carry by their hashes (style-hash.js), never by
 * 'unsafe-inline'. Read from the site's files at the start: the theme writes a few inline scripts into
 * every page, style attributes such as a table cell's alignment, and its search writes a stylesheet
 * into a shadow root from a text in its script. A theme update that adds inline code elsewhere fails
 * closed, in the browser; docker/docs-check.mjs opens the pages in CI and fails on a report.
 */

import { hashOf } from "./style-hash.js";

/** A script written into a page, without `src` or `type`: the theme's own, such as its colour scheme. */
const INLINE_SCRIPT = /<script>([\s\S]*?)<\/script\s*>/gi;

/** A style attribute of a page's element, such as a table cell's alignment. */
const STYLE_ATTRIBUTE = /\sstyle="([^"]*)"/gi;

/**
 * The texts in quotes in a script that are long enough to be a stylesheet, without escapes or a
 * template's ${. Every quote is tried as an opening one: a minified script puts quotes of one kind
 * inside texts of another, so reading the quotes in pairs from the start would miss texts.
 * @param {string} script
 */
function* quotedTexts(script) {
    for (const { 0: quote, index: start } of script.matchAll(/['"`]/g)) {
        const end = script.indexOf(quote, start + 1);
        const text = end === -1 ? "" : script.slice(start + 1, end);
        if (text.length >= 64 && !/[\\\n]/.test(text) && !(quote === "`" && text.includes("${"))) {
            yield text;
        }
    }
}

/**
 * Whether a text is a stylesheet: it starts with a selector or an at-rule, ends with a rule's
 * brace, its braces pair up (at-rules nest), and it declares something.
 * @param {string} text
 */
function isStylesheet(text) {
    if (!/^[.#@:*[a-z]/i.test(text) || !text.endsWith("}") || !/\{[^{}]*:[^{}]*\}/.test(text)) {
        return false;
    }
    let depth = 0;
    for (const c of text) {
        depth += c === "{" ? 1 : c === "}" ? -1 : 0;
        if (depth < 0) {
            return false;
        }
    }
    return depth === 0;
}

/**
 * The policy of the site: its own origin only, the inline scripts and style attributes of `pages`
 * and the stylesheets `scripts` write by their hashes. The theme draws its icons from data: images
 * in its stylesheets; the search runs in a worker of the site and reads search.json.
 * @param {string[]} pages  the text of every page
 * @param {string[]} [scripts]  the text of every script of the site
 */
export function policyOf(pages, scripts = []) {
    const inline = new Set();
    const styles = new Set();
    for (const script of scripts) {
        for (const text of quotedTexts(script)) {
            if (isStylesheet(text)) {
                styles.add(hashOf(text));
            }
        }
    }
    for (const page of pages) {
        for (const [, script] of page.matchAll(INLINE_SCRIPT)) {
            inline.add(hashOf(script));
        }
        for (const [, style] of page.matchAll(STYLE_ATTRIBUTE)) {
            // the attribute as the browser reads it: an entity of the HTML is a character of the style
            styles.add(hashOf(style.replaceAll("&quot;", '"').replaceAll("&#39;", "'").replaceAll("&amp;", "&")));
        }
    }
    const sorted = (set) => [...set].sort().join(" ");
    return [
        "default-src 'none'",
        `script-src 'self' ${sorted(inline)}`.trimEnd(),
        `style-src 'self'${styles.size ? ` 'unsafe-hashes' ${sorted(styles)}` : ""}`,
        "img-src 'self' data:",
        "media-src 'self'",
        "font-src 'self'",
        "connect-src 'self'",
        "worker-src 'self'",
        "frame-src 'self'",
        "manifest-src 'self'",
        "base-uri 'self'",
        "form-action 'none'",
        "frame-ancestors 'none'"
    ].join("; ");
}
