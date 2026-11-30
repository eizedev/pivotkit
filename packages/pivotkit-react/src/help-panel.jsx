/*
 * The help's list ("How do I…?"), in its popover (a dialog): a search over the questions and a list
 * box of them in their groups, the keyboard shortcuts as its last row. A question opens its answer
 * as a level in place, as a menu's topic does, with Back: its steps, "Show me" (help-guide.jsx) and
 * the docs page that owns the topic. Where the report has nothing to show for it, one sentence says
 * so instead of "Show me". Escape in a level goes back to the list; on the list it closes the help.
 * Loaded with the help (help-module.js).
 */

import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { ClearInput } from "./clear-input.jsx";
import { Icon } from "./icons.jsx";
import { fill } from "./labels.js";
import { Shortcuts } from "./shortcuts.jsx";
import { HELP_GROUPS, HELP_TEXTS, HELP_TOPICS, docsHref, helpNames, helpText } from "./help-topics.js";
import { offered, offeredSteps, showPlan } from "./help-show.js";
import { startGuide } from "./help-guide.jsx";

/** The level of the keyboard shortcuts, beside the topics' ids. */
const SHORTCUTS = "shortcuts";

/**
 * @typedef {object} HelpReport  what the help reads of the report and does in it (helpReport)
 * @property {() => import("./help-show.js").ShowState} state
 * @property {() => HTMLElement | null} root
 * @property {(guide: { key: string, text: string } | null) => void} setGuide
 * @property {string | ((id: string) => unknown) | false | undefined} docsUrl
 * @property {string} mod  "⌘" on a Mac, else "Ctrl+"
 */

/**
 * What the help reads of the report and does in it (help-panel.jsx: HelpReport).
 * @param {import("./help-button.jsx").HelpCtx} ctx
 * @returns {HelpReport}
 */
export function helpReport({ props, bar, hidden, mod }) {
    const { view, fields, help, share, data } = props;
    return {
        root: () => /** @type {HTMLElement | null} */ (bar.current?.closest(".pk-root") ?? null),
        setGuide: help.setGuide,
        docsUrl: help.docsUrl,
        mod,
        state: () => ({
            view,
            typeOf: fields.typeOf,
            fields: fields.fields.map((/** @type {{ name: string }} */ f) => f.name),
            display: props.display ?? view.display,
            features: { drillDown: help.drillDown, save: Boolean(props.canSave), link: Boolean(share?.canLink), import: Boolean(data), viewsInMore: hidden.has("views"), dataInMore: hidden.has("data") }
        })
    };
}

/**
 * One row of the list: a question, or the shortcuts.
 * @param {{ text: string, onOpen: () => void, testId: string }} props
 */
function Row({ text, onOpen, testId }) {
    // the up arrow on the first question goes back to the search
    const up = (/** @type {React.KeyboardEvent} */ e) => {
        const first = e.currentTarget.closest('[role="listbox"]')?.querySelector('[role="option"]');
        if (e.key === "ArrowUp" && first === e.currentTarget) {
            e.preventDefault();
            e.stopPropagation();
            /** @type {HTMLElement | null | undefined} */ (e.currentTarget.closest(".pk-help")?.querySelector("input"))?.focus();
        }
    };
    return (
        <button type="button" role="option" aria-selected={false} tabIndex={-1} className="pk-option pk-help-row" data-pk-option="" onClick={onOpen} onKeyDown={up} data-testid={testId}>
            <span className="pk-option-text">{text}</span>
            <Icon name="chevronRight" size={16} className="pk-topic-chevron" />
        </button>
    );
}

/**
 * A topic's answer: its steps, "Show me" or why there is nothing to show, and its docs.
 * @param {{ topic: import("./help-topics.js").HelpTopic, labels: any, t: any, lang: "en" | "de", report: HelpReport, close: () => void }} props
 */
function Answer({ topic, labels, t, lang, report, close }) {
    const state = report.state();
    const plan = showPlan(topic.id, state);
    const names = helpNames(labels, plan.field ?? "…");
    const href = docsHref(topic, report.docsUrl, __PIVOTKIT_DOCS__);
    const show = () => {
        const root = report.root();
        if (!root) {
            return;
        }
        close();
        void startGuide(plan, helpText(topic.steps[plan.step ?? 0][lang], names), { root, setGuide: report.setGuide });
    };
    return (
        <>
            <ol className="pk-help-steps" data-testid="help-steps">
                {offeredSteps(topic, state.features).map((s) => (
                    <li key={s.en}>{helpText(s[lang], names)}</li>
                ))}
            </ol>
            {plan.none ? (
                <p className="pk-hint" data-testid="help-none">
                    {helpText(t[plan.none], names)}
                </p>
            ) : null}
            <div className="pk-help-actions">
                {plan.none ? null : (
                    <button type="button" className="pk-btn pk-help-show" onClick={show} data-testid="help-show">
                        {t.showMe}
                    </button>
                )}
                {href ? (
                    <a className="pk-link" href={href} target="_blank" rel="noopener noreferrer" data-testid="help-docs">
                        {`${t.readMore} ↗`}
                        <span className="pk-sr"> {t.newTab}</span>
                    </a>
                ) : null}
            </div>
        </>
    );
}

