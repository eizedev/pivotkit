/*
 * The findings of a view: pivotkit-core's issues, and itemUnknown, the items of an "in" filter that
 * are none of their field's values.
 */

import { ISSUE_CAP, closest, foldText, textKey } from "pivotkit-core";
import { findingOf, findingText } from "./findings.js";
import { exposesItemsOf, isEncoded, viewLimits } from "./view-input.js";

/** The most distinct values of a text field whose items an "in" filter's are checked against (itemUnknown). */
const UNKNOWN_ITEMS_DISTINCT = 1000;

/**
 * With env.unknownItems: an itemUnknown warning for each text item of an "in" filter that is none of
 * its field's values, not even in another case or spacing (that is itemCase), with the closest value
 * as the suggestion. Fields with more than UNKNOWN_ITEMS_DISTINCT values are not checked, nor those
 * env.exposesItems says no for, nor filters over the limit, which the view does not keep.
 * @param {any} view  a bare view as given (paths count its filters as written)
 * @param {any} data
 * @param {import("../operations.js").OperationEnv} env
 * @returns {{ found: import("./findings.js").Finding[], left: number }}  at most ISSUE_CAP.perCode of them, and how many were left out
 */
function unknownItems(view, data, env) {
    /** @type {import("./findings.js").Finding[]} */
    const found = [];
    let left = 0;
    if (!env.unknownItems || !isEncoded(data) || !view || !Array.isArray(view.filters)) {
        return { found, left };
    }
    const exposesItems = exposesItemsOf(env);
    view.filters.slice(0, viewLimits(env).filters).forEach((filter, i) => {
        if (!filter || filter.type !== "in" || typeof filter.field !== "string" || !Array.isArray(filter.items)) {
            return;
        }
        const wanted = filter.field.trim().toLowerCase();
        const field = data.schema.fields.find((f) => f.name.toLowerCase() === wanted);
        const column = field && (!exposesItems || exposesItems(field.name, "itemUnknown") === true) ? data.column(field.name) : undefined;
        if (!column || column.type !== "string" || column.dict.length > UNKNOWN_ITEMS_DISTINCT) {
            return;
        }
        const exact = new Set(column.dict.map(textKey));
        const folded = new Set(column.dict.map((v) => textKey(foldText(String(v)))));
        filter.items.forEach((item) => {
            if (typeof item !== "string" || exact.has(textKey(item)) || folded.has(textKey(foldText(item)))) {
                return;
            }
            if (found.length === ISSUE_CAP.perCode) {
                left++;
                return;
            }
            const near = closest(item, column.dict);
            found.push({ severity: "warning", code: "itemUnknown", path: `filters[${i}].items`, field: findingText(field.name), message: findingText(`item ${JSON.stringify(item)} is not one of the listed values of "${field.name}"`), ...(near !== null ? { suggestion: findingText(near) } : {}) });
        });
    });
    return { found, left };
}

/**
 * The findings of a view: its issues, then the unknown items, with one "tooManyIssues" last for what
 * both left out. Only a field the caller may learn about counts there. How many issues there are is
 * no reason to leave an unknown item out: a finding a front end takes out later would be counted by it.
 * @param {import("pivotkit-core").Issue[]} issues  validate()'s or a render's
 * @param {any} view  a bare view as given, null for none
 * @param {any} data
 * @param {import("../operations.js").OperationEnv} env
 * @returns {import("./findings.js").Finding[]}
 */
export function viewFindings(issues, view, data, env) {
    const { found, left } = unknownItems(view, data, env);
    if (left === 0) {
        return [...issues.map(findingOf), ...found];
    }
    const cut = issues.find((i) => i.code === "tooManyIssues");
    return [...issues.filter((i) => i !== cut).map(findingOf), ...found, { severity: "warning", code: "tooManyIssues", path: "", message: `${left + Number(cut?.params?.value ?? 0)} more issues left out` }];
}
