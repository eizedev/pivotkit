// The number of file threads (src/file-threads.js): what the commands set, and what check-config says
// of a number the operator set. That it takes effect: dead-drive.test.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fewThreadsText, sizeFileThreads } from "../src/file-threads.js";

const withFiles = (n, workers) => ({ ...(workers ? { compute: { workers } } : {}), sources: { ...Object.fromEntries(Array.from({ length: n }, (_, i) => [`s${i}`, { file: "a.csv" }])), web: { http: {} } } });
const sized = (n, given, workers) => {
    const env = given === undefined ? {} : { UV_THREADPOOL_SIZE: given };
    sizeFileThreads(/** @type {any} */ (withFiles(n, workers)), env);
    return env.UV_THREADPOOL_SIZE;
};

test("more threads than file sources can hold, up to what libuv starts; a number the operator set stays", () => {
    assert.deepEqual([sized(0), sized(20), sized(5000)], ["16", "96", "1024"]);
    // a hanging file holds a read in each worker, one for the automatic values and a lookup
    assert.deepEqual([sized(20, undefined, 2), sized(10, undefined, 4), sized(3, undefined, 8), sized(2, undefined, "many")], ["96", "76", "46", "24"]);
    // compose sets a variable without a value to the empty text, which would be one thread
    assert.deepEqual([sized(20, ""), sized(20, "8")], ["96", "8"]);
    assert.doesNotThrow(() => sizeFileThreads(/** @type {any} */ ({}), {}));
});

test("check-config names a number that the file sources alone can use up", () => {
    const said = (n, given) => fewThreadsText(/** @type {any} */ (withFiles(n)), { UV_THREADPOOL_SIZE: given });
    assert.match(String(said(8, "32")), /^if the sources' files are on a network drive that does not answer, the 8 sources can hold 32 file threads, .*: UV_THREADPOOL_SIZE is 32; .*\(the server then takes 48\) or set more than 32$/);
    assert.match(String(said(1, "none")), /^if the source's file is on a network drive that does not answer, it can hold 4 file threads/);
    // before libuv 1.52.1 a process on Windows cannot give itself the number
    const windows = (uv, n, given) => {
        const env = { UV_THREADPOOL_SIZE: given };
        sizeFileThreads(/** @type {any} */ (withFiles(n)), env, { platform: "win32", versions: { uv } });
        return fewThreadsText(/** @type {any} */ (withFiles(n)), env, { platform: "win32", versions: { uv } });
    };
    assert.match(String(windows("1.51.0", 1)), /^if the source's file is on a network drive .*: UV_THREADPOOL_SIZE is not set, .* on Windows .*starts 4 file threads; set more than 4 for the service/);
    assert.match(String(windows("1.51.0", 8, "32")), /^if .*: UV_THREADPOOL_SIZE is 32; set more than 32$/);
    assert.deepEqual([windows("1.51.0", 0), windows("1.51.0", 8, "33"), windows("1.52.1", 8), windows("1.53.0", 8), windows("2.0.0", 8)], [null, null, null, null, null]);
    assert.deepEqual([said(8, "33"), said(5000, "1024"), said(8, undefined), said(8, ""), said(0, "1")], [null, null, null, null, null]);
});
