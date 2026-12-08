/*
 * The keyboard shortcuts, in words: the last row of the help's list (help-panel.jsx) and, with the
 * help switched off (`help={false}`), a level of More → Help (toolbar-panels.jsx). Loaded with
 * whichever of the two comes first.
 */

import React from "react";
import { SHORTCUTS } from "./shortcut-keys.js";

/**
 * "Ctrl + Z" (⌘ on a Mac) and what each shortcut does; pasting data only where the report loads data.
 * @param {{ labels: any, mod: string, paste: boolean }} props  `mod`: "⌘" on a Mac, else "Ctrl+";
 *   `paste`: the report loads data (allowImport)
 */
export function Shortcuts({ labels, mod, paste }) {
    const key = (k) => (k === "Mod" ? (mod === "⌘" ? "⌘" : labels.keys.Mod) : Object.hasOwn(labels.keys, k) ? labels.keys[k] : k);
    return (
        <dl className="pk-shortcuts" data-testid="shortcuts">
            {SHORTCUTS.filter((s) => paste || s.text !== "paste").map((s) => (
                <div key={s.text} className="pk-shortcut">
                    <dt>
                        {s.keys.map((k, i) => (
                            <React.Fragment key={k}>
                                {i ? " + " : null}
                                <kbd>{key(k)}</kbd>
                            </React.Fragment>
                        ))}
                    </dt>
                    <dd>{labels.shortcuts[s.text]}</dd>
                </div>
            ))}
        </dl>
    );
}
