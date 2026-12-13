/*
 * The calendar order of a text column of month or day names (#1297): "Jan, Feb, Mar" instead of
 * "Apr, Feb, Jan". encode() gives such a column this order, and a field without a sort of its own
 * sorts in it. Fixed name tables, not Intl: the names a runtime's ICU data writes differ between
 * versions, and the data's own spelling is what counts here. The tables are plain text: they load
 * with every report.
 */

/**
 * The months or days of one language, January or Monday first, separated by spaces: each with its
 * spellings after slashes, the full name first, then the short forms. Lower case, without a dot.
 */
const TABLES = [
    "january/jan february/feb march/mar april/apr may june/jun july/jul august/aug september/sep/sept october/oct november/nov december/dec",
    "januar/jan/jänner/jän februar/feb märz/mär/mrz/maerz april/apr mai juni/jun juli/jul august/aug september/sep/sept oktober/okt november/nov dezember/dez",
    "monday/mon tuesday/tue/tues wednesday/wed thursday/thu/thur/thurs friday/fri saturday/sat sunday/sun",
    "montag/mo dienstag/di mittwoch/mi donnerstag/do freitag/fr samstag/sa/sonnabend sonntag/so"
].map((names) => names.split(" ").map((spellings) => spellings.split("/")));

/** Fewer distinct names than this are no calendar: "May" in a column of first names is one name. */
const MIN_DISTINCT = 3;

/** A text's position in a table (0 for January or Monday), or -1: in any case, without one trailing dot ("Jan."). */
function positionIn(table, text) {
    const key = text.trim().normalize("NFC").toLowerCase().replace(/\.$/, "");
    return table.findIndex((spellings) => spellings.includes(key));
}

/**
 * The calendar order of a text column's distinct values, or null when they are not month or day
 * names. Every value must be a name of one table (the months or the days of one language, long and
 * short forms mixed), and at least MIN_DISTINCT positions of the calendar must occur. The values come
 * back in calendar order, each with the data's own spelling; spellings of one position ("Jan",
 * "January") keep the order they first appear in. Only the values present are listed.
 * @param {ReadonlyArray<string | number | boolean>} dict  a string column's distinct values
 * @returns {string[] | null}
 */
export function calendarOrder(dict) {
    if (dict.length < MIN_DISTINCT) {
        return null;
    }
    for (const table of TABLES) {
        const order = [];
        for (let i = 0; i < dict.length; i++) {
            const at = positionIn(table, String(dict[i]));
            if (at < 0) {
                break;
            }
            order.push({ value: String(dict[i]), at, i });
        }
        if (order.length === dict.length && new Set(order.map((o) => o.at)).size >= MIN_DISTINCT) {
            order.sort((a, b) => a.at - b.at || a.i - b.i);
            return order.map((o) => o.value);
        }
    }
    return null;
}
