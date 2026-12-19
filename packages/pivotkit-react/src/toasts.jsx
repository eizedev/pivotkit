/*
 * Short notes after an action ("Undone: Region removed", "Exported pivot.xlsx"), some with an action
 * button (Undo). They sit at the bottom edge of the part of the report that is on screen (under the
 * table, or at the bottom of the window when the report reaches past it) and go away after a few
 * seconds; while the pointer or the focus is on them they stay. Errors stay until they are closed. A
 * note closed by its own button leaves the focus on the report, and so does a note that goes while it
 * has the focus: replaced, or timed out (switching windows blurs its button and restarts the timers).
 * A screen reader hears each note once, its text without its buttons, from a live region of its own
 * (polite, an error assertive) that holds only the newest note: the notes on screen are no live region.
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "./icons.jsx";
import { activeIn, focusReportOf } from "./dom.js";
import { useIsoLayoutEffect } from "./iso.js";
import { withToast } from "./toast-list.js";
import { useSaid } from "./use-said.js";

/** How long a note stays, in milliseconds. */
export const SHOWN_MS = 6000;

/** @typedef {{ id: number, text: string, action?: { label: string, run: () => void }, tone?: "error" }} Toast */

export function useToasts() {
    const [toasts, setToasts] = useState(/** @type {Toast[]} */ ([]));
    const next = useRef(1);
    const timers = useRef(new Map());
    const paused = useRef(false);
    // what the live regions say: the newest note's text, an error's in its own
    const [status, sayStatus] = useSaid();
    const [alert, sayAlert] = useSaid();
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
            if (toast.tone === "error") {
                sayAlert(toast.text);
            } else {
                sayStatus(toast.text);
                if (!paused.current) {
                    arm(id);
                }
            }
            return id;
        },
        [arm, sayStatus, sayAlert]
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
    return { toasts, said: { status, alert }, push, dismiss, pause };
}

/**
 * One note on screen. When it goes while it has the focus, the focus moves to the report first, so
 * the report's keys keep working: the browser would drop it to the page. Its buttons move the focus
 * to the report on a click too, whether or not the click focused them (Safari's does not).
 * @param {{ toast: Toast, dismiss: (id: number) => void, closeLabel: string }} props
 */
function Note({ toast: t, dismiss, closeLabel }) {
    const note = useRef(/** @type {HTMLDivElement | null} */ (null));
    useIsoLayoutEffect(() => {
        const el = note.current;
        // runs before the note leaves the page, while it still has the focus
        return () => {
            if (el?.contains(activeIn(el))) {
                focusReportOf(el);
            }
        };
    }, []);
    const close = (/** @type {React.MouseEvent} */ e) => {
        focusReportOf(e.currentTarget);
        dismiss(t.id);
    };
    return (
        <div ref={note} className={`pk-toast${t.tone === "error" ? " pk-error" : ""}`}>
            {t.tone === "error" ? <Icon name="info" size={14} /> : null}
            <span className="pk-toast-text">{t.text}</span>
            {t.action ? (
                <button
                    type="button"
                    className="pk-link pk-toast-action"
                    onClick={(e) => {
                        close(e);
                        t.action?.run();
                    }}
                >
                    {t.action.label}
                </button>
            ) : null}
            <button type="button" className="pk-icon-btn pk-toast-x" aria-label={closeLabel} title={closeLabel} onClick={close}>
                <Icon name="x" size={14} />
            </button>
        </div>
    );
}

/**
 * @param {{ toasts: Toast[], said: { status: string, alert: string }, dismiss: (id: number) => void,
 *   pause: (on: boolean, list: Toast[]) => void, closeLabel: string }} props
 */
export function Toasts({ toasts, said, dismiss, pause, closeLabel }) {
    const hold = () => pause(true, toasts);
    // the pointer and the focus each hold the notes: one leaving starts the timers only when the other
    // is gone too, so a note never times out under the focus
    const release = (/** @type {React.SyntheticEvent<HTMLElement>} */ e, other) => {
        if (!e.currentTarget.matches(other)) {
            pause(false, toasts);
        }
    };
    return (
        <>
            <div className="pk-toasts" onMouseEnter={hold} onMouseLeave={(e) => release(e, ":focus-within")} onFocus={hold} onBlur={(e) => e.currentTarget.contains(/** @type {Node | null} */ (e.relatedTarget)) || release(e, ":hover")}>
                {toasts.map((t) => (
                    <Note key={t.id} toast={t} dismiss={dismiss} closeLabel={closeLabel} />
                ))}
            </div>
            <span className="pk-sr" role="status" aria-atomic="true" data-testid="toast-status">
                {said.status}
            </span>
            {/* an alert is read when it appears, so it is there only while it has words */}
            {said.alert ? (
                <span className="pk-sr" role="alert" data-testid="toast-alert">
                    {said.alert}
                </span>
            ) : null}
        </>
    );
}
