/*
 * The cell formats of a workbook (cellXfs > xf), as far as a value needs them: whether a number in
 * that format is a date.
 *
 * Not part of the public API.
 */

import { fileError } from "pivotkit-core/import";
import { isDateFormat } from "./date-format.js";
import { ownText, parseIndex } from "./text.js";
import { damaged, refuseLeftOut } from "./xml-reader.js";

/** The most number formats and cell formats: Excel allows about 250 and 65,490. */
const MAX_NUMBER_FORMATS = 5_000;
const MAX_CELL_FORMATS = 150_000;
/** The longest number format, in characters: Excel's own limit. */
const MAX_CODE = 255;
/** A cell format that shows no date. */
export const NO_DATE = Object.freeze({ positive: false, negative: false });

/**
 * @param {string} file
 * @param {string} part
 * @param {() => void} count  counts a format against the limit it shares with the shared strings
 */
export function createStyles(file, part, count) {
    /** @type {Map<number | undefined, string>} */
    const codes = new Map();
    /** @type {Array<number | undefined>} */
    const base = [];
    /** @type {Array<{ id?: number, base?: number }>} */
    const formats = [];
    let cellFormats = 0;
    const refuse = (what) => damaged(file, part, what);
    /** An id as written, or undefined without one. */
    const idOf = (written) => {
        const id = written ? parseIndex(written) : undefined;
        if (Number.isNaN(id)) throw refuse(`the format number "${written.slice(0, 20)}"`);
        return id;
    };
    const tooMany = (max, what) => fileError("DAMAGED", file, `the part "${part}" holds more than ${max.toLocaleString("en-US")} ${what}, far more than Excel allows; copy the values you need into a new workbook in Excel and save it.`, { part });
    const numFmt = {
        open(attr) {
            count();
            if (codes.size >= MAX_NUMBER_FORMATS) throw tooMany(MAX_NUMBER_FORMATS, "number formats");
            const code = attr("formatCode") ?? "";
            if (code.length > MAX_CODE) {
                throw fileError("DAMAGED", file, `the part "${part}" holds a number format of more than 255 characters, more than Excel allows; shorten the format in Excel and save the workbook again.`, { part });
            }
            codes.set(idOf(attr("numFmtId")), ownText(code));
        }
    };
    /** @param {(attr: (name: string) => string | undefined) => void} add */
    const xf = (add) => ({
        open(attr) {
            count();
            if (++cellFormats > MAX_CELL_FORMATS) throw tooMany(MAX_CELL_FORMATS, "cell formats");
            add(attr);
        }
    });
    const leftOut = refuseLeftOut(refuse, ["numFmt", "xf"]);
    return {
        root: {
            styleSheet: {
                leftOut,
                holds: {
                    numFmts: { leftOut, holds: { numFmt } },
                    cellStyleXfs: { leftOut, holds: { xf: xf((attr) => base.push(idOf(attr("numFmtId")))) } },
                    cellXfs: { leftOut, holds: { xf: xf((attr) => formats.push({ id: idOf(attr("numFmtId")), base: idOf(attr("xfId")) })) } }
                }
            }
        },
        /** Per cell format, in the order of the part: whether it shows a date, for a number from 0 on and for a negative one. */
        dates() {
            const known = new Map();
            return formats.map((format) => {
                const id = format.id ?? (format.base === undefined ? undefined : base[format.base]);
                if (id === undefined) return NO_DATE;
                if (!known.has(id)) known.set(id, { positive: isDateFormat(id, codes.get(id)), negative: isDateFormat(id, codes.get(id), true) });
                return known.get(id);
            });
        }
    };
}
