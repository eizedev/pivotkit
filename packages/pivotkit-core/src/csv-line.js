/*
 * One line of a CSV or TSV export: which cells are quoted, and which text gets a leading ' because a
 * spreadsheet would run it as a formula (CSV injection).
 *
 * The program that opens a file need not split it at the file's separator: a German Excel splits a
 * file written with "," at ";". To such a program every separator and line break inside a text can
 * start a cell. The quotes of the file do not help there:
 *
 * - a quote opens a quoted cell only at the start of a cell, and
 * - LibreOffice ends a quoted cell only before one of its separators or at the line's end. Without
 *   such an end it reads the opening quote as text and splits behind it. So not even the first cell of
 *   a line is safe in quotes: ";=1;",x has a cell =1.
 *
 * So three rules hold for a guarded file (guardedLine), whichever of SEPARATORS the program splits at:
 *
 * 1. A text that starts a formula gets a ' (neutralizeFormula). A number does not: it is data.
 * 2. Inside a text, a cell can start only for a program that splits elsewhere. There a ' stands where
 *    it is needed and not before every "+" and "-": before "=", and before + - @ when that cell could
 *    act as a formula (mayAct). "Anna; +49 30 123" and a list of "- Milk" stay as they are. At the
 *    file's own separator quotes do it: a program that splits there reads them. A text whose closing
 *    quote would open a cell gets a ' at its end ("a,;"): that cell would take in the lines after it,
 *    and the quotes of rule 3 would open where they should close.
 *    The only cell of a line needs none, unless it holds a line break: every program is inside its
 *    quotes from the line's start to its end.
 * 3. When the first cell of a line is a negative number, the texts after it are quoted: "-5,2+A1" is
 *    one cell to a program that splits at ";", and may be read as a formula. -5,"2+A1" is none. Excel
 *    for Mac shows both as text; the quotes cost nothing.
 *
 * A copy for the clipboard keeps rule 1 alone (tsvLine): it is also pasted into mails and chats, where
 * every ' and every quote is seen.
 */

/** The characters a spreadsheet may split at, whatever the file was written with. */
const SEPARATORS = ",;|\t";

// what a spreadsheet may skip before a formula: whitespace, control characters and invisible ones
const SKIPPED = String.raw`\s\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}`;
const LEADING_SKIPPED = new RegExp(`^[${SKIPPED}]+`, "u");

// a number as a locale writes it: a sign, a currency symbol before or after, digits with the group
// separators of the locales (. , ' ’ and the spaces), an exponent, a percent sign
const NUMBER = String.raw`[+\-\u2212]?\p{Sc}?\d[\d.,'\u2019\u00a0\u202f ]*(?:[eE][+\-]?\d+)?(?:%|\p{Sc})?`;
// one, or a range like the bin label "-10 – 0"
const NUMBERS = new RegExp(`^${NUMBER}(?:\\s\u2013\\s${NUMBER})?$`, "u");

/**
 * Text that needs no look at the rules: it starts with a visible letter or a digit and holds none of
 * SEPARATORS, no quote and no line break. A shortcut for most cells.
 */
const HARMLESS = /^(?!\p{Default_Ignorable_Code_Point})[\p{L}\d][\p{L}\d ._:/()-]*$/u;

/**
 * The places in a text where a separator or a line break starts a cell: what a spreadsheet skips there
 * and the character after it, if it may start a formula. Everything skipped belongs to the match, so a
 * long run of separators is read once.
 */
const CELL_STARTS = new RegExp(`([${SEPARATORS}\\r\\n][${SKIPPED}"]*)([=+\\-@]|[^\\x00-\\x7f])?`, "gu");
/** A text after which another program starts a cell. From each tab it reads to the next one only. */
const ENDS_AT_SEPARATOR = new RegExp(`[${SEPARATORS}](?:(?!\\t)[${SKIPPED}])*$`, "u");

