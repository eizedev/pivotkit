# Changelog

All notable changes to `pivotkit-core` are documented in this file. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this package adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.20.0] - 2027-01-02

### Changed

- `chartThemeFrom`: a chart's axis line is `#c4c4c4`, in the dark theme `#535353`, where `--pk-border` has its
  default and `--pk-chart-axis` is not set. A border colour of your own still draws the axis too
  ([#1911](https://github.com/eizedev/pivotkit/issues/1911)).

## [0.19.0] - 2026-12-31

### Added

- `conditional.midpoint` of a colour scale with three colours: the value that gets the middle one. Without
  it, that is halfway between the smallest and the largest value. A midpoint that is no number, or without
  three colours, is the issue `scaleMidpoint`: an error for the command line, REST and MCP, while the
  report on a page ignores it ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).
- `builtInScale(colors)` names the built-in scale of a view's colours, with its light and dark ones.
  `SCALE_MIX` in `pivotkit-core/export` is the share of a scale's colour in a cell ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).

### Changed

- `DEFAULT_THEME` has new blues: the colour scale runs from `#e6eff8` to `#1771be`, the data bars are
  `#1771be`. `CHART_COLORS` is 12, so `chartThemeFrom` also reads `--pk-chart-9` to `--pk-chart-12` ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).
- `chartThemeFrom` reads `dataBar` from `--pk-heat-high`, the colour of an amount, instead of
  `--pk-chart-1` ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).
- Treemap: a tile keeps its colour, and its text is light or dark, whichever reads on it. Before, the
  text was white and a light tile was drawn darker. A host that sets `--pk-chart-tile-text` or
  `--pk-chart-tile-contrast` keeps the former look; neither has a default any more ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).
- `COLOR_SCALES` has new colours. A grid cell of a built-in scale has the light tone in `style.color` and
  the dark one in `style.dark`. A view that stores the former colours gets the new tones ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).
- Excel: a colour scale, also one of your own, has the light tones of the report on white, so black
  numbers read on them. Before, it had the full colours ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).
- `toXlsx` throws `INVALID_ARGUMENT` when a conditional format needs a colour of `theme` that is not
  `#rgb` or `#rrggbb`, or a `theme.colorScale` without two or three colours. Before, it wrote a wrong colour.

### Fixed

