// The spawning helper the CLI tests share (helpers.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { run } from "./helpers.js";

// #1070: a run that ends before it reads its stdin closes the pipe, and the helper's write then fails
// with EPIPE (EOF on Windows). The input is far larger than a pipe's buffer, so the write is still pending when the
// child ends, on every run
test("run: a child that ends without reading stdin gives its outcome, not a write error from the input", async () => {
    const r = await run(["--version"], { input: "x".repeat(4 * 1024 * 1024) });
    assert.equal(r.code, 0, r.stderr);
    assert.match(r.stdout, /\d+\.\d+\.\d+/);
});
