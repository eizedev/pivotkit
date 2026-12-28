/*
 * The data of a source for an operation: read a file the safe way (pivotkit-node/files), drop the
 * columns the policy hides, encode, and keep the last few data sets (by the file's identity, size and
 * time, or a table job's key), so a model's run of describe, validate and render reads a file once
 * (a code source's data is kept by sources/run.js). Each data set says when it is from (asOf, sources/as-of.js). Encoding
 * and the operation run inside a compute worker (file sources, tables loaded in the main thread,
 * uploaded files); in the main thread only a code source's rows are read once into a plain table
 * (codeTable), so the host's code stays in its process. An HTTP source's CSV answer is read in a
 * worker into a packed table without the hidden columns (packedUpload), which the main thread keeps.
 */

import { stat } from "node:fs/promises";
import { basename, extname } from "node:path";
import { LIMITS, PivotkitError, encode } from "pivotkit-core";
import { limitText } from "pivotkit-core/internal";
import { asCliError, readSafe, readTable } from "pivotkit-node/files";
import { OperationError } from "pivotkit-report/operations";
import { fieldKey, levelOf } from "./policy.js";
import { exceededOf, limitedError } from "./result-limits.js";
import { sourceStats } from "./stats.js";
import { isPacked, packTable, unpackTable } from "./packed.js";
import { asOfText } from "./sources/as-of.js";
import { encodedBytes } from "./sources/cache.js";
import { SERVER_LIMITS } from "./server-limits.js";
import { identityAt } from "./sources/source-files.js";
import { uploadError } from "./sources/inline.js";
import { ownError } from "./sources/run.js";

/**
 * What a worker or the main thread needs to read a source.
 * @typedef {object} SourceSpec
 * @property {string} id
 * @property {"source" | "file" | "inline"} kind
 * @property {string} [path]  a file's real path
 * @property {string | null} [identity]  a file: path's file as the registry decided about it (sources/source-files.js identityAt): another one there now is not read
 * @property {string[]} [allow]  the allowed directories (file: sources)
 * @property {boolean} [hardLinks]
 * @property {string} [sheet]
 * @property {string} name  how a report names the data
 * @property {{ default: string, fields: Record<string, string>, counts?: boolean, rows?: boolean }} levels  the policy's levels (field names in lower case), and whether it shows counts and the row count
 * @property {Partial<import("pivotkit-core").Limits>} limits
 * @property {string} [timeZone]
 * @property {boolean} schedulable
 */

/** The data sets kept per process (a worker or the main thread). */
export const CACHE_ENTRIES = 4;

/** The bytes of encoded data kept per process unless the worker is told otherwise (compute.js: a quarter of compute.memoryMb). */
export const CACHE_BYTES = 268_435_456;

/** Data sets by key, least recently used first. */
const cache = new Map();

/** The bound on the bytes kept, and the bytes kept now (encodedBytes of each data set). */
let cacheBytes = CACHE_BYTES;
let keptBytes = 0;
const sizes = new Map();

/**
 * Sets the bytes of encoded data this process keeps (a worker: a quarter of its memory), so a few
 * large data sets cannot take the memory another caller's run needs.
 * @param {number} bytes
 */
export function setCacheBytes(bytes) {
    cacheBytes = bytes;
}

/** The bytes of encoded data this process keeps (a worker reports it when it is ready). */
export const cacheBytesNow = () => cacheBytes;

/** A job that only gives back the data sets this worker keeps (tests: test/memory.test.js reads what a worker holds). */
export const KEPT_JOB = "pivotkit:kept";

/**
 * What the data sets this process keeps hold, oldest first (KEPT_JOB): every text, number and typed
 * array or buffer reachable from them through objects, arrays, Maps and Sets, as lists a worker can
 * post (a data set itself holds functions, which a message cannot carry).
 * @returns {{ texts: string[], numbers: number[], bytes: Uint8Array[] }}
 */
export function keptDataSets() {
    const out = { texts: [], numbers: [], bytes: [] };
    const seen = new Set();
    const stack = [...cache.values()];
    while (stack.length) {
        const v = stack.pop();
        if (typeof v === "string") {
            out.texts.push(v);
        } else if (typeof v === "number") {
            out.numbers.push(v);
        } else if (v !== null && typeof v === "object" && !seen.has(v)) {
            seen.add(v);
            if (ArrayBuffer.isView(v)) {
                out.bytes.push(new Uint8Array(v.buffer, v.byteOffset, v.byteLength).slice());
            } else if (v instanceof ArrayBuffer || v instanceof SharedArrayBuffer) {
                out.bytes.push(new Uint8Array(v).slice());
            } else {
                // one by one: a spread of a large dictionary would overflow the call's arguments
                for (const item of v instanceof Map ? [...v.entries()].flat() : v instanceof Set ? [...v] : Object.values(v)) {
                    stack.push(item);
                }
            }
        }
    }
    return out;
}

/** Whether a data set is kept under a table job's key (a worker that holds it needs no table). */
export const holds = (key) => key !== null && cache.has(key);

