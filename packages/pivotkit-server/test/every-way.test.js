// One question over every way in: does an answer hold a value of a column the caller may not see? Two
// sources have the same closed columns (a person, a salary, a date of birth), one at "summary" and one
// at "hide". Three callers ask through each REST route, each MCP tool, the server's own pages, links,
// downloads in every format, drafts, records, file: paths, errors and findings; then the log and the
// output directory are searched too.
//
// The ways come from the server (REST_ROUTES, tools/list, the handler's pages), so a new one without a
// case here fails. What may hold a value says so with its reason (mayHold). The search itself:
// closed-values.js.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { encodeViewLink } from "pivotkit-core/link";
import { OPERATIONS } from "pivotkit-report/operations";
import { REST_ROUTES } from "../src/rest/routes.js";
import { createServerHandler } from "../src/serve.js";
import { codeGrants } from "./auth/code-grants.js";
import { localIssuer } from "./auth/local-issuer.js";
import { BROKEN_JSON, CLOSED, NAME, NEAR_NAME, PEOPLE_CSV, closedColumnsIn, closedValuesIn } from "./closed-values.js";
import { restServer, tempDir, untilReady, workspace } from "./helpers.js";
import { until } from "../../../tests/until.js";

const PUBLIC = "https://reports.example.com";
const RESOURCES = Object.freeze({ rest: `${PUBLIC}/api/v1`, mcp: `${PUBLIC}/mcp` });
const FORMATS = OPERATIONS.render_view.input.properties.format.enum;
const LEVELS = /** @type {const} */ (["summary", "hide"]);
const ENV = { DL_KEY: "a-download-key-for-tests-that-is-long-enough-0123456789", BROWSER_KEY: "a-browser-key-of-the-test-0123456789abcdef" };

/** The test asks a few hundred times in a second. */
const FAST = Object.freeze({ perMinute: 100_000, burst: 10_000, failedAuthPerMinute: 1000 });

/**
 * The callers: ana may use the sources; tom too, and his profile may download whole results; eve lacks
 * the sources' scope.
 */
const CALLERS = Object.freeze({
    ana: { scope: "pivotkit people", groups: [] },
    tom: { scope: "pivotkit people", groups: ["takers"] },
    eve: { scope: "pivotkit", groups: [] }
});

let provider;
let codes;
before(async () => {
    provider = await localIssuer();
    codes = codeGrants(provider, RESOURCES.rest);
});
after(() => provider.close());

/** The server's options: everything on, every way in open. */
function optionsOf(dir, bind) {
    const levels = (level) => Object.fromEntries(CLOSED.map((c) => [c, level]));
    const source = (id, level, file = `data/${id}.csv`) => ({
        [id]: {
            title: `People ${id}`,
            file,
            scopes: ["people"],
            link: `${PUBLIC}/live/${id}`,
            policy: { default: /** @type {const} */ ("show"), fields: levels(level) },
            views: {
                regions: { rows: ["Region"], values: [{ agg: "count" }] },
                // the operator's own view names a person: neither it nor what it holds may be passed on
                person: { rows: ["Region"], values: [{ agg: "count" }], filters: [{ field: "Name", type: "in", items: [NAME] }] }
            }
        }
    });
    const ids = ["summary", "hide", "broken"];
    return {
        sources: { ...source("summary", "summary"), ...source("hide", "hide"), ...source("broken", "summary", "data/broken.json") },
        // the folder is open: a source's file in it keeps the source's rules, only loose.csv has none
        files: { allowDirs: ["data"], list: true, policy: { default: "show" } },
        policy: { profiles: { staff: { records: ids }, takers: { records: ids, results: true } } },
        auth: { mode: "oauth", issuer: provider.url, resource: RESOURCES.mcp, allowInsecureIssuer: true, requiredScopes: ["pivotkit"], defaultProfile: "staff", groupProfiles: [{ group: "takers", profile: "takers" }] },
        output: { dir: "out", downloads: { key: { env: "DL_KEY" }, bind, signIn: { clientId: "pages", scopes: ["openid", "pivotkit", "people"] } } },
        rest: { inline: true, rateLimit: FAST, browser: { key: { env: "BROWSER_KEY" }, viewer: true, levels: ["me", "signedIn"] } },
        mcp: { rateLimit: FAST },
        http: { publicUrl: PUBLIC, enable: ["rest", "mcp"] },
        baseDir: dir
    };
}

