<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/header-dark.svg">
    <img src="assets/header-light.svg" alt="pivotkit" height="90">
  </picture>
</p>

<h3 align="center">The pivot report people build themselves,<br>and your apps, scripts and AI clients reuse it.</h3>

<p align="center">pivotkit looks good, handles a million rows in the browser, and people get started
without reading a manual first. Put it into the app you have, open it filtered from your dashboards, and let your
own server feed it live data per person.</p>

<p><a href="https://pivotkit.eize.dev/demo/"><img src="docs/assets/clips/tour.gif" width="100%"
  alt="Screencast: an Excel file dropped onto pivotkit, a report built by drag and drop, table and chart side by side, a filter, the rows behind a value and the Excel export"></a></p>

<p align="center"><a href="https://pivotkit.eize.dev/demo/"><b>Try pivotkit</b></a> ·
<a href="https://pivotkit.eize.dev/">Documentation</a> ·
<a href="https://pivotkit.eize.dev/compare/">Comparison</a> · <a href="#releases-and-changelogs">Releases</a> ·
<a href="https://github.com/eizedev/pivotkit/discussions">Discussions</a></p>

<p align="center"><a href="https://github.com/eizedev/pivotkit/actions/workflows/ci.yml"><img src="https://github.com/eizedev/pivotkit/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT"></a></p>

## What pivotkit does

Someone builds a report by dragging fields. pivotkit keeps it as a **view**: plain JSON that cannot
run code. Every part of pivotkit reads the same view, so the numbers stay the same wherever the
report shows up.

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/assets/readme/one-view-phone-dark.svg">
  <source media="(max-width: 600px)" srcset="docs/assets/readme/one-view-phone-light.svg">
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/one-view-dark.svg">
  <img src="docs/assets/readme/one-view-light.svg"
    alt="One view, every output: people drag fields, pivotkit keeps the report as one view in plain JSON, and the same view feeds the report in your app, the Excel, CSV and HTML exports, the command line and CI, the REST service and the MCP server">
</picture>

