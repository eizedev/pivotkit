/*
 * Whether a number format shows a date or a time. Excel stores both as numbers, so the format is all
 * that tells them from other numbers.
 *
 * Not part of the public API.
 */

/** The formats every Excel has without writing them down, in any language: from id, to id. */
const BUILT_IN = [[14, 22], [27, 36], [45, 47], [50, 58], [71, 81]];
/** Ids below this one are Excel's own, whatever a workbook says they mean. */
const FIRST_CUSTOM = 100;
/**
 * The letters of a date's parts, which may follow each other at once (yyyymmdd): year (e in East Asian
 * formats, b in Thai ones), era (g), month or minute, day (aaa in Japanese formats), hour, second, am/pm.
 */
const DATE_WORD = /^[yebgmdahsp]+$/;
/** A condition: which section a number takes depends on the number. */
const CONDITION = /\[[<>=]/;

/** What stays of a section of a format, its literal text gone, without colours, conditions and languages. */
const words = (section) => section
    // the fraction of a second: ss.000
    .replace(/(\[?[smhd]{1,2}\]?)[.,]00?0?/g, "$1")
    // elapsed time: [h]:mm
    .replace(/\[([smhd]{1,2})\]/g, "$1")
    .replace(/\[[^\]]*\]/g, "")
    .split(/[^a-z0#?%]+/)
    .filter((word) => word !== "");

/** Whether a section of a format holds the parts of a date only. */
const isDateSection = (section) => {
    const parts = words(section);
    return parts.length > 0 && parts.every((word) => DATE_WORD.test(word));
};

/**
 * Whether a format shows a date: by its first section, which a positive number takes, and every date is
 * one. With a condition, by any section. A negative number takes the second section, if there is one:
 * where that shows a number, it is no date.
 */
const isDateCode = (code, negative) => {
    const sections = code.toLowerCase().replace(/\\./g, " ").replace(/"[^"]*"/g, " ").split(";");
    if (CONDITION.test(sections[0])) return sections.some(isDateSection);
    const own = negative && sections.length > 1 ? words(sections[1]) : [];
    return isDateSection(sections[0]) && (own.length === 0 || isDateSection(sections[1]));
};

/**
 * @param {number} id
 * @param {string | undefined} code  the workbook's code for it
 * @param {boolean} [negative]  for a negative number
 */
export const isDateFormat = (id, code, negative = false) => BUILT_IN.some(([from, to]) => id >= from && id <= to) || (id >= FIRST_CUSTOM && code !== undefined && isDateCode(code, negative));
