/*
 * The field list: every column of the data with its type, searchable, each one draggable into a zone,
 * with a quick add (click: numbers go to Values, everything else to Rows; a field in that zone already
 * stays, and the status line says so) and a menu for every zone ("Add to Values again" for a second
 * value of a field).
 * Dropping a chip here removes it from the report. On a narrow report it is a modal drawer. A field
 * shows its display name and, when the host describes it (fieldDefaults), an "i" with the description;
 * the search finds a field by its name, its display name and its description. "Add to Filters" in the
 * menu opens the field's filter at once: Apply puts the field into Filters with the choice, Cancel
 * places nothing (a field in Filters already: its filter).
 *
 * For the keyboard the list is one stop of the Tab order (a roving tabindex): the arrow keys move up
 * and down between the fields and left and right between a field's grip, name, "i" and menu; Enter
 * on a name adds the field, Space on the grip picks it up, Shift+F10 (or the context menu key) opens
 * the menu of the field in focus. A link before it skips to the toolbar.
 */

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { ClearInput } from "./clear-input.jsx";
import { useModal } from "./dom.js";
import { useActiveDrag, useDragSource, useDropTarget } from "./dnd.jsx";
import { matchingFields } from "./field-info.js";
import { Icon, TYPE_ICON, ZONE_ICON } from "./icons.jsx";
import { InfoButton } from "./info.jsx";
import { fill } from "./labels.js";
import { fieldAction } from "./names.js";
import { SLOTS, opensMenu, roveTarget } from "./rove.js";
import { MenuButton, Option } from "./popover.jsx";
import { ZONES } from "./view-ops.js";

function FieldItem({ field, labels, zones, onAdd, onNote, onFilter, name, source, info, showInfo, stop }) {
    const { setNodeRef, isDragging, handleProps } = useDragSource(`field:${field.name}`, { kind: "field", field: field.name, type: field.type, label: name });
    const item = useRef(/** @type {HTMLLIElement | null} */ (null));
    const menu = useRef(/** @type {HTMLButtonElement | null} */ (null));
    const ref = (el) => {
        item.current = el;
        setNodeRef(el);
    };
    const typeLabel = labels.types[field.type] ?? field.type;
    // what a click does, said where it is said: the title and the accessible description
    const action = fieldAction(name, field.type, zones, labels);
    const describedBy = useId();
    // the one control of the list in the Tab order (FieldPanel), -1 for every other
    const slots = SLOTS.filter((x) => x !== "info" || (info && showInfo));
    const own = stop && slots.includes(stop) ? stop : stop ? "name" : null;
    const tab = (slot) => (own === slot ? 0 : -1);
    return (
        <li className={`pk-field${isDragging ? " pk-dragging" : ""}${zones.length ? " pk-placed" : ""}`} ref={ref} data-field={field.name}>
            {/* the grip: dragged into a zone; a click opens the field's menu (Add to) */}
            <span className="pk-handle" {...handleProps} tabIndex={tab("handle")} data-pk-slot="handle" aria-label={fill(labels.dragHandle, { field: name })} title={labels.dragIntoZone} onClick={() => menu.current?.click()}>
                <Icon name="grip" size={18} />
            </span>
            <span className={`pk-type pk-type-${field.type}`} title={typeLabel}>
                <Icon name={/** @type {any} */ (TYPE_ICON[field.type] ?? "text")} size={16} />
                <span className="pk-sr">{typeLabel}</span>
            </span>
            <button
                type="button"
                className="pk-field-name"
                tabIndex={tab("name")}
                data-pk-slot="name"
                onClick={() => {
                    if (action.kind) {
                        onAdd(field.name, action.zone);
                    } else {
                        onNote(fill(labels.alreadyIn, { field: name, zone: labels.zones[action.zone] }));
                    }
                }}
                // no title without an action: it would become the description
                title={action.description ? `${action.name} \u2013 ${action.description}` : undefined}
                aria-label={zones.length ? action.name : undefined}
                // a description of the field joins the action's (aria-describedby wins over aria-description)
                aria-description={info ? undefined : action.description || undefined}
                aria-describedby={info ? describedBy : undefined}
            >
                {/* two lines at most, broken between words only; the whole name on hover */}
                <span className="pk-field-title" title={source ? `${name} (${source})` : name}>
                    {wordsOf(name)}
                </span>
                {source ? (
                    <span className="pk-field-source" title={source}>
                        {source}
                    </span>
                ) : null}
            </button>
            {info ? (
                <span id={describedBy} className="pk-sr">
                    {[action.description, info.description].filter(Boolean).join(". ")}
                </span>
            ) : null}
            {zones.length ? (
                <span className="pk-badges" aria-hidden="true">
                    {zones.map((z) => (
                        <span key={z} className={`pk-badge pk-badge-${z} pk-zone-fill`} aria-hidden="true" title={fill(labels.inZone, { zone: labels.zones[z] })}>
                            <Icon name={/** @type {any} */ (ZONE_ICON[z])} size={12} />
                        </span>
                    ))}
                </span>
            ) : null}
            {/* after the badges: the "i" of every described field stands in one column */}
            {info && showInfo ? <InfoButton info={info} name={name} labels={labels} tabIndex={tab("info")} slot="info" /> : null}
            <MenuButton label={fill(labels.fieldMenu, { field: name })} icon="more" className="pk-icon-btn pk-field-menu" testId={`field-menu-${field.name}`} buttonRef={menu} tabIndex={tab("menu")} slot="menu">
                {(close) => (
                    <>
                        {ZONES.map((zone) => (
                            <Option
                                key={zone}
                                inMenu
                                icon={zone === "values" ? "sigma" : zone === "filters" ? "filter" : zone}
                                onSelect={() => {
                                    close();
                                    // into Filters through the field's filter: nothing placed until Apply
                                    if (zone === "filters" && onFilter) {
                                        onFilter(field.name, item.current);
                                    } else {
                                        onAdd(field.name, zone);
                                    }
                                }}
                                testId={`field-${zone === "filters" ? "filter" : zone}-${field.name}`}
                            >
                                {/* a second value of a field in Values is asked for here, never by a click */}
                                {fill(zone === "values" && zones.includes("values") ? labels.addAgain : labels.addTo, { zone: labels.zones[zone] })}
                            </Option>
                        ))}
                    </>
                )}
            </MenuButton>
        </li>
    );
}

