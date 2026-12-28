/*
 * The help's list ("How do I…?"), in its popover (a dialog): a search over the questions and a list
 * box of them in their groups, the keyboard shortcuts as its last row, and below a rule "All
 * questions", which opens every question in its group as a level of its own, then the link to the
 * documentation (`helpLink`, else `docsUrl`'s base). A question opens its answer as a level in
 * place, as a menu's topic does, with Back (to the list, or to All questions):
 * its steps, "Show me" (help-guide.jsx) and the docs page that owns the topic. Where the report has
 * nothing to show for it, one sentence says so instead of "Show me". A question of the host's own
 * (`helpTopics`) shows its answer and its link, and "Show me" where it names an element of the page
 * that is there. The list shows the host's own questions and the most asked built-in ones; the search
 * finds every question (helpList). Escape in a level goes back; on the list it closes the help.
 * Loaded with the help (help-module.js).
 */

import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ClearInput } from "./clear-input.jsx";
import { Icon } from "./icons.jsx";
import { offersUnchangedCsv } from "./export-scope.js";
import { fill } from "./labels.js";
import { useMoreBelow } from "./levels.jsx";
import { refLabel } from "./names.js";
import { sourceOf } from "./view-ops.js";
import { Shortcuts } from "./shortcuts.jsx";
import { HELP_TEXTS, helpNames, helpText } from "./help-topics.js";
import { hostElement, offered, offeredSteps, showPlan, shows } from "./help-show.js";
import { helpTopicsOf, ownCardText, textLang } from "./help-own.js";
import { helpList, helpMatch, helpSections } from "./help-search.js";
import { docsHref, helpLinkOf, onSite } from "./help-links.js";

/** The levels of the keyboard shortcuts and of All questions, beside the questions' (levelOf). */
const SHORTCUTS = "shortcuts";
const ALL = "all";

/**
 * A question's level, and its row's test id after "help-": a built-in question's id, "own-" and the
 * id for the host's own, so it meets neither the help's own levels nor its test ids (#1147).
 * @param {import("./help-topics.js").HelpTopic | import("./help-topics.js").OwnTopic} topic
 */
const levelOf = (topic) => ("own" in topic ? "own-" : "") + topic.id;

/**
 * @typedef {object} HelpReport  what the help reads of the report and does in it (helpReport)
 * @property {() => import("./help-show.js").ShowState} state
 * @property {() => HTMLElement | null} root
 * @property {(guide: import("./use-help.js").Guide | null) => void} setGuide
 * @property {string | ((id: string) => unknown) | false | undefined} docsUrl
 * @property {string} mod  "⌘" on a Mac, else "Ctrl+"
 * @property {boolean} paste  the report loads data (allowImport): Ctrl+V pastes data
 */

/**
 * Where the field list is while it does not show: in its drawer (a narrow report), on its rail.
 * @param {HTMLElement | null} root
 * @returns {"drawer" | "rail" | false}
 */
function fieldsHidden(root) {
    const list = root?.querySelector('[data-testid="field-list"]');
    if (!root || (list && shows(list))) {
        return false;
    }
    return root.dataset.pkSize === "narrow" ? "drawer" : "rail";
}

/**
 * What the help reads of the report and does in it (help-panel.jsx: HelpReport).
 * @param {import("./help-button.jsx").HelpCtx} ctx
 * @returns {HelpReport}
 */
