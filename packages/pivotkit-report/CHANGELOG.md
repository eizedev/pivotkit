# Changelog

All notable changes to `pivotkit-report` are documented in this file. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this package adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.16.0] - 2027-01-02

### Changed

- Depends on `pivotkit-core` `^0.20.0` (was `^0.19.0`).
- The grid lines and the axis line of a chart have the shared standard's greys, and the shadow of the tooltip is neutral
  ([#1911](https://github.com/eizedev/pivotkit/issues/1911)).

## [0.15.0] - 2026-12-31

### Changed

- Depends on `pivotkit-core` `^0.19.0` (was `^0.18.0`).
- New default colours for the chart's series, the heatmap and data bars, in `LIGHT_TOKENS` and
  `DARK_TOKENS`, and four more series: `--pk-chart-9` to `--pk-chart-12`. A host with only eight of its
  own sees these from the ninth series on. A host's own tokens win as before. [Upgrading](https://github.com/eizedev/pivotkit/blob/a8adfeabea143dc9598a6869fbd7a1e3cd21b5c6/docs/getting-started/upgrading.md?plain=1#L124) has the former values ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).
- New default surfaces, texts and lines in `LIGHT_TOKENS` and `DARK_TOKENS`. The dark theme is a neutral
  grey instead of a bluish one ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).
- Data bars without a colour of their own take the colour of an amount, `--pk-heat-high`, instead of
  `--pk-chart-1`, in HTML and Excel. A host that set `--pk-chart-1` for them sets `--pk-heat-high` too ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).
- Treemap: a tile keeps its colour, and its text is light or dark, whichever reads on it. Before, the
  text was white and a light tile was drawn darker. A host that sets `--pk-chart-tile-text` or
  `--pk-chart-tile-contrast` keeps the former look; neither has a default any more ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).
- The built-in colour scales have new colours, in light and dark tones of their own. A view that stores
  the former ones is drawn in the new ones. Other colours stay as they are on the page ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).
- Excel: a colour scale, also one of your own, has the light tones of the report on white, so black
  numbers read on them. Before, it had the full colours ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).

### Fixed

- HTML: data bars without a colour of their own have the dark theme's colour on a dark screen. Before, they
  had the light one there ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).
