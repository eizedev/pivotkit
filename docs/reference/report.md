---
title: pivotkit-report
description: Render a pivotkit view over rows without a browser - JSON, CSV, XLSX, an SVG chart or a printable HTML report from a template - in Node and in the browser, with the view's issues and the same table and chart as the report on screen.
---

# pivotkit-report

`pivotkit-report` runs a view over data and writes a file:

- an HTML report to print or save as PDF
- CSV
- JSON
- an Excel workbook (.xlsx)
- the chart as SVG

It joins pivotkit-core's steps: the view file, `normalize`, `computePivot`, `toGrid` and its
exporters, `chartPlan` and the chart's marks. So the table and the chart are the ones the report
shows on the screen. It runs in Node and in the browser. The [command line](cli.md) and the report's
own Export menu ([HTML report, SVG, print](../use/export.md)) use it.

```bash
npm install pivotkit-report echarts
```

ECharts (`>=6.1.0 <7`) is an optional peer dependency. Only the SVG and the chart of an HTML report
need it. You pass the module in, so a page uses the copy it already has.

```js
import { writeFile } from "node:fs/promises";
import * as echarts from "echarts";
import { render } from "pivotkit-report";

const rows = [{ Region: "North", Units: 3 }, { Region: "South", Units: 7 }, { Region: "North", Units: 2 }];   // your rows
const view = { rows: ["Region"], values: [{ field: "Units", agg: "sum" }], display: "chart" };
const result = await render(view, rows, { format: "html", echarts, now: "2026-11-13", locale: "de-DE" });
if (!result.ok) throw new Error(result.issues.map((i) => i.message).join("; "));   // a bad view never throws
await writeFile("report.html", result.body);   // Uint8Array, the whole file
```

## render(view, data, options)

`view` is a view, a [view file](view-file.md) or a template `{ name, view }`, as an object or JSON
text. `data` is one of these:

- rows
- columnar data (`{ columns, types, data }`, what [`readFile`](import.md) returns)
- `encode()`'s result

`render` returns a promise of:

| Property | What it is |
| --- | --- |
| `format`, `mediaType`, `extension` | `"html"`, `"text/html;charset=utf-8"`, `"html"`, and so on. |
| `body` | The file as a `Uint8Array`; `null` with `strict` when the view has an error. |
| `text` | The body as text, for `json`, `csv`, `svg` and `html`. |
| `issues` | The view's issues ([`VIEW_ISSUES`](core.md)), then the report's own (`REPORT_ISSUE_CODES`). |
| `ok` | `false` when an issue has the severity `error`. |
| `summary` | `{ rows, columns, sourceRows, keptRows, truncated }`: the table's body rows and columns, the data's rows, the rows its filters keep, whether a part was cut. |
| `view` | The normalized view that was rendered. |
| `grid` | The table as pivotkit-core's `toGrid` made it, for another export of the same result (`toCsv`, `toJson`). Absent when `strict` gave no body. |

`render` builds the whole body in memory. The [limits](../concepts/limits.md) keep it bounded.

### Options

