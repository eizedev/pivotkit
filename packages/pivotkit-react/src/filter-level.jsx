/*
 * The Filter level of a field's menu (chip-menus.jsx), on Rows, Columns and in Filters, top to
 * bottom: a summary card that stays in view (what shows, why the rest does not, the rows and the
 * data's dates; red with the reason when nothing shows; Reset filter), then three foldable sections.
 * "Quick choices" for a date along the time line (All, This year, Last [N] years, months, days: only
 * those that keep a row, each with the data's share of its range and its rows; a line names the ones
 * not offered; "Counted back from" today or the latest record when the data end before today), or
 * "Years combined" for a grouping that repeats every year (month of the year): a toggle per year,
 * written as whole-year comparisons. "Pick items": the values with their counts, those a rule leaves
 * out in a folded tail, their ticks kept. "Rules": sentences that all apply together, each with an
 * "i" that explains it with an example and a line with what it keeps; the quick choice stands among
 * them as a line to read, not a rule. The first rule folds Pick items and opens Rules, the last one
 * going does the reverse, a fold by hand wins afterwards. Every change applies at once (one undo step
 * each); a number a moment after the typing stops, Escape in a field gives back what applies. The
 * quick choices are in quick-choices.jsx, the rules editor in filter-rules.jsx and the summary in
 * filter-summary.jsx. Loaded with the menus (menus.js).
 */