- **For the people who read the data.** Rows, columns, values and filters by drag and drop. Shares
  of a total, differences, running totals and ranks, top N, dates grouped by year, quarter or
  weekday: the [feature list](https://pivotkit.eize.dev/features/) has them all. Table and chart
  [side by side](https://pivotkit.eize.dev/use/charts/#both): a click on a number, or a double click
  on a bar or point, shows the [rows behind it](https://pivotkit.eize.dev/use/drill-down/). The
  [Excel export](https://pivotkit.eize.dev/use/export/) keeps layout and colour scales.
- **With their own file.** Where the app allows it, people drop an Excel workbook, a CSV, TSV, text
  or JSON file onto the report, or paste cells copied in Excel or Google Sheets. A preview shows what
  was read: pick the sheet, check each column's type. The data stays in the browser.
- **In your app.** The [React component](https://pivotkit.eize.dev/getting-started/react/), also in
  [PowerShell Universal](https://pivotkit.eize.dev/getting-started/react/#powershell-universal), or
  the [web component](https://pivotkit.eize.dev/getting-started/web-component/) `<pivot-report>` for
  pages without React, such as Angular or PHP. People answer new questions themselves, so you build
  fewer fixed reports.
- **From your server.** [One container](https://pivotkit.eize.dev/getting-started/server-in-5-minutes/)
  runs the REST service and the MCP server. They read the sources you configure, check who signed
  in, through your OAuth sign-in provider or tokens you issue, and show each person only what the
  policy allows.
- **With AI clients.** Claude, VS Code and other [MCP clients](https://pivotkit.eize.dev/getting-started/mcp/)
  build the same reports. The model gets rows only where the policy shows them:
  [what reaches an AI model](https://pivotkit.eize.dev/model-data/).

## Drop in your own file

No upload. Where your app allows it, people drag a file onto the report or paste cells copied in
Excel, check a preview and work with the data a moment later.

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/assets/readme/own-file-phone-dark.svg">
  <source media="(max-width: 600px)" srcset="docs/assets/readme/own-file-phone-light.svg">
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/own-file-dark.svg">
  <img src="docs/assets/readme/own-file-light.svg"
    alt="A file dropped onto the report opens a preview, where people pick the sheet and check each column's type; Load data then shows the file's columns as fields, and Undo goes back to the app's data">
</picture>

- Workbooks with several sheets: pick one, hidden sheets are marked. A saved view remembers its sheet.
- German and English numbers and dates. A postcode such as `01067` stays text, and a value like
  `1,234` asks what it means.
- Large files show their progress and can be cancelled. Excel files need the
  [pivotkit-xlsx plugin](https://pivotkit.eize.dev/reference/plugins/#pivotkit-xlsx).

[Load your own data](https://pivotkit.eize.dev/use/load-data/)

## Built into the app you already have

A dashboard shows the big picture. pivotkit answers the next question. A click on a bar in your own
chart opens the report already filtered, and people drag on from there.

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/assets/readme/dashboard-click-phone-dark.svg">
  <source media="(max-width: 600px)" srcset="docs/assets/readme/dashboard-click-phone-light.svg">
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/dashboard-click-dark.svg">
  <img src="docs/assets/readme/dashboard-click-light.svg"
    alt="A click on a bar in your own dashboard sets the filter Region = North in the view, and the pivot report shows North only, ready for people to drag on">
</picture>

A few lines in your chart's click handler set the filter. A link can carry the same view, with its
fields and filters.
[Open the report from your dashboard](https://pivotkit.eize.dev/embed/#open-the-report-from-your-dashboard) ·
[Share and link views](https://pivotkit.eize.dev/concepts/sharing/)

## Live data from your server

The report can read its rows from pivotkit-server itself. Your page hands it a short-lived token.
The server checks who is asking, applies the policy and reads the source. Scripts and AI clients ask
the same server and get the same numbers.

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/assets/readme/live-server-phone-dark.svg">
  <source media="(max-width: 600px)" srcset="docs/assets/readme/live-server-phone-light.svg">
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/live-server-dark.svg">
  <img src="docs/assets/readme/live-server-light.svg"
    alt="The report on your page or on the server's viewer page, a script and an AI client all ask pivotkit-server; it checks who is asking, applies the policy to rows and fields, and reads your sources: files, HTTP APIs or your own code">
</picture>

A live link opens the report with its filters on the server's viewer page, which signs the person
in. Live rows (`server`) and the viewer page (`rest.browser.viewer`) are off by default.
[Live rows in the browser](https://pivotkit.eize.dev/reference/live-rows/) ·
[Server in 5 minutes](https://pivotkit.eize.dev/getting-started/server-in-5-minutes/)

## Make it yours

pivotkit takes on your company's look and name instead of showing its own.

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/assets/readme/make-it-yours-phone-dark.svg">
  <source media="(max-width: 600px)" srcset="docs/assets/readme/make-it-yours-phone-light.svg">
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/make-it-yours-dark.svg">
  <img src="docs/assets/readme/make-it-yours-light.svg"
    alt="Your --pk- CSS tokens style the table and chart in light and dark, the HTML report and print, and the Excel export alike; the server's branding settings put your name, icon and links on its pages">
</picture>

- **Your design.** Every colour, font, spacing, size, corner, focus ring and duration is a `--pk-*` CSS token.
  The chart, the HTML report, print and the Excel export take the same tokens. The report follows
  `data-theme` on your page or the system setting. [Theming](https://pivotkit.eize.dev/reference/theming/)
- **Your words.** English and German built in. Replace any text, or add your own language.
  [Localisation](https://pivotkit.eize.dev/reference/localisation/)
- **Your name.** The REST service and the MCP server show your name and link your own documentation
  or none; the MCP server and its page show your icon: [your own name and links](https://pivotkit.eize.dev/reference/branding/).
  The view files the report writes can point to your own copy of the schema
  ([`schemaUrl`](https://pivotkit.eize.dev/reference/react/#prop-schemaurl)).

## See it

<table>
<tr>
<td width="50%" valign="top"><b>HTML report</b><br>Ready to print or save as PDF<br><a href="https://pivotkit.eize.dev/assets/screenshots/readme-report-light.png"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshots/readme-report-dark.png">
  <img src="docs/assets/screenshots/readme-report-light.png" width="100%" alt="The HTML report of the export: chart, table, source, filters and time">
</picture></a></td>
<td width="50%" valign="top"><b>Export</b><br>Excel, CSV, chart image, copy<br><a href="https://pivotkit.eize.dev/assets/screenshots/readme-export-light.png"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshots/readme-export-dark.png">
  <img src="docs/assets/screenshots/readme-export-light.png" width="100%" alt="The Export menu: Excel, CSV, HTML report, chart image, print or PDF, copy, source data">
</picture></a></td>
</tr>
<tr>
<td width="50%" valign="top"><b>Drill-down</b><br>Click a value to see its rows<br><a href="https://pivotkit.eize.dev/assets/screenshots/readme-drill-light.png"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshots/readme-drill-dark.png">
  <img src="docs/assets/screenshots/readme-drill-light.png" width="100%" alt="The rows behind one value: a click on Dubai in February 2025 opens them beside the table">
</picture></a></td>
<td width="50%" valign="top"><b>Charts</b><br>Average, trend and target lines<br><a href="https://pivotkit.eize.dev/assets/screenshots/readme-chart-light.png"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshots/readme-chart-dark.png">
  <img src="docs/assets/screenshots/readme-chart-light.png" width="100%" alt="A line chart of monthly revenue with its average, trend and a target">
</picture></a></td>
</tr>
</table>

Open a picture to see it full size. Every feature: [feature list](https://pivotkit.eize.dev/features/).
Side by side with other pivot components, with a source and date for each cell:
[comparison](https://pivotkit.eize.dev/compare/).

## Start here

- **See it first:** [try pivotkit](https://pivotkit.eize.dev/demo/) in the browser, on the command
  line or in a container.
- **Build reports:** the six-step [quick start](https://pivotkit.eize.dev/use/quick-start/).
- **Put it in your app:** [Embed pivotkit](https://pivotkit.eize.dev/embed/).
- **Run the server:** one `docker run` starts the REST service and the MCP server:
  [server in 5 minutes](https://pivotkit.eize.dev/getting-started/server-in-5-minutes/).
- **Use a running server:** the [REST service](https://pivotkit.eize.dev/getting-started/rest/)
  from curl or PowerShell, the [MCP server](https://pivotkit.eize.dev/getting-started/mcp/) from an AI client.
- **Get a designed PDF:** [Pagestone](https://pagestone.dev/), a separate self-hosted engine,
  prints pivotkit views in multi-page PDFs with your design.

## Good to know

- The report reads only what you give it: rows from your app, a file a person drops, which stays on
  the page, or a source on your own pivotkit-server.
- It is measured up to 1,000,000 rows in the browser, on one Apple M4 machine: the first table takes
  1 to 2.5 s, and the page waits meanwhile. A filter or a field then takes about 0.1 s. For more
  rows, aggregate on the server first.
  [Measured performance](https://pivotkit.eize.dev/concepts/limits/#measured-in-the-browser)
- Charts: bars, stacked and horizontal bars, lines, area, pie, donut, heatmap, bars with lines,
  treemap.
- It is not access control. Whoever sees the report can read every row the app passes. The server's
  policy decides what reaches a person or a model. [Security](https://pivotkit.eize.dev/security/) ·
  [Security policy](SECURITY.md)
- pivotkit sends nothing home: [network requests](https://pivotkit.eize.dev/security/#network).
  The report runs in Chrome and Edge from 111, Firefox from 113 and Safari from 16.4:
  [browser support](https://pivotkit.eize.dev/browser-support/). The engine, the command line and
  the services run in Node 24 or later.
  [What works with pivotkit](https://pivotkit.eize.dev/compatibility/)

> [!NOTE]
> pivotkit is 0.x. A minor release (0.y to 0.y+1) can break things. Each break is marked
> **Breaking** in the changelog, and [Upgrading](https://pivotkit.eize.dev/getting-started/upgrading/)
> says what to do. [Versioning](https://pivotkit.eize.dev/versioning/) has the full promise.

## Packages

- [pivotkit-react](packages/pivotkit-react/) [![npm version of pivotkit-react](https://img.shields.io/npm/v/pivotkit-react?label=npm)](https://www.npmjs.com/package/pivotkit-react): the React 18/19 report builder, also in PowerShell Universal. The host provides React and ECharts.
  `npm install pivotkit-react react react-dom echarts`
- [pivotkit-element](packages/pivotkit-element/) [![npm version of pivotkit-element](https://img.shields.io/npm/v/pivotkit-element?label=npm)](https://www.npmjs.com/package/pivotkit-element): the report builder as the web component `<pivot-report>`,
  for Angular, PHP and plain HTML. `npm install pivotkit-element`
- [pivotkit-core](packages/pivotkit-core/) [![npm version of pivotkit-core](https://img.shields.io/npm/v/pivotkit-core?label=npm)](https://www.npmjs.com/package/pivotkit-core): the engine in plain JavaScript, without UI. `npm install pivotkit-core`
- [pivotkit-xlsx](packages/pivotkit-xlsx/) [![npm version of pivotkit-xlsx](https://img.shields.io/npm/v/pivotkit-xlsx?label=npm)](https://www.npmjs.com/package/pivotkit-xlsx): a [plugin](https://pivotkit.eize.dev/reference/plugins/) that
  reads Excel workbooks in the browser. `npm install pivotkit-xlsx`
- [pivotkit-report](packages/pivotkit-report/) [![npm version of pivotkit-report](https://img.shields.io/npm/v/pivotkit-report?label=npm)](https://www.npmjs.com/package/pivotkit-report): [reports without a browser](https://pivotkit.eize.dev/reference/report/)
  as JSON, CSV, XLSX, SVG or HTML. `npm install pivotkit-report echarts`
- [pivotkit-cli](packages/pivotkit-cli/) [![npm version of pivotkit-cli](https://img.shields.io/npm/v/pivotkit-cli?label=npm)](https://www.npmjs.com/package/pivotkit-cli): the [command line](https://pivotkit.eize.dev/reference/cli/) `pivotkit`.
  `npm install --global pivotkit-cli`
- [pivotkit-server](packages/pivotkit-server/) [![npm version of pivotkit-server](https://img.shields.io/npm/v/pivotkit-server?label=npm)](https://www.npmjs.com/package/pivotkit-server): the [REST service](https://pivotkit.eize.dev/reference/rest/),
  also as a [container image](https://pivotkit.eize.dev/reference/container/).
  `npm install --global pivotkit-server pivotkit-mcp`
- [pivotkit-mcp](packages/pivotkit-mcp/) [![npm version of pivotkit-mcp](https://img.shields.io/npm/v/pivotkit-mcp?label=npm)](https://www.npmjs.com/package/pivotkit-mcp): the [MCP server](https://pivotkit.eize.dev/reference/mcp/),
  over stdio or HTTP. `npx -y pivotkit-mcp`

[pivotkit-node](packages/pivotkit-node/) is internal: the command line and the server share it.

## Example

The report builder in React. Try it in the [playground](https://pivotkit.eize.dev/playground/):

```jsx
import { PivotReport } from "pivotkit-react";
import "pivotkit-react/styles.css";

<PivotReport data={rows} defaultView={{ rows: ["Region"], values: [{ field: "Sales", agg: "sum" }] }} onViewChange={save} />
```

The web component and the engine without UI: [Embed pivotkit](https://pivotkit.eize.dev/embed/).

The command line, on example files it writes itself:

```bash
npx pivotkit-cli example                 # sales.csv and two views
npx pivotkit-cli render sales.pivotkit.json --data sales.csv -o sales.html
npx pivotkit-cli render sales.csv --rows Region --values sum:Revenue -o by-region.html   # no view file
```

The REST service and the MCP server in a container, with example data. The server makes a token at
its first start. Step by step:
[server in 5 minutes](https://pivotkit.eize.dev/getting-started/server-in-5-minutes/). The image
also serves this documentation at `/docs/`, without sign-in, for installations without internet
access; `docs.serve` turns it off ([container image](https://pivotkit.eize.dev/reference/container/#docs)).

```bash
docker run -d --name pivotkit -p 127.0.0.1:3333:3333 \
  -v pivotkit:/var/lib/pivotkit ghcr.io/eizedev/pivotkit:0.13.0
curl -H "Authorization: Bearer $(docker exec pivotkit pivotkit-server token show admin)" \
  http://127.0.0.1:3333/api/v1/sources
```

The package READMEs are short npm pages that link to the [documentation](https://pivotkit.eize.dev/).

## Development

Start with these:

- [CONTRIBUTING.md](CONTRIBUTING.md) - how to set up, change, test and open a pull request.
- [PRODUCT.md](PRODUCT.md) - what pivotkit is and is not.
- [AGENTS.md](AGENTS.md) - layout, commands and code rules. AI assistants start here.
- [RELEASING.md](RELEASING.md) - how a release runs.

```bash
npm ci
npm run lint
npm run types
npm test
npm run playground   # http://localhost:5173
```

## Releases and changelogs

Each package has releases of its own. The [GitHub releases](https://github.com/eizedev/pivotkit/releases)
list them with their notes. Each package keeps a `CHANGELOG.md`:
[core](packages/pivotkit-core/CHANGELOG.md), [react](packages/pivotkit-react/CHANGELOG.md),
[element](packages/pivotkit-element/CHANGELOG.md), [xlsx](packages/pivotkit-xlsx/CHANGELOG.md),
[report](packages/pivotkit-report/CHANGELOG.md), [node](packages/pivotkit-node/CHANGELOG.md),
[cli](packages/pivotkit-cli/CHANGELOG.md),
[server](packages/pivotkit-server/CHANGELOG.md), [mcp](packages/pivotkit-mcp/CHANGELOG.md).
Before you update, read [Upgrading](https://pivotkit.eize.dev/getting-started/upgrading/).
[Versioning](https://pivotkit.eize.dev/versioning/) says which releases may break things.

## Questions and help

- Questions, ideas and what you built with pivotkit:
  [Discussions](https://github.com/eizedev/pivotkit/discussions).
- Tried pivotkit? Tell us where it got in your way:
  [Feedback wanted](https://github.com/eizedev/pivotkit/discussions/1460).
- Bugs and concrete feature requests: [issues](https://github.com/eizedev/pivotkit/issues).
- Security problems: report them [privately](https://github.com/eizedev/pivotkit/security/advisories/new).

## License

[MIT](LICENSE). pivotkit draws its charts with [Apache ECharts](https://echarts.apache.org/), licensed
Apache-2.0.

The icon, header and social preview in `assets/` and `docs/assets/icon.svg` come from
[eizedev/brand](https://github.com/eizedev/brand). Their licence is
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

The screenshots of the weather show data by [Open-Meteo.com](https://open-meteo.com/)
([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). It contains modified Copernicus Climate
Change Service information 2023 (ERA5) and 2019 (ERA5-Land), and ECMWF IFS data.
The other screenshots show generated sample sales data.
The playground's real data sets keep the licences of their sources.
[examples/playground/data/SOURCES.md](examples/playground/data/SOURCES.md) lists them.
