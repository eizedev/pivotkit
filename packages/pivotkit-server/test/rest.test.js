// The REST service over HTTP as a program uses it: each route with real data, the problem documents,
// and the inputs a hostile or careless client sends.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readdirSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { connect } from "node:net";
import { BY_REGION, SALES_CSV, call, raw, restServer, workspace } from "./helpers.js";
import { until } from "../../../tests/until.js";

/** A server over the sales data: Region and Product shown, Customer hidden, the rest summary. */
async function salesServer(extra = {}) {
    const dir = workspace();
    const server = await restServer({ sources: { sales: { file: "data/sales.csv", title: "Sales", link: "https://reports.example.com/sales", policy: { fields: { Region: "show", Product: "show", Customer: "hide" } } } }, output: { dir: "out" }, baseDir: dir, ...extra });
    return { server, dir };
}

/** The members every problem document has. */
function assertProblem(res, status, code) {
    assert.equal(res.status, status, JSON.stringify(res.data));
    assert.match(res.headers.get?.("content-type") ?? res.headers["content-type"], /^application\/problem\+json/);
    assert.equal(res.data.status, status);
    assert.equal(res.data.code, code);
    assert.equal(res.data.type, `https://pivotkit.eize.dev/reference/rest/#error-${code.toLowerCase().replace(/_/g, "-")}`);
    assert.equal(typeof res.data.title, "string");
    assert.equal(typeof res.data.detail, "string");
}

test("GET /sources lists the source; GET /sources/{id} and POST /sources/describe describe it alike, by the policy", async () => {
    const { server } = await salesServer();
    try {
        const list = await call(`${server.api}/sources`);
        assert.equal(list.status, 200);
        assert.deepEqual(list.data.sources, [{ id: "sales", title: "Sales", kind: "source", link: true, schedulable: true }]);
        const byId = await call(`${server.api}/sources/sales`);
        const byPost = await call(`${server.api}/sources/describe`, { body: { source: "sales" } });
        assert.equal(byId.status, 200);
        // alike but for each answer's own request id
        assert.deepEqual({ ...byId.data, requestId: undefined }, { ...byPost.data, requestId: undefined });
        const names = byId.data.fields.map((f) => f.name);
        assert.ok(!names.includes("Customer"), "a hidden field is not listed");
        assert.equal(byId.data.hiddenFields, 1);
        const region = byId.data.fields.find((f) => f.name === "Region");
        assert.deepEqual(region.items, ["North", "South", "West"]);
        const sales = byId.data.fields.find((f) => f.name === "Sales");
        assert.equal(sales.level, "summary");
        assert.equal(sales.items, undefined);
        assert.equal(sales.min, undefined, "no smallest or largest value of a summary field");
        // describe_source's "items" is the operator's policy, not the caller's choice
        const asked = await call(`${server.api}/sources/describe`, { body: { source: "sales", items: 1000 } });
        assertProblem(asked, 400, "INVALID_INPUT");
    } finally {
        await server.close();
    }
});

test("HEAD on a GET route, /healthz and /readyz answers as GET without a body; a HEAD on a POST route is 405", async () => {
    const { server } = await salesServer();
    try {
        const head = await raw(`${server.api}/sources`, { method: "HEAD" });
        assert.equal(head.status, 200);
        assert.match(String(head.headers["content-type"]), /application\/json/);
        assert.equal(head.data, "", "no body");
        const post = await raw(`${server.api}/views/validate`, { method: "HEAD" });
        assert.equal(post.status, 405);
        // a health check may ask with HEAD
        assert.equal((await raw(`${server.url}/healthz`, { method: "HEAD" })).status, 200);
        assert.equal((await raw(`${server.url}/readyz`, { method: "HEAD" })).status, 200);
    } finally {
        await server.close();
    }
});