export function helpReport({ props, bar, hidden, mod }) {
    const { view, fields, help, share, data } = props;
    const root = () => /** @type {HTMLElement | null} */ (bar.current?.closest(".pk-root") ?? null);
    const names = fields.fields.map((/** @type {{ name: string }} */ f) => f.name);
    return {
        root,
        setGuide: help.setGuide,
        docsUrl: help.docsUrl,
        mod,
        paste: Boolean(data),
        state: () => ({
            view,
            typeOf: fields.typeOf,
            fields: names,
            display: props.display ?? view.display,
            features: {
                drillDown: help.drillDown,
                save: Boolean(props.canSave),
                link: Boolean(share?.canLink),
                unchangedCsv: offersUnchangedCsv(props.dataExport?.unchangedCsv),
                import: Boolean(data),
                fullScreen: help.fullScreen,
                // the questions about a type of field: only where the data has one
                date: names.some((f) => fields.typeOf(f) === "date"),
                number: names.some((f) => fields.typeOf(f) === "number"),
                viewsInMore: hidden.has("views"),
                dataInMore: hidden.has("data"),
                startOverInMore: hidden.has("startOver"),
                // folded away (a phone folds them at first): a chip's menu is behind their heading
                zonesFolded: Boolean(root()?.querySelector('[data-testid="zone-section"]:not([data-pk-open])')),
                // the field list in its drawer (a narrow report) or folded to its rail
                fieldsHidden: fieldsHidden(root()),
                tableHidden: (props.display ?? view.display) === "chart",
                chartHidden: (props.display ?? view.display) === "table",
                // Reset greyed out: the start view shows (toolbar.jsx)
                resetOff: !props.canReset || Boolean(props.startEmpty),
                undoOff: !props.canUndo
            }
        })
    };
}

/**
 * One row of the list: a question, or the shortcuts.
 * @param {{ text: string, onOpen: () => void, testId: string, lang?: string }} props  `lang`: where the text's differs from the report's (textLang)
 */
function Row({ text, onOpen, testId, lang }) {
    // the up arrow on the first question goes back to the search
    const up = (/** @type {React.KeyboardEvent} */ e) => {
        const first = e.currentTarget.closest('[role="listbox"]')?.querySelector('[role="option"]');
        const search = /** @type {HTMLElement | null | undefined} */ (e.currentTarget.closest(".pk-help")?.querySelector("input"));
        if (e.key === "ArrowUp" && first === e.currentTarget && search) {
            e.preventDefault();
            e.stopPropagation();
            search.focus();
        }
    };
    return (
        <button type="button" role="option" aria-selected={false} tabIndex={-1} className="pk-option pk-help-row" data-pk-option="" onClick={onOpen} onKeyDown={up} data-testid={testId}>
            <span className="pk-option-text" lang={lang}>
                {text}
            </span>
            <Icon name="chevronRight" size={16} className="pk-topic-chevron" />
        </button>
    );
}

/**
 * A link to docs in a new tab: "Read more in the docs" where the topic has a link (in German marked as
 * English on the pivotkit docs, onSite), or the link below the list (`text`, `lang` where its text's
 * differs from the report's, `testId`). `labels`: the report's, for "opens in a new tab".
 * @param {{ href?: string | null, t: any, labels: any, text?: string, lang?: string, testId?: string }} props
 */
const DocsLink = ({ href, t, labels, text = t[onSite(href, __PIVOTKIT_DOCS__) ? "readMoreSite" : "readMore"], lang, testId = "help-docs" }) =>
    href ? (
        <a className="pk-link" href={href} target="_blank" rel="noopener noreferrer" lang={lang} data-testid={testId}>
            {text}
            {/* the arrow is for the eye; a screen reader hears "opens in a new tab" instead */}
            <span aria-hidden="true"> ↗</span>
            <span className="pk-sr"> {labels.newTab}</span>
        </a>
    ) : null;

/**
 * One group of the list: its heading, then its questions.
 * @param {{ section: ReturnType<typeof helpSections>[number], titleId: string, t: any, lang: "en" | "de", open: (id: string) => void }} props
 */
const Section = ({ section, titleId, t, lang, open }) => (
    <div className="pk-section" role="group" aria-labelledby={titleId}>
        <div className="pk-section-head" role="presentation">
            <div className="pk-section-title" id={titleId}>
                {typeof section.title === "string" ? t.groups[section.title] : <span lang={textLang(section.title, lang)}>{section.title[lang]}</span>}
            </div>
        </div>
        {section.topics.map((x) => (
            <Row key={x.id} text={x.question[lang]} lang={textLang(x.question, lang)} onOpen={() => open(levelOf(x))} testId={`help-${levelOf(x)}`} />
        ))}
    </div>
);