/** Stand-ins for the viewer page's built files. */
function viewerFiles() {
    const dir = tempDir("every-way-viewer");
    for (const [name, text] of [["own/viewer.js", "//"], ["own/viewer.css", "body{}"], ["element/index.js", 'import "./chunks/a.js";'], ["element/chunks/a.js", "export {};"]]) {
        mkdirSync(join(dir, name, ".."), { recursive: true });
        writeFileSync(join(dir, name), text);
    }
    return { ownDir: join(dir, "own"), elementDir: join(dir, "element") };
}

/** Runs with a server and a record of its answers: `keep` notes one, `leaks` lists what they held. */
async function withServer(bind, run) {
    const dir = workspace({ "summary.csv": PEOPLE_CSV, "hide.csv": PEOPLE_CSV, "loose.csv": PEOPLE_CSV, "broken.json": BROKEN_JSON });
    const options = optionsOf(dir, bind);
    const server = await restServer(options, { env: ENV, viewerFiles: viewerFiles() });
    const leaks = [];
    let answers = 0;
    const keep = (way, content, mayHold = null) => {
        answers++;
        const found = mayHold ? [] : closedValuesIn(content);
        if (found.length) {
            leaks.push(`${way}: ${found.join(", ")}`);
        }
    };
    const token = async (name, surface) => provider.token({ claims: { client_id: "app", scope: CALLERS[name].scope, groups: CALLERS[name].groups }, aud: RESOURCES[surface], sub: name });
    try {
        await untilReady(server, 100);
        await run({ server, dir, options, keep, leaks, token, answers: () => answers });
    } finally {
        await server.close();
    }
}

/** A response as text for the search: status line, headers and body; the body's bytes beside it. */
async function read(response) {
    const bytes = new Uint8Array(await response.arrayBuffer());
    return { status: response.status, headers: response.headers, bytes, text: Buffer.from(bytes).toString("utf8"), head: JSON.stringify([...response.headers]) };
}

// --- what is asked ------------------------------------------------------------------------------

/** Views that touch the closed columns, and views that go wrong over them. */
const VIEWS = Object.freeze({
    "by the closed text": { rows: ["Name"], values: [{ field: "Salary", agg: "sum" }] },
    "largest and smallest": { rows: ["Region"], values: [{ field: "Salary", agg: "max" }, { field: "Born", agg: "min" }] },
    "a chart by date": { rows: ["Born"], values: [{ field: "Salary", agg: "average" }], chart: { type: "bar" } },
    "sums only": { rows: ["Region"], values: [{ field: "Salary", agg: "sum" }] },
    "a name one letter short": { rows: ["Region"], values: [{ agg: "count" }], filters: [{ field: "Name", type: "in", items: [NEAR_NAME] }], sort: [{ field: "Name", by: "custom" }] },
    "an unknown field": { rows: ["Nam"], values: [{ field: "Salaries", agg: "sum" }] },
    "no view": { rows: 5 },
    "the operator's view of a person": "person"
});

/** The sources as a caller names them, the two levels first; REST refuses the file: ones. */
const SOURCES = ["summary", "hide", "broken", "file:summary.csv", "file:hide.csv", "file:loose.csv", "file:broken.json", "file:../data/hide.csv"];
/** The one file whose values may be shown: the operator's files.policy opens what is no source's file. */
const OPEN_FILE = "file:loose.csv";

const overViews = (source, more = {}) => Object.values(VIEWS).map((view) => ({ source, view, ...more }));
/** Every view as csv and one view in every other format: a format changes how a value is written, not whether it is. */
const inFormats = (source, more = {}) => [...overViews(source, { format: "csv", ...more }), ...FORMATS.filter((f) => f !== "csv").flatMap((format) => ["by the closed text", "a chart by date"].map((name) => ({ source, view: VIEWS[name], format, ...more })))];
const LAYOUT = { rows: ["Name"], cols: ["Born"], values: [{ field: "Salary" }] };