test("validate and describe: a misspelt name is an error with the name meant; a hidden field reads as a missing one", async () => {
    const { server } = await salesServer();
    try {
        const bad = await call(`${server.api}/views/validate`, { body: { source: "sales", view: { rows: ["Regoin"], values: [{ field: "Sales", agg: "sum" }] } } });
        assert.equal(bad.status, 200);
        assert.equal(bad.data.valid, false);
        assert.equal(bad.data.findings[0].suggestion, "Region");
        const hidden = await call(`${server.api}/views/validate`, { body: { source: "sales", view: { rows: ["Customer"], values: [{ agg: "count" }] } } });
        const missing = await call(`${server.api}/views/validate`, { body: { source: "sales", view: { rows: ["Nobody"], values: [{ agg: "count" }] } } });
        assert.equal(hidden.data.valid, false);
        assert.deepEqual(hidden.data.findings.map((f) => f.code), missing.data.findings.map((f) => f.code));
        assert.ok(!JSON.stringify(hidden.data).includes("Alice"), "no value of the hidden field");
        const described = await call(`${server.api}/views/describe`, { body: { source: "sales", view: BY_REGION } });
        assert.equal(described.data.valid, true);
        assert.match(described.data.description.text, /Region/);
        const guide = await call(`${server.api}/views/guide`);
        assert.equal(guide.status, 200);
        assert.ok(guide.data.examples.length > 0);
    } finally {
        await server.close();
    }
});

test("render: the file is saved in the output directory; a summary field withholds the result's shape; no inline result by default", async () => {
    const { server, dir } = await salesServer();
    try {
        const res = await call(`${server.api}/views/render`, { body: { source: "sales", view: BY_REGION, format: "csv" } });
        assert.equal(res.status, 200);
        assert.equal(res.data.ok, true);
        // Sales is a summary field: the numbers stay in the file
        assert.deepEqual(res.data.withheld, ["rows", "columns", "bytes", "content"]);
        assert.equal(res.data.summary, undefined);
        assert.equal(res.data.inline, undefined);
        assert.match(res.data.message, /Its content is not part of this answer: results over fields that are not fully shown \(Sales\) stay in the file\./);
        assert.ok(!/assistant/.test(res.data.message), "words for a program, not a model");
        assert.deepEqual(readdirSync(join(dir, "out")), [res.data.output.name]);
        assert.equal(res.data.output.path, undefined, "no server path");
        // a view with errors: 200 with ok false and its findings, no file
        const broken = await call(`${server.api}/views/render`, { body: { source: "sales", view: { rows: ["Regoin"], values: [{ agg: "count" }] } } });
        assert.equal(broken.status, 200);
        assert.equal(broken.data.ok, false);
        assert.equal(broken.data.output, null);
        assert.equal(readdirSync(join(dir, "out")).length, 1);
    } finally {
        await server.close();
    }
});

test("render inline: only with rest.inline and only when every field the view uses is shown", async () => {
    const dir = workspace();
    const server = await restServer({ sources: { sales: { file: "data/sales.csv", policy: { default: "show" } } }, rest: { inline: true }, baseDir: dir });
    try {
        const res = await call(`${server.api}/views/render`, { body: { source: "sales", view: BY_REGION, format: "csv" } });
        assert.equal(res.status, 200, JSON.stringify(res.data));
        assert.match(res.data.inline.text, /North.*15/s);
        assert.equal(res.data.output, null);
        // no output directory and xlsx: nowhere to put the file
        const xlsx = await call(`${server.api}/views/render`, { body: { source: "sales", view: BY_REGION, format: "xlsx" } });
        assert.equal(xlsx.status, 409);
        assert.equal(xlsx.data.code, "NO_OUTPUT");
        assert.match(xlsx.data.detail, /views\/render\/file/);
    } finally {
        await server.close();
    }
});