/** The data formats read, by extension. */
const FORMATS = new Set(["csv", "tsv", "txt", "json", "xlsx"]);

/**
 * The names of the columns the levels hide, in lower case.
 * @param {{ default: string, fields: Record<string, string> }} levels
 * @param {string[]} columns
 * @param {unknown} [unnamed]  a read table's `unnamed`: the columns the file gives no header
 */
const hiddenOf = (levels, columns, unnamed = undefined) => {
    const policy = { default: levels.default, fields: new Map(Object.entries(levels.fields)), unnamed: new Set(Array.isArray(unnamed) ? unnamed.map(fieldKey) : []) };
    return columns.filter((c) => levelOf(policy, c) === "hide").map(fieldKey);
};

/**
 * The policy's rules that name none of the data's columns, as field keys
 * (the configuration's names, never the data's), for the log (data-notes.js). Null without any
 * column: data without rows does not tell.
 * @param {{ default: string, fields: Record<string, string> }} levels
 * @param {Iterable<string>} columns  every column's name, the hidden ones too
 * @returns {string[] | null}
 */
export function missedOf(levels, columns) {
    // a repeated header ("Email (2)") does not count: the column it repeats is there too, or it is no repeat
    const names = new Set([...columns].map(fieldKey));
    return names.size ? Object.keys(levels.fields).filter((key) => !names.has(key)) : null;
}

/**
 * A read table without its rows longer than the header, where the levels hold a field below "show"
 * (the default or a rule): a separator inside a value shifts every cell after it one column to the
 * right, so a hidden, summary or values field's value lands in the next column, which may be shown.
 * Which cell moved cannot be told, and the row's other values are misplaced too, so the whole row
 * goes, with a read note that counts them. A row is longer than its header by the cells the reader
 * read, an empty one at the end too (pivotkit-core's `longRows`). Where every field is "show" the
 * table stays as it was read.
 * @param {{ default: string, fields: Record<string, string> }} levels
 * @param {{ table: any, notes: import("pivotkit-report/operations").Finding[] }} read  readTable's
 * @param {string} label  the source's name for the note
 * @returns {{ table: any, notes: import("pivotkit-report/operations").Finding[] }}
 */
export function withoutLongRows(levels, read, label) {
    const { table } = read;
    const long = new Set(Array.isArray(table?.longRows) ? table.longRows : []);
    if (!long.size || allShown(levels)) {
        return read;
    }
    const rows = table.data[0]?.length ?? 0;
    const keep = [];
    for (let r = 0; r < rows; r++) {
        if (!long.has(r)) {
            keep.push(r);
        }
    }
    const dropped = rows - keep.length;
    if (!dropped) {
        return read;
    }
    const pick = (column) => keep.map((r) => column[r]);
    const note = { severity: /** @type {const} */ ("warning"), code: "ROWS_DROPPED", path: "", message: `${label}: ${dropped} row${dropped === 1 ? "" : "s"} with more values than there are column names left out: a separator inside a value shifts the values after it into other columns, and this source hides a field` };
    return {
        table: { ...table, data: table.data.map(pick), ...(Array.isArray(table.raw) ? { raw: table.raw.map(pick) } : {}), rowCount: keep.length },
        notes: [...read.notes, note]
    };
}

/** The formats read as delimited text, where a quote can pull rows into one value. */
const TEXT_FORMATS = new Set(["csv", "tsv", "txt"]);

/** TextDecoder's labels of the encodings pivotkit-core's text reader names in its ENCODING note. */
const DECODER_LABELS = { "UTF-8": "utf-8", "Windows-1252": "windows-1252", "UTF-16 (little endian)": "utf-16le", "UTF-16 (big endian)": "utf-16be" };

const QUOTE = 34;
const LF = 10;
const CR = 13;

/**
 * The line in which the first quoted value that spans lines starts, or 0. It splits the text as
 * pivotkit-core's reader does (import-csv.js splitRows): a quote opens a value only at its start, a
 * doubled quote inside is one quote. A loop, not a regular expression: the text holds every value.
 * @param {string} text
 * @param {string} sep  one character
 * @param {number} start  after a "sep=" line
 * @param {number} line  the line `start` is in
 */
export function quotedBreakLine(text, sep, start, line) {
    const S = sep.charCodeAt(0);
    const n = text.length;
    let fieldStart = true;
    for (let i = start; i < n; ) {
        const c = text.charCodeAt(i);
        if (fieldStart && c === QUOTE) {
            for (let j = i + 1; ; j++) {
                if (j >= n) {
                    // never closed: the reader refuses the file itself
                    return 0;
                }
                const d = text.charCodeAt(j);
                if (d === LF || d === CR) {
                    return line;
                }
                if (d === QUOTE) {
                    if (text.charCodeAt(j + 1) === QUOTE) {
                        j++;
                        continue;
                    }
                    i = j + 1;
                    break;
                }
            }
            fieldStart = false;
            continue;
        }
        if (c === LF || c === CR) {
            line++;
            i += c === CR && text.charCodeAt(i + 1) === LF ? 2 : 1;
            fieldStart = true;
            continue;
        }
        fieldStart = c === S;
        i++;
    }
    return 0;
}