- Treemap: a line break in a name is a space on its tile. It took the value's place
  before ([#1910](https://github.com/eizedev/pivotkit/pull/1910), thanks @9jaDevo).
- Excel: the middle colour of a scale of three stands halfway between the smallest and the largest value,
  as in the report. It stood at the median before ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).

## [0.14.0] - 2026-12-29

### Added

- With `env.countShownZeros`, `render_view` returns the number of values rounded to zero as
  `shownZeros`, for CSV and JSON with `numbers: "shown"` ([#1691](https://github.com/eizedev/pivotkit/issues/1691),
  [#1702](https://github.com/eizedev/pivotkit/pull/1702), thanks @KirDE).
- An operation can declare its server conflicts by code and reason in `conflicts`
  ([#1423](https://github.com/eizedev/pivotkit/issues/1423),
  [#1743](https://github.com/eizedev/pivotkit/pull/1743), thanks @KirDE).
- `render_view` returns the number of cut Excel cells alongside the file as `cellsCut`
  ([#1685](https://github.com/eizedev/pivotkit/issues/1685),
  [#1710](https://github.com/eizedev/pivotkit/pull/1710), thanks @KirDE).

### Changed

- Depends on `pivotkit-core` `^0.18.0` (was `^0.17.0`).

### Fixed

- Counting values rounded to zero in an inline CSV no longer needs room for a second export
  as JSON ([#1691](https://github.com/eizedev/pivotkit/issues/1691),
  [#1702](https://github.com/eizedev/pivotkit/pull/1702), thanks @KirDE).
- HTML reports name the time zone of the generated time in the details and in `{{generated}}`.
  The date has the style of **Data as of**, so a German report shows "13. Nov. 2026, 11:00 MEZ"
  instead of "13.11.2026, 11:00"
  ([#1772](https://github.com/eizedev/pivotkit/pull/1772), thanks @KirDE).
- In a chart with grouped bars, labels of high and low points use the drawn bar positions, as on
  screen ([#954](https://github.com/eizedev/pivotkit/issues/954),
  [#1735](https://github.com/eizedev/pivotkit/pull/1735), thanks @KirDE).
- Treemap tiles measure text in the chart's font in SVG charts. Narrow tiles keep a
  shorter name or the full value where it fits
  ([#955](https://github.com/eizedev/pivotkit/issues/955),
  [#1739](https://github.com/eizedev/pivotkit/pull/1739), thanks @KirDE).
- SVG charts use the text widths from ECharts to fit the labels of reference lines and high and
  low points when the renderer provides `Model` ([#955](https://github.com/eizedev/pivotkit/issues/955),
  [#1748](https://github.com/eizedev/pivotkit/pull/1748), thanks @KirDE).
- HTML and SVG leave out the direction characters U+206A to U+206F, as pivotkit-core's exports do
  ([#1600](https://github.com/eizedev/pivotkit/pull/1600), thanks @KirDE).

## [0.13.0] - 2026-12-28

### Added

- `render` of a workbook adds the warning `cellsCut` when texts are longer than the 32,767 characters of an
  Excel cell. `csv` has them whole ([#1563](https://github.com/eizedev/pivotkit/issues/1563)).

### Changed

- Depends on `pivotkit-core` `^0.17.0` (was `^0.16.1`).
- The HTML report and print use the host's `--pk-space-*` lengths for margins, padding and gaps.
  Without them the spacing stays as it was
  ([#1447](https://github.com/eizedev/pivotkit/issues/1447),
  [#1595](https://github.com/eizedev/pivotkit/pull/1595), thanks @KirDE).

### Security

- This release fixes a vulnerability. Update every pivotkit package you use. Details:
  [security advisory](https://github.com/eizedev/pivotkit/security/advisories/GHSA-w7qv-76v5-wjqp).

## [0.12.1] - 2026-12-27

### Changed

- Depends on `pivotkit-core` `^0.16.1` (was `^0.16.0`).

### Security

- This release fixes a vulnerability. Update every pivotkit package you use. Details:
  [security advisory](https://github.com/eizedev/pivotkit/security/advisories/GHSA-r64w-5r7h-rfjv).

## [0.12.0] - 2026-12-23

### Added

- `render` takes `formulaGuard: false` for `csv`: every text as it is, for a database or another program
  ([options](https://pivotkit.eize.dev/reference/report/)).

### Changed

- Depends on `pivotkit-core` `^0.16.0` (was `^0.15.1`).
- **Breaking:** a number item in the headings and the chart of every format but `xlsx` has the locale's decimal mark:
  `1234,5` for `de-DE`, not `1234.5`. A list of distinct numbers has `; ` between its items there
  ([pivotkit-core's changelog](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-core/CHANGELOG.md),
  [upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141), [#1481](https://github.com/eizedev/pivotkit/issues/1481)).
- The HTML report's chart is dark on a dark screen, like the table next to it. The file holds the
  chart twice, in the light and in the dark colours, so it is larger by about the size of the chart.
  The dark chart takes `darkTokens`, a print template's own dark colours and the dark colour of a
  `colorMap` pair. Paper, a PDF and the SVG stay light. A template without `{{style}}`, or with a
  root that pins light, gets the light chart only
  ([#988](https://github.com/eizedev/pivotkit/issues/988),
  [#989](https://github.com/eizedev/pivotkit/pull/989), thanks @harshita-jangra).
- **Brand colours in the dark chart:** set them for a dark screen too. Colours that stand only in
  `tokens` or in a template's plain `:root` rule reach the light chart. The dark one takes the default
  dark colours, as the dark table does. Set yours in `darkTokens`, or in the template's rule for a
  dark screen ([dark mode](https://pivotkit.eize.dev/reference/print-template/#dark-mode)).
- A print template's `@media` and `@layer` rules may nest up to 64 levels. A deeper one is
  `LIMIT_EXCEEDED` with `details.limit` `templateNesting`.

### Fixed

- The operations list at most 100 `itemUnknown` findings, as of every other code; `tooManyIssues` counts
  the rest.
- The finding `itemUnknown` is quick for a field with a thousand texts of more than 16,383 characters.
- `cleanSvg` takes `url(#id)`, colour functions and the likes of `calc()` in an attribute, and refuses
  every other CSS function, CSS escapes and comments. The charts pivotkit draws are the same
  ([report](https://pivotkit.eize.dev/reference/report/#the-chart-as-svg)).
- A chart's SVG leaves out U+FFFE, U+FFFF and half a surrogate pair in a text of the data. A browser
  showed no picture of an SVG with one. Emoji stay.
- The details below the table are printed as large as the table (`--pk-print-size`, 10 pt, or
  `--pk-print-small`, 7 pt, for more than 16 columns), not larger ([#1492](https://github.com/eizedev/pivotkit/issues/1492)).
- The format `csv`: a file of one column has a value that holds a comma, a semicolon, `|` or a tab in
  quotes, such as `"1,5"` ([upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141)).

### Security

- A front end of your own that runs `OPERATIONS` for callers who may not see every field's values must set
  `env.exposesItems` from this version on. `exposeFindings` on the result is not enough: the number of
  findings left out told whether a value is in the data. Without `env.exposesItems`, the operations look
  up the items of every field, as before. With `pivotkit-server/policy` it is
  `(field, code) => exposesItems(policy, field, code)`, `policy` with the data's statistics (`withStats`).
  A front end that calls `render` itself passes the new option `itemHints`. pivotkit-server and
  pivotkit-mcp set it from 0.13.0 on ([upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141)).
- The format `csv` could start a formula in a spreadsheet that splits at
  another separator than the file's. Text gets a `'` there now, after a comma, a semicolon, `|` or a
  tab. The fix is in pivotkit-core
  ([its changelog](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-core/CHANGELOG.md),
  [what is guarded](https://pivotkit.eize.dev/security/#exports)).
- The check of a print template reads comments, `<template>` and `<svg>` as a browser does. A placeholder
  behind an unusual construct such as `<!-->` could sit in a script without the check seeing it. Such a
  template is refused now with `INVALID_TEMPLATE`, in an `<svg>` or `<math>` with the new
  `details.reason` `foreign`. The built-in template and those of `pivotkit example templates` were not
  affected ([where placeholders may stand](https://pivotkit.eize.dev/reference/print-template/#where-a-placeholder-may-stand)).
- A report whose lists of distinct values have more than 25,000,000 characters in all is refused with
  `LIMIT_EXCEEDED`. `limits` sets another value ([limits](https://pivotkit.eize.dev/concepts/limits/#limits)).
- An export whose cells hold more than 300,000,000 characters in all is refused with `LIMIT_EXCEEDED`.
  `limits` sets another value ([limits](https://pivotkit.eize.dev/concepts/limits/#limits)).
- A print template with a very long selector list or `font` value no longer takes seconds and much
  memory to read. A `font` shorthand of more than 1,000 characters is left out.
- A placeholder in a template's `<title>` or `<textarea>` right after `<`, `</` or the start of a name such
  as `</ti` is refused with `INVALID_TEMPLATE`, `tagName`. A value could end the element there. No value
  could add a tag of its own.

## [0.11.2] - 2026-12-14

### Changed

- The rule that keeps a format's extension from being added twice to a report's name comes from
  pivotkit-core, shared with pivotkit-react. Nothing changes in what it gives. Depends on `pivotkit-core`
  `^0.15.1` (was `^0.15.0`) for it ([#1420](https://github.com/eizedev/pivotkit/issues/1420)).

## [0.11.1] - 2026-12-14

### Fixed

- `render_view` no longer gives a file a name that ends with the format's own extension, so a front
  end does not add it twice: data named `sales.csv`, written as CSV, gives `sales.csv`, not
  `sales.csv.csv`. The extension is compared in any case. Nothing else comes off: as Excel it gives
  `sales.csv.xlsx`, and `orders.v2` gives `orders.v2.csv`. A draft of `draft_schedule` named
  `weekly.report.json` gives `weekly`. The rule is in the operations, so pivotkit-server's REST
  service and MCP tools and pivotkit-mcp have it; pivotkit-react's export does not yet
  ([#1420](https://github.com/eizedev/pivotkit/issues/1420)). The description of `render_view`'s
  `name` input says so; MCP clients that keep the tool list reconnect once to read it
  ([upgrading](https://github.com/eizedev/pivotkit/blob/ebc83c50efad58c33a2f4f8aa7a0601fc22d4491/docs/getting-started/upgrading.md?plain=1#L134),
  [#1417](https://github.com/eizedev/pivotkit/issues/1417)).

## [0.11.0] - 2026-12-13

### Changed

- Depends on `pivotkit-core` `^0.15.0` (was `^0.14.0`).
- **Breaking:** the report's pivot sorts a text field of month or day names, such as a `Month` column of "Jan" to
  "Jun", in calendar order when the view does not sort it, from pivotkit-core.
  `{ "field": "Month", "by": "label" }` in the view keeps A to Z
  ([upgrading](https://github.com/eizedev/pivotkit/blob/ebc83c50efad58c33a2f4f8aa7a0601fc22d4491/docs/getting-started/upgrading.md?plain=1#L146), [#1297](https://github.com/eizedev/pivotkit/issues/1297)).

### Fixed

- **Breaking:** `render_view` drops an extension from the data's name only where the front end says
  the name is a file's name, with the new `nameIsFile: true` on what `data()` returns, and then by
  pivotkit-core's `withoutExtension`. A host whose `data()` names the data by its file sets it;
  without it, a file named after `sales.csv` keeps that name (was `sales`). A source's own name keeps
  its dots: `orders.v2` stays `orders.v2` (was `orders`), `Report v2.5` stays as it is (was
  `Report v2`). `報告.csv` gives `報告`; a name with nothing left (`.csv`) gives `report`
  ([upgrading](https://github.com/eizedev/pivotkit/blob/ebc83c50efad58c33a2f4f8aa7a0601fc22d4491/docs/getting-started/upgrading.md?plain=1#L146), [#1393](https://github.com/eizedev/pivotkit/issues/1393)).

## [0.10.0] - 2026-12-10

### Changed

- Depends on `pivotkit-core` `^0.14.0` (was `^0.13.0`).

## [0.9.0] - 2026-12-01

### Changed

- Depends on `pivotkit-core` `^0.13.0` (was `^0.12.1`).
- The HTML report's filters and summary write relative date ranges in plain English: "Date is
  this year", "Date is yesterday", "Date is before the last 2 months". See pivotkit-core's
  changelog ([#925](https://github.com/eizedev/pivotkit/issues/925)).

### Fixed

- The HTML report's data bars keep `--pk-bar-inset` (3 px) from their cell's left and right edge,
  as pivotkit-react's table does. `SHAPE_TOKENS` holds it, and a host's value in `tokens` reaches
  it ([#969](https://github.com/eizedev/pivotkit/issues/969)).

## [0.8.1] - 2026-11-30

### Added

- `GROUP_MAX` in `pivotkit-report/operations`: the longest group `create_link` takes in
  `access.group`, 256 characters ([#1050](https://github.com/eizedev/pivotkit/issues/1050)).

### Changed

- Depends on `pivotkit-core` `^0.12.1` (was `^0.12.0`).

### Fixed

- `create_link` takes a group of up to 256 characters in `access.group`, as long as pivotkit-server
  lets a sign-in's group be. It took 200 ([#1050](https://github.com/eizedev/pivotkit/issues/1050)).

## [0.8.0] - 2026-11-29

### Added

- `create_link` takes `access`: the access level of a live link (`me`, `signedIn`, or `group` with
  `group`). pivotkit-server signs it into the link. `group` may be the group's title where the
  operator gives one, and the answer's `access` names the level and the group by its title or as
  the sign-in carries it ([#1038](https://github.com/eizedev/pivotkit/issues/1038)).
- `list_sources` gives a parameter's `title` where the source declares one
  ([#1019](https://github.com/eizedev/pivotkit/issues/1019)).

### Changed

- Depends on `pivotkit-core` `^0.12.0` (was `^0.11.0`).
- The SVG and the HTML report draw a treemap's labels as the screen does: white at each tile's top
  left, a tile too light for them darker. `LIGHT_TOKENS` and `DARK_TOKENS` hold
  `--pk-chart-tile-text` and `--pk-chart-tile-contrast`, `WEIGHT_TOKENS` `--pk-chart-tile-weight`.
  A host's `--pk-chart-tile-size` and `--pk-chart-tile-padding` in `tokens` apply as well ([#984](https://github.com/eizedev/pivotkit/issues/984)).

## [0.7.0] - 2026-11-26

### Added

- `render` takes `describeLabels`, the words of the HTML report's filters and summary. A host that
  passes its own `labels` passes them too, so the report keeps to one language. Words given in part
  go over the words of the locale's language. A key `describeView` does not know or a word of the
  wrong kind throws `INVALID_OPTION` before any work
  ([#798](https://github.com/eizedev/pivotkit/issues/798)).

### Changed

- Depends on `pivotkit-core` `^0.11.0` (was `^0.10.0`).
- The README says that a minor release of 0.x can break things, with links to Versioning and Upgrading.

### Fixed

- A German HTML report writes its filters and its summary (`{{filters}}`, `{{summary}}` and the
  page description) in German, with the locale's numbers ("Units ist mindestens 1,5"). They were
  English. `{{filters}}` joins German filters with "; und ", as German lists use "; "
  ([#798](https://github.com/eizedev/pivotkit/issues/798)).
- The SVG and the HTML report draw text on coloured fills as the screen does, with pivotkit-core's
  fix ([#913](https://github.com/eizedev/pivotkit/issues/913), [#914](https://github.com/eizedev/pivotkit/issues/914)):
  a treemap's labels on plates in the middle of their tiles and cut to fit, a heatmap's numbers in the ink that reads on each cell, the ▲ and ▼
  in the muted text colour (`--pk-muted`).

## [0.6.0] - 2026-11-24

### Fixed

- A view that holds itself gives the issue `viewFile` instead of a `TypeError`.
- `cleanSvg` takes an SVG with two `<style>` elements. It refused it as "a <style> element that is
  not closed".
- Cells of an HTML table with the same data bar or colour share one CSS rule. A table of 40,000 rows
  with four data bars wrote 160,000 rules and 18.6 MB; it now writes about 1,000 rules and 10.6 MB.

### Changed

- Depends on `pivotkit-core` `^0.10.0` (was `^0.9.0`).
- **Breaking:** `render` refuses with `INVALID_OPTION` an option of the wrong kind it used to take
  ([upgrading](https://github.com/eizedev/pivotkit/blob/a1ff8bd8b3e91317d6fae46b074b87d019ebfcb9/docs/getting-started/upgrading.md?plain=1#L114)):
  - `title`, `description` or `source` that is no text. A number as title threw a bare `TypeError`.
  - `labels` or `texts` that is no object.
  - `tableCells` that is no whole number of at least 1 or `Infinity`: `0`, `NaN`, `10.5`, `"100"`.
    `0` and `NaN` gave a table of headers only.

  `null` still means "not given", and `tableCells: Infinity` still means no limit.

- `render` checks the `template` after its other options, except `size`. With a bad template and
  another bad option, such as `chart: "yes"`, it throws `INVALID_OPTION` for the option, where it
  threw `INVALID_TEMPLATE`. A single bad option or template throws the same error as before.
- `OperationError` extends `CodedError` of `pivotkit-core/internal`. Its members and their types stay
  the same.
- The operations table is split into smaller files: errors, findings, schemas, layouts, the view
  guide, the input check and the helpers of the operations. `pivotkit-report/operations` exports the
  same names, and answers and messages stay the same.

## [0.5.0] - 2026-11-22

### Added

- An HTML report of a view with `display: "both"` has the chart above the table
  ([#51](https://github.com/eizedev/pivotkit/issues/51)).
- The chart as SVG and in the HTML report draws bars and lines, and a treemap
  ([chart types](https://pivotkit.eize.dev/use/charts/#chart-types), [#518](https://github.com/eizedev/pivotkit/issues/518)).
- The chart as SVG and in the HTML report merges a pie's smallest slices into "Other (n)" by the same
  rule as the screen. The chart takes the report's words, so a German report writes "Andere (n)"
  and the German names of the reference lines. `--pk-chart-other` is one of the report's tokens
  ([many slices](https://pivotkit.eize.dev/use/charts/#many-slices), [#544](https://github.com/eizedev/pivotkit/issues/544)).
- The chart as SVG and in the HTML report draws the high and low points. Their labels are placed
  after a second draw, as on the screen
  ([high and low points](https://pivotkit.eize.dev/use/charts/#high-and-low-points), [#574](https://github.com/eizedev/pivotkit/issues/574)).
- `list_sources`' output schema has `linkParams` per source, and `create_link`'s description names it
  ([link parameters](https://pivotkit.eize.dev/concepts/sharing/#link-params), [#619](https://github.com/eizedev/pivotkit/issues/619)).

### Changed

- Depends on `pivotkit-core` `^0.9.0` (was `^0.8.0`).
- **Breaking:** needs Node 24 or later. Node 22 is no longer supported
  ([upgrading](https://github.com/eizedev/pivotkit/blob/152bc7809fd41021a0650996f685e657cf1fbb89/docs/getting-started/upgrading.md?plain=1#L176), [#519](https://github.com/eizedev/pivotkit/issues/519)).
- `create_link` and `draft_schedule` take exactly one of `view` or `layout`, through the same
  `viewOrLayout` as `validate_view` and `render_view`. `view` is no longer required ([#469](https://github.com/eizedev/pivotkit/issues/469)).

## [0.4.0] - 2026-11-18

### Added

- The SVG and the HTML report draw 100 % stacks (`chart.stackPercent`) and leave out hidden
  series (`chart.hidden`). They draw every category, without a zoom slider ([#36](https://github.com/eizedev/pivotkit/issues/36)).
- `render` takes `colorMap`, a fixed colour per series or slice name for the chart. The SVG and the
  HTML report draw the view's `chart.colors` over it ([#54](https://github.com/eizedev/pivotkit/issues/54)).
- The chart as SVG and in the HTML report draws the view's reference lines with their labels
  (`chart.referenceLines`). `--pk-chart-reference` is one of the report's tokens, `var(--pk-muted)`
  in both themes ([#48](https://github.com/eizedev/pivotkit/issues/48)).
- `render` of a view that shows the chart as `xlsx` adds the warning `chartNotInXlsx`: the
  workbook holds the table, the chart is in `html` or `svg`. The `render_view` description says the
  workbook has no chart ([#360](https://github.com/eizedev/pivotkit/issues/360)).
- `rowCount: false` leaves the data's row count out of `{{rows}}` and the HTML report's details
  ([#547](https://github.com/eizedev/pivotkit/issues/547)).
- `render` takes `numbers` (`"full"` or `"shown"`) for csv and json and `flatHeader` for csv.
  Its result has the `grid` it exported. The `render_view` operation takes them as inputs, with `locale` for a view or layout that names
  none; a `locale` that chooses a numbering system or that the runtime has no format for is refused
  ([#478](https://github.com/eizedev/pivotkit/issues/478)).

### Changed

- Depends on `pivotkit-core` `^0.8.0` (was `^0.7.0`).
- Behaviour change: the HTML report's row count takes the plural form of its language: "1 row",
  "1 Zeile". `REPORT_TEXTS.<lang>.rowsCount` and `rowsFiltered` are objects of plural forms, no
  longer texts, and so is their type in `ReportTexts`. The `texts` option takes a count as one text
  or as forms ([#547](https://github.com/eizedev/pivotkit/issues/547)).
- The chart's SVG takes `toEChartsOption` from `pivotkit-core/chart` ([#546](https://github.com/eizedev/pivotkit/issues/546)).
- The chart's SVG keeps a heatmap's colours ECharts can mix through pivotkit-core's
  `decorateOption` (`readColor`). The output is the same ([#386](https://github.com/eizedev/pivotkit/issues/386)).
- The HTML report says how many of the data's rows the filters keep, as pivotkit-react's row count
  does: `{{rows}}` says "6 of 8 rows" (German "6 von 8 Zeilen"), the details' rows "6 of 8". With
  nothing filtered out they say "8 rows" and "8" as before. Their texts are the new `texts` entries
  `rowsFiltered` and `rowsKept` ([#547](https://github.com/eizedev/pivotkit/issues/547)).

### Fixed

- The chart's SVG lays out its labels as the screen does, from pivotkit-core: slanted category names
  leave the plot its height, a donut's outside labels stay whole, the value at the end of a
  horizontal bar is not cut (the plot of horizontal bars with value labels is a little narrower,
  at every size), and a heatmap names every row that has room ([#228](https://github.com/eizedev/pivotkit/issues/228),
  [#229](https://github.com/eizedev/pivotkit/issues/229), [#230](https://github.com/eizedev/pivotkit/issues/230), [#231](https://github.com/eizedev/pivotkit/issues/231)).

## [0.3.0] - 2026-11-16

### Upgrading from 0.2

What code that calls `render` checks; the [upgrade page](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L803) has the details.

- **Breaking:** `render` refuses `tokens` or `darkTokens` that is no object (a CSS text, a list,
  `null`, a number) with `INVALID_OPTION`; pass an object, or leave the option out
  ([upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1292)).
- On a dark screen `--pk-scale-mid` is `initial` unless `darkTokens` sets it: pass the middle
  colour there to keep one ([upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1280)).
- A token's value with a quoted string is left out, except in `font-family`, in the host's
  `tokens` too.
- pivotkit-core moves to `^0.7.0` with it.

### Added

- `list_sources`' output schema takes a parameter's `pattern`, `format`, `minLength`, `maxLength`,
  `minimum` and `maximum`; `list_sources`, `describe_source` and `render_view` say that a source's
  required params go into every call ([#328](https://github.com/eizedev/pivotkit/issues/328)).

- A finding about a field carries it in `field` (from pivotkit-core's issue, such as `itemCase`).
- `env.unknownItems`: the finding `itemUnknown` for an item of an `in` filter that is none of its
  text field's values, with the closest one as the `suggestion`
  ([#362](https://github.com/eizedev/pivotkit/issues/362)).
- An HTML report's chart, its card and the table's colour scales and data bars take the `--pk-*`
  colours and the font that the print template's own CSS gives the report, computed as the browser
  computes them for `.pk-report` (light values, `var()` resolved), so a template's CSS is the one
  place of its design ([#369](https://github.com/eizedev/pivotkit/issues/369)).
- The HTML report's root (`<html>` of a print template) takes `data-pk-theme="light"` (light on
  every screen) and `data-pk-theme="dark"` (dark on every screen, light on paper). On a dark screen
  the report's dark tokens win over a template's plain `:root` colours
  ([#370](https://github.com/eizedev/pivotkit/issues/370)).
- `OPERATION_ERRORS` has `DATA_MISMATCH` (422), `DATA_NOT_AVAILABLE` (404), `SOURCE_UNAVAILABLE` (502)
  and `UPLOAD_FAILED` (502); `OperationError` takes `details` (`requestId`, `retryable`,
  `retryAfter`).
- A front end's `data(source)` may give `asOf` (and `stale`); `render_view` passes it to `render` as
  the option `dataAsOf`, which `render` checks (UTC to the second, a time that exists).
- `dataAsOf` in files ([#331](https://github.com/eizedev/pivotkit/issues/331)): an html report's
  details say "Data as of" (German "Datenstand"), in the locale and time zone with the zone named;
  the print template's `{{dataAsOf}}` placeholder; an xlsx file's custom document property
  `DataAsOf` (needs pivotkit-core's `toXlsx` option `dataAsOf`).
- list_sources' output schema has `params` per source; describe_source's a field's `description`.

- `darkTokens`: a host's `--pk-*` colours for an HTML report on a dark screen, over the dark theme's,
  as `tokens` are over the light ones (cleaned the same way); paper, a root that pins light and the
  chart keep the light ones, and a template's own dark rules win over them. A host's brand colours
  were lost on a dark screen ([#385](https://github.com/eizedev/pivotkit/issues/385)).

### Changed

- `checkInput`: a text over its `maxLength` says its own length and to shorten it ("input.name must
  have at most 80 characters, not 81; shorten it").
- A token's value with a quoted string is left out (the default stands in), except in
  `font-family`: in the host's `tokens` too. A quote in a colour could only make the chart's SVG
  refused ([#369](https://github.com/eizedev/pivotkit/issues/369)).
- **Breaking:** `render` refuses `tokens` or `darkTokens` that is no object (a CSS text, a list, `null`, a number)
  with `INVALID_OPTION` and `details.option`, as its other options; such a value gave the default
  colours without a word. A token inside the object that cannot be used is still left out on its own
  ([#165](https://github.com/eizedev/pivotkit/issues/165)).
- Depends on `pivotkit-core` `^0.7.0` (was `^0.6.1`).

### Fixed

- HTML report on a dark screen: the note under a chart cut at its categories ("The chart shows the
  first 50 of ...") sits on the chart's light card and takes the light theme's muted text (a
  template's own included; a template's own `.pk-report-note` rule still colours it); it took the
  dark theme's light grey there, 2.3:1 on the card
  ([#370](https://github.com/eizedev/pivotkit/issues/370)).
- HTML report on a dark screen: `--pk-scale-mid` is `initial` unless `darkTokens` sets it, so a
  host's light middle colour (of `tokens` or of a template's light rule) no longer shows in dark
  mode; the cells run halfway between the dark low and high colours. This changes how an existing
  report with a middle colour looks on a dark screen: pass the middle colour in `darkTokens` to keep
  one there ([#385](https://github.com/eizedev/pivotkit/issues/385)).
- HTML report on a dark screen: a colour scale whose view names no colours runs through the dark
  theme's heat colours, as the report on a page does; the light ones made its low end a bright grey
  under light text (3.3:1). A view's own colours are mixed fainter there (30 %, as on the page).
  Each cell carries only its place on the scale; the colour is mixed by one rule per half
  ([#370](https://github.com/eizedev/pivotkit/issues/370)).
- A host's token that is another token alone (`var(--pk-chart-2)`) reaches the chart as that token's
  value; one with any other `var()` keeps the default instead of reaching the chart as `var(...)`. A
  heatmap colour ECharts cannot mix (such as `oklch()`) keeps the default scale instead of turning
  the heatmap black ([#369](https://github.com/eizedev/pivotkit/issues/369)).

## [0.2.1] - 2026-11-14

### Added

- `env.drafting`: a front end narrows what a draft (`suggest_view`, a layout) reads of the data's
  description, such as the counts and spans its exposure policy keeps back
  ([#296](https://github.com/eizedev/pivotkit/issues/296)).

## [0.2.0] - 2026-11-14

### Upgrading from 0.1

What a script that reads the reports checks; the [upgrade page](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1527) has the details.

- Without `labels`, the report's words follow its locale (German for `de-DE`) and, in English, the
  report on a page: "Yes"/"No" instead of "true"/"false", "Distinct count" instead of "Count
  Unique". `labels: DEFAULT_LABELS` keeps the engine's words.
- The HTML report's details say "Rows: 8" (was "Rows: 8 rows").

### Added

- Operations: `suggest_view` (a draft view file from a source's fields, with its `picks`), and a
  `layout` (a view by field names) instead of a `view` for `render_view` and `validate_view`, with the
  `view` it made in the result; `viewOfLayout` and `LAYOUT_NOTE_SEVERITY`, the one way the operations
  and the command line make a view from a layout ([#253](https://github.com/eizedev/pivotkit/issues/253)).
- `pivotkit-report/operations`: the one table of operations the command line, the MCP server and a
  REST service share (`OPERATIONS`: list_sources, describe_source, get_view_guide, validate_view,
  describe_view, render_view, create_link, draft_schedule), each with its description, input and
  output JSON Schema, HTTP route and `run(input, env)`; `VIEW_GUIDE`, `exampleViews`, `findingOf`,
  `OperationError` with `OPERATION_ERRORS`; every `run` checks its input against its schema first
  (`checkInput`, `INVALID_INPUT` naming the place) ([#165](https://github.com/eizedev/pivotkit/issues/165)).
- `summary.keptRows`: the rows the view's filters keep (the CLI warns when it is 0).

### Changed

- The HTML report's details give the data's rows as a number ("Rows: 8"; it said "Rows: 8 rows",
  "Zeilen: 8 Zeilen"); the template's `{{rows}}` stays "8 rows".
- Without `labels`, `render()` writes the report's words in the language of its locale
  (pivotkit-core's `reportLabels`): German for a German locale ("Gesamtergebnis", "Summe von Units",
  where it wrote "Grand Total" next to German numbers), and in English the words the report on a page
  shows ("Distinct count", yes/no as "Yes" and "No"). Pass `labels: DEFAULT_LABELS` for the engine's
  own words.
- Depends on `pivotkit-core` `^0.6.0` (was `^0.5.0`).

## [0.1.0] - 2026-11-13

First release.

### Added

- `SIZE_TOKENS`: the HTML report's font sizes as tokens, `--pk-font-size` (14 px), `--pk-small`
  (the details, at least 14 px, were 12 px), `--pk-report-title-size` (20 px at 14 px),
  `--pk-print-size` (10 pt) and `--pk-print-small` (7 pt); a host's `tokens` change them, and the
  chart's text with `--pk-chart-text-size` in px (default 14 px, was ECharts' 12 px). A token's value
  may hold a `calc()`'s `*`, never a comment ([#220](https://github.com/eizedev/pivotkit/issues/220), [#221](https://github.com/eizedev/pivotkit/issues/221)).
- `SHAPE_TOKENS`: the corner of the HTML report's chart card, `--pk-radius-card` (8 px, pivotkit-react's
  value); a host's `tokens` change it, as the chart's title size (`--pk-chart-title-size`) and its marks'
  corners (`--pk-radius-chart`) in px ([#216](https://github.com/eizedev/pivotkit/issues/216)).
- A colour scale or data bars without colours of the view's own take the host's `tokens` in the HTML
  report's table and in the workbook (`--pk-scale-low`, `--pk-scale-mid`, `--pk-scale-high`,
  `--pk-chart-1`), as the report on screen does; by default the light theme's heat colours, light
  for low and strong for high ([#212](https://github.com/eizedev/pivotkit/issues/212)).
- `WEIGHT_TOKENS`: pivotkit-react's font weight scale (`--pk-weight-normal`, `-medium`, `-strong`,
  `-bold`); the report's stylesheet and its chart take their weights from these tokens, so a host's
  `tokens` change them too ([#201](https://github.com/eizedev/pivotkit/issues/201)).
- `render(view, data, options)`: a view over rows, columnar or encoded data as JSON, CSV, XLSX, SVG or
  a printable HTML report, with the view's issues, `ok` and a summary; a bad view never throws, a
  limit or a refused template throws `PivotkitError` ([#165](https://github.com/eizedev/pivotkit/issues/165)).
- The HTML report: the table as the screen shows it (merged headers, totals and subtotals, colour
  scales and data bars, collapsed groups), the chart as an image, the details (source, rows, filters,
  generated), print rules (the header on every page, rows not split, landscape for a wide table) and
  a Content-Security-Policy that loads and runs nothing.
- The print template (`pivotkit-report/template`): `{{placeholders}}` from a fixed table, allowed in
  text and a few attributes only, checked before anything is rendered (`INVALID_TEMPLATE`); the
  `content` of a `<meta>` takes one only for `name="description"` without `http-equiv`.
- A host's `tokens` are left out when a value holds a line break or `url(` (also in a quoted string,
  which a line break would end), a comment or a function that is not a colour, `calc()`, `min()`,
  `max()`, `clamp()` or `var()`. The HTML report and the SVG leave out bidi controls, as the CSV does (in the SVG also as numeric references).
- The chart as SVG through ECharts' server-side renderer, checked and cleaned (`cleanSvg`): no
  script, event attribute, link or style attribute; attribute names plain names, namespaces only
  SVG's and xlink's.
- Options are checked: an unknown one is refused with the closest name, an option of a few values
  (`chart`, `chartEmbed`, `bom`, `strict`, `trusted`) takes only those, and `chart: true` without
  `echarts` is an error. `bom: false` writes CSV without a byte order mark.

[Unreleased]: https://github.com/eizedev/pivotkit/compare/pivotkit-report@0.16.0...HEAD
[0.16.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-report@0.15.0...pivotkit-report@0.16.0
[0.15.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-report@0.14.0...pivotkit-report@0.15.0
[0.14.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-report@0.13.0...pivotkit-report@0.14.0
[0.13.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-report@0.12.1...pivotkit-report@0.13.0
[0.12.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-report@0.12.0...pivotkit-report@0.12.1
[0.12.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-report@0.11.2...pivotkit-report@0.12.0
[0.11.2]: https://github.com/eizedev/pivotkit/compare/pivotkit-report@0.11.1...pivotkit-report@0.11.2
[0.11.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-report@0.11.0...pivotkit-report@0.11.1
[0.11.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-report@0.10.0...pivotkit-report@0.11.0
[0.10.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-report@0.9.0...pivotkit-report@0.10.0
[0.9.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-report@0.8.1...pivotkit-report@0.9.0
[0.8.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-report@0.8.0...pivotkit-report@0.8.1
[0.8.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-report@0.7.0...pivotkit-report@0.8.0
[0.7.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-report@0.6.0...pivotkit-report@0.7.0
[0.6.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-report@0.5.0...pivotkit-report@0.6.0
[0.5.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-report@0.4.0...pivotkit-report@0.5.0
[0.4.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-report@0.3.0...pivotkit-report@0.4.0
[0.3.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-report@0.2.1...pivotkit-report@0.3.0
[0.2.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-report@0.2.0...pivotkit-report@0.2.1
[0.2.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-report@0.1.0...pivotkit-report@0.2.0
[0.1.0]: https://github.com/eizedev/pivotkit/releases/tag/pivotkit-report@0.1.0
