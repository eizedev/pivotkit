// The OpenAPI document: valid OpenAPI 3.1, the committed copy (docs/openapi.json) what the code
// generates, every route in it answered by the server, each example accepted by the input schema and
// its output by the output schema, and the served copy as the operator configures it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Validator } from "@cfworker/json-schema";
import { checkInput } from "pivotkit-report/operations";
import { openApiDocument, REST_ROUTES } from "pivotkit-server/rest";
import { presentedInput, presentedOutput } from "pivotkit-server/internal";
import { RECORDS_INPUT, RECORDS_OUTPUT } from "../src/records.js";
import { BROWSER_TOKEN_INPUT, BROWSER_TOKEN_OUTPUT } from "../src/browser.js";
import { NAMED_VIEW_OUTPUT } from "../src/views.js";
import { TOKEN, call, restServer, untilReady, workspace } from "./helpers.js";
import { localIssuer } from "./auth/local-issuer.js";

const META = JSON.parse(readFileSync(new URL("./fixtures/openapi-3.1-schema.json", import.meta.url), "utf8"));

/** Every $ref of a document resolves inside it. */
function unresolved(doc) {
    const missing = [];
    const walk = (node) => {
        if (Array.isArray(node)) {
            node.forEach(walk);
        } else if (node && typeof node === "object") {
            for (const [key, value] of Object.entries(node)) {
                if (key === "$ref" && typeof value === "string") {
                    const target = value.replace(/^#\//, "").split("/").reduce((at, part) => at?.[part.replace(/~1/g, "/").replace(/~0/g, "~")], doc);
                    if (target === undefined) {
                        missing.push(value);
                    }
                } else {
                    walk(value);
                }
            }
        }
    };
    walk(doc);
    return missing;
}

test("the document is OpenAPI 3.1 for each sign-in, and every $ref resolves inside it", () => {
    const issuer = { issuer: "https://id.example.com", authorization_endpoint: "https://id.example.com/authorize", token_endpoint: "https://id.example.com/token" };
    for (const options of [{}, { auth: { mode: "none" } }, { auth: { mode: "oauth", issuer: "https://id.example.com", toolScopes: { render_view: ["pivotkit:render"] } }, issuer, requiredScopes: ["pivotkit"], publicUrl: "https://pk.example.com/" }, { auth: { mode: "oauth", issuer: "https://id.example.com" } }, { offers: { params: true, data: true } }]) {
        const doc = openApiDocument(options);
        const result = new Validator(META, "2020-12", false).validate(doc);
        assert.ok(result.valid, JSON.stringify(result.errors.slice(0, 5)));
        assert.deepEqual(unresolved(doc), []);
    }
    const oauth = openApiDocument({ auth: { mode: "oauth", issuer: "https://id.example.com", toolScopes: { render_view: ["pivotkit:render"] } }, issuer, requiredScopes: ["pivotkit"], publicUrl: "https://pk.example.com/" });
    assert.equal(oauth.components.securitySchemes.oauth.flows.authorizationCode.tokenUrl, issuer.token_endpoint);
    assert.deepEqual(oauth.paths["/api/v1/views/render"].post.security, [{ oauth: ["pivotkit", "pivotkit:render"] }]);
    assert.deepEqual(oauth.paths["/api/v1/views/render"].post["x-pivotkit-scopes"], ["pivotkit:render"]);
    assert.equal(oauth.servers[0].url, "https://pk.example.com");
    assert.equal(openApiDocument({ auth: { mode: "none" } }).components.securitySchemes, undefined);
    // the check itself finds a broken document
    const broken = openApiDocument();
    delete broken.info.title;
    broken.paths["/api/v1/sources"].get.responses = "none";
    assert.equal(new Validator(META, "2020-12", false).validate(broken).valid, false);
});

test("docs/openapi.json is what openApiDocument() makes (run node scripts/openapi.js after a change)", () => {
    const committed = JSON.parse(readFileSync(new URL("../../../docs/openapi.json", import.meta.url), "utf8"));
    assert.deepEqual(committed, openApiDocument());
});

test("every example passes its input check and its output schema; the view schema is pivotkit-core's", () => {
    const doc = openApiDocument();
    for (const route of REST_ROUTES) {
        // the rows route, the exchange route and a named view are no operations of the table: their own schemas (records.js, browser.js, views.js; a GET takes no body)
        const own = route.answer === "records" ? [RECORDS_INPUT, RECORDS_OUTPUT] : route.answer === "browserToken" ? [BROWSER_TOKEN_INPUT, BROWSER_TOKEN_OUTPUT] : route.answer === "view" ? [{ type: "object", additionalProperties: false }, NAMED_VIEW_OUTPUT] : null;
        if (own) {
            assert.doesNotThrow(() => checkInput(own[0], route.example.input), route.id);
            const result = new Validator(/** @type {any} */ (structuredClone(own[1])), "2020-12", false).validate(route.example.output);
            assert.ok(result.valid, `${route.id}: ${JSON.stringify(result.errors.slice(0, 3))}`);
            continue;
        }
        assert.doesNotThrow(() => checkInput(presentedInput(route.operation, { files: false }), route.example.input), route.id);
        if (route.answer === "json") {
            const result = new Validator(/** @type {any} */ (presentedOutput(route.operation)), "2020-12", false).validate(route.example.output);
            assert.ok(result.valid, `${route.id}: ${JSON.stringify(result.errors.slice(0, 3))}`);
        }
    }
    const view = JSON.parse(readFileSync(new URL(import.meta.resolve("pivotkit-core/schema/view-2.json")), "utf8"));
    assert.deepEqual(Object.keys(doc.components.schemas.View.properties), Object.keys(view.properties));
    for (const def of Object.keys(view.$defs)) {
        assert.ok(doc.components.schemas[`View_${def}`], def);
    }
    // the view inside an input: validated by the bundled schema
    const input = { ...doc.components.schemas.ValidateViewInput, components: doc.components };
    const withComponents = new Validator(/** @type {any} */ ({ ...input, $id: "https://x.example/doc" }), "2020-12", false);
    assert.ok(withComponents.validate({ source: "sales", view: { rows: ["Region"], values: [{ field: "Sales", agg: "sum" }] } }).valid);
});

test("every route of the document is answered by the server (no 404 or 405), a method it does not give a path is 405, and paths it does not list are 404", async () => {
    const dir = workspace();
    const server = await restServer({ sources: { sales: { file: "data/sales.csv", link: "https://reports.example.com/" } }, policy: { results: true }, output: { dir: "out" }, baseDir: dir });
    try {
        const doc = openApiDocument();
        // as a client builds it: the server's URL, then the path
        const urlOf = (path) => `${new URL(doc.servers[0].url, server.url).href.replace(/\/$/, "")}${path.replace("{id}", "sales")}`;
        for (const [path, methods] of Object.entries(doc.paths)) {
            for (const [method, op] of Object.entries(methods)) {
                const url = urlOf(path);
                const example = op.requestBody?.content["application/json"].example;
                const res = await call(url, { method: method.toUpperCase(), body: example });
                assert.ok(![404, 405].includes(res.status), `${method} ${path}: ${res.status} ${JSON.stringify(res.data).slice(0, 200)}`);
                assert.ok(res.status < 500, `${method} ${path}: ${res.status}`);
            }
        }
        assert.equal(Object.values(doc.paths).reduce((n, m) => n + Object.keys(m).length, 0), REST_ROUTES.length);
        // the server's side: a method the document does not give a path is 405, a path it does not
        // list is 404, so the server serves nothing under /api/v1 that the document lacks
        for (const [path, methods] of Object.entries(doc.paths)) {
            for (const method of ["GET", "POST", "PUT", "PATCH", "DELETE"].filter((m) => !Object.hasOwn(methods, m.toLowerCase()))) {
                const res = await call(urlOf(path), { method, body: method === "GET" ? undefined : {} });
                assert.equal(res.status, 405, `${method} ${path}`);
            }
        }
        for (const path of ["", "/", "/admin", "/sources/sales/rows/extra", "/views", "/openapi.json"]) {
            for (const method of ["GET", "POST"]) {
                const res = await call(`${server.api}${path}`, { method, body: method === "GET" ? undefined : {} });
                assert.equal(res.status, 404, `${method} ${path}: ${res.status}`);
            }
        }
    } finally {
        await server.close();
    }
});

/**
 * Calls every operation of the document on a REST server with OAuth, as the person "ana", with its
 * example: the source the server's first one, a named view "open". `visit` gets each answer, the
 * operation and a way to call the same path with another method.
 * @param {Record<string, any>} options  the server's: sources, policy, auth (merged into the OAuth sign-in)
 * @param {(at: { key: string, op: any, res: Awaited<ReturnType<typeof call>>, other: (method: string, body?: unknown) => ReturnType<typeof call> }) => void | Promise<void>} visit
 */
async function eachOperation(options, visit) {
    const local = await localIssuer();
    const auth = { mode: "oauth", issuer: local.url, resource: "https://pk.example.com/mcp", allowInsecureIssuer: true, requiredScopes: ["pivotkit"], ...options.auth };
    const [id] = Object.keys(options.sources);
    let server;
    try {
        server = await restServer({ ...options, auth, http: { publicUrl: "https://pk.example.com/" }, baseDir: workspace() });
        await untilReady(server, 100);
        const token = await local.token({ aud: "https://pk.example.com/api/v1", sub: "ana" });
        for (const [path, methods] of Object.entries(openApiDocument().paths)) {
            const url = `${server.url}${path.replace("{id}", id).replace("{name}", "open")}`;
            for (const [method, op] of Object.entries(methods)) {
                const example = op.requestBody?.content["application/json"].example;
                const body = example && Object.hasOwn(example, "source") ? { ...example, source: id } : example;
                const res = await call(url, { method: method.toUpperCase(), body, token });
                await visit({ key: `${method} ${path}`, op, res, other: (m, b) => call(url, { method: m, body: b, token }) });
            }
        }
    } finally {
        await server?.close();
        await local.close();
    }
}

// #1106: the rows route answered 502 SOURCE_UNAVAILABLE when its source failed, and the document named no 502.
// The check is driven by a source whose load fails. The other 502s (UPLOAD_FAILED of render and draft, a
// print template the server cannot read) come from routes that read a source too, so they are in this set.
test("a route lists 502 exactly when it answers 502 for a source that fails; a named view of it is read without its data", async () => {
    const sources = {
        broken: {
            load: async () => {
                throw new TypeError("database down");
            },
            link: "https://reports.example.com/",
            // the param of the exchange route's example, so that route gets past its input check
            params: { region: { type: "string" } },
            views: { open: { rows: ["Region"] } }
        }
    };
    const doc = openApiDocument();
    const answered = [];
    const listed = [];
    /** @type {Record<string, number>} */
    const statuses = {};
    // a person whose profile reads the rows of the source, so the rows route reaches its load too
    await eachOperation({ sources, policy: { results: true, profiles: { staff: { records: ["broken"] } } }, output: { dir: "out" }, auth: { defaultProfile: "staff" } }, ({ key, op, res }) => {
        statuses[key] = res.status;
        if (res.status === 502) {
            assert.equal(res.data.code, "SOURCE_UNAVAILABLE", key);
            answered.push(key);
        }
        if (Object.hasOwn(op.responses, "502")) {
            listed.push(key);
        }
    });
    assert.ok(answered.includes("post /api/v1/sources/records"), JSON.stringify(statuses));
    // the exchange route issues its token without reading the source
    assert.equal(statuses["post /api/v1/sources/records/token"], 200, JSON.stringify(statuses));
    assert.deepEqual(listed, answered, JSON.stringify(statuses));
    // the named view route reads no data, so it lists none of reading's problems
    assert.equal(statuses["get /api/v1/sources/{id}/views/{name}"], 200, JSON.stringify(statuses));
    assert.deepEqual(
        [422, 502, 504].filter((s) => Object.hasOwn(doc.paths["/api/v1/sources/{id}/views/{name}"].get.responses, String(s))),
        []
    );
});

// #1119: the document listed 409 on every POST route and no 405 or 500. A server without an output
// directory and a source without a link, bound to the person who asks, answers 409 on each route that
// can: render NO_OUTPUT, link NO_LINK, draft NOT_SCHEDULABLE. The other method (GET for a POST route,
// POST for a GET route) answers 405 with Allow naming the path's methods.
test("a route lists 409 exactly when it answers 409, and 405 for the other method on every route", async () => {
    const sales = { load: async () => [{ Region: "North", Sales: 10 }], params: { team: { type: "string", claim: "sub", pattern: "^[a-z]{1,20}$" } }, views: { open: { rows: ["Region"] } } };
    const doc = openApiDocument();
    const answered = [];
    const listed = [];
    /** @type {Record<string, number>} */
    const statuses = {};
    await eachOperation({ sources: { sales }, policy: { results: true } }, async ({ key, op, res, other }) => {
        statuses[key] = res.status;
        if (res.status === 409) {
            answered.push(key);
        }
        if (Object.hasOwn(op.responses, "409")) {
            listed.push(key);
        }
        const path = key.slice(key.indexOf(" ") + 1);
        const method = key.startsWith("get ") ? "POST" : "GET";
        const wrong = await other(method, method === "POST" ? {} : undefined);
        assert.equal(wrong.status, 405, `${method} ${path}`);
        assert.equal(wrong.data.code, "METHOD_NOT_ALLOWED", `${method} ${path}`);
        assert.equal(wrong.headers.get("allow"), Object.keys(doc.paths[path]).map((m) => m.toUpperCase()).join(", "), `${method} ${path}`);
        assert.ok(Object.hasOwn(op.responses, "405"), key);
    });
    assert.deepEqual(answered, ["post /api/v1/views/render", "post /api/v1/views/link", "post /api/v1/schedules/draft"], JSON.stringify(statuses));
    assert.deepEqual(listed, answered, JSON.stringify(statuses));
});

// A 500 is an unexpected failure, which no request can drive from outside: listed on every route, not proven here.
test("every route lists 500", () => {
    for (const [path, methods] of Object.entries(openApiDocument().paths)) {
        for (const [method, op] of Object.entries(methods)) {
            assert.ok(Object.hasOwn(op.responses, "500"), `${method} ${path}`);
        }
    }
});

test("/openapi.json: for signed-in callers by default, for anyone with public, not at all with off; it names the server's address", async () => {
    const dir = workspace();
    const base = { sources: { sales: { file: "data/sales.csv" } }, auth: { mode: "token" }, http: { publicUrl: "https://pk.example.com/" }, baseDir: dir };
    const env = { env: { PIVOTKIT_TOKEN: TOKEN } };
    const auth = await restServer(base, env);
    try {
        assert.equal((await call(`${auth.url}/openapi.json`)).status, 401);
        const doc = await call(`${auth.url}/openapi.json`, { token: TOKEN });
        assert.equal(doc.status, 200);
        assert.equal(doc.data.servers[0].url, "https://pk.example.com");
        assert.equal(doc.data.components.securitySchemes.bearer.scheme, "bearer");
    } finally {
        await auth.close();
    }
    const open = await restServer({ ...base, rest: { openapi: "public" } }, env);
    try {
        assert.equal((await call(`${open.url}/openapi.json`)).status, 200);
    } finally {
        await open.close();
    }
    const off = await restServer({ ...base, rest: { openapi: "off" } }, env);
    try {
        assert.equal((await call(`${off.url}/openapi.json`, { token: TOKEN })).status, 404);
    } finally {
        await off.close();
    }
});

test("a 404 names the OpenAPI document's full address: under http.publicUrl, else at the server's root, never under /api/v1", async () => {
    const dir = workspace();
    const base = { sources: { sales: { file: "data/sales.csv" } }, auth: { mode: "token" }, baseDir: dir };
    const env = { env: { PIVOTKIT_TOKEN: TOKEN } };
    // the misplaced document, an unknown route under /api/v1 and a path nobody serves: one answer
    const detailOf = async (extra) => {
        // without pivotkit-mcp's handler (enable: rest), so a path nobody serves reaches serve.js's own 404
        const server = await restServer({ ...base, ...extra }, env);
        try {
            const details = new Set();
            for (const url of [`${server.url}/api/v1/openapi.json`, `${server.api}/nothing`, `${server.url}/nothing`]) {
                const res = await call(url, { token: TOKEN });
                assert.equal(res.status, 404);
                details.add(res.data.detail);
            }
            assert.equal(details.size, 1, [...details].join("\n"));
            return [...details][0];
        } finally {
            await server.close();
        }
    };
    assert.equal(await detailOf({ http: { publicUrl: "https://pk.example.com/" } }), "no such route; the REST service is at https://pk.example.com/api/v1, its OpenAPI document at https://pk.example.com/openapi.json (not under /api/v1)");
    assert.equal(await detailOf({ rest: { openapi: "public" } }), "no such route; the REST service is at /api/v1, its OpenAPI document at /openapi.json, at the server's root (not under /api/v1)");
    // a document that is not served is not named
    assert.equal(await detailOf({ rest: { openapi: "off" } }), "no such route; the REST service is at /api/v1");
    // a public URL with a path does not start (#629): the server serves at the root of its host
    await assert.rejects(detailOf({ http: { publicUrl: "https://pk.example.com/reports/" } }), /http\.publicUrl \(or --public-url\): the address has a path/);
});

// #630: with pivotkit-mcp's handler beside REST, a path nobody serves reached the MCP handler, which
// answered a plain "not found"; it names the REST service and the OpenAPI document as serve.js's own 404
test("with MCP beside REST, a path nobody serves names the REST and OpenAPI addresses too", async () => {
    const dir = workspace();
    const options = { sources: { sales: { file: "data/sales.csv" } }, auth: { mode: "token" }, http: { publicUrl: "https://pk.example.com/" }, baseDir: dir };
    const server = await restServer(options, { env: { PIVOTKIT_TOKEN: TOKEN }, enable: ["rest", "mcp"] });
    try {
        const want = "no such route; the REST service is at https://pk.example.com/api/v1, its OpenAPI document at https://pk.example.com/openapi.json (not under /api/v1)";
        for (const path of ["/nothing", "/.well-known/nothing", "/api/v1/openapi.json"]) {
            const res = await call(`${server.url}${path}`, { token: TOKEN });
            assert.equal(res.status, 404, path);
            assert.equal(res.data.code, "NOT_FOUND", path);
            assert.equal(res.data.detail, want, path);
            assert.match(res.headers.get("x-request-id") ?? "", /^[A-Za-z0-9_-]+$/, path);
        }
        // the MCP endpoint itself is still MCP's
        assert.notEqual((await call(`${server.url}/mcp`, { method: "POST", token: TOKEN, body: {} })).status, 404);
    } finally {
        await server.close();
    }
    // MCP without REST: the same problem as a server without MCP, with no address to name
    const alone = await restServer(options, { env: { PIVOTKIT_TOKEN: TOKEN }, enable: ["mcp"] });
    try {
        const res = await call(`${alone.url}/nothing`, { token: TOKEN });
        assert.deepEqual([res.status, res.data.code, res.data.detail], [404, "NOT_FOUND", "no such route"]);
    } finally {
        await alone.close();
    }
});

test("without OAuth the REST resource's metadata is not found, for every method", async () => {
    const server = await restServer({ sources: { sales: { file: "data/sales.csv" } }, baseDir: workspace() }, { env: { PIVOTKIT_TOKEN: TOKEN } });
    try {
        for (const method of ["GET", "HEAD", "POST", "PUT", "DELETE"]) {
            const res = await fetch(`${server.url}/.well-known/oauth-protected-resource/api/v1`, { method });
            assert.equal(res.status, 404, method);
            assert.equal(res.headers.get("allow"), null, method);
        }
    } finally {
        await server.close();
    }
});

test("save is an input of POST /views/render, not of the file route", () => {
    const doc = openApiDocument();
    const schemaOf = (path) => {
        const ref = doc.paths[`/api/v1${path}`].post.requestBody.content["application/json"].schema.$ref.split("/").at(-1);
        return doc.components.schemas[ref];
    };
    assert.equal(schemaOf("/views/render").properties.save?.type, "boolean");
    assert.equal(schemaOf("/views/render/file").properties.save, undefined);
});

test("/openapi.json and the REST resource's metadata answer GET and HEAD, and other methods with 405 and Allow: GET, HEAD", async () => {
    const dir = workspace();
    // an issuer nothing listens on: the metadata's method is checked before the issuer is asked
    const server = await restServer({ sources: { sales: { file: "data/sales.csv" } }, auth: { mode: "oauth", issuer: "http://127.0.0.1:9/issuer", resource: "http://127.0.0.1:3333/api/v1", allowInsecureIssuer: true }, rest: { openapi: "public" }, baseDir: dir });
    try {
        for (const path of ["/openapi.json", "/.well-known/oauth-protected-resource/api/v1"]) {
            for (const method of ["POST", "PUT", "DELETE"]) {
                const res = await fetch(`${server.url}${path}`, { method });
                assert.equal(res.status, 405, `${method} ${path}`);
                assert.equal(res.headers.get("allow"), "GET, HEAD", `${method} ${path}`);
            }
            // HEAD as GET, without a body (the metadata is 503 here: its issuer never answers)
            const [get, head] = await Promise.all([fetch(`${server.url}${path}`), fetch(`${server.url}${path}`, { method: "HEAD" })]);
            assert.notEqual(head.status, 405, `HEAD ${path}`);
            assert.equal(head.status, get.status, `HEAD ${path}`);
            assert.equal(await head.text(), "");
        }
    } finally {
        await server.close();
    }
});

test("GET /sources/{id}/views/{name}: describe_source's scopes, the view's name as a path parameter, its own output (#694)", () => {
    const doc = openApiDocument({ auth: { mode: "oauth", issuer: "https://id.example.com", toolScopes: { describe_source: ["pivotkit:describe"] } }, requiredScopes: ["pivotkit"] });
    const op = doc.paths["/api/v1/sources/{id}/views/{name}"].get;
    assert.deepEqual(op["x-pivotkit-scopes"], ["pivotkit:describe"]);
    assert.deepEqual(op.parameters.map((p) => [p.name, p.in]), [["id", "path"], ["name", "path"]]);
    assert.equal(op.requestBody, undefined);
    assert.equal(op.responses[200].content["application/json"].schema.$ref, "#/components/schemas/GetSourceViewOutput");
    assert.deepEqual(doc.components.schemas.GetSourceViewOutput.required, ["name", "title", "view"]);
});
