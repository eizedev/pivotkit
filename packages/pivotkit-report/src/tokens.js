/*
 * The colours of a report on paper and on screen: the --pk-* tokens of pivotkit-react's styles.css
 * that a printed report uses, with the same names and values (a kept copy: test/tokens.test.js
 * compares them with styles.css, so a change there fails here until it is made here too). An SVG
 * is drawn with the light ones, a report's chart with each; a host passes its own as `tokens` and
 * `darkTokens`.
 */

/** The light theme: print, and a screen in light mode. */
export const LIGHT_TOKENS = Object.freeze({
    "--pk-surface": "#ffffff",
    "--pk-surface-2": "#f5f6f8",
    "--pk-surface-raised": "#ffffff",
    "--pk-text": "#212121",
    "--pk-muted": "#616161",
    "--pk-border": "#e0e0e0",
    "--pk-border-strong": "#c4c4c4",
    "--pk-grid": "#eeeeee",
    "--pk-total": "#f5f6f8",
    "--pk-total-strong": "#eaecef",
    "--pk-shadow": "0 1px 2px rgb(16 24 40 / 0.06), 0 4px 12px rgb(16 24 40 / 0.08)",
    "--pk-heat-low": "#e6eff8",
    "--pk-heat-high": "#1771be",
    "--pk-scale-low": "var(--pk-heat-low)",
    "--pk-scale-high": "var(--pk-heat-high)",
    "--pk-chart-1": "#1771be",
    "--pk-chart-2": "#d97d00",
    "--pk-chart-3": "#00a781",
    "--pk-chart-4": "#b83186",
    "--pk-chart-5": "#933428",
    "--pk-chart-6": "#492599",
    "--pk-chart-7": "#b280d0",
    "--pk-chart-8": "#817443",
    "--pk-chart-9": "#245f4b",
    "--pk-chart-10": "#688ca0",
    "--pk-chart-11": "#74347a",
    "--pk-chart-12": "#979653",
    "--pk-chart-reference": "var(--pk-muted)",
    "--pk-chart-other": "var(--pk-muted)"
});

/** The dark theme, for a report read on a screen in dark mode (never printed: print is light). */
export const DARK_TOKENS = Object.freeze({
    "--pk-surface": "#1f1f1f",
    "--pk-surface-2": "#262626",
    "--pk-surface-raised": "#262626",
    "--pk-text": "#e2e2e2",
    "--pk-muted": "#aeaeae",
    "--pk-border": "#3a3a3a",
    "--pk-border-strong": "#535353",
    "--pk-grid": "#2e2e2e",
    "--pk-total": "#262626",
    "--pk-total-strong": "#303030",
    "--pk-shadow": "0 1px 2px rgb(0 0 0 / 0.4), 0 4px 12px rgb(0 0 0 / 0.3)",
    "--pk-heat-low": "#24303c",
    "--pk-heat-high": "#4c93d6",
    "--pk-scale-low": "var(--pk-heat-low)",
    "--pk-scale-high": "var(--pk-heat-high)",
    "--pk-chart-1": "#71b7ff",
    "--pk-chart-2": "#ffbc82",
    "--pk-chart-3": "#2dac88",
    "--pk-chart-4": "#f881c4",
    "--pk-chart-5": "#da6134",
    "--pk-chart-6": "#8a74e5",
    "--pk-chart-7": "#e4c7f7",
    "--pk-chart-8": "#c2a300",
    "--pk-chart-9": "#49e9b8",
    "--pk-chart-10": "#688ca0",
    "--pk-chart-11": "#bf7bc5",
    "--pk-chart-12": "#8a8a57",
    "--pk-chart-reference": "var(--pk-muted)",
    "--pk-chart-other": "#6b7280"
});

/**
 * A host's light tokens a dark screen does not take over: they have no dark default, and a light value
 * would not suit it. Each with `value`, which unsets it, until the host sets a dark one.
 * @param {string} value
 */
