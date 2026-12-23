/*
 * How much of the data a message shows: names and one cell value, cut.
 */

/** A cell value in a message (what made a column text, a sign of a pivot result): at most this many characters. */
export const VALUE_LENGTH = 20;

/** Text cut to `max` characters with "…". */
export const cut = (text, max) => {
    const chars = Array.from(String(text));
    return chars.length > max ? `${chars.slice(0, max).join("")}…` : chars.join("");
};
