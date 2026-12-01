/*
 * The operator's colours (branding.colors; options/branding.js has the keys, #1054): an accent
 * and the text on it, for light and dark. One place makes the CSS of them, and each page takes it
 * from here:
 *
 * - pageColorsCss: the pages' own --accent and --on-accent (the viewer page's brand.css, the download
 *   pages' and the MCP page's style, allowed by its hash)
 * - reportColorsCss: the viewer page's report, on <pivot-report> (pivotkit-element takes the tokens a
 *   page sets on the element): --pk-accent, --pk-accent-text, --pk-focus, and the tokens mixed from the
 *   accent (--pk-accent-soft, --pk-drop, --pk-note, which the report's tips use)
 *
 * Only #rrggbb is taken, so no value carries CSS and the contrast can be checked (colorWarnings). A
 * scheme the operator leaves out keeps the defaults; without branding.colors no rule is written.
 */

import { contrastOf, TEXT_CONTRAST } from "pivotkit-core/internal";

/** The colour schemes, in the order the settings and messages name them. */
export const SCHEMES = Object.freeze(/** @type {const} */ (["light", "dark"]));

/**
 * The backgrounds the accent sits on as text, per scheme: the pages' (viewer.css, the download and
 * MCP pages) and the report's surface (pivotkit-react's --pk-surface). test/brand-colors.test.js
 * checks them against those files.
 */
export const BACKGROUNDS = Object.freeze({ light: Object.freeze(["#ffffff"]), dark: Object.freeze(["#0d1117", "#16181d"]) });

/** The report's surface per scheme: what the tokens mixed from the accent are mixed into. */
const REPORT_SURFACE = Object.freeze({ light: "#ffffff", dark: "#16181d" });

/**
 * The share of the accent in each token mixed from it, per scheme: about the share of the report's
 * own blue in its defaults, so the operator's accent tints them as much as the blue does.
 */
const MIXED = Object.freeze({
    light: Object.freeze({ "--pk-accent-soft": 0.1, "--pk-drop": 0.15, "--pk-note": 0.08 }),
    dark: Object.freeze({ "--pk-accent-soft": 0.16, "--pk-drop": 0.28, "--pk-note": 0.1 })
});

/**
 * @typedef {{ accent: string, accentText: string }} SchemeColors  both #rrggbb, lower case
 * @typedef {{ light?: SchemeColors, dark?: SchemeColors }} BrandColors
 */

/**
 * The operator's colours, lower case, or null when they set none.
 * @param {{ branding?: { colors?: Record<string, { accent?: string, accentText?: string } | undefined> } } | undefined} options
 * @returns {BrandColors | null}
 */
export function colorsOf(options) {
    const given = options?.branding?.colors;
    /** @type {BrandColors} */
    const colors = {};
    for (const scheme of SCHEMES) {
        const set = given?.[scheme];
        if (set?.accent && set.accentText) {
            colors[scheme] = { accent: set.accent.toLowerCase(), accentText: set.accentText.toLowerCase() };
        }
    }
    return Object.keys(colors).length ? colors : null;
}

/** A #rrggbb colour as red, green and blue. */
const rgbOf = (hex) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));

/** `share` of `color` mixed into `base`, in sRGB, as #rrggbb (CSS color-mix(in srgb) does the same). */
function mix(color, base, share) {
    const [a, b] = [rgbOf(color), rgbOf(base)];
    return `#${a.map((v, i) => Math.round(v * share + b[i] * (1 - share)).toString(16).padStart(2, "0")).join("")}`;
}

/**
 * The schemes the operator set, with their colours.
 * @param {BrandColors | null} colors
 * @returns {Array<["light" | "dark", SchemeColors]>}
 */
const given = (colors) => SCHEMES.flatMap((s) => (colors?.[s] ? [/** @type {["light" | "dark", SchemeColors]} */ ([s, colors[s]])] : []));

/** A rule of declarations. */
const rule = (selector, declarations) => `${selector}{${Object.entries(declarations).map(([k, v]) => `${k}:${v}`).join(";")}}`;

/**
 * The pages' own --accent and --on-accent: light where the browser prefers light, dark where it
 * prefers dark. Empty without colours.
 * @param {BrandColors | null} colors
 */
export function pageColorsCss(colors) {
    return given(colors)
        .map(([s, { accent, accentText }]) => `@media (prefers-color-scheme:${s}){${rule(":root", { "--accent": accent, "--on-accent": accentText })}}`)
        .join("");
}

/**
 * The report's accent tokens on <pivot-report>, for the theme it shows (data-pk-theme): its own
 * theme, not the page's media query, since the exports read the light theme from it. Empty without
 * colours.
 * @param {BrandColors | null} colors
 */
export function reportColorsCss(colors) {
    const selectors = { light: 'pivot-report:not([data-pk-theme="dark"])', dark: 'pivot-report[data-pk-theme="dark"]' };
    return given(colors)
        .map(([s, { accent, accentText }]) => {
            const mixed = Object.fromEntries(Object.entries(MIXED[s]).map(([token, share]) => [token, mix(accent, REPORT_SURFACE[s], share)]));
            return rule(selectors[s], { "--pk-accent": accent, "--pk-accent-text": accentText, "--pk-focus": accent, ...mixed });
        })
        .join("");
}

/** A contrast ratio as messages write it: one decimal, rounded down, so 4.49 never reads as 4.5. */
const ratioText = (ratio) => `${Math.floor(ratio * 10) / 10}:1`;

/**
 * What check-config and the start say about colours that are hard to read: per scheme, the text on
 * the accent (the buttons) and the accent on the backgrounds (links, the report's accent text) below
 * 4.5:1. The backgrounds are the pages' and the report's, and the report's tint mixed from the accent
 * (--pk-accent-soft), on which the report writes accent text too (a chosen tab, a badge). Warnings
 * only: the server starts with them.
 * @param {BrandColors | null} colors
 * @returns {string[]}
 */
export function colorWarnings(colors) {
    /** @type {string[]} */
    const warnings = [];
    for (const [scheme, set] of given(colors)) {
        const onAccent = /** @type {number} */ (contrastOf(set.accentText, set.accent));
        if (onAccent < TEXT_CONTRAST) {
            warnings.push(`branding.colors.${scheme}: accentText ${set.accentText} on accent ${set.accent} is ${ratioText(onAccent)}, below ${TEXT_CONTRAST}:1; the buttons' text is hard to read`);
        }
        const backgrounds = [...BACKGROUNDS[scheme].map((b) => [b, "the background"]), [mix(set.accent, REPORT_SURFACE[scheme], MIXED[scheme]["--pk-accent-soft"]), "the report's tint"]];
        const [lowest, background, what] = backgrounds.map(([b, words]) => /** @type {[number, string, string]} */ ([/** @type {number} */ (contrastOf(set.accent, b)), b, words])).sort((x, y) => x[0] - y[0])[0];
        if (lowest < TEXT_CONTRAST) {
            warnings.push(`branding.colors.${scheme}: accent ${set.accent} on ${what} ${background} is ${ratioText(lowest)}, below ${TEXT_CONTRAST}:1; links and the report's accent text are hard to read`);
        }
    }
    return warnings;
}