test("render with save: false: the result inline and nothing saved; refused with a way out where it cannot be inline; the file route takes it and sends the file", async () => {
    const dir = workspace();
    const server = await restServer({ sources: { sales: { file: "data/sales.csv", policy: { default: "show", results: true } }, closed: { file: "data/sales.csv", policy: { fields: { Region: "show" } } } }, rest: { inline: true }, output: { dir: "out" }, baseDir: dir });
    const files = () => readdirSync(join(dir, "out")).filter((n) => !n.startsWith("."));
    try {
        const res = await call(`${server.api}/views/render`, { body: { source: "sales", view: BY_REGION, format: "json", save: false } });
        assert.equal(res.status, 200, JSON.stringify(res.data));
        assert.match(res.data.inline.text, /North/);
        assert.equal(res.data.output, null);
        assert.match(res.data.message, /not saved as a file/);
        assert.deepEqual(files(), []);
        const line = server.log.find((l) => l.event === "request" && l.operation === "render_view");
        assert.deepEqual([line?.saved, line?.status], [false, 200]);
        assertProblem(await call(`${server.api}/views/render`, { body: { source: "sales", view: BY_REGION, format: "xlsx", save: false } }), 400, "INVALID_INPUT");
        const closed = await call(`${server.api}/views/render`, { body: { source: "closed", view: BY_REGION, format: "csv", save: false } });
        assertProblem(closed, 403, "NOT_ALLOWED");
        assert.match(closed.data.detail, /^a field the view uses is at level values or summary, so its numbers cannot come back in the answer/);
        assert.deepEqual(files(), []);
        // the file route sends the file and saves nothing: save is no input of it, and its log never says saved
        const file = await call(`${server.api}/views/render/file`, { body: { source: "sales", view: BY_REGION, format: "csv", save: false } });
        assertProblem(file, 400, "INVALID_INPUT");
        assert.match(file.data.detail, /save/);
        assert.ok(!server.log.some((l) => l.event === "request" && l.route === "POST /views/render/file" && "saved" in l));
        const sent = await call(`${server.api}/views/render/file`, { body: { source: "sales", view: BY_REGION, format: "csv" } });
        assert.equal(sent.status, 200);
        assert.deepEqual(files(), []);
    } finally {
        await server.close();
    }
    // without rest.inline nothing may come back inline: refused, naming the file route
    const off = await restServer({ sources: { sales: { file: "data/sales.csv", policy: { default: "show" } } }, output: { dir: "out" }, baseDir: dir });
    try {
        const res = await call(`${off.api}/views/render`, { body: { source: "sales", view: BY_REGION, format: "csv", save: false } });
        assertProblem(res, 403, "NOT_ALLOWED");
        assert.match(res.data.detail, /^inline results are switched off by the operator \(rest\.inline.*views\/render\/file/);
        assert.deepEqual(files(), []);
    } finally {
        await off.close();
    }
});

test("suggest: a draft from the fields with its picks; a layout instead of a view renders and validates; not both", async () => {
    const { server } = await salesServer();
    try {
        const draft = await call(`${server.api}/views/suggest`, { body: { source: "sales" } });
        assert.equal(draft.status, 200, JSON.stringify(draft.data));
        assert.equal(draft.data.ok, true);
        assert.match(draft.data.name, /^Draft: /);
        assert.ok(draft.data.picks.some((p) => p.part === "rows" && p.field === "Region"), JSON.stringify(draft.data.picks));
        assert.ok(!JSON.stringify(draft.data).includes("Customer"), "a hidden field is never picked");
        const rendered = await call(`${server.api}/views/render`, { body: { source: "sales", layout: { rows: ["Region"], values: [{ field: "Sales" }] }, format: "csv" } });
        assert.equal(rendered.status, 200, JSON.stringify(rendered.data));
        assert.equal(rendered.data.ok, true);
        assert.deepEqual(rendered.data.view.rows, ["Region"], "the view the layout made");
        const misspelt = await call(`${server.api}/views/validate`, { body: { source: "sales", layout: { rows: ["Regoin"] } } });
        assert.equal(misspelt.status, 200);
        assert.equal(misspelt.data.valid, false);
        const both = await call(`${server.api}/views/validate`, { body: { source: "sales", view: BY_REGION, layout: { rows: ["Region"] } } });
        assert.equal(both.status, 400);
        assert.equal(both.data.code, "INVALID_INPUT");
        const neither = await call(`${server.api}/views/render`, { body: { source: "sales" } });
        assert.equal(neither.status, 400);
    } finally {
        await server.close();
    }
});

test("create_link and draft_schedule answer as the operations do", async () => {
    const { server, dir } = await salesServer();
    try {
        const link = await call(`${server.api}/views/link`, { body: { source: "sales", view: BY_REGION, name: "By region" } });
        assert.equal(link.status, 200);
        assert.match(link.data.url, /^https:\/\/reports\.example\.com\/sales#/);
        const draft = await call(`${server.api}/schedules/draft`, { body: { source: "sales", view: BY_REGION, name: "Weekly", formats: ["xlsx"], every: { unit: "week", at: "07:00", weekday: "mon" }, recipients: ["Sales team"] } });
        assert.equal(draft.status, 200);
        assert.equal(draft.data.draft.status, "draft");
        assert.ok(readdirSync(join(dir, "out")).some((n) => n.endsWith(".report.json")));
        const address = await call(`${server.api}/schedules/draft`, { body: { source: "sales", view: BY_REGION, name: "Weekly", formats: ["xlsx"], every: { unit: "day", at: "07:00" }, recipients: ["boss@example.com"] } });
        assert.equal(address.status, 400);
    } finally {
        await server.close();
    }
});

test("errors are problem documents: unknown route 404, wrong method 405 with Allow, not JSON 415, broken JSON 400, unknown key 400", async () => {
    const { server } = await salesServer();
    try {
        assertProblem(await call(`${server.api}/nothing`), 404, "NOT_FOUND");
        assertProblem(await call(`${server.url}/api/v2/sources`), 404, "NOT_FOUND");
        const wrong = await call(`${server.api}/views/validate`);
        assertProblem(wrong, 405, "METHOD_NOT_ALLOWED");
        assert.equal(wrong.headers.get("allow"), "POST");
        assertProblem(await call(`${server.api}/views/validate`, { body: "source=sales", headers: { "content-type": "application/x-www-form-urlencoded" } }), 415, "UNSUPPORTED_MEDIA_TYPE");
        assertProblem(await call(`${server.api}/views/validate`, { body: "{ not json" }), 400, "INVALID_INPUT");
        assertProblem(await call(`${server.api}/views/validate`, { body: "[1,2]" }), 400, "INVALID_INPUT");
        const extra = await call(`${server.api}/views/validate`, { body: { source: "sales", view: BY_REGION, admin: true } });
        assertProblem(extra, 400, "INVALID_INPUT");
        assert.match(extra.data.detail, /no key "admin"/);
        const unknown = await call(`${server.api}/sources/salse`);
        assertProblem(unknown, 404, "SOURCE_NOT_FOUND");
        assert.match(unknown.data.detail, /did you mean "sales"\?; GET \/sources lists them/);
        // the safe headers on every answer
        const ok = await call(`${server.api}/sources`);
        assert.equal(ok.headers.get("x-content-type-options"), "nosniff");
        assert.equal(ok.headers.get("cache-control"), "no-store");
    } finally {
        await server.close();
    }
});

test("files by path are refused over REST, whatever files.allowDirs says; a path as an id is just a missing source", async () => {
    const dir = workspace();
    mkdirSync(join(dir, "shared"));
    writeFileSync(join(dir, "shared", "other.csv"), SALES_CSV);
    const server = await restServer({ sources: { sales: { file: "data/sales.csv" } }, files: { allowDirs: ["shared"], list: true }, output: { dir: "out" }, baseDir: dir });
    try {
        const list = await call(`${server.api}/sources`);
        assert.deepEqual(list.data.sources.map((s) => s.id), ["sales"], "no file: entries listed");
        for (const source of ["file:other.csv", `file:${join(dir, "shared", "other.csv")}`, "file:../data/sales.csv"]) {
            const res = await call(`${server.api}/views/validate`, { body: { source, view: BY_REGION } });
            assertProblem(res, 403, "FILES_NOT_ALLOWED");
        }
        const byAddress = await call(`${server.api}/sources/${encodeURIComponent("file:other.csv")}`);
        assertProblem(byAddress, 403, "FILES_NOT_ALLOWED");
        for (const id of ["..%2Fdata%2Fsales.csv", "%2E%2E", "sales%00", "%E0%A4%A"]) {
            const res = await call(`${server.api}/sources/${id}`);
            assert.ok([400, 404].includes(res.status), `${id}: ${res.status}`);
            assert.ok(!JSON.stringify(res.data).includes(dir), "no server path in the answer");
        }
    } finally {
        await server.close();
    }
});

test("a body over the cap is refused before it is read, also when it is sent in chunks without a length", async () => {
    const { server } = await salesServer();
    try {
        const big = JSON.stringify({ source: "sales", view: { rows: ["Region"], name: "x".repeat(3_000_000) } });
        const declared = await raw(`${server.api}/views/validate`, { method: "POST", headers: { "content-type": "application/json", "content-length": String(Buffer.byteLength(big)) }, body: big });
        assert.equal(declared.status, 413);
        assert.equal(declared.data.code, "BODY_TOO_LARGE");
        const chunked = await raw(`${server.api}/views/validate`, { method: "POST", headers: { "content-type": "application/json", "transfer-encoding": "chunked" }, body: big });
        assert.equal(chunked.status, 413);
        // a path outside the REST service
        const elsewhere = await raw(`${server.url}/nothing`, { method: "POST", headers: { "content-length": String(Buffer.byteLength(big)) }, body: big });
        assert.equal(elsewhere.status, 413);
        assert.deepEqual(server.log.filter((l) => l.event === "refused").map((l) => [l.path, l.limit, l.max]), [["/api/v1", "body", 2_097_152], ["/api/v1", "body", 2_097_152], [undefined, "body", 2_097_152]]);
        // the server still answers
        assert.equal((await call(`${server.api}/sources`)).status, 200);
    } finally {
        await server.close();
    }
});

test("a deep or huge view is a limit or an invalid input, never a crash, and it does not keep a worker", async () => {
    // one worker that waits at most a second for work: a view that kept it busy would make the next call BUSY
    const { server } = await salesServer({ compute: { workers: 1, queueMs: 1000 } });
    try {
        // built as text: a value this deep would overflow JSON.stringify's stack in some runtimes
        const nested = (levels) => `${'{"nested":'.repeat(levels)}{"rows":["Region"]}${"}".repeat(levels)}`;
        // exactly INPUT_DEPTH (64) levels: the input, 61 wrappers, the view and its rows list
        const atLimit = await call(`${server.api}/views/validate`, { body: `{"source":"sales","view":${nested(61)}}` });
        assert.equal(atLimit.status, 200, JSON.stringify(atLimit.data));
        for (const body of [`{"source":"sales","view":${nested(62)}}`, `{"source":"sales","view":${nested(5000)}}`, `{"source":"sales","view":${nested(150_000)}}`, JSON.stringify({ source: "sales", view: nested(5000) })]) {
            const res = await call(`${server.api}/views/validate`, { body });
            assert.equal(res.status, 400, `status ${res.status}: ${JSON.stringify(res.data)}`);
            assert.equal(res.data.code, "INVALID_INPUT");
            assert.equal(res.data.detail, "the input is nested deeper than 64 levels");
        }
        const file = await call(`${server.api}/views/render/file`, { body: `{"source":"sales","view":${nested(5000)}}` });
        assert.equal(file.status, 400);
        const after = await call(`${server.api}/views/validate`, { body: { source: "sales", view: BY_REGION } });
        assert.equal(after.status, 200, JSON.stringify(after.data));
        const many = await call(`${server.api}/views/validate`, { body: { source: "sales", view: { rows: Array.from({ length: 5000 }, (_, i) => `F${i}`) } } });
        assert.ok(many.status < 500, `status ${many.status}`);
        const proto = await call(`${server.api}/views/validate`, { body: '{"source":"sales","view":{"__proto__":{"admin":true},"rows":["Region"]}}' });
        assert.ok(proto.status < 500);
        assert.equal({}.admin, undefined);
    } finally {
        await server.close();
    }
});

test("the Host check refuses a name the server does not answer to (DNS rebinding)", async () => {
    const { server } = await salesServer();
    try {
        const res = await raw(`${server.api}/sources`, { headers: { host: "evil.example" } });
        assert.equal(res.status, 403);
        assert.equal(res.data.code, "FORBIDDEN_HOST");
        const post = await raw(`${server.api}/views/validate`, { method: "POST", headers: { host: "evil.example", "content-type": "application/json" }, body: "{}" });
        assert.equal(post.status, 403);
    } finally {
        await server.close();
    }
});

test("output.maxAgeDays: old reports, drafts no longer waiting, and temporary files of killed writes after an hour, go at start (and hourly); drafts waiting for approval, files pivotkit did not write, newer ones and subdirectories stay", async () => {
    const dir = workspace();
    const old = new Date(Date.now() - 3 * 86_400_000);
    // a write's temporary file left by a server that was killed during the write: it goes after an
    // hour, not after maxAgeDays; one of a write still running (recent) and one of a file pivotkit
    // did not write stay
    const hours = new Date(Date.now() - 2 * 3_600_000);
    const ages = {
        "old.pivotkit-out.xlsx": old,
        "old.pivotkit-out.report.json": old,
        "approved.pivotkit-out.report.json": old,
        "notes.txt": old,
        "operator.csv": old,
        ".a1b2-sales.pivotkit-out.xlsx.4242-k3j9x0qz.tmp": hours,
        ".a1b2-sales.pivotkit-out.csv.4243-p0o9i8u7.tmp": null,
        ".notes.txt.4244-a1b2c3d4.tmp": hours,
        "recent.pivotkit-out.xlsx": null
    };
    for (const [name, time] of Object.entries(ages)) {
        // a draft as draft_schedule writes it: one still waits, one the host approved
        const status = name === "approved.pivotkit-out.report.json" ? "approved" : "draft";
        writeFileSync(join(dir, "out", name), name.endsWith(".report.json") ? JSON.stringify({ format: "pivotkit-report-draft", version: 0, status, name: "Weekly" }) : name);
        if (time) {
            utimesSync(join(dir, "out", name), time, time);
        }
    }
    mkdirSync(join(dir, "out", "keep"));
    writeFileSync(join(dir, "out", "keep", "old.pivotkit-out.csv"), "x");
    utimesSync(join(dir, "out", "keep", "old.pivotkit-out.csv"), old, old);
    const server = await restServer({ sources: { sales: { file: "data/sales.csv" } }, output: { dir: "out", maxAgeDays: 2 }, baseDir: dir });
    try {
        assert.deepEqual(readdirSync(join(dir, "out")).sort(), [".a1b2-sales.pivotkit-out.csv.4243-p0o9i8u7.tmp", ".notes.txt.4244-a1b2c3d4.tmp", "keep", "notes.txt", "old.pivotkit-out.report.json", "operator.csv", "recent.pivotkit-out.xlsx"]);
        assert.deepEqual(readdirSync(join(dir, "out", "keep")), ["old.pivotkit-out.csv"]);
        const res = await call(`${server.api}/views/render`, { body: { source: "sales", view: BY_REGION } });
        assert.equal(res.status, 200);
        assert.ok(readdirSync(join(dir, "out")).includes(res.data.output.name));
    } finally {
        await server.close();
    }
});

test("the log names the route, the source and the status; never the view, a value or a path", async () => {
    const { server, dir } = await salesServer();
    try {
        await call(`${server.api}/views/render`, { body: { source: "sales", view: { ...BY_REGION, filters: [{ field: "Region", type: "in", items: ["SecretRegion"] }] }, format: "csv" } });
        const entry = server.log.find((l) => l.event === "request" && l.operation === "render_view");
        assert.equal(entry.source, "sales");
        assert.equal(entry.status, 200);
        assert.equal(entry.client, "local");
        // log.address is on by default: without http.trustProxy the socket's peer, and no peerAddress beside it
        assert.equal(entry.address, "127.0.0.1");
        assert.equal(entry.peerAddress, undefined, "no second address without http.trustProxy");
        const text = JSON.stringify(server.log);
        assert.ok(!text.includes("SecretRegion") && !text.includes(dir) && !text.includes("Alice"));
    } finally {
        await server.close();
    }
});

test("a client that leaves in the middle of a large download does not keep the server from stopping", async () => {
    const rows = ["Region,Product,Customer,Sales,OrderDate,Q", ...Array.from({ length: 200_000 }, (_, i) => `R${i},A,C${i},${i},2026-01-01,1`)].join("\n");
    const dir = workspace({ "sales.csv": rows });
    const server = await restServer({ sources: { sales: { file: "data/sales.csv", policy: { results: true } } }, http: { graceMs: 5000 }, baseDir: dir });
    const body = JSON.stringify({ source: "sales", view: { rows: ["Region"], values: [{ field: "Sales", agg: "sum" }] }, format: "csv" });
    const url = new URL(server.api);
    await new Promise((resolve, reject) => {
        const socket = connect(Number(url.port), url.hostname, () => {
            socket.write(`POST /api/v1/views/render/file HTTP/1.1\r\nHost: localhost\r\nContent-Type: application/json\r\nContent-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
        });
        let got = 0;
        socket.on("data", (c) => {
            got += c.length;
            if (got > 65_536) {
                socket.pause();
                socket.destroy();
                resolve(undefined);
            }
        });
        socket.on("error", reject);
    });
    // a fixed sleep: the server meets the stalled and closed socket in the middle of its answer first
    await new Promise((r) => setTimeout(r, 200));
    const started = Date.now();
    await server.close();
    // below graceMs (5 s): a close that waits for the stalled client takes all of it
    assert.ok(Date.now() - started < 4000, `close took ${Date.now() - started} ms`); // wall time: event latency
});

test("a file name cut at 80 characters never splits a character; the download still works", async () => {
    const dir = workspace();
    const server = await restServer({ sources: { sales: { file: "data/sales.csv", title: `${"x".repeat(79)}\u{1F600}tail`, policy: { results: true } } }, baseDir: dir });
    try {
        const res = await call(`${server.api}/views/render/file`, { body: { source: "sales", view: BY_REGION, format: "csv" } });
        assert.equal(res.status, 200);
        assert.match(res.headers.get("content-disposition"), /filename\*=UTF-8''x{79}%F0%9F%98%80\.csv$/);
        const sent = server.log.find((l) => l.event === "download");
        assert.deepEqual([sent.status, sent.level, sent.outcome, sent.msg], [200, "info", "ok", "file sent"]);
        const quoted = await call(`${server.api}/views/render/file`, { body: { source: "sales", view: BY_REGION, format: "csv", name: "it's (a) *test*" } });
        assert.match(quoted.headers.get("content-disposition"), /filename\*=UTF-8''it%27s%20%28a%29%20_test_\.csv$/);
    } finally {
        await server.close();
    }
});

test("limits: requests of one caller at once, the client's address behind a proxy, Retry-After when busy", async () => {
    let release;
    const gate = new Promise((r) => (release = r));
    // two sources, so the two loads do not join one: each started load holds one of the two places
    let started = 0;
    const slow = { load: async () => (started++, await gate, [{ Region: "N", Sales: 1 }]) };
    const dir = workspace();
    const server = await restServer({ sources: { slow, slow2: { ...slow }, sales: { file: "data/sales.csv" } }, rest: { concurrency: 2 }, http: { trustProxy: true }, baseDir: dir });
    try {
        const running = ["slow", "slow2"].map((source) => call(`${server.api}/views/validate`, { body: { source, view: BY_REGION } }));
        await until(() => started === 2, { message: "both loads started" });
        const third = await call(`${server.api}/sources`);
        assert.equal(third.status, 429);
        assert.equal(third.headers.get("retry-after"), "1");
        release();
        assert.deepEqual((await Promise.all(running)).map((r) => r.status), [200, 200]);
        await call(`${server.api}/sources`, { headers: { "x-forwarded-for": "198.51.100.7, 203.0.113.9" } });
        // address is the forwarded client (the last entry, the one the proxy added), as before;
        // peerAddress is the socket's peer, here the proxy on loopback
        const proxied = server.log.filter((l) => l.event === "request").at(-1);
        assert.equal(proxied.address, "203.0.113.9");
        assert.equal(proxied.peerAddress, "127.0.0.1");
        // the 429 of a caller over its concurrency is a refused line with its reason
        assert.ok(server.log.some((l) => l.event === "refused" && l.status === 429 && l.reason === "rate_limited" && l.limit === "concurrency" && l.client === "local"));
    } finally {
        await server.close();
    }
    // one worker that waits 1 ms for work: six calls whose one load ends at once reach the pool together,
    // and a table of 200,000 rows keeps the worker far longer than 1 ms on any machine
    const rows = Array.from({ length: 200_000 }, (_, i) => `Region ${i % 97},${i}`);
    writeFileSync(join(dir, "data", "large.csv"), ["Region,Sales", ...rows].join("\n") + "\n");
    const busy = await restServer({ sources: { large: { file: "data/large.csv" } }, compute: { workers: 1, queueMs: 1, timeMs: 30_000 }, baseDir: dir });
    try {
        const all = await Promise.all(Array.from({ length: 6 }, () => call(`${busy.api}/sources/large`)));
        const refused = all.filter((r) => r.status === 503);
        assert.ok(refused.length > 0, all.map((r) => r.status).join(","));
        assert.equal(refused[0].data.code, "BUSY");
        assert.equal(refused[0].headers.get("retry-after"), "5");
        // #1094: each such request line names the setting the request ran into
        const lines = busy.log.filter((l) => l.event === "request" && l.code === "BUSY");
        assert.equal(lines.length, refused.length);
        assert.ok(lines.every((l) => l.limit === "compute.queueMs"), JSON.stringify(lines));
        assert.equal(refused[0].data.limit, undefined, "never in the answer");
    } finally {
        await busy.close();
    }
});

test("a Host header cannot change the path a request is routed to", async () => {
    const { server } = await salesServer();
    try {
        const health = new URL(server.url);
        // the request line asks for /healthz; the Host header smuggles another path
        const res = await raw(`${health.origin}/healthz`, { headers: { host: "localhost/api/v1/sources?x=" } });
        assert.equal(res.status, 403, JSON.stringify(res.data));
        assert.equal(res.data.code, "FORBIDDEN_HOST");
        assert.equal(res.data.sources, undefined);
        const other = await raw(`${server.api}/sources`, { headers: { host: "localhost/healthz#" } });
        assert.equal(other.status, 403, JSON.stringify(other.data));
        assert.notDeepEqual(other.data, { ok: true });
    } finally {
        await server.close();
    }
});

test("hide matches a column whose name differs in whitespace only (no-break, ideographic, doubled spaces)", async () => {
    for (const header of ["Customer Name", "Customer  Name", "Customer　Name", " Customer Name "]) {
        const dir = workspace({ "sales.csv": `Region,${header},Sales\nNorth,Alice Example,10\n` });
        const server = await restServer({ sources: { sales: { file: "data/sales.csv", policy: { default: "show", fields: { "Customer Name": "hide" } } } }, output: { dir: "out" }, baseDir: dir });
        try {
            const res = await call(`${server.api}/sources/sales`);
            assert.equal(res.status, 200, JSON.stringify(res.data));
            const names = res.data.fields.map((f) => f.name);
            assert.deepEqual(names, ["Region", "Sales"], `${JSON.stringify(header)} is hidden`);
            assert.equal(res.data.hiddenFields, 1);
            assert.ok(!JSON.stringify(res.data).includes("Alice"), "no value of the hidden column");
        } finally {
            await server.close();
        }
    }
});

test("output.maxAgeDays refuses an output directory that holds a source, a token file or the configuration", async () => {
    const dir = workspace();
    writeFileSync(join(dir, "token.txt"), "a-test-token-that-is-long-enough-0123456789");
    const cases = [
        { output: { dir: "data", maxAgeDays: 1 } },
        { output: { dir: ".", maxAgeDays: 1 } },
        { output: { dir: "out", maxAgeDays: 1 }, extra: "token" },
        { output: { dir: "out", maxAgeDays: 1 }, extra: "template" }
    ];
    for (const { output, extra } of cases) {
        const tokens = extra === "token" ? { auth: { mode: "token", tokens: [{ name: "t", file: "out/token.txt" }] } } : {};
        const template = extra === "template" ? "out/print.html" : undefined;
        if (template) {
            writeFileSync(join(dir, template), "<!doctype html><title>{{title}}</title>{{table}}");
        }
        if (extra === "token") {
            writeFileSync(join(dir, "out", "token.txt"), "a-test-token-that-is-long-enough-0123456789");
        }
        // a server that starts anyway is closed, so a failing case does not keep the test running
        const started = restServer({ sources: { sales: { file: "data/sales.csv", ...(template ? { template } : {}) } }, output, baseDir: dir, ...tokens });
        started.then((s) => s.close(), () => undefined);
        await assert.rejects(started, (e) => /output\.dir/.test(e.message) && /maxAgeDays/.test(e.message), JSON.stringify(output));
    }
    assert.deepEqual(readdirSync(join(dir, "data")), ["sales.csv"]);
    // without maxAgeDays nothing is deleted, so a shared directory stays allowed
    const server = await restServer({ sources: { sales: { file: "data/sales.csv" } }, output: { dir: "data" }, baseDir: dir });
    await server.close();
});

test("two rules of one policy that name the same field keep the stricter level, whichever comes last", async () => {
    const dir = workspace({ "sales.csv": "Region,Customer Name,Sales\nNorth,Alice Example,10\n" });
    const server = await restServer({ sources: { sales: { file: "data/sales.csv", policy: { default: "show", fields: { "Customer Name": "hide", "customer  name": "show" } } } }, output: { dir: "out" }, baseDir: dir });
    try {
        const res = await call(`${server.api}/sources/sales`);
        assert.deepEqual(res.data.fields.map((f) => f.name), ["Region", "Sales"]);
    } finally {
        await server.close();
    }
});

test("a refused line names the REST family by whole segments: /api/v1x is none, /openapi.json/ is the document's", async () => {
    const { routeFamily } = await import("../src/rest/handler.js");
    const family = (path) => routeFamily(new Request(`http://localhost${path}`));
    assert.deepEqual(family("/api/v1"), { path: "/api/v1" });
    assert.deepEqual(family("/api/v1/sources"), { path: "/api/v1" });
    assert.deepEqual(family("/api/v1x"), {});
    assert.deepEqual(family("/openapi.json"), { path: "/openapi.json" });
    assert.deepEqual(family("/openapi.json/"), { path: "/openapi.json" });
    assert.deepEqual(family("/openapi.jsonx"), {});
});
