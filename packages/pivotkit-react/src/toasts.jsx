/*
 * Short notes after an action ("Undone: Region removed", "Exported pivot.xlsx"), some with an action
 * button (Undo). They sit at the bottom edge of the part of the report that is on screen (under the
 * table, or at the bottom of the window when the report reaches past it), are read out by a
 * polite live region and go away after a few seconds; while the pointer or the focus is on them they
 * stay. Errors stay until they are closed. A note closed by its own button leaves the focus on the report.
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "./icons.jsx";
import { focusReportOf } from "./dom.js";
import { withToast } from "./toast-list.js";

/** How long a note stays, in milliseconds. */
export const SHOWN_MS = 6000;

/** @typedef {{ id: number, text: string, action?: { label: string, run: () => void }, tone?: "error" }} Toast */

export function useToasts() {
    const [toasts, setToasts] = useState(/** @type {Toast[]} */ ([]));
    const next = useRef(1);
    const timers = useRef(new Map());
    const paused = useRef(false);
    const dismiss = useCallback((id) => {
        setToasts((list) => list.filter((t) => t.id !== id));
        clearTimeout(timers.current.get(id));
        timers.current.delete(id);
    }, []);
    const arm = useCallback(
        (id) => {
            clearTimeout(timers.current.get(id));
            timers.current.set(id, setTimeout(() => dismiss(id), SHOWN_MS));
        },
        [dismiss]
    );
    const push = useCallback(
        (/** @type {Omit<Toast, "id">} */ toast) => {
            const id = next.current++;
            setToasts((list) => withToast(list, { ...toast, id }));
            if (toast.tone !== "error" && !paused.current) {
                arm(id);
            }
            return id;
        },
        [arm]
    );
    /** Stops the timers while the user reads or reaches a note; starts them again afterwards. */
    const pause = useCallback(
        (on, list) => {
            paused.current = on;
            for (const t of list) {
                if (on) {
                    clearTimeout(timers.current.get(t.id));
                } else if (t.tone !== "error") {
                    arm(t.id);
                }
            }
        },
        [arm]
    );
    useEffect(() => {
        const map = timers.current;
        return () => map.forEach((t) => clearTimeout(t));
    }, []);
    return { toasts, push, dismiss, pause };
}

/** @param {{ toasts: Toast[], dismiss: (id: number) => void, pause: (on: boolean, list: Toast[]) => void, closeLabel: string }} props */
export function Toasts({ toasts, dismiss, pause, closeLabel }) {
    const hold = () => pause(true, toasts);
    // the pointer and the focus each hold the notes: one leaving starts the timers only when the other
    // is gone too, so a note never times out under the focus and takes it along
    const release = (/** @type {React.SyntheticEvent<HTMLElement>} */ e, other) => {
        if (!e.currentTarget.matches(other)) {
            pause(false, toasts);
        }
    };
    // its button goes with the note: the focus moves to the report first, so its keys keep working
    const close = (/** @type {React.MouseEvent} */ e, id) => {
        focusReportOf(e.currentTarget);
        dismiss(id);
    };
    return (
        <div className="pk-toasts" role="status" aria-live="polite" aria-atomic="false" onMouseEnter={hold} onMouseLeave={(e) => release(e, ":focus-within")} onFocus={hold} onBlur={(e) => e.currentTarget.contains(e.relatedTarget) || release(e, ":hover")}>
            {toasts.map((t) => (
                <div key={t.id} className={`pk-toast${t.tone === "error" ? " pk-error" : ""}`} role={t.tone === "error" ? "alert" : undefined}>
                    {t.tone === "error" ? <Icon name="info" size={14} /> : null}
                    <span className="pk-toast-text">{t.text}</span>
                    {t.action ? (
                        <button
                            type="button"
                            className="pk-link pk-toast-action"
                            onClick={(e) => {
                                close(e, t.id);
                                t.action?.run();
                            }}
                        >
                            {t.action.label}
                        </button>
                    ) : null}
                    <button type="button" className="pk-icon-btn pk-toast-x" aria-label={closeLabel} title={closeLabel} onClick={(e) => close(e, t.id)}>
                        <Icon name="x" size={14} />
                    </button>
                </div>
            ))}
        </div>
    );
}
