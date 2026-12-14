/*
 * When the note of an error in the result goes (result-boundary.jsx): once the view or the data the
 * result shows changes. A host that renders the report again with the same view and data keeps it; a
 * new view (Undo, Start over, a change in the zones) or new data (Undo of a loaded file, the host's next
 * data) renders the result again. So does a wait: the boundary is not mounted while the report waits
 * (result-area.jsx), and the result after it starts afresh. Pure, so node --test checks it; in the first load.
 */

/**
 * @typedef {{ error: boolean, resetKey: string, data: unknown }} BoundaryState
 *   resetKey: the view as the history keeps it; data: what the report shows, compared by identity
 */

/**
 * The boundary's state for its props, or null when it stays.
 * @param {{ resetKey: string, data: unknown }} props
 * @param {BoundaryState} state
 * @returns {BoundaryState | null}
 */
export function boundaryState(props, state) {
    if (props.resetKey === state.resetKey && props.data === state.data) {
        return null;
    }
    return { error: false, resetKey: props.resetKey, data: props.data };
}

