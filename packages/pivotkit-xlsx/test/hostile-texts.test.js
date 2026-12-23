// Every place where a text of the file reaches the reader's code, each with long texts made to be slow:
// a new place belongs in this table.
import assert from "node:assert/strict";
import { test } from "node:test";
import { strToU8, unzipSync } from "fflate";
import { read, sheets } from "pivotkit-xlsx/reader";
import { cpuClock } from "../../../tests/cpu-time.js";
import { readsHostileTexts } from "../../../tests/hostile-texts.js";
import { longTexts } from "../../../tests/long-keys.js";
import { makeXlsx } from "./make-xlsx.js";
import { MAIN, fileOf, rebuild, zipOf } from "./workbooks.js";

const RELATIONS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACKAGE = "http://schemas.openxmlformats.org/package/2006/relationships";
const base = makeXlsx({ sheets: [{ name: "S", rows: [["A"]] }], level: 0 });

/** The text as an attribute or as an element's text holds it. */
const xml = (text) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
/** The text with its "&" as they are, for the code that decodes references. */
const raw = (text) => text.replace(/"/g, "&quot;");
/** The text as a name can hold it. */
const name = (text) => text.replace(/[\s=>"'/]/g, "_");

const HEAD = '<row r="1"><c r="A1" t="inlineStr"><is><t>n</t></is></c></row>';
const sheet = (rows, attributes = "") => ({ "xl/worksheets/sheet1.xml": `<worksheet xmlns="${MAIN}"${attributes}><sheetData>${rows}</sheetData></worksheet>` });
const cell = (c) => sheet(`${HEAD}<row r="2">${c}</row><row r="3"><c r="A3"><v>1</v></c></row>`);
const styles = (formats, xf = '<xf numFmtId="164"/>') => ({ ...cell('<c r="A2" s="0"><v>45000</v></c>'), "xl/styles.xml": `<styleSheet xmlns="${MAIN}"><numFmts>${formats}</numFmts><cellXfs>${xf}</cellXfs></styleSheet>` });
const strings = (items) => ({ ...cell('<c r="A2" t="s"><v>0</v></c>'), "xl/sharedStrings.xml": `<sst xmlns="${MAIN}">${items}</sst>` });
const workbook = (inner) => ({ "xl/workbook.xml": `<workbook xmlns="${MAIN}" xmlns:r="${RELATIONS}">${inner}</workbook>` });
const relationships = (inner) => ({ "xl/_rels/workbook.xml.rels": `<Relationships xmlns="${PACKAGE}"><Relationship Id="rId1" Type="${RELATIONS}/worksheet" Target="worksheets/sheet1.xml"/>${inner}</Relationships>` });

/** What each place makes of a text: the parts of the workbook to replace. */
const PLACES = {
    ...Object.fromEntries([undefined, "n", "s", "b", "d", "e", "str", "x"].map((type) => [`the value of a cell of type ${type}`, (t) => cell(`<c r="A2"${type ? ` t="${type}"` : ""}><v>${xml(t)}</v></c>`)])),
    "a header's text": (t) => sheet(`<row r="1"><c r="A1" t="str"><v>${xml(t)}</v></c></row><row r="2"><c r="A2"><v>1</v></c></row>`),
    "an inline string": (t) => cell(`<c r="A2" t="inlineStr"><is><t>${xml(t)}</t></is></c>`),
    "a cell's type": (t) => cell(`<c r="A2" t="${xml(t)}"><v>1</v></c>`),
    "a formula": (t) => cell(`<c r="A2"><f>${xml(t)}</f><v>1</v></c>`),
    "a cell's address": (t) => cell(`<c r="${xml(t)}"><v>1</v></c>`),
    "a row's number": (t) => sheet(`${HEAD}<row r="${xml(t)}"><c><v>1</v></c></row>`),
    "a cell's style": (t) => cell(`<c r="A2" s="${xml(t)}"><v>1</v></c>`),
    "a number format": (t) => styles(`<numFmt numFmtId="164" formatCode="${xml(t)}"/>`),
    "a number format's id": (t) => styles(`<numFmt numFmtId="${xml(t)}" formatCode="yyyy"/>`),
    "a style's format": (t) => styles("", `<xf numFmtId="${xml(t)}"/>`),
    "a shared string": (t) => strings(`<si><t>${xml(t)}</t></si>`),
    "a shared string in runs": (t) => strings(`<si><r><t>${xml(t)}</t></r><r><t>${xml(t)}</t></r></si>`),
    "a sheet's name": (t) => workbook(`<sheets><sheet name="${xml(t)}" sheetId="1" r:id="rId1"/></sheets>`),
    "a sheet's relationship": (t) => workbook(`<sheets><sheet name="S" sheetId="1" r:id="${xml(t)}"/></sheets>`),
    "a sheet's state": (t) => workbook(`<sheets><sheet name="S" sheetId="1" state="${xml(t)}" r:id="rId1"/></sheets>`),
    "the workbook's date system": (t) => workbook(`<workbookPr date1904="${xml(t)}"/><sheets><sheet name="S" sheetId="1" r:id="rId1"/></sheets>`),
    "a relationship's target": (t) => relationships(`<Relationship Id="rId9" Type="${RELATIONS}/styles" Target="${xml(t)}"/>`),
    "a relationship's type": (t) => relationships(`<Relationship Id="rId9" Type="${xml(t)}" Target="a.xml"/>`),
    "a relationship's id": (t) => relationships(`<Relationship Id="${xml(t)}" Type="${RELATIONS}/worksheet" Target="a.xml"/>`),
    "references in a text": (t) => cell(`<c r="A2" t="str"><v>${raw(t)}</v></c>`),
    "references in an attribute": (t) => styles(`<numFmt numFmtId="164" formatCode="${raw(t)}"/>`),
    "an attribute's name": (t) => cell(`<c r="A2" ${name(t)}="1"><v>1</v></c>`),
    "an element's name": (t) => cell(`<c r="A2"><v>1</v></c><e${name(t)}/>`),
    "an end tag": (t) => cell(`<c r="A2"><v>1</v${raw(t)}></c>`),
    "the space in a tag": (t) => cell(`<c r="A2"${t.replace(/\S/g, " ")}><v>1</v></c>`),
    "a namespace": (t) => sheet(HEAD, ` xmlns:q="${xml(t)}"`),
    "a namespace's prefix": (t) => sheet(HEAD, ` xmlns:${name(t)}="urn:q"`),
    "a comment": (t) => sheet(`<!--${raw(t)}-->${HEAD}`),
    "a CDATA section": (t) => cell(`<c r="A2" t="str"><v><![CDATA[${t}]]></v></c>`),
    "text between the elements": (t) => sheet(`${raw(t)}${HEAD}`)
};

for (const [place, partsOf] of Object.entries(PLACES)) {
    test(`a long text is read or refused at once: ${place}`, async () => {
        await readsHostileTexts(place, (text) => {
            const file = fileOf(rebuild(base, Object.fromEntries(Object.entries(partsOf(text)).map(([path, part]) => [path, strToU8(part)])), { level: 0 }));
            return async () => {
                await sheets(file);
                await read(file);
            };
        });
    });
}

/** What a file made to be slow may cost, in ms of CPU. */
const MOST = 1_500;
/** The CPU time of `runs` on a file, in ms. Each may refuse the file. */
const costOf = async (file, runs) => {
    const cpu = cpuClock();
    for (const run of runs) await run(file).catch((error) => assert.equal(error.name, "PivotkitError", String(error)));
    return Math.round(cpu());
};
/**
 * Checks a cost against MOST. A slow machine, or one that counts coverage at each character, needs more
 * for any file: there it may cost `times` as much as the file `plain` makes, which is not made to be slow.
 */
const checkCost = async (used, times, plain, runs, what = "") => {
    if (used < MOST) return;
    const usual = await costOf(plain(), runs);
    assert.ok(used < times * usual, `${what}${used} ms of CPU, ${usual} for the plain file`);
};

const each = (texts, one) => texts.map(one).join("");
/** Rows from 2 on, each with the cell that `one` makes of a text. */
const cells = (texts, one) => sheet(`${HEAD}${each(texts, (t, i) => `<row r="${i + 2}">${one(t, i)}</row>`)}`);

/** What each place makes of many texts, where a place takes more than one. */
const MANY = {
    "the texts of cells": (texts) => cells(texts, (t) => `<c t="str"><v>${t}</v></c>`),
    "inline strings": (texts) => cells(texts, (t) => `<c t="inlineStr"><is><t>${t}</t></is></c>`),
    "shared strings": (texts) => ({ ...cells(texts, (_, i) => `<c t="s"><v>${i}</v></c>`), "xl/sharedStrings.xml": `<sst xmlns="${MAIN}">${each(texts, (t) => `<si><t>${t}</t></si>`)}</sst>` }),
    "headers": (texts) => sheet(`<row r="1">${each(texts.slice(0, 900), (t) => `<c t="str"><v>${t}</v></c>`)}</row><row r="2"><c><v>1</v></c></row>`),
    "elements beside the rows": (texts) => sheet(`${HEAD}${each(texts, (t) => `<${t}/>`)}`),
    "elements in a value": (texts) => cell(`<c r="A2"><v>1${each(texts, (t) => `<${t}/>`)}</v></c>`),
    "elements of another namespace": (texts) => sheet(`${HEAD}<q:e>${each(texts, (t) => `<${t}/>`)}</q:e>`, ' xmlns:q="urn:q"'),
    "prefixes of elements": (texts) => sheet(`${HEAD}${each(texts, (t) => `<${t}:e/>`)}`),
    "prefixes that are declared": (texts) => sheet(`${HEAD}${each(texts, (t) => `<e xmlns:${t}="urn:q"/>`)}`),
    "attributes": (texts) => cells(texts, (t) => `<c ${t}="1"><v>1</v></c>`),
    "prefixes of attributes": (texts) => cells(texts, (t) => `<c ${t}:s="0"><v>1</v></c>`),
    "elements in the styles": (texts) => styles(each(texts, (t) => `<${t}/>`)),
    "elements in the shared strings": (texts) => strings(`<si><t>a</t>${each(texts, (t) => `<${t}/>`)}</si>`),
    // these parts may be 4 MiB in all
    "relationships": (texts) => relationships(each(texts.slice(0, 120), (t) => `<Relationship Id="${t}" Type="${RELATIONS}/worksheet" Target="${t}"/>`)),
    "sheets' names": (texts) => workbook(`<sheets>${each(texts.slice(0, 250), (t) => `<sheet name="${t}" sheetId="1" r:id="rId1"/>`)}</sheets>`),
    "sheets' relationships": (texts) => ({
        ...relationships(each(texts.slice(0, 250), (t) => `<Relationship Id="${t}" Type="${RELATIONS}/worksheet" Target="a.xml"/>`)),
        ...workbook(`<sheets><sheet name="S" sheetId="1" r:id="rId1"/>${each(texts.slice(0, 250), (t) => `<sheet name="S" sheetId="1" r:id="${t}"/>`)}</sheets>`)
    }),
    // a name stands in the file twice, and a file may be 100 MB
    "the parts' names": (texts) => texts.slice(0, 2_900).map((t) => [t, ""])
};

for (const [place, partsOf] of Object.entries(MANY)) {
    test(`thousands of long texts of one length are read or refused at once: ${place}`, async () => {
        const fileWith = (count) => {
            const made = partsOf(longTexts(count));
            const replaced = Array.isArray(made) ? {} : made;
            // the names stay out of objects, which are slow with them too
            const parts = Object.entries({ ...unzipSync(base), ...Object.fromEntries(Object.entries(replaced).map(([path, part]) => [path, strToU8(part)])) });
            return fileOf(zipOf(Array.isArray(made) ? [...parts, ...made.map(([path, part]) => [path, strToU8(part)])] : parts, { level: 0 }));
        };
        // four times the texts cost about 4 times as much; 16 times when each is compared with all others
        await checkCost(await costOf(fileWith(6_000), [read]), 8, () => fileWith(1_500), [read]);
    });
}

/** The cells of row `r`, one in each of `count` columns, that name shared string `index`. */
const naming = (r, count, index) => `<row r="${r}">${`<c t="s"><v>${index}</v></c>`.repeat(count)}</row>`;
const stringsOf = (...texts) => `<sst xmlns="${MAIN}">${each(texts, (t) => `<si><t>${t}</t></si>`)}</sst>`;
const NUMBER_CELL = "<c><v>1</v></c>";
/** More names than are kept for the next tag that has them, so that each `<q:e/>` after them is looked at anew. */
const NAMES = Array.from({ length: 1_000 }, (_, i) => `<q:n${i}/>`).join("");
/** As many sheets as a workbook may list, each with what `one` writes in its tag. */
const listOf = (one) => workbook(`<sheets>${Array.from({ length: 10_000 }, (_, i) => `<sheet name="S${i}" sheetId="${i + 1}" ${one}/>`).join("")}</sheets>`);
const target = (id, path) => ({ "xl/_rels/workbook.xml.rels": `<Relationships xmlns="${PACKAGE}"><Relationship Id="${id}" Type="${RELATIONS}/worksheet" Target="${path}"/></Relationships>` });

/** What each place makes of one text that the file holds once and many of its items use. */
const USED_BY_MANY = {
    "a shared string, by cells": (t) => ({ ...sheet(`${HEAD}${Array.from({ length: 15_000 }, (_, i) => naming(i + 2, 1, 0)).join("")}`), "xl/sharedStrings.xml": stringsOf(t) }),
    "a shared string, by more cells than are read": (t) => ({ ...sheet(`${HEAD}${Array.from({ length: 5_000 }, (_, i) => naming(i + 2, 100, 0)).join("")}`), "xl/sharedStrings.xml": stringsOf(t) }),
    "a shared string, by headers": (t) => ({ ...sheet(`${naming(1, 1_000, 0)}<row r="2">${NUMBER_CELL.repeat(1_000)}</row>`), "xl/sharedStrings.xml": stringsOf(t) }),
    "a shared string, by a title block": (t) => ({ ...sheet(`${Array.from({ length: 49 }, (_, i) => naming(i + 1, 300, 0)).join("")}<row r="50">${NUMBER_CELL.repeat(1_000)}</row>`), "xl/sharedStrings.xml": stringsOf(t) }),
    "a number format, by cell formats and cells": (t) => ({
        ...sheet(`${HEAD}${Array.from({ length: 50_000 }, (_, i) => `<row r="${i + 2}"><c s="${i}"><v>1</v></c></row>`).join("")}`),
        "xl/styles.xml": `<styleSheet xmlns="${MAIN}"><numFmts><numFmt numFmtId="164" formatCode="${t}"/></numFmts><cellXfs>${'<xf numFmtId="164"/>'.repeat(50_000)}</cellXfs></styleSheet>`
    }),
    "a relationship's target, by sheets": (t) => ({ ...listOf('r:id="rId1"'), ...target("rId1", t) }),
    // the list may be 4 MiB
    "a relationship's id, by sheets": (t) => ({ ...listOf(`r:id="${t.slice(0, 250)}"`), ...target(t.slice(0, 250), "worksheets/sheet1.xml") }),
    "a namespace, by elements": (t) => sheet(`${HEAD}${NAMES}${"<q:e/>".repeat(500_000)}`, ` xmlns:q="${t}" xmlns:m="${MAIN}"`),
    "the part's own namespace, by elements": (t) => ({ "xl/worksheets/sheet1.xml": `<worksheet xmlns="${t}" xmlns:q="${t}"><sheetData>${HEAD}${NAMES}${"<q:e/>".repeat(500_000)}</sheetData></worksheet>` }),
    "the part's own namespace, by attributes": (t) => ({ "xl/worksheets/sheet1.xml": `<worksheet xmlns="${t}a" xmlns:q="${t}b"><sheetData>${HEAD}${`<row q:r="1">${NUMBER_CELL}</row>`.repeat(300_000)}</sheetData></worksheet>` }),
    "a prefix, by elements": (t) => sheet(`${HEAD}${`<${name(t).slice(0, 1_000)}:e/>`.repeat(5_000)}`, ` xmlns:${name(t).slice(0, 1_000)}="urn:q"`)
};

/** As long as a file can make a text, as long as an attribute may be, and as long as a number format may be. */
const LENGTHS = [100_000, 990, 255];

for (const [place, partsOf] of Object.entries(USED_BY_MANY)) {
    test(`one long text that many use is read or refused at once: ${place}`, async () => {
        // a text of Latin letters, and one that takes long to make lower case
        for (const letter of ["y", "\u0130"]) {
            for (const length of LENGTHS) {
                const fileWith = (text) => fileOf(rebuild(base, Object.fromEntries(Object.entries(partsOf(text)).map(([path, part]) => [path, strToU8(part)])), { level: 0 }));
                // a text that is read once costs hardly more than one of a single letter
                await checkCost(await costOf(fileWith(letter.repeat(length)), [sheets, read]), 4, () => fileWith(letter), [sheets, read], `${length} times ${JSON.stringify(letter)}: `);
            }
        }
    });
}

test("a long text is read or refused at once: the sheet asked for", async () => {
    await readsHostileTexts("the sheet asked for", (text) => () => read(fileOf(base), { sheet: text }));
});
