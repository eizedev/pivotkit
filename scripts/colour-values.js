// The default colours that mean the same in every pivotkit package, each for the light and the dark
// theme. This is the one place to change them: `node scripts/colours.js` writes them into the packages,
// and tests/colours.test.js fails for a copy that differs.
//
// A colour is chosen by its job, then the shared value is taken (docs/decisions/0032). SHARED is the
// standard; ROLES says what pivotkit uses each value for. A role that needs another value has it in
// `own`, with the reason in `why`: the theming page lists the same differences for readers. OWN has the
// colours pivotkit chose itself. tests/shared-standard.test.js compares SHARED with a copy of the standard.

/**
 * The shared standard, by its own names. The PowerShell Universal components follow it too
 * (shared/css/base-values.css and their chart module's themes.js in
 * https://github.com/eizedev/powershell-universal-components). Record 0032 decided three of its values:
 * the accent, text-orange and text-green.
 */
export const SHARED = Object.freeze({
    // the interface: the ground, a band on it, a band pointed at
    background: { light: "#ffffff", dark: "#1f1f1f" },
    surface: { light: "#f5f6f8", dark: "#262626" },
    "surface-hover": { light: "#eaecef", dark: "#333333" },
    // the standard has 87 % and 62 % black, 87 % and 64 % white: here as they look on the background, since
    // a workbook and an SVG file take no transparent colour
    text: { light: "#212121", dark: "#e2e2e2" },
    muted: { light: "#616161", dark: "#aeaeae" },
    border: { light: "#e0e0e0", dark: "#3a3a3a" },
    "border-strong": { light: "#c4c4c4", dark: "#535353" },
    // the edge of a text field, 3:1 on the surfaces
    "border-field": { light: "#808080", dark: "#858585" },
    accent: { light: "#176bc4", dark: "#90caf9" },
    "on-accent": { light: "#ffffff", dark: "#0b1a2b" },
    // orange and green as text or a symbol: in the light theme darker than type-2 and type-3, which are fills
    "text-orange": { light: "#9a5700", dark: "#ffbc82" },
    "text-green": { light: "#0b785c", dark: "#2fb08c" },
    // telling things apart, in this order
    "type-1": { light: "#1771be", dark: "#71b7ff" },
    "type-2": { light: "#d97d00", dark: "#ffbc82" },
    "type-3": { light: "#00a781", dark: "#2dac88" },
    "type-4": { light: "#b83186", dark: "#f881c4" },
    "type-5": { light: "#933428", dark: "#da6134" },
    "type-6": { light: "#492599", dark: "#8a74e5" },
    "type-7": { light: "#b280d0", dark: "#e4c7f7" },
    "type-8": { light: "#817443", dark: "#c2a300" },
    "type-9": { light: "#245f4b", dark: "#49e9b8" },
    "type-10": { light: "#688ca0", dark: "#688ca0" },
    "type-11": { light: "#74347a", dark: "#bf7bc5" },
    "type-12": { light: "#979653", dark: "#8a8a57" },
    // an amount, from little to much. The second step (#8bb8de, #2f5f8c) and the
    // fourth (#0c3a63, #a9d3ff) are not used, see amountHigh
    "amount-1": { light: "#e6eff8", dark: "#24303c" },
    "amount-3": { light: "#1771be", dark: "#4c93d6" },
    // two directions over a neutral middle
    "direction-blue": { light: "#1771be", dark: "#4c93d6" },
    "direction-middle": { light: "#e4e6e9", dark: "#3a3d42" },
    "direction-orange": { light: "#d97d00", dark: "#f09a3e" },
    "direction-red": { light: "#c8372d", dark: "#e8605a" },
    // a status as a fill or a line. Of the one for a warning (#d97d00, #fb8c00) only the dark value is used, as text
    "status-good": { light: "#157554", dark: "#31bf6a" },
    "status-bad": { light: "#c62828", dark: "#e53935" },
    // a status as text
    danger: { light: "#c62828", dark: "#ef9a9a" },
    warning: { light: "#9a5700", dark: "#fb8c00" },
    // a chart's grid lines and its axis line, as the standard's chart module draws them: the axis is border-strong,
    // the grid surface-hover in the light theme and field in the dark one
    "chart-grid": { light: "#eaecef", dark: "#2a2a2a" },
    "chart-axis": { light: "#c4c4c4", dark: "#535353" },
    // dark text on a fill of the type colours
    "on-fill": { light: "#1a1d23", dark: "#1a1d23" },
    // what floats over the page
    shadow: { light: "0 4px 16px rgb(0 0 0 / 0.14)", dark: "0 4px 16px rgb(0 0 0 / 0.6)" }
});