/** Per operation (an MCP tool, and its REST route), its inputs for a source. */
const INPUTS = Object.freeze({
    list_sources: () => [{}],
    get_view_guide: () => [{}],
    describe_source: (source) => [{ source }, { source, items: 100 }],
    suggest_view: (source) => [{ source }, { source, layout: LAYOUT }],
    validate_view: (source) => [...overViews(source), { source, layout: LAYOUT }],
    describe_view: (source) => overViews(source),
    render_view: (source) => inFormats(source, { name: `${source.replace(/\W+/g, "-")} report`, title: `Report ${source}`, chart: "on" }),
    create_link: (source) => overViews(source, { access: { level: "signedIn" } }),
    draft_schedule: (source) => overViews(source, { name: `${source.replace(/\W+/g, "-")} weekly`, formats: ["html", "xlsx"], every: { unit: "day", at: "06:00" }, recipients: ["team"] })
});

/** The REST routes that are not an operation's own, with their requests for a source: a path or a body. */
const ROUTES = Object.freeze({
    getSource: (source) => [{ path: `/sources/${encodeURIComponent(source)}` }],
    getSourceView: (source) => ["regions", "person", "nobody"].map((name) => ({ path: `/sources/${encodeURIComponent(source)}/views/${name}` })),
    renderViewFile: (source) => inFormats(source).map((body) => ({ body })),
    readRecords: (source) => [{}, { fields: ["Region", "Name"] }, { fields: ["Salary"] }, { fields: ["Born"] }, { view: "person" }, { fields: 5 }].map((more) => ({ body: { source, ...more } })),
    issueBrowserToken: (source) => [{ body: { source } }]
});

/** The requests of a route for a source. */
const requestsOf = (route, source) => (ROUTES[route.id]?.(source) ?? INPUTS[route.operation](source).map((input) => (route.method === "GET" ? {} : { body: input }))).map((r) => ({ path: route.path, ...r }));

/**
 * Why an answer of a REST route may hold values, or null. The file route hands out whole results: a
 * caller with results: true may read every value that is not hidden (docs/privacy.md, Downloads).
 */
const routeMayHold = (route, caller, source, status) => (route.id === "renderViewFile" && caller === "tom" && source === "summary" && status === 200 ? "results: true" : null);

// --- the ways ------------------------------------------------------------------------------------

test("the search finds a closed value in every spelling and format, and in nothing else", async () => {
    const spellings = {
        raw: NAME,
        html: "Zephyrine &lt;&amp;&quot;&#39;&Ouml;&gt;",
        "letters as entities": "&#x5a;ephyrine",
        url: encodeURIComponent(NAME),
        "every byte in a URL": [...Buffer.from(NAME)].map((b) => `%${b.toString(16)}`).join(""),
        json: JSON.stringify({ NAME }),
        "letters as JSON escapes": "\\u005aephyrine",
        "a live link's view": `https://reports.example.com/live/x#pivot=${encodeViewLink({ filters: [{ field: "Name", items: [NAME] }] })}`,
        "a token's payload": `x.${Buffer.from(JSON.stringify({ name: NAME })).toString("base64url")}.y`
    };
    for (const [name, text] of Object.entries(spellings)) {
        assert.deepEqual(closedColumnsIn(text), ["Name"], name);
    }
    for (const text of ["8471936.25", "8,471,936.25", "8.471.936,25", "8'471'936.25", "8\u202f471\u202f936,25", "8&nbsp;471&nbsp;936", "24,087,037.5"]) {
        assert.deepEqual(closedColumnsIn(text), ["Salary"], text);
    }
    for (const text of ["1987-03-29", "1987-03-29T00:00:00Z", "29.03.1987", "Mar 1987", "1987 Q1", "<v>31865</v>", String(Date.parse("1987-03-29"))]) {
        assert.deepEqual(closedColumnsIn(text), ["Born"], text);
    }
    assert.deepEqual(closedColumnsIn(`Region North South Name Salary Born 2026-11-08 3 rows ${NEAR_NAME}`), []);
});

