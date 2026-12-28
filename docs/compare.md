---
title: Compared with other pivot components
description: How pivotkit compares with Perspective, Graphic Walker, PivotTable.js and react-pivottable, AG Grid Enterprise, Flexmonster and WebDataRocks - what people and developers can do with each, from loading a file and filtering to Excel export, the rows behind a report and reports without a browser, with a source and the date for every cell.
---

# Compared with other pivot components

This page compares what people and developers can do with pivotkit and with six other pivot
components. Each answer links to its source. pivotkit is for people who know Excel's PivotTable and
developers who put that report into their own application. See [where others are stronger](#where-others-are-stronger)
for the differences that may matter to you.

## The short answer

Among the components below, pivotkit is the only one we found that combines all of these:

- a field list for people without technical knowledge
- loading their own CSV, JSON or Excel file in the report with a preview, where the host turns it
  on (Excel with a plugin)
- a switch between table and chart
- views as JSON with a published JSON Schema
- a native Excel export that keeps the pivot layout
- the rows behind the report as a file
- the same report rendered without a browser by a library
- a command line that checks views in CI
- a REST service with a container image
- an MCP server for AI clients

pivotkit is MIT-licensed. The others in short:

- **Perspective** is the strongest engine for large and live data. It has no built-in Excel export,
  as its FAQ says, and it streams live data.
- **Graphic Walker** is a chart builder first. It lets people upload a CSV or JSON file with a
  preview, and it needs React 19.
- **Flexmonster** is a complete paid pivot tool: rules, top N, 13 languages, raw rows from its
  drill-through view. It exports in the browser, and on a server through a headless browser.
- **AG Grid Enterprise** is a data grid with a paid pivot mode, server-side pivoting and 46 locales.
- **WebDataRocks** is free of charge but proprietary, capped at 1 MB of data.
- **PivotTable.js** has had no release since 2018. react-pivottable keeps its React wrapper current.

## What you can do

[Compare the seven components by task](compare-tasks.md). The tables show what each can do,
whether it takes a paid edition and where the answer comes from.

- [Load a file](compare-tasks.md#loading-a-file) and [place fields](compare-tasks.md#placing-fields).
- Filter [items](compare-tasks.md#filtering-items) or [totals](compare-tasks.md#filtering-totals).
- Work with [dates](compare-tasks.md#working-with-dates) and [charts](compare-tasks.md#charts-and-colours).
- [Save or share a report](compare-tasks.md#saving-and-sharing) or [export it](compare-tasks.md#exporting-files).

## At a glance

This table shows the licence, the release, where the pivot is computed and how many rows each
project's own docs name.

- The pivotkit row's release is updated with each release, the rest with each change to pivotkit.
  The other projects were checked on 2026-11-12. Flexmonster and WebDataRocks were checked again on
  2026-11-13. Their releases were checked again on 2026-11-14 on npm and GitHub.
- [Each in detail](#each-in-detail) quotes the projects' own words.
- The Frameworks column and "in the browser" come from the pages linked in the same row and in each
  in detail. They are not linked cell by cell.

| | Licence | Latest release | Where the pivot is computed | Rows its docs name | Frameworks | Excel (.xlsx) export |
| --- | --- | --- | --- | --- | --- | --- |
| **pivotkit** | MIT | pivotkit-core 0.17.0 on 2026-12-28 | JavaScript on the page; the engine also in Node | [Measured up to 1,000,000](concepts/limits.md#measured-in-the-browser) (Apple M4, 16 GB) | React 18 and 19, web component, Node | [Native, of the pivoted view](use/export.md) |
| [Perspective](https://perspective-dev.github.io/) | [Apache-2.0](https://github.com/perspective-dev/perspective/blob/master/LICENSE.md) | [5.9.1 on 2026-11-12](https://github.com/perspective-dev/perspective/releases/tag/v5.9.1) (`@perspective-dev/*`) | [WebAssembly in a Web Worker, or on a server; also SQL engines](https://perspective-dev.github.io/guide/use_cases/large_datasets.md) | ["Millions of rows is routine; tens of millions is practical for narrow numeric tables"](https://perspective-dev.github.io/guide/use_cases/large_datasets.md) | Web component, React, Python, Node, Rust | [None built in](https://perspective-dev.github.io/guide/FAQ.md); CSV, Arrow, HTML |
| [Graphic Walker](https://docs.kanaries.net/graphic-walker) | [Apache-2.0](https://github.com/Kanaries/graphic-walker/blob/main/LICENSE) | [0.6.0 on 2026-11-12](https://github.com/Kanaries/graphic-walker/releases/tag/v0.6.0) | [Web workers; DuckDB WASM or your server optional](https://docs.kanaries.net/graphic-walker/guides/computation) | [100K-1M "Usable", above 1M on a server](https://docs.kanaries.net/graphic-walker/faq) | React 19, plain JS mount functions | Not found; [SVG, PNG](https://docs.kanaries.net/graphic-walker/guides/chart-export), CSV |
| [PivotTable.js](https://pivottable.js.org/) / [react-pivottable](https://github.com/plotly/react-pivottable) | MIT | [2.23.0 on 2018-11-04](https://github.com/nicolaskruchten/pivottable/releases/tag/v2.23.0) / [0.11.1 on 2026-03-13](https://github.com/plotly/react-pivottable/releases/tag/v0.11.1) | JavaScript in the browser | ["up to around a hundred thousand records"](https://github.com/nicolaskruchten/pivottable#readme) | jQuery and jQuery UI / React | Not found; TSV renderer; [open request](https://github.com/plotly/react-pivottable/issues/168) |
| [AG Grid Enterprise](https://www.ag-grid.com/react-data-grid/pivoting/) | [Paid licence](https://www.ag-grid.com/javascript-data-grid/community-vs-enterprise/) for pivoting; Community is MIT | [36.3.0 on 2026-11-04](https://github.com/ag-grid/ag-grid/releases/tag/release-36.3.0) | In the browser, or [on a server](https://www.ag-grid.com/react-data-grid/server-side-model-pivoting/) | [Client-side "100k+ rows"](https://www.ag-grid.com/react-data-grid/row-models/) | JavaScript, React, Angular, Vue | [Yes](https://www.ag-grid.com/react-data-grid/excel-export/) (Enterprise) |
| [Flexmonster](https://www.flexmonster.com/doc/) | [Paid licence](https://www.flexmonster.com/pivot-table-editions-and-pricing/), 30-day trial | [2.9.142](https://www.flexmonster.com/doc/release-notes/) (npm 2.9.142-1 on 2026-11-03) | Mainly in the browser; server options | ["up to 1 million rows of grouped data"](https://www.flexmonster.com/doc/introduction/) (vendor statement) | JavaScript, React, Angular, Vue and more | [Yes](https://www.flexmonster.com/doc/export-report/), with caveats |
| [WebDataRocks](https://www.webdatarocks.com/doc/js/intro/) | Free, [proprietary licence](https://www.webdatarocks.com/license-agreement/): 1 MB data limit, logo required | [1.4.23 on 2026-04-13](https://www.npmjs.com/package/@webdatarocks/webdatarocks) (`@webdatarocks/webdatarocks`) | In the browser | [1 MB of data](https://www.webdatarocks.com/license-agreement/) (licence) | JavaScript, React, Angular, Vue | [Yes](https://www.webdatarocks.com/doc/js/exporting/) |

## Where others are stronger

- **More rows in the browser**: [Perspective](https://perspective-dev.github.io/guide/use_cases/large_datasets.md)
  computes in C++ compiled to WebAssembly in a Web Worker, so the page stays responsive. It names
  millions of rows as routine. It also streams updates, and it runs the same engine on a server or
  as SQL against DuckDB, ClickHouse, PostgreSQL and Polars. Its `restore()` checks a saved config
  and `migrate()` updates old ones. pivotkit computes on the page. At 1,000,000 rows the first table
  takes 1 to 2.5 s on an Apple M4, and the page is frozen meanwhile. See
  [measured](concepts/limits.md#measured-in-the-browser).
- **Charts**: Perspective draws more than 15 chart types with WebGL. Graphic Walker is a chart
  builder first, built on Vega-Lite. pivotkit draws bars, lines, area, pie, donut, heatmap, bars
  and lines, and a treemap. See [charts](use/charts.md).
- **A full data grid**: AG Grid is a data grid with several row models,
  [server-side pivoting](https://www.ag-grid.com/react-data-grid/server-side-model-pivoting/) and an
  [Excel import](https://www.ag-grid.com/react-data-grid/excel-import/) by drag and drop. pivotkit is
  a pivot report, not a grid.
- **Languages and data sources**: AG Grid ships 46 locales, Flexmonster localization files for 13
  languages, WebDataRocks 11. Flexmonster connects to Microsoft Analysis Services, SQL databases,
  MongoDB and Elasticsearch. pivotkit ships English and German, and every text is replaceable. See
  [localisation](reference/localisation.md).
- **Raw rows and accessibility in Flexmonster**: its drill-through view lists the records behind a
  value and exports them. Its [accessibility page](https://www.flexmonster.com/doc/accessibility-overview/)
  says it follows guidelines based on WCAG 2.1 and Section 508, with a high-contrast theme.
- **Files people bring**: Graphic Walker lets people upload a CSV or JSON file, preview it and set
  each column's role. Top N and an Excel export were not found in its docs.
- **Size**: PivotTable.js's core is 6.3 KB gzip by its README, without charts. Graphic Walker's FAQ
  names about 1.5 MB minified, roughly 400 KB gzip, with Vega-Lite. pivotkit's web component loads:
    - first: about 174 KiB gzip, with React inside
    - right after the first render: the menus, about 67 KiB gzip
    - on the first sign of a drag: drag and drop, about 33 KiB gzip
    - on the first chart: the chart's code, about 265 KiB gzip, ECharts with it

    Measured with `npm run size -w pivotkit-element` on Node 24 on 2026-12-23. See
    [bundle size](reference/element.md#bundle-size).

- **Maturity and support**: AG Grid, Flexmonster and WebDataRocks are commercial products with
  vendor support and years in production. Perspective and PivotTable.js have long track records.
  pivotkit is in 0.x, and its API can still change between minor versions. The version and date are
  in the table above.
- **Formulas and scatter charts**. Flexmonster offers a [formula editor](https://www.flexmonster.com/doc/calculated-values/)
  and [scatter charts](https://www.flexmonster.com/doc/flexmonster-pivot-charts/) (checked 2026-12-28).
  Both are missing in pivotkit. To plot two values on separate axes, use
  [Bars and lines](use/charts.md#bars-and-lines) in pivotkit.

## What pivotkit does not do

- The report fetches no data on its own. The host passes the rows, or a person loads a file of
  their own in the browser, where the host allows it (`allowImport`, off by default). Where the host
  turns it on, the report reads its rows from your pivotkit-server
  ([live rows](reference/live-rows.md)). See the [FAQ](faq.md#my-data-is-on-a-server-does-pivotkit-fetch-it).
- The command line reads local files, or asks a REST service. An operator runs the REST service and
  the MCP server. They answer requests, and they read the files,
  [HTTP APIs](reference/sources.md#http) and [code sources](reference/code-sources.md#code) that their
  configuration names.
- It is not access control. A viewer can see every row the host passes. With Source data
  (`exportData`, off by default), the viewer can also download those rows. See
  [security](security.md#pivotkit-is-not-access-control).
- The report in the browser computes on the page, not in WebAssembly or a worker. It has no server
  row model and no streaming updates. For more than a million rows, aggregate on the server first.
  See [more than a million rows](concepts/limits.md#more-than-a-million-rows).
- It is a pivot report, not a data grid or a dashboard tool. It has no editing of cells, no
  calculated fields from formulas and no dashboards of several reports.
- pivotkit claims no conformance level of WCAG, and it ships two UI languages.

## Each in detail

??? info "Perspective"

    - Packages `@perspective-dev/*`, 5.9.1 on 2026-11-12. `@finos/perspective*` stopped at 3.8.0 in
      2025. The React wrapper `@perspective-dev/react` accepts React `>17 <20`. Member project of
      the OpenJS Foundation.
    - Pivot: group by (rows, with subtotals), split by (columns), many aggregates, expressions and
      date buckets. Drag and drop in its column list. Top N: not found in its docs.
    - Export: the viewer downloads the current view as CSV or Arrow. `export()` gives CSV, Arrow and
      HTML, and a chart as PNG. Its [FAQ](https://perspective-dev.github.io/guide/FAQ.md): "Perspective
      does not have built-in Excel export."
    - Saved views: `save()` and `restore()` as a JSON config. `restore()` rejects keys the format
      does not define. `migrate()` updates configs since 2.0.0.
    - Loading a file in the viewer and an accessibility statement: not found in its guide.
    - It publishes `llms.txt` and `llms-full.txt` for its docs.

??? info "Graphic Walker"

    - A Tableau-like React component: drag fields onto shelves for rows, columns, colour and more.
      0.6.0 needs React 19 (`react >=19.0.0`) and adds nested row and column headers, aggregate
      filters and a CSV, SVG and PNG export of the worksheet.
    - Its README: "upload your Data(csv/json) file, preview your data, and define the analytic type of
      columns (dimension or measure)".
    - Pivot: the package exports a `PivotTable` component, and the 0.6.0 release notes name it. It
      is not found in its README or docs site.
    - Rows, by its [FAQ](https://docs.kanaries.net/graphic-walker/faq): under 10K excellent,
      10K-100K good, 100K-1M usable, above 1M server-side computation. It "requires a browser
      environment for rendering".
    - Saved charts: a JSON spec, with a JSON Schema for its TerseSpec format. UI languages: English,
      Chinese, Japanese, and your own.
    - Subtotals, top N, .xlsx export and an accessibility statement: not found in its README or docs.

??? info "PivotTable.js and react-pivottable"

    - PivotTable.js needs jQuery and jQuery UI. Its last commit is from 2024-01-06. react-pivottable
      0.11.1 (2026-03-13) updated a dependency for React 19. The release before it is from 2020-11-19.
    - Drag and drop UI for rows and columns, one aggregator at a time, and derived attributes, such
      as a date format deriver. Table, heatmap and chart renderers (Plotly, C3, D3, Google Charts).
      Subtotals come from a third-party renderer named in its wiki. PivotTable.js has 14 locale packs
      besides English, react-pivottable none.
    - Its [FAQ](https://github.com/nicolaskruchten/pivottable/wiki/Frequently-Asked-Questions):
      "PivotTable.js is designed to be a browser-side component". Export is out of scope, with a TSV
      renderer to copy into Excel.
    - Open requests in react-pivottable: [Excel and PDF export](https://github.com/plotly/react-pivottable/issues/168),
      [click events](https://github.com/plotly/react-pivottable/issues/40).

??? info "AG Grid Enterprise"

    - Pivot mode, row groups and aggregation with a side bar and pivot panel. Pivoting, the Excel
      export, the Excel import and integrated charts are Enterprise features.
    - Grid state, the pivot among it, saves as a JSON object with a version and converts old state.
      See [grid state](https://www.ag-grid.com/react-data-grid/grid-state/).
    - In pivot mode "it is not possible to drill all the way down the leaf levels". See
      [server-side pivoting](https://www.ag-grid.com/react-data-grid/server-side-model-pivoting/).
    - Excel export: groups and merged header groups. "Cell styles will NOT be exported by default".
    - Its [accessibility page](https://www.ag-grid.com/react-data-grid/accessibility/) describes a
      WCAG and ARIA approach. A conformance claim was not found there.

??? info "Flexmonster"

    - Paid licences for a company, SaaS and OEM. A trial of at most 30 days, watermarked, for
      evaluation only: clause 3.1.1 of its
      [licence agreement](https://www.flexmonster.com/software-license-agreement/), "Last updated:
      October 15, 2026".
    - Rows: "you can load more than 1GB of data and display up to 1 million rows of grouped data".
      See [introduction](https://www.flexmonster.com/doc/introduction/).
    - [Export](https://www.flexmonster.com/doc/export-report/) to PDF, Excel, CSV, HTML and image,
      with caveats: "A node is not included in the exported file if its parent nodes are collapsed",
      and "the chart view or the grid and charts view can be exported only to PDF, HTML, or an image".
      Without a browser it recommends a headless browser (Puppeteer).
    - People load a local CSV or JSON file through Connect. Excel is not listed.
    - UI languages: localization files for 13 languages ship with it. See
      [localizing](https://www.flexmonster.com/doc/localizing-component/).
    - Data from Microsoft Analysis Services, SQL databases, MongoDB and Elasticsearch, some through
      its own server tools. See [data sources](https://www.flexmonster.com/doc/supported-data-sources/).
    - Reports save as a JSON object. See
      [save and restore](https://www.flexmonster.com/doc/save-and-restore-report/).
    - [Accessibility](https://www.flexmonster.com/doc/accessibility-overview/): "Flexmonster follows
      accessibility guidelines based on WCAG 2.1 and Section 508 standards". No conformance level or
      audit is named there.
    - Wrappers on npm: `react-flexmonster` for React 17 to 19, `ngx-flexmonster` for Angular 12 or
      later, and `vue-flexmonster`.

??? info "WebDataRocks"

    - Free of charge but not open source. Its [licence](https://www.webdatarocks.com/license-agreement/)
      (revision date October 20, 2026) forbids to "change, remove, disable, circumvent,
      or modify any: limitations included in Proprietary Code, including the 1 MB limitation on the
      data size loaded to WebDataRocks" and any "proprietary notice, copyright notice or label (e.g.,
      WebDataRocks logo and/or "WebDataRocks.com" text displayed when the WebDataRocks reporting tool
      is running)".
    - Packages: `@webdatarocks/webdatarocks` 1.4.23 (2026-04-13). The unscoped `webdatarocks` and
      `react-webdatarocks` (1.4.9, 2023-10-19) are deprecated. The React wrapper
      `@webdatarocks/react-webdatarocks` still declares React `^17.0.1`. Its docs do not mention
      React 18 and 19.
    - [Export](https://www.webdatarocks.com/doc/js/exporting/) "to a file in which format is the most
      convenient for you – PDF, Excel or HTML. Besides, you can print it as well."
    - People load a local CSV or JSON file from the toolbar. The drill-through view is view-only.
    - Charts: its docs describe integrations with amCharts, Highcharts, Google Charts and
      FusionCharts. Charts of its own were not found.

??? info "pivotkit"

    - Subtotals and grand totals, aggregations with "show values as", date grouping, filters with
      relative date ranges and top N, drill-down, undo and redo. See the [feature list](features.md).
    - Loading a CSV, JSON or Excel file in the report, with a preview, a type per column and a sheet
      picker, where the host allows it. See [load your own data](use/load-data.md).
    - The rows behind the report as CSV or JSON, where the host allows it. See
      [the table or the rows](use/export.md#the-table-or-the-rows-behind-it).
    - Views: versioned JSON with a published [JSON Schema](reference/view-file.md), shared as a file,
      as JSON or as a link. [pivotkit-report](reference/report.md) and the
      [command line](reference/cli.md) render them without a browser, and the command line also
      checks them in CI.
    - Keyboard and screen readers: every action by keyboard and by a menu. See
      [keyboard](use/keyboard.md). No conformance level is claimed.

## How this page was made

Each fact comes from the project's own documentation, its npm entry or its GitHub repository. The
tables link to the sources, checked on the date given. One page only summarised itself to the tool
that read it: Flexmonster's site refuses plain downloads. That page is linked all the same, but it is
worth a second look in a browser. Prices are left out. The licence links lead
to them.

The comparison on 2026-11-06 also covered other components. These were not checked again for this
page. Among them:

- MUI X Premium, Syncfusion, DevExtreme, Handsontable, RevoGrid and Univer: pivoting only in a paid
  edition
- TanStack Table, Tabulator and Glide: no pivot UI
- DuckDB-WASM and Arquero: engines without a UI
- Orb and Voyager

Corrections are welcome as an [issue](https://github.com/eizedev/pivotkit/issues).
