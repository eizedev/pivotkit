/* Which names of number fields say that the field is an identifier, to be counted and not summed. */

/** The last word of a field's name that makes a number field an identifier ("ID", "Order No", "asset_nr", "Serial #"). */
const IDENTIFIER_WORDS = Object.freeze(["id", "nr", "no", "number", "key", "#"]);

/**
 * Whether a field's name says it is an identifier: its last word is ID, Nr, No, Number, Key or "#",
 * in any case. Words are split at a space, "_", "-", ".", "/", ":", a change from a small letter to
 * a capital ("CustomerId", "CustomerID"), before the last capital of a run followed by a small letter
 * ("HTTPId" as "HTTP Id") and from a letter to a digit; a "#" is a word of its own
 * ("Serial#" as "Serial #"). Before the last word is read, a part in parentheses at the end ("ID
 * (Asset)") and digits at the end ("userID2") are left out. "Paid", "PAID" and "UUID" are one word,
 * not one ending in "id"; "Number of items" ends in "items". A number field named so is counted, not
 * summed: by the report's field list (pivotkit-react) and by viewFromLayout and suggestLayout.
 * @param {string} name
 */
export function isIdentifierName(name) {
    const words = String(name)
        .replace(/(\s*\([^()]*\))+\s*$/, "")
        .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replace(/([A-Za-z])(\d)/g, "$1 $2")
        .replace(/#/g, " # ")
        .split(/[\s_.\-/:()]+/)
        .filter(Boolean);
    while (words.length > 1 && /^\d+$/.test(words[words.length - 1])) {
        words.pop();
    }
    const last = words[words.length - 1];
    return last !== undefined && IDENTIFIER_WORDS.includes(last.toLowerCase());
}
