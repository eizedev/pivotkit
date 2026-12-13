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
 * measured with the texts shown; More holds them in groups (MORE_GROUPS), Start over's two actions as
 * entries of their own. Undo with Redo, Export and More always stay, with their text.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useIsoLayoutEffect } from "./iso.js";
import { Icon } from "./icons.jsx";
import { MenuPanel } from "./lazy-menus.jsx";
import { Group, MenuButton, Option, Popover } from "./popover.jsx";
import { MORE_GROUPS, OVERFLOW_ORDER, TOOLBAR_ROOM, toolbarFit, toolbarRoom, toolbarTexts } from "./overflow.js";
import { HelpButton, HelpLater } from "./help-button.jsx";
import { activeIn, ariaModKey, focusReportOf, modKey } from "./dom.js";

/** @param {{ icon: any, label: string, onClick: () => void, disabled?: boolean, testId?: string, shortcut?: string, keys?: string }} props  `shortcut` as shown, `keys` as aria-keyshortcuts names them */
function TextButton({ icon, label, onClick, disabled, testId, shortcut, keys }) {
    const button = useRef(/** @type {HTMLButtonElement | null} */ (null));
    // a step that leaves the button disabled while it has the focus (Undo with no step left, by a click,
    // Enter or Ctrl+Z): the focus moves to the report before the browser drops it to the page
    useIsoLayoutEffect(() => {
        if (disabled && activeIn(button.current) === button.current) {
            focusReportOf(button.current);
        }
    });
    return (
        <button ref={button} type="button" className="pk-btn" onClick={onClick} disabled={disabled} title={shortcut ? `${label} (${shortcut})` : undefined} aria-keyshortcuts={keys} data-testid={testId}>
            <Icon name={icon} />
            <span className="pk-btn-text">{label}</span>
        </button>
    );
}

/** A canvas for measuring texts, made once. @type {CanvasRenderingContext2D | null | undefined} */
let measuring;