/**
 * The line in which a file's first quoted value that spans lines starts, or 0: a text format only,
 * split with the encoding pivotkit-core's reader noted (its ENCODING note) and its separator (the
 * "sep=" line, else its SEPARATOR note). An encoding or a separator it cannot tell gives line 1.
 * @param {Uint8Array} bytes
 * @param {string} format
 * @param {{ notes?: Array<{ code: string, params?: Record<string, unknown> }> }} table  readTable's
 */
export function quotedBreakOf(bytes, format, table) {
    if (!TEXT_FORMATS.has(format)) {
        return 0;
    }
    const paramOf = (code, key) => table.notes?.find((n) => n.code === code)?.params?.[key];
    const label = DECODER_LABELS[/** @type {keyof typeof DECODER_LABELS} */ (String(paramOf("ENCODING", "encoding")))];
    if (!label) {
        // an encoding it cannot tell: refused as a separator it cannot tell is (fail closed)
        return 1;
    }
    const text = new TextDecoder(label).decode(bytes);
    // the reader's order: the "sep=" line, else what it detected (its note drops a control character)
    const hint = /^sep=(.)\r?\n/i.exec(text.slice(0, 8));
    const sep = hint ? hint[1] : paramOf("SEPARATOR", "separator");
    if (typeof sep !== "string" || sep.length !== 1) {
        // a separator it cannot tell: refused as one that spans lines would be (fail closed)
        return 1;
    }
    return quotedBreakLine(text, sep, hint ? hint[0].length : 0, hint ? 2 : 1);
}

/**
 * A read table checked for what moves a kept-back value into a shown one, where the levels hold a
 * field below "show": a quoted value that spans lines refuses the file (an unclosed quote pulls the
 * rows after it, their hidden values too, into one cell, and a line break that is meant cannot be
 * told from one that is not), and rows longer than the header are left out (withoutLongRows).
 * Where every field is "show" the table stays as it was read.
 * @param {{ default: string, fields: Record<string, string> }} levels
 * @param {Uint8Array} bytes  the file's
 * @param {string} format
 * @param {{ table: any, notes: import("pivotkit-report/operations").Finding[] }} read  readTable's
 * @param {string} label  the source's name for the message
 */
export function checkedRead(levels, bytes, format, read, label) {
    if (!allShown(levels)) {
        const line = quotedBreakOf(bytes, format, read.table);
        if (line) {
            throw new OperationError("INVALID_FILE", `${label}: ${quotedBreakText(line)}. The file needs every quote closed; the operator can fix the quotes or provide the data as xlsx or JSON`);
        }
    }
    return withoutLongRows(levels, withoutValueNotes(levels, read), label);
}

/**
 * A read table without the note that tells values of every column (FORMULAS_ALL_ZERO: all are 0),
 * where the levels hold a field below "show".
 * @template {{ notes: import("pivotkit-report/operations").Finding[] }} T
 * @param {{ default: string, fields: Record<string, string> }} levels
 * @param {T} read
 * @returns {T}
 */
const withoutValueNotes = (levels, read) => (allShown(levels) ? read : { ...read, notes: read.notes.filter((n) => n.code !== "FORMULAS_ALL_ZERO") });

/** The words for a quoted value that spans lines, in a refusal. */
const quotedBreakText = (line) => `a quoted value that starts in line ${line} spans several lines; an unclosed quote can pull the rows after it, hidden values too, into one cell, so a source that hides a field is not read from this file`;

/**
 * Whether levels show every field: "show" by default and no rule below it.
 * @param {{ default: string, fields: Record<string, string> }} levels
 */
export const allShown = (levels) => levels.default === "show" && Object.values(levels.fields ?? {}).every((l) => l === "show");

/** Notes whose text is fixed and names no column (pivotkit-core's, and ROWS_DROPPED): never cleaned, whatever a hidden column is called. */
const FIXED_NOTES = new Set(["ENCODING", "SEPARATOR", "LINES_SKIPPED", "COLUMNS_RENAMED_MORE", "COLUMN_DROPPED", "COLUMNS_ADDED", "ROWS_EMPTY", "TEXT_CUT", "CHARACTERS_REMOVED", "ERROR_CELLS", "CELLS_LEFT_OUT", "FORMULAS_WITHOUT_VALUE", "ROWS_DROPPED"]);

/** Columnar data without the hidden columns. */
function withoutHidden(table, hide) {
    if (!hide.length) {
        return { columns: table.columns, types: table.types, data: table.data };
    }
    const keep = table.columns.map((c, i) => (hide.includes(fieldKey(c)) ? -1 : i)).filter((i) => i >= 0);
    return { columns: keep.map((i) => table.columns[i]), types: table.types ? keep.map((i) => table.types[i]) : undefined, data: keep.map((i) => table.data[i]) };
}

