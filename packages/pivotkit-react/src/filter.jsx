/*
 * The filter popover of the field list's "Add to Filters": its values with row
 * counts (pivotkit-core's fieldItems), a search, select all and none, "only this value", and a
 * condition on the label by the field's type (conditionKind: text, a number's label; none for dates). Changes are a draft until Apply, so one filter is one undo step; the × of the
 * condition's text removes the condition at once. A field that is not in Filters yet is filtered on a
 * draft that puts it there (off Rows or Columns): Apply places it with the selection, Cancel leaves
 * the report as it was.
 */

import React, { useContext, useMemo, useState } from "react";
import { LIMITS, fieldLabel, numberItemText } from "pivotkit-core";
import { LimitsContext, itemsOf } from "./limits-context.js";
import { ClearInput } from "./clear-input.jsx";
import { useFormName } from "./dom.js";
import { Icon } from "./icons.jsx";
import { fill } from "./labels.js";
import { Popover } from "./popover.jsx";
import { filtersOf, isFiltered, ruleOp, selectedItems } from "./view-ops.js";
import { RULE_OPS, conditionKind, isNumberField, searchItems, setItemFilter, setLabelFilter, storedNumberText, textOn } from "./menu-ops.js";

/** Values listed at once; the search finds the others. */
export const FILTER_LIST_MAX = 300;

/** A value as a key of the set of values picked. */
export const keyOf = (v) => JSON.stringify(v);

/**
 * The values of a field to pick from: a search, Select all and Select none (of what the search
 * shows), and, in a part that scrolls (`children` after them), each value with its row count and
 * "Only". `selected` holds the keys (keyOf) of the values picked; `onChange` gets the next set. The
 * filter popover keeps it as a draft until Apply, the Filter level of a chip menu applies it at once
 * and says so in `note`, beside Select all and Select none.
 * With `tail`, the items a rule leaves out (`isOut`) are taken out of the list and handed to `render`
 * with the row function, for a folded group at the end of the list (the Filter level; `searching`
 * says whether a search is on, which shows them); the group's markup is the caller's.
 * @param {{ items: Array<{ value: unknown, label: string, count: number, kept?: boolean }>, selected: Set<string>, onChange: (next: Set<string>) => void,
 *   labels: any, locale: string, autoFocus?: boolean, note?: string, tail?: { isOut: (item: any) => boolean, render: (out: any[], row: (item: any) => React.ReactNode, searching: boolean) => React.ReactNode }, children?: React.ReactNode }} props
 */
export function ValueList({ items, selected, onChange, labels, locale, autoFocus = false, note, tail, children }) {
    const [query, setQuery] = useState("");
    // one name for the list's checkboxes, as a form's list of choices has
    const name = useFormName();
    const matching = searchItems(items, query);
    const inList = tail ? matching.filter((i) => !tail.isOut(i)) : matching;
    const out = tail ? matching.filter((i) => tail.isOut(i)) : [];
    const shown = inList.slice(0, FILTER_LIST_MAX);
    const setAll = (on) => {
        const next = new Set(selected);
        for (const i of matching) {
            if (on) {
                next.add(keyOf(i.value));
            } else {
                next.delete(keyOf(i.value));
            }
        }
        onChange(next);
    };
    const toggle = (v) => {
        const next = new Set(selected);
        const k = keyOf(v);
        if (next.has(k)) {
            next.delete(k);
        } else {
            next.add(k);
        }
        onChange(next);
    };
    const row = (i, muted) => {
        const k = keyOf(i.value);
        return (
            <li key={k} className={`pk-value${muted ? " pk-value-out" : ""}`}>
                <label>
                    <input type="checkbox" name={name} checked={selected.has(k)} onChange={() => toggle(i.value)} />
                    <span className="pk-value-label">{i.label}</span>
                    <span className="pk-count">{i.count.toLocaleString(locale)}</span>
                </label>
                <button type="button" className="pk-link pk-only" onClick={() => onChange(new Set([k]))} aria-label={`${labels.onlyThis}: ${i.label}`}>
                    {labels.onlyThis}
                </button>
            </li>
        );
    };
    return (
        <>
            <label className="pk-search">
                <Icon name="search" />
                <span className="pk-sr">{labels.searchValues}</span>
                <ClearInput type="search" value={query} placeholder={labels.searchValues} onChange={setQuery} clearLabel={labels.clearText} data-autofocus={autoFocus ? "" : undefined} data-testid="filter-search" />
            </label>
            <div className="pk-filter-actions">
                <button type="button" className="pk-action" onClick={() => setAll(true)} data-testid="select-all">
                    {labels.selectAll}
                </button>
                <button type="button" className="pk-action" onClick={() => setAll(false)} data-testid="select-none">
                    {labels.selectNone}
                </button>
                {note ? (
                    <span className="pk-values-note" data-testid="values-note">
                        {note}
                    </span>
                ) : null}
            </div>
            {/* the middle scrolls when the window is low; what is above and below it stays in view */}
            <div className="pk-filter-body">
                <ul className="pk-values" role="list">
                    {shown.map((i) => row(i, false))}
                    {inList.length > shown.length ? (
                        <li className="pk-hint pk-values-more">{fill(labels.valuesShown, { shown: shown.length, total: inList.length.toLocaleString(locale) })}</li>
                    ) : null}
                    {out.length && tail ? tail.render(out, (i) => row(i, true), matching !== items /* searchItems gives the list itself without a search */) : null}
                </ul>
                {children}
            </div>
        </>
    );
}