/**
 * The help: its list, a topic's answer or the shortcuts.
 * @param {{ labels: any, ctx: import("./help-button.jsx").HelpCtx, close: () => void }} props  labels: the report's, with the menus' texts
 */
export function HelpPanel({ labels, ctx, close }) {
    const report = helpReport(ctx);
    const lang = labels.lang === "de" ? "de" : "en";
    const t = HELP_TEXTS[lang];
    const [level, setLevel] = useState(/** @type {string | null} */ (null));
    // where the focus goes once a level or the list shows: its title, or the row it came from
    const [focus, setFocus] = useState(/** @type {string | null} */ (null));
    const [query, setQuery] = useState("");
    const box = useRef(/** @type {HTMLDivElement | null} */ (null));
    const id = useId();
    const features = report.state().features;
    useLayoutEffect(() => {
        const el = box.current;
        const target = focus === "title" ? el?.querySelector(".pk-level-title") : focus ? el?.querySelector(`[data-testid="${focus}"]`) : null;
        /** @type {HTMLElement | null | undefined} */ (target)?.focus({ preventScroll: true });
    }, [level, focus]);
    const open = (/** @type {string} */ next) => {
        setLevel(next);
        setFocus("title");
    };
    const back = () => {
        setFocus(`help-${level}`);
        setLevel(null);
    };
    const words = query.trim().toLocaleLowerCase(lang);
    const shown = HELP_TOPICS.filter((topic) => offered(topic, features) && (!words || topic.question[lang].toLocaleLowerCase(lang).includes(words)));
    const shortcutsShown = !words || labels.shortcutsTitle.toLocaleLowerCase(lang).includes(words);
    const topic = HELP_TOPICS.find((x) => x.id === level);
    useEffect(() => {
        // a level: Escape goes back to the list (the popover's Escape sees it taken)
        const el = box.current;
        const onKey = (/** @type {KeyboardEvent} */ e) => {
            if (e.key === "Escape" && level && !e.defaultPrevented) {
                e.preventDefault();
                e.stopPropagation();
                back();
            }
        };
        el?.addEventListener("keydown", onKey);
        return () => el?.removeEventListener("keydown", onKey);
    });
    if (level) {
        return (
            <div ref={box} className="pk-levels pk-help" lang={lang} data-level={level} data-testid="help-panel">
                <div className="pk-level-head">
                    <button type="button" className="pk-link pk-level-back" onClick={back} aria-label={fill(labels.backTo, { name: labels.helpButton })} data-testid="help-back">
                        <Icon name="chevronRight" size={16} className="pk-flip" />
                        {labels.back}
                    </button>
                    <h3 id={`${id}-t`} className="pk-level-title" tabIndex={-1} data-testid="help-title">
                        {topic ? topic.question[lang] : labels.shortcutsTitle}
                    </h3>
                </div>
                <div className="pk-level-body pk-help-body" role="group" aria-labelledby={`${id}-t`}>
                    {topic ? <Answer topic={topic} labels={labels} t={t} lang={lang} report={report} close={close} /> : <Shortcuts labels={labels} mod={report.mod} />}
                </div>
            </div>
        );
    }
    return (
        <div ref={box} className="pk-levels pk-help" lang={lang} data-level="" data-testid="help-panel">
            <h3 id={`${id}-t`} className="pk-level-title pk-help-heading">
                {labels.helpButton}
            </h3>
            <label className="pk-search pk-level-search">
                <Icon name="search" />
                <ClearInput
                    type="search"
                    value={query}
                    placeholder={t.search}
                    onChange={setQuery}
                    clearLabel={labels.clearText}
                    aria-label={t.search}
                    aria-controls={`${id}-l`}
                    autoComplete="off"
                    data-autofocus=""
                    data-testid="help-search"
                    onKeyDown={(e) => {
                        if (e.key === "ArrowDown") {
                            e.preventDefault();
                            /** @type {HTMLElement | null | undefined} */ (box.current?.querySelector('[role="option"]'))?.focus();
                        } else if (e.key === "Enter") {
                            e.preventDefault();
                        }
                    }}
                />
            </label>
            <div className="pk-level-first pk-help-list" role="listbox" id={`${id}-l`} aria-labelledby={`${id}-t`} data-testid="help-list">
                {HELP_GROUPS.map((group) => {
                    const topics = shown.filter((x) => x.group === group);
                    return topics.length ? (
                        <div key={group} className="pk-section" role="group" aria-labelledby={`${id}-${group}`}>
                            <div className="pk-section-head" role="presentation">
                                <div className="pk-section-title" id={`${id}-${group}`}>
                                    {t.groups[group]}
                                </div>
                            </div>
                            {topics.map((x) => (
                                <Row key={x.id} text={x.question[lang]} onOpen={() => open(x.id)} testId={`help-${x.id}`} />
                            ))}
                        </div>
                    ) : null;
                })}
                {shortcutsShown ? (
                    <div className="pk-section" role="group" aria-label={labels.shortcutsTitle}>
                        <Row text={labels.shortcutsTitle} onOpen={() => open(SHORTCUTS)} testId={`help-${SHORTCUTS}`} />
                    </div>
                ) : null}
            </div>
            {shown.length || shortcutsShown ? null : (
                <p className="pk-hint pk-level-nothing" role="status" data-testid="help-nothing">
                    {t.nothing}
                </p>
            )}
        </div>
    );
}
