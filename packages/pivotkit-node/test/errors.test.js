// The error mapping and the input helpers in one process, which pivotkit-cli's spawned runs reach only
// one case at a time: asCliError for every kind of error, readStdin, the refusals of allowedDirs and
// readSafe's check that the file it opened is the one it found.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PivotkitError } from "pivotkit-core";
import { OperationError } from "pivotkit-report/operations";
import { CliError, allowedDirs, asCliError, readSafe, readStdin } from "pivotkit-node/files";
import { tempDir } from "./helpers.js";

const RLO = String.fromCodePoint(0x202e);

test("asCliError: a CliError stays itself; pivotkit-core's errors by their code, named by the file's base name once", () => {
    const own = new CliError("usage", "UNKNOWN_OPTION", "--x: unknown");
    assert.equal(asCliError(own, "/data/sales.csv"), own);
    const kinds = { LIMIT_EXCEEDED: "limit", INVALID_TEMPLATE: "template", INVALID_FILE: "io", INVALID_OPTION: "usage", INVALID_VIEW: "internal" };
    for (const [code, kind] of Object.entries(kinds)) {
        const e = asCliError(new PivotkitError(code, "something is wrong"), "/data/sales.csv");
        assert.deepEqual([e.kind, e.code, e.message], [kind, code, "sales.csv: something is wrong"], code);
    }
    // a reason in the details is the code; a message that names the file already is not named again
    const damaged = asCliError(new PivotkitError("INVALID_FILE", '"sales.csv": damaged', { reason: "DAMAGED" }), "/data/sales.csv");
    assert.deepEqual([damaged.code, damaged.message], ["DAMAGED", '"sales.csv": damaged']);
    assert.equal(asCliError(new PivotkitError("INVALID_OPTION", `a${RLO}b`)).message, "ab");
});

test("asCliError: an operation's error by its code", () => {
    const kinds = { LIMIT_EXCEEDED: "limit", INVALID_INPUT: "usage", INTERNAL: "internal", SOURCE_NOT_FOUND: "io" };
    for (const [code, kind] of Object.entries(kinds)) {
        const e = asCliError(new OperationError(code, "no such thing"));
        assert.deepEqual([e.kind, e.code, e.message], [kind, code, "no such thing"], code);
    }
});

test("asCliError: Node's file errors say what their code means, about the file's base name only, never its content", () => {
    const meaning = { ENOENT: "not found", EACCES: "not allowed to read or write", EPERM: "not allowed to read or write", EISDIR: "is a directory", ENOTDIR: "a part of the path is not a directory", ELOOP: "is a symbolic link", EEXIST: "exists", ENOSPC: "no space left on the disk", EROFS: "the file system is read-only" };
    for (const [code, text] of Object.entries(meaning)) {
        const error = Object.assign(new Error(`${code}: open '/secret/dir/pay.csv' Alice,5000`), { code });
        const e = asCliError(error, "/secret/dir/pay.csv");
        assert.deepEqual([e.kind, e.code, e.message], ["io", code, `pay.csv: ${text}`], code);
        assert.equal(asCliError(error).message, `file: ${text}`, code);
    }
    // a code that is not a file's: internal, with the message cleaned
    const other = asCliError(Object.assign(new Error(`socket${RLO} hang up`), { code: "ECONNRESET" }));
    assert.deepEqual([other.kind, other.code, other.message], ["internal", "INTERNAL", "socket hang up"]);
    assert.deepEqual([asCliError("a string").code, asCliError("a string").message], ["INTERNAL", "a string"]);
});

test("readStdin joins its chunks, and refuses more than the limit as stdin", async () => {
    async function* chunks(...parts) {
        for (const part of parts) yield new TextEncoder().encode(part);
    }
    assert.equal(new TextDecoder().decode(await readStdin(chunks("Region,", "Sales\n", "North,1\n"), 100)), "Region,Sales\nNorth,1\n");
    assert.equal((await readStdin(chunks(), 100)).length, 0);
    assert.equal((await readStdin(chunks("12345"), 5)).length, 5);
    await assert.rejects(readStdin(chunks("123", "456"), 5, "uploadBytes"), (e) => e instanceof CliError && e.kind === "limit" && e.code === "LIMIT_EXCEEDED" && /^stdin: .*limits\.uploadBytes/.test(e.message));
});

test("allowedDirs gives real paths, and refuses a missing directory or a file by its base name", async () => {
    const dir = tempDir();
    mkdirSync(join(dir, "data"));
    writeFileSync(join(dir, "notes.txt"), "x");
    const [real] = await allowedDirs(["data"], dir);
    assert.equal(real, await fs.realpath(join(dir, "data")));
    await assert.rejects(allowedDirs(["data", "gone/deeper"], dir), (e) => e.kind === "usage" && e.code === "ALLOW_DIR_NOT_FOUND" && e.message === "--allow-dir deeper: not found");
    await assert.rejects(allowedDirs(["notes.txt"], dir), (e) => e.kind === "usage" && e.code === "ALLOW_DIR_NOT_DIRECTORY" && e.message === "--allow-dir notes.txt: not a directory");
});

test("readSafe refuses a file that another took the place of between the open and the check: another inode, device or real path", async () => {
    const dir = tempDir();
    writeFileSync(join(dir, "sales.csv"), "Region\nNorth\n");
    const options = { cwd: dir, allow: [], maxBytes: 1000 };
    assert.equal(new TextDecoder().decode(await readSafe("sales.csv", options)), "Region\nNorth\n");
    const { stat, realpath } = fs;
    let calls = 0;
    for (const swapped of [
        // the path's stat after the open names another inode or device, as when the file was replaced in between
        { stat: async (...args) => ({ ...(await stat(...args)), ino: -1 }) },
        { stat: async (...args) => ({ ...(await stat(...args)), dev: -1 }) },
        // the path leads elsewhere after the open, or nowhere, as when a directory on the way became a link
        { realpath: async (...args) => (++calls === 1 ? realpath(...args) : join(dir, "elsewhere.csv")) },
        { realpath: async (...args) => (++calls === 1 ? realpath(...args) : Promise.reject(new Error("gone"))) }
    ]) {
        calls = 0;
        Object.assign(fs, swapped);
        syncBuiltinESMExports();
        try {
            await assert.rejects(readSafe("sales.csv", options), (e) => e.kind === "io" && e.code === "CHANGED" && e.message === "sales.csv: changed while it was opened", Object.values(swapped)[0].toString());
        } finally {
            Object.assign(fs, { stat, realpath });
            syncBuiltinESMExports();
        }
    }
    assert.equal((await readSafe("sales.csv", options)).length, 13);
});
