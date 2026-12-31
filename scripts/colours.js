// Writes the shared default colours of colour-values.js into the packages that keep a copy, since each
// is installed on its own:
//   packages/pivotkit-react/src/styles/tokens.css   the light and the dark tokens
//   packages/pivotkit-report/src/tokens.js          LIGHT_TOKENS and DARK_TOKENS
//   packages/pivotkit-core/src/defaults.js          DEFAULT_THEME, light
//   packages/pivotkit-core/src/scales.js            SCALES, the built-in colour scales
// Only the values change; the lines and their comments stay as they are. tests/colours.test.js checks
// that the committed files are what this script writes.
//
//   node scripts/colours.js
import { readFileSync, writeFileSync } from "node:fs";
import { COLOURS } from "./colour-values.js";
import { isMain } from "./is-main.js";

/** The --pk-* tokens of the shared colours, with their values. */
export const COLOUR_TOKENS = Object.freeze({
    "--pk-heat-low": COLOURS.amountLow,
    "--pk-heat-high": COLOURS.amountHigh,
    "--pk-danger": COLOURS.danger,
    "--pk-warn": COLOURS.warningText,
    ...Object.fromEntries(COLOURS.series.map((colour, i) => [`--pk-chart-${i + 1}`, colour]))
});

/** The tokens a printed report has too: it shows no error and no warning text. */
const REPORT_COLOUR_TOKENS = Object.keys(COLOUR_TOKENS).filter((name) => !["--pk-danger", "--pk-warn"].includes(name));

/**
 * `text` with what `pattern` matches after `from` replaced. Fails when it is not there, so a renamed or
 * a missing line is noticed.
 * @param {string} text
 * @param {string} from  the start of the block, `end` its end
 * @param {string} end
 * @param {RegExp} pattern  its first group stays, its second is the value
 * @param {string} value
 */
function replaceIn(text, from, end, pattern, value) {
    const start = text.indexOf(from);
    const stop = text.indexOf(end, start);
    const block = text.slice(start, stop);
    if (start < 0 || stop < 0 || !pattern.test(block)) throw new Error(`no ${pattern.source} in the block "${from}"`);
    return text.slice(0, start) + block.replace(pattern, `$1${value}`) + text.slice(stop);
}

/**
 * The tokens `names` written into a file's light and dark block.
 * @param {string} text
 * @param {string[]} names
 * @param {{ light: string, dark: string }} blocks  how each block starts
 * @param {string} end
 * @param {(name: string) => RegExp} line  finds a token's value
 */
function withTokens(text, names, blocks, end, line) {
    for (const name of names) {
        for (const theme of /** @type {const} */ (["light", "dark"])) text = replaceIn(text, blocks[theme], end, line(name), COLOUR_TOKENS[name][theme]);
    }
    return text;
}

/** The lines of pivotkit-core's SCALES: a scale each, its tones as frozen lists. */
const scaleLines = () =>
    Object.entries(COLOURS.scales)
        .map(([name, tones]) => `    ${name}: Object.freeze({ ${Object.entries(tones).map(([key, list]) => `${key}: ${JSON.stringify(list).replaceAll(",", ", ")}`).join(", ")} })`)
        .join(",\n");

/** Each file that holds a copy, and its text with the shared colours in it. */
const COPIES = Object.freeze({
    "packages/pivotkit-react/src/styles/tokens.css": (text) =>
        withTokens(text, Object.keys(COLOUR_TOKENS), { light: ":where(.pk-root) {", dark: ':where(.pk-root[data-pk-theme="dark"]) {' }, "\n}", (name) => new RegExp(`(${name}: )([^;]+)`)),
    "packages/pivotkit-report/src/tokens.js": (text) =>
        withTokens(text, REPORT_COLOUR_TOKENS, { light: "LIGHT_TOKENS = ", dark: "DARK_TOKENS = " }, "\n});", (name) => new RegExp(`("${name}": ")([^"]*)`)),
    "packages/pivotkit-core/src/defaults.js": (text) => {
        const theme = ["DEFAULT_THEME = ", "\n});"];
        const scale = replaceIn(text, theme[0], theme[1], /(colorScale: Object\.freeze\(\[")([^\]]*)(?="\])/, `${COLOURS.amountLow.light}", "${COLOURS.amountHigh.light}`);
        return replaceIn(scale, theme[0], theme[1], /(dataBar: ")([^"]*)/, COLOURS.series[0].light);
    },
    "packages/pivotkit-core/src/scales.js": (text) => replaceIn(text, "const SCALES = ", "\n});", /(Object\.freeze\(\{)([^]*)/, `\n${scaleLines()}`)
});

/** The files that hold a copy, each with its committed text, the text this script writes and how it writes. */
export function colourCopies() {
    return Object.entries(COPIES).map(([file, write]) => {
        const url = new URL(`../${file}`, import.meta.url);
        const committed = readFileSync(url, "utf8");
        return { file, url, committed, written: write(committed), write };
    });
}

if (isMain(import.meta.url)) {
    for (const { file, url, committed, written } of colourCopies()) {
        if (written !== committed) writeFileSync(url, written);
        console.log(`${file}${written === committed ? ": up to date" : ""}`);
    }
}
