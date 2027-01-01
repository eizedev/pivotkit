/*
 * The topics of the menus in levels (level-menu.jsx) as data. Each menu (a field's, a value's,
 * Table settings, Chart settings in chart-topics.js, More) has one table for its first level,
 * its levels of choices or forms and its search. A chip menu's `change()` returns the next view
 * and the history's note, so the menus, search and tests run the same code. A toolbar menu's
 * `run()` calls the report.
 * Loaded with the menus (menus.js).
 */

export { tableTopics, moreTopics, rowName } from "./toolbar-topics.js";
export { rowFoldTexts } from "./menu-fold.js";
export { chartTopics } from "./chart-topics.js";
export { axisTopics, filterZoneTopics, TOP_COUNTS, topText } from "./axis-topics.js";
export { formatLabel, valueTopics } from "./value-topics.js";
export { entryIds, afterDelete } from "./view-entries.js";
export { searchEntries, searchHits, SEARCH_HITS } from "./menu-search.js";

/** @typedef {import("./toolbar-topics.js").MovedButton} MovedButton */

/**
 * One choice of a topic: a menu item. `change` gives the next view and the history's note, or `run`
 * does what it does; `closes`: the menu closes after it (the chip it belongs to is replaced, or moves
 * away). `checkbox`: a switch (`checked` on or off) instead of one of several; `disabled` with the
 * `reason`; `info`: the id of its explanation (labels.settingInfo). `open`: the id of a topic whose
 * level it opens (after `run`; Back puts the focus on `backTo`, else on the choice), instead of applying; `dialog`: it
 * opens a dialog of its own (the help); `actions`: an entry's own actions next to it
 * (choices themselves, drawn as icon buttons with `label`); `color`: a colour field beside it, a menu
 * item that opens the browser's colour picker (`pick` gets #rrggbb), its dot in `shown` where the chart draws
 * another colour than `value`; `current`: the entry shown now. A switch
 * (`checkbox`) keeps its level open after it, so people flip several in a row.
 * @typedef {{ id: string, text: string, change?: () => { view: any, note: any } | null, run?: () => void, checked?: boolean,
 *   hint?: string, icon?: string, closes?: boolean, checkbox?: boolean, disabled?: boolean, reason?: string, info?: string,
 *   keywords?: string, open?: string, dialog?: boolean, backTo?: string, actions?: Array<Choice & { label: string }>, current?: boolean, testId?: string, label?: string,
 *   color?: { id: string, value: string, shown?: string, label: string, pick: (color: string) => void },
 *   tags?: Array<{ icon: string, text: string }>, className?: string, note?: string, noteInName?: boolean, scale?: string[], scaleDark?: readonly string[] }} Choice
 * `tags`: small marks after the text (the zones a field is in), hidden from assistive technology;
 * `scale`: the colours of a colour scale, low to high, drawn as a strip after the text (`scaleDark`: in the dark theme);
 * `note`: a line under the text that says what choosing it does, read with it (`noteInName`: as part of
 * its name, where it tells entries of the same text apart: a saved view's sheet); `className`: the
 * item's own class (a field's type).
 */

/**
 * One topic of a menu. `kind`: "segmented" its choices on the first level side by side, "inline" one
 * below the other (`titled`: under its title), "menu" a row that opens a level with its choices,
 * "panel" a row that opens a level with a form (the menu's component draws it, by the topic's id),
 * "nested" a row that opens another menu in levels: the menu's `panel()` for it must render a
 * LevelMenu, which draws the level's head (level-menu.jsx).
 * `state` is what is set, in short, on the row's right; `changed` marks a setting that is not the
 * default; `spoken`: the row's whole name for a screen reader, where ", changed" would not say what
 * the mark means; `rule`: a rule above its row; `info` the id of an explanation next to the level's title. `hidden`: a level a choice
 * opens, with no row of its own (`levelTitle` its title); `note`: a line under its choices.
 * @typedef {{ id: string, title: string, kind: "segmented" | "inline" | "menu" | "panel" | "nested", testId?: string,
 *   groups?: Array<{ title?: string, choices: Choice[] }>, state?: string | null, changed?: boolean, spoken?: string, rule?: boolean,
 *   icon?: string, titled?: boolean, info?: string, hidden?: boolean, levelTitle?: string, note?: string | null, noteId?: string, intro?: string,
 *   keywords?: string, searchExtra?: Array<{ id: string, text: string, focus?: string, choice?: Choice, keywords?: string }>,
 *   searchFor?: (query: string) => Array<{ id: string, text: string, focus?: string, choice: Choice, keywords?: string }> }} Topic
 * `keywords`: more words the search finds the topic's entries by (a choice's own `keywords` put it
 * first among the hits for them); `searchExtra`: more entries of a panel topic (a part of its level,
 * or a quick choice of it); `searchFor`: entries made from what is typed ("last 3 years", "from 2022").
 */
