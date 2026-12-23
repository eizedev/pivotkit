/*
 * The host's chartOptions: a plain JSON object merged over the ECharts option the report builds, for
 * what the menus do not offer (a font size, a grid margin, the axis names). It comes from a
 * developer, often as JSON from a server (PowerShell Universal), so it is checked like data: only
 * plain objects, arrays, strings, finite numbers, booleans and null pass; functions, getters, class
 * instances, symbols, prototype keys and anything too deep or too large are dropped and named in
 * `problems`.
 *
 * Some ECharts options are markup or addresses, not data (ECharts 6.1.0): a string `formatter` of a
 * tooltip and the tooltip's `content` are written with innerHTML (TooltipHTMLContent.js) and would
 * replace the report's tooltip of DOM nodes, which a strict Content-Security-Policy allows; `link`,
 * `sublink` and their targets open a window (util/format.js windowOpen, title/install.js);
 * `extraCssText`, `className`, `appendTo`, `appendToBody` and `renderMode` change the tooltip's
 * element and where it lives; `image` keys and "image://" symbols load an address; `rich` text styles
 * are left out with them, as a string `formatter` anywhere (its "{a|...}" refers to them). A string
 * `tooltip` of a data item is that item's `formatter` (TooltipView.js). They are dropped wherever they
 * are and named.
 *
 * Other strings end up in CSS: ECharts joins the tooltip's own settings, the fonts and the colours (a
 * series' or the palette's colour is its border) into the tooltip's style and into its arrow's markup,
 * unescaped, and `cursor` becomes the canvas's CSS. A tooltip setting that is not set comes from the
 * same name at the top of the option (Model.js: `padding`, `textStyle.align`), so those names count
 * wherever they are. There only plain CSS passes (plainCss).
 *
 * A page can register ECharts' toolbox: its data view writes `title` and `lang` with innerHTML
 * (DataView.js), so no text there opens a tag.
 *
 * The names are those ECharts 6.1.0 reads. A test compares the tooltip's with the installed ECharts.
 */

/** Keys dropped at any depth: markup, addresses, the tooltip's element (see above). */
const UNSAFE_KEYS = new Set(["rich", "link", "sublink", "target", "subtarget", "linkTarget", "image", "extraCssText", "className", "appendTo", "appendToBody", "renderMode"]);
/** Keys whose string value is a template or markup: dropped when they hold a string. */
const TEMPLATE_KEYS = new Set(["formatter", "content", "tooltip"]);
/** Keys whose strings, at any depth below them, ECharts writes into the tooltip's or the canvas's CSS. */
export const CSS_KEYS = /color|font|tooltip|cursor|padding|border|shadow|^(?:align|decoration|lineHeight|transitionDuration)$/i;
/** Ends in the name of a CSS function such a string may call: colours, calc() and a page's own property. None loads anything. */
const CSS_FUNCTION = /(?:^|[^\w-])(?:(?:rgb|hsl)a?|hwb|(?:ok)?l(?:ab|ch)|color(?:-mix)?|light-dark|calc|var)$/i;
/** Letters of any script (a font's name), numbers and the signs of colours and lengths. */
const CSS_TEXT = /^[\p{L}\p{M}\p{N}\s#.,%()|/+_-]*$/u;

/**
 * Whether a string is plain CSS: nothing that ends the declaration, the string or the markup around it,
 * and no function but CSS_FUNCTION's. Quotes pass only around a font's name: only the style holds
 * fonts, while colours are also written into the arrow's markup.
 * @param {string} text
 * @param {boolean} font
 */
function plainCss(text, font) {
    const bare = font ? text.replace(/"[^"\\<>;\n\r\f]*"|'[^'\\<>;\n\r\f]*'/g, "") : text;
    // before each "(" stands a function's name
    return CSS_TEXT.test(bare) && bare.split("(").slice(0, -1).every((before) => CSS_FUNCTION.test(before));
}

/** What the texts at or below an entry become: "css" (CSS_KEYS), "lang" (the toolbox's texts), or "" for neither. */
const kindOf = (key, above) => (above === "css" || CSS_KEYS.test(key) ? "css" : key === "lang" ? key : above);

/** Why a text is dropped, or null: `key` is its entry's name, `kind` kindOf's. */
function textProblem(text, key, kind) {
    // ECharts reads "emptyImage://" as a hollow "image://" (symbol.js)
    if (/^\s*(?:empty)?image:\/\//i.test(text)) {
        return "an image address, not allowed";
    }
    if ((kind === "lang" || key === "title") && text.includes("<")) {
        return "markup, not allowed";
    }
    return kind === "css" && !plainCss(text, /font/i.test(key)) ? "not a plain colour, font, size or cursor, not allowed" : null;
}

/** Why an entry is dropped for its name, or null. */
function keyProblem(key, value) {
    if (FORBIDDEN.has(key)) {
        return "not allowed";
    }
    if (UNSAFE_KEYS.has(key)) {
        return "markup, an address or the tooltip's element, not allowed";
    }
    return TEMPLATE_KEYS.has(key) && typeof value === "string" ? "a text template (written as markup), not allowed" : null;
}

/** How deep the object may nest, and how many entries it may have in all. */
export const CHART_OPTIONS_CAPS = Object.freeze({ depth: 12, entries: 2000 });

const FORBIDDEN = new Set(["__proto__", "prototype", "constructor"]);

const isPlain = (v) => v !== null && typeof v === "object" && !Array.isArray(v) && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);

