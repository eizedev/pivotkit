// docs/security.md#network says pivotkit sends nothing home and lists every request each part makes.
// These tests run the main paths of the server and the command line with no-outbound.js loaded, which
// refuses every connection and name lookup but loopback and writes each attempt with its stack to
// stderr (#1478). The OAuth issuer and every client are in this process, on loopback. A request a
// change adds to another host fails here: change the code, or list the request in security.md.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { ACTIVE, REFUSED } from "./no-outbound.js";
import { until } from "./until.js";
import { BY_REGION, call, runBinAsync, startServe, workspace } from "../packages/pivotkit-server/test/helpers.js";
import { localIssuer } from "../packages/pivotkit-server/test/auth/local-issuer.js";
import { BY_REGION as CLI_VIEW, SALES_CSV as CLI_CSV, run as runCli, tempDir } from "../packages/pivotkit-cli/test/helpers.js";

const GUARD = pathToFileURL(fileURLToPath(new URL("./no-outbound.js", import.meta.url))).href;
/** The flag that loads the guard: before the command's file, or in NODE_OPTIONS. */
const LOAD = `--import=${GUARD}`;
/** The address people use. Links name it; the tests send their requests to the server's port instead. */
const PUBLIC = "https://reports.example.com";

/** The ids of the threads in whose output the guard said it runs. */
const guardedThreads = (stderr) => [...stderr.matchAll(new RegExp(`^${ACTIVE} (\\d+)$`, "gm"))].map((m) => Number(m[1]));

/** Fails with each refused attempt's stack when `stderr` holds any. */
function assertNoRefusal(stderr, what) {
    const at = stderr.indexOf(REFUSED);
    assert.equal(at, -1, `${what} tried to reach another host:\n${stderr.slice(Math.max(0, at - "Error: ".length), at + 2000)}`);
}

let issuer;
before(async () => {
    issuer = await localIssuer();
});
after(() => issuer.close());

test("the guard refuses a connection and a name lookup outside loopback, with the caller's stack, and lets loopback through", () => {
    const probe = [
        'import { connect } from "node:net";',
        'import { createSocket } from "node:dgram";',
        'import { Resolver, lookup } from "node:dns/promises";',
        "const tries = {",
        "  connect: () => connect(80, \"192.0.2.1\"),",
        "  lookup: () => lookup(\"example.com\"),",
        "  fetch: () => fetch(\"https://example.com/\"),",
        "  resolver: () => new Resolver().resolve4(\"example.com\"),",
        "  datagram: () => createSocket(\"udp4\").send(\"x\", 53, \"192.0.2.1\"),",
        "  ownLookup: () => connect({ host: \"localhost\", port: 80, lookup: (h, o, cb) => cb(null, \"192.0.2.1\", 4) })",
        "};",
        "for (const [name, attempt] of Object.entries(tries)) { try { await attempt(); console.log(name, \"went out\"); } catch { console.log(name, \"refused\"); } }",
        "const local = connect(9, \"127.0.0.1\"); local.on(\"error\", () => {}); console.log(\"loopback\", typeof local.remotePort);"
    ].join("\n");
    const ran = spawnSync(process.execPath, [LOAD, "--input-type=module", "--eval", probe], { encoding: "utf8", timeout: 30_000 });
    assert.equal(ran.stdout, "connect refused\nlookup refused\nfetch refused\nresolver refused\ndatagram refused\nownLookup refused\nloopback undefined\n", ran.stderr);
    assert.match(ran.stderr, new RegExp(`${REFUSED} a connection to 192\\.0\\.2\\.1:80\\n\\s+at `));
    assert.match(ran.stderr, new RegExp(`${REFUSED} dns\\.promises\\.lookup\\("example\\.com"\\)`));
    assert.match(ran.stderr, new RegExp(`${REFUSED} a connection to example\\.com:443`));
    assert.match(ran.stderr, new RegExp(`${REFUSED} dns\\.promises\\.Resolver\\.resolve4\\("example\\.com"\\)`));
    assert.match(ran.stderr, new RegExp(`${REFUSED} a datagram to 192\\.0\\.2\\.1`));
    assert.match(ran.stderr, new RegExp(`${REFUSED} a connection to localhost:80`), "a lookup of the caller's may not turn localhost into another address");
    assert.equal(ran.stderr.split(REFUSED).length - 1, 6, "loopback is not refused");
    assert.deepEqual(guardedThreads(ran.stderr), [0]);
});