/**
 * A table loaded in the main thread (columns, rows as lists) without the columns the levels hide,
 * before it is kept (an HTTP source's answer): `dropped` says how many went, so tableData still
 * counts them as hidden. The rows are the caller's own and are changed in place, so a large answer
 * is not held twice.
 * @param {{ default: string, fields: Record<string, string> }} levels
 * @param {{ columns: string[], rows: unknown[][] }} table
 * @returns {{ columns: string[], rows: unknown[][], dropped: number }}
 */
export function withoutHiddenRows(levels, table) {
    const hide = hiddenOf(levels, table.columns, /** @type {any} */ (table).unnamed);
    if (!hide.length) {
        return { columns: table.columns, rows: table.rows, dropped: 0 };
    }
    const keep = table.columns.map((c, i) => (hide.includes(fieldKey(c)) ? -1 : i)).filter((i) => i >= 0);
    for (const row of table.rows) {
        for (let j = 0; j < keep.length; j++) {
            row[j] = row[keep[j]];
        }
        row.length = keep.length;
    }
    return { columns: keep.map((i) => table.columns[i]), rows: table.rows, dropped: hide.length };
}

/** Reader notes without those about a hidden column: nothing about it reaches the model. */
// a note of fixed text stays: its words could hold a hidden column's name ("column names") and
// dropping it would hide that rows went missing
const cleanNotes = (notes, hide) => notes.filter((n) => FIXED_NOTES.has(n.code) || !hide.some((h) => fieldKey(n.message).includes(h)));

/** Drops a kept data set. */
function forget(key) {
    keptBytes -= sizes.get(key) ?? 0;
    sizes.delete(key);
    cache.delete(key);
}

/**
 * The texts a reader cuts from a file are slices: V8 keeps a slice of 13 characters or more as a
 * pointer into the whole text it was cut from, so a kept value would keep the whole file alive, the
 * columns the policy hides included (a CSV answer's decoded text in a worker). A copy made from a
 * text of its own (" " + text, then cut) points into that one only.
 */
const SLICED_FROM = 13;

/**
 * A data set's texts (names, dictionaries, notes: every string in its plain objects and arrays) as
 * copies of their own, in place, before it is kept, so the data set holds nothing of the text it was
 * read from. Typed arrays and functions are left as they are.
 * @param {unknown} value
 */
export function ownTexts(value) {
    const own = (v) => (typeof v === "string" && v.length >= SLICED_FROM ? ` ${v}`.slice(1) : v);
    const seen = new Set();
    // an explicit stack, not recursion: any depth
    const stack = [value];
    while (stack.length) {
        const v = stack.pop();
        if (v === null || typeof v !== "object" || seen.has(v) || ArrayBuffer.isView(v) || Object.isFrozen(v)) {
            continue;
        }
        seen.add(v);
        if (Array.isArray(v)) {
            for (let i = 0; i < v.length; i++) {
                v[i] = own(v[i]);
                stack.push(v[i]);
            }
        } else if (Object.getPrototypeOf(v) === Object.prototype) {
            for (const [k, item] of Object.entries(v)) {
                v[k] = own(item);
                stack.push(v[k]);
            }
        }
    }
}

/**
 * V8 keeps the subject of the last regular expression run (for RegExp.lastMatch and its kin). After
 * a read that is a slice of the file's text (a cell, a column name), which keeps the whole text alive
 * until another expression runs, the hidden columns included. A run on an empty text replaces it;
 * every read here ends with it, also one that fails.
 */
const forgetLastSubject = () => void /$/.exec("");

/** Keeps a data set, the oldest going first, at most CACHE_ENTRIES and cacheBytes; one larger than all of it is not kept. */
function remember(key, value) {
    if (cache.has(key)) {
        // used again: now the most recent
        cache.delete(key);
        cache.set(key, value);
        return value;
    }
    const bytes = encodedBytes(value.data);
    if (bytes > cacheBytes) {
        return value;
    }
    while (cache.size && (cache.size >= CACHE_ENTRIES || keptBytes + bytes > cacheBytes)) {
        forget(cache.keys().next().value);
    }
    ownTexts(value);
    cache.set(key, value);
    sizes.set(key, bytes);
    keptBytes += bytes;
    return value;
}

/**
 * Any error of reading or of an operation as an OperationError (no file content, the file's base name
 * only); one of a limit knows which (result-limits.js).
 */
