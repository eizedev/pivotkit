/*
 * The design a print template sets for itself: the --pk-* tokens and the font its own <style>
 * elements give the report as a whole, computed as a browser computes them for `.pk-report`, so the
 * chart, an image drawn without a browser that no stylesheet of the page reaches, is drawn in the
 * template's colours. The template's CSS stays the one place of its design. Loaded by render() only
 * for a template of the host's (a page that renders with the default one never loads it).
 *
 * The page is modelled at the three elements whose values reach the whole report, each inheriting
 * from the one before: `:root`, `body` and `.pk-report`; once in light, for the chart on a light screen
 * and on paper, and once as a dark screen shows it, for the dark chart.
 *
 * - A rule counts when its selector list names one of them (`:root`, also as `html`, and `body` in
 *   any case), outside @media, @supports and every other at-rule but @layer (whose rules stand below
 *   all others, as do `html`'s below :root's), in a <style> without a `type` other than text/css and
 *   without a `media` other than "all". A selector list the browser would refuse is not detected.
 * - In dark, the rules of `@media screen` and `@media (prefers-color-scheme: dark)` count too, and
 *   those of the two selectors the report's own dark tokens have (DARK_ROOTS), which win over every
 *   plain `:root`. A root that pins dark is dark on a light screen too: the system's rules are left out.
 * - On each element the declarations apply in the document's order, `!important` ones after the
 *   others, with the report's own rules where {{style}} stands: its tokens on :root (the defaults and
 *   the host's `tokens`), its font on body. So a :root rule before {{style}} counts only for the
 *   custom properties the report does not set; a template without {{style}} has no report rules.
 * - var() takes the value its element computes (its own declarations, else inherited), else its
 *   fallback; a custom property in a cycle is invalid, its fallbacks ignored, as CSS defines it;
 *   `inherit`, `unset` and `revert` inherit, `initial` is no value. font-family (also from the `font`
 *   shorthand) resolves its var() the same way; light-dark() gives the theme's colour.
 *
 * The values come out resolved and checked (tokens.js cleanTokens); a value that does not resolve or
 * is not safe keeps the default.
 */

/**
 * What this module takes from tokens.js and pivotkit-core, passed in by render(): imported here, it
 * would become a chunk of its own in a bundle that splits this module off (pivotkit-element), loaded
 * with every report.
 * @typedef {{ base: Readonly<Record<string, string>>, dark: Readonly<Record<string, string>>, font: string, maxLength: number, clean: (tokens: Record<string, string>) => Record<string, string>, unsetInDark: (value: string) => Record<string, string>, PivotkitError: typeof import("pivotkit-core").PivotkitError }} TokenKit
 */

/** The elements whose values reach the whole report, each the parent of the next. */
const LEVELS = Object.freeze([":root", "body", ".pk-report"]);
/** The selectors of a level as written, matched in any case for :root and body. */
const levelOf = (/** @type {string} */ selector) => {
    const s = selector.trim().replace(/\s+/g, " ");
    return s === ".pk-report" ? 2 : s.toLowerCase() === "html" ? 0 : LEVELS.indexOf(s.toLowerCase());
};
/**
 * Where a rule stands in its element's order, before the document's order: a rule of an @layer below
 * every other, then `html` (the root, less specific than :root), then the rest, and above them the
 * selectors of a dark screen (DARK_ROOTS, more specific than :root).
 */
const LAYERED = 0;
const HTML = 1;
const PLAIN = 2;
const DARK = 3;

/** The selectors of the report's dark tokens (report-css.js darkScreen): any root but a light one, and one that pins dark. */
const DARK_ROOTS = Object.freeze([':root:not([data-pk-theme="light"])', ':root[data-pk-theme="dark"]']);
/** The @media queries of a screen, and of a dark one. */
const SCREEN = /^(?:screen|all)$/i;
const DARK_SCREEN = /^(?:(?:screen|all)\s+and\s*)?\(\s*prefers-color-scheme\s*:\s*dark\s*\)$/i;

