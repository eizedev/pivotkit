// The main paths of the image without a network (#1478), run by the image's job in CI
// (.github/workflows/image.yml) inside a container started with --network none, so the container has
// loopback only: a request to another host fails there, also one a Node-level hook would miss, such
// as one of a native module. docs/security.md#network lists every request pivotkit can make.
//
// With a configuration whose source "example" (the image's example data) shows every field and
// whose http.publicUrl is the container's loopback, so its reports get a plain download link: REST
// exports in every format the server writes (PNG is the browser's export, not the server's), a
// report and its download link, an MCP suggest_view, the command line's render, validate, describe
// and describe --suggest on local files, and check-config. Each path must succeed; the job then
// reads the server's log for errors.
//
//   docker exec -e PK_TOKEN=<token> <container> /nodejs/bin/node /check/offline-check.mjs
import { execFileSync } from "node:child_process";
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const BASE = "http://127.0.0.1:3333";
const TOKEN = process.env.PK_TOKEN ?? "";
// the image's paths (IMAGE_PATHS in pivotkit-server's state.js)
const SERVER = ["/app/packages/pivotkit-server/bin/pivotkit-server.js"];
const EXAMPLE = "/app/examples/sales.csv";
/** How long a request may take: a hung one fails its path, not the job's time limit. */
const TIME = () => AbortSignal.timeout(30_000);
const VIEW = { rows: ["Region"], values: [{ field: "Revenue", agg: "sum" }] };
const failures = [];

/** Records a failure with what was asked and what came back. */
const fail = (what, detail) => failures.push(`${what}: ${detail}`);

/** A REST request with the token: the status and the body as bytes. */
async function rest(path, body) {
    const answer = await fetch(`${BASE}/api/v1${path}`, { method: "POST", headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" }, body: JSON.stringify(body), signal: TIME() });
    return { status: answer.status, bytes: new Uint8Array(await answer.arrayBuffer()) };
}

// REST: every format the server writes, and a report whose download link answers
for (const format of ["xlsx", "csv", "json", "html", "svg"]) {
    const { status, bytes } = await rest("/views/render/file", { source: "example", view: { ...VIEW, display: "both" }, format });
    if (status !== 200 || bytes.length === 0) {
        fail(`REST render/file ${format}`, `${status} ${new TextDecoder().decode(bytes).slice(0, 300)}`);
    }
}
const rendered = await rest("/views/render", { source: "example", view: VIEW, format: "xlsx" });
const report = JSON.parse(new TextDecoder().decode(rendered.bytes) || "{}");
if (rendered.status !== 200 || !report.output?.url) {
    fail("REST render with a download link", `${rendered.status} ${JSON.stringify(report).slice(0, 300)}`);
} else {
    // the link names the server's own address; the request goes to loopback
    const link = new URL(report.output.url);
    const download = await fetch(`${BASE}${link.pathname}${link.search}`, { signal: TIME() });
    if (download.status !== 200 || (await download.arrayBuffer()).byteLength === 0) {
        fail("the download link", String(download.status));
    }
}

// MCP: initialize, then suggest_view, in one session
const MCP_HEADERS = { authorization: `Bearer ${TOKEN}`, "content-type": "application/json", accept: "application/json, text/event-stream" };
/** One JSON-RPC message to /mcp; the answer's message, from JSON or from the last event of a stream. */
async function mcp(message, session) {
    const answer = await fetch(`${BASE}/mcp`, { method: "POST", headers: { ...MCP_HEADERS, ...(session ? { "mcp-session-id": session } : {}) }, body: JSON.stringify(message), signal: TIME() });
    const text = await answer.text();
    const data = (answer.headers.get("content-type") ?? "").includes("text/event-stream") ? text.split("\n").filter((line) => line.startsWith("data:")).pop()?.slice(5) : text;
    return { status: answer.status, session: answer.headers.get("mcp-session-id") ?? session, body: data ? JSON.parse(data) : null };
}
const init = await mcp({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "offline-check", version: "1" } } });
if (init.status !== 200 || !init.body?.result) {
    fail("MCP initialize", `${init.status} ${JSON.stringify(init.body).slice(0, 300)}`);
} else {
    await mcp({ jsonrpc: "2.0", method: "notifications/initialized" }, init.session);
    const suggested = await mcp({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "suggest_view", arguments: { source: "example" } } }, init.session);
    if (suggested.status !== 200 || !suggested.body?.result || suggested.body.result.isError) {
        fail("MCP suggest_view", `${suggested.status} ${JSON.stringify(suggested.body).slice(0, 300)}`);
    }
}

// the command line on local files, in the folder the job mounts for them (a tmpfs, gone with the container)
const work = "/work";
writeFileSync(join(work, "by-region.pivotkit.json"), JSON.stringify(VIEW));
const data = join(work, "sales.csv");
writeFileSync(data, readFileSync(EXAMPLE));
/** Runs pivotkit-server with `args` in the work folder; fails with its output when it exits with another code than 0. */
function run(what, args) {
    try {
        execFileSync(process.execPath, [...SERVER, ...args], { cwd: work, encoding: "utf8", stdio: "pipe", timeout: 60_000 });
    } catch (e) {
        fail(what, `exit ${e.status} ${String(e.stderr ?? e.message).slice(0, 500)}`);
    }
}
for (const output of ["report.html", "report.xlsx", "chart.svg"]) {
    run(`cli render -o ${output}`, ["cli", "render", "by-region.pivotkit.json", "--data", data, "-o", output]);
    if (!failures.some((f) => f.includes(output)) && statSync(join(work, output)).size === 0) {
        fail(`cli render -o ${output}`, "an empty file");
    }
}
run("cli validate", ["cli", "validate", "by-region.pivotkit.json", "--data", data]);
run("cli describe of a view", ["cli", "describe", "by-region.pivotkit.json", "--data", data]);
run("cli describe of data", ["cli", "describe", data]);
run("cli describe --suggest", ["cli", "describe", data, "--suggest", "-o", "draft.pivotkit.json"]);

// check-config with the flags of the image's serve
run("check-config", ["check-config", "--host", "0.0.0.0"]);

if (failures.length > 0) {
    console.error(`In the container without a network (--network none), these paths failed:\n- ${failures.join("\n- ")}`);
    process.exit(1);
}
console.log("REST, MCP, the command line and check-config work without a network.");