export const unsetInDark = (value) => Object.fromEntries(["--pk-chart-axis", "--pk-scale-mid", "--pk-chart-tile-text", "--pk-chart-tile-contrast"].map((name) => [name, value]));

/**
 * The font weights, the same in both themes: pivotkit-react's scale and the weight of a treemap tile's
 * name (test/tokens.test.js compares them).
 */
export const WEIGHT_TOKENS = Object.freeze({
    "--pk-weight-normal": "400",
    "--pk-weight-medium": "500",
    "--pk-weight-strong": "600",
    "--pk-weight-bold": "700",
    "--pk-chart-tile-weight": "var(--pk-weight-strong)"
});

/**
 * The report's shapes and spacing, the same in both themes: the corners of the chart's card, the
 * inset of a data bar and the steps of the spacing scale the report uses. The Export menu reads these
 * names from the host. test/tokens.test.js compares the defaults with pivotkit-react's.
 */
export const SHAPE_TOKENS = Object.freeze({
    "--pk-radius-card": "8px",
    "--pk-bar-inset": "3px",
    "--pk-space-1": "2px",
    "--pk-space-2": "4px",
    "--pk-space-3": "6px",
    "--pk-space-4": "8px",
    "--pk-space-6": "12px",
    "--pk-space-8": "16px",
    "--pk-space-12": "24px"
});

/**
 * The report's font sizes, the same in both themes: its text (--pk-font-size, 14 px, the report's own
 * default: pivotkit-react's follows the page, at least 14 px, and its Export menu passes it in px),
 * secondary text on a screen (--pk-small, pivotkit-react's: the details, never below 14 px), the title
 * (20 px at a 14 px text) and the printed text, in pt on paper: the table, the details and, for a very
 * wide table, the smaller size (PRINT_WIDE.small, never below 7 pt). A host passes its own as `tokens`.
 */
export const SIZE_TOKENS = Object.freeze({
    "--pk-font-size": "14px",
    "--pk-small": "max(14px, 0.93em)",
    "--pk-report-title-size": "calc(var(--pk-font-size) * 10 / 7)",
    "--pk-print-size": "10pt",
    "--pk-print-small": "7pt"
});

/**
 * The report's font: the system's, as the screen's report inherits from most hosts. Without quotes
 * (names of several words are valid unquoted): ECharts 6.1 writes a font into an SVG's style attribute
 * without escaping its quotes, which would end the attribute.
 */
export const REPORT_FONT = "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif";

/**
 * A token value is written into CSS only when it holds no character that could end the rule, and no
 * comment (a calc()'s * and / are kept apart from each other).
 */