/** A resolved value or a `font` shorthand longer than this is dropped (a chain of var()s could grow it without bound). */
const RESOLVED_LENGTH = 1000;
/** var()s that follow each other deeper than this are no value (and the work stays off the stack's limit). */
const MAX_DEPTH = 64;
/** Levels a template's @media and @layer rules may nest, far more than a design needs. */
const MAX_NESTING = 64;

/** Elements whose content is not markup: a "<style" in them is no style element. */
const SKIPPED = "script|template|textarea|title|xmp|noscript|noembed|noframes|iframe";
/**
 * A comment (`<!-->` and `<!--->` end at once), an element to skip, or a <style> element with its
 * attributes and its CSS. Every part that could miss its end stops at the text's end instead, so an
 * unclosed tag is read once, never searched again from each start (no quadratic time).
 */
const ELEMENT = new RegExp(`<!--(?:-?>|[\\s\\S]*?(?:-->|$))|<(${SKIPPED})\\b[^>]*(?:>|$)[\\s\\S]*?(?:</\\1\\s*>|$)|<style\\b([^>]*)(?:>|$)([\\s\\S]*?)(?:</style\\s*>|$)`, "gi");

/** The index after a string that starts at `i` (its quote), or the text's end. */
function endOfString(text, i) {
    const quote = text[i];
    for (let j = i + 1; j < text.length; j++) {
        if (text[j] === "\\") {
            j++;
        } else if (text[j] === quote || text[j] === "\n") {
            return j + 1;
        }
    }
    return text.length;
}

/** CSS without its comments; a "/*" inside a string is text. */
function withoutComments(css) {
    let out = "";
    for (let i = 0; i < css.length; ) {
        if (css[i] === '"' || css[i] === "'") {
            const end = endOfString(css, i);
            out += css.slice(i, end);
            i = end;
        } else if (css.startsWith("/*", i)) {
            const end = css.indexOf("*/", i + 2);
            out += " ";
            i = end === -1 ? css.length : end + 2;
        } else {
            out += css[i++];
        }
    }
    return out;
}

/** The index of the "}" that closes the block opened at `i`, or the text's end. */
function endOfBlock(text, i) {
    let depth = 0;
    for (let j = i; j < text.length; j++) {
        const c = text[j];
        if (c === '"' || c === "'") {
            j = endOfString(text, j) - 1;
        } else if (c === "{") {
            depth++;
        } else if (c === "}" && --depth === 0) {
            return j;
        }
    }
    return text.length;
}

/**
 * The qualified rules at a CSS text's top level with their selector and block, those inside `@layer`
 * marked `layered`, and those inside an `@media` whose query applies; other at-rules and stray text
 * are left out. Throws LIMIT_EXCEEDED where these nest deeper than MAX_NESTING.
 * @param {string} css  without comments
 * @param {(query: string) => boolean} applies  whether an @media query counts
 * @param {TokenKit["PivotkitError"]} PivotkitError
 * @param {boolean} [layered]
 * @param {number} [depth]  the @layer and @media rules around `css`
 * @returns {Array<{ selector: string, block: string, layered: boolean }>}
 */
function topRules(css, applies, PivotkitError, layered = false, depth = 0) {
    if (depth > MAX_NESTING) {
        throw new PivotkitError("LIMIT_EXCEEDED", `the template's CSS nests rules deeper than the limit of ${MAX_NESTING} levels`, { limit: "templateNesting", value: depth, max: MAX_NESTING });
    }
    const rules = [];
    let start = 0;
    // the first character of the text since `start` that is not a space: "@" starts an at-rule
    let first = "";
    for (let i = 0; i < css.length; ) {
        const c = css[i];
        if (!first && !/\s/.test(c)) {
            first = c;
        }
        if (c === '"' || c === "'") {
            i = endOfString(css, i);
        } else if (c === "}" || (c === ";" && first === "@")) {
            // an at-rule without a block (@import, @charset) or a stray "}"; a ";" elsewhere is part of
            // the next rule's selector, which makes it one the browser refuses
            start = ++i;
            first = "";
        } else if (c === "{") {
            const end = endOfBlock(css, i);
            const prelude = css.slice(start, i).trim();
            const media = /^@media\b([\s\S]*)$/i.exec(prelude);
            const layer = /^@layer\b/i.test(prelude);
            if (!prelude.startsWith("@") && !prelude.includes(";")) {
                rules.push({ selector: prelude, block: css.slice(i + 1, end), layered });
            } else if (layer || (media && applies(media[1].trim()))) {
                rules.push(...topRules(css.slice(i + 1, end), applies, PivotkitError, layered || layer, depth + 1));
            }
            start = i = end + 1;
            first = "";
        } else {
            i++;
        }
    }
    return rules;
}