import React, { useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { fieldLabel, formatter, pluralForm } from "pivotkit-core";
import { LimitsContext, itemsOf } from "./limits-context.js";
import { activeIn } from "./dom.js";
import { FILTER_LIST_MAX, keyOf, ValueList } from "./filter.jsx";
import { QuickChoices, YearsCombined, countsOf, inMore, yearsOf } from "./quick-choices.jsx";
import { RuleEditor, expandedDateField, twin } from "./filter-rules.jsx";
import { Summary, nounOf } from "./filter-summary.jsx";
import { Icon } from "./icons.jsx";
import { fill, plural } from "./labels.js";
import { measuresOf } from "./menu-fields.jsx";
import { dayText, isoDay, refLabel, relativeText } from "./names.js";
import { LayerContext } from "./popover.jsx";
import { dateSpan, filtersOf, isFiltered, ruleOp, sameRef, selectedItems, sourceOf } from "./view-ops.js";
import {
    RULE_TYPES,
    combinedYearsText,
    conditionKind,
    isNumberField,
    ruleItems,
    ruleTotals,
    keepsBlanks,
    quickChoice,
    removeRules,
    ruleKind,
    ruleText,
    setItemFilter,
    textOn,
    totalRange
} from "./menu-ops.js";

/**
 * The items a quick choice or a rule leaves out, at the end of the list: a folded group that names
 * them with their count, muted rows with their ticks kept inside; a search that finds some shows them.
 */
function LeftOut({ out, row, searching, labels, locale, truncated }) {
    const [open, setOpen] = useState(false);
    const id = useId();
    const shown = open || searching;
    const count = out.length.toLocaleString(locale);
    const list = useRef(/** @type {HTMLUListElement | null} */ (null));
    // opened: its first items in view, not below the list's edge
    useEffect(() => {
        if (open) {
            list.current?.firstElementChild?.scrollIntoView?.({ block: "nearest" });
        }
    }, [open]);
    return (
        <li className="pk-values-tail">
            <button type="button" className="pk-tail-toggle" aria-expanded={shown} aria-controls={id} onClick={() => setOpen(!shown)} data-testid="tail-toggle">
                <Icon name={shown ? "chevronDown" : "chevronRight"} size={14} />
                <span>{fill(pluralForm(labels.tailOut, out.length, labels.lang), { count: truncated ? fill(labels.listedCount, { count }) : count })}</span>
            </button>
            {shown ? (
                <ul ref={list} id={id} role="list" className="pk-tail-list" data-testid="tail-list">
                    {out.slice(0, FILTER_LIST_MAX).map(row)}
                </ul>
            ) : null}
        </li>
    );
}

/**
 * A foldable section of the level: a header button with its state, an action beside it, its body.
 * @param {{ id: string, title: string, state?: React.ReactNode, open: boolean, onToggle: () => void, action?: React.ReactNode, children: React.ReactNode }} props
 */
function FoldSection({ id, title, state, open, onToggle, action, children }) {
    const bodyId = useId();
    return (
        <section className="pk-fsection" data-testid={`fsection-${id}`}>
            <div className="pk-fsection-head">
                <button type="button" className="pk-fsection-toggle" aria-expanded={open} aria-controls={bodyId} onClick={onToggle} data-testid={`section-${id}`}>
                    <Icon name={open ? "chevronDown" : "chevronRight"} size={16} />
                    <span className="pk-fsection-title">{title}</span>
                    {state ? <span className="pk-fsection-state">{state}</span> : null}
                </button>
                {action}
            </div>
            {open ? (
                <div className="pk-fsection-body" id={bodyId} data-testid={`${id}-body`}>
                    {children}
                </div>
            ) : null}
        </section>
    );
}

/**
 * The action in a section's header (Pick all again, the rules' Remove): a short word, said in full
 * (`label`) to a screen reader and on hover.
 * @param {{ text: string, label: string, disabled: boolean, onClick: () => void, testId: string }} props
 */
function SectionAction({ text, label, disabled, onClick, testId }) {
    return (
        <button type="button" className="pk-action" disabled={disabled} aria-label={label} title={label} onClick={onClick} data-testid={testId}>
            {text}
        </button>
    );
}

/**
 * Whether the focus is on a control of the level that a person can still use: inside it, or in a
 * popover opened from the level's menu (a rule's item picker, #964).
 * @param {HTMLElement} box  the level
 */
function focusKept(box) {
    const active = activeIn(box);
    if (!active || !active.isConnected || (active instanceof HTMLButtonElement && active.disabled)) {
        return false;
    }
    const menuId = box.closest(".pk-popover")?.id;
    return box.contains(active) || (Boolean(menuId) && active.closest(".pk-popover")?.getAttribute("data-pk-parent") === menuId);
}

/** Describe the other axes of a total without counting a partial list as the whole field. */
function totalScope(view, field, encoded, labels, locale, limits, span) {
    const others = [...view.rows, ...view.cols].filter((f) => f.toLowerCase() !== field.toLowerCase());
    const scopeParts = others.map((f) => {
        const list = itemsOf(encoded, f, { view, locale, labels: labels.core, limits });
        const name = fieldLabel(f, labels.core);
        return !list || list.truncated ? fill(labels.scopeAll, { field: name }) : fill(labels.scopeItems, { field: name, count: list.items.length.toLocaleString(locale) });
    });
    if (span) {
        scopeParts.push(fill(labels.scopeDates, { range: `${dayText(isoDay(span.min), locale)} – ${dayText(isoDay(span.max), locale)}` }));
    }
    return scopeParts.length ? scopeParts.join(labels.listAnd) : labels.scopeRows;
}

/**
 * The Filter level. `hint` "conditions": opened from the search on a rule, with the rules open and
 * the focus on the first one.
 */
export function FilterLevel({ view, field, encoded, types, labels, locale, commit, back, hint }) {
    const limits = useContext(LimitsContext);
    const info = useMemo(() => itemsOf(encoded, field, { view, locale, labels: labels.core, limits }), [encoded, field, view, locale, labels, limits]);
    const narrow = useContext(LayerContext).size === "narrow";
    const fk = useMemo(() => ruleKind(encoded, view, field), [encoded, view, field]);
    const source = sourceOf(view, field);
    const column = fk.dates ? encoded.column(source) : null;
    const span = useMemo(() => (fk.dates ? dateSpan(encoded, source) : null), [encoded, fk.dates, source]);
    const counts = useMemo(() => (column ? countsOf(column) : null), [column]);
    const years = useMemo(() => (fk.cyclic && column && counts ? yearsOf(column, counts) : []), [fk.cyclic, column, counts]);
    const quick = quickChoice(view, field, fk, years.map((y) => y.year));
    // the reference date of the quick choices before one is set: the field's range's, else today
    const [anchorLocal, setAnchorLocal] = useState(/** @type {string | null} */ (null));
    const anchor = quick.anchor ?? anchorLocal ?? "today";
    // More choices: open when the choice set is one of them
    const [moreOpen, setMoreOpen] = useState(() => inMore(quick));
    // the sections: open by hand (true, false) or as the rules decide (null): the items while the
    // field has no rules, the rules while it has
    const [openQuick, setOpenQuick] = useState(true);
    const [openPicks, setOpenPicks] = useState(/** @type {boolean | null} */ (null));
    const [openRules, setOpenRules] = useState(/** @type {boolean | null} */ (hint === "conditions" ? true : null));
    const box = useRef(/** @type {HTMLDivElement | null} */ (null));
    // the rules of the field besides the quick choice, with what each one keeps
    const rules = filtersOf(view, field, RULE_TYPES).filter((f) => !quick.filters.includes(f));
    const itemRules = rules.filter((f) => f.type !== "value");
    const totalRules = rules.filter((f) => f.type === "value");
    const anyRule = rules.length > 0 || quick.filters.length > 0;
    // every change from no rule or quick choice to one opens Rules and folds Pick items, every change
    // back does the reverse - unless a section was folded or opened by hand since the last change:
    // then that choice stays this once
    const hadRule = useRef(anyRule);
    const byHand = useRef(false);
    /**
     * The focus kept on a control of the level: when a control went (a rule's ×, a button that
     * disabled itself, a section that folded) it goes to the header of the section it belonged to.
     */
    const lost = useRef(false);
    const refocus = () => {
        if (!lost.current) {
            return;
        }
        if (!box.current || !focusKept(box.current)) {
            /** @type {HTMLElement | null | undefined} */ (box.current?.querySelector('[data-testid="section-rules"]'))?.focus();
        }
        lost.current = false;
    };
    // after every render, so after the RuleEditor's own focus move (the first button that adds a
    // rule) and after the fold that takes that button away
    useEffect(refocus);
    useEffect(() => {
        if (hadRule.current !== anyRule) {
            hadRule.current = anyRule;
            if (byHand.current) {
                byHand.current = false;
            } else {
                setOpenRules(anyRule);
                setOpenPicks(!anyRule);
            }
            // the focus may be on a control that went with the change (a rule's ×, a button that
            // disabled itself): checked after the render that folds the sections (the effect
            // above), or, when they do not change, a moment later
            lost.current = true;
            setTimeout(refocus, 100);
        }
    }, [anyRule]);
    // "change it above": the quick choices open and in view, the focus on the choice that is set
    const [goQuick, setGoQuick] = useState(0);
    useEffect(() => {
        if (goQuick) {
            // the checked choice; for Years combined the first year on that can take the focus (the
            // only one on is disabled), else the first year
            const target = /** @type {HTMLElement | null | undefined} */ (
                box.current?.querySelector('[data-testid="quick-choices"] input:checked, [data-testid="quick-more-body"] input[type="radio"]:checked, [data-testid="years-combined"] [aria-pressed="true"]:not(:disabled)') ?? box.current?.querySelector('[data-testid="years-combined"] button:not(:disabled)')
            );
            target?.scrollIntoView?.({ block: "center" });
            target?.focus({ preventScroll: true });
        }
    }, [goQuick]);
    const timeZone = encoded.timeZone;
    const noun = nounOf(fk, labels);
    const lang = { lang: labels.lang, locale };
    // useViewHistory keeps the same view until its normalised JSON changes. The rules and quick
    // choice below come from that view (the exhaustive-deps disables).
    // what the table shows of the field, and the totals the rules on totals compare: pivots of the
    // field alone (its Grand Total scope), with the view's other filters
    const totals = useMemo(() => {
        if (!info) {
            return null;
        }
        const by = totalRules[0]?.by ?? measuresOf(view, types, labels, undefined).choices[0];
        return ruleTotals(encoded, view, field, by, totalRules, limits);
    }, [encoded, view, field, info, limits]); // eslint-disable-line react-hooks/exhaustive-deps
    // what each rule on the items keeps, by itself
    const { counts: itemResults, choice, itemRules: ruleCount } = useMemo(() => {
        const list = (filters) => itemsOf(encoded, field, { view: { ...view, filters }, locale, labels: labels.core, limits })?.items ?? [];
        return ruleItems(itemRules, quick.filters, info?.items ?? [], list);
    }, [encoded, view, field, locale, labels, limits, info]); // eslint-disable-line react-hooks/exhaustive-deps
    if (!info || !totals) {
        return null;
    }
    const name = fieldLabel(field, labels.core);
    const note = { step: "filter", field: name };
    const all = info.items.map((i) => i.value);
    const picked = selectedItems(view, field, all);
    const selected = new Set(picked.map(keyOf));
    // a rule on the names the type has none for (a loaded view's) still shows, so it can be taken off
    const nameKind = conditionKind(encoded, view, field) ?? (rules.some((r) => r.type === "text") ? "text" : null);
    const labelOf = (v) => info.items.find((i) => i.value === v)?.label;
    const say = (f) => ruleText(view, f, { labels, locale, timeZone, date: fk.dates, number: isNumberField(encoded, field), labelOf, span });
    const number = (n) => n.toLocaleString(locale);
    // the quick choice in words: "last 2 years (2025; 2026 has no data)", "2024–2025 combined"
    const yearsOn = quick.id === "yearsCombined" && quick.years ? quick.years : years.map((y) => y.year);
    const yearsText = fk.cyclic && years.length > 1 ? combinedYearsText(yearsOn, years.map((y) => y.year), labels, locale) : null;
    const quickWords = quick.id === "yearsCombined" ? yearsText : quick.filters.length ? relativeText(quick.filters[0], labels, locale, timeZone, undefined, span, view.formatting?.weekStart) : null;
    // the items: picked, kept by the quick choice and the rules on items, shown after the rules on totals
    const kept = info.items.filter((i) => i.kept && selected.has(keyOf(i.value)));
    const shown = totalRules.length ? kept.filter((i) => totals.shown.has(keyOf(i.value))).length : kept.length;
    const unpicked = all.length - picked.length;
    // A pick may exclude values beyond the end of the list.
    const canClear = isFiltered(view, field, ["in"]);
    const byQuick = choice.filter((i) => !i.kept && selected.has(keyOf(i.value))).length;
    const byRules = picked.length - kept.length - byQuick;
    const byTotals = kept.length - shown;
    /** The totals from the lowest to the highest item, as the table writes them: "the totals go from 6.8 (Jan) to 22.3 (Aug)". */
    const spread = (map, by) => {
        const range = totalRange(map);
        if (!range) {
            return null;
        }
        const [lo, hi] = range;
        const spec = view.values.find((v) => sameRef({ field: v.field ?? null, agg: v.agg }, by));
        const text = formatter(spec?.format ?? (by.agg === "count" || by.agg === "countUnique" ? "integer" : "number"), { locale });
        const name = (e) => labelOf(e.item) ?? String(e.item);
        return fill(labels.totalSpread, { low: text(lo.total), lowItem: name(lo), high: text(hi.total), highItem: name(hi) });
    };
    /** A rule on the total in words: "Average of Mean °C that is greater than 25". */
    const totalWords = (r) => {
        const measure = refLabel(view, r.by, labels);
        const op = labels.valueOps[ruleOp(r)] ?? ruleOp(r);
        const num = (x) => (typeof x === "number" ? x.toLocaleString(locale, { maximumFractionDigits: 6 }) : "");
        return twin(r.op) ? fill(labels.totalWordsTwo, { measure, op, from: num(Math.min(r.value, r.value2)), to: num(Math.max(r.value, r.value2)) }) : fill(labels.totalWords, { measure, op, number: num(r.value) });
    };
    // nothing shown: the one reason, with the nearest value for a rule on the total
    /** @type {string | null} */
    let empty = null;
    if (shown === 0) {
        const total = totalRules.find((r) => totals.perRule.get(r)?.kept === 0);
        if (total) {
            empty = fill(labels.emptyTotal, { noun: plural(noun, 1, lang), rule: totalWords(total), spread: spread(totals.perRule.get(total).totals, total.by) ?? "" });
        } else if (picked.length === 0) {
            empty = labels.emptyPicks;
        } else if (byQuick + byRules > 0) {
            empty = fill(labels.emptyRules, { noun: plural(noun, 1, lang), rules: [...(quickWords ? [quickWords] : []), ...itemRules.map(say)].join(labels.listAnd) });
        }
    }
    // the result line of each rule: what it keeps by itself
    const resultOf = (r) => {
        if (info.truncated) {
            return null;
        }
        const own = totals.perRule.get(r);
        const kept = own?.kept ?? itemResults.get(r) ?? 0;
        const count = { total: number(all.length), noun: plural(noun, all.length, lang) };
        const text = own && kept === 0 ? fill(labels.ruleKeepsNone, { ...count, spread: spread(own.totals, r.by) ?? "" }) : fill(labels.ruleKeeps, { ...count, kept: number(kept) });
        return { kept, text };
    };
    const scope = totalScope(view, field, encoded, labels, locale, limits, span);
    const focusQuick = () => {
        setOpenQuick(true);
        if (inMore(quick)) {
            setMoreOpen(true);
        }
        setGoQuick((n) => n + 1);
    };
    /**
     * A change from a button that disables itself (Pick all again, Remove, Reset filter): the focus goes to the
     * header of its section instead of being lost, whatever the sections do.
     */
    const act = (next, header) => {
        commit(next, note);
        requestAnimationFrame(() => {
            const active = box.current ? activeIn(box.current) : null;
            if (!active || !active.isConnected || !box.current?.contains(active) || (active instanceof HTMLButtonElement && active.disabled)) {
                /** @type {HTMLElement | null | undefined} */ (box.current?.querySelector(`[data-testid="${header}"]`))?.focus();
            }
        });
    };
    const keepBlanks = keepsBlanks(view, field);
    // a rule emptied in its row: the sections stay as they are when it was the last one (its row stays open)
    const keepSections = () => {
        if (rules.length === 1 && !quick.filters.length) {
            byHand.current = true;
            setOpenPicks(openPicks ?? !anyRule);
            setOpenRules(openRules ?? anyRule);
        }
    };
    // an emptied rule's row removed when no rule is left: the sections as the rules decide again
    const releaseSections = () => {
        setOpenPicks(null);
        setOpenRules(null);
        lost.current = true;
    };
    const ctx = { view, field, types, labels, locale, commit, note, back, fk, nameKind, say, textOn: textOn(encoded, field), numbers: isNumberField(encoded, field), timeZone, hint, items: info.items, truncated: info.truncated, expandedDates: expandedDateField(fk.item, span), noun, scope, quickFilters: quick.filters, focusQuick, act, keepBlanks, keepSections, releaseSections };
    // "Also keep items without a value": for a field with blank items and a rule on its items (the quick choice among them)
    const blankRows = info.items.find((i) => i.value === null)?.count ?? 0;
    const blanks = blankRows > 0 && keepBlanks !== null ? { rows: blankRows, on: keepBlanks } : null;
    const picksOpen = openPicks ?? !anyRule;
    const rulesOpen = openRules ?? anyRule;
    // on a phone one section at a time
    const togglePicks = () => {
        byHand.current = true;
        setOpenPicks(!picksOpen);
        if (narrow && !picksOpen) {
            setOpenRules(false);
        }
    };
    const toggleRules = () => {
        byHand.current = true;
        setOpenRules(!rulesOpen);
        if (narrow && !rulesOpen) {
            setOpenPicks(false);
        }
    };
    const summary = { shown, truncated: info.truncated, total: all.length, noun, unpicked, byQuick, byRules, byTotals, itemRules: ruleCount, totalRules: totalRules.length, rows: totals.rows, rowsAll: encoded.length, span, yearsText, empty, quickWords, rules: rules.length, canReset: canClear || anyRule };
    const quickSection = fk.quick && span && column && counts ? { id: "quick", title: labels.quickTitle, body: <QuickChoices ctx={ctx} quick={quick} anchor={anchor} setAnchorLocal={setAnchorLocal} span={span} column={column} counts={counts} moreOpen={moreOpen} setMoreOpen={setMoreOpen} /> } : fk.cyclic && years.length > 1 && years.length <= 12 ? { id: "years", title: labels.yearsCombined, body: <YearsCombined ctx={ctx} years={years} on={yearsOn} /> } : null;
    return (
        <div ref={box} className="pk-filter pk-filter-level">
            <Summary ctx={ctx} state={summary} />
            {quickSection ? (
                <FoldSection id={quickSection.id} title={quickSection.title} state={quickWords && !openQuick ? quickWords : null} open={openQuick} onToggle={() => setOpenQuick(!openQuick)}>
                    {quickSection.body}
                </FoldSection>
            ) : null}
            <FoldSection
                id="picks"
                title={labels.pickItems}
                state={info.truncated ? null : unpicked ? fill(labels.picksState, { picked: number(picked.length), total: number(all.length) }) : fill(labels.picksAll, { total: number(all.length) })}
                open={picksOpen}
                onToggle={togglePicks}
                action={<SectionAction text={labels.clear} label={labels.clearPicks} disabled={!canClear} onClick={() => act(setItemFilter(view, field, all, all), "section-picks")} testId="filter-clear-picks" />}
            >
                <ValueList
                    info={info}
                    view={view}
                    field={field}
                    onChange={(next) => commit(next, note)}
                    labels={labels}
                    locale={locale}
                    autoFocus={!anyRule && !fk.quick && hint !== "conditions"}
                    note={labels.appliesAtOnce}
                    tail={anyRule ? { isOut: (i) => i.kept === false, render: (out, row, searching) => <LeftOut truncated={info.truncated} out={out} row={row} searching={searching} labels={labels} locale={locale} /> } : undefined}
                />
            </FoldSection>
            <FoldSection
                id="rules"
                title={labels.rulesTitle}
                state={
                    rules.length ? (
                        <>
                            <span className="pk-section-mark">●</span> {fill(plural(labels.rulesState, rules.length, lang), { count: number(rules.length) })}
                        </>
                    ) : (
                        labels.rulesNoneState
                    )
                }
                open={rulesOpen}
                onToggle={toggleRules}
                action={<SectionAction text={labels.removeAll} label={labels.removeRules} disabled={!rules.length} onClick={() => act(removeRules(view, field, quick.filters), "section-rules")} testId="filter-remove-rules" />}
            >
                <RuleEditor ctx={ctx} rules={rules} focusFirst={hint === "conditions"} quickLine={quickWords} resultOf={resultOf} blanks={blanks} />
            </FoldSection>
        </div>
    );
}
