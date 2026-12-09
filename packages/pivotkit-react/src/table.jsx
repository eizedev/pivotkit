/*
 * The pivot table from pivotkit-core's grid: sticky header rows and row labels, groups that expand
 * and collapse, subtotal and total rows, subtotal columns with an edge before them and a title that
 * says what they add up, colour scales and data bars, a click (or Enter) on a value
 * for its rows (a cell with no rows behind it is not clickable; the arrow keys still stop on it). Header cells with a field name or a value name can be dragged into a zone with the
 * mouse; the same moves are in the chips' menus. From VIRTUAL_FROM body rows on only the visible rows
 * are rendered (virtual.js). The table keeps the focus where it was when a group is expanded or
 * collapsed: on the same toggle. A header of a field the host describes (fieldDefaults) carries the
 * description as its tooltip and accessible description. The text of a row field's name and of a
 * value's name is a button that sorts (view-ops.js: headerSortTarget); the cell's edges stay free.
 */

import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useDragSource } from "./dnd.jsx";
import { useIsoLayoutEffect } from "./iso.js";
import { Icon, ZONE_ICON } from "./icons.jsx";
import { cornerLabel, headerField, scopeOf } from "./header-cells.js";
import { fieldLabel } from "pivotkit-core";
import { fill } from "./labels.js";
import { refLabel, sortGlyph, sortText } from "./names.js";
import { headerSortState, headerSortTarget, nextHeaderSort, sortOf } from "./view-ops.js";
import { VIRTUAL_FROM, longestLabels, rowLabelOf, sliceRows, windowOf } from "./virtual.js";
import { commonCap } from "./label-room.js";
import { HelpContext, guided } from "./help.js";

const totalClass = (t) => (t === 2 ? " pk-grand" : t === 1 ? " pk-sub" : "");

/** The labels of a row label column a virtual table measures for its width: the longest by characters. */
const MEASURED_LABELS = 50;
/** The widest a row label column of a virtual table gets, in em: a longer label ends in "…" (its title is whole). */
const LABEL_MAX_EM = 28;

/** Pixels added to the widest label: the layout rounds, a font's hinting differs by a pixel. */
const LABEL_SLACK = 2;

/**
 * The width of each row label column of a virtual table, in px: its longest labels (by characters)
 * measured in the table itself (a hidden span next to a label, so its font, weight, figures and size
 * are the table's; a total's label bold, as drawn), with a group's toggle where a label has one, at
 * most LABEL_MAX_EM. Measured per grid and again when the font changes (see the effect), so the
 * column keeps its width while the rows on screen change (#110, #121).
 * @param {import("pivotkit-core").Grid} grid
 * @param {HTMLTableElement} table
 * @returns {number[] | null}
 */
function labelWidths(grid, table) {
    const text = table.querySelector("tbody th.pk-rowHeader .pk-th-text");
    const content = text?.parentElement;
    if (!text || !content) {
        return null;
    }
    const probe = table.ownerDocument.createElement("span");
    probe.className = "pk-th-text";
    probe.setAttribute("aria-hidden", "true");
    Object.assign(probe.style, { position: "absolute", visibility: "hidden", whiteSpace: "pre", width: "auto", minWidth: "0", maxWidth: "none", overflow: "visible" });
    content.append(probe);
    try {
        const widthOf = (/** @type {{ text: string, total: boolean }} */ l) => {
            probe.style.fontWeight = l.total ? "var(--pk-weight-bold)" : "";
            probe.textContent = l.text;
            return probe.getBoundingClientRect().width;
        };
        const em = parseFloat(getComputedStyle(text).fontSize) || 14;
        const toggle = table.querySelector(".pk-toggle");
        const gap = parseFloat(getComputedStyle(content).columnGap) || 0;
        const toggleWidth = (toggle ? toggle.getBoundingClientRect().width : em * 1.7) + gap;
        const widths = [];
        for (let c = 0; c < grid.rowHeaderColumns; c++) {
            const most = Math.max(0, ...longestLabels(grid, c, MEASURED_LABELS).map((l) => widthOf(l) + (l.toggle ? toggleWidth : 0)));
            widths.push(Math.min(Math.ceil(most) + LABEL_SLACK, LABEL_MAX_EM * em));
        }
        return widths;
    } finally {
        probe.remove();
    }
}

/** The width of an element's box, in px. */
const widthOf = (/** @type {Element} */ el) => el.getBoundingClientRect().width;

/**
 * How much room the row labels, the field names and the value names take (#584, styles.css). The
 * first that keeps the table inside its box wins:
 * - "natural": each at its natural width, on one line;
 * - "share": the table as wide as its box, every label and name wraps between words as needed;
 * - no attribute: the caps, with --pk-row-room the widest a row label may be for the table to fit
 *   beside its value columns;
 * - the caps with data-pk-tight (labelRoom, #1223): when the caps' least width pushes the first value
 *   column out of the box, up to two label columns share what that column leaves, the room still
 *   free beside it included;
 * - with the caps, data-pk-words keeps each row label's words whole (#1088) while the first value
 *   column still fits beside the labels; without it a word longer than its cap breaks.
 * Each step is measured from the same start, so the outcome never depends on the last one: the
 * states cannot take turns. Set on the element, not rendered, before the first paint. The box keeps
 * its scroll bar's gutter (styles.css), so its width does not change with the state.
 * @param {HTMLTableElement} table
 * @param {HTMLElement} box the table's scroll box
 * @param {number} columns the row label columns
 */
