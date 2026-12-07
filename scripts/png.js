// Reads the pixels of a PNG and counts the pixels in which two pictures differ, without a dependency:
// scripts/screenshot-changes.js compares two renders of the docs screenshots with it. It reads what
// Chromium's screenshots are, 8-bit RGB or RGBA without interlacing, and refuses any other PNG.
import { inflateSync } from "node:zlib";

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
/** Bytes per pixel by colour type: 2 RGB, 6 RGBA. */
const CHANNELS = { 2: 3, 6: 4 };

/** The Paeth predictor of the PNG specification, filter type 4. */
function paeth(a, b, c) {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

/**
 * The pixels of an 8-bit RGB or RGBA PNG, as RGBA bytes row by row.
 * @param {Uint8Array} file
 * @returns {{ width: number, height: number, rgba: Uint8Array }}
 */
export function decodePng(file) {
    const bytes = Buffer.from(file.buffer, file.byteOffset, file.byteLength);
    if (!bytes.subarray(0, 8).equals(SIGNATURE)) throw new Error("not a PNG");
    let header;
    const data = [];
    for (let at = 8; at < bytes.length;) {
        const length = bytes.readUInt32BE(at);
        const type = bytes.toString("latin1", at + 4, at + 8);
        const body = bytes.subarray(at + 8, at + 8 + length);
        if (type === "IHDR") header = { width: body.readUInt32BE(0), height: body.readUInt32BE(4), depth: body[8], colour: body[9], interlace: body[12] };
        else if (type === "IDAT") data.push(body);
        else if (type === "IEND") break;
        at += 12 + length;
    }
    const channels = CHANNELS[header?.colour];
    if (!header || header.depth !== 8 || !channels || header.interlace !== 0) throw new Error("only 8-bit RGB or RGBA PNGs without interlacing are read");
    const { width, height } = header;
    const raw = inflateSync(Buffer.concat(data));
    const stride = width * channels;
    const rows = new Uint8Array(stride * height);
    for (let y = 0; y < height; y++) {
        const filter = raw[y * (stride + 1)];
        const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
        const out = y * stride;
        for (let x = 0; x < stride; x++) {
            const left = x >= channels ? rows[out + x - channels] : 0;
            const up = y > 0 ? rows[out - stride + x] : 0;
            const corner = y > 0 && x >= channels ? rows[out - stride + x - channels] : 0;
            const predicted = [0, left, up, (left + up) >> 1, paeth(left, up, corner)][filter];
            if (predicted === undefined) throw new Error(`unknown PNG filter ${filter}`);
            rows[out + x] = (line[x] + predicted) & 0xff;
        }
    }
    if (channels === 4) return { width, height, rgba: rows };
    const rgba = new Uint8Array(width * height * 4);
    for (let i = 0, j = 0; i < rows.length; i += 3, j += 4) {
        rgba[j] = rows[i];
        rgba[j + 1] = rows[i + 1];
        rgba[j + 2] = rows[i + 2];
        rgba[j + 3] = 255;
    }
    return { width, height, rgba };
}

/**
 * How many pixels of two PNGs differ by more than `threshold` in any channel (0-255). Pictures of
 * another size differ in every pixel of the larger one.
 * @param {Uint8Array} a
 * @param {Uint8Array} b
 * @param {number} threshold
 */
export function differingPixels(a, b, threshold) {
    const one = decodePng(a);
    const two = decodePng(b);
    if (one.width !== two.width || one.height !== two.height) return Math.max(one.width * one.height, two.width * two.height);
    let count = 0;
    for (let i = 0; i < one.rgba.length; i += 4) {
        for (let c = 0; c < 4; c++) {
            if (Math.abs(one.rgba[i + c] - two.rgba[i + c]) > threshold) {
                count++;
                break;
            }
        }
    }
    return count;
}
