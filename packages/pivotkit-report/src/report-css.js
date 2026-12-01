/*
 * The report's stylesheet ({{style}}): the tokens (light, dark on a dark screen unless the root pins
 * light with data-pk-theme="light", dark on any screen with data-pk-theme="dark", always light on
 * paper), the table as the screen's report draws it (pivotkit-react's styles.css: totals shaded and
 * bold, colour scales and data bars from --pk-cell-bg, --pk-bar and --pk-bar-color) and the print
 * rules: margins, the header row on every page, rows not split, the chart kept whole, landscape for a
 * wide table and a smaller font (--pk-print-small) for a very wide one. Every font size is a token
 * (SIZE_TOKENS), so a host's sizes reach it.
 */

import { DARK_TOKENS, LIGHT_TOKENS, REPORT_FONT, SHAPE_TOKENS, SIZE_TOKENS, WEIGHT_TOKENS, declarations } from "./tokens.js";

/**
 * How much of a colour scale's colour a cell takes over the surface, in % (as pivotkit-react's table):
 * on a light surface, and on a dark screen, where the text is light and needs a darker cell.
 */
export const SCALE_MIX = Object.freeze({ light: 48, dark: 30 });

/** How much of a data bar's colour is drawn over its cell, in %. */
export const BAR_MIX = 32;

/** The middle of the theme's colour scale: --pk-scale-mid where it is set, else halfway from low to high (as pivotkit-react's table). */
const SCALE_MID = "var(--pk-scale-mid,color-mix(in srgb,var(--pk-scale-low),var(--pk-scale-high)))";

/**
 * Rules for a dark screen: the system's dark theme unless the page's root pins light
 * (`data-pk-theme="light"`), and a root that asks for dark (`data-pk-theme="dark"`) on any screen;
 * never on paper. The root's attribute makes them win over a template's own plain `:root` rule.
 * @param {(root: string) => string} rules  the rules for a root selector
 */
const darkScreen = (rules) => `@media screen and (prefers-color-scheme:dark){${rules(':root:not([data-pk-theme="light"])')}}
@media screen{${rules(':root[data-pk-theme="dark"]')}}`;

/**
 * The tokens of a dark screen: the dark theme's, and no middle colour of a colour scale (`initial`,
 * so the cells take the halfway point between the dark low and high colours): a host's or a
 * template's middle colour is a light one. A host's dark colours (`darkTokens`) come over these.
 */
const DARK_SCREEN = Object.freeze({ ...DARK_TOKENS, "--pk-scale-mid": "initial" });

/** Columns from which a printed table is turned to landscape, and from which its font gets smaller. */
export const PRINT_WIDE = Object.freeze({ landscape: 8, small: 16 });

/**
 * @param {{ columns: number, tokens?: Record<string, string>, darkTokens?: Record<string, string>, chartSurface?: string, chartMuted?: string, extra?: string }} options
 *   columns: the table's; tokens: the host's (cleaned), over the light ones; darkTokens: the host's
 *   (cleaned), over the dark ones (DARK_SCREEN); chartSurface: the light
 *   surface the chart's image is drawn on (tokens.js reportTokens, a template's own included);
 *   chartMuted: the light secondary text of the same theme, for the note on the chart's card; extra:
 *   the cells' colour rules
 */
