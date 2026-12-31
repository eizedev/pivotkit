/*
 * The pivot table from pivotkit-core's grid: sticky header rows and row labels, groups that expand
 * and collapse, subtotal and total rows, subtotal columns with an edge before them and a title that
 * says what they add up, colour scales and data bars, a click (or Enter) on a value
 * for its rows (a cell with no rows behind it is not clickable; the arrow keys still stop on it). Header cells with a field name or a value name can be dragged into a zone with the
 * mouse; the same moves are in the chips' menus. From VIRTUAL_FROM body rows on only the visible rows
 * are rendered (virtual.js). The table keeps the focus where it was when a group is expanded or
 * collapsed: on the same toggle. A header of a field the host describes (fieldDefaults) carries the
 * description as its tooltip and accessible description. The text of a row field's name and of a
 * value's name is a button that sorts (header-sort.js: headerSortTarget); the cell's edges stay free.
 */

import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useDragSource } from "./dnd.jsx";
import { Icon, ZONE_ICON } from "./icons.jsx";
import { cornerLabel, headerField, scopeOf } from "./header-cells.js";
import { fieldLabel } from "pivotkit-core";
import { fill } from "./labels.js";
import { headerSortMark, refLabel, sortText } from "./names.js";
import { headerSortTarget } from "./header-sort.js";
import { itemKey, sortOf } from "./view-ops.js";
import { VIRTUAL_FROM, rowLabelOf, sliceRows, windowOf } from "./virtual.js";
import { useTableFit } from "./use-table-fit.js";
import { HelpContext, guided } from "./help.js";

