/*
 * The rows of a report with a `server` (record 0021): read from pivotkit-server with the page's
 * getToken(), again when the request changes (source, the query's parameters, the link's access
 * level, `refreshKey`) or the person asks to try again. The report keeps showing the rows it has
 * while it reads new ones, and when reading them fails (the banner says from when they are).
 *
 * - The page's address is read after the first render, so a server render and its hydration match.
 * - `server` is often a new object on every render: the request is compared as text (server.js
 *   key), and getToken is read from a ref, so neither reads the rows again.
 * - A request that is no longer wanted is aborted, and its answer is dropped.
 * - Each state goes to `onServerState` (pivotkit-element: the event pivot-server-state): what
 *   happened, the server's code and request id, the rows and when. Never the token.
 * - The token is kept in a ref of this report only: in memory, for its next request.
 * - A busy server that says how long to wait (Retry-After, at most AUTO_RETRY_MAX seconds) is asked
 *   again on its own once that wait has passed, once per request: a second busy answer asks for Try
 *   again and waits for it. Try again, another request and rows that came allow the next automatic try.
 * - While the same request is read again after a failure (Try again, the automatic try), its message
 *   or banner stays, and so do the rows shown (`retrying`): server-ui.jsx says it reads again in place
 *   of the button. Where it moved the focus there, the rows that come take it (`handoffRef`).
 */

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { rootOf } from "./dom.js";
import { keptQuery, serverRequestOf } from "./server-request.js";
import { warnOnce } from "./warn-once.js";
// this hook is part of server-module.js: the module is here, and the states' parts come from it
import * as serverModule from "./server-module.js";
import { fetchRows, retryAtOf } from "./server-rows.js";

/** How long the report loads before it says so in words over the skeleton. */
const SLOW_MS = 3000;

/**
 * @typedef {object} ServerState  what onServerState gets
 * @property {"loading" | "ready" | import("./server-rows.js").FailedState} state
 * @property {string} source
 * @property {string} [code]  the server's error code
 * @property {number} [status]
 * @property {string} [requestId]
 * @property {number} [rows]  "ready": the rows read
 * @property {string} [dataAsOf]  "ready": as the server says
 * @property {boolean} shown  the report shows rows (from an earlier read) while in this state
 */

/**
 * @typedef {object} LiveRows  what the report shows of its server
 * @property {boolean} active  the report has a server
 * @property {import("pivotkit-core").ColumnarData | undefined} data  the rows shown
 * @property {string | undefined} dataKey  changes with every read
 * @property {boolean} loading  the rows are read, and the report waits for them (not while `retrying`)
 * @property {boolean} slow  loading for longer than SLOW_MS
 * @property {boolean} [retrying]  the request that failed is read again: its failure stays, with the rows shown
 * @property {{ current: Handoff | null }} [handoffRef]  where the focus goes when the rows come (server-ui.jsx sets it)
 * @property {import("./server-rows.js").ServerFailure | null} failure
 * @property {number | null} loadedAt  when the rows shown were read (ms)
 * @property {any} mod  server-module.js (null while it loads or after it failed to: PivotReport.jsx ServerGate)
 * @property {() => void} retry  the person's Try again
 * @property {Array<[string, string]>} kept  the query entries a copied link keeps (server.js keptQuery)
 * @property {unknown} [titles]  the names the server gives the parameters (paramTitles), unchecked
 */

/**
 * @typedef {object} Rows  the hook's state: the last answer, and the read it belongs to
 * @property {import("pivotkit-core").ColumnarData | undefined} data  the rows shown
 * @property {string | undefined} dataKey
 * @property {number | null} loadedAt
 * @property {unknown} [titles]  the answer's names of the parameters (paramTitles)
 * @property {import("./server-rows.js").ServerFailure | null} failure  of the read `done`
 * @property {string | null} done  the read that answered last (`readId`)
 */

/**
 * @typedef {object} Handoff  the report's place in the page, to find its table once the rows came
 * @property {Node} parent  the node that holds the report's root
 * @property {number} index  the root's place among its children
 */

/** The page's address does not change under the report: a store nobody needs to subscribe to. */
const never = () => () => {};

