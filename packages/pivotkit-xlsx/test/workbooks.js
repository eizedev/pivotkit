// What the tests of the reader share: a workbook with parts of its own, and how it is read.
import assert from "node:assert/strict";
import { deflateSync, strToU8 } from "fflate";
import { PivotkitError } from "pivotkit-core";
import { makeXlsx } from "./make-xlsx.js";

/** The namespace of a workbook's parts. */
export const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";

export const col = (t, name) => t.data[t.columns.indexOf(name)];
export const fileOf = (bytes, name = "book.xlsx") => new File([bytes], name);
export const rejects = (promise, reason, check = () => true) =>
    assert.rejects(promise, (e) => e instanceof PivotkitError && e.details.reason === reason && check(e));

/** Offsets of the central directory entries of a ZIP, by name. */
export function directory(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset);
    let end = bytes.length - 22;
    while (view.getUint32(end, true) !== 0x06054b50) end--;
    const out = new Map();
    let p = view.getUint32(end + 16, true);
    for (let k = 0; k < view.getUint16(end + 10, true); k++) {
        const n = view.getUint16(p + 28, true);
        out.set(new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + n)), p);
        p += 46 + n + view.getUint16(p + 30, true) + view.getUint16(p + 32, true);
    }
    return out;
}

/** A workbook whose first sheet's XML is replaced by `xml`. */
export function makeXlsxWithSheet(xml) {
    return rebuild(makeXlsx({ sheets: [{ name: "S", rows: [["A"]] }], level: 0 }), { "xl/worksheets/sheet1.xml": strToU8(xml) });
}

/** A ZIP with the parts of `bytes` (stored), `replace` swapped in (null leaves a part out), deflated as `options` say. */
export function rebuild(bytes, replace, options) {
    const view = new DataView(bytes.buffer, bytes.byteOffset);
    const parts = {};
    for (const [name, p] of directory(bytes)) {
        const local = view.getUint32(p + 42, true);
        const size = view.getUint32(p + 20, true);
        const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
        if (replace[name] === null) continue;
        parts[name] = replace[name] ?? bytes.slice(start, start + size);
    }
    return zipOf(parts, options);
}

/** A ZIP of the parts (an object by name, or a list of names with their bytes), each deflated (`level` 0: only packed as deflate writes it, fast), written by hand so a test can set any field. */
export function zipOf(parts, { flags = 0, level = 6 } = {}) {
    const locals = [];
    const central = [];
    let offset = 0;
    for (const [name, data] of Array.isArray(parts) ? parts : Object.entries(parts)) {
        const nameBytes = strToU8(name);
        const packed = deflateSync(data, { level });
        const local = new Uint8Array(30 + nameBytes.length + packed.length);
        const lv = new DataView(local.buffer);
        lv.setUint32(0, 0x04034b50, true);
        lv.setUint16(4, 20, true);
        lv.setUint16(6, flags, true);
        lv.setUint16(8, 8, true);
        lv.setUint32(18, packed.length, true);
        lv.setUint32(22, data.length, true);
        lv.setUint16(26, nameBytes.length, true);
        local.set(nameBytes, 30);
        local.set(packed, 30 + nameBytes.length);
        const entry = new Uint8Array(46 + nameBytes.length);
        const cv = new DataView(entry.buffer);
        cv.setUint32(0, 0x02014b50, true);
        cv.setUint16(4, 20, true);
        cv.setUint16(6, 20, true);
        cv.setUint16(8, flags, true);
        cv.setUint16(10, 8, true);
        cv.setUint32(20, packed.length, true);
        cv.setUint32(24, data.length, true);
        cv.setUint16(28, nameBytes.length, true);
        cv.setUint32(42, offset, true);
        entry.set(nameBytes, 46);
        locals.push(local);
        central.push(entry);
        offset += local.length;
    }
    const centralSize = central.reduce((n, e) => n + e.length, 0);
    const end = new Uint8Array(22);
    const ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, central.length, true);
    ev.setUint16(10, central.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    const out = new Uint8Array(offset + centralSize + 22);
    let at = 0;
    for (const part of [...locals, ...central, end]) {
        out.set(part, at);
        at += part.length;
    }
    return out;
}
