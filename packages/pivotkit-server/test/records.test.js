// The rows route (POST /api/v1/sources/records, record 0015): the rows of one source for a signed-in
// person whose profile names the source in `records`, only fields at show, in the columnar shape
// pivotkit-core's encode() reads, written in pieces. Off by default; every caller without a person
// (a static or signed token, a server without sign-in, an OAuth token without a subject) is refused.
// Persons here sign in with an external issuer's token (record 0014) or an OAuth token of a local
// issuer; the data has a marker in every field below show, so a test can look for it in the bytes.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { connect } from "node:net";
import { join } from "node:path";
import { SignJWT } from "jose";
import { encode } from "pivotkit-core";
import { dataToJson } from "pivotkit-core/export";
import { checkConfig, createContext, serveFetch, validateOptions } from "pivotkit-server";
import { createRestHandler } from "pivotkit-server/rest";
import { answeredType, columnPieces } from "../src/records-writer.js";
import { recordsBoundsOf } from "../src/options/records.js";
import { DOCS_SITE } from "../src/options/branding.js";
import { createPlaces } from "../src/limits.js";
import { call, factsOf, restServer, TOKEN, untilReady, workspace, runBin, runBinAsync } from "./helpers.js";
import { localIssuer } from "./auth/local-issuer.js";
import { until } from "../../../tests/until.js";

/** Orders with one field per level: Region, Sales and OrderDate show, Product values, Team summary, Customer hide. */
const CSV = ["Region,Product,Team,Customer,Sales,OrderDate", "North,VALUESMARKA,SUMMARYMARKA,HIDDENMARKA,10,2025-11-05", "South,VALUESMARKB,SUMMARYMARKB,HIDDENMARKB,20.5,2026-09-01", "North,VALUESMARKA,SUMMARYMARKC,HIDDENMARKC,5,2026-10-01", "West,VALUESMARKB,SUMMARYMARKA,HIDDENMARKD,7,2026-10-20", ",VALUESMARKA,SUMMARYMARKB,HIDDENMARKE,,2024-12-31"].join("\n") + "\n";

/** What no answer, error or log line may hold: the values of every field below show. */
const MARKS = /VALUESMARK|SUMMARYMARK|HIDDENMARK/;

const PSU = Object.freeze({ issuer: "psu", typ: "psu+jwt", kid: "psu-2026-11" });

/** The profiles: staff reads the rows of sales; narrow too, with Region only; plain has no right. */
const PROFILES = Object.freeze({
    staff: { records: ["sales"], fields: { Region: "show", Sales: "show", OrderDate: "show", Product: "values" } },
    narrow: { records: ["sales"], fields: { Region: "show" } },
    plain: { fields: { Region: "show", Sales: "show" } }
});

/** An Ed25519 pair of the external issuer. */
function pair() {
    const { privateKey, publicKey } = generateKeyPairSync("ed25519");
    return { privateKey, publicPem: publicKey.export({ type: "spki", format: "pem" }).toString() };
}

/** A token as the external issuer mints it for a person (sub or profile null: none). */
function mint(privateKey, { sub = "alice@example.com", profile = "staff" } = {}) {
    const now = Math.floor(Date.now() / 1000);
    return new SignJWT({ jti: `psu-${Math.random().toString(16).slice(2, 10)}`, ...(profile === null ? {} : { profile }), ...(sub === null ? {} : { sub }) })
        .setProtectedHeader({ alg: "EdDSA", kid: PSU.kid, typ: PSU.typ })
        .setIssuer(PSU.issuer)
        .setIssuedAt(now)
        .setExpirationTime(now + 600)
        .sign(privateKey);
}

/**
 * A workspace and the options of a server with the sales source, the profiles, a static token (ops,
 * profile staff), signed tokens and the external issuer; `extra` is laid over them.
 */
function setup(extra = {}, files = { "sales.csv": CSV }) {
    const keys = pair();
    const dir = workspace(files);
    mkdirSync(join(dir, "keys"));
    writeFileSync(join(dir, "keys", "psu.pub"), keys.publicPem);
    const options = {
        sources: { sales: { file: "data/sales.csv", policy: { fields: { Customer: "hide" } } }, ...(extra.sources ?? {}) },
        policy: { profiles: { ...PROFILES, ...(extra.profiles ?? {}) } },
        auth: { mode: "token", tokens: [{ name: "ops", env: "OPS", profile: "staff" }], signedTokens: { dir: "signed" }, externalIssuers: [{ issuer: PSU.issuer, typ: PSU.typ, scopes: ["pivotkit:read"], profiles: Object.keys({ ...PROFILES, ...(extra.profiles ?? {}) }), profile: "staff", keys: [{ kid: PSU.kid, publicKey: { file: "keys/psu.pub" } }] }] },
        ...(extra.rest ? { rest: extra.rest } : {}),
        ...(extra.top ?? {}),
        baseDir: dir
    };
    return { ...keys, dir, options };
}

/** The server of setup()'s options on a free port. */
async function serverOf(extra = {}, files = undefined) {
    const s = setup(extra, files);
    const server = await restServer(s.options, { env: { OPS: TOKEN } });
    return { ...s, server, person: (how) => mint(s.privateKey, how) };
}