/** The page's query string; null on a server render and in its hydration, so both match. */
const searchHere = () => (typeof location !== "undefined" ? location.search : null);

/**
 * The latest value in a ref, set after each render (filter-level.jsx useLatest): an effect reads the
 * page's current getToken and onServerState without running again for a new function.
 * @template T
 * @param {T} value
 */
function useLatest(value) {
    const ref = useRef(value);
    useEffect(() => {
        ref.current = value;
    });
    return ref;
}

/**
 * Reads again once a busy server's wait has passed (failure.retryAt). Try again, another request and
 * an unmounted report stop the wait: a new read shows no failure, so the timer goes.
 * @param {number | undefined} retryAt
 * @param {() => void} again
 */
function useRetryAt(retryAt, again) {
    useEffect(() => {
        if (retryAt === undefined) {
            return undefined;
        }
        const wait = setTimeout(again, Math.max(0, retryAt - Date.now()));
        return () => clearTimeout(wait);
    }, [retryAt, again]);
}

/**
 * @param {import("./index.js").PivotReportProps} props
 * @param {boolean} [told]  "loading" went to onServerState already, while this code loaded (PivotReport.jsx ServerGate)
 * @returns {LiveRows}
 */
export function useServerRows(props, told = false) {
    const server = props.server;
    const search = useSyncExternalStore(never, searchHere, () => null);
    const read = search === null ? null : serverRequestOf(server, search);
    const request = read && "request" in read ? read.request : null;
    const problem = read && "problem" in read ? read.problem : null;
    if (problem) {
        warnOnce(`pivotkit: the report reads no rows: ${problem}`);
    }
    if (request && props.data !== undefined) {
        warnOnce("pivotkit: the report has a server and data; it shows the server's rows");
    }
    const key = request?.key ?? null;
    const [state, setState] = useState(() => /** @type {Rows} */ ({ data: undefined, dataKey: undefined, loadedAt: null, failure: null, done: null }));
    const latest = useLatest({ getToken: server?.getToken, onState: props.onServerState, request, shown: state.data !== undefined });
    const held = useRef(/** @type {import("./server-rows.js").HeldToken | null} */ (null));
    // the first read's "loading" is the one ServerGate said
    const quiet = useRef(told);
    const [tries, setTries] = useState(0);
    // the request (key) whose automatic try after a busy answer is used up
    const autoFor = useRef(/** @type {string | null} */ (null));
    // one read: the request as text and the number of tries; a new one reads the rows again
    const readId = key === null ? null : `${tries}:${key}`;
    const [slowFor, setSlowFor] = useState(/** @type {string | null} */ (null));
    const handoffRef = useRef(/** @type {Handoff | null} */ (null));

    useEffect(() => {
        const asked = latest.current.request;
        if (readId === null || !asked) {
            return undefined;
        }
        const controller = new AbortController();
        /**
         * @param {Omit<ServerState, "source" | "shown">} detail
         * @param {boolean} [shown]  the report shows rows; by default as it did when this read began
         */
        const tell = (detail, shown = latest.current.shown) => latest.current.onState?.({ source: asked.source, shown, ...detail });
        if (!quiet.current) {
            tell({ state: "loading" });
        }
        quiet.current = false;
        const slow = setTimeout(() => setSlowFor(readId), SLOW_MS);
        (async () => {
            const getToken = () => /** @type {import("./server.js").ServerConnection["getToken"]} */ (latest.current.getToken);
            const got = await fetchRows(asked, { getToken, held, signal: controller.signal });
            if (controller.signal.aborted) {
                return;
            }
            if (got.ok) {
                autoFor.current = null;
                const { rows } = got;
                setState({ data: rows.data, dataKey: readId, loadedAt: Date.now(), titles: rows.titles, failure: null, done: readId });
                tell({ state: "ready", rows: rows.rowCount, ...(rows.dataAsOf ? { dataAsOf: rows.dataAsOf } : {}), ...(rows.requestId ? { requestId: rows.requestId } : {}) }, true);
                return;
            }
            // this request's automatic try is used up: a busy answer to it asks for Try again (busy.stopped)
            const used = autoFor.current === asked.key;
            const now = Date.now();
            const retryAt = used ? null : retryAtOf(got.failure, now);
            if (retryAt !== null) {
                autoFor.current = asked.key;
            }
            // retryIn: the wait with its random share, so the seconds said match the seconds counted
            const f = retryAt !== null ? { ...got.failure, retryAt, retryIn: Math.ceil((retryAt - now) / 1000) } : used && got.failure.state === "busy" ? { ...got.failure, stopped: true } : got.failure;
            setState((s) => ({ ...s, failure: f, done: readId }));
            tell({ state: f.state, ...(f.code ? { code: f.code } : {}), ...(f.status ? { status: f.status } : {}), ...(f.requestId ? { requestId: f.requestId } : {}) });
        })()
            .catch((error) => {
                if (controller.signal.aborted) {
                    return;
                }
                // fetchRows answers every failure of the network itself: this is a mistake in the code
                warnOnce(`pivotkit: reading the server's rows failed: ${error instanceof Error ? error.message : String(error)}`);
                setState((s) => ({ ...s, failure: { state: "unreachable", host: hostOf(asked.base) }, done: readId }));
                tell({ state: "unreachable" });
            })
            .finally(() => clearTimeout(slow));
        return () => {
            clearTimeout(slow);
            controller.abort();
        };
    }, [readId, latest]);

    const again = useCallback(() => setTries((n) => n + 1), []);
    const retry = useCallback(() => {
        autoFor.current = null;
        again();
    }, [again]);
    const kept = keptQuery(request);
    const loading = Boolean(server) && !problem && state.done !== readId;
    const shown = shownOf(state, { loading, problem, key });
    useRetryAt(loading || problem ? undefined : state.failure?.retryAt, again);
    useHandoff(state.dataKey, handoffRef);
    return {
        active: Boolean(server),
        data: state.data,
        dataKey: state.dataKey,
        ...shown,
        slow: loading && slowFor === readId,
        handoffRef,
        loadedAt: state.loadedAt,
        mod: serverModule,
        retry,
        kept,
        titles: state.titles
    };
}

