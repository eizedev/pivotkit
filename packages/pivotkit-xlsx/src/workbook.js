/*
 * A workbook's own parts: its sheets in their order (xl/workbook.xml), the parts they are in
 * (xl/_rels/workbook.xml.rels) and what kind of workbook it is ([Content_Types].xml).
 *
 * Not part of the public API.
 */

import { cleanText, fileError } from "pivotkit-core/import";
import { createUniqueNames } from "pivotkit-core/internal";
import { checkKind, checkParts, macroWorkbook } from "./kind.js";
import { createParts, readPart } from "./part.js";
import { decodeEscapes } from "./text.js";
import { damaged, refuseLeftOut } from "./xml-reader.js";
import { readDirectory } from "./zip.js";

const WORKBOOK = "xl/workbook.xml";
/** The most one of these parts may be; real ones are a few kilobytes. */
const MAX_PART = 4 * 1024 * 1024;
/** The most sheets a workbook may list, far more than people make: a front end offers them all. */
const MAX_SHEETS = 10_000;

/**
 * The calculation engine XlsxWriter names, with `fullCalcOnLoad`: Excel is to calculate the formulas,
 * which it saves with a placeholder 0. openpyxl writes the same pair, but saves no results at all.
 * ImportExcel sets the flag too, beside results that are right, but names no engine. Excel writes the engine it calculated with and no flag.
 */
const PLACEHOLDER_CALC_ID = "124519";

/** "worksheets/sheet1.xml" relative to xl/ (or "/xl/..." absolute) -> "xl/worksheets/sheet1.xml" */
export function partPath(target) {
    const out = [];
    for (const p of (target.startsWith("/") ? target.slice(1) : `xl/${target}`).split("/")) {
        if (p === "..") out.pop();
        else if (p !== "." && p !== "") out.push(p);
    }
    return out.join("/");
}

/** The content type of xl/workbook.xml: its own, else the one of every .xml part. */
function createContentTypes() {
    let own;
    let ofXml = "";
    return {
        root: {
            Types: {
                holds: {
                    Default: {
                        open(attr) {
                            if (attr("Extension")?.toLowerCase() === "xml") ofXml = attr("ContentType") ?? "";
                        }
                    },
                    Override: {
                        open(attr) {
                            if (attr("PartName")?.toLowerCase() === `/${WORKBOOK}`) own = attr("ContentType");
                        }
                    }
                }
            }
        },
        type: () => own ?? ofXml
    };
}

/** The paths of the worksheets by relationship, of the shared strings and of the styles. */
function createRelationships() {
    const worksheets = new Map();
    const shared = { sharedStrings: "xl/sharedStrings.xml", styles: "xl/styles.xml", namesStyles: false };
    const Relationship = {
        open(attr) {
            const kind = /\/(worksheet|sharedStrings|styles)$/.exec(attr("Type") ?? "")?.[1];
            // the target of any other relationship is not read: a link may be long
            if (kind === undefined || attr("TargetMode") === "External") return;
            const target = attr("Target");
            if (target === undefined) return;
            if (kind === "worksheet") worksheets.set(attr("Id"), partPath(target));
            else shared[kind] = partPath(target);
            if (kind === "styles") shared.namesStyles = true;
        }
    };
    return { root: { Relationships: { holds: { Relationship } } }, worksheets, shared };
}

/** The sheets as listed, whether dates count from 1904, and whether a formula's 0 may be a placeholder. */
function createSheetList(file) {
    const refuse = (what) => damaged(file, WORKBOOK, what);
    const leftOut = refuseLeftOut(refuse, ["sheet", "workbookPr"]);
    const sheets = [];
    let date1904;
    let placeholders = false;
    const sheet = {
        open(attr) {
            if (sheets.length === MAX_SHEETS) {
                throw fileError("DAMAGED", file, `the workbook lists more than ${MAX_SHEETS.toLocaleString("en-US")} sheets; copy the sheets you need into a new workbook in Excel and save it.`, { part: WORKBOOK });
            }
            sheets.push({ written: decodeEscapes(attr("name") ?? ""), id: attr("id", true), visible: !/^(?:hidden|veryHidden)$/.test(attr("state") ?? "") });
        }
    };
    const workbookPr = {
        open(attr) {
            date1904 ??= /^\s*(?:1|true)\s*$/.test(attr("date1904") ?? "");
        }
    };
    const calcPr = {
        open(attr) {
            placeholders = attr("calcId") === PLACEHOLDER_CALC_ID && /^(?:1|true)$/.test(attr("fullCalcOnLoad") ?? "");
        }
    };
    return {
        root: { workbook: { leftOut, holds: { workbookPr, sheets: { leftOut, holds: { sheet } }, calcPr } } },
        sheets,
        date1904: () => date1904 ?? false,
        placeholders: () => placeholders
    };
}

/**
 * Checks a file and reads what the workbook consists of. Chart and dialog sheets are no tables and
 * are left out.
 * @param {Uint8Array} bytes
 * @param {string} file
 * @param {{ archiveEntries: number, unpackedBytes: number, name: number }} limits
 * @param {() => Promise<void>} between
 */
export async function openWorkbook(bytes, file, limits, between) {
    checkKind(bytes, file);
    const list = readDirectory(bytes, file, limits);
    checkParts(list.map((entry) => entry.name), file);
    // from here on, a part has the name the file gives it
    const { find, nameOf } = createParts(list, file);
    const workbook = { bytes, file, find, between };
    /**
     * @template {import("./part.js").PartGrammar} G
     * @param {string} path
     * @param {() => G} start
     * @returns {Promise<G>}
     */
    const read = async (path, start) => {
        const size = find(path)?.size ?? 0;
        if (size > MAX_PART) {
            throw fileError("DAMAGED", file, `the part "${path}" is ${size.toLocaleString("en-US")} bytes, far more than a workbook's list of sheets holds; it is refused.`);
        }
        return (await readPart(workbook, nameOf(path), start)) ?? start();
    };
    if (/macroEnabled/i.test((await read("[Content_Types].xml", createContentTypes)).type())) throw macroWorkbook(file);
    const listed = await read(WORKBOOK, () => createSheetList(file));
    const { worksheets, shared } = await read("xl/_rels/workbook.xml.rels", createRelationships);
    // once per relationship: many sheets may name one
    const paths = new Map([...worksheets].map(([id, path]) => [id, nameOf(path)]));
    // a sheet's name is cleaned, cut and numbered as a column's is
    const unique = createUniqueNames();
    const sheets = listed.sheets
        .filter((sheet) => paths.has(sheet.id))
        .map(({ written, id, visible }, index) => ({ name: unique(cleanText(written).slice(0, limits.name)), written, index, visible, path: paths.get(id) }));
    if (sheets.length === 0) throw fileError("NO_TABLE", file, "the workbook has no worksheet.");
    const parts = { ...shared, sharedStrings: nameOf(shared.sharedStrings), styles: nameOf(shared.styles) };
    return { ...workbook, sheets, shared: parts, date1904: listed.date1904(), placeholders: listed.placeholders() };
}
