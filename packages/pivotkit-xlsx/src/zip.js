/*
 * The ZIP container of an .xlsx file, read and checked by pivotkit-xlsx itself:
 *
 * - the directory at the end of the file is read first: the number of parts (`limits.archiveEntries`)
 *   and the size they unpack to (`limits.unpackedBytes`) are checked before anything is unpacked, so a
 *   ZIP bomb is refused before it costs memory;
 * - a part is unpacked into a buffer of the size the directory states, never more: a part that
 *   unpacks to more than it claims stops the read;
 * - encrypted parts and unknown compression methods are refused.
 *
 * Not part of the public API.
 */

import { Inflate } from "fflate";
import { fileError, limitError } from "pivotkit-core/import";

const EOCD = 0x06054b50;
const EOCD64_LOCATOR = 0x07064b50;
const EOCD64 = 0x06064b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;
/** The bytes of a local header, before the part's name. */
const LOCAL_SIZE = 30;
/** The longest name of a part, in bytes: the names are keys of Maps, as an element's are (xml-tag.js). */
const MAX_NAME = 1_000;
/** Compressed bytes pushed to the inflater at a time: one push unpacks to at most about 1,000 times this. */
const PUSH_BYTES = 16_384;
/** About how much one step unpacks at most, in bytes: a part of one thing repeated unpacks to 1,000 times its size. */
const STEP_BYTES = 1024 * 1024;

/**
 * @typedef {object} ZipEntry
 * @property {string} name
 * @property {number} method  0 stored, 8 deflated
 * @property {number} compressedSize
 * @property {number} size  unpacked, as the directory states
 * @property {number} localOffset
 */

const u16 = (b, i) => b[i] | (b[i + 1] << 8);
const u32 = (b, i) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;
const u64 = (b, i) => u32(b, i) + u32(b, i + 4) * 2 ** 32;

/** Refuses parts that share bytes: they would unpack to more than the file holds. */
function refuseOverlap(bytes, entries, file, broken) {
    const inFile = [...entries].sort((a, b) => a.localOffset - b.localOffset);
    const shares = inFile.some((entry, k) => k + 1 < inFile.length && dataRange(bytes, entry, file)[1] > inFile[k + 1].localOffset);
    if (shares) throw broken("parts that overlap");
}

/**
 * The entries of a ZIP file's central directory, checked against the limits.
 * @param {Uint8Array} bytes
 * @param {string} file  for messages
 * @param {{ archiveEntries: number, unpackedBytes: number }} limits
 * @returns {ZipEntry[]}
 */
export function readDirectory(bytes, file, limits) {
    const broken = (what) => fileError("DAMAGED", file, `the workbook is damaged or cut off (${what}); open it in Excel and save it again.`);
    let end = -1;
    for (let i = bytes.length - 22; i >= 0 && i >= bytes.length - 65_557; i--) {
        if (u32(bytes, i) === EOCD) {
            end = i;
            break;
        }
    }
    if (end < 0) throw broken("no ZIP directory");
    let count = u16(bytes, end + 10);
    let size = u32(bytes, end + 12);
    let offset = u32(bytes, end + 16);
    if ((count === 0xffff || offset === 0xffffffff || size === 0xffffffff) && end >= 20 && u32(bytes, end - 20) === EOCD64_LOCATOR) {
        const at = u64(bytes, end - 12);
        if (at + 56 > bytes.length || u32(bytes, at) !== EOCD64) throw broken("ZIP64 directory");
        count = u64(bytes, at + 32);
        size = u64(bytes, at + 40);
        offset = u64(bytes, at + 48);
    }
    if (count > limits.archiveEntries) {
        throw limitError("archiveEntries", count, limits.archiveEntries, file, "parts in its ZIP directory");
    }
    if (offset + size > bytes.length) throw broken("directory outside the file");
    /** @type {ZipEntry[]} */
    const entries = [];
    let total = 0;
    let p = offset;
    const text = new TextDecoder();
    const nameOf = (written) => {
        if (written.length > MAX_NAME) throw broken("a part with a name of more than 1,000 bytes");
        return text.decode(written);
    };
    for (let k = 0; k < count; k++) {
        if (p + 46 > bytes.length || u32(bytes, p) !== CENTRAL) throw broken("directory entry");
        const flags = u16(bytes, p + 8);
        const method = u16(bytes, p + 10);
        let compressedSize = u32(bytes, p + 20);
        let unpacked = u32(bytes, p + 24);
        const nameLength = u16(bytes, p + 28);
        const extraLength = u16(bytes, p + 30);
        const commentLength = u16(bytes, p + 32);
        let localOffset = u32(bytes, p + 42);
        const name = nameOf(bytes.subarray(p + 46, p + 46 + nameLength));
        // ZIP64: the sizes and the offset that do not fit 32 bits are in the extra field 0x0001
        let e = p + 46 + nameLength;
        const extraEnd = e + extraLength;
        while (e + 4 <= extraEnd) {
            const id = u16(bytes, e);
            const len = u16(bytes, e + 2);
            if (id === 0x0001) {
                let q = e + 4;
                if (unpacked === 0xffffffff) (unpacked = u64(bytes, q)), (q += 8);
                if (compressedSize === 0xffffffff) (compressedSize = u64(bytes, q)), (q += 8);
                if (localOffset === 0xffffffff) localOffset = u64(bytes, q);
            }
            e += 4 + len;
        }
        if (flags & 1) {
            throw fileError("ENCRYPTED", file, "the workbook is encrypted; save it without a password, then load it.");
        }
        if (method !== 0 && method !== 8) {
            throw fileError("DAMAGED", file, `a part of the workbook uses compression method ${method}, which is not read; save it again in Excel.`);
        }
        total += unpacked;
        if (total > limits.unpackedBytes) {
            throw limitError("unpackedBytes", total, limits.unpackedBytes, file, "bytes unpacked, by its ZIP directory; a ZIP bomb or a workbook too large to load");
        }
        entries.push({ name, method, compressedSize, size: unpacked, localOffset });
        p = extraEnd + commentLength;
    }
    refuseOverlap(bytes, entries, file, broken);
    return entries;
}

