import { ISSUE_CAP } from "./limits.js";

/**
 * Every kind of issue normalize() (and migrate(), validate() and computePivot(), which report the
 * same) can give: one stable `code` per kind of problem, so a UI can say it in its own words. The
 * message stays English for developers. Per code:
 * - `severity`: "error", the part is left out or replaced by its default; "warning", the view is used
 *   as it is but may not do what was meant (an item that matches no item of the data only by case,
 *   a key inside a section that this version does not know). An issue carries its code's severity;
 *   `unknownKey` is an error at the top of a view and a warning inside a section. `notSwitch`,
 *   `notSection`, and `unknownSetting` for a sort's `by` and `order` and a "show as" `axis` are
 *   warnings: the default is used, as earlier versions used it without a word, so a strict check
 *   still takes such a view.
 * - `schema`: whether the view's JSON Schema (schema/view-2.json) refuses the case of the code too;
 *   false for what only the data can tell (a field's name or type) and what JSON Schema cannot say.
 * computePivot adds "timeZoneMismatch" (the view's time zone is not the data's). `params` holds what
 * a text needs: `field` (a field name), `value` (the setting or item as given, as text, at most 100
 * characters), `agg`, `type` (a field type), `max`, `zone`, `suggestion` (the name meant, "did you
 * mean"), `allowed` (the field types a filter type works on).
 * @type {Readonly<Record<string, Readonly<{ severity: "error" | "warning", schema: boolean }>>>}
 */
export const VIEW_ISSUES = /* @__PURE__ */ issueTable({
    notView: "error schema", notJson: "error", tooLarge: "error", badVersion: "error schema", newerVersion: "error schema",
    noMigration: "error", unknownKey: "error schema",
    notList: "error schema", tooMany: "error schema", tooManyItems: "error schema", itemType: "error", itemTooLong: "error schema", itemCase: "warning",
    unknownField: "error", placedTwice: "error",
    groupingNoName: "error schema", groupingNameTaken: "error", groupingNoSource: "error", groupingUnknown: "error schema",
    binsNeedNumber: "error", groupingNeedsDate: "error", binSize: "error schema",
    notValueRef: "error schema", unknownAggregator: "error schema", aggregatorNeedsField: "error schema", aggregatorType: "error",
    unknownFormat: "error", badLabel: "error schema", unknownShowAs: "error schema", showAsNotAdditive: "error", showAsNotNumber: "error",
    unknownConditional: "error schema", conditionalNotNumber: "error", colorScaleColors: "error schema", scaleMidpoint: "error schema", dataBarColor: "error schema",
    unknownFilterType: "error schema", filterFieldType: "error", filterNoItems: "error schema", filterTextOp: "error schema", filterText: "error schema",
    filterMatch: "error schema", filterNot: "error schema", filterBlanks: "error schema", blanksUnspecified: "warning", filterEmpty: "warning",
    filterNotNumber: "error", filterCount: "error schema", filterTies: "error schema", filterPrecision: "error", filterValue: "error schema", filterValue2: "error schema",
    filterCompareValue: "error",
    filterRelativeDirection: "error schema", filterRelativeUnit: "error schema", filterRelativeCount: "error schema", filterRelativeAnchor: "error schema",
    sortNoItems: "warning", sortedTwice: "error", sortColumn: "warning",
    badTotals: "error schema", collapsedPath: "error", unknownSetting: "error schema", notSwitch: "warning schema", notSection: "warning schema", badTitle: "error schema",
    unknownLocale: "error", unknownTimeZone: "error", timeZoneMismatch: "error", tooManyIssues: "warning",
    labelTwice: "warning", labelTaken: "warning"
});

/** Every code of VIEW_ISSUES. */
export const VIEW_ISSUE_CODES = /* @__PURE__ */ Object.freeze(Object.keys(VIEW_ISSUES));

/**
 * VIEW_ISSUES from a short form per code: its severity, and "schema" when the JSON Schema refuses it.
 * @param {Record<string, string>} short
 */
function issueTable(short) {
    /** @type {Record<string, Readonly<{ severity: "error" | "warning", schema: boolean }>>} */
    const table = {};
    for (const [code, text] of Object.entries(short)) {
        const [severity, schema] = text.split(" ");
        table[code] = Object.freeze({ severity: severity === "warning" ? "warning" : "error", schema: schema === "schema" });
    }
    return Object.freeze(table);
}

/**
 * An issue of a code of VIEW_ISSUES, with the code's severity unless `severity` says otherwise.
 * @param {string} path
 * @param {string} message
 * @param {string} code
 * @param {import("./view.js").IssueParams} [params]
 * @param {"error" | "warning"} [severity]
 * @returns {import("./view.js").Issue}
 */
export function issueOf(path, message, code, params, severity = VIEW_ISSUES[code].severity) {
    return params ? { path, message, code, severity, params } : { path, message, code, severity };
}

/**
 * The issues of one check, capped by ISSUE_CAP (limits.js): `add` keeps an issue while its code and
 * the list have room and counts it otherwise; `done` gives the list, with "tooManyIssues" last when
 * any was left out.
 */
export function issueList() {
    /** @type {import("./view.js").Issue[]} */
    const issues = [];
    const perCode = new Map();
    let left = 0;
    return {
        /** @param {import("./view.js").Issue} issue */
        add: (issue) => {
            const n = perCode.get(issue.code) ?? 0;
            if (n >= ISSUE_CAP.perCode || issues.length >= ISSUE_CAP.total) {
                left++;
                return;
            }
            perCode.set(issue.code, n + 1);
            issues.push(issue);
        },
        done: () => (left === 0 ? issues : [...issues, issueOf("", `${left} more issues left out`, "tooManyIssues", { value: String(left), max: ISSUE_CAP.perCode })])
    };
}
