// docs/security.md#network says pivotkit sends nothing home and lists every request each part makes.
// These tests run the main paths of the server and the command line with no-outbound.js loaded, which
// refuses every connection, datagram and name lookup but loopback and writes each attempt with its
// stack to stderr (#1478). A request a change adds to another host fails here: change the code, or
// list the request in security.md.
//
// The main paths, not the whole list: serve with a file source and an HTTP source (REST exports, a
// download link, MCP suggest_view, the viewer page and its sign-in), check-config, the command line
// on local files and with --url, and login, token and logout. What the list's requests reach, the
// OAuth issuer, the HTTP source's backend and the sign-in provider, runs in this process on
// loopback. Not run here: upload stores, token exchange, an HTTP source's backend sign-in,
// check-config asking an issuer and looking up an upload store's host, source-from-openapi,
// check-source, healthcheck, and the statements on proxies.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer as createHttpsServer } from "node:https";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { ACTIVE, REFUSED } from "./no-outbound.js";
import { until } from "./until.js";
import { BY_REGION, SALES_CSV, call, loopbackCert, runBinAsync, startServe, workspace } from "../packages/pivotkit-server/test/helpers.js";
import { localIssuer } from "../packages/pivotkit-server/test/auth/local-issuer.js";
import { BY_REGION as CLI_VIEW, SALES_CSV as CLI_CSV, run as runCli, tempDir } from "../packages/pivotkit-cli/test/helpers.js";
import { CLIENT, envOf, fakeIssuer } from "../packages/pivotkit-cli/test/sign-in/fake-issuer.js";

/** The flag that loads the guard: before the command's file, or in NODE_OPTIONS. */
const LOAD = `--import=${new URL("./no-outbound.js", import.meta.url).href}`;
/** The flag that serves fake built files of pivotkit-element to the viewer page (fake-element.js). */
const FAKE_ELEMENT = `--import=${new URL("./fake-element.js", import.meta.url).href}`;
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
        "  ownLookup: () => new Promise((resolve, reject) => connect({ host: \"localhost\", port: 80, lookup: (h, o, cb) => cb(null, \"192.0.2.1\", 4) }).on(\"error\", reject).on(\"connect\", resolve)),",
        // later, and as the list net.connect asks for (all: true), whose second address is outside
        "  laterList: () => new Promise((resolve, reject) => connect({ host: \"localhost\", port: 80, lookup: (h, o, cb) => setTimeout(() => (o.all ? cb(null, [{ address: \"127.0.0.1\", family: 4 }, { address: \"192.0.2.2\", family: 4 }]) : cb(null, \"192.0.2.2\", 4)), 5) }).on(\"error\", reject).on(\"connect\", resolve)),",
        "  datagramLookup: () => new Promise((resolve, reject) => createSocket({ type: \"udp4\", lookup: (h, o, cb) => cb(null, \"192.0.2.3\", 4) }).send(\"x\", 53, \"localhost\", (e) => (e ? reject(e) : resolve()))),",
        "};",
        "for (const [name, attempt] of Object.entries(tries)) { try { await attempt(); console.log(name, \"went out\"); } catch { console.log(name, \"refused\"); } }",
        "const local = connect(9, \"127.0.0.1\"); local.on(\"error\", () => {}); console.log(\"loopback\", typeof local.remotePort);"
    ].join("\n");
    const ran = spawnSync(process.execPath, [LOAD, "--input-type=module", "--eval", probe], { encoding: "utf8", timeout: 30_000 });
    assert.equal(ran.stdout, "connect refused\nlookup refused\nfetch refused\nresolver refused\ndatagram refused\nownLookup refused\nlaterList refused\ndatagramLookup refused\nloopback undefined\n", ran.stderr);
    assert.match(ran.stderr, new RegExp(`${REFUSED} a connection to 192\\.0\\.2\\.1:80\\n\\s+at `));
    assert.match(ran.stderr, new RegExp(`${REFUSED} dns\\.promises\\.lookup\\("example\\.com"\\)`));
    assert.match(ran.stderr, new RegExp(`${REFUSED} a connection to example\\.com:443`));
    assert.match(ran.stderr, new RegExp(`${REFUSED} dns\\.promises\\.Resolver\\.resolve4\\("example\\.com"\\)`));
    assert.match(ran.stderr, new RegExp(`${REFUSED} a datagram to 192\\.0\\.2\\.1`));
    assert.match(ran.stderr, new RegExp(`${REFUSED} a connection to localhost, which a lookup turned into 192\\.0\\.2\\.1`), "a lookup of the caller's may not turn localhost into another address");
    assert.match(ran.stderr, new RegExp(`${REFUSED} a connection to localhost, which a lookup turned into 192\\.0\\.2\\.2`), "a later answer, and an outside address second in a list, are refused too");
    assert.match(ran.stderr, new RegExp(`${REFUSED} a datagram, which a lookup turned into 192\\.0\\.2\\.3`));
    assert.equal(ran.stderr.split(REFUSED).length - 1, 8, "loopback is not refused");
    assert.deepEqual(guardedThreads(ran.stderr), [0]);
});

/** Fake built files of pivotkit-element, in its own version, so the viewer page needs no build: its package.json. */
function fakeElement() {
    const dir = tempDir();
    mkdirSync(join(dir, "dist", "chunks"), { recursive: true });
    const { version } = JSON.parse(readFileSync(fileURLToPath(new URL("../packages/pivotkit-element/package.json", import.meta.url)), "utf8"));
    writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "pivotkit-element", version }));
    writeFileSync(join(dir, "dist", "index.js"), 'import "./chunks/a.js";\n');
    writeFileSync(join(dir, "dist", "chunks", "a.js"), "export {};\n");
    return join(dir, "package.json");
}