/**
 * A field's name as words, each a box of its own: the name wraps between them only, and a word longer
 * than its line ends in "…" (styles.css: .pk-word) instead of breaking in the middle.
 * @param {string} name
 */
function wordsOf(name) {
    return name.split(/(\s+)/).map((part, i) => (i % 2 === 1 ? " " : part ? <span key={i} className="pk-word">{part}</span> : null));
}

/**
 * The field list's ref: its element kept in `el` and given to the drop target. The same function on
 * every render: a new one hands the drag's manager null and the element again, and it observes the
 * list anew each time.
 * @param {{ current: HTMLElement | null }} elRef
 * @param {(element: HTMLElement | null) => void} setNodeRef
 */
function useListRef(elRef, setNodeRef) {
    return useCallback(
        (node) => {
            elRef.current = node;
            setNodeRef(node);
        },
        [elRef, setNodeRef]
    );
}

/**
 * The hint under the panel's title. The drawer also has one for a touch screen, where a drag starts
 * with a long press: styles.css shows it there in place of the generic one (#1291).
 * @param {{ labels: import("./labels.js").UiLabels, drawer: boolean }} props
 */
function PanelHint({ labels, drawer }) {
    return (
        <>
            {drawer ? (
                <p className="pk-hint pk-touch-hint" data-testid="fields-touch-hint">
                    {labels.fieldsTouchHint}
                </p>
            ) : null}
            <p className="pk-hint">{labels.fieldsHint}</p>
        </>
    );
}

/**
 * @param {{ fields: Array<{ name: string, type: string }>, placed: Map<string, string[]>, labels: import("./labels.js").UiLabels,
 *   onAdd: (field: string, zone: string) => void, onNote: (text: string) => void, drawer: boolean, open: boolean, onClose: () => void,
 *   onFilter?: (field: string, anchor: HTMLElement | null) => void, showInfo?: boolean,
 *   nameOf: (field: string) => string, sourceNameOf?: (field: string) => string, info: Map<string, import("./field-info.js").FieldInfo>, onSkip?: () => void,
 *   collapsed?: boolean, onCollapse?: (collapsed: boolean) => void }} props
 *   `nameOf`: a field's display name; `info`: the host's descriptions by lower-case field name;
 *   `onSkip`: the link past the list to the toolbar (not in the drawer, which the toolbar opens);
 *   `collapsed`, `onCollapse`: the list folded to a rail ("Fields" and a search button) beside the
 *   report, and the change of it (not in the drawer)
 */