/**
 * The questions in their groups, as a list box that fades out at its edge while more lies below.
 * @param {{ sections: ReturnType<typeof helpSections>, id: string, labelledBy: string, className: string, t: any, lang: "en" | "de", open: (id: string) => void, children?: React.ReactNode }} props
 */
function Questions({ sections, id, labelledBy, className, t, lang, open, children }) {
    const moreBelow = useMoreBelow();
    return (
        <div ref={moreBelow} className={className} role="listbox" id={id} aria-labelledby={labelledBy} data-testid="help-list">
            {sections.map((section, n) => (
                <Section key={section.key} section={section} titleId={`${id}-${n}`} t={t} lang={lang} open={open} />
            ))}
            {children}
        </div>
    );
}

/**
 * A host's question: its answer as text, a paragraph per line, and its link. Where it names an
 * element of the page (`show`), "Show me" rings it and its card says ownCardText; where the element is not there, one sentence says so instead.
 * @param {{ topic: import("./help-topics.js").OwnTopic, labels: any, t: any, lang: "en" | "de", report: HelpReport, close: () => void }} props
 */
function OwnAnswer({ topic, labels, t, lang, report, close }) {
    const paragraphs = topic.answer[lang].split(/\n+/).filter((line) => line.trim());
    const [gone, setGone] = useState(false);
    const { show: own } = topic;
    const there = () => {
        const root = report.root();
        return own && root ? hostElement(root, own.target) : null;
    };
    const none = Boolean(own) && (gone || !there());
    const show = () => {
        // looked up again: the page may have taken it away while the answer showed
        if (!own || !there()) {
            setGone(true);
            return;
        }
        close();
        report.setGuide({ steps: [{ target: own.target, text: ownCardText({ ...topic, show: own }, lang), lang: textLang(own.text ?? topic.answer, lang) }], at: 0, lang });
    };
    return (
        <>
            <div className="pk-help-answer" lang={textLang(topic.answer, lang)} data-testid="help-answer">
                {paragraphs.map((line, i) => (
                    <p key={i}>{line}</p>
                ))}
            </div>
            {none ? (
                <p className="pk-hint" data-testid="help-none">
                    {t.noTarget}
                </p>
            ) : null}
            <div className="pk-help-actions">
                {own && !none ? (
                    <button type="button" className="pk-btn pk-help-show" onClick={show} data-testid="help-show">
                        {t.showMe}
                    </button>
                ) : null}
                <DocsLink href={docsHref(topic, report.docsUrl, __PIVOTKIT_DOCS__)} t={t} labels={labels} />
            </div>
        </>
    );
}

/**
 * "Show me"'s steps as the guide walks them: each with what its card says, filled with the report's
 * names (`{name}` stays: the control's own words, help-guide.jsx).
 * @param {import("./help-topics.js").HelpTopic} topic
 * @param {import("./help-show.js").ShowStep[]} steps
 * @param {Record<string, string>} names
 * @param {"en" | "de"} lang
 * @returns {import("./use-help.js").GuideStep[]}
 */
const guideSteps = (topic, steps, names, lang) => steps.map(({ say, ...step }) => ({ ...step, text: helpText(typeof say === "number" ? topic.steps[say][lang] : say[lang], names) }));

/**
 * A topic's answer: its steps as the report is now, what Show me adds first or leaves out, "Show me"
 * or why there is nothing to show, and its docs.
 * @param {{ topic: import("./help-topics.js").HelpTopic, labels: any, t: any, lang: "en" | "de", report: HelpReport, close: () => void }} props
 */