/**
 * The filter's form: its values, its condition, Cancel and Apply. `onCancel`: what Cancel does (else
 * `close`); `titled` false: no heading of its own (a menu's level has its title above it).
 * @param {{ view: any, base?: any, field: string, encoded: import("pivotkit-core").Encoded, locale: string,
 *   labels: any, commit: (v: object, note?: any) => void, close: () => void, onCancel?: () => void, titled?: boolean }} props
 */
export function FilterBody({ view: current, base, field, encoded, locale, labels, commit, close, onCancel, titled = true }) {
    // the view the filter applies to: the report's, or a draft with the field placed in Filters
    const view = base ?? current;
    const formName = useFormName();
    const limits = useContext(LimitsContext);
    const info = useMemo(() => itemsOf(encoded, field, { view, locale, labels: labels.core, limits }), [encoded, field, view, locale, labels, limits]);
    const all = useMemo(() => (info ? info.items.map((i) => i.value) : []), [info]);
    const [selected, setSelected] = useState(() => new Set(selectedItems(view, field, all).map(keyOf)));
    const label = filtersOf(view, field, ["text"])[0];
    const [op, setOp] = useState(label ? ruleOp(label) : "");
    const stored = label?.value ?? "";
    const shownText = isNumberField(encoded, field) ? numberItemText(stored, locale) : stored;
    const [text, setText] = useState(shownText);
    if (!info) {
        return null;
    }
    const name = fieldLabel(field, labels.core);
    // the view Apply makes: the values ticked and the condition
    const applied = () => setLabelFilter(setItemFilter(view, field, all.filter((v) => selected.has(keyOf(v))), all), field, op ? { op, value: text === shownText ? stored : isNumberField(encoded, field) ? storedNumberText(text, locale) : text, on: textOn(encoded, field) } : null);
    const apply = () => {
        const next = applied();
        close();
        commit(next, { step: "filter", field: name });
    };
    // the count says when Apply keeps every value of the field (no pick, no condition, no other rule)
    const keepsAll = !isFiltered(applied(), field);
    // a condition the type has none for (a loaded view's) still shows, so it can be taken off
    const kind = conditionKind(encoded, view, field) ?? (label ? "text" : null);
    return (
        <form
            className="pk-filter"
            onSubmit={(e) => {
                e.preventDefault();
                apply();
            }}
        >
            <div className="pk-popover-head">
                {titled ? <h3>{fill(labels.filterTitle, { field: name })}</h3> : null}
                <span className="pk-muted" data-testid="filter-selected">
                    {fill(keepsAll ? labels.selectedAll : labels.selected, { count: selected.size.toLocaleString(locale) })}
                </span>
            </div>
            <ValueList items={info.items} selected={selected} onChange={setSelected} labels={labels} locale={locale} autoFocus>
            {kind ? (
            <fieldset className="pk-condition">
                <legend>{kind === "number" ? labels.conditionNumber : labels.condition}</legend>
                <select name={`${formName}-op`} value={op} onChange={(e) => setOp(e.target.value)} aria-label={kind === "number" ? labels.conditionNumber : labels.condition}>
                    <option value="">{labels.conditionNone}</option>
                    {RULE_OPS.text.map((o) => (
                        <option key={o} value={o}>
                            {labels.labelOps[o] ?? o}
                        </option>
                    ))}
                </select>
                {op ? (
                    <ClearInput
                        type="text"
                        value={text}
                        onChange={setText}
                        // the condition goes at once (one undo step); the values chosen stay a draft
                        onClear={() => {
                            if (!base && filtersOf(view, field, ["text"]).length) {
                                commit(setLabelFilter(view, field, null), { step: "filter", field: name });
                            }
                        }}
                        clearLabel={labels.clearText}
                        aria-label={labels.conditionValue}
                        placeholder={labels.conditionValue}
                        maxLength={LIMITS.textValue}
                        data-testid="filter-condition-text"
                    />
                ) : null}
            </fieldset>
            ) : null}
            </ValueList>
            <div className="pk-popover-foot">
                <button type="button" className="pk-btn" onClick={onCancel ?? close} data-testid="filter-cancel">
                    {labels.cancel}
                </button>
                <button type="submit" className="pk-btn pk-primary" data-testid="filter-apply">
                    {labels.apply}
                </button>
            </div>
        </form>
    );
}

/**
 * @param {{ target: { field: string, anchor: HTMLElement, base?: object } | null, onClose: () => void, view: object,
 *   encoded: import("pivotkit-core").Encoded, locale: string, labels: import("./labels.js").UiLabels, commit: (v: object, note?: any) => void }} props
 *   `target.base`: the draft view of a field that is not in Filters yet (it goes there on Apply)
 */
export function FilterPopover({ target, onClose, view, encoded, locale, labels, commit }) {
    const anchor = useMemo(() => ({ current: target ? target.anchor : null }), [target]);
    return (
        <Popover open={Boolean(target)} anchor={anchor} onClose={onClose} label={target ? fill(labels.filterTitle, { field: fieldLabel(target.field, labels.core) }) : ""} className="pk-filter-popover" fill>
            {target ? <FilterBody key={target.field} view={view} base={target.base} field={target.field} encoded={encoded} locale={locale} labels={labels} commit={commit} close={onClose} /> : null}
        </Popover>
    );
}