const SHADOW_LEVELS = "a chip and a message lie lower over the report than a menu";

export const ROLES = Object.freeze({
    /** The series of a chart, in this order. Another one also needs its token in each file and CHART_COLORS. */
    series: ["type-1", "type-2", "type-3", "type-4", "type-5", "type-6", "type-7", "type-8", "type-9", "type-10", "type-11", "type-12"].map((shared) => ({ shared })),
    /**
     * An amount: heatmaps, data bars and the colour scale of the theme. It ends at the third step: a table mixes the
     * colour into its surface under text, and the standard's fourth is too strong or too pale there. A chart's heatmap
     * blends the same two, so table and chart have one scale.
     */
    amountLow: { shared: "amount-1" },
    amountHigh: { shared: "amount-3" },
    /** A chart's axis line, where the host sets neither --pk-chart-axis nor --pk-border (pivotkit-core's DEFAULT_AXES). */
    axis: { shared: "chart-axis" },
    /** Text and icons of an error or a removal. */
    danger: { shared: "danger" },
    /** Text of a warning. */
    warningText: { shared: "warning" },
    /**
     * The interface, by the token's name. The raised surface of menus is a band in the dark theme, so it stands out.
     * Two differences have no entry, since they use a token of another job: what the pointer is on takes
     * surface-3 (the standard's: #f3f5f8, #303030), the ground of a text field surface (#f5f6f8, #2a2a2a).
     * The theming page has the reasons.
     */
    interface: {
        surface: { shared: "background" },
        "surface-2": { shared: "surface" },
        "surface-3": { shared: "surface-hover" },
        text: { shared: "text" },
        muted: { shared: "muted" },
        border: { shared: "border" },
        "border-strong": { shared: "border-strong" },
        "input-border": { shared: "border-field" },
        accent: { shared: "accent" },
        "accent-text": { shared: "on-accent" },
        focus: { shared: "accent" },
        "zone-rows": { shared: "type-1" },
        "zone-columns": { shared: "text-orange" },
        "zone-values": { shared: "text-green" },
        // the chart's grid lines and the lines between the table's rows
        grid: { shared: "chart-grid" },
        // a chip, a message, a menu
        "shadow-sm": { shared: "shadow", own: { light: "0 1px 1px rgb(0 0 0 / 0.04)", dark: "0 1px 1px rgb(0 0 0 / 0.3)" }, why: SHADOW_LEVELS },
        shadow: { shared: "shadow", own: { light: "0 1px 2px rgb(0 0 0 / 0.06), 0 4px 12px rgb(0 0 0 / 0.08)", dark: "0 1px 2px rgb(0 0 0 / 0.4), 0 4px 12px rgb(0 0 0 / 0.3)" }, why: SHADOW_LEVELS },
        "shadow-lg": { shared: "shadow" }
    },
    /**
     * The pages pivotkit-server and pivotkit-mcp serve around a report, by their CSS variables. An operator's
     * `branding.colors` win for the accent and the text on it.
     */
    page: {
        fg: { shared: "text" },
        bg: { shared: "background" },
        muted: { shared: "muted" },
        line: { shared: "border" },
        box: { shared: "surface" },
        accent: { shared: "accent" },
        "on-accent": { shared: "on-accent" }
    },
    /**
     * The built-in colour scales, low to high, by the name pivotkit-react's menu and labels use. `former`
     * is `light` of earlier versions: a view that stores it is drawn in today's tones.
     */
    scales: {
        blueOrange: { shared: ["direction-blue", "direction-middle", "direction-orange"], former: ["#2a78d6", "#f2f2f2", "#eb6834"] },
        blueRed: { shared: ["direction-blue", "direction-middle", "direction-red"], former: ["#2a78d6", "#f2f2f2", "#e34948"] },
        redGreen: {
            shared: ["status-bad", "direction-middle", "status-good"],
            why: "the standard has no scale from bad to good; people know it from spreadsheets, and saved views use it",
            former: ["#e34948", "#f2d16b", "#1baf7a"]
        }
    }
});