/** An https server on loopback for the name "localhost", answering SALES_CSV: an HTTP source's backend. */
async function csvBackend() {
    const { key, cert, certFile } = loopbackCert("localhost");
    const asked = [];
    const server = createHttpsServer({ key, cert }, (req, res) => {
        asked.push(req.url);
        res.writeHead(200, { "content-type": "text/csv" });
        res.end(SALES_CSV);
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(undefined)));
    return { url: `https://localhost:${/** @type {import("node:net").AddressInfo} */ (server.address()).port}/sales.csv`, certFile, asked, close: () => server.close() };
}

test("pivotkit-server serve with a file and an HTTP source: REST exports in every format, an MCP suggest_view, a download link, the viewer page and the command line with --url reach no other host", async () => {
    const dir = workspace();
    const backend = await csvBackend();
    const config = join(dir, "pivotkit.json");
    writeFileSync(
        config,
        JSON.stringify({
            // every field shown: an open source, whose reports get a plain download link
            sources: {
                sales: { file: "data/sales.csv", policy: { default: "show" }, link: `${PUBLIC}/live/sales` },
                // an operator's backend on loopback (intranet), trusted through NODE_EXTRA_CA_CERTS
                remote: { http: { url: backend.url, format: "csv", intranet: true }, policy: { default: "hide", fields: { Region: "show", Sales: "show" } } }
            },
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
        node: [LOAD, FAKE_ELEMENT],
        env: { PIVOTKIT_LOG_FORMAT: "json", PIVOTKIT_TEST_ELEMENT: fakeElement(), NODE_EXTRA_CA_CERTS: backend.certFile, DL_KEY: "a-download-key-for-tests-that-is-long-enough-0123456789", BROWSER_KEY: "a-browser-key-of-the-test-0123456789abcdef" }
    }).catch((e) => {
        // the backend would keep the test running
        backend.close();
        throw e;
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

        const fromBackend = await call(`${api}/views/render/file`, { token: rest, body: { source: "remote", view: BY_REGION, format: "csv" } });
        // on a failure, the server's warnings and anything else it wrote say why
        assert.equal(fromBackend.status, 200, server.stderr().split("\n").filter((l) => !l.startsWith("{") || l.includes('"level":"warn"')).join("\n"));
        assert.deepEqual(backend.asked, ["/sales.csv"], "the HTTP source read its backend");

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

        // the page with its files, and the start of its sign-in: a redirect to the issuer once the
        // server has read the issuer's metadata (on loopback)
        const page = await fetch(`${base}/live/sales`);
        assert.equal(page.status, 200, await page.clone().text());
        for (const file of ["viewer.js", "viewer.css", "element/index.js", "element/chunks/a.js"]) {
            assert.equal((await fetch(`${base}/live/_/${file}`)).status, 200, file);
        }
        const signIn = await until(async () => {
            const r = await fetch(`${base}/live/_/sign-in?to=${encodeURIComponent("/live/sales")}`, { redirect: "manual" });
            return r.status !== 503 && r;
        }, { message: "the sign-in issuer did not load", tries: 100, every: 30 });
        assert.equal(signIn.status, 302);
        assert.ok(String(signIn.headers.get("location")).startsWith(`${issuer.url}/authorize`));

        // the command line with a server: its REST service, with a token of the issuer
        const cliDir = tempDir();
        const cliEnv = { NODE_OPTIONS: LOAD, PIVOTKIT_TOKEN: rest };
        for (const args of [["sources", "--url", api], ["render", JSON.stringify(BY_REGION), "--url", api, "--source", "sales", "-o", "report.xlsx"]]) {
            const ran = await runCli(args, { cwd: cliDir, env: cliEnv });
            assert.equal(ran.code, 0, `pivotkit ${args.join(" ")}: ${ran.stderr}`);
            assertNoRefusal(ran.stderr, `pivotkit ${args[0]} --url`);
        }

        // stopped as an operator stops it, so a request after the last answer shows up too
        const exited = new Promise((resolve) => server.child.once("exit", resolve));
        if (process.platform === "win32") {
            // Windows has no SIGTERM to catch (runner.test.js): the late window stays open there
            server.child.kill();
            await exited;
        } else {
            server.child.kill("SIGTERM");
            assert.equal(await exited, 0);
        }
        assertNoRefusal(server.stderr(), "pivotkit-server serve");
        const threads = guardedThreads(server.stderr());
        assert.ok(threads.includes(0) && threads.some((id) => id > 0), `the guard runs in the server and in a compute worker: threads ${threads.join(", ")}`);
    } finally {
        server.child.kill("SIGKILL");
        backend.close();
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

test("pivotkit login, token and logout against a sign-in provider on loopback reach no other host", async () => {
    const provider = await fakeIssuer({ revocation: true });
    const dir = tempDir();
    try {
        const env = envOf(dir, { NODE_OPTIONS: LOAD });
        for (const args of [["login", "--url", provider.url, "--client-id", CLIENT, "--store", "file"], ["token", "--url", provider.url], ["logout", "--url", provider.url]]) {
            const ran = await runCli(args, { cwd: dir, env });
            assert.equal(ran.code, 0, `pivotkit ${args[0]}: ${ran.stderr}`);
            assertNoRefusal(ran.stderr, `pivotkit ${args[0]}`);
            assert.ok(guardedThreads(ran.stderr).includes(0), `the guard runs in pivotkit ${args[0]}`);
        }
        assert.ok(provider.requests.some((q) => q.url === "/revoke"), "logout reached the provider's revocation endpoint");
    } finally {
        await provider.close();
    }
});