/** The font of an element for the canvas (Firefox gives no `font` shorthand in the computed style). */
const fontOf = (style) => `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;

/**
 * The room (px) of each part of the toolbar, measured: its texts in the report's language, in the
 * font the toolbar is drawn in, plus what the buttons on screen have around their text. Null where
 * the browser cannot measure (then overflowHidden's estimate in em applies).
 * @param {HTMLElement} el  the toolbar
 * @param {ReturnType<typeof toolbarTexts>} texts
 * @param {{ current: number | undefined }} alone  the help's button with its "?" alone as last drawn
 */
function measuredRoom(el, texts, alone) {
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
    if (!measuring || !undo || !menu || !textOf(undo) || !textOf(menu)) {
        return null;
    }
    const view = doc.defaultView;
    if (!view) {
        return null;
    }
    const font = fontOf(view.getComputedStyle(/** @type {Element} */ (textOf(undo))));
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
        alone.current = help.getBoundingClientRect().width;
    }
    const chrome = {
        text: w(undo) - tw(textOf(undo)),
        menu: w(menu) - tw(textOf(menu)),
        // a button with its icon alone: without the room between icon and text; at least its least width
        icon: w(undo) - tw(textOf(undo)) - (parseFloat(own.columnGap) || 0),
        least: parseFloat(own.minWidth) || 0,
        alone: alone.current,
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
 * Which entries of OVERFLOW_ORDER are in "More", and whether the help's button shows its "?" alone:
 * toolbarFit() of the toolbar's width and the room of its parts with the texts shown (measuredRoom);
 * the help's button short first, then more of the entries, in the order, only while the buttons
 * still do not fit (a font that came later, the name of a loaded view). Measured
 * again when the width or the texts change.
 * While a menu of a toolbar button is open (aria-expanded), nothing moves: a change of the width or
 * the texts (another language) waits until it closes, so an open menu keeps its button, its place
 * and its focus. (A panel opened from "More" is not held: it closes when its button fits again.)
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
 * @returns {{ hidden: string[], short: boolean, wrap: boolean }}
 */
function useOverflow(ref, key, narrow, present, texts, help) {
    const [decided, setDecided] = useState(/** @type {{ hidden: string[], short: boolean }} */ ({ hidden: [], short: false }));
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
    // the help's button with its "?" alone, once drawn so (px): till then its room is an estimate
    const alone = useRef(/** @type {number | undefined} */ (undefined));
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
            const room = measuredRoom(el, now, alone) ?? TOOLBAR_ROOM;
            setDecided(toolbarFit(room === TOOLBAR_ROOM ? width / em : width, narrow, own, room, withHelp));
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
        // the help's button going short or back: decided again, with the "?" measured as it is drawn
    }, [ref, narrow, key, decided.short]);
    const order = OVERFLOW_ORDER.filter((id) => present.includes(id));
    const shown = order.filter((id) => !decided.hidden.includes(id));
    // the first extra step makes the help's button short, where it is there and has its text
    const shortStep = help && !decided.short ? 1 : 0;
    const more = shown.slice(0, Math.max(0, extra - shortStep));
    useIsoLayoutEffect(() => {
        const el = ref.current;
        if (!el || isOpen(el)) {
            return;
        }
        const over = overflowsOneLine(el);
        if (over && extra < shown.length + shortStep) {
            setSteps({ at: measure, extra: extra + 1 });
        } else {
            setWrap(over);
        }
    }, [ref, extra, measure, key, shown.length, shortStep]);
    return { hidden: order.filter((id) => decided.hidden.includes(id) || more.includes(id)), short: decided.short || (shortStep > 0 && extra > 0), wrap };
}

/**
 * The name of the view loaded, next to Views (before Export while Views is in "More"); it takes the
 * room left and is cut with "…"; a click opens Views (Save is one click more, also on a phone, where
 * Views is in "More"). With a mark while the view has unsaved changes. Its place differs on one line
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
 * @param {any} props  see PivotReport for what each one does
 */
export function Toolbar(props) {
    const { view, labels, size, canUndo, canRedo, canReset, startEmpty, canNew, onUndo, onRedo, onReset, onNew, loadedView, empty, templates, onLoadTemplate, templateActions, onExport, chartReady, onShowFields, share } = props;
    const tips = { controls: props.tipsControls, on: props.tipsOn, onOn: props.onTipsOn, canReset: props.canResetTips, onReset: props.onResetTips };
    const bar = useRef(/** @type {HTMLDivElement | null} */ (null));
    const more = useRef(/** @type {HTMLButtonElement | null} */ (null));
    const viewsButton = useRef(/** @type {HTMLButtonElement | null} */ (null));
    const [panel, setPanel] = useState(/** @type {"views" | "data" | null} */ (null));
    // the Data menu (allowImport): its panel, and whether a file's data is shown (the dot)
    const data = props.data;
    // every text a part of the toolbar can show in the report's language
    const texts = useMemo(() => toolbarTexts(labels), [labels]);
    const mod = modKey(labels.ctrlKey);
    const panels = {
        // the panels load with the chip menus (menus.js), on demand
        views: (close) => <MenuPanel name="ViewsPanel" loadingText={labels.loadingMenu} props={{ templates, labels, onLoad: onLoadTemplate, actions: templateActions, close, share }} />,
        data: (close) => data?.panel(close)
    };
    // the dot while a file's data is shown (dot() below), with its words for a screen reader
    const loadedMark = (testId) => (data?.loaded ? dot(testId, labels.dataLoaded) : null);
    // Start over's two actions, in its menu and as entries of More (`prefix` of their test ids): each
    // says what it does, or, while it does nothing, why. Reset is off where it would do what New does
    // (the start view is the empty report).
    const resetWhy = !canReset ? labels.resetAlready : startEmpty ? labels.resetStartEmpty : undefined;
    const startOverItems = (close, prefix) => [
        <Option key="reset" inMenu icon="reset" hint={labels.resetHint} disabled={Boolean(resetWhy)} reason={resetWhy} onSelect={() => { close(); onReset(); }} testId={`${prefix}reset`}>
            {labels.reset}
        </Option>,
        <Option key="new" inMenu icon="newFile" hint={labels.newHint} disabled={!canNew} reason={labels.newAlready} onSelect={() => { close(); onNew(); }} testId={`${prefix}new-report`}>
            {labels.newEmpty}
        </Option>
    ];
    /**
     * Every action that can move into "More", defined once: its button in the toolbar and its entries
     * in the menu. `place` is the group of the toolbar it stands in.
     * @type {Record<string, { place: "history" | "end", button: () => React.ReactNode, entry: (close: () => void) => React.ReactNode }>}
     */
    const actions = {
        startOver: {
            place: "history",
            button: () => (
                <MenuButton key="startOver" label={labels.startOver} icon="reset" text={labels.startOver} testId="start-over" arrowOpens off={resetWhy && !canNew ? labels.newAlready : undefined}>
                    {(close) => startOverItems(close, "")}
                </MenuButton>
            ),
            entry: (close) => startOverItems(close, "more-")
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
                      entry: (close) => <Option key="data" inMenu icon="file" onSelect={() => { close(); setPanel("data"); }} testId="more-data">{`${labels.data}…`}{loadedMark("more-data-loaded")}</Option>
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
            entry: (close) => <Option key="views" inMenu icon="bookmark" onSelect={() => { close(); setPanel("views"); }} testId="more-views">{`${labels.views}…`}</Option>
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
    // a panel opened from "More" closes when its own button is back in the toolbar
    if (panel && !hidden.has(panel)) {
        setPanel(null);
    }
    const closePanel = useCallback(() => setPanel(null), []);
    // a tip asked for the Views menu: "More" shows it when its button is in there, else the
    // button is clicked (after the render, so the button is there)
    const request = props.viewsRequest ?? 0;
    const [seenRequest, setSeenRequest] = useState(request);
    const [clickFor, setClickFor] = useState(0);
    if (request !== seenRequest) {
        setSeenRequest(request);
        if (hidden.has("views")) {
            setPanel("views");
        } else {
            setClickFor(request);
        }
    }
    useEffect(() => {
        const button = viewsButton.current;
        if (clickFor > 0 && button && button.getAttribute("aria-expanded") !== "true") {
            button.click();
        }
    }, [clickFor]);
    const buttons = (place) => ORDER.filter((id) => actions[id].place === place && !hidden.has(id)).map((id) => actions[id].button());
    // a dot with its words for a screen reader: unsaved changes (after the name, and on "More" while
    // Views is in there), a file's data shown (on Data, and on "More" while Data is in there)
    const dot = (testId, text) => (
        <span className="pk-view-changed" data-testid={testId}>
            <span className="pk-sr">{text}</span>
        </span>
    );
    const changedMark = (testId) => dot(testId, labels.unsavedChanges);
    const nameAt = useViewNameAt(loadedView, { labels, mark: changedMark, onOpen: () => (hidden.has("views") ? setPanel("views") : viewsButton.current?.click()) });
    const end = buttons("end");
    const at = hidden.has("views") ? end.length : end.length - 1;
    const wrap = fit.wrap;
    // More, below Help: what moved, in its groups, a rule between them (Start over's group named for a screen reader).
    // These are the toolbar's own entries (Option), not topics of More's LevelMenu: each is defined once
    // with its button (`actions`), and an entry carries a mark a topic's choice has no place for (the dot
    // of unsaved changes, of a file's data). So More is Help's topic plus these entries as its `foot`;
    // styles.css keeps the rule above them single (.pk-level-sep + .pk-section).
    const moreGroups = (close) =>
        MORE_GROUPS.map((group) => group.filter((id) => hidden.has(id))).flatMap((ids) =>
            ids.length
                ? [
                      <Group key={ids[0]} menu label={ids[0] === "startOver" ? labels.startOver : undefined}>
                          {ids.map((id) => actions[id].entry(close))}
                      </Group>
                  ]
                : []
        );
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
                <TextButton icon="undo" label={labels.undo} onClick={onUndo} disabled={!canUndo} testId="undo" shortcut={`${mod}Z`} keys={`${ariaModKey()}Z`} />
                <TextButton icon="redo" label={labels.redo} onClick={onRedo} disabled={!canRedo} testId="redo" shortcut={`${mod}⇧Z`} keys={`${ariaModKey()}Shift+Z`} />
            </span>
            {buttons("history")}
            <span className="pk-grow" />
            {end.slice(0, at)}
            {wrap ? null : nameAt("name-line")}
            {end.slice(at)}
            {/* a dialog, not a menu: Tab reaches the "i" of each format; it loads with the menus */}
            <MenuButton label={labels.exportLabel} icon="download" text={labels.exportLabel} role="dialog" align="end" testId="export">
                {(close) => <MenuPanel name="ExportPanel" loadingText={labels.loadingMenu} props={{ labels, onExport, chartReady, display: props.display ?? view.display, empty, dataExport: props.dataExport, prepare: props.prepareExport, close }} />}
            </MenuButton>
            {/* always here: Help first (a level), then what moved; it loads with the menus */}
            <MenuButton label={labels.more} icon="more" text={labels.more} role="dialog" align="end" testId="more" buttonRef={more} arrowOpens mark={hidden.has("views") && loadedView?.changed ? changedMark("more-changed") : hidden.has("data") ? loadedMark("more-loaded") : null}>
                {(close) => <MenuPanel name="MorePanel" loadingText={labels.loadingMenu} props={{ labels, tips, mod, paste: Boolean(data), explain: props.explain, help: help.more, close, foot: hidden.size > 0 ? moreGroups : undefined }} />}
            </MenuButton>
            {help.inToolbar ? <HelpButton labels={labels} short={fit.short} ctx={helpCtx} /> : null}
            <HelpLater ctx={helpCtx} />
            {/* a toolbar in two lines (a phone): the name last, in the room left on its line */}
            {wrap ? nameAt("name-wrap") : null}
            {panel ? (
                <Popover open anchor={more} onClose={closePanel} label={panel === "views" ? labels.views : labels.data} role="dialog" align="end">
                    {panels[panel](closePanel)}
                </Popover>
            ) : null}
        </div>
    );
}