function fitLabels(table, box, columns) {
    if (box.clientWidth === 0) {
        return;
    }
    table.removeAttribute("data-pk-tight");
    const over = () => box.scrollWidth - box.clientWidth;
    table.setAttribute("data-pk-labels", "natural");
    table.removeAttribute("data-pk-words");
    table.style.removeProperty("--pk-row-room");
    const head = table.tHead ? table.tHead.rows : [];
    const last = head[head.length - 1];
    const overflow = over();
    if (overflow <= 0 || !last) {
        return;
    }
    // each label column's natural width, without the cell's padding, border and drag grip
    const cells = [...last.cells].slice(0, columns);
    const extras = cells.map((cell) => {
        const s = getComputedStyle(cell);
        const grip = cell.querySelector(":scope > .pk-th-grip");
        return parseFloat(s.paddingLeft) + parseFloat(s.paddingRight) + parseFloat(s.borderLeftWidth) + parseFloat(s.borderRightWidth) + (grip ? widthOf(grip) + parseFloat(getComputedStyle(grip).marginLeft) : 0);
    });
    const widths = cells.map((cell, c) => widthOf(cell) - extras[c]);
    // wrapping can give back at most the width of what may wrap: the value names, and the row labels
    // unless a virtual table fixes them. Beyond that the layout pass of "share" is spared.
    const names = [...last.querySelectorAll("th.pk-colHeader .pk-th-content")].reduce((sum, el) => sum + widthOf(el), 0);
    const pliable = names + (table.classList.contains("pk-virtual") ? 0 : widths.reduce((a, b) => a + b, 0));
    if (overflow < pliable) {
        table.setAttribute("data-pk-labels", "share");
        if (over() <= 0) {
            return;
        }
    }
    // the caps; the value columns' width with their names capped too: what they leave the labels
    table.removeAttribute("data-pk-labels");
    const values = widthOf(table) - cells.reduce((sum, cell) => sum + widthOf(cell), 0);
    labelRoom(table, box, widths, extras.reduce((a, b) => a + b, 0), values);
    // whole words while the first value column still fits; a virtual table cuts its labels instead
    if (!table.classList.contains("pk-virtual")) {
        table.setAttribute("data-pk-words", "");
        table.toggleAttribute("data-pk-words", valueInView(table, box));
    }
}

/**
 * Sets --pk-row-room, the widest a row label may be: the labels share `room` (commonCap). Infinity,
 * every label fits at its natural width: that width, not rounded, makes the table fit by
 * construction, as the labels take at most the room they were given.
 * @param {HTMLTableElement} table
 * @param {number[]} widths each label column's natural width
 * @param {number} room what the label columns may take together
 * @returns {number} the width set, in px; Infinity when every label keeps its natural width
 */
function rowRoom(table, widths, room) {
    const cap = commonCap(widths, room);
    const px = Number.isFinite(cap) ? Math.floor(cap) : Math.max(0, ...widths);
    table.style.setProperty("--pk-row-room", `${px}px`);
    return Number.isFinite(cap) ? px : Infinity;
}

/** The levels of row labels a phone still shows values beside (docs/reference/react-layout.md, #584). */
const TIGHT_LEVELS = 2;
/** The least room, in em of the table's text, that labels give up their least width for (#1223). */
const TIGHT_LEAST_EM = 2;

/**
 * The room of the capped row labels: what the value columns leave. When the labels' least width
 * (styles.css) pushes the first value column out of the box, as in a host's narrow card (#1223), up
 * to TIGHT_LEVELS label columns give it up (data-pk-tight) and share what that column leaves. The
 * room counts each column's header padding and grip, more than a row label's cell takes: a second
 * step gives the labels what is still free beside the first value column, no more. If that room is
 * under TIGHT_LEAST_EM or the column still does not fit, the labels keep their least width.
 * A virtual table may be tight too: its labels are cut with "…" and shown whole in the cell's title
 * and the status line, so a value in view is worth the narrower cut.
 * @param {HTMLTableElement} table
 * @param {HTMLElement} box the table's scroll box
 * @param {number[]} widths each label column's natural width
 * @param {number} extra the label columns' header padding, borders and grips together
 * @param {number} values the value columns' width
 */