/** Where an entry's data starts and ends, from its local header. */
function dataRange(bytes, entry, file) {
    const at = entry.localOffset;
    if (at + LOCAL_SIZE > bytes.length || u32(bytes, at) !== LOCAL) {
        throw fileError("DAMAGED", file, `the workbook is damaged (part "${entry.name}"); open it in Excel and save it again.`, { part: entry.name });
    }
    const start = at + LOCAL_SIZE + u16(bytes, at + 26) + u16(bytes, at + 28);
    const end = start + entry.compressedSize;
    if (end > bytes.length) {
        throw fileError("DAMAGED", file, `the workbook is cut off (part "${entry.name}"); load the whole file.`, { part: entry.name });
    }
    return [start, end];
}

/**
 * Unpacks an entry, streaming: `onChunk` gets each piece of the unpacked bytes. More bytes than the
 * directory states stop it with an error.
 * @param {Uint8Array} bytes
 * @param {ZipEntry} entry
 * @param {string} file
 * @param {(chunk: Uint8Array) => void} onChunk
 * @param {() => Promise<void> | void} [between]  called between pushes (abort checks, progress)
 */
export async function unpackStream(bytes, entry, file, onChunk, between) {
    const [start, end] = dataRange(bytes, entry, file);
    let produced = 0;
    const take = (chunk) => {
        produced += chunk.length;
        if (produced > entry.size) {
            throw fileError("DAMAGED", file, `the part "${entry.name}" unpacks to more than the ${entry.size.toLocaleString("en-US")} bytes its directory states: a damaged or forged workbook.`, { part: entry.name });
        }
        if (chunk.length > 0) onChunk(chunk);
    };
    if (entry.method === 0) {
        for (let at = start; at < end; at += 1 << 20) {
            take(bytes.subarray(at, Math.min(end, at + (1 << 20))));
            await between?.();
        }
    } else {
        const inflater = new Inflate((chunk) => take(chunk));
        const step = Math.min(PUSH_BYTES, Math.max(1, Math.floor((STEP_BYTES * (end - start)) / Math.max(1, entry.size))));
        for (let at = start; at < end; at += step) {
            const stop = Math.min(end, at + step);
            try {
                inflater.push(bytes.subarray(at, stop), stop === end);
            } catch (error) {
                if (/** @type {any} */ (error)?.code === undefined || typeof (/** @type {any} */ (error).code) !== "number") throw error;
                throw fileError("DAMAGED", file, `the part "${entry.name}" cannot be unpacked; the workbook is damaged or cut off.`, { part: entry.name });
            }
            await between?.();
        }
    }
    if (produced !== entry.size) {
        throw fileError("DAMAGED", file, `the part "${entry.name}" unpacks to ${produced.toLocaleString("en-US")} bytes, not the ${entry.size.toLocaleString("en-US")} its directory states; the workbook is damaged.`, { part: entry.name });
    }
}