const totalClass = (t) => (t === 2 ? " pk-grand" : t === 1 ? " pk-sub" : "");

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
        return { "--pk-cell-bg": s.color, "--pk-cell-dark": s.dark };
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
 * @param {import("./header-sort.js").HeaderSortTarget} target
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
    const { setNodeRef, isDragging } = useDragSource(`table:${source.zone}:${source.index}:${source.field ?? ""}`, source);
    return (
        <th ref={setNodeRef} className={`${className} pk-draggable${isDragging ? " pk-dragging" : ""}`} style={style} colSpan={colSpan} rowSpan={rowSpan} scope={scope} data-kind={cell.kind} title={tooltip ? description : undefined} aria-description={description} aria-sort={sort ?? undefined}>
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
 * The columns' names as the header writes them, by path (itemKey): "2025 › Jul" for a sort by one column.
 * @param {import("pivotkit-core").Grid} grid
 * @returns {Map<string, string>}
 */
function columnNamesOf(grid) {
    // a subtotal's header ("2024 Total") has its group's path: the group's own label names it
    const headers = grid.rows.slice(0, grid.headerRows).flat().flatMap((cell) => (cell?.kind === "colHeader" && cell.valueIndex === undefined && !cell.total && cell.colPath?.length ? [{ text: cell.text, path: cell.colPath }] : []));
    const texts = new Map(headers.map(({ path, text }) => [itemKey(path), text]));
    const nameOf = (path) => path.map((item, i) => texts.get(itemKey(path.slice(0, i + 1))) ?? String(item)).join(" › ");
    return new Map(headers.map(({ path }) => [itemKey(path), nameOf(path)]));
}

/**
 * @param {{ grid: import("pivotkit-core").Grid, view: any, labels: import("./labels.js").UiLabels,
 *   onToggle: (axis: string, path: any[]) => void, onCell: (cell: object) => void, version: unknown, hintId?: string,
 *   onRowLabel?: (label: string | null) => void, infoOf?: (field: string) => { description?: string } | undefined, showInfo?: boolean,
 *   typeOf?: (field: string) => string | undefined, ownOrder?: (field: string) => import("./view-ops.js").OwnOrder, onSort?: (field: string, sort: object | null) => void }} props
 *   `onRowLabel`: the whole label of the row of a focused value or a tapped row label while the table
 *   is virtual (its labels are cut to one line); null when there is none to show; `infoOf`: the host's
 *   description of a field; `showInfo` false: no tooltip for it (the accessible description stays);
 *   `onSort`: a header was clicked, the field's new sort entry (setSort's argument); `typeOf` the
 *   column type of a field (of its source for a grouping), `ownOrder` the order a field has of its own (ownOrderOf)
 */
export function PivotTable({ grid, view, labels, onToggle: toggleGroup, onCell, version, hintId, onRowLabel, infoOf, showInfo = true, typeOf = () => undefined, ownOrder = () => null, onSort }) {
    const wrap = useRef(/** @type {HTMLDivElement | null} */ (null));
    const table = useRef(/** @type {HTMLTableElement | null} */ (null));
    const bodyCount = grid.rows.length - grid.headerRows;
    const virtual = bodyCount >= VIRTUAL_FROM;
    const [scroll, setScroll] = useState({ top: 0, height: 600 });
    const { rowHeight, head, lefts, tops, fixedWidths } = useTableFit(wrap, table, grid, version, virtual, setScroll);
    const [active, setActive] = useState(/** @type {{ r: number, c: number } | null} */ (null));
    const { guide } = useContext(HelpContext);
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

    const win = virtual ? windowOf({ count: bodyCount, scrollTop: scroll.top - head, viewport: scroll.height, rowHeight }) : { start: 0, end: bodyCount, padTop: 0, padBottom: 0 };
    const rows = useMemo(() => sliceRows(grid, win.start, win.end), [grid, win.start, win.end]);

    // A scroll can follow focus before the next render. Check the row just named in the status line.
    const shownRow = useRef(/** @type {{ r: number, span: number } | null} */ (null));
    useEffect(() => {
        shownRow.current = null;
        onRowLabel?.(null);
    }, [grid, onRowLabel]);
    const canShowRowLabel = virtual && onRowLabel;
    const showRowLabel = (/** @type {number} */ r, span = 1) => {
        shownRow.current = { r, span };
        onRowLabel?.(rowLabelOf(grid, r));
    };
    const clearRowLabel = () => {
        if (shownRow.current !== null) {
            shownRow.current = null;
            onRowLabel?.(null);
        }
    };
    // the label goes when the focus leaves the table, or when its row is scrolled out of view
    const onScroll = (/** @type {React.UIEvent<HTMLDivElement>} */ e) => {
        const box = e.currentTarget;
        setScroll({ top: box.scrollTop, height: box.clientHeight });
        const row = shownRow.current;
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
            const y = r * rowHeight;
            const room = el.clientHeight - head;
            if (y < el.scrollTop || y + rowHeight > el.scrollTop + room) {
                el.scrollTop = Math.max(0, y - Math.max(0, room - rowHeight) / 2);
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

    const columnNames = useMemo(() => columnNamesOf(grid), [grid]);

    /** The text of a sortable header: a button with the mark of its order (null: not sortable). */
    const sortButton = (cell, target) => {
        // a header keeps its width: its mark follows the last word but takes no room, hanging into
        // the cell's end padding (styles.css .pk-th-arrow), so twelve months do not widen the table
        // (#70) and a word that fits the header is not broken for the mark's room ("Categor" over "y");
        // the order in use in the sort colour
        const { order, sorted, glyph, next, own } = headerSortMark(view, target, ownOrder(target.field));
        const field = fieldLabel(target.field, labels.core);
        const column = target.column ? columnNames.get(itemKey(target.column)) : undefined;
        // a sort in words; no entry is the field's own order
        const words = (s, options) => sortText(view, s ?? own, labels, s?.column ? columnNames.get(itemKey(s.column)) : undefined, options);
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
            sort: sorted ? order : null,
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
                <th key={col} scope="row" className={`pk-th pk-rowHeader pk-sticky${totalClass(cell.total)}${rowSpan > 1 ? " pk-span" : ""}`} style={stickyStyle(col)} rowSpan={rowSpan > 1 ? rowSpan : undefined} colSpan={colSpan > 1 ? colSpan : undefined} title={virtual ? cell.text : undefined} onClick={canShowRowLabel ? () => showRowLabel(r, rowSpan) : undefined}>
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
                onFocus={canShowRowLabel ? () => showRowLabel(r) : undefined}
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
