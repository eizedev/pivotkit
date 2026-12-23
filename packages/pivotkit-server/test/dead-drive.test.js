// A source file on a drive that does not answer, with the real commands and a file thread that is
// really blocked (fixtures/dead-drive.js): Node waits for such a thread at every exit.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { closeSync, constants, mkdirSync, openSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { EventEmitter } from "node:events";
import { createServer } from "node:net";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { until } from "../../../tests/until.js";
import { createHeldFiles } from "../src/worker-end.js";
import { POSIX, tempDir } from "./helpers.js";

const pipes = { skip: POSIX ? false : "Windows has no named pipes in the file system" };
const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const SERVER = path("../bin/pivotkit-server.js");
const MCP = path("../../pivotkit-mcp/bin/pivotkit-mcp.js");

/** More sources on the dead drive than the four threads Node starts with, and what a command needs of them. */
const DEAD = ["pay", "b", "c", "d", "e", "f"];

/** A message to an MCP server as its line over stdio, and the first one. */
const messageLine = (message) => `${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`;
const INITIALIZE = { id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } } };

const describeSource = (id, source) => ({ id, method: "tools/call", params: { name: "describe_source", arguments: { source } } });
const renderCsv = (id, source, field) => ({ id, method: "tools/call", params: { name: "render_view", arguments: { source, view: { rows: [field] }, format: "csv" } } });
const session = (...calls) => [INITIALIZE, { method: "notifications/initialized" }, ...calls].map(messageLine).join("");

/**
 * A folder with a configuration of one local source and DEAD on the dead drive, and how to run a command on it.
 * `start.answer()` brings the drive back: the calls that hang go on, and later ones do not hang.
 * @param {Record<string, unknown>} [more]  more of the configuration
 */
function setUp(more = {}) {
    const dir = realpathSync(tempDir());
    for (const folder of ["dead", "out"]) {
        mkdirSync(join(dir, folder));
    }
    writeFileSync(join(dir, "dead", "pay.csv"), "Name,Salary\nAnn,1\n");
    writeFileSync(join(dir, "local.csv"), "Region,Amount\nNorth,1\n");
    writeFileSync(join(dir, "config.json"), JSON.stringify({ sources: { ...Object.fromEntries(DEAD.map((id) => [id, { file: "dead/pay.csv" }])), local: { file: "local.csv" } }, output: { dir: "out" }, http: { port: 0 }, ...more }));
    execFileSync("mkfifo", [join(dir, "pipe")]);
    const start = (bin, args, env = {}) => {
        const child = spawn(process.execPath, ["--import", pathToFileURL(path("fixtures/dead-drive.js")).href, bin, ...args, "--config", join(dir, "config.json")], { env: { ...process.env, DEAD_DRIVE: join(dir, "dead"), DEAD_PIPE: join(dir, "pipe"), UV_THREADPOOL_SIZE: "", ...env } });
        const said = { text: "", code: /** @type {number | null | undefined} */ (undefined) };
        for (const stream of [child.stdout, child.stderr]) {
            stream.on("data", (piece) => (said.text += piece));
        }
        child.on("close", (code) => (said.code = code));
        return { child, said };
    };
    const answer = () => {
        const writer = openSync(join(dir, "pipe"), constants.O_WRONLY | constants.O_NONBLOCK);
        rmSync(join(dir, "pipe"));
        closeSync(writer);
    };
    return Object.assign(start, { answer, out: join(dir, "out"), reports: () => readdirSync(join(dir, "out")) });
}

/** The address a server names once it listens. */
const addressOf = async (said) => (await until(() => /http:\/\/127\.0\.0\.1:\d+/.exec(said.text), { tries: 2000, message: said.text }))[0];

/** The exit code of a command, once it has ended. */
const codeOf = async (said, name = "") => (await until(() => said.code !== undefined, { tries: 2000, message: `${name}: ${said.text}` }), said.code);

/** Only the reads hang: the drive went away after the file was looked up. */
const READS = { DEAD_READS: "1" };

test("check-config prints its whole report and ends with its exit code", pipes, async () => {
    const start = setUp();
    for (const [bin, ...args] of [[SERVER, "check-config"], [MCP, "--check-config"]]) {
        const { child, said } = start(bin, args);
        try {
            await until(() => said.code !== undefined, { tries: 2000 });
            assert.equal(said.code, 1, said.text);
            assert.match(said.text.replace(/\s+/g, " "), /PROBLEM: sources\.pay\.file: dead\/pay\.csv cannot be looked up \(TIMEOUT\)/);
            assert.match(said.text.replace(/\s+/g, " "), /cannot be looked up: sources\.pay\.file, sources\.b\.file, .*sources\.f\.file\. Until/);
        } finally {
            child.kill("SIGKILL");
        }
    }
});