export function asOperationError(error, name) {
    if (error instanceof OperationError) {
        return error;
    }
    if (error instanceof PivotkitError) {
        const code = error.code === "LIMIT_EXCEEDED" ? "LIMIT_EXCEEDED" : error.code === "INVALID_FILE" ? "INVALID_FILE" : error.code === "INVALID_TEMPLATE" ? "INVALID_TEMPLATE" : "INTERNAL";
        if (code === "INVALID_FILE") {
            // a reader's message can quote the file (a JSON parser's snippet): the reason's code only
            const reason = typeof error.details?.reason === "string" ? error.details.reason : "INVALID_FILE";
            return new OperationError(code, `${basename(String(name ?? "file"))}: cannot be read (${reason})`);
        }
        return limitedError(code, code === "INTERNAL" ? "internal error" : String(error.message).slice(0, 300), exceededOf(error));
    }
    const cli = asCliError(error, name);
    const byCode = { NOT_FOUND: "FILE_NOT_AVAILABLE", OUTSIDE_ALLOWED_DIR: "FILE_NOT_AVAILABLE", CHANGED: "FILE_NOT_AVAILABLE", ENOENT: "FILE_NOT_AVAILABLE", EACCES: "FILE_NOT_AVAILABLE", EPERM: "FILE_NOT_AVAILABLE", ELOOP: "FILE_NOT_AVAILABLE", ENOTDIR: "FILE_NOT_AVAILABLE", NOT_REGULAR_FILE: "NOT_REGULAR_FILE", EISDIR: "NOT_REGULAR_FILE", HARD_LINK: "HARD_LINK", LIMIT_EXCEEDED: "LIMIT_EXCEEDED" };
    const code = byCode[cli.code] ?? (cli.kind === "limit" ? "LIMIT_EXCEEDED" : cli.kind === "io" ? "INVALID_FILE" : "INTERNAL");
    // a file that is missing, outside the directories or replaced says the same: no probing for files
    const message = code === "FILE_NOT_AVAILABLE" ? `${basename(String(name ?? "file"))}: not available (no such file in the allowed directories)` : code === "INTERNAL" ? "internal error" : cli.message;
    // readSafe's only limit is the size of the file
    return limitedError(code, message, code === "LIMIT_EXCEEDED" ? { limit: "fileBytes" } : undefined);
}

/**
 * The data of a file source, encoded, with the reader's notes.
 * @param {SourceSpec} spec
 * @returns {Promise<import("pivotkit-report/operations").SourceData>}
 */
export async function fileData(spec) {
    // an operator's source is named by its id or title, never by its file: the path is the operator's
    const label = spec.kind === "source" ? spec.name : basename(spec.path ?? "");
    const format = extname(spec.path ?? "").slice(1).toLowerCase();
    if (!FORMATS.has(format)) {
        throw new OperationError("UNSUPPORTED_FORMAT", `${label}: the server reads csv, tsv, txt, json and xlsx files`);
    }
    try {
        const info = await stat(/** @type {string} */ (spec.path));
        const key = JSON.stringify([spec.path, info.dev, info.ino, info.size, info.mtimeMs, spec.sheet ?? null, spec.levels, spec.timeZone ?? null, spec.limits, spec.hardLinks ?? false, spec.identity ?? null]);
        // the cache keeps what the file gives; what the source says about it (its name, whether it may be
        // scheduled) is added on every call, since one file can be a source and a file: at once. A file:
        // path is named by its file, so a report's file named after it drops the extension
        const of = (read) => ({ ...read, name: spec.name, schedulable: spec.schedulable, ...(spec.kind === "file" ? { nameIsFile: true } : {}) });
        if (cache.has(key)) {
            return of(remember(key, cache.get(key)));
        }
        const bytes = await readSafe(/** @type {string} */ (spec.path), { cwd: "/", allow: spec.allow ?? [], maxBytes: spec.limits.fileBytes ?? SERVER_LIMITS.fileBytes, hardLinks: spec.hardLinks ?? false });
        if (spec.identity && (await identityAt(/** @type {string} */ (spec.path))) !== spec.identity) {
            // replaced since the registry looked: it may be a source's file now
            throw Object.assign(new Error("replaced"), { code: "ENOENT" });
        }
        const { table, notes } = checkedRead(spec.levels, bytes, format, await readTable(bytes, label, { format, ...(spec.sheet ? { sheet: spec.sheet } : {}), ...(spec.timeZone ? { timeZone: spec.timeZone } : {}), limits: spec.limits }), label);
        const hide = hiddenOf(spec.levels, table.columns, table.unnamed);
        const data = encode(withoutHidden(table, hide), { timeZone: spec.timeZone ?? "UTC", limits: spec.limits });
        return of(remember(key, { data, notes: cleanNotes(notes, hide), hidden: hide.length, missed: missedOf(spec.levels, table.columns), stats: sourceStats(data), asOf: asOfText(info.mtime) }));
    } catch (e) {
        const error = asOperationError(e, spec.path);
        if (spec.kind !== "source") {
            throw error;
        }
        // the operator's file name stays on the server
        throw error.code === "FILE_NOT_AVAILABLE" ? sourceNotAvailable(spec.name) : limitedError(error.code, error.message.split(basename(spec.path ?? "")).join(spec.name), exceededOf(error));
    } finally {
        forgetLastSubject();
    }
}

/** The answer for a source whose file is not there or cannot be read: it names the source, never the operator's file. */
export const sourceNotAvailable = (name) => new OperationError("FILE_NOT_AVAILABLE", `the source ${name} is not available now; tell the operator`);

/** A loaded table over a limit (limits.rows, limits.columns, limits.importCells), as pivotkit-core words it. */
export const overLimit = (limit, value, max, what) => ownError(limitedError("LIMIT_EXCEEDED", limitText(value, max, what, `limits.${limit}`), { limit, value, max }));

