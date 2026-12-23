/*
 * The characters an export writes, counted while it writes them (`limits.exportText`). A long text is
 * in memory once however many cells show it; the file holds it once per cell, so a small workbook can
 * make a file of gigabytes. Each writer counts a cell's text after quoting or escaping, before the
 * cells become one text.
 */

import { checkLimit } from "./errors.js";
import { resolveLimits } from "./limits.js";

/**
 * A function that counts a text a writer adds and gives it back; over `limits.exportText` in all it
 * throws LIMIT_EXCEEDED.
 * @param {{ limits?: Partial<import("./limits.js").Limits> }} options  the writer's options
 * @returns {(text: string) => string}
 */
export function exportCounter(options) {
    const max = resolveLimits(options).exportText;
    let written = 0;
    return (text) => {
        written += text.length;
        checkLimit("exportText", written, max, "characters in the cells of the export");
        return text;
    };
}