- Treemap: a line break in a name is a space on its tile. It took the value's place
  before ([#1910](https://github.com/eizedev/pivotkit/pull/1910), thanks @9jaDevo).
- Excel: the middle colour of a scale of three stands halfway between the smallest and the largest value,
  as in the report. It stood at the median before ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).

## [0.18.1] - 2026-12-30

### Added

- `toEChartsOption` gives pie and donut slices a `rowIndex` into `toSeries(result).categoryPaths`
  ([#1850](https://github.com/eizedev/pivotkit/issues/1850)).
- `fieldItems` returns `blanks`, the number of rows without a value, also when its list is cut before
  that item ([#1840](https://github.com/eizedev/pivotkit/issues/1840)).

### Security

- This release fixes a vulnerability. Update every pivotkit package you use. Details:
  [security advisory](https://github.com/eizedev/pivotkit/security/advisories/GHSA-hw4h-5vvh-pppc).

## [0.18.0] - 2026-12-29

### Added

- `readFile` takes `decimal` to pick the decimal mark of number columns by name or position, as `retype` does.
  A reader plugin has to pass it to `createTable`, or the choice has no effect for its format
  ([#953](https://github.com/eizedev/pivotkit/issues/953),
  [#1708](https://github.com/eizedev/pivotkit/pull/1708), thanks @KirDE).
- `decorateOption` can take a text model in `metrics` to fit labels on reference lines and high and
  low points ([#955](https://github.com/eizedev/pivotkit/issues/955),
  [#1748](https://github.com/eizedev/pivotkit/pull/1748), thanks @KirDE).
- `decorateOption` can place the labels of high and low points from the drawn bars with `barModel`
  ([#954](https://github.com/eizedev/pivotkit/issues/954),
  [#1735](https://github.com/eizedev/pivotkit/pull/1735), thanks @KirDE).

### Changed

- `encode` uses less temporary storage when it checks an array of rows for column names that
  differ only in case ([#187](https://github.com/eizedev/pivotkit/issues/187),
  [#1820](https://github.com/eizedev/pivotkit/pull/1820), thanks @KirDE).

### Fixed

- Negative `bytes` keep their minus sign in locales that use digits other than 0–9, except when
  the amount rounds to zero ([#1757](https://github.com/eizedev/pivotkit/issues/1757),
  [#1761](https://github.com/eizedev/pivotkit/pull/1761), thanks @KirDE).
- Treemap tiles measure text in the chart's font on screen and in SVG reports. Narrow tiles keep a
  shorter name or the full value where it fits
  ([#955](https://github.com/eizedev/pivotkit/issues/955),
  [#1739](https://github.com/eizedev/pivotkit/pull/1739), thanks @KirDE).
- A rolling month, quarter or year keeps the right rows even when its cutoff falls in the first
  or last month a JavaScript `Date` can represent ([#1795](https://github.com/eizedev/pivotkit/issues/1795),
  [#1799](https://github.com/eizedev/pivotkit/pull/1799), thanks @KirDE).
- A chart stacked to 100% starts its value axis at zero again when you hide the last series with
  a negative value ([#1816](https://github.com/eizedev/pivotkit/issues/1816),
  [#1818](https://github.com/eizedev/pivotkit/pull/1818), thanks @KirDE).
- XLSX exports keep the scale of compact numbers and the numeric months and padding of dates
  with non-Latin digits ([#1826](https://github.com/eizedev/pivotkit/issues/1826),
  [#1829](https://github.com/eizedev/pivotkit/pull/1829), thanks @KirDE).
- Imported values and notes, descriptions and issue paths keep whole characters at the text limit.
  View file messages quote long format versions and field types briefly
  ([#904](https://github.com/eizedev/pivotkit/issues/904),
  [#1726](https://github.com/eizedev/pivotkit/pull/1726), thanks @KirDE).
- Cutting a long value between the two halves of an emoji no longer triggers a warning about removed
  control characters ([#1721](https://github.com/eizedev/pivotkit/issues/1721),
  [#1726](https://github.com/eizedev/pivotkit/pull/1726), thanks @KirDE).
- Reports can count values rounded to zero with the export's own rounding rules without
  serializing the grid again ([#1691](https://github.com/eizedev/pivotkit/issues/1691),
  [#1702](https://github.com/eizedev/pivotkit/pull/1702), thanks @KirDE).
- Guarded CSV, TSV and XLSX leave out the direction characters U+206A to U+206F, as imports do.
  JSON and CSV with `formulaGuard: false` keep them
  ([#1600](https://github.com/eizedev/pivotkit/pull/1600), thanks @KirDE).
- Cancel works between columns while the CSV and JSON readers find the types and convert the values.
  A plugin's `createTable().finish()` stays synchronous
  ([#1561](https://github.com/eizedev/pivotkit/issues/1561),
  [#1593](https://github.com/eizedev/pivotkit/pull/1593), thanks @KirDE).
- `toGrid` no longer stops with `RangeError: Maximum call stack size exceeded` for a table with more than
  about 120,000 merged cells ([#1680](https://github.com/eizedev/pivotkit/issues/1680),
  [#1681](https://github.com/eizedev/pivotkit/pull/1681), thanks @9jaDevo).

## [0.17.0] - 2026-12-28

### Added

- The note code `FORMULAS_ALL_ZERO`: how many formulas a workbook's sheet has when all are saved as 0 and the
  values may be missing ([#1562](https://github.com/eizedev/pivotkit/issues/1562)).
- `listOf(row, col, i)` of a pivot result: the values behind a cell with a list of distinct values
  ([#1563](https://github.com/eizedev/pivotkit/issues/1563)).
- `ENGLISH_REPORT_LABELS`: the English texts of `REPORT_LABELS` alone, for a bundle without the German ones.

### Changed

- `toXlsx` and `rowsToXlsx` no longer cut a text silently at the 32,767 characters of an Excel cell. A list
  of distinct values ends with its last whole value and "… (2,270 more)", any other text with "…". The new
  option `onCut` gets the number of cells and the address of the first. The label `listMore` holds the words
  ([#1563](https://github.com/eizedev/pivotkit/issues/1563)).
- Tables with very long texts compute faster, also without a custom sort order. `toGrid` worked through
  such a text again for every group that has groups inside, and `computePivot` did so for every group
  with a custom order. A workbook with 15,600 rows that repeat one text of 32,767 characters took about
  7 s per table with eight row fields, and now takes less than 0.1 s.

### Fixed

- For a value, `computePivot` ranks a field's distinct values only with `first`, `last` or
  `listUnique`. A count or sum over a field with many distinct values skips that work
  ([#904](https://github.com/eizedev/pivotkit/issues/904),
  [#1616](https://github.com/eizedev/pivotkit/pull/1616), thanks @KirDE).
- A pivot stops grouping as soon as the root and distinct leaves would exceed `limits.groups`.
  The reported count is the first one over the limit
  ([#904](https://github.com/eizedev/pivotkit/issues/904),
  [#1622](https://github.com/eizedev/pivotkit/pull/1622), thanks @KirDE).
- A long view name, schema label or field name in an issue message keeps whole characters
  at the length limit ([#904](https://github.com/eizedev/pivotkit/issues/904),
  [#1620](https://github.com/eizedev/pivotkit/pull/1620), thanks @KirDE).
- View issues shorten long input values in messages as well as in parameters. A very long
  field name or format could fill the message
  ([#904](https://github.com/eizedev/pivotkit/issues/904),
  [#1624](https://github.com/eizedev/pivotkit/pull/1624), thanks @KirDE).
- Reading a view file reports a changed type of a column with a line break in its name. A column
  whose name only looks the same no longer causes a false report
  ([#1638](https://github.com/eizedev/pivotkit/issues/1638)).
  Invisible characters between control characters no longer leave an extra space in a displayed
  name ([#1069](https://github.com/eizedev/pivotkit/issues/1069),
  [#1642](https://github.com/eizedev/pivotkit/pull/1642), thanks @KirDE).

### Security

- This release fixes a vulnerability. Update every pivotkit package you use. Details:
  [security advisory](https://github.com/eizedev/pivotkit/security/advisories/GHSA-w7qv-76v5-wjqp).

## [0.16.1] - 2026-12-27

### Security

- This release fixes a vulnerability. Update every pivotkit package you use. Details:
  [security advisory](https://github.com/eizedev/pivotkit/security/advisories/GHSA-r64w-5r7h-rfjv).

## [0.16.0] - 2026-12-23

### Added

- The note code `CELLS_LEFT_OUT`: cells of a workbook that lack content written for some versions of
  Excel only. `ERROR_CELLS` also counts numbers in a date format that are no date.
- The note code `FORMULAS_WITHOUT_VALUE`: how many formulas of a workbook have no saved result and are
  empty.
- `LIMITS.repeatedText` (512,000,000): the characters that cells of a workbook add to a table by naming
  one text again. A host can change it like every limit.
- `textKey(value)`: the key that finds a long text in a `Map` or `Set` as fast as a short one.
- `createTable().text(value)` is for a reader whose cells name texts, as a workbook's do: the text is
  cleaned once for all of them.
- `computePivot` and `fieldItems` take `collationLocale`: the locale that orders text, beside
  `locale` for the numbers, dates and month names. Without it `locale` does both, as before. A text
  filter with `on: "label"` reads the label the table shows, in `locale`. A view's own
  `formatting.locale` wins over both. The pivot result names the one used as `collationLocale`
  ([#1480](https://github.com/eizedev/pivotkit/issues/1480)).
- `viewFileSchemaAt(folder)` in `pivotkit-core/internal` gives the address of the view file's schema in
  another folder. pivotkit-server and pivotkit-cli use it
  ([#1476](https://github.com/eizedev/pivotkit/issues/1476)).
- `formulaGuard: false` for `toCsv`, `toCsvBytes`, `rowsToCsv`, `rowsToCsvBytes`, `dataToCsv`, `dataToCsvBytes`
  and `dataToCsvParts` writes every text as it is, for a database or another program
  ([reference](https://pivotkit.eize.dev/reference/core/)).
- `spreadsheetLocale` for `dataToCsv`, `dataToCsvBytes` and `dataToCsvParts`: the separator and the decimal
  mark of a locale, and a blank before a time, so that a spreadsheet in that language opens the file with
  a double click. Without it the files stay as they are, with `,`, `.` and a `T` before a time ([reference](https://pivotkit.eize.dev/reference/core/)).
- `toSeries()` gives `storedName` per series and `storedCategories`: the names a view stores.
  A number item in them is `1.5` whatever the language. Every other part, such as a date, a blank or
  `Sum of Units`, is the text shown and follows the language. For a front end of your own, `withShownNames` and `storedName` of
  `pivotkit-core/chart` turn stored names into shown ones and back, `numberItemText` writes a number item
  and `listSeparator` gives what stands between items in a list
  ([#1481](https://github.com/eizedev/pivotkit/issues/1481)).
- A `custom` sort without `items` sorts in the field's own order, which `encode` gives month and day
  names, so `order: "desc"` reverses the calendar and a month the data gets later falls into place.
  The view version stays 2, but an earlier release takes such a sort for an error (`sortNoItems`): its
  report shows the months forwards, and its server, MCP tools and CLI refuse the view. Update those
  first ([upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141)). `describeView` says it with the new word `sortOwn`
  ([#1410](https://github.com/eizedev/pivotkit/issues/1410)).

### Changed

- The issue `sortNoItems` is a warning of `validate`, no error: a `custom` sort without `items` on a field
  the data gives no order sorts by label. `items` that are no list are reported as `notList`
  ([#1410](https://github.com/eizedev/pivotkit/issues/1410)).
- **Breaking:** a number item in a heading, a filter list, the chart and a list of distinct values has
  the locale's decimal mark, as the values beside it: `1234,5` for `de-DE`, not `1234.5`. It is not
  grouped, so a year or a postcode stays `2024` and `10115`. `toCsv`, `toTsv` and `toJson` write the same
  text. `toXlsx` still writes such a heading as a number. A list of distinct numbers has `; ` between
  its items in such a locale: `1; 1,5; 2`, and so has a list of number ranges. A view still names such
  an item as `1.5` in every language: in a text filter with `on: "label"`, in `chart.hidden` and in
  `chart.colors`. A `colorMap` may use either spelling ([upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141), [#1481](https://github.com/eizedev/pivotkit/issues/1481)).
- **Breaking:** the note `SEPARATOR` of a loaded file has only the character in its `params`, as
  `separator`. The English word for it, `name`, is gone: a front end in another language could not use
  it. The note's `message` says the same as before ([upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141),
  [#940](https://github.com/eizedev/pivotkit/issues/940),
  [#945](https://github.com/eizedev/pivotkit/pull/945), thanks @harshita-jangra).
- The message for a file over a limit ends with "or raise this limit". It said "or a host can raise this
  limit".
- `describeView` with a `locale` writes the number of a sort's column, and a list of numbers, as that
  locale does ([#1481](https://github.com/eizedev/pivotkit/issues/1481)).

### Fixed

- The Excel export keeps a text such as `id_x0041_b`: Excel takes `_x0041_` for the character "A", so the
  export escapes it. A sheet name no longer starts or ends with an apostrophe, also where the cut at 31
  characters, a blank or a direction character hid it. A name of direction characters alone becomes
  "Pivot"
  ([#1558](https://github.com/eizedev/pivotkit/issues/1558)).
- A CSV file of one column has a value that holds a comma, a semicolon, `|` or a tab in quotes, such as
  `"1,5"` in German. Without a separator in the file, the import took that comma for one and made two columns.
- A loaded file's number with a decimal comma and an exponent, such as `1,5e+21`, is a number. It was
  text, and so was its column.
- The last second of the year 9999, which programs write for "never expires", stays in that year when a
  workbook is loaded. It was rounded up and read as `+010000-01`. `dateToIso` writes a year before 0 or
  after 9999 in full.

### Security

- `itemHints`, a new option of `normalize`, `validate`, `describeView` and `computePivot`, lets a host switch
  off the look-up of a field's items, per field and issue (`itemCase`, `sortNoItems`). A host that shows
  the issues of these functions to people who may not see a field's values needs it: an issue tells
  whether a value is in the data. pivotkit-report 0.12.0 uses it for its operations
  ([upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141)).
- A long name that every column of a loaded file has is numbered at once: 1,000 such columns took two seconds.
- A text that many cells of a workbook share is cleaned and cut once, not once per cell. A crafted
  workbook of a few kilobytes could take minutes and use up the memory. Affected: every version up to
  and including 0.15.1. Update pivotkit-core and pivotkit-xlsx together: pivotkit-xlsx needs this version.
- A cut or trimmed text no longer keeps the whole text it comes from in memory.
- Of a text of more than 1,048,576 characters, a loaded table cleans that many and cuts the rest.
  Cleaning all of it could take more than a gigabyte of memory.
- `fileError` cleans the message and the texts of `details` and cuts them: a name or value from a file
  reached them with control and direction characters, and in any length.
- `encode`, filters, sorts, the hints of `normalize`, collapsed groups and chart colours tell thousands
  of texts of more than 16,383 characters apart without comparing each with all others. That took
  seconds with a few thousand of them.
- A text could still start a formula in a CSV when a spreadsheet split the file at another separator than
  its own. Excel for Mac with German settings ran `=2+3` from the text `Meet;=2+3` in a file written with
  `,`. `toCsv`, `toCsvBytes`, `rowsToCsv`, `rowsToCsvBytes`, `dataToCsv`, `dataToCsvBytes` and
  `dataToCsvParts` now guard the text for `,`, `;`, `|` and a tab alike.
  Plain arithmetic there that calls no function, such as `x;-A1`, stays as it is.
  A program that splits at a blank is not covered. Affected: every version up to and including 0.15.1.
  - An invisible Hangul filler (U+115F, U+1160, U+3164, U+FFA0) no longer hides a formula after it.
  - Rows are no longer lost there: after a text such as `a,;`, Excel read the following lines into one
    cell.
  - What you see: a `'` can stand inside a text, as in `Meet;'=2+3`, and more texts are in quotes. A
    program that reads the files gets the `'` too, unless `formulaGuard` is `false`
    ([what is guarded](https://pivotkit.eize.dev/security/#exports)).
  - **Breaking:** `toCsv`, `toCsvBytes`, `rowsToCsv` and `rowsToCsvBytes` throw `INVALID_ARGUMENT` for a
    `separator` that is empty or no text, or holds a quote, a line break, `=`, `+`, `-`, `@` or the minus
    sign `−`, also in full-width form: `""`, `" - "`, `"->"` and `"＠"` worked before. Use `,`, `;`, `|` or a tab
    ([upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141)).
  - A number that holds the separator is in quotes.
  - A first cell that starts with `sep=` gets a `'`: a spreadsheet read it as the file's separator. One that
    starts with `ID` is in quotes when the file has no byte order mark: Excel took the file for SYLK.
- The error for a file that is no valid JSON (`INVALID_JSON`) no longer quotes the start of the file. It
  names the character and the place: `unexpected "N" at line 2 column 11`.
- A new limit, `listText`, bounds the text of all `listUnique` values of a report: 25,000,000 characters,
  subtotals, totals and repeated values included. A list repeats its texts in each of them, so a view
  could turn a small table into a report that used up the memory. Affected: every version up to and
  including 0.15.1. Over the limit `computePivot` throws `LIMIT_EXCEEDED` before it
  joins a list. No list is cut. A host can set another value ([limits](https://pivotkit.eize.dev/concepts/limits/#limits)).
- A new limit, `exportText`, bounds what `toCsv`, `toTsv`, `toJson`, `toXlsx` and the source rows' `rowsTo...`
  write: 300,000,000 characters in their cells, after quoting or escaping. A long text is in memory
  once, but in the file once per cell. Over the limit they throw `LIMIT_EXCEEDED` ([limits](https://pivotkit.eize.dev/concepts/limits/#limits)).
  They take `limits`. `exportCounter` counts the same for a writer of your own.
- `normalize` and `validate` bound the work for "did you mean" hints. A view with very many unknown names
  took seconds with a table of many columns. After about 20 searches of 1,000 names an issue comes
  without `params.suggestion`.

## [0.15.1] - 2026-12-14

### Added

- `withoutOwnExtension(name, extension)` gives a name without the extension of the format a file is
  written in, when it ends with it: `sales.csv` as CSV is `sales`, as Excel it stays `sales.csv`. A
  front end that adds the extension then writes it once. pivotkit-report and pivotkit-react use it
  ([#1420](https://github.com/eizedev/pivotkit/issues/1420)).

## [0.15.0] - 2026-12-13

### Added

- `withoutExtension(name)` gives a loaded file's name without its extension, for the files made from
  it: `quarter.csv` gives `quarter`, `報告.csv` gives `報告`. Only a dot and 1 to 8 Latin letters or
  digits at the end count. `sluggable(name)` says whether a slug of a name keeps a Latin letter or
  digit, so a caller that makes one takes a name of its own for `報告`
  ([#1389](https://github.com/eizedev/pivotkit/issues/1389), [#1393](https://github.com/eizedev/pivotkit/issues/1393)).

### Changed

- **Breaking:** a text field whose items are all month names or all day names sorts in calendar order
  when the view does not sort it: "Jan, Feb, Mar" instead of "Feb, Jan, Mar". `encode()` gives such
  a column its items in calendar order as `order` in `schema.fields`, and `computePivot` sorts the
  field in it, so every output that uses pivotkit-core follows. English and German names count, in
  full or short ("Jan", "Sept.", "Mär", "Mo"), with or without a dot, in any case except German's
  two-letter days: "Mo" and "Fr" count, the country codes "MO" and "FR" do not.
  Every item must be a name of one language, and at least 3 different months or days must occur. A
  sort entry of the view wins: `by: "label"` keeps A to Z
  ([upgrading](https://github.com/eizedev/pivotkit/blob/ebc83c50efad58c33a2f4f8aa7a0601fc22d4491/docs/getting-started/upgrading.md?plain=1#L146), [#1297](https://github.com/eizedev/pivotkit/issues/1297)).
- npm keyword `data-analysis` in place of `self-service-bi`, as the repository's topics:
  pivotkit is no BI suite ([#840](https://github.com/eizedev/pivotkit/issues/840)).

## [0.14.0] - 2026-12-10

### Fixed

- **Breaking:** one wide row near the top of a file no longer takes the header's place, when most rows below it
  are less than half as long: `a,b` then `1,2,3,4,5,6` then `7,8` keeps `a,b` as the column names,
  and the extra values go to columns named "Column …" with the note `COLUMNS_ADDED`. A title block
  above the header is still skipped, except above a long header whose rows below are less than
  half as long and drop their empty cells.
  This holds for CSV and text files, workbooks, and reader plugins that use `createTable`
  ([upgrading](https://github.com/eizedev/pivotkit/blob/13c2808af527572c077a2c83b56ff2c0bb5c5d44/docs/getting-started/upgrading.md?plain=1#L118), [#898](https://github.com/eizedev/pivotkit/issues/898)).
- **Breaking:** the JSON import reads an empty object `{}` as a blank cell, not as the text `{}`. A key with a dot
  (`"a.b"`) and a nested key (`{"a":{"b":…}}`) that give the same column name now come with the new
  note `JSON_KEYS_MERGED`; where a row has both, the later value is kept unless it is blank
  ([upgrading](https://github.com/eizedev/pivotkit/blob/13c2808af527572c077a2c83b56ff2c0bb5c5d44/docs/getting-started/upgrading.md?plain=1#L118), [#899](https://github.com/eizedev/pivotkit/issues/899)).
- With reduced motion (`--pk-duration: 0ms`), `decorateOption` also sets `animationDurationUpdate: 0`
  and `stateAnimation: { duration: 0 }`, so a chart that changes after its first draw no longer
  animates (for example a donut drawn anew), and a mark under the pointer changes at once ([#891](https://github.com/eizedev/pivotkit/issues/891)).
- `toXlsx` and `rowsToXlsx` give the same bytes for the same grid and options on every call. Every
  file in the workbook is dated 1980-01-01, the earliest date a ZIP file holds, not the time of the call, so
  a workbook can be compared by its hash ([#163](https://github.com/eizedev/pivotkit/issues/163)).

## [0.13.0] - 2026-12-01

### Changed

- **Breaking:** `describeView` writes relative date ranges in English as it does in German: the
  phrase is `{field} is {range}`, and each range brings its own preposition. "Date is in the this
  year" is "Date is this year", "Date is in the before 2 months" is "Date is before the last 2
  months". One whole unit has its own words, as the engine keeps it: "today", "yesterday",
  "tomorrow", "last year", "next year", and from an anchor "on the day before (counted from
  the latest date)". A rolling unit says "within the last day" without "(rolling)". The shape of
  `DESCRIBE_LABELS.en` changes with it: `relative` no longer holds "in the", the ranges have `current`
  and `adjacent`, and `anchoredRanges` is a table instead of `null`. Hosts that pass their own
  `relative` or `ranges` write the preposition into each range, and words in another language give
  `current`, `adjacent` and `anchoredRanges` too, or one whole unit reads "today" in English
  ([upgrading](https://github.com/eizedev/pivotkit/blob/bf53d3d1109513c224a00dffcbf3e19c2c6607fc/docs/getting-started/upgrading.md?plain=1#L127), [#925](https://github.com/eizedev/pivotkit/issues/925)).
- `chartThemeFrom` is a file of its own (`chart-theme.js`), so a report's first load in
  pivotkit-element does without it. The export is the same ([#928](https://github.com/eizedev/pivotkit/issues/928)).
- pivotkit-server checks the contrast of the operator's colours with pivotkit-core's WCAG contrast
  function, shared through `pivotkit-core/internal` (no public API)
  ([#1054](https://github.com/eizedev/pivotkit/issues/1054)).

### Fixed

- `describeView` writes the text values of filters, the items of an `in` filter and the column of a
  sort as it writes names: without control, invisible and direction characters, cut at 80
  characters. A value label of such characters alone gives the value's own words ("sum of Units")
  instead of an empty text ([#1074](https://github.com/eizedev/pivotkit/issues/1074)).
- `describeSource` with `null`, `{}` or `{ fields: "x" }` throws `INVALID_ARGUMENT` instead of
  describing "0 fields" ([#1027](https://github.com/eizedev/pivotkit/issues/1027)).

## [0.12.1] - 2026-11-30

### Fixed

- Preserve signed expanded-year days and minutes in descriptions, relative anchors and ranges
  ([#374](https://github.com/eizedev/pivotkit/pull/374), thanks @KirDE).
- `describeView` no longer adds "(rolling)" to a "this" range: the engine keeps the current unit
  there either way. German says "vor dem Vortag" instead of "vor dem Tag davor", and the same for
  the other units ("vor dem Vormonat") ([#951](https://github.com/eizedev/pivotkit/issues/951)).
- `describeView` writes field names and value labels in its texts as `describeSource` writes names:
  without control, invisible and direction characters, cut at 80 characters. Its parts keep them as
  the view has them. The `message` of its `errors` and `warnings` loses invisible and direction
  characters too, and keeps a name's spaces; `params` keep the names as they are
  ([#1034](https://github.com/eizedev/pivotkit/issues/1034)).
- Names in messages no longer get a double space where an invisible character follows a control
  character ([#1036](https://github.com/eizedev/pivotkit/issues/1036)).
- `describeSource` with a `schema` that holds no list of `fields` throws `INVALID_ARGUMENT` instead of
  a `TypeError` ([#1027](https://github.com/eizedev/pivotkit/issues/1027)).

## [0.12.0] - 2026-11-29

### Changed

- A treemap writes its labels as ECharts does: the name in bold and the value below it, at each
  tile's top left, in `--pk-chart-tile-text` (white) on every tile. A tile too light for the text is
  mixed with black just far enough for `--pk-chart-tile-contrast` (4.6:1) with `tileFill`; a host's
  own colours too. The labels no longer stand on a plate in `--pk-surface`. New tokens set the
  text's size, weight and padding (`--pk-chart-tile-size`, `--pk-chart-tile-weight`,
  `--pk-chart-tile-padding`); `--pk-chart-tile-contrast: 0` keeps every tile's colour.
  `decorateOption` takes `parseColor` (ECharts' `color.parse`), so a tile in a colour name or
  `hsl()` is darkened too ([#984](https://github.com/eizedev/pivotkit/issues/984)).
- The README's table of docs links is shorter: one row per topic, plus the live demo and the FAQ
  ([#1030](https://github.com/eizedev/pivotkit/pull/1030), thanks @ItsHardikSoni).

### Fixed

- **Breaking:** `describeSource` takes a fields array, a schema `{ fields }` or `{ schema: { fields } }`
  only when every entry has a string `name` and a `type` of `string`, `number`, `date`, `boolean` or
  `null`. Anything else throws `INVALID_ARGUMENT`, naming the first wrong entry and the allowed
  types; only raw rows are told to `encode()` them first. Before, rows with a `name` column were read
  as fields ("1 field: Alice (string)"), and an entry without a `type` became a `string` field.
  Affected: a host that passes such a list itself; give each entry its type, or pass the encoded
  data ([#900](https://github.com/eizedev/pivotkit/issues/900),
  [#990](https://github.com/eizedev/pivotkit/pull/990),
  [#994](https://github.com/eizedev/pivotkit/issues/994),
  [#1006](https://github.com/eizedev/pivotkit/pull/1006), thanks @harshita-jangra).
- `describeSource` writes field names in its `text`s and error messages without control, invisible
  and direction characters, as other messages do. Each field's `name` stays as the data has it
  ([#1029](https://github.com/eizedev/pivotkit/issues/1029)).
- `labelColorOn` measures a translucent ink as it is drawn, mixed with the fill under it: a theme's
  `rgba(0, 0, 0, 0.87)` counted as black before. It reads colours with alpha as `#rgba`,
  `#rrggbbaa` and `rgb(r g b / a)` too
  ([#1000](https://github.com/eizedev/pivotkit/issues/1000)).

## [0.11.0] - 2026-11-26

### Added

- `retype(table, types, { decimal })` picks the decimal mark of number columns, `"."` or `","`, by
  name or position. Their text reads in that mark alone; a value that does not fit it is blank, with
  a note. The note `DECIMAL_MARK` stays with the mark picked, and its new params `point` and
  `comma` give the example's number with each mark
  ([#787](https://github.com/eizedev/pivotkit/issues/787)).
- `describeView(view, schema, { labels, locale })` writes its texts in German too: `DESCRIBE_LABELS.de`,
  or `describeLabels(locale)` for a locale's language. German quotes text values („North“) and names
  one whole unit of a relative range as the engine keeps it ("heute", "gestern", "im Vorjahr"; from
  an anchor "am Tag davor"). It separates the items of a list with "; ", so a decimal comma stays in
  its number ("1; 2,5; 3"), joins filters with "; und ", and writes true and false as "Ja" and "Nein".
  `labels` given in part keep English for the rest, at any depth. `labels` that are not an object,
  or with a key it does not know or a word of the wrong kind, throw `INVALID_OPTION`. `locale` writes
  the numbers of filter values as the locale does, without grouping (`1,5`). English stays the
  default, word for word ([#798](https://github.com/eizedev/pivotkit/issues/798)).
- `describeLabels(locale, own)` puts a host's own words over the locale's, at any depth. Words that
  name their language (`lang`) go over that language's. Words `describeView` would refuse throw
  `INVALID_ARGUMENT`. A table of forms by count takes every plural category of its `lang` ("few"
  for Polish), and the result is a frozen copy.
- `decorateOption` takes `tileOf(index, name)`, a treemap's tiles after a first draw, and
  `drawnTiles(chart)` reads them from an ECharts instance. A treemap's labels then stand in their
  tiles' middle, cut to fit.

### Changed

- The Excel number format codes (`excelNumberFormat`) are in a file of their own, `excel-format.js`.
  A bundle that splits by file keeps them out of a page's first load until an export needs them
  ([#772](https://github.com/eizedev/pivotkit/issues/772)). The public API is unchanged.
- The README says that a minor release of 0.x can break things, with links to Versioning and Upgrading.
- `labelColorOn(fill, candidates)` can return `#000000` or `#ffffff`, not one of the candidates, where
  none reaches 4.5:1 on the fill ([#914](https://github.com/eizedev/pivotkit/issues/914)).

### Fixed

- Text on coloured fills reads at 4.5:1 or more in both themes
  ([#914](https://github.com/eizedev/pivotkit/issues/914)):
  - A treemap writes its labels in `--pk-text` on a plate in `--pk-surface`, the same on every tile.
    With `tileOf`, a name wider than its tile ends in "…" and a value that does not fit is left out;
    a cut name keeps at least 4 characters. A tile with less room, or lower than a line, has no label,
    so no plate stands without words.
    Without a `--pk-surface` the chart can draw, no label has a plate.
  - A heatmap's numbers take `--pk-text` or `--pk-surface`, else black or white, whichever reaches
    4.5:1 on the cell. `labelColorOn` gives black or white where neither candidate reaches it.
- High and low points ([#913](https://github.com/eizedev/pivotkit/issues/913)):
  - The ▲ and ▼ take the muted text colour (`--pk-muted`), as the value does. A light series colour made them hard to read.
  - In grouped bars a label no longer crosses another bar of its group. It moves beside its dot or
    above the group's highest bar. In dense grouped bars the chart's highest and lowest are placed
    first and some other labels are left out; the tooltip has the value.
- Reference lines ([#913](https://github.com/eizedev/pivotkit/issues/913)):
  - On a chart narrower than 480 px, the labels keep the lines' names where all fit in 30 % of the
    width. Else each writes the value instead of the name; a trend keeps its name.
  - The sample before an average's label takes the series' colour from `colorMap` and
    `chart.colors`, as the line does.
- `describeView` no longer says "current excluded" of a rolling relative range (`calendar: false`).
  The engine counts a rolling range back from the moment itself and ignores `includeCurrent` there,
  so the text said something the filter does not do.

## [0.10.0] - 2026-11-24

### Fixed

- The formula guard of the CSV export and the clipboard copies also reads the full-width and small
  forms of `=`, `@`, `+` and `-` (such as `＝` U+FF1D). Text that starts with one gets a leading `'`,
  as text that starts with the ASCII character does.
- "Show values as" rank and running total take time in proportion to the cells. Each walked all the
  cell's siblings, so a view with 20,000 row items took about 15 seconds, and more items took
  minutes: a view from outside could hold a server's CPU that long. Each group's running sums and
  sorted values are now made once.
- Reading a file no longer changes numbers without a note:
  - A number column with values the two notations read as different numbers, such as `1,234` or
    `1.500`, gets the note `DECIMAL_MARK` with the mark used. Before, a comma-separated file turned
    `"1,234"` into the German 1.234 without a word.
  - A semicolon file read `0.500` as 500. A first group of digits never starts with 0 now.
  - A number too large to hold, such as JSON's `1e999`, became empty without a word. It still does,
    and the note `NUMBERS_TOO_LARGE` names the column.
  - A whole number over 2^53 may lose digits. The note `NUMBERS_ROUNDED` counts them per column.
  - A grouped whole number of more than 15 digits stays text, as an ungrouped one does.
  - A column a person makes a number with `retype` reads in the notation its values fit. The notes
    `DECIMAL_MARK` and `DATE_ORDER` belong to a column's type and go when the type changes.
- `normalize()` reports the settings it dropped without an issue. Each is a warning, so `validate()`
  still calls such a view valid and pivotkit-report's strict render still renders it. The CLI's
  `--strict` counts warnings as errors, so it now refuses such a view (see pivotkit-cli's changelog).
  `normalize()` uses the default, as before:
  - A switch that is not `true` or `false` gives the new code `notSwitch`.
  - A `chart`, `formatting`, `collapsed` or `chart.referenceLines` that is not an object gives the
    new code `notSection`.
  - A sort's `by` or `order` and a "show values as" `axis` of an unknown kind give `unknownSetting`.

  `null` counts as not given, for all of them. The value an issue quotes loses controls and
  invisible characters, direction characters included.
- `renameFields` swaps the fields' own names too when it swaps two fields, as `{ A: "B", B: "A" }`
  does. It lost one name.
- The name, description and source of a view file lose invisible characters, direction characters
  included. Template names and imported files lose the same ones: one list serves all three. The
  joiners U+200C and U+200D stay. A field's name keeps its inner spaces, so it still matches the
  data's, and the reader cuts a source's id at 256 characters, without "…".
- A time with more than three decimals of a second counts whole milliseconds, as `Date.parse` does.
  `"2026-01-30T23:59:59.9996"` rounded up into the next day and made its whole column text.
- The format `percent100` writes a blank or a text as it is, as `number` does. It wrote "NaN".
- `createHistory`: `push`, `undo`, `redo` and `reset` work when taken off the object.
- **Breaking:** `createHistory` with a `limit` that is no number throws `INVALID_OPTION`. Before,
  `NaN` kept every step without a word. `Infinity` keeps every step, as before. Affected: a host that
  computes `limit` from a value that can be missing; pass a number or leave `limit` out.
- `toXlsx` names "an Excel sheet" for a grid larger than a sheet, not a setting
  `limits.xlsxRows` that does not exist. `details.limit` stays `xlsxRows` or `xlsxColumns`.
- A row field sorted by a value in one column takes time in proportion to the rows. Each row
  searched the column again: 40,000 rows and columns took about 14 seconds.
- `fieldItems` makes the labels of the listed values only, not of every value before the cut.
- The zoom slider lays out the window's labels for its widest names as the layout measures them:
  four CJK characters are wider than six Latin letters.
- `normalize()` refuses a chart colour given as a list, such as `["#fff"]`, like any other value
  that is no colour.
- `describeView` writes a comparison with `=` as "Year is 5". It wrote the word "is" twice.
- `groupingName` keeps `{size}` and `{unit}` in a field's name as they are.
- `fieldDefaultsFromSchema` stops after merging 100,000 properties of `allOf` parts
  (`SCHEMA_CAPS.merged`), with an issue: a small document could ask for millions of copies. A
  `$ref` of an anchor (`#name`) names nothing, where it named the whole document, and a path is
  percent-decoded (`#/$defs/a%20b`). A path with a broken percent-encoding, such as `#/$defs/a%zz`,
  names nothing too, with the issue that the reference is not in the document. Before, every path
  was read as written: a key with a `%` of its own is reached as `%25` now.
- **Breaking:** the view schema refuses a blank value label or field name, as `normalize()` does (`badLabel`): a
  value's `label` and a name in `fieldLabels` need a character that is no space
  (`pattern: "\\S"`). Affected: a host that validates stored view files against the published
  schemas `view-2.json` or `view-file-2.json`. A stored view with a blank label no longer passes
  there; `normalize()` reported it before as now, and dropped the label. What to do: give the label a
  character or remove it ([upgrading](https://github.com/eizedev/pivotkit/blob/a1ff8bd8b3e91317d6fae46b074b87d019ebfcb9/docs/getting-started/upgrading.md?plain=1#L114)).
- `encodeViewLink` counts the view in bytes, as `decodeViewLink` does: a view of many non-ASCII
  characters gave a link that `decodeViewLink` refused. The messages say "bytes".
- **Breaking:** `viewFromLayout` throws `INVALID_ARGUMENT` for a filter with a cycle or a BigInt, not a
  `TypeError`. Affected: a host that catches that `TypeError`; catch `PivotkitError` instead
  ([upgrading](https://github.com/eizedev/pivotkit/blob/a1ff8bd8b3e91317d6fae46b074b87d019ebfcb9/docs/getting-started/upgrading.md?plain=1#L114)).
- Reading a file:
  - The readers read UTF-16 big endian without a byte order mark, as they read little endian.
  - Zero characters at the end of a file are padding and go. Several of them refused the file.
  - The reader ignores a `separator` that is a quote or a line break and finds one itself.
  - A `Blob` has no name to pick a reader by: the message says to read a `File` or pass `reader`.
  - **Breaking:** `plugins` that is no list throws `INVALID_OPTION`, not a `TypeError`. Affected: a
    host that catches that `TypeError`; catch `PivotkitError` instead.
  - `readFile` calls a plugin's `load()` on the plugin, so a plugin that is an instance of a class
    works.

### Changed

- English groups of three digits are numbers: a file's `1,234.5` reads as 1234.5. Existing
  comma-separated files with `"1,234"` read as 1234 where they read as 1.234, with the note
  `DECIMAL_MARK`. A German locale or a semicolon file still reads 1.234.
- **Breaking:** `toViewFile` throws `PivotkitError` `INVALID_ARGUMENT` for a view that is no
  object, as every function does for a programmer's error
  ([upgrading](https://github.com/eizedev/pivotkit/blob/a1ff8bd8b3e91317d6fae46b074b87d019ebfcb9/docs/getting-started/upgrading.md?plain=1#L114)). It threw a `TypeError`.
  Affected: a host that catches `TypeError` from `toViewFile`. What to do: catch `PivotkitError`
  (code `INVALID_ARGUMENT`) instead.
- `PivotkitError` extends `CodedError` of `pivotkit-core/internal`, the base of every error class
  of pivotkit's packages. Its members stay the same.

## [0.9.0] - 2026-11-22

### Added

- `view.fieldLabels`: names of the report's own for fields, by the field's name. `normalize` checks
  them, `toGrid()` and `toSeries()` show them, and `withFieldLabels(labels, fieldLabels)` puts them
  over a host's display names. Only a view with a name has the key; pivotkit 0.8 reads such a view
  with an `unknownKey` error ([upgrading](https://github.com/eizedev/pivotkit/blob/152bc7809fd41021a0650996f685e657cf1fbb89/docs/getting-started/upgrading.md?plain=1#L138), [#158](https://github.com/eizedev/pivotkit/issues/158)).
- `display: "both"`: the table and the chart side by side. `describeView` says "as a table and a
  chart". pivotkit 0.8 reads such a view with an `unknownSetting` error and shows the table
  ([upgrading](https://github.com/eizedev/pivotkit/blob/152bc7809fd41021a0650996f685e657cf1fbb89/docs/getting-started/upgrading.md?plain=1#L138), [#51](https://github.com/eizedev/pivotkit/issues/51)).
- `computePivot`'s option `strict`: a view with an error issue throws `INVALID_VIEW`, with the issues
  in `error.details.issues`, instead of giving numbers
  ([check the issues](https://pivotkit.eize.dev/getting-started/engine/#check-issues), [#563](https://github.com/eizedev/pivotkit/issues/563)).
- `stacksToPercent(chart)`: whether a view's chart is drawn stacked to 100 %, for pivotkit-react's
  tip on stacks of values that do not add up ([#536](https://github.com/eizedev/pivotkit/issues/536)).
- `COLOR_SCALES`: the colour scales the value menu offers, blue to orange, blue to red and red to
  green, as `conditional.colors` ([#95](https://github.com/eizedev/pivotkit/issues/95)).
- A row field's sort by a value can name one column (`column`, the column's items): the rows follow
  that column's values. Anything else is the warning `sortColumn`, and the whole row decides
  ([#70](https://github.com/eizedev/pivotkit/issues/70)).
- Two chart types. `"combo"` draws the first value as bars on the left axis and every other value as a
  line on an axis of its own. `"treemap"` draws a tile per category. `labelColorOn` in
  `pivotkit-core/chart` picks a tile's label colour from the theme's tokens
  ([chart types](https://pivotkit.eize.dev/use/charts/#chart-types), [#518](https://github.com/eizedev/pivotkit/issues/518)).
- A pie or donut without a legend whose labels outside have no room puts its smallest slices into one
  slice "Other (n)" (`decorateOption`). Its data item lists them in `members`. The word is the new
  label `otherSlices`, "Other ({count})" and "Andere ({count})"
  ([many slices](https://pivotkit.eize.dev/use/charts/#many-slices), [#544](https://github.com/eizedev/pivotkit/issues/544)).
- High and low points on bars, lines and areas: `chart.referenceLines.extremes` marks each series'
  highest and lowest value, or a stack's total's. `extremePoints` in `pivotkit-core/chart` gives
  them, `toEChartsOption` draws them as a `markPoint`, and `decorateOption` keeps their labels
  inside the plot and apart. A view file leaves the key out while it is off
  ([high and low points](https://pivotkit.eize.dev/use/charts/#high-and-low-points), [#574](https://github.com/eizedev/pivotkit/issues/574)).
- `chartThemeFrom` reads the axis line's colour from `--pk-chart-axis`, else `--pk-border` as before.
  A print template or a host can draw the axis apart from the table's lines
  ([theming](https://pivotkit.eize.dev/reference/theming/), [#614](https://github.com/eizedev/pivotkit/issues/614)).
- `normalize` warns about `fieldLabels` in two cases. `labelTwice`: a field is named twice in
  another case, and the last name is used. `labelTaken`: a name that another field of the report
  also goes by, its own name or the view's name for it, so two headers read alike. Both names stay
  ([#699](https://github.com/eizedev/pivotkit/issues/699)).
- `monthName(month, locale)`: the short name of a month as the month grouping labels it, Gregorian,
  in the locale's language. pivotkit-react names months with it
  ([#662](https://github.com/eizedev/pivotkit/issues/662)).

### Changed

- **Breaking:** needs Node 24 or later. Node 22 is no longer supported
  ([upgrading](https://github.com/eizedev/pivotkit/blob/152bc7809fd41021a0650996f685e657cf1fbb89/docs/getting-started/upgrading.md?plain=1#L176), [#519](https://github.com/eizedev/pivotkit/issues/519)).

### Fixed

- A `month` grouping (month of the year) names the data's Gregorian month in a locale with another
  calendar, such as `en-US-u-ca-islamic-civil`. January was "Ram." in exports and in the CLI's
  output ([#596](https://github.com/eizedev/pivotkit/issues/596)).
- `toEChartsOption` draws the reference lines and the high and low points of its `chart` option's
  `referenceLines`, over the view's, as the other chart keys. It drew the view's only. A key the
  option's `referenceLines` leaves out is off.
- `describeView` writes a date item in a sort's `column` as its day, for example
  "in the column 2026-01-05". It wrote the raw milliseconds
  ([#696](https://github.com/eizedev/pivotkit/issues/696)).

## [0.8.0] - 2026-11-18

### Added

- `numberRepeats(names)` numbers a name that comes again: "Sum of Units (2)"
  ([#581](https://github.com/eizedev/pivotkit/issues/581)).
- Three chart settings in the view, with their schema and `CATALOG.chartZooms` ([#36](https://github.com/eizedev/pivotkit/issues/36)):
  - `chart.zoom` (`"auto"`, `"on"`, `"off"`): `decorateOption` takes it as `zoom` and adds a zoom
    slider (ECharts `dataZoom`) under the category axis, with the labels laid out for its window.
  - `chart.stackPercent`: stacked bars and areas as shares of their stack. Each part is
    `{ value: share, raw: value }`, and `tooltip.shareFormatter` writes a share.
  - `chart.hidden`: the legend entries hidden, by name, as `legend.selected`. They count against
    `limits.items`.
- Fixed colours per name: `chart.colors` in the view (`{ name, color }`, `#rgb` or `#rrggbb`) and
  the `colorMap` option of `toEChartsOption`, which the view's colours win over. Names match series
  and slices without regard to case. `chart.tooltipShare` in the view, and `tooltip.shareFormatter` in
  the option ([#54](https://github.com/eizedev/pivotkit/issues/54)).
- `chart.referenceLines` in the view: an average and a linear trend, switched on or off, and a
  target as a number, drawn on bars, lines and areas as silent ECharts `markLine`s
  ([#48](https://github.com/eizedev/pivotkit/issues/48)):
    - The value axis reaches every line.
    - A trend fits the categories' real time: a gap of 8 months counts as 8.
    - A label writes the value as the value axis does. `decorateOption` puts the labels right of
      the plot, a line apart, and writes the names alone below 480 px.
    - `referenceLineRules(view, chart, data)` says which chart draws which line: none on a pie, a
      donut or a heatmap, a stack's total only when every value adds up, a trend only along a time
      line.
    - `pivotkit-core/chart` exports `referenceLines(result)`, the numbers, and
      `referenceLineChecks`, the rules with the numbers and their reasons (a stack below zero,
      values in different units). The main entry exports `valueAddsUp(value)`, the rule of what
      adds up, which the tooltip's total and a stack's lines share.
    - A stack to 100 % (`chart.stackPercent`) draws no lines, and a series hidden in the legend
      (`chart.hidden`) has none and is no part of a stack's total.
    - `Labels.referenceLines` names the lines, and `chartThemeFrom` reads `referenceColor` from
      `--pk-chart-reference`.
- `decorateOption` takes `readColor`: a heatmap's colours as ECharts can mix them. An end it returns
  `null` for takes `DEFAULT_THEME.colorScale`'s colour, so a form such as `oklch()` no longer turns
  the cells black ([#386](https://github.com/eizedev/pivotkit/issues/386)).
- `chart.tooltip` in the view: what the tooltip of bars, lines and areas covers. `"auto"`, the
  default, is the element under the pointer. `"axis"` is every series at the pointer's category.
  `CATALOG.chartTooltips` lists both ([#106](https://github.com/eizedev/pivotkit/issues/106)).
- `CATALOG.additiveAggregators`: the aggregators whose values add up (`count`, `sum`), so a UI
  knows when the parts of a stack have a total. `CATALOG.additiveShowAs` (from the new `addsUp` of
  `SHOW_AS`): the "show values as" types whose results still add up, a share of the grand or the
  row total, a difference and a running total.
- `toCsv` and `toJson` take `numbers: "shown"`: each number rounded to the decimals its format
  shows, without float noise such as `9.59999999999999`. The default `"full"` keeps 15 significant
  digits; a format without plain decimals keeps 12. `toCsv` takes `flatHeader: true` for one header
  row ([#478](https://github.com/eizedev/pivotkit/issues/478)).
- `AGGREGATOR_ALIASES`: other tools' names of aggregators (`avg`) and the ones they mean
  (`average`), for "did you mean". A view never accepts them (#508).
- `rowLabelInterval` and `heatmapCellLabels` of `pivotkit-core/chart` take the heatmap's frame as an
  optional last argument; `categoryLabelLayout` takes `reserved` in its box.
- `toEChartsOption` is also exported from `pivotkit-core/chart`. A bundle that imports it from there
  loads it with the chart, not first (#546).
- `ROW_COUNT_TEXTS`: the row count in words, English and German ("8 rows", "6 of 8 rows").
  pivotkit-react and pivotkit-report share it ([#547](https://github.com/eizedev/pivotkit/issues/547)).
- `pluralForm(forms, count, lang)` picks the form of a count's words, and `PLURAL_CATEGORIES` lists
  the categories. pivotkit-react and pivotkit-report share them
  ([#547](https://github.com/eizedev/pivotkit/issues/547)).

### Changed

- A value that is in the view twice is told apart: the second is "Sum of Units (2)" in the grid's
  `valueNames`, its header, the exports and the chart's series
  ([#581](https://github.com/eizedev/pivotkit/issues/581)).
- A bar lights up alone under the pointer: `decorateOption` sets `emphasis.focus: "self"` on bars,
  and `toEChartsOption` sets `axisPointer.triggerEmphasis: false` for them. The category under the
  pointer no longer lights up every bar. Lines keep `focus: "series"`
  ([#376](https://github.com/eizedev/pivotkit/issues/376)).

- `unknownFilterType` lists the filter types for an unknown type too (#508).
- `filterCompareValue` names the operators and shows a comparison written out (#508).
- `itemCase`'s message no longer names the item meant: it is in `suggestion`, as for every other
  finding, so a front end that shows both says it once. A client that shows only `message` should
  show `suggestion` too (#508).
- `rowLabelInterval` and `heatmapCellLabels` give other results for the same arguments: the frame
  comes from the grid and the column names (102 px for straight names at 14 px, was 120 px), and a
  row name needs a px more than the text (was 4/3 of it). Every layout function weighs CJK and
  fullwidth characters a whole em and capitals 0.7 em. The
  [upgrading page](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L471) has the details.
- `checkLimit`, the view link, pivotkit-cli and pivotkit-server word a limit through one internal
  helper (`pivotkit-core/internal`, no public API). The text stays the same
  ([#509](https://github.com/eizedev/pivotkit/issues/509)).

### Fixed

- With a field on Columns, a pie's, a donut's and a heatmap's series is named by the value, such
  as "Sum of Revenue", not by the first column. The tooltip shows it as its title
  ([#537](https://github.com/eizedev/pivotkit/issues/537)).
- A view's locale that the runtime has no data for, such as `xx-XX`, gets the issue
  `unknownLocale`, and the report takes the `locale` option or `"en-US"`. Such a `locale` option
  takes `"en-US"`, and `computePivot` reports the warning `unknownLocale` at the path `locale`.
  Before, `Intl` took the machine's locale for both, so the same view formatted differently on
  different machines ([#552](https://github.com/eizedev/pivotkit/issues/552)).
- A CSV in a locale with digits of its own, such as `ar-EG`, writes the decimal mark the locale uses
  with Latin digits (`.`), not `٫` beside Latin digits, which parsers misread ([#478](https://github.com/eizedev/pivotkit/issues/478)).
- Slanted category names take at most 40 % of the height left for the plot and them. In a low chart,
  such as on a phone, they are cut shorter, so the plot keeps its room and its top value tick
  ([#228](https://github.com/eizedev/pivotkit/issues/228)).
- A pie's or a donut's labels outside stay whole and inside the chart. On a narrow chart the pie
  gets smaller, down to 40 % of its radius, and a long label goes on lines; where a word still has
  no room, the labels go on the slices. With a legend, each side writes as many labels as its
  height holds, those of the larger slices first; without one, every label stays
  ([#229](https://github.com/eizedev/pivotkit/issues/229)).
- The value at the end of a horizontal bar is no longer cut at the right edge: the plot keeps the
  room of the longest one, on a desktop too, so the plot of such a chart is a little narrower on
  screen and in the SVG. A narrow value axis writes fewer, even ticks from 0
  ([#230](https://github.com/eizedev/pivotkit/issues/230)).
- A heatmap names every row while each row is a pixel higher than the text. The room that is not
  cells comes from the grid and the column names as drawn, not a fixed 120 px ([#231](https://github.com/eizedev/pivotkit/issues/231)).

## [0.7.0] - 2026-11-16

### Added

- The import table's `unnamed`: the columns the file gives no name (a blank header cell, a row
  with more values than the header) as they are named (`Column 7`), so a host can treat them apart;
  pivotkit-server hides them. `longRows`: the rows with more cells than the named header, whose
  values may be shifted (none in a uniform file that ends every line with a separator).

- `toXlsx(grid, { dataAsOf })`: when the data is from (`"2026-11-15T08:00:00Z"`) as the workbook's
  custom document property `DataAsOf`, a date ([#331](https://github.com/eizedev/pivotkit/issues/331));
  `isDataAsOf(value)`, the one check of that form (a time that exists), which pivotkit-report shares.

## [0.6.1] - 2026-11-14

### Upgrading from 0.6.0

The [upgrade page](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1462) has the details.

- Date labels of years before 1 AD carry the era ("Q1 2 BC", was "Q1 -1"); `toCsv` and `toJson`
  write dates before year 0 or after 9999 in signed ISO form.
- `isIdentifierName` takes `HTTPId` and `ABCId` as identifiers.

### Added

- The type `EncodeIssue`: an issue of `encode()` (`columnCase`, `columnCaseValue`,
  `columnCaseLeftOut`), with `params.row` documented as 0-based; `Issue` stays the type of a view's
  issue ([#321](https://github.com/eizedev/pivotkit/issues/321)).
- `limitError`'s `details` have `what`, what was counted (`"rows"`, `"shared strings and formats"`),
  so a UI can tell two counts of one limit apart ([#325](https://github.com/eizedev/pivotkit/issues/325)).
- `dataToCsvParts(data, options)` in `pivotkit-core/export`: the bytes of `dataToCsvBytes` in pieces
  of whole lines, for a Blob; the text is never held whole, so a large file takes about twice its size
  while it is made, not about five times. `dataToCsv` and `dataToCsvBytes` build their output from
  the same pieces ([#260](https://github.com/eizedev/pivotkit/issues/260)).
- `suggestLayout` and `viewFromLayout` take a date field's own `by` from the description instead of
  the grouping its span would give, for a front end that keeps the span back
  ([#296](https://github.com/eizedev/pivotkit/issues/296)).
- `MAX_DATE_MS` and `isDateMs(ms)`: the range a `Date` holds, exported once for hosts and the other
  packages ([#226](https://github.com/eizedev/pivotkit/issues/226)).
- `encode`'s `issues` have a `code` and `params`: `columnCase`, `columnCaseValue` (a row with two
  spellings of a column, one value lost) and `columnCaseLeftOut` ([#261](https://github.com/eizedev/pivotkit/issues/261)).
- The type `LayoutView`: `viewFromLayout`'s view is declared with its parts instead of
  `Record<string, any>` ([#300](https://github.com/eizedev/pivotkit/issues/300)).

### Changed

- A year before 1 AD is written with its era in every date label: `year` "2 BC", `yearQuarter`
  "Q1 2 BC" (was "Q1 -1"), `yearWeek` "2 BC-W02", a date and the `date` and `datetime` formats
  "Jan 11, 2 BC" (was "Jan 11, 2", the same as 2 AD), as `yearMonth` already did ("Jan 2 BC")
  ([#225](https://github.com/eizedev/pivotkit/issues/225)).

### Fixed

- In a time zone other than UTC, an instant before 1 AD keeps its year (the zone's era is read; 2 BC
  became 2 AD), and a wall clock past what a `Date` holds is blank instead of a value that throws
  when shown ([#349](https://github.com/eizedev/pivotkit/issues/349)).
- `toCsv` and `toJson` write a date value before year 0 or after 9999 in its signed ISO form
  (`-000001-01-11`, was `00-1-01-11`), in the CSV with the formula guard
  ([#349](https://github.com/eizedev/pivotkit/issues/349)).
- A reader plugin's table built by hand (`columns`, `types`, `data`, `notes`) gets `rowCount`, `raw`,
  `detected` and `hints` from `readFile`, so `retype` works on it; a field given wrong, a note
  without a code or a field that throws is `INVALID_ARGUMENT` naming the plugin, and the table counts
  against `rows`, `columns`, `importCells` and `textLength`. `ReaderModule.read` returns the new type
  `PluginTable`, in which those four fields are optional
  ([#130](https://github.com/eizedev/pivotkit/issues/130)).
- The `week` and `yearWeek` groupings of the first days of the year -271820 (1 and 2 January,
  whose ISO week belongs to the year before, the first a `Date` holds) are their week instead of
  blank ([#97](https://github.com/eizedev/pivotkit/issues/97)).
- ISO dates with a year before 0 or after 9999 in ECMAScript's form (a sign and six digits,
  `"+010000-01-01"`) are dates, so a compare filter's day at the edge of the `Date` range, which
  `normalize` writes so, reads the same in a saved or shared view instead of reporting
  `filterCompareValue` ([#97](https://github.com/eizedev/pivotkit/issues/97)).
- The `yearWeek` grouping of the years 0 to 99 and before year 0 is the ISO week and its year (was
  1902-W02 for a day of the year 2, -1-W-98 for one of 2 BC; blank in the first year a `Date`
  holds), and the month grouping of the first month a `Date` holds no longer throws
  ([#225](https://github.com/eizedev/pivotkit/issues/225)).
- `toViewFile` leaves `source` out when it has no id, name or fields, instead of writing `{}`
  ([#276](https://github.com/eizedev/pivotkit/issues/276)).
- `isIdentifierName` splits a run of capitals before a word: `HTTPId` and `ABCId` are identifiers
  ([#281](https://github.com/eizedev/pivotkit/issues/281)).
- A filter or sort without a field reports "names no field" instead of "unknown field undefined"
  ([#284](https://github.com/eizedev/pivotkit/issues/284)).

## [0.6.0] - 2026-11-14

### Added

- `viewFromLayout(layout, description)`: a view from field names (rows, columns, values, groupings,
  filters, chart type, renamed fields) over describeSource's description, named as the report names
  groupings; `suggestLayout(description)`: a first layout with what each part took and why;
  `renameFields(view, map)`; `dateUnitFor(min, max)`, the unit `suggestDateUnit` takes for a span;
  `isIdentifierName`, `GROUPING_NAMES` and `groupingName`, which pivotkit-react's field list and
  labels now take from here ([#253](https://github.com/eizedev/pivotkit/issues/253)).
- `pivotkit-core/import`: `sourceIdOf(name, columns)`, `shownName` and `SHOWN_MAX`, the id a loaded
  file's views name it by (moved from pivotkit-react), so the command line names a file as the
  report does ([#253](https://github.com/eizedev/pivotkit/issues/253)).
- `REPORT_LABELS` and `reportLabels(locale)`: the report's own words per language (English and
  German), as pivotkit-react's report shows them; pivotkit-report writes them for its locale.
- `dataToCsv`, `dataToCsvBytes` and `dataToJson` in `pivotkit-core/export`: the data itself as a file
  to read again, every row with its values as they are and the fields under their own names, so a
  view file applies to it as it is (`pivotkit render <view> --data <file>` gives the report again).

### Changed

- An unknown aggregator named as other tools name it gets ours as the hint: `avg` and `mean`
  ("did you mean average?"), `cnt` (count), `total` (sum), `distinct` (countUnique), `stddev`
  (stdev); they are still refused. `describeSource` counts in the singular for one row or field
  ("1 row, 1 field").

## [0.5.0] - 2026-11-13

### Changed

- npm keyword `excel`, as the repository's topics.
- The chart writes its axes, legend and labels at 14 px (`DEFAULT_THEME.textSize`), the 14 px
  minimum, instead of ECharts' 12 px, and its layout measures them at that size, so labels slant,
  thin out or leave a small cell or ring a little sooner ([#221](https://github.com/eizedev/pivotkit/issues/221)). A host that wants the
  old size passes `theme: { textSize: 12 }`.
- `DEFAULT_THEME` holds pivotkit-react's light theme colours: the colour scale runs from light blue to
  blue (`["#eaf1fb", "#2a78d6"]`, was Excel's red, yellow, green, which said "low is bad" for a
  temperature or a cost), data bars `"#2a78d6"` (was `"#638ec6"`) ([#212](https://github.com/eizedev/pivotkit/issues/212)). A view's own
  colours and a `theme` passed to `toXlsx` are unchanged; a host that wants the old colours passes
  `theme: { colorScale: ["#f8696b", "#ffeb84", "#63be7b"], dataBar: "#638ec6" }`.
- Column subtotals are off by default (`totals.colSubtotals: false`); row subtotals and both grand
  totals stay on ([#156](https://github.com/eizedev/pivotkit/issues/156)). A view that names `colSubtotals` keeps it, and every view the UI saves,
  shares or stores names all four totals. A host's start view, a template or a view file written by
  hand without the key shows no column subtotals any more: add `totals: { colSubtotals: true }` to
  keep them. The exports follow the grid.
- The npm description names views as JSON files and the JSON export, as the README does ([#191](https://github.com/eizedev/pivotkit/issues/191)).
- The message of a file over a limit (`limitError`, `checkFileLimit`) ends "or a host can raise this
  limit" instead of naming the key a second time, so it fits a UI that reads files with limits of its
  own; the key stays in brackets: `"big.csv" has more than 1,000 rows (limits.rows): load a smaller
  extract of it, or a host can raise this limit` ([#185](https://github.com/eizedev/pivotkit/issues/185)).
- npm keywords `pivot-grid` and `pivottable`, the terms people search for ([#172](https://github.com/eizedev/pivotkit/issues/172)).
- **Breaking:** view version 2 ([#165](https://github.com/eizedev/pivotkit/issues/165)). Every filter
  has one shape, `{ field, type, ..., not, blanks }`: `not` inverts which items with a value it
  keeps, `blanks` (`"exclude"`, the default, `"include"`, `"only"`) alone decides the blank items.
  The types are `in` (was `include` and `exclude`), `blank` (new), `text` (was `label`: `on` the
  value or the label, `match` with case and whitespace, default insensitive and collapsed),
  `compare`, `relative`, `top` and `value`; `!=`, `notBetween`, `notEquals` and `notContains` are
  written as the positive operator with `not: true`. `migrate()` brings every version-1 view to
  version 2 with the same result; a view without a version is read as version 1. One exception: in
  a runtime whose default locale is Turkish, Azeri or Lithuanian, a version-1 label filter with an
  "I" may keep other items, since version 2 folds case without the runtime's locale. A host that
  reads normalized `include`, `exclude` or `label` filters, or `CATALOG.labelOps` and
  `CATALOG.valueOps` (now `textOps` and `compareOps`), must read the new shape; a host that
  overrides the texts of the issue codes `filterLabelOp`, `filterCompareField` and
  `filterRelativeField` uses `filterTextOp` and `filterFieldType`.
- **Breaking:** `validate()` returns `{ valid, errors, warnings }`. `valid` is true without errors
  (warnings do not count), and `errors` holds the errors alone: the warnings moved to `warnings`. A
  host that read `errors` as everything wrong reads both.
- Each filter type works on the field types of the field-type matrix (`CATALOG.filterFields`):
  another is the issue `filterFieldType` with the type that fits.
- A key inside a part of a view (a value, a filter, a sort, the chart, totals, formatting, a grouping)
  that this version does not know is reported as a warning `unknownKey`; it was dropped without a word.
- A filter or sort item longer than 10,000 characters is the error `itemTooLong` and left out; it
  was cut to 10,000 characters without a word.
- `VIEW_FILE_VERSION` is 2 and `VIEW_FILE_SCHEMA` names `view-file-2.json`; files and links of format
  version 1 are read as before.

### Added

- `ChartTheme.textSize` and `DEFAULT_THEME.textSize` (14): the font size of a chart's text but the
  title, written on every axis label, the legend and the labels; `chartThemeFrom` reads it from
  `--pk-chart-text-size` in px. The layout functions of `pivotkit-core/chart` take the size as
  `fontSize`, and `categoryLabelWidth(names, fontSize)` is exported ([#221](https://github.com/eizedev/pivotkit/issues/221)).
- `chartThemeFrom` reads the chart title's size (`--pk-chart-title-size` in px, `ChartTheme.titleSize`,
  default `DEFAULT_THEME.titleSize` 16) and a workbook's colours (`colorScale` from `--pk-scale-low`,
  `--pk-scale-mid` and `--pk-scale-high`, `dataBar` from `--pk-chart-1`), so its result also serves
  `toXlsx`. `decorateOption` takes the corners of bars and pie slices from `--pk-radius-chart` in px
  (a heatmap's cells three quarters of it; default `DEFAULT_THEME.markRadius` 4) and the tooltip's
  from `--pk-radius-card` (default `DEFAULT_THEME.cardRadius` 8) ([#216](https://github.com/eizedev/pivotkit/issues/216)).
- `ChartTheme.strongWeight` ([#201](https://github.com/eizedev/pivotkit/issues/201)): the font weight of a chart's title and group labels
  (default 600, `DEFAULT_THEME.strongWeight`); `chartThemeFrom` reads it from `--pk-weight-strong`, so
  a host's font weight reaches the chart.
- `chartPlan(view, data)`, `swapAxes(view)` and `chartThemeFrom(style)`: what a chart draws for a
  view (an automatic chart's type, rows and columns swapped for dates on Columns), a view with Rows
  and Columns swapped, and a chart's colours from the `--pk-*` tokens of any style. They were
  pivotkit-react's; pivotkit-report draws the same chart in an SVG and a printed report
  ([#165](https://github.com/eizedev/pivotkit/issues/165)).
- `pivotkit-core/chart`: `decorateOption` (a report's marks on the chart's option: theme colours,
  rounded bars, the axis labels laid out for the chart's size) and the label layout functions, moved
  from pivotkit-react, which adds its DOM tooltip
  ([#165](https://github.com/eizedev/pivotkit/issues/165)).
- `scaleColor` in `pivotkit-core/export`: the colour of a colour scale at a point, as the grid
  computes it ([#165](https://github.com/eizedev/pivotkit/issues/165)).
- The error code `INVALID_TEMPLATE` for a print template pivotkit-report refuses
  ([#165](https://github.com/eizedev/pivotkit/issues/165)).
- `closest(name, candidates)` and `HINT_LIMITS`: the bounded "did you mean" of the view's hints, for
  pivotkit-report's template check and pivotkit-cli's options. An unknown view key that other pivot
  tools use (`columns`, `measures`, `filter`) names the view's own (`cols`, `values`, `filters`); a
  filter without a type lists the types ([#165](https://github.com/eizedev/pivotkit/issues/165)).
- Relative date ranges ([#165](https://github.com/eizedev/pivotkit/issues/165)): `direction` (`last`,
  `next`, `this`, `before`), `calendar` (whole units, or rolling from now), `includeCurrent`, the
  units `hour`, `week` and `quarter` besides `day`, `month` and `year`, and `anchor` `"first"` or a
  date of its own besides `"today"` and `"latest"`. A view's `formatting.weekStart` (1 Monday, the
  default, to 7 Sunday) starts its weeks. `relativeDateRange` takes the same options; a bound that is
  not at midnight is written to the minute, and `"before"` has `from: null` (its type is
  `string | null`). Normalized relative filters write every key. New issue code
  `filterRelativeDirection`; `CATALOG.relativeDirections`.
- A comparison of dates has a `precision`: `year`, `quarter`, `month`, `day` (the default) or `hour`;
  both sides are taken as the start of their unit. A top N has `ties`: `first` (the default, as it
  was) or `all` (every item tied at the cut stays). New issue codes `filterPrecision` and
  `filterTies`; `CATALOG.comparePrecisions` and `CATALOG.topTies`.
- `foldText(text, match?)` and `MATCH_DEFAULTS`: the one way text is compared, case-insensitive
  without the runtime's locale and with every run of whitespace (a no-break space U+00A0 among them)
  as one space ([#159](https://github.com/eizedev/pivotkit/issues/159)).
- Every issue carries a `severity`: `"error"` (the part is left out or replaced by its default) or
  `"warning"` (used as written, but maybe not what was meant). `VIEW_ISSUES` gives each code's
  severity and whether the view's JSON Schema refuses it; `VIEW_ISSUE_CODES` lists its codes.
- "Did you mean": an unknown field, aggregator, filter type, operator, unit or key has
  `params.suggestion`, the closest known name (edit distance, bounded); a version-1 operator in a
  version-2 view names the version-2 operator to write with `not: true`.
- The warning `itemCase`: a text item of a filter that is no item of the data, but differs from one
  only in case or whitespace, names the data's item.
- New issue codes `filterFieldType`, `filterTextOp`, `filterMatch`, `filterNot`, `filterBlanks`,
  `itemTooLong`, and the warnings `blanksUnspecified` and `filterEmpty`, which `validate()` gives.
- The issues of one view are capped: at most 100 of one code and 1,000 in all (`ISSUE_CAP`); the rest
  are counted in one last warning `tooManyIssues`.
- Limits `textValue` (1,000 characters of a text filter's text, which was fixed), `srcParams` and
  `srcParamLength` (a link's data source parameters), and `OUTSIDE_LIMITS` (`{ filters: 50, json:
  1000000 }`) with `outsideLimits(limits)`: the tighter limits of a view from a link, pasted JSON, an
  API or an LLM.
- The JSON Schema of a view of version 2, `pivotkit-core/schema/view-2.json` (published at
  `https://pivotkit.eize.dev/schema/view-2.json`), built from the engine's tables; it refuses every
  case of an issue code whose `VIEW_ISSUES[code].schema` is true. A filter is checked against the
  schema of its `type` alone, so a validator's errors are about that type.
- View file format version 2 ([#165](https://github.com/eizedev/pivotkit/issues/165)): `toViewFile`
  writes it, with `source.params` (a report's parameters: opaque text by name, within
  `LIMITS.srcParams` and `srcParamLength`), and its schema `pivotkit-core/schema/view-file-2.json`
  (`VIEW_FILE_SCHEMA`), built from the engine's tables like `view-2.json`; `fromViewFile` reads
  version 1 and 2 and says which (`formatVersion`). pivotkit 0.4 refuses a file or link of version 2
  as newer, so a version-2 view is never read as version 1.
- `readViewLink(hash, key, { allowParams })` in `pivotkit-core/link`: the view of a page's fragment
  with its name and `src` (`{ id, params }`, only the parameters the host allows by name), for a page
  that is not a pivotkit report. `linkParam`, `linkFragment` and `withLinkFragment` (the fragment
  without fflate, in the main entry too). Every issue of `decodeViewLink` has a `code` of
  `LINK_ISSUE_CODES`.
- `describeSource(data)` and `describeView(view, schema)`: plain, structured summaries of a data set
  (each field's type, items, blanks, range, the aggregators and filter types that work on it) and of
  a view (its parts with one short English text each, and `validate()`'s errors and warnings), for a
  log, an approver or an LLM.
- `computePivot`'s result has `filters`: per filter of the view `{ field, type, kept }`, the source
  rows left after it, counted as the filters apply.

### Fixed

- Date groupings along the time line keep the years 0–99 and dates before year 1: Month labels
  name the era, Quarter labels keep Q1–Q4 before year zero; tables, charts and exports alike
  ([#162](https://github.com/eizedev/pivotkit/pull/162)).
- `toCsv`, `toCsvBytes`, `rowsToCsv`, `toTsv`, the copies and `toXlsx` leave out the characters that change the
  direction of text (U+061C, U+200E, U+200F, U+202A to U+202E, U+2066 to U+2069), as the import does:
  in rows a host passed in, `invoice\u202Etxt.exe` read as another name, and a control before `=` hid
  a formula from the leading `'`. The CSV's formula guard also looks past invisible characters (a
  zero-width space, a soft hyphen, a word joiner, a C1 control) before `=`, `@`, `+` and `-`.
- `toXlsx`: a row label merged over its group's rows sits at their top, as in the report; Excel drew
  it next to the group's last row ([#212](https://github.com/eizedev/pivotkit/issues/212)).
- A file name longer than 256 UTF-16 code units is cut before a character outside the BMP (an
  emoji), not in the middle of it; the source id of such a file changes
  ([#133](https://github.com/eizedev/pivotkit/issues/133)).
- `toGrid` without values: no empty data column when there are no column fields either, so fields in
  Rows alone are a table of their labels ([#155](https://github.com/eizedev/pivotkit/issues/155)); no subtotal or grand total row or column, since it
  would have no number, and with fields in Columns alone the only row is no "Grand Total" ([#156](https://github.com/eizedev/pivotkit/issues/156)). The exports (CSV, TSV, XLSX, JSON) follow the grid.
- A group with a single child has no subtotal row or column: it only repeated the child. The group
  keeps its toggle ([#156](https://github.com/eizedev/pivotkit/issues/156)).
- `options.limits` given as an array (`[]` was taken as no limits) is refused with `INVALID_OPTION`
  ("options.limits must be an object"), as any other value that is not an object.

## [0.4.0] - 2026-11-11

### Added

- Columnar data ([#44](https://github.com/eizedev/pivotkit/issues/44)): `encode` takes
  `{ columns, types, data }`, one array per column (a typed array too), besides an array of objects;
  no object per row is built. Its `types` name a column's type by position; `options.types` wins.
  A wrong shape throws `INVALID_ARGUMENT` that says what is wrong; `limits.rows` caps the length. The
  type `ColumnarData`.
- The entry point `pivotkit-core/import` ([#44](https://github.com/eizedev/pivotkit/issues/44)):
  `readFile` reads CSV, TSV, text and JSON files into a table that is `encode`'s columnar input, in
  the browser or in Node. Encoding from a byte order mark, else strict UTF-8, else Windows-1252; the
  separator from Excel's `sep=` line or the first lines; quotes with separators and line breaks; a
  title block above the header skipped; column names cleaned, empty ones numbered and repeated ones
  counted; control and direction characters removed; types inferred (dates before numbers, German and
  English numbers per column, a leading zero or more than 15 digits keeps text); `notes` for what was
  read how and what changed; `retype` changes column types from the values as read. The readers load
  on demand; the main entry does not load them.
- Reader plugins, contract version 1: `validatePlugin`, `readerFor`, `loadReader`,
  `PLUGIN_API_VERSION`, the built-in `csvReader` and `jsonReader`, and the helpers a plugin builds its
  table with (`createTable`, `bytesOf`, `readOptions`, `fileName`, `fileError`, `limitError`,
  `checkFileLimit`, `dateToIso`, `noteMessage`). The first plugin is the new package `pivotkit-xlsx`.
- Limits for loading files: `fileBytes` (checked before a byte is read), `columns`, `importCells`,
  `textLength`, `archiveEntries` and `unpackedBytes`; a limit names the file in its message and in
  `details.file`.
- The error code `INVALID_FILE` for a file that cannot be read, with `details.reason` and
  `details.file`.

## [0.3.0] - 2026-11-09

### Added

- A `relative` filter takes `anchor`: `"latest"` counts the last N years, months or days back from
  the latest date of the field's data (a grouping's source dates) instead of today, for data that
  end before today; `"today"` is the default and is not written. `relativeDateRange()` takes the same
  `anchor` with `latest`, the data's latest date; `CATALOG.relativeAnchors` lists both. An anchor
  that is neither is the new issue code `filterRelativeAnchor`, and the filter is left out.
- A `compare` filter on a date grouping takes a calendar day as its value (`"2025-01-01"`): the
  grouping is then compared by its source dates, not its key, so `between "2025-01-01" and
  "2025-12-31"` on a month-of-the-year grouping keeps the rows of 2025 (the Filter level's Years
  combined). A day and a key in one comparison is `filterCompareValue`.
- The view file's JSON Schema describes `anchor` of a `relative` filter.
- Two filter types ([#89](https://github.com/eizedev/pivotkit/issues/89)): `compare` compares the
  item itself (`=`, `!=`, `>`, `>=`, `<`, `<=`, `between`, `notBetween`): a number, a date by its
  calendar day (`"2022-03-01"`) or a grouping's key (year `2022`, month `202503`), so "from 2022"
  keeps the years from 2022 on; `relative` keeps the dates of the last N years, months or days,
  today's included, and on a date grouping filters its source dates. Today is `computePivot`'s new
  option `now` (default the current time), read in the data's time zone, never the machine's; beyond
  what a `Date` holds it throws `INVALID_OPTION`. A date's `compare` value beyond that range is the
  issue `filterCompareValue`, as any other value that is no calendar day.
  `normalize()` reports the new issue codes `filterCompareField`, `filterCompareValue`,
  `filterRelativeField`, `filterRelativeUnit` and `filterRelativeCount`. pivotkit-core 0.2.0
  reports both types as unused parts (`unknownFilterType`) and leaves them out.
- `relativeDateRange(unit, count, { now, timeZone })`: the days a relative range keeps
  (`{ from: "2022-01-01", to: "2026-12-31" }`), for a UI's "last 5 years (2022–2026)"; `null` for a
  range that leaves what a `Date` holds.
- `CATALOG.relativeUnits` and `CATALOG.relativeMaxCount` (500, so a range stays after year 1).
- `fieldItems()` items have `kept`: whether the field's own rules on items keep the item (for a UI's
  pick list next to the rules); option `now` for relative ranges.
- The view file's JSON Schema (`schema/view-file-1.json`) describes the view's `filters`: each
  filter's field and type (the known types listed, any other text valid, as a reader reports it as
  unused) and the parts of the two new types. `formatVersion` stays 1.

## [0.2.0] - 2026-11-08

### Added

- Every issue of `normalize()`, `migrate()`, `validate()` and `computePivot()` has a `code` (one of
  the new export `VIEW_ISSUE_CODES`, such as `"unknownField"` or `"colorScaleColors"`) and, where a
  text needs them, `params` (`field`, `value`, `agg`, `type`, `max`, `zone`; a value from the view at
  most 100 characters), so a UI can say each one in its own words
  ([#56](https://github.com/eizedev/pivotkit/issues/56)). The English `message` stays as it was. New
  type `IssueParams`.

### Changed

- The README, the package's page on npm, is a short landing page: what pivotkit-core is, one screenshot,
  install, one example and a table of links into the
  [documentation site](https://pivotkit.eize.dev/), which holds the details.

### Fixed

- `normalize()` reads a colour scale with an empty `colors` list as the theme's scale without an
  issue. normalize writes that list itself, so a normalized view with a colour scale in the theme's
  colours (kept by the UI, in a link or a view file) reported "values[0].conditional.colors" as a
  part that was not used.

## [0.1.0] - 2026-11-07

First release.

### Added

- Templates, the entry point `pivotkit-core/templates`: `parseTemplates(list)` reads a list (or its
  JSON text) of view files, templates `{ name, view }` and bare views with a `name` as
  `{ templates, issues }` without throwing (text and entries capped by `TEMPLATE_LIMITS`, own
  properties only, names and descriptions plain text); `templatesFromSchema(doc, { schema })` reads
  pivotkit's own extension `x-pivotkit-views` of a named schema (or a local `$ref`) or of the
  document's root, local references only, nothing fetched. `TEMPLATES_EXTENSION` names it.
- `pivotkit-core/export` exports source rows and copies the grid: `rowsToCsv`, `rowsToCsvBytes` and
  `rowsToXlsx` write rows of the data (a drill-down's rows behind a value, by their positions from
  `cellRows`) with a header of display names, each value as a drill-down panel shows it (the field's
  format, up to 6 decimals, the date's day), through the grid's writers (formula guard, typed cells,
  frozen header); rows x columns count against `limits.cells`. `toTsv(grid)` is the grid as the table
  shows it, tab-separated for the clipboard (also `toTsv(rows)` for rows of display texts), and
  `toJson(grid)` the grid's data as JSON (`rowHeaders`, `columns`, `rows` with labels, raw values and
  `collapsed` for a collapsed group). The formula guard of the CSV and TSV leaves numbers as every
  locale writes them alone: group separators `'` and `’` (de-CH), a space before `%`, a currency
  symbol before or after.
- The view file's JSON Schema ships in the package: `pivotkit-core/schema/view-file-1.json` (the same
  bytes the site publishes at https://pivotkit.eize.dev/schema/view-file-1.json); `toViewFile`'s
  `meta.schemaUrl` writes another `$schema` (a host's own copy) or, `null`, none.
  `formatVersion` must be the integer 1: any other value is refused, never read as 1.
- The view file: `toViewFile(view, meta, { link })`, `fromViewFile(input, { data, sourceId })`,
  `viewFileText`, `viewFileName`, `viewFileFields` and `VIEW_FILE_FORMAT`, `VIEW_FILE_VERSION`,
  `VIEW_FILE_SCHEMA`, `VIEW_FILE_LIMITS`: a view with its name, description, source (id, name, the
  fields it uses with their types), generator and an optional `createdAt` as one JSON document
  (`"format": "pivotkit-view"`, `formatVersion` 1, canonical key order, `<slug>.pivotkit.json`), its
  link profile, and a reader that never throws, ignores unknown keys, refuses a newer format or view
  version, caps sizes, reads own properties only, keeps names as plain text and says whether a view
  fits the data. The JSON Schema is published at https://pivotkit.eize.dev/schema/view-file-1.json.
- `pivotkit-core/link`: `encodeViewLink(view)` and `decodeViewLink(text)`, a view as a short link
  text (`1.` and its JSON deflated with fflate, base64url) and back; decoding never throws, caps the
  text (`LINK_LIMITS.text`, 32,000 characters) and the inflated view (`LINK_LIMITS.json`, 1,000,000)
  while inflating (1 KiB of input at a time, it stops at the cap), an empty payload is damaged, and returns `{ view, issues }` for `normalize()`.
- The chart type `"auto"`, the view's default (also for a view without `chart.type`): the data
  decides, lines when a date or a grouping of one along the time line (not weekday, hour, month of year) is on Rows, else bars; `autoChartType(view, data)`
  says which, `toEChartsOption()` draws it. Any other type is one the user chose. A pie's or donut's
  share is written as the locale writes a percentage ("35.7%", "35,7 %"); a heatmap's colour scale
  writes its ends in the value's number format.
- The view's chart has display settings: `valueLabels` (`auto`, `off`, `value`, `percent`, `both`),
  `legend` (`auto`, `bottom`, `right`, `off`), `title`, `smooth`, `axisLabels` (`auto`, `all`, `nth`)
  `groupLabels` (`auto`, `on`, `off`) and `labelPosition` (`outside`, `inside`: where a pie or a donut
  writes its labels), normalized against fixed lists (`CATALOG.chartValueLabels`,
  `chartLegends`, `chartAxisLabels`, `chartGroupLabels`, `chartLabelPositions`); `toEChartsOption()` draws them (title, legend placement and
  room, value labels, smooth lines, and with two or more row fields a second category axis with the
  outer field's items as group labels), and `toSeries()` gives `categoryLevels`.
- `fieldDefaultsFromSchema(schema, { schema })`: display names, descriptions, https links, column
  types and item orders of a row's fields from a JSON Schema or an OpenAPI 3 / Swagger 2 document
  (`title`, `description`, `externalDocs.url`, `type` and `format`, `enum`), as `{ defaults, issues }`;
  local `$ref`s only, each read once, `allOf` merged, nothing fetched or run, every size capped
  (`SCHEMA_CAPS`), what could not be read listed in `issues`; bidi controls and zero-width characters
  removed from the texts.
- `labels.fields` and `fieldLabel(field, labels)`: display names of fields in the grid's corner
  headers, the value names, the chart's series names and the exports; views keep the field names.

- `suggestDateUnit(data, field)`: the date grouping for a date field from the span of its values (day,
  month, quarter or year), so a UI can group a date as soon as it is placed.
- `toSeries()` and `toEChartsOption()` take `maxCategories`; `toSeries()` reports `categoryCount`;
  `toEChartsOption()` takes `series`, the `toSeries()` result the caller has already.
- `CATALOG.commonAggregators`, `CATALOG.timelineUnits` and `CATALOG.cyclicUnits` for a UI's menus.
- `DEFAULT_LABELS.showAsName` and `DEFAULT_LABELS.showAs`: a value shown as a calculation is named
  after it ("% of grand total of Sales").
- `fieldItems(data, field, { view, locale, labels, limits })`: the distinct values of a field, a derived
  field of the view too, with label and row count in the table's label order, for a filter list.
- `encode()`: typed columnar encoding (string, number, boolean, date including ISO strings) with Int32
  codes, dictionaries and Float64 measures; column names matched case-insensitively, colliding
  spellings listed in `data.issues`; `inferNumbers` turns numeric text into numbers, and
  `schema.fields[i].detected` shows when a text column holds only numbers.
- Time zones: Date objects and ISO strings with an offset are read at the wall clock of
  `encode(rows, { timeZone })`, default `"UTC"`, any IANA zone or `"local"`; the zone is recorded in
  `data.timeZone`, `result.timeZone` and `grid.timeZone`, and a view can carry `formatting.timeZone`.
- The view object (version 1) with `normalize()`, `validate()` and `migrate()`: rows, columns, values
  with format, "show values as" and conditional formatting, filters (include, exclude, label,
  top/bottom N, value conditions), derived fields (date grouping, number bins), sort, totals, collapsed
  groups, display, chart, locale and time zone. A view cannot run code; a newer view version is refused.
- `computePivot()` with Excel PivotTable semantics: count, countUnique, listUnique, sum, average,
  median, min, max, stdev, stdevp, var, varp, first, last; subtotals and grand totals; eleven "show
  values as" calculations; `findNode()` and `cellRows()` for drill-down.
- `toGrid()`: header and body rows with merges, totals, formatted text, toggles and conditional
  formatting; a single value's name is one header cell over all of its columns. Number ranges whose
  bounds are all whole numbers between -9,999 and 9,999 (years) are labelled without thousands
  separators ("1900 – 1910").
- `toSeries()` and `toEChartsOption()` for bar, stacked bar, line, area, pie (a whole circle,
  `DEFAULT_THEME.pieRadius`), donut (a ring, `donutRadius`, chart type `"donut"`) and heatmap; a heatmap's
  empty cells show the background (no split areas, which ECharts paints light grey in every theme)
  and its x axis names every column.
- `pivotkit-core/export` with `toXlsx()`, `toCsv()` and `toCsvBytes()`: workbook with typed cells,
  number formats that show cells as the grid does, merged headers, bold totals, frozen panes, column
  widths and native colour scales and data bars, every number with full precision; CSV with the grid
  locale's separator and a guard against formula injection, a percent and a "show values as" value
  as the table shows them (rounded to their format's decimals, a percent in percent with a `%`),
  other numbers with full precision.
- `LIMITS` and `options.limits`: besides the view limits, `rows` for `encode()`; `work` for the cell
  updates of `computePivot()` (computed before it starts, a median or unique count 10 times) and
  `groups` and `pivotCells` for its key trees and cells (counted while they grow); `cells` for the
  dense `toGrid()` and `toSeries()` (counted before allocating) and `cacheEntries` for the bounded
  cache of derived columns and sort orders. The defaults are sized for a browser tab: `rows`
  1,000,000, `work` 100,000,000, `groups` 500,000, `pivotCells` 2,000,000, `cells` 2,000,000,
  `cacheEntries` 16, 8 fields per axis (`axisFields`) and 16 values (`values`); the core README says
  what each one counts and why. `AGGREGATORS` entries say `keepsValues` when they store a value per
  row.
- `PivotkitError` with the codes `INVALID_ARGUMENT`, `INVALID_OPTION` and `LIMIT_EXCEEDED`.
- `CATALOG` and `aggregatorsFor()` for a UI's menus; `DEFAULT_LABELS`, `DEFAULT_THEME`.
- `createHistory()` for undo, redo and reset; generated TypeScript declarations; a benchmark script.
- A custom sort order: `sort: [{ field, by: "custom", items: [...] }]` puts the listed items first in
  their order and the others after them by label, like Excel's custom lists; `order: "desc"` reverses
  both.
- `result.hasRows(row, col)` and `hasRows` on the grid's value cells: whether any source row is behind
  a cell, so a UI can leave a blank cell without rows unclickable.
- `grid.showAs`: per value its "show values as" type, or null.

[Unreleased]: https://github.com/eizedev/pivotkit/compare/pivotkit-core@0.20.0...HEAD
[0.20.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-core@0.19.0...pivotkit-core@0.20.0
[0.19.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-core@0.18.1...pivotkit-core@0.19.0
[0.18.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-core@0.18.0...pivotkit-core@0.18.1
[0.18.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-core@0.17.0...pivotkit-core@0.18.0
[0.17.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-core@0.16.1...pivotkit-core@0.17.0
[0.16.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-core@0.16.0...pivotkit-core@0.16.1
[0.16.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-core@0.15.1...pivotkit-core@0.16.0
[0.15.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-core@0.15.0...pivotkit-core@0.15.1
[0.15.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-core@0.14.0...pivotkit-core@0.15.0
[0.14.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-core@0.13.0...pivotkit-core@0.14.0
[0.13.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-core@0.12.1...pivotkit-core@0.13.0
[0.12.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-core@0.12.0...pivotkit-core@0.12.1
[0.12.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-core@0.11.0...pivotkit-core@0.12.0
[0.11.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-core@0.10.0...pivotkit-core@0.11.0
[0.10.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-core@0.9.0...pivotkit-core@0.10.0
[0.9.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-core@0.8.0...pivotkit-core@0.9.0
[0.8.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-core@0.7.0...pivotkit-core@0.8.0
[0.7.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-core@0.6.1...pivotkit-core@0.7.0
[0.6.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-core@0.6.0...pivotkit-core@0.6.1
[0.6.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-core@0.5.0...pivotkit-core@0.6.0
[0.5.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-core@0.4.0...pivotkit-core@0.5.0
[0.4.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-core@0.3.0...pivotkit-core@0.4.0
[0.3.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-core@0.2.0...pivotkit-core@0.3.0
[0.2.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-core@0.1.0...pivotkit-core@0.2.0
[0.1.0]: https://github.com/eizedev/pivotkit/releases/tag/pivotkit-core@0.1.0
