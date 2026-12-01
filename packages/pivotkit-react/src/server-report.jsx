/*
 * A report with a `server`, once server-module.js loaded (PivotReport.jsx ServerGate): its rows come
 * from the server (use-server-rows.js) and take the place of `data`. The report's body and dom.js's
 * activeIn are passed in, so this chunk imports nothing of the first load's report. The states' parts
 * get what they need while the rows are read again through RetryContext (server-ui.jsx).
 */

import React, { useRef } from "react";
import { RetryContext, useHandoff } from "./server-ui.jsx";
import { useServerRows } from "./use-server-rows.js";

/**
 * @param {{ outer: import("./index.js").PivotReportProps, Body: (props: { outer: import("./index.js").PivotReportProps, live: import("./use-server-rows.js").LiveRows }) => any, told?: boolean, activeIn: import("./server-ui.jsx").Retrying["activeIn"] }} props
 *   told: "loading" went to onServerState already, while this code loaded
 */
export function ServerReport({ outer, Body, told = false, activeIn }) {
    const live = useServerRows(outer, told);
    const handoffRef = useRef(/** @type {import("./server-ui.jsx").Handoff | null} */ (null));
    useHandoff(live.dataKey, handoffRef, activeIn);
    return (
        <RetryContext.Provider value={{ retrying: Boolean(live.retrying), handoffRef, activeIn }}>
            <Body outer={outer} live={live} />
        </RetryContext.Provider>
    );
}
