/*
 * The name of a file a front end writes: the rule that keeps a format's extension from being added
 * twice, shared by pivotkit-report and pivotkit-react. A file of its own, so the report's first load
 * takes it without view-file-write.js (pivotkit-element's build).
 */

/**
 * A name without the extension of the format a file is written in, when it ends with it (in any
 * case), so a front end that adds the extension writes it once: "sales.csv" as CSV is "sales.csv",
 * not "sales.csv.csv". Nothing else comes off: "sales.csv" as Excel gives "sales.csv.xlsx",
 * "orders.v2" stays. A name that is only the extension stays as it is.
 * @param {string} name
 * @param {string} extension  without the dot ("csv", "report.json")
 */
export function withoutOwnExtension(name, extension) {
    const end = `.${extension}`;
    return name.length > end.length && name.slice(-end.length).toLowerCase() === end ? name.slice(0, -end.length) : name;
}
