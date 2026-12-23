/*
 * How LibreOffice Calc reads a CSV file, after its source (sc/source/ui/docshell/impex.cxx: ReadCsvLine,
 * ScanNextFieldFromString, lcl_ScanString, lcl_isFieldEndQuote). A file is not always as well formed as
 * its quotes say, so LibreOffice ends a quoted field only where a field can end: before a separator,
 * before blanks and a separator, or at the line's end. A field without such an end is no quoted field:
 * its opening quote is text, and the separators behind it split.
 *
 * Left out: the detection of a separator the person did not choose. It adds "," ";" or a tab to the
 * separators, so reading with several separators covers it.
 */

const isSeparator = (char, separators) => char !== undefined && separators.includes(char);
const isFieldEnd = (char, separators) => char === undefined || separators.includes(char);

/** Whether the quote at `at` ends a quoted field (lcl_isFieldEndQuote). */
function endsField(text, at, separators) {
    let next = at + 1;
    if (text[next] === " " && separators.includes(" ")) {
        return true;
    }
    while (text[next] === " ") {
        next++;
    }
    return isFieldEnd(text[next], separators);
}

/** The file's lines, one with a line break inside quotes as one line (ReadCsvLine). */
function linesOf(file, separators) {
    const physical = file.split(/\r\n|\r|\n/);
    const lines = [];
    for (let next = 0; next < physical.length; ) {
        let text = physical[next++];
        let quotes = 0;
        // what the last quote was: "start", "end", the "first" or "second" of a doubled one, "unknown"
        let last = "end";
        let atFieldStart = true;
        let opened = { length: text.length, next };
        for (let at = 0; ; ) {
            for (; at < text.length; at++) {
                const isQuote = text[at] === '"';
                if (isQuote && atFieldStart) {
                    quotes++;
                    last = "start";
                    atFieldStart = false;
                    opened = { length: text.length, next };
                } else if (isQuote && last !== "end") {
                    if (quotes % 2 === 0) last = text[at - 1] === '"' ? "second" : "start";
                    else if (text[at + 1] === '"') last = "first";
                    else last = endsField(text, at, separators) ? "end" : "unknown";
                    if (last !== "unknown") quotes++;
                } else if (!isQuote && last === "end") {
                    atFieldStart = isSeparator(text[at], separators) || (atFieldStart && text[at] === " ");
                }
            }
            if (quotes % 2 === 0 || last === "unknown" || next >= physical.length) break;
            text += `\n${physical[next++]}`;
        }
        if (quotes % 2 === 1) {
            // the quoted field never ends: only the line it starts in belongs to it
            text = text.slice(0, opened.length);
            next = opened.next;
        }
        lines.push(text);
    }
    return lines;
}

/** The text of the quoted field that starts at `open` and the place after it, or undefined when it never ends (lcl_ScanString). */
function quotedField(text, open, separators) {
    let value = "";
    for (let at = open + 1; at < text.length; at++) {
        if (text[at] === '"') {
            if (text[at + 1] === '"') at++;
            else if (endsField(text, at, separators)) return { value, end: at + 1 };
        }
        value += text[at];
    }
    return undefined;
}

/** The fields of one line (ScanNextFieldFromString). */
function fieldsOf(text, separators) {
    const fields = [];
    for (let at = 0; at < text.length; at++) {
        let quote = at;
        while (text[quote] === " " && !separators.includes(" ")) quote++;
        const quoted = text[quote] === '"' ? quotedField(text, quote, separators) : undefined;
        const from = quoted ? quoted.end : text[quote] === '"' ? quote : at;
        at = from;
        while (!isFieldEnd(text[at], separators)) at++;
        fields.push((quoted?.value ?? "") + text.slice(from, at));
    }
    return fields;
}

/**
 * The cells LibreOffice reads from a file.
 * @param {string} file
 * @param {string} separators  the characters it splits at
 * @returns {string[]}
 */
export const libreOfficeCells = (file, separators) => linesOf(file, separators).flatMap((line) => fieldsOf(line, separators));
