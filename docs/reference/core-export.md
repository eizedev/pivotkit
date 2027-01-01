---
title: Exporting data with pivotkit-core
description: Choose a writer for a pivot grid, drill-down rows or source data. XLSX, CSV, clipboard text and JSON options in pivotkit-core/export.
---

# Exporting data with pivotkit-core

Import these functions from `pivotkit-core/export`. The [limits](../concepts/limits.md#limits) apply to
all formats. See [Values](../concepts/values.md#export) for Excel formats and [Security](../file-security.md#exports)
for the spreadsheet formula guard.

## Pivot grid

### `toXlsx(grid, options?)`

Pass a [grid](core.md#togridresult-options) to get a workbook (`Uint8Array`). It keeps typed cells,
number formats, full precision, merged headers (labels at the top), bold totals, frozen panes,
native colour scales and data bars. The same grid and options give the same bytes. Each ZIP entry
has the earliest possible date, 1980-01-01.

| Option | What it does |
| --- | --- |
| `sheetName` | Defaults to `"Pivot"`. Excel allows 31 characters. The writer replaces `\ / ? * [ ] :` and controls with spaces, drops apostrophes at either end and uses `"History 1"` for the reserved `"History"`. |
| `theme` | Supplies `colorScale` (two or three colours, low to high) and `dataBar` in `#rgb` or `#rrggbb` where the view gives no colours. A scale's colours are written as 48% over white. Defaults to `DEFAULT_THEME`. React passes the report's colours. A colour the workbook needs in another form throws `INVALID_ARGUMENT`. |
| `dataAsOf` | Writes the date of the data to the custom property `DataAsOf`. Omit it to leave the property out. An invalid date throws `INVALID_ARGUMENT`. |
| `onCut` | Called once with `{ cells, first, max }` if cells exceed Excel's limit of 32,767 characters (`max`). It gives the number of cells [cut](../concepts/limits.md#limits) and the address of the first, such as `B2`. |
| `limits` | Sets the [size limits](../concepts/limits.md#limits). |

### `toCsv(grid, options?)`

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

`toCsvBytes(grid, options?)`{ #tocsvbytesgrid-options } returns the same CSV as UTF-8 bytes (`Uint8Array`) with a byte order mark for Excel. Set `bom: false` to omit the mark.

### `toTsv(gridOrRows, options?)`

Returns clipboard text with tabs and CRLF line ends. Pass a grid to copy the display texts, headers,
totals and repeated row labels, or pass rows of texts with the headers first. A spreadsheet in the same
locale can read the numbers and dates. The writer quotes cells containing tabs, line breaks or quotes.
It removes bidi controls and guards a formula only at the start of a cell. The only option is `limits`.

### `toJson(grid, options?)`

Returns JSON text with three keys. Options include `limits` and `space` (indentation, default 2, 0 for one line).

- `rowHeaders` names the row label columns.
- `columns` gives each value column's header texts (`labels`), value name (`value`) and `total`
  (0 for neither, 1 for subtotal, 2 for grand total).
- `rows` gives `labels`, `total`, `collapsed` and `values`. Labels repeat down the rows they span.
  A subtotal or collapsed group has `""` beside its label. A collapsed group's values are its totals.

Values follow column order. Numbers keep 15 significant digits, shares are fractions (0.25 for 25%),
dates use local wall time in ISO format, text stays text and blanks are `null`. `numbers: "shown"` rounds
to the format's decimals, using the percentage's precision for shares.

## Drill-down rows

### `rowsToCsv(data, indices, options?)`

Returns drill-down rows as CSV text. Pass encoded data and the positions from [`cellRows`](core.md#drill-down).
`columns` selects and orders fields, defaulting to all. The header uses `labels.fields`.
Field names in `formats` match without regard to case. Ordinary numbers keep up to 15 significant digits.
Dates include the time where the column has times. Booleans use `labels.true` and `labels.false`.
The `text` format keeps identifiers intact. The same rules as `toCsv` apply to `locale`, `separator`,
numeric precision, ISO dates and `formulaGuard`. Rows times columns count towards `limits.cells`.

`rowsToCsvBytes(data, indices, options?)`{ #rowstocsvbytesdata-indices-options } returns a UTF-8 `Uint8Array` with the same [byte order mark option](#tocsvbytesgrid-options).

### `rowsToXlsx(data, indices, options?)`

Returns a workbook (`Uint8Array`) with a bold, frozen header, typed numbers and dates in the panel's
formats and inline strings. Use `columns`, `locale`, `formats`, `labels` and `limits` as for `rowsToCsv`,
and `sheetName` and `onCut` as for `toXlsx`. Without a format, a number displays up to six decimal places.

## Source data

### `dataToCsv(data, options?)`

Returns the [encoded source](core.md#encoderows-options) as CSV text with the original field names. It omits derived fields. `columns` sets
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

`dataToCsvBytes(data, options?)`{ #datatocsvbytesdata-options } returns a UTF-8 `Uint8Array` with the same [byte order mark option](#tocsvbytesgrid-options).
`dataToCsvParts(data, options?)`{ #datatocsvpartsdata-options } returns those bytes in a `Uint8Array[]` of 10,000-line pieces for `new Blob(parts)`. This uses about
twice the file size in memory. Building the whole text first would take about five times its size.

### `dataToJson(data, options?)`

Returns JSON text with one object per line in an array. Names, `columns`, `limits` and dates follow `dataToCsv`.
Numbers, booleans and text keep their types. There is no formula guard. Blanks are `null` (`encode`
treats empty text as blank). Reading it back preserves text such as `"123"`.

## Export helpers

- `isDataAsOf(value)`{ #isdataasofvalue } checks a UTC time to the second for `toXlsx` or the HTML report.
  It returns `true` for `"2026-11-15T08:00:00Z"` and `false` for 30 February or an hour above 23.
- `scaleColor(colors, t)`{ #scalecolorcolors-t } returns the colour string at `t` (0 to 1) on a scale of two
  or three hex colours, as in a cell's `style.color`.
- `SCALE_MIX`{ #scale-mix } is the share of that colour in a cell, in percent: `light` 48 and `dark` 30. The rest is
  the surface. A workbook has the light share over white.
- `exportCounter({ limits })`{ #exportcounter-limits } returns a function that counts and returns each string passed to it.
  Once their total exceeds `limits.exportText`, it throws `LIMIT_EXCEEDED` like the built-in writers.