function Answer({ topic, labels, t, lang, report, close }) {
    const state = report.state();
    const plan = showPlan(topic.id, state);
    // a field's menu in the field list names the field, not its grouping ("Date", not "Date by month")
    const names = helpNames(labels, plan.field ? sourceOf(state.view, plan.field) : "…", plan.measure ? refLabel(state.view, plan.measure, labels) : "…", report.mod);
    const href = docsHref(topic, report.docsUrl, __PIVOTKIT_DOCS__);
    // why there is nothing to show, or what Show me leaves out (a link the report does not offer)
    const said = plan.none ?? plan.note;
    const show = () => {
        if (!plan.steps) {
            return;
        }
        close();
        report.setGuide({ steps: guideSteps(topic, plan.steps, names, lang), at: 0, lang });
    };
    return (
        <>
            <ol className="pk-help-steps" data-testid="help-steps">
                {offeredSteps(topic, state.features).map((s) => (
                    <li key={s.en}>{helpText(s[lang], names)}</li>
                ))}
            </ol>
            {plan.notice ? (
                <p className="pk-help-notice" data-testid="help-notice">
                    {helpText(t[plan.notice], names)}
                </p>
            ) : null}
            {said ? (
                <p className="pk-hint" data-testid={plan.none ? "help-none" : "help-note"}>
                    {helpText(t[said], names)}
                </p>
            ) : null}
            <div className="pk-help-actions">
                {plan.none ? null : (
                    <button type="button" className="pk-btn pk-help-show" onClick={show} data-testid="help-show">
                        {t.showMe}
                    </button>
                )}
                <DocsLink href={href} t={t} labels={labels} />
            </div>
        </>
    );
}

/**
 * The help: its list, All questions, a topic's answer or the shortcuts.
 * @param {{ labels: any, ctx: import("./help-button.jsx").HelpCtx, close: () => void }} props  labels: the report's, with the menus' texts
 */
