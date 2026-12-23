/*
 * What a file is, before any of it is unpacked: everything but an .xlsx is refused with what it is
 * and what to do.
 *
 * Not part of the public API.
 */

import { fileError } from "pivotkit-core/import";

const CFB = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
const ZIP = [0x50, 0x4b, 0x03, 0x04];
/** "EncryptedPackage" in UTF-16LE: the stream of a password-protected workbook. */
const ENCRYPTED_STREAM = [..."EncryptedPackage"].flatMap((letter) => [letter.charCodeAt(0), 0]);

const holdsAt = (bytes, at, pattern) => pattern.every((byte, k) => bytes[at + k] === byte);

function contains(bytes, pattern) {
    for (let i = bytes.indexOf(pattern[0]); i !== -1; i = bytes.indexOf(pattern[0], i + 1)) {
        if (holdsAt(bytes, i, pattern)) return true;
    }
    return false;
}

/** The error for a macro workbook. */
export const macroWorkbook = (file) => fileError("MACROS", file, "a workbook with macros (.xlsm) is not loaded; save it as an Excel workbook (.xlsx) or as CSV.");

/** Refuses a file that is no ZIP, by its first bytes, and a macro workbook by its name. */
export function checkKind(bytes, file) {
    if (/\.xlsm$/i.test(file)) throw macroWorkbook(file);
    if (holdsAt(bytes, 0, CFB)) {
        if (contains(bytes, ENCRYPTED_STREAM)) {
            throw fileError("ENCRYPTED", file, "the workbook is protected with a password; save it without one, then load it.");
        }
        throw fileError("XLS", file, "this is an Excel 97-2003 workbook (.xls); save it as an Excel workbook (.xlsx) or as CSV, then load it.");
    }
    if (!holdsAt(bytes, 0, ZIP)) {
        throw fileError("WRONG_TYPE", file, "this is no Excel workbook (.xlsx); check the file, or load a CSV file with the CSV reader.");
    }
}

/** Refuses a ZIP that is no .xlsx, by the names of its parts. */
export function checkParts(names, file) {
    if (names.some((name) => /(^|\/)vbaProject\.bin$/i.test(name))) {
        throw fileError("MACROS", file, "the workbook holds macros (vbaProject.bin); save it as an Excel workbook (.xlsx) without macros, or as CSV.");
    }
    const holds = (part) => names.some((name) => name.toLowerCase() === part);
    if (holds("xl/workbook.xml")) return;
    if (holds("xl/workbook.bin")) {
        throw fileError("XLSB", file, "this is an Excel binary workbook (.xlsb); save it as an Excel workbook (.xlsx) or as CSV, then load it.");
    }
    throw fileError("WRONG_TYPE", file, "this ZIP file is no Excel workbook (it has no xl/workbook.xml).");
}
