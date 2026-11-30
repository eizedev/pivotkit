/*
 * The keyboard shortcuts, in words: the last row of the help's list (help-panel.jsx) and, with the
 * help switched off (`help={false}`), a level of More → Help (toolbar-panels.jsx). Loaded with
 * whichever of the two comes first.
 */

import React from "react";
import { SHORTCUTS } from "./tip-state.js";

/**
 * "Ctrl + Z" (⌘ on a Mac) and what each shortcut does.
 * @param {{ labels: any, mod: string }} props  `mod`: "⌘" on a Mac, else "Ctrl+"
 */
export function Shortcuts({ labels, mod }) {
    const key = (k) => (k === "Mod" ? (mod === "⌘" ? "⌘" : labels.keys.Mod) : Object.hasOwn(labels.keys, k) ? labels.keys[k] : k);
    return (
        <dl className="pk-shortcuts" data-testid="shortcuts">
            {SHORTCUTS.map((s) => (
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