/**
 * A text from its first visible character on. A compatibility form (＝ ＠ ＋ －, ﹦ ...) there is read as its
 * ASCII character, digits too.
 */
function visibleOf(text) {
    const visible = text.replace(LEADING_SKIPPED, "");
    return visible.charCodeAt(0) > 0x7f ? visible.normalize("NFKC").replace(LEADING_SKIPPED, "") : visible;
}

/**
 * Whether a spreadsheet may read a formula, or a signed number the next cells continue, from here on.
 * The minus sign − counts as a precaution. At a text's start it does not (neutralizeFormula).
 */
const mayRun = (visible) => /^[=+\-@\u2212]/.test(visible);

const INVISIBLE = /(?!\s)[\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}]/gu;

/**
 * Whether a formula could do more than compute with what the sheet holds: call a function (a name
 * before a "(", so not "+49 (0)30"), start a program (DDE's "|"), or read another sheet or file ("!",
 * "[", LibreOffice's "#").
 */
const mayAct = (text) => /[\p{L}_][\p{M}\p{N}.]*\s*\(|[|![#]/u.test(text.normalize("NFKC").replace(INVISIBLE, ""));

/**
 * Prefixes text a spreadsheet would run as a formula with a ':
 *
 * - text starting with a tab or a carriage return;
 * - text whose first visible character is = or @, also in a compatibility form such as the full-width
 *   ＝ or a superscript ⁼;
 * - text whose first visible character is + or -, unless the whole text is a number as a locale writes
 *   it ("-5%", "-1.234,5", "-1’234.5", "-€1.50") or a number range like the bin label "-10 – 0". A '
 *   would make text of a number. An expression such as "-2+3" or "-$A$1" is guarded.
 *
 * The minus sign − starts none: many locales write negative numbers with it, also with a unit
 * ("−1,2 milj."), and no spreadsheet was seen running it as a formula.
 * @param {string} text
 */
export function neutralizeFormula(text) {
    const start = visibleOf(text);
    const formula = /^[\t\r]/.test(text) || (/^[=+\-@]/.test(start) && !NUMBERS.test(start));
    return formula ? `'${text}` : text;
}

/** A text in quotes. */
const inQuotes = (text) => `"${text.replace(/"/g, '""')}"`;

const HOLDS_SEPARATOR = new RegExp(`[${SEPARATORS}]`);
/**
 * Whether the only cell of a line needs quotes: a file of one column holds no separator, so a reader
 * that guesses it would take the comma of "1,5" for one.
 * @param {string[]} cells
 */
const splitsAlone = (cells) => cells.length === 1 && HOLDS_SEPARATOR.test(cells[0]);

/** The cells as one line, quoted where the format needs it: at the separator, a quote or a line break. */
const quotedLine = (cells, separator) => cells.map((text) => (/["\r\n]/.test(text) || text.includes(separator) ? inQuotes(text) : text)).join(separator);

/**
 * The cells as one line of a file, with every text as it is.
 * @param {string[]} cells
 * @param {string} separator
 * @returns {string}
 */
export const plainLine = (cells, separator) => (splitsAlone(cells) ? inQuotes(cells[0]) : quotedLine(cells, separator));

/** The cells as one line for the clipboard. */
export const tsvLine = (cells) => quotedLine(cells.map(neutralizeFormula), "\t");

/**
 * Reads the line as a program that splits elsewhere does, past the end of a text into the next cells.
 * @param {string[]} cells
 * @param {string} separator
 * @returns {(c: number, at: number, end: string) => string}  from place `at` of cell `c` up to `end`,
 *   a line break or the end of the line
 */
function readerOf(cells, separator) {
    // made when a text needs it: few do
    let line;
    const starts = [];
    return (c, at, end) => {
        if (line === undefined) {
            line = cells.join(separator);
            let start = 0;
            for (const cell of cells) {
                starts.push(start);
                start += cell.length + separator.length;
            }
        }
        const from = starts[c] + at;
        const to = line.indexOf(end, from);
        return line.slice(from, to < 0 ? undefined : to).split(/[\r\n]/, 1)[0];
    };
}

/**
 * The first line of a file, guarded as guardedLine does and against two starts a spreadsheet reads as
 * more than a text:
 *
 * - "sep=;" is an instruction: the separator of the file. LibreOffice reads it in quotes too, so the
 *   text gets a '.
 * - "ID" as the first two bytes says SYLK, another format, and Excel reports a broken file. A byte
 *   order mark or a quote before it prevents that.
 * @param {string[]} texts  the line's cells
 * @param {string} separator
 * @param {boolean} bom  whether the file starts with a byte order mark
 * @returns {string}
 */
export function guardedFirstLine(texts, separator, bom) {
    if (!texts.length) {
        return ""; // data without columns
    }
    const [first, ...others] = texts;
    const cells = [/^sep=/i.test(visibleOf(first)) ? `'${first}` : first, ...others];
    return guardedLine(cells, separator, !bom && first.startsWith("ID"));
}

/**
 * The cells as one line of a file, without its line break, guarded against formulas. The file's first
 * line is guardedFirstLine's.
 * @param {string[]} cells  numbers and texts as they are to be read; "" for a blank
 * @param {string} separator
 * @param {boolean} [quoteFirst]  the first cell in quotes, whatever it holds
 * @returns {string}
 */
export function guardedLine(cells, separator, quoteFirst = false) {
    // Whether a program that splits elsewhere may be at the start of a cell before this one: at the
    // start of the line, and with a tab between the cells, which it skips, also after blanks or after
    // a text that ends with one of its separators.
    let atStart = true;
    const separatorIsBlank = !visibleOf(separator);
    // whether such a program reads a signed number there, which the next cells would continue
    let afterNumber = false;
    const read = readerOf(cells, separator);
    const quotesFirst = quoteFirst || splitsAlone(cells);
    const written = cells.map((cell, c) => {
        const mustQuote = quotesFirst && c === 0;
        if (HARMLESS.test(cell) && !cell.includes(separator) && !mustQuote) {
            atStart = false;
            return afterNumber && !NUMBERS.test(cell) ? `"${cell}"` : cell;
        }
        const text = neutralizeFormula(cell);
        const breaks = /[\r\n]/.test(text);
        const quoted = mustQuote || breaks || text.includes('"') || text.includes(separator) || (afterNumber && text !== "" && !NUMBERS.test(text));
        // whether the cell that starts after `before`, for a program that splits at one of its
        // characters, runs as a formula that needs a '
        const runs = (before, next, at) => {
            const visible = visibleOf(next);
            if (!mayRun(visible) || visible[0] === "=") {
                return mayRun(visible);
            }
            return [...new Set(before)].some((char) => /[\r\n]/.test(char) || (SEPARATORS.includes(char) && (char !== separator || breaks)) ? mayAct(read(c, at, char)) : false);
        };
        const guarded = text.replace(CELL_STARTS, (match, before, next, at) => {
            // At the file's own separator quotes do it, with two exceptions: some programs end a line
            // inside quotes, and one that splits at the ";" of "; " finds a blank before the quote.
            const splits = breaks || separator.length > 1 || /[,;|\t]/.test(before.replaceAll(separator, ""));
            const end = at + match.length;
            // the place after `next` in the cell: `text` may be one ' longer
            const needed = next ? () => runs(before, next, end - (text.length - cell.length)) : () => quoted && end === text.length && (cells.length > 1 || breaks);
            return splits && needed() ? `${before}'${next ?? ""}` : match;
        });
        const visible = visibleOf(text);
        afterNumber ||= atStart && mayRun(visible);
        atStart = separatorIsBlank && ((atStart && !visible) || (!quoted && ENDS_AT_SEPARATOR.test(text)));
        return quoted ? inQuotes(guarded) : guarded;
    });
    return written.join(separator);
}
