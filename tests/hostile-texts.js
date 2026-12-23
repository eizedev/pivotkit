// Long texts for every place where a text from outside reaches code: a pattern that can match a text in
// more than one way, or a search that starts again at each character, takes seconds for one of them.
import assert from "node:assert/strict";
import { cpuClock } from "./cpu-time.js";

const LENGTH = 100_000;
/** What one text may cost, in ms of CPU: read once it takes a few, read again from each character many seconds. */
const MOST = 1_500;

const PIECES = ["1", "0", "12.", "1,", "1e", " ", "\t", "\n", "+", "-", "(", ")", "[", "]", "[h", '"', "'", "a", "y", "Z", "A1", "_x", "_x0041_", "&", "&#1", "&amp;", "\\", "/", ":", ";", ".", "ss.0", "2020-01-01T", "\u202e", "\u00e4"];

/** Each piece repeated, alone, after a digit, and with a last character that fits nothing before it. */
const TEXTS = PIECES.flatMap((piece) => {
    const long = piece.repeat(Math.ceil(LENGTH / piece.length));
    return [[piece, long], [`1 and ${piece}`, `1${long}`], [`${piece} and !`, `${long}!`]];
});

/**
 * Gives `work` every text and checks what each one costs. It may refuse a text with an error of
 * pivotkit (one with a code); any other error fails.
 * @param {string} place  where the text stands, for the message
 * @param {(text: string) => () => unknown} work  prepares the text and returns what to measure
 */
export async function readsHostileTexts(place, work) {
    for (const [name, text] of TEXTS) {
        const run = work(text);
        const cpu = cpuClock();
        try {
            await run();
        } catch (error) {
            assert.ok(typeof error.code === "string" && error.name === "PivotkitError", `${place}, ${JSON.stringify(name)}: ${error}`);
        }
        const used = Math.round(cpu());
        assert.ok(used < MOST, `${place}, ${JSON.stringify(name)} repeated: ${used} ms of CPU`);
    }
}
