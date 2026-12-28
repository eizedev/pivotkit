---
title: pivotkit-core reference
description: Every public function, constant and type of pivotkit-core and its entry points pivotkit-core/export, /link, /templates and /import, with their options.
---

# pivotkit-core reference

pivotkit-core has six entry points:

- `pivotkit-core`: the engine.
- `pivotkit-core/export`: XLSX, CSV, TSV and JSON.
- `pivotkit-core/link`: a view in a link.
- `pivotkit-core/templates`: a list of templates.
- `pivotkit-core/import`: reads CSV, JSON and, with plugins, other files ([Loading files](import.md)).
- `pivotkit-core/chart`: the chart's ECharts option and marks ([The chart's marks](#chart-marks)).

Only `pivotkit-core/export` and `pivotkit-core/link` import fflate. Every function takes its required
inputs first and all optional settings in one options object last. Modules not listed here are
internal and may change in any release.

```js
import { encode, normalize, computePivot, toGrid, toEChartsOption } from "pivotkit-core";
import { toXlsx, isDataAsOf, toCsv, toCsvBytes, toTsv, toJson, rowsToCsv, rowsToCsvBytes, rowsToXlsx, dataToCsv, dataToCsvBytes, dataToCsvParts, dataToJson } from "pivotkit-core/export";
import { parseTemplates, templatesFromSchema } from "pivotkit-core/templates";
import { readFile, retype } from "pivotkit-core/import";
import type { PivotResult, Grid, View, Encoded } from "pivotkit-core";   // TypeScript
```

## Data

### `encode(rows, options?)`

Turns an array of objects, or [columnar data](#columnar-input), into typed columns: Int32 codes with
dictionaries for labels, Float64 for measures. Returns `Encoded`.

| Option | Type | Default | What |
| --- | --- | --- | --- |
| `types` | `{ [column]: "string"` or `"number"` or `"boolean"` or `"date" }` | detected | The type of a column, by name (case-insensitive). It wins over the `types` of columnar data. |
| `columns` | `string[]` | all | Only these columns, in this order (case-insensitive). |
| `timeZone` | `string` | `"UTC"` | Read `Date` objects, epoch milliseconds and ISO strings with offsets in UTC, an IANA zone such as `"Europe/Berlin"`, or `"local"` (the machine’s [time zone](../concepts/limits.md#time-zones), resolved to its name). |
| `inferNumbers` | `boolean` | `false` | Numeric text (`"12"`, `"-3.5"`) makes a number column. |
| `limits` | `Partial<Limits>` | | `rows` caps the input size. |

`Encoded` has these members:

- `length` and `columns`.
- `schema.fields`: name, type, `detected` when a text column holds only numbers (a UI can then offer
  `inferNumbers` or a `types` override), and the `order` of [month or day names](../concepts/filters.md#calendar-order).
- `column(name)`: a case-insensitive lookup.
- `timeZone`.
- `issues`: column names that collide case-insensitively, of type `EncodeIssue`.

Names match case-insensitively. The display keeps the data's own spelling.

Each issue has a `path` (the column's name), a `message`, a `code` and `params`. In `params`,
`column` is the name kept and `spelling` the other one. The codes are:

- `columnCase`: `encode` joined another spelling to the column, such as rows with `Team` and rows
  with `team`.
- `columnCaseValue`: a row has both spellings. `encode` uses the later value and loses the other.
  `row` is the row's index in the data, 0-based.
- `columnCaseLeftOut`: `encode` left out a column of columnar data for an earlier one.

#### Columnar input

Instead of an array of objects, `encode` takes one array per column:

```js
encode({
    columns: ["Region", "Units", "Date"],
    types: ["string", "number", "date"],          // optional; an entry may be null (inferred)
    data: [["North", "South"], [3, 7], ["2026-01-05", "2026-02-14"]]
});
```

`data[c][r]` is the value of column `columns[c]` in row `r`. `encode` builds no object per row and
repeats no name per row. A large data set therefore takes less memory, in the browser and on the
wire, and a server can send this shape as JSON.

- Every array must have the same length. A typed array such as a `Float64Array` works too, and
  `NaN` is blank.
- `types` has one entry per column.
- When two names match case-insensitively, `encode` keeps the first column and reports the second in
  `issues`.
- A wrong shape throws `INVALID_ARGUMENT`, which says what is wrong.
- `limits.rows` caps the length.

The tables of [`pivotkit-core/import`](import.md) have this shape: `encode(table)`. Columnar data
gives the same pivot as the same rows as objects.

### `fieldItems(data, field, options?)`

The distinct values of a field with label and row count, as a filter list shows them. The field may
also be a derived field of `options.view`. The values come in the table's label order, A to Z and
blank last, also where the table shows a [calendar order](../concepts/filters.md#calendar-order).
Counts are over all rows, before filters.

Each item's `kept` says whether the field's own rules on items keep it:

- These rules count, all together: a `label` condition, a `compare` and a `relative` range. A year
  of a grouping is kept when one of its rows is in the range.
- Without such a rule, `kept` is `true`.
- The field's picks and the conditions on totals do not count.

Returns `{ field, type, items: { value, label, count, kept }[], truncated }`, or `null` for an
unknown field. Options: `view`, `locale`, `collationLocale`, `labels`, `limits` and `now`. `now` is
today for a relative range, and `collationLocale` the order of text, both as in `computePivot`.

### `suggestDateUnit(data, field)`

The date grouping a date field gets on an axis, from the span of its values:

| Span | Unit |
| --- | --- |
| up to 62 days | `"day"` |
| up to two years | `"yearMonth"` |
| up to six years | `"yearQuarter"` |
| longer | `"year"` |

It returns `null` for fewer than two days or a field that is not a date.

### `fieldDefaultsFromSchema(schema, options?)`

Reads what a JSON Schema or an OpenAPI document says about each field of a row. It returns it in the
shape of pivotkit-react's `fieldDefaults`:

| Schema | `fieldDefaults` |
| --- | --- |
| `title` | `label` |
| `description` | `description` |
| `externalDocs.url` | `href` (https only) |
| `type` `integer` or `number`, `format` `date` or `date-time` | `type` |
| `enum` | `order` |

`schema` is one of these:

- The row's schema: an object with `properties`, or an array of rows.
- An OpenAPI 3 / Swagger 2 document with `options.schema`. `options.schema` is the name of a schema
  in `components.schemas` (or `definitions`), or a local `$ref` (`"#/components/schemas/Release"`).

How it reads the schema:

- It follows only references inside the document.
- It merges `allOf` parts.
- It reads a nullable `anyOf`/`oneOf` as its one schema.
- It reads each `$ref` target once.
- It fetches and runs nothing.
- Texts are plain, without control, bidi or zero-width characters.
- Caps: label 120 and description 1,000 characters, 1,000 fields and enum entries, 32 levels of
  `$ref`, 20,000 schema objects.
- It leaves out a property with nothing to say.

Returns `{ defaults, issues }`. `defaults` is the `fieldDefaults` object. `issues`
(`{ path, message }[]`) lists what it could not read, as `normalize()` reports a view's: a reference
outside the document or not local, a cycle, a cap reached. Input that is no schema at all throws
`INVALID_ARGUMENT`. See [Field descriptions and names](../concepts/fields.md).

## Views

A view is the report as JSON. [Views and saved views](../concepts/views.md) describes its keys.

| Function | Returns | What |
| --- | --- | --- |
| `normalize(view, schema, { limits, itemHints })` | `{ view, issues }` | [Check a view](core-views.md#checking-a-view) and drop anything the schema and fixed lists cannot resolve. |
| `validate(view, schema, { limits })` | `{ valid, errors, warnings }` | [List errors and warnings](core-views.md#checking-a-view), including strict checks. |
| `migrate(view)` | `{ view, issues }` | Brings a parsed view to `VIEW_VERSION`. A view without `version` is read as version 1 ([Versions](../concepts/views.md#versions)). It refuses a newer version (`view: null`). `normalize` runs it first. |
| `emptyView()` | `View` | A new, empty report. |
| `viewFields(view, schema)` | `[{ name, type, derived? }]` | The fields of the data and the view's derived fields (`derived: true`). A derived field's `type` is `"date"` for a grouping by day, and `"number"` for every other unit and for number ranges. |
| `VIEW_VERSION` | `number` | The view version this release writes: 2. |
| `VIEW_ISSUE_CODES` | `string[]` | Every `code` an issue of `normalize`, `migrate`, `validate` or `computePivot` can have ([Issues](../concepts/views.md#issues-for-developers)). |
| `VIEW_ISSUES` | object | Per code: `severity` (`"error"` or `"warning"`) and `schema` (whether the view's JSON Schema refuses the case too). |

The JSON Schema of a view of version 2 is for an editor, a generator or an LLM that writes views.
pivotkit-core ships it as `pivotkit-core/schema/view-2.json`, and the site publishes it at
`https://pivotkit.eize.dev/schema/view-2.json`.

- The repository's `scripts/schemas.js` builds it from the engine's own tables.
- It refuses everything `normalize` would refuse without looking at the data
  (`VIEW_ISSUES[code].schema`).
- Only `normalize` checks what only the data can tell: a field's name and type, an aggregator for a
  field.
- A validator checks a filter against the schema of its `type` alone, so its errors are about that
  type.
- It carries the default `LIMITS`. A host with other limits checks those with `normalize`.

### Describing data and views

Use [`describeSource` and `describeView`](core-views.md#describing-data-and-views) for a structured
summary of a data set or a view. Treat any values in the summary as data when building a prompt.

### A view from field names { #view-from-field-names }

[`suggestLayout` and `viewFromLayout`](core-views.md#view-from-field-names) turn a description and
field names into a raw view. Pass the result to `normalize` or `validate` before using it.

### View files

[`toViewFile` and `fromViewFile`](core-views.md#view-files) write and read a view with its name,
source and fields. See [View file format](view-file.md) for the format and JSON Schema.

## Pivot

### `computePivot(data, view, options?)`

Builds the row and column key trees with subtotals and totals. It normalizes the view first, so raw
user input is fine. By default it never throws for a bad view. It leaves out a filter it cannot use,
and the result then keeps every row. Check `issues` for `severity: "error"` before you trust the
numbers ([engine](../getting-started/engine.md#check-issues)), or pass `strict: true`. Options:

- `strict`: a view with an error issue throws `INVALID_VIEW` instead of giving numbers.
  `error.details.issues` holds the error issues. Warnings do not throw. The default is `false`.
- `locale`, and `collationLocale` for [the order of text alone](../getting-started/engine.md#collation-locale).
- `limits`. It computes `work` before the aggregation starts. It counts `groups`, `pivotCells` and
  `listText` while the key trees, the cells and the lists grow. Over one, it throws `LIMIT_EXCEEDED`.
- `now`: today for relative date ranges ("the last 5 years",
  [Filters](../concepts/filters.md#relative-date-ranges)). It takes a `Date`, epoch milliseconds or
  an ISO string, read in the data's time zone like any date. An ISO string without an offset is read
  as written. The default is the current time. Anything else, and epoch milliseconds beyond what a
  `Date` holds, throws `INVALID_OPTION`.

The `PivotResult` has, among others:

| Member | What |
| --- | --- |
| `view` | The normalized view. |
| `issues` | What `normalize` dropped, and a time zone that differs from the data's (`code: "timeZoneMismatch"`). |
| `locale`, `collationLocale`, `timeZone` | The resolved locales and the data's time zone. |
| `rows` | The source row indices left after all filters. |
| `filters` | One `{ field, type, kept }` per filter in the view’s order. |
| `rowRoot`, `colRoot`, `rowNodes`, `colNodes` | The key trees and their nodes. |
| `value(row, col, i)` | The raw aggregate of value `i` at a row and column node. |
| `display(row, col, i)` | The same after "show values as". |
| `hasRows(row, col)` | Whether any source row is behind a cell (a blank cell of a combination without data has none). |
| `listOf(row, col, i)` | `values` and `separator` of a cell with a list of distinct values. `undefined` for any other aggregator. |
| `label(axis, node, labels?)` | A node's label as the table shows it. |

For each filter, `kept` counts the source rows left after applying it to the previous result. Item
filters apply in the view’s order, then value filters from the outer level in. If the field is missing
from the data, `kept` is `null`.

### `relativeDateRange(unit, count, options?)`

The dates a relative date range keeps, both included: `relativeDateRange("year", 5, { now:
"2026-11-09" })` is `{ from: "2022-01-01", to: "2026-12-31" }`.

- Whole days are ISO days.
- Where a bound is not at midnight (hours, a rolling range), it is the minute: `"2026-03-15T12:00"`.
- `"before"` has `from: null`.

`unit` is one of `CATALOG.relativeUnits`: `hour`, `day`, `week`, `month`, `quarter`, `year`. `count`
is a whole number from 1 to `CATALOG.relativeMaxCount`, 500. It is not read for `"this"`.

The options are those of a filter ([Relative date ranges](../concepts/filters.md#relative-date-ranges)):

- `direction`, `calendar` and `includeCurrent`.
- `anchor`: `"today"`, `"latest"` with `latest`, `"first"` with `first`, or a date.
- `weekStart`: 1 to 7, default 1.
- `now`: as in `computePivot`, default the current time. Beyond what a `Date` holds, it throws
  `INVALID_OPTION`.
- `timeZone`: the data's, default `"UTC"`, never the machine's.

It returns `null` for anything a filter could not have, an anchor without its date, or a range that
leaves what a `Date` holds (the years -271821 to 275760). A UI shows the range with it ("last 5 years
(2022–2026)", "last 12 months to Dec 2025").

### Drill-down

| Function | What |
| --- | --- |
| `findNode(result, axis, path)` | The node of `"rows"` or `"cols"` for a key path. `[]` is the grand total. Returns `null` when there is none. |
| `cellRows(result, { row, col })` | The source row indices behind a cell, in data order, as an `Int32Array`. `row` and `col` are nodes or key paths. Omitted or `[]` means all rows. |

## Output

### `toGrid(result, options?)`

Header and body rows with merges, totals, formatted text and raw values, toggles for collapsed groups
and conditional-formatting ratios. Options: `locale`, `labels` and `limits`. `cells` caps the grid's
size, and `toGrid` counts it before it allocates anything.

| `Grid` member | What |
| --- | --- |
| `rows` | `GridCell[][]`, header rows first. `null` is a cell covered by a merge. |
| `headerRows`, `rowHeaderColumns`, `columnCount` | The layout. |
| `merges` | `{ row, col, rowSpan, colSpan }[]`. |
| `dataColumns`, `bodyRows` | The paths and totals for each value column and body row. |
| `formats`, `valueNames`, `conditional` | Per value. A value name that comes again is numbered: "Sum of Units", "Sum of Units (2)". |
| `showAs` | Per value its "show values as" type, or `null`. |
| `locale`, `timeZone` | What the texts are formatted in. The exports use them too. |

Each entry in `dataColumns` gives `colPath`, `valueIndex` and `total`. Without values there is one column
per column line, with `valueIndex` -1 and empty cells under the labels. If there are no column fields
either, there are no columns. Each entry in `bodyRows` gives `rowPath`, `total` and `collapsed`.

A `GridCell` has these members:

- `text`: formatted.
- `value`: raw.
- `kind`: `"corner"`, `"colHeader"`, `"rowHeader"` or `"value"`.
- `total`: 0 none, 1 subtotal, 2 grand total.
- Where they apply: `rowSpan`, `colSpan`, `valueType`, `format`, `field`, `rowPath`, `colPath`,
  `valueIndex`, `toggle` (`{ axis, path, collapsed }`) and `style` (`{ scale, bar, color }` for
  colour scales and data bars).
- On value cells, `hasRows`. `false` means no source row is behind the cell, so there is nothing to
  drill into.
- `list` on a list of distinct values longer than an Excel cell holds: its `values`, `separator` and `more`,
  the label `listMore` ("… ({count} more)"). `toXlsx` shortens the list with them.

With one value, its name is a single header cell over all of its columns, as in Excel.

The view's `totals` decide the total rows and columns, with two rules of their own:

- Without values there are none. A total would have no number. With fields in Columns alone, the one
  body row has no label.
- A group with a single child has no subtotal, since it would repeat the child. The group keeps its
  toggle.

### `toSeries(result, options?)` and `toEChartsOption(result, options?)`

`toSeries` gives chart data. `toEChartsOption` gives a plain [Apache ECharts](https://echarts.apache.org/)
option for bar, stacked bar, line, area, pie, donut, heatmap, combo and treemap. Neither imports ECharts itself.
`toEChartsOption` is also exported from [`pivotkit-core/chart`](#chart-marks). Import it from there to
load it with the chart, not with the first load.

| Option | Of | What |
| --- | --- | --- |
| `chart` | `toEChartsOption` | [Override the view’s chart settings](core-chart.md#chart-options) for this drawing. |
| `colorMap` | `toEChartsOption` | `{ [name]: colour }`: a fixed colour per series or slice name, without regard to case. Hex, `rgb()`, `hsl()` or a CSS name. The view's `chart.colors` win ([fixed colours](../concepts/charts.md#fixed-colours)). |
| `theme` | `toEChartsOption` | [Colours, typography and radii](#chart-theme) for the chart. |
| `locale` | `toEChartsOption` | Used when the view names none. Default: the pivot's locale. |
| `labels`, `limits` | both | `labels`: texts, with the reference lines' names in `referenceLines` and a pie's "Other ({count})" in `otherSlices`. `limits`: `cells` caps the data points. |
| `separator` | both | Between the parts of a multi-level label, default `" / "`. |
| `maxCategories` | both | Plots the first categories in the view's order. `toSeries` reports `categoryCount`, the number before the cut. |
| `series` | `toEChartsOption` | The `toSeries` result of the same result and options, when the caller has it already. |

#### Chart theme { #chart-theme }

`ChartTheme` takes these settings.

- `colors`, `textColor`, `axisColor`, `gridColor` and `backgroundColor` (transparent by default).
- `fontFamily`, `strongWeight` (600 for titles and group labels), `titleSize` (16 px) and `textSize`
  (14 px for other text, including axes, legends and labels).
- `heatmapColors` (low and high) and `referenceColor` for lines without a series (default `textColor`).
- Inner and outer radii in `pieRadius` (default `0%`, `70%`) and `donutRadius` (default `42%`, `70%`).

#### Series and chart type

`toSeries` gives `categories`, each whole path such as "Asia / Japan". It also gives `categoryLevels`,
its label per level such as `["Asia", "Japan"]`, and `categoryPaths`, `series` and `totals`.

`chart.type` `"auto"`, the view's default, draws what `autoChartType` below says. A pie writes its
share as the locale writes a percentage. A heatmap writes its colour scale, `visualMap.formatter`, in the value's number format.

### `autoChartType(view, data)`

What the chart type `"auto"` stands for, for a normalized view and its data. It is `"line"` when a
field on Rows is a date or a grouping of one along the time line, else `"bar"`. A repeating grouping
such as weekday counts as categories. A date on Columns alone gives `"bar"`. A UI that wants lines
there swaps rows and columns for the chart. pivotkit-react and pivotkit-report do so through
`chartPlan`.

### `referenceLineRules(view, chart, data)`

Which reference lines (`chart.referenceLines`) a chart can draw, by the view alone. `chart` is what
is drawn, `chartPlan`'s `chart`, never `"auto"`. It gives `{ average, trend, target, extremes }`,
each `true` or `false`. High and low points (`extremes`) are drawn wherever an average is:

- Pie, donut and heatmap: none.
- Bars, lines and areas side by side: all three. A trend only along a time line: every field on
  Rows a date or a grouping of one along the time line, none sorted by a value or by hand.
- Stacked: all three when every value adds up, else none. A stack to 100 % (`chart.stackPercent`)
  draws none.

`referenceLineChecks` in [`pivotkit-core/chart`](#chart-marks) adds what depends on the numbers.
[Charts](../concepts/charts.md#reference-lines) has the table.

### `chartPlan(view, data)`, `swapAxes(view)` and `chartThemeFrom(style)`

What a chart draws, the same on the screen, in an SVG and in a printed report.

`chartPlan` gives `{ auto, swap, chart: { type, stacked, horizontal } }`:

- A type the view chose stays as it is. `"auto"` takes `autoChartType`'s.
- One exception: for `"auto"` with a date on Columns only, lines with `swap: true`. Draw from the
  pivot of `swapAxes(view)`, so the dates run along the axis.

`swapAxes` returns a copy of a normalized view with Rows and Columns swapped. Their collapsed groups
move with them. A "show values as" that names an axis turns to the other one, so every number stays
what it was.

`chartThemeFrom` reads from any object with `getPropertyValue`, such as a report's computed style or a
map of tokens. It reads the chart's theme:

- `colors` from `--pk-chart-1` to `--pk-chart-8`.
- The text, axis and grid colours, the heatmap's ends and the font. The axis takes `--pk-chart-axis`,
  else `--pk-border`. The grid takes `--pk-grid`, else `--pk-border`.
- `strongWeight` from `--pk-weight-strong` when it is a number from 1 to 1000.
- `titleSize` from `--pk-chart-title-size` and `textSize` from `--pk-chart-text-size` when they are
  in px.
- `referenceColor` from `--pk-chart-reference`.

It also reads a workbook's colours, as CSS writes them. Make them `#rrggbb` for `toXlsx`.

- `colorScale` from `--pk-scale-low`, `--pk-scale-mid` when set, and `--pk-scale-high`.
- `dataBar` from `--pk-chart-1`.

A token that is missing or not readable keeps `DEFAULT_THEME`'s value. `CHART_COLORS` is 8.

### The chart's marks: `pivotkit-core/chart` { #chart-marks }

Use [Chart marks and labels](core-chart.md) to draw reference lines, mark high and low points,
place labels and decorate an ECharts option.

### Links: `pivotkit-core/link`

[`encodeViewLink`, `decodeViewLink` and `readViewLink`](core-views.md#links) share a view in a URL.
The separate entry point keeps fflate out of pages that never share a view.

### Templates: `pivotkit-core/templates` { #templates }

[`parseTemplates` and `templatesFromSchema`](core-views.md#templates) read named views from a list,
an OpenAPI document or a JSON Schema. See [Templates and shared views](../concepts/templates.md).
### Loading files: `pivotkit-core/import`

A separate entry point whose readers load on demand. It holds:

- `readFile(file, { plugins })`: reads CSV, TSV, text and JSON, and other formats with reader
  plugins, into a table that is `encode`'s columnar input.
- `retype`: changes column types without reading the file again.
- The plugin contract (`validatePlugin`, `readerFor`, `loadReader`) and the helpers a plugin builds
  its table with.
- `sourceIdOf(name, columns)`: the id by which a loaded file's views name it
  ([how a loaded file is named](import.md#how-a-loaded-file-is-named)).

See [Loading files](import.md), [Plugins](plugins.md) and [Write a plugin](write-a-plugin.md).

### Export: `pivotkit-core/export`

Import these functions from `pivotkit-core/export`. The [limits](../concepts/limits.md#limits) apply to
all formats. See [Values](../concepts/values.md#export) for Excel formats and [Security](../security.md#exports)
for the spreadsheet formula guard.

#### `toXlsx(grid, options?)`

Returns a workbook as a `Uint8Array`. It keeps typed cells, number formats, full precision, merged
headers (labels at the top), bold totals, frozen panes, native colour scales and data bars.
The same grid and options give the same bytes. Each ZIP entry has the earliest possible date, 1980-01-01.

- `sheetName` defaults to `"Pivot"`. Excel allows 31 characters. The writer replaces `\ / ? * [ ] :` and
  controls with spaces, drops apostrophes at either end and uses `"History 1"` for the reserved `"History"`.
- `theme` supplies `colorScale` (two or three colours, low to high) and `dataBar` in `#rgb` or `#rrggbb`
  where the view gives no colours. It defaults to `DEFAULT_THEME`. React passes the report's colours.
- `dataAsOf` writes the date of the data to the custom property `DataAsOf`. Omit it to leave the property
  out. An invalid date throws `INVALID_ARGUMENT`. Use `limits` to set the size limits.
- `onCut({ cells, first, max })` is called once when cells hold more text than Excel's `max`, 32,767 characters:
  how many it [cut](../concepts/limits.md#limits) and the address of the first (`B2`).

#### `isDataAsOf(value)`

Returns a boolean. Both `toXlsx` and the HTML report take a real UTC time to the second,
such as `"2026-11-15T08:00:00Z"`. Dates such as 30 February and hours above 23 fail the check.

#### `toCsv(grid, options?)`

Returns CSV text. The grid locale sets the decimal mark and the default `separator` (semicolon for
a decimal comma, otherwise comma). The writer uses Latin digits and their decimal mark (`.` for `ar-EG`).

- `repeatLabels` defaults to `true` so each line has its row labels. Set it to `false` to write a spanning label once.
- `flatHeader: true` writes one header row. Row field names come first, then each column's labels joined
  by ` / `. With one value the writer omits its name. Otherwise each column field has its own header row by default.
- Numbers keep 15 significant digits. `numbers: "shown"` rounds to the format's decimals, for example
  `9.6` for `9.59999999999999`. Formats without plain decimals (compact, bytes, durations) then keep 12
  significant digits. Percentages and "show values as" always use the displayed precision, including `%` for a percentage.
- Dates use ISO text. A year outside 0 to 9999 takes a sign and six digits and is guarded like text, as in `'-000001-01-11`.

By default the writer drops bidi controls and prefixes formula text with `'`, even inside a value where
another reader could start a cell. It also guards an initial `sep=` and quotes a first cell starting with
`ID` unless the file has a byte order mark. In a single column it quotes text containing a comma, semicolon,
vertical bar or tab even with the guard off.

Use `formulaGuard: false` only for programs that need the original text. A spreadsheet could run it.
A non-boolean flag throws `INVALID_ARGUMENT`. So does an empty or non-text `separator`, or one containing
a quote, line break, `=`, `+`, `-`, `@` or `−`, including full-width forms. The options also take `limits`.

#### `toCsvBytes(grid, options?)`

Returns the same CSV as UTF-8 bytes (`Uint8Array`) with a byte order mark for Excel. `bom: false` omits it.

#### `toTsv(gridOrRows, options?)`

Returns clipboard text with tabs and CRLF line ends. Pass a grid to copy the display texts, headers,
totals and repeated row labels, or pass rows of texts with the headers first. A spreadsheet in the same
locale can read the numbers and dates. The writer quotes cells containing tabs, line breaks or quotes.
It removes bidi controls and guards a formula only at the start of a cell. The only option is `limits`.

#### `toJson(grid, options?)`

Returns JSON text with three keys. Options include `limits` and `space` (indentation, default 2, 0 for one line).

- `rowHeaders` names the row label columns.
- `columns` gives each value column's header texts (`labels`), value name (`value`) and `total`
  (0 for neither, 1 for subtotal, 2 for grand total).
- `rows` gives `labels`, `total`, `collapsed` and `values`. Labels repeat down the rows they span.
  A subtotal or collapsed group has `""` beside its label. A collapsed group's values are its totals.

Values follow column order. Numbers keep 15 significant digits, shares are fractions (0.25 for 25%),
dates use local wall time in ISO format, text stays text and blanks are `null`. `numbers: "shown"` rounds
to the format's decimals, using the percentage's precision for shares.

#### `rowsToCsv(data, indices, options?)`

Returns drill-down rows as CSV text. Pass encoded data and the positions from `cellRows`.
`columns` selects and orders fields, defaulting to all. The header uses `labels.fields`.
Field names in `formats` match without regard to case. Ordinary numbers keep up to 15 significant digits.
Dates include the time where the column has times. Booleans use `labels.true` and `labels.false`.
The `text` format keeps identifiers intact. The same rules as `toCsv` apply to `locale`, `separator`,
numeric precision, ISO dates and `formulaGuard`. Rows times columns count towards `limits.cells`.

#### `rowsToCsvBytes(data, indices, options?)`

Returns the drill-down CSV as a UTF-8 `Uint8Array`. Set `bom: false` to omit the byte order mark.

#### `rowsToXlsx(data, indices, options?)`

Returns a workbook (`Uint8Array`) with a bold, frozen header, typed numbers and dates in the panel's
formats and inline strings. Use `columns`, `locale`, `formats`, `labels` and `limits` as for `rowsToCsv`,
and `sheetName` and `onCut` as for `toXlsx`. Without a format, a number displays up to six decimal places.

#### `dataToCsv(data, options?)`

Returns the source as CSV text with the original field names. It omits derived fields. `columns` sets
the selection and order, defaulting to all. Unknown names drop out and repeated names appear once.
Rows times columns count towards `limits.cells`.

The separator is a comma and the decimal mark a point. `spreadsheetLocale` uses that locale's pair
(semicolon and comma for `de-DE`) and replaces the `T` between day and time with a space.
Numbers keep all JavaScript digits (`1e-7`, `0.30000000000000004`). Dates use ISO wall time without an
offset, down to milliseconds when present. A column without clock times gives days only.
Booleans are `true` and `false`. A blank is empty, quoted as `""` if alone on its line.

To read the CSV back with [`readFile`](import.md#types), allow for these differences.

- A row without values drops out. A column of text resembling numbers, booleans or dates can change
  type. Leading zeros such as `007` keep it text. The CLI can use the type in a view file.
- The guard in `toCsv` applies here too. A leading `'` it adds stays in the data. Use `formulaGuard: false`
  for a program that needs the original text, including bidi controls.

#### `dataToCsvBytes(data, options?)`

Returns the source CSV as a UTF-8 `Uint8Array` with a byte order mark unless `bom: false`.

#### `dataToCsvParts(data, options?)`

Returns those bytes in a `Uint8Array[]` of 10,000-line pieces for `new Blob(parts)`. This uses about
twice the file size in memory. Building the whole text first would take about five times its size.

#### `dataToJson(data, options?)`

Returns JSON text with one object per line in an array. Names, `columns`, `limits` and dates follow `dataToCsv`.
Numbers, booleans and text keep their types. There is no formula guard. Blanks are `null` (`encode`
treats empty text as blank). Reading it back preserves text such as `"123"`.

#### `scaleColor(colors, t)`

Returns the colour string at `t` (0 to 1) on a scale of two or three hex colours, as in a cell's `style.color`.

#### `exportCounter({ limits })`

Returns a function that counts and returns each string passed to it. Once their total exceeds
`limits.exportText`, it throws `LIMIT_EXCEEDED` like the built-in writers.

## Helpers

| Name | What |
| --- | --- |
| `createHistory(startView, { limit })` | [Undo, redo and reset a view](#history). |
| `formatter(format, { locale })` | A named [format](../concepts/values.md#formats) as a function from a value to text. |
| `MAX_DATE_MS`, `isDateMs(ms)` | [Check a date](#dates-and-lists) before formatting it. |
| `numberItemText(value, locale)`, `listSeparator(view, data, fields, locale)` | [Show numbers and lists](#dates-and-lists) in the report’s locale. |
| `isFormat(format)` | Whether a name is a known format. |
| `CATALOG` | [Names for menus](core-views.md#catalog), including the filters for each field type. |
| `aggregatorsFor(type)` | The aggregators that fit a field type. |
| `AGGREGATOR_ALIASES` | Other tools' names of aggregators and the ones they mean: `avg` and `mean` are `average`, `cnt` is `count`, `total` is `sum`, `distinct` is `countUnique`, `stddev` is `stdev`. For "did you mean" only: a view never accepts them. |
| `foldText(text, match?)`, `MATCH_DEFAULTS` | [Compare text](#matching-text) as a filter does. |
| `textKey(value)` | [Use long text as a key](#matching-text) in a `Map` or `Set`. |
| `COLOR_SCALES` | The colour scales pivotkit-react's value menu offers, low to high, as a view's `conditional.colors`: `blueOrange`, `blueRed` and `redGreen`, each three `#rrggbb` colours. The theme's scale has none. |
| `closest(name, candidates)` | [Find a similar name](#matching-text), or return `null`. |
| `DEFAULT_LABELS` | The texts the engine writes (blank, totals, value names, aggregator names, "show as" names), to override per call with `labels`. |
| `REPORT_LABELS`, `reportLabels(locale)` | [Choose the report’s texts](#report-text) by locale. `ENGLISH_REPORT_LABELS` has the English ones alone, for a smaller bundle. |
| `DESCRIBE_LABELS`, `describeLabels(locale, own)` | [Localise view descriptions](core-views.md#describe-labels) and the HTML summary. |
| `ROW_COUNT_TEXTS` | The row count in words, English and German, with one form per plural category: `rowsCount` ("8 rows") and `rowsFiltered` ("6 of 8 rows") for when filters leave rows out. pivotkit-react's line under the result and pivotkit-report's HTML report both use them. |
| `pluralForm(forms, count, lang)`, `PLURAL_CATEGORIES` | [Choose a count’s plural form](#report-text). |
| `numberRepeats(names)` | The names with each one that comes again numbered, case-insensitively: `["Sum of A", "sum of a"]` gives `["Sum of A", "sum of a (2)"]`. The grid, the chart's series and pivotkit-react's chips name a value that is in the view twice this way. |
| `fieldLabel(field, labels)` | A field's display name from `labels.fields` (matched case-insensitively), else the name. With `labels.fields` the grid's corner headers, the value names, the exports and the chart show display names. The view keeps the field names. |
| `withFieldLabels(labels, fieldLabels)` | `labels` with a view's own names for fields (`view.fieldLabels`) over `labels.fields`. A host's entry for the same field, in any case, gives way. `toGrid()` and `toSeries()` apply the view's names themselves. |
| `DEFAULT_THEME` | [Chart and conditional format defaults](core-chart.md#default-theme). |
| `LIMITS` | The [limits](../concepts/limits.md#limits). |
| `ISSUE_CAP` | `{ perCode: 100, total: 1000 }`: the most issues of one code, and in all, that `normalize` and `validate` list for one view. The warning `tooManyIssues` counts the rest ([Views from outside](../concepts/limits.md#views-from-outside)). |
| `OUTSIDE_LIMITS`, `outsideLimits(limits)` | [Limit a view from outside](core-views.md#checking-a-view) before passing it to `normalize`. |
| `PivotkitError` | [Read the error code and details](#error-details). |

### History

`createHistory` gives `current`, `canUndo`, `canRedo`, `push(view)`, `undo()`, `redo()` and `reset()`.
`push` returns whether the view added a step. An unchanged view adds none. `reset` returns to the start
view in one undoable step. `limit` keeps 100 steps by default. `Infinity` keeps all of them. A non-number
throws `PivotkitError` with code `INVALID_OPTION`.

### Dates and lists

`MAX_DATE_MS` is the furthest a `Date` can go either side of the epoch, 8.64e15 milliseconds (years
−271821 to 275760). Use `isDateMs` when supplying your own `now`. It checks for a number in that range.
Outside it, `new Date(ms)` is invalid and formatting the date throws.

`numberItemText` shows a number item or its stored rule text (`"1.5"`) as the report does (`1,5` in
German). `listSeparator` returns `; ` if a field in the list holds numbers or number ranges and the
locale uses a decimal comma. Otherwise it returns `, `.

### Matching text

`foldText` takes the same `match` as a text filter. The field’s item search uses it too.
`MATCH_DEFAULTS` sets `case` to `"insensitive"` (use `toLowerCase()` regardless of locale) and
`whitespace` to `"collapse"` (replace runs of whitespace, including U+00A0, with one space and trim
the ends). Use `"sensitive"` and `"exact"` respectively to keep case and whitespace.

For text longer than 16,383 characters, `textKey` gives a longer key to avoid slow comparisons in
some engines. Every other value is its own key. Use the key for both insertion and lookup. Never
store it across page loads.

`closest` compares folded names. Its edit distance threshold is a third of the name’s length, bounded
between 1 and 3. Swapping neighbours counts as one edit. `HINT_LIMITS` caps the work at a few thousand
steps per name (`{ candidates: 1000, length: 64, distance: 3 }`). Views, pivotkit-report’s template
check and pivotkit-cli’s options all use these hints.

### Report text

`REPORT_LABELS` holds the words used by pivotkit-react and pivotkit-report. English includes yes and no
and longer aggregator names such as “Distinct count”. German includes “Gesamtergebnis” and “Summe von
Units”. `reportLabels` gives German for `de` locales such as `"de-AT"` and English otherwise.

`pluralForm` uses `Intl.PluralRules` for the language and count. It returns `forms[category]`, falling
back to `forms.other`. `PLURAL_CATEGORIES` lists the possible categories for both reports.

### Error details

A `PivotkitError` has a `code`. Alongside `INVALID_ARGUMENT` and `INVALID_OPTION`, these codes identify
what failed.

- `INVALID_VIEW` comes from `computePivot` with `strict`. See `details.issues`.
- `LIMIT_EXCEEDED` gives `{ limit, value, max }` in `details`. A file’s limit adds `file` and `what`
  (what was counted).
- `INVALID_FILE` gives `{ reason, file }` for a file that [cannot be read](import.md#errors).
- `INVALID_TEMPLATE` means pivotkit-report refused a [print template](print-template.md).

## Types

`View`, `ValueSpec`, `ValueRef`, `FilterSpec`, `DerivedSpec`, `SortSpec`, `Issue`, `IssueParams`, `Encoded`, `Column`,
`ColumnType`, `ColumnarData`, `EncodeIssue` (an issue of `encode`, while `Issue` is a view's),
`SchemaField`, `PivotResult`, `PivotNode`, `Grid`, `GridCell`, `FieldItem`, `ChartTheme`,
`Formatter`, `Limits`, `Labels`, `SchemaFieldDefaults`, `PivotkitErrorCode`, `ViewFileMeta`, `ViewFileRead`,
`ViewFileCompatibility`, `ViewFileSource`, `LayoutView` and `TextMatch`, from `pivotkit-core`.

## Performance

A benchmark of the engine with 100,000 rows: the median of 5 runs, Node 26 on one Mac with Apple
silicon. The numbers are approximate, and other machines differ. `npm run bench -w pivotkit-core`
measures your own:

| Step | ms |
| --- | ---: |
| `encode` | 138 |
| `computePivot`, 2 rows x 1 column, sum + average | 14 |
| `computePivot`, median + countUnique + stdev | 20 |
| `computePivot`, year-month columns, % of row | 6 |
| `computePivot`, 3 row levels, top 10 products | 18 |
| `toGrid`, 9,268 cells | 3 |
| `toXlsx`, 75 KB | 10 |
| `toCsv` | 2 |

These are the engine alone in Node. [Measured in the browser](../concepts/limits.md#measured-in-the-browser)
(`npm run bench:browser`) has the report in Chromium, Firefox and WebKit from 100,000 to 1,000,000
rows, with React's render and the steps of a person.
