---
title: pivotkit-react reference
description: Every prop of <PivotReport>, the package's exports and its performance. Its layout and menus have a page of their own.
---

# pivotkit-react reference

```jsx
import { PivotReport } from "pivotkit-react";
import { HELP_TEXTS, LABELS } from "pivotkit-react/labels";
import "pivotkit-react/styles.css";
```

Installation and a first example are in [Getting started with React](../getting-started/react.md).

## Props

| Prop | Type | Default | What |
| --- | --- | --- | --- |
| `data` | `object[]` or `{ columns, types, data }` |  | The rows, or columnar data (one array per column, as pivotkit-core's [`encode`](core.md#columnar-input) takes it); encoded once per array or object, or once per `dataKey`. |
| `dataKey` | `string` or `number` |  | The identity of `data`: a host that builds a new array on every render passes a key, and the rows are encoded again only when it changes. |
| `encoded` | `Encoded` |  | Data already encoded with pivotkit-core's `encode()`, instead of `data`. |
| `view` | view |  | Controlled: the view to show. Pass back what `onViewChange` gives; the undo history stays in the report however often the host renders. A view the host changes on its own becomes one undo step. |
| `defaultView` | view | empty | Uncontrolled: the start view. |
| `onViewChange` | `(view) => void` |  | Every change, as a normalized view. |
| `templates` | `{ name?, view?, file?, scope?, deletable? }[]` | `[]` | The templates of the Views menu, in two groups by `scope`: "Shared views" (`"shared"`) and "My views" (`"user"`); without `scope` a `deletable` entry is the user's own, every other one shared. [More](#prop-templates) |
| `onSaveTemplate` | `(name, view, { scope, source }) => unknown` |  | Save as and Save of the user's own views; gets the name (an existing one to replace), the view and `{ scope: "user", source }` (the data shown). [More](#prop-onsavetemplate) |
| `onDeleteTemplate` | `(name, { scope }) => unknown` |  | Deletes a template marked `deletable`, after the user confirmed in the menu; `scope` is the entry's group. [More](#prop-ondeletetemplate) |
| `onPublishTemplate` | `(name, view, { source }) => unknown` |  | With `canPublish`: "Publish as shared view" on the user's views and Save on a shared view, asked in place. [More](#prop-onpublishtemplate) |
| `canPublish` | `boolean` | `false` | The user may publish views for everyone (an admin, as the host decides). [More](#prop-canpublish) |
| `templateStore` | `"browser"` | off | `"browser"`: the report keeps the user's own views (My views) in `localStorage` under `pivotkit:views:<storageKey>` (`pivotkit:views` without one), as view files that name their data (`source`). [More](#prop-templatestore) |
| `fieldDefaults` | `{ [field]: { agg?, format?, drillFormat?, order?, label?, description?, href?, type? } }` |  | The aggregator and the format a field gets when it is added to Values (an average for a duration, say). [More](#prop-fielddefaults) |
| `onCellClick` | `({ row, col, value, valueIndex, text, count, rows }) => void` |  | A click (or Enter) on a value, or **Show the rows** or a double click on a chart point: key paths of its row and column, the value, the number of source rows and the first `drillDownLimit` of them. [More](#prop-oncellclick) |
| `drillDown` | `boolean` | `true` | The panel with the rows behind a clicked value. Off and without `onCellClick`, the chart's menu has no **Show the rows**. |
| `exportData` | `boolean \| { columns?: string[] }` | `false` | Export → Source data: every row of the data as a CSV or JSON file, for the user's own analysis or the command line. It also gives the drill-down its copy and download. `{ columns }` keeps both to some columns. [More](react-files.md#prop-exportdata) |
| `drillDownExport` | `boolean` | `false` | The drill-down's copy and download while `exportData` is off, with every column. [More](react-files.md#prop-drilldownexport) |
| `unchangedCsv` | `boolean` | `true` | The Export menu, Source data and the drill-down offer each CSV as **CSV for Excel**, with a `'` before text a spreadsheet would run as a formula, and as **CSV, unchanged**, every text as it is ([which one is for what](../use/export.md#csv-for-excel-or-unchanged)). `false` leaves the unchanged ones out: for readers who open every CSV in a spreadsheet, or data from strangers. The one left has no "for Excel" in its name, and nothing in the report writes the other. Any value but `true` and `undefined` counts as `false`. |
| `drillDownLimit` | `number` | `1000` | Rows passed to the panel and to `onCellClick`; the panel's exports (Copy, Copy as JSON, the CSV files and Excel) hold these rows and say when there are more ("1,000 of 4,212 rows"). |
| `locale` | `string` | `"en-US"` | Numbers, dates and sorting (a view's own `formatting.locale` wins), and the language of the labels: `de-*` picks German. A locale the browser has no data for, such as `xx-XX`, takes `en-US` with a warning. |
| `timeZone` | `string` | `"UTC"` | The zone `data` is encoded in; see pivotkit-core. |
| `labels` | partial labels |  | Texts merged over the language's labels, see [Localisation](localisation.md). |
| `theme` | `"auto"` or `"light"` or `"dark"` | `"auto"` | `auto` follows the nearest `data-theme="light"` or `data-theme="dark"` above the report (`<html>`, or a shadow root's host), then `prefers-color-scheme`, and changes with them. |
| `height` | `number` or `string` | `640` | The report's height: a number of pixels or a CSS length (`"100%"`, `"calc(100svh - 24px)"`); the table and the field list scroll inside it. [More](#prop-height) |
| `grow` | `"on"` or `"off"` |  | Whether the report grows past its height to keep the result's least height: `"on"` by default without `height`, `"off"` with one (the report stays in its box, the result scrolls). See [Layout](react-layout.md#layout). |
| `fieldList` | `"open"` or `"collapsed"` |  | The field list of a wide or medium report: `"open"` or `"collapsed"` to a rail of about 40 px (`--pk-rail-w`). [More](#prop-fieldlist) |
| `zones` | `"open"` or `"folded"` |  | The zones' start state. Without it, the report's height decides. [More](#prop-zones) |
| `limits` | `Partial<Limits>` |  | pivotkit-core's [limits](../concepts/limits.md#limits) for the host's data. [More](#prop-limits) |
| `label` | `string` | `labels.report` | The name of the report's region landmark ("Pivot report"). Several reports on one page need one name each (`label="Tickets per team"`), so a screen reader can tell them apart. |
| `className` | `string` |  | Added to the root element `.pk-root`. |
| `fileName` | `string` | `"pivot"` | Name of exported files. Each export adds its format's extension, unless the name already ends with it: `sales.csv` gives `sales.csv` as CSV and `sales.csv.xlsx` as Excel. [Source data](react-files.md#prop-exportdata) adds `-data` and its extension, an unchanged CSV `-unchanged`. Path separators and characters a file system refuses are replaced. |
| `onExport` | `({ kind, fileName, blob, text, rows, formulaGuard }) => unknown` |  | Every exported file before it is downloaded, and every copy of the report's data before it goes on the clipboard; returning `false` skips it. [More](react-files.md#prop-onexport) |
| `tips` | `"on"` or `"off"` or `string` or `string[]` | `"on"` | The [tips](#tips) above the result: `"on"`, `"off"` (none, and no switch in More), or the ids of the tips allowed, as an array or a comma-separated text. |
| `help` | `boolean` or `"more"` | `true` | The help **How do I…?**: its button after More and its entry in More, only the entry (`"more"`), or none (`false`). [More](help.md) |
| `docsUrl` | `string`, `(topic) => string \| null \| undefined` or `false` | the pivotkit docs | Where the help's links go. [More](help.md) |
| `helpLink` | `string`, `{ url?, text? }` or `false` | `docsUrl`'s base | The link to the documentation below the help's list. [More](help.md) |
| `helpTopics` | `{ builtIn?, own? }` | every built-in question | The help's built-in questions to list, and the host's own. [More](help.md) |
| `storageKey` | `string` |  | Remembers the dismissed tips and the help switches in the browser's `localStorage` under `pivotkit:tips:<storageKey>`. [More](#prop-storagekey) |
| `dismissedTips` | `string[]` |  | Dismissed tip ids from the host's own storage. [More](#prop-dismissedtips) |
| `onTipDismiss` | `({ id, dismissed }) => void` |  | Every change of the dismissed tips, with the whole list to store and pass back as `dismissedTips`. [More](#prop-ontipdismiss) |
| `fieldInfo` | `"on"` or `"off"` |  | The "i" of the field descriptions (field list, chips; the tooltip of the table headers): `"on"` or `"off"` decides it, whatever the user's switch says. [More](#prop-fieldinfo) |
| `zoneInfo` | `"on"` or `"off"` |  | The "i" next to each zone's title that says what the zone does, with an example: as `fieldInfo`. |
| `settingInfo` | `"on"` or `"off"` |  | The "i" next to the settings that need explaining (the totals, Show as, Along, the export formats, the chart's Labels, Group labels and Tooltip): as `fieldInfo`. [More](#prop-settinginfo) |
| `source` | `{ id, name? }` |  | The data the report shows: its `id` and `name` go into the [view files](view-file.md) and links it shares, and a view made for another `id` asks before it is loaded. [More](react-files.md#prop-source) |
| `schemaUrl` | `string` or `null` |  | The `$schema` of the [view files](view-file.md) the report writes: by default `https://pivotkit.eize.dev/schema/view-file-2.json`, a host's own copy of the schema (it ships as `pivotkit-core/schema/view-file-2.json`), or `null` / `""` to leave it out. [More](react-files.md#prop-schemaurl) |
| `sources` | `{ id, name? }[]` |  | The other data the host can show: a view made for one of them offers "Switch to “name” and load" (with `onSourceSwitch`). |
| `onSourceSwitch` | `({ source, view, name }) => void` |  | The user chose to switch to the data a loaded view was made for: show that data and `view` (as the file has it, not normalized) as its start view. [More](react-files.md#prop-onsourceswitch) |
| `chartOptions` | `object` |  | Plain JSON merged over the ECharts option the report builds (objects key by key, a list entry by entry, an object given for a list into every entry); it wins over the view's chart settings. [More](#prop-chartoptions) |
| `colorMap` | `object` |  | A fixed colour per series or slice name across charts, one colour or one per theme. [More](#prop-colormap) |
| `shareLink` | `boolean` or `string` | off | "Copy link" in the Views menu, and opening a shared link: `true` links to the page's own address without its query string (origin, path, fragment), a string is the base URL as it is. [More](#prop-sharelink) |
| `persistView` | `"session"` |  | `"session"`: the view is kept in `sessionStorage` (`pivotkit:view:<storageKey>`) for this tab and shown again after a reload; read after the first render; a link wins. [More](#prop-persistview) |
| `loading` | `boolean` | `false` | The host is loading the data: before the report has had data it shows its skeleton (toolbar, zones and table rows in the theme, `role="status"` with "Loading the report…", announced once). [More](#prop-loading) |
| `loadingIndicator` | `ReactNode` | the skeleton | Your page's own loading indicator in place of the skeleton's grey shapes; `null` or `false` for none. The status message stays. [More](#prop-loading) |
| `allowImport` | `boolean` | `false` | People may load a file into the report in the browser: a **Data** button, a file dropped or cells pasted onto the report, a preview before it replaces the data; nothing is uploaded. [More](react-files.md#prop-allowimport) |
| `importLimits` | `Partial<Limits>` | `limits` | The limits of a file people load, merged key by key over `limits`. [More](react-files.md#prop-importlimits) |
| `plugins` | `ReaderPlugin[]` |  | Reader plugins for more formats ([pivotkit-xlsx](plugins.md#pivotkit-xlsx) for Excel); CSV, TSV, text and JSON are built in. [More](react-files.md#prop-plugins) |
| `onDataLoad` | `({ cause, source, file, sheet, rows, columns, notes }) => unknown` |  | The data shown changed: a file loaded (returning `false` refuses it), the host's data shown again, one of those undone or redone, or the file shown again after a new mount. [More](react-files.md#prop-ondataload) |
| `importWorker` | `() => Worker` |  | Starts a module worker that runs `pivotkit-react/import-worker`, so CSV and JSON files are read off the page. [More](react-files.md#prop-importworker) |
| `server` | `{ url, source, getToken, allowParams?, refreshKey? }` |  | The report reads its rows from pivotkit-server with a browser token from `getToken()`, in place of `data`. [More](live-rows.md#server) |
| `onServerState` | `({ state, source, shown, code?, status?, requestId?, rows?, dataAsOf? }) => void` |  | Each state of a report with `server`: loading, ready, or why no rows came. Never the token. [More](live-rows.md#server) |

Exports: `PivotReport` and these types:

- `PivotReportProps`, `CellClick`, `ExportFile`
- `Template`, `TemplateScope`, `TemplateSource`: the data a view is saved or published from
- `FieldDefaults`, `TipDismiss`, `ViewSource`, `SourceSwitch`, `DataLoad`, `View`
- `PivotView`: a view as a host passes it. pivotkit-element uses the same name
  ([types](element.md#types)). `ViewInput` is its old name, deprecated
  ([PK-DEP-0001](../versioning.md#register)).
- `UiLabels` and `PartialLabels`

The stylesheet is `pivotkit-react/styles.css`. It ships its own type declaration, so a strict
TypeScript project imports it without a bundler's CSS types.

`pivotkit-react/labels` exports the report's `LABELS` and the help's read-only `HELP_TEXTS`.
Both have [English and German texts](localisation.md#built-in-languages).

## Props in detail

[Files, sources and exports](react-files.md) covers these props. The others follow below.

- Identify the data with [`source`](react-files.md#prop-source){ #prop-source }, handle a switch with [`onSourceSwitch`](react-files.md#prop-onsourceswitch){ #prop-onsourceswitch } and set the schema of a view file with [`schemaUrl`](react-files.md#prop-schemaurl){ #prop-schemaurl }.
- Load files with [`allowImport`](react-files.md#prop-allowimport){ #prop-allowimport }, [`importLimits`](react-files.md#prop-importlimits){ #prop-importlimits }, [`plugins`](react-files.md#prop-plugins){ #prop-plugins } and [`importWorker`](react-files.md#prop-importworker){ #prop-importworker }.
- Handle data changes with [`onDataLoad`](react-files.md#prop-ondataload){ #prop-ondataload }. See also [restoring a file after a remount](react-files.md#allowimport-remount){ #allowimport-remount }.
- Handle downloads and copies with [`onExport`](react-files.md#prop-onexport){ #prop-onexport }, [`exportData`](react-files.md#prop-exportdata){ #prop-exportdata } and [`drillDownExport`](react-files.md#prop-drilldownexport){ #prop-drilldownexport }.

### `templates` { #prop-templates }

Type: `{ name?, view?, file?, scope?, deletable? }[]`; default: `[]`.

The templates of the Views menu. The menu shows them in two groups by `scope`:

- "Shared views": `"shared"`
- "My views": `"user"`

Without `scope`, a `deletable` entry is the user's own, and every other entry is shared.

An entry has a `view`, or a [view file](view-file.md) in `file`. The file can be its object or its
text, and the entry's `name` defaults to the file's. The empty state also offers the first three
entries.

- `deletable: true` shows a delete button for that entry.
- A shared entry without `deletable` has an "i" ("Only admins can change shared views.",
  `labels.settingInfo.sharedView`).
- The report leaves out an entry without a name or a usable view.

Names need not be unique. The menu shows every entry in order, so a saved view may have a preset's
name. `onDeleteTemplate` gets the name. See [Templates and shared views](../concepts/templates.md).

### `onSaveTemplate` { #prop-onsavetemplate }

Type: `(name, view, { scope, source }) => unknown`.

With this prop, the Views menu shows:

- "Save current view" under This view. Once a view is loaded, it shows Save as… instead.
- Save “…” for a user's view of `templates` that was loaded.

The function gets three arguments:

- the name
- the view as shown: normalized against the data, with the custom orders of `fieldDefaults`
- `{ scope: "user", source }`. `source` is the data shown, as a view file names it: `{ id, name, params }`,
  with a loaded workbook's sheet in `params.sheet`. It is `null` without a source id
  ([keeping it](../concepts/templates.md#your-application-keeps-them-callbacks)).

Replace by name (an upsert). Save sends the loaded view's own name. Save as sends the name of one of
the user's views once the user confirmed "“…” exists. Replace it?". Replace that view, and do
not add a second one. Then pass the new `templates`. Until then, the menu keeps the old entry, and the view
shown carries the name.

When the answer comes after the user changed the view (a slow server), the dot for unsaved changes
stays. When the user chose New or loaded another view in the meantime, the name goes to no view.

The report shows "View “…” saved" when the function returns or the promise it returns resolves. It
shows an error when the function throws or rejects. The error uses the host's message when it gives
one (an `Error`, a text), else "The server could not save the view." (`labels.toastSaveRejected`).
`onSaveTemplate` wins over `templateStore`.

### `onDeleteTemplate` { #prop-ondeletetemplate }

Type: `(name, { scope }) => unknown`.

Deletes a template marked `deletable`, after the user confirmed in the menu. `scope` is the entry's
group. The entry goes when the function returns or its promise resolves. The report shows a failure
as for `onSaveTemplate`, with `labels.toastDeleteRejected` when there is no message. The report
deletes the browser store's own entries in the store, without this function.

### `onPublishTemplate` { #prop-onpublishtemplate }

Type: `(name, view, { source }) => unknown`.

`source` is the data the view was made for:

- For a view that names no data of its own: the data shown, `{ id, name, params }` as
  [`onSaveTemplate`](#prop-onsavetemplate) gets it. It is `null` without a source id.
- For a view file or a view of the browser store: the data it names. That is its `id`,
  `params.sheet` for a workbook's sheet, and `name` when it is the data shown.

With `canPublish`, the report offers two actions. Each asks in place before it runs:

- "Publish as shared view" (an arrow) next to each of the user's views. It asks "Publish “…” as a
  shared view? Everyone who uses this report sees it."
- Save “…” on a shared view that was loaded. It asks "Replace the shared view “…” for everyone?".

Both send the view in the same form: normalized against the data, with the custom orders of
`fieldDefaults`. The host adds the view to its shared views, or replaces the shared view of that
name. This is an upsert by name: Save sends the shared view's own name. Then the host passes the new
`templates`. The report shows "View “…” published" when the function returns or its promise
resolves. It shows a failure as for `onSaveTemplate` (`labels.toastPublishRejected`).

### `canPublish` { #prop-canpublish }

Type: `boolean`; default: `false`.

The user may publish views for everyone, as an admin. The host decides who that is. The report
only shows what the host allows: the server must check who may save, publish or delete. Without
`canPublish`, or without `onPublishTemplate`, the report offers nothing to publish.

### `templateStore` { #prop-templatestore }

Type: `"browser"`; default: off.

With `"browser"`, the report keeps the user's own views (My views) in `localStorage`. The key is
`pivotkit:views:<storageKey>`, or `pivotkit:views` without a `storageKey`. Each view is a view file
that names its data (`source`). A report lists the views of its data and those made for no named
data.

- The views stay in this browser and device only. Clearing the site's data loses them. Nobody else
  sees them. The menu says so.
- The store holds at most 100 views and 500,000 characters.
- Saving a name the store already has for the same data replaces that view.
- The report reads the store after the first render, so hydration does not mismatch.
- With `onSaveTemplate`, saves go to the host. The menu still lists the stored views, and the user
  can delete them.

See [Templates and shared views](../concepts/templates.md#the-browser-keeps-my-views-templatestorebrowser).

### `fieldDefaults` { #prop-fielddefaults }

Type: `{ [field]: { agg?, format?, drillFormat?, order?, label?, description?, href?, type? } }`.

Settings per field, by key:

- `agg` and `format`: the aggregator and the format a field gets when it is added to Values, such as
  an average for a duration. The report ignores an aggregator that does not fit the field's type.
  When the user picks another aggregator in the value's menu, `format` stays while the result is in
  the field's unit, such as from an average to a median. It does not stay for a count. A format the
  user chose behaves the same way.
- `drillFormat`: formats the field's own values in the drill-down, else `format` does. `"text"` shows
  a numeric identifier as it is (40072, not 40,072). `"date"` shows a date without its time.
- `order`: the field's own order of items (`["Spring", "Summer", "Autumn", "Winter"]`). It wins over
  the calendar order of month or day names. The report sorts the field in it on Rows or Columns, also
  in a view or template without a sort entry for it, as a `custom` sort of the view, so a template
  keeps it. [Sorting in a view](../concepts/filters.md#sorting) says what the field's menu then offers.
- `label`, `description`, `href` and `type`: the field's display name, its description behind an
  "i", a "Learn more" link (https) and its column type. [Field descriptions and
  names](../concepts/fields.md) says what the report does with each, and how pivotkit-core's
  `fieldDefaultsFromSchema` builds them from a JSON Schema or an OpenAPI document.

#### Identifier fields { #identifier-fields-react }

Some fields are identifiers by default. This applies when `fieldDefaults` says nothing about how to
count or show the field (no `agg`, `format` or `drillFormat`), and the field:

- is a number field of whole numbers, and
- has a name that ends in the word ID, Nr, No, Number, Key or `#`, in any case.

Examples that match: `ID`, `CustomerId`, `customer_id`, `Order No`, `Serial #`, `userID2`,
`ID (Asset)`. Examples that do not: `Paid`, `UUID`, `Number of items`. The exact rule is under
[identifier fields](../concepts/fields.md#identifier-fields).

Such a field gets `agg: "count"` and `drillFormat: "text"`, so the report counts it when it is added
to Values, from the field list, by a drag or by Move to. Its numbers show as they are in the
drill-down. Any of the three entries overrides this: `{ ID: { agg: "sum" } }`,
`{ ID: { drillFormat: "number" } }`. See [Identifier fields](../concepts/fields.md#identifier-fields).

### `onCellClick` { #prop-oncellclick }

Type: `({ row, col, value, valueIndex, text, count, rows }) => void`.

The report calls it on a click (or Enter) on a value. For a chart point, it calls it at **Show the
rows** in the point's menu, or on a double click. It gets:

- the key paths of the value's row and column
- the value
- the number of source rows, and the first `drillDownLimit` of them

A blank cell with no rows behind it is not clickable and does not call it. On a touch screen, the
first tap on a chart point shows its tooltip. The second tap opens its menu.

### `height` { #prop-height }

Type: `number` or `string`; default: `640`.

The report's height: a number of pixels or a CSS length (`"100%"`, `"calc(100svh - 24px)"`). The
table and the field list scroll inside it. With a height, the report stays inside it. Without one,
the report grows past its default 640 px when it needs more, and the page scrolls. See
[Layout](react-layout.md#layout).

### `fieldList` { #prop-fieldlist }

Type: `"open"` or `"collapsed"`.

The field list of a wide or medium report: `"open"`, or `"collapsed"` to a rail of about 40 px
(`--pk-rail-w`).

- Without `fieldList`, the user's choice decides. The user chooses with « and the rail, and the
  report remembers the choice with the tips under `storageKey`.
- With `fieldList`, the user can still open or collapse the list until the page is loaded again.
  The report does not store that.
- A narrow report has its drawer either way.
- The report ignores another value, with a console warning.

The rail shows "Fields" upright and a search button. « and the rail are buttons with `aria-expanded`.

### `zones` { #prop-zones }

Type: `"open"` or `"folded"`.

The start state of the zones: open, or folded to the heading row "Fields in the report".

- Without `zones`, the report's height decides, as described in [Layout](react-layout.md#layout).
- With `zones`, the user can still fold or open them until the page is loaded again. The report does
  not store that.
- `"open"` keeps the zones open even in a box too low for them. In a box of the host's height the
  result then gets less than its least height of 252 px, and the table scrolls in what is left.
  Measured with three fields placed: a card 1060 px wide and 600 px high leaves the table about 175 px (two
  rows). Where no row has room, the zones scroll, and **Show table** folds
  them. Without `zones`, that card folds the zones and leaves about 370 px (eight rows).
- Use `"open"` where the report has room: a desktop box of about 700 px or more, or no fixed
  height, so the report grows.
- A new value from the host sets the start state again.
- The report ignores another value, with a console warning.

The web component's attribute is `zones`. The PowerShell Universal module passes it as `-Zones`.
That module lives in its own repository.

### `limits` { #prop-limits }

Type: `Partial<Limits>`.

pivotkit-core's [limits](../concepts/limits.md#limits).

- Data over `limits.rows`, or a layout over `limits.work`, `groups`, `pivotCells`, `listText`
  or `cells`: the report shows a message in place of the result. It says what to change.
- A field beyond `limits.axisFields` or `limits.values`: the report refuses it with a note.
- A saved view with more fields: the report loads the fields that fit and says so above the result.

A file people load ([`allowImport`](react-files.md#prop-allowimport)) has [`importLimits`](react-files.md#prop-importlimits)
over these.

### `storageKey` { #prop-storagekey }

Type: `string`.

Remembers the dismissed tips and the help switches in the browser's `localStorage` under
`pivotkit:tips:<storageKey>`. Give each report on a page its own key.

- Without it, the tips stay dismissed until the page is loaded again.
- The report reads the store after the first render, so server rendering and hydration match.
- With `templateStore="browser"`, the report keeps the user's own views under `pivotkit:views:<key>` too.
- With [`allowImport`](react-files.md#prop-allowimport), a loaded file survives a new mount of the report under
  this key, in memory only.

### `dismissedTips` { #prop-dismissedtips }

Type: `string[]`.

Dismissed tip ids from the host's own storage. Five entries are switches:

- `"*"`: the user switched all tips off. `"-explanations"`: "Show explanations" off.
- `"-fields"`: the field list collapsed to the rail, without [`fieldList`](#prop-fieldlist).
- `"-help"`: the help's button out of the toolbar, `"-help-noted"`: its note on More was shown ([`help`](help.md)).

The report drops entries of other shapes: `"open:<section>"` and `"closed:<section>"`, of the menu
sections that folded before. A new list replaces the report's. The report compares lists by value.

### `onTipDismiss` { #prop-ontipdismiss }

Type: `({ id, dismissed }) => void`.

The report calls it on every change of the dismissed tips, with the whole list in `dismissed`.
Store the list and pass it back as `dismissedTips`. The changes and their `id`:

- a dismissal: the tip's id. "Show tips" off: `"*"`. "Show explanations" off: `"-explanations"`.
- the field list folded or opened (without `fieldList`), the help's button switched: `null`, with
  `"-fields"` or `"-help"` added to or removed from `dismissed` (the first time, `"-help-noted"` with it)
- a switch on, or "Show dismissed tips again": `null`. "Show dismissed tips again" keeps the switches.

### `fieldInfo` { #prop-fieldinfo }

Type: `"on"` or `"off"`.

The "i" of the field descriptions in the field list and on chips, and the tooltip of the table
headers. `"on"` or `"off"` decides it, whatever the user's switch says.

Without it, the user's "Show explanations" in More decides. The switch is on by default,
and the report remembers it like the tips. It is one switch for the "i" of the settings, the zones
and the fields. Screen readers keep the descriptions (`aria-describedby`).

### `settingInfo` { #prop-settinginfo }

Type: `"on"` or `"off"`.

The "i" next to the settings that need explaining: the totals, Show as, Along, the export formats,
and the chart's Labels and Group labels. It works as `fieldInfo` does. More shows "Show
explanations" while one of the three props is left to the user. A disabled entry's reason stays
either way.

### `chartOptions` { #prop-chartoptions }

Type: `object`.

Plain JSON that the report merges over the ECharts option it builds. Objects merge key by key, a
list entry by entry, and an object given for a list goes into every entry. It wins over the view's
chart settings.

When it draws the chart, the report leaves out what is not plain JSON, and what is markup, an address
or CSS that is not plain. A console warning names it, and
[Charts](../concepts/charts.md#chartoptions-for-developers) lists it. The report compares
`chartOptions` by value.

### `colorMap` { #prop-colormap }

Type: `object`.

A fixed colour per series or slice name, so a category has the same colour in every chart:
`{ Failed: "#e3000f", Success: ["#287233", "#4caf50"] }`, a list of two for the light and the dark
theme. The view's own colours win. [Fixed colours](../concepts/charts.md#fixed-colours) has which
colours and names count and what files take. The report compares it by value.

### `shareLink` { #prop-sharelink }

Type: `boolean` or `string`; default: off.

Turns on "Copy link" in the Views menu, and opening a shared link.

- `true` links to the page's own address without its query string: origin, path, fragment.
- A string is the base URL as it is. Pass one when the page's fragment can hold a token.

The view is in the URL fragment, `#pivot=` or `#pivot-<storageKey>=`. The report reads it after the
first render, and when only the fragment changes. See [Sharing](../concepts/sharing.md).

### `persistView` { #prop-persistview }

Type: `"session"`.

With `"session"`, the report keeps the view in `sessionStorage` (`pivotkit:view:<storageKey>`) for
this tab and shows it again after a reload. What wins over it, what Reset does and why a loaded
file's view is not kept: [Keeping the view per tab](../concepts/sharing.md#keeping-the-view-per-tab).

### `loading` { #prop-loading }

Type: `boolean`; default: `false`.

The host is loading the data. Before the report has had data, it shows its skeleton: toolbar, zones
and table rows in the theme, `role="status"` with "Loading the report…", announced once. Later it
covers only the result; the view and its history stay. Over 10,000 rows, the first encoding shows it too.

`loadingIndicator` shows your own node centred wherever the skeleton would show its grey shapes;
`null` or `false` (what a host can pass as JSON) shows none. The status message stays beside it, so
give the whole indicator `aria-hidden="true"` and no `role`: its own text is then not read twice.

## Tips

The report shows short notes above the table or the chart. They sit in the flow, never over the
result, the most important first.

- Three are **notices**. They say that the result is cut or empty, so they always show. They have no
  x and count against no limit. They stay with `tips="off"` and with "Show tips" off.
- The others are **tips**. The report shows one at a time, the most important first. The next one
  waits until the user follows or dismisses the one shown. Each tip has an x that dismisses it. Tab
  reaches the x, and the focus then goes to the next tip.
  In a report of a fixed height, a tip waits until the first row or the chart has room beside it.

More has "Show tips", "Show explanations" and "Show dismissed tips again". A screen reader hears
new tips through a polite live region.

The notes, in the order the report shows them, and when:

| Id | Kind | Shown when | Button |
| --- | --- | --- | --- |
| `filterEmpty` | notice | The filters leave no row of the data. | Remove filter |
| `top` | notice | A field on Rows or Columns shows its top or bottom N: totals and percentages cover those items only. | |
| `chartCapped` | notice | The chart draws the first 50 of more categories. | |
| `showAs` | tip | A value is shown as a percentage: what 100 % is for that calculation. | |
| `colSubtotals` | tip | A table with column subtotals on, two or more fields in Columns, a value and an open column group of two or more items (only those get a Total column): a Total column adds up the group before it. The header of each subtotal column has the same text as its tooltip. | Hide column subtotals |
| `chartOverTime` | tip | A chart type the user chose (not lines, areas or a heatmap) with a date or a grouping of one along the time line on Rows or Columns (where Automatic would draw lines). | Show as lines over time (the automatic type) |
| `pieSlices` | tip | A pie or donut of more than 7 slices. | Switch to Bars |
| `stackedTotal` | tip | Stacked bars or areas, also to 100 %, with two or more series and at least one value whose parts do not add up: an average, a minimum, a maximum, a median, a count of distinct values, or a show-as that does not add up. | Switch to Bars |
| `pieColumns` | tip | A pie or donut with a field on Columns: it draws one slice per row and adds up the columns. | Switch to Bars |
| `chartDates` | tip | Lines or areas with the dates on Columns (and none on Rows). | Swap rows and columns |
| `chartTrend` | tip | Lines or areas over categories without an order: the last field on Rows is text or yes/no without a custom order (not dates, numbers or number ranges), and the dates are not on Columns. | Switch to Bars |
| `chartSeries` | tip | Bars, lines or areas with more than 8 series (not automatic lines over time, which a swap would draw the same). | Swap rows and columns |
| `textValue` | tip | A text or yes/no field in Values without a name of its own: it is counted. | |
| `dateUngrouped` | tip | An ungrouped date on Columns with more than 12 columns, or on Rows with more than 60 rows. | Group by (the date's span: month, quarter, year) |
| `manyColumns` | tip | A table with more than 20 columns and fewer rows than columns. | Swap rows and columns |
| `afterDrag` | tip | After the first drag, for three more changes: Undo and the menus. | |
| `values` | tip | Rows or Columns without a value. | |
| `saveTemplate` | tip | After five changes of the view, when `onSaveTemplate` or `templateStore` is set; after a save, five changes later again. | Save view (opens Views) |
| `menus` | tip | The empty report, before the first drag. | |
| `cells` | tip | A table with values, until a value was opened once. | |

The texts are `labels.tips` and `labels.tipActions` ([Localisation](localisation.md)). The tip ids are
the export `TIP_IDS`. Notices (`NOTICE_IDS`) always show; `tips` and `dismissedTips` ignore their ids.

The report reads the stored dismissals (`storageKey`) after the first render. This also holds when
the report is rendered on a server and hydrated. The server and the first client render show the
same tips, and a tip dismissed earlier goes right after hydration.

## Controlled and uncontrolled

- **Uncontrolled**: pass `defaultView` (or nothing). The report keeps the view itself and reports
  every change through `onViewChange`.
- **Controlled**: pass `view` and set it from `onViewChange`. The undo history stays in the report
  however often the host renders. A view the host changes on its own becomes one undo step.
  While a delayed host is acknowledging changes, actions keep the pending undo history. This holds
  also when earlier acknowledgements arrive between actions. The view shown still comes from the
  host.

A host may render the report on every change of its own state. The report compares `labels`,
`limits` and `importLimits` by value, and `data` by identity or by `dataKey`.

The host's view is `view`, else the first `defaultView`. When the data cannot use parts of it, such
as a field the data lacks or an unknown format, a warning shows above the result. It works as for a
loaded view ([parts of a view that were not used](../use/behaviour.md#parts-of-a-view-that-were-not-used)):

- It shows once per distinct view, so a host that passes the same view on every render keeps it
  folded or dismissed.
- It does not show while `loading`.
- A view the user loads later replaces it.
- A controlled host that passes back what `onViewChange` gave ends it, since that view is
  normalized.

## Files the package loads

`dist/index.js` loads these files by relative dynamic import, with the code they share in
`dist/chunks/`:

- `dist/echarts.js`, on the first chart
- `dist/menus.js`, the menus' panels, right after the first render
- `dist/menu-texts-de.js` for a German report: the menus' German texts. It loads with the menus, or
  when the locale changes to German.
- `dist/import-ui.js` with `allowImport`: loading data, on its first use, with `pivotkit-core/import`
- `dist/chunks/server-module-*.js` with `server`: the network code and the states, on the first read
- `dist/chunks/help-module-*.js`, the help's list and Show me, with the menus, on the help's first use
- `dist/chunks/dnd-run-*.js`, drag and drop with `@dnd-kit/dom`, right after the first render

`dist/index.js` also imports `dist/deferred.js` at once: the German texts of the first render and the
tips' table. It is a file of its own, so pivotkit-element can load these parts later: its build
bundles `dist/deferred-late.js` in its place. A React host never loads `dist/deferred-late.js`.

`dist/import-worker.js` is the worker of [`importWorker`](react-files.md#prop-importworker). Only a host that
starts it loads it.

A bundler follows these imports with no setting. A host that copies files by hand (an import map, a
folder of assets) deploys the whole `dist/` folder.

- Without `dist/menus.js` and `dist/chunks/`, the report works, but its menus say "This menu could
  not be loaded." with **Try again**.
- Without `dist/echarts.js` and `dist/chunks/`, tables and menus work, but a chart says "The chart
  could not be loaded." with **Try again**.
- Without `dist/menu-texts-de.js`, a German report's menus open in English and work. The same
  happens when the file cannot load: offline, or a Content-Security-Policy that blocks it. The next
  menu that opens tries the German texts again.
- Without `dist/chunks/dnd-run-*.js`, or when `@dnd-kit/dom` cannot load, fields do not drag. Their
  menus and **+ Add** still place them, and the console says "pivotkit: drag and drop did not load".

## Layout and menus { #layout }

<span id="table-and-chart"></span><span id="menus"></span><span id="form-fields"></span><span id="test-ids"></span><span id="popovers-and-the-host-page"></span><span id="escape-and-the-host-page"></span>

[Layout and menus](react-layout.md) says how the report lays itself out by its own width, how the
menus work, the test ids, and how popovers and Escape work with the host page.

## Performance

The report computes the pivot once per view, and the table body is virtualized. The numbers below
are approximate, in ms. They were measured by hand in the playground on one Mac (darwin/arm64), with
Chromium, Firefox and WebKit from the Playwright version pinned in `package.json`. No test backs
them, and other machines differ.

| Rows | `encode` (once) | `computePivot` | `toGrid` | Change to next frame |
| ---: | ---: | ---: | ---: | ---: |
| 2,000 | 4-7 | 1-4 | 0-3 | 11-34 |
| 4,000 | 6-8 | 2-3 | 0-2 | 10-37 |
| 100,000 | 93-117 | 8-31 | 0-18 | 18-64 |
| 100,000, 100,000 distinct row labels | 114 | 72 | 29 | 112 |

Up to 100,000 rows, a change stays within a frame or two, so the engine runs on the main thread. A
Web Worker would add copying the columns and the grid between threads, for no visible gain.

Above 100,000 rows, the first table takes longer, and the page is frozen while the report builds it.
At 1,000,000 rows ([measured in three browsers](../concepts/performance.md) with
`npm run bench:browser`) the first table takes 1 to 2.5 s, a filter or a field then about 0.1 s,
and the chart up to 0.15 s.

The timings are in the browser's performance timeline as `pivotkit:encode`, `pivotkit:computePivot`
and `pivotkit:toGrid`.
