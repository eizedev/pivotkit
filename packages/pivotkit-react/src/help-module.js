/*
 * The help's parts, loaded on first use after the menus (lazy-menus.jsx: loadHelp): its list with the
 * topics' answers (help-panel.jsx), and the help at More, the note on More and the card of "Show me"
 * (help-extras.jsx), with the topics in English and German (help-topics.js). A module of its own, so
 * the first load holds only the help's button.
 */

export { HelpPanel } from "./help-panel.jsx";
export { HelpExtras } from "./help-extras.jsx";