export function reportCss({ columns, tokens = {}, darkTokens = {}, chartSurface = { ...LIGHT_TOKENS, ...tokens }["--pk-surface"], chartMuted = { ...LIGHT_TOKENS, ...tokens }["--pk-muted"], extra = "" }) {
    const font = tokens["font-family"] ?? REPORT_FONT;
    const light = declarations({ ...LIGHT_TOKENS, ...WEIGHT_TOKENS, ...SHAPE_TOKENS, ...SIZE_TOKENS, ...tokens });
    // the chart is drawn in the light colours, on a screen in dark mode too: its card keeps the light
    // surface the chart's image is drawn on, and the note under a cut chart on it the light muted text
    // (:where() keeps that rule at one class, so a template's own .pk-report-note after {{style}} wins)
    const page = columns > PRINT_WIDE.landscape ? "size:landscape;" : "";
    return `:root{${light};color-scheme:light dark}
:root[data-pk-theme="light"]{color-scheme:light}
${darkScreen((root) => `${root}{${declarations({ ...DARK_SCREEN, ...darkTokens })};color-scheme:dark}`)}
*{box-sizing:border-box}
body{margin:0;background:var(--pk-surface);color:var(--pk-text);font:var(--pk-font-size)/1.45 ${font}}
.pk-report{padding:24px}
.pk-report h1{font-size:var(--pk-report-title-size);font-weight:var(--pk-weight-bold);line-height:1.3;margin:0 0 4px}
.pk-report-description{margin:0 0 12px;color:var(--pk-muted)}
.pk-report-description:empty{display:none}
.pk-report-chart{margin:12px 0 16px;padding:8px;background:${chartSurface};border:1px solid var(--pk-border);border-radius:var(--pk-radius-card);break-inside:avoid;width:max-content;max-width:100%}
.pk-report-chart img,.pk-report-chart svg{display:block;max-width:100%;height:auto}
.pk-table{border-collapse:collapse;font-variant-numeric:tabular-nums;margin:12px 0 0}
.pk-table th,.pk-table td{border:1px solid var(--pk-border);padding:4px 8px;vertical-align:top}
.pk-th{background:var(--pk-surface-2);text-align:left;font-weight:var(--pk-weight-strong)}
.pk-th.pk-row{font-weight:var(--pk-weight-normal);background:var(--pk-surface)}
.pk-num{text-align:right;white-space:nowrap}
.pk-table .pk-sub{background:var(--pk-total);font-weight:var(--pk-weight-strong)}
.pk-table .pk-grand{background:var(--pk-total-strong);font-weight:var(--pk-weight-bold)}
.pk-collapsed::before{content:"+ ";color:var(--pk-muted)}
.pk-td.pk-has-scale{background:color-mix(in srgb,var(--pk-cell-bg) ${SCALE_MIX.light}%,var(--pk-surface))}
.pk-scale-lo{--pk-cell-dark:color-mix(in srgb,${SCALE_MID} var(--pk-p),var(--pk-scale-low))}
.pk-scale-hi{--pk-cell-dark:color-mix(in srgb,var(--pk-scale-high) var(--pk-p),${SCALE_MID})}
${darkScreen((root) => `${root} .pk-td.pk-has-scale{background:color-mix(in srgb,var(--pk-cell-dark,var(--pk-cell-bg)) ${SCALE_MIX.dark}%,var(--pk-surface))}`)}
.pk-td.pk-has-bar{background-image:linear-gradient(90deg,color-mix(in srgb,var(--pk-bar-color,var(--pk-chart-1)) ${BAR_MIX}%,transparent) var(--pk-bar),transparent var(--pk-bar));background-repeat:no-repeat;background-size:calc(100% - 2 * var(--pk-bar-inset)) 64%;background-position:var(--pk-bar-inset) center}
.pk-report-note{color:var(--pk-muted);margin:8px 0}
:where(.pk-report-chart) .pk-report-note{color:${chartMuted}}
.pk-report-details{display:grid;grid-template-columns:max-content 1fr;gap:2px 12px;margin:16px 0 0;color:var(--pk-muted);font-size:var(--pk-small)}
.pk-report-details dt{font-weight:var(--pk-weight-strong)}
.pk-report-details dd{margin:0}
@page{margin:12mm;${page}}
@media print{
body{font-size:var(--pk-print-size);-webkit-print-color-adjust:exact;print-color-adjust:exact}
.pk-report{padding:0}
.pk-report-chart{border:none;padding:0}
thead{display:table-header-group}
tr{break-inside:avoid}
.pk-table th,.pk-table td{padding:2px 6px}
${columns > PRINT_WIDE.small ? ".pk-table{font-size:var(--pk-print-small)}" : ""}
}
${extra}`;
}