test("check-config also ends when the drive goes away before the file is read", pipes, async () => {
    const { child, said } = setUp({ compute: { timeMs: 200 } })(SERVER, ["check-config"], READS);
    try {
        assert.equal(await codeOf(said), 0, said.text);
        assert.match(said.text.replace(/\s+/g, " "), /WARNING[^:]*: sources\.pay: its columns could not be read to check the policy \(the file was not read within 0\.2 s, compute\.timeMs\)/);
    } finally {
        child.kill("SIGKILL");
    }
});

test("a check-config that is stopped leaves no process behind", pipes, async () => {
    const { child, said } = setUp()(SERVER, ["check-config"], { DEAD_LOOKUP_MS: "600000" });
    await until(() => said.text.includes("dead drive asked"), { tries: 2000 });
    child.kill("SIGKILL");
    // its streams close once the process that did the check, which has them too, is gone
    await until(() => said.code !== undefined);
});

test("beside more dead sources than Node has file threads, serve starts with output.dir and answers for the local source", pipes, async () => {
    const { child, said } = setUp()(SERVER, ["serve"]);
    try {
        const url = await addressOf(said);
        const status = async (id) => (await fetch(`${url}/api/v1/sources/${id}`, { signal: AbortSignal.timeout(10_000) })).status;
        assert.deepEqual(await Promise.all([...DEAD, "local"].map(status)), [...DEAD.map(() => 404), 200]);
    } finally {
        child.kill("SIGKILL");
    }
});

test("beside the same sources, pivotkit-mcp answers for the local source over stdio, by both of its commands", pipes, async () => {
    const start = setUp();
    for (const [bin, ...args] of [[MCP], [SERVER, "mcp"]]) {
        const { child, said } = start(bin, args);
        const send = (message) => child.stdin.write(messageLine(message));
        const describe = (id, source) => send(describeSource(id, source));
        try {
            send(INITIALIZE);
            await until(() => said.text.includes('"id":1'), { tries: 2000 });
            send({ method: "notifications/initialized" });
            DEAD.forEach((source, i) => describe(10 + i, source));
            describe(2, "local");
            const answer = await until(() => said.text.split("\n").find((line) => line.endsWith("}") && line.includes('"id":2')), { tries: 1000, message: said.text });
            assert.match(answer, /Region/);
            assert.doesNotMatch(answer, /"isError":true/);
        } finally {
            child.kill("SIGKILL");
        }
    }
});

test("a server that is stopped, one that could not start and an MCP server without a client end beside a held file thread, with their exit codes", pipes, async () => {
    const start = setUp({ compute: { timeMs: 2000 } });
    const taken = createServer().listen(0, "127.0.0.1");
    await until(() => taken.listening);
    const port = String(/** @type {import("node:net").AddressInfo} */ (taken.address()).port);
    // the client gets its answer, then closes its end of the pipe
    const describeLocal = session(describeSource(2, "local"));
    // it takes signals from just after the line that names its address
    const stopOnceItAnswers = async ({ child, said }) => {
        const url = await addressOf(said);
        assert.equal((await fetch(`${url}/api/v1/sources/local`)).status, 200);
        child.kill("SIGTERM");
    };
    try {
        for (const { name, bin, args, end, code, answers = /dead drive asked/ } of [
            { name: "serve, stopped", bin: SERVER, args: ["serve"], code: 0, end: stopOnceItAnswers },
            { name: "serve, port in use", bin: SERVER, args: ["serve", "--port", port], code: 2, end: () => undefined },
            { name: "pivotkit-mcp, its client gone", bin: MCP, args: [], code: 0, answers: /Region.*"id":2/, end: async ({ child, said }) => (child.stdin.write(describeLocal), await until(() => said.text.includes('"id":2'), { tries: 2000 }), child.stdin.end()) }
        ]) {
            const run = start(bin, args);
            try {
                await end(run);
                assert.equal(await codeOf(run.said, name), code, `${name}: ${run.said.text}`);
                assert.match(run.said.text, /dead drive asked/, name);
                assert.match(run.said.text, answers, name);
            } finally {
                run.child.kill("SIGKILL");
            }
        }
    } finally {
        taken.close();
    }
});

