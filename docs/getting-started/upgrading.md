---
title: Upgrading
description: How to update pivotkit's packages, the image and the plugin, and what you must change for the newest release.
---

# Upgrading

For everyone who updates an installation of pivotkit. The first part says how to update, for each
way of installing. The second part lists the changes of the newest release that need your action,
with those of its minor release when the newest is a patch, and those of the next release once
`main` has any. Every other change is in the package's
`CHANGELOG.md`. [Versioning](../versioning.md) says which releases may break things.

## Update an installation { #update }

Read [what changed](#changes) before you update. For a setup others rely on, update to a version
you name and checked, not to whatever is newest. `npm view <package> version` names a package's
newest release.

pivotkit's packages of one release belong together. pivotkit-server and pivotkit-mcp in particular:
install both of one release in one command. A pivotkit-mcp that does not fit the pivotkit-server
beside it stops `serve` and `mcp` with "does not fit pivotkit-server" or "does not provide an export
named".

### Installed with `npm install --global` { #update-global }

```bash
npm outdated --global
npm install --global pivotkit-server@<version> pivotkit-mcp@<version> pivotkit-cli@<version>
pivotkit-server --version
```

- The [viewer page](../reference/records.md#records-viewer) needs pivotkit-element beside
  pivotkit-server, in the range pivotkit-server is tested with: add `pivotkit-element@<version>` to the command.
  With `npx`, the page does not run: pivotkit-element is not installed beside it.
- `npm update --global` takes every global package to its newest release, across minor versions
  too. Name the version instead.
- Install global packages into a folder you own, set as npm's `prefix`. Don't use `sudo`.
- To check the registry's signatures first, install the release into an empty folder and run
  `npm audit signatures` there. npm does not check them for global packages.

### In a project or an app folder { #update-project }

`npm update` stays inside the range in `package.json`. In 0.x, `^0.y.z` takes the later 0.y
patches, never the next minor version. For a new minor version, name it:

```bash
npm install <package>@<version>
npm audit signatures
```

### Started with `npx` { #update-npx }

`npx -y pivotkit-mcp` without a version takes the newest release at each start. When a global install
or one in a parent folder exists, `npx` runs that copy instead. Write the version into the
command: `npx -y pivotkit-mcp@<version>`. Use `@latest` only for a setup of your own: `-y` then runs
each new release unread. The same holds for `pivotkit-cli` and `pivotkit-server`.

### Restart what runs { #update-restart }

A running process keeps the version it started with.

- An MCP client over stdio starts the server per session. Restart the client.
- Restart `pivotkit-server serve` and `pivotkit-mcp --http`, for example
  `nssm restart pivotkit` for [the Windows service](powershell-universal.md#psu-service).

### A page that serves pivotkit-element { #update-element }

Pages that are open keep the version they loaded. Put the new `dist/` beside the old one, or replace
it in place without deleting the old chunks first, as [Serving `dist/`](../reference/element.md#serving)
says. A page loads the new version when it is reloaded.

### The container image { #update-image }

Each release of pivotkit-server builds the image. It holds pivotkit-mcp and pivotkit-cli of
the same commit, so a release of pivotkit-cli or pivotkit-mcp alone reaches the image with the next
pivotkit-server release. Its [tags](../reference/container.md): `<version>` never moves, `<major>.<minor>`
follows that minor version's highest patch, and `latest` follows the highest release, which can be a new
minor version. Use the exact version or its digest in production, and
[check the signature](../reference/container.md#verify) before you restart.

Pulling a tag does not change a running container. Make it again:

=== "docker run"

    ```bash
    docker pull ghcr.io/eizedev/pivotkit:<version>
    docker rm -f pivotkit
    # then the same docker run as before, with the new tag
    ```

    Token, keys and reports stay in the volume `pivotkit`. A configuration that writes to `/out`
    needs a volume there too, or the reports and drafts are lost with the container.

=== "Docker Compose"

    Set `PIVOTKIT_VERSION` (shell or `.env`) for
    [compose.example.yml](https://github.com/eizedev/pivotkit/blob/main/docker/compose.example.yml),
    then `docker compose pull` and `docker compose up -d`. With a `<major>.<minor>` tag, each pull
    takes that line's newest patch: check its signature too.

=== "Kubernetes"

    Write the exact version or the digest into the manifest. A node that pulled a moving tag once keeps
    that image, and `latest` is pulled at every start, so either updates when you don't expect it.
    Change the version and apply the manifest again, or use `kubectl set image`. The [example](kubernetes.md) replaces the pod
    (`strategy: Recreate`), as one output directory takes one server process.

`docker run --rm ghcr.io/eizedev/pivotkit:<version> --version` prints the version. Add `mcp` or
`cli` before `--version` for the others.

### The Claude Code plugin { #update-plugin }

The plugin holds only [the skill](mcp.md#skill), not the server. Update it on its own, then restart
Claude Code:

```bash
claude plugin marketplace update pivotkit
claude plugin update pivotkit-mcp@pivotkit
```

## What changed { #changes }

### In the next release { #next }

These changes are on `main` and come with the next release.

| Change | Applies to you when | Action |
| --- | --- | --- |
| `pivotkit render --strict --numbers shown` exits 1 if a non-zero value rounds to 0 (`shownZeros`) | a script renders CSV or JSON from local data with these flags | use JSON with [`--numbers full`](../reference/cli.md#options) to keep 15 significant digits, or omit `--strict` to write the rounded values with a warning |
| `pivotkit render` and `validate` stop with exit 2 when `--limit` drops the sheet a view names. They read the workbook's first sheet before, without a message. `describe` stops too; it read the view's sheet ([#806](https://github.com/eizedev/pivotkit/issues/806)) | a script runs them on a workbook with a low `--limit srcParamLength` or `srcParams` | give [`--sheet`](../reference/cli.md#the-sheet-of-a-workbook), or raise the limit |
| On the server's `refused` log lines, `limit` is always the name of the limit, such as `rest.records.concurrency`. Its number is in the new field `max` | a log parser, dashboard or alert reads the number from `limit` | read the number from [`max`](../reference/operations.md#lines), and `limit` as a text |
| A sheet of a workbook written by XlsxWriter whose formulas are all saved as 0 gives the new warning `FORMULAS_ALL_ZERO`. `pivotkit render`, `validate` and `describe` with `--strict` exit 1 for it. A saved view made on another sheet with such formulas does not load that sheet by itself ([#1562](https://github.com/eizedev/pivotkit/issues/1562)) | you load workbooks that a Python script wrote with XlsxWriter, also through pandas | [save the results](../use/load-data.md#empty-column): open the workbook in Excel and save it, or give each formula's result in the script |
| In the Export menu, the CSV files, the chart's images and all rows are one level deeper, under **CSV**, **Chart** and **All rows** ([#1567](https://github.com/eizedev/pivotkit/issues/1567)) | your tests click `export-csv`, `export-png`, `export-svg` or an `export-data-…` entry | click `topic-csv`, `topic-chart` or `topic-data` first. With `unchangedCsv` off, `export-csv` stays on the first level |
| New texts for the menu: `exportChart`, `exportAllRows`, `exportCsvKinds`, `exportChartKinds`, `settingInfo.exportPng` and `settingInfo.exportSvg`; for a shortened cell: `cellsCut` and `core.listMore`; for the import: `dataImport.notes.FORMULAS_ALL_ZERO`. `settingInfo.csvOther` takes `{name}`. `exportPrintGroup` is no longer shown | your `labels` are in a language of your own | add [the texts](../reference/localisation.md#csv-texts) |
| `pivotkit render --strict` as `xlsx` exits 1 if a text is longer than the 32,767 characters of an Excel cell (`cellsCut`) | a script renders workbooks with very long texts or lists from local data with `--strict` | render `csv`, which has the whole text, or omit `--strict` to write the workbook with a warning |

### From 0.19.0 to 0.19.1 { #from-0-19-0 }

**It fixes a vulnerability** ([security advisory](https://github.com/eizedev/pivotkit/security/advisories/GHSA-r64w-5r7h-rfjv)).
[Update](#update) every pivotkit package you use, and update them together. Nothing else needs a change.

Every package moves one patch: pivotkit-react and pivotkit-element to 0.19.1, pivotkit-core to 0.16.1,
pivotkit-server, pivotkit-mcp and pivotkit-xlsx to 0.13.1, pivotkit-cli and pivotkit-report to 0.12.1
and pivotkit-node to 0.7.1.

### From 0.18 to 0.19 { #from-0-18 }

Every package moves one minor with this release, because pivotkit-core does: pivotkit-react and
pivotkit-element from 0.18 to 0.19, pivotkit-core from 0.15 to 0.16, pivotkit-server and pivotkit-mcp
from 0.12 to 0.13, pivotkit-cli and pivotkit-report from 0.11 to 0.12, pivotkit-xlsx from 0.12 to
0.13 and pivotkit-node from 0.6 to 0.7.

**It has security fixes.** Update every pivotkit package you use, and update them together: a newer
pivotkit-core alone does not bring every fix.

- In a page or a script: those you use of pivotkit-core, pivotkit-react, pivotkit-element,
  pivotkit-report and pivotkit-xlsx.
- On a server: pivotkit-server and pivotkit-mcp [in one command](#update), or the image.
- On the command line: pivotkit-cli.

The section **Security** in each package's changelog lists the fixes, for example
[pivotkit-core](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-core/CHANGELOG.md), [pivotkit-react](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-react/CHANGELOG.md),
[pivotkit-xlsx](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-xlsx/CHANGELOG.md) and
[pivotkit-server](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-server/CHANGELOG.md).
The [other changelogs](https://github.com/eizedev/pivotkit/tree/main/packages) are beside them.

The tables list the changes that need an action. The first one is for everyone, the others are by what
you run. The packages' changelogs mark the breaks **Breaking** and list the other changes.

- [Every report](#from-0-18-reports), in a page, on a server or from the command line
- [A page or an application of your own](#from-0-18-page)
- [The server and the MCP server](#from-0-18-server)
- [The command line](#from-0-18-cli)
- [CSV files and workbooks](#from-0-18-files), whichever program writes or reads them

#### Every report { #from-0-18-reports }

| Change | Applies to you when | Action |
| --- | --- | --- |
| A number item on Rows, on Columns, in a filter list or in a chart has the locale's decimal mark: `1234,5` in a German report, not `1234.5`. It stays ungrouped, so `2024` and `10115` do not change. List Unique writes `; ` between numbers there: `1; 1,5; 2`. The CSV, TSV, HTML and JSON exports write the same text. An Excel workbook keeps the item as a number. Saved views that name such an item as `1.5`, in a rule on the label or as a chart's hidden or coloured entry, work as before, in every language ([#1481](https://github.com/eizedev/pivotkit/issues/1481)) | the report has a locale with a decimal comma, and a script reads such items or the lists of List Unique from an export, or your page reads headings or labels from `toGrid()`, `toSeries()`, `fieldItems()` or a chart event | read the item with the comma and split such a list at `;`, or set the view's `formatting.locale` to `en-US`. In chart data, `storedName` and `storedCategories` hold the names with a dot. A `colorMap` may name an entry either way |
| **Calendar order, reversed** in a field's menu writes a `custom` sort without `items` into the view ([#1410](https://github.com/eizedev/pivotkit/issues/1410)). The view version stays 2, but an earlier pivotkit takes such a sort for an error, `sortNoItems`. Its report shows the months forwards. Its server and MCP tools render no file and make no link or schedule of the view, and drop it as a configured saved view. Its CLI writes a file only with `--lenient`. The JSON Schemas of earlier releases refuse it too | a report with this release saves or shares views that an earlier server, MCP server, CLI or schema check reads, or your own code reads `items` of every `custom` sort | update the servers and the CLI before you save such views. In your code, read a sort without `items` as the field's own order |
| A report whose List Unique values have more than 25,000,000 characters in all, subtotals and totals included, is refused with `LIMIT_EXCEEDED` | your reports list very many or very long distinct values | take a list or a field off the report, or raise [`limits.listText`](../concepts/limits.md#limits) |
| An export whose cells hold more than 300,000,000 characters in all is refused with `LIMIT_EXCEEDED`. Export → Source data has no such limit | your exports repeat very long texts in very many cells | take a field or value off the report, or raise [`limits.exportText`](../concepts/limits.md#limits) |
| The chart in the HTML report is dark on a dark screen, in the default dark colours where you set none. The file is larger by about the size of the chart | you set brand colours in `tokens` or in a print template's plain `:root` rule | set the dark ones too: in [`darkTokens`](../reference/report.md#options), or in the template's [rule for a dark screen](../reference/print-template.md#dark-mode) |
| More print templates are refused with `INVALID_TEMPLATE`: a placeholder inside the `<style>`, `<script>`, `<title>` or `<textarea>` of an `<svg>` or `<math>`, behind an unusual comment, or right after `<` in a `<title>` | you have a print template of your own | render it once. The error names the line and the reason: [where a placeholder may stand](../reference/print-template.md#where-a-placeholder-may-stand) |

#### A page or an application of your own { #from-0-18-page }

| Change | Applies to you when | Action |
| --- | --- | --- |
| [Versions move together](#update) | you list pivotkit-core, pivotkit-report or pivotkit-xlsx yourself | update them to the release of pivotkit-react 0.19.0: core 0.16.0, report 0.12.0, xlsx 0.13.0 |
| pivotkit-react 0.19.0 needs pivotkit-core 0.16.0 and pivotkit-report 0.12.0: it imports names that earlier ones do not have | your page has no bundler and maps these packages with an import map | map all three together |
| Security fix: the number of findings left out told whether a value is in a field whose values are kept back, in every earlier version. The operations of `pivotkit-report/operations` now ask `env.exposesItems` for which fields they look up the items. `render`, and `validate`, `normalize`, `describeView` and `computePivot` of pivotkit-core, ask the option `itemHints` | a front end of your own runs `OPERATIONS` or calls these functions for people who may not see every field's values | set [`env.exposesItems`](../reference/report.md#operations) or `itemHints`, and keep `exposeFindings` on the result. With `pivotkit-server/policy`, both are `(field, code) => exposesItems(policy, field, code)`. Pass each error through [`withoutResultSize`](../reference/service-exports.md#policy) before a caller reads it |
| Security fix: `chartOptions` takes colours, fonts, `cursor` and the tooltip's settings only as plain CSS, and a data item's `tooltip` no longer as a text | you pass `chartOptions` | look at the chart and the console, which names what was left out ([the rules](../concepts/charts.md#chartoptions-for-developers)) |
| The menus offer each CSV twice, **CSV for Excel** and **CSV, unchanged**. `onExport` and `pivot-export` get both with the same `kind` and tell them apart by `formulaGuard` | the data holds text from strangers, or people open every CSV in a spreadsheet: the unchanged one has no guard against formulas. Or your page keeps or uploads the CSV files | turn the unchanged one off with [`unchangedCsv`](../reference/react.md#props), on pivotkit-server's viewer page with [`rest.browser.unchangedCsv`](../reference/records.md). A page that keeps both reads `formulaGuard` |
| `toCsv`, `toCsvBytes`, `rowsToCsv` and `rowsToCsvBytes` throw `INVALID_ARGUMENT` for a `separator` that is empty (`""`) or no text, or holds a quote, a line break, `=`, `+`, `-`, `@` or the minus sign `−`, also in full-width form such as `＠` ([core](../reference/core.md)) | your code passes such a separator, for example `" - "` or `"->"` | pass `,`, `;`, `\|` or a tab, or leave `separator` out |
| The copies and downloads of a drill-down keep to the report's `limits`, for a loaded file to its `importLimits`. They used the defaults before. Over a limit, a note says that the export failed | you lowered `limits.cells` or `limits.exportText`, or the same in `importLimits` | check that `cells` is at least (`drillDownLimit` + 1) x the fields of your data, or lower [`drillDownLimit`](../reference/react.md): 1,000 rows with 12 fields need 12,012 |
| After loading a file, a bar at the top of the report says what was loaded, in place of the short note ([#1467](https://github.com/eizedev/pivotkit/issues/1467)) | your tests look for that note (`.pk-toast`) | look for `[data-testid="load-bar"]` |
| Delete and Publish of a saved view name its sheet: three new texts, `viewOnSheet`, `deleteConfirmSheet` and `publishConfirmSheet` ([#1472](https://github.com/eizedev/pivotkit/issues/1472)) | your `labels` are in a language of your own, or change `deleteConfirm` or `publishConfirm` | add the three new ones too. Otherwise the locale's built-in language shows |
| The menus' CSV entries have [new texts](../reference/localisation.md#csv-texts). The import note `ERROR_CELLS` is one text, no longer one per plural form | your `labels` are in a language of your own, or change `exportCsv`, `exportDataCsv`, `drillCsv` or `ERROR_CELLS` | add the new texts, and write `ERROR_CELLS` as one text. Otherwise the locale's built-in language shows |
| The note `SEPARATOR` of a loaded file no longer has `params.name`, the English word for the separator. This holds for pivotkit-core's readers, `onDataLoad` and `pivot-data-load` ([#940](https://github.com/eizedev/pivotkit/issues/940)) | your own code reads `params.name` of this note | name the character in `params.separator` in your language, or show the note's English `message` |
| The import preview takes a separator's name from the new text `dataImport.separatorNames` ([#940](https://github.com/eizedev/pivotkit/issues/940)) | your `labels` are in a language of your own | add [`separatorNames`](../reference/localisation.md). Without it the names are English, as before |

#### The server and the MCP server { #from-0-18-server }

The server's viewer page offers the unchanged CSV too. The row on the menus in
[the table above](#from-0-18-page) says how to turn it off.

| Change | Applies to you when | Action |
| --- | --- | --- |
| pivotkit-mcp 0.13 needs pivotkit-server 0.13. pivotkit-server 0.13 takes pivotkit-element 0.19 for the [viewer page](../reference/records.md#records-viewer), so npm does not keep 0.18 next to it | you run pivotkit-server with pivotkit-mcp or pivotkit-element installed | [update them in one command](#update-global) |
| Which file a `file:` path may read is decided on every request: a configured source's file keeps the source's scopes and policy, also after it moved, and `list_sources` leaves it out. Other versions beside it are under `files.scopes` and `files.policy` | you set `files.allowDirs`, and a source's file or a copy of it lies in one of these directories | run `check-config`, which warns where the directory is less strict than the source, and move the files or [tighten `files.policy`](../reference/mcp.md#sources) |
| A column with a number in brackets, such as `Email (2)` or `Salary (2023)`, keeps to the rule for `Email` or `Salary` where that is stricter than the level it had | a policy names the column without the number at `summary` or `values`, and reports show the values of the numbered one | add a [rule for the numbered column](../privacy.md#personal-data) with the level it should have |
| pivotkit-server, pivotkit-mcp over HTTP and `serveFetch` close the connection of a client that stops reading its answer for 60 seconds ([#1520](https://github.com/eizedev/pivotkit/issues/1520)) | people pause large downloads for longer or read over very slow networks, or a program stops reading a large answer for longer | set [`http.answerIdleMs`](../reference/mcp.md#http) to a longer time, or to `0` for no limit. A host of `serveFetch` sets [`limits.idleMs`](../reference/service-exports.md) |
| A source whose file takes more than 5 seconds to look up is refused with `FILE_NOT_AVAILABLE`, also on a share that is only slow. Files by path under `files.allowDirs` are then refused too. If a source's file, a print template, a view or a token file cannot be looked up at the start, the server deletes no old reports until its next start. An `output.dir` that is full then refuses new ones | such files are on a network drive (NFS or SMB) that is slow or can stop answering | run `check-config` and [read what to keep on a local disk](../reference/network-drives.md). Watch the log for these warnings and the free space of `output.dir`, and restart the server once the share answers. In a container, leave it [30 seconds to stop](../reference/container.md#health), not less |

#### The command line { #from-0-18-cli }

| Change | Applies to you when | Action |
| --- | --- | --- |
| `pivotkit render`, `validate` and `describe` with `--strict` exit 1 for a workbook with formulas that were saved without their result. These cells are empty, as before; the warning `FORMULAS_WITHOUT_VALUE` is new | a script runs one of these commands with `--strict` on workbooks that a program wrote, such as PowerShell's `Export-Excel` without `-Calculate` | [save the results](../use/load-data.md#empty-column): open the workbook in Excel and save it, or write it with `Export-Excel -Calculate`. Or run the command without `--strict` |

#### CSV files and workbooks { #from-0-18-files }

| Change | Applies to you when | Action |
| --- | --- | --- |
| CSV files have a `'` inside a text where a spreadsheet could start a formula: `Meet;'=2+3` ([what is guarded](../security.md#exports)) | a script reads text from a CSV and compares it | write the CSV with [`formulaGuard: false`](../reference/core.md) or `--formula-guard off`, or take **CSV, unchanged** in the report |
| The first cell of a CSV file: one that starts with `ID` is in quotes when the file has no byte order mark, one that starts with `sep=` gets a `'` ([what is guarded](../security.md#exports)) | a script matches the start of the file as text, such as `^ID,` | read the file with a CSV parser, or write it with `formulaGuard: false` |
| A CSV file of one column has a value with a comma, a semicolon, a vertical bar or a tab in quotes: `"1,5"`, not `1,5`. The unchanged CSV has them too ([core](../reference/core.md)) | a script reads such a file line by line | read the file with a CSV parser |
| Export → Source data: the CSV for Excel, `<name>-data.csv`, has the separator and the decimal mark of the report's language: `;` and `1234,5` in German. It had `,` and `1234.5` in every language. In every language, a blank stands before a time, `2026-07-03 08:15:00`, not a `T` ([what it holds](../use/export.md#what-each-one-holds)) | a program reads this file, or your page takes it from `onExport` or `pivot-export`, and the report's language writes a decimal comma or the data has times | take **All rows as CSV, unchanged**, `formulaGuard: false` in `onExport`. It has `,`, `.` and `T` in every language. Where you turned `unchangedCsv` off, take the JSON |
| pivotkit-xlsx refuses a workbook that breaks the file format, as `DAMAGED`. Some of these were read before, with a value missing or wrong ([what is refused](../security.md#untrusted-workbooks)) | you load workbooks that a program other than Excel wrote | try one of each program. Open a refused one in Excel and save it, or correct the program |
| A workbook whose cells repeat texts to more than 512,000,000 characters in all is refused with `LIMIT_EXCEEDED` | your workbooks repeat very long texts in very many cells | load a smaller extract, or raise [`limits.repeatedText`](../concepts/limits.md#limits) |
| A saved view made on another sheet of a loaded workbook does not load that sheet by itself when it has such formulas. The preview stays open with the note | people open saved views on workbooks with such formulas | click **Load data** in the preview, or [save the results](../use/load-data.md#empty-column) in the workbook |

## Older releases { #older }

The changes of 0.18 and earlier, with pivotkit-server and pivotkit-mcp 0.12, are in each package's changelog:
[pivotkit-react](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-react/CHANGELOG.md),
[pivotkit-server](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-server/CHANGELOG.md),
[pivotkit-mcp](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-mcp/CHANGELOG.md),
[pivotkit-cli](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-cli/CHANGELOG.md) and
the [other packages](https://github.com/eizedev/pivotkit/tree/main/packages). Read the entries marked
**Breaking** and the sections "Upgrading from" of every minor version from yours to the new one.
Earlier versions of this page have the details:
[0.18](https://github.com/eizedev/pivotkit/blob/485c3c023389deeb9af9724ff915c2126561e486/docs/getting-started/upgrading.md?plain=1#L134),
[0.17](https://github.com/eizedev/pivotkit/blob/ebc83c50efad58c33a2f4f8aa7a0601fc22d4491/docs/getting-started/upgrading.md?plain=1#L134),
[0.16](https://github.com/eizedev/pivotkit/blob/a8f2486b91f82caddd2832949946f9414a2f8602/docs/getting-started/upgrading.md?plain=1#L124),
[0.15](https://github.com/eizedev/pivotkit/blob/13c2808af527572c077a2c83b56ff2c0bb5c5d44/docs/getting-started/upgrading.md?plain=1#L118),
[0.14](https://github.com/eizedev/pivotkit/blob/7b34f67e9055d36233bdcc02734954cfad420f7c/docs/getting-started/upgrading.md?plain=1#L118),
[0.13](https://github.com/eizedev/pivotkit/blob/bf53d3d1109513c224a00dffcbf3e19c2c6607fc/docs/getting-started/upgrading.md?plain=1#L118),
[0.12](https://github.com/eizedev/pivotkit/blob/e067be1fbab81946c7116ffda2aa2803ea52ed22/docs/getting-started/upgrading.md?plain=1#L118),
[0.11](https://github.com/eizedev/pivotkit/blob/fb7696cde3196b091ff25f2e068850aa0b00d572/docs/getting-started/upgrading.md?plain=1#L114),
[0.10](https://github.com/eizedev/pivotkit/blob/a1ff8bd8b3e91317d6fae46b074b87d019ebfcb9/docs/getting-started/upgrading.md?plain=1#L114),
[0.9](https://github.com/eizedev/pivotkit/blob/152bc7809fd41021a0650996f685e657cf1fbb89/docs/getting-started/upgrading.md?plain=1#L138)
and [0.4 to 0.8](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md).
