// Data with closed columns whose values are found nowhere else, and a search for them in whatever an
// answer holds: any spelling (raw, HTML, URL and JSON escaped, base64url, deflated), numbers and dates as a
// report formats them, and the files inside an xlsx.
import { inflateRawSync } from "node:zlib";
import { strFromU8, unzipSync } from "fflate";

/** The rows: Region is shown; a person, a salary and a date of birth are closed. The names need escaping. */
const PEOPLE = Object.freeze([
    { Region: "North", Name: `Zephyrine <&"'Ö> Quackenbush`, Salary: 8471936.25, Born: "1987-03-29" },
    { Region: "North", Name: "Thaddeus Wrzeszcz", Salary: 6350287.5, Born: "1962-11-08" },
    { Region: "South", Name: "Ottoline 100% Featherstonehaugh", Salary: 9264813.75, Born: "1974-07-17" }
]);

/** The closed columns. */
export const CLOSED = Object.freeze(["Name", "Salary", "Born"]);

/** A whole name, for a view the operator wrote; and one a letter short, as a caller who guesses sends it. */
export const NAME = PEOPLE[0].Name;
export const NEAR_NAME = `Zephyrin <&"'Ö> Quackenbus`;

const quoted = (value) => (/[",]/.test(String(value)) ? `"${String(value).replaceAll('"', '""')}"` : String(value));
export const PEOPLE_CSV = `${["Region", ...CLOSED].join()}\n${PEOPLE.map((p) => Object.values(p).map(quoted).join()).join("\n")}\n`;
/** The same as JSON that breaks off inside a value: what a parser quotes in its error. */
export const BROKEN_JSON = JSON.stringify(PEOPLE).replace(/"Name":"/, '"Name":');

/** The words of the names: letters only, so no escaping changes them. */
const WORDS = PEOPLE.flatMap((p) => p.Name.toLowerCase().match(/[a-z]{5,}/g) ?? []);
/** Each salary and each sum of them, without a fraction: a format may round it away. */
const sums = [PEOPLE.map((p) => p.Salary), PEOPLE.filter((p) => p.Region === "North").map((p) => p.Salary)].map((list) => list.reduce((a, b) => a + b));
const NUMBERS = [...PEOPLE.map((p) => p.Salary), ...sums].flatMap((n) => [...new Set([Math.trunc(n), Math.round(n)])].map(String));
/** Each date's year, its day in Excel (days since 1899-12-30), and its start in ms and s. */
const DATES = PEOPLE.flatMap(({ Born }) => {
    const ms = Date.parse(Born);
    return [Born.slice(0, 4), ms / 86_400_000 + 25_569, ms, ms / 1000].map(String);
});

const ENTITIES = Object.freeze({ nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" });
const percentDecoded = (text) => text.replace(/(?:%[0-9a-f]{2})+/gi, (run) => Buffer.from(run.replaceAll("%", ""), "hex").toString("utf8"));
const jsonDecoded = (text) => text.replace(/\\u([0-9a-f]{4})/gi, (_m, hex) => String.fromCharCode(parseInt(hex, 16)));
const htmlDecoded = (text) => text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi, (all, hex, dec, name) => (name ? (ENTITIES[name.toLowerCase()] ?? all) : String.fromCodePoint(hex ? parseInt(hex, 16) : Number(dec))));
/** What deflated bytes hold (a live link's view), or nothing. */
const inflated = (bytes) => {
    try {
        return inflateRawSync(bytes, { maxOutputLength: 1_000_000 }).toString("utf8");
    } catch {
        return "";
    }
};
/** The runs that may be base64 or base64url (a token's or a link's payload), decoded and inflated. */
const base64Decoded = (text) => (text.match(/[A-Za-z0-9+/_-]{16,}/g) ?? []).map((run) => Buffer.from(run, "base64url")).map((bytes) => `${bytes.toString("utf8")}\n${inflated(bytes)}`).join("\n");

/** The texts in what an answer holds: itself, or each file of a ZIP (an xlsx), also inside a text. */
function textsOf(content) {
    if (typeof content === "string") {
        return [content];
    }
    const bytes = new Uint8Array(content);
    return bytes[0] === 0x50 && bytes[1] === 0x4b ? Object.entries(unzipSync(bytes)).flatMap(([name, file]) => [name, strFromU8(file)]) : [Buffer.from(bytes).toString("utf8")];
}

/**
 * The closed values found in what an answer holds, by kind, each once.
 * @param {string | Uint8Array | ArrayBuffer} content
 * @returns {string[]}  "Name: zephyrine", "Salary: 8471936", "Born: 1987"
 */
export function closedValuesIn(content) {
    const found = new Set();
    for (const text of textsOf(content)) {
        const decoded = htmlDecoded(jsonDecoded(percentDecoded(text)));
        const all = `${text}\n${decoded}\n${base64Decoded(decoded)}`.toLowerCase();
        // a thousands separator of any locale: a point, a comma, an apostrophe or a space
        const digits = all.replace(/(?<=\d)[.,'\u2019\s](?=\d)/g, "");
        WORDS.filter((w) => all.includes(w)).forEach((w) => found.add(`Name: ${w}`));
        NUMBERS.filter((n) => digits.includes(n)).forEach((n) => found.add(`Salary: ${n}`));
        DATES.filter((d) => new RegExp(`(?<![\\w])${d}(?![\\w])|(?<![\\w])${d}(?=t\\d)`).test(all)).forEach((d) => found.add(`Born: ${d}`));
    }
    return [...found];
}

/** The closed columns with a value in what an answer holds. */
export const closedColumnsIn = (content) => CLOSED.filter((c) => closedValuesIn(content).some((f) => f.startsWith(`${c}:`)));
