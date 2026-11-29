// Titles for groups of the groups claim (rest.browser.groupTitles): create_link takes a group link's
// group by its title, resolved within the maker's own groups only. An unknown title, someone else's
// group or title, and a server without titles get the same refusal, on REST and MCP; a title that
// names more than one of the maker's groups is refused; the link's digest stays built from the group.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { checkConfig, validateOptions } from "pivotkit-server";
import { GROUP_MAX } from "pivotkit-report/operations";
import { ACCESS_PARAM, NOT_OWN_GROUP } from "../src/link-access.js";
import { GROUP_TITLES_MAX } from "../src/options/browser.js";
import { call, factsOf, restServer, untilReady, workspace } from "./helpers.js";
import { localIssuer } from "./auth/local-issuer.js";

const CSV = ["Region,Sales", "North,10", "South,20"].join("\n") + "\n";

/** The groups of the test, as an Entra ID groups claim carries them: object IDs. */
const SALES = "6f1c2d3e-0000-4000-8000-000000000001";
const FINANCE = "6f1c2d3e-0000-4000-8000-000000000002";
const OTHERS = "6f1c2d3e-0000-4000-8000-000000000003";

const MCP_RESOURCE = "https://pk.example.com/mcp";
const REST_AUDIENCE = "https://pk.example.com/api/v1";

/** A key for rest.browser.key, the same for every server of a test, so a link outlives a restart. */
const BROWSER_KEY = "a-browser-key-of-the-group-titles-test-0123456789";

/**
 * A server with one live source, the group level, and `groupTitles` (none: the feature is off), on REST and MCP.
 * @param {{ url: string }} issuer
 * @param {Array<{ group: string, title: string }> | undefined} groupTitles
 */
function serverOf(issuer, groupTitles) {
    return restServer(
        {
            sources: { sales: { file: "data/sales.csv", link: "https://intranet.example.com/report", policy: { default: "show" } } },
            policy: { profiles: { staff: { records: ["sales"], default: "show" } } },
            auth: { mode: "oauth", issuer: issuer.url, resource: MCP_RESOURCE, allowInsecureIssuer: true, requiredScopes: ["pivotkit"], defaultProfile: "staff" },
            rest: { browser: { levels: ["group", "me"], key: { env: "BROWSER_KEY" }, ...(groupTitles ? { groupTitles } : {}) } },
            http: { publicUrl: "https://pk.example.com/" },
            baseDir: workspace({ "sales.csv": CSV })
        },
        { env: { BROWSER_KEY }, enable: ["rest", "mcp"] }
    );
}

/** The titles most tests use: Sales and Finance, which ana is in, and Board, which she is not. */
const TITLES = Object.freeze([
    { group: SALES, title: "Sales" },
    { group: FINANCE, title: "Finance" },
    { group: OTHERS, title: "Board" }
]);

/**
 * The issuer and helpers: a person's REST token, a group link they make, and the exchange of a link's pk-access.
 * @param {{ url: string, token: Function }} issuer
 */