test("a read that hangs in a worker keeps neither a stopped server nor an MCP server without a client, also after its time", pipes, async () => {
    // the request still runs at the end, or it ran out of time before
    for (const [timeMs, runs] of [[3000, true], [300, false]]) {
        const start = setUp({ compute: { timeMs }, http: { port: 0, graceMs: 500 }, policy: { autoValues: false } });
        const server = start(SERVER, ["serve"], READS);
        const client = start(MCP, [], READS);
        try {
            const url = await addressOf(server.said);
            const asked = fetch(`${url}/api/v1/sources/pay`).then((r) => r.status, () => "cut off");
            client.child.stdin.write(session(describeSource(2, "pay")));
            for (const { said } of [server, client]) {
                await until(() => said.text.includes("dead drive asked") && (runs || said.text.includes("TIMEOUT")), { tries: 2000, message: said.text });
            }
            server.child.kill("SIGTERM");
            client.child.stdin.end();
            assert.equal(await codeOf(server.said, "serve"), 0, server.said.text);
            assert.match(server.said.text, /stopped/);
            assert.equal(await codeOf(client.said, "pivotkit-mcp"), 0, client.said.text);
            assert.equal(await asked, runs ? "cut off" : 504);
        } finally {
            server.child.kill("SIGKILL");
            client.child.kill("SIGKILL");
        }
    }
});

test("a report that runs is finished: at SIGTERM its caller gets it, and it and one that waits for a worker are written after an MCP client is gone", pipes, async () => {
    const start = setUp({ policy: { autoValues: false }, compute: { workers: 1 } });
    const server = start(SERVER, ["serve"], READS);
    const client = start(MCP, [], READS);
    try {
        const url = await addressOf(server.said);
        const asked = fetch(`${url}/api/v1/sources/pay`).then((r) => r.status);
        client.child.stdin.write(session(renderCsv(2, "pay", "Name")));
        for (const { said } of [server, client]) {
            await until(() => said.text.includes("dead drive asked"), { tries: 2000, message: said.text });
        }
        server.child.kill("SIGTERM");
        // the only worker is taken by now, so this one waits for it
        client.child.stdin.end(messageLine(renderCsv(3, "local", "Region")));
        await until(() => server.said.text.includes("stopping"), { tries: 2000 });
        // longer than an idle process may take to end (exit.js)
        await new Promise((resolve) => setTimeout(resolve, 2500));
        assert.deepEqual([server.said.code, client.said.code, start.reports()], [undefined, undefined, []]);
        start.answer();
        assert.equal(await asked, 200);
        assert.deepEqual([await codeOf(server.said, "serve"), await codeOf(client.said, "pivotkit-mcp")], [0, 0]);
        assert.equal(start.reports().filter((name) => name.endsWith(".csv")).length, 2, client.said.text);
    } finally {
        server.child.kill("SIGKILL");
        client.child.kill("SIGKILL");
    }
});

test("after an MCP client is gone, reports that take longer than compute.timeMs to write are still written", pipes, async () => {
    const start = setUp({ policy: { autoValues: false }, compute: { timeMs: 1000 } });
    // the directory for the reports is what does not answer
    const { child, said } = start(MCP, [], { ...READS, DEAD_DRIVE: start.out });
    try {
        child.stdin.write(session(renderCsv(2, "local", "Region"), renderCsv(3, "local", "Region")));
        await until(() => said.text.includes("dead drive asked"), { tries: 2000, message: said.text });
        child.stdin.end();
        await new Promise((resolve) => setTimeout(resolve, 6500));
        assert.deepEqual([said.code, start.reports()], [undefined, []]);
        start.answer();
        assert.equal(await codeOf(said), 0, said.text);
        assert.equal(start.reports().filter((name) => name.endsWith(".csv")).length, 2, said.text);
    } finally {
        child.kill("SIGKILL");
    }
});

test("an MCP client whose process is gone closes all three pipes: the report is still written and the server ends with 0, also beside a read that hangs", pipes, async () => {
    const start = setUp({ policy: { autoValues: false }, compute: { timeMs: 1000 } });
    // two answers and their log lines find nobody
    for (const hangs of [false, true]) {
        const { child } = start(MCP, [], READS);
        const ended = new Promise((resolve) => child.on("exit", (code, signal) => resolve([code, signal])));
        const before = start.reports().length;
        try {
            child.stdin.end(session(describeSource(2, hangs ? "pay" : "local"), renderCsv(3, "local", "Region")));
            child.stdout.destroy();
            child.stderr.destroy();
            assert.deepEqual(await Promise.race([ended, new Promise((resolve) => setTimeout(resolve, 20_000, "still runs").unref())]), [0, null], `hangs: ${hangs}`);
            assert.ok(start.reports().slice(before).length > 0, `hangs: ${hangs}`);
        } finally {
            child.kill("SIGKILL");
        }
    }
});

