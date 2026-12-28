/*
 * The toolbar, what applies to the whole report: Undo, Redo, Start over (Reset to the start view,
 * New, an empty report), the name of the view loaded (with a mark while it has unsaved changes, next
 * to Views), Data (with allowImport: where the data comes from and loading a file, with a dot while a
 * file's data is shown), Views (Save and Save as; the saved views and sharing: link, JSON, file),
 * Export, More and the help's "How do I…?" (help-button.jsx). (Table and Chart are tabs on the result
 * with their settings, view-tabs.jsx; Swap rows and columns sits with the zones.) Every button keeps
 * its text. More is always there: its first entry is the help (with the report's help, its group of
 * tips and help; else Help, a level with the tips' switches and the keyboard shortcuts). When the
 * report is too narrow for every button, the help's button shows its "?" alone first, then the less
 * used ones move into More below its help (OVERFLOW_ORDER), only those the room left cannot hold,
 * measured with the texts shown; More holds them as rows (MORE_GROUPS), each opening the button's own
 * menu in a level of More. Undo with Redo, Export and More always stay; where they and the "?" do not
 * fit one line with their texts but do without, Undo and Redo show their icons alone, their names as
 * name and tooltip.
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useIsoLayoutEffect } from "./iso.js";
import { Icon } from "./icons.jsx";
import { MenuPanel } from "./lazy-menus.jsx";
import { MenuButton, Option } from "./popover.jsx";
import { MORE_GROUPS, OVERFLOW_ORDER, TOOLBAR_ROOM, toolbarFit, toolbarRoom, toolbarTexts } from "./overflow.js";
import { HelpButton, HelpLater } from "./help-button.jsx";
import { activeIn, focusReportOf, useModKeys } from "./dom.js";
import { plural } from "./labels.js";
import { startOverStep } from "./start-over.js";

/**
 * @param {{ icon: any, label: string, onClick: () => void, disabled?: boolean, testId?: string, shortcut?: string, keys?: string, bare?: boolean }} props
 *   `shortcut` as shown, `keys` as aria-keyshortcuts names them; `bare`: its icon alone, `label` its
 *   name and (with the shortcut) its tooltip
 */
function TextButton({ icon, label, onClick, disabled, testId, shortcut, keys, bare = false }) {
    const button = useRef(/** @type {HTMLButtonElement | null} */ (null));
    // a step that leaves the button disabled while it has the focus (Undo with no step left, by a click,
    // Enter or Ctrl+Z): the focus moves to the report before the browser drops it to the page
    useIsoLayoutEffect(() => {
        if (disabled && activeIn(button.current) === button.current) {
            focusReportOf(button.current);
        }
    });
    return (
        <button ref={button} type="button" className={`pk-btn${bare ? " pk-btn-bare" : ""}`} onClick={onClick} disabled={disabled} title={shortcut ? `${label} (${shortcut})` : bare ? label : undefined} aria-label={bare ? label : undefined} aria-keyshortcuts={keys} data-testid={testId}>
            <Icon name={icon} />
            {bare ? null : <span className="pk-btn-text">{label}</span>}
        </button>
    );
}

/** A canvas for measuring texts, made once. @type {CanvasRenderingContext2D | null | undefined} */
let measuring;