| Option | Default | What it does |
| --- | --- | --- |
| `format` | `"html"` | `json`, `csv`, `xlsx`, `svg` or `html`. |
| `locale` | `"en-US"` | Numbers, dates and the report's words when the view names no locale. |
| `timeZone` | `"UTC"` | Of rows not encoded yet, and of the "generated" time. |
| `now` | the clock | The "today" of relative date filters and the generated time; fix it for the same bytes on every run. |
| `limits` | `LIMITS` | pivotkit-core's [limits](../concepts/limits.md). |
| `trusted` | `false` | The view is the host's own: its limits instead of `outsideLimits()`. |
| `strict` | `false` | No body when the view has an error. Without it the normalized view is rendered, as the report on screen does. |
| `labels`, `texts` | the locale's language | pivotkit-core's texts (totals, value names; by default [`reportLabels`](core.md) of the view's or `locale`'s language: "Gesamtergebnis", "Summe von Units" for `de-DE`, the words the report on a page shows) and the report's words around the table (`REPORT_TEXTS`, English and German). A count (`rowsCount`, `rowsFiltered`) is one text for every count, or one text per plural category: `{ one: "{count} record", other: "{count} records" }`. |
| `describeLabels` | the locale's language | `html`: the words of the filters and the summary (`{{filters}}`, `{{summary}}`, the page's description), by default [`describeLabels`](core.md#helpers) of the view's or `locale`'s language; their numbers follow the locale ("1,5"). By default the table's words and these follow `locale`. A host that passes its own `labels` passes `describeLabels` too, so the report keeps to one language. Words given in part go over the locale's words; their own `lang` picks the base language instead. `{{filters}}` joins the filters with their `filterList` ([`describeLabels`](core.md#helpers)). |
| `title`, `description`, `source` | the view file's name and description | The report's heading, its line below, and the data's name in the details. Each is a text. |
| `tokens` | the light theme | `--pk-*` colours, font weights, font sizes, corners, spacing and the room beside a data bar over [`LIGHT_TOKENS`](theming.md), `WEIGHT_TOKENS` (`--pk-weight-normal` to `--pk-weight-bold`, the chart's title and group labels too), `SIZE_TOKENS` (the HTML report's font sizes: `--pk-font-size` 14 px, `--pk-small`, `--pk-report-title-size`, `--pk-print-size` and `--pk-print-small`, [theming](theming.md#report-font-sizes)) and `SHAPE_TOKENS` (`--pk-radius-card`, `--pk-bar-inset` and the [spacing scale](theming.md#spacing) `--pk-space-*`), and the chart's `--pk-chart-title-size`, `--pk-chart-text-size` and `--pk-radius-chart` in px (else 16 px, 14 px and 4 px): names and plain values only (a comment, a line break and `url(` anywhere, also in a quoted string, leave the token out), and no function but colours, `calc()`, `min()`, `max()`, `clamp()` and `var()`, so a token loads nothing (`url()` and `image-set()` are left out). A colour scale or data bars whose view names no colours take `--pk-scale-low`, `--pk-scale-mid` (when set) and `--pk-scale-high` (by default the heat tokens) and `--pk-heat-high` in the HTML report's table and in the workbook, when they are `#rgb` or `#rrggbb`. `html`: the template's own `--pk-*` values win over these ([colours and font of your template](print-template.md#template-design)). |
| `darkTokens` | the dark theme | `html`: `--pk-*` colours over [`DARK_TOKENS`](theming.md) for a reader whose screen is dark, as `tokens` are over the light ones and checked the same way. Paper and a root that pins light (`data-pk-theme="light"`) keep the light colours; a template's own dark rules win over these. The colour scale's middle colour of `tokens` stays out of a dark screen (a light colour): set `--pk-scale-mid` here for one. pivotkit-react's Export passes the dark colours its report resolves. The host's `tokens` and `darkTokens` are not checked for contrast: the WCAG AA promise below covers the default colours. |
| `template` | `DEFAULT_TEMPLATE` | `html`: a [print template](print-template.md); the chart and the table's colours take the `--pk-*` values its own CSS sets ([details](print-template.md#template-design)). |
| `chart` | `"auto"` | `html`: the chart above the table: `"auto"` when the view shows the chart (`display` `"chart"` or `"both"`), `true`, `false`. |
| `chartEmbed` | `"image"` | `html`: the chart as a `data:` image, or `"inline"` SVG. |
| `echarts` | | The ECharts module with its SVG renderer: `svg`, and `html` with a chart. |
| `size` | `{ width: 800, height: 480 }` | The chart's size in px, 100 to 8,000. |
| `colorMap` |  | A fixed colour per series or slice name for the chart: a colour, or `[light, dark]` as pivotkit-react's prop takes it (the light one on paper and in an SVG, the dark one on a dark screen). The view's `chart.colors` win. |
| `tableCells` | 200,000 | `html`: the cells of the table at most, a whole number of at least 1 or `Infinity`; a larger table is cut after the last whole row and says so. |
| `rowCount` | `true` | `html`: `false` leaves the data's row count out of `{{rows}}` and the details. The REST service and the MCP server pass it where the policy withholds the row count (`rows: false`). |
| `itemHints` | every field | `(field, code) => boolean`: whether a field's items are looked up in the data for the issue `code` ([`normalize`](core.md)). Only `true` is a yes. A host that shows the issues to people who may not see every field's values needs it: taking issues out afterwards still leaves their number in `tooManyIssues`. |
| `bom` | `true` | `csv`: start with a byte order mark, so Excel reads the file as UTF-8. `false` for a program that reads the first header cell by its name. |
| `numbers` | `"full"` | `csv` and `json`: `"shown"` rounds each number to the decimals the view shows ([`toCsv`](core.md)). |
| `formulaGuard` | `true` | `csv`: a `'` before text a spreadsheet would run as a formula ([the rules](../file-security.md#exports)). `false` writes every text as it is, for a program that is no spreadsheet. The REST service and the MCP server always guard. |
| `flatHeader` | `false` | `csv`: one header row instead of one per column field. |
| `dataAsOf` | none | When the data is from, in UTC to the second (`"2026-11-15T08:00:00Z"`); any other form, or a time that does not exist, is refused. `html`: "Data as of" in the details and the `{{dataAsOf}}` [placeholder](print-template.md), in the locale and time zone with the zone named; `xlsx`: the custom document property `DataAsOf` (a date). csv, json and svg leave it out. The REST service and the MCP server pass it; the command line passes none for local files. |

`render` refuses any other option name with `INVALID_OPTION` and names the closest one. So a
misspelt option is never ignored.

### Library and command line

| | `render()` | `pivotkit render` |
| --- | --- | --- |
| A view with an error | `ok: false`, body rendered | exit 1, nothing written (`--lenient` writes it, still exit 1) |
| A warning | in `issues` | stderr; exit 1 with `--strict` |
| Limits for the view | `outsideLimits()` unless `trusted` | `outsideLimits()` |
| A limit, a refused template | throws `PivotkitError` | exit 2 |

### Errors

A bad view never throws: its issues come back. `render` throws `PivotkitError` for:

- a wrong argument: `INVALID_ARGUMENT`
- a wrong option: `INVALID_OPTION` with `details.option`. These are:
    - an unknown `format`
    - a `size` out of range
    - an unknown option
    - a `chart`, `chartEmbed`, `bom`, `formulaGuard`, `strict`, `trusted`, `numbers`, `flatHeader` or `rowCount` of a value it does not take
    - an SVG or `chart: true` without `echarts`
    - a `now` that is no date
    - a `dataAsOf` in another form
    - a `tokens` or `darkTokens` that is no object
    - a `labels`, `describeLabels` or `texts` that is no object
    - a `describeLabels` with a key `describeView` does not know or a word of the wrong kind
- a limit: `LIMIT_EXCEEDED`
- a refused template: `INVALID_TEMPLATE`, see [print template](print-template.md)

The report's own issues are warnings, except `viewFile`:

- `chartUnavailable`: a view that shows the chart, rendered as HTML with `chart` `"auto"` and without
  `echarts`. The table is there, the chart is not. When the chart must be there, pass `strict` and
  check `ok`, or pass `chart: true`.
- `chartNotInXlsx`: a view that shows the chart, rendered as `xlsx`. The workbook holds the table.
  The chart is in `html` or `svg`.
- `cellsCut`: cells of an `xlsx` hold more than Excel's 32,767 characters and
  [were cut](../concepts/limits.md#limits). `params.value` is their number, the
  message names the first (`B2`). `csv` has the whole text.
- `tableCut`
- `chartCut`: the chart holds the first `REPORT_LIMITS.categories` categories, 50.
- `viewFile`, an error: the input is no view.

## The formats

| Format | Holds |
| --- | --- |
| `json` | pivotkit-core's [`toJson`](core.md): the header texts per column and each row's labels and values. |
| `csv` | [`toCsvBytes`](core.md): UTF-8 with a byte order mark, the locale's separator, formulas neutralized unless `formulaGuard` is `false`. |
| `xlsx` | [`toXlsx`](core.md): every number with its decimals and formats, the sheet named after the title. |
| `svg` | The chart as the screen draws it ([`chartPlan`](core.md), the theme's colours, the axis laid out for the size), the first 50 categories. |
| `html` | The report below. |

## The HTML report

The default template writes a page that loads and runs nothing:

- Its Content-Security-Policy is the first element of `<head>` (`default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri
  'none'; form-action 'none'`).
- The chart is an image (`data:image/svg+xml`).
- There is no script.

The page holds:

- **The table** as the screen shows it:
    - merged headers and row labels
    - totals and subtotals shaded and bold
    - colour scales and data bars
    - a collapsed group marked "+"
    - numbers as the table writes them

    It has no sorting buttons, toggles or drill-down. People read a report, they do not use it.


- **The chart** above the table when the view shows the chart (`chart: "auto"`), kept whole on a
  page.
- **The details**: the source, the data's rows, the filters in words and the time the report was
  generated. When the filters leave rows out, the rows say how many they keep ("6 of 8"), as the
  row count under the result does. Where the policy withholds the row count (`rows: false`), the
  details leave it out.

**On screen**, the page is light or dark after the reader's system. A template's root can pin light
or ask for dark ([dark mode](print-template.md#dark-mode)). In dark:

- The page, the table and its totals take the dark theme's tokens with the host's `darkTokens` over
  them.
- A colour scale whose view names no colours runs through the dark heat colours. Its middle is
  halfway between them, unless `darkTokens` sets `--pk-scale-mid`.
- A built-in colour scale has its dark tones.
- A view's own colours are mixed fainter, so the light text stays readable.
- The chart is a second image in the file, drawn in the same dark colours as the table. A report
  that never turns dark leaves it out: its template pins light or has no `{{style}}`.

With the default colours, every text meets WCAG AA in both themes.

**On paper**, the page is always light, also from a dark screen and in a PDF. It has:

- 12 mm margins
- the header row on every page
- rows never split
- landscape from 9 columns
- a smaller font (7 pt) from 17 columns

The browser cuts a table wider than a landscape page. Split the view, or export Excel.

## The chart as SVG

ECharts' server-side renderer draws it: `echarts.init(null, null, { renderer: "svg", ssr: true })`,
then `renderToSVGString()`. Then `cleanSvg` checks every element and attribute:

- only the elements a chart draws
- no event attribute
- no link but to a fragment or a `data:` image
- no CSS that could load an address: of the functions, only `url(#id)`, colours and `calc()`-like ones
- no unescaped text
- control characters left out
- every `style` attribute turned into presentation attributes, so the SVG also shows under a strict
  Content-Security-Policy

`cleanSvg` refuses anything else with `PivotkitError` (`details.reason`). pivotkit-report never trusts
text from the data to the renderer's escaping alone.

## Operations { #operations }

`pivotkit-report/operations` is the one table of what pivotkit's front ends without a browser offer.
These front ends are the [command line](cli.md), the [MCP server](mcp.md) and the
[REST service](rest.md). Each entry of `OPERATIONS` has:

- its `name`, `title` and `description`
- its input and output as JSON Schema (draft 2020-12, no `$schema` key)
- its HTTP route under the REST service's `/api/v1` (`http`)
- where the server can answer HTTP 409, the codes and reasons (`conflicts`) for the JSON route and
  the MCP tool, including problems saving the result. The direct file route saves nothing.
- the CLI command it is (`cli`)
- what it needs from its front end (`needs`)
- annotations
- `run(input, env)`

| Operation | CLI | HTTP | What it does |
| --- | --- | --- | --- |
| `list_sources` | - | `GET /sources` | The sources the caller may use (`env.sources`) |
| `describe_source` | `describe <data>` | `POST /sources/describe` | describeSource with example views; values only with `items` |
| `suggest_view` | `describe <data> --suggest` | `POST /views/suggest` | A draft view file from the source's fields (suggestLayout, `viewOfLayout`), marked `Draft:`, with its `picks`; a `layout` replaces the parts it gives |
| `get_view_guide` | - | `GET /views/guide` | `VIEW_GUIDE`: a view's format, its vocabulary from `CATALOG`, examples |
| `validate_view` | `validate` | `POST /views/validate` | Findings and the fields the view uses; with a `layout` instead of a `view`, also the `view` it makes |
| `describe_view` | `describe <view>` | `POST /views/describe` | describeView in parts, with findings |
| `render_view` | `render` | `POST /views/render` | render(); the file comes back as `file`, the front end puts it somewhere; a `layout` instead of a `view` (the CLI's layout flags), with the `view` it made in the result; `locale` for a view or layout that names none, `numbers` and `flatHeader` |
| `create_link` | - | `POST /views/link` | A link into the source's page (`env.link`); a `layout` instead of a `view`; `access` for a live link ([access levels](records.md#records-access)) |
| `draft_schedule` | - | `POST /schedules/draft` | A draft report document (`pivotkit-report-draft`, version 0) for a person to approve; a `layout` instead of a `view` |

```js
import { encode } from "pivotkit-core";
import { OPERATIONS } from "pivotkit-report/operations";

const rows = [{ Region: "North", Units: 3 }, { Region: "South", Units: 7 }];   // your rows
const view = { rows: ["Region"], values: [{ field: "Units", agg: "sum" }] };
const env = { data: async (source) => ({ data: encode(rows), name: source }) };
const { result, file } = await OPERATIONS.render_view.run({ source: "sales", view, format: "csv" }, env);
```

`file` is `{ bytes, mediaType, extension, name }`. Its `name` is the one asked for, else the title,
the view's name or the data's name, without the extension: the front end adds `extension`. A name
that already ends with the format's own extension, in any case, loses it, so it is not added twice:
`sales.csv` as CSV gives the name `sales`, as Excel `sales.csv`. Nothing else comes off: `orders.v2`
stays. `draft_schedule`'s file has the extension `report.json`: a draft named `weekly.report.json`
gives `weekly`, one named `weekly.json` keeps its name.

A `layout` is a view by field names, the input of pivotkit-core's
[`viewFromLayout`](core.md#view-from-field-names):
`{ rows, cols, values: [{ field, agg }], groups: [{ field, by, size }], filters, chart, map }`. Its
JSON Schema checks it: no other keys, at most 64 entries per list.

`viewOfLayout(description,
layout, { suggest, locale })` is the one way the operations and the command line turn a layout into
a view. With `suggest`, it takes suggestLayout's picks first and puts the layout's parts over them.
`LAYOUT_NOTE_SEVERITY` turns its notes into findings:

- `noSuggestion` (nothing to group by): an error
- `dateGrouped`: an `info`
- `unusedGroup` and `unusedMap`: warnings

A request with both a `view` and a `layout`, or neither, is `INVALID_INPUT`.

`env` gives what the operations need:

- `data(source)`: encoded data, or only `{ name, type }` fields for validate and describe
- `sources()`, `link(source)`, `template(source)`
- `echarts`, `limits`, `locale`, `timeZone`, `now`
- `renderOptions`: a front end's own render options. Pass `rowCount: false` where your policy
  withholds the row count.
- `countShownZeros: true` asks `render_view` for `shownZeros` beside the file when it writes CSV or JSON
  with `numbers: "shown"`. This counts non-zero values rounded to zero without requesting inline text.
- `exposesItems(field, code)`: whether a finding (`itemCase`, `itemUnknown`, `sortNoItems`) may tell
  the caller about the items of a field. A front end with an exposure policy needs it, beside
  `exposeFindings` on the result. Without it, every field's items are looked up; with it, only `true`
  is a yes. Any other value than a function is `INVALID_OPTION`. With
  [`pivotkit-server/policy`](service-exports.md#policy) it is
  `(field, code) => exposesItems(policy, field, code)`, `policy` with the data's statistics (`withStats`).

A view with errors is no error: the result has `ok` or `valid` false, with `findings`. A front end
must handle `OperationError`. It has a `code` of `OPERATION_ERRORS` and its HTTP `status`. Some codes
also have `details`:

- `requestId`, to quote to the operator
- `retryable`
- `retryAfter`, in seconds

A limit of pivotkit-core or of `render` throws its `PivotkitError` through the operation. Its
`message` and `details.value` name the size of the result, so neither may reach a caller who does not
see every field: pass each error through
[`withoutResultSize(error, policy)`](service-exports.md#policy) first.

`data(source)` gives the data with its `name`, how a report names it. It may also give:

- `nameIsFile: true`: the name is a file's name. When `render_view` names its file after the data,
  it drops the extension ([`withoutExtension`](core.md#view-files)): `quarter.csv` gives `quarter`,
  `報告.csv` gives `報告`, and `.csv`, with nothing left, gives `report`. Without it the name stays whole, so a
  source's `orders.v2` and the name of data sent in a request keep their dots.
- `asOf`: when the data is from, in UTC to the second. `render_view` then passes it to `render` as
  `dataAsOf`.

`render_view`'s `inline` input is for front ends: it asks for the result as text for a reader beside
the file, `{ numbers, maxCells }`, with a count of the values `"shown"` writes as 0 though they are
not 0. pivotkit-server sets it from the caller's policy and leaves it out of
the schemas its callers see.

When Excel cells are cut, `render_view` returns the count as `cellsCut` beside the file. A front end
with an exposure policy may pass the count on only when that policy allows the `cellsCut` finding.

`findingOf` turns a pivotkit-core issue into a finding, cleaned and cut at 200 characters.
`exampleViews(fields)` builds views from a data set's fields.

## Exports

| Entry point | Exports |
| --- | --- |
| `pivotkit-report` | `render`, `RENDER_FORMATS`, `REPORT_LIMITS` (`template`, `chartWidth`, `chartHeight`, `tableCells`, `categories`), `REPORT_ISSUE_CODES`, `CHART_SIZE`, `cleanSvg`, `DEFAULT_TEMPLATE`, `REPORT_CSP`, `REPORT_TEXTS`, `LIGHT_TOKENS`, `DARK_TOKENS`, `WEIGHT_TOKENS`, `SHAPE_TOKENS`, `SIZE_TOKENS` |
| `pivotkit-report/template` ([print template](print-template.md)) | `parseTemplate`, `fillTemplate`, `escapeHtml`, `PLACEHOLDERS`, `ATTRIBUTES`, `TEMPLATE_LIMIT` |
| `pivotkit-report/operations` ([operations](#operations)) | `OPERATIONS`, `OPERATION_NAMES`, `OPERATION_ERRORS`, `OperationError`, `VIEW_GUIDE`, `exampleViews`, `findingOf`, `findingText`, `FINDING_TEXT`, `viewOfLayout`, `LAYOUT_NOTE_SEVERITY`, `checkInput` (an operation's input against its JSON Schema), `GROUP_MAX` (the longest group `create_link` takes, 256 characters) |
