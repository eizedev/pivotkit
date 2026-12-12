/*
 * The input a source-taking operation takes beyond pivotkit-report's table: `params` (values for a
 * source's parameters) and `data` (a table sent in the request, with source "inline:"). An extra input
 * is offered on a surface (MCP, REST and its OpenAPI document) only when the server's configuration
 * uses it, decided once at start (offersOf), so REST's schemas of a server without parameters stay as
 * they are. MCP declares `params` on every tool that takes a source (pivotkit-mcp's inputSchemaOf);
 * where no source takes any, checkParamsOffered answers the call, as it answers REST's request.
 * present() takes the extras out before the operation runs (withoutExtras), since the operation's
 * own schema refuses unknown keys.
 */

import { OPERATIONS, OperationError } from "pivotkit-report/operations";
import { PARAM_LIMITS } from "./params.js";
import { INLINE_ID, NAME_TEXT, dataListEntry, mcpCapOf, restDataOffered } from "./inline.js";

/** The `params` input: values for the source's parameters. */
export const PARAMS_INPUT = Object.freeze({
    type: "object",
    maxProperties: PARAM_LIMITS.count,
    additionalProperties: { type: ["string", "number", "boolean"], maxLength: PARAM_LIMITS.length },
    description: "Values for the source's parameters; list_sources names them. A source with required params needs them in every call."
});

/** The longest text of a cell sent in `data` (Excel's longest cell). */
export const DATA_CELL_TEXT = 32_767;

/** The most columns of a table sent in `data`. */
export const DATA_COLUMNS = 1000;

/** What a source's description adds where data may be sent. */
export const INLINE_SOURCE_TEXT = `or "${INLINE_ID}" with data: a table you send.`;

/** The `data` input: a table the caller sends, with source "inline:". */
export const DATA_INPUT = Object.freeze({
    type: "object",
    required: ["columns", "rows", "rowCount"],
    additionalProperties: false,
    properties: {
        name: { type: "string", maxLength: NAME_TEXT, description: "What the data is, for the report's title." },
        columns: { type: "array", minItems: 1, maxItems: DATA_COLUMNS, items: { type: "string", minLength: 1, maxLength: 256 }, description: "The column names, each once." },
        rows: { type: "array", items: { type: "array", items: { type: ["string", "number", "boolean", "null"], maxLength: DATA_CELL_TEXT } }, description: "The rows, each a list of one value per column, in the columns' order; numbers as JSON numbers, not texts; null for none." },
        rowCount: { type: "integer", minimum: 0, description: "How many rows the whole table has: it must equal the number of rows you send, so send the whole table; a table cut short is refused." },
        asOf: { type: "string", maxLength: 40, description: "When the data is from, as you state it (ISO 8601)." }
    },
    description: `Your own rows, with source "${INLINE_ID}". They are not the operator's data and the operator's exposure policy does not apply to them. list_sources says how much may be sent.`
});

/** The extra inputs by name. */
const EXTRAS = Object.freeze({ params: PARAMS_INPUT, data: DATA_INPUT });

/**
 * @typedef {{ params?: boolean, data?: boolean }} SurfaceOffers  the extra inputs a surface offers
 * @typedef {{ mcp: SurfaceOffers, rest: SurfaceOffers }} Offers
 */

/**
 * What the server offers on each surface, from its options: params when a configured source
 * declares parameters; data on MCP unless mcp.data is false, on REST when a policy or a profile has
 * `data: true`.
 * @param {import("../config.js").ServerOptions} options
 * @returns {Offers}
 */
export function offersOf(options) {
    const params = Object.values(options.sources ?? {}).some((s) => s && s.params && Object.keys(s.params).length > 0);
    return Object.freeze({ mcp: Object.freeze({ params, data: mcpCapOf(options) !== false }), rest: Object.freeze({ params, data: restDataOffered(options) }) });
}

/** Whether an operation takes a source, and so the extra inputs. */
const takesSource = (name) => Boolean(/** @type {any} */ (OPERATIONS[name]?.input)?.properties?.source);

/**
 * The extra input properties of an operation on a surface: only for an operation that takes a
 * source, only those offered.
 * @param {string} name
 * @param {SurfaceOffers | undefined} offers
 * @returns {Record<string, unknown>}
 */
export function extraInputs(name, offers) {
    if (!takesSource(name) || !offers) {
        return {};
    }
    return Object.fromEntries(Object.entries(EXTRAS).filter(([key]) => /** @type {any} */ (offers)[key] === true));
}

/**
 * REST's answer to `params` where no configured source takes parameters (the schema then offers
 * none). The request is well formed: the schema's "input has no key" would read as the caller's
 * fault. Hosts recognise the answer by "takes params"; it names no source, so it says nothing of
 * one the caller may not use.
 */
const NO_PARAMS = "this server has no source that takes params; leave params out";
export const NO_PARAMS_TEXT = `${NO_PARAMS} (GET /sources lists the sources)`;

/** MCP's answer to the same: the tools declare `params` on every server, so a model may send it. */
export const NO_PARAMS_TOOL_TEXT = `${NO_PARAMS} (list_sources lists the sources)`;

/**
 * Refuses `params` with NO_PARAMS_TEXT where the surface offers none, for an operation that takes a
 * source; before the schema check, which would name the key alone.
 * @param {string} name
 * @param {Record<string, unknown>} input
 * @param {SurfaceOffers | undefined} offers
 * @param {{ text?: string }} [options]  text: the answer's words (NO_PARAMS_TEXT, REST's, by default)
 */
export function checkParamsOffered(name, input, offers, { text = NO_PARAMS_TEXT } = {}) {
    if (takesSource(name) && offers?.params !== true && input !== null && typeof input === "object" && Object.hasOwn(input, "params")) {
        throw new OperationError("INVALID_INPUT", text);
    }
}

/**
 * An input without the extra inputs, for the operation itself.
 * @param {Record<string, any>} input
 */
export function withoutExtras(input) {
    const out = { ...input };
    for (const key of Object.keys(EXTRAS)) {
        delete out[key];
    }
    return out;
}

/**
 * What list_sources adds for a caller on a surface, besides the sources: `data`, how much it may send
 * (sources/inline.js), when it may send data.
 * @param {any} context
 * @param {import("../registry.js").Caller} caller
 * @param {{ surface?: "mcp" | "rest" }} how
 * @returns {Record<string, unknown>}
 */
export function listExtras(context, caller, how) {
    return dataListEntry(context.options, caller, how.surface ?? "mcp");
}