test("a server whose log nobody reads any more goes on, and ends with 0 when it is stopped", pipes, async () => {
    const { child, said } = setUp()(SERVER, ["serve"]);
    const ended = new Promise((resolve) => child.on("exit", (code, signal) => resolve([code, signal])));
    try {
        const url = await addressOf(said);
        child.stderr.destroy();
        for (let i = 0; i < 3; i++) {
            assert.equal((await fetch(`${url}/api/v1/sources/local`, { signal: AbortSignal.timeout(10_000) })).status, 200);
        }
        child.kill("SIGTERM");
        assert.deepEqual(await ended, [0, null]);
    } finally {
        child.kill("SIGKILL");
    }
});

/** A process that ends itself while a timer holds it, with another program in the place of its Node: how it ended and what it said. */
async function endedAs(execPath, env = {}) {
    const child = spawn(process.execPath, ["--input-type=module", "-e", `import { endProcess } from ${JSON.stringify(new URL("../src/exit.js", import.meta.url).href)}; process.execPath = ${JSON.stringify(execPath)}; endProcess(3, 1); setInterval(() => undefined, 1000);`], { env: { ...process.env, ...env } });
    let said = "";
    child.stdout.on("data", (piece) => (said += piece));
    try {
        return await new Promise((resolve) => child.on("close", (code, signal) => resolve([code, signal, said])));
    } finally {
        child.kill("SIGKILL");
    }
}

test("a process whose Node is gone from its path is still ended", pipes, async () => {
    assert.deepEqual(await endedAs("/not/there"), [null, "SIGKILL", ""]);
});

test("a process that ends itself gives the next Node its environment, without NODE_OPTIONS", pipes, async () => {
    const node = join(realpathSync(tempDir()), "node");
    writeFileSync(node, '#!/bin/sh\nprintf "%s|%s" "$PIVOTKIT_TEST_LIBRARIES" "$NODE_OPTIONS"\nexit 3\n', { mode: 0o755 });
    assert.deepEqual(await endedAs(node, { PIVOTKIT_TEST_LIBRARIES: "/some/lib", NODE_OPTIONS: "--no-warnings" }), [3, null, "/some/lib|"]);
});

test("an MCP client that no longer reads its answers is gone, too", pipes, async () => {
    const { child, said } = setUp({ compute: { timeMs: 500 }, policy: { autoValues: false } })(MCP, [], READS);
    try {
        child.stdin.on("error", () => undefined);
        child.stdin.write(session(describeSource(2, "pay")));
        await until(() => said.text.includes("dead drive asked"), { tries: 2000, message: said.text });
        // its answer, a TIMEOUT, finds nobody; stdin stays open
        child.stdout.destroy();
        assert.equal(await codeOf(said), 0, said.text);
    } finally {
        child.kill("SIGKILL");
    }
});

test("two sources that share a file: the log names the same one when the read hangs and when it has ended", async () => {
    const said = [];
    const files = createHeldFiles((spec, held) => said.push([spec.id, held]));
    const readers = ["first", "second"].map((id) => {
        const worker = Object.assign(new EventEmitter(), { terminate: () => new Promise(() => undefined) });
        files.endReader(/** @type {any} */ ({ worker, stopped: false }), /** @type {any} */ ({ id, path: "/book.xlsx" }));
        return worker;
    });
    await until(() => said.length);
    readers.forEach((worker) => worker.emit("exit"));
    assert.deepEqual(said, [["first", true], ["first", false]]);
});

test("a file whose read hangs is not read again until the read has ended, so its requests leave the other sources their file threads", pipes, async () => {
    const start = setUp({ compute: { timeMs: 300 }, policy: { autoValues: false }, http: { port: 0, graceMs: 500 } });
    const { child, said } = start(SERVER, ["serve"], { ...READS, UV_THREADPOOL_SIZE: "4" });
    try {
        const url = await addressOf(said);
        const status = async (id) => (await fetch(`${url}/api/v1/sources/${id}`, { signal: AbortSignal.timeout(10_000) })).status;
        assert.equal(await status("pay"), 504);
        for (let i = 0; i < 6; i++) {
            assert.equal(await status("pay"), 404);
        }
        assert.equal(said.text.split("dead drive asked").length - 1, 1, said.text);
        assert.equal(await status("local"), 200);
        const logged = (level, text) => said.text.split("\n").filter((line) => line.includes(`"level":"${level}"`) && line.includes('"source":"pay"') && line.includes(text)).length;
        const told = () => [logged("warn", "its read still hangs"), logged("info", "the read of the file of the source pay has ended")];
        assert.deepEqual(told(), [1, 0], said.text);
        start.answer();
        await until(async () => (await status("pay")) === 200, { tries: 300 });
        assert.deepEqual(told(), [1, 1], said.text);
    } finally {
        child.kill("SIGKILL");
    }
});
