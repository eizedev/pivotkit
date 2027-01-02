# Changelog

All notable changes to `pivotkit-cli` are documented in this file. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this package adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.16.0] - 2027-01-02

### Changed

- Depends on `pivotkit-core` `^0.20.0` (was `^0.19.0`), `pivotkit-node` `^0.11.0` (was `^0.10.0`),
  `pivotkit-report` `^0.16.0` (was `^0.15.0`) and `pivotkit-xlsx` `^0.17.0` (was `^0.16.0`).
- The chart in an HTML report and in an SVG file has the shared standard's greys for its axis and grid lines.
  [Keep the former values](https://pivotkit.eize.dev/getting-started/upgrading/#from-0-22)
  ([#1911](https://github.com/eizedev/pivotkit/issues/1911)).

## [0.15.0] - 2026-12-31

### Changed

- Depends on `pivotkit-core` `^0.19.0` (was `^0.18.0`), `pivotkit-xlsx` `^0.16.0` (was `^0.15.0`),
  `pivotkit-report` `^0.15.0` (was `^0.14.0`) and `pivotkit-node` `^0.10.0` (was `^0.9.0`).
- Reports have the new default colours of `pivotkit-report`, and views take `conditional.midpoint`. The
  example views use the new colours, and the Corporate template names twelve series colours ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).

## [0.14.0] - 2026-12-29

### Added

- `pivotkit sources` lists each source's named views by name and title and the parameter names a
  link can carry. `--json` already includes both ([#725](https://github.com/eizedev/pivotkit/issues/725),
  [#1771](https://github.com/eizedev/pivotkit/pull/1771), thanks @KirDE).
- `pivotkit sources <id>` lists the source's named views and link parameters too, also in `--json`.
  A token that may not list the sources gets a warning instead of the link parameters
  ([#1852](https://github.com/eizedev/pivotkit/issues/1852)).

### Changed

- Depends on `pivotkit-core` `^0.18.0` (was `^0.17.0`), `pivotkit-xlsx` `^0.15.0` (was `^0.14.0`),
  `pivotkit-report` `^0.14.0` (was `^0.13.0`) and `pivotkit-node` `^0.9.0` (was `^0.8.0`).
- `render --numbers shown` counts values rounded to zero directly in the grid, so large CSV and
  JSON exports use less time and memory ([#1691](https://github.com/eizedev/pivotkit/issues/1691),
  [#1702](https://github.com/eizedev/pivotkit/pull/1702), thanks @KirDE).
- **Breaking:** `render --url` warns when the server reports a cell cut to Excel's limit (`cellsCut`).
  With `--strict` it exits 1 and writes no file. The server reports it only when every field of the
  view is at `show`. An older server does not report it, so update both.
  See [upgrading](https://github.com/eizedev/pivotkit/blob/262284c197b8a93a3fa5cdb7aebd85cacb8f5a04/docs/getting-started/upgrading.md?plain=1#L144)
  ([#1685](https://github.com/eizedev/pivotkit/issues/1685),
  [#1710](https://github.com/eizedev/pivotkit/pull/1710), thanks @KirDE).

## [0.13.0] - 2026-12-28

### Changed

- Depends on `pivotkit-core` `^0.17.0` (was `^0.16.1`), `pivotkit-node` `^0.8.0` (was `^0.7.1`),
  `pivotkit-report` `^0.13.0` (was `^0.12.1`) and `pivotkit-xlsx` `^0.14.0` (was `^0.13.1`).
- **Breaking:** `render`, `validate` and `describe` warn when all formulas of a sheet from XlsxWriter are
  saved as 0 (`FORMULAS_ALL_ZERO`), so with `--strict` they exit 1 for it. Open the workbook in Excel and
  save it ([upgrading](https://github.com/eizedev/pivotkit/blob/d6427d9c614c728217f836c7f4e22ffa0246e1f8/docs/getting-started/upgrading.md?plain=1#L132),
  [#1562](https://github.com/eizedev/pivotkit/issues/1562)).
- **Breaking:** On local data, `render --strict` as `xlsx` now exits with 1 when a text is longer than the
  32,767 characters of an Excel cell. The new warning `cellsCut` counts the cells and names the first.
  `csv` has the whole text
  ([upgrading](https://github.com/eizedev/pivotkit/blob/d6427d9c614c728217f836c7f4e22ffa0246e1f8/docs/getting-started/upgrading.md?plain=1#L132),
  [#1563](https://github.com/eizedev/pivotkit/issues/1563)).
- **Breaking:** On local CSV and JSON exports, `render --strict --numbers shown` now exits with 1
  when a non-zero value rounds to 0. The new warning `shownZeros` counts these values. Use
  JSON with `--numbers full` to keep 15 significant digits. Runs with a server are unchanged
  ([upgrading](https://github.com/eizedev/pivotkit/blob/d6427d9c614c728217f836c7f4e22ffa0246e1f8/docs/getting-started/upgrading.md?plain=1#L132),
  [#662](https://github.com/eizedev/pivotkit/issues/662),
  [#1343](https://github.com/eizedev/pivotkit/pull/1343), thanks @KirDE).
- **Breaking:** `render`, `validate` and `describe` stop with exit 2 when `--limit srcParamLength` or
  `srcParams` drops the workbook sheet a view names. The message names the limit and `--sheet`.
  `render` and `validate` read the first sheet before, `describe` the view's
  ([upgrading](https://github.com/eizedev/pivotkit/blob/d6427d9c614c728217f836c7f4e22ffa0246e1f8/docs/getting-started/upgrading.md?plain=1#L132),
  [#806](https://github.com/eizedev/pivotkit/issues/806)).

### Fixed

- On Windows, `pivotkit login`, `token` and `logout` wait when another run is still deleting its
  sign-in lock, instead of failing with `EPERM` at once
  ([#1532](https://github.com/eizedev/pivotkit/issues/1532),
  [#1584](https://github.com/eizedev/pivotkit/pull/1584), thanks @KirDE).

### Security

- This release fixes a vulnerability. Update every pivotkit package you use. Details:
  [security advisory](https://github.com/eizedev/pivotkit/security/advisories/GHSA-w7qv-76v5-wjqp).

## [0.12.1] - 2026-12-27

### Changed

- Depends on `pivotkit-core` `^0.16.1` (was `^0.16.0`), `pivotkit-xlsx` `^0.13.1` (was `^0.13.0`),
  `pivotkit-report` `^0.12.1` (was `^0.12.0`) and `pivotkit-node` `^0.7.1` (was `^0.7.0`).

### Security

- This release fixes a vulnerability. Update every pivotkit package you use. Details:
  [security advisory](https://github.com/eizedev/pivotkit/security/advisories/GHSA-r64w-5r7h-rfjv).

## [0.12.0] - 2026-12-23

### Added

- `--schema-url` and `PIVOTKIT_SCHEMA_URL` name the folder that holds the view file's JSON Schema in
  your network. `render --save-view` and `describe --suggest` write that address into `$schema`, so
  editors without internet access can check the file
  ([your own schema address](https://pivotkit.eize.dev/reference/branding/#schema),
  [#1476](https://github.com/eizedev/pivotkit/issues/1476)).
- `render --formula-guard off` writes a CSV with every text as it is, for a database or another program
  ([options](https://pivotkit.eize.dev/reference/cli/)).

### Changed

- Depends on `pivotkit-core` `^0.16.0` (was `^0.15.1`), `pivotkit-node` `^0.7.0` (was `^0.6.2`),
  `pivotkit-report` `^0.12.0` (was `^0.11.2`) and `pivotkit-xlsx` `^0.13.0` (was `^0.12.1`).
- **Breaking:** a number item in what `render` writes, except in `xlsx`, has the locale's decimal mark:
  `1234,5` for `de-DE`, not `1234.5`. A list of distinct numbers has `; ` between its items there
  ([pivotkit-core's changelog](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-core/CHANGELOG.md),
  [upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141), [#1481](https://github.com/eizedev/pivotkit/issues/1481)).
- **Breaking:** `render`, `validate` and `describe` warn about a workbook's formulas that were saved
  without their result (`FORMULAS_WITHOUT_VALUE`), so with `--strict` they exit 1 for it. Open the workbook in Excel and
  save it, write it with `Export-Excel -Calculate`, or run without `--strict`
  ([upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141)).
- The HTML report's chart is dark on a dark screen, like the table next to it; the file is larger by
  about the size of the chart. A print template that sets its chart colours only in a plain `:root`
  rule shows the default dark colours there: set yours in its rule for a dark screen too
  ([dark mode](https://pivotkit.eize.dev/reference/print-template/#dark-mode),
  [#988](https://github.com/eizedev/pivotkit/issues/988)).
- The Corporate template of `pivotkit example templates` keeps the company colour in the chart's first
  series and the heatmap on a dark screen, when you let it turn dark. In a copy you made before, add
  `--pk-chart-1` and `--pk-heat-high` to its two rules for a dark screen.

### Fixed

- `--filter "Units>=..."` with a number of very many digits is answered at once.
- The warning `typeFromViewFailed` shows at most 20 characters of the value that does not fit, not up to
  200. The error for a data file that is no valid JSON no longer quotes the start of the file
  ([messages](https://pivotkit.eize.dev/reference/cli/#files)).
- The CSV that `render` writes: a file of one column has a value that holds a comma, a semicolon, `|` or
  a tab in quotes, such as `"1,5"`
  ([upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141)).

### Security

- A crafted Excel file of a few kilobytes could keep a command busy for minutes or use up its memory. It is
  refused with an error now. The fixes are in pivotkit-xlsx and pivotkit-core ([what it refuses](https://pivotkit.eize.dev/security/#untrusted-workbooks)).
- The CSV that `render` writes could start a formula in a spreadsheet that splits at
  another separator than the file's. Text gets a `'` there now, after a comma, a semicolon, `|` or a
  tab. The fix is in pivotkit-core
  ([its changelog](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-core/CHANGELOG.md),
  [what is guarded](https://pivotkit.eize.dev/security/#exports)).
- `pivotkit login` names every permission (scope) it asks for before it prints the address and the
  code, and says which ones the server named. A server's list too long to show whole is refused.
- A report whose lists of distinct values have more than 25,000,000 characters in all is refused with
  `LIMIT_EXCEEDED`. `--limit listText=n` sets another value ([limits](https://pivotkit.eize.dev/concepts/limits/#limits)).
- An export whose cells hold more than 300,000,000 characters in all is refused with `LIMIT_EXCEEDED`.
  `--limit exportText=n` sets another value ([limits](https://pivotkit.eize.dev/concepts/limits/#limits)).
- `pivotkit login` warns when the address that already holds the code is on another host than the
  sign-in provider. It checked only the plain address.
- `pivotkit login`, `token` and `logout` print hosts and addresses whole. One of more than 200 characters
  lost its end, which says whose host it is, and an address to open did not work. This also holds for an `http://` address that a server reports.

## [0.11.2] - 2026-12-14

### Changed

- Depends on `pivotkit-core` `^0.15.1` (was `^0.15.0`), `pivotkit-node` `^0.6.2` (was `^0.6.1`),
  `pivotkit-report` `^0.11.2` (was `^0.11.1`) and `pivotkit-xlsx` `^0.12.1` (was `^0.12.0`).

## [0.11.1] - 2026-12-14

### Changed

- Depends on `pivotkit-node` `^0.6.1` (was `^0.6.0`) and `pivotkit-report` `^0.11.1` (was `^0.11.0`).

## [0.11.0] - 2026-12-13

### Changed

- Depends on `pivotkit-core` `^0.15.0` (was `^0.14.0`), `pivotkit-node` `^0.6.0` (was `^0.5.1`),
  `pivotkit-report` `^0.11.0` (was `^0.10.0`) and `pivotkit-xlsx` `^0.12.0` (was `^0.11.0`).
- **Breaking:** `pivotkit render` and the other commands that print a pivot sort a text field of month or day
  names, such as a `Month` column of "Jan" to "Jun", in calendar order when the view does not sort
  it, from pivotkit-core. `{ "field": "Month", "by": "label" }` in the view keeps A to Z
  ([upgrading](https://github.com/eizedev/pivotkit/blob/ebc83c50efad58c33a2f4f8aa7a0601fc22d4491/docs/getting-started/upgrading.md?plain=1#L146), [#1297](https://github.com/eizedev/pivotkit/issues/1297)).

### Fixed

- `describe --suggest` names the view file in its `next:` line after the data file's name without
  its extension, by pivotkit-core's `withoutExtension`: `orders v2.5 final` read with
  `--data-format csv` gives `orders v2.5 final.pivotkit.json` (was `orders v2.pivotkit.json`).
  `報告.csv` gives `報告.pivotkit.json`, and a name with nothing left (`.csv`) `draft.pivotkit.json`
  ([#1393](https://github.com/eizedev/pivotkit/issues/1393)).

## [0.10.1] - 2026-12-12

### Fixed

- Remote mode passes on a failed connection's code of up to 64 characters (was 41) as `--json`'s
  error code, so OpenSSL's longer ones, such as `ERR_SSL_DECRYPTION_FAILED_OR_BAD_RECORD_MAC`, are
  no longer `NETWORK` ([#738](https://github.com/eizedev/pivotkit/issues/738),
  [#1322](https://github.com/eizedev/pivotkit/pull/1322), thanks @KirDE).
- `--data-format` takes `tsv` and `txt`, so tab-separated data from stdin can be named, as `--data`
  reads `.tsv` and `.txt` files. The help and the messages list the same formats
  ([#870](https://github.com/eizedev/pivotkit/issues/870),
  [#1304](https://github.com/eizedev/pivotkit/pull/1304), thanks @KirDE).

## [0.10.0] - 2026-12-10

### Changed

- Depends on `pivotkit-core` `^0.14.0` (was `^0.13.0`), `pivotkit-node` `^0.5.0` (was `^0.4.0`),
  `pivotkit-report` `^0.10.0` (was `^0.9.0`) and `pivotkit-xlsx` `^0.11.0` (was `^0.10.0`).

### Fixed

- `pivotkit render` with `--now` writes the same XLSX file on every run, as it does for HTML, CSV and
  SVG. Before, the files inside the workbook carried the time of the run
  ([#808](https://github.com/eizedev/pivotkit/issues/808)).

## [0.9.0] - 2026-12-01

### Changed

- Depends on `pivotkit-core` `^0.13.0` (was `^0.12.1`), `pivotkit-node` `^0.4.0` (was `^0.3.1`),
  `pivotkit-report` `^0.9.0` (was `^0.8.1`) and `pivotkit-xlsx` `^0.10.0` (was `^0.9.1`).
- `describe` writes the relative date ranges of a view in plain English: "Date is this year",
  "Date is yesterday", "Date is before the last 2 months". See pivotkit-core's changelog ([#925](https://github.com/eizedev/pivotkit/issues/925)).

## [0.8.1] - 2026-11-30

### Changed

- Depends on `pivotkit-core` `^0.12.1` (was `^0.12.0`), `pivotkit-node` `^0.3.1` (was `^0.3.0`),
  `pivotkit-report` `^0.8.1` (was `^0.8.0`) and `pivotkit-xlsx` `^0.9.1` (was `^0.9.0`).

## [0.8.0] - 2026-11-29

### Changed

- Depends on `pivotkit-core` `^0.12.0`, `pivotkit-node` `^0.3.0`, `pivotkit-report` `^0.8.0` and
  `pivotkit-xlsx` `^0.9.0`.
- The Corporate template of `pivotkit example templates` sets `--pk-chart-tile-text`, the text on a
  treemap's tiles ([#984](https://github.com/eizedev/pivotkit/issues/984)).

## [0.7.0] - 2026-11-26

### Changed

- Depends on `pivotkit-core` `^0.11.0`, `pivotkit-node` `^0.2.0`, `pivotkit-report` `^0.7.0` and
  `pivotkit-xlsx` `^0.8.0`.
- The README says that a minor release of 0.x can break things, with links to Versioning and Upgrading.
- The view of `pivotkit example weather` names its month grouping "Month" (`fieldLabels`), as the
  live demo's start view does. The table's corner no longer reads "Date by month of year ·
  2023–2025 combined", and the table's own CSV has the column "Month".

## [0.6.0] - 2026-11-24

### Fixed

- `pivotkit example` and `writeNew` of `pivotkit-cli/files` write to file systems without hard
  links, such as FAT, exFAT and some SMB mounts. They failed there.
- With `--strict` and warnings only, the note says that `--strict` counts the warnings as errors. It
  said "the view has errors", which the view did not have.
- The help lists exit code 3, the sign-in has ended.
- After `pivotkit help`, the completions for fish and PowerShell offer the command names too.
- A usage error from Node's option parser has no full stop in front of the way to the help.
- In remote mode, the `next:` line of `describe --suggest` quotes a filename with a space. Local mode
  did that already. The line pastes as it is.

### Changed

- Depends on `pivotkit-core` `^0.10.0`, `pivotkit-report` `^0.6.0` and `pivotkit-xlsx` `^0.7.0`.
- The command line's code moved from one file into modules of one concept each. Commands, options,
  messages, exit codes and output stay the same.
- **Breaking:** `--strict` refuses a view with a setting that pivotkit-core now reports as a warning:
  a switch that is not `true` or `false` (`grandTotalRow: "no"`), a section that is not an object, or
  a sort's `by` or `order` and a "show values as" `axis` of an unknown kind. It wrote the result
  before, because pivotkit-core dropped these settings without a word. Fix the setting, or leave out
  `--strict`.
- **Breaking:** `render <view> --link <url>` and `describe <data> --data <other data>` are usage
  errors (exit 2). One of the two inputs was left out without a word.
- pivotkit-server no longer brings pivotkit-cli. To run `pivotkit-server cli` from an npm install,
  install pivotkit-cli beside pivotkit-server (`npm install --global pivotkit-cli` for a global
  install). The container image has it.
- Depends on `pivotkit-node` `^0.1.0`, the new internal package that holds the file handling and the
  REST contract. `pivotkit-cli/files` and `pivotkit-cli/rest` export the same names as before.
- Remote mode reads Retry-After and the code of a failed connection through `pivotkit-node/net`,
  shared with pivotkit-server. The messages and codes stay the same.
- The words for a failed connection come from `NETWORK_FAILURES` of `pivotkit-node/net`. They stay the same.

## [0.5.0] - 2026-11-22

### Added

- `--chart-type` takes `combo` and `treemap`, and the completions list them
  ([chart types](https://pivotkit.eize.dev/use/charts/#chart-types), [#518](https://github.com/eizedev/pivotkit/issues/518)).
- `pivotkit render --numbers full|shown` and `--flat-header`: csv and json numbers rounded to the
  decimals the view shows, and a csv with one header row, as the services write them. They work on
  local data and with a server. Without them, the output stays as it was: full precision and a
  header row per column field ([#553](https://github.com/eizedev/pivotkit/issues/553)).

### Changed

- Depends on `pivotkit-core` `^0.9.0`, `pivotkit-report` `^0.5.0` and `pivotkit-xlsx` `^0.6.0`.
- **Breaking:** needs Node 24 or later. Node 22 is no longer supported
  ([upgrading](https://github.com/eizedev/pivotkit/blob/152bc7809fd41021a0650996f685e657cf1fbb89/docs/getting-started/upgrading.md?plain=1#L176), [#519](https://github.com/eizedev/pivotkit/issues/519)).
- A network error with a proxy variable set names `NODE_USE_ENV_PROXY=1`, or `--use-env-proxy` from
  Node 24.5.0.

### Fixed

- Two runs that sign in at once never hold the refresh lock together. A run that read a crashed
  run's lock as stale moved it aside to take it over, also when another run had just taken it over.
  A third run could then get in beside that run. Now one run at a time takes a lock over, and only
  while it is still stale ([#717](https://github.com/eizedev/pivotkit/issues/717)).
- `pivotkit login`, `token` and `logout` send the user agent `pivotkit-cli/<version>` to the server
  and its issuer, as the REST calls do. They sent Node's default `node`, or none to a loopback
  address ([#628](https://github.com/eizedev/pivotkit/issues/628)).

## [0.4.0] - 2026-11-18

### Added

- `pivotkit login` takes the client ID the server publishes (`rest.signIn.clientId`) when neither
  `--client-id` nor `PIVOTKIT_CLIENT_ID` gives one, and says so. `pivotkit-cli/rest` exports
  `SIGN_IN_CLIENT_FIELD` and `CLIENT_ID_SYNTAX` ([#486](https://github.com/eizedev/pivotkit/issues/486)).
- The example views leave out the chart settings newer than 0.7 while they hold their default
  (`tooltip`), so a 0.7 reader takes them without a warning ([#36](https://github.com/eizedev/pivotkit/issues/36), [#54](https://github.com/eizedev/pivotkit/issues/54)).
- `pivotkit login --url <server> --client-id <id>` signs in at the server's sign-in provider with
  the OAuth 2.0 device code flow. It keeps the refresh token in the system's keychain, else in a
  file only you read. `pivotkit token` prints a fresh access token, and `pivotkit logout` removes
  the sign-in, revoking the refresh token where the provider offers that
  ([sign in](https://pivotkit.eize.dev/reference/cli/#sign-in), [#486](https://github.com/eizedev/pivotkit/issues/486)).
- Exit code 3: `pivotkit token` says the sign-in has ended and `pivotkit login` is needed again.
- `pivotkit-cli/rest` exports `resourceMetadataUrlOf`, the address of a server's sign-in metadata.
- `--filter Field=Item` keeps the rows of one item: `--filter Country=Germany`. Given again for
  the same field, it keeps each item. JSON and `@file.json` work as before ([#508](https://github.com/eizedev/pivotkit/issues/508)).
- With layout flags and local data, an item of a text field that is none of its values is a
  warning `itemUnknown` with the item meant. Number fields and server mode get only
  `noRowsKept` ([#508](https://github.com/eizedev/pivotkit/issues/508)).

### Changed

- Depends on `pivotkit-core` `^0.8.0`, `pivotkit-report` `^0.4.0` and `pivotkit-xlsx` `^0.5.0`.
- `render --help` says the workbook holds the table and the chart is in html or svg. A chart view
  rendered as xlsx warns `chartNotInXlsx` ([#360](https://github.com/eizedev/pivotkit/issues/360)).
- The example views (`pivotkit example`) name the chart's `tooltip` setting, `"auto"`.

- `--filter Revenue>1000`, `Country!=Germany` or `Country<>Germany` is a usage error that gives
  the JSON filter it means. A value in neither form gets an example of each ([#508](https://github.com/eizedev/pivotkit/issues/508)).
- `--values avg:Revenue` asks "did you mean average?", as do `mean`, `cnt`, `total`, `distinct`
  and `stddev` ([#508](https://github.com/eizedev/pivotkit/issues/508)).
- `itemCase` says "did you mean" once: pivotkit-core's message no longer names the item meant ([#508](https://github.com/eizedev/pivotkit/issues/508)).
- pivotkit-core's internal limit helper words a file over its limit. The text stays the same
  ([#509](https://github.com/eizedev/pivotkit/issues/509)).

### Fixed

- `--locale` that the runtime has no data for, such as `xx-XX`, is a usage error. Before, the
  report took the machine's locale for it ([#552](https://github.com/eizedev/pivotkit/issues/552)).
- `render --url` against a server without sign-in no longer says "with this token" when the
  server refuses the file ([#512](https://github.com/eizedev/pivotkit/issues/512)).
- `--url`: a 403 `NOT_ALLOWED` blames `results: true` only when the server refuses results. A
  refusal of sent data or of a source shows the server's words without that hint
  ([#562](https://github.com/eizedev/pivotkit/issues/562)).
- `--format csv` in a locale whose own decimal mark is `٫` (`ar-EG`, `ar-SA`, `fa-IR`, `ur-IN`,
  `ps-AF` and others) writes the decimal mark the locale uses with Latin digits, from pivotkit-core:
  `9.6`, not `9٫6`, which parsers misread ([#478](https://github.com/eizedev/pivotkit/issues/478)).

## [0.3.0] - 2026-11-16

### Upgrading from 0.2

What a script that runs `pivotkit` checks; the [upgrade page](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1316) has the details.

- Usage errors end with `run "pivotkit <command> --help"` (was `see "pivotkit help <command>"`),
  and unknown options and commands read `unknown option "--bogus"`. Scripts read the exit code or
  `--json`, not the text.
- `--json` errors may have the new `kind` `remote`, with `status` and `retryAfter`.
- `writeNew` (`pivotkit-cli/files`) keeps parentheses in file names
  ([upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1309)).

### Added

- `pivotkit example templates` writes two print templates for the HTML report, Corporate (a company
  header with a logo slot, your colours as `--pk-*` tokens, a footer with the details, always light)
  and Minimal (title, chart, table and details, light or dark after the system), and says how to
  render them over the `sales` example ([#368](https://github.com/eizedev/pivotkit/issues/368)).
- `render`, `validate` and `describe` run on a pivotkit-server's source with `--url` (or
  `PIVOTKIT_URL`) and `--source`; `pivotkit sources [id]` lists a server's sources or describes one.
  The token comes from `--token-file` or `PIVOTKIT_TOKEN` and is never printed; https only (http for
  loopback), no redirects, a time limit (`--timeout`) and size caps; a rendered file is written with
  mode 0600. Options that act on local files are a usage error with a server, and `pivotkit help`
  marks them "local only" ([#306](https://github.com/eizedev/pivotkit/issues/306)).
- `--json`: a new error `kind`, `remote` (a server's problem, an answer that is none of a
  pivotkit-server's, or a network error), with `status` and `retryAfter`.
- `pivotkit-cli/rest`: what the REST service and its client agree on (`REST_BASE`, `SOURCE_ID`,
  `TOKEN_SYNTAX`, `REST_ERRORS`, `PROBLEM_CODES`, `isLoopback`); `writeSafe` takes `mode`.
- `pivotkit serve` says to use `pivotkit-server serve`.
- `--param name=value` gives a server's source its parameters (render, validate, describe and
  `pivotkit sources <id>`, which then asks `POST /sources/describe`); `pivotkit sources` marks a
  source with required parameters `(needs: customer)`. A 401 is one line that says whether a token
  was sent and from where; "render needs data" and the layout flags' message name `--source` too. A
  missing parameter ends with "re-run with --param customer=acme", a refused value with "fix it with
  --param customer=<value>"; a server's hints follow its words after a semicolon
  ([#424](https://github.com/eizedev/pivotkit/issues/424)).

### Changed

- Usage errors end with `run "pivotkit <command> --help"` (was `see "pivotkit help <command>"`);
  unknown options and commands read `unknown option "--bogus"`, quoted, as in pivotkit-server and
  pivotkit-mcp. An option before the command says where it goes and `--json` names the command, not
  the option. Run as `pivotkit-server cli`, the pointers name that. `--token-file` that is not there
  says `--token-file missing.txt: not found`.
- `writeNew`'s file names keep parentheses: a report pivotkit-server writes into `output.dir` under
  the name "Orders (fake backend)" is `Orders (fake backend).pivotkit-out.xlsx`, not
  `Orders -fake backend.pivotkit-out.xlsx`; `pivotkit render -o` writes the name it is given, as
  before
  ([#448](https://github.com/eizedev/pivotkit/issues/448)).
- Depends on `pivotkit-core` `^0.7.0`, `pivotkit-report` `^0.3.0` and `pivotkit-xlsx` `^0.4.0`.

## [0.2.1] - 2026-11-14

### Upgrading from 0.2.0

What a script that runs `pivotkit` checks; the [upgrade page](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1476) has the details.

- `--sheet` for data that is no workbook is a warning `ignoredOption` (exit 1 with `--strict`).
- `-o` naming the data or the view file, `--save-view` naming the data file, `-o -` and, on Windows,
  a device name as `-o` are usage errors (exit 2).
- `--json`: an error that follows from a grouping the view cannot make has `followsFrom`.

### Added

- `pivotkit-cli/files` exports `TEMP_FILE_NAME`, the pattern of the temporary files `writeSafe`
  writes, so a caller that owns a directory can remove those of a process killed during a write
  ([#209](https://github.com/eizedev/pivotkit/issues/209)).

### Changed

- `describe --data <file>` without an argument describes the data, as the options table says
  (`describe --data - --data-format csv` reads stdin); a view given that way is a usage error that
  says how to describe it ([#301](https://github.com/eizedev/pivotkit/issues/301)).

### Fixed

- `--sheet` for data that is no workbook is a warning `ignoredOption`, as other options without
  effect ([#275](https://github.com/eizedev/pivotkit/issues/275)).
- `render -o` naming the data file or the view file, and `--save-view` naming the data file, are a
  usage error instead of replacing the input, also under another name of the same file (a link to its
  directory, another case of its name); `render -o -` is a usage error instead of a file named
  `-` ([#280](https://github.com/eizedev/pivotkit/issues/280)).
- `describe <view file> --suggest`, and `render <view file>` with layout flags, say that the data is
  needed instead of reading the view as data ([#285](https://github.com/eizedev/pivotkit/issues/285)).
- A hint line with `!` in a value quotes it with single quotes, so an interactive bash does not expand
  it from its history ([#286](https://github.com/eizedev/pivotkit/issues/286)).
- Messages that lead better ([#301](https://github.com/eizedev/pivotkit/issues/301)): a data file given where the view belongs says to give
  it with `--data`; a view that is no file says what the argument is read as; the unknown field that
  follows from a grouping the view cannot make (`--group Region:yearMonth` on a text field) is counted
  on the grouping's error (`followsFrom` in `--json`); `describe --suggest` with a field the data lacks
  is a `dataMismatch` that lists the data's fields, as in `render`.
- On Windows, a device name as the output (`-o NUL`, `CON`, `COM1.csv`) is refused as a device, as
  `/dev/null` is elsewhere; `writeNew` of `pivotkit-cli/files` takes such a name as taken and writes
  `con-2.csv` ([#209](https://github.com/eizedev/pivotkit/issues/209)).

## [0.2.0] - 2026-11-14

### Upgrading from 0.1

What a script that runs `pivotkit` checks; the [upgrade page](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1539) has the details.

- A view file or link that names a workbook's sheet the data lacks is exit 2 `NO_SHEET`, not a run on
  the first sheet.
- `--strict` also fails on `LINES_SKIPPED` and `noRowsKept`.
- `--json` of `validate`, `describe` and `render` has new members (`uses`, `sheet`; `describe` of a
  view gives `findings` instead of `errors` and `warnings`).
- The report's English words change ("Yes"/"No", "Distinct count"); `--locale de-DE` writes German.
- `-o report.html -f csv` is a usage error.

### Added

- `pivotkit describe <data> --suggest [-o draft.pivotkit.json]`: a draft view from the data's fields
  (a text field with few values on the rows, a date grouped by its span or another text field on the
  columns, the first number that is no identifier summed), named `Draft: ...`, as a view file that
  names the file and the workbook's sheet as the report does, so the report opens it on that file;
  stderr says what each part took and what else it could take. Nothing to group by is the error
  `noSuggestion`, which names a workbook's other sheets ([#253](https://github.com/eizedev/pivotkit/issues/253)).
- `render` without a view file: `--rows`, `--cols`, `--values sum:Field`, `--group Field:unit`,
  `--filter <json | @file>` and `--chart-type`, with the data as the argument or `--data`; `render
  <data> --suggest` renders the draft. `--save-view` writes the view used as a view file. The same
  flags with `describe --suggest` replace a part of the draft ([#253](https://github.com/eizedev/pivotkit/issues/253)).
- `--map Old=New` (render): a view's field renamed for data whose column was renamed, with a view
  file too; the data-mismatch hint for a renamed field names the flag ([#253](https://github.com/eizedev/pivotkit/issues/253)).
- `describe` of a workbook lists its sheets; `--json` gives `sheet` (the sheet read) for every
  command with data and `sheets` for `describe` of a workbook ([#252](https://github.com/eizedev/pivotkit/issues/252)).
- `--verbose`: how the data was read (encoding, separator, sheet) on stderr.
- `pivotkit --version --json`: the versions with an `environment` block (Node, the locale, time zone
  and "now" the environment sets and whether Intl knows them, the default limits), for bug reports
  and CI logs.
- `pivotkit example [name]`: writes the data and views of an example into the current directory
  (default `sales`, generated; `weather`, the live demo's start, with `weather-SOURCE.txt`, its
  attribution and licence), never over a file there, and says what each file is and what to run
  next; `--list` names them. The files are the playground's data and views as the report downloads
  them; the package ships the data gzipped.
- A view file's field types (`source.fields`) decide how a column of the data is read when the reader
  inferred another one (text such as `1e3` in a CSV stays text): an `info` finding `typeFromView`;
  a type the column's values do not fit is not applied (`typeFromViewFailed`, a warning).
- `pivotkit-cli/files`: the file handling of the command line for pivotkit's other Node front ends
  (`readSafe`, `readStdin`, `writeSafe`, `writeNew`, `allowedDirs`, `readTable`, ...); `readSafe`
  takes `hardLinks: false` to refuse a file with a second name and checks the real path again after
  opening ([#165](https://github.com/eizedev/pivotkit/issues/165), [#209](https://github.com/eizedev/pivotkit/issues/209)).

### Changed

- `validate`, `describe` and `render` run pivotkit-report's operations, which the MCP server shares.
  `--json`: `validate` and `describe` of a view add `uses` (the data's fields the view uses);
  `describe` of a view gives `valid`, `name` and `description` without `errors` and `warnings`
  (they are the `findings`); `describe` of data gives `rows`, `fields` and `text`.
- A view file or link that names a sheet the workbook given with `--data` does not have is an error
  (exit 2, `NO_SHEET`) instead of a run on the first sheet; `--sheet` reads another
  ([#252](https://github.com/eizedev/pivotkit/issues/252)).
- The report's English words follow the report on a page (pivotkit-report's default labels): yes/no
  as "Yes" and "No" instead of "true" and "false", "Distinct count" instead of "Count Unique", and so
  on, in every format; a script that reads them must take the new words. `LINES_SKIPPED` (a warning
  now) and the new `noRowsKept` count as findings with `--strict`.
- A view file's field that the data lacks, with exactly one new field of its type in the data, is
  named as a rename; filters that keep no row give the warning `noRowsKept`; an HTML report written
  to the terminal says how to save it; `--lenient` counts every error and says when the report cannot
  show the data.
- When the data lacks fields the view uses, one error leads (`dataMismatch`): the view's fields, the
  data's, the missing ones with "did you mean", and, for the table's own CSV given as `--data` (a
  "Grand Total" column, "Average of …" in its header), that it is a pivot result and to take Export →
  Source data → All rows as CSV; the errors that follow from it are counted there and listed in
  `--json`. An unknown field lists the data's fields; a value refused on a text field names the value
  and row that made it text; a view that is not JSON says where.
- `render` says on stderr what it wrote (`wrote sales.html: an HTML report, …`), or that it wrote
  despite errors with `--lenient`; "nothing written: the view has errors." no longer offers
  `--lenient` as the remedy. `validate` says what it checked (with the data, or only the view file's
  fields). `-q` keeps them off.
- `-o report.html -f csv` is a usage error (the name and the format disagree), as the help says.
- `--locale de-DE` writes the report's words in German, as the report on a page does.
- Usage errors end with `see "pivotkit help <command>"`; a command's help lists only the common
  options that act in it; `-o` into a missing directory names it and the `mkdir` that makes it; an
  unknown `--limit` gives a hint and the page of the limits instead of all of them; reading from stdin
  on a terminal says so; `LINES_SKIPPED` (title lines skipped) is a warning.
- Depends on `pivotkit-core` `^0.6.0`, `pivotkit-report` `^0.2.0` and `pivotkit-xlsx` `^0.3.0`.

### Fixed

- `render`, `validate` and `describe` read the sheet of a workbook a view file or link names
  (`source.params.sheet`, written by pivotkit-react) when `--sheet` is not given, instead of the first
  sheet; `--sheet` overrides it. A sheet the workbook does not have, from `--sheet` or the view, is an
  `io` error `NO_SHEET` that lists the sheets there are; a host's own `source.params.sheet` is read
  the same way when such a view is rendered on a workbook ([#252](https://github.com/eizedev/pivotkit/issues/252)).
- The help's examples name view files `.pivotkit.json`, as the report downloads them.

## [0.1.0] - 2026-11-13

First release.

### Added

- A workbook over `archiveEntries` or `unpackedBytes` is a `limit` error with the code
  `LIMIT_EXCEEDED` (pivotkit-xlsx [#208](https://github.com/eizedev/pivotkit/issues/208)); the docs
  give the measured time and memory of untrusted workbooks at the default limits and recommend
  `--limit unpackedBytes=...` and a time limit for them.
- `pivotkit render`, `validate`, `describe`, `completion` (bash, zsh, fish, PowerShell) and `help`,
  with exit codes 0, 1 (findings) and 2 (usage, file, limit, template) and `--json`
  ([#165](https://github.com/eizedev/pivotkit/issues/165)).
- Files read once as regular files with their size checked before reading, written through a
  temporary file; `--allow-dir` limits every file to the directories named (real paths); no file
  content in a message.
- Defaults from `PIVOTKIT_LOCALE`, `PIVOTKIT_TIME_ZONE` and `PIVOTKIT_NOW`; every command checks them
  and names the variable a wrong value came from.
- `--bom auto|on|off`: a CSV file of `-o` starts with a byte order mark for Excel, CSV on stdout not.
- The format comes from `-f` or a known extension of `-o`; another extension (`-o report.pdf`) is a
  usage error instead of HTML in a `.pdf`.
- An option that does nothing in the chosen format (`--width` with `csv`) is a warning `ignoredOption`.

[Unreleased]: https://github.com/eizedev/pivotkit/compare/pivotkit-cli@0.16.0...HEAD
[0.16.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-cli@0.15.0...pivotkit-cli@0.16.0
[0.15.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-cli@0.14.0...pivotkit-cli@0.15.0
[0.14.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-cli@0.13.0...pivotkit-cli@0.14.0
[0.13.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-cli@0.12.1...pivotkit-cli@0.13.0
[0.12.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-cli@0.12.0...pivotkit-cli@0.12.1
[0.12.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-cli@0.11.2...pivotkit-cli@0.12.0
[0.11.2]: https://github.com/eizedev/pivotkit/compare/pivotkit-cli@0.11.1...pivotkit-cli@0.11.2
[0.11.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-cli@0.11.0...pivotkit-cli@0.11.1
[0.11.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-cli@0.10.1...pivotkit-cli@0.11.0
[0.10.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-cli@0.10.0...pivotkit-cli@0.10.1
[0.10.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-cli@0.9.0...pivotkit-cli@0.10.0
[0.9.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-cli@0.8.1...pivotkit-cli@0.9.0
[0.8.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-cli@0.8.0...pivotkit-cli@0.8.1
[0.8.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-cli@0.7.0...pivotkit-cli@0.8.0
[0.7.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-cli@0.6.0...pivotkit-cli@0.7.0
[0.6.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-cli@0.5.0...pivotkit-cli@0.6.0
[0.5.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-cli@0.4.0...pivotkit-cli@0.5.0
[0.4.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-cli@0.3.0...pivotkit-cli@0.4.0
[0.3.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-cli@0.2.1...pivotkit-cli@0.3.0
[0.2.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-cli@0.2.0...pivotkit-cli@0.2.1
[0.2.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-cli@0.1.0...pivotkit-cli@0.2.0
[0.1.0]: https://github.com/eizedev/pivotkit/releases/tag/pivotkit-cli@0.1.0
