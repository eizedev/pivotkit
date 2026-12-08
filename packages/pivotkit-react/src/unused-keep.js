/*
 * Which lines of the warning about a view's unused parts (unused.jsx) still apply to the view shown.
 * A line names a part of the view it came with by its path ("values[0].conditional.colors",
 * "chart.legend", "rows[2]"); it stays while that part of the view shown is what it was when the view
 * was loaded (or given by the host), and goes once the user changed it by hand or removed it: the
 * value with the colour scale that did not fit is gone, the legend has a place of the user's choice.
 * Undo back to the loaded view brings the line back. Pure, tested without a DOM.
 *
 * The lines come from the issues normalize() reported for that view (unusedNotes), then from what
 * computePivot() reported for the view shown (warningLines).
 */

const PATH = /^([A-Za-z]+)(?:\[(\d+)\])?(?:\.([A-Za-z]+))?/;
const lower = (v) => (typeof v === "string" ? v.toLowerCase() : v);
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/**
 * The part of a view a path names, as JSON: a value of Values by its field and aggregator (its
 * place may differ from the place in the view as given, which may have had entries that were
 * dropped), a setting of an object section (chart.legend), else the whole section (rows, filters), or
 * the whole view for a path that names none ("" for a view that could not be read at all).
 * @param {string | undefined} path  an issue's path in the view as given
 * @param {unknown} raw  the view as given (a file's, a link's, the host's), before normalize()
 * @param {Record<string, any>} view  a normalized view
 * @returns {string | undefined}
 */
export function partOf(path, raw, view) {
    const m = PATH.exec(path ?? "");
    if (!m) {
        return JSON.stringify(view);
    }
    const [, key, index, sub] = m;
    const section = Object.hasOwn(view, key) ? view[key] : undefined;
    if (key === "values" && index !== undefined && Array.isArray(section)) {
        const given = isObject(raw) && Array.isArray(/** @type {any} */ (raw).values) ? /** @type {any} */ (raw).values[Number(index)] : undefined;
        const match = isObject(given) ? section.find((v) => lower(v.field ?? null) === lower(given.field ?? null) && lower(v.agg) === lower(given.agg)) : undefined;
        if (match) {
            return JSON.stringify(match);
        }
    }
    if (sub !== undefined && isObject(section)) {
        return JSON.stringify(Object.hasOwn(section, sub) ? section[sub] : undefined);
    }
    return JSON.stringify(section);
}

/**
 * Whether a line of the warning still applies to the view shown: the part of the view it names is
 * as it was in the view loaded (both normalized). A line without a path (a text) names its zone in
 * `path`, or nothing (it stays).
 * @param {import("./unused.jsx").UnusedNote} note
 * @param {Record<string, any> | null} loaded  the view as loaded, normalized; null: every line stays
 * @param {Record<string, any>} shown  the view shown, normalized
 */
export function stillApplies(note, loaded, shown) {
    if (!loaded) {
        return true;
    }
    if ("issue" in note) {
        return partOf(note.issue.path, note.raw, loaded) === partOf(note.issue.path, note.raw, shown);
    }
    return note.path === undefined || partOf(note.path, null, loaded) === partOf(note.path, null, shown);
}

/**
 * The issues of a view loaded from outside as the warning's lines, with the view as given; a
 * template's name and description are unknown keys of its view, nothing the person can act on.
 * @param {import("pivotkit-core").Issue[]} issues
 * @param {unknown} raw  the view as given
 * @returns {{ issue: import("pivotkit-core").Issue, raw: unknown }[]}
 */
export const unusedNotes = (issues, raw) => issues.filter((i) => (i.code ?? (i.message === "unknown key" ? "unknownKey" : "")) !== "unknownKey" || !["name", "description"].includes(i.path)).map((issue) => ({ issue, raw }));

/** An issue's identity in the warning: the part it names and what it says. */
const issueKey = (/** @type {{ path?: string, message: string }} */ issue) => JSON.stringify([issue.path ?? "", issue.message]);

/**
 * The warning's lines: those of the view given that still apply to the view shown, then the issues
 * computePivot() reported for the view shown that are not among them already. A warning whose part
 * stays in the view (a name of fieldLabels that another field has too) is reported for the view
 * given and again for the view shown: it is one line (#729).
 * @param {{ notes: import("./unused.jsx").UnusedNote[], loaded: Record<string, any> | null }} given  the view given's lines and that view, normalized
 * @param {Record<string, any>} shown  the view shown, normalized
 * @param {import("pivotkit-core").Issue[]} resultIssues  computePivot()'s for the view shown
 * @returns {import("./unused.jsx").UnusedNote[]}
 */
export function warningLines(given, shown, resultIssues) {
    const lines = given.notes.filter((n) => stillApplies(n, given.loaded, shown));
    const said = new Set(lines.flatMap((n) => ("issue" in n ? [issueKey(n.issue)] : [])));
    return [...lines, ...resultIssues.filter((issue) => !said.has(issueKey(issue))).map((issue) => ({ issue, raw: shown }))];
}
