---
title: Overview
page_title: "pivotkit: pivot tables for React, web components and AI"
hide:
  - navigation
  - toc
---

<div class="hero" markdown>

<p class="hero-kicker">Pivot tables · React · Web component · CLI · REST · MCP · Excel export</p>

# pivotkit

<p class="hero-lead"><strong>The pivot report people build themselves,<br>and your apps, scripts and AI clients reuse it.</strong></p>

<p class="hero-lead">pivotkit looks good, handles a million rows in the browser, and people get started without reading a manual first. Put it into the app you have, open it filtered from your dashboards, and let your own server feed it live data per person.</p>

MIT · the report runs in the browser, nothing uploaded

[I build reports](use/index.md){ .md-button .md-button--primary title="For the people who build reports in an application: load data, fields, filters, charts, export" }
[I embed or automate pivotkit](embed/index.md){ .md-button .md-button--primary title="For developers: React, web component, engine, reports, the command line, REST and MCP" }
[I run the services](getting-started/server-in-5-minutes.md){ .md-button .md-button--primary title="For operators: the REST service and the MCP server in a container, with tokens and sources" }
[Try pivotkit](demo.md){ .md-button title="The live demo in the browser, the playground on your machine, a page of your own, the command line or the services in a container" }

<figure markdown>
<video controls muted playsinline preload="none" width="1440" height="900" poster="assets/clips/tour.png" aria-label="Video: a tour of pivotkit in under a minute" aria-describedby="clip-tour" aria-details="clip-tour-steps">
<source src="assets/clips/tour.webm" type="video/webm">
Your browser cannot play this video. "What the video shows" below says it in words.
</video>
<figcaption id="clip-tour">Video without sound: from an Excel file to the Excel export.</figcaption>
</figure>

<details class="note" id="clip-tour-steps" markdown>
<summary>What the video shows</summary>

An Excel file with the weather of 14 cities is dropped onto the report and loaded from its preview. Continent goes into Rows, Date into Columns by quarter and the mean temperature into Values, as an average with a colour scale from blue to orange. Table and chart show side by side, a line per continent. Back in the table, Country goes under Continent, a filter keeps Europe and the subtotals are switched off. A click on a number shows the rows behind it, enlarged. The report is saved as a view and exported to Excel.

</details>

