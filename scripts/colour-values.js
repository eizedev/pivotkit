// The default colours that mean the same in every pivotkit package, by what they are for, each for the
// light and the dark theme. This is the one place to change them: `node scripts/colours.js` writes them
// into the packages, and tests/colours.test.js fails for a copy that differs.
//
// They are the colours of the PowerShell Universal modules, so a report and the charts beside it look
// alike. Their source is shared/css/base-values.css in
// https://github.com/eizedev/powershell-universal-components, whose name for each value stands beside
// it. A value of pivotkit's own says why. The surfaces, greys, accent and zone colours are not shared:
// they stay in pivotkit-react's tokens.css.

export const COLOURS = Object.freeze({
    /** The series of a chart, in this order (type-1 to type-8). Another one here also needs its token in each file and CHART_COLORS. */
    series: [
        { light: "#1771be", dark: "#71b7ff" },
        { light: "#d97d00", dark: "#ffbc82" },
        { light: "#00a781", dark: "#2dac88" },
        { light: "#b83186", dark: "#f881c4" },
        { light: "#933428", dark: "#da6134" },
        { light: "#492599", dark: "#8a74e5" },
        { light: "#b280d0", dark: "#e4c7f7" },
        { light: "#817443", dark: "#c2a300" }
    ],
    /** An amount, from little (amount-1) to much (amount-3): heatmaps and the colour scale of the theme. */
    amountLow: { light: "#e6eff8", dark: "#24303c" },
    amountHigh: { light: "#1771be", dark: "#4c93d6" },
    /** Text and icons of an error or a removal (danger). */
    danger: { light: "#c62828", dark: "#ef9a9a" },
    /**
     * Text of a warning. Own values: the shared status-warning is for fills and lines, and as text it
     * has too little contrast. These are its orange, dark enough for text, and type-2 of the dark theme.
     */
    warningText: { light: "#9a5700", dark: "#ffbc82" },
    /**
     * The built-in colour scales, low to high, by the name pivotkit-react's menu and labels use:
     * blueorange and bluered of the modules' charts (Components/themes.js there). `former` is `light` of
     * earlier versions: a view that stores it is drawn in today's tones.
     */
    scales: {
        blueOrange: { light: ["#1771be", "#e4e6e9", "#d97d00"], dark: ["#4c93d6", "#3a3d42", "#f09a3e"], former: ["#2a78d6", "#f2f2f2", "#eb6834"] },
        blueRed: { light: ["#1771be", "#e4e6e9", "#c8372d"], dark: ["#4c93d6", "#3a3d42", "#e8605a"], former: ["#2a78d6", "#f2f2f2", "#e34948"] },
        // own values, the modules have no such scale: the red and green of their status colours
        redGreen: { light: ["#c8372d", "#e4e6e9", "#00a781"], dark: ["#e53935", "#3a3d42", "#31bf6a"], former: ["#e34948", "#f2d16b", "#1baf7a"] }
    }
});