function labelRoom(table, box, widths, extra, values) {
    const capped = () => rowRoom(table, widths, box.clientWidth - values - extra);
    capped();
    const first = table.tBodies[0]?.querySelector("td");
    if (!first || widths.length === 0 || widths.length > TIGHT_LEVELS || valueInView(table, box)) {
        return;
    }
    // first the attribute: a value's name then wraps under its icon (styles.css), and the first value
    // column is measured at that width. Its width is taken not to change with the labels' room:
    // valueInView below checks that it fits
    table.setAttribute("data-pk-tight", "");
    let room = rowRoom(table, widths, box.clientWidth - widthOf(first) - extra);
    const free = box.clientWidth - (first.getBoundingClientRect().right - table.getBoundingClientRect().left);
    if (Number.isFinite(room) && free >= 1) {
        room = rowRoom(table, widths, widths.reduce((sum, w) => sum + Math.min(w, room), 0) + free);
    }
    if (room < TIGHT_LEAST_EM * parseFloat(getComputedStyle(first).fontSize) || !valueInView(table, box)) {
        table.removeAttribute("data-pk-tight");
        capped();
    }
}

/**
 * Whether the first value column shows whole beside the row labels while the box is scrolled to its
 * start; for a table of labels alone, whether it fits its box.
 * @param {HTMLTableElement} table
 * @param {HTMLElement} box the table's scroll box
 */
function valueInView(table, box) {
    const end = (table.tBodies[0]?.querySelector("td") ?? table).getBoundingClientRect().right;
    return end - table.getBoundingClientRect().left <= box.clientWidth + 0.5;
}

/** What the labels' width depends on besides the grid: the table's font and size. */
const fontOf = (/** @type {HTMLTableElement} */ table) => {
    const s = getComputedStyle(table);
    return `${s.fontFamily}|${s.fontSize}|${s.fontWeight}`;
};

/** The middle of the theme's colour scale: the host's --pk-scale-mid, else halfway from low to high. */
const SCALE_MID = "var(--pk-scale-mid, color-mix(in srgb, var(--pk-scale-low), var(--pk-scale-high)))";

/**
 * Inline style of a value cell with conditional formatting: custom properties the stylesheet reads.
 * @returns {any}
 */
function conditionalStyle(cell) {
    const s = cell.style;
    if (!s) {
        return undefined;
    }
    if (s.scale !== undefined && s.color) {
        return { "--pk-cell-bg": s.color };
    }
    if (s.scale !== undefined) {
        // a scale without colours of its own: the theme's low and high colours (--pk-scale-*), through
        // a middle colour where the host sets --pk-scale-mid (else halfway between them)
        const t = Math.max(0, Math.min(1, s.scale));
        const [from, to, part] = t < 0.5 ? ["var(--pk-scale-low)", SCALE_MID, t * 2] : [SCALE_MID, "var(--pk-scale-high)", (t - 0.5) * 2];
        return { "--pk-cell-bg": `color-mix(in srgb, ${to} ${Math.round(part * 100)}%, ${from})` };
    }
    if (s.bar !== undefined) {
        return { "--pk-bar": `${Math.round(s.bar * 1000) / 10}%`, ...(s.color ? { "--pk-bar-color": s.color } : {}) };
    }
    return undefined;
}

/** A value cell with rows behind it: a click or Enter opens them. */
const drillable = (cell) => cell.valueIndex !== undefined && cell.hasRows !== false;

/** The first value cell of the body: row (from 0) and column, or null. */
function firstValueCell(grid) {
    for (let r = 0; r < grid.rows.length - grid.headerRows; r++) {
        const c = grid.rows[grid.headerRows + r].findIndex((cell) => cell && cell.kind === "value" && cell.valueIndex !== undefined);
        if (c !== -1) {
            return { r, c };
        }
    }
    return null;
}

/**
 * The tooltip of a header that sorts, also the button's description once it is sorted: a sorted
 * header says its order, then what the next click does ("Sorted: largest Units first. Click: A to
 * Z"), the same for every kind of sort; any other header what a click does.
 * @param {any} view
 * @param {{ field: string, ref?: { field: string | null, agg: string }, column?: any[] }} target  headerSortTarget's
 * @param {any} next  nextHeaderSort's: the sort entry the click sets, null for the field's own order
 * @param {boolean} sorted  whether the header shows the order in use
 * @param {{ labels: any, field: string, column?: string, words: (s: any, options?: { state?: boolean }) => string }} texts
 *   the field's and the column's names; `words` says a sort in words (sortText), null the field's own order
 * @returns {string}
 */
function sortHint(view, target, next, sorted, { labels, field, column, words }) {
    if (sorted) {
        return fill(labels.headerSortedHint, { order: words(sortOf(view, target.field), { state: true }), next: words(next, { state: true }) });
    }
    if (target.ref && next) {
        const value = refLabel(view, target.ref, labels);
        return fill(next.order === "desc" ? labels.headerSortDesc : labels.headerSortAsc, { value: column ? fill(labels.valueInColumn, { value, column }) : value });
    }
    return fill(labels.headerSort, { field, order: words(next) });
}