![One view, every output: people drag fields, pivotkit keeps the report as one view in plain JSON, and the same view feeds the report in your app, the Excel, CSV and HTML exports, the command line and CI, the REST service and the MCP server](assets/readme/one-view-light.svg#only-light)
![One view, every output: people drag fields, pivotkit keeps the report as one view in plain JSON, and the same view feeds the report in your app, the Excel, CSV and HTML exports, the command line and CI, the REST service and the MCP server](assets/readme/one-view-dark.svg#only-dark)

</div>

<div class="grid" markdown>

<figure markdown>
![The pivot report: average temperature of 14 cities by month as a colour scale](assets/screenshots/report-light.png#only-light)
![The pivot report in the dark theme: average temperature of 14 cities by month as a colour scale](assets/screenshots/report-dark.png#only-dark)
<figcaption>The report: fields in Rows, Columns and Values, a colour scale.</figcaption>
</figure>

<figure markdown>
![The preview of a loaded CSV file: its first rows with a type under each column name, notes on what was read, Cancel and Load data](assets/screenshots/import-preview-light.png#only-light)
![The preview of a loaded CSV file in the dark theme: its first rows with a type under each column name, notes on what was read, Cancel and Load data](assets/screenshots/import-preview-dark.png#only-dark)
<figcaption>Your own file: a preview with a type per column before it replaces the data.</figcaption>
</figure>

<figure markdown>
![The same report as a workbook in Microsoft Excel: cities down, months across, a blue to red colour scale, Grand Total in bold, numbers as numbers](assets/screenshots/xlsx-result-light.png#only-light)
![The same report as a workbook in Microsoft Excel: cities down, months across, a blue to red colour scale, Grand Total in bold, numbers as numbers](assets/screenshots/xlsx-result-dark.png#only-dark)
<figcaption>The same report as a workbook in Excel, colour scale included.</figcaption>
</figure>

</div>

<small>Weather data by [Open-Meteo.com](https://open-meteo.com/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)); contains modified Copernicus Climate Change Service information ([attribution](learn.md#query-it-live)).</small>

## What it does well

1. **Bring your own file.** Where the application allows it, drop a CSV, JSON or Excel file onto
   the report, or paste cells from Excel or Google Sheets. A preview shows a type under each column. You can change the type and pick the sheet
   of a workbook. pivotkit reads German numbers and dates, title lines above the header and leading
   zeros ("01067") correctly. Undo brings the application's data back. Nothing is uploaded. See
   [load your own data](use/load-data.md).
2. **Table and chart, each with its settings.** Table and Chart are tabs, each with its own
   settings. A wide report shows both side by side. "+ Add" puts a field into a zone without
   dragging. Charts zoom along a long axis, hide series from the legend, stack to 100 % and draw an
   average, a trend, a target or the high and low points. See [charts](use/charts.md).
3. **Filters that say what they keep.** Pick items from a list that shows each item's row count.
   Take a range such as "last 3 months" or "this quarter" that stays right over time. Take a top 10
   with ties, or a rule on a total ("Sum of Revenue > 1,000"). Each filter says how many items it
   keeps. The footer gives the data's date range, and a grouping such as "Month of year" says
   which years it combines. See [filters](use/filters.md) and [dates](use/values.md#dates-and-number-ranges).
4. **Excel with the layout kept.** The workbook keeps merged headers, bold totals and number
   formats. Colour scales and data bars become Excel's own conditional formats. Besides the table's
   exports, you can download the rows behind the table as CSV or JSON for your own analysis. See
   [export](use/export.md) and [the table or the rows](use/export.md#the-table-or-the-rows-behind-it).
5. **Keyboard and screen reader for every action.** Every step has a button or a menu entry, so drag
   and drop is never the only way. Chips move with the arrow keys and say where they are. See
   [keyboard and screen readers](use/keyboard.md).
6. **Safe views, reports without a browser.** A report is a small JSON view. It holds names only
   and cannot run code: see [security](security.md#views-are-untrusted-input). `pivotkit render`
   makes the same report from the view on the command line or in CI, as HTML, CSV or Excel.
   `pivotkit describe --suggest` makes a first view from the fields of a CSV or Excel file. See
   [command line](getting-started/cli.md).
7. **Live data from files, HTTP APIs and code.** You run the REST service and the MCP server. They
   read a file, call an [HTTP API](reference/sources.md#http) or run your
   [own code](reference/code-sources.md#code) with the caller's parameters. They keep a load for a short
   time per caller. An AI model gets field names and counts. It gets rows only where the policy
   shows them: see [what reaches an AI model](model-data.md). Every result says when its data is
   from: "Data as of" in the server's HTML reports, a document property in its Excel files.
8. **Reports that reach people.** A report the server writes comes with a
   [download link](reference/delivery.md) that expires. Where the data is not open to everyone, the
   link is bound to the person's sign-in. The server can also send the report to a
   [store you run](reference/delivery.md#upload): S3, Azure Blob Storage or a file service of your
   own. A small csv or json result over fields that are shown can also come back only in the
   answer, saved nowhere. See [`save: false`](reference/mcp.md#inline-only).

<div class="grid" markdown>

<div markdown>

## For the people who build reports { #for-the-people-who-build-reports }

<span id="what-people-can-do-with-it"></span>

Build your first report in six steps with the [quick start](use/quick-start.md). Then
[learn with real data](learn.md): weather, countries, earthquakes, Nobel laureates and software end
of life. Or [load your own](use/load-data.md). Every task has its page under
[Use a report](use/index.md). Every feature is in the [feature list](features.md).

</div>

<div markdown>

## For developers { #for-developers }

<span id="quick-start"></span><span id="three-packages"></span>

| You want | Start here |
| --- | --- |
| The report in a React 18 or 19 app | [React](getting-started/react.md): `npm install pivotkit-react react react-dom echarts` |
| The report on a page without React, such as Angular, PHP or plain HTML | [Web component](getting-started/web-component.md): `<pivot-report>` |
| Pivots, grids and exports in your own code, browser or Node | [Engine](getting-started/engine.md): `pivotkit-core` |
| Reports as files from a script or a server | [Reports in code](getting-started/report.md): `pivotkit-report` |
| Reports and view checks in a terminal or CI | [Command line](getting-started/cli.md): `pivotkit example` |
| Reports for programs over HTTP, such as scripts, PowerShell or schedulers, with an OpenAPI document | [REST service](getting-started/rest.md): `pivotkit-server serve`, the [container image](reference/container.md) or [Kubernetes](getting-started/kubernetes.md) |
| Reports from an AI client such as Claude or VS Code, without the model reading the data | [MCP server](getting-started/mcp.md): `npx -y pivotkit-mcp`; [what reaches the model](model-data.md) |
| The REST service and the MCP server running for a team, on your own data | [Server in 5 minutes](getting-started/server-in-5-minutes.md): one `docker run` |
| A designed PDF of several pages with your pivot tables, beside text and charts | [Pagestone](https://pagestone.dev/), a separate report engine: its [pivot block](https://pagestone.dev/reference/blocks/#pivot) prints a saved view with pivotkit-core |
| A PowerShell Universal app | [PowerShell Universal](getting-started/react.md#powershell-universal): `New-UDPivotReport`; the REST and MCP services beside it: [services next to PowerShell Universal](getting-started/powershell-universal.md) |

[Embed pivotkit](embed/index.md) says which package fits and what a host switches on, and has the
recipes. [What works with pivotkit](compatibility.md) lists the hosts, sign-in providers, MCP clients
and platforms, and how each one was tested.

</div>

</div>

!!! note "What pivotkit does not do"

    - The report in the browser fetches no data on its own. The application passes the rows, a
      person loads a file, or, where the host turns it on, the report reads its rows from your
      pivotkit-server ([live rows](reference/live-rows.md)). Only the REST
      service and the MCP server answer requests and fetch data. You run them yourself, and they fetch the files and HTTP APIs
      you configure, or run your code. See the
      [FAQ](faq.md#my-data-is-on-a-server-does-pivotkit-fetch-it).
    - It is not access control. Whoever sees the report can read every row the application passes.
      See [security](security.md#pivotkit-is-not-access-control).
    - The report in the browser computes on the page in JavaScript. The REST service and the MCP
      server compute on your server. In the browser, pivotkit is measured up to 1,000,000 rows. At
      that size the first table takes 1 to 2.5 s, and the page waits meanwhile. For more rows,
      aggregate on the server first. See [limits](concepts/limits.md#measured-in-the-browser).
    - It draws bars, lines, area, pie, donut, heatmap, bars and lines, and a treemap, not dozens
      of chart types. See [charts](use/charts.md). It ships English and German, and you can replace every text. See
      [localisation](reference/localisation.md).
    - It is a pivot report, not a data grid, a dashboard tool or a BI server. See the
      [comparison](compare.md).

## Questions and stability

pivotkit is 0.x. A minor release can break things. Each break is marked **Breaking** in the
changelog, and [Upgrading](getting-started/upgrading.md) says what to do. [Versioning](versioning.md)
has the full promise.

Ask questions and share ideas in [GitHub Discussions](https://github.com/eizedev/pivotkit/discussions).
Bugs go into [issues](https://github.com/eizedev/pivotkit/issues). Each release round is announced
in Discussions too.

## License

MIT. The source is on [GitHub](https://github.com/eizedev/pivotkit). pivotkit draws charts with
[Apache ECharts](https://echarts.apache.org/) (Apache-2.0). pivotkit-element bundles React,
ReactDOM with its scheduler, @dnd-kit, Preact Signals, ECharts, zrender, tslib and fflate under
their own licenses. Its `dist/THIRD_PARTY_LICENSES.txt` lists them. The icon and header come from
[eizedev/brand](https://github.com/eizedev/brand) and are licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