/**
 * A host's value as a plain value encode() reads without running the host's code: text cut at the
 * longest a loaded table may hold, a Date copied, any other object written as encode writes it
 * (JSON) and cut too. Reading it may run the host's code (a getter, toJSON): its errors are the
 * source's.
 */
function plainOf(value, max) {
    if (value === null || value === undefined || typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") {
        return value;
    }
    if (typeof value === "string") {
        return value.length > max ? value.slice(0, max) : value;
    }
    if (value instanceof Date) {
        return new Date(Date.prototype.getTime.call(value));
    }
    let text;
    try {
        text = typeof value === "object" ? (JSON.stringify(value) ?? "") : String(value);
    } catch {
        // as encode does with a value it cannot write
        text = "";
    }
    return text.length > max ? text.slice(0, max) : text;
}

/** A row's own keys, at most `max` of them: one key more than that ends the count. */
function keysOf(row, max) {
    const keys = [];
    for (const key in row) {
        if (Object.hasOwn(row, key)) {
            keys.push(key);
            if (keys.length > max) {
                break;
            }
        }
    }
    return keys;
}

/**
 * What a code source's load() gave, read once into plain values (the host's code, getters and toJSON,
 * runs only here, and its errors are the source's): checked against the run limits a file has (rows
 * before any is read, columns, cells), texts cut at limits.textLength, hidden fields left out. Rows
 * (`[{...}]` or `{ rows, asOf }`) or columnar data (`{ columns, types?, data, asOf? }`), always as
 * columnar data, with the rows counted (also when no column is left).
 * @param {unknown} loaded
 * @param {SourceSpec} spec
 * @returns {{ columnar: { columns: string[], types?: string[], data: unknown[][] }, length: number, asOf: unknown, hidden: number, missed: string[] | null }}
 */
function loadedTable(loaded, spec) {
    const limits = { ...LIMITS, ...spec.limits };
    const shape = /** @type {any} */ (loaded);
    const rows = Array.isArray(shape) ? shape : shape && typeof shape === "object" && Array.isArray(shape.rows) && !Array.isArray(shape.columns) ? shape.rows : null;
    const asOf = plainAsOf(Array.isArray(shape) ? undefined : shape?.asOf);
    if (rows) {
        if (rows.length > limits.rows) {
            throw overLimit("rows", rows.length, limits.rows, "rows");
        }
        const keys = new Set();
        /** @type {string[][]} */
        const rowKeys = [];
        for (const row of rows) {
            const own = row !== null && typeof row === "object" ? keysOf(row, limits.columns) : [];
            for (const k of own) {
                keys.add(k);
            }
            if (keys.size > limits.columns) {
                throw overLimit("columns", keys.size, limits.columns, "columns");
            }
            rowKeys.push(own);
        }
        if (rows.length * keys.size > limits.importCells) {
            throw overLimit("importCells", rows.length * keys.size, limits.importCells, "cells");
        }
        const hide = new Set(hiddenOf(spec.levels, [...keys]));
        return { columnar: columnsOfRows(rows, rowKeys, hide, limits.textLength), length: rows.length, asOf, hidden: hide.size, missed: missedOf(spec.levels, keys) };
    }
    if (!shape || typeof shape !== "object" || typeof shape.column === "function" || !Array.isArray(shape.columns) || !Array.isArray(shape.data)) {
        throw ownError(new OperationError("INTERNAL", "a code source returns rows, { rows, asOf } or columnar data ({ columns, types, data, asOf }), not encoded data, so hidden fields can be dropped"));
    }
    if (shape.columns.length > limits.columns) {
        throw overLimit("columns", shape.columns.length, limits.columns, "columns");
    }
    const count = shape.data.reduce((n, column) => Math.max(n, Array.isArray(column) ? column.length : 0), 0);
    if (count > limits.rows) {
        throw overLimit("rows", count, limits.rows, "rows");
    }
    if (count * shape.columns.length > limits.importCells) {
        throw overLimit("importCells", count * shape.columns.length, limits.importCells, "cells");
    }
    const columns = Array.from(shape.columns, (c) => String(plainOf(c, limits.textLength)));
    const types = Array.isArray(shape.types) ? Array.from(shape.types, (t) => (typeof t === "string" ? t : undefined)) : undefined;
    const data = columns.map((_, i) => (Array.isArray(shape.data[i]) ? Array.from(shape.data[i], (v) => plainOf(v, limits.textLength)) : []));
    if (data.some((column) => column.length !== count)) {
        // encode() refuses columns of different lengths
        throw ownError(new OperationError("INTERNAL", "internal error"));
    }
    const hide = hiddenOf(spec.levels, columns);
    return { columnar: withoutHidden({ columns, types, data }, hide), length: count, asOf, hidden: hide.length, missed: missedOf(spec.levels, columns) };
}

/** A host's asOf as a plain value (a Date read without its own methods). */
const plainAsOf = (value) => (value instanceof Date ? Date.prototype.getTime.call(value) : typeof value === "string" || typeof value === "number" ? value : undefined);

