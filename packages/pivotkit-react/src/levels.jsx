/*
 * Building blocks of menus in levels: a list with keyboard navigation, its items and choices, and
 * the hooks shared by the menus' controls. LevelMenu in level-menu.jsx arranges them in levels.
 */

import React, { useContext, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { activeIn, rootOf, stopAfter } from "./dom.js";
import { Icon } from "./icons.jsx";
import { HelpContext, guided } from "./help.js";
import { OptionLine, menuItemRole, secondLineOf } from "./popover.jsx";
import { SettingInfo } from "./section.jsx";
import { stepIndex, typeAheadIndex } from "./menu-topics.js";

/**
 * What a menu in levels draws: menu-topics.js's choices and topics, with what only some menus need.
 * @typedef {import("./menu-topics.js").Choice & { infoMore?: string, onIntent?: () => void }} MenuChoice
 *   `infoMore`: a sentence after its explanation; `onIntent`: when the pointer comes to it, presses on it or the focus does
 * @typedef {Omit<import("./menu-topics.js").Topic, "groups"> & { groups?: Array<{ title?: string, choices: MenuChoice[] }>, disabled?: boolean, reason?: string }} MenuTopic
 *   `disabled`: its row opens nothing now; it is greyed out, with the `reason` under its title
 */

/**
 * A callback ref for a scrolling part of a menu: marks it with `data-pk-more` while more of it lies
 * below its edge, so a fade at its bottom says the list goes on (styles.css); a low window cuts a
 * long menu, and a person would not know it scrolls. Checked on scroll and when it or its content
 * changes size.
 * @returns {(node: HTMLElement | null) => void}
 */
export function useMoreBelow() {
    const [node, setNode] = useState(/** @type {HTMLElement | null} */ (null));
    useEffect(() => {
        if (!node) {
            return undefined;
        }
        const check = () => node.toggleAttribute("data-pk-more", node.scrollTop + node.clientHeight < node.scrollHeight - 1);
        check();
        node.addEventListener("scroll", check, { passive: true });
        const ro = typeof ResizeObserver === "function" ? new ResizeObserver(check) : null;
        ro?.observe(node);
        for (const child of node.children) {
            ro?.observe(child);
        }
        return () => {
            node.removeEventListener("scroll", check);
            ro?.disconnect();
        };
    }, [node]);
    return setNode;
}

/** The items of a menu: its own, not those of a menu inside it. */
export const MENU_ITEM = '[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]';

/** The items of the menu element `menu`, in order. */
function itemsOf(menu) {
    return /** @type {HTMLElement[]} */ ([...menu.querySelectorAll(MENU_ITEM)]).filter((el) => el.closest('[role="menu"]') === menu && el.getClientRects().length > 0);
}

/** The button that opened the popover around `el` (MenuButton's aria-controls names it). */
export function openerOf(el) {
    const id = el.closest(".pk-popover")?.id;
    return id ? /** @type {HTMLElement | null} */ (rootOf(el)?.querySelector(`[aria-controls="${CSS.escape(id)}"]`) ?? null) : null;
}

/**
 * Tab in a menu leaves it: the focus goes to what follows its button, else (at the end of the page)
 * to the button; the menu closes. The Tab is taken (preventDefault), so the popover or sheet around
 * the menu leaves it alone (dom.js: who takes Tab).
 * @param {KeyboardEvent | React.KeyboardEvent} e
 * @param {() => void} close
 */
export function tabLeaves(e, close) {
    if (e.key !== "Tab" || e.shiftKey) {
        return false;
    }
    const opener = openerOf(/** @type {Element} */ (e.target));
    const next = opener ? stopAfter(opener) : null;
    e.preventDefault();
    next?.focus();
    // no stop after it, or one that would not take the focus: its button
    if (opener && (!next || activeIn(next) !== next)) {
        opener.focus({ preventScroll: true });
    }
    close();
    return true;
}

/**
 * An ARIA menu: one Tab stop (the item focused last, else the one marked `data-pk-start`, else the
 * first), the arrow keys, Home and End, type-ahead; left and right move inside a group of choices
 * side by side (`data-pk-seg`).
 * Type-ahead compares in `lang`, the language of the menu's texts.
 * @param {{ label?: string, labelledBy?: string, describedBy?: string, className?: string, close: () => void, children: React.ReactNode, testId?: string, lang?: string }} props
 */
export function MenuList({ label, labelledBy, describedBy, className, close, children, testId, lang }) {
    const ref = useRef(/** @type {HTMLDivElement | null} */ (null));
    const last = useRef(/** @type {string | null} */ (null));
    const typed = useRef({ text: "", at: 0 });
    // after every render: one item takes Tab (roving tabindex)
    useLayoutEffect(() => {
        const menu = ref.current;
        if (!menu) {
            return;
        }
        const items = itemsOf(menu);
        const keep = items.find((el) => el.dataset.pkItem === last.current) ?? items.find((el) => el.hasAttribute("data-pk-start")) ?? items[0];
        for (const el of items) {
            el.tabIndex = el === keep ? 0 : -1;
        }
    });
    const onFocus = (e) => {
        const item = /** @type {HTMLElement} */ (e.target).closest?.(MENU_ITEM);
        if (item && ref.current && item.closest('[role="menu"]') === ref.current) {
            last.current = /** @type {HTMLElement} */ (item).dataset.pkItem ?? null;
            for (const el of itemsOf(ref.current)) {
                el.tabIndex = el === item ? 0 : -1;
            }
        }
    };
    const onKeyDown = (e) => {
        const menu = ref.current;
        if (!menu || e.target.closest('[role="menu"]') !== menu || e.altKey || e.ctrlKey || e.metaKey) {
            return;
        }
        if (tabLeaves(e, close)) {
            return;
        }
        const items = itemsOf(menu);
        const at = items.indexOf(/** @type {HTMLElement} */ (activeIn(menu)));
        const go = (i) => {
            if (i !== null && items[i]) {
                e.preventDefault();
                e.stopPropagation();
                items[i].focus();
                // whole in the menu's scrolling list: a focus scrolls only as far as each engine
                // decides (Firefox on Linux left the last row cut at the list's edge)
                items[i].scrollIntoView?.({ block: "nearest" });
            }
        };
        const seg = /** @type {HTMLElement} */ (e.target).closest("[data-pk-seg]");
        if (seg && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
            const own = itemsOf(menu).filter((el) => seg.contains(el));
            const i = own.indexOf(/** @type {HTMLElement} */ (e.target)) + (e.key === "ArrowRight" ? 1 : -1);
            if (i >= 0 && i < own.length) {
                e.preventDefault();
                e.stopPropagation();
                own[i].focus();
            } else if (e.key === "ArrowRight") {
                // past the end of a group of choices: nothing to open
                e.preventDefault();
                e.stopPropagation();
            }
            return;
        }
        const opens = /** @type {HTMLElement} */ (e.target).closest("[data-pk-level]");
        if (opens && (e.key === "ArrowRight" || e.key === "Enter" || e.key === " ")) {
            // a topic's row: its level opens
            e.preventDefault();
            e.stopPropagation();
            /** @type {HTMLElement} */ (opens).click();
            return;
        }
        const step = stepIndex(e.key, at, items.length);
        if (step !== null) {
            go(step);
            return;
        }
        if (e.key.length === 1 && e.key !== " ") {
            const now = Date.now();
            typed.current = { text: now - typed.current.at < 600 ? typed.current.text + e.key : e.key, at: now };
            go(typeAheadIndex(items.map((el) => el.dataset.pkText ?? el.textContent ?? ""), at, typed.current.text, lang));
        }
    };
    return (
        <div ref={ref} role="menu" aria-label={label} aria-labelledby={labelledBy} aria-describedby={describedBy} className={`pk-level-menu${className ? ` ${className}` : ""}`} onKeyDown={onKeyDown} onFocus={onFocus} data-testid={testId}>
            {children}
        </div>
    );
}

/**
 * One item of a menu: a choice (`checked` set: menuitemradio, or menuitemcheckbox with `checkbox`)
 * or an action. `hint` stands on its right (a format's example, a date unit's).
 * @param {{ id: string, text: React.ReactNode, onSelect: () => void, checked?: boolean, checkbox?: boolean,
 *   hint?: string, icon?: string, danger?: boolean, testId?: string, start?: boolean, plain?: string,
 *   label?: string, className?: string, disabled?: boolean, reason?: string, haspopup?: "menu" | "dialog", level?: string,
 *   description?: string | null, current?: boolean, note?: string, noteInName?: boolean, events?: Record<string, () => void>, children?: React.ReactNode }} props
 *   `plain`: the text type-ahead matches; `start`: takes Tab first; `level`: the topic it opens;
 *   `note`: a line under the text of an entry that can be chosen (what a pick does); it and `reason` are
 *   read as the entry's description, not as part of its name; `noteInName`: the note is part of the name
 *   instead (it tells entries of the same text apart, as a saved view's sheet does);
 *   `description`: an explanation a screen reader reads with it (the "i" next to it shows it);
 *   `current`: the entry shown now (the view loaded), with a check and aria-current;
 *   `events`: more handlers of the button
 */
export function MenuItem({ id, text, onSelect, checked, checkbox, hint, icon, danger, testId, start, plain, label, className, disabled, reason, haspopup, level, description, current, note, noteInName, events, children }) {
    const role = menuItemRole(checked, checkbox);
    const { guide } = useContext(HelpContext);
    const key = testId ?? id;
    const reasonId = useId();
    // the line under the text: why it is off, or what choosing it does; a disabled item without a
    // reason shows no note on purpose (unlike Option), as the note says what a pick would do
    const { second: sub, describes } = secondLineOf({ hint: disabled ? undefined : note, hintInName: Boolean(noteInName), reason, disabled });
    const describedBy = [sub && describes ? reasonId : null, description ? `${reasonId}-d` : null].filter(Boolean).join(" ") || undefined;
    return (
        <button
            type="button"
            role={role}
            aria-checked={checked === undefined ? undefined : checked}
            aria-label={label}
            aria-haspopup={haspopup}
            aria-disabled={disabled || undefined}
            aria-describedby={describedBy}
            aria-current={current ? "true" : undefined}
            tabIndex={-1}
            className={`pk-option${checked ? " pk-checked" : ""}${danger ? " pk-danger" : ""}${disabled ? " pk-disabled" : ""}${className ? ` ${className}` : ""}`}
            data-pk-option=""
            data-pk-item={id}
            data-pk-text={plain ?? (typeof text === "string" ? text : undefined)}
            data-pk-start={start ? "" : undefined}
            data-pk-level={level}
            data-testid={key}
            {...guided(guide, key)}
            {...events}
            onClick={disabled ? undefined : onSelect}
        >
            <span className="pk-option-icon">{checked || current ? <Icon name="check" /> : icon ? <Icon name={/** @type {any} */ (icon)} /> : null}</span>
            <span className="pk-option-text">
                {text}
                {sub ? (
                    <OptionLine id={reasonId} describes={describes} testId={`${key}-${disabled ? "reason" : "note"}`}>
                        {sub}
                    </OptionLine>
                ) : null}
            </span>
            {hint ? <span className="pk-item-hint">{hint}</span> : null}
            {description ? (
                <span id={`${reasonId}-d`} hidden>
                    {description}
                </span>
            ) : null}
            {children}
        </button>
    );
}

/** The handlers of a choice's `onIntent`; one that does nothing now prepares nothing either. @param {MenuChoice} choice */
const intentEvents = ({ onIntent, disabled }) => (onIntent && !disabled ? { onPointerEnter: onIntent, onPointerDown: onIntent, onFocus: onIntent } : undefined);

/**
 * A choice as a menu item; one with an explanation (`info`) has its "i" next to it while "Show
 * explanations" is on: for the pointer (a screen reader reads the text with the item, the Tab key
 * stays on the menu).
 * @param {{ choice: MenuChoice, onPick: (choice: MenuChoice) => void, start?: boolean }} props
 */
export function ChoiceItem({ choice: c, onPick, start }) {
    const { explain, labels } = useContext(HelpContext);
    const text = c.info && explain && labels?.settingInfo && Object.hasOwn(labels.settingInfo, c.info) ? [labels.settingInfo[c.info], c.infoMore].filter(Boolean).join(" ") : null;
    const className = [c.open ? "pk-topic-row" : null, c.className].filter(Boolean).join(" ") || undefined;
    const item = (
        <MenuItem id={c.id} testId={c.testId} text={c.text} label={c.label} hint={c.hint} icon={c.icon} checked={c.checked} checkbox={c.checkbox} current={c.current} disabled={c.disabled} reason={c.reason} description={text} note={c.note} noteInName={c.noteInName} start={start} haspopup={c.open || c.dialog ? "dialog" : undefined} className={className} events={intentEvents(c)} onSelect={() => onPick(c)}>
            {(c.tags ?? []).map((t) => (
                <span key={t.text} className="pk-tag" aria-hidden="true">
                    <Icon name={/** @type {any} */ (t.icon)} size={12} />
                    {t.text}
                </span>
            ))}
            {c.scale ? <span className="pk-scale-swatch" aria-hidden="true" style={/** @type {any} */ ({ "--pk-swatch": `linear-gradient(to right, ${c.scale.join(", ")})` })} /> : null}
            {c.open ? <Icon name="chevronRight" size={16} className="pk-topic-chevron" /> : null}
        </MenuItem>
    );
    if (!text && !c.actions?.length && !c.color) {
        return item;
    }
    return (
        <div role="none" className="pk-setting-row">
            {item}
            {c.color ? <ColorPick {...c.color} /> : null}
            {/* an entry's own actions (delete, publish): items of the menu, next to it */}
            {(c.actions ?? []).map((a) => (
                <button key={a.id} type="button" role="menuitem" tabIndex={-1} className="pk-icon-btn" aria-label={a.label} title={a.label} aria-haspopup={a.open ? "dialog" : undefined} data-pk-item={a.id} data-pk-text={a.label} data-testid={a.testId ?? a.id} onClick={() => onPick(a)}>
                    <Icon name={/** @type {any} */ (a.icon)} />
                </button>
            ))}
            {text ? (
                <span aria-hidden="true">
                    <SettingInfo id={/** @type {string} */ (c.info)} name={c.text} more={c.infoMore} tabIndex={-1} />
                </span>
            ) : null}
        </div>
    );
}

/**
 * A colour beside a choice (a series' colour): a menu item, named with its colour, that opens the
 * browser's colour picker, a hidden colour field. The colour applies once it is picked (the field's
 * "change" event), not on every step while the picker is open: one step to undo per colour. The focus
 * comes back to the item. A new colour from outside (the chart drawn again, Undo) is set on the field.
 * The dot shows `shown`, the colour drawn, where it differs from the field's (a treemap's pale tile).
 * @param {{ id: string, value: string, shown?: string, label: string, pick: (color: string) => void }} props
 */
function ColorPick({ id, value, shown, label, pick }) {
    const field = useRef(/** @type {HTMLInputElement | null} */ (null));
    const button = useRef(/** @type {HTMLButtonElement | null} */ (null));
    const latest = useRef(pick);
    useEffect(() => {
        latest.current = pick;
    });
    useEffect(() => {
        const el = field.current;
        const picked = () => {
            if (el) {
                latest.current(el.value);
                button.current?.focus({ preventScroll: true });
            }
        };
        el?.addEventListener("change", picked);
        return () => el?.removeEventListener("change", picked);
    }, []);
    useEffect(() => {
        if (field.current && value && field.current.value !== value) {
            field.current.value = value;
        }
    }, [value]);
    return (
        <>
            <button ref={button} type="button" role="menuitem" tabIndex={-1} className="pk-icon-btn pk-color-pick" aria-label={value ? `${label}, ${value}` : label} aria-haspopup="dialog" title={label} data-pk-item={id} data-pk-text={label} data-testid={id} onClick={() => field.current?.click()}>
                {/* a dot in the colour (as the legend's and the tooltip's markers), set through the CSSOM, which a strict Content-Security-Policy allows */}
                <span className="pk-dot" aria-hidden="true" ref={(el) => el?.style.setProperty("background-color", shown || value || "transparent")} />
            </button>
            <input ref={field} type="color" className="pk-sr" tabIndex={-1} aria-hidden="true" defaultValue={value || undefined} data-testid={`${id}-field`} />
        </>
    );
}

/**
 * Runs the last function handed to `later` a moment after the last call (the typing stopped); `now`
 * runs it at once, `cancel` drops it.
 * @param {number} [wait]  ms
 */
export function useLater(wait = 450) {
    const timer = useRef(/** @type {ReturnType<typeof setTimeout> | null} */ (null));
    const job = useRef(/** @type {(() => void) | null} */ (null));
    const cancel = () => {
        if (timer.current) {
            clearTimeout(timer.current);
        }
        timer.current = null;
        job.current = null;
    };
    const now = () => {
        const run = job.current;
        cancel();
        run?.();
    };
    // the menu closing (a click outside it, Tab) or the level going applies what waits, as leaving
    // the field does; Escape in the field takes it back first (cancel)
    const latest = useRef(now);
    useEffect(() => {
        latest.current = now;
    });
    useEffect(() => () => latest.current(), []);
    return {
        later: (/** @type {() => void} */ fn) => {
            cancel();
            job.current = fn;
            timer.current = setTimeout(now, wait);
        },
        now,
        cancel
    };
}

/**
 * A value the user types that applies a moment after the typing stops (`apply` with the text), at
 * once on Enter or when the field is left; Escape gives the text it had back. Returns the text and
 * what the field's handlers call.
 * @param {string} applied  the text that applies now
 * @param {(text: string) => void} apply
 * @param {number} [wait]  ms; 0: only on Enter and when the field is left (a name)
 */
export function useAppliedText(applied, apply, wait = 450) {
    const [text, setText] = useState(applied);
    // the text that applies; one changed elsewhere (Undo) shows here while nothing is typed
    const [seen, setSeen] = useState(applied);
    if (applied !== seen) {
        setSeen(applied);
        if (text === seen) {
            setText(applied);
        }
    }
    // what the handlers and the timer read: the latest text, the text that applies, apply
    const live = useRef({ text, seen, apply });
    useEffect(() => {
        live.current = { ...live.current, seen, apply };
    });
    const later = useLater(wait);
    const flush = () => {
        later.cancel();
        if (live.current.text !== live.current.seen) {
            live.current.seen = live.current.text;
            live.current.apply(live.current.text);
        }
    };
    // a name waits for Enter or the field's blur; the menu closing first (a click outside) applies it too
    const flushLatest = useRef(flush);
    useEffect(() => {
        flushLatest.current = flush;
    });
    useEffect(() => () => flushLatest.current(), []);
    return {
        text,
        set: (/** @type {string} */ value) => {
            live.current.text = value;
            setText(value);
            if (wait > 0) {
                later.later(flush);
            }
        },
        flush,
        /** Escape: back to the text that applies; true when there was something to give back. */
        restore: () => {
            later.cancel();
            if (live.current.text === live.current.seen) {
                return false;
            }
            live.current.text = live.current.seen;
            setText(live.current.seen);
            return true;
        }
    };
}
