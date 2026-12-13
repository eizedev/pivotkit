/*
 * The REST routes, one per operation of pivotkit-report's table (its `http` method and path under
 * /api/v1), plus GET /sources/{id} (describe_source by address), GET /sources/{id}/views/{name} (a
 * named view itself, views.js viewOf) and POST /views/render/file (the rendered file itself). What the table's words say to a model ("call it first") is replaced by a
 * neutral summary here; the examples are synthetic (a made-up "sales" source) and a test checks each
 * against the input and output schemas.
 */

import { OPERATIONS } from "pivotkit-report/operations";

/** The rows route's path (records.js). */
export const RECORDS_PATH = "/sources/records";

/** The exchange route's path: a person's token for a browser token (browser.js). */
export const BROWSER_TOKEN_PATH = "/sources/records/token";

const VIEW = { rows: ["Region"], values: [{ field: "Sales", agg: "sum" }] };
const FINDING = { severity: "error", code: "unknownField", path: "rows[0]", message: 'unknown field "Regoin"', suggestion: "Region" };

/** The operations that can answer 409: they save a file, make a link or draft a schedule. The file route saves none. */
const CONFLICTING = new Set(["render_view", "create_link", "draft_schedule"]);

/** Per operation: a neutral summary and one example of input and output. */
const WORDS = {
    list_sources: {
        summary: "List the data sources",
        description: "The data sources this caller may use: id, title, whether a link or a schedule works for them, and the params a link may carry (linkParams).",
        example: { input: {}, output: { sources: [{ id: "sales", title: "Sales", kind: "source", link: true, schedulable: true }] } }
    },
    describe_source: {
        summary: "Describe a data source",
        description: "A source's fields: name, type, level, counts, the aggregators and filter types each works with, and example views. Values (items, smallest and largest) only for fields the policy shows.",
        example: {
            input: { source: "sales" },
            output: {
                rows: 2000,
                fields: [
                    { name: "Region", type: "string", level: "show", distinct: 4, blanks: 0, items: ["North", "South", "East", "West"], aggregators: ["count", "countDistinct"], filters: ["in", "text"], text: "Region: string, show, 4 distinct, 0 blank" },
                    { name: "Sales", type: "number", level: "summary", distinct: 1850, blanks: 0, aggregators: ["sum", "avg", "min", "max"], filters: ["compare", "between"], text: "Sales: number, summary, 1850 distinct, 0 blank" }
                ],
                hiddenFields: 1,
                text: "2000 rows, 2 fields (1 more hidden by the operator)",
                examples: [{ title: "Sum of Sales by Region", view: { version: 2, ...VIEW } }],
                notes: []
            }
        }
    },
    suggest_view: {
        summary: "Suggest a draft view",
        description: "A draft view made from a source's fields by fixed rules (rows a text field with few values, columns a date by its span (by quarter where the date is not shown), values the first number that is no identifier, summed), with what each part took and why (picks). A layout replaces the parts it gives. Check the draft before you render it.",
        example: {
            input: { source: "sales", layout: { values: [{ field: "Sales", agg: "average" }] } },
            output: {
                ok: true,
                findings: [],
                view: { format: "pivotkit-view", formatVersion: 2, name: "Draft: Average of Sales by Region", view: { version: 2, ...VIEW } },
                name: "Draft: Average of Sales by Region",
                picks: [{ part: "rows", code: "fewValues", field: "Region", others: ["Product"], text: "Region: the first text field with few values" }],
                uses: ["Region", "Sales"]
            }
        }
    },
    get_view_guide: {
        summary: "How to write a view",
        description: "The format of a view in short: its keys, the aggregators, filter types and date groupings, and example views.",
        example: { input: {}, output: { text: "A view is JSON: rows, cols, values, filters, ...", catalog: {}, examples: [{ title: "Sum of Sales by Region", view: { version: 2, ...VIEW } }] } }
    },
    validate_view: {
        summary: "Validate a view",
        description: "Checks a view against a source: errors and warnings with where they are and, for a misspelt name, the name meant (suggestion).",
        example: { input: { source: "sales", view: { ...VIEW, rows: ["Regoin"] } }, output: { valid: false, findings: [FINDING], uses: ["Sales"] } }
    },
    describe_view: {
        summary: "Describe a view",
        description: "What a view shows and filters, in plain parts, with the same findings as validate.",
        example: { input: { source: "sales", view: VIEW }, output: { valid: true, name: "", description: { text: "Sum of Sales by Region", valid: true, rows: { fields: ["Region"], text: "Region" } }, findings: [], uses: ["Region", "Sales"] } }
    },
    render_view: {
        summary: "Render a view into the output directory",
        description: "Runs a view (or a layout: a view by field names) over a source and saves the report (xlsx by default; html, csv, json, svg) in the server's output directory. A view with errors answers 200 with ok: false and its findings. csv and json come back inline only where the operator allows it (rest.inline); with save: false they come back inline only and nothing is saved, or the call fails saying why.",
        example: { input: { source: "sales", view: VIEW, format: "xlsx" }, output: { ok: true, findings: [], uses: ["Region", "Sales"], format: "xlsx", mediaType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", withheld: ["rows", "columns", "bytes", "content"], output: { name: "sum-of-sales-by-region.pivotkit-out.xlsx", filename: "sum-of-sales-by-region.xlsx", format: "xlsx", mediaType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }, message: "The report is saved as sum-of-sales-by-region.pivotkit-out.xlsx in the output directory.", requestId: "Ab3_xY9-k2Q" } }
    },
    create_link: {
        summary: "Create a link to a view",
        description: "A link that opens the view in the source's report page, where a person sees the data with their own rights. Only for sources with link: true; a view with errors gets no link. Where GET /sources names linkParams for the source, params takes only those names, and their values go into the page's query string.",
        example: { input: { source: "sales", view: VIEW, name: "Sales by region" }, output: { ok: true, url: "https://reports.example.com/sales#pk=...", findings: [], uses: ["Region", "Sales"] } }
    },
    draft_schedule: {
        summary: "Draft a schedule",
        description: "Writes a draft for a report that runs on a schedule. It runs nothing and sends nothing: a person approves the draft in the host. Recipients are names the host knows, never addresses.",
        example: {
            input: { source: "sales", view: VIEW, name: "Weekly sales", formats: ["xlsx"], every: { unit: "week", at: "07:00", weekday: "mon", timeZone: "Europe/Berlin" }, recipients: ["Sales team"] },
            output: { ok: true, findings: [], uses: ["Region", "Sales"], draft: { format: "pivotkit-report-draft", status: "draft", name: "Weekly sales" }, output: { name: "weekly-sales.pivotkit-out.report.json", filename: "weekly-sales.report.json", format: "json", mediaType: "application/json" }, message: 'The draft "Weekly sales" is ready for approval, saved as weekly-sales.pivotkit-out.report.json in the output directory. Nothing runs until a person approves it in the host.', requestId: "Ab3_xY9-k2Q" }
        }
    }
};

/**
 * @typedef {object} RestRoute
 * @property {string} id  the OpenAPI operationId
 * @property {string} operation  the operation of pivotkit-report's table
 * @property {"GET" | "POST"} method
 * @property {string} path  under REST_BASE; "{id}" is a path parameter
 * @property {string} summary
 * @property {string} description
 * @property {"json" | "file" | "records" | "browserToken" | "view"} answer  records: the rows route (records.js); browserToken: the exchange route (browser.js); neither `operation` is one of the table. view: a named view (views.js viewOf), under describe_source's scopes
 * @property {boolean} takesSource  the operation's input has a source: data may be sent with it (inline:)
 * @property {boolean} conflicts  the route can answer 409: no output directory (NO_OUTPUT), no link (NO_LINK), not schedulable (NOT_SCHEDULABLE)
 * @property {{ input: Record<string, unknown>, output: Record<string, unknown> }} example
 */

/** @type {ReadonlyArray<RestRoute>} */
export const REST_ROUTES = Object.freeze([
    ...Object.values(OPERATIONS).map((op) => ({ id: camel(op.name), operation: op.name, method: /** @type {"GET" | "POST"} */ (op.http.method), path: op.http.path, summary: WORDS[op.name]?.summary ?? op.title, description: WORDS[op.name]?.description ?? op.title, answer: /** @type {const} */ ("json"), example: WORDS[op.name]?.example ?? { input: {}, output: {} } })),
    { id: "getSource", operation: "describe_source", method: /** @type {const} */ ("GET"), path: "/sources/{id}", summary: "Describe a data source by its id", description: `${WORDS.describe_source.description} The same as POST /sources/describe.`, answer: /** @type {const} */ ("json"), example: WORDS.describe_source.example },
    {
        id: "getSourceView",
        operation: "describe_source",
        method: /** @type {const} */ ("GET"),
        path: "/sources/{id}/views/{name}",
        summary: "Read a named view of a source",
        description: "A view the operator published for the source, by its name (GET /sources lists them), as a page takes it for its start layout. The same views as GET /sources lists: one that uses a field hidden from you answers as one that is not there. One that holds values of a field whose values you may not see (a filter's items, a sort order) is NOT_ALLOWED. The scopes of describe_source apply.",
        answer: /** @type {const} */ ("view"),
        example: { input: {}, output: { name: "by-region", title: "Sales by region", description: "Sum of Sales by Region", view: VIEW, requestId: "Ab3_xY9-k2Q" } }
    },
    {
        id: "renderViewFile",
        operation: "render_view",
        method: /** @type {const} */ ("POST"),
        path: "/views/render/file",
        summary: "Render a view and download the file",
        description: 'Runs a view over a source and answers with the file itself (Content-Disposition: attachment). Allowed only for callers whose policy profile has results: true, or, over data the caller sends with source "inline:", data: true; a view with errors answers 422 with its findings.',
        answer: /** @type {const} */ ("file"),
        example: { input: { source: "sales", view: VIEW, format: "csv" }, output: {} }
    },
    {
        id: "readRecords",
        operation: "records",
        method: /** @type {const} */ ("POST"),
        path: RECORDS_PATH,
        summary: "Read the rows of a source",
        description: "The rows of one source for a person who signed in (an OAuth token with a subject, or a host application's token for its person), where the caller's profile names the source in records. Only fields at show leave; a field at values or summary is NOT_ALLOWED with notShown, a hidden one answers as an unknown one. A view's filters are not applied. The answer is columnar ({ columns, types, data }) and comes in pieces. Off by default.",
        answer: /** @type {const} */ ("records"),
        example: { input: { source: "sales", fields: ["Region", "Sales"] }, output: { columns: ["Region", "Sales"], types: ["string", "number"], rowCount: 2, dataAsOf: "2026-11-18T08:00:00Z", withheld: ["Customer"], requestId: "Ab3_xY9-k2Q", data: [["North", "South"], [10, 20]] } }
    },
    {
        id: "issueBrowserToken",
        operation: "browser_token",
        method: /** @type {const} */ ("POST"),
        path: BROWSER_TOKEN_PATH,
        summary: "Get a browser token for the rows of a source",
        description: "Exchanges a person's token for a short-lived browser token that reads the rows of this source with these params only (POST /sources/records), and nothing else. For a person who may read the source's rows. Call it from the page's backend or the server's viewer page; the page passes the token to the report through getToken().",
        answer: /** @type {const} */ ("browserToken"),
        example: { input: { source: "sales", params: { region: "North" } }, output: { token: "eyJhbGciOiJkaXIi...", tokenType: "Bearer", expiresIn: 300, expiresAt: "2026-11-28T08:05:00Z", source: "sales" } }
    }
].map((route) => Object.freeze({ ...route, takesSource: (route.answer === "json" || route.answer === "file") && Boolean(/** @type {any} */ (OPERATIONS[route.operation].input)?.properties?.source), conflicts: route.answer === "json" && CONFLICTING.has(route.operation) })));

/** "describe_source" as "describeSource". */
function camel(name) {
    return name.replace(/_([a-z])/g, (_m, c) => c.toUpperCase());
}
