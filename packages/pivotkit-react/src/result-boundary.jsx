/*
 * The error boundary around the result (#853): an error while the table or the chart renders shows a
 * note in the result's place (result-failed.jsx, loaded with the menus), and the field list, the zones,
 * the toolbar and the tabs keep working. The note never shows the error's message, which can name
 * values of the data; React logs the error in the console. While the menus load it says "Loading…";
 * where they cannot load, it says that the result could not be shown, with Try again.
 *
 * The note goes once the view or the data changes (boundary-state.js), after its own Undo or Start
 * over, also when they change nothing, and when the report waits again: the wait's skeleton is outside
 * the boundary (result-area.jsx), so the result after it renders again. A result that fails again shows the
 * note again. Kept small: it is in the first load, the note is not.
 */

import React from "react";
import { boundaryState } from "./boundary-state.js";
import { MenuPanel } from "./lazy-menus.jsx";

/**
 * @typedef {{ labels: any, resetKey: string, data: unknown, recover: import("./recover.js").Recover, children: React.ReactNode }} BoundaryProps
 *   resetKey: the view as the history keeps it; data: what the report shows, by identity (Undo can step data back)
 * @typedef {import("./boundary-state.js").BoundaryState} BoundaryState
 */

/** @extends {React.Component<BoundaryProps, BoundaryState>} */
export class ResultBoundary extends React.Component {
    /** @param {BoundaryProps} props */
    constructor(props) {
        super(props);
        /** @type {BoundaryState} */
        this.state = { error: false, resetKey: props.resetKey, data: props.data };
    }

    static getDerivedStateFromError() {
        return { error: true };
    }

    /** A new view or new data renders the result again (boundary-state.js). */
    static getDerivedStateFromProps = boundaryState;

    render() {
        const { labels, recover, children } = this.props;
        if (!this.state.error) {
            return children;
        }
        return <MenuPanel name="ResultFailed" loadingText={labels.loadingMenu} failedText={labels.resultFailed} props={{ labels, recover, onDone: () => this.setState({ error: false }) }} />;
    }
}