/** A header cell that can be dragged into a zone: a field name in the corner or a value name. */
function DraggableHeader({ cell, source, children, className, style, colSpan, rowSpan, scope, description, tooltip = true, sort }) {
    const { setNodeRef, isDragging, itemProps } = useDragSource(`table:${source.zone}:${source.index}:${source.field ?? ""}`, source);
    return (
        <th ref={setNodeRef} {...itemProps} className={`${className} pk-draggable${isDragging ? " pk-dragging" : ""}`} style={style} colSpan={colSpan} rowSpan={rowSpan} scope={scope} data-kind={cell.kind} title={tooltip ? description : undefined} aria-description={description} aria-sort={sort ?? undefined}>
            {children}
            <Icon name="grip" size={12} className="pk-th-grip" />
        </th>
    );
}

/**
 * The content of a header cell: a field's name with its zone's icon and, but for a value name repeated
 * over the columns, its zone's fill (`named`, header-cells.js); a group's toggle; the sort button
 * (`sorting`) or the text.
 */
function HeaderContent({ cell, named, sorting, labels, onToggle }) {
    return (
        <span className={named ? `pk-th-content pk-th-field pk-th-zone-${named.zone}${named.fill ? " pk-zone-fill" : ""}` : "pk-th-content"}>
            {named ? <Icon name={/** @type {any} */ (ZONE_ICON[named.zone])} size={14} className="pk-th-zone" /> : null}
            {cell.toggle ? <Toggle toggle={cell.toggle} text={cell.text} labels={labels} onToggle={onToggle} /> : null}
            {sorting ? sorting.content : <span className="pk-th-text">{cell.text}</span>}
        </span>
    );
}

/**
 * An empty corner heads no cell: a plain cell, not a header without a name. `label` names the fields
 * on each axis for a screen reader (the empty corner is one cell, its parts merged).
 */
function BlankCorner({ className, style, colSpan, rowSpan, label }) {
    return (
        <td className={`${className} pk-blank`} style={style} colSpan={colSpan} rowSpan={rowSpan}>
            {label ? <span className="pk-sr">{label}</span> : null}
        </td>
    );
}

/** The key of a toggle, to find it again after the table changed. */
const toggleKey = (axis, path) => `${axis}:${JSON.stringify(path)}`;

function Toggle({ toggle, text, labels, onToggle }) {
    const name = fill(toggle.collapsed ? labels.expand : labels.collapse, { label: text });
    return (
        <button type="button" className={`pk-toggle${toggle.collapsed ? "" : " pk-open"}`} aria-expanded={!toggle.collapsed} aria-label={name} title={name} data-pk-toggle={toggleKey(toggle.axis, toggle.path)} onClick={() => onToggle(toggle.axis, toggle.path)}>
            <Icon name="chevronRight" size={16} />
        </button>
    );
}

/**
 * Web fonts that finished loading (document.fonts), counted: the table's labels are measured again.
 * @param {React.RefObject<HTMLTableElement | null>} table
 */
function useFontsLoaded(table) {
    const [fontsLoaded, setFontsLoaded] = useState(0);
    useEffect(() => {
        const fonts = table.current?.ownerDocument.fonts;
        if (!fonts) {
            return undefined;
        }
        let live = true;
        const loaded = () => live && setFontsLoaded((n) => n + 1);
        fonts.addEventListener?.("loadingdone", loaded);
        // a font still loading when the table was first measured
        if (fonts.status === "loading") {
            fonts.ready.then(loaded, () => undefined);
        }
        return () => {
            live = false;
            fonts.removeEventListener?.("loadingdone", loaded);
        };
    }, [table]);
    return fontsLoaded;
}

/**
 * @param {{ grid: import("pivotkit-core").Grid, view: any, labels: import("./labels.js").UiLabels,
 *   onToggle: (axis: string, path: any[]) => void, onCell: (cell: object) => void, version: unknown, hintId?: string,
 *   onRowLabel?: (label: string | null) => void, infoOf?: (field: string) => { description?: string } | undefined, showInfo?: boolean,
 *   typeOf?: (field: string) => string | undefined, hostOrdered?: (field: string) => boolean, onSort?: (field: string, sort: object | null) => void }} props
 *   `onRowLabel`: the whole label of the row of a focused value or a tapped row label while the table
 *   is virtual (its labels are cut to one line); null when there is none to show; `infoOf`: the host's
 *   description of a field; `showInfo` false: no tooltip for it (the accessible description stays);
 *   `onSort`: a header was clicked, the field's new sort entry (setSort's argument); `typeOf` the
 *   column type of a field (of its source for a grouping), `hostOrdered` whether the host gives the field an order
 */
