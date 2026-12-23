/*
 * What is wrong with a text that is no valid JSON, for the JSON reader and, through
 * pivotkit-core/internal, for the other packages. A file of its own: the reader is a chunk loaded on
 * demand, and a bundler pulls all of it into whatever imports one of its names.
 */

/** An engine's message that says what is wrong and where, and quotes nothing of the text. */
const PLACE_SAID = /(?:position \d+(?: \(line \d+ column \d+\))?|of the JSON data|end of JSON input)$/;
/** A part of a JSON text; a bracket, comma or colon only where a value can follow. */
const PART = /[\s\]}]+|[[{](?!\s*[,:])|[,:](?!\s*[,:\]}])|-?\d[\d.eE+-]*|true|false|null|"(?:[^"\\]|\\.)*"/y;

/**
 * What is wrong with a text JSON.parse refused, and where. Other engine messages than PLACE_SAID quote
 * the text and give no place ("Unexpected token 'A', "AKIA..." is not valid JSON"): the first
 * character that is no part of a JSON text then says it.
 * @param {string} text
 * @param {string} said  the engine's message
 */
export function whatIsWrong(text, said) {
    if (PLACE_SAID.test(said)) return ` (${said})`;
    let at = 0;
    try {
        for (PART.lastIndex = 0; PART.test(text); ) at = PART.lastIndex;
    } catch {
        // a string of many million characters is too long for the expression: no place then
        return "";
    }
    const lines = text.slice(0, at).split("\n");
    return at < text.length ? ` (unexpected ${JSON.stringify(text[at])} at line ${lines.length} column ${lines[lines.length - 1].length + 1})` : "";
}
