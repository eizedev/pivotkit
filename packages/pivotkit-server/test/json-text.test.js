// What a message says of JSON that cannot be parsed: the place, nothing of the text (src/json-text.js),
// and each place of the server that reads such a text and passes the message on.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadConfig } from "pivotkit-server";
import { discover, issuerRulesOf } from "../src/issuer.js";
import { parseJson } from "../src/json-text.js";
import { readDocument } from "../src/openapi-source.js";
import { tempDir } from "./helpers.js";

/** A value written without its quotes, so the engine's own message quotes it. */
const BROKEN = '{"openapi": hunter2secret}';
const PLACE = "not valid JSON (unexpected character at line 1 column 13)";

/** The message of what a call throws. */
const messageOf = async (run) => {
    try {
        await run();
    } catch (e) {
        return /** @type {Error} */ (e).message;
    }
    return assert.fail("it did not throw");
};

test("JSON that cannot be parsed: the message names the place and quotes nothing of the text", async () => {
    // or the test would prove nothing
    assert.match(await messageOf(() => JSON.parse(BROKEN)), /hunter2/);
    const said = (text) => messageOf(() => parseJson(text, (problem) => new Error(problem)));
    assert.equal(await said(BROKEN), PLACE);
    assert.equal(await said(`\uFEFF${BROKEN}`), PLACE, "a byte order mark is no character of the text");
    assert.equal(await said("hunter2secret"), "not valid JSON (unexpected character at line 1 column 1)");
    for (const text of ['{"key": "hunter2secret" "b": 1}', '{"key": "hunter2secret', '{"key": "hunter2\nsecret"}', '{"key": "hunter2secret",}', '["hunter2secret", \\"]', '{"key": "hunter2secret"} x']) {
        const message = await said(text);
        assert.match(message, /^not valid JSON \(.*(?:line|position) \d+/, text);
        assert.doesNotMatch(message, /hunter|secret/, text);
    }
    assert.deepEqual(parseJson('\uFEFF{"a": 1}', () => assert.fail()), { a: 1 });
});

test("a configuration, an OpenAPI document and an issuer's metadata that are no JSON are not quoted", async () => {
    const file = join(tempDir("json-text"), "config.json");
    writeFileSync(file, BROKEN);
    assert.equal(await messageOf(() => loadConfig(file)), `${file}: ${PLACE}`);
    assert.equal(await messageOf(() => readDocument(BROKEN)), `the document is ${PLACE}`);

    const server = createServer((_req, res) => res.end(BROKEN));
    await new Promise((done) => server.listen(0, "127.0.0.1", () => done(undefined)));
    try {
        const issuer = `http://127.0.0.1:${/** @type {import("node:net").AddressInfo} */ (server.address()).port}`;
        const message = await messageOf(() => discover(issuer, issuerRulesOf({ auth: { issuer, allowInsecureIssuer: true } })));
        assert.ok(message.includes(`the answer from ${issuer}/.well-known/openid-configuration is ${PLACE}`), message);
        assert.doesNotMatch(message, /hunter/);
    } finally {
        server.close();
    }
});