function FieldPanel({ fields, placed, labels, onAdd, onNote, onFilter, drawer, open, onClose, nameOf, sourceNameOf, info, showInfo = true, onSkip, collapsed = false, onCollapse }) {
    const [query, setQuery] = useState("");
    const active = useActiveDrag();
    const { setNodeRef, isOver } = useDropTarget("panel", { kind: "panel" });
    const shown = useMemo(() => matchingFields(fields, query, info, nameOf), [fields, query, info, nameOf]);
    const removing = active && active.kind !== "field";
    const modal = drawer && open;
    const el = useRef(/** @type {HTMLElement | null} */ (null));
    const { onKeyDown } = useModal(el, modal, onClose, "[data-pk-opener='fields']");
    const ref = useListRef(el, setNodeRef);
    // where the focus goes once the list folded or opened by a button of its own: the control that
    // stands in that button's place ("rail", "collapse") or the search field ("search")
    const refocus = useRef(/** @type {string | null} */ (null));
    const rail = collapsed && !drawer;
    useEffect(() => {
        const to = refocus.current;
        refocus.current = null;
        if (to && el.current) {
            /** @type {HTMLElement | null} */ (el.current.querySelector(`[data-pk-focus="${to}"], [data-pk-focus="${to}"] input`))?.focus();
        }
    }, [rail]);
    const fold = (next, to) => {
        refocus.current = to;
        onCollapse?.(next);
    };
    // the field and control of the list that is in the Tab order (the last one focused)
    const [stop, setStop] = useState(/** @type {{ field: string, slot: string } | null} */ (null));
    const current = stop && shown.some((f) => f.name === stop.field) ? stop : shown.length ? { field: shown[0].name, slot: "name" } : null;
    const list = useRef(/** @type {HTMLUListElement | null} */ (null));
    const keysId = useId();
    const onFocus = useCallback((e) => {
        const control = /** @type {HTMLElement} */ (e.target).closest?.("[data-pk-slot]");
        const row = control?.closest("[data-field]");
        if (control && row && list.current?.contains(row)) {
            setStop({ field: row.getAttribute("data-field") ?? "", slot: control.getAttribute("data-pk-slot") ?? "name" });
        }
    }, []);
    const onListKey = (e) => {
        const target = /** @type {HTMLElement} */ (e.target);
        // keys of a menu or an "i" opened from a field (portals) and of a field being dragged are theirs
        if (active || !list.current || !list.current.contains(target)) {
            return;
        }
        const rows = /** @type {HTMLElement[]} */ ([...list.current.querySelectorAll(":scope > [data-field]")]);
        const row = target.closest("[data-field]");
        const at = { row: rows.indexOf(/** @type {HTMLElement} */ (row)), slot: target.closest("[data-pk-slot]")?.getAttribute("data-pk-slot") ?? "name" };
        if (at.row < 0) {
            return;
        }
        if (opensMenu(e)) {
            e.preventDefault();
            /** @type {HTMLElement | null} */ (rows[at.row].querySelector("[data-pk-slot='menu']"))?.click();
            return;
        }
        const slotsOf = (i) => [...rows[i].querySelectorAll("[data-pk-slot]")].map((n) => n.getAttribute("data-pk-slot") ?? "");
        const next = roveTarget(e.key, at, rows.length, slotsOf);
        if (next) {
            e.preventDefault();
            /** @type {HTMLElement | null} */ (rows[next.row].querySelector(`[data-pk-slot='${next.slot}']`))?.focus();
        }
    };
    if (rail) {
        // a chip dropped here leaves the report, as on the open list
        return (
            <aside className={`pk-panel pk-rail${removing ? " pk-removing" : ""}${isOver && removing ? " pk-over" : ""}`} ref={ref} aria-label={labels.panel} data-testid="field-rail">
                <button type="button" className="pk-rail-open" aria-expanded={false} aria-label={labels.expandFields} title={labels.expandFields} onClick={() => fold(false, "collapse")} data-pk-focus="rail" data-testid="expand-fields">
                    <span className="pk-rail-title" aria-hidden="true">
                        {removing ? labels.dropToRemove : labels.fields}
                    </span>
                </button>
                <button type="button" className="pk-icon-btn" aria-label={labels.searchFields} title={labels.searchFields} onClick={() => fold(false, "search")} data-testid="rail-search">
                    <Icon name="search" />
                </button>
                {/* while a chip is dragged: said where it can go */}
                <span className="pk-sr" role="status" data-testid="rail-status">
                    {removing ? labels.dropToRemove : ""}
                </span>
            </aside>
        );
    }
    return (
        <aside
            className={`pk-panel${removing ? " pk-removing" : ""}${isOver && removing ? " pk-over" : ""}`}
            ref={ref}
            aria-label={labels.panel}
            role={modal ? "dialog" : undefined}
            aria-modal={modal ? true : undefined}
            onKeyDown={modal ? onKeyDown : undefined}
        >
            {onSkip && !drawer ? (
                <button type="button" className="pk-skip" onClick={onSkip} data-testid="skip-to-toolbar">
                    {labels.skipToToolbar}
                </button>
            ) : null}
            <div className="pk-panel-head">
                <h2 className="pk-panel-title">{labels.fields}</h2>
                {onCollapse && !drawer ? (
                    <button type="button" className="pk-icon-btn" aria-expanded={true} aria-label={labels.collapseFields} title={labels.collapseFields} onClick={() => fold(true, "rail")} data-pk-focus="collapse" data-testid="collapse-fields">
                        <span aria-hidden="true">«</span>
                    </button>
                ) : null}
                {drawer ? (
                    <button type="button" className="pk-icon-btn" onClick={onClose} aria-label={labels.hideFields} title={labels.hideFields}>
                        <Icon name="x" />
                    </button>
                ) : null}
            </div>
            <PanelHint labels={labels} drawer={drawer} />
            <label className="pk-search" data-pk-focus="search">
                <Icon name="search" />
                <span className="pk-sr">{labels.searchFields}</span>
                <ClearInput type="search" value={query} placeholder={labels.searchFields} onChange={setQuery} clearLabel={labels.clearText} data-autofocus="" data-testid="field-search" />
            </label>
            {/* a list (role kept where list-style: none would drop it), named, with its keys as its description */}
            <ul className="pk-field-list" ref={list} role="list" aria-label={labels.fields} aria-describedby={keysId} onFocus={onFocus} onKeyDown={onListKey} data-testid="field-list">
                {shown.map((f) => (
                    <FieldItem
                        key={f.name}
                        field={f}
                        labels={labels}
                        zones={placed.get(f.name.toLowerCase()) ?? []}
                        onAdd={onAdd}
                        onNote={onNote}
                        onFilter={onFilter}
                        showInfo={showInfo}
                        stop={current && current.field === f.name ? current.slot : null}
                        name={nameOf(f.name)}
                        // a field the report gives a name of its own (#158): the name it has without it, under it
                        source={sourceNameOf && sourceNameOf(f.name) !== nameOf(f.name) ? sourceNameOf(f.name) : undefined}
                        // only a description makes the "i": a label alone needs no button
                        info={info.get(f.name.toLowerCase())?.description ? info.get(f.name.toLowerCase()) : undefined}
                    />
                ))}
            </ul>
            <p id={keysId} hidden>
                {labels.fieldListKeys}
            </p>
            {shown.length === 0 ? <p className="pk-hint">{fields.length ? fill(labels.noFieldMatch, { query }) : labels.emptyFields}</p> : null}
            {removing ? (
                <div className="pk-remove-hint" aria-hidden="true">
                    <Icon name="trash" /> {labels.dropToRemove}
                </div>
            ) : null}
        </aside>
    );
}