/**
 * What the report shows of the read: while the request that failed is read again (`retrying`), its
 * failure and the rows shown stay, and the report does not wait for the rows.
 * @param {Rows} state
 * @param {{ loading: boolean, problem: string | null, key: string | null }} read
 * @returns {Pick<LiveRows, "loading" | "retrying" | "failure">}
 */
function shownOf(state, { loading, problem, key }) {
    // the read that answered last was this request ("tries:key")
    const retrying = loading && state.failure !== null && state.done?.slice(state.done.indexOf(":") + 1) === key;
    const failure = problem ? { state: /** @type {const} */ ("unreachable"), host: "" } : !loading || retrying ? state.failure : null;
    return { loading: loading && !retrying, retrying, failure };
}

/**
 * The rows came while the focus was on "Loading again…" (`handoffRef`, server-ui.jsx): it goes to the
 * table's cell that takes the Tab, once the report has drawn it (a large data set takes a few frames).
 * @param {string | undefined} dataKey
 * @param {{ current: Handoff | null }} handoffRef
 */
function useHandoff(dataKey, handoffRef) {
    useEffect(() => {
        const place = handoffRef.current;
        handoffRef.current = null;
        if (!place || dataKey === undefined) {
            return undefined;
        }
        let frame = 0;
        let left = 30;
        const look = () => {
            const root = place.parent.childNodes[place.index];
            const cell = root instanceof Element ? root.querySelector('[data-testid="pivot-table"] [tabindex="0"]') : null;
            // the focus is still nowhere (the message it was in went): else the person moved it on
            const lost = !rootOf(place.parent)?.activeElement || rootOf(place.parent)?.activeElement === document.body;
            if (cell instanceof HTMLElement && lost) {
                cell.focus();
            } else if (!cell && --left > 0) {
                frame = requestAnimationFrame(look);
            }
        };
        look();
        return () => cancelAnimationFrame(frame);
    }, [dataKey, handoffRef]);
}

/** The host of an address, for the support line. */
function hostOf(base) {
    try {
        return new URL(base).host;
    } catch {
        return base;
    }
}