/** The font of an element for the canvas (Firefox gives no `font` shorthand in the computed style). */
const fontOf = (style) => `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;

/**
 * What was measured of the toolbar's buttons as last drawn, kept for when they show otherwise:
 * `alone` the help's button with its "?" alone, `bare` Undo with its icon alone; `text` and `icon`
 * what Undo has around its text and around its icon alone, measured while it shows its text. A zoom
 * while Undo is bare keeps the old values until it shows its text again.
 * @typedef {{ alone?: number, bare?: number, text?: number, icon?: number }} Drawn
 */

/**
 * The room (px) a loaded view's name keeps on the toolbar's line: its least width and the gap after
 * it. Every fit decision counts it, so buttons go to More before the name would push them off.
 * @param {HTMLElement} el  the toolbar
 */
function nameRoom(el) {
    const name = el.querySelector("[data-testid='view-name']");
    return name ? (parseFloat(getComputedStyle(name).minWidth) || 0) + (parseFloat(getComputedStyle(el).columnGap) || 0) : 0;
}

/**
 * The room (px) of each part of the toolbar, measured: its texts in the report's language, in the
 * font the toolbar is drawn in, plus what the buttons on screen have around their text. Null where
 * the browser cannot measure (then overflowHidden's estimate in em applies).
 * @param {HTMLElement} el  the toolbar
 * @param {ReturnType<typeof toolbarTexts>} texts
 * @param {Drawn} drawn  kept from one measuring to the next
 */
function measuredRoom(el, texts, drawn) {
    const doc = el.ownerDocument;
    if (measuring === undefined) {
        try {
            measuring = doc.createElement("canvas").getContext("2d");
        } catch {
            measuring = null;
        }
    }
    const undo = el.querySelector("[data-testid='undo']");
    const menu = el.querySelector("[data-testid='export']");
    const textOf = (node) => node?.querySelector(".pk-btn-text");
    // Undo with its icon alone: what it has around its text as measured before, while it showed it
    if (!measuring || !undo || !menu || !textOf(menu) || (!textOf(undo) && drawn.text === undefined)) {
        return null;
    }
    const view = doc.defaultView;
    if (!view) {
        return null;
    }
    const font = fontOf(view.getComputedStyle(/** @type {Element} */ (textOf(menu))));
    const ctx = measuring;
    const measure = (text) => {
        ctx.font = font;
        return ctx.measureText(text).width;
    };
    const w = (node) => node.getBoundingClientRect().width;
    const tw = (node) => (node ? node.getBoundingClientRect().width : 0);
    const own = view.getComputedStyle(undo);
    // the help's button showing its "?" alone: measured as it is, and kept for when it shows its text
    const help = el.querySelector("[data-testid='help']");
    if (help && !textOf(help)) {
        drawn.alone = help.getBoundingClientRect().width;
    }
    if (textOf(undo)) {
        drawn.text = w(undo) - tw(textOf(undo));
        // a button with its icon alone: without the room between icon and text
        drawn.icon = drawn.text - (parseFloat(own.columnGap) || 0);
    } else {
        drawn.bare = w(undo);
    }
    const chrome = {
        text: /** @type {number} */ (drawn.text),
        menu: w(menu) - tw(textOf(menu)),
        // at least its least width
        icon: drawn.icon,
        least: parseFloat(own.minWidth) || 0,
        alone: drawn.alone,
        bare: drawn.bare,
        // one more px per part: text widths are fractional, the buttons round them
        gap: (parseFloat(view.getComputedStyle(el).columnGap) || 0) + 1
    };
    return toolbarRoom(texts, measure, chrome);
}

/**
 * Whether the toolbar's parts overflow one line. A toolbar on two lines is measured without its class
 * for that (pk-wrap), put back at once: nothing is drawn in between, and no part is rendered anew, so
 * a button keeps its focus.
 * @param {HTMLElement} el  the toolbar
 */
function overflowsOneLine(el) {
    const wrapped = el.classList.contains("pk-wrap");
    el.classList.remove("pk-wrap");
    const over = el.scrollWidth > el.clientWidth + 1;
    if (wrapped) {
        el.classList.add("pk-wrap");
    }
    return over;
}

/**
 * Which entries of OVERFLOW_ORDER are in "More", whether the help's button shows its "?" alone and
 * whether Undo and Redo show their icons alone: toolbarFit() of the toolbar's width and the room of
 * its parts with the texts shown (measuredRoom); then one step more at a time, only while the buttons
 * still do not fit (a font that came later, the name of a loaded view): the help's button short
 * first, then more of the entries, in the order. Undo and Redo go bare only as toolbarFit() says,
 * where that is enough for one line. Measured again when the width or the texts change.
 * While a menu of a toolbar button is open (aria-expanded), nothing moves: a change of the width or
 * the texts (another language) waits until it closes, so an open menu keeps its button, its place
 * and its focus; so does a button's menu shown in "More".
 * `wrap`: everything that can move is in "More", the help's button is short, and the toolbar still
 * does not fit on one line: two lines. The name of a loaded view keeps at least 4em, so a long name
 * can force them. Always measured as one line (overflowsOneLine), so it changes only when the answer
 * does.
 * @param {React.RefObject<HTMLElement | null>} ref
 * @param {string} key  changes when the room the parts take changes without the toolbar's width:
 *   another language, another size, the name of a loaded view coming or going, a mark on More
 * @param {boolean} narrow  the report is narrow (the Fields button is in the toolbar)
 * @param {string[]} present  the entries of OVERFLOW_ORDER this toolbar has
 * @param {ReturnType<typeof toolbarTexts>} texts
 * @param {boolean} help  the help's button is in the toolbar
 * @returns {{ hidden: string[], short: boolean, bare: boolean, wrap: boolean }}
 */
function useOverflow(ref, key, narrow, present, texts, help) {
    const [decided, setDecided] = useState(/** @type {ReturnType<typeof toolbarFit>} */ ({ hidden: [], short: false, bare: false }));
    // a new decision, each one counted: what was measured on the layout before it does not carry over
    const [measure, setMeasure] = useState(0);
    // how many more steps than decided, because the toolbar still does not fit: the help's button
    // short first, then those shown, in the order. They count only for the decision they were
    // measured at, so a step measured in the same commit as a new decision never adds to it.
    const [steps, setSteps] = useState({ at: 0, extra: 0 });
    const extra = steps.at === measure ? steps.extra : 0;
    // nothing left to move and one line still too narrow: two lines
    const [wrap, setWrap] = useState(false);
    const [lastKey, setLastKey] = useState(key);
    const latest = useRef({ texts, present, help });
    // a decision that waits for an open menu to close
    const waiting = useRef(false);
    // the buttons as last drawn (measuredRoom)
    const drawn = useRef(/** @type {Drawn} */ ({}));
    // before the effect below, which reads it
    useIsoLayoutEffect(() => {
        latest.current = { texts, present, help };
    });
    const isOpen = (/** @type {HTMLElement} */ el) => Boolean(el.querySelector('[aria-expanded="true"]'));
    if (key !== lastKey) {
        setLastKey(key);
        setMeasure((m) => m + 1);
    }
    useIsoLayoutEffect(() => {
        const el = ref.current;
        if (!el || typeof ResizeObserver !== "function") {
            return undefined;
        }
        let width = -1;
        const decide = () => {
            if (isOpen(el)) {
                waiting.current = true;
                return;
            }
            waiting.current = false;
            const em = parseFloat(getComputedStyle(el).fontSize) || 14;
            const { texts: now, present: own, help: withHelp } = latest.current;
            const room = measuredRoom(el, now, drawn.current) ?? TOOLBAR_ROOM;
            const named = nameRoom(el);
            setDecided(toolbarFit(room === TOOLBAR_ROOM ? (width - named) / em : width - named, narrow, own, room, withHelp));
            setMeasure((m) => m + 1);
        };
        const ro = new ResizeObserver(([entry]) => {
            // the width only: the toolbar's own height changes when it wraps, and must not start over
            const w = Math.round(entry.contentRect.width);
            if (w !== width) {
                width = w;
                decide();
            }
        });
        // before the first paint: the buttons never show in the toolbar for a frame and then move
        width = Math.round(el.getBoundingClientRect().width);
        decide();
        ro.observe(el);
        // a menu of the toolbar closed: what waited for it is decided now
        const mo = typeof MutationObserver === "function" ? new MutationObserver(() => waiting.current && decide()) : null;
        mo?.observe(el, { subtree: true, attributes: true, attributeFilter: ["aria-expanded"] });
        // a web font that arrives later draws the texts wider or narrower
        let live = true;
        el.ownerDocument.fonts?.ready.then(() => live && width >= 0 && decide(), () => undefined);
        return () => {
            live = false;
            ro.disconnect();
            mo?.disconnect();
        };
        // the help's button going short or back, Undo and Redo going bare or back: decided again,
        // with the buttons measured as they are drawn
    }, [ref, narrow, key, decided.short, decided.bare]);
    const order = OVERFLOW_ORDER.filter((id) => present.includes(id));
    const shown = order.filter((id) => !decided.hidden.includes(id));
    // the first extra step makes the help's button short, where it is there and has its text
    const shortStep = help && !decided.short ? 1 : 0;
    const more = shown.slice(0, Math.max(0, extra - shortStep));
    const stepCount = shortStep + shown.length;
    useIsoLayoutEffect(() => {
        const el = ref.current;
        if (!el || isOpen(el)) {
            return;
        }
        const over = overflowsOneLine(el);
        if (over && extra < stepCount) {
            setSteps({ at: measure, extra: extra + 1 });
        } else {
            setWrap(over);
        }
    }, [ref, extra, measure, key, stepCount]);
    return {
        hidden: order.filter((id) => decided.hidden.includes(id) || more.includes(id)),
        short: decided.short || (shortStep > 0 && extra > 0),
        bare: decided.bare,
        wrap
    };
}

/**
 * The name of the view loaded, next to Views (before Export while Views is in "More"); it takes the
 * room left and is cut with "…"; a click opens Views (Save is one click more, also on a phone, where
 * "More" opens at Views). With a mark while the view has unsaved changes. Its place differs on one line
 * and on two, and the order to Tab through follows the order on screen: going to its other place it
 * is drawn anew there (a key for each place), and takes its focus along (`focus`, useViewNameAt).
 * @param {{ view: { name: string, changed: boolean }, labels: any, mark: (testId: string) => React.ReactNode, onOpen: () => void, focus: { current: boolean } }} props
 */
function ViewName({ view, labels, mark, onOpen, focus }) {
    const button = useRef(/** @type {HTMLButtonElement | null} */ (null));
    useIsoLayoutEffect(() => {
        if (focus.current) {
            button.current?.focus({ preventScroll: true });
        }
        // runs before the button leaves the page, while it still has the focus
        return () => {
            focus.current = activeIn(button.current) === button.current;
        };
    }, [focus]);
    return (
        <button ref={button} type="button" className="pk-view-name" aria-haspopup="dialog" title={view.changed ? `${view.name} (${labels.unsavedChanges})` : view.name} onClick={onOpen} data-testid="view-name">
            <span className="pk-view-name-text">{view.name}</span>
            {view.changed ? mark("view-changed") : null}
        </button>
    );
}

/**
 * What changes the room the toolbar's parts take without changing its width (useOverflow's `key`):
 * one named part per input.
 * @param {{ labels: any, size: string, present: string[], help: { inToolbar: boolean }, loadedView: { changed: boolean } | null | undefined, data: { loaded?: boolean } | null | undefined }} parts
 */
function roomKeyOf({ labels, size, present, help, loadedView, data }) {
    return JSON.stringify({
        lang: labels.lang,
        texts: [labels.undo, labels.more, labels.helpButton],
        size,
        present,
        helpInToolbar: help.inToolbar,
        // the name of a loaded view keeps at least 4em
        name: Boolean(loadedView),
        // a mark widens More: unsaved changes while Views is in More, a file's data while Data is. Both
        // flags count, as whether their button is in More is what this key decides again
        changed: Boolean(loadedView?.changed),
        loaded: Boolean(data?.loaded)
    });
}

/**
 * Puts the name of the loaded view into the toolbar: once in its place on one line, once in its place
 * on two lines, each with a key of its own. When the toolbar switches, the name leaves one place and
 * comes into the other in the same render. If it had the focus, it gets it back in its new place.
 * The flag that carries the focus is cleared after every render, so it never reaches a later one.
 * @param {{ name: string, changed: boolean } | null | undefined} view
 * @param {{ labels: any, mark: (testId: string) => React.ReactNode, onOpen: () => void }} props
 * @returns {(place: string) => React.ReactNode}  the name for a place ("name-line", "name-wrap"), or nothing without a loaded view
 */
function useViewNameAt(view, props) {
    const focus = useRef(false);
    useIsoLayoutEffect(() => {
        focus.current = false;
    });
    return (/** @type {string} */ place) => (view ? <ViewName key={place} view={view} focus={focus} {...props} /> : null);
}

/**
 * Opens Views (`open`): its button, or "More" at Views while Views is in there; also when a tip asks
 * for it (`request`, a new number), after the render, so the button is there. A menu open already
 * stays as it is. `moreAt` is the level "More" opens at next, until `started` says it showed or More
 * closes.
 * @param {number} request
 * @param {boolean} inMore  Views is in "More"
 * @param {{ more: React.RefObject<HTMLButtonElement | null>, views: React.RefObject<HTMLButtonElement | null> }} buttons
 */
function useOpenViews(request, inMore, buttons) {
    const moreAt = useRef(/** @type {string | null} */ (null));
    const open = () => {
        const button = (inMore ? buttons.more : buttons.views).current;
        if (button && button.getAttribute("aria-expanded") !== "true") {
            moreAt.current = inMore ? "views" : null;
            button.click();
            if (inMore && typeof MutationObserver === "function") {
                // More closed before its level showed (its menus still loading): the next open starts at its first level
                const closed = new MutationObserver(() => {
                    if (button.getAttribute("aria-expanded") !== "true") {
                        moreAt.current = null;
                        closed.disconnect();
                    }
                });
                closed.observe(button, { attributes: true, attributeFilter: ["aria-expanded"] });
            }
        }
    };
    const [seenRequest, setSeenRequest] = useState(request);
    const [openFor, setOpenFor] = useState(0);
    if (request !== seenRequest) {
        setSeenRequest(request);
        setOpenFor(request);
    }
    const latest = useRef(open);
    useIsoLayoutEffect(() => {
        latest.current = open;
    });
    useEffect(() => {
        if (openFor > 0) {
            latest.current();
        }
    }, [openFor]);
    return {
        open,
        moreAt: () => moreAt.current,
        started: () => {
            moreAt.current = null;
        }
    };
}

/**
 * Start over's two actions, in its menu and in its level of More: each says what it does, or, while it
 * does nothing, why. Reset is off where it would do what New does (the start view is the empty
 * report); the whole menu is off where neither does anything (start-over.js).
 * @param {{ labels: any, canReset: boolean, startEmpty: boolean, empty: boolean, onReset: () => void, onNew: () => void }} props
 * @returns {{ choices: import("./menu-topics.js").Choice[], off: string | undefined }}  off: why the menu is off
 */
function startOverMenu({ labels, canReset, startEmpty, empty, onReset, onNew }) {
    const step = startOverStep({ canReset, startEmpty, empty });
    const resetWhy = step === "reset" ? undefined : !canReset ? labels.resetAlready : labels.resetStartEmpty;
    return {
        choices: [
            { id: "reset", testId: "reset", icon: "reset", text: labels.reset, note: labels.resetHint, disabled: Boolean(resetWhy), reason: resetWhy, closes: true, run: onReset },
            { id: "new-report", testId: "new-report", icon: "newFile", text: labels.newEmpty, note: labels.newHint, disabled: empty, reason: labels.newAlready, closes: true, run: onNew }
        ],
        off: step ? undefined : labels.newAlready
    };
}

/** @typedef {ReturnType<typeof import("./use-saved-views.js").useSavedViews>} SavedViews */
/** @typedef {ReturnType<typeof import("./use-export.js").useExport>} Exporting */

/**
 * ReportToolbar gets the switches for tips and explanations from useDismissed.
 * @typedef {ReturnType<typeof import("./use-dismissed.js").useDismissed>["toolbar"] & {
 *   view: import("pivotkit-core").View, labels: import("./labels.js").UiLabels, size: string, display: string, empty: boolean,
 *   canUndo: boolean, canRedo: boolean, canReset: boolean, startEmpty: boolean,
 *   onUndo: () => void, onRedo: () => void, onReset: () => void, onNew: () => void, onShowFields: () => void,
 *   loadedView: { name: string, changed: boolean } | null, templates: SavedViews["entries"], templateActions: SavedViews["actions"],
 *   onLoadTemplate: (entry: import("./templates.js").TemplateEntry) => void, viewsRequest: number, canSave: boolean,
 *   share: import("./share-actions.js").ShareContext, chartState: ReturnType<typeof import("./use-chart-state.js").useChartState>["state"],
 *   onExport: Exporting["run"], prepareExport: Exporting["prepare"], dataExport: Exporting["context"],
 *   help: ReturnType<typeof import("./use-help.js").useHelp>, fields: ReturnType<typeof import("./use-fields.js").useFields>,
 *   data: { loaded: boolean, name: string | null, rows: number, locale: string, panel: (close: () => void) => React.ReactNode } | null
 * }} ToolbarProps
 */

/** @param {ToolbarProps} props */
export function Toolbar(props) {
    const { view, labels, size, canUndo, canRedo, canReset, startEmpty, onUndo, onRedo, onReset, onNew, loadedView, empty, templates, onLoadTemplate, templateActions, onExport, chartState, onShowFields, share } = props;
    const tips = { controls: props.tipsControls, on: props.tipsOn, onOn: props.onTipsOn, canReset: props.canResetTips, onReset: props.onResetTips };
    const bar = useRef(/** @type {HTMLDivElement | null} */ (null));
    const more = useRef(/** @type {HTMLButtonElement | null} */ (null));
    const viewsButton = useRef(/** @type {HTMLButtonElement | null} */ (null));
    // the Data menu (allowImport): its panel, the data shown (its name and rows) and whether a file's data is shown (the dot)
    const data = props.data;
    // every text a part of the toolbar can show in the report's language
    const texts = useMemo(() => toolbarTexts(labels), [labels]);
    const [mod, aria] = useModKeys(labels.ctrlKey);
    const panels = {
        // the panels load with the chip menus (menus.js), on demand
        views: (close) => <MenuPanel name="ViewsPanel" loadingText={labels.loadingMenu} props={{ templates, labels, onLoad: onLoadTemplate, actions: templateActions, close, share }} />,
        data: (close) => data?.panel(close)
    };
    // the dot while a file's data is shown (dot() below), with its words for a screen reader
    const loadedMark = (testId) => (data?.loaded ? dot(testId, labels.dataLoaded) : null);
    const startOver = startOverMenu({ labels, canReset, startEmpty, empty, onReset, onNew });
    /**
     * Every action that can move into "More", defined once: its button in the toolbar, and its row in
     * More (menu-topics.js: MovedButton), whose level shows the same menu as the button. `place` is the
     * group of the toolbar it stands in.
     * @type {Record<string, { place: "history" | "end", button: () => React.ReactNode, more: import("./menu-topics.js").MovedButton }>}
     */
    const actions = {
        startOver: {
            place: "history",
            button: () => (
                <MenuButton key="startOver" label={labels.startOver} icon="reset" text={labels.startOver} testId="start-over" arrowOpens off={startOver.off}>
                    {(close) =>
                        startOver.choices.map((c) => (
                            <Option key={c.id} inMenu icon={c.icon} hint={c.note} disabled={c.disabled} reason={c.reason} onSelect={() => { close(); c.run?.(); }} testId={c.testId}>
                                {c.text}
                            </Option>
                        ))
                    }
                </MenuButton>
            ),
            // nothing to reset: the row says so
            more: { id: "startOver", title: labels.startOver, icon: "reset", testId: "more-start-over", kind: "menu", choices: startOver.choices, state: (l) => (canReset ? null : l.atStartView), words: true }
        },
        ...(data
            ? {
                  data: {
                      place: /** @type {const} */ ("end"),
                      button: () => (
                          <MenuButton key="data" label={labels.data} icon="file" text={labels.data} role="dialog" align="end" testId="data" mark={loadedMark("data-loaded")}>
                              {panels.data}
                          </MenuButton>
                      ),
                      more: {
                          id: "data",
                          title: labels.data,
                          icon: "file",
                          testId: "more-data",
                          kind: /** @type {const} */ ("panel"),
                          panel: panels.data,
                          // the data shown: its name and rows, the mark while it is a file's
                          state: (l) => [data.name, plural(l.rowsCount, data.rows, { lang: l.lang, locale: data.locale })].filter(Boolean).join(" · "),
                          changed: data.loaded,
                          changedWord: (l) => l.dataLoaded
                      }
                  }
              }
            : {}),
        views: {
            place: "end",
            button: () => (
                <MenuButton key="views" label={labels.views} icon="bookmark" text={labels.views} role="dialog" align="end" testId="views" buttonRef={viewsButton}>
                    {panels.views}
                </MenuButton>
            ),
            // the view loaded, the mark while it has unsaved changes
            more: { id: "views", title: labels.views, icon: "bookmark", testId: "more-views", kind: "nested", panel: panels.views, state: (l) => loadedView?.name ?? l.noViewLoaded, words: !loadedView, changed: Boolean(loadedView?.changed), changedWord: (l) => l.unsavedChanges }
        }
    };
    // the order of the table is the order in the toolbar
    const ORDER = Object.keys(actions);
    // the entries of OVERFLOW_ORDER this toolbar has (no Data button without allowImport: its place costs nothing)
    const present = OVERFLOW_ORDER.filter((id) => ORDER.includes(id));
    const help = props.help;
    const fit = useOverflow(bar, roomKeyOf({ labels, size, present, help, loadedView, data }), size === "narrow", present, texts, help.inToolbar);
    const hidden = new Set(fit.hidden);
    const helpCtx = { props, bar, more, hidden, mod };
    const opening = useOpenViews(props.viewsRequest ?? 0, hidden.has("views"), { more, views: viewsButton });
    const buttons = (place) => ORDER.filter((id) => actions[id].place === place && !hidden.has(id)).map((id) => actions[id].button());
    // a dot with its words for a screen reader: unsaved changes (after the name, and on "More" while
    // Views is in there), a file's data shown (on Data, and on "More" while Data is in there)
    const dot = (testId, text) => (
        <span className="pk-view-changed" data-testid={testId}>
            <span className="pk-sr">{text}</span>
        </span>
    );
    const changedMark = (testId) => dot(testId, labels.unsavedChanges);
    const nameAt = useViewNameAt(loadedView, { labels, mark: changedMark, onOpen: opening.open });
    const end = buttons("end");
    const at = hidden.has("views") ? end.length : end.length - 1;
    const wrap = fit.wrap;
    // More, below Help: a row for each button that moved, in the groups of MORE_GROUPS, a rule above each
    const moved = MORE_GROUPS.flatMap((group) => group.flatMap((id) => (hidden.has(id) && actions[id] ? [actions[id].more] : [])).map((m, at) => ({ ...m, rule: at === 0 })));
    return (
        <div className={`pk-toolbar${wrap ? " pk-wrap" : ""}`} role="toolbar" aria-label={labels.toolbar} ref={bar} data-overflow={hidden.size}>
            {size === "narrow" ? (
                <button type="button" className="pk-btn" onClick={onShowFields} data-testid="show-fields" data-pk-opener="fields">
                    <Icon name="panel" />
                    <span className="pk-btn-text">{labels.showFields}</span>
                </button>
            ) : null}
            {/* Undo and Redo stay together, also when the toolbar wraps */}
            <span className="pk-toolbar-pair">
                <TextButton icon="undo" label={labels.undo} onClick={onUndo} disabled={!canUndo} testId="undo" shortcut={`${mod}Z`} keys={`${aria}Z`} bare={fit.bare} />
                <TextButton icon="redo" label={labels.redo} onClick={onRedo} disabled={!canRedo} testId="redo" shortcut={`${mod}⇧Z`} keys={`${aria}Shift+Z`} bare={fit.bare} />
            </span>
            {buttons("history")}
            <span className="pk-grow" />
            {end.slice(0, at)}
            {wrap ? null : nameAt("name-line")}
            {end.slice(at)}
            {/* a dialog that holds a menu in levels, as More; it loads with the menus */}
            <MenuButton label={labels.exportLabel} icon="download" text={labels.exportLabel} role="dialog" align="end" testId="export">
                {(close) => <MenuPanel name="ExportPanel" loadingText={labels.loadingMenu} props={{ labels, onExport, chartState, display: props.display ?? view.display, empty, dataExport: props.dataExport, prepare: props.prepareExport, close }} />}
            </MenuButton>
            {/* always here: Help first (a level), then a row for each button that moved; it loads with the menus */}
            <MenuButton label={labels.more} icon="more" text={labels.more} role="dialog" align="end" testId="more" buttonRef={more} arrowOpens mark={hidden.has("views") && loadedView?.changed ? changedMark("more-changed") : hidden.has("data") ? loadedMark("more-loaded") : null}>
                {(close) => <MenuPanel name="MorePanel" loadingText={labels.loadingMenu} props={{ labels, tips, mod, paste: Boolean(data), explain: props.explain, help: help.more, close, moved, start: opening.moreAt(), onStart: opening.started }} />}
            </MenuButton>
            {help.inToolbar ? <HelpButton labels={labels} short={fit.short} ctx={helpCtx} /> : null}
            <HelpLater ctx={helpCtx} />
            {/* a toolbar in two lines (a phone): the name last, in the room left on its line */}
            {wrap ? nameAt("name-wrap") : null}
        </div>
    );
}