/**
 * A block's declarations, nested rules left out: [name, value, important]. Split at ";" outside
 * strings, parentheses and nested blocks.
 * @param {string} block
 * @returns {Array<[string, string, boolean]>}
 */
function declarationsOf(block) {
    const parts = [];
    let part = "";
    let parens = 0;
    for (let i = 0; i < block.length; i++) {
        const c = block[i];
        if (c === '"' || c === "'") {
            const end = endOfString(block, i);
            part += block.slice(i, end);
            i = end - 1;
        } else if (c === "{") {
            // a nested rule (CSS nesting): its selector is in `part`, the rule is dropped
            i = endOfBlock(block, i);
            part = "";
        } else if (c === "(" || c === ")") {
            parens = Math.max(0, parens + (c === "(" ? 1 : -1));
            part += c;
        } else if (c === ";" && parens === 0) {
            parts.push(part);
            part = "";
        } else {
            part += c;
        }
    }
    parts.push(part);
    /** @type {Array<[string, string, boolean]>} */
    const out = [];
    for (const d of parts) {
        const m = /^\s*(--[\w-]+|[a-zA-Z-]+)\s*:([\s\S]*)$/.exec(d);
        if (!m) {
            continue;
        }
        const name = m[1].startsWith("--") ? m[1] : m[1].toLowerCase();
        const important = /!\s*important\s*$/i.test(m[2]);
        const value = m[2].replace(/!\s*important\s*$/i, "").trim();
        if (name.startsWith("--")) {
            out.push([name, value, important]);
        } else if (name === "font-family") {
            out.push([name, value, important]);
        } else if (name === "font" && value.length <= RESOLVED_LENGTH) {
            const family = familyOfFont(value);
            if (family) {
                out.push(["font-family", family, important]);
            }
        }
    }
    return out;
}

/** The family of a `font` shorthand: what follows its size (and line height); null for a system font. */
function familyOfFont(value) {
    return /(?:^|\s)(?:[\d.]+(?:px|pt|pc|em|rem|ex|ch|%|vw|vh|cm|mm|in|q)|calc\([^)]*\)|xx-small|x-small|small|medium|large|x-large|xx-large|xxx-large|smaller|larger)(?:\s*\/\s*\S+)?\s+(\S[\s\S]*)$/i.exec(value)?.[1]?.trim() ?? null;
}