const SAFE_VALUE = /^(?![\s\S]*(\/\*|\*\/))[#\w\s.,%()/*+-]*$/;
/**
 * The CSS functions a token may call: colours, a shadow's lengths and other tokens. Any other, url(),
 * image-set() or src() among them, could load a resource where a report loads none.
 */
export const SAFE_FUNCTIONS = new Set(["rgb", "rgba", "hsl", "hsla", "hwb", "lab", "lch", "oklab", "oklch", "color", "color-mix", "light-dark", "calc", "min", "max", "clamp", "var"]);

/**
 * Whether a value (its quoted strings left out) is plain and calls only SAFE_FUNCTIONS. A line break
 * (LF, CR, FF) is refused before the strings are left out: inside a CSS string it ends the string, so
 * what follows would be read as CSS; and url( is refused anywhere, also inside a string.
 */
function safeValue(value) {
    if (/[\n\r\f]|url\(/i.test(value)) return false;
    const plain = value.replace(/"[^"\\<>{};]*"/g, "");
    return SAFE_VALUE.test(plain) && [...plain.matchAll(/([\w-]*)\(/g)].every((m) => SAFE_FUNCTIONS.has(m[1].toLowerCase()));
}

/** The defaults for the report's colours, font, shapes, spacing and sizes. */
export const BASE_TOKENS = Object.freeze({ ...LIGHT_TOKENS, ...WEIGHT_TOKENS, ...SHAPE_TOKENS, ...SIZE_TOKENS, "font-family": REPORT_FONT });

/** The characters of a token's value at most (a host's and a template's). */
export const TOKEN_LENGTH = 200;

/** A value that is another token alone: `var(--pk-name)`. */
const TOKEN_REF = /^var\((--pk-[a-z0-9-]+)\)$/;

/**
 * The colours and layout tokens a report draws its chart and cells with: `base` (light by default)
 * with `tokens` over it (cleanTokens), a `var(--pk-*)` value followed to its target; a value with
 * any other var() falls back to `base`.
 * @param {Record<string, string>} [tokens]
 * @param {Readonly<Record<string, string>>} [base]
 * @returns {Record<string, string>}
 */
export function reportTokens(tokens = {}, base = BASE_TOKENS) {
    const all = { ...base, ...cleanTokens(tokens) };
    /** @param {string} name  @param {number} depth  @returns {string | undefined} */
    const follow = (name, depth = 0) => {
        const value = Object.hasOwn(all, name) ? all[name] : undefined;
        const ref = value === undefined ? null : TOKEN_REF.exec(value);
        return ref ? (depth < 4 ? follow(ref[1], depth + 1) : undefined) : value;
    };
    /** @type {Record<string, string>} */
    const out = {};
    for (const name of Object.keys(all)) {
        const value = follow(name);
        const plain = value !== undefined && !/\bvar\(/i.test(value) ? value : base[name];
        if (plain !== undefined) {
            out[name] = plain;
        }
    }
    return out;
}

/**
 * Tokens as a style the chart's code reads (getPropertyValue).
 * @param {Record<string, string>} tokens  reportTokens()
 * @returns {{ getPropertyValue(name: string): string }}
 */
export function tokenStyle(tokens) {
    // the chart's font without quotes (see REPORT_FONT)
    const all = { ...tokens, "font-family": (tokens["font-family"] ?? REPORT_FONT).replace(/["']/g, "") };
    return { getPropertyValue: (name) => (Object.hasOwn(all, name) ? all[name] : "") };
}

/**
 * The host's tokens that may go into CSS: --pk-* names (and font-family) with plain values that call
 * no function but SAFE_FUNCTIONS; others are left out.
 * @param {Record<string, string>} [tokens]
 */
export function cleanTokens(tokens) {
    /** @type {Record<string, string>} */
    const out = {};
    for (const [name, value] of Object.entries(tokens ?? {})) {
        // a quoted string only in a font's names: in any other token it could end an SVG attribute
        if ((/^--pk-[a-z0-9-]+$/.test(name) || name === "font-family") && typeof value === "string" && value.length <= TOKEN_LENGTH && safeValue(value) && (name === "font-family" || !/["']/.test(value))) {
            out[name] = value.trim();
        }
    }
    return out;
}

/** A colour a table cell and a workbook take: #rgb or #rrggbb. */
const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/**
 * The colours of a colour scale and of data bars whose view names none, from the report's resolved
 * light values (reportTokens, a template's over them): the scale --pk-scale-low, --pk-scale-mid where
 * set and --pk-scale-high (by default the heat tokens), the bars --pk-heat-high. A value that is no
 * plain hex colour keeps pivotkit-core's default.
 * @param {Record<string, string>} theme
 * @returns {{ colorScale?: string[], dataBar?: string }}
 */
export function conditionalColors(theme) {
    const hex = (/** @type {string} */ name) => (Object.hasOwn(theme, name) && HEX_COLOR.test(theme[name]) ? theme[name] : null);
    const [low, mid, high, bar] = ["--pk-scale-low", "--pk-scale-mid", "--pk-scale-high", "--pk-heat-high"].map(hex);
    return {
        ...(low && high ? { colorScale: mid ? [low, mid, high] : [low, high] } : {}),
        ...(bar ? { dataBar: bar } : {})
    };
}

/** Tokens as CSS declarations. */
export const declarations = (tokens) =>
    Object.entries(tokens)
        .filter(([name]) => name.startsWith("--pk-"))
        .map(([name, value]) => `${name}:${value}`)
        .join(";");