function people(issuer) {
    const as = (sub, groups, aud = REST_AUDIENCE) => issuer.token({ claims: { client_id: "host-app", groups }, aud, sub });
    /** A link of level group naming `group`, made by `sub` in `groups`; its answer and pk-access value. */
    const linkOf = async (server, group, { sub = "ana", groups = [SALES, FINANCE] } = {}) => {
        const response = await fetch(`${server.api}/views/link`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${await as(sub, groups)}` }, body: JSON.stringify({ source: "sales", view: { rows: ["Region"] }, access: { level: "group", group } }) });
        const text = await response.text();
        const data = JSON.parse(text);
        return { status: response.status, text, data, value: data.url ? new URL(data.url.split("#")[0]).searchParams.get(ACCESS_PARAM) : null };
    };
    const opens = async (server, value, groups) => (await call(`${server.api}/sources/records/token`, { token: await as("bob", groups), body: { source: "sales", access: value } })).status;
    return { as, linkOf, opens };
}

/** An answer's text with its request id taken out: what must be the same for two refusals. */
const withoutRequestId = (text) => text.replace(/"requestId":"[^"]*"/g, '"requestId":"-"').replace(/[Rr]equest id:? [A-Za-z0-9_-]+/g, "request id -");

test("group titles: create_link takes a group by its title, the answer names it by the title, and the link opens for its members", async () => {
    const issuer = await localIssuer();
    const server = await serverOf(issuer, TITLES);
    const { linkOf, opens } = people(issuer);
    try {
        await untilReady(server, 100);
        const made = await linkOf(server, "Sales");
        assert.equal(made.status, 200, made.text);
        assert.deepEqual(made.data.access, { level: "group", title: "Sales" }, "the title, not the group's ID");
        // the link names neither the title nor the group
        const body = Buffer.from(String(made.value).split(".")[0], "base64url").toString();
        assert.doesNotMatch(body, /Sales|6f1c2d3e/);
        assert.equal(await opens(server, made.value, [SALES]), 200, "a member of the group opens it");
        assert.equal(await opens(server, made.value, [FINANCE]), 403, "a member of another group does not");
        // the group's ID works as before; a group without a title is shown by its ID
        const byId = await linkOf(server, FINANCE);
        assert.equal(byId.status, 200, byId.text);
        assert.deepEqual(byId.data.access, { level: "group", title: "Finance" });
        const untitled = await linkOf(server, "plain-group", { groups: ["plain-group"] });
        assert.deepEqual(untitled.data.access, { level: "group", group: "plain-group" });
        // titles match exactly, case and all
        assert.equal((await linkOf(server, "sales")).status, 403);
    } finally {
        await server.close();
        await issuer.close();
    }
});

test("group titles: an unknown title, someone else's title or group, and a server without titles get the same refusal, on REST and MCP", async () => {
    const issuer = await localIssuer();
    const on = await serverOf(issuer, TITLES);
    const off = await serverOf(issuer, undefined);
    const { as, linkOf } = people(issuer);
    const clients = [];
    /** The MCP answer of create_link naming `group`, as text. */
    const mcpOf = async (server, group) => {
        const client = new Client({ name: "group-titles", version: "1.0.0" });
        clients.push(client);
        await client.connect(new StreamableHTTPClientTransport(new URL(`${server.url}/mcp`), { requestInit: { headers: { authorization: `Bearer ${await as("ana", [SALES, FINANCE], MCP_RESOURCE)}` } } }));
        const result = await client.callTool({ name: "create_link", arguments: { source: "sales", view: { rows: ["Region"] }, access: { level: "group", group } } });
        return { isError: result.isError, text: JSON.stringify(result.content) };
    };
    try {
        await untilReady(on, 100);
        await untilReady(off, 100);
        const refusals = [
            await linkOf(on, "Nobody's title"), // a title nobody gave
            await linkOf(on, "Board"), // the title of a group ana is not in
            await linkOf(on, OTHERS), // that group's ID
            await linkOf(off, "Sales"), // a title on a server without titles
            await linkOf(on, "Sales", { groups: null }) // a sign-in that carries no groups
        ];
        for (const r of refusals) {
            assert.equal(r.status, 403, r.text);
            assert.equal(r.data.detail, NOT_OWN_GROUP);
        }
        const texts = new Set(refusals.map((r) => withoutRequestId(r.text)));
        assert.equal(texts.size, 1, `the refusals differ: ${[...texts].join("\n")}`);
        assert.ok(!refusals[0].text.includes("Nobody"), "the refusal does not repeat what was asked for");

        const mcp = [await mcpOf(on, "Nobody's title"), await mcpOf(on, "Board"), await mcpOf(on, OTHERS), await mcpOf(off, "Sales")];
        for (const r of mcp) {
            assert.equal(r.isError, true, r.text);
            assert.ok(r.text.includes(NOT_OWN_GROUP), r.text);
        }
        const mcpTexts = new Set(mcp.map((r) => withoutRequestId(r.text)));
        assert.equal(mcpTexts.size, 1, `the MCP refusals differ: ${[...mcpTexts].join("\n")}`);
        // and the title works over MCP, named by its title
        const made = await mcpOf(on, "Sales");
        assert.equal(made.isError, undefined, made.text);
        assert.match(made.text, /members of the group \\"Sales\\"/);
        assert.doesNotMatch(made.text, new RegExp(SALES));
    } finally {
        await Promise.all(clients.map((c) => c.close().catch(() => undefined)));
        await on.close();
        await off.close();
        await issuer.close();
    }
});

test("group titles: a group as long as a sign-in may carry gets a title and a link by its ID, on REST and MCP (one limit for a group's length)", async () => {
    const issuer = await localIssuer();
    // the longest group the groups claim may carry, configured with a title
    const long = `g${"x".repeat(GROUP_MAX - 1)}`;
    const server = await serverOf(issuer, [{ group: long, title: "Long" }]);
    const { as, linkOf, opens } = people(issuer);
    const client = new Client({ name: "group-titles", version: "1.0.0" });
    try {
        await untilReady(server, 100);
        const made = await linkOf(server, long, { groups: [long] });
        assert.equal(made.status, 200, made.text);
        assert.deepEqual(made.data.access, { level: "group", title: "Long" });
        assert.equal(await opens(server, made.value, [long]), 200);
        await client.connect(new StreamableHTTPClientTransport(new URL(`${server.url}/mcp`), { requestInit: { headers: { authorization: `Bearer ${await as("ana", [long], MCP_RESOURCE)}` } } }));
        const result = await client.callTool({ name: "create_link", arguments: { source: "sales", view: { rows: ["Region"] }, access: { level: "group", group: long } } });
        assert.equal(result.isError, undefined, JSON.stringify(result.content));
        // one character more is refused by the input check, not as someone else's group
        const longer = await linkOf(server, `${long}x`, { groups: [long] });
        assert.equal(longer.status, 400, longer.text);
    } finally {
        await client.close().catch(() => undefined);
        await server.close();
        await issuer.close();
    }
});

test("group titles: a title that names more than one of the maker's groups is refused; one shared with someone else's group is not; a group comes before a title", async () => {
    const issuer = await localIssuer();
    // Team is the title of SALES and of OTHERS; FINANCE's title is SALES's ID
    const server = await serverOf(issuer, [
        { group: SALES, title: "Team" },
        { group: OTHERS, title: "Team" },
        { group: FINANCE, title: SALES }
    ]);
    const { linkOf, opens } = people(issuer);
    try {
        await untilReady(server, 100);
        const both = await linkOf(server, "Team", { groups: [SALES, OTHERS] });
        assert.equal(both.status, 403, both.text);
        assert.match(both.data.detail, /more than one of your groups/);
        assert.notEqual(both.data.detail, NOT_OWN_GROUP);
        // ana is in SALES only: Team is hers, whoever else has a group of that title
        const one = await linkOf(server, "Team", { groups: [SALES] });
        assert.equal(one.status, 200, one.text);
        assert.equal(await opens(server, one.value, [SALES]), 200);
        assert.equal(await opens(server, one.value, [OTHERS]), 403, "the link is SALES's, not the other Team's");
        // a group comes first: FINANCE's title SALES does not hide the group SALES
        const id = await linkOf(server, SALES, { groups: [SALES, FINANCE] });
        assert.equal(id.status, 200, id.text);
        assert.equal(await opens(server, id.value, [SALES]), 200);
        assert.equal(await opens(server, id.value, [FINANCE]), 403);
        // without SALES among her groups, the text is FINANCE's title
        const titled = await linkOf(server, SALES, { groups: [FINANCE] });
        assert.deepEqual(titled.data.access, { level: "group", title: SALES });
        assert.equal(await opens(server, titled.value, [FINANCE]), 200);
    } finally {
        await server.close();
        await issuer.close();
    }
});

test("group titles: a link made by a title keeps opening for the group after the title changes or goes", async () => {
    const issuer = await localIssuer();
    const { linkOf, opens } = people(issuer);
    try {
        const first = await serverOf(issuer, TITLES);
        let value;
        try {
            await untilReady(first, 100);
            value = (await linkOf(first, "Sales")).value;
            assert.ok(value);
        } finally {
            await first.close();
        }
        for (const titles of [[{ group: SALES, title: "Sales and service" }], undefined]) {
            const next = await serverOf(issuer, titles);
            try {
                await untilReady(next, 100);
                assert.equal(await opens(next, value, [SALES]), 200, "the digest is the group's, not its title's");
                assert.equal(await opens(next, value, [FINANCE]), 403);
            } finally {
                await next.close();
            }
        }
    } finally {
        await issuer.close();
    }
});

test("rest.browser.groupTitles is checked: a group once, a title on one line of at most 80 characters", () => {
    const base = { sources: { s: { file: "x.csv" } } };
    const of = (groupTitles) => () => validateOptions({ ...base, rest: { browser: { levels: ["group"], groupTitles } } });
    assert.doesNotThrow(of(TITLES));
    for (const title of ["", "   ", " Sales", "Sales ", "x".repeat(81), "Sales\nTeam", "Sales\u0007", "Sales\u202eTeam", "Sales\u2066", "Sales\u2028Team", "Sales\u200b", "\ufeffSales", "Sa\u2060les"]) {
        assert.throws(of([{ group: SALES, title }]), /rest\.browser\.groupTitles\[0\]\.title: a name of 1 to 80 characters on one line/, JSON.stringify(title));
    }
    assert.doesNotThrow(of([{ group: SALES, title: "x".repeat(80) }]));
    assert.throws(of([{ group: "", title: "Sales" }]), /groupTitles\[0\]\.group/);
    assert.throws(of([{ group: "g".repeat(257), title: "Sales" }]), /groupTitles\[0\]\.group/);
    assert.throws(of([{ group: SALES, title: "Sales" }, { group: SALES, title: "Other" }]), /groupTitles\[1\]\.group: the group has a title already/);
    assert.throws(of([{ group: SALES }]), /groupTitles\[0\]\.title/);
    assert.throws(of([{ group: SALES, title: "Sales", name: "x" }]), /name/);
    assert.throws(of(Array.from({ length: GROUP_TITLES_MAX + 1 }, (_, i) => ({ group: `g${i}`, title: `G ${i}` }))), /at most 1000 groups/);
});

test("check-config names the group titles and warns where no link can use them or a title names several groups", async () => {
    const base = { sources: { s: { file: "x.csv" } }, policy: { profiles: { staff: { records: ["s"] } } }, rest: { browser: { key: { env: "K" } } } };
    const textOf = async (options) => factsOf((await checkConfig({ ...base, ...options }, { http: true, rest: true, env: { K: BROWSER_KEY }, name: "pivotkit-server" })).text);
    const oauth = { mode: "oauth", issuer: "https://login.example.com", resource: MCP_RESOURCE };
    const named = await textOf({ auth: oauth, rest: { browser: { ...base.rest.browser, levels: ["group"], groupTitles: [...TITLES, { group: "g4", title: "Sales" }] } } });
    assert.match(named, /group titles: 4 groups \(rest\.browser\.groupTitles\); create_link takes a title for the maker's own group/);
    assert.match(named, /gives 2 groups the title "Sales"/);
    assert.ok(!named.includes(SALES), "check-config does not list the groups");
    const unused = await textOf({ auth: { mode: "token", tokens: [{ name: "ops", env: "K" }] }, rest: { browser: { ...base.rest.browser, groupTitles: TITLES } } });
    assert.match(unused, /rest\.browser\.levels does not offer group/);
    assert.match(unused, /only a sign-in with auth\.mode "oauth" carries groups/);
    assert.doesNotMatch(await textOf({ auth: oauth, rest: { browser: { ...base.rest.browser, levels: ["group"] } } }), /group titles/, "nothing without titles");
});
