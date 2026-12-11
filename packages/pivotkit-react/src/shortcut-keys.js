/*
 * The keyboard shortcuts the help lists (shortcuts.jsx), loaded with the help or More's level of
 * them, not with the first render: the keys (with "Mod" for Ctrl or ⌘) and the key of their text in
 * labels.shortcuts.
 */

export const SHORTCUTS = Object.freeze([
    { keys: ["Mod", "Z"], text: "undo" },
    { keys: ["Mod", "Shift", "Z"], text: "redo" },
    { keys: ["Arrow keys"], text: "move" },
    { keys: ["Enter"], text: "open" },
    { keys: ["Space"], text: "drag" },
    { keys: ["Escape"], text: "close" },
    { keys: ["Arrow keys"], text: "fields" },
    { keys: ["Shift", "F10"], text: "fieldMenu" },
    // only where the report loads data (allowImport): Shortcuts' `paste`
    { keys: ["Mod", "V"], text: "paste" }
]);