/**
 * pivotkit's own colours, by the token's name: pivotkit chose them itself, and the standard can take one over.
 * One that is in the standard moves to SHARED. The theming page names them.
 */
export const OWN = Object.freeze({
    // menus and cards over the report
    "surface-raised": { light: "#ffffff", dark: "#262626" },
    // tints of the accent: something chosen, a zone a field is dragged over, a note
    "accent-soft": { light: "#e3effb", dark: "#253442" },
    drop: { light: "#d6e7f9", dark: "#223d58" },
    note: { light: "#eef5fc", dark: "#212c37" },
    // lines of 3:1 on the surfaces: a menu's groups, an empty zone while something is dragged
    rule: { light: "#808080", dark: "#858585" },
    "drop-border": { light: "#8a8a8a", dark: "#7a7a7a" },
    // subtotals and grand totals
    total: { light: "#f5f6f8", dark: "#262626" },
    "total-strong": { light: "#eaecef", dark: "#303030" },
    // the card of a filter that shows nothing: pale, so the text and --pk-danger both read on it
    "danger-soft": { light: "#fdecea", dark: "#3a1f1d" },
    // the slice "Other (n)": a grey, so it is no series. On a dark screen darker than --pk-muted, which
    // would stand out more than the slices it stands behind
    "chart-other": { light: "var(--pk-muted)", dark: "#6b7280" },
    // "Show me" of the help: an orange that no control has, so its ring is not taken for the focus ring
    "guide-ring": { light: "#b54a00", dark: "#ffa65c" },
    "guide-card-border": { light: "#b54a00", dark: "#ffa65c" },
    // what lies behind a menu, a sheet, the drawer or "Show me": dimmed, so transparent
    "guide-dim": { light: "rgb(10 14 22 / 0.3)", dark: "rgb(0 0 0 / 0.5)" },
    scrim: { light: "rgb(10 14 22 / 0.32)", dark: "rgb(0 0 0 / 0.5)" },
    "scrim-light": { light: "rgb(10 14 22 / 0.18)", dark: "rgb(0 0 0 / 0.3)" }
});

/**
 * pivotkit's own colours that are no token, by their name in pivotkit-core's defaults.js: the same in both
 * themes, since what is under them is a series colour or paper.
 */
export const DRAWN = Object.freeze({
    /** Light text on a treemap's tile. */
    tileText: "#ffffff",
    /** Dark text on a tile. The standard's text (#212121) is below 4.5:1 on some series colours. */
    tileTextDark: SHARED["on-fill"].light,
    /** The last resort for text on a colour of the host's own: one of black and white always reads. */
    EXTREME_INKS: ["#000000", "#ffffff"],
    /** What a workbook has behind a cell's colour. */
    PAPER: "#ffffff"
});

const colourOf = ({ shared, own }) => ({ ...SHARED[shared], ...own });
const { series, scales, interface: ui, page, ...single } = ROLES;
const coloursOf = (/** @type {Record<string, any>} */ roles) => Object.fromEntries(Object.entries(roles).map(([name, role]) => [name, colourOf(role)]));

/** The value of every role, light and dark. */
export const COLOURS = Object.freeze({
    series: series.map(colourOf),
    interface: { ...coloursOf(ui), ...OWN },
    page: coloursOf(page),
    .../** @type {Record<"amountLow" | "amountHigh" | "axis" | "danger" | "warningText", { light: string, dark: string }>} */ (coloursOf(single)),
    scales: Object.fromEntries(
        Object.entries(scales).map(([name, { shared, former }]) => [name, { light: shared.map((s) => SHARED[s].light), dark: shared.map((s) => SHARED[s].dark), former }])
    )
});
