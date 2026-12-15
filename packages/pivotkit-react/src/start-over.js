/*
 * What Start over does, for the toolbar's Start over menu (toolbar.jsx) and the note of an error in
 * the result (recover.js). Pure, so node --test checks it; it loads with the toolbar.
 *
 * Start over goes back to the start view (Reset), or to an empty report (New) where the report shows
 * the start view already or the start view is empty. On an empty view without a start view to go
 * back to it does nothing: New keeps an empty view (#1450).
 */

/**
 * The step Start over takes: "reset" to the start view, "new" for an empty report, or null where it
 * would do nothing.
 * @param {{ canReset: boolean, startEmpty: boolean, empty: boolean }} state  canReset: the view is not
 *   the start view; startEmpty: the start view has no field; empty: the view has no field in Rows,
 *   Columns or Values
 * @returns {"reset" | "new" | null}
 */
export function startOverStep({ canReset, startEmpty, empty }) {
    if (canReset && !startEmpty) {
        return "reset";
    }
    return empty ? null : "new";
}
