/*
 * What the parts of the menus read from the report (section.jsx, levels.jsx, popover.jsx): whether
 * the explanations ("i") show, the labels with the menus' texts, and the entry the help's "Show me"
 * marks. The context is part of the first load (PivotReport provides it); most parts that read it
 * load with the menus.
 */

import { createContext } from "react";

/**
 * @typedef {object} Help
 * @property {boolean} explain  the "i" of the settings are shown
 * @property {import("./labels.js").UiLabels | null} labels
 * @property {string | null} guide  the key of the control "Show me" marks (help-show.js), or null
 */

/** @type {import("react").Context<Help>} */
export const HelpContext = createContext(/** @type {Help} */ ({ explain: true, labels: null, guide: null }));

/**
 * The attributes that mark a control for "Show me" (styles.css: [data-pk-guided]) while `key` is the
 * one marked: its ring, and in a menu the focus when the menu opens (data-autofocus); a group of
 * controls (`focus` false) leaves the focus to the menu.
 * @param {string | null} guide  HelpContext's `guide`
 * @param {string | undefined} key  the control's key: its test id, or its topic's id
 * @param {boolean} [focus]
 */
export const guided = (guide, key, focus = true) => (guide !== null && guide === key ? { "data-pk-guided": "", "data-autofocus": focus ? "" : undefined } : null);