/** A font list with its names in double quotes, as cleanTokens accepts them ('Inter' becomes "Inter"). */
const doubleQuoted = (value) => value.replace(/'([^'"\\]*)'/g, '"$1"');

/** The var() calls of a value: their name, fallback (or null) and place. */
function varsOf(value) {
    const calls = [];
    for (let at = value.search(/\bvar\(/i); at !== -1; ) {
        const open = at + 4;
        let depth = 1;
        let j = open;
        while (j < value.length && depth > 0) {
            depth += value[j] === "(" ? 1 : value[j] === ")" ? -1 : 0;
            j++;
        }
        if (depth > 0) {
            return null;
        }
        const args = value.slice(open, j - 1);
        const comma = args.indexOf(",");
        calls.push({ name: (comma === -1 ? args : args.slice(0, comma)).trim(), fallback: comma === -1 ? null : args.slice(comma + 1).trim(), start: at, end: j });
        const next = value.slice(j).search(/\bvar\(/i);
        at = next === -1 ? -1 : j + next;
    }
    return calls;
}

/**
 * The computed values of one element: its declared values over its parent's computed ones, var()
 * resolved against its own (cycles invalid), CSS-wide keywords as CSS reads them.
 * @param {Map<string, string>} declared  the element's winning declarations
 * @param {Map<string, string | null>} parent  the parent's computed values (null: no value)
 * @returns {Map<string, string | null>}
 */
function computeLevel(declared, parent) {
    /** @type {Map<string, string | null>} */
    const computed = new Map(parent);
    const custom = [...declared.keys()].filter((name) => name.startsWith("--"));
    // the custom properties in a cycle, with the references of their fallbacks counted (CSS)
    const refs = new Map(custom.map((name) => [name, allNames(/** @type {string} */ (declared.get(name)))]));
    const state = new Map();
    const cyclic = new Set();
    const visit = (/** @type {string} */ name, /** @type {string[]} */ stack) => {
        state.set(name, 1);
        stack.push(name);
        if (stack.length > MAX_DEPTH) {
            stack.forEach((n) => cyclic.add(n));
            stack.pop();
            state.set(name, 2);
            return;
        }
        for (const ref of refs.get(name) ?? []) {
            if (!refs.has(ref)) {
                continue;
            }
            if (state.get(ref) === 1) {
                stack.slice(stack.indexOf(ref)).forEach((n) => cyclic.add(n));
            } else if (!state.has(ref)) {
                visit(ref, stack);
            }
        }
        stack.pop();
        state.set(name, 2);
    };
    for (const name of custom) {
        if (!state.has(name)) {
            visit(name, []);
        }
    }
    const done = new Set();
    let depth = 0;
    /** @param {string} name  @returns {string | null} */
    const valueOf = (name) => {
        if (!declared.has(name) || done.has(name)) {
            return computed.get(name) ?? null;
        }
        if (depth > MAX_DEPTH) {
            return null;
        }
        done.add(name);
        const raw = /** @type {string} */ (declared.get(name));
        const keyword = raw.toLowerCase();
        /** @type {string | null} */
        let value;
        if (keyword === "inherit" || keyword === "unset" || keyword === "revert" || keyword === "revert-layer") {
            value = parent.get(name) ?? null;
        } else if (keyword === "initial" || (name.startsWith("--") && cyclic.has(name))) {
            value = null;
        } else {
            depth++;
            value = substitute(raw);
            depth--;
            // a font whose var() does not resolve is invalid at computed-value time: it inherits
            if (value === null && !name.startsWith("--")) {
                value = parent.get(name) ?? null;
            }
        }
        computed.set(name, value);
        return value;
    };
    /** @param {string} value  @returns {string | null} */
    const substitute = (value) => {
        const calls = varsOf(value);
        if (calls === null) {
            return null;
        }
        let out = "";
        let last = 0;
        for (const call of calls) {
            out += value.slice(last, call.start);
            const found = /^--[\w-]+$/.test(call.name) ? valueOf(call.name) : null;
            const replaced = found ?? (call.fallback === null ? null : substitute(call.fallback));
            if (replaced === null || out.length + replaced.length > RESOLVED_LENGTH) {
                return null;
            }
            out += replaced;
            last = call.end;
        }
        out += value.slice(last);
        return out.length <= RESOLVED_LENGTH ? out : null;
    };
    for (const name of declared.keys()) {
        valueOf(name);
    }
    return computed;
}

/** Every name a value's var()s refer to, in fallbacks too. */
function allNames(value) {
    return [...value.matchAll(/\bvar\(\s*(--[\w-]+)/gi)].map((m) => m[1]);
}

/**
 * A value with every light-dark(light, dark) as the theme's of the two; an unclosed one is kept, for
 * cleanTokens to check.
 * @param {string} value
 * @param {boolean} dark
 */
function schemeOf(value, dark) {
    let out = value;
    for (let at = out.search(/\blight-dark\(/i); at !== -1; at = out.search(/\blight-dark\(/i)) {
        const open = at + "light-dark(".length;
        let depth = 1;
        let comma = -1;
        let j = open;
        for (; j < out.length && depth > 0; j++) {
            depth += out[j] === "(" ? 1 : out[j] === ")" ? -1 : 0;
            if (out[j] === "," && depth === 1 && comma === -1) {
                comma = j;
            }
        }
        if (depth > 0 || comma === -1) {
            return value;
        }
        const picked = dark ? out.slice(comma + 1, j - 1) : out.slice(open, comma);
        out = out.slice(0, at) + picked.trim() + out.slice(j);
    }
    return out;
}

/** The value of an attribute in a start tag's text, undefined without it. */
function attributeOf(/** @type {string} */ tag, /** @type {string} */ name) {
    const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag);
    return m ? (m[1] ?? m[2] ?? m[3]).trim() : undefined;
}

/**
 * The theme a template's root pins (its `data-pk-theme`, as the page's selectors match it), undefined
 * without one. Read from the first <html> tag that is markup, not from one in a comment or a script;
 * the tag's end is not part of the pattern, so a tag that never ends is read once.
 * @param {string} text  the template, its placeholders empty
 */
const pinOf = (text) => attributeOf(/<html\b([^>]*)/i.exec(text.replace(ELEMENT, ""))?.[1] ?? "", "data-pk-theme");

/** @typedef {{ level: number, rank: number, at: number, decls: Array<[string, string, boolean]> }} Rule */

/**
 * The element a selector names and where its rule stands there, or null for a selector that does not
 * count.
 * @param {string} selector
 * @param {boolean} layered
 * @param {boolean} dark
 * @param {boolean} pinned  whether the template's root pins dark
 */
function placeOf(selector, layered, dark, pinned) {
    const root = selector.trim().toLowerCase();
    const darkRoot = dark ? DARK_ROOTS.indexOf(root.replace(/'/g, '"')) : -1;
    const level = darkRoot === 0 || (darkRoot === 1 && pinned) ? 0 : levelOf(selector);
    return level === -1 ? null : { level, rank: layered ? LAYERED : darkRoot !== -1 ? DARK : root === "html" ? HTML : PLAIN };
}

/**
 * The rules of a template's <style> elements that count in a theme, in the document's order.
 * @param {string} text  the template, its placeholders empty
 * @param {Pick<TokenKit, "maxLength" | "PivotkitError">} kit  maxLength: of a value
 * @param {boolean} dark
 * @param {boolean} pinned  whether the template's root pins dark
 * @returns {Rule[]}
 */
function rulesOf(text, { maxLength, PivotkitError }, dark, pinned) {
    const applies = (/** @type {string} */ query) => dark && (SCREEN.test(query) || (!pinned && DARK_SCREEN.test(query)));
    /** @type {Rule[]} */
    const rules = [];
    for (const m of text.matchAll(ELEMENT)) {
        if (m[3] === undefined) {
            continue;
        }
        const [media, type] = ["media", "type"].map((name) => attributeOf(m[2] ?? "", name)?.toLowerCase());
        if (!["all", "", undefined].includes(media) || !["text/css", "", undefined].includes(type)) {
            continue;
        }
        for (const rule of topRules(withoutComments(m[3]), applies, PivotkitError)) {
            const decls = declarationsOf(rule.block).filter(([, value]) => value.length <= maxLength);
            // a place counts once however often the list names it: a long list of one selector is one rule
            const seen = new Set();
            for (const selector of rule.selector.split(",")) {
                const place = placeOf(selector, rule.layered, dark, pinned);
                const key = place && `${place.level} ${place.rank}`;
                if (place && !seen.has(key)) {
                    seen.add(key);
                    rules.push({ ...place, at: /** @type {number} */ (m.index), decls });
                }
            }
        }
    }
    return rules;
}

/**
 * The declarations that win on one element: by rank, then in the document's order with the report's
 * own where {{style}} stands, then the !important ones.
 * @param {Rule[]} own  the element's rules
 * @param {number} styleAt  where {{style}} stands, -1 for none
 * @param {Array<Array<[string, string, boolean]>>} report  the report's declarations by rank
 * @returns {Map<string, string>}
 */
function winning(own, styleAt, report) {
    const ordered = [LAYERED, HTML, PLAIN, DARK].flatMap((rank) => {
        const rules = own.filter((r) => r.rank === rank);
        const declsOf = (/** @type {Rule[]} */ some) => some.flatMap((r) => r.decls);
        return [...declsOf(rules.filter((r) => r.at < styleAt)), ...(styleAt === -1 ? [] : (report[rank] ?? [])), ...declsOf(rules.filter((r) => r.at >= styleAt))];
    });
    return new Map([false, true].flatMap((important) => ordered.filter((d) => d[2] === important).map(([name, value]) => /** @type {[string, string]} */ ([name, value]))));
}

/**
 * The values a report with this template draws its charts and its cells' colours with: the defaults,
 * the host's `tokens` (and `darkTokens`), the template's own CSS, as the page computes them for
 * `.pk-report` (see the top of this module). `dark` is what a dark screen shows; undefined where the
 * page never shows a dark theme of the report's: without {{style}}, or with a root that pins light.
 * @param {import("./template.js").Template} template  from parseTemplate()
 * @param {Record<string, string>} tokens  the host's
 * @param {Record<string, string>} darkTokens  the host's
 * @param {TokenKit} kit  tokens.js's BASE_TOKENS, DARK_TOKENS, REPORT_FONT, TOKEN_LENGTH, cleanTokens and unsetInDark, and pivotkit-core's PivotkitError
 * @returns {{ light: Record<string, string>, dark: Record<string, string> | undefined }}
 */
export function templateThemes(template, tokens, darkTokens, { base, dark: darkBase, font, maxLength, clean, unsetInDark, PivotkitError }) {
    // the template as one text, its placeholders empty, and where its last {{style}} stands
    let text = "";
    let styleAt = -1;
    for (const part of template.parts) {
        if (typeof part === "string") {
            text += part;
        } else if (part.name === "style") {
            styleAt = text.length;
        }
    }
    const pin = pinOf(text);
    const host = clean(tokens);
    const light = { ...base, ...host };
    const declared = (/** @type {Record<string, string>} */ values) =>
        Object.entries(values).filter(([name]) => name.startsWith("--")).map(([name, value]) => /** @type {[string, string, boolean]} */ ([name, value, false]));
    /** @param {Record<string, string>} [over]  the report's dark tokens, for the dark theme */
    const themeOf = (over) => {
        const rules = rulesOf(text, { maxLength, PivotkitError }, Boolean(over), pin === "dark");
        /** @type {Map<string, string | null>} */
        let computed = new Map();
        for (let level = 0; level < LEVELS.length; level++) {
            // the report's own rules: its tokens on :root (in dark as report-css.js), its font on body
            const report = level === 0 ? { [PLAIN]: declared(light), [DARK]: declared(over ? { ...unsetInDark("initial"), ...over } : {}) } : level === 1 ? { [PLAIN]: [["font-family", host["font-family"] ?? font, false]] } : {};
            const won = winning(rules.filter((r) => r.level === level), styleAt, /** @type {any} */ (report));
            if (level === 0 && styleAt === -1) {
                // no report rules on the page: the defaults stand under the template's own
                for (const [name, value] of declared(light)) {
                    if (!won.has(name)) {
                        won.set(name, value);
                    }
                }
            }
            computed = computeLevel(won, computed);
        }
        /** @type {Record<string, string>} */
        const values = {};
        for (const [name, value] of computed) {
            if (value !== null && (name.startsWith("--pk-") || name === "font-family")) {
                values[name] = name === "font-family" ? doubleQuoted(value) : schemeOf(value, Boolean(over));
            }
        }
        return { ...base, ...over, ...clean(values) };
    };
    return { light: themeOf(), dark: styleAt === -1 || pin === "light" ? undefined : themeOf({ ...darkBase, ...clean(darkTokens) }) };
}