/**
 * Rows as columnar data, read as encode() reads rows: keys that differ only in case are one column,
 * named by its first spelling, a later value of a row wins, a missing value is null. Hidden fields
 * (by their field key) are left out, and their values are never read. encode()'s columnCase notes
 * about such keys are not made (nothing reads a data set's encode notes).
 * @param {unknown[]} rows
 * @param {string[][]} rowKeys  each row's own keys
 * @param {Set<string>} hide  the field keys of the hidden fields
 * @param {number} max  limits.textLength
 */
function columnsOfRows(rows, rowKeys, hide, max) {
    /** @type {Map<string, number>} a column by its name in lower case */
    const index = new Map();
    /** @type {Map<string, number>} each spelling's column, -1 for a hidden field (decided once per spelling) */
    const columnOf = new Map();
    /** @type {string[]} */
    const columns = [];
    /** @type {unknown[][]} */
    const data = [];
    for (let r = 0; r < rows.length; r++) {
        const row = /** @type {Record<string, unknown>} */ (rows[r]);
        for (const k of rowKeys[r]) {
            let c = columnOf.get(k);
            if (c === undefined) {
                c = hide.has(fieldKey(k)) ? -1 : index.get(k.toLowerCase());
                if (c === undefined) {
                    c = columns.length;
                    index.set(k.toLowerCase(), c);
                    columns.push(k);
                    data.push(new Array(rows.length).fill(null));
                }
                columnOf.set(k, c);
            }
            if (c >= 0) {
                data[c][r] = plainOf(row[k], max);
            }
        }
    }
    return { columns, data };
}

/**
 * A code source's loaded data (what its load() gave) as a packed table for a worker (a table job,
 * packed.js): checked against the run limits, hidden fields dropped (the table's `dropped` counts
 * them, since the worker never sees them), the rows counted; asOf the source's own (parsed,
 * sources/as-of.js), else now, fixed here so kept data keeps its time. Keeping and reusing it is
 * sources/run.js's; encoding it is the worker's (tableData). Errors of pivotkit's own checks are
 * marked (ownError); an error of the host's code while its data is read is the source's failure.
 * @param {SourceSpec} spec
 * @param {unknown} loaded
 * @returns {{ table: import("./packed.js").PackedTable, asOf: string, missed: string[] | null }}  missed: missedOf's
 */
export function codeTable(spec, loaded) {
    // the host's code runs here: its errors pass unmarked
    const { columnar, length, asOf, hidden, missed } = loadedTable(loaded, spec);
    // when the host says the data is from, else when load() gave it
    return { table: packTable(columnar, length, hidden), asOf: (asOf !== undefined ? asOfText(asOf) : null) ?? /** @type {string} */ (asOfText(new Date())), missed };
}

/**
 * What encode() reads of a table job's table, and its hidden fields: a packed table (packed.js)
 * unpacked, rows as lists turned into columns, columnar data as it is; the columns the levels hide
 * left out (`hide`, their field keys) and those left out before the table was kept (`dropped`). A
 * packed table without any column comes as that many empty rows, so its row count stays.
 * @param {SourceSpec} spec
 * @param {any} table
 * @returns {{ input: unknown, hide: string[], dropped: number }}
 */
function columnarOf(spec, table) {
    // columns dropped before the table was kept count as hidden too
    const dropped = Number(table?.dropped) || 0;
    const plain = isPacked(table) ? unpackTable(table) : table;
    if (Array.isArray(plain)) {
        return { input: plain, hide: [], dropped };
    }
    if (!Array.isArray(plain?.columns)) {
        throw new OperationError("INTERNAL", "a table has columns and rows (or columnar data)");
    }
    const columns = plain.columns.map(String);
    const hide = hiddenOf(spec.levels, columns, plain.unnamed);
    const columnar = Array.isArray(plain.data) ? { columns, types: plain.types, data: plain.data } : { columns, data: columns.map((_, i) => /** @type {unknown[][]} */ (plain.rows ?? []).map((row) => (Array.isArray(row) ? row[i] : undefined))) };
    return { input: withoutHidden(columnar, hide), hide, dropped };
}

/**
 * A table loaded in the main thread (an HTTP or code source's rows, data sent in a request), in a
 * worker: hidden columns dropped, encoded, kept by its key (a key of null: never kept). A code
 * source's table comes packed (packed.js), its hidden fields left out already.
 * @param {SourceSpec} spec
 * @param {{ columns: string[], rows: unknown[][], repeats?: Record<string, string> } | { columns: string[], types?: string[], data: unknown[][] } | import("./packed.js").PackedTable} table  rows as lists in the columns' order (repeats: SourceStats'), columnar, or packed
 * @param {string | null} key  sources/keys.js tableKeyOf
 * @param {string | null} [asOf]  when the data is from (sources/as-of.js asOfText)
 * @param {import("pivotkit-report/operations").Finding[]} [notes]
 */