test("REST: no route answers a closed value, whoever asks", async () => {
    await withServer("signIn", async ({ server, dir, keep, leaks, token }) => {
        const without = REST_ROUTES.filter((r) => !(r.id in ROUTES) && (r.path.includes("{") || !(String(r.operation) in INPUTS)));
        assert.deepEqual(without.map((r) => r.id), [], "a REST route without a case: add one to INPUTS or ROUTES");
        const worked = new Set();
        const held = new Set();
        for (const caller of Object.keys(CALLERS)) {
            const bearer = await token(caller, "rest");
            for (const route of REST_ROUTES) {
                for (const source of SOURCES.slice(0, 4)) {
                    for (const { path, body } of requestsOf(route, source)) {
                        const answer = await read(await fetch(`${server.api}${path}`, { method: route.method, headers: { authorization: `Bearer ${bearer}`, ...(body ? { "content-type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }));
                        assert.ok(caller !== "eve" || !(body?.source ?? path.startsWith("/sources/")) || answer.status >= 400, `eve lacks the scope of ${source}: ${path}`);
                        const why = routeMayHold(route, caller, source, answer.status);
                        assert.notEqual(answer.status, 429, "the test asks too fast");
                        keep(`${caller}: ${route.method} ${path} ${JSON.stringify(body ?? "")} -> ${answer.status}`, answer.bytes, why);
                        keep(`${caller}: headers of ${path}`, answer.head);
                        if (answer.status === 200) {
                            worked.add(route.id);
                        }
                        if (why) {
                            closedColumnsIn(answer.bytes).forEach((c) => held.add(`${body?.format} ${c}`));
                        }
                    }
                }
            }
        }
        // the requests did their work, or their silence would prove nothing
        assert.deepEqual(REST_ROUTES.map((r) => r.id).filter((id) => !worked.has(id)), []);
        // the search works on real answers: every format of an allowed file holds each closed column (a
        // chart alone draws a number as a length)
        assert.deepEqual([...held].sort(), FORMATS.flatMap((f) => CLOSED.map((c) => `${f} ${c}`)).filter((x) => x !== "svg Salary").sort());
        keepOutput(dir, keep);
        keep("the log", JSON.stringify(server.log));
        assert.deepEqual(leaks, []);
    });
});

test("MCP: no tool, prompt or resource answers a closed value, whoever asks, file: paths too", async () => {
    await withServer("signIn", async ({ server, dir, keep, leaks, token }) => {
        const worked = new Set();
        const open = new Set();
        // both surfaces answer through present(), and a tool call costs ten REST calls: every input here
        // over the two levels by ana, the first two of each tool over the other sources and by eve
        // (tom's right to whole results is REST's alone)
        for (const caller of ["ana", "eve"]) {
            const client = new Client({ name: "every-way", version: "1.0.0" });
            await client.connect(new StreamableHTTPClientTransport(new URL(`${server.url}/mcp`), { requestInit: { headers: { authorization: `Bearer ${await token(caller, "mcp")}` } } }));
            try {
                const { tools } = await client.listTools();
                assert.deepEqual(tools.map((t) => t.name).filter((name) => !(name in INPUTS)), [], "a tool without a case: add one to INPUTS");
                keep(`${caller}: tools/list`, JSON.stringify(tools));
                for (const { name } of tools) {
                    for (const source of SOURCES) {
                        const inputs = INPUTS[name](source);
                        for (const input of caller === "ana" && LEVELS.includes(/** @type {any} */ (source)) ? inputs : inputs.slice(0, 2)) {
                            // a refused input (a protocol error) is an answer too
                            const answer = await client.callTool({ name, arguments: input }).catch((e) => ({ isError: true, thrown: String(e?.message ?? e) }));
                            keep(`${caller}: ${name} ${JSON.stringify(input)}`, JSON.stringify(answer), source === OPEN_FILE ? "files.policy shows every column" : null);
                            if (source === OPEN_FILE) {
                                closedColumnsIn(JSON.stringify(answer)).forEach((c) => open.add(c));
                            }
                            if (caller === "eve" && input.source && source !== OPEN_FILE) {
                                assert.ok(answer.isError, `eve lacks the scope of ${source}: ${name}`);
                            }
                            if (!answer.isError) {
                                worked.add(`${caller} ${name}`);
                            }
                        }
                    }
                }
                const { prompts } = await client.listPrompts();
                for (const { name } of prompts) {
                    keep(`${caller}: the prompt ${name}`, JSON.stringify(await client.getPrompt({ name, arguments: { request: "the people" } })));
                }
                const { resources } = await client.listResources();
                for (const { uri } of resources) {
                    keep(`${caller}: the resource ${uri}`, JSON.stringify(await client.readResource({ uri })));
                }
            } finally {
                await client.close();
            }
        }
        // the calls did their work and the search reads their answers, or their silence would prove nothing
        assert.deepEqual([...open].sort(), [...CLOSED].sort());
        assert.deepEqual(Object.keys(INPUTS).filter((name) => !worked.has(`ana ${name}`)), []);
        keepOutput(dir, keep);
        keep("the log", JSON.stringify(server.log));
        assert.deepEqual(leaks, []);
    });
});

/** Every file in the output directory: a draft never holds a value, a report only of a source at "summary". */
function keepOutput(dir, keep) {
    const files = readdirSync(join(dir, "out"), { recursive: true, withFileTypes: true }).filter((e) => e.isFile());
    assert.ok(files.length > 0, "reports and drafts were written");
    for (const file of files) {
        // names: "hide-report", "file-hide-csv-report", "hide-weekly"
        const report = /[ -]report\b/.test(file.name) && !/hide/.test(file.name);
        keep(`the output file ${file.name}`, readFileSync(join(file.parentPath, file.name)), report ? "a file for people, who open it by a link bound to them" : null);
    }
}

// --- the server's own pages ----------------------------------------------------------------------

/** The cookie an answer sets, as the browser sends it back. */
const cookieOf = (response) => (response.headers.get("set-cookie") ?? "").split(";")[0];

/** Opens an address that asks for a sign-in, as `name`: the callback's answer. */
async function signedIn(server, address, name) {
    const redirect = await until(async () => {
        const r = await fetch(address.replace(PUBLIC, server.url), { redirect: "manual" });
        return r.status !== 503 && r;
    }, { message: "the sign-in issuer did not load", tries: 100, every: 30 });
    assert.equal(redirect.status, 302, address);
    const asked = new URL(/** @type {string} */ (redirect.headers.get("location"))).searchParams;
    const code = randomBytes(16).toString("base64url");
    codes.set(code, { clientId: asked.get("client_id"), redirectUri: asked.get("redirect_uri"), challenge: asked.get("code_challenge"), nonce: asked.get("nonce"), sub: name, ...CALLERS[name] });
    const callback = `${String(asked.get("redirect_uri")).replace(PUBLIC, server.url)}?code=${code}&state=${encodeURIComponent(String(asked.get("state")))}`;
    return read(await fetch(callback, { headers: { cookie: cookieOf(redirect) } }));
}

/** Makes a report or a link as `name` over REST. */
async function made({ server, token }, name, path, body) {
    const response = await fetch(`${server.api}${path}`, { method: "POST", headers: { authorization: `Bearer ${await token(name, "rest")}`, "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = /** @type {any} */ (await response.json());
    assert.equal(response.status, 200, JSON.stringify(data));
    return data;
}

/** A view each source can render: over the closed columns where the caller may name them. */
const reportOf = (source) => (source === "hide" ? { rows: ["Region"], values: [{ agg: "count" }] } : VIEWS["by the closed text"]);

/** The server's own pages by an address of each, with what is asked of them. */
const PAGES = Object.freeze({
    "/downloads/x": async (at) => {
        for (const source of LEVELS) {
            for (const format of FORMATS) {
                const { output } = await made(at, "tom", "/views/render", { source, view: reportOf(source), format });
                assert.equal(output.bound, "signIn");
                at.keep(`the link to a ${format} report over ${source}`, output.url);
                const own = await signedIn(at.server, output.url, "tom");
                assert.equal(own.status, 200);
                at.keep(`tom opens his ${format} report over ${source}`, own.bytes, source === "summary" ? "the person who asked opens the report (docs/reference/delivery.md)" : null);
                assert.equal(closedColumnsIn(own.bytes).includes("Name"), source === "summary", "the file is the report");
                // a few refusals of one link are enough: more are answered 429
                for (const other of format === "xlsx" ? ["ana", "eve"] : []) {
                    const refused = await signedIn(at.server, output.url, other);
                    assert.equal(refused.status, 403);
                    at.keep(`${other} opens tom's ${format} report over ${source}`, refused.bytes);
                }
            }
        }
    },
    "/live/x": async (at) => {
        for (const source of LEVELS) {
            const { url: link } = await made(at, "ana", "/views/link", { source, view: reportOf(source), access: { level: "signedIn" } });
            const to = new URL(link);
            at.keep(`the live link over ${source}`, link);
            at.keep(`the page of the live link over ${source}`, (await read(await fetch(`${at.server.url}${to.pathname}${to.search}`))).bytes);
            for (const name of Object.keys(CALLERS)) {
                const page = await signedIn(at.server, `${PUBLIC}/live/_/sign-in?to=${encodeURIComponent(to.pathname + to.search)}`, name);
                at.keep(`${name} signs in at the live link over ${source}`, page.bytes);
                const browserToken = /"token":\{"token":"([^"]+)"/.exec(page.text)?.[1];
                assert.equal(Boolean(browserToken), name !== "eve", `${name}: ${page.text.slice(-400)}`);
                if (browserToken) {
                    // what the page reads: the rows, of the shown columns only
                    for (const fields of [undefined, ["Region", ...CLOSED]]) {
                        const rows = await read(await fetch(`${at.server.api}/sources/records`, { method: "POST", headers: { authorization: `Bearer ${browserToken}`, "content-type": "application/json" }, body: JSON.stringify({ source, ...(fields ? { fields } : {}) }) }));
                        assert.equal(rows.status === 200, !fields, rows.text);
                        at.keep(`${name}: the rows behind the live link over ${source}`, rows.bytes);
                    }
                }
            }
        }
    }
});

test("the server's own pages: a download link's and a live link's answers, by who opens them", async () => {
    await withServer("signIn", async (at) => {
        const handler = await createServerHandler(/** @type {any} */ (at.options), { env: ENV, stderr: { write: () => true }, loopback: true, viewerFiles: viewerFiles() });
        try {
            // the documentation is a page only where the image's files are: it is open to everyone and reads no source
            assert.deepEqual(handler.pages.filter((p) => !Object.keys(PAGES).some((path) => p.handles(path))).length, 0, "a page without a case: add one to PAGES");
        } finally {
            await handler.close();
        }
        for (const ask of Object.values(PAGES)) {
            await ask(at);
        }
        // the addresses anybody may read
        for (const path of ["/", "/healthz", "/readyz", "/openapi.json", "/api/v1/openapi.json", "/.well-known/oauth-protected-resource/mcp", "/nowhere"]) {
            const open = await read(await fetch(`${at.server.url}${path}`));
            at.keep(path, open.bytes);
            at.keep(`headers of ${path}`, open.head);
        }
        at.keep("the log", JSON.stringify(at.server.log));
        assert.deepEqual(at.leaks, []);
    });
});

test("a one-time download link: the page before the download holds no value, the file only what the level lets a file hold", async () => {
    await withServer("once", async (at) => {
        for (const source of LEVELS) {
            const { output } = await made(at, "tom", "/views/render", { source, view: reportOf(source), format: "xlsx" });
            assert.equal(output.bound, "once");
            const url = output.url.replace(PUBLIC, at.server.url);
            at.keep(`the page of a one-time link over ${source}`, (await read(await fetch(url, { headers: { accept: "text/html" } }))).bytes);
            const file = await read(await fetch(url, { method: "POST", headers: { origin: PUBLIC } }));
            assert.equal(file.status, 200);
            at.keep(`the one-time download over ${source}`, file.bytes, source === "summary" ? "whoever holds the link opens the report once, the operator's choice (docs/reference/delivery.md)" : null);
            const again = await read(await fetch(url, { method: "POST", headers: { origin: PUBLIC } }));
            assert.equal(again.status, 409);
            at.keep(`the one-time link over ${source} once more`, again.bytes);
        }
        at.keep("the log", JSON.stringify(at.server.log));
        assert.deepEqual(at.leaks, []);
    });
});
