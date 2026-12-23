---
title: Features
description: Every feature of pivotkit by area - loading files, the field list, filters, dates, values, totals and sorting, drill-down, charts, views, explanations, keyboard, languages, theming, exports with the source data, reports and the command line, security, limits and integrations - each with a link to the page that describes it.
---

# Features

Every feature of pivotkit by area. Each area says what people do with it and what a developer sets.
It links to the page that describes it with all its small behaviours. The [start page](index.md) has
the short version. The [comparison](compare.md) sets pivotkit beside other pivot components.

## Load your own data { #import }

<span id="loading-files"></span><span id="data"></span>

- People drop a CSV, TSV, JSON or Excel file onto the report, or pick it under **Data**
  ([load your own data](use/load-data.md#after-loading)). People also paste cells copied in Excel or
  Google Sheets ([paste cells](use/load-data.md#paste-cells)).
    - A preview shows the first rows with a type under each column. People change the type there.
    - The preview also shows the sheet of a workbook, and notes on what was read how.
    - Undo and **Back to original data** bring the application's data back.
    - Views remember the file they were made for, and on a workbook its sheet. When people open a
      view of another sheet, it reads that sheet.
- The file is read right ([loading files](reference/import.md)):
    - encodings, separators, and title lines above the header
    - German and English numbers and dates
    - leading zeros kept ("01067"), and long identifiers kept as text
- Developers ([React props](reference/react.md#prop-allowimport), [pivotkit-core](reference/core.md#data)):
    - `allowImport`, off by default
    - `plugins`, with [pivotkit-xlsx](reference/plugins.md#pivotkit-xlsx) for Excel
    - `importWorker`, `onDataLoad`, and `importLimits` apart from the host's `limits`
    - the application's own data as objects or one array per column, typed, with `dataKey`, `encoded`
      and `loading`

## The field list and the zones { #zones-and-fields }

- Rows, Columns, Values and Filters ([fields and zones](use/fields.md)):
    - People drag a field, click it, place it through its menu, or use **+ Add** in a zone. Drag
      and drop is never the only way. A click puts numbers into Values and the rest into Rows.
    - The zones are shelves in an even 2×2 grid, or one column on a narrow report.
    - Types with icons, and a search.
    - Chips that show their filter, top N and sort.
    - Swap rows and columns.
    - The zones fold under their heading "Fields in the report" ([a low report](use/layout.md#a-low-report)).
- Table and Chart as tabs on the result, each with its settings, and both side by side on a wide report ([charts](use/charts.md#both)).
- The table ([the table](use/fields.md#the-table)): subtotals and grand totals, expand and collapse,
  sticky headers, and long labels that wrap. A long table draws only the rows in view.
- Developers: per field a label, a description, links, an aggregator, a format and an item order
  (`fieldDefaults`). They can also come from a JSON Schema or OpenAPI document
  ([field descriptions](concepts/fields.md)).

<span id="table"></span>

## Filters { #filters }

- The filter menu ([filters, top N and sorting](use/filters.md)):
    - Items with their row counts, a search and **Only**.
    - Quick choices for dates in a unit: this, last N, next N, before the last N, and rolling. They
      stay right over time. They count from today, the latest or first record, or a date.
    - Rules on the item ("from 2022"), on its name ("does not begin with") and on its total ("Sum of
      Revenue > 1,000"). Each rule says what it keeps.
    - Items without a value kept or left out.
    - Top or bottom N within groups, with ties.
    - The same menu in Filters.
- Developers: one filter shape with `not` and `blanks`. It covers items, blanks, text, comparisons,
  relative ranges from hours to years, top N and value conditions ([filters](concepts/filters.md)).

## Dates and number ranges { #dates }

- A date is grouped by the span of its values as soon as people place it
  ([dates and number ranges](use/values.md#dates-and-number-ranges), [years combined](use/filters.md#years-combined)):
    - along the time line: year, quarter, month, week, day, hour
    - as the same period every year: quarter, month or week of the year, weekday, hour of the day
    - **Years combined** for the years a cyclic grouping joins
    - the data's date range in the footer and in the date's "i"; the title of a combined grouping
      says which years it joins; the Group level starts with the range and shows examples from the
      data
- Numbers are grouped into ranges.
- Developers: derived fields in the view, and wall-clock dates in the data's `timeZone`
  ([dates](concepts/dates.md), [time zones](concepts/limits.md)).

## Values { #values }

- Values and formats ([values and formats](use/values.md)):
    - Sum, count, average, median, minimum, maximum, distinct count, statistics, first and last.
    - Show values as shares of the grand, row, column or parent total, as differences, running totals
      and ranks.
    - Number formats, colour scales and data bars.
    - A name of your own.
- Developers: `AGGREGATORS`, `SHOW_AS` and formats as tables of the engine ([values](concepts/values.md)).

## Totals and sorting { #sorting }

- Subtotals and grand totals on or off per axis ([totals](use/fields.md#the-table)).
- Sorting by label, by any value or in a custom order, and back to the default order. Month and day names
  sort in calendar order, also reversed. A click on a header sorts ([sorting](use/filters.md#sorting)).

## The rows behind a number { #drill-down }

- Click a value, or a chart mark and then **Show the rows**. A panel shows the rows behind it
  ([the rows behind a number](use/drill-down.md)). People can enlarge it. Where the application
  allows it, they copy the rows, copy them as JSON, or download them as CSV or Excel.
- Developers: `drillDown`, `drillDownLimit`, `drillDownExport`, and `onCellClick` with the rows ([React props](reference/react.md#props)).

## Charts { #chart }

- Table or chart with one switch, or both side by side ([charts](use/charts.md)):
    - The type follows the data: lines over dates, else bars. That holds until people pick a type:
      bars, stacked or horizontal bars, lines, area, pie, donut, heatmap, bars and lines, or a treemap.
    - Value labels, legend, title, smooth lines, axis and group labels.
    - A zoom slider under a long axis, series shown or hidden from the legend, 100 % stacked bars
      and areas.
    - Reference lines: an average, a trend and a target ([reference lines](use/charts.md#reference-lines)).
    - A pie or donut without a legend puts its smallest slices into one slice "Other" where their labels have no room ([many slices](use/charts.md#many-slices)).
    - High and low points: a dot at each series' highest and lowest value ([high and low points](use/charts.md#high-and-low-points)).
    - Fixed colours per series or slice, the share in the tooltip, and the chart as an image on the
      clipboard.
    - Tips that suggest a better type.
- Developers: the view's `chart` settings, `autoChartType`, `colorMap` for fixed colours per name,
  and `chartOptions` as checked plain JSON ([charts](concepts/charts.md)).

## Views, saving and sharing { #saved-views }

<span id="sharing"></span>

- People work with views like this ([views, saving and sharing](use/views.md)):
    - Undo and redo every step. Start over with Reset or New.
    - The view's name in the toolbar, with a dot for unsaved changes.
    - Save and Save as. Shared views and my views. Publish where allowed.
    - Copy a link, copy the view as JSON, download or open a view file.
    - A view for other data asks first.
- Developers ([views](concepts/views.md), [templates](concepts/templates.md),
  [sharing](concepts/sharing.md), [view file format](reference/view-file.md)):
    - The view is versioned JSON with published JSON Schemas, controlled or not.
    - `templates`, `onSaveTemplate`, `onDeleteTemplate`, `onPublishTemplate`,
      `templateStore="browser"`, and `x-pivotkit-views` in an OpenAPI document.
    - View files (`toViewFile`, `fromViewFile`) and links in the URL fragment (`shareLink`,
      `readViewLink`). The services' links name a source's parameters in the page's query string
      ([link parameters](concepts/sharing.md#link-params)).
    - `source`, `sources`, `onSourceSwitch` and `persistView`.

## Explanations, tips and messages { #tips }

- Help where people need it ([small screens, menus and tips](use/layout.md), [behaviour reference](use/behaviour.md)):
    - **How do I…?**: the questions people ask most, all questions by group, the application's own,
      and **Show me**, which walks you through the steps in the report ([help](use/help.md)).
    - An **i** next to each zone, each field the application describes and each setting that needs
      one.
    - Tips one at a time above the result.
    - Greyed-out entries that say why.
    - Status messages.
    - Parts of a view that could not be used, in plain words.
    - Menus in levels with a search, and an × in every text field.
- Developers: `tips`, `storageKey`, `dismissedTips`, `onTipDismiss`, `fieldInfo`, `zoneInfo`,
  `settingInfo` ([tips](reference/react.md#tips)), `help`, `docsUrl`, `helpLink` and `helpTopics`
  ([help](reference/help.md)).

## Keyboard and screen readers { #accessibility }

- Keyboard and screen readers ([keyboard and screen readers](use/keyboard.md)):
    - Every action by keyboard and by a menu.
    - The field list as one Tab stop.
    - Chips moved with the arrow keys, with their place announced.
    - The table by arrow keys.
    - A text alternative of the chart.
    - Focus kept on purpose.
    - Touch targets of a size for fingers on a phone.
- Both themes meet WCAG contrast ratios, and a test checks them. pivotkit claims no conformance
  level ([theming](reference/theming.md)).
- Tests, known limitations and how to report a barrier: [ACCESSIBILITY.md](https://github.com/eizedev/pivotkit/blob/main/ACCESSIBILITY.md).

## Languages { #languages }

- English and German built in, with numbers and dates in the language ([in German](use/layout.md#in-german)).
- Developers: every text replaceable through `labels` and `locale`. A new language takes a few files
  ([localisation](reference/localisation.md)).

## Theming { #theming }

- Light and dark, following the page or the system.
- Developers: `--pk-*` CSS custom properties for colours, fonts, weights, spacing, sizes, corners and chart
  colours. The chart, the HTML report, print and the Excel export take the same tokens, inside a
  shadow root too ([theming](reference/theming.md)).

## Exports and the source data { #export }

- Exports and copies ([export and copy](use/export.md)):
    - The table as an Excel workbook: merged headers, bold totals, number formats, and colour scales
      and data bars as Excel's own conditional formats.
    - A CSV for Excel, with a guard against formulas, and an unchanged one for other programs
      ([which one](use/export.md#csv-for-excel-or-unchanged)).
    - An HTML report.
    - The chart as PNG or SVG.
    - Print, or save as PDF.
    - Copy the table, or its data as JSON.
- **Source data**, where the application turns it on: every row behind the report as CSV or JSON,
  for your own analysis or the command line ([the table or the rows](use/export.md#the-table-or-the-rows-behind-it)).
- Developers: `fileName`, `exportData`, `unchangedCsv`, and every file and every copy of the data
  through `onExport` ([React props](reference/react.md#prop-exportdata)).

## Reports without a browser and the command line { #reports-without-a-browser }

- `pivotkit-report` renders a view over rows in Node and in the browser
  ([reports in code](getting-started/report.md), [pivotkit-report](reference/report.md),
  [print template](reference/print-template.md)):
    - to an HTML report from a print template, CSV, JSON, XLSX or SVG
    - with the same table and chart as on the screen
    - with two templates to start from, Corporate and Minimal, from `pivotkit example templates`
      ([your own corporate design](reference/corporate-design.md))
    - with one template per source or one for the whole server, in the services
- `pivotkit-cli` ([command line](getting-started/cli.md), [pivotkit-cli](reference/cli.md)):
    - `pivotkit example`, `render`, `validate` and `describe`.
    - A draft view from a file's fields, or a report without a view file from the field names
      ([a view from the data's fields](reference/cli.md#a-view-from-the-datas-fields)).
    - Exit codes, output for programs, and messages that say what to fix.
    - The sheets of a workbook.
    - Shell completion and safe file handling.
    - Offline, or on a pivotkit-server's sources ([with a server](reference/cli.md#with-a-server)).
- For programs and reviews: `validate` with "did you mean" hints, and `describeSource` and
  `describeView` in plain words ([views](concepts/views.md)).

## REST service and container { #rest }

- `pivotkit-server` ([getting started](getting-started/rest.md), [pivotkit-server](reference/rest.md),
  [tokens and keys](reference/tokens.md#credentials),
  [reading check-config](reference/rest.md#check-config), [security](security.md#rest),
  [privacy](privacy.md)):
    - The same operations for programs over HTTP: list and describe sources, validate, describe
      and render views, links, and schedule drafts.
    - An OpenAPI document and errors as problem documents.
    - Sign-in with tokens or OAuth, tokens that expire on their own
      ([signed tokens](reference/tokens.md#signed-tokens)), and tokens another system issues
      ([tokens from another system](reference/tokens.md#external-issuers)).
    - Up to 10 OAuth issuers ([more than one issuer](reference/sign-in.md#issuers)).
    - Sign-in from the command line with a code in the browser
      ([sign in from the command line](reference/sign-in.md#sign-in-cli)).
    - Policy profiles per caller, with data sent in the request where a profile allows it
      ([profiles](reference/rest.md#profiles)).
    - The rows of a source for a live report, off by default ([rows route](reference/records.md#records)).
    - Live links with [access levels](reference/records.md#records-access) and [group titles](reference/records.md#records-group-titles).
    - Parameter titles that a live report shows ([options](reference/sources.md#http-options)).
    - CORS off by default, and limits per caller.
    - A configuration check that says whether the server starts. Commands make tokens and keys, and
      list, revoke and remove tokens ([tokens and keys](reference/tokens.md)).
- Sources for both services ([data sources](reference/sources.md)):
    - data files
    - an operator's API as an HTTP source
    - a library host's code sources
    - [named views](reference/sources.md#views) per source, from the configuration or a folder of
      view files the browser saved
- An [HTTP source](reference/sources.md#http) offers typed parameters, paging, a sign-in to the
  backend, parameters bound to the caller's sign-in, a command to test it, and a start from the
  API's [OpenAPI document](reference/sources.md#openapi).
- Download links ([download links](reference/delivery.md)):
    - The server serves each report for a while under a link that expires.
    - For sources whose fields are not all shown, only the person who asked gets the report, after
      signing in with your identity provider.
    - Or the report is uploaded to a store you run, through a presign service or an address
      template. The result holds the store's link ([upload](reference/delivery.md#upload)).
- One container image for the REST service, the MCP server and the command line
  ([server in 5 minutes](getting-started/server-in-5-minutes.md),
  [made at the first start](reference/tokens.md#first-start), [container image](reference/container.md),
  [Kubernetes](getting-started/kubernetes.md)):
    - Distroless, non-root, read-only, with health checks.
    - Signed, with provenance and an SBOM.
    - One `docker run` serves example data and makes its own token at the first start.
    - It serves this documentation at `/docs/` for installations without internet access
      ([the documentation](reference/container.md#docs)).
- A log for operations, as JSON lines with request ids and outcomes, with examples for Docker's
  log drivers ([operations and logs](reference/operations.md)).
- Your own name and links for intranet deployments ([your own name and links](reference/branding.md)):
    - The name people and clients see, and an icon.
    - Your own documentation address, or no documentation links at all, and your own address for the
      view file's JSON Schema.
    - Your accent colour on the server's pages, and your help desk on the viewer page.
    - `/` sends a browser to your own page.

## AI clients (MCP) { #mcp }

MCP, the Model Context Protocol, is an open standard. With it, AI clients such as Claude use the
tools a server offers.

- `pivotkit-mcp` ([getting started](getting-started/mcp.md), [pivotkit-mcp](reference/mcp.md), [security](security.md#mcp)):
    - Tools to list and describe sources, and to suggest a draft view.
    - Tools to write views, or lay them out by field names, and to validate and describe them.
    - Tools to render reports into files, make links and draft schedules, from a view, a layout or a
      view the operator published by name.
    - Through pivotkit, the model reads only what the policy shows. A client with file tools can
      [reach more](model-data.md#beyond-policy).
- An exposure policy per field, from the field's values down to nothing
  ([exposure policy](reference/mcp.md#policy)). Results over fields that are not shown stay in the
  file.
- One server, different rules per client, so a cloud assistant sees less than a model on your own
  hardware ([per client](model-data.md#per-client)).
- A small result only in the answer, saved nowhere ([inline only](reference/mcp.md#inline-only)).
- More:
    - When the data is from, in every result and in the files the services write
      ([source list](reference/rest.md#source-list)).
    - The request id in every result, to find its log line.
    - A small table of the model's own ([data in the request](reference/mcp.md#data)).
    - stdio and Streamable HTTP with a token or OAuth.
    - A skill that teaches the workflow ([the skill](reference/mcp.md#skill)).

## Security { #security }

- The exposure policy decides what an AI model and its provider receive, per field and per client.
  Operators get a list of what is processed where, for how long and for whom
  ([what reaches an AI model](model-data.md), [privacy for operators](privacy.md)).
- What protects the report ([security](security.md)):
    - A view holds names only, and the values chosen in its filters.
    - A view is checked against fixed lists and limits, and cannot run code.
    - A loaded file is checked before it is parsed.
    - Exports are safe to open.
    - Data is written as text, never markup.
    - A strict CSP works.
- pivotkit is not access control: send only the rows a viewer may see.

## Limits and performance { #limits }

- pivotkit caps rows, groups, cells and work before it allocates anything big. A loaded file has its
  own limits ([limits](concepts/limits.md#limits)).
- Measured in three browsers ([measured in the browser](concepts/limits.md#measured-in-the-browser)).
  Heavy parts load on first use ([bundle size](reference/element.md#bundle-size)).

## Packages and integrations { #embedding }

<span id="props-and-attributes"></span>

- The packages ([Embed pivotkit](embed/index.md), [pivotkit-element](reference/element.md)):
    - `pivotkit-react`: `<PivotReport>`, for React 18 and 19.
    - `pivotkit-element`: `<pivot-report>` with its own React, for Angular, PHP and plain HTML. It
      has attributes, properties, and `pivot-*` events with `respondWith()`.
    - `pivotkit-core`: the engine, for the browser and Node.
    - `pivotkit-xlsx`, `pivotkit-report`, `pivotkit-cli`, `pivotkit-server` and `pivotkit-mcp`,
      with the internal `pivotkit-node` that the last three share.
- Rows straight from pivotkit-server with `server` or `server-url` ([live rows](reference/live-rows.md)).
- A live report's states and its retry when the server is busy ([states](reference/live-rows.md#states)).
- Programs over REST and AI clients through MCP. You set per field what a caller may see
  ([REST service](getting-started/rest.md), [MCP server](getting-started/mcp.md)).
- Recipes ([recipes](embed/recipes.md), [PowerShell Universal](getting-started/react.md#powershell-universal)):
    - bundlers and import maps
    - several reports on one page
    - PowerShell Universal, on the React it provides and as the module `New-UDPivotReport`
- Real data to learn with: weather, countries, earthquakes, Nobel laureates, software end of life
  ([learn with real data](learn.md), [live demo](demo.md)).
