// One view per issue code of VIEW_ISSUE_CODES, against encode(SALES). issuesOf() gives what
// normalize() reports for it, with three exceptions: computePivot() for "timeZoneMismatch", the
// migration pipeline with a step missing for "noMigration" (no view of this version can reach it yet)
// and validate() for the warnings that only strict reading gives. view.test.js checks the codes;
// pivotkit-react's tests use the same cases for the texts that say them in plain words.
import { computePivot, normalize, validate } from "pivotkit-core";
import { runMigrations } from "../packages/pivotkit-core/src/view.js";

export const ISSUE_CASES = Object.freeze({
    notView: 42,
    notJson: "{",
    tooLarge: { chart: { title: "x".repeat(5_000_001) } },
    badVersion: { version: "one" },
    newerVersion: { version: 99 },
    noMigration: { version: 1 },
    unknownKey: { extra: true },
    notList: { rows: "Region" },
    tooMany: { values: Array.from({ length: 30 }, () => ({ agg: "count" })) },
    tooManyItems: { filters: [{ field: "Region", type: "include", items: Array.from({ length: 100_001 }, (_, i) => `R${i}`) }] },
    itemType: { filters: [{ field: "Units", type: "include", items: ["many"] }] },
    itemTooLong: { filters: [{ field: "Region", type: "include", items: ["x".repeat(10_001)] }] },
    itemCase: { filters: [{ field: "Region", type: "include", items: ["north"] }] },
    labelTwice: { rows: ["Region"], fieldLabels: { Region: "Area", region: "Zone" } },
    labelTaken: { rows: ["Region", "Product"], fieldLabels: { Region: "Product" } },
    unknownField: { rows: ["Planet"] },
    placedTwice: { rows: ["Region"], cols: ["region"] },
    groupingNoName: { derived: [{ field: "Date", by: "year" }] },
    groupingNameTaken: { derived: [{ name: "Region", field: "Date", by: "year" }] },
    groupingNoSource: { derived: [{ name: "Y", field: "When", by: "year" }] },
    groupingUnknown: { derived: [{ name: "Y", field: "Date", by: "decade" }] },
    binsNeedNumber: { derived: [{ name: "R", field: "Region", by: "bin", size: 5 }] },
    groupingNeedsDate: { derived: [{ name: "Y", field: "Units", by: "year" }] },
    binSize: { derived: [{ name: "B", field: "Units", by: "bin", size: 0 }] },
    notValueRef: { values: ["Units"] },
    unknownAggregator: { values: [{ field: "Units", agg: "total" }] },
    aggregatorNeedsField: { values: [{ agg: "sum" }] },
    aggregatorType: { values: [{ field: "Region", agg: "sum" }] },
    unknownFormat: { values: [{ field: "Units", agg: "sum", format: "money" }] },
    badLabel: { values: [{ field: "Units", agg: "sum", label: 7 }] },
    unknownShowAs: { values: [{ field: "Units", agg: "sum", showAs: { type: "share" } }] },
    showAsNotAdditive: { values: [{ field: "Units", agg: "average", showAs: { type: "runningTotal" } }] },
    showAsNotNumber: { values: [{ field: "Region", agg: "listUnique", showAs: { type: "percentOfGrandTotal" } }] },
    unknownConditional: { values: [{ field: "Units", agg: "sum", conditional: { type: "icons" } }] },
    conditionalNotNumber: { values: [{ field: "Region", agg: "listUnique", conditional: { type: "dataBar" } }] },
    colorScaleColors: { values: [{ field: "Units", agg: "sum", conditional: { type: "colorScale", colors: ["red", "#fff"] } }] },
    scaleMidpoint: { values: [{ field: "Units", agg: "sum", conditional: { type: "colorScale", colors: ["#fff", "#000"], midpoint: 0 } }] },
    dataBarColor: { values: [{ field: "Units", agg: "sum", conditional: { type: "dataBar", color: "blue" } }] },
    unknownFilterType: { version: 2, filters: [{ field: "Region", type: "like" }] },
    filterFieldType: { version: 2, filters: [{ field: "Region", type: "compare", op: ">", value: 1 }] },
    filterNoItems: { version: 2, filters: [{ field: "Region", type: "in" }] },
    filterTextOp: { version: 2, filters: [{ field: "Region", type: "text", op: "notContains", value: "N" }] },
    filterText: { version: 2, filters: [{ field: "Region", type: "text", op: "contains" }] },
    filterMatch: { version: 2, filters: [{ field: "Region", type: "text", op: "contains", value: "N", match: { case: "upper" } }] },
    filterNot: { version: 2, filters: [{ field: "Region", type: "in", items: ["North"], not: "yes" }] },
    filterBlanks: { version: 2, filters: [{ field: "Region", type: "in", items: ["North"], blanks: "keep" }] },
    blanksUnspecified: { version: 2, filters: [{ field: "Region", type: "in", items: ["North"] }] },
    filterEmpty: { version: 2, filters: [{ field: "Region", type: "in", items: [], blanks: "exclude" }] },
    filterNotNumber: { filters: [{ field: "Region", type: "top", count: 3, by: { field: "Region", agg: "listUnique" } }] },
    filterCount: { filters: [{ field: "Region", type: "top", count: 0 }] },
    filterTies: { filters: [{ field: "Region", type: "top", count: 1, ties: "every" }] },
    filterPrecision: { version: 2, filters: [{ field: "Date", type: "compare", op: ">", value: "2026-01-01", precision: "week", blanks: "exclude" }] },
    filterValue: { filters: [{ field: "Region", type: "value", op: ">" }] },
    filterValue2: { filters: [{ field: "Region", type: "value", op: "between", value: 1 }] },
    filterCompareValue: { filters: [{ field: "Date", type: "compare", op: ">=", value: "last week" }] },
    filterRelativeDirection: { version: 2, filters: [{ field: "Date", type: "relative", direction: "previous", unit: "year", count: 1 }] },
    filterRelativeUnit: { filters: [{ field: "Date", type: "relative", unit: "decade", count: 1 }] },
    filterRelativeCount: { filters: [{ field: "Date", type: "relative", unit: "year", count: 2.5 }] },
    filterRelativeAnchor: { filters: [{ field: "Date", type: "relative", unit: "year", count: 1, anchor: "yesterday" }] },
    sortNoItems: { sort: [{ field: "Region", by: "custom" }] },
    sortedTwice: { sort: [{ field: "Region" }, { field: "region", order: "desc" }] },
    sortColumn: { rows: ["Region"], values: [{ field: "Units", agg: "sum" }], sort: [{ field: "Region", by: "label", column: ["x"] }] },
    badTotals: { totals: true },
    collapsedPath: { rows: ["Region"], collapsed: { rows: [["North"]] } },
    unknownSetting: { chart: { type: "radar" } },
    notSwitch: { chart: { stacked: "yes" } },
    notSection: { formatting: "de-DE" },
    badTitle: { chart: { title: 7 } },
    unknownLocale: { formatting: { locale: "not a locale" } },
    unknownTimeZone: { formatting: { timeZone: "Mars/Olympus" } },
    timeZoneMismatch: { formatting: { timeZone: "Europe/Berlin" } },
    tooManyIssues: Object.fromEntries(Array.from({ length: 101 }, (_, i) => [`extra${i}`, true]))
});

/** The codes only validate() reports (a strict check). */
const STRICT_CODES = Object.freeze(["blanksUnspecified", "filterEmpty", "sortNoItems"]);

/**
 * The issues of the case of `code` against `data`.
 * @param {string} code
 * @param {import("pivotkit-core").Encoded} data
 */
export function issuesOf(code, data) {
    const view = ISSUE_CASES[code];
    if (code === "noMigration") {
        return runMigrations(view, {}, 2).issues;
    }
    if (STRICT_CODES.includes(code)) {
        return validate(view, data).warnings;
    }
    return code === "timeZoneMismatch" ? computePivot(data, view).issues : normalize(view, data).issues;
}