/**
 * The field list in the report's layout: its slot (a drawer on a narrow report, with a scrim behind
 * it), wired to placing a field, filtering one and folding the list to a rail.
 * @param {{ slotRef: React.MutableRefObject<HTMLDivElement | null>, root: React.RefObject<HTMLElement | null>, labels: any,
 *   fields: ReturnType<typeof import("./use-fields.js").useFields>, placing: ReturnType<typeof import("./use-placing.js").usePlacing>,
 *   drawer: ReturnType<typeof import("./use-drawer.js").useDrawer>, dismissed: ReturnType<typeof import("./use-dismissed.js").useDismissed>,
 *   announce: (text: string) => void }} props  slotRef: the slot, which the drawer makes inert while closed
 */
export function FieldSlot({ slotRef, root, labels, fields, placing, drawer, dismissed, announce }) {
    return (
        <>
            <div className="pk-panel-slot" ref={slotRef}>
                <FieldPanel
                    fields={fields.fields}
                    placed={fields.placed}
                    labels={labels}
                    onAdd={(f, z) => {
                        placing.addTo(f, z);
                        drawer.closeIfNarrow();
                    }}
                    onNote={(text) => announce(text)}
                    onFilter={placing.filterField}
                    nameOf={fields.nameOf}
                    sourceNameOf={fields.sourceNameOf}
                    info={fields.fieldInfo}
                    showInfo={dismissed.showFieldInfo}
                    drawer={drawer.narrow}
                    open={drawer.open}
                    onClose={drawer.close}
                    collapsed={dismissed.railed}
                    onCollapse={dismissed.collapseFields}
                    onSkip={() => /** @type {HTMLElement | null | undefined} */ (root.current?.querySelector(".pk-toolbar button:not([disabled])"))?.focus()}
                />
            </div>
            {drawer.open ? <div className="pk-scrim pk-drawer-scrim" onClick={drawer.close} aria-hidden="true" /> : null}
        </>
    );
}
