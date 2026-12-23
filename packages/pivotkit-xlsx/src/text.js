/*
 * Text as an XML part and a cell write it, decoded.
 *
 * Not part of the public API.
 */

const NAMED = Object.freeze({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" });

/** Raw XML text with the five named entities and character references decoded; any other `&name;` stays. */
export function decodeXml(raw) {
    if (!raw.includes("&")) return raw;
    return raw.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|(amp|lt|gt|quot|apos));/gi, (_, hex, decimal, name) => {
        if (name) return NAMED[name.toLowerCase()];
        const code = hex ? parseInt(hex, 16) : Number(decimal);
        return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    });
}

/**
 * The text of a cell or a sheet's name with Excel's own escapes decoded (ST_Xstring in ECMA-376), once
 * from left to right: `_x000D_` is a carriage return, `_x005F_x0041_` the text `_x0041_`.
 */
export function decodeEscapes(text) {
    return text.includes("_x") ? text.replace(/_x([0-9A-Fa-f]{4})_/g, (_, hex) => String.fromCharCode(parseInt(hex, 16))) : text;
}

/**
 * A text that is kept, as a copy of its own: V8 makes a part of 13 characters or more a view of the whole,
 * so one short text would keep a megabyte of the file's XML in memory for as long as the table lives.
 */
export const ownText = (text) => (text.length < 13 ? text : ` ${text}`.slice(1));

/** A row, a shared string or a format as a workbook numbers it: decimal digits only. NaN for any other text. */
export function parseIndex(text) {
    const written = text.trim();
    return /^\d+$/.test(written) ? Number(written) : NaN;
}

/** A column's letters: 1 is A, 27 is AA. */
export function columnLetters(column) {
    let letters = "";
    for (let n = column; n > 0; n = Math.floor((n - 1) / 26)) letters = String.fromCharCode(65 + ((n - 1) % 26)) + letters;
    return letters;
}
