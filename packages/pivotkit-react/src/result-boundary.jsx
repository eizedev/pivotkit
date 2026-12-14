/*
 * The error boundary around the result (#853): an error while the table or the chart renders shows a
 * note in the result's place (result-failed.jsx, loaded with the menus), and the field list, the zones,
 * the toolbar and the tabs keep working. The note never shows the error's message, which can name
 * values of the data; React logs the error in the console.
 *
 * The note goes once the view or the data changes (boundary-state.js), and after its own Undo or Start
 * over, also when they change nothing: the result renders again. A result that fails again shows the
 * note again. Kept small: it is in the first load, the note is not.
 */

import React from "react";
import { boundaryState } from "./boundary-state.js";
import { MenuPanel } from "./lazy-menus.jsx";

/**
 * @typedef {{ labels: any, recover: import("./recover.js").Recover, children: React.ReactNode }} BoundaryProps
 * @typedef {import("./boundary-state.js").BoundaryState} BoundaryState
 */

/** @extends {React.Component<BoundaryProps, BoundaryState>} */
export class ResultBoundary extends React.Component {
    /** @param {BoundaryProps} props */
    constructor(props) {
        super(props);
        /** @type {BoundaryState} */
        this.state = { error: false, ...keysOf(props) };
    }

    static getDerivedStateFromError() {
        return { error: true };
    }

    /** @param {BoundaryProps} props @param {BoundaryState} state */
    static getDerivedStateFromProps(props, state) {
        return boundaryState(keysOf(props), state);
    }

    render() {
        const { labels, recover, children } = this.props;
        return this.state.error ? <MenuPanel name="ResultFailed" props={{ labels, recover, onDone: () => this.setState({ error: false }) }} /> : children;
    }
}

/** The view and the data the result shows. @param {BoundaryProps} props */
const keysOf = ({ recover }) => ({ resetKey: recover.history.viewKey, data: recover.encoded });
