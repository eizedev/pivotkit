/*
 * A menu in levels. Each topic in menu-topics.js describes one section here. The first level is a
 * short summary (a row per section with what is set on its right, or a section's few choices
 * right there). A section opens its own level in place, with "Back" and a title that names
 * the field ("Month › Group"). The first level and the levels of
 * choices are ARIA menus (WAI-ARIA Authoring Practices, menu pattern): one Tab stop with the arrow
 * keys, Home and End, type-ahead; Enter or the right arrow opens a level, Escape or the left arrow
 * goes back with the focus on the row it came from, Escape on the first level closes the menu and
 * the focus goes back to its button, Tab closes it and moves on. A level with form controls (a
 * filter, a name) is a panel: a group with its heading, Tab through its controls, Escape back. Every
 * choice applies at once. A search above the first level finds any choice of any level.
 * A "nested" section's level is another menu in levels (a toolbar button's menu in
 * More): that menu draws the one head, its title after the outer one's ("More › Views › Save as"),
 * and Back on its first level goes back to the outer menu. Loaded with the menus (menus.js).
 */

import React, { createContext, useContext, useId, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "./icons.jsx";
import { fill, plural } from "./labels.js";
import { ClearInput } from "./clear-input.jsx";
import { HelpContext, guided } from "./help.js";
import { Group } from "./popover.jsx";
import { SettingInfo } from "./section.jsx";
import { ChoiceItem, MENU_ITEM, MenuItem, MenuList, useMoreBelow } from "./levels.jsx";
import { rowName, searchEntries, searchHits } from "./menu-topics.js";

/** @typedef {import("./levels.jsx").MenuChoice} MenuChoice */
/** @typedef {import("./levels.jsx").MenuTopic} MenuTopic */

/**
 * The outer menu around a "nested" section's level: its name, the level's title and its Back. Null
 * everywhere else.
 * @type {React.Context<{ name: string, title: string, back: () => void } | null>}
 */
const Within = createContext(/** @type {{ name: string, title: string, back: () => void } | null} */ (null));

/**
 * A scrolling part of a menu (the first level's list, a section's level), marked while more of it lies
 * below its edge (useMoreBelow).
 * @param {{ className: string, testId?: string, children: React.ReactNode }} props
 */
function Scroller({ className, testId, children }) {
    const moreBelow = useMoreBelow();
    return (
        <div ref={moreBelow} className={className} data-testid={testId}>
            {children}
        </div>
    );
}

/**
 * A section's row on the first level shows its title, the current setting and a chevron. The
 * dot marks a change, read as "changed" unless the section says so in its own words. A section that
 * opens nothing now (`disabled`) is greyed out, with the reason under its title instead.
 * @param {{ section: MenuTopic, labels: any, onOpen: () => void }} props
 */
function SectionRow({ section, labels, onOpen }) {
    const state = section.disabled ? null : section.state;
    return (
        <MenuItem
            id={`topic-${section.id}`}
            testId={section.testId}
            level={section.id}
            text={section.title}
            plain={section.title}
            icon={section.icon}
            label={section.spoken ?? rowName(section.title, state, section.changed, labels.sectionChanged)}
            haspopup={section.kind === "panel" ? "dialog" : "menu"}
            className="pk-topic-row"
            disabled={section.disabled}
            reason={section.reason}
            onSelect={onOpen}
        >
            {state ? (
                <span className="pk-topic-state" data-testid={`topic-state-${section.id}`}>
                    {section.changed ? (
                        <span className="pk-section-mark" aria-hidden="true">
                            {"● "}
                        </span>
                    ) : null}
                    <span className="pk-badge-cut">{state}</span>
                </span>
            ) : null}
            {section.disabled ? null : <Icon name="chevronRight" size={16} className="pk-topic-chevron" />}
        </MenuItem>
    );
}

/** The choices of a section's groups as menu items, each group with its title (popover.jsx: Group). */
function SectionGroups({ section, onPick }) {
    return (
        <>
            {(section.groups ?? []).map((g, i) => (
                <Group key={i} menu title={g.title} label={g.title ? undefined : section.title}>
                    {g.choices.map((c) => (
                        <ChoiceItem key={c.id} choice={c} start={c.checked} onPick={onPick} />
                    ))}
                </Group>
            ))}
            <SectionNote section={section} />
        </>
    );
}

/** The line under a section's choices (where the views are kept, what sharing gives away). */
function SectionNote({ section }) {
    return section.note ? (
        <p className="pk-hint pk-menu-hint" role="none" data-testid={section.noteId}>
            {section.note}
        </p>
    ) : null;
}

/**
 * A section on the first level: a row that opens its level, or its choices right there (side by side
 * with its title before them, or one below the other; `titled`: a group under its title, with a rule
 * between it and what comes before, as every menu's groups). A choice that opens a "menu" section is
 * drawn as that section's row, among the group's other choices.
 */
function MenuSection({ section, sections, labels, onPick, onOpen }) {
    const { guide } = useContext(HelpContext);
    if (section.hidden) {
        return null;
    }
    if (section.kind === "menu" || section.kind === "panel" || section.kind === "nested") {
        return (
            <>
                {section.rule ? <div role="separator" className="pk-level-sep pk-group-rule" /> : null}
                <SectionRow section={section} labels={labels} onOpen={() => onOpen(section.id)} />
            </>
        );
    }
    const choices = section.groups?.[0]?.choices ?? [];
    if (section.kind === "segmented") {
        return (
            // a setting that is not the default says so in words too ("Highlight, changed")
            <div role="group" aria-label={rowName(section.title, section.state, section.changed, labels.sectionChanged)} className="pk-topic-seg" data-pk-seg="" data-testid={`topic-${section.id}`}>
                <span className="pk-topic-seg-title" aria-hidden="true">
                    <span className="pk-option-icon">{section.icon ? <Icon name={/** @type {any} */ (section.icon)} /> : null}</span>
                    {section.title}
                    {section.changed && !section.state ? <span className="pk-section-mark">{" ●"}</span> : null}
                </span>
                {/* what is set when none of the segments is it (a sort by a value) */}
                {section.state ? (
                    <span className="pk-topic-state pk-topic-seg-state" data-testid={`topic-state-${section.id}`}>
                        {section.changed ? (
                            <span className="pk-section-mark" aria-hidden="true">
                                {"● "}
                            </span>
                        ) : null}
                        <span className="pk-badge-cut">{section.state}</span>
                    </span>
                ) : null}
                <span className="pk-segmented pk-small">
                    {choices.map((c) => (
                        <button key={c.id} type="button" role="menuitemradio" aria-checked={Boolean(c.checked)} tabIndex={-1} data-pk-option="" data-pk-item={c.id} data-pk-text={c.text} data-testid={c.id} onClick={() => onPick(c)}>
                            {c.text}
                        </button>
                    ))}
                </span>
            </div>
        );
    }
    const items = choices.map((c) => {
        const opens = c.open ? sections.find((s) => s.id === c.open && s.kind === "menu") : undefined;
        return opens ? <SectionRow key={c.id} section={opens} labels={labels} onOpen={() => onOpen(opens.id)} /> : <ChoiceItem key={c.id} choice={c} onPick={onPick} />;
    });
    return section.titled ? (
        <Group menu title={section.title} testId={`topic-${section.id}`} titleTestId={`topic-title-${section.id}`} after={<SectionNote section={section} />}>
            {items}
        </Group>
    ) : (
        <>
            <div role="group" aria-label={section.title} data-testid={`topic-${section.id}`} {...guided(guide, `topic-${section.id}`, false)}>
                {items}
            </div>
            <SectionNote section={section} />
        </>
    );
}

/**
 * The search of a menu: every choice of every level, by its text and its path. Enter runs only a hit
 * the arrow keys moved to; nothing found says so, and a line says how many more match than show (`more`).
 */
function SearchHits({ hits, more, labels, onPick, onOpen, close }) {
    if (!hits.length) {
        return (
            <p className="pk-hint pk-level-nothing" role="status" data-testid="menu-search-nothing">
                {labels.searchNothing}
            </p>
        );
    }
    return (
        <>
            <MenuList label={labels.searchResults} close={close} testId="menu-search-hits" lang={labels.lang}>
                {hits.map((h) => (
                    <MenuItem key={h.id} id={`hit-${h.id}`} className="pk-search-hit" text={h.choice ? h.text : `${h.text}…`} plain={h.text} checked={h.choice?.checked} icon={h.choice ? h.topic.icon : "chevronRight"} hint={h.path || undefined} haspopup={h.choice ? undefined : "dialog"} disabled={h.choice?.disabled} reason={h.choice?.reason} note={h.choice?.note} onSelect={() => (h.choice ? onPick(h.choice) : onOpen(h.topic.id, undefined, h.focus))} />
                ))}
            </MenuList>
            {more > 0 ? (
                <p className="pk-hint" role="status" data-testid="menu-search-more">
                    {/* the language as the locale: a menu gets no report locale, and the search compares by it too */}
                    {plural(labels.searchMore, more, { lang: labels.lang, locale: labels.lang })}
                </p>
            ) : null}
        </>
    );
}

/** The menu's first level shows its sections, or the matches for the current search. */
function FirstLevel({ menu, box, query, setQuery, pick, open }) {
    const { name, labels, topics, close, head, foot, search, filter, searchText } = menu;
    const typed = search && query.trim() ? query : "";
    const shown = typed && filter ? filter(typed) : topics;
    const found = typed && !filter ? searchHits(searchEntries(topics, query), query, labels.lang) : null;
    const none = typed && filter && !shown.some((t) => !t.hidden && (t.groups ?? []).some((g) => g.choices.length));
    return (
        <>
            {head}
            {search ? (
                <label className="pk-search pk-level-search">
                    <Icon name="search" />
                    <span className="pk-sr">{searchText ?? fill(labels.searchMenu, { name })}</span>
                    <ClearInput
                        type="search"
                        value={query}
                        placeholder={searchText ?? labels.searchMenuShort}
                        onChange={setQuery}
                        clearLabel={labels.clearText}
                        aria-label={searchText ?? fill(labels.searchMenu, { name })}
                        autoComplete="off"
                        // a list to search (filter): the focus starts here, as in the field list
                        data-autofocus={filter ? "" : undefined}
                        data-testid="menu-search"
                        onKeyDown={(e) => {
                            if (e.key === "ArrowDown") {
                                // into the hits (or the menu): Enter there runs one
                                e.preventDefault();
                                /** @type {HTMLElement | null | undefined} */ (box.current?.querySelector(`.pk-level-first ${MENU_ITEM}`))?.focus();
                            } else if (e.key === "Enter") {
                                e.preventDefault();
                            }
                        }}
                    />
                </label>
            ) : null}
            <Scroller className="pk-level-first">
                {found || none ? (
                    <SearchHits hits={found?.hits ?? []} more={found?.more ?? 0} labels={labels} onPick={pick} onOpen={open} close={close} />
                ) : (
                    <MenuList label={name} close={close} testId="level-first" lang={labels.lang}>
                        {shown.map((t) => (
                            <MenuSection key={t.id} section={t} sections={topics} labels={labels} onPick={pick} onOpen={(id) => open(id)} />
                        ))}
                        {foot ? (
                            <>
                                <div role="separator" className="pk-level-sep" />
                                {foot}
                            </>
                        ) : null}
                    </MenuList>
                )}
            </Scroller>
        </>
    );
}

/**
 * A menu in levels.
 * @param {{ name: string, labels: any, topics: MenuTopic[], close: () => void,
 *   onPick: (choice: MenuChoice) => void, panel: (id: string, back: (focus?: string) => void, hint?: string) => React.ReactNode,
 *   head?: React.ReactNode, foot?: React.ReactNode, search?: boolean, focusAgain?: unknown,
 *   filter?: (query: string) => MenuTopic[], searchText?: string, start?: string | null }} props
 *   `onPick`: applies a choice (the menu then goes back to its first level, unless the choice closes
 *   it); `panel`: the form of a "panel" section, with `back` (one level back, the focus where the level
 *   was opened from, or `focus`); `foot`: items after the topics (Remove field); `focusAgain`: when it
 *   changes, the focus goes once more where the last step sent it (that element may come later);
 *   `filter`: the search shows the first level with the topics this gives for what is typed, instead
 *   of the hits of every level (a menu of fields searched as the field list is); `searchText`: the
 *   search's name and placeholder instead of "Search in the menu of …"; `start`: the section whose level
 *   shows first (More opened at Views), Back goes to its row
 */
export function LevelMenu(props) {
    const { name, labels, topics, close, onPick, panel, search, focusAgain, start } = props;
    // the levels open (a section's id with the focus that goes back to where it was opened from; none:
    // the first level) and where the focus goes once it shows: "level" the level's first control,
    // "search" the search, "row:<section>" a section's row, "item:<choice>" a choice
    const [nav, setNav] = useState(/** @type {() => { stack: Array<{ level: string, from: string, hint?: string }>, focus: string | null }} */ () => (start ? { stack: [{ level: start, from: `row:${start}` }], focus: "level" } : { stack: [], focus: null }));
    // the outer menu, where this one is a nested section's level
    const within = useContext(Within);
    const top = nav.stack.at(-1);
    const level = top?.level;
    const [query, setQuery] = useState("");
    const box = useRef(/** @type {HTMLDivElement | null} */ (null));
    const titleId = useId();
    const section = level ? topics.find((t) => t.id === level) ?? null : null;
    const nested = section?.kind === "nested";
    useLayoutEffect(() => {
        const el = box.current;
        const want = nav.focus;
        if (!el || !want) {
            return;
        }
        const at = want.indexOf(":");
        const [kind, id] = [want.slice(0, at), want.slice(at + 1)];
        /** @type {HTMLElement | null} */
        const target =
            want === "level" && nested
                ? // the nested menu's own first item (its roving tab stop, set before this effect runs)
                  el.querySelector(`.pk-level-first ${MENU_ITEM}[tabindex="0"]`) ?? el.querySelector(".pk-level-back")
                : want === "level"
                ? el.querySelector(".pk-level-body [data-autofocus]") ?? el.querySelector('.pk-level-body [role="menuitemradio"][aria-checked="true"]') ?? el.querySelector(".pk-level-body :is(button, input, select):not([disabled])") ?? el.querySelector(".pk-level-back")
                : want === "search"
                  ? el.querySelector(".pk-level-search input")
                  : el.querySelector(kind === "row" ? `[data-pk-level="${CSS.escape(id)}"]` : `[data-pk-item="${CSS.escape(id)}"]`) ?? el.querySelector(MENU_ITEM);
        target?.focus({ preventScroll: true });
        target?.scrollIntoView?.({ block: "nearest" });
        // `focusAgain` changes when what the focus goes to may have come later (a view deleted)
    }, [nav, focusAgain, nested]);
    /** Opens a section's level; `hint` tells its panel what to show and focus first ("conditions"). */
    const open = (id, from = `row:${id}`, hint = undefined) => {
        setQuery("");
        setNav({ stack: [...nav.stack, { level: id, from, hint }], focus: "level" });
    };
    /** One level back, the focus where the level was opened from (or `focus`). */
    const back = (/** @type {string | undefined} */ focus = undefined) => {
        setNav({ stack: nav.stack.slice(0, -1), focus: focus ?? top?.from ?? null });
    };
    const pick = (choice) => {
        if (choice.open) {
            // a choice that asks or takes a form first: its level
            choice.run?.();
            open(choice.open, choice.backTo ?? `item:${choice.id}`);
            return;
        }
        if (choice.checkbox && top) {
            // a switch in a level: people flip several in a row (the series shown, Layout), so its level stays and
            // the focus stays on it
            onPick(choice);
            setNav({ stack: nav.stack, focus: `item:${choice.id}` });
            return;
        }
        if (!choice.closes) {
            // the summary shows the new state, the focus on the row of the section (or the search)
            setNav({ stack: [], focus: query ? "search" : nav.stack[0]?.from ?? `item:${choice.id}` });
            setQuery("");
        }
        onPick(choice);
    };
    const onKeyDown = (e) => {
        if (e.defaultPrevented) {
            return;
        }
        const t = /** @type {HTMLElement} */ (e.target);
        const typing = t.matches("input:not([type=checkbox], [type=radio]), textarea, select");
        if (e.key === "/" && search && !level && !typing) {
            // "/" goes to the search, as on many sites
            e.preventDefault();
            /** @type {HTMLElement | null | undefined} */ (box.current?.querySelector(".pk-level-search input"))?.focus();
            return;
        }
        if (!level) {
            return;
        }
        if (e.key === "Escape" || (e.key === "ArrowLeft" && !typing && !t.closest("[data-pk-seg], .pk-segmented"))) {
            // one level back; the document's Escape (which closes the menu) sees it taken
            e.preventDefault();
            e.stopPropagation();
            back();
        }
    };
    const title = section ? fill(labels.levelTitle, { name: within ? within.title : name, topic: section.levelTitle ?? section.title }) : "";
    return (
        // a nested menu's own levels are not the outer menu's: what is inside it sees none
        <Within.Provider value={null}>
            <div ref={box} className="pk-levels" onKeyDown={onKeyDown} data-level={level ?? ""}>
                {nested ? (
                    // another menu in levels, which draws the head
                    <Within.Provider value={{ name, title, back: () => back() }}>{panel(section.id, back)}</Within.Provider>
                ) : section ? (
                    <SectionLevel section={section} title={title} labels={labels} titleId={titleId} back={back} backName={name} close={close} pick={pick} body={() => panel(section.id, back, top?.hint)} />
                ) : (
                    <>
                        {/* a nested section's level: the outer menu's Back on its first level */}
                        {within ? <LevelHead labels={labels} titleId={titleId} title={within.title} onBack={within.back} backName={within.name} /> : null}
                        <FirstLevel menu={props} box={box} query={query} setQuery={setQuery} pick={pick} open={open} />
                    </>
                )}
            </div>
        </Within.Provider>
    );
}

/**
 * The head of a level: Back (to the menu of `backName`), the level's title and its "i" (`info`).
 * @param {{ labels: any, titleId: string, title: string, onBack: () => void, backName: string, info?: { id: string, name: string } | null }} props
 */
function LevelHead({ labels, titleId, title, onBack, backName, info }) {
    return (
        <div className="pk-level-head">
            <button type="button" className="pk-link pk-level-back" onClick={() => onBack()} aria-label={fill(labels.backTo, { name: backName })} data-testid="level-back">
                <Icon name="chevronRight" size={16} className="pk-flip" />
                {labels.back}
            </button>
            <h3 id={titleId} className="pk-level-title" data-testid="level-title">
                {title}
            </h3>
            {info ? <SettingInfo id={info.id} name={info.name} /> : null}
        </div>
    );
}

/**
 * A section's level: its head, then its choices (a "menu") or its form (a "panel", `body`).
 * @param {{ section: MenuTopic, title: string, labels: any, titleId: string, back: (focus?: string) => void, backName: string,
 *   close: () => void, pick: (choice: MenuChoice) => void, body: () => React.ReactNode }} props
 */
function SectionLevel({ section, title, labels, titleId, back, backName, close, pick, body }) {
    return (
        <>
            <LevelHead labels={labels} titleId={titleId} title={title} onBack={back} backName={backName} info={section.info ? { id: section.info, name: section.title } : null} />
            <Scroller className="pk-level-body" testId={`level-${section.id}`}>
                {section.kind === "menu" ? (
                    <>
                        {section.intro ? <p id={`${titleId}-intro`} className="pk-hint pk-menu-hint">{section.intro}</p> : null}
                        <MenuList labelledBy={titleId} describedBy={section.intro ? `${titleId}-intro` : undefined} close={close} lang={labels.lang}>
                            <SectionGroups section={section} onPick={pick} />
                        </MenuList>
                    </>
                ) : (
                    <div role="group" aria-labelledby={titleId} className="pk-level-panel">
                        {body()}
                    </div>
                )}
            </Scroller>
        </>
    );
}
