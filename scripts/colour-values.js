// The default colours that mean the same in every pivotkit package, each for the light and the dark
// theme. This is the one place to change them: `node scripts/colours.js` writes them into the packages,
// and tests/colours.test.js fails for a copy that differs.
//
// A colour is chosen by its job, then the shared value is taken (docs/decisions/0032). SHARED is the
// standard; ROLES says what pivotkit uses each value for. A role that needs another value has it in
// `own`, with the reason in `why`: the theming page lists the same differences for readers. The
// interface's surfaces, greys, accent and zone colours are not shared: they stay in pivotkit-react's tokens.css.

/**
 * The shared standard, by its own names. The PowerShell Universal components keep the same values in
 * shared/css/base-values.css (the two directions in their chart module's themes.js) of
 * https://github.com/eizedev/powershell-universal-components.
 */
export const SHARED = Object.freeze({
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
    // a status, as a fill or a line; danger is the text of an error
    "status-good": { light: "#157554", dark: "#31bf6a" },
    "status-warning": { light: "#d97d00", dark: "#fb8c00" },
    "status-bad": { light: "#c62828", dark: "#e53935" },
    danger: { light: "#c62828", dark: "#ef9a9a" }
});

export const ROLES = Object.freeze({
    /** The series of a chart, in this order. Another one also needs its token in each file and CHART_COLORS. */
    series: ["type-1", "type-2", "type-3", "type-4", "type-5", "type-6", "type-7", "type-8", "type-9", "type-10", "type-11", "type-12"].map((shared) => ({ shared })),
    /**
     * An amount: heatmaps and the colour scale of the theme. It ends at the third step: a table mixes the
     * colour into its surface under text, and the standard's fourth is too strong or too pale there. A chart's heatmap
     * blends the same two, so table and chart have one scale.
     */
    amountLow: { shared: "amount-1" },
    amountHigh: { shared: "amount-3" },
    /** Text and icons of an error or a removal. */
    danger: { shared: "danger" },
    /** Text of a warning. */
    warningText: { shared: "status-warning", own: { light: "#9a5700" }, why: "as text on white the shared orange has 3.05:1, and text needs 4.5:1" },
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

const colourOf = ({ shared, own }) => ({ ...SHARED[shared], ...own });
const { series, scales, ...single } = ROLES;

/** The value of every role, light and dark. */
export const COLOURS = Object.freeze({
    series: series.map(colourOf),
    .../** @type {Record<"amountLow" | "amountHigh" | "danger" | "warningText", { light: string, dark: string }>} */ (
        Object.fromEntries(Object.entries(single).map(([name, role]) => [name, colourOf(role)]))
    ),
    scales: Object.fromEntries(
        Object.entries(scales).map(([name, { shared, former }]) => [name, { light: shared.map((s) => SHARED[s].light), dark: shared.map((s) => SHARED[s].dark), former }])
    )
});
