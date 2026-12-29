---
title: Files, sources and exports in pivotkit-react
description: Loading files, identifying a view's data source, setting limits and handling exports and clipboard copies in PivotReport.
---

# Files, sources and exports in pivotkit-react

The [props table](react.md#props) gives the type and default of each prop on `<PivotReport>`.

## Views and data sources

### `source` { #prop-source }

Type: `{ id, name? }`.

The data the report shows. Its `id` and `name` go into the [view files](view-file.md) and links the
report shares. Before the report loads a view made for another `id`, it asks. See
[Sharing](../concepts/sharing.md#the-source-of-a-view-for-developers).

### `schemaUrl` { #prop-schemaurl }

Type: `string` or `null`.

The `$schema` of the [view files](view-file.md) the report writes:

- by default `https://pivotkit.eize.dev/schema/view-file-2.json`
- a host's own copy of the schema, which ships as `pivotkit-core/schema/view-file-2.json`
- `null` / `""` to leave it out

Loading a view never depends on it.

### `onSourceSwitch` { #prop-onsourceswitch }

Type: `({ source, view, name }) => void`.

The user chose to switch to the data a loaded view was made for. Show that data, with `view` as
its start view. `view` is as the file has it, not normalized. Switching starts the report on that
data anew, so Undo begins there.

The view is untrusted input like any loaded view: it comes from a file or a link. Hand it only to a
report as its start view, which normalizes it. Never run or render anything from it.

## Loading files

### `allowImport` { #prop-allowimport }

Type: `boolean`; default: `false`.

People may load a file of theirs into the report. The browser reads it, and nothing is uploaded.
The report offers:

- a **Data** button in the toolbar, with the data source, **Load data…** and **Paste data…**. It
  stands before Views, and under More on a narrow report.
- a file dropped anywhere onto the report, or cells pasted with Ctrl+V or Cmd+V, read as a file
  named "Pasted data" ([paste cells](../use/load-data.md#paste-cells))
- a preview before the data is replaced: the sheet of a workbook, the first rows, a type per column,
  the readers' notes

[Load your own data](../use/load-data.md) shows what people see. [Loading files](import.md) describes
what the readers do.

- Loading a file is a step of the undo history. Undo goes back to the data before it, with the view
  it had. Redo goes forward again. "Back to original data" shows the host's data with its view. The
  report keeps up to three such steps, since each holds a data set.
- While a file's data is shown, the report's [`source`](#prop-source) is the file's: its name and
  an `id` such as `tickets.csv#e51bd4bc21e98ee8` ([how a loaded file is named](import.md#how-a-loaded-file-is-named)).
  So the browser store (`templateStore="browser"`) keeps views per file, and a view shared from a
  file names it. The host's `source` comes back with its data.
- The host's data and props stay as they are. When the host passes a new `data` while a file is
  shown, the report uses it when the host's data is shown again.
- A host that mounts the report again gets the file back. See
  [When the host mounts the report again](#allowimport-remount).
- The import UI is a chunk of its own (`dist/import-ui.js`, with `pivotkit-core/import`). It loads
  on first use: the Data menu, a file dragged over the report, a paste on it, the empty report's
  **Load data…**. Without `allowImport`, nothing of it loads, and a paste stays the page's.
- The report reads and shows a file with [`importLimits`](#prop-importlimits) over the report's
  [`limits`](react.md#prop-limits) (`fileBytes`, `rows`, `columns`, `importCells`, ...). It refuses a file
  over one of them and says what to do. The data stays.
- Memory: while the preview is open, the page holds the table as read, with values and their text.
  After a change of a type, it holds a second one. After **Load data**, only the encoded columns
  stay, for the file shown and for each data step Undo keeps. A rough, unverified guide from one
  measurement in Node, not a browser: a CSV of 1,000,000 rows and 5 columns (46 MB) took about
  650 MB more memory while it was read and loaded. Lower `importLimits.rows` or
  `importLimits.fileBytes` where people's machines are small.

#### When the host mounts the report again { #allowimport-remount }

A host may mount the report again: with a new `key`, or through a component library that
remounts on a theme switch. PowerShell Universal does this on its light/dark switch and with
`Sync-UDElement`. The host then gets the file back:

- The report with the same [`storageKey`](react.md#prop-storagekey) shows the file's data, its view and
  its undo steps again.
- It tells `onDataLoad` with `cause` `"restore"` before it reports its view (`onViewChange`). So
  a host that controls the view takes the file's.
- The file comes back with its view however quickly the host mounts the report again.
  PowerShell Universal's `Sync-UDElement` mounts it twice within about 30 ms.
- A view the host has not passed back yet, such as one that goes through its server first,
  counts as the report's. The next mount shows it, not the host's view from before.

This works only when the host's data is the same: the same `dataKey` and the same `source.id`.
Without a `dataKey`, the same column names and types count. Otherwise the report shows the
host's data and lets the file go.

The report keeps the file in the page's memory only, never in `localStorage` or
`sessionStorage`, so a reload still shows the host's data.

- It keeps the latest state per `storageKey`, for at most four reports. The one written longest
  ago goes first.
- It lets the file go as soon as the host's data is shown again ("Back to original data", Undo
  of the load).
- Without a `storageKey`, it keeps nothing.
- Two reports mounted at once with the same `storageKey` would share it. Give each its own key.
- Pass a `dataKey` where another table with the same columns can stand under the same
  `storageKey`, such as another page of a single-page app. Without one, such a table counts as
  the same data.
- Pass `loading` to a report you mount while the host's data is still on its way. A report
  mounted on data without columns shows that data and keeps the file for the next mount.
- The restored report starts where it was. It does not read a shared link in the address or the
  tab's stored view (`persistView`) again.

### `importLimits` { #prop-importlimits }

Type: `Partial<Limits>`; default: [`limits`](react.md#prop-limits).

The [limits](../concepts/limits.md#limits) for a file loaded with
[`allowImport`](#prop-allowimport). The report reads and shows the file with them. They merge key by
key over [`limits`](react.md#prop-limits):

- A key `importLimits` sets is the file's.
- A key it leaves out comes from `limits`.
- Both merge over pivotkit-core's defaults.

The host's own `data` keeps `limits`, so a host can keep uploads small without capping its own data:

```jsx
<PivotReport data={rows} allowImport importLimits={{ rows: 1_000, fileBytes: 5_000_000 }} />
```

Here the host's 50,000 rows show. A file of 1,001 rows is refused with "… has more than 1,000
rows (limits.rows) …", and the data shown stays.

The import limits hold for everything about the file: the readers (also in the
[`importWorker`](#prop-importworker)), the preview, and the views, results and exports while its data
is shown. "Back to original data" goes back to `limits`.

`limits` does not cap a key of `importLimits`. A file may get more than the host's data where the
host says so (`importLimits={{ rows: 200_000 }}` over `limits={{ rows: 1_000 }}`), so set only the
keys a file should have differently. The report compares `importLimits` by value, as `limits`.

### `plugins` { #prop-plugins }

Type: `ReaderPlugin[]` (contract v1 of `pivotkit-core/import`).

Reader plugins add formats beyond CSV, TSV, text and JSON. They follow contract v1 of
`pivotkit-core/import`. `plugins={[xlsxReader]}` with
[pivotkit-xlsx](plugins.md#pivotkit-xlsx) reads Excel workbooks.

- The report checks a plugin when a file is read (`validatePlugin`).
- A plugin's code loads with the first file of its kind.
- The file picker offers what the plugins and the built-in readers accept. The Data menu names them
  by their `label`.
- A plugin runs on the page, never in the import worker. It is code of the page, and a worker cannot
  take it.

### `onDataLoad` { #prop-ondataload }

Type: `({ cause, source, file, sheet, rows, columns, notes }) => unknown`.

The report calls it when the data shown changed. It gets what the data is now:

| Key | What |
| --- | --- |
| `cause` | `"load"`: a file, before it is shown (returning `false` refuses it; the data stays), also another sheet of the workbook shown that a saved view opened (refused, the view is not opened and a note says so); `"original"`: the host's data again; `"undo"`, `"redo"`: one of those undone or redone; `"restore"`: the report was mounted again and shows the file it had ([`allowImport`](#prop-allowimport)). |
| `source` | `{ id, name }` of the data shown: the file's, or the host's `source` (`null` without one). |
| `file` | `{ name, size, type }` of the file shown, or `null` for the host's data. Pasted data is a file named "Pasted data" in the report's language, of type `text/plain` (`application/json` for a JSON list), with `pasted: true`. |
| `sheet` | The sheet of a workbook, else `null`. |
| `rows`, `columns` | The rows, and `[{ name, type }]` per column. |
| `notes` | For `"load"`: the readers' notes `[{ code, params, message }]` ([the codes](import.md#the-table)). |

Only `false` itself refuses a file. The report does not wait for a promise. A function that throws
refuses a load too, with "<name> was not loaded: <message>". For the other causes, the step has
already happened. The report throws the error again a moment later, outside the report, so the page
sees it. Names and notes come from the file: show them as text, never as HTML.

### `importWorker` { #prop-importworker }

Type: `() => Worker`.

Starts a module worker for the built-in readers. The worker reads a large CSV or JSON file off the
page, so the report stays responsive. A plugin's file is read on the page. The worker is the
package's `pivotkit-react/import-worker` entry (`dist/import-worker.js`), which imports
`pivotkit-core/import`. Bundle it the way your bundler bundles workers, as a file of your origin:

```js
const importWorker = () => new Worker(new URL("./import-worker.js", import.meta.url), { type: "module" });
<PivotReport data={rows} allowImport importWorker={importWorker} />
```

The report starts one worker per file and ends it when the file is read or cancelled. It also ends
a worker in these cases:

- The worker does not say it is ready within 10 seconds. The page then reads the file.
- The worker answers with something that is no table. The report shows an error.

A worker that does not start leaves the read to the page, without a message. For example a
Content-Security-Policy without `worker-src` for it, a browser without module workers, or a file that
is not there.

Without `importWorker`, the page reads the file. The readers give the page a turn every 16,384 rows,
so progress and **Cancel** still work. pivotkit-element starts its own worker.

## Exports and copies

### `onExport` { #prop-onexport }

Type: `({ kind, fileName, blob, text, rows, formulaGuard }) => unknown`.

The report calls it with every exported file before the download, and with every copy of the
report's data before it goes on the clipboard. Returning `false` skips the download or the copy. The
host can then keep the file or the text, to upload it, say. The Views menu's **Copy link** and **Copy
view as JSON** do not call it: they hold [the view](view-file.md#privacy), no rows.

`kind` says what it is:

- Files: `"xlsx"`, `"csv"`, `"html"`, `"png"`, `"svg"`. With [`exportData`](#prop-exportdata),
  `"data-csv"` and `"data-json"` for Source data. `"json"` for the [view file](view-file.md) of
  "Download view" in Views, named `<name>.pivotkit.json`. `fileName` is the name with its
  extension, and `blob` is the file.
- Copies from Export: `"copy-table"`, `"copy-json"`, and `"copy-chart"` with the chart's PNG before it
  goes on the clipboard.
- From the drill-down panel: `"drill-copy"`, `"drill-json"`, `"drill-csv"`, `"drill-xlsx"`.
- `"print"`: the [HTML report](report.md) before the print dialog opens (`pivot.html`). Returning
  `false` prints nothing, so the host can print it its own way, such as a PDF of its server.

A copy has its `text` and the `fileName` it would have as a file. A drill-down export has
`rows: { shown, count }`. A CSV file has `formulaGuard`, `false` for the unchanged one.

An empty report has no field placed. Its table's Export entries are greyed out ("Add a field
first."), and the report does not call `onExport` for them. Source data stays while the data have
rows.

Data without rows turn Source data off too. Its entries say "The data has no rows yet.", and the
report does not call `onExport` for them.

### `exportData` { #prop-exportdata }

Type: `boolean | { columns?: string[] }`. Default `false`.

Adds the group **Source data** last in the Export menu: all rows as CSV for Excel, as unchanged CSV
and as JSON. The files hold:

- every row of the data the report shows: yours, or a file the user loaded
- every column except the derived fields a view adds
- the fields' own names, and values not formatted (pivotkit-core's
  [`dataToCsvParts` and `dataToJson`](core.md)). Only the CSV for Excel [follows the report's language](../use/export.md#csv-for-excel-or-unchanged)

The files are named `<fileName>-data.csv`, `<fileName>-data-unchanged.csv` and `<fileName>-data.json`. With the view file of
"Download view", the [command line](cli.md) renders the report again:
`pivotkit render <view> --data <fileName>-data-unchanged.csv`. Each file passes [`onExport`](#prop-onexport)
first (`kind` `"data-csv"`, `"data-json"`).

The file holds what the report holds. That includes columns no view places and rows its filters
leave out. So the export is off unless you turn it on: [Security](../security.md#source-data). The
file counts against `limits.cells` (rows times fields).

`exportData` also decides the drill-down panel's **Export** menu: its copies and downloads. With
`exportData` off, the panel shows the rows behind a value but has no Export menu.
[`drillDownExport`](#prop-drilldownexport) turns that menu on alone. Only the menu goes: a person
can still select and copy the panel's text in the browser, and `onCellClick` still gets the rows.
To keep the rows in, set `drillDown={false}`.

`exportData={{ columns: ["Region", "Revenue"] }}` keeps Source data to these columns, in this order:

- The report matches the names case-insensitively, each once. It never writes derived fields.
- The drill-down panel's copies and files keep to these columns too. The panel still shows every
  column, and `onCellClick` still gets whole rows.
- The report leaves out a name the data lacks. It says so once in the console when the Export menu
  or a drill-down opens (`pivotkit: exportData.columns names no column of the data: …`).
- With no column left (an empty list, or none that matches), Source data and the drill-down's Export
  menu are off. They are off too when `columns` is no list (`{ columns: "Region" }`), and the console
  says so once.
- An `exportData` of another shape (a text, an array) is off, as `false`.

### `drillDownExport` { #prop-drilldownexport }

Type: `boolean`. Default `false`.

Gives the drill-down panel its **Export** menu while `exportData` is off: Copy, Copy as JSON,
the CSV files and Download Excel. The copies and files hold every column and the rows the panel
shows. Source data stays off.

- With `exportData` on, the panel has the menu anyway. `drillDownExport` changes nothing there.
- `onCellClick` gets the rows either way. The prop decides only what people can copy and download.
