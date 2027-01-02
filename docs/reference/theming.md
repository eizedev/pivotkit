---
title: Theming
hide:
  - toc
description: Style a pivotkit report with the --pk-* CSS custom properties - colours, sizes, fonts, font weights, corners, focus rings, chart colours - in light and dark, for the React component, the web component and the files it exports.
---

# Theming

Every colour, font, font weight, spacing, size, corner, focus ring and duration of the report is a
CSS custom property whose name starts with `--pk-`, apart from a few exceptions
[below](#sizes-and-motion). Set the ones you want to change. The rest keep their
defaults. There is no other styling interface: no class names to target, no `::part()` names. The
chart, the HTML report, print and the Excel export take the tokens that apply to what they draw.

The tokens are not part of the [versioning promise](../versioning.md#what-is-public-interface). A
minor release can change them. The changelog names the change.

The name, icon, links and accent colour of the services' own pages are settings of their own: [your own name, colours and links](branding.md).

## Light and dark

`theme` is a prop or an attribute. Its value is `"auto"`, `"light"` or `"dark"`. With `"auto"` the
report follows, in this order:

1. the nearest `data-theme="light"` or `data-theme="dark"` above it, on `<html>` or on a shadow
   root's host
2. the system's `prefers-color-scheme`

It changes when they change. The report shows its theme as `data-pk-theme="light|dark"` on its root.
The root is `.pk-root` in React and the element itself for `<pivot-report>`. Read the attribute or
style with it, but do not set it.

Write your dark colours for `[data-pk-theme="dark"]`, as in the examples below. Do not write them for
an attribute of the page such as `html[data-theme="dark"]`. The exports read the light theme by
showing it on the report for a moment ([below](#the-excel-export)). Rules on the page's attribute
would put your dark colours into a workbook or an HTML report. For a reader whose screen is dark, the
HTML report reads your dark colours the same way, from `[data-pk-theme="dark"]`
([below](#the-html-report-on-a-dark-screen)).

## In React

The defaults have zero specificity (`:where()`). A plain rule on `.pk-root`, or on the class you pass
as `className`, overrides them:

```css
/* a host mapping its own theme */
.pk-root {
    --pk-accent: var(--host-primary);
    --pk-radius: 4px;
}
.pk-root[data-pk-theme="dark"] {
    --pk-surface: #101418;
    --pk-text: #e6e6e6;
}
```

## On the web component

The report's styles live in its shadow root. No CSS of the page reaches in, and none of the
report's reaches out. The `--pk-*` tokens cross when you set them **on the element**. A token set
higher up, on `body` for example, does not reach the report: the report declares every token on the
element's `:host`.

```css
pivot-report {
    --pk-accent: #0a7d5a;
    --pk-radius: 4px;
    --pk-font: "Inter", sans-serif;
}
pivot-report[data-pk-theme="dark"] {
    --pk-surface: #101418;
}
```

Inherited properties cross every shadow root as usual. The report inherits the font family and
size through the element.

## Tokens

| Token | What | Light | Dark |
| --- | --- | --- | --- |
| `--pk-font` | Font family; unset, the report inherits the page's font. | the page's | the page's |
| `--pk-font-size` | Body text: the host's size, at least 14 px. Other sizes are relative to it. | `max(14px, 1em)` | as light |
| `--pk-weight-normal`<br>`--pk-weight-medium`<br>`--pk-weight-strong`<br>`--pk-weight-bold` | Font weights, the only ones the report uses: plain text inside a bolder part (hints, table cells); a light emphasis (row labels, the Table/Chart switch); titles, field chips and emphasis (buttons, links, chosen options, subtotals, the chart's title and group labels); grand totals and step numbers ([below](#font-weights)) | `400`<br>`500`<br>`600`<br>`700` | as light |
| `--pk-surface`<br>`--pk-surface-2`<br>`--pk-surface-3`<br>`--pk-surface-raised` | Background, panels and zones, hover, popovers | `#ffffff`<br>`#f5f6f8`<br>`#eaecef`<br>`#ffffff` | `#1f1f1f`<br>`#262626`<br>`#333333`<br>`#262626` |
| `--pk-text`<br>`--pk-muted` | Text; secondary text, the icon buttons until hovered (×, "i", a field's menu) and an action that would change nothing | `#212121`<br>`#616161` | `#e2e2e2`<br>`#aeaeae` |
| `--pk-border`<br>`--pk-border-strong`<br>`--pk-grid` | Borders, table lines (`--pk-border-strong` also the line before a subtotal column) | `#e0e0e0`<br>`#c4c4c4`<br>`#eaecef` | `#3a3a3a`<br>`#535353`<br>`#2a2a2a` |
| `--pk-input-border` | The edge of a text field, a search and a select in a menu (3:1 against the surfaces) | `#808080` | `#858585` |
| `--pk-accent`<br>`--pk-accent-text`<br>`--pk-accent-soft` | Primary buttons, selection, the text actions of the menus (Back, Reset filter, Clear, Select all, Swap rows and columns), text on the accent, soft highlight | `#176bc4`<br>`#ffffff`<br>`#e3effb` | `#90caf9`<br>`#0b1a2b`<br>`#253442` |
| `--pk-drop`<br>`--pk-drop-border` | A zone while something is dragged over it; the dashed edge every zone shows while something is dragged (3:1) | `#d6e7f9`<br>`#8a8a8a` | `#223d58`<br>`#7a7a7a` |
| `--pk-rule` | The rule between the groups of a menu (3:1 against the menu: More's groups have no titles) and the dashed one between the parts of a group (the chart's Display) | `#808080` | `#858585` |
| `--pk-note` | Notes and hints above the result | `#eef5fc` | `#212c37` |
| `--pk-scale-low`<br>`--pk-scale-mid`<br>`--pk-scale-high` | A colour scale whose view names no colours: low, an optional middle, high. The scales a person picks in the value menu are not tokens: the view stores their colours, and each has light and dark tones of its own. Low and high are the heatmap's colours (`--pk-heat-low`, `--pk-heat-high`), so a theme that sets those colours both; without `--pk-scale-mid` the scale runs straight from low to high. The Excel export writes them as the light theme resolves them ([below](#the-excel-export)) | `var(--pk-heat-low)`<br>not set<br>`var(--pk-heat-high)` | as light (the dark heat colours) |
| `--pk-bar-inset` | The room between a data bar and its cell's left and right edge, so the bars of two cells side by side keep twice that between them. A length of 0 or more. The HTML report takes it too ([the Excel export](#the-excel-export) does not) | `3px` | as light |
| `--pk-small`<br>`--pk-target`<br>`--pk-target-touch` | Secondary text, never below 14 px; the smallest hit area of a control; that of every button, tab, chip and menu row on a touch screen (`pointer: coarse`) | `max(14px, 0.93em)`<br>`24px`<br>`44px` | as light |
| `--pk-shadow-sm`<br>`--pk-scrim`<br>`--pk-scrim-light` | Chip shadow; behind sheets and the drawer; behind the drill-down | see `styles.css` | see `styles.css` |
| `--pk-total`<br>`--pk-total-strong` | Subtotal and grand total rows and columns | `#f5f6f8`<br>`#eaecef` | `#262626`<br>`#303030` |
| `--pk-danger`<br>`--pk-danger-soft`<br>`--pk-warn`<br>`--pk-focus` | Remove and errors; the card of a filter that shows nothing; a warning in a line of text (the days of a range without data); the focus ring | `#c62828`<br>`#fdecea`<br>`#9a5700`<br>`#176bc4` | `#ef9a9a`<br>`#3a1f1d`<br>`#fb8c00`<br>`#90caf9` |
| `--pk-radius`<br>`--pk-radius-sm` | Corners of panels, zones and popovers; of buttons, chips, fields and a field's name in the table's header | `8px`<br>`8px` | as light |
| `--pk-radius-xs`<br>`--pk-radius-mark`<br>`--pk-radius-icon` | Smaller corners, half of `--pk-radius-sm` (set that one and these follow): links, a list's options, a column's sort button and keys; small parts inside a chip, a cell or a list (a field's grip, a badge, a filter's value, the fold button of a group in the table); a field's type icon | `calc(var(--pk-radius-sm) / 2)` (4 px), each | as light |
| `--pk-radius-card`<br>`--pk-radius-chart` | The chart's tooltip and the HTML report's chart card; the chart's bars and pie slices (a heatmap's cells three quarters of it) | `8px`<br>`var(--pk-radius-xs)` (4 px) | as light |
| `--pk-font-mono` | The code font of the text field a view's JSON is pasted into | `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` | as light |
| `--pk-chart-title-size`<br>`--pk-chart-text-size` | The chart's title; its other text: the axes, the legend and the labels on the marks ([below](#chart-colours)) | `max(16px, var(--pk-font-size))`<br>`var(--pk-small)` | as light |
| `--pk-chart-tile-size`<br>`--pk-chart-tile-weight`<br>`--pk-chart-tile-padding` | The text on a treemap's tiles: its size, the weight of a tile's name (the value takes `--pk-weight-normal`), the room between it and the tile's edge | `var(--pk-chart-text-size)`<br>`var(--pk-weight-strong)`<br>`8px` | as light |
| `--pk-focus-width`<br>`--pk-focus-offset`<br>`--pk-glow-width`<br>`--pk-ring-width` | The focus ring's width and its gap to the control (in a list, a cell or a segmented button it sits inside the control, as wide); the soft ring around a focused text field and a zone a field is dragged over; the inset ring of a zone a field is dropped on to remove it (a clickable cell's hover ring is three quarters of it, a file drop's one and a half) | `2px`<br>`2px`<br>`3px`<br>`2px` | as light |
| `--pk-shadow`<br>`--pk-shadow-lg` | Chips and buttons; popovers, drawer, drag preview | see `styles.css` | see `styles.css` |
| `--pk-row-h` | Height of a table row | `2.45em` | as light |
| `--pk-panel-w` | Width of the field list; at most `--pk-panel-w-medium` in the medium layout | `288px` | as light |
| `--pk-rail-w` | Width of the field list collapsed to a rail | `40px` | as light |
| `--pk-section-rule`<br>`--pk-section-space` | The section of the zones ("Fields in the report"): the rules above and below it; the space between a rule and the heading row, and between the row and the open zones | `var(--pk-border)`<br>`var(--pk-space-2)` (4 px) | as light |
| `--pk-section-chevron`<br>`--pk-section-title-size` | The size of the chevron that folds the zones (its colour is `--pk-muted`); the size of the heading | `16px`<br>`max(15px, 1.07em)` | as light |
| `--pk-section-indent`<br>`--pk-section-bg`<br>`--pk-section-pad` | The open zones' panel: its indent to the heading's text, its background and its padding (its corners are `--pk-radius`). On a phone the panel takes no indent and half its side padding | `26px`<br>`var(--pk-surface-2)`<br>`var(--pk-space-3)` (6 px) | as light |
| `--pk-shelf-gap`<br>`--pk-shelf-pad`<br>`--pk-shelf-pad-block` | The zones as shelves in a grid: the room between shelves; a shelf's padding at its sides; its padding at its top and bottom | `var(--pk-space-2)` (4 px)<br>`var(--pk-space-2)` (4 px)<br>`calc(var(--pk-shelf-pad) + var(--pk-space-1))` (6 px) | as light |
| `--pk-shelf-min` | The least width of a half of the zones' grid. Where a half would be narrower, the shelves stand in one column | `17em`, on a touch screen `calc(3 * var(--pk-target-touch) + 14em)` | as light |
| `--pk-zone-border` | The frame of each zone at rest. While something is dragged it turns into the dashed `--pk-drop-border` | `var(--pk-border-strong)` | `var(--pk-border-strong)` |
| `--pk-toolbar-button-h` | The height of the toolbar's buttons. On a touch screen they are at least `--pk-target-touch` high | `max(36px, 2.35em)` | as light |
| `--pk-chip-gap`<br>`--pk-chip-h` | The room between chips and between a shelf's title and its chips; a chip's height, also the least height of a shelf's title row | `var(--pk-space-3)` (6 px)<br>`2.2em` | as light |
| `--pk-add-gap`<br>`--pk-add-hover` | "+ Add" in each zone: its distance from the zone's title and "i"; its background on hover and while its menu is open (its text is `--pk-accent`, and `--pk-text` in a zone a field is dragged over) | `var(--pk-space-6)` (12 px)<br>`var(--pk-accent-soft)` | as light |
| `--pk-tab-mark`<br>`--pk-tab-mark-color` | The line on top of the tab shown (Table, Chart): its height and its colour | `3px`<br>`var(--pk-accent)` | as light |
| `--pk-tab-bg`<br>`--pk-tab-text` | A tab not shown (Table, Chart): its background and its text. On hover the text is `--pk-text` | `transparent`<br>`var(--pk-muted)` | as light |
| `--pk-tab-selected-bg`<br>`--pk-tab-selected-text` | The tab shown: its background and its text | `var(--pk-surface)`<br>`var(--pk-accent)` | as light |
| `--pk-icon-button-text`<br>`--pk-icon-button-hover-bg` | A button that shows only its icon: a field's menu, Close, the field list's fold. Its icon's colour; its background on hover and while its menu is open (its icon is `--pk-text` then) | `var(--pk-muted)`<br>`var(--pk-surface-3)` | as light |
| `--pk-button-border`<br>`--pk-button-border-hover` | The frame of a button: the toolbar's, Table settings, Enlarge, Full screen. At rest; on hover | `var(--pk-border)`<br>`var(--pk-border-strong)` | as light |
| `--pk-primary-bg`<br>`--pk-primary-text`<br>`--pk-primary-hover-bg` | The main action of a dialog (Apply, Save, Load): its fill and frame; its text; its fill on hover | `var(--pk-accent)`<br>`var(--pk-accent-text)`<br>`color-mix(in srgb, var(--pk-accent) 88%, var(--pk-text))` | as light |
| `--pk-help-button-text`<br>`--pk-help-button-border`<br>`--pk-help-button-bg` | The help's button "How do I…?" after More: its text and icon, its frame, its fill | `var(--pk-accent)`<br>`var(--pk-accent)`<br>`var(--pk-surface)` | as light |
| `--pk-help-all-text`<br>`--pk-help-all-count-bg` | The help's "All questions" below its list: its text and icon, the fill behind its count | `var(--pk-accent)`<br>`var(--pk-surface-2)` | as light |
| `--pk-guide-ring`<br>`--pk-guide-width` | The ring of the control "Show me" marks; with the keyboard focus, the focus ring shows inside it. Its width, also of the card's frame and arrow | `#b54a00`<br>`3px` | `#ffa65c`<br>as light |
| `--pk-guide-card-bg`<br>`--pk-guide-card-border`<br>`--pk-guide-card-text`<br>`--pk-guide-arrow` | The card of "Show me" at what it marks: its fill, its frame and step count, its text, the size of its arrow (drawn in the card's fill and frame) | `var(--pk-surface-raised)`<br>`#b54a00`<br>`var(--pk-text)`<br>`14px` | as light<br>`#ffa65c`<br>as light<br>as light |
| `--pk-guide-origin`<br>`--pk-guide-origin-mix` | The dashed ring of the control "Show me"'s menu opened from (a chip, a toolbar button), from the next step to the end. Its colour: `--pk-guide-ring` mixed into `--pk-surface`, so it follows a ring of your own. How much of the ring it takes: the defaults keep 3:1 on `--pk-surface`, `-2`, `-3` and `-raised`, which it stands on; check yours with your ring. In forced colours the system picks its colour, and its dashes tell it apart | `color-mix(in srgb, var(--pk-guide-ring) var(--pk-guide-origin-mix), var(--pk-surface))`<br>`80%` | as light<br>`60%` |
| `--pk-guide-origin-width`<br>`--pk-guide-origin-offset` | That ring's width and its room outside the control | `2px`<br>`3px` | as light |
| `--pk-guide-dim` | The report around what "Show me" marks, dimmed. None in forced colours | `rgb(10 14 22 / 0.3)` | `rgb(0 0 0 / 0.5)` |
| `--pk-tooltip-name-w` | Widest series name in the chart's tooltip; a longer one ends in "…" | `12em` | as light |
| `--pk-duration`<br>`--pk-ease` | Animations; `0ms` with `prefers-reduced-motion: reduce` | `180ms`<br>`cubic-bezier(0.2, 0.8, 0.2, 1)` | as light |
| `--pk-type-string`<br>`--pk-type-number`<br>`--pk-type-date`<br>`--pk-type-boolean` | Field type icons in the field list and on chips. Neutral, so that colour marks the zones only; set one to colour a type | `var(--pk-muted)` each | as light |
| `--pk-zone-rows`<br>`--pk-zone-columns`<br>`--pk-zone-values`<br>`--pk-zone-filters` | Each zone's colour: its title's icon, its mark in the field list, the icon before a field's name in the table's header, and the tint of its chips and of that name. For icons only, never for text: each keeps 4.6:1 on `--pk-surface-2` (the values colour also on the Grand Total header, `--pk-total-strong`) and 3:1 on its own fill | `#1771be`<br>`#9a5700`<br>`#0b785c`<br>`var(--pk-muted)` | `#71b7ff`<br>`#ffbc82`<br>`#2fb08c`<br>`var(--pk-muted)` |
| `--pk-zone-tint`<br>`--pk-zone-tint-base` | The fill of a zone's chips, of its marks in the field list and of a field's name in the table's header: an opaque mix of this share of the zone's colour into this base. A filter's chip has no fill. Where the browser has no `color-mix()`, the fill is `--pk-surface-3`; in forced colours it is a frame | `16%`<br>`var(--pk-surface)` | as light |
| `--pk-control-icon` | A chip's grip, menu arrow and ×. They keep 3:1 on every zone's fill with the default `--pk-muted`, as do a filter's chip and the type icons: a host that lightens `--pk-muted` or this token must check that | `var(--pk-muted)` | as light |
| `--pk-sort-arrow`<br>`--pk-sort-arrow-rest` | The sort colour: the bold mark of the sorted header and of its chip, for every kind of sort ([below](#sort-arrows)). The grey up-down mark of every other header that sorts; on hover and focus it takes `--pk-text`. Each keeps 3:1 on the header and on every zone's fill | `var(--pk-accent)`<br>`var(--pk-muted)` | as light |
| `--pk-field-hover` | A field's background in the field list on hover | `var(--pk-surface)` | as light |
| `--pk-chart-1` ... `--pk-chart-12` | Chart series colours, in this order; read by ECharts. From the thirteenth series on they repeat | `#1771be`<br>`#d97d00`<br>`#00a781`<br>`#b83186`<br>`#933428`<br>`#492599`<br>`#b280d0`<br>`#817443`<br>`#245f4b`<br>`#688ca0`<br>`#74347a`<br>`#979653` | `#71b7ff`<br>`#ffbc82`<br>`#2dac88`<br>`#f881c4`<br>`#da6134`<br>`#8a74e5`<br>`#e4c7f7`<br>`#c2a300`<br>`#49e9b8`<br>`#688ca0`<br>`#bf7bc5`<br>`#8a8a57` |
| `--pk-chart-axis` | The chart's axis line, apart from the table's lines. Not set, it is a `--pk-border` other than `#e0e0e0` and `#3a3a3a`, the defaults of the two themes, else a grey of its own | not set (`#c4c4c4`) | not set (`#535353`) |
| `--pk-chart-reference` | The chart's reference lines of no series: a target, the lines of a stack's total. A series' own lines take its colour | `var(--pk-muted)` | `var(--pk-muted)` |
| `--pk-chart-other` | The slice "Other (n)" that holds a pie's smallest slices when their labels have no room | `var(--pk-muted)` | `#6b7280` |
| `--pk-chart-tile-text`<br>`--pk-chart-tile-contrast` | One text colour for all tiles of a treemap; the contrast it keeps, 4.6 when only the text is set. Not set, each tile keeps its colour and its text is light or dark ([below](#chart-colours)) | not set | not set |
| `--pk-heat-low`<br>`--pk-heat-high` | Heatmap scale, and a colour scale in the table whose view names no colours (through `--pk-scale-low` and `--pk-scale-high`). `--pk-heat-high` is also the colour of data bars without one of their own | `#e6eff8`<br>`#1771be` | `#24303c`<br>`#4c93d6` |
| `--pk-layer-z` | The z-index of the layer of menus, sheets and popups, only in a browser without the Popover API ([below](#popovers-above-the-page)) | `50` | as light |

### What each colour is for { #colour-jobs }

A colour that carries meaning has one job. The defaults follow one standard: a list with one value for
each job, in light and in dark, which several products share ([why](../decisions/0032-default-colours-follow-a-shared-standard.md)).

| Job | Tokens | When you set your own |
| --- | --- | --- |
| Telling series and slices apart | `--pk-chart-1` to `--pk-chart-12` | Set all twelve, or the ones you leave out keep the defaults. Neighbours should differ in lightness too. Eight are easy to tell apart, so the last four are a reserve |
| An amount, from little to much | `--pk-heat-low`, `--pk-heat-high`, and through them `--pk-scale-low`, `--pk-scale-high` | Take a pale and a strong tone of one colour. In a table the strong one is mixed into the surface, so numbers stay readable. Data bars have the strong one too |
| Two directions, such as below and above a plan | the scales blue to orange and blue to red in the [value menu](../use/values.md#highlight); `--pk-scale-mid` for a scale of your theme | Keep the middle neutral: it says "neither". The scales run from `#1771be` over `#e4e6e9` to `#d97d00` or `#c8372d`, in the dark theme from `#4c93d6` over `#3a3d42` to `#f09a3e` or `#e8605a` |
| A status | `--pk-danger` and `--pk-warn`, both for text | Keep 4.5:1. A status always has a text or a symbol beside it, never the colour alone |
| The ground and what stands on it | `--pk-surface`, `--pk-surface-2`, `--pk-surface-3`, `--pk-text`, `--pk-muted`, `--pk-border`, `--pk-border-strong` | Set the surfaces and the text together: a surface of yours under pivotkit's text can be hard to read |
| What a person can use or has chosen | `--pk-accent`, `--pk-accent-text`, `--pk-focus` | Set `--pk-accent-soft`, `--pk-drop` and `--pk-note` too. They are tints of the accent and do not follow it |
| Telling the zones apart | `--pk-zone-rows`, `--pk-zone-columns`, `--pk-zone-values` | Blue, orange and green in tones for symbols. Keep 4.6:1 on `--pk-surface-2` |

Both themes meet WCAG contrast: 4.5:1 for text, and 3:1 for interface colours such as the edge of
an input field, the focus ring and the dashed edge of a zone. Lines that only divide are paler. A test of pivotkit-react, `test/contrast.test.js`, checks
every pair of the defaults. When you change colours, keep those ratios.

#### Where pivotkit differs { #colour-differences }

| Where | What differs | Why |
| --- | --- | --- |
| The scale red to green | The standard has scales only for an amount and for two directions. pivotkit also offers one from bad to good, between the standard's colours for bad (`#c62828`, dark `#e53935`) and good (`#157554`, dark `#31bf6a`) | People know it from spreadsheets, and saved views use it. It is never the default. It is hard to read with a red-green colour deficiency, and the menu says so |
| Text and secondary text | Solid colours instead of the standard's transparent black and white. On `--pk-surface` they look the same | A workbook and an SVG file take no transparent colour, and a report has the same colours in every output |
| What the pointer is on: a row or a button | `--pk-surface-3`, `#eaecef` (dark `#333333`). The standard has `#f3f5f8` (dark `#303030`) for it | In a long menu the standard's is hardly seen |
| The ground of a text field | `--pk-surface`, `#ffffff` (dark `#1f1f1f`). The standard has `#f5f6f8` (dark `#2a2a2a`) | The field list has the standard's grey as its ground, and its search field would not stand out |
| Shadows | Menus and dialogs have the standard's, `0 4px 16px rgb(0 0 0 / 0.14)` (dark `0 4px 16px rgb(0 0 0 / 0.6)`). What lies lower has a weaker one: a chip `--pk-shadow-sm`, `0 1px 1px rgb(0 0 0 / 0.04)` (dark `0 1px 1px rgb(0 0 0 / 0.3)`), and a message, a chart's tooltip, the chosen one of several buttons and a chip or field under the pointer `--pk-shadow`, `0 1px 2px rgb(0 0 0 / 0.06), 0 4px 12px rgb(0 0 0 / 0.08)` (dark `0 1px 2px rgb(0 0 0 / 0.4), 0 4px 12px rgb(0 0 0 / 0.3)`) | A chip and a message lie lower over the report than a menu |
| The heatmap of a chart | A blend of two colours, the first and the third of the standard's four steps for an amount. The standard also has `#8bb8de` between them and `#0c3a63` after them (dark `#2f5f8c` and `#a9d3ff`) | The table and the chart have one scale, `--pk-heat-low` to `--pk-heat-high`. In a table the colour lies under text, and the fourth step is too strong or too pale there |

#### Sizes { #sizes-standard }

Corners, distances and the toolbar's buttons follow the same standard. Where pivotkit differs:

| Where | What differs | Why |
| --- | --- | --- |
| Small text | `--pk-small`, at least 14 px. The standard has 13 px | The table's headings use it and would be smaller than the values under them |
| The corners of the fields' chips | `--pk-radius-sm`, 8 px. The standard's filter chips are round | A field's chip holds buttons and lies in rows with other controls, whose corners it shares |
| The buttons over the table, the fields' chips, the icon buttons | Lower than the standard's 36 px | The table keeps its room. On a touch screen they are 44 px high, as the standard asks |

#### Colours of pivotkit's own { #colour-own }

pivotkit chose these colours itself. The standard can take one over for every product:

| Tokens | Job |
| --- | --- |
| `--pk-surface-raised` | Menus and cards over the report |
| `--pk-accent-soft`, `--pk-drop`, `--pk-note` | Tints of the accent: something chosen, a zone a field is dragged over, a note |
| `--pk-rule`, `--pk-drop-border` | Lines that keep 3:1: a menu's groups, an empty zone while something is dragged |
| `--pk-total`, `--pk-total-strong` | Subtotals and grand totals |
| `--pk-danger-soft` | The card of a filter that shows nothing: pale, so text and `--pk-danger` read on it |
| `--pk-chart-other` | The slice "Other (n)": grey, so it is no series. In the dark theme it is darker than secondary text, so it stays behind the other slices |
| `--pk-guide-ring`, `--pk-guide-card-border` | "Show me" in the help: an orange no control has, so nobody takes it for the focus ring |
| `--pk-scrim`, `--pk-scrim-light`, `--pk-guide-dim` | What dims the report behind a menu, a sheet or "Show me": transparent |

The dark text on a treemap's tile is the standard's `#1a1d23`, and no token.

### Sort arrows { #sort-arrows }

Every header that sorts shows a mark behind its name. A header that is not sorted shows an up-down
mark (↕) in `--pk-sort-arrow-rest`. The sorted header shows the mark of its order in
`--pk-sort-arrow`, and so does its field's chip: an arrow (↑ or ↓) for a sort by label, bars beside
the arrow for a sort by a value, a list beside it for a custom order. The sort colour is
`--pk-accent` by default. Set it to give sorted headers a colour of their own, red for example:

```css
.pk-root { --pk-sort-arrow: #c62828; }   /* pivotkit-react */
pivot-report { --pk-sort-arrow: #c62828; }   /* the web component */
```

Keep 3:1 against the header (`--pk-surface-2`) and the zones' fills, in light and dark.

## Popovers above the page

Menus, the bottom sheets of a narrow report and the "i" popups open in the browser's top layer
(`popover="manual"`, the Popover API). There they are:

- above everything of the page, also above a navigation drawer or an app bar with a z-index of 1200
- never cut off by a box of the page that clips

They stay inside the report in the DOM. So the tokens above and the theme reach them, also inside the
web component's shadow root. The report places them against the window.

The description of an "i" in the field list, a zone or a chip opens above the page on hover,
focus, click or tap. Inside a menu, it opens after the menu so the browser draws it above that
menu too. Near the edge of the window it moves to stay in view.

Some browsers have no Popover API: Chrome before 114, Firefox before 125 and Safari before 17. They
open these parts in the report's own layer, stacked by `--pk-layer-z` (default `50`). If your page's
fixed parts have a higher z-index, raise it:

```css
.pk-root { --pk-layer-z: 1300; }   /* pivotkit-react */
pivot-report { --pk-layer-z: 1300; }   /* the web component */
```

It lifts the layer only as far as the report's stacking context reaches. An ancestor of the report
with a `z-index`, a `transform` or an `opacity` below 1 keeps the layer inside it.

## Font weights

A brand font can look heavier or lighter than the system font at the same weight. The four weight
tokens are a scale. Set the steps your font needs, and every part of the report that uses a step
follows, the chart's title and group labels too. The chart reads `--pk-weight-strong` as a number
from 1 to 1000. A keyword such as `bold` leaves the chart at 600.

```css
/* a brand font whose semibold looks too heavy */
.pk-root {
    --pk-font: "Brand Sans", sans-serif;
    --pk-weight-strong: 550;
    --pk-weight-bold: 650;
}
```

For the web component, put the same declarations on `pivot-report`.

The HTML report and print (Export) take these from the report, in either theme:

- the weights
- the light theme's colours, also from a dark report, as the [Excel export](#the-excel-export) does.
  The HTML report also takes the [dark ones](#the-html-report-on-a-dark-screen).
- the chart card's corner
- the chart's sizes
- the [font sizes](#report-font-sizes)

The browser draws a weight the font has no face for with another face. Above 500 it takes the next
heavier one. With a font of only 400 and 700, it draws a weight of 550 at 700. Pick weights the font
has, or use a variable font.

## Spacing, sizes and motion { #sizes-and-motion }

- Text is never smaller than 14 px, whatever the page's font size (`--pk-font-size`, `--pk-small`). This holds for the chart's text too (`--pk-chart-text-size`).
- Every control is at least 24 x 24 px (`--pk-target`).
- On a touch screen, buttons, tabs, chips and the small text buttons are at least 44 x 44 px (`--pk-target-touch`), the small controls too. Every menu's rows, its Back row, search row and segments, a filter's values, the folds of its sections and the fields of a form in a menu are at least that high. A row's fold arrow keeps its size: its hit area is `--pk-target-touch` wide and as high as its row. In the field list, the name, the grip, the "i" and the menu keep their size. Instead, each gets a hit area `--pk-target-touch` high: a layer over it, for the grip as wide as high. The gap between rows grows to hold it, so the rows stay compact.
- Animations run through `--pk-duration`, which is `0ms` when the system asks for reduced motion.
  The chart has lengths of its own, and none at `0ms`.
  The flash of a zone that takes a field and the floating chips of the empty report are multiples
  of it, so a longer value makes them longer too.

### Spacing { #spacing }

The report's CSS uses one scale for padding, gaps, margins and offsets. Its defaults are the
distances of the [shared standard](#sizes-standard): 2, 4, 6, 8, 12, 16, 24 and 32 px. Steps 5, 7 and
10 are as large as the step before them. They are steps of their own, so you can set them apart. A length between two steps is a multiple of one,
such as `calc(var(--pk-space-1) * 1.5)` for 3 px.

Some space inside a control is part of its shape. Padding set in `em` on buttons, chips and table
cells follows the size of their text. The spacing steps leave that padding alone. For example,
`--pk-chip-gap` moves chips closer together or further apart while the space around each name stays
the same. There is no separate token for the padding around a chip's name.

| Token | Default |
| --- | --- |
| `--pk-space-1` | `2px` |
| `--pk-space-2` | `4px` |
| `--pk-space-3` | `6px` |
| `--pk-space-4` | `8px` |
| `--pk-space-5` | `8px` |
| `--pk-space-6` | `12px` |
| `--pk-space-7` | `12px` |
| `--pk-space-8` | `16px` |
| `--pk-space-10` | `16px` |
| `--pk-space-12` | `24px` |
| `--pk-space-16` | `32px` |

Set a step to change every place that uses it. The zones' tokens (`--pk-section-space`,
`--pk-section-pad`, `--pk-shelf-gap`, `--pk-shelf-pad`, `--pk-shelf-pad-block`, `--pk-chip-gap`,
`--pk-add-gap`) default to a step: set one of them to change only that part. A step in `em` grows
with the text of the part that uses it.

The [HTML report](report.md) takes only spacing steps 1, 2, 3, 4, 6, 8 and 12 from the Export
menu or the `tokens` option.
Its table cells use `--pk-space-2` above and below and `--pk-space-4` on either side on screen.
On paper they use `--pk-space-1` and `--pk-space-3`.

```css
/* a denser report */
.pk-root {
    --pk-space-3: 4px;
    --pk-space-4: 6px;
    --pk-space-5: 6px;
}

/* spacing that grows with the text */
.pk-root {
    --pk-space-2: 0.3em;
    --pk-space-4: 0.6em;
}
```

### Sizes { #sizes }

| Token | What | Default |
| --- | --- | --- |
| `--pk-stroke` | A line heavier than a hairline: a zone's frame, the dashed frame that shows where a dropped field is removed, a picker's arrow | `1.5px` |
| `--pk-stroke-thick` | A heavier line still: the line beside a date filter's More choices, the loading spinner's ring, the frame of a file drop, and in forced colours the frame of the tab shown | `2px` |
| `--pk-min-h` | The report's least height until it is measured | `320px` |
| `--pk-result-least`<br>`--pk-result-least-narrow` | The result's least height; on a narrow report. The report grows to keep it, or folds its zones. In px | `252px`<br>`280px` |
| `--pk-panel-w-medium`<br>`--pk-drawer-w` | The field list's width in the medium layout, at most; on a narrow report, where it opens as a drawer (at most 88 % of the report) | `284px`<br>`320px` |
| `--pk-menu-min-w`<br>`--pk-menu-max-w` | A menu's minimum and maximum widths. Some menus have their own widths (below) | `220px`<br>`380px` |
| `--pk-chip-menu-w`<br>`--pk-filter-menu-w`<br>`--pk-chart-menu-w` | The menu of a field's chip; the filter; Chart settings | `420px`<br>`340px`<br>`340px` |
| `--pk-picker-w`<br>`--pk-info-w` | A date picker; the explanation of a setting (its "i") | `280px`<br>`320px` |
| `--pk-help-w`<br>`--pk-guide-card-w` | The help "How do I…?"; the card of "Show me" | `380px`<br>`320px` |
| `--pk-drill-w`<br>`--pk-import-w` | The drill-down's panel (at most 92 % of the report); the dialog that loads a file | `560px`<br>`900px` |
| `--pk-split-w`<br>`--pk-split-w-touch` | The divider between the table and the chart side by side; on a touch screen. Its line stays 1 px wide in its middle | `9px`<br>`24px` |
| `--pk-server-mark`<br>`--pk-server-mark-sm`<br>`--pk-spinner` | A live report's states: the mark beside a message; in a banner; the loading spinner | `56px`<br>`32px`<br>`18px` |

CSS also limits the width of popovers and the "Show me" card to `calc(100vw - var(--pk-space-8))`,
16 px less than the window width by default. Bottom sheets span the window.

These sizes are fixed:

- 1 px lines (borders, rules, the grid) and the 1 px box of a text only screen readers read.
- Lengths in `em`, `%` or the window's units. They follow the text or the box, not the theme.
- The widths at which the layout changes (640 px and 400 px of the report's main area): a container query cannot read a token.
- When placing a popover or the "Show me" card, the report allows 8 px at each edge of the window,
  even if you change `--pk-space-8`. A popover normally opens 6 px from its anchor. When its content
  changes and the anchor stays put, it keeps its side if there is room for 240 px or its full height,
  whichever is less.
- The "Show me" card leaves 12 px for its arrow beside a control, group or menu. The arrow's centre
  stays at least 16 px from a corner. The guide leaves 6 px clear around the parts it keeps undimmed.
- The empty report's drawing, and the line and grip of the divider between the table and the chart.
- The HTML report's 12 mm page margin in print and the size of the chart it draws.
- The chart's layout on its canvas: the legend's column of 160 px on the right, and the width of
  480 px below which the legend moves under the chart; the room of a legend above or below (at least
  24 or 32 px) and below the title (16 px); the width of a heatmap's slanted column names (120 px)
  and of its row names (80 px); the gaps between labels and marks; the tooltip's series marker.

## Chart colours and sizes { #chart-colours }

The chart reads these tokens in the current theme:

| Part of the chart | Token |
| --- | --- |
| The series, in this order | `--pk-chart-1` to `--pk-chart-12` |
| The heatmap | `--pk-heat-low`/`--pk-heat-high` |
| The title's size and weight | `--pk-chart-title-size`, `--pk-weight-strong` |
| Its other text: the axes, the legend, the labels on bars, slices and cells, the heatmap's scale | `--pk-chart-text-size` |
| The text on a treemap's tiles ([treemap](../use/charts.md#treemap)): one colour for all and the contrast it keeps, both not set; its size, the name's weight and the value's, its padding | `--pk-chart-tile-text`, `--pk-chart-tile-contrast`; `--pk-chart-tile-size`, `--pk-chart-tile-weight`, `--pk-weight-normal`, `--pk-chart-tile-padding` |
| The numbers on a heatmap's cells: of the two, the one with the higher contrast on the cell if it reaches 4.5:1, else black or white | `--pk-text`, `--pk-surface` |
| The labels of high and low points, with an outline around the letters | `--pk-muted`, outlined in `--pk-surface` |
| The labels of reference lines | `--pk-muted` |
| The corners of bars and pie slices | `--pk-radius-chart` |
| The corners of the tooltip | `--pk-radius-card` |
| The tooltip's total line and the series under the pointer | `--pk-border`, `--pk-weight-strong` |
| A target line and the lines of a stack's total ([reference lines](../use/chart-settings.md#reference-lines)) | `--pk-chart-reference` |
| The slice "Other (n)" of a pie without a legend ([many slices](../use/charts.md#many-slices)) | `--pk-chart-other` |
| The axis line | `--pk-chart-axis`, else a `--pk-border` other than `#e0e0e0` and `#3a3a3a`, else `#c4c4c4` (dark `#535353`) |
| The grid | `--pk-grid`, else `--pk-border` |

Black (`#000000`) and white (`#ffffff`) are fixed values, not tokens. The contrast of `--pk-text`
and of `--pk-muted` on `--pk-surface` is the theme's: the chart does not change them. It measures a
translucent text colour, such as `rgba(0, 0, 0, 0.87)`, as drawn on its background. Without a
`--pk-surface`, the points' labels have no outline.

A treemap's tile keeps its colour: the palette's, or yours (`colorMap`, Chart settings › Entries).
Its text is white or dark (`#1a1d23`, darker than `--pk-text`), whichever has the higher contrast on the tile, and black where
neither reaches 4.5:1.

For one text colour on all tiles, set `--pk-chart-tile-text`. A tile on which it does not reach
`--pk-chart-tile-contrast` (4.6:1) is then mixed with black, for a dark text with white, only as far as
it takes. With the contrast alone, the text is white. `0` keeps every tile's colour; the contrast is
then yours. The dot beside a tile in Entries and the tooltip's mark show the tile as drawn; the picker
opens on the colour set.

The chart reads these tokens when it draws. It draws again in new tokens when:

- the theme changes;
- a stylesheet loads or is removed, or a `<style>` is added or its text changes, in the page or the
  report's shadow root;
- a `class` or `style` attribute changes on an element above the report, such as `<html>`, `<body>`
  or the host of its shadow root. Many apps switch their theme this way. A report moved under other
  elements follows theirs from its next draw.

A token changed any other way shows at the chart's next draw: a new size, view or theme. Such ways
are `insertRule()`, `adoptedStyleSheets`, a sheet's `media` or `disabled`, another attribute, such
as `data-brand`, and a new root font size under a `rem` token. For `data-theme`, see
[Light and dark](#light-and-dark).

The heatmap's colours work in any form the browser reads, `oklch()` too. The chart mixes the colour
of each cell from them. It takes them as plain sRGB colours: a scale colour's alpha is dropped, and a
colour outside sRGB, such as a P3 one, is clipped to its nearest sRGB colour. The HTML report and the SVG of the Export menu get them as the screen draws
them. pivotkit-report on its own needs a form ECharts reads, see
[print template](print-template.md#template-design).

The palette colours series and slices by their place. To keep a colour with a name in every chart,
such as red for "Failed", use the `colorMap` prop ([fixed colours](../concepts/charts.md#fixed-colours)).

By default, `--pk-chart-text-size` is the secondary text's size, at least 14 px. The report takes a
host's own size as it is, so keep it at 14 px or more.

The report resolves these sizes and corners to px where it is. So `1.25em` or
`calc(var(--pk-font-size) * 1.2)` work as well as `20px`. The chart lays its labels out for their
size, and the room of its title and legend grows with them. A larger text makes the chart:

- slant the category names sooner
- write every n-th category name
- leave the numbers out of cells and rings too small for them. The tooltip has every one.

```css
/* a brand with square corners and a larger chart title */
.pk-root {
    --pk-radius: 2px;
    --pk-radius-sm: 0px;      /* --pk-radius-xs, -mark, -icon and the chart's marks follow */
    --pk-radius-card: 2px;
    --pk-chart-title-size: 1.25em;
    --pk-chart-text-size: 15px;
    --pk-font-mono: "JetBrains Mono", monospace;
    --pk-focus-width: 3px;
}
```

With pivotkit-core alone, pass the colours and the sizes (`titleSize`, `textSize`, px) as `theme` to
[`toEChartsOption`](core.md#output). pivotkit-report takes the tokens as `tokens`, with the chart's
sizes and the marks' corners in px. An HTML report's chart also takes the tokens its
[print template](print-template.md#template-design) sets.

## The HTML report's font sizes { #report-font-sizes }

The HTML report of the Export menu, and of [pivotkit-report](report.md), takes its font sizes from
tokens too. The Export menu passes the report's `--pk-font-size` and `--pk-small` as the screen shows
them, in px. So the file's text is as large as the report's. Three tokens that only the HTML report uses take
effect when you set them on the report, or on `pivot-report`:

| Token | What | Default |
| --- | --- | --- |
| `--pk-font-size` | The report's text | the screen's; `14px` from pivotkit-report alone |
| `--pk-small` | The details below the table (rows, filters, when it was made) | the screen's; `max(14px, 0.93em)` |
| `--pk-report-title-size` | The report's title | `calc(var(--pk-font-size) * 10 / 7)` (20 px at 14 px) |
| `--pk-print-size`<br>`--pk-print-small` | The text on paper: the table and the details; both of a report with more than 16 columns | `10pt`<br>`7pt` |

```css
.pk-root { --pk-report-title-size: 1.75em; --pk-print-size: 9pt; }
```

## The Excel export

A colour scale or data bars whose view names no colours go into the workbook in the theme's colours,
as the report resolves its tokens:

- the colour scale from `--pk-scale-low`, `--pk-scale-mid` (when set) and `--pk-scale-high`, low first
- the data bars from `--pk-heat-high`

That way a theme of your own carries over into the workbook. A colour scale, the view's own too, has
the tones of the light report: 48% of the colour over white, so black numbers read on every step. A
data bar has its full colour. Excel draws the bars with its own room in the cell, so `--pk-bar-inset` does not reach
the workbook.

The workbook always gets the light theme's colours, since a spreadsheet shows them behind black
text. From a report shown in the dark theme, it gets the colours your light theme sets. The report
shows its light theme for the moment it reads them, in the same task. So the browser draws nothing,
and no transition of the report starts. On `pivot-report` the element shows the light theme:

- The element's `data-pk-theme` changes to `light` and back within that task. A `MutationObserver` of
  the page sees this as two records.
- A transition the page itself puts on `pivot-report` is not stopped.

Your dark rules stay out when you write them for `[data-pk-theme="dark"]` ([above](#light-and-dark)).

A token the browser cannot write as an sRGB colour, such as `oklch()` outside sRGB, keeps
pivotkit-core's default (`DEFAULT_THEME`, the default light theme's: light blue to blue,
and blue bars).

The report shows a colour scale mixed with the background, so the numbers stay readable. The workbook
has the light tones of the report on white, also for a scale of your own. With pivotkit-core alone, pass the colours as `theme` to [`toXlsx`](core.md#output).

## The HTML report on a dark screen { #the-html-report-on-a-dark-screen }

Export → HTML report also carries your dark colours: the `--pk-*` colours of `DARK_TOKENS` and
`--pk-scale-mid`, as your dark theme resolves them. A reader whose screen is dark sees your dark
design in the page, the chart, the table, its totals, the colour scale and the data bars. To read
them, the report shows its dark theme for a moment, whichever theme it shows. It does the same with
the light theme for the workbook. Paper and a print stay light. With pivotkit-report alone, pass
them as [`darkTokens`](report.md#options).