export function PivotTable({ grid, view, labels, onToggle: toggleGroup, onCell, version, hintId, onRowLabel, infoOf, showInfo = true, typeOf = () => undefined, hostOrdered = () => false, onSort }) {
    const wrap = useRef(/** @type {HTMLDivElement | null} */ (null));
    const table = useRef(/** @type {HTMLTableElement | null} */ (null));
    const bodyCount = grid.rows.length - grid.headerRows;
    const virtual = bodyCount >= VIRTUAL_FROM;
    const [scroll, setScroll] = useState({ top: 0, height: 600 });
    const [rowHeight, setRowHeight] = useState(34);
    const [lefts, setLefts] = useState(/** @type {number[]} */ ([]));
    const [tops, setTops] = useState(/** @type {number[]} */ ([]));
    const [headHeight, setHeadHeight] = useState(0);
    // the width of the table's box, measured: the sticky offsets of the label columns follow it
    const [width, setWidth] = useState(0);
    const [active, setActive] = useState(/** @type {{ r: number, c: number } | null} */ (null));
    // a virtual table's row label columns: one width each, measured once per grid (labelWidths)
    const [labelsWide, setLabelsWide] = useState(/** @type {{ grid: unknown, font: string, fonts: number, widths: number[] } | null} */ (null));
    const fontsLoaded = useFontsLoaded(table);
    const { guide } = useContext(HelpContext);
    // the table's font (fontOf), read when it resizes; and what fitLabels last measured for
    const [font, setFont] = useState("");
    const fitted = useRef(/** @type {unknown[]} */ ([]));
    const fixedWidths = virtual && labelsWide?.grid === grid ? labelsWide.widths : null;
    // the cell the arrow keys moved to, until a render with it as the active cell has focused it: the
    // effect runs after every render, also one that commits before the move's (a scroll), whose
    // active cell is still the one before
    const focusNext = useRef(/** @type {{ r: number, c: number } | null} */ (null));
    // what a screen reader hears after a header sorted the rows
    const [sortNote, setSortNote] = useState("");
    const focusToggle = useRef(/** @type {string | null} */ (null));
    const onToggle = useCallback(
        (axis, path) => {
            focusToggle.current = toggleKey(axis, path);
            toggleGroup(axis, path);
        },
        [toggleGroup]
    );

    // a virtual table measures its row labels before the first paint of a grid, and again when the
    // table's font or size changed (a host's --pk-font-size, a theme) or a web font arrived; never
    // because other rows came into view
    useIsoLayoutEffect(() => {
        const t = table.current;
        if (!virtual || !t) {
            return;
        }
        const font = fontOf(t);
        if (labelsWide?.grid !== grid || labelsWide.font !== font || labelsWide.fonts !== fontsLoaded) {
            const widths = labelWidths(grid, t);
            if (widths) {
                setLabelsWide({ grid, font, fonts: fontsLoaded, widths });
            }
        }
    });

    // the measured height of a body row and the widths of the row label columns (sticky offsets)
    useIsoLayoutEffect(() => {
        const t = table.current;
        if (!t) {
            return;
        }
        // first: the labels' width decides the heights and widths measured below. Once for each
        // table, grid, box width, font and fixed label widths: a new view alone does not change it
        const key = [t, grid, width, font, fontsLoaded, fixedWidths];
        if (wrap.current && !key.every((v, i) => v === fitted.current[i])) {
            fitted.current = key;
            fitLabels(t, wrap.current, grid.rowHeaderColumns);
        }
        const row = t.tBodies[0]?.querySelector("tr[data-r]");
        if (row && row.getBoundingClientRect().height > 0) {
            setRowHeight(row.getBoundingClientRect().height);
        }
        const headRows = t.tHead ? [...t.tHead.rows] : [];
        setHeadHeight(t.tHead ? t.tHead.offsetHeight : 0);
        // fractional: offsetTop rounds, and a row 36.8 px high left a 0.2 px gap under the first header
        // row through which the body showed while it scrolled (#9)
        const top = t.tHead ? t.tHead.getBoundingClientRect().top : 0;
        const ys = headRows.map((tr) => tr.getBoundingClientRect().top - top);
        setTops((old) => (old.length === ys.length && old.every((v, i) => Math.abs(v - ys[i]) < 0.01) ? old : ys));
        const last = headRows[headRows.length - 1];
        if (last) {
            const xs = [];
            let x = 0;
            for (let c = 0; c < grid.rowHeaderColumns && c < last.cells.length; c++) {
                xs.push(x);
                x += last.cells[c].getBoundingClientRect().width;
            }
            setLefts((old) => (old.length === xs.length && old.every((v, i) => Math.abs(v - xs[i]) < 0.5) ? old : xs));
        }
        // width and fonts: whether the table fits, and the labels' cap, follow the report and its font
    }, [grid, version, width, font, fixedWidths, fontsLoaded]);

    useEffect(() => {
        const el = wrap.current;
        if (!el) {
            return undefined;
        }
        const update = () => {
            setScroll({ top: el.scrollTop, height: el.clientHeight });
            setWidth(el.clientWidth);
            // a host's --pk-font-size or a theme resizes the table alone: its labels fit again
            if (table.current) {
                setFont(fontOf(table.current));
            }
        };
        update();
        const ro = typeof ResizeObserver === "function" ? new ResizeObserver(update) : null;
        ro?.observe(el);
        // the table itself too: a new font or size changes it, and its labels are measured again
        if (table.current) {
            ro?.observe(table.current);
        }
        return () => ro?.disconnect();
    }, []);

    const head = headHeight || rowHeight * grid.headerRows;
    const win = virtual ? windowOf({ count: bodyCount, scrollTop: scroll.top - head, viewport: scroll.height, rowHeight }) : { start: 0, end: bodyCount, padTop: 0, padBottom: 0 };
    const rows = useMemo(() => sliceRows(grid, win.start, win.end), [grid, win.start, win.end]);

    // the body row the status line names, while it does
    // (with its grid: a row of another grid names nothing)
    const [shownRow, setLabelRow] = useState(/** @type {{ r: number, span: number, grid: unknown } | null} */ (null));
    const labelRow = shownRow && shownRow.grid === grid ? shownRow : null;
    // a label shown for another grid (or a table no longer virtual) would name the wrong row
    useEffect(() => {
        onRowLabel?.(null);
    }, [grid, onRowLabel]);
    const showRowLabel = virtual && onRowLabel
        ? (/** @type {number} */ r, span = 1) => {
              setLabelRow({ r, span, grid });
              onRowLabel(rowLabelOf(grid, r));
          }
        : undefined;
    const clearRowLabel = () => {
        if (labelRow !== null) {
            setLabelRow(null);
            onRowLabel?.(null);
        }
    };
    // the label goes when the focus leaves the table, or when its row is scrolled out of view
    const onScroll = (/** @type {React.UIEvent<HTMLDivElement>} */ e) => {
        const box = e.currentTarget;
        setScroll({ top: box.scrollTop, height: box.clientHeight });
        const row = labelRow;
        if (row !== null) {
            // the rows it names (a merged label: all of them), against the box under the sticky header
            const y = head + row.r * rowHeight - box.scrollTop;
            if (y + row.span * rowHeight <= head || y >= box.clientHeight) {
                clearRowLabel();
            }
        }
    };
    const onBlur = (/** @type {React.FocusEvent<HTMLDivElement>} */ e) => {
        if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget))) {
            clearRowLabel();
        }
    };

    // the first value cell takes the focus stop of the table
    const firstValue = useMemo(() => firstValueCell(grid), [grid]);
    const current = active && active.r < bodyCount && grid.rows[grid.headerRows + active.r]?.[active.c]?.kind === "value" ? active : firstValue;

    const move = (dr, dc) => {
        if (!current) {
            return;
        }
        let { r, c } = current;
        const valueAt = (rr, cc) => {
            const cell = grid.rows[grid.headerRows + rr]?.[cc];
            return cell && cell.kind === "value" && cell.valueIndex !== undefined;
        };
        for (let step = 0; step < Math.max(bodyCount, grid.columnCount); step++) {
            r += dr;
            c += dc;
            if (r < 0 || r >= bodyCount || c < grid.rowHeaderColumns || c >= grid.columnCount) {
                return;
            }
            if (valueAt(r, c)) {
                break;
            }
        }
        if (!valueAt(r, c)) {
            return;
        }
        focusNext.current = { r, c };
        setActive({ r, c });
        const el = wrap.current;
        if (virtual && el) {
            const y = (grid.headerRows + r) * rowHeight;
            if (y < el.scrollTop + rowHeight * grid.headerRows || y + rowHeight > el.scrollTop + el.clientHeight) {
                el.scrollTop = Math.max(0, y - el.clientHeight / 2);
            }
        }
    };

    useEffect(() => {
        const key = focusToggle.current;
        if (key && table.current) {
            focusToggle.current = null;
            const button = [...table.current.querySelectorAll("button[data-pk-toggle]")].find((b) => b.getAttribute("data-pk-toggle") === key);
            /** @type {HTMLElement | undefined} */ (button)?.focus({ preventScroll: true });
        }
        const next = focusNext.current;
        if (next && current && current.r === next.r && current.c === next.c) {
            // a virtual table may not show the row yet: the request waits for a render that does
            const td = /** @type {HTMLElement | null} */ (table.current?.querySelector(`td[data-r="${current.r}"][data-c="${current.c}"]`));
            if (td) {
                focusNext.current = null;
                td.focus({ preventScroll: false });
            }
        }
    });

    const onKeyDown = (e) => {
        const keys = { ArrowDown: [1, 0], ArrowUp: [-1, 0], ArrowRight: [0, 1], ArrowLeft: [0, -1] };
        if (keys[e.key] && e.target instanceof HTMLTableCellElement) {
            e.preventDefault();
            const [dr, dc] = keys[e.key];
            move(dr, dc);
        } else if ((e.key === "Enter" || e.key === " ") && e.target instanceof HTMLTableCellElement && current) {
            e.preventDefault();
            const cell = grid.rows[grid.headerRows + current.r][current.c];
            if (cell && drillable(cell)) {
                onCell(cell);
            }
        }
    };

    /** The text of a sortable header: a button with the mark of its order (null: not sortable). */
    const sortButton = (cell, target) => {
        const state = headerSortState(view, target);
        const next = nextHeaderSort(view, target, hostOrdered(target.field));
        const field = fieldLabel(target.field, labels.core);
        const column = target.column ? columnNames.get(JSON.stringify(target.column)) : undefined;
        // a sort in words; no entry is the field's default order
        const words = (s, options) => sortText(view, s ?? { by: hostOrdered(target.field) ? "custom" : "label", order: "asc" }, labels, s?.column ? columnNames.get(JSON.stringify(s.column)) : undefined, options);
        // a header keeps its width: its mark follows the last word but takes no room, hanging into
        // the cell's end padding (styles.css .pk-th-arrow), so twelve months do not widen the table
        // (#70) and a word that fits the header is not broken for the mark's room ("Categor" over "y")
        // every sortable header shows a mark, so a reader sees that it sorts (#920): the glyph of the
        // order in use (a sort by label, a field's name sorted by a value, a custom order), in the sort
        // colour; else up and down
        const sorted = state.chosen || state.order === "other";
        const glyph = sorted ? sortGlyph(sortOf(view, target.field)) : "arrowUpDown";
        const click = () => {
            onSort?.(target.field, next);
            setSortNote(fill(labels.headerSorted, { field, order: words(next) }));
        };
        const hint = sortHint(view, target, next, sorted, { labels, field, column, words });
        return {
            // aria-sort on each header whose sort is in use: ascending or descending for a sort by label
            // or a value's name, "other" for a field's name sorted by a value or in a custom order.
            // Several headers can carry it: an outer and an inner field both sorted, and the innermost
            // field's sort by a value on its name and on the value's name (the WAI-ARIA APG assumes one
            // sorted column; a pivot table sorts each field of Rows on its own, #1219)
            sort: sorted ? state.order : null,
            content: (
                // the order in use and the next click's as the button's description (it replaces the
                // title's), not its name: the name heads every cell below
                <button type="button" className={`pk-th-sort${sorted ? " pk-sorted" : ""}`} aria-description={sorted ? hint : undefined} title={hint} onClick={click}>
                    <span className="pk-th-text">{cell.text}</span>
                    <Icon name={glyph} size={14} className="pk-th-arrow" />
                </button>
            )
        };
    };

    // the columns' names as the header writes them, by path: "2025 › Jul" for a sort by one column
    const columnNames = (() => {
        const texts = new Map();
        for (const row of grid.rows.slice(0, grid.headerRows)) {
            for (const cell of row) {
                // a subtotal's header ("2024 Total") has its group's path: the group's own label names it
                if (cell?.kind === "colHeader" && cell.valueIndex === undefined && !cell.total && cell.colPath?.length) {
                    texts.set(JSON.stringify(cell.colPath), cell.text);
                }
            }
        }
        const names = new Map();
        for (const key of texts.keys()) {
            const path = JSON.parse(key);
            names.set(key, path.map((_, i) => texts.get(JSON.stringify(path.slice(0, i + 1))) ?? String(path[i])).join(" › "));
        }
        return names;
    })();

    // the first column of a subtotal column's values: an edge before it sets it apart from its group
    const subStart = (col) => {
        const data = grid.dataColumns[col - grid.rowHeaderColumns];
        return data && data.total === 1 && data.valueIndex <= 0 ? " pk-sub-start" : "";
    };
    const stickyStyle = (col, extra) => (col < grid.rowHeaderColumns && lefts[col] !== undefined ? { left: lefts[col], ...extra } : extra);
    const headerCell = (cell, r, c) => {
        const top = { top: tops[r] ?? r * rowHeight };
        const sticky = c < grid.rowHeaderColumns;
        const className = `pk-th pk-${cell.kind}${totalClass(cell.total)}${subStart(c)}${sticky ? " pk-sticky" : ""}`;
        const target = onSort ? headerSortTarget(view, cell, typeOf) : null;
        const sorting = target ? sortButton(cell, target) : null;
        // a field's name: its zone's icon, and its fill (header-cells.js)
        const named = headerField(view, cell, r === grid.headerRows - 1);
        const content = <HeaderContent cell={cell} named={named} sorting={sorting} labels={labels} onToggle={onToggle} />;
        const props = { className, style: stickyStyle(c, top), colSpan: cell.colSpan, rowSpan: cell.rowSpan, scope: scopeOf(cell, named) };
        if (cell.kind === "corner" && !cell.field && !cell.text) {
            return <BlankCorner key={c} className={className} style={props.style} colSpan={cell.colSpan} rowSpan={cell.rowSpan} label={cornerLabel(view, labels)} />;
        }
        if (cell.kind === "corner" && cell.field) {
            const zone = view.rows.includes(cell.field) ? "rows" : "cols";
            return (
                <DraggableHeader key={c} {...props} cell={cell} source={{ kind: "table", field: cell.field, zone, index: view[zone].indexOf(cell.field), label: cell.text }} description={infoOf?.(cell.field)?.description} tooltip={showInfo} sort={sorting?.sort}>
                    {content}
                </DraggableHeader>
            );
        }
        if (cell.kind === "colHeader" && cell.valueIndex !== undefined && r === grid.headerRows - 1) {
            const spec = view.values[cell.valueIndex];
            return (
                <DraggableHeader key={c} {...props} cell={cell} source={{ kind: "table", field: spec?.field ?? null, zone: "values", index: cell.valueIndex, label: cell.text }} description={spec?.field ? infoOf?.(spec.field)?.description : undefined} tooltip={showInfo} sort={sorting?.sort}>
                    {content}
                </DraggableHeader>
            );
        }
        // a subtotal column's label says what it adds up (the same text as the tip)
        const title = cell.kind === "colHeader" && cell.total === 1 && r < grid.headerRows - 1 ? labels.tips.colSubtotals : undefined;
        return (
            <th key={c} {...props} title={title} aria-sort={sorting?.sort ?? undefined}>
                {content}
            </th>
        );
    };

    const bodyCell = ({ cell, col, rowSpan, colSpan }, r) => {
        if (cell.kind === "rowHeader") {
            return (
                <th key={col} scope="row" className={`pk-th pk-rowHeader pk-sticky${totalClass(cell.total)}${rowSpan > 1 ? " pk-span" : ""}`} style={stickyStyle(col)} rowSpan={rowSpan > 1 ? rowSpan : undefined} colSpan={colSpan > 1 ? colSpan : undefined} title={virtual ? cell.text : undefined} onClick={showRowLabel ? () => showRowLabel(r, rowSpan) : undefined}>
                    <span className="pk-th-content" style={fixedWidths && colSpan <= 1 && fixedWidths[col] !== undefined ? { width: fixedWidths[col] } : undefined}>
                        {cell.toggle ? <Toggle toggle={cell.toggle} text={cell.text} labels={labels} onToggle={onToggle} /> : null}
                        <span className="pk-th-text">{cell.text}</span>
                    </span>
                </th>
            );
        }
        const isValue = cell.valueIndex !== undefined;
        const clickable = isValue && drillable(cell);
        const focus = current && current.r === r && current.c === col;
        const cond = conditionalStyle(cell);
        return (
            <td
                key={col}
                className={`pk-td${totalClass(cell.total)}${subStart(col)}${clickable ? " pk-clickable" : ""}${cell.valueType === "text" ? " pk-text" : ""}${cond ? (cell.style.bar !== undefined ? " pk-has-bar" : " pk-has-scale") : ""}`}
                style={cond}
                data-r={r}
                data-c={col}
                tabIndex={isValue ? (focus ? 0 : -1) : undefined}
                {...guided(guide, `cell-${r}-${col}`)}
                onClick={clickable ? () => { setActive({ r, c: col }); onCell(cell); } : undefined}
                onFocus={showRowLabel ? () => showRowLabel(r) : undefined}
            >
                {cell.text}
                {/* an empty cell is still a stop of the arrow keys: a screen reader hears why it is empty */}
                {isValue && cell.text === "" ? <span className="pk-sr pk-no-copy">{cell.hasRows ? labels.emptyValue : labels.emptyCell}</span> : null}
            </td>
        );
    };

    const columns = grid.columnCount;
    return (
        <div className="pk-table-wrap" ref={wrap} onScroll={virtual ? onScroll : undefined} onBlur={virtual ? onBlur : undefined} data-testid="pivot-table">
            {onSort ? (
                <span className="pk-sr" role="status" data-testid="sort-status">
                    {sortNote}
                </span>
            ) : null}
            {/* --pk-row-cols: the row label columns share the cap (styles.css); fitLabels sets the rest */}
            <table ref={table} className={`pk-table${virtual ? " pk-virtual" : ""}${grid.columnCount === grid.rowHeaderColumns ? " pk-labels-only" : ""}`} style={/** @type {any} */ ({ "--pk-row-cols": grid.rowHeaderColumns })} onKeyDown={onKeyDown} aria-rowcount={grid.rows.length} aria-label={labels.tableName} aria-describedby={hintId}>
                <thead>
                    {grid.rows.slice(0, grid.headerRows).map((row, r) => (
                        <tr key={r}>{row.map((cell, c) => (cell ? headerCell(cell, r, c) : null))}</tr>
                    ))}
                </thead>
                <tbody>
                    {win.padTop > 0 ? (
                        <tr className="pk-spacer" aria-hidden="true" style={{ height: win.padTop }}>
                            <td colSpan={columns} />
                        </tr>
                    ) : null}
                    {rows.map(({ index, cells }) => (
                        <tr key={index} data-r={index} aria-rowindex={grid.headerRows + index + 1} className={totalClass(grid.bodyRows[index]?.total).trim() || undefined}>
                            {cells.map((c) => bodyCell(c, index))}
                        </tr>
                    ))}
                    {win.padBottom > 0 ? (
                        <tr className="pk-spacer" aria-hidden="true" style={{ height: win.padBottom }}>
                            <td colSpan={columns} />
                        </tr>
                    ) : null}
                </tbody>
            </table>
        </div>
    );
}