test("pivotkit-server serve with a file source: REST exports in every format, an MCP suggest_view, a download link and the viewer page reach no other host", async (t) => {
    const dir = workspace();
    const config = join(dir, "pivotkit.json");
    writeFileSync(
        config,
        JSON.stringify({
            // every field shown: an open source, whose reports get a plain download link
            sources: { sales: { file: "data/sales.csv", policy: { default: "show" }, link: `${PUBLIC}/live/sales` } },
            // results: true, so the file route hands the reports out
            policy: { profiles: { export: { results: true } } },
            auth: { mode: "oauth", issuer: issuer.url, resource: `${PUBLIC}/mcp`, allowInsecureIssuer: true, requiredScopes: ["pivotkit"], defaultProfile: "export" },
            output: { dir: "out", downloads: { key: { env: "DL_KEY" }, signIn: { clientId: "pivotkit-downloads", scopes: ["openid", "pivotkit"] } } },
            rest: { browser: { key: { env: "BROWSER_KEY" }, viewer: true } },
            http: { port: 0, publicUrl: PUBLIC, enable: ["rest", "mcp"] }
        })
    );
    const server = await startServe(["--config", config], {
        cwd: dir,
        node: [LOAD],
        env: { PIVOTKIT_LOG_FORMAT: "json", DL_KEY: "a-download-key-for-tests-that-is-long-enough-0123456789", BROWSER_KEY: "a-browser-key-of-the-test-0123456789abcdef" }
    });
    const base = server.started.url;
    const api = `${base}/api/v1`;
    const local = (url) => url.replace(PUBLIC, base);
    try {
        const rest = await issuer.token({ aud: `${PUBLIC}/api/v1`, sub: "ana" });
        // every format the server writes (a PNG is the report's export in the browser, not a server format)
        for (const format of ["xlsx", "csv", "json", "html", "svg"]) {
            const file = await fetch(`${api}/views/render/file`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${rest}` }, body: JSON.stringify({ source: "sales", view: { ...BY_REGION, display: "both" }, format }) });
            assert.equal(file.status, 200, `${format}: ${await file.clone().text()}`);
            assert.ok((await file.arrayBuffer()).byteLength > 0, format);
        }

        const rendered = await call(`${api}/views/render`, { token: rest, body: { source: "sales", view: BY_REGION, format: "xlsx" } });
        assert.equal(rendered.status, 200, JSON.stringify(rendered.data));
        assert.equal(rendered.data.output.bound, "none");
        const download = await fetch(local(rendered.data.output.url));
        assert.equal(download.status, 200);
        assert.ok((await download.arrayBuffer()).byteLength > 0);

        const client = new Client({ name: "no-outbound-test", version: "1.0.0" });
        const mcp = await issuer.token({ aud: `${PUBLIC}/mcp`, sub: "ana" });
        await client.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { requestInit: { headers: { authorization: `Bearer ${mcp}` } } }));
        try {
            const suggested = await client.callTool({ name: "suggest_view", arguments: { source: "sales" } });
            assert.ok(!suggested.isError, JSON.stringify(suggested.content));
        } finally {
            await client.close();
        }

        // the page, and the start of its sign-in: a redirect to the issuer once the server has read the
        // issuer's metadata (on loopback). Without a build of pivotkit-element the page answers 503.
        const page = await fetch(`${base}/live/sales`);
        assert.ok([200, 503].includes(page.status), String(page.status));
        if (page.status === 503) t.diagnostic("pivotkit-element is not built here: the viewer page answered 503, and only its sign-in ran");
        const signIn = await until(async () => {
            const r = await fetch(`${base}/live/_/sign-in?to=${encodeURIComponent("/live/sales")}`, { redirect: "manual" });
            return r.status !== 503 && r;
        }, { message: "the sign-in issuer did not load", tries: 100, every: 30 });
        assert.equal(signIn.status, 302);
        assert.ok(String(signIn.headers.get("location")).startsWith(`${issuer.url}/authorize`));

        // stopped as an operator stops it, so a request after the last answer shows up too
        const exited = new Promise((resolve) => server.child.once("exit", resolve));
        server.child.kill("SIGTERM");
        assert.equal(await exited, 0);
        assertNoRefusal(server.stderr(), "pivotkit-server serve");
        const threads = guardedThreads(server.stderr());
        assert.ok(threads.includes(0) && threads.some((id) => id > 0), `the guard runs in the server and in a compute worker: threads ${threads.join(", ")}`);
    } finally {
        server.child.kill("SIGKILL");
    }
});

test("pivotkit-server check-config with a configuration that names no outside address reaches no other host", async () => {
    const dir = workspace();
    const config = join(dir, "pivotkit.json");
    writeFileSync(config, JSON.stringify({ sources: { sales: { file: "data/sales.csv" } }, output: { dir: "out" } }));
    const checked = await runBinAsync(["check-config", "--config", config], { cwd: dir, node: [LOAD] });
    assert.equal(checked.status, 0, checked.stdout + checked.stderr);
    assertNoRefusal(checked.stderr + checked.stdout, "check-config");
    assert.ok(guardedThreads(checked.stderr).includes(0), "the guard runs in check-config");
});

test("the command line's render, validate, describe and describe --suggest on local files reach no other host", async () => {
    const dir = tempDir();
    writeFileSync(join(dir, "sales.csv"), CLI_CSV);
    writeFileSync(join(dir, "by-region.pivotkit.json"), JSON.stringify(CLI_VIEW));
    // NODE_OPTIONS, so a process the command starts is guarded too
    const env = { NODE_OPTIONS: LOAD };
    const runs = [
        ["render", "by-region.pivotkit.json", "--data", "sales.csv", "-o", "report.html"],
        ["render", "by-region.pivotkit.json", "--data", "sales.csv", "-o", "report.xlsx"],
        ["render", "by-region.pivotkit.json", "--data", "sales.csv", "-o", "chart.svg"],
        ["validate", "by-region.pivotkit.json", "--data", "sales.csv"],
        ["describe", "by-region.pivotkit.json", "--data", "sales.csv"],
        ["describe", "sales.csv"],
        ["describe", "sales.csv", "--suggest", "-o", "draft.pivotkit.json"]
    ];
    for (const args of runs) {
        const ran = await runCli(args, { cwd: dir, env });
        assert.equal(ran.code, 0, `pivotkit ${args.join(" ")}: ${ran.stderr}`);
        assertNoRefusal(ran.stderr, `pivotkit ${args.join(" ")}`);
        assert.ok(guardedThreads(ran.stderr).includes(0), `the guard runs in pivotkit ${args.join(" ")}`);
    }
});