/** A rows request: the status, headers, raw text and body. */
async function rows(server, token, body) {
    const response = await fetch(`${server.api}/sources/records`, { method: "POST", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
    const text = await response.text();
    return { status: response.status, headers: response.headers, text, data: JSON.parse(text) };
}

/** The columns of an answer as encode() reads them: per column its type and each row's value as the engine keeps it. */
function encoded(answer) {
    const data = encode({ columns: answer.columns, types: answer.types, data: answer.data });
    return Object.fromEntries(data.columns.map((c) => [c.name, { type: c.type, values: Array.from(c.codes, (code) => (code < 0 ? null : c.dict[code])) }]));
}

test("the route answers the show fields only, as encode() reads them, and names the others in withheld", async () => {
    const { server, person } = await serverOf();
    try {
        const answer = await rows(server, await person(), { source: "sales" });
        assert.equal(answer.status, 200, answer.text);
        assert.deepEqual(answer.data.columns, ["Region", "Sales", "OrderDate"]);
        assert.deepEqual(answer.data.types, ["string", "number", "date"]);
        assert.equal(answer.data.rowCount, 5);
        assert.deepEqual(answer.data.withheld, ["Product", "Team"]);
        assert.match(answer.data.dataAsOf, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
        assert.match(answer.data.requestId, /^[A-Za-z0-9_-]+$/);
        assert.equal(answer.headers.get("x-request-id"), answer.data.requestId);
        // the engine reads the answer as it reads the file's shown columns
        const fromFile = encode({ columns: ["Region", "Sales", "OrderDate"], data: [["North", "South", "North", "West", ""], [10, 20.5, 5, 7, null], ["2025-11-05", "2026-09-01", "2026-10-01", "2026-10-20", "2024-12-31"]] });
        const want = Object.fromEntries(fromFile.columns.map((c) => [c.name, { type: c.type, values: Array.from(c.codes, (code) => (code < 0 ? null : c.dict[code])) }]));
        assert.deepEqual(encoded(answer.data), want);
        assert.doesNotMatch(answer.text, MARKS);
        assert.doesNotMatch(answer.text, /Customer/i, "a hidden field is never named");
    } finally {
        await server.close();
    }
});

test("a read through the rows route fills the source list's rows and dataAsOf", async () => {
    const { server, person } = await serverOf();
    try {
        const token = await person();
        const listedBefore = (await call(`${server.api}/sources`, { token })).data.sources.find((s) => s.id === "sales");
        assert.equal(listedBefore.rows, undefined);
        const answer = await rows(server, token, { source: "sales" });
        assert.equal(answer.status, 200, answer.text);
        const listedAfter = (await call(`${server.api}/sources`, { token })).data.sources.find((s) => s.id === "sales");
        assert.deepEqual([listedAfter.rows, listedAfter.dataAsOf], [5, answer.data.dataAsOf]);
    } finally {
        await server.close();
    }
});

test("a field at values, summary or hide never appears, also when fields or a view names it; no error names a hidden field", async () => {
    const { server, person } = await serverOf();
    try {
        const token = await person();
        // a hidden field answers as an unknown one does, and neither is named
        const hidden = await rows(server, token, { source: "sales", fields: ["Region", "Customer"] });
        const unknown = await rows(server, token, { source: "sales", fields: ["Region", "Nobody"] });
        assert.equal(hidden.status, 400);
        assert.equal(hidden.data.code, "INVALID_INPUT");
        assert.equal(unknown.status, 400);
        assert.equal(hidden.data.detail, unknown.data.detail);
        assert.doesNotMatch(hidden.text, /Customer|HIDDENMARK/i);
        // every spelling of the hidden field, and a view as JSON text, answer alike
        for (const variant of ["customer", "CUSTOMER", " Customer ", "Customer (2)", "Column 7"]) {
            const answer = await rows(server, token, { source: "sales", fields: ["Region", variant] });
            assert.equal(answer.data.detail, unknown.data.detail, variant);
        }
        const textView = await rows(server, token, { source: "sales", view: JSON.stringify({ rows: ["customer"], values: [{ field: "Sales", agg: "sum" }] }) });
        assert.equal(textView.status, 400);
        assert.doesNotMatch(textView.text, /customer|HIDDENMARK/i);
        // a field below show: NOT_ALLOWED, its name in detail and notShown, never a value
        for (const field of ["Team", "Product"]) {
            const below = await rows(server, token, { source: "sales", fields: ["Region", field] });
            assert.equal(below.status, 403, below.text);
            assert.equal(below.data.code, "NOT_ALLOWED");
            assert.deepEqual(below.data.notShown, [field]);
            assert.match(below.data.detail, new RegExp(field));
            assert.doesNotMatch(below.text, MARKS);
        }
        // a view says which fields it needs: the same answers
        const viewHidden = await rows(server, token, { source: "sales", view: { rows: ["Customer"], values: [{ field: "Sales", agg: "sum" }] } });
        assert.equal(viewHidden.status, 400, viewHidden.text);
        assert.match(viewHidden.data.detail, /the view has errors or names a field you may not read/);
        assert.doesNotMatch(viewHidden.text, /Customer|HIDDENMARK/i);
        // a field below show that only a filter uses: refused by name as well
        const filterBelow = await rows(server, token, { source: "sales", view: { rows: ["Region"], filters: [{ field: "Product", type: "in", items: ["NOSUCH"] }] } });
        assert.equal(filterBelow.status, 403, filterBelow.text);
        assert.deepEqual(filterBelow.data.notShown, ["Product"]);
        // a filter without a type is an error of the view, which POST /views/validate names too
        const loose = { source: "sales", view: { rows: ["Region"], filters: [{ field: "Product", values: ["NOSUCH"] }] } };
        assert.equal((await rows(server, token, loose)).status, 400);
        const validated = await call(`${server.api}/views/validate`, { token, body: loose });
        assert.equal(validated.data.valid, false, JSON.stringify(validated.data));
        const viewBelow = await rows(server, token, { source: "sales", view: { rows: ["Region"], cols: ["Team"], values: [{ field: "Sales", agg: "sum" }] } });
        assert.equal(viewBelow.status, 403, viewBelow.text);
        assert.deepEqual(viewBelow.data.notShown, ["Team"]);
        // a view of shown fields: its fields, and every row (its filters are no permission)
        const view = await rows(server, token, { source: "sales", view: { rows: ["Region"], values: [{ field: "Sales", agg: "sum" }], filters: [{ field: "Region", type: "in", items: ["North"] }] } });
        assert.equal(view.status, 200, view.text);
        assert.deepEqual(view.data.columns, ["Region", "Sales"]);
        assert.equal(view.data.rowCount, 5);
        const fields = await rows(server, token, { source: "sales", fields: ["sales", "Region"] });
        assert.equal(fields.status, 200);
        assert.deepEqual(fields.data.columns, ["Sales", "Region"], "in the order asked, as the data spells them");
        for (const answer of [hidden, unknown, viewHidden, viewBelow, view, fields]) {
            assert.doesNotMatch(answer.text, MARKS);
        }
        assert.doesNotMatch(JSON.stringify(server.log), MARKS);
    } finally {
        await server.close();
    }
});

test("NOT_ALLOWED without the right, and for every caller without a person", async () => {
    const { server, person, options } = await serverOf();
    try {
        const refused = async (token, why) => {
            const answer = await rows(server, token, { source: "sales" });
            assert.equal(answer.status, 403, `${why}: ${answer.text}`);
            assert.equal(answer.data.code, "NOT_ALLOWED", why);
            assert.doesNotMatch(answer.text, MARKS);
            return answer;
        };
        // a person whose profile does not name the source: the same answer for a source that is not there
        const plain = await refused(await person({ profile: "plain" }), "a profile without records");
        assert.equal((await refused(await person({ profile: "plain" }), "again")).data.detail, plain.data.detail);
        const missing = await rows(server, await person({ profile: "plain" }), { source: "nowhere" });
        assert.equal(missing.status, 403);
        assert.equal(missing.data.detail, plain.data.detail, "a source that is not there answers alike");
        // a host application's token without a subject is refused at sign-in already (record 0014)
        assert.equal((await rows(server, await person({ sub: null }), { source: "sales" })).status, 401);
        // a static token whose profile names the source: no person
        await refused(TOKEN, "a static token");
        // a signed token of the server, with that profile
        const issued = await runBinAsync(["token", "issue", "--config", writeConfig(options), "--profile", "staff", "--json"]);
        assert.equal(issued.status, 0, issued.stderr);
        await refused(JSON.parse(issued.stdout).token, "a signed token");
    } finally {
        await server.close();
    }
    // a server without sign-in: no person either
    const dir = workspace({ "sales.csv": CSV });
    const local = await restServer({ sources: { sales: { file: "data/sales.csv", policy: { default: "show" } } }, baseDir: dir });
    try {
        const answer = await rows(local, null, { source: "sales" });
        assert.equal(answer.status, 403);
        assert.equal(answer.data.code, "NOT_ALLOWED");
    } finally {
        await local.close();
    }
});

// #693: the detail named the profile as a placeholder in angle brackets, which an HTML view drops
// ("policy.profiles..records"); it names the caller's own profile (no profile: see the OAuth tests)
test("the refusal names the caller's profile", async () => {
    const { server, person } = await serverOf();
    try {
        const plain = await rows(server, await person({ profile: "plain" }), { source: "sales" });
        assert.equal(plain.status, 403, plain.text);
        assert.match(plain.data.detail, /policy\.profiles\.plain\.records/);
        assert.doesNotMatch(plain.data.detail, /[<>]|\.\./);
    } finally {
        await server.close();
    }
});

/** The options as a configuration file in their directory (for the token command). */
function writeConfig(options) {
    const file = join(options.baseDir, "pivotkit.json");
    writeFileSync(file, `${JSON.stringify({ ...options, baseDir: undefined }, null, 2)}\n`);
    return file;
}

// ---------------------------------------------------------------------------------------------
// OAuth: a token of the configured issuer with a subject is a person; one without is not

const REST_RESOURCE = "https://pk.example.com/api/v1";
/** The local issuer (auth/local-issuer.js) and its address. */
let local;
let issuer;

before(async () => {
    local = await localIssuer();
    issuer = local.url;
});
after(() => local.close());

/** An access token of the local issuer for the REST resource (sub null: none). */
const oauthToken = (sub) => local.token({ claims: { client_id: "host-app" }, aud: REST_RESOURCE, sub: sub ?? undefined });

test("an OAuth token with a subject reads the rows; one without a subject is refused", async () => {
    const dir = workspace({ "sales.csv": CSV });
    const server = await restServer({ sources: { sales: { file: "data/sales.csv", policy: { fields: { Customer: "hide" } } } }, policy: { profiles: PROFILES }, auth: { mode: "oauth", issuer, resource: "https://pk.example.com/mcp", allowInsecureIssuer: true, requiredScopes: ["pivotkit"], defaultProfile: "staff" }, http: { publicUrl: "https://pk.example.com/" }, baseDir: dir });
    try {
        await untilReady(server, 100);
        const ok = await rows(server, await oauthToken("ana"), { source: "sales" });
        assert.equal(ok.status, 200, ok.text);
        assert.deepEqual(ok.data.columns, ["Region", "Sales", "OrderDate"]);
        const none = await rows(server, await oauthToken(null), { source: "sales" });
        assert.equal(none.status, 403);
        assert.equal(none.data.code, "NOT_ALLOWED");
    } finally {
        await server.close();
    }
});

test("an OAuth person without a profile is refused without a placeholder for one (#693)", async () => {
    const dir = workspace({ "sales.csv": CSV });
    const server = await restServer({ sources: { sales: { file: "data/sales.csv", policy: { fields: { Customer: "hide" } } } }, policy: { profiles: PROFILES }, auth: { mode: "oauth", issuer, resource: "https://pk.example.com/mcp", allowInsecureIssuer: true, requiredScopes: ["pivotkit"] }, http: { publicUrl: "https://pk.example.com/" }, baseDir: dir });
    try {
        await untilReady(server, 100);
        const none = await rows(server, await oauthToken("ana"), { source: "sales" });
        assert.equal(none.status, 403, none.text);
        assert.equal(none.data.code, "NOT_ALLOWED");
        assert.doesNotMatch(none.data.detail, /[<>]|\.\./);
        assert.match(none.data.detail, /no profile/);
    } finally {
        await server.close();
    }
});

// ---------------------------------------------------------------------------------------------
// Parameters, limits and slots

test("a parameter bound to a claim, sent by the caller, answers INVALID_INPUT", async () => {
    const load = async (params) => [{ Region: "North", Team: params.team }];
    const dir = workspace({ "sales.csv": CSV });
    const server = await restServer({ sources: { mine: { load, params: { team: { type: "string", claim: "team", pattern: "^[a-z]+$" } }, policy: { default: "show" } } }, policy: { profiles: { staff: { records: ["mine"] } } }, auth: { mode: "oauth", issuer, resource: "https://pk.example.com/mcp", allowInsecureIssuer: true, requiredScopes: ["pivotkit"], defaultProfile: "staff" }, http: { publicUrl: "https://pk.example.com/" }, baseDir: dir });
    try {
        await untilReady(server, 100);
        const answer = await rows(server, await oauthToken("ana"), { source: "mine", params: { team: "other" } });
        assert.equal(answer.status, 400, answer.text);
        assert.equal(answer.data.code, "INVALID_INPUT");
    } finally {
        await server.close();
    }
});

test("paramTitles names only the parameters the caller sent, by the operator's title, never one bound to a claim", async () => {
    const load = async (params) => [{ Region: `${params.customer ?? "all"}-${params.who}`, Sales: 1 }];
    const dir = workspace({ "sales.csv": CSV });
    const params = {
        // an operator's title is text for a page to show as text, whatever it looks like
        customer: { type: "string", title: "Kunde <img src=x onerror=alert(1)>" },
        year: { type: "integer", title: "Year" },
        region: { type: "string" },
        who: { type: "string", claim: "sub", title: "Signed-in person", pattern: "^[a-z]+$" }
    };
    const server = await restServer({ sources: { mine: { load, params, policy: { default: "show" } } }, policy: { profiles: { staff: { records: ["mine"] } } }, auth: { mode: "oauth", issuer, resource: "https://pk.example.com/mcp", allowInsecureIssuer: true, requiredScopes: ["pivotkit"], defaultProfile: "staff" }, http: { publicUrl: "https://pk.example.com/" }, baseDir: dir });
    try {
        await untilReady(server, 100);
        const named = await rows(server, await oauthToken("ana"), { source: "mine", params: { customer: "acme", region: "north" } });
        assert.equal(named.status, 200, named.text);
        assert.deepEqual(named.data.paramTitles, { customer: "Kunde <img src=x onerror=alert(1)>" });
        assert.doesNotMatch(named.text, /Signed-in person/);
        // nothing sent with a title: no paramTitles at all
        const bare = await rows(server, await oauthToken("ana"), { source: "mine" });
        assert.equal(bare.status, 200, bare.text);
        assert.equal("paramTitles" in bare.data, false);
        assert.doesNotMatch(bare.text, /Signed-in person/);
    } finally {
        await server.close();
    }
});

/** The request line of an answer, by its X-Request-Id. */
const requestLine = (server, answer) => server.log.find((l) => l.event === "request" && l.requestId === answer.headers.get("x-request-id"));

test("LIMIT_EXCEEDED for the server's rows, with its message", async () => {
    const { server, person } = await serverOf({ rest: { records: { maxRows: 4 } } });
    try {
        const answer = await rows(server, await person(), { source: "sales" });
        assert.equal(answer.status, 413, answer.text);
        assert.equal(answer.data.code, "LIMIT_EXCEEDED");
        assert.equal(answer.data.detail, "this source has too many rows to open here (5, the limit is 4); ask the operator");
        // the limit as a number, for a page's own words
        assert.equal(answer.data.maxRows, 4);
        assert.equal(answer.data.maxCells, undefined);
        // #1094: the request line names the setting; the answer's body does not
        assert.equal(requestLine(server, answer)?.limit, "rest.records.maxRows");
        assert.equal(answer.data.limit, undefined);
    } finally {
        await server.close();
    }
});

test("LIMIT_EXCEEDED for the server's cells, with its message", async () => {
    const { server, person } = await serverOf({ rest: { records: { maxCells: 10 } } });
    try {
        const token = await person();
        const answer = await rows(server, token, { source: "sales" });
        assert.equal(answer.status, 413, answer.text);
        assert.equal(answer.data.code, "LIMIT_EXCEEDED");
        assert.equal(answer.data.detail, "this answer has too many values to open here (15 cells, the limit is 10); ask for fewer fields or ask the operator");
        assert.equal(answer.data.maxCells, 10);
        assert.equal(requestLine(server, answer)?.limit, "rest.records.maxCells", "#1094");
        // fewer fields fit
        assert.equal((await rows(server, token, { source: "sales", fields: ["Region", "Sales"] })).status, 200);
    } finally {
        await server.close();
    }
});

test("LIMIT_EXCEEDED for a source's own row limit, with its message", async () => {
    const { server, person } = await serverOf({ sources: { sales: { file: "data/sales.csv", policy: { fields: { Customer: "hide" } }, records: { maxRows: 3 } } } });
    try {
        const answer = await rows(server, await person(), { source: "sales" });
        assert.equal(answer.status, 413, answer.text);
        assert.equal(answer.data.detail, "this source has too many rows to open here (5, the limit is 3); ask the operator");
        assert.equal(requestLine(server, answer)?.limit, "sources.sales.records.maxRows", "#1094");
    } finally {
        await server.close();
    }
});

test("LIMIT_EXCEEDED names a parameter only for a source that takes one the caller may send", async () => {
    const load = async (params) => [1, 2, 3, 4, 5].map((i) => ({ Region: `${params.team ?? params.who ?? "all"}-${i}`, Sales: i }));
    // a code source with "team", which the caller sends, and one without params
    for (const [params, rowsHint, cellsHint] of [
        [{ team: { type: "string", pattern: "^[a-z]+$" } }, "; filter it with a parameter or ask the operator", "; ask for fewer fields, filter with a parameter or ask the operator"],
        [undefined, "; ask the operator", "; ask for fewer fields or ask the operator"]
    ]) {
        for (const [records, hint] of [[{ maxRows: 3 }, rowsHint], [{ maxCells: 4 }, cellsHint]]) {
            const sales = { load, ...(params ? { params } : {}), policy: { default: "show" }, ...(records.maxRows ? { records } : {}) };
            const { server, person } = await serverOf({ sources: { sales }, ...(records.maxCells ? { rest: { records } } : {}) });
            try {
                const answer = await rows(server, await person(), { source: "sales" });
                assert.equal(answer.status, 413, answer.text);
                assert.ok(answer.data.detail.endsWith(hint), `${JSON.stringify(params)} ${JSON.stringify(records)}: ${answer.data.detail}`);
            } finally {
                await server.close();
            }
        }
    }
    // a parameter bound to a sign-in claim is none the caller sends
    const dir = workspace({ "sales.csv": CSV });
    const server = await restServer({ sources: { mine: { load, params: { who: { type: "string", claim: "sub", pattern: "^[a-z]+$" } }, policy: { default: "show" }, records: { maxRows: 3 } } }, policy: { profiles: { staff: { records: ["mine"] } } }, auth: { mode: "oauth", issuer, resource: "https://pk.example.com/mcp", allowInsecureIssuer: true, requiredScopes: ["pivotkit"], defaultProfile: "staff" }, http: { publicUrl: "https://pk.example.com/" }, baseDir: dir });
    try {
        await untilReady(server, 100);
        const answer = await rows(server, await oauthToken("ana"), { source: "mine" });
        assert.equal(answer.status, 413, answer.text);
        assert.ok(answer.data.detail.endsWith("; ask the operator"), answer.data.detail);
    } finally {
        await server.close();
    }
});

test("rest.records.writeMs: 1000 to 600000 and at most compute.timeMs; its default never above compute.timeMs", () => {
    assert.throws(() => validateOptions({ rest: { records: { writeMs: 500 } } }), /rest\.records\.writeMs: from 1000 to 600000/);
    assert.throws(() => validateOptions({ rest: { records: { writeMs: 40_000 } } }), /rest\.records\.writeMs: 40000 is above compute\.timeMs \(30000\)/);
    validateOptions({ rest: { records: { writeMs: 40_000 } }, compute: { timeMs: 60_000 } });
    assert.equal(recordsBoundsOf({}).writeMs, 10_000);
    assert.equal(recordsBoundsOf({ compute: { timeMs: 4000 } }).writeMs, 4000);
});

test("a source's row limit cannot be higher than the server's", async () => {
    const options = { sources: { sales: { file: "sales.csv", records: { maxRows: 60_000 } } } };
    assert.throws(() => validateOptions(options), /sources\.sales\.records\.maxRows: 60000 is above the server's limit rest\.records\.maxRows \(50000\)/);
    assert.throws(() => validateOptions({ ...options, rest: { records: { maxRows: 1000 } } }), /above the server's limit/);
    validateOptions({ ...options, rest: { records: { maxRows: 60_000 } } });
    // and the right is a profile's only
    assert.throws(() => validateOptions({ policy: { records: ["sales"] } }), /granted per profile/);
    assert.throws(() => validateOptions({ sources: { sales: { file: "sales.csv", policy: { records: ["sales"] } } } }), /granted per profile/);
});

/** A code source whose load waits for `gate`, one per test. */
function gated() {
    let open;
    const gate = new Promise((resolve) => (open = resolve));
    let started = 0;
    const load = async () => {
        started++;
        await gate;
        return [{ Region: "North", Sales: 1 }];
    };
    return { load, open: () => open(), started: () => started };
}

test("503 BUSY with Retry-After beyond the server's cap", async () => {
    const slow = gated();
    const { server, person } = await serverOf({ sources: { slow: { load: slow.load, policy: { default: "show" } } }, profiles: { staff: { ...PROFILES.staff, records: ["sales", "slow"] } }, rest: { records: { concurrency: 1, waitMs: 0 } } });
    try {
        const first = rows(server, await person({ sub: "ana" }), { source: "slow" });
        await until(() => slow.started() > 0);
        const second = await rows(server, await person({ sub: "ben" }), { source: "sales" });
        assert.equal(second.status, 503, second.text);
        assert.equal(second.data.code, "BUSY");
        assert.ok(Number(second.headers.get("retry-after")) >= 1);
        slow.open();
        assert.equal((await first).status, 200);
        assert.equal((await rows(server, await person({ sub: "ben" }), { source: "sales" })).status, 200, "the slot is free again");
    } finally {
        slow.open();
        await server.close();
    }
});

test("503 BUSY with Retry-After for a second request of the same person", async () => {
    const slow = gated();
    const { server, person } = await serverOf({ sources: { slow: { load: slow.load, policy: { default: "show" } } }, profiles: { staff: { ...PROFILES.staff, records: ["sales", "slow"] } }, rest: { records: { concurrency: 4 } } });
    try {
        const first = rows(server, await person({ sub: "ana" }), { source: "slow" });
        await until(() => slow.started() > 0);
        const again = await rows(server, await person({ sub: "ana" }), { source: "sales" });
        assert.equal(again.status, 503, again.text);
        assert.ok(Number(again.headers.get("retry-after")) >= 1);
        const refused = server.log.find((l) => l.event === "refused" && l.reason === "busy");
        assert.deepEqual([refused.limit, refused.max], ["rest.records.concurrency", 4]);
        assert.equal((await rows(server, await person({ sub: "ben" }), { source: "sales" })).status, 200, "another person has a slot");
        slow.open();
        assert.equal((await first).status, 200);
    } finally {
        slow.open();
        await server.close();
    }
});

test("createPlaces: a waiting holder gets a place given back before a newcomer; the same holder, one over the cap, a timeout and a caller that left get none", async () => {
    const places = createPlaces(1, 2);
    const ana = places.take("ana");
    assert.ok(ana);
    const ben = places.wait("ben", 10_000);
    assert.equal(await places.wait("ana", 10_000), null, "a holder never waits for a second place");
    const left = new AbortController();
    const cleo = places.wait("cleo", 10_000, { signal: left.signal });
    assert.equal(await places.wait("dan", 10_000), null, "no more than maxWaiting wait");
    assert.equal(places.waiting(), 2);
    left.abort();
    assert.equal(await cleo, null, "a caller that left stops waiting");
    ana();
    assert.equal(places.take("eve"), null, "the place went to the waiting holder, not to a newcomer");
    const benRelease = await ben;
    assert.ok(benRelease);
    assert.equal(await places.wait("eve", 20), null, "a wait ends after its time");
    benRelease();
    benRelease();
    assert.deepEqual([places.held(), places.waiting()], [0, 0]);
    assert.equal(await createPlaces(1, 2).wait("ana", 0).then((r) => typeof r), "function", "a free place is taken at once");
});

test("rest.records.waitMs: from 0 to 60000, 5000 by default; check-config says it", async () => {
    assert.throws(() => validateOptions({ rest: { records: { waitMs: -1 } } }), /rest\.records\.waitMs: must be a whole number of 0 or more/);
    assert.throws(() => validateOptions({ rest: { records: { waitMs: 60_001 } } }), /rest\.records\.waitMs: from 0 to 60000/);
    validateOptions({ rest: { records: { waitMs: 0 } } });
    assert.equal(recordsBoundsOf({}).waitMs, 5000);
    const { options } = setup();
    const { text } = await checkConfig({ ...options, rest: { records: { waitMs: 2000 } } }, { http: true, rest: true, env: { OPS: TOKEN }, name: "pivotkit-server" });
    assert.match(factsOf(text), /written within 10 s; a request waits up to 2 s for a place/);
});

test("rest.records.loadMs: from 1000 to 600000, 10000 by default; check-config says it", async () => {
    assert.throws(() => validateOptions({ rest: { records: { loadMs: 999 } } }), /rest\.records\.loadMs: from 1000 to 600000/);
    assert.throws(() => validateOptions({ rest: { records: { loadMs: 600_001 } } }), /rest\.records\.loadMs: from 1000 to 600000/);
    validateOptions({ rest: { records: { loadMs: 600_000 } } });
    assert.equal(recordsBoundsOf({}).loadMs, 10_000);
    const { options } = setup();
    const load = () => [{ Region: "North" }];
    const sources = { ...options.sources, quick: { load, timeMs: 2000, policy: { default: "show" } }, slow: { load, policy: { default: "show" } } };
    const profiles = { ...options.policy.profiles, staff: { ...PROFILES.staff, records: ["sales", "quick", "slow"] } };
    const { text } = await checkConfig({ ...options, sources, policy: { ...options.policy, profiles }, rest: { records: { loadMs: 3000 } } }, { http: true, rest: true, env: { OPS: TOKEN }, name: "pivotkit-server" });
    const facts = factsOf(text);
    assert.match(facts, /1 at once, a source loaded within 3 s, idle after 30 s/);
    // a code source whose own timeMs is longer is named; one within loadMs and a file source are not
    assert.match(facts, /slow: loads for up to 30 s \(timeMs\), here for 3 s \(rest\.records\.loadMs\); then its last good data or SOURCE_UNAVAILABLE/);
    assert.doesNotMatch(facts, /(quick|sales): loads for up to/);
});

test("a load over rest.records.loadMs answers SOURCE_UNAVAILABLE, stops the load, frees the place for the person who waits and names the setting on the log (#926)", async () => {
    const slow = gated();
    /** @type {AbortSignal[]} */
    const signals = [];
    const load = (_params, how) => {
        signals.push(how.signal);
        return slow.load();
    };
    // the source's own timeMs (30 s by default) is far above loadMs: only loadMs can end this load
    const h = await handlerOf({ sources: { slow: { load, policy: { default: "show" } } }, profiles: { staff: { ...PROFILES.staff, records: ["sales", "slow"] } }, rest: { records: { concurrency: 1, loadMs: 1000, waitMs: 20_000 } } });
    try {
        const first = h.ask(await h.person({ sub: "ana" }), { source: "slow" });
        await until(() => slow.started() > 0);
        const second = h.ask(await h.person({ sub: "ben" }), { source: "sales" });
        const late = await first;
        assert.equal(late.status, 502, await late.clone().text());
        const problem = JSON.parse(await late.text());
        assert.equal(problem.code, "SOURCE_UNAVAILABLE");
        assert.equal(problem.retryable, true);
        assert.ok(signals[0]?.aborted, "the load's signal is aborted: nobody else waits for it");
        const next = await second;
        assert.equal(next.status, 200, "the person who waited gets the place, not 503 BUSY");
        await next.text();
        const line = h.lines.find((l) => l.level === "warn" && l.source === "slow" && l.setting === "rest.records.loadMs");
        assert.ok(line, JSON.stringify(h.lines));
        assert.equal(line.cause, "timeout");
        assert.equal(line.requestId, problem.requestId, "the warn line is the reader's request");
    } finally {
        slow.open();
        await h.close();
    }
});

test("a load over rest.records.loadMs gives the source's last good data, as its own time limit does (#926)", async () => {
    const slow = gated();
    let calls = 0;
    // the first load answers at once, every later one waits; ttl 0: the next request loads again
    const load = () => (++calls === 1 ? [{ Region: "North", Sales: 1 }] : slow.load());
    const h = await handlerOf({ sources: { slow: { load, ttl: 0, policy: { default: "show" } } }, profiles: { staff: { ...PROFILES.staff, records: ["sales", "slow"] } }, rest: { records: { loadMs: 1000 } } });
    try {
        const ana = await h.person({ sub: "ana" });
        const fresh = await h.ask(ana, { source: "slow" });
        assert.equal(fresh.status, 200);
        assert.equal(JSON.parse(await fresh.text()).stale, undefined);
        const kept = await h.ask(ana, { source: "slow" });
        assert.equal(kept.status, 200, await kept.clone().text());
        const answer = JSON.parse(await kept.text());
        assert.deepEqual(answer.data, [["North"], [1]]);
        assert.match(answer.stale?.since ?? "", /^\d{4}-\d\d-\d\dT/);
        assert.ok(h.lines.some((l) => l.level === "warn" && l.setting === "rest.records.loadMs" && /last good data/.test(l.msg)), JSON.stringify(h.lines));
    } finally {
        slow.open();
        await h.close();
    }
});

test("a second person waits for the place (rest.records.waitMs) and reads once the first is done, not 503 BUSY (#636)", async () => {
    const slow = gated();
    const h = await handlerOf({ sources: { slow: { load: slow.load, policy: { default: "show" } } }, profiles: { staff: { ...PROFILES.staff, records: ["sales", "slow"] } }, rest: { records: { concurrency: 1 } }, top: { log: "debug" } });
    try {
        const first = h.ask(await h.person({ sub: "ana" }), { source: "slow" });
        await until(() => slow.started() > 0);
        const second = h.ask(await h.person({ sub: "ben" }), { source: "sales" });
        await until(() => h.lines.some((l) => l.msg === "rows: a request waits for a place" && l.held === 1 && l.waiting === 1), { message: "the second person does not wait for the place" });
        slow.open();
        const one = await first;
        assert.equal(one.status, 200);
        await one.text();
        const two = await second;
        assert.equal(two.status, 200, await two.clone().text());
        assert.deepEqual(JSON.parse(await two.text()).columns, ["Region", "Sales", "OrderDate"]);
    } finally {
        slow.open();
        await h.close();
    }
});

test("a wait for a place ends after rest.records.waitMs with 503 BUSY and Retry-After; only a real wait is logged as one (#636)", async () => {
    const slow = gated();
    const h = await handlerOf({ sources: { slow: { load: slow.load, policy: { default: "show" } } }, profiles: { staff: { ...PROFILES.staff, records: ["sales", "slow"] } }, rest: { records: { concurrency: 1, waitMs: 300 } }, top: { log: "debug" } });
    const waits = () => h.lines.filter((l) => l.msg === "rows: a request waits for a place").length;
    try {
        const ana = await h.person({ sub: "ana" });
        const first = h.ask(ana, { source: "slow" });
        await until(() => slow.started() > 0);
        // the same person is refused at once, without waiting
        const again = await h.ask(ana, { source: "sales" });
        assert.equal(again.status, 503);
        assert.equal(waits(), 0, "a request refused at once is not logged as waiting");
        const started = Date.now();
        const busy = await h.ask(await h.person({ sub: "ben" }), { source: "sales" });
        const waited = Date.now() - started;
        assert.equal(busy.status, 503);
        assert.equal(JSON.parse(await busy.text()).code, "BUSY");
        assert.ok(Number(busy.headers.get("retry-after")) >= 1);
        assert.ok(waited >= 290, `waited ${waited} ms`); // wall time: the wait is a timer of waitMs (300 ms)
        assert.equal(waits(), 1);
        slow.open();
        await (await first).text();
    } finally {
        slow.open();
        await h.close();
    }
});

test("a caller that leaves while it waits for a place gets no BUSY refusal and leaves the queue (#636)", async () => {
    const slow = gated();
    const h = await handlerOf({ sources: { slow: { load: slow.load, policy: { default: "show" } } }, profiles: { staff: { ...PROFILES.staff, records: ["sales", "slow"] } }, rest: { records: { concurrency: 1 } }, top: { log: "debug" } });
    try {
        const first = h.ask(await h.person({ sub: "ana" }), { source: "slow" });
        await until(() => slow.started() > 0);
        const left = new AbortController();
        const token = await h.person({ sub: "ben" });
        const gone = h.rest.fetch(new Request("http://127.0.0.1/api/v1/sources/records", { method: "POST", signal: left.signal, headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ source: "sales" }) }), { address: "127.0.0.1" });
        await until(() => h.lines.some((l) => l.msg === "rows: a request waits for a place" && l.waiting === 1));
        const before = h.lines.length;
        left.abort();
        await gone.catch(() => undefined);
        assert.deepEqual(h.lines.slice(before).filter((l) => l.event === "refused"), [], "no refusal of a full route for a caller that left");
        slow.open();
        await (await first).text();
        const next = await h.ask(await h.person({ sub: "cleo" }), { source: "sales" });
        assert.equal(next.status, 200, "the queue holds nobody who left");
        await next.text();
    } finally {
        slow.open();
        await h.close();
    }
});

/** A REST handler in this process (no sockets), with setup()'s options. */
async function handlerOf(extra = {}, files = undefined) {
    const s = setup(extra, files);
    const lines = [];
    const context = await createContext({ log: "info", ...s.options }, { stderr: { write: (t) => lines.push(...String(t).trim().split("\n").map((l) => JSON.parse(l))) } });
    const rest = await createRestHandler(context, { env: { OPS: TOKEN }, loopback: true });
    const ask = async (token, body) => rest.fetch(new Request("http://127.0.0.1/api/v1/sources/records", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify(body) }), { address: "127.0.0.1" });
    return { ...s, context, rest, lines, ask, person: (how) => mint(s.privateKey, how), close: () => context.close() };
}

/** A CSV of `n` rows of shown fields. */
const bigCsv = (n) => ["Region,Sales,OrderDate", ...Array.from({ length: n }, (_, i) => `Region ${i % 97},${i * 1.5},2026-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 28) + 1).padStart(2, "0")}`)].join("\n") + "\n";

test("a stalled reader loses its slot after idleMs", async () => {
    const h = await handlerOf({ sources: { sales: { file: "data/sales.csv", policy: { default: "show" } } }, rest: { records: { idleMs: 1000, concurrency: 1 } } }, { "sales.csv": bigCsv(30_000) });
    try {
        const token = await h.person({ sub: "ana" });
        const stalled = await h.ask(token, { source: "sales" });
        assert.equal(stalled.status, 200);
        // nobody reads: the slot holds, so the same person is busy
        assert.equal((await h.ask(token, { source: "sales" })).status, 503);
        // the stream ends with an error once the reader was idle too long, and the slot is free
        const reader = /** @type {ReadableStream} */ (stalled.body).getReader();
        await until(() => h.lines.some((l) => l.event === "records" && l.reason === "idle"), { message: "no idle line: the idle reader is still open" });
        await assert.rejects(async () => {
            for (;;) {
                const { done } = await reader.read();
                if (done) {
                    break;
                }
            }
        });
        const next = await h.ask(token, { source: "sales" });
        assert.equal(next.status, 200);
        await next.body?.cancel();
        assert.ok(h.lines.some((l) => l.event === "records" && l.outcome === "error" && l.level === "warn" && l.reason === "idle"), JSON.stringify(h.lines.filter((l) => l.event === "records")));
    } finally {
        await h.close();
    }
});

// the server closes a connection whose client stops reading (serveFetch, limits.idleMs); a rows answer
// has a time of its own, so a longer rest.records.idleMs counts for it, and for no other answer
test("a rows answer keeps its connection for rest.records.idleMs when the server's own limit is shorter", async () => {
    const h = await handlerOf({ sources: { sales: { file: "data/sales.csv", policy: { default: "show" } } }, rest: { records: { idleMs: 8000, writeMs: 60_000, maxRows: 100_000 } }, top: { compute: { timeMs: 60_000 } } }, { "sales.csv": bigCsv(100_000) });
    const told = [];
    const listening = await serveFetch(h.rest, { host: "127.0.0.1", port: 0, bodyBytes: 1024, limits: { idleMs: 200, checkMs: 50 }, onIdle: (entry) => told.push(entry) });
    const client = connect(listening.port, "127.0.0.1");
    let stalled = false;
    try {
        const body = JSON.stringify({ source: "sales" });
        client.on("error", () => undefined);
        client.pause();
        client.write(`POST /api/v1/sources/records HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\nAuthorization: Bearer ${await h.person({ sub: "ana" })}\r\nContent-Type: application/json\r\nContent-Length: ${body.length}\r\n\r\n${body}`);
        // the answer waits for its client: bytes are left on the server's side of the connection
        const waiting = () => told.length > 0 || h.lines.some((l) => l.event === "records") || stalled;
        listening.server.on("request", (_req, res) => {
            const check = setInterval(() => {
                if (res.writableNeedDrain) {
                    clearInterval(check);
                    stalled = true;
                }
            }, 10);
            res.once("close", () => clearInterval(check));
        });
        await until(waiting, { message: "the answer waits for its client" });
        assert.equal(stalled, true, "the answer is too large for the system's buffers");
        await new Promise((resolve) => setTimeout(resolve, 1000));
        assert.deepEqual(told, []);
        let text = "";
        client.on("data", (chunk) => (text += chunk));
        client.resume();
        await until(() => client.readableEnded || client.destroyed, { message: "the answer ends" });
        assert.match(text, /^HTTP\/1\.1 200 /);
        assert.match(text, /\r\n0\r\n\r\n$/, "the whole answer: its last chunk came");
    } finally {
        client.destroy();
        await listening.close();
        await h.close();
    }
});

// a view by name (#644): the operator's named view says which fields leave. One that needs a field
// below show is NOT_ALLOWED and names only the fields the caller may know of; one that needs a hidden
// field answers as a view that does not exist
test("a named view: its fields leave; one with a field at summary is NOT_ALLOWED naming it; one with a hidden field is no view", async () => {
    const views = {
        "by-region": { rows: ["Region"], values: [{ field: "Sales", agg: "sum" }] },
        "by-team": { rows: ["Team", "Region"], values: [{ field: "Sales", agg: "sum" }] },
        "by-customer": { rows: ["Customer"], values: [{ field: "Sales", agg: "sum" }] },
        "by-product": { rows: ["Product"], values: [{ field: "Sales", agg: "sum" }] }
    };
    const { server, person } = await serverOf({ sources: { sales: { file: "data/sales.csv", policy: { fields: { Customer: "hide" } }, views } } });
    try {
        const token = await person({ sub: "ana" });
        const ok = await rows(server, token, { source: "sales", view: "by-region" });
        assert.equal(ok.status, 200, ok.text);
        assert.deepEqual(ok.data.columns, ["Region", "Sales"]);
        assert.doesNotMatch(ok.text, MARKS);
        const team = await rows(server, token, { source: "sales", view: "by-team" });
        assert.equal(team.status, 403, team.text);
        assert.equal(team.data.code, "NOT_ALLOWED");
        assert.deepEqual(team.data.notShown, ["Team"]);
        assert.match(team.data.detail, /^the view by-team needs Team, which is not at show for you/);
        assert.doesNotMatch(team.text, MARKS);
        const product = await rows(server, token, { source: "sales", view: "by-product" });
        assert.deepEqual([product.status, product.data.notShown], [403, ["Product"]], "a field at values does not leave either");
        const unnamed = await rows(server, token, { source: "sales", view: "by region" });
        assert.match(unnamed.data.detail, /^view is neither a view's JSON nor a view's name/);
        const customer = await rows(server, token, { source: "sales", view: "by-customer" });
        const unknown = await rows(server, token, { source: "sales", view: "no-such-view" });
        assert.deepEqual([customer.status, customer.data.code], [400, "INVALID_INPUT"]);
        assert.equal(customer.data.detail, unknown.data.detail.replace("no-such-view", "by-customer"), "a hidden field's view reads as one that is not there");
        assert.doesNotMatch(customer.text, /Customer/);
        // every refusal gave its place back
        const again = await rows(server, token, { source: "sales", view: "by-region" });
        assert.equal(again.status, 200);
    } finally {
        await server.close();
    }
});

// a reader that takes a piece just inside idleMs each time held the place for up to compute.timeMs,
// so at the default concurrency of 1 everyone else got 503 BUSY that long (#636)
test("a slow reader loses its place after writeMs, also when it reads within idleMs", async () => {
    const h = await handlerOf({ sources: { sales: { file: "data/sales.csv", policy: { default: "show" } } }, rest: { records: { idleMs: 1000, writeMs: 1500, concurrency: 1 } } }, { "sales.csv": bigCsv(40_000) });
    try {
        const slow = await h.ask(await h.person({ sub: "ana" }), { source: "sales" });
        assert.equal(slow.status, 200);
        const reader = /** @type {ReadableStream} */ (slow.body).getReader();
        const started = Date.now();
        const cut = await (async () => {
            for (;;) {
                // the slow reader's pace: a piece every 400 ms, inside idleMs
                await new Promise((r) => setTimeout(r, 400));
                const read = await reader.read().then(
                    (r) => r,
                    (e) => ({ error: e })
                );
                if ("error" in read) {
                    return read.error;
                }
                if (read.done) {
                    return null;
                }
            }
        })();
        assert.ok(cut, "the answer was cut, not read to its end");
        assert.ok(Date.now() - started < 5_000, "cut near writeMs"); // wall time: a timer cuts the answer
        const next = await h.ask(await h.person({ sub: "ben" }), { source: "sales" });
        assert.equal(next.status, 200, "the place is free again");
        await next.body?.cancel();
        assert.ok(h.lines.some((l) => l.event === "records" && l.outcome === "error" && l.level === "warn" && l.reason === "slow"), JSON.stringify(h.lines.filter((l) => l.event === "records")));
    } finally {
        await h.close();
    }
});

test("a person who waits gets the place a slow reader loses at writeMs, when writeMs ends within waitMs (#636)", async () => {
    const h = await handlerOf({ sources: { sales: { file: "data/sales.csv", policy: { default: "show" } } }, rest: { records: { idleMs: 1000, writeMs: 1500, concurrency: 1 } } }, { "sales.csv": bigCsv(40_000) });
    try {
        const slow = await h.ask(await h.person({ sub: "ana" }), { source: "sales" });
        assert.equal(slow.status, 200);
        const reader = /** @type {ReadableStream} */ (slow.body).getReader();
        // the slow reader's pace: a piece every 400 ms, inside idleMs, until the answer is cut
        const reading = (async () => {
            for (;;) {
                await new Promise((r) => setTimeout(r, 400));
                const read = await reader.read().catch((e) => ({ done: true, error: e }));
                if (read.done) {
                    return;
                }
            }
        })();
        const started = Date.now();
        const next = await h.ask(await h.person({ sub: "ben" }), { source: "sales" });
        assert.equal(next.status, 200, "the waiting person gets the place the slow reader lost");
        assert.ok(Date.now() - started < 10_000, "far below compute.timeMs (30 s)"); // wall time: the place frees at the writeMs timer (1.5 s)
        await next.body?.cancel();
        await reading;
        assert.ok(h.lines.some((l) => l.event === "records" && l.reason === "slow"));
    } finally {
        await h.close();
    }
});

test("a reader that leaves mid-answer frees its place at once", async () => {
    const h = await handlerOf({ sources: { sales: { file: "data/sales.csv", policy: { default: "show" } } }, rest: { records: { concurrency: 1 } } }, { "sales.csv": bigCsv(40_000) });
    try {
        const token = await h.person({ sub: "ana" });
        const first = await h.ask(token, { source: "sales" });
        const reader = /** @type {ReadableStream} */ (first.body).getReader();
        await reader.read();
        assert.equal((await h.ask(await h.person({ sub: "ben" }), { source: "sales" })).status, 503);
        await reader.cancel();
        const next = await h.ask(await h.person({ sub: "ben" }), { source: "sales" });
        assert.equal(next.status, 200);
        await next.body?.cancel();
        assert.ok(h.lines.some((l) => l.event === "records" && l.reason === "client"));
    } finally {
        await h.close();
    }
});

// a full server is a capacity refusal a client causes, not a server fault: its lines are warnings (#638)
test("503 BUSY logs its refused line and every other line of the request at warn, not error", async () => {
    const h = await handlerOf({ sources: { sales: { file: "data/sales.csv", policy: { default: "show" } } }, rest: { records: { concurrency: 1, waitMs: 0 } } }, { "sales.csv": bigCsv(40_000) });
    try {
        const first = await h.ask(await h.person({ sub: "ana" }), { source: "sales" });
        const lineCount = h.lines.length;
        const busy = await h.ask(await h.person({ sub: "ben" }), { source: "sales" });
        assert.equal(busy.status, 503);
        await first.body?.cancel();
        const lines = h.lines.slice(lineCount).filter((l) => l.status === 503);
        assert.ok(lines.some((l) => l.event === "refused" && l.reason === "busy"), JSON.stringify(lines));
        assert.deepEqual(lines.map((l) => [l.event, l.level]).filter(([, level]) => level !== "warn"), []);
    } finally {
        await h.close();
    }
});

test("a large answer goes out in pieces", async () => {
    const h = await handlerOf({ sources: { sales: { file: "data/sales.csv", policy: { default: "show" } } } }, { "sales.csv": bigCsv(40_000) });
    try {
        const response = await h.ask(await h.person(), { source: "sales" });
        assert.equal(response.status, 200);
        assert.equal(response.headers.get("content-length"), null, "streamed, no length known up front");
        const reader = /** @type {ReadableStream<Uint8Array>} */ (response.body).getReader();
        const pieces = [];
        for (;;) {
            const { done, value } = await reader.read();
            if (done) {
                break;
            }
            pieces.push(value);
        }
        assert.ok(pieces.length > 4, `${pieces.length} pieces`);
        const largest = Math.max(...pieces.map((p) => p.length));
        const total = pieces.reduce((n, p) => n + p.length, 0);
        assert.ok(largest < total / 4, `the largest piece ${largest} of ${total} bytes`);
        const answer = JSON.parse(Buffer.concat(pieces).toString("utf8"));
        assert.equal(answer.rowCount, 40_000);
        assert.equal(answer.data[0].length, 40_000);
        assert.equal(answer.data[1][39_999], 39_999 * 1.5);
    } finally {
        await h.close();
    }
});

test("the worker writes a piece only when the answer is read, so no second copy of the answer builds up", async () => {
    const h = await handlerOf({ sources: { sales: { file: "data/sales.csv", policy: { default: "show" } } } }, { "sales.csv": bigCsv(40_000) });
    try {
        const response = await h.ask(await h.person(), { source: "sales" });
        const reader = /** @type {ReadableStream<Uint8Array>} */ (response.body).getReader();
        await reader.read(); // the members before data
        await reader.read(); // the first piece
        assert.equal(h.context.computer.pieces(), 1);
        // nothing more comes while nobody reads
        await new Promise((r) => setTimeout(r, 300));
        assert.equal(h.context.computer.pieces(), 1, "the worker sent pieces nobody asked for");
        await reader.read();
        assert.equal(h.context.computer.pieces(), 2);
        await reader.cancel();
    } finally {
        await h.close();
    }
});

test("two people with different rights never get each other's rows", async () => {
    // a code source that loads each person's own rows
    const load = async (_params, { caller }) => [0, 1, 2].map((i) => ({ Region: `${caller.subject}-region-${i}`, Sales: i, Secret: `${caller.subject}-secret-${i}` }));
    const { server, person } = await serverOf({
        sources: { own: { load, perPerson: true, ttl: 60, policy: { default: "show", fields: { Secret: "hide" } } } },
        profiles: { staff: { records: ["own"], fields: { Region: "show", Sales: "show" } }, narrow: { records: ["own"], default: "summary", fields: { Region: "show" } } },
        rest: { records: { concurrency: 4 } }
    });
    try {
        const ana = await person({ sub: "ana", profile: "staff" });
        const ben = await person({ sub: "ben", profile: "narrow" });
        // The random request id can contain either person's name (#1545).
        const textWithoutId = (body) => JSON.stringify({ ...body, requestId: undefined });
        for (let round = 0; round < 3; round++) {
            const [a, b] = await Promise.all([rows(server, ana, { source: "own" }), rows(server, ben, { source: "own" })]);
            assert.equal(a.status, 200, a.text);
            assert.equal(b.status, 200, b.text);
            assert.deepEqual(a.data.columns, ["Region", "Sales"]);
            assert.deepEqual(b.data.columns, ["Region"]);
            assert.deepEqual(a.data.data[0], ["ana-region-0", "ana-region-1", "ana-region-2"]);
            assert.deepEqual(b.data.data[0], ["ben-region-0", "ben-region-1", "ben-region-2"]);
            assert.doesNotMatch(textWithoutId(a.data), /ben|secret/);
            assert.doesNotMatch(textWithoutId(b.data), /ana|secret/);
        }
    } finally {
        await server.close();
    }
});

test("the base headers on the answer and on every error, and Vary: Origin on a CORS answer", async () => {
    const origin = "https://host.example.com";
    const { server, person } = await serverOf({ rest: { cors: { origins: [origin] }, records: { maxRows: 4 } }, sources: { small: { file: "data/small.csv", policy: { default: "show" } } }, profiles: { staff: { ...PROFILES.staff, records: ["sales", "small"] } } }, { "sales.csv": CSV, "small.csv": "Region\nNorth\n" });
    try {
        const token = await person();
        const answers = {
            ok: await rows(server, token, { source: "small" }),
            "not allowed": await rows(server, await person({ profile: "plain" }), { source: "sales" }),
            "invalid input": await rows(server, token, { source: "sales", fields: ["Nobody"] }),
            "below show": await rows(server, token, { source: "sales", fields: ["Team"] }),
            "over a limit": await rows(server, token, { source: "sales" }),
            "no token": await rows(server, null, { source: "sales" })
        };
        const expected = { ok: 200, "not allowed": 403, "invalid input": 400, "below show": 403, "over a limit": 413, "no token": 401 };
        for (const [name, answer] of Object.entries(answers)) {
            assert.equal(answer.status, expected[name], `${name}: ${answer.text}`);
            assert.equal(answer.headers.get("cache-control"), "no-store", name);
            assert.equal(answer.headers.get("x-content-type-options"), "nosniff", name);
            assert.equal(answer.headers.get("referrer-policy"), "no-referrer", name);
            assert.match(answer.headers.get("content-type") ?? "", name === "ok" ? /^application\/json/ : /^application\/problem\+json/, name);
            assert.ok(answer.headers.get("x-request-id"), name);
        }
        const cors = await fetch(`${server.api}/sources/records`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}`, origin }, body: JSON.stringify({ source: "small" }) });
        assert.equal(cors.status, 200);
        assert.equal(cors.headers.get("access-control-allow-origin"), origin);
        assert.match(cors.headers.get("vary") ?? "", /Origin/);
        assert.equal(cors.headers.get("cache-control"), "no-store");
        assert.equal((await cors.json()).rowCount, 1);
    } finally {
        await server.close();
    }
});

test("a GET of the rows route or of POST /sources/describe answers 405 with Allow: POST; a source of that id the caller may use is described", async () => {
    const dir = workspace({ "sales.csv": CSV });
    writeFileSync(join(dir, "bot.token"), `${TOKEN}-bot`);
    // "records" is a source the bot's scopes do not reach: it answers as an id that is not there
    const sources = { sales: { file: "data/sales.csv", policy: { default: "show" } }, records: { file: "data/sales.csv", policy: { default: "show" }, scopes: ["pivotkit:hr"] } };
    const server = await restServer({ sources, auth: { mode: "token", tokens: [{ name: "admin", env: "ADMIN" }, { name: "bot", file: "bot.token", scopes: ["pivotkit:read"] }] }, baseDir: dir }, { env: { ADMIN: TOKEN } });
    try {
        for (const path of ["records", "describe"]) {
            const answer = await call(`${server.api}/sources/${path}`, { token: `${TOKEN}-bot` });
            assert.equal(answer.status, 405, path);
            assert.equal(answer.headers.get("allow"), "POST", path);
            assert.equal(answer.data.code, "METHOD_NOT_ALLOWED");
            assert.match(answer.data.detail, new RegExp(`POST /api/v1/sources/${path}`));
            const head = await fetch(`${server.api}/sources/${path}`, { method: "HEAD", headers: { authorization: `Bearer ${TOKEN}-bot` } });
            assert.equal(head.status, 405, `HEAD ${path}`);
        }
        // an id that is no such route stays not found
        const absent = await call(`${server.api}/sources/nothing`, { token: `${TOKEN}-bot` });
        assert.equal(absent.status, 404);
        assert.equal(absent.data.code, "SOURCE_NOT_FOUND");
        // a caller who may use the source "records" gets it described
        const described = await call(`${server.api}/sources/records`, { token: TOKEN });
        assert.equal(described.status, 200, JSON.stringify(described.data));
        assert.ok(Array.isArray(described.data.fields));
    } finally {
        await server.close();
    }
    // a server without a source "records" answers the bot alike: the hidden source is not told apart
    const answerOf = async (withHidden) => {
        const s = await restServer({ sources: withHidden ? sources : { sales: sources.sales }, auth: { mode: "token", tokens: [{ name: "admin", env: "ADMIN" }, { name: "bot", file: "bot.token", scopes: ["pivotkit:read"] }] }, baseDir: dir }, { env: { ADMIN: TOKEN } });
        try {
            const a = await call(`${s.api}/sources/records`, { token: `${TOKEN}-bot` });
            // the request's own id differs from one answer to the next
            const body = { ...a.data, requestId: undefined };
            return { status: a.status, allow: a.headers.get("allow"), type: a.headers.get("content-type"), body };
        } finally {
            await s.close();
        }
    };
    assert.deepEqual(await answerOf(true), await answerOf(false));
});

test("GET /sources says per source whether the caller may read its rows", async () => {
    const { server, person } = await serverOf({ sources: { other: { file: "data/sales.csv", policy: { default: "show" } } } });
    try {
        const listed = async (token) => Object.fromEntries((await call(`${server.api}/sources`, { token })).data.sources.map((s) => [s.id, s.records]));
        assert.deepEqual(await listed(await person()), { sales: true, other: undefined });
        assert.deepEqual(await listed(await person({ profile: "plain" })), { sales: undefined, other: undefined });
        assert.deepEqual(await listed(TOKEN), { sales: undefined, other: undefined }, "a static token is no person");
    } finally {
        await server.close();
    }
});

test("the log line of a rows request: source, counts, profile and the person as audit.subject says; never a value", async () => {
    const { server, person } = await serverOf({ top: { audit: { subject: "plain" } } });
    try {
        assert.equal((await rows(server, await person({ sub: "ana@example.com" }), { source: "sales" })).status, 200);
        const line = await until(() => server.log.find((l) => l.event === "records"));
        assert.equal(line.source, "sales");
        assert.equal(line.rows, 5);
        assert.equal(line.columns, 3);
        assert.equal(line.profile, "staff");
        assert.equal(line.subject, "ana@example.com");
        assert.equal(line.outcome, "ok");
        assert.equal(line.client, "psu");
        const text = JSON.stringify(server.log);
        assert.doesNotMatch(text, MARKS);
        assert.doesNotMatch(text, /North|South|2026-09-01/, "no value of a shown field either");
    } finally {
        await server.close();
    }
});

// ---------------------------------------------------------------------------------------------
// check-config

test("check-config lists per profile the sources it may read rows of and the fields that would leave", async () => {
    const { options } = setup();
    const out = await checkConfig(options, { http: true, env: { OPS: TOKEN }, rest: true });
    const text = factsOf(out.text);
    const section = text.split("Rows (REST): POST /api/v1/sources/records")[1]?.split("\n\n")[0] ?? "";
    assert.match(section, /at most 50,000 rows and 1,000,000 cells per answer, 1 at once, a source loaded within 10 s, idle after 30 s, written within 10 s/);
    assert.match(section, /profile staff: sales\n\s+sales: Region, Sales, OrderDate leave; Product, Team stay/);
    assert.match(section, /profile narrow: sales\n\s+sales: Region leave; Product, Team, Sales, OrderDate stay/);
    assert.doesNotMatch(section, /plain|Customer/, "a profile without the right, and a hidden field, are not listed");
});

// #1096: the operator finds what a reader's support code means from the section, through the operator's docs
test("check-config links the support codes of live reports in the rows section, through branding.docsUrl, and not without docs", async () => {
    const sectionOf = async (top) => {
        const { options } = setup({ top });
        const text = factsOf((await checkConfig(options, { http: true, env: { OPS: TOKEN }, rest: true })).text);
        return text.split("Rows (REST): POST /api/v1/sources/records")[1]?.split("\n\n")[0] ?? "";
    };
    assert.match(await sectionOf({}), new RegExp(`\\n\\s+support codes of live reports: ${DOCS_SITE.replace(/[.]/g, "\\.")}reference/operations/#support-codes\\n`));
    assert.match(await sectionOf({ branding: { docsUrl: "https://docs.example.com/reports/" } }), /\n\s+support codes of live reports: https:\/\/docs\.example\.com\/reports\/reference\/operations\/#support-codes\n/);
    const none = await sectionOf({ branding: { docsUrl: null } });
    assert.match(none, /at most 50,000 rows/, "the section is there");
    assert.doesNotMatch(none, /support codes/);
});

test("check-config does not list a column without a header as leaving: the route hides it", async () => {
    const { options } = setup({ sources: { blank: { file: "data/blank.csv", policy: { default: "show" } } }, profiles: { staff: { ...PROFILES.staff, records: ["sales", "blank"] } } }, { "sales.csv": CSV, "blank.csv": "Region,,Sales\nNorth,HIDDENMARKX,1\n" });
    const text = factsOf((await checkConfig(options, { http: true, env: { OPS: TOKEN }, rest: true })).text);
    assert.match(text, /\n\s+blank: Region, Sales leave\n/);
});

test("check-config reports a problem for an unknown source id in records", async () => {
    const { options } = setup({ profiles: { staff: { ...PROFILES.staff, records: ["sales", "slaes"] } } });
    const out = await checkConfig(options, { http: true, env: { OPS: TOKEN }, rest: true });
    assert.match(factsOf(out.text), /PROBLEM: policy\.profiles\.staff\.records: no source "slaes"; did you mean "sales"\? -> the server starts; this entry grants nothing/);
});

test("check-config warns about a source with no show field and a profile whose default is show", async () => {
    // closed has none of the fields the profile shows
    const { options } = setup({ sources: { closed: { file: "data/other.csv" } }, profiles: { staff: { ...PROFILES.staff, records: ["sales", "closed"] }, wide: { default: "show", records: ["sales"] } } }, { "sales.csv": CSV, "other.csv": "Name,Amount\nx,1\n" });
    const text = factsOf((await checkConfig(options, { http: true, env: { OPS: TOKEN }, rest: true })).text);
    assert.match(text, /WARNING \(Rows\): policy\.profiles\.staff\.records: the source closed has no field at show for this profile, so its rows answer NOT_ALLOWED/);
    assert.match(text, /WARNING \(Rows\): policy\.profiles\.wide: the default is show and the profile reads rows, so a column a source gains later leaves too/);
});

test("check-config reports a problem when a static or signed token's profile has records", async () => {
    const { options } = setup();
    const text = factsOf((await checkConfig(options, { http: true, env: { OPS: TOKEN }, rest: true })).text);
    assert.match(text, /PROBLEM: auth\.tokens\[0\] \(ops\): its profile staff reads rows \(records\), but a static token is no person -> the server starts; it gets NOT_ALLOWED from POST \/api\/v1\/sources\/records/);
    // a signed token names its profile when it is issued: the register says which
    const issued = runBin(["token", "issue", "--config", writeConfig(options), "--name", "laptop", "--profile", "narrow", "--json"]);
    assert.equal(issued.status, 0, issued.stderr);
    const id = JSON.parse(issued.stdout).id;
    const signed = factsOf((await checkConfig({ ...options, auth: { ...options.auth, tokens: [] } }, { http: true, env: {}, rest: true })).text);
    assert.match(signed, new RegExp(`PROBLEM: auth\\.signedTokens: the token ${id} \\(laptop\\) has the profile narrow, which reads rows \\(records\\), but a signed token is no person -> the server starts; it gets NOT_ALLOWED from POST /api/v1/sources/records`));
});

// ---------------------------------------------------------------------------------------------
// The writer (records-writer.js): the text encode() reads back to the same values

test("the writer gives every value as pivotkit-core's data export does, dates as wall clock, in pieces never cut inside a value", () => {
    const rows = [
        { Day: "2026-03-29", At: "2026-03-29T02:30:00", Ms: "2026-01-01T00:00:00.250", Text: 'a "quote", a comma\nand a line', N: 1.5, B: true, Empty: null },
        { Day: "1999-12-31", At: "2026-10-25T23:59:59", Ms: null, Text: "ü€😀", N: -0.000001, B: false, Empty: null },
        { Day: null, At: null, Ms: "+10000-01-01T00:00:00.001", Text: "", N: 1e21, B: null, Empty: null }
    ];
    const data = encode(rows, { timeZone: "Europe/Berlin" });
    const pieces = [...columnPieces(data, data.columns, 16)];
    const text = pieces.join("");
    assert.ok(pieces.length > 3, "small pieces");
    // a piece ends after a whole value: its last character closes a value, an array or a text
    for (const piece of pieces.slice(0, -1)) {
        assert.doesNotMatch(piece, /,$|\[$/, piece);
    }
    const columns = JSON.parse(`[${text}]`);
    // the same values as the data export writes them, column by column
    const exported = dataToJson(data).trim().split("\n").filter((l) => l.startsWith("{")).map((l) => JSON.parse(l.replace(/,$/, "")));
    data.columns.forEach((column, c) => assert.deepEqual(columns[c], exported.map((row) => row[column.name] ?? null), column.name));
    // and encode() reads them back to the same values in another time zone
    // a column without any value is answered without a type; the engine infers "null" again
    assert.equal(data.column("Empty")?.type, "null");
    assert.equal(answeredType(/** @type {any} */ (data.column("Empty"))), null);
    const again = encode({ columns: data.columns.map((c) => c.name), types: data.columns.map(answeredType), data: columns }, { timeZone: "America/New_York" });
    for (const column of data.columns) {
        const back = again.column(column.name);
        assert.equal(back?.type, column.type, column.name);
        assert.deepEqual(Array.from(back.codes, (k) => (k < 0 ? null : back.dict[k])), Array.from(column.codes, (k) => (k < 0 ? null : column.dict[k])), column.name);
    }
    assert.equal(again.column("Empty")?.type, "null", "the column without a value is null again");
});

test("a field named in the request matches its column as the policy matches names: case, spaces and Unicode form", async () => {
    // a header with a doubled space, and one with "ö" written as o and a combining diaeresis (NFD)
    const names = ["Store  Name,Gro\u0308\u00dfe", "Berlin,10", "Hamburg,20"].join("\n") + "\n";
    const staff = { ...PROFILES.staff, records: ["sales", "stores"], fields: { ...PROFILES.staff.fields, "Store Name": "show", "Gr\u00f6\u00dfe": "show" } };
    const { server, person } = await serverOf({ sources: { stores: { file: "data/stores.csv" } }, profiles: { staff } }, { "sales.csv": CSV, "stores.csv": names });
    try {
        const sales = await rows(server, await person(), { source: "sales", fields: ["  region ", "SALES"] });
        assert.equal(sales.status, 200, sales.text);
        assert.deepEqual(sales.data.columns, ["Region", "Sales"]);
        const stores = await rows(server, await person(), { source: "stores", fields: ["store name", "GR\u00d6\u00dfE"] });
        assert.equal(stores.status, 200, stores.text);
        assert.deepEqual(stores.data.columns.map((c) => c.normalize("NFC")), ["Store  Name", "Gr\u00f6\u00dfe"]);
    } finally {
        await server.close();
    }
});