/**
 * The JSON part of the host's chartOptions and what was dropped (as "path: why").
 * @param {unknown} value
 * @returns {{ options: Record<string, unknown> | null, problems: string[] }}
 */
export function cleanChartOptions(value) {
    if (value === undefined || value === null) {
        return { options: null, problems: [] };
    }
    if (!isPlain(value)) {
        return { options: null, problems: ["chartOptions: not a plain object"] };
    }
    const problems = [];
    let entries = 0;
    // one problem line for the cap, then nothing more is read
    const over = (path) => {
        if (entries++ === CHART_OPTIONS_CAPS.entries) {
            problems.push(`${path}: more than ${CHART_OPTIONS_CAPS.entries} entries in all`);
        }
        return entries > CHART_OPTIONS_CAPS.entries;
    };
    // an entry's own value, never through a getter (which would run the host's code)
    const getter = Symbol("getter");
    const read = (o, key) => {
        const d = Object.getOwnPropertyDescriptor(o, key);
        return d && !("value" in d) ? getter : d?.value;
    };
    // `key`: the entry's name, for a list's entries the list's; `kind`: kindOf's
    const clean = (v, path, depth, key, kind) => {
        if (v === getter) {
            problems.push(`${path}: a getter, not allowed`);
            return undefined;
        }
        if (typeof v === "string") {
            const why = textProblem(v, key, kind);
            if (why) {
                problems.push(`${path}: ${why}`);
                return undefined;
            }
            return v;
        }
        if (v === null || typeof v === "boolean") {
            return v;
        }
        if (typeof v === "number") {
            if (Number.isFinite(v)) {
                return v;
            }
            problems.push(`${path}: not a finite number`);
            return undefined;
        }
        if (Array.isArray(v) || isPlain(v)) {
            if (depth >= CHART_OPTIONS_CAPS.depth) {
                problems.push(`${path}: nested deeper than ${CHART_OPTIONS_CAPS.depth} levels`);
                return undefined;
            }
            if (Array.isArray(v)) {
                const out = [];
                for (let i = 0; i < v.length; i++) {
                    if (over(path)) {
                        break;
                    }
                    const c = clean(read(v, i), `${path}[${i}]`, depth + 1, key, kind);
                    out.push(c === undefined ? null : c);
                }
                return out;
            }
            const out = {};
            for (const key of Object.keys(v)) {
                const value = read(v, key);
                const why = keyProblem(key, value);
                if (why) {
                    problems.push(`${path}.${key}: ${why}`);
                    continue;
                }
                if (over(path)) {
                    break;
                }
                const c = clean(value, `${path}.${key}`, depth + 1, key, kindOf(key, kind));
                if (c !== undefined) {
                    out[key] = c;
                }
            }
            return out;
        }
        problems.push(`${path}: ${typeof v === "function" ? "a function" : typeof v === "object" ? "not plain JSON" : `a ${typeof v}`}, not allowed`);
        return undefined;
    };
    return { options: /** @type {Record<string, unknown>} */ (clean(value, "chartOptions", 0, "", "")), problems };
}

/**
 * The option with `over` merged into it, neither changed: objects are merged key by key; a list
 * (series, xAxis) is merged entry by entry, and an object given for a list is merged into every
 * entry of it ({ series: { barMaxWidth: 24 } } sets every series); anything else replaces.
 * @param {unknown} base
 * @param {unknown} over
 * @returns {any}
 */
export function mergeChartOptions(base, over) {
    if (over === undefined) {
        return base;
    }
    if (Array.isArray(base)) {
        if (Array.isArray(over)) {
            const length = Math.max(base.length, over.length);
            return Array.from({ length }, (_, i) => (i < over.length ? mergeChartOptions(base[i], over[i]) : base[i]));
        }
        if (isPlain(over)) {
            return base.map((entry) => mergeChartOptions(entry, over));
        }
        return over;
    }
    if (isPlain(base) && isPlain(over)) {
        const b = /** @type {Record<string, unknown>} */ (base);
        const o = /** @type {Record<string, unknown>} */ (over);
        const out = { ...b };
        for (const key of Object.keys(o)) {
            out[key] = mergeChartOptions(b[key], o[key]);
        }
        return out;
    }
    return over;
}
