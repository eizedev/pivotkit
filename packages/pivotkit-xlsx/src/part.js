/*
 * One part of a workbook, unpacked and read along a grammar. A part that is no valid UTF-8 is refused
 * with the cells such text is in.
 *
 * Not part of the public API.
 */

import { fileError } from "pivotkit-core/import";
import { InvalidUtf8 } from "./utf8.js";
import { createXmlReader } from "./xml-reader.js";
import { unpackStream } from "./zip.js";

/** How many cells a message names. */
const SHOWN_CELLS = 5;

/**
 * @typedef {object} Workbook  an open workbook
 * @property {Uint8Array} bytes
 * @property {string} file
 * @property {ReturnType<typeof createParts>["find"]} find  a part by its path
 * @property {() => Promise<void>} between  called between two pieces (turns.js): rejects once the read is aborted
 *
 * @typedef {object} Place  where in a sheet a grammar stands
 * @property {string | number} key
 * @property {number} count  the cells it stands for
 * @property {(max: number) => string[]} cells  their addresses, the first `max`
 *
 * @typedef {import("./xml-reader.js").Grammar & { place?: () => Place | null }} PartGrammar
 */

/**
 * The parts of a file by their paths, which match in any case (Open Packaging Conventions). One that is in
 * the file twice is refused where it is looked up to be read: a part nobody reads changes no table.
 * @param {import("./zip.js").ZipEntry[]} entries
 * @param {string} file
 */
export function createParts(entries, file) {
    /** @type {Map<string, import("./zip.js").ZipEntry>} */
    const byPath = new Map();
    const twice = new Set();
    for (const entry of entries) {
        const key = entry.name.toLowerCase();
        if (byPath.has(key)) twice.add(key);
        byPath.set(key, entry);
    }
    return {
        /** The part to read at `path`; undefined without one. */
        find(path) {
            const key = path.toLowerCase();
            const entry = byPath.get(key);
            if (entry && twice.has(key)) {
                throw fileError("DAMAGED", file, `the workbook holds the part "${entry.name}" twice, and programs differ in which one they read; open it in Excel and save it again.`, { part: entry.name });
            }
            return entry;
        },
        /** The name the file gives the part at `path`; without the part, the path. */
        nameOf: (path) => byPath.get(path.toLowerCase())?.name ?? path
    };
}

/** Collects the places with invalid text: how many cells, and the first ones by name. */
function createPlaces() {
    /** @type {Place[]} */
    const first = [];
    let last;
    let count = 0;
    return {
        add(place) {
            if (!place || place.key === last) return;
            last = place.key;
            count += place.count;
            if (first.length < SHOWN_CELLS) first.push(place);
        },
        /** "A2, B7 and 3 more", or "" for no cell. `cut`: the part was not read to its end. */
        text(cut) {
            const cells = first.flatMap((place) => place.cells(SHOWN_CELLS)).slice(0, SHOWN_CELLS);
            const more = count - cells.length;
            return cells.join(", ") + (cut ? " and maybe more" : more > 0 ? ` and ${more.toLocaleString("en-US")} more` : "");
        },
        get count() {
            return count;
        }
    };
}

/** @returns {import("pivotkit-core").PivotkitError} */
function notUtf8(file, part, places, cut) {
    const where = places.count > 0 ? ` in ${places.count === 1 && !cut ? "the cell" : "the cells"} ${places.text(cut)}` : "";
    return fileError("DAMAGED", file, `the part "${part}" holds text that is not valid UTF-8${where}; the workbook is refused. Correct the program that wrote it, or open it in Excel, check these texts and save it again.`, { part });
}

/**
 * Reads the part at `path`; without it, nothing happens.
 * @template {PartGrammar} G
 * @param {Workbook} workbook
 * @param {string} path
 * @param {(locating: boolean) => G} start  the grammar to read with; `locating`: only to find invalid
 *   text, its values go nowhere
 * @param {(done: number, total: number) => void} [onProgress]
 * @returns {Promise<G | null>}
 */
export async function readPart({ bytes, file, find, between }, path, start, onProgress) {
    const entry = find(path);
    if (!entry) return null;
    /** @param {G} grammar @param {() => void} [onInvalid] */
    const run = async (grammar, onInvalid) => {
        const reader = createXmlReader(file, path, grammar, onInvalid);
        let done = 0;
        await unpackStream(bytes, entry, file, (chunk) => {
            reader.push(chunk);
            done += chunk.length;
        }, async () => {
            await between();
            onProgress?.(done, entry.size);
        });
        reader.end();
        return grammar;
    };
    try {
        return await run(start(false));
    } catch (error) {
        if (!(error instanceof InvalidUtf8)) throw error;
    }
    const places = createPlaces();
    const grammar = start(true);
    let cut = false;
    try {
        await run(grammar, () => places.add(grammar.place?.()));
    } catch {
        // an aborted read stays one; else the invalid bytes broke the XML too
        await between();
        cut = true;
    }
    throw notUtf8(file, path, places, cut);
}