export function tableData(spec, table, key, asOf = null, notes = []) {
    const of = (read) => ({ ...read, name: spec.name, schedulable: spec.schedulable });
    if (key !== null && cache.has(key)) {
        return of(remember(key, cache.get(key)));
    }
    const { input, hide, dropped } = columnarOf(spec, table);
    try {
        const data = encode(/** @type {any} */ (input), { timeZone: spec.timeZone ?? "UTC", limits: spec.limits });
        const out = { data, notes: cleanNotes(notes, hide), hidden: hide.length + dropped, stats: { ...sourceStats(data), ...(table && "repeats" in table ? { repeats: table.repeats } : {}) }, asOf: asOf ?? asOfText(new Date()) };
        return of(key !== null ? remember(key, out) : out);
    } catch (e) {
        throw asOperationError(e, spec.name);
    }
}

/**
 * A rows job (records.js): the worker reads the source's data, posts its head (the columns, their
 * types and the row count, and for a view the fields it uses) and waits. The main thread decides what
 * leaves and answers with the columns to write, or stops it; the worker then writes those columns
 * piece by piece, one piece for each pull (records-writer.js).
 */
export const RECORDS_JOB = "pivotkit:records";

/** A table job that only reads a CSV answer into a packed table (packedUpload), no operation's name. */
export const READ_JOB = "pivotkit:read";

/**
 * A file's bytes read in a worker with the server's import limits: the reader's table and notes.
 * @param {SourceSpec} spec
 * @param {{ bytes: Uint8Array, format: string, sheet?: string }} upload
 */
async function readUpload(spec, upload) {
    const format = String(upload.format ?? "").toLowerCase();
    if (!FORMATS.has(format)) {
        throw new OperationError("UNSUPPORTED_FORMAT", `${spec.name}: the server reads csv, tsv, txt, json and xlsx files`);
    }
    if (upload.bytes.length > (spec.limits.fileBytes ?? SERVER_LIMITS.fileBytes)) {
        throw limitedError("LIMIT_EXCEEDED", `${spec.name}: the file is larger than the server reads (limits.fileBytes)`, { limit: "fileBytes" });
    }
    try {
        return checkedRead(spec.levels, upload.bytes, format, await readTable(upload.bytes, `${spec.name}.${format}`, { format, ...(upload.sheet ? { sheet: upload.sheet } : {}), ...(spec.timeZone ? { timeZone: spec.timeZone } : {}), limits: spec.limits }), spec.name);
    } catch (e) {
        // the caller's own file (inline:): its reader's sentence, not only a code (sources/inline.js)
        throw spec.kind === "inline" ? await uploadError(e, upload, spec.limits) : asOperationError(e, spec.name);
    }
}

/**
 * A file's bytes handed in (an upload), read in a worker with the server's import limits, then as
 * tableData.
 * @param {SourceSpec} spec
 * @param {{ bytes: Uint8Array, format: string, sheet?: string }} upload
 * @param {string | null} key
 * @param {string | null} [asOf]
 */
export async function uploadData(spec, upload, key, asOf = null) {
    if (key !== null && cache.has(key)) {
        return { ...remember(key, cache.get(key)), name: spec.name, schedulable: spec.schedulable };
    }
    try {
        const read = await readUpload(spec, upload);
        return { ...tableData(spec, read.table, key, asOf, read.notes), missed: missedOf(spec.levels, read.table.columns) };
    } finally {
        forgetLastSubject();
    }
}

/**
 * An HTTP source's CSV answer read in a worker into a packed table (packed.js) for the main thread to
 * keep: the columns the levels hide left out before it leaves the worker (the table's `dropped`
 * counts them), the reader's notes about them too; the rows counted, also when no column is left.
 * Its data set is kept in this worker by its key too, as uploadData keeps it, so the operation's job
 * that follows goes without the table.
 * @param {SourceSpec} spec
 * @param {{ bytes: Uint8Array, format: string }} upload
 * @param {string | null} key  sources/keys.js tableKeyOf
 * @param {string | null} asOf
 * @returns {Promise<{ table: import("./packed.js").PackedTable, notes: import("pivotkit-report/operations").Finding[], missed: string[] | null }>}
 */
export async function packedUpload(spec, upload, key, asOf) {
    try {
        return await packedRead(spec, upload, key, asOf);
    } finally {
        forgetLastSubject();
    }
}

/** packedUpload's work. */
async function packedRead(spec, upload, key, asOf) {
    const read = await readUpload(spec, upload);
    const { table } = read;
    const hide = hiddenOf(spec.levels, table.columns, table.unnamed);
    const notes = cleanNotes(read.notes, hide);
    const columnar = withoutHidden(table, hide);
    const packed = packTable(columnar, table.data[0]?.length ?? 0, hide.length);
    if (key !== null) {
        // encoded from the reader's values (unpackTable gives a worker that gets the table later the
        // same ones); without any column left from the packed table, which keeps the row count
        tableData(spec, columnar.columns.length ? { ...columnar, dropped: hide.length } : packed, key, asOf, notes);
    }
    return { table: packed, notes, missed: missedOf(spec.levels, table.columns) };
}
