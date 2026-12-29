/*
 * The zones folded into one line (the compact layout) or open. The user's choice (the section's fold
 * button) wins until the next load, else the host's start state (`zones`), else the report's height
 * (use-report-size.js: short). A new start state from the host starts over from it.
 */

import { useCallback, useState } from "react";

/**
 * The zones' start state from the host's `zones`: folded (true), open (false), or null, the report's
 * height decides (compactAt). Any other value is null too.
 * @param {unknown} zones
 */
export const zonesStart = (zones) => (zones === "folded" ? true : zones === "open" ? false : null);

/**
 * @param {{ zones: unknown, short: boolean, size: string, grow: boolean, empty: boolean }} options  zones: the
 *   host's prop; short, size: the report is low, its width class (use-report-size.js); grow: it may grow
 *   past its height; empty: no field is placed
 * @returns {{ folded: boolean, marks: Record<string, string | undefined>, setFolded: (folded: boolean) => void, keepOpen: () => void, showResult: (() => void) | null }}
 *   folded: what the layout shows; marks: the root's attributes for styles.css, data-pk-layout (folded) and
 *   data-pk-building (a report below the wide class that stays in its height, with nothing placed, built
 *   by the user from there, or its zones opened by the user or the host); keepOpen: the user placed a
 *   field, the zones open only for the empty view stay
 */
export function useZoneFold({ zones, short, size, grow, empty }) {
    const [choice, setFolded] = useState(/** @type {boolean | null} */ (zonesStart(zones)));
    const [zonesSeen, setZonesSeen] = useState(zones);
    if (zones !== zonesSeen) {
        setZonesSeen(zones);
        setFolded(zonesStart(zones));
    }
    // the user placed the first field: the zones without one keep to one line, or their hints would
    // push the first result out of the report again
    const [built, setBuilt] = useState(false);
    const tight = !grow && size !== "wide";
    // a low report with no field placed shows its zones, so "+ Add" is there to start with (the host's
    // `zones` and the user's click win); the first field the user places keeps them open (keepOpen)
    const folded = choice ?? (short && !empty);
    // the user placed the first field of an empty low report: its zones stay open, as if opened by
    // hand, so they do not fold under the user's hand (a view loaded folds them)
    const keepOpen = useCallback(() => {
        if (empty) {
            setBuilt(true);
            if ((short || tight) && choice === null) {
                setFolded(false);
            }
        }
    }, [empty, short, tight, choice]);
    // zones someone opened can need more than the height has. Not `!folded`: the shelves scroll with
    // the mark and then need less, so a report just loaded would never be measured as low and fold
    const building = tight && (empty || built || choice === false);
    const marks = { "data-pk-layout": folded ? "compact" : undefined, "data-pk-building": building ? "" : undefined };
    const showResult = building && !folded && size === "narrow" ? () => setFolded(true) : null;
    return { folded, marks, setFolded, keepOpen, showResult };
}
