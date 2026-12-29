---
title: Locale, time zones, limits and errors
description: How pivotkit picks the locale and reads dates, the limits that keep a view's memory use bounded, and its error model.
---

# Locale, time zones, limits and errors

## Locale

Numbers, dates, sorting and the labels the engine writes ("Grand Total") follow one locale: the view's
`formatting.locale`, else the `locale` option or prop (`locale="de-DE"` on the report), else `"en-US"`.

pivotkit never uses the machine's or browser's locale, so a report looks the same for everyone who
opens it, and on a server. A locale counts only when the runtime has data for it:

- A view's locale that it does not know, such as `xx-XX`, gets the issue `unknownLocale`, and the
  next step applies.
- A `locale` option or prop that it does not know takes `"en-US"`. A
  [`collationLocale`](../getting-started/engine.md#collation-locale), an option of `computePivot` and
  `fieldItems` alone, takes `locale`. `computePivot` warns with `unknownLocale` at the option's path.
- Either option that is no locale tag at all throws `INVALID_OPTION`.

The CSV and XLSX exports use the grid's locale too. In the UI, `locale` also picks the language of
the labels. See [Localisation](../reference/localisation.md).

## Time zones

See [Dates and time zones](dates.md#dates-and-time-zones) for wall clocks, instants and the zone to pass to `encode`.

## Limits

A view is user input and cannot run code. It can still ask for a lot of work: two fields with many
distinct values on rows and columns make a table of billions of cells. pivotkit counts the size of
everything dense (rows x columns) **before** it allocates it, and stops with an error over a limit.

`LIMITS` holds the defaults. Every function that takes `options.limits` merges your values over
them, and so does the `limits` prop or property of the UI. A file people load in the UI has limits
of its own, `importLimits`, merged key by key over `limits` ([below](#limits-of-a-loaded-file)).
The UI ignores a prop it cannot write as JSON, such as one with a BigInt: then the defaults hold, and a
console warning names the prop.

There are two kinds of limits:

- pivotkit counts a resource limit before it allocates the memory the limit guards, or while that
  memory grows. Over the limit, it stops with `LIMIT_EXCEEDED`.
- A view limit drops what is over it and reports it as an issue.

| Limit | Default | Counts | When |
| --- | --- | --- | --- |
| `rows` | 1,000,000 | Rows `encode` accepts, and rows of a loaded file. | Before any column is built. For a file, as its rows are read. |
| `groups` | 500,000 | Nodes of the row and column key trees of `computePivot` together: every item, every subtotal and the two grand totals. | After filtering, the root of each axis and each distinct leaf as the rows are grouped. Then each node before it is made. |
| `pivotCells` | 2,000,000 | Cells `computePivot` aggregates. For each distinct pair of row leaf and column leaf in the filtered rows: (row fields + 1) x (column fields + 1), its subtotals and totals included. | A lower bound (the leaves of the larger axis times that product) before the cell index is built. Then each pair before it is stored. |
| `work` | 100,000,000 | Cell updates of `computePivot`: filtered rows x (row fields + 1) x (column fields + 1) x measures. Measures are the values plus the values a sort uses, each once. A `median`, `countUnique` or `listUnique` counts 10 times, because it keeps an entry per row and cell. | Exactly, after the filters and before the key trees are built. |
| `listText` | 25,000,000 | The lists a report builds, on the screen too: characters of all List Unique values of `computePivot`, every cell, subtotal and total, the separators too. A list that several values show counts for each. | As the lists grow, before one is joined. |
| `cells` | 2,000,000 | Cells of a grid (`toGrid`: header and body rows x columns). Data points of a chart (`toSeries`). The values of a source rows file: `rowsToCsv`, the drill-down's, and `dataToCsv` and `dataToJson`, Export → Source data (rows x fields). | Before the grid, the series or the file is built. |
| `exportText` | 300,000,000 | The file an export writes: characters of its cells after quoting or escaping, in CSV, TSV, JSON, XLSX and HTML. A text that many cells show counts in each. Not for Export → Source data. | As the cells are written, before they become one text. |
| `cacheEntries` | 16 | Derived columns and sort orders kept per data set. | On each new entry. The least recently used go first. |
| `fileBytes` | 104,857,600 (100 MiB) | Bytes of a file [loaded](../reference/import.md#limits). | Before a byte is read. |
| `columns` | 1,000 | Columns of a loaded table. Also a view's own names for fields (`fieldLabels`): a host that lowers it for loaded files lowers that too. | As they appear. For `fieldLabels`, in `normalize`, which leaves out the rest with a `tooMany` error; the JSON Schema keeps the default. |
| `importCells` | 10,000,000 | Rows x columns of a loaded table. For a workbook also its shared strings and its cell and number formats, with 1,000 rows more for a title block above the header. | As the rows are read. A workbook's formats, cells and shared strings as each is read, before the table is built. |
| `textLength` | 32,767 | Characters of one value of a loaded table (Excel's cell limit). | As the value is read. Longer text is cut, with a note. |
| `repeatedText` | 512,000,000 | Characters that the cells of a workbook add to the table by naming a text the file holds once. The first cell with a text does not count. | As each text is read, before the table is built. |
| `archiveEntries` | 10,000 | Parts of an archive file (an `.xlsx` is a ZIP). | From its directory, before anything is unpacked. |
| `unpackedBytes` | 524,288,000 (500 MiB) | Bytes the parts of an archive file unpack to. | From its directory, before anything is unpacked. A part that unpacks to more than its directory states stops the read. |
| `axisFields` | 8 | Fields per axis (rows, columns). | In `normalize`, which drops the rest as an issue. |
| `values` | 16 | Values. | In `normalize`. |
| `json` | 5,000,000 | Characters of the serialized view. | In `normalize`. |
| `name` | 256 | Length of a name in a view. | In `normalize`. |
| `filters` | 128 | Filters. | In `normalize`. |
| `items` | 100,000 | Items in one filter, or in a custom sort order. Also the names of a chart's hidden series (`chart.hidden`) and its colours (`chart.colors`). | In `normalize`. |
| `derived` | 64 | Derived fields. | In `normalize`. |
| `sort` | 64 | Sort entries. | In `normalize`. |
| `collapsed` | 10,000 | Collapsed groups. | In `normalize`. |
| `topCount` | 1,000,000 | The `count` of a top N filter. | In `normalize`. |
| `textValue` | 1,000 | Characters of the text a text filter compares with. | In `normalize`. |
| `srcParams` | 16 | Parameters of a link's data source reference (`source.params`). | When a link is read. |
| `srcParamLength` | 256 | Characters of each name and value of those parameters. | When a link is read. |

### Views from outside

A person builds a view of a few filters in the UI. A view with dozens was most likely generated, and
each filter is a pass over the rows. So pivotkit normalizes a view from outside the host's own code
with tighter limits. Such views come from:

- a link
- pasted or loaded JSON
- the tab's stored view
- a request to an API
- an LLM

The tighter limits are `OUTSIDE_LIMITS` (`{ filters: 50, json: 1000000 }`) over the host's. That is
at most 50 filters, and a view as large as a link or a view file may be. `outsideLimits(limits)` in
pivotkit-core gives them:

- Each key of `OUTSIDE_LIMITS` is at most its preset value.
- A host's lower value stays lower.
- The host's other limits stay as they are. `items` and `collapsed` are among them, because a
  person's picks of a large field are that many.

pivotkit-react uses it for every view it reads from a link, a file, pasted JSON or the tab's storage.
A host that takes views from an API passes `{ limits: outsideLimits(myLimits) }` to `normalize`.

pivotkit also caps the issues of one view, whatever its limits: at most 100 of one code and 1,000 in
all (`ISSUE_CAP`). One last warning, `tooManyIssues`, counts the rest. So a small hostile view cannot
make a list of issues larger than itself. The generated JSON Schemas carry the default `LIMITS`. A
host with other limits checks those with `normalize`.

The defaults are sized for a browser tab. [Why the defaults are what they
are](#why-the-defaults-are-what-they-are) explains each one. A host that takes data or views from
untrusted users can lower the limits, for example
`{ rows: 200_000, groups: 100_000, pivotCells: 500_000, work: 20_000_000, cells: 500_000 }`.

The XLSX export adds Excel's own limits:

- 1,048,576 rows and 16,384 columns per sheet. A larger grid throws.
- 32,767 characters per cell. A longer text ends with "…". A list of distinct values ends with its last
  whole value that fits and the number left out: `ORD-2729, … (2,270 more)`. The report's note and
  the warning [`cellsCut`](../reference/report.md#errors) of the command line and the services say so,
  the services where [every field is `show`](../reference/rest.md#profiles). CSV has the whole text.

`error.details.value` is the count when the limit was hit. For a limit counted while it grows, it is
the first count above `max`, not the total.

`groups` must stay at or below 2^27 (134,217,728). Cell keys are row node id x column count + column
node id, and they stay exact in a double only up to there. A larger value is `INVALID_OPTION`.

Not counted:

- The data itself. `rows` caps the rows. `encode()` trusts the width a host's own code gives it. A file,
  a server source and data sent with a request count `columns` and `importCells` before it.
- "Show values as" and sorting after the aggregation. They grow with the cells (a rank sorts each
  group once), which `pivotCells` bounds.
- The time a pivot within the limits takes.

### Limits of a loaded file

A file people load into the report ([`allowImport`](../reference/react.md#prop-allowimport)) comes
from someone other than the host. The host may want it smaller than its own data. `importLimits`
holds the limits for it. It is a prop of pivotkit-react and a property of pivotkit-element. The
report merges it key by key over `limits`:

- A key `importLimits` sets is the file's.
- A key it leaves out comes from `limits`.
- Both merge over `LIMITS`.

Without `importLimits`, a file has the host's `limits`. They hold for everything about the file:

- the readers (`fileBytes`, `rows`, `columns`, `importCells`, `textLength`, `repeatedText`,
  `archiveEntries`, `unpackedBytes`), on the page or in the import worker
- its views, results and exports while its data is shown

The host's own `data` keeps `limits`. A key of `importLimits` may also be higher than the same key of
`limits`, so a file gets more than the host's data. Nothing caps one by the other. Set only the keys a
file should have differently:

```jsx
<PivotReport data={rows} allowImport limits={{ cells: 500_000 }} importLimits={{ rows: 1_000, fileBytes: 5_000_000 }} />
```

With these `importLimits`:

- Only the default `rows` (1,000,000) caps the host's rows.
- A file has at most 1,000 rows and 5,000,000 bytes.
- Both have at most 500,000 cells in a grid.

The report refuses a file over a limit and names the limit
(`… has more than 1,000 rows (limits.rows) …`). The data shown stays.

pivotkit-core's [`readFile`](../reference/import.md#limits) has one `limits` option. A caller with its
own data and files merges the import limits over its limits itself (`{ ...limits, ...importLimits }`).

### Limits of a report file

[pivotkit-report](../reference/report.md) and the command line count against pivotkit-core's limits:

- the view with `outsideLimits()`
- the data with `rows`
- the table with `cells`, its file with `exportText`

They also count against limits of their own, `REPORT_LIMITS`:

| Limit | Default | Counts |
| --- | --- | --- |
| `template` | 262,144 | Characters of a [print template](../reference/print-template.md). Its `@media` and `@layer` rules may nest up to 64 levels (`templateNesting` in the error). |
| `chartWidth`, `chartHeight` | 8,000 | Pixels of a chart (SVG, a report's chart). |
| `tableCells` | 200,000 | Cells of an HTML report's table. A larger table is cut after the last whole row, and the report says so. Excel and CSV hold every cell up to `cells`. |
| `categories` | 50 | Categories a chart draws, the first ones, as on the screen. |

Before it parses them, the command line reads a view file of at most 4 MB and a template of at most
1 MB. It reads data files up to `fileBytes` ([pivotkit-cli](../reference/cli.md#files)).

pivotkit-server reads a print template of at most 1 MiB. A source's [named views](../reference/named-views.md#views)
count against two limits of their own:

- 100 views per source, in the configuration and its folder together
- 256 KiB per view file, and per view written in the configuration

### Why the defaults are what they are

Measured in Node 26 on arm64. Numbers of `rows` to `cacheEntries` added on 2026-11-07. Other engines and machines differ.

- `rows`: The encoded columns take about 4 to 12 bytes per row and column. The host's row objects
  take more. A million rows is the largest size [measured in the browser](#measured-in-the-browser).
- `axisFields`: Each row updates (row fields + 1) x (column fields + 1) cells per value. That is 81
  at 8 x 8 and 1,089 at 32 x 32. A report nested deeper than eight levels per axis is hard to read
  anyway.
- `groups`: A key tree keeps about 400 bytes per node, so the trees stay at about 200 MB. A table
  shows at most one row per row node, and more than `cells` allows does not render either.
- `pivotCells`: 100,000 rows that are all distinct pairs on three row and two column fields make
  1.2 million. pivotkit refuses a view of many fields with many values each within a fraction of a
  second. At the defaults, the largest pivots measured took 0.8 to 2.6 s and grew the process memory
  (RSS) by up to about 1.5 GB. They had 495,000 rows and one row and one column field of 240,000
  values each, with and without "show values as".
- `work`: The cost per cell update:
    - a sum: about 2.5 ns, and no memory beyond its cells
    - a median: 9 to 11 ns and 10 to 18 bytes
    - a unique count of distinct values: 65 to 80 ns and 28 to 42 bytes

    100 million updates of a sum take a fraction of a second. The weight of 10 keeps the entries of
    medians and unique counts at 10 million, about 400 MB at most. 100,000 rows on three row and two
    column fields with five values make 6 million.

- `listText`: 5,000 order numbers of 10 characters on two row and two column fields make about 0.4
  million, 100,000 UUIDs 23 million. At 20 million, Chromium took 0.7 s to the first table.
- `exportText`: JavaScript holds at most about 537 million characters in one text (V8). 1,000,000 rows
  with a text of 100 characters make about 110 million as CSV, 220 million as XLSX. At 300 million, a CSV
  took Node about 1.5 GB more memory, and 2.6 GB with text outside Latin-1 (Chinese, Greek), in a file up
  to three times as large.
- `values`: Each value is a column per column item. More than 16 side by side cannot be read, and
  `work` bounds what they cost.
- `cacheEntries`: A derived column takes 12 bytes per row, so 16 entries of a million rows stay at
  about 200 MB.
- For CSV, the defaults of 100 MiB (`fileBytes`) and 10 million values (`importCells`) aim to keep
  the tab responsive. Each value takes space as read, as typed and again when encoded. Excel's
  shared strings and formats count too. [Previewing a 100 MB workbook](../reference/plugins.md#pivotkit-xlsx)
  took 585 to 787 MB of extra resident memory per browser before encoding.
- `textLength`: Excel's own limit per cell. Longer text in a CSV file is more likely an error.
- `repeatedText`: Cells that name one text share it in memory. A copy or a CSV file of the table holds
  it once per cell, up to about 2.3 GB at the default. 500,000 rows with ten labels of 55 characters
  make 275 million.
- `archiveEntries` counts ZIP parts, `unpackedBytes` their total size. Both [ticket workbooks](../reference/plugins.md#pivotkit-xlsx)
  had seven parts. The 94,000 rows x 20 columns unpacked to 81.1 MB, or 482.4 MB with formatting to
  row 900,000 (2026-12-29, Windows 11, Intel Core Ultra 9 285, Node 24.22.3). The 500 MiB limit
  leaves room for both and refuses a ZIP bomb before unpacking. The reader can take [several
  times the unpacked size](../security.md#untrusted-workbooks) in memory. Lower `unpackedBytes`
  for files from people you do not trust.

In the UI, a layout over a limit shows a message in place of the result. It says what to change, for
example "This layout makes more than 500,000 groups of rows and columns. Remove a field with many
values from Rows or Columns, or filter it." An export over `exportText` says so in its note.

The UI refuses a ninth field on Rows or Columns, or a seventeenth value, with the note "Rows holds
at most 8 fields. Remove one first." A saved view with more loads the fields that fit and says so
above the result. A host can replace all these texts ([labels](../reference/localisation.md)).

### The date context in the UI

The report keeps the work behind its date ranges and combined years bounded:

- A combined grouping lists at most 32 years per field. More years end in "…".
- The Group level counts the years in a fixed table of 68 KiB.
- The report keeps the range of at most 16 date fields per data set (`LIMITS.cacheEntries`). It
  scans an evicted field again when it needs its range.
- A date outside the range JavaScript can represent gets no range and no years.

### Measured in the browser

- [Browser performance](performance.md) covers timings and memory use from 100,000 to 1,000,000 rows.
- [More than a million rows](performance.md#more-than-a-million-rows){ #more-than-a-million-rows } explains the options before you raise `rows`.

## Errors

- **A bad view never throws.** `normalize` drops what it cannot use and reports each issue with its
  path. Every function that takes a view normalizes it first.
- **Issues and error messages quote the view and the data**: field names, items, column spellings.
  Both come from users, so show them as text (React's `{text}`, `textContent`), never as HTML.
- **A programmer error throws** a `PivotkitError` with a `code`:

| `code` | When |
| --- | --- |
| `INVALID_ARGUMENT` | A wrong argument, for example `computePivot(null)` or `toGrid({})`. |
| `INVALID_OPTION` | A malformed locale tag or an unknown time zone in the options, an unknown or invalid limit. |
| `INVALID_VIEW` | `computePivot` with `strict: true` and a view with an error issue. `error.details.issues` holds them. |
| `LIMIT_EXCEEDED` | A limit. `error.details` is `{ limit, value, max }`, with `file` for a file being loaded. |
| `INVALID_FILE` | A file that cannot be read ([Loading files](../reference/import.md#errors)). `error.details` is `{ reason, file }`. |
| `INVALID_TEMPLATE` | A print template that pivotkit-report refuses ([Print templates](../reference/print-template.md)). `error.details` holds the `reason` and the placeholder. |

```js
import { PivotkitError } from "pivotkit-core";

try {
    grid = toGrid(computePivot(data, view));
} catch (error) {
    if (error instanceof PivotkitError && error.code === "LIMIT_EXCEEDED") {
        showMessage(`The report is too large (${error.details.limit}).`);
    } else {
        throw error;
    }
}
```