export function HelpPanel({ labels, ctx, close }) {
    const report = helpReport(ctx);
    const lang = labels.lang === "de" ? "de" : "en";
    const t = HELP_TEXTS[lang];
    const [level, setLevel] = useState(/** @type {string | null} */ (null));
    // the level a question was opened from: All questions, or the list (null)
    const [from, setFrom] = useState(/** @type {string | null} */ (null));
    // where the focus goes once a level or the list shows: its title, or the row it came from
    const [focus, setFocus] = useState(/** @type {string | null} */ (null));
    const [query, setQuery] = useState("");
    const box = useRef(/** @type {HTMLDivElement | null} */ (null));
    const id = useId();
    const features = report.state().features;
    // checked once per helpTopics, not on every key typed into the search
    const input = ctx.props.help.topics;
    const topics = useMemo(() => helpTopicsOf(input), [input]);
    useLayoutEffect(() => {
        const el = box.current;
        const target = focus === "title" ? el?.querySelector(".pk-level-title") : focus ? el?.querySelector(`[data-testid="${focus}"]`) : null;
        /** @type {HTMLElement | null | undefined} */ (target)?.focus({ preventScroll: true });
    }, [level, focus]);
    const open = (/** @type {string} */ next) => {
        setFrom(level === ALL ? ALL : null);
        setLevel(next);
        setFocus("title");
    };
    const back = () => {
        // a question opened from All questions goes back there; All questions to the list
        const to = level === ALL ? null : from;
        setFocus(`help-${level}`);
        setFrom(null);
        setLevel(to);
    };
    const shown = topics.filter((x) => "own" in x || offered(x, features));
    const list = helpList(shown, query, lang);
    const shortcutsShown = helpMatch(labels.shortcutsTitle, query, lang);
    // the link to the documentation below the list, by helpLink, else docsUrl (#1132)
    const link = helpLinkOf(ctx.props.help.link, report.docsUrl, lang, __PIVOTKIT_DOCS__);
    const topic = topics.find((x) => levelOf(x) === level);
    // a question the host took away while it was open: back to the list
    if (level && level !== SHORTCUTS && level !== ALL && !topic) {
        setLevel(null);
    }
    useEffect(() => {
        // a level: Escape goes back (the popover's Escape sees it taken)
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
        const title = level === ALL ? t.all : topic ? topic.question[lang] : labels.shortcutsTitle;
        const titleLang = topic ? textLang(topic.question, lang) : undefined;
        return (
            <div ref={box} className="pk-levels pk-help" lang={lang} data-level={level} data-testid="help-panel">
                <div className="pk-level-head">
                    <button type="button" className="pk-link pk-level-back" onClick={back} aria-label={fill(labels.backTo, { name: from === ALL ? t.all : labels.helpButton })} data-testid="help-back">
                        <Icon name="chevronRight" size={16} className="pk-flip" />
                        {labels.back}
                    </button>
                    <h3 id={`${id}-t`} className="pk-level-title" lang={titleLang} tabIndex={-1} data-testid="help-title">
                        {title}
                    </h3>
                </div>
                {level === ALL ? (
                    <Questions sections={helpSections(shown)} id={`${id}-l`} labelledBy={`${id}-t`} className="pk-level-body pk-help-list" t={t} lang={lang} open={open} />
                ) : (
                    <div className="pk-level-body pk-help-body" role="group" aria-labelledby={`${id}-t`}>
                        {!topic ? <Shortcuts labels={labels} mod={report.mod} paste={report.paste} /> : "own" in topic ? <OwnAnswer key={topic.id} topic={topic} labels={labels} t={t} lang={lang} report={report} close={close} /> : <Answer topic={topic} labels={labels} t={t} lang={lang} report={report} close={close} />}
                    </div>
                )}
            </div>
        );
    }
    return (
        <div ref={box} className="pk-levels pk-help" lang={lang} data-level="" data-testid="help-panel">
            <FirstLevel labels={labels} t={t} lang={lang} id={id} query={query} setQuery={setQuery} list={list} shortcuts={shortcutsShown} count={shown.length} open={open} />
            <DocsLink href={link?.href} t={t} labels={labels} text={link?.text} lang={link?.lang} testId="help-link" />
        </div>
    );
}

/**
 * The help's first level: its title, the search, the questions asked most (or those found) with the
 * shortcuts, the way out of a search that finds nothing, and All questions below a rule.
 * @param {{ labels: any, t: any, lang: "en" | "de", id: string, query: string, setQuery: (q: string) => void,
 *   list: ReturnType<typeof helpList>, shortcuts: boolean, count: number, open: (id: string) => void }} props
 *   `count`: how many questions All questions holds
 */
function FirstLevel({ labels, t, lang, id, query, setQuery, list, shortcuts, count, open }) {
    return (
        <>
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
                            /** @type {HTMLElement | null | undefined} */ (e.currentTarget.closest(".pk-help")?.querySelector("[data-pk-option]"))?.focus();
                        } else if (e.key === "Enter") {
                            e.preventDefault();
                        }
                    }}
                />
            </label>
            <Questions sections={list.sections} id={`${id}-l`} labelledBy={`${id}-t`} className="pk-level-first pk-help-list" t={t} lang={lang} open={open}>
                {shortcuts ? (
                    <div className="pk-section" role="group" aria-label={labels.shortcutsTitle}>
                        <Row text={labels.shortcutsTitle} onOpen={() => open(SHORTCUTS)} testId={`help-${SHORTCUTS}`} />
                    </div>
                ) : null}
            </Questions>
            {list.sections.length || shortcuts ? null : (
                <div className="pk-level-nothing">
                    <p className="pk-hint" role="status" data-testid="help-nothing">
                        {t.nothing}
                    </p>
                    <button
                        type="button"
                        className="pk-link"
                        onClick={(e) => {
                            setQuery("");
                            /** @type {HTMLElement | null | undefined} */ (e.currentTarget.closest(".pk-help")?.querySelector("input"))?.focus();
                        }}
                        data-testid="help-clear"
                    >
                        {t.clear}
                    </button>
                </div>
            )}
            {/* every question, in its group: not a question itself, so outside the list box, below a rule */}
            {list.more && !query.trim() ? (
                <button type="button" className="pk-help-all" data-pk-option="" tabIndex={-1} onClick={() => open(ALL)} data-testid="help-all">
                    <Icon name="rows" size={16} />
                    <span className="pk-help-all-text">{t.all}</span>
                    <span className="pk-help-all-count" aria-hidden="true">
                        {count}
                    </span>
                    <span className="pk-sr">{` (${count})`}</span>
                    <Icon name="chevronRight" size={16} className="pk-topic-chevron" />
                </button>
            ) : null}
        </>
    );
}
