# Changelog

All notable changes to `pivotkit-server` are documented in this file. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this package adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.17.0] - 2027-01-02

### Changed

- Depends on `pivotkit-core` `^0.20.0` (was `^0.19.0`), `pivotkit-node` `^0.11.0` (was `^0.10.0`),
  `pivotkit-report` `^0.16.0` (was `^0.15.0`), `pivotkit-xlsx` `^0.17.0` (was `^0.16.0`) and
  `pivotkit-element` `^0.23.0` (was `^0.22.0`).
- The chart in an HTML report and in an SVG file has the shared standard's greys for its axis and grid lines.
  [Keep the former values](https://pivotkit.eize.dev/getting-started/upgrading/#from-0-22)
  ([#1911](https://github.com/eizedev/pivotkit/issues/1911)).

## [0.16.0] - 2026-12-31

### Added

- Views take `conditional.midpoint`, the value at the middle of a colour scale of three colours. The
  OpenAPI document lists it ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).

### Changed

- Depends on `pivotkit-core` `^0.19.0` (was `^0.18.0`), `pivotkit-xlsx` `^0.16.0` (was `^0.15.0`),
  `pivotkit-report` `^0.15.0` (was `^0.14.0`), `pivotkit-element` `^0.22.0` (was `^0.21.0`) and
  `pivotkit-node` `^0.10.0` (was `^0.9.0`).
- Reports have the new default colours of `pivotkit-report`, and the viewer page's report those of
  `pivotkit-element` ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).
- The viewer page and the download pages have the colours of the report, so the dark ones are a neutral grey.
  `branding.colors` win as before ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).
- With `branding.colors`, the tints the report mixes from the accent are as strong as in the new defaults.
  `check-config` measures on them, so an accent close to 4.5:1 can get a warning it did not get before ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).

### Fixed

- `source-from-openapi` takes invisible characters out of a document's texts, variation selectors, fillers
  and joiners too. These stay: a joiner or selector inside an emoji or a keycap, and a single joiner beside
  a letter of a script that is not Latin, Greek or Cyrillic, such as Persian or Hindi.
- `source-from-openapi` checks an example or a list of values for credentials as it would copy it,
  without invisible characters.
- `check-source` shows a content type without control and direction characters, as it shows field names.

## [0.15.0] - 2026-12-29

### Added

- `POST /views/render/file` reports the number of cells cut to Excel's limit and the first such cell
  in `Pivotkit-Warnings` when every field of the view is `show`
  ([#1685](https://github.com/eizedev/pivotkit/issues/1685),
  [#1710](https://github.com/eizedev/pivotkit/pull/1710), thanks @KirDE).

### Changed

- Depends on `pivotkit-core` `^0.18.0` (was `^0.17.0`), `pivotkit-xlsx` `^0.15.0` (was `^0.14.0`),
  `pivotkit-report` `^0.14.0` (was `^0.13.0`), `pivotkit-element` `^0.21.0` (was `^0.20.0`) and
  `pivotkit-node` `^0.9.0` (was `^0.8.0`).
- Each OpenAPI 409 response names the conflicts of its own operation
  ([#1423](https://github.com/eizedev/pivotkit/issues/1423),
  [#1743](https://github.com/eizedev/pivotkit/pull/1743), thanks @KirDE).

### Fixed

- Download names replace the direction characters U+206A to U+206F with underscores. Log lines leave them out
  ([#1692](https://github.com/eizedev/pivotkit/issues/1692),
  [#1711](https://github.com/eizedev/pivotkit/pull/1711), thanks @KirDE).

## [0.14.0] - 2026-12-28

### Added

- The notes on a source say when all formulas of its sheet from XlsxWriter are saved as 0
  (`FORMULAS_ALL_ZERO`), for a source whose fields are all `show` ([#1562](https://github.com/eizedev/pivotkit/issues/1562)).
- `POST /views/render` as `xlsx` has the finding `cellsCut` when texts are longer than the 32,767 characters of an Excel
  cell, for a view whose fields are all `show` ([#1563](https://github.com/eizedev/pivotkit/issues/1563)).

### Changed

- Depends on `pivotkit-core` `^0.17.0` (was `^0.16.1`), `pivotkit-node` `^0.8.0` (was `^0.7.1`),
  `pivotkit-report` `^0.13.0` (was `^0.12.1`) and `pivotkit-xlsx` `^0.14.0` (was `^0.13.1`). The
  optional `pivotkit-element` is `^0.20.0` (was `^0.19.1`).
- The `limit` field on a `request` log line now covers `limits.*` and the caps on an inline result
  ([#1157](https://github.com/eizedev/pivotkit/issues/1157),
  [#1604](https://github.com/eizedev/pivotkit/pull/1604), thanks @KirDE).
- **Breaking:** `limit` on a `refused` log line is always the name of the limit, never a number:
  `rest.records.concurrency`, `rest.data.maxBytes`, or `body` for a body size that no setting changes.
  The number is in the new field `max`
  ([upgrading](https://github.com/eizedev/pivotkit/blob/d6427d9c614c728217f836c7f4e22ffa0246e1f8/docs/getting-started/upgrading.md?plain=1#L132),
  [#1158](https://github.com/eizedev/pivotkit/issues/1158)).

### Security

- This release fixes a vulnerability. Update every pivotkit package you use. Details:
  [security advisory](https://github.com/eizedev/pivotkit/security/advisories/GHSA-w7qv-76v5-wjqp).

## [0.13.1] - 2026-12-27

### Changed

- A click or a tap on a picture of the documentation under `/docs/` in the container image opens it
  alone, with pinch zoom on a phone ([eizedev/brand#43](https://github.com/eizedev/brand/pull/43)).
- Depends on `pivotkit-core` `^0.16.1` (was `^0.16.0`), `pivotkit-xlsx` `^0.13.1` (was `^0.13.0`),
  `pivotkit-report` `^0.12.1` (was `^0.12.0`) and `pivotkit-node` `^0.7.1` (was `^0.7.0`). The
  optional `pivotkit-element` is `^0.19.1` (was `^0.19.0`).

### Security

- This release fixes a vulnerability. Update every pivotkit package you use. Details:
  [security advisory](https://github.com/eizedev/pivotkit/security/advisories/GHSA-r64w-5r7h-rfjv).

## [0.13.0] - 2026-12-23

### Added

- `branding.schemaUrl` names the folder that holds the view file's JSON Schema in your network.
  `suggest_view` and the report on the viewer page write that address into `$schema`, so editors
  without internet access can check a view file. `check-config` shows it. Without it, `$schema` keeps
  pivotkit.eize.dev ([your own schema address](https://pivotkit.eize.dev/reference/branding/#schema),
  [#1476](https://github.com/eizedev/pivotkit/issues/1476)).
- The viewer page's Export menu offers the table's CSV twice, for Excel with a `'` against formulas and
  unchanged for other programs
  ([which one is for what](https://pivotkit.eize.dev/use/export/#csv-for-excel-or-unchanged)).
  `rest.browser.unchangedCsv: false` leaves the unchanged one out.
- `check-config` warns when a source's file lies in a folder of `files.allowDirs` whose `files.scopes` or
  `files.policy` is less strict than the source, in any setting: another version of the file there is read
  without the source's rules. It also names a source whose file cannot be looked up, since no file is
  read by path then ([files by path](https://pivotkit.eize.dev/reference/mcp/#sources)).

### Changed

- Depends on `pivotkit-core` `^0.16.0` (was `^0.15.1`), `pivotkit-node` `^0.7.0` (was `^0.6.2`),
  `pivotkit-report` `^0.12.0` (was `^0.11.2`) and `pivotkit-xlsx` `^0.13.0` (was `^0.12.1`).
- Takes `pivotkit-element` `^0.19.0` as an optional peer dependency (was `^0.18.1`). Update both in one
  command ([upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141)).
- **Breaking:** a number item in the reports, except in `xlsx`, and on the viewer page has the locale's decimal mark:
  `1234,5` for `de-DE`, not `1234.5`. A list of distinct numbers has `; ` between its items there
  ([pivotkit-core's changelog](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-core/CHANGELOG.md),
  [upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141), [#1481](https://github.com/eizedev/pivotkit/issues/1481)).
- The HTML report's chart is dark on a dark screen, like the table next to it; the file is larger by
  about the size of the chart. A print template that sets its chart colours only in a plain `:root`
  rule shows the default dark colours there: set yours in its rule for a dark screen too
  ([dark mode](https://pivotkit.eize.dev/reference/print-template/#dark-mode),
  [#988](https://github.com/eizedev/pivotkit/issues/988)).
- A view may hold a `custom` sort without `items`: the field's own order, such as the calendar of month
  names, forwards or reversed. The view's schema in `docs/openapi.json` allows it. The finding
  `sortNoItems` is a warning now and reaches a caller only for a field whose values are all listed, since
  it tells something of them ([#1410](https://github.com/eizedev/pivotkit/issues/1410)).
- The footer of the documentation under `/docs/` in the container image links
  [more projects by eizedev](https://eize.dev/). Without internet access, that one link does not open.
- **Breaking:** an answer has an idle limit: when its client stops reading it for 60 seconds while
  bytes wait, the server closes the connection and logs a warning with the request's id. A client that
  reads very slowly can be cut off too, and a browser download paused for over a minute breaks off. A
  [one-time link](https://pivotkit.eize.dev/reference/delivery/#once) then counts as used. The time the
  server needs for an answer does not count. `http.answerIdleMs` sets another time, `0` none, and
  `check-config` shows it. A rows request keeps a longer `rest.records.idleMs`, but
  `rest.records.writeMs` still ends its answer. Hosts of `serveFetch` get the limit too:
  `limits.idleMs` sets it, `onIdle` reports it
  ([upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141), [#1520](https://github.com/eizedev/pivotkit/issues/1520)).

### Fixed

- The server goes on when nobody reads its log any more, for example after a pipe was closed. Before, the
  next log line ended it with exit code 1.
- At most 100 `itemUnknown` findings are listed, as of every other code; `tooManyIssues` counts the rest.
- An uploaded file or a source with thousands of texts of more than 16,383 characters no longer takes seconds
  to pack.
- The notes on cells with an error and on cells left out of a workbook are never cleaned of a hidden column's
  name, as the other fixed notes.
- The documentation under `/docs/` in the container image no longer links a playground that the image
  does not have: the links open the one on pivotkit.eize.dev, with internet access.
- The error for a configuration, an OpenAPI document or an issuer's metadata that is no valid JSON no
  longer quotes the start of the text, which could put a secret of the configuration into a log. It
  names the place: `not valid JSON (unexpected character at line 2 column 11)`.
- **Breaking:** a network drive that does not answer no longer stops the other sources or the start, also with
  `output.dir`. Its sources answer `FILE_NOT_AVAILABLE` after 5 seconds, then at once, until the drive
  answers; one that is only slower than that is refused too. When it stops during a read, other sources
  may answer `BUSY` for up to `compute.timeMs`, once for each file on it. The log and `check-config` name the sources,
  and the log says when a source's file can be looked up again or its read has ended.
  The command starts more file threads for this, unless `UV_THREADPOOL_SIZE` is set. `check-config` warns
  where the number is too small, also on Windows with a Node.js that does not take it from the command. A
  stopped server and a failed start end beside such a drive, too. Named views, print templates, token
  files, folders in `files.allowDirs` and `output.dir` on it can still stop the other sources
  ([network drives](https://pivotkit.eize.dev/reference/network-drives/),
  [upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141)).
- **Breaking:** where a source's file, a print template, a view or a token file cannot be looked up at the
  start, the server deletes no report until its next start, since the file may lie in `output.dir`. When
  that directory is full, new reports are refused. The log and `check-config` say that nothing is deleted
  ([upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141)).
- The CSV reports, also those that come back inline: a file of one column has a value that holds a comma,
  a semicolon, `|` or a tab in quotes, such as `"1,5"`
  ([upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141)).

### Security

Update pivotkit-server, and pivotkit-mcp where you use it: a newer pivotkit-core or pivotkit-report
alone does not help. The first three entries concern you in these cases:

- A field is at `summary` or `values`: all three, in every earlier version.
- A source has parameters that callers set: the one on a load over a limit, since 0.2.0.

The entries:

- An xlsx render over Excel's limit of rows or columns answered with the exact number. With a filter on
  a field at `summary` or `values`, a caller could read from it how many rows hold a value, also with
  `counts: false` and `rows: false`. The error now says what to do, without a number. How many rows hold a value
  can still be worked out by repeated requests; only `hide` prevents it
  ([privacy](https://pivotkit.eize.dev/privacy/#personal-data)).
- A load over a limit (`limits.rows`, `limits.columns`, `limits.importCells`) named the size of what a
  caller's parameter gave, and with `rows: false` or `counts: false` a limit's error named sizes too. Such
  an error has no numbers now; an `info` line of the log has them. A front end of its own passes its
  errors through `withoutResultSize` of `pivotkit-server/policy`.
- The number of findings left out (`tooManyIssues`) and the response time told whether a value exists in
  a field at `summary`. The server no longer looks such a field's items up for a finding.
  `pivotkit-server/policy` exports `exposesItems` for another front end.
- The CSV reports, also those that come back inline, could start a formula in a spreadsheet that splits at
  another separator than the file's. Text gets a `'` there now, after a comma, a semicolon, `|` or a
  tab. The fix is in pivotkit-core
  ([its changelog](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-core/CHANGELOG.md),
  [what is guarded](https://pivotkit.eize.dev/security/#exports)).
- A crafted Excel file of a few kilobytes kept a worker busy until `compute.timeMs` or used up its memory:
  one a caller sends (`data: true`), or one that a source reads. Two of them kept both default workers
  from other requests. It is refused with an error now. The fixes are in pivotkit-xlsx and pivotkit-core
  ([what it refuses](https://pivotkit.eize.dev/security/#untrusted-workbooks)).
- A policy rule holds by the column's name, so a column renamed in the data gets the default level. The
  log now warns when a rule that keeps a field back matches no column of the loaded data; answers stay
  as they are. For personal data, start from `"default": "hide"`
  ([renamed columns](https://pivotkit.eize.dev/privacy/#renamed-columns)).
- A column whose header repeats another's is read as "Email (2)". It kept to the rule of "Email" only where
  that was `hide`; with `summary` or `values` it had the default level. Now it keeps to every rule stricter
  than its own level, unless a rule names "Email (2)". A column really called so is treated the same
  ([names](https://pivotkit.eize.dev/privacy/#personal-data)). An HTTP source reads a second "Cost (2024)" as
  "Cost (2)": the stricter rule of the two names now holds for it, and for the views that use it. This concerns every earlier version.
- With `files.allowDirs`, which file belongs to a configured source was decided at the start. A source's
  file that changed its place later, or appeared later, could be read by path under `files.policy` and
  `files.scopes`. The server decides on every request now, and `files.list` no longer lists such files.
  Older and newer versions beside a source's file are under `files.policy`: check that it fits them
  ([files by path](https://pivotkit.eize.dev/reference/mcp/#sources)). This concerns every earlier version.
- A report whose lists of distinct values have more than 25,000,000 characters in all is refused with
  `LIMIT_EXCEEDED`. `limits.listText` sets another value ([limits](https://pivotkit.eize.dev/concepts/limits/#limits)).
- An export whose cells hold more than 300,000,000 characters in all is refused with `LIMIT_EXCEEDED`.
  `limits.exportText` sets another value ([limits](https://pivotkit.eize.dev/concepts/limits/#limits)).

## [0.12.0] - 2026-12-19

### Added

- The container image holds the documentation site of its release and serves it at `/docs/`,
  without loading anything from another origin, for installations without internet access. The
  pages are open: they need no token. `docs.serve` (`auto`, `on`, `off`) decides whether they are
  served: `auto` serves them while `branding.name` is pivotkit's, and `{ "docs": { "serve": "off" } }`
  in the configuration file turns them off. Files stream from the disk and answer byte ranges, so
  the clips play and seek ([#1513](https://github.com/eizedev/pivotkit/issues/1513)). The `started`
  line says what the server does in `docs`, and `check-config` says it under "Documentation". The
  image grows by about 43 MB. To keep pages without sign-in off, set `docs.serve` to `off`; to keep
  them on behind a proxy that forwards a list of paths, add `/docs/` to it ([upgrading](https://github.com/eizedev/pivotkit/blob/485c3c023389deeb9af9724ff915c2126561e486/docs/getting-started/upgrading.md?plain=1#L144),
  [#1477](https://github.com/eizedev/pivotkit/issues/1477)).

### Changed

- The container image runs on distroless Node 24 on Debian 13 (was Debian 12), and builds on
  `node:24-trixie-slim`. Its labels name the base image and its digest. An image built `FROM` it
  rebuilds what it copies for Debian 13 ([upgrading](https://github.com/eizedev/pivotkit/blob/485c3c023389deeb9af9724ff915c2126561e486/docs/getting-started/upgrading.md?plain=1#L141),
  [#1487](https://github.com/eizedev/pivotkit/issues/1487)).
- The container image's `latest` tag moves only to the highest release. A patch of an older minor
  version keeps `latest` where it is, and an older patch tagged later keeps `<major>.<minor>` where
  it is ([upgrading](https://github.com/eizedev/pivotkit/blob/485c3c023389deeb9af9724ff915c2126561e486/docs/getting-started/upgrading.md?plain=1#L134),
  [#1487](https://github.com/eizedev/pivotkit/issues/1487)).
- The container image is tested on arm64 before it is published. Pull requests that change it and
  a weekly run scan it for vulnerabilities ([#1488](https://github.com/eizedev/pivotkit/issues/1488),
  [#1487](https://github.com/eizedev/pivotkit/issues/1487)).
- Takes `pivotkit-element` `^0.18.1` as an optional peer dependency (was `^0.18.0`), the version
  that bundles pivotkit-react 0.18.1. npm updates pivotkit-element 0.18.0 with it, or stops with
  `ERESOLVE` where 0.18.0 is pinned exactly: install both in one command ([upgrading](https://github.com/eizedev/pivotkit/blob/485c3c023389deeb9af9724ff915c2126561e486/docs/getting-started/upgrading.md?plain=1#L145)).
  Installed next to pivotkit-element 0.18.0 anyway, the viewer page still serves it, and the start's
  log line and `check-config` say it is not tested with this pivotkit-server.
- A refused `branding.support.url`, `branding.docsUrl` or `http.page.url` names every cause it has:
  another scheme such as `mailto:`, a user name or password, a query or fragment in `docsUrl`, or a
  space, quote, angle bracket, backslash or control character. Of the address it repeats only such
  a known scheme
  ([#1176](https://github.com/eizedev/pivotkit/issues/1176), [#1496](https://github.com/eizedev/pivotkit/pull/1496)).
- A `branding.icon` that cannot be used names the path the server looked at, not the name as written
  ([#1176](https://github.com/eizedev/pivotkit/issues/1176), [#1496](https://github.com/eizedev/pivotkit/pull/1496)).

### Fixed

- The download pages no longer make Firefox log a Content-Security-Policy error for `/favicon.ico`.
  Without `branding.icon` they carry an empty `data:` favicon. So their policy now allows `data:` images
  also without an icon ([record 0028](https://pivotkit.eize.dev/decisions/0028-the-download-and-mcp-pages-allow-a-data-favicon/))
  ([#811](https://github.com/eizedev/pivotkit/issues/811), [#1496](https://github.com/eizedev/pivotkit/pull/1496)).

## [0.11.2] - 2026-12-14

### Changed

- Depends on `pivotkit-core` `^0.15.1` (was `^0.15.0`), `pivotkit-node` `^0.6.2` (was `^0.6.1`),
  `pivotkit-report` `^0.11.2` (was `^0.11.1`) and `pivotkit-xlsx` `^0.12.1` (was `^0.12.0`).
- Takes `pivotkit-element` `^0.18.0` as an optional peer dependency (was `^0.17.1`), the version
  that bundles pivotkit-react 0.18.0. npm does not keep pivotkit-element 0.17 next to it: install
  both in one command ([upgrading](https://github.com/eizedev/pivotkit/blob/485c3c023389deeb9af9724ff915c2126561e486/docs/getting-started/upgrading.md?plain=1#L172)).

## [0.11.1] - 2026-12-14

### Changed

- Depends on `pivotkit-node` `^0.6.1` (was `^0.6.0`) and `pivotkit-report` `^0.11.1` (was `^0.11.0`).
- Takes `pivotkit-element` `^0.17.1` as an optional peer dependency (was `^0.17.0`), the version
  that bundles pivotkit-react 0.17.1. npm does not keep pivotkit-element 0.17.0 next to it: install
  both in one command ([upgrading](https://github.com/eizedev/pivotkit/blob/ebc83c50efad58c33a2f4f8aa7a0601fc22d4491/docs/getting-started/upgrading.md?plain=1#L134)).
- Depends on `jose` `6.3.0` (was `6.2.18`), which checks the access tokens. It adds features only;
  the server's token checks are unchanged ([#1353](https://github.com/eizedev/pivotkit/pull/1353)).

### Fixed

- A report whose name ends with the format's extension no longer gets that extension twice: data sent
  as `sales.csv`, or a source titled so, written as CSV is stored as `sales.pivotkit-out.csv` and
  downloaded as `sales.csv`, not `sales.csv.csv`; its MCP `resource_link` has the title `sales`. As
  Excel it is still `sales.csv.xlsx`, and a name keeps its dots otherwise. This comes from
  pivotkit-report 0.11.1's operations; pivotkit-react's export does not have it yet
  ([#1420](https://github.com/eizedev/pivotkit/issues/1420)). The MCP tool `render_view` describes it
  in its `name` input, so clients that keep the tool list reconnect once
  ([upgrading](https://github.com/eizedev/pivotkit/blob/ebc83c50efad58c33a2f4f8aa7a0601fc22d4491/docs/getting-started/upgrading.md?plain=1#L134), [#1417](https://github.com/eizedev/pivotkit/issues/1417)).
- The OpenAPI document (`GET /openapi.json`, `docs/openapi.json`) lists 405 `METHOD_NOT_ALLOWED` and
  500 `INTERNAL` on every route, and 409 only on the routes that answer it: render, link and the
  schedule draft. It listed 409 on every POST route before, and never 405 or 500
  ([#1119](https://github.com/eizedev/pivotkit/issues/1119),
  [#1211](https://github.com/eizedev/pivotkit/pull/1211), thanks @santhoshreddynarra).

## [0.11.0] - 2026-12-13

### Changed

- Depends on `pivotkit-core` `^0.15.0` (was `^0.14.0`), `pivotkit-node` `^0.6.0` (was `^0.5.1`),
  `pivotkit-report` `^0.11.0` (was `^0.10.0`) and `pivotkit-xlsx` `^0.12.0` (was `^0.11.0`).
- Takes `pivotkit-element` `^0.17.0` as an optional peer dependency (was `^0.16.1`), the version
  that bundles pivotkit-react 0.17.0. With an older pivotkit-element installed, the viewer page still
  serves it, and the start's log line and `check-config` warn as before
  ([upgrading](https://github.com/eizedev/pivotkit/blob/ebc83c50efad58c33a2f4f8aa7a0601fc22d4491/docs/getting-started/upgrading.md?plain=1#L146)).
- **Breaking:** the server's pivots sort a text field of month or day names, such as a `Month` column of "Jan" to
  "Jun", in calendar order when the view does not sort it, from pivotkit-core.
  `{ "field": "Month", "by": "label" }` in the view keeps A to Z
  ([upgrading](https://github.com/eizedev/pivotkit/blob/ebc83c50efad58c33a2f4f8aa7a0601fc22d4491/docs/getting-started/upgrading.md?plain=1#L146), [#1297](https://github.com/eizedev/pivotkit/issues/1297)).

### Fixed

- **Breaking:** a report without a name keeps the dots of an operator's source title and of the name
  of data sent in a request: `orders.v2` gives `orders.v2.pivotkit-out.csv` (was
  `orders.pivotkit-out.csv`), and data sent as `sales.csv` gives `sales.csv.pivotkit-out.csv`. A
  `file:` path still loses its extension (`file:quarter.csv` gives `quarter.pivotkit-out.csv`), now
  by pivotkit-core's `withoutExtension`; one with nothing left (`file:.csv`) gives `report`
  ([upgrading](https://github.com/eizedev/pivotkit/blob/ebc83c50efad58c33a2f4f8aa7a0601fc22d4491/docs/getting-started/upgrading.md?plain=1#L146), [#1393](https://github.com/eizedev/pivotkit/issues/1393)).

## [0.10.1] - 2026-12-12

### Changed

- Takes `pivotkit-element` `^0.16.1` as an optional peer dependency (was `^0.15.0`), the version
  that bundles pivotkit-react 0.16.1. With an older pivotkit-element installed, the viewer page still
  serves it, and the start's log line and `check-config` warn and print the command that installs
  0.16.1 ([upgrading](https://github.com/eizedev/pivotkit/blob/a8f2486b91f82caddd2832949946f9414a2f8602/docs/getting-started/upgrading.md?plain=1#L124)).

### Fixed

- An HTTP source's `Retry-After` of more than ten digits is a number of seconds, capped at an hour,
  as RFC 9110 reads it. Before, it was read as a date: `00000000001` became a wait of 0 s, and
  `99999999999` none. A failed connection's code is named up to 64 characters (was 40), so OpenSSL's
  longer ones are named whole ([#738](https://github.com/eizedev/pivotkit/issues/738),
  [#1322](https://github.com/eizedev/pivotkit/pull/1322), thanks @KirDE).
- The OpenAPI document no longer lists 422 and 504 for `GET /sources/{id}/views/{name}`: the route
  reads no data and computes nothing, and answers a view file it cannot read as an unknown name (400)
  ([#1120](https://github.com/eizedev/pivotkit/issues/1120),
  [#1337](https://github.com/eizedev/pivotkit/pull/1337), thanks @KirDE).

## [0.10.0] - 2026-12-10

### Changed

- Depends on `pivotkit-core` `^0.14.0` (was `^0.13.0`), `pivotkit-node` `^0.5.0` (was `^0.4.0`),
  `pivotkit-report` `^0.10.0` (was `^0.9.0`) and `pivotkit-xlsx` `^0.11.0` (was `^0.10.0`).
- Takes `pivotkit-element` `^0.15.0` as an optional peer dependency (was `^0.14.0`), the version
  that bundles pivotkit-react 0.15.0. With pivotkit-element 0.14 installed, the viewer page still
  serves it, and the start's log line and `check-config` warn and print the command that installs 0.15.0
  ([upgrading](https://github.com/eizedev/pivotkit/blob/13c2808af527572c077a2c83b56ff2c0bb5c5d44/docs/getting-started/upgrading.md?plain=1#L118)).

## [0.9.0] - 2026-12-07

### Added

- The viewer page's report shows the help's new **Documentation** link to `branding.docsUrl`,
  none with `null`. It follows the page's `docs-url` ([#1132](https://github.com/eizedev/pivotkit/issues/1132)).

### Changed

- Takes `pivotkit-element` `^0.14.0` as an optional peer dependency (was `^0.13.0`), the version
  that bundles pivotkit-react 0.14.0. With pivotkit-element 0.13, the viewer page still serves it, and
  the start's log line and `check-config` say it is not tested with this pivotkit-server
  ([upgrading](https://github.com/eizedev/pivotkit/blob/7b34f67e9055d36233bdcc02734954cfad420f7c/docs/getting-started/upgrading.md?plain=1#L118)).

## [0.8.0] - 2026-12-01

### Changed

- Depends on `pivotkit-core` `^0.13.0` (was `^0.12.1`), `pivotkit-node` `^0.4.0` (was `^0.3.1`),
  `pivotkit-report` `^0.9.0` (was `^0.8.1`) and `pivotkit-xlsx` `^0.10.0` (was `^0.9.1`).
- Takes `pivotkit-element` `^0.13.0` as an optional peer dependency (was `^0.12.1`). With
  pivotkit-element 0.12 installed, the viewer page still serves it, and the start's log line and
  `check-config` warn and print the command that installs 0.13.0
  ([upgrading](https://github.com/eizedev/pivotkit/blob/bf53d3d1109513c224a00dffcbf3e19c2c6607fc/docs/getting-started/upgrading.md?plain=1#L127)).
- **Breaking:** on the rows route (`POST /api/v1/sources/records`), a code or HTTP source's load
  has its own time limit, `rest.records.loadMs` (default 10 s, 1 s to 10 min). A load over it
  answers with the source's last good data, else 502 `SOURCE_UNAVAILABLE` (retryable), and frees
  the place. A `warn` line names the setting, and `check-config` names each source whose `timeMs`
  is longer. Before, a slow source held the route's place for up to its own `timeMs` (a code source up
  to 10 min), and everyone else got 503 `BUSY`. Reports and MCP calls keep the source's `timeMs`.
  For a source that needs longer, raise `rest.records.loadMs`
  ([#926](https://github.com/eizedev/pivotkit/issues/926)).

### Added

- `GET /api/v1/sources/{id}/views/{name}` gives a [named view](https://pivotkit.eize.dev/reference/sources/#views)
  itself, so a host page can open it as its start layout. It answers for the views `GET /sources`
  lists for the caller, under the scopes of `describe_source`. A view that uses a field hidden from
  the caller answers as one that is not there. One that holds values of a field the caller sees at
  `summary` is `NOT_ALLOWED`, as for a link
  ([#694](https://github.com/eizedev/pivotkit/issues/694)).
- The `request` log line of a `LIMIT_EXCEEDED` or `BUSY` answer names the limit in a new field
  `limit`: `rest.records.maxRows`, `sources.<id>.records.maxRows`, `rest.records.maxCells`,
  `compute.memoryMb`, `compute.queueMs`, `source` (a source's own limit) or `pattern` (a parameter's
  pattern not checked in time). An operator can tell the cause of a reader's support code from the
  log ([#1094](https://github.com/eizedev/pivotkit/issues/1094)).
- `check-config` links the guide to the support codes of live reports in its section "Rows (REST)",
  unless `branding.docsUrl` is `null` ([#1096](https://github.com/eizedev/pivotkit/issues/1096)).
- When the first of several OAuth issuers (`auth.issuers`) does not load, its warning says that REST
  and MCP name it as their authorization server meanwhile, so its people get 503 `AUTH_NOT_READY`
  ([#1075](https://github.com/eizedev/pivotkit/issues/1075)).
- `branding.colors` gives the server's own pages your accent colour: an `accent` and an
  `accentText` (`#rrggbb`) for `light` and `dark`. The viewer page and its report, the download
  pages and the MCP page take it. The viewer page loads it as a file of its own, `/live/_/brand.css`;
  the download pages carry it in their hashed style. No page's Content-Security-Policy is loosened.
  `check-config` and the start log warn when a pair is below 4.5:1
  ([#1054](https://github.com/eizedev/pivotkit/issues/1054),
  [your own name, colours and links](https://pivotkit.eize.dev/reference/branding/#colors)).
- `branding.support` names your help desk on the viewer page, such as "Help: IT Service Desk": a link
  at the top right of a report, and above the request id on the page's messages. `check-config`
  names it, and says it shows nowhere while the viewer page is off
  ([#1005](https://github.com/eizedev/pivotkit/issues/1005), [#1180](https://github.com/eizedev/pivotkit/pull/1180)).
- `check-config` warns when the viewer page is on behind an `https` address without
  `http.trustProxy`: every person's sign-in then counts as the proxy's address, and all of them
  share its 20 sign-ins a minute ([#1180](https://github.com/eizedev/pivotkit/pull/1180)).

### Fixed

- The help of the viewer page's report links **Read more in the docs** under `branding.docsUrl`,
  and leaves the links out where it is `null`. Before, they always went to pivotkit.eize.dev
  ([#1184](https://github.com/eizedev/pivotkit/issues/1184)).
- The viewer page reads a file of its own or of pivotkit-element again when a read of it failed
  for a moment. Before, it answered every later request for that file with the error until a restart
  ([#1180](https://github.com/eizedev/pivotkit/pull/1180)).
- The warning about a pivotkit-element outside the range pivotkit-server names no longer says its
  report cannot read rows from the server. It says the version is not tested with this
  pivotkit-server and may work, and what to install if its reports show no rows
  ([#1093](https://github.com/eizedev/pivotkit/issues/1093)).
- The OpenAPI document lists 502 for every route that reads a source: the rows route,
  `GET /sources/{id}`, `POST /sources/describe` and the POST routes of views and schedules. They
  answer 502 `SOURCE_UNAVAILABLE` when the source fails or an html report's print template cannot be
  read. Render and draft also answer 502 `UPLOAD_FAILED` when the operator's store does not take the
  report ([#1106](https://github.com/eizedev/pivotkit/issues/1106)).
- `create_link` and `POST /views/link` refuse a link only for its maker (`access.level` `me`) to the
  viewer page when the maker signed in through another than the first entry of `auth.issuers`. The
  viewer page signs people in at the first issuer only, so such a link never opened for its maker
  ([#441](https://github.com/eizedev/pivotkit/issues/441)).

## [0.7.1] - 2026-11-30

### Added

- Show source parameter titles in check-config and warn when a title is set on a claim-bound parameter
  ([#1042](https://github.com/eizedev/pivotkit/issues/1042), [#1057](https://github.com/eizedev/pivotkit/pull/1057), thanks @Archanachaurasiya30).
- `check-config` warns when a configuration with `auth.mode` `"token"` sets `rest.requiredScopes`
  or `auth.requiredScopes`. Only an OAuth sign-in checks them, so no call needs them there. The warning
  names what limits a caller instead: the scopes and profile of a static token (`auth.tokens[]`) or
  of an external issuer's token (`auth.externalIssuers[]`), and the sources' scopes
  ([#1059](https://github.com/eizedev/pivotkit/issues/1059)).

### Changed

- Depends on `pivotkit-core` `^0.12.1`, `pivotkit-node` `^0.3.1`, `pivotkit-report` `^0.8.1`, whose
  `GROUP_MAX` it imports, and `pivotkit-xlsx` `^0.9.1`.
- Takes `pivotkit-element` `^0.12.1` as an optional peer dependency (was `^0.12.0`). With
  pivotkit-element 0.12.0 installed, the viewer page still serves it, and the start's log line and
  `check-config` warn and print the command that installs 0.12.1
  ([upgrading](https://github.com/eizedev/pivotkit/blob/e067be1fbab81946c7116ffda2aa2803ea52ed22/docs/getting-started/upgrading.md?plain=1#L118)).
- The viewer page's `check-config` warning and log line for a missing pivotkit-element, and the
  message for one outside the range, name the command with the range pivotkit-server takes as an
  optional peer dependency, `npm install pivotkit-element@"<range>"`, and `--global` for a global
  install. The `check-config` warning links the viewer page's docs. A plain
  `npm install pivotkit-element` could install a release the page refuses
  ([#1060](https://github.com/eizedev/pivotkit/issues/1060)).

### Fixed

- The viewer page opens each link in a tab with that link's view, or the source's default. It
  opened with the view shown for the link before. Until another link opens, the tab keeps the view
  shown and the address where the report showed rows, so a reload and **Sign in again** bring that
  view back ([#1049](https://github.com/eizedev/pivotkit/issues/1049)).
- One limit for a group's length, `GROUP_MAX` of pivotkit-report: a token's groups,
  `auth.groupProfiles`, `rest.browser.groupTitles` and `create_link`'s `access.group` all take
  256 characters. `create_link` took 200, so a group of 201 to 256 characters could get a title but
  no link by its ID ([#1050](https://github.com/eizedev/pivotkit/issues/1050)).
- A backend's kept tokens and an HTTP source's kept rows are kept apart for each environment a
  context reads its `{ env }` secrets from. Two contexts in one process with the same options and
  another `env` shared the token of client credentials, a person's exchanged token and the rows
  loaded for the same person ([#932](https://github.com/eizedev/pivotkit/issues/932)).
- The rows route tells an identity provider's encrypted access token from a browser token by its
  header's `typ`. A token of that shape without a browser token's `typ` is refused as not a browser
  token the server can read, with a hint for an encrypted access token, not with "get a new browser
  token". The debug line says it is not a browser token
  ([#1017](https://github.com/eizedev/pivotkit/issues/1017)).
- With `auth.issuers`, REST's resource metadata (`/.well-known/oauth-protected-resource/api/v1`)
  answers once one issuer is loaded and names the first issuer as configured. It answered 503
  `AUTH_NOT_READY` until the first issuer was loaded, so a client that discovers the server first
  could not start, also when it signs in at another issuer
  ([#1013](https://github.com/eizedev/pivotkit/issues/1013)).
- With OAuth, `/openapi.json` asked for before the first issuer's metadata is loaded no longer keeps
  its `openIdConnect` scheme for the life of the process. Once the issuer is loaded, the document
  names its authorization and token endpoints ([#1013](https://github.com/eizedev/pivotkit/issues/1013)).

## [0.7.0] - 2026-11-29

### Added

- The browser path ([records](https://pivotkit.eize.dev/reference/records/#records-browser)):
  `POST /api/v1/sources/records/token` exchanges a person's token for a short-lived browser token
  that reads the rows of one source with its parameters. Every other route, `/openapi.json` and MCP
  refuse it. The log names its ID, never its value. An expired one is 401 `INVALID_TOKEN` with
  `expired: true`.
- `rest.browser.origins`: pages that read rows with a browser token, with CORS on the rows route
  only. `rest.browser.minutes` (default 5, at most 60), `rest.browser.key` and
  `rest.browser.levels`.
- `create_link` takes `access` (`me`, `signedIn`, `group`), an advisory level signed for the link's
  source into its query string as `pk-access`. The exchange route checks it; its refusal carries
  `linkAccess`: `"refused"` or `"invalid"`. A sign-in too large for a browser token is 413
  `LIMIT_EXCEEDED` with `limit: "token"`. `check-config` warns when `rest.browser.levels` offers
  `signedIn` beside `me` or `group`.
- With a state directory, the server makes `secrets/browser.key` where a profile reads rows.
  `key new --for browser` makes one.
- `check-config` has a section "Browser path".
- The viewer page ([records](https://pivotkit.eize.dev/reference/records/#records-viewer)):
  `rest.browser.viewer` serves `/live/<source>`, the server's own page for a live link. It signs the
  person in with the download links' client (one more redirect URI, `/live/_/callback`), reads their
  rights from the access token of that sign-in, and shows the report with a browser token only. No
  session follows: when the browser token has ended, the report says "Your sign-in for this report
  has ended" with **Sign in again**, in English or German, and the view the person had comes back
  after the sign-in ([#1022](https://github.com/eizedev/pivotkit/issues/1022)). It needs
  pivotkit-element installed next to the server, in the range of the new optional peer dependency;
  the container image holds its built files. A sign-in counts against the person's REST rate limit.
  The log has a `viewer` line per sign-in. `check-config` names the redirect URI and the scopes, and
  warns when the page is not served, the sign-in lacks `rest.requiredScopes`, pivotkit-element is
  missing or too old, or a source's `link` points at the page while it is off.
- The sign-in cookie of the download links drops an entry too large for a browser on its own.
- The rows route's 413 `LIMIT_EXCEEDED` holds its limit as `maxRows` or `maxCells`.
- `auth.issuers`: the server accepts the tokens of up to 10 OAuth issuers, for example two Authentik
  applications with an issuer each ([#587](https://github.com/eizedev/pivotkit/issues/587)). A token
  is checked with the keys of the issuer its `iss` names only. Each entry can set its own `jwksUri`,
  `audience` (in place of the endpoint's) and `requiredScopes` (on top of the endpoint's; without
  them 403 `insufficient_scope`). The first issuer is the one named to clients. `auth.issuer` works
  as before; both together are refused. Each issuer loads on its own: a token of an issuer not
  loaded yet gets 503, the others' pass, and `/readyz` names the waiting issuers.
- `tokenExchange.issuer`: the issuer whose people a token exchange serves, required with more than
  one issuer. A person of another issuer does not see such a source, and their token never goes to
  its token endpoint. `check-config` lists each issuer with its audience and scopes.
- `rest.browser.groupTitles`: titles for groups of the groups claim, such as the object IDs of
  Microsoft Entra ID ([records](https://pivotkit.eize.dev/reference/records/#records-group-titles)).
  `create_link` then takes a group link's group by its title, looked up among the maker's own groups
  only and after the groups themselves, and answers `access` with the title. A title nobody gave and
  a group the maker is not in get the same refusal; a title that names more than one of the maker's
  groups is refused. The link's `pk-access` keeps the group's digest. Off unless set. `check-config`
  counts the titles and warns where no link can use them or several groups share one
  ([#1038](https://github.com/eizedev/pivotkit/issues/1038)).
- `sources.<id>.params.<name>.title`: the name a live report shows for a parameter, at most 80
  characters on one line, without spaces at either end or invisible characters. `list_sources` lists
  it, and the rows answer gives the titles of the parameters the caller sent as `paramTitles`. An
  older server refuses a configuration with `title`
  ([#1019](https://github.com/eizedev/pivotkit/issues/1019)).

### Changed

- Depends on `pivotkit-core` `^0.12.0`, `pivotkit-node` `^0.3.0`, `pivotkit-report` `^0.8.0` and
  `pivotkit-xlsx` `^0.9.0`.
- The README says that a report can read its rows itself with a short-lived browser token, that an
  optional viewer page opens a live link, and that the server shows your name, icon and
  documentation links instead of pivotkit's.
- The README says that the viewer page needs pivotkit-element installed beside pivotkit-server.
- A token exchange sends a person's token only when their issuer is the exchange's issuer. A host
  that builds callers with `callerOf("oauth", ...)` passes the issuer exactly as `auth.issuer` writes
  it ([#587](https://github.com/eizedev/pivotkit/issues/587)).
- The messages for a missing or malformed `auth.issuer` name `auth.issuers` too, and the issuer is
  checked before the download sign-in and the HTTP sources that depend on it.

## [0.6.0] - 2026-11-26

### Changed

- Depends on `pivotkit-core` `^0.11.0`, `pivotkit-node` `^0.2.0`, `pivotkit-report` `^0.7.0` and
  `pivotkit-xlsx` `^0.8.0`.
- **Breaking:** a key read from a file that starts with a UTF-8 byte order mark is refused. Before,
  the mark (U+FEFF) became part of the key. This holds for the secrets given as a `{ "file" }`
  reference: `output.downloads.key`, `audit.key`, a backend's sign-in, the upload store's headers
  and the download sign-in's client secret. The start, `check-config` and `key new --if-missing` say
  so and name the file. Save it as UTF-8 without the mark. Download links made with such a key stop
  working, and audit hashes made with it change. A token file's mark is still trimmed.
- A rows request (`POST /api/v1/sources/records`) that finds every place taken waits up to
  `rest.records.waitMs` (default 5 s, 0 to 60 s) for one, first come first served, before 503
  `BUSY`. A request that is answered within that time no longer turns the next person away. With the
  defaults, a slow load (up to `compute.timeMs`, 30 s) or a slow reader (up to
  `rest.records.writeMs`, 10 s) still outlasts the wait, and the others get 503 `BUSY`. Raise
  `waitMs` or `rest.records.concurrency` for that. `waitMs: 0` keeps the old behavior. Raise a
  proxy's time limit for this route by `waitMs`.
- The README says that a minor release of 0.x can break things, with links to Versioning and Upgrading.

### Fixed

- A host that passes `env` to `createContext` or `serve()` gets the `{ env }` secrets of a backend's
  sign-in and of `output.upload`'s headers from that `env`. They were read from `process.env`, at
  start and on every load. Static tokens and the download key already used it. A host that passes its
  own `env` must hold those variables in it.
- One-time download links and the sign-in of download links work when the output directory's file
  system has no hard links, such as FAT, exFAT and some SMB mounts. There the server creates the file
  that marks a link or sign-in used in place. Both failed with 500.
- `check-config` no longer warns that a later `auth.groupProfiles` entry shows fields an earlier one
  holds back when the source's policy already shows those fields to both. It compares the levels a
  person gets in each source, and under `files.policy` where `files.allowDirs` is set.
- A large REST body (over 2 MiB, for a profile with `data: true`) takes its place per person, as
  the rate limit counts. Two people who sign in through one OAuth client can each send one at once.
  Before, they shared one place. A token without a person still counts per token or client.

## [0.5.0] - 2026-11-24

### Added

- At `log.level` `debug`, a REST request whose large body takes one of the places for large bodies
  writes a line with the number of places held. It shows why another caller gets 503 `BUSY`.

### Fixed

- A request with a view name that does not exist reads fewer view files for its "did you mean"
  hint: the names are compared first, then only the nearest file is read, and the next nearest only
  while the caller may not know of it. It read every view file of the source.
- Reports are written to an output directory on a file system without hard links, such as FAT,
  exFAT and some SMB mounts. Writing them failed there. One-time links still need hard links there.
- With two or more `files.allowDirs` and `files.list`, list_sources named the files of the second and
  later directories by their absolute path, so every caller with the files scope saw the server's
  directory layout. Every file is listed by its name now; a name an earlier directory has comes once.
- A source whose policy hides row counts (`rows: false`) gives no `noRowsKept` finding: it told whether
  the source has rows.
- The file reader refuses hard links when a source it gets does not set `hardLinks`, as
  `files.hardLinks` defaults to. Before, it allowed them. Nothing changes for an operator: every
  source the server builds sets it. A `file:` read follows `files.hardLinks`, and a file source in
  `sources` still reads a hard link.
- A static token's file rewritten after the start with a character no bearer token holds (such as a
  space) counts as unusable and is said on the log, as at the start. Before, only its length and how
  guessable it was counted.
- A table sent with a request (`inline:`) counts its columns against `limits.columns`. Before, only
  rows and cells counted, so an operator's lower `limits.columns` did not hold for it; the input
  schema's 1,000 columns did.
- The server refuses a host's table with a value a worker cannot receive, such as a function, with
  "the input holds a value that cannot be sent to a worker". Before, it said the input was nested
  too deeply.
- An answer with more than one `Set-Cookie` header reaches the client with all of them. Before, the
  server sent only the last one. No route of the server sets two today.
- The log line of a download sign-in refused for too many callbacks from one address says status 429
  at `warn`, as the answer does. Before, it said status 500 at `error`.
- A download sign-in whose token endpoint answers no JSON logs only that at `debug`. Before, the
  line quoted the start of the answer.
- The server accepts `http.page` with `url` and `sources: false`. Before, it refused it as if both
  asked for a page.
- The rows route matches the names in `fields` as the policy does: case, spaces, and Unicode form.
  Before, `"Customer  Name"` with two spaces did not find the column the policy calls
  "Customer Name".
- `/openapi.json` and the REST resource's metadata answer GET and HEAD, and every other method with
  405 and `Allow: GET, HEAD`. Before, the metadata answered any method, `/openapi.json` refused
  HEAD, and its 405 had no `Allow` header. With an `auth.mode` other than `oauth`, the metadata does
  not exist: every method gets 404.
- The `path` of a refused line on the log names the REST route family by whole path segments.
  `/api/v1x` no longer counts as `/api/v1`, and `/openapi.json/` counts as the OpenAPI document.
- `token list` and the prune of signed tokens leave out a record without its issue time. Before, one
  such hand-edited record stopped the whole list.
- A download's file name with a lone surrogate gets a replacement character in `Content-Disposition`.
  Before, the answer failed.
- A column named `__proto__` gets its statistics, and a column named like `constructor` never reads an
  object's built-in member as its statistics.
- The server reads a pivotkit-mcp's range with `>` or `<=` and a partial version as npm does: `>1.2`
  means 1.3.0 or later, `<=1.2` means below 1.3.0.
- A pivotkit-mcp that imports an entry point this pivotkit-server lacks gets the upgrading link of
  `branding.docsUrl`, or none where it is `null`. Before, it linked pivotkit's site.
- When the close of a new secret file fails, the server removes the file and reports the first error.
- `source-from-openapi`:
  - A property whose name starts with a null character stays a property. Before, it could vanish and
    set the schema's `items`.
  - Two path parameters whose names clean to the same name keep a placeholder each. Before,
    `/x/{a-b}/{a_b}` became `/x/{a_b_2}/{a_b_2}`.
  - It skips a parameter in a place OpenAPI does not define, with a note.
  - It leaves out whole scopes beyond 1000 characters, with a note. Before, it cut the last one in
    the middle.

### Security

- **Breaking:** the server writes new reports with mode 0600, so only its own user reads them. Before,
  they were 0644. With `output.baseUrl`, a web server must read them, so they stay 0644.
  - Who is affected: another user who reads the output directory without `output.baseUrl`, such as a
    backup job or a container mount read by another user ID.
  - What to do: run that reader as the server's user, or set `output.baseUrl`. No setting brings back
    0644 without `output.baseUrl`.
  - Reports written before keep their mode. Run `chmod 600` on them, or let the server prune them.
- Requests to other servers refuse loopback and private addresses unless the `intranet` setting allows
  them. This changes no configuration's behaviour: each of the server's requests already passed its
  `intranet` setting.

### Changed

- Depends on `pivotkit-core` `^0.10.0`, `pivotkit-report` `^0.6.0` and `pivotkit-xlsx` `^0.7.0`.
- **Breaking:** a header value refuses the C1 control characters U+0080 to U+009F, as it refuses the
  other control characters. This holds for `http.headers`, the upload store's headers, a backend's
  sign-in header and the headers a presign service asks for. A configured value with such a character
  stops the start, and a secret's value fails its sign-in with a warning in the log. Both name the
  header: remove the character.
- check-config writes every size the same way: `256 KiB` for the issuer's limits, `16 MiB` for the
  kept loads and the uploads.
- With `files.list`, list_sources names a directory's files by name order. Before, it took the first
  100 in the file system's order, which could differ between starts.
- `http.enable: ["mcp"]` and `pivotkit-server mcp` without pivotkit-mcp name both install commands,
  for a project and a global install.
- **Breaking:** pivotkit-cli is no longer a dependency. If you installed pivotkit-server from npm and
  run `pivotkit-server cli`, install pivotkit-cli beside it from this release on, the way you
  installed pivotkit-server (`npm install --global pivotkit-cli` for a global install). Without it,
  the command exits 2 and names both commands: `npm install pivotkit-cli`, and
  `npm install --global pivotkit-cli` for a global pivotkit-server. The container image has all three
  packages and needs nothing ([running it](https://pivotkit.eize.dev/reference/rest/#running)).
- Every error class extends `CodedError` of `pivotkit-core/internal`, which holds `code` and
  `details`. A problem document has one builder, `problemDocument`, for REST and the download links.
  The network codes come from `NETWORK_FAILURES` of `pivotkit-node/net`. Errors, answers and log
  lines stay the same. The internal `NETWORK_CODES` of `sources/run.js` and the export of
  `typeOf` of `rest/problem.js` are gone; no entry point exported them.
- REST, MCP, the download links and `serve` run their requests through one route handler
  (`createRouteHandler`): request id, scope, the refused line and `X-Request-Id`. Every request
  through `serve`, pivotkit-mcp or REST gets the same answers and log lines as before.
- Depends on `pivotkit-node` `^0.1.0` for the file handling and the REST contract, which it took from
  `pivotkit-cli` before.
- Reads IP addresses, loopback, Retry-After and the code of a failed connection through
  `pivotkit-node/net`, shared with pivotkit-cli. The answers stay the same.
- The REST handler is split into smaller files by stage: sign-in, documents, route, input, file
  answer. Answers and log lines stay the same.
- The download links are split into smaller files: tokens, markers, files, pages, links and the
  sign-in. Answers and log lines stay the same.

## [0.4.0] - 2026-11-22

### Added

- `POST /api/v1/sources/records` answers the rows of one source to a person who signed in: an OAuth
  token with a subject, or an external issuer's token with a subject. A profile grants it per source
  with `records`. It is off by default. Only fields at `show` leave, in the columnar shape
  pivotkit-core's `encode` reads, written in pieces. A field below `show` answers 403
  `NOT_ALLOWED` with `notShown`; a hidden one answers as one that does not exist. A view's filters
  do not limit the rows ([rows route](https://pivotkit.eize.dev/reference/rest/#records), [#615](https://github.com/eizedev/pivotkit/issues/615)).
- `rest.records.maxRows` (50,000), `.maxCells` (1,000,000), `.concurrency` (1), `.idleMs` (30 s),
  `.writeMs` (10 s) and `sources.<id>.records.maxRows` bound the route: 413 `LIMIT_EXCEEDED` before
  the first byte, 503 `BUSY` beyond the requests at once or for a second request of the same
  person. A reader idle too long, or one that has not read the answer within `writeMs`, loses its
  place, so a slow reader keeps others at `BUSY` for seconds, not for `compute.timeMs` ([#636](https://github.com/eizedev/pivotkit/issues/636)).
- `POST /api/v1/sources/records` takes the name of a source's view as `view`. A view that uses a
  field at `values` or `summary` answers 403 `NOT_ALLOWED` naming only those fields. One that uses a
  hidden field answers as a name that does not exist ([#644](https://github.com/eizedev/pivotkit/issues/644)).
- `GET /api/v1/sources` adds `"records": true` to each source the caller may read the rows of.
- `GET /api/v1/sources` and MCP `list_sources` give a source's row count (`rows`) and `dataAsOf`
  once the server has read its data. Only a file source and a shared code source without parameters
  get them, and `rows` only where the caller's policy shows the row count
  ([row count and data date](https://pivotkit.eize.dev/reference/rest/#source-list), [#617](https://github.com/eizedev/pivotkit/issues/617)).
- `check-config` lists per profile the sources and the fields that would leave. It reports an
  unknown source id, a static or signed token whose profile reads rows, a source without a field at
  `show`, and a profile whose default is `show`.
- A `records` log line per answer: source, rows, columns, profile and the person as `audit.subject`
  says. Never a value.
- The REST reference lists the headers of every answer in one place
  ([headers](https://pivotkit.eize.dev/reference/rest/#headers)).
- `npm run bench:records -w pivotkit-server` measures the route's memory and CPU against a render
  ([sizing](https://pivotkit.eize.dev/reference/rest/#records-sizing)).
- `create_link` (`POST /views/link`) writes a source's parameters into the page's query string,
  such as `?customer=acme`. The view stays in the fragment. A host application's backend reads the
  query ([link parameters](https://pivotkit.eize.dev/concepts/sharing/#link-params), [#619](https://github.com/eizedev/pivotkit/issues/619)).
    - `sources.<id>.linkParams` lists the parameters a link may carry. Any other answers
      `INVALID_INPUT` and names the allowed ones. Without the list, a link carries none, as before.
    - The server refuses a list with a parameter bound to a claim, an undeclared one, or without a
      required one.
    - The values pass the source's parameter rules before the server makes the link.
    - A query the configured page address holds stays. A name the link sets replaces it there.
    - `GET /sources` and `list_sources` name the list as `linkParams`. `check-config` prints it under
      the source's link.
    - The security page says where query values land and which `Referrer-Policy` the host page
      sends ([security](https://pivotkit.eize.dev/security/#link-params)).
- Named views per source. `sources.<id>.views` maps a name to a view file or a view.
  `sources.<id>.viewsDir` is a folder of view files, such as the ones the browser downloads.
  `list_sources` and `describe_source` list them. `render_view`, `create_link` and
  `draft_schedule` take a name as `view`. The files are read on every request. The start and
  `check-config` check them, and `check-config` lists the fields each view needs
  ([named views](https://pivotkit.eize.dev/reference/sources/#views), [#616](https://github.com/eizedev/pivotkit/issues/616)).
- A caller never learns of a view that uses a field hidden from it. A view that holds values of a
  field the caller sees at `summary` gets no link and no draft.
- `output.template` is the print template of every html report whose source sets none. Data sent in
  the request (`inline:`) and, over MCP, `file:` paths take it too. The server reads it on every
  html render and checks it at start and in `check-config`, as it does `sources.<id>.template`
  ([print template](https://pivotkit.eize.dev/reference/print-template/), [#614](https://github.com/eizedev/pivotkit/issues/614)).
- Branding for intranet deployments, all optional
  ([your own name and links](https://pivotkit.eize.dev/reference/branding/), [#608](https://github.com/eizedev/pivotkit/issues/608), [#612](https://github.com/eizedev/pivotkit/issues/612)):
    - `branding.name` puts the operator's name on the download pages, the OpenAPI title and the
      `resource_name` ("<name> REST"), and the realm of a static token's 401.
    - `branding.docsUrl` is the base of every documentation link: a problem's `type`, the OAuth
      metadata, the OpenAPI document, `check-config` and the start error.
      With `null` there is none, and a problem's `type` is `about:blank`.
    - `branding.icon`, a PNG of at most 64 KiB, is served at `/icon.png` without sign-in. The
      download pages show it as their favicon.
    - `http.page.url` sends `/` to the operator's page, also on a REST-only server.
    - `check-config` reports them in a section `Branding`.
    - `source-from-openapi --config <file>` links its notes under the file's `branding.docsUrl`.

### Changed

- Depends on `pivotkit-core` `^0.9.0`, `pivotkit-report` `^0.5.0`, `pivotkit-cli` `^0.5.0` and
  `pivotkit-xlsx` `^0.6.0`.
- `check-config` no longer prints the notes of 0.3.0 under "New in this version": connections per
  address, open sources hidden by default, the drafts' share of the output directory and the inline
  csv and json results. This release has no note of its own there.
- **Breaking:** `http.publicUrl` and `--public-url` take an origin. A path, user name, password,
  query or fragment stops the start with an error that names the remedy. Download links, the
  OpenAPI document, the REST resource, the 404 text, `check-config` and the hints of `token new`
  all use the origin, and none of them shows a user name or password
  ([upgrading](https://github.com/eizedev/pivotkit/blob/152bc7809fd41021a0650996f685e657cf1fbb89/docs/getting-started/upgrading.md?plain=1#L160), [#629](https://github.com/eizedev/pivotkit/issues/629)).
- **Breaking:** `auth.resource` and `rest.resource` with a user name, password, query or fragment
  stop the start. They appear in metadata and messages ([#629](https://github.com/eizedev/pivotkit/issues/629)).
- **Breaking:** needs Node 24 or later. Node 22 is no longer supported
  ([upgrading](https://github.com/eizedev/pivotkit/blob/152bc7809fd41021a0650996f685e657cf1fbb89/docs/getting-started/upgrading.md?plain=1#L176), [#519](https://github.com/eizedev/pivotkit/issues/519)).
- The container image runs on a distroless Node 24 base ([#519](https://github.com/eizedev/pivotkit/issues/519)).
- An HTTP source reads a JSON answer while it arrives. Each row becomes a table row at once, so the
  server never holds the whole body and its parsed objects together. The peak memory of a first
  call fell from about 390 to 300 MB for a 20 MiB answer, and from about 910 to 590 MB for
  500,000 rows, measured on one laptop. A body that repeats a key on the way to the rows after
  them is refused (`SOURCE_UNAVAILABLE`). CSV answers are read as before
  ([Memory while a source loads](https://pivotkit.eize.dev/reference/sources/#http-memory), [#620](https://github.com/eizedev/pivotkit/issues/620)).
- Two texts callers read name the server instead of pivotkit. `SOURCE_UNAVAILABLE` says "the
  source's backend refused this server's access", and `UNSUPPORTED_FORMAT` says "the server reads
  csv, tsv, txt, json and xlsx files". The codes stay
  ([upgrading](https://github.com/eizedev/pivotkit/blob/152bc7809fd41021a0650996f685e657cf1fbb89/docs/getting-started/upgrading.md?plain=1#L138)).
- A download sign-in with another issuer than `auth.issuer` points to the docs instead of an issue.
- **Breaking:** `pivotkit-server` exports only its public names. The names pivotkit-mcp shares with it
  move to `pivotkit-server/internal`, which is no public interface. `pivotkit-server/policy` exports
  the policy's public part. A host that imported a moved name reads the
  [upgrading page](https://github.com/eizedev/pivotkit/blob/152bc7809fd41021a0650996f685e657cf1fbb89/docs/getting-started/upgrading.md?plain=1#L182) ([#561](https://github.com/eizedev/pivotkit/issues/561)).
- A new page lists every export of the services
  ([JavaScript exports](https://pivotkit.eize.dev/reference/service-exports/)).
- A pivotkit-mcp that imports an entry point this pivotkit-server lacks is refused with both
  versions, as one that imports a missing name is.
- `check-config` and `serve` name the numbers out of their range together, one per line, instead
  of stopping at the first. A single problem reads as before.
- `GET /api/v1/sources/records` and `GET /api/v1/sources/describe` answer 405 `METHOD_NOT_ALLOWED`
  with `Allow: POST`. They answered 404 `SOURCE_NOT_FOUND` for a source of that id. A caller who may
  use a source with such an id still gets it described.
- `check-config` and the start warn when `auth.externalIssuers` or `auth.signedTokens` is set while
  `auth.mode` is not `"token"`. The server then checks none of those tokens.

### Fixed

- `docker/pivotkit.example.json` sets `"policy": { "results": true }`. With Compose, step 3 of
  "Server in 5 minutes" downloads the rendered file.
- A missing print template fails only html reports. Other formats, `describe_source` and
  `validate_view` over the source answer as usual ([#614](https://github.com/eizedev/pivotkit/issues/614)).
- An html render whose print template cannot be read answers 502 `SOURCE_UNAVAILABLE` with a fixed
  text and `retryable: false`. It was 404 `FILE_NOT_AVAILABLE`, which read like a missing source and
  named the template's file. A warning line names the file and the reader's code for the operator
  ([upgrading](https://github.com/eizedev/pivotkit/blob/152bc7809fd41021a0650996f685e657cf1fbb89/docs/getting-started/upgrading.md?plain=1#L138), [#653](https://github.com/eizedev/pivotkit/issues/653)).
- A 503 `BUSY` answer logs at `warn`, not `error`: the server is full, not broken. Every other 5xx
  stays at `error` ([#638](https://github.com/eizedev/pivotkit/issues/638)).
- `create_link` over a source with a link and params but no `linkParams` warns with
  `paramsNotCarried`: the link carries none of the params given, so the page opens without them
  ([#641](https://github.com/eizedev/pivotkit/issues/641)).
- `check-config` points to the security notes under a source's link params. It warns about a listed
  name the page address already holds, and about a text parameter without `pattern`, `enum` or
  `format`. A linked source with params but no list gets a hint ([#642](https://github.com/eizedev/pivotkit/issues/642)).
- `check-config` no longer says that the audit names a person only with `auth.mode oauth` when an
  external issuer is set. It checks the audit key there too, as the start does ([#639](https://github.com/eizedev/pivotkit/issues/639)).
- A stop no longer waits the whole `http.graceMs` after a request whose body was lost while its
  sign-in was still checked: a chunked body the parser refused, or a client that left ([#655](https://github.com/eizedev/pivotkit/issues/655)).
- An answer whose stream fails while the client's socket is full ends the connection at once. It
  stayed open until the client read again or left ([#637](https://github.com/eizedev/pivotkit/issues/637)).
- A named view that uses a column the file gives no header ("Column 2") is not listed, and its name
  answers as one that does not exist. Such a column is hidden from every caller ([#645](https://github.com/eizedev/pivotkit/issues/645)).
- A file in a source's `viewsDir` whose name is no view name, such as `My view (1).json`, is
  skipped with a warning. It stopped the start ([#646](https://github.com/eizedev/pivotkit/issues/646)).
- A view file whose name holds ":" is named whole in a problem ([#646](https://github.com/eizedev/pivotkit/issues/646)).
- A view name that does not exist suggests the nearest view the caller may know of. A nearer view
  that uses a hidden field took its place, so a missing hint told that such a view exists.
- `list_sources` and `GET /sources` give at most 10,000 characters of view descriptions per source.
  Later views keep their name and title ([#646](https://github.com/eizedev/pivotkit/issues/646)).
- A streamed JSON answer of an HTTP source stops at the first row over `limits.rows`. The error
  says "more rows than the limit of 40 (limits.rows)" instead of counting the whole answer
  first ([#648](https://github.com/eizedev/pivotkit/issues/648)).
- An HTTP source's JSON answer leaves out the columns the caller's policy hides while its rows
  arrive, not after the whole answer is in. With one of seven columns hidden, the main thread's peak
  heap fell by about 9 % for a 20 MB answer (`bench/server`, [#649](https://github.com/eizedev/pivotkit/issues/649)).
- `create_link` and `draft_schedule` refuse a named view that holds values of a field the caller
  sees at `summary` in a sort by one column's values (`sort[].column`) or in a relative date
  filter's own anchor date. Such a view went into the link or draft with those values.
- The rows route's 413 `LIMIT_EXCEEDED` says to filter with a parameter only for a source that takes
  one the caller sends.
- The rows route's 403 `NOT_ALLOWED` names the caller's profile in its `detail`, or says that the
  caller has none. It named the profile with the placeholder `<name>`, which reached a caller as
  "policy.profiles..records" ([#693](https://github.com/eizedev/pivotkit/issues/693)).
- With pivotkit-mcp installed, a path nobody serves answers the server's 404 `NOT_FOUND` problem,
  which names the REST and OpenAPI addresses when REST is on. pivotkit-mcp's handler answered such a
  path with a plain "not found"
  ([#630](https://github.com/eizedev/pivotkit/issues/630)).

## [0.3.2] - 2026-11-19

### Changed

- A 404 and `check-config` name the full address of the REST service and of its OpenAPI document.
  The document sits at the server's root, `/openapi.json`, not under `/api/v1`. With
  `http.publicUrl` set they print the whole address, for example
  `https://reports.example.com/openapi.json`. Without it they say that the document sits at the
  root. A 404 no longer points to the document when `rest.openapi` is `"off"`
  ([The OpenAPI document](https://pivotkit.eize.dev/reference/rest/#openapi), [#609](https://github.com/eizedev/pivotkit/issues/609)).

## [0.3.1] - 2026-11-18

### Added

- `check-config` warns about a token exchange without `scope`. Some providers, Authentik among
  them, then issue a token without scopes
  ([check-config and check-source](https://pivotkit.eize.dev/reference/sources/#check-source), [#603](https://github.com/eizedev/pivotkit/issues/603)).
- The docs describe Authentik's token exchange for an HTTP source
  ([what the provider must allow](https://pivotkit.eize.dev/reference/sources/#http-auth-provider)).
  The REST sign-in says that a caller with another application's token needs that client ID in
  `rest.audience`, and that `auth.resource` is needed with OAuth also for REST alone
  ([REST sign-in](https://pivotkit.eize.dev/reference/rest/#auth)).
- The Kubernetes page and its example manifest show `NODE_EXTRA_CA_CERTS` for an internal
  certificate authority, from a ConfigMap
  ([Kubernetes](https://pivotkit.eize.dev/getting-started/kubernetes/#internal-ca), [#603](https://github.com/eizedev/pivotkit/issues/603)).

## [0.3.0] - 2026-11-18

### Added

- `rest.signIn.clientId` publishes the provider's public client for `pivotkit login` in the REST
  metadata (`pivotkit_client_id`), so people need only the server's address. It works with OAuth
  only, and `check-config` shows it. Publish a public client without a secret
  ([sign in from the command line](https://pivotkit.eize.dev/reference/rest/#sign-in-cli), [#486](https://github.com/eizedev/pivotkit/issues/486)).
- `auth.externalIssuers` lets REST and MCP accept short-lived tokens another system issues for its
  signed-in person, such as PowerShell Universal. The server checks them with that system's Ed25519
  public key, issuer name and type. Each issuer's `scopes` (required) and `profiles` cap what its
  tokens get. A private key or an unusable key stops the start, and `check-config` lists each issuer
  ([tokens from another system](https://pivotkit.eize.dev/reference/rest/#external-issuers), [#487](https://github.com/eizedev/pivotkit/issues/487)).
- The REST reference describes how people sign in from the command line, with curl or with
  PowerShell at the server's sign-in provider. `resourceMetadataUrlOf` now comes from
  `pivotkit-cli/rest` and is the same function
  ([sign in from the command line](https://pivotkit.eize.dev/reference/rest/#sign-in-cli), [#486](https://github.com/eizedev/pivotkit/issues/486)).
- `render_view` (`POST /views/render`) takes `locale`, `numbers` and `flatHeader`. Every answer
  that works carries `requestId` in its body, the id of its log line ([#478](https://github.com/eizedev/pivotkit/issues/478), [#481](https://github.com/eizedev/pivotkit/issues/481)).
- `token issue` issues a signed token that expires (default one hour, at most
  `auth.signedTokens.maxDays`). REST and MCP accept it without a restart. The log names it by its ID
  ([signed tokens](https://pivotkit.eize.dev/reference/rest/#signed-tokens), [#485](https://github.com/eizedev/pivotkit/issues/485)).
- Several signing keys verify at once: `key new --for signing` rotates, `key remove --for signing`
  takes an old key away.
- `token revoke <id or name>` refuses a signed token from the next request on.
- `token list` shows every token with its ID, name, profile, expiry and status, never a value.
  `token remove <id or name>` takes a static token out of `auth.tokens` with a backup ([#488](https://github.com/eizedev/pivotkit/issues/488)).
- `auth.tokens[].expires` ends a static token at a date. `token new --expires` writes it, and
  `check-config` warns a week ahead.
- `output.draftMaxAgeDays` deletes schedule drafts that still wait for approval after that many
  days, at start and every hour. It is off by default and works with `output.maxAgeDays: 0`. Like
  `output.maxAgeDays`, it is refused where the output directory holds the operator's own files.
  `check-config` counts the drafts the next start deletes
  ([#513](https://github.com/eizedev/pivotkit/issues/513)).

### Changed

- Depends on `pivotkit-core` `^0.8.0`, `pivotkit-report` `^0.4.0`, `pivotkit-cli` `^0.4.0` and
  `pivotkit-xlsx` `^0.5.0`.
- Breaking for scripts that parse inline csv or json: its numbers are rounded to the decimals the
  view shows (`numbers: "full"` keeps the old form; saved files and the file route keep full
  precision), and inline json is on one line. The message says when rounding writes a value as 0
  that is not 0. Saved report files and schedule drafts are named in lower case without spaces
  (`sales-by-region.pivotkit-out.xlsx`); the file route still names its download by the title
  ([#478](https://github.com/eizedev/pivotkit/issues/478), [#481](https://github.com/eizedev/pivotkit/issues/481), [upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L705)).
- Behaviour change: a source is open for plain links only where nothing new can become visible,
  for every caller alike. A source hidden by default whose named fields are all `show` or `hide`
  is open now: its reports get plain download links, an `output.baseUrl` address and plain store
  links. A source with every field shown stays open. "Show everything except" (`"default": "show"`
  with a field at `hide`), `values`, `summary`, the automatic values rule and a field shown to some
  callers only stay closed. `check-config` says why each is closed, and how a deny list gets
  plain links
  ([#510](https://github.com/eizedev/pivotkit/issues/510),
  [upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L599)).
- Behaviour change: one address may hold at most 32 connections by default. With
  `http.trustProxy` there is no bound by default, since every client has the proxy's address.
  `http.maxConnectionsPerAddress` overrides both, and `0` switches the bound off. `check-config`
  prints the bound under `HTTP:`. `CONNECTION_LIMITS.perAddress` is 32, and `serveFetch` without
  `limits.perAddress` takes 32, or none with `trustProxy`
  ([#511](https://github.com/eizedev/pivotkit/issues/511),
  [upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L637)).
- Behaviour change: schedule drafts that wait for approval may take at most half of
  `output.maxMb`, as they take at most half of `output.maxFiles`. A draft over it answers 409
  `NO_OUTPUT`. Renders keep working. A single draft larger than the whole byte cap gets its own
  answer, which says the operator must raise `output.maxMb`. `check-config` prints both caps and
  warns of a directory whose waiting drafts are already over the byte cap
  ([#513](https://github.com/eizedev/pivotkit/issues/513),
  [upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L619)).
- Behaviour change: REST answers `params` on a server where no source takes parameters with
  `INVALID_INPUT` "this server has no source that takes params; leave params out (GET /sources
  lists the sources)", instead of `input has no key "params"`. JSON and multipart bodies alike
  ([#516](https://github.com/eizedev/pivotkit/issues/516)).
- `check-config` closes with this release's changes that apply to the configuration, one per line,
  each with the link to its section on the upgrading page. The notes of 0.2.0 are gone.
- Each duplicated helper exists once: one shell quote for printed commands, pivotkit-core's internal
  limit helper for limits, the body cap's size from `REST_BODY_BYTES`, and `bytesText` in
  `src/text.js`. The messages stay the same, except that check-config and the sweep log write "1
  day" in the singular. pivotkit-report and pivotkit-xlsx keep their own limit wording ("the view
  has N characters; at most M", "the part ... is N bytes"). Those texts say different things, so
  they are not merged on purpose ([#509](https://github.com/eizedev/pivotkit/issues/509)).
- The load runner tells this repository's tests what it does through a hook the package does not
  export. The tests wait for that instead of a fixed time. Nothing changes for callers
  ([#527](https://github.com/eizedev/pivotkit/issues/527)).

### Fixed

- On a server without sign-in, the file route's 403 `NOT_ALLOWED` names `results: true` in the
  server's or the source's policy. It no longer speaks of a token the caller never sent
  ([#512](https://github.com/eizedev/pivotkit/issues/512)).
- A store address's `{name}` cut at 80 characters no longer ends in `-`.
- Behaviour change: on a busy host, a parameter pattern's time limit no longer refuses fast, valid
  values and patterns.
    - Every match runs under 75 ms instead of 25 ms, in a request as at start, so the start never
      takes a pattern that requests cannot match.
    - A request tries a match that ran out of time once more. The start's check tries a value up
      to three times and counts it as fast if any try ends in time. One pattern's check takes 1
      second at most, else the pattern counts as slow. Its example, default and enum values share
      another second.
    - A value that runs out of time twice answers 503 `BUSY` with `retryable: true` and
      `Retry-After: 2`, also for a value from a claim, instead of `INVALID_INPUT`.
    - The pattern checks of one request take 150 ms at most in all. Past that the request answers
      `BUSY` ([#528](https://github.com/eizedev/pivotkit/issues/528)).
- The drafts' caps count only drafts that still wait for approval. A draft the host approved or
  rejected (another `status`) no longer takes a waiting draft's place in the count of half of
  `output.maxFiles` ([#513](https://github.com/eizedev/pivotkit/issues/513)).
- On Windows, the start's hint `pivotkit-server token show admin --state-dir <dir>` quotes the
  directory for PowerShell and says "(PowerShell)". It used POSIX quotes, which broke a path with a
  drive letter.
- A host's script that waits on the compute pool and has nothing else to keep its process alive
  no longer ends early when a worker dies while it starts. A run keeps its worker ref'd until it
  ends. On Node 22 the process ended with an unsettled await.
- The compute workers start in a host run with `node --input-type=module -e` or from standard
  input, also with `--input-type` in `NODE_OPTIONS`. They leave out the host's `--input-type`,
  which made every worker fail at once, so each report answered `INTERNAL`. The host's other flags
  reach the workers, such as `--require` and `--conditions`. Only the V8 and process-wide flags
  that Node refuses in a worker stay out, such as `--max-old-space-size`
  ([#542](https://github.com/eizedev/pivotkit/issues/542)).

### Security

- The HTML report leaves out the row count where the policy withholds it (`rows: false`). To show
  the count again, the policy sets `rows: true` ([#547](https://github.com/eizedev/pivotkit/issues/547),
  [upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L773)).

## [0.2.0] - 2026-11-16

### Upgrading from 0.1.1

- The container image starts without a configuration. It makes its token `admin` at the first start
  in `/var/lib/pivotkit`: mount a volume there (`-v pivotkit:/var/lib/pivotkit`)
  ([upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L872)).
- With `--read-only` and no volume at `/var/lib/pivotkit`, the start is refused, since the token
  cannot be made. With `$PIVOTKIT_TOKEN` or tokens of your own it starts, and warns at every start
  that the download key cannot be made.
- A start off loopback without `auth.mode` was refused. With a state directory it now starts with
  the token `admin`.
- A written `auth.mode` `"token"` that resolves no token is still refused. The message says how to
  fix it.
- `docker/compose.example.yml` and `docker/pivotkit.example.json` are the minimal setup. The tokens
  as secret files moved to `compose.secrets.example.yml` and `pivotkit.secrets.example.json`.
- The image declares no `VOLUME` any more. A `--read-only` run without `-v ...:/out` can no longer
  write reports to `/out`: the start warns of the read-only file system, and reports fail with
  `NO_OUTPUT`. Mount a named volume there.
- Reports of earlier runs stay in the old anonymous volume of `/out` (`docker volume ls`).
- Copy the reports you want to keep out of `output.dir` before you update: reports older than
  `output.maxAgeDays` (30 by default) are deleted at the first start; this release's `check-config`
  counts them. Schedule drafts (`*.pivotkit-out.report.json`) that still wait for approval stay
  ([upgrading, from 0.6.1 / 0.1.1](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L803)).
- Breaking: with download links on, an `http://` `http.publicUrl` on a host other than loopback
  keeps the server from starting; use `https://`, or set `output.downloads.allowInsecureUrl: true`
  for a network you trust ([upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1098)).
- Behaviour change: a column a file gives no header (a blank header cell, a row longer than the
  header) is `hide` whatever the policy's default; a rule that names it still holds
  ([upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1117)).
- Behaviour change: where a caller sees a field below `show`, a row wider than the named header (a
  uniform file that ends every line with a separator aside) is left out whole, with a `ROWS_DROPPED` note that counts such rows;
  `check-config` counts them ([#479](https://github.com/eizedev/pivotkit/issues/479),
  [upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1126)).
- Behaviour change: where a caller sees a field below `show`, a CSV, TSV or TXT file with a quoted
  value that spans lines is refused with `INVALID_FILE`. An unclosed quote pulled the rows after it,
  hidden values too, into one shown cell. A line break inside a quoted value is refused too, since
  it cannot be told from an unclosed quote. `check-config` warns of such a file.
- Breaking: a trivial static token (`auth.tokens`, `$PIVOTKIT_TOKEN`) keeps the server from
  starting: one with fewer than 8 different characters, or one that repeats one piece
  (`abcabc...`), "is too easy to guess". The rule stops trivial tokens; it does not measure
  strength. `check-config` names it, `token new --if-missing` does not keep such a file, and a token
  file rotated to one after the start is refused like a short one. Make a new token with
  `pivotkit-server token new`. Random tokens pass, hex tokens of 32 characters too.
- Behaviour change: the request limits (`rest.*`, `mcp.*` `rateLimit` and `concurrency`) count per
  person, no longer per OAuth client; one client's people together get eight times the rate and run
  at most eight times `concurrency` at once; `auth.subjectClaim` must name a claim users cannot change
  ([upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1199)).

- The log ([upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1227)): on a terminal it
  is text unless `log.format` is `json` (stderr that is no terminal, and the container image, stay
  JSON). JSON lines gain fields. The client's address is logged by default as `address` (with
  `http.trustProxy` the forwarded client, as before, or `invalid` for one that is no IP address),
  with `peerAddress` beside it where the connection's own address differs; `log.address: "off"`
  keeps both out. More refusals get a line, and an error at the start of `serve` is a JSON line
  where stderr is no terminal.

- Behaviour change: `output.maxAgeDays` is 30 by default, so reports older than 30 days are deleted
  from `output.dir` at start and every hour. A schedule draft waits for approval while its `status`
  is `"draft"` and is never deleted by age. A draft the host gave another status (approved,
  rejected) goes by age like a report. `output.maxAgeDays: 0` keeps them with no age limit, as before. The default does not apply where `output.dir` holds the
  configuration or a source, template or token file ([upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1064)).

Every field keeps its level and the automatic rule is off; the [upgrade page](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L803) has the details.

- html reports print "Data as of" in their details; xlsx files carry the document property
  `DataAsOf`.

- A client reads the optional `field` of a finding, the code `itemUnknown`, `withheld`, `hint`,
  `complete` and `auto` in `describe_source`, and treats a `level` it does not know as `summary`.
- A filter item that is none of a `show` field's values gets `itemUnknown` where its list is
  complete; `itemCase` comes for a `show` field also in a view that uses other fields.
- A withheld render's `message` reads "results over fields that are not fully shown (...) stay in
  the file".
- `check-config` prints more lines (each field's level and why, each profile's levels) in a new
  layout: a script that reads its text uses the exit code or the first line instead
  ([upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L945)).
- Behaviour change: a source's print template (`sources.<id>.template`) is read and checked at
  start; one the parser refuses (an unknown placeholder), over 1 MiB or not a regular file keeps
  the server from starting, where before every html report of that source failed with
  `INVALID_TEMPLATE` (a parse error) or `LIMIT_EXCEEDED`. `check-config` lists the template per
  source and reports that message as a PROBLEM line; a template file that is not there is NOT
  FOUND, and the start only warns, as for a missing source file ([upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L965)).
- Log lines written inside a request (`call`, `request`, `download`, `refused`, `error`) carry
  `requestId`; every REST problem document carries it too. A body over the cap gets a `refused` line.
- `check-config` warns of a static token's file that other users of the machine can read.
- Library hosts with code sources (`load`): `load(params, { caller, signal })` also without declared
  params (`{}`), aborted after 30 s (`timeMs`); data kept per caller unless `cacheShared: true`; last
  good data up to an hour old after a transient failure, with `stale` (`maxStale: 0` turns it off);
  an error thrown by `load` answers `SOURCE_UNAVAILABLE` (502) instead of `INTERNAL` (500); the data
  has a file's limits; the report over it is computed in a worker under `compute.timeMs`,
  `compute.memoryMb` and `compute.queueMs` ([code sources](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1321)).
- `checkConfig(options)` checks the options as `createContext` does first and throws the same
  `ConfigError`; its second argument is optional.
- MCP clients may send a small table of their own (`inline:`, below); `"mcp": { "data": false }`
  switches it off. `check-config` prints a "Data in the request" line.
- A code source's `signal` is also aborted when every request waiting for its load went away (a REST
  client that closed its connection, an MCP call over HTTP whose connection closed).
- Over HTTP with `output.dir` and without `output.baseUrl`, the server serves reports itself under
  `/downloads/` ([download links](https://pivotkit.eize.dev/reference/delivery/)): route that path to
  it, set `output.downloads.key`, or set `output.downloads.enabled: false` to keep the old behaviour.
  Reports that get a link are stored with 22 random characters before their name (`output.name`;
  `output.filename` is the plain name).
- With `output.baseUrl`, a report over a source with a field that is not `show` carries no `url` any
  more (REST and MCP); the file is still written.
- With OAuth, the issuer's metadata, its keys and the download sign-in's token endpoint are requested
  through the server's guarded requests: an issuer on a loopback or private address needs
  `auth.intranet: true`, the environment's proxy is not used, and a key set over 256 KiB is refused
  ([upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1382)).

### Added

- New exports: `stopOnSignals` (one stop on SIGINT and SIGTERM for a server: exit 0, or 1 when
  closing fails), `hostProblem` (a refused Host as problem+json with its `refused` line),
  `hostRefusedLine` (that line) and `HOST_HINT` (the words that say how to allow a Host).
- A state directory (`--state-dir`, `$PIVOTKIT_STATE_DIR`; the image: `/var/lib/pivotkit`): over
  HTTP the server makes there what is missing, the token `admin` when auth needs a token off loopback
  and none is given, the download links' key, and the audit key for `audit.subject` `"hash"`, so
  links and hashes stay the same after a restart. `auth.tokens[]`, `output.downloads.key` and
  `audit.key` take `"create": true` for a file pivotkit makes where it is missing. A token that cannot
  be made stops the start; a key is a warning. The start logs the command that prints the token,
  never the value; `check-config` says under `Credentials` what is there or will be made, and
  `token show admin` prints it without a configuration
  ([server in 5 minutes](https://pivotkit.eize.dev/getting-started/server-in-5-minutes/),
  [made at the first start](https://pivotkit.eize.dev/reference/rest/#first-start)).
- The container image: a built-in example configuration when `/config` is empty (the example data
  only; a mounted `/data` needs `files.allowDirs`), the state
  directory `/var/lib/pivotkit` (0700, user 10001), and `pivotkit-server` on its `PATH` for
  `docker exec` and `kubectl exec`.
- `pivotkit-server token new`, `token show` and `key new --for downloads|audit`: a token (32 random
  bytes) or key (48) on stdout, or into a file with mode 0600 that is never written through a
  symbolic link and never replaced without `--force` (`--if-missing` keeps it, also with several runs
  at once); `token new --config <file> --add` puts the token into `auth.tokens`, `key new --config
  <file> --add` names the key, each with a backup; `--json` as pivotkit-cli's. The messages and docs
  that named `openssl` or `node -e` name these commands
  ([tokens and keys](https://pivotkit.eize.dev/reference/rest/#credentials)).
- A token or key file in UTF-16 (PowerShell 5.1's `>`) is named as such by the start and
  `check-config`; one that is not a regular file or is longer than 4096 bytes is refused, never
  waited for.
- `output.downloads.allowInsecureUrl`: download links under an `http://` `http.publicUrl` off
  loopback, refused without it; with it the start and `check-config` warn.
- `check-config` warns of `"default": "show"` with hidden fields (a deny list), of
  `output.downloads.expiresMinutes` under 5 ([#468](https://github.com/eizedev/pivotkit/issues/468)),
  of an `output.dir` that holds the configuration or a source, template or token file (as the start
  does), and counts the reports and drafts no longer waiting that the next start's age sweep deletes; one line under
  `Sources` names the sources without a `description`, which a model chooses sources by
  ([#471](https://github.com/eizedev/pivotkit/issues/471)).
- A refusal by the client's share of the request limits logs `limit: clientRate` or `limit: clientShare`.
- Download sign-in callbacks are limited to 20 a minute per address (each writes a marker); over that
  the page asks to wait (429 `RATE_LIMITED`). Behind a proxy, set `http.trustProxy`, or all people
  share the proxy's address.
- An `info` line for each `output.maxAgeDays` sweep that deleted something, with the counts of
  `reports` and `drafts` (drafts no longer waiting).
- A `warning` when a static token's file is missing, empty or shorter than 32 characters while the
  server runs, naming the token and the cause (never its value or path), at most once a minute.
- `limitKeyOf(caller)`: whom a caller's request limits count for (pivotkit-mcp uses it).
- `render_view` (MCP and `POST /views/render`) takes `save: false`: the csv or json result comes back
  inline only, with no file in `output.dir`, no upload and no link; csv when no format is given.
  Where it cannot come back inline (xlsx, html or svg, inline results off, a field that is not `show`, a result over the `inline`
  limits) it answers `INVALID_INPUT`, `NOT_ALLOWED` or `LIMIT_EXCEEDED` instead of saving a file. The
  `call` and `request` lines have `saved: false`; `saveLogFields` gives that field
  ([inline only](https://pivotkit.eize.dev/reference/mcp/#inline-only), [#472](https://github.com/eizedev/pivotkit/issues/472)).
- Operations log ([operations](https://pivotkit.eize.dev/reference/operations/)): `log.level`
  (`debug`, `info`, `warn`, `error`, `off`), `log.format` (`auto`, `text`, `json`) and `log.address`
  (`on`, `off`), each a key, a flag (`--log`, `--log-format`, `--log-address`) and a variable
  (`PIVOTKIT_LOG_LEVEL`, `PIVOTKIT_LOG_FORMAT`, `PIVOTKIT_LOG_ADDRESS`); `"log": "debug"` stays the
  short form. Every line has `level`, `severity` (RFC 5424), `msg`, `service` and `version`; a
  request's lines its `traceId` (from a valid W3C `traceparent`, else new), `upstreamRequestId` (a
  checked incoming `X-Request-Id`) and the client's address; `call`, `request`, `download` and
  `refused` lines `outcome` and `status`, at `info`, `warn` (4xx) or `error` (5xx); `refused` lines a
  `reason` (with `limit` and `size` for a body over the cap), also for the per-caller 429s,
  `/openapi.json` and requests the HTTP parser refuses (with `parserError`), and at `debug` for a GET
  of the MCP endpoint and a path nobody serves; `peerAddress`, the socket's peer where it differs from
  `address`; warnings of HTTP sources, backend sign-ins and uploads `cause`, `backend`,
  `upstreamStatus` and `upstreamMs`; text values without C0, C1 or bidi controls in JSON too; `started`
  the source ids, the log's settings and the static tokens' names; a `stopped` line ends the log.
  The text format is logfmt, one line per event whatever a value holds, coloured only on a terminal
  without `NO_COLOR`. `source` is at most 64 characters on every line.
- Every answer carries `X-Request-Id`, the request's id (exposed to browsers by CORS).
- A configuration error at the start of `serve` is a JSON line when `--log-format json` or
  `PIVOTKIT_LOG_FORMAT=json` is set.
- The container image sets `PIVOTKIT_LOG_FORMAT=json`; `docker/compose.example.yml` bounds the log
  with the `local` driver and shows the `gelf` and `syslog` drivers.
- For hosts: `requestScopeFor`, `withRequestScope`, `requestScope`, `withRequestIdHeader`,
  `traceIdOf`, `upstreamRequestIdOf`, `refusalReason`, `startFields`, `startErrorLine`,
  `startFormatOf`, `flushed`, `logSettingsOf` and the log's constants; `serveFetch` takes
  `trustProxy`; a context's runtime takes `service` and `env`.

- `sourceCache.maxMb` (default 256): the loaded data of code and HTTP sources the process keeps.
  The largest table that can be kept is a quarter of it (64 MiB by default); a larger table loads
  on every call. With several contexts in one process the largest setting applies. `check-config`
  prints both limits
  ([#414](https://github.com/eizedev/pivotkit/issues/414)).
- Backend sign-in for HTTP sources ([#329](https://github.com/eizedev/pivotkit/issues/329)):
  `sources.<id>.http.auth` or `httpSources.backends.<name>.auth` is a header from a secret reference,
  OAuth client credentials (a client secret, or a JWT client assertion such as a Kubernetes service
  account token, read on every token request), or an RFC 8693 token exchange for the signed-in
  person, whose own token goes only to the token endpoint as `subject_token`. Tokens are kept in
  memory: client credentials per setting, exchanged tokens per person, client and scopes, never past
  the person's own token or `maxAgeSeconds`; one request per key at a time; a backend's 401 asks once
  more with a new token. A refused or failed token request answers `SOURCE_UNAVAILABLE` (not retryable, no last good
  data); only the token endpoint's RFC 6749 error code is logged. `check-config` prints how each
  sign-in is made and checks its secrets (never a value); `check-source` prints the token endpoint's
  status, error code, granted scope and `expires_in`. `http.headers` refuses `authorization` and
  `cookie` with a pointer to `http.auth`.
- Parameters bound to a claim (`params.<name>.claim`, HTTP and code sources, `auth.mode: "oauth"`):
  filled from the verified token, checked like a caller's value (a text needs a `pattern` or an
  `enum`), an email only when verified; never offered, never set by a caller, never said back. Only the claims
  a parameter names are read from a token (`Caller.claims`). A source with a token exchange or a
  claim is listed only for a caller with a subject and is not schedulable (`NOT_SCHEDULABLE`).
- Operator controls ([#331](https://github.com/eizedev/pivotkit/issues/331)):
  `auth.groupProfiles` maps an OAuth token's groups (`auth.groupsClaim`, a list; a text with
  `auth.groupsSeparator`) to policy profiles, the first match winning after a client's profile; a
  cut, missing or overage group list gets `auth.defaultProfile` or 403 `NOT_ALLOWED`, never a wider
  profile. `auth.defaultProfile` is the profile of every signed-in caller nothing else names.
  `auth.offerSourceScopes: true` (off by default) lists the sources' scopes in the OAuth metadata;
  the 401 challenge names the required scopes only. An empty `list_sources` says what to do instead
  of naming describe_source, and the `refused` line of a 403 for groups names the client.
  `audit.subject` (`hash` with `audit.key` of at least 16 characters, or `plain`) puts the person on `call`, `request` and
  `download` log lines. An empty `list_sources` for a sign-in without the sources' scopes has a
  `hint` naming the scopes the server offers. `check-config` prints how a person gets a profile, the
  scopes offered, sources no scope reaches, a later `groupProfiles` entry wider than an earlier one, groupProfiles without a default profile, and the
  audit setting. `groupsOf`, `groupRefusal` and `GROUPS_REFUSED` are exported.
- HTTP sources ([#328](https://github.com/eizedev/pivotkit/issues/328)): `sources.<id>.http` asks an
  operator's backend at an address written once in the configuration (`backend` and `path` of
  `httpSources.backends`, or a whole `url`), with `{name}` for a declared parameter in the path and
  `query`; a caller passes only the values, checked against their type, pattern or list and encoded
  as RFC 6570 simple expansion, and never an address. The rows at a JSON Pointer (or a CSV body),
  `asOf` from the body, paging by a `next` pointer, the `Link` header, page numbers or offsets on the
  same host and path, `maxPages` and `maxBytes`; kept per caller and values for `ttl` (default 60 s),
  coalesced, last good data after a transient failure. Requests go through the guarded fetch with
  loopback and private addresses refused unless the backend is marked `intranet`; a backend's body
  never reaches a caller or the log, and its 401, 403 and 404 on a source with parameters give one
  answer (`DATA_NOT_AVAILABLE`). An HTTP source whose policy shows fields by default is refused at
  start. `httpSources.enabled: false` leaves them all out; `check-config` lists each source, the
  intranet backends and warnings ([data sources](https://pivotkit.eize.dev/reference/sources/#http)).
- `pivotkit-server check-source <id> [--param name=value ...]`: one load of an HTTP source as the
  server would make it, with each page's status, the rows, the fields and their types (no cell
  value; literal query values as `...`), what a caller would get when it fails, and the operator's
  hint for a private address (`intranet`) or a certificate (`NODE_EXTRA_CA_CERTS`, and when it is
  set, that its file does not cover the certificate). The id and the options in any order; exit 2
  for an id that names no HTTP source; `OK with customer=acme` on success; the `--param` to re-run
  with for a missing value; on a backend's 401 or 403 the secret behind `http.auth` (its variable or
  file) or where to set one ([#424](https://github.com/eizedev/pivotkit/issues/424)).
- `pivotkit-server --help` names `--version` and lists it before `--help`, as pivotkit-mcp's help
  does. Unknown options and commands read `unknown option "--bogus"; run "pivotkit-server --help"`
  (pivotkit-mcp's alike); `--auth` with another value says `--auth must be none, token or oauth`.
- `pivotkit-server source-from-openapi <file or https URL> --operation <operationId or "GET /path">`: proposes an
  HTTP source block from one GET operation of an OpenAPI 3.0 or 3.1 document in JSON (path and query
  parameters with their types, where the rows are, the fields' descriptions, a skeleton of the
  backend's sign-in). The document is read as untrusted input: local references only, size and
  node budgets, no `pattern` copied, descriptions cleaned and listed for review, and no address
  copied as a value. What the operator must decide says `TODO`, and the server refuses a value under
  `httpSources` or a source's `http` that still does
  ([data sources](https://pivotkit.eize.dev/reference/sources/#openapi)).
- Parameters: a refused value's `INVALID_INPUT` names the parameter's description, example and short
  pattern in one parenthesis ("params.customer is not in the expected form (The customer's short
  name, for example acme; pattern ...)"); a missing one ends with "re-run with
  params.customer=acme"; `GET /sources/{id}` of a source that needs params says to use `POST
  /sources/describe`; render without `results: true` says to ask the operator for such a token; a value must have the parameter's type (a number for a `string` parameter is refused) and
  a text must be well-formed Unicode; `list_sources` adds each parameter's `pattern`, `format`,
  `minLength`, `maxLength`, `minimum` and `maximum`. The descriptions of `list_sources`,
  `describe_source`, `render_view` and the `params` input say that required params go into every
  call.
- `SourceError`'s `reason` (`"refused"`, `"setup"`) picks which of pivotkit's fixed texts a
  `SOURCE_UNAVAILABLE` says ("the source's backend refused pivotkit's access; ask the operator ...",
  "the source is not set up correctly; ask the operator ..."), on REST and MCP alike; `serverTextOf`
  takes the reason as its second argument.

- Data in the request ([#326](https://github.com/eizedev/pivotkit/issues/326)): `source` `inline:`
  with `data` (`columns`, `rows`, `rowCount`, optional `name` and `asOf`) on every operation that
  takes a source. MCP: on by default under a built-in cap of 500 rows, 5,000 cells and 256 KiB that
  `mcp.data` can lower or switch off, never raise. REST: only for callers whose policy says
  `data: true` (`policy.data`, `policy.profiles.<name>.data`), as JSON or a csv, tsv, json or xlsx
  file in a `multipart/form-data` body with an optional `sha256`, in a body of up to
  `rest.data.maxBytes` (default 10 MiB, 2 to 64 MiB) once the token is checked. `rowCount` and
  `sha256` must match (`DATA_MISMATCH`); no exposure policy applies; the data is computed in a worker,
  never cached, and cannot be linked or scheduled; the file route takes it with `data: true` alone.
  Results carry the caller's time as `suppliedAsOf`; `list_sources` adds `data` with the cap; the
  log counts rows and columns. `bodyBytesOf` gives the larger cap, only on the routes that take a
  source; at most two bodies over 2 MiB are read at once, one per caller (else 503 `BUSY`, retryable). A JSON body
  nested deeper than 64 levels is refused before it is parsed, a multipart body with more than two
  parts before its parts are read; a 413 names the cap that applied; a file sent that cannot be read
  says why in words. Exported: `INLINE_ID`, `MCP_DATA_CAP`, `REST_DATA_BYTES`, `inlineLogFields`.
- Download links ([#327](https://github.com/eizedev/pivotkit/issues/327)): over HTTP a report is
  served under `http.publicUrl` + `/downloads/<token>` until the link expires (`output.downloads`,
  60 minutes by default). The token is HMAC-signed with 128 random bits and names no file. Reports
  over sources whose fields are all `show` get a plain link; reports over other sources only a link
  bound to the person's sign-in (OpenID Connect code flow with PKCE against `output.downloads.signIn`,
  the issuer and subject compared with the caller's token's) or, where the operator chooses `bind: "once"`, a one-time
  link (GET shows a page with the file's name, kind, size and expiry and a Download button, one POST
  sends the file; the same browser may repeat it for two minutes, and for any other browser the GET
  already answers 409 `LINK_USED`). REST callers get links to such reports only with
  `results: true`. Results carry `output.filename`, `url`, `expiresAt`, `bound` and `note`;
  `present()` returns the file's MCP `resource_link`. `check-config` prints a `Delivery:` section.
  Each answer of the route has a page with its own title and heading (a sign-in that was cancelled,
  one whose page is out of date and one that failed say so apart, each with the link to open again)
  and a problem document with `requestId`, the id of the request's log line. The pages meet 4.5:1
  contrast in both colour schemes and show a focus ring.
  `createDownloadHandler`, `linksOf` and the route's constants are exported.
- Upload to the operator's store ([#332](https://github.com/eizedev/pivotkit/issues/332)):
  `output.upload` sends a written report to a store the operator names, either through a presign
  service (`presign`: a POST with the operator's credentials, which names the address to upload to,
  its headers, the link and its expiry) or an address template (`url` with `{id}`, `{name}`,
  `{format}`), and the result shows the store's link (`url`, `expiresAt`, `bound`, `note`, and the
  MCP `resource_link`). Reports over closed sources go there only where `bind` is `once` or
  `signIn`; schedule drafts never. Requests go through guardedFetch (private addresses only with
  `intranet`), the upload address must be on `presign.allowOrigins` and the link on `linkOrigins`;
  at most two uploads at once within one `timeMs` (30 s). A failure answers `UPLOAD_FAILED` (502)
  with a fixed text, the request id and `retryable`; the report stays in `output.dir`.
  `check-config` prints an `Upload:` section.

- A request id on every REST request and MCP tool call: on every log line written inside it, inside
  its work (a source's code, an error's details), in every REST problem document and at the end of
  every MCP tool error. A problem of a source or a store that failed adds `retryable` and
  `Retry-After` where known; a details' `requestId` not of pivotkit's form is replaced by the
  request's. The 5xx texts of `SOURCE_UNAVAILABLE` and `UPLOAD_FAILED` are fixed (`serverTextOf`).
- The options table is composed from per-feature fragments (`src/options/`); a key declared twice is
  an error when it is composed. `check-config` runs one section per feature and closes with "New in
  this version" where a change applies to the configuration.
- `readSecret` and the secret reference `{ "env": "NAME" }` or `{ "file": "path" }`: read on every
  use, one trailing newline trimmed, a line break or NUL inside refused, never logged.
- `serveFetch`'s `bodyBytes` may be a function of the request and the precheck's `info`, decided
  after the sign-in (`bodyBytesOf`, `peekSignIn`, `bodyCapOf`): at most `BODY_BYTES` for a caller
  who is not signed in, at most `MAX_BODY_BYTES` (64 MiB) for one who is. `offeredScopes`,
  `callerFields` (the caller's fields a log line may hold: the client only), `secretFileWarning`.
- Code sources are hardened ([#330](https://github.com/eizedev/pivotkit/issues/330)):
  `load(params, { caller, signal })` with a time limit (`sources.<id>.timeMs`, default 30000 ms, at
  most ten minutes) that aborts the signal; parallel calls for the same data share one load; at most
  4 loads per source and 2 per person at once; data kept per caller, values and policy levels while
  `version` is the same or for `ttl` seconds, one copy for all with `cacheShared: true` (`caller`
  null); last good data with `stale` after a transient failure only, for up to `maxStale` seconds
  (default 3600), dropped by any other failure; a file's run limits (`limits.rows`, `columns`,
  `importCells`, `textLength`). `SourceError` (exported, with `SOURCE_ERROR_CODES`) answers
  `NOT_ALLOWED`, `INVALID_INPUT` or `DATA_NOT_AVAILABLE` with its `publicMessage`, or
  `SOURCE_UNAVAILABLE`; anything else a load throws is `SOURCE_UNAVAILABLE` with the fixed text.
  `CODE_DEFAULTS`; `check-config` lists each code source. `ttl`, `maxStale` and `timeMs` are refused
  on file sources. A shared load is aborted only when every caller waiting for it went away; a
  person's kept data is at most 8 loads and a quarter of the cache's bytes; `SourceError` takes
  `retryAfter`; a load still running after twice its `timeMs` is logged. Types: `SourceCaller`,
  `SourceLoad`, `SharedSourceLoad`, `SourceVersion`, `LoadResult`, `SourceParams`; `load`'s caller is
  typed non-null unless `cacheShared: true`.
- The level `values` between `show` and `summary`: a field's distinct values as a complete, sorted
  list (`items`, `complete: true`), never a result over them. A number or date field, more values
  than `policy.valuesMax` (default 50), a value over 80 characters, `counts: false` or `rows: false`
  make it `summary` ([#362](https://github.com/eizedev/pivotkit/issues/362)).
- `policy.autoValues` (default `false`, server and source): text fields that look like categories
  get `values` where no `default` is written, never for a caller bound to a profile or a `file:`
  path; thresholds and an English and German deny list, extended by the operator. The data's
  statistics (counts, never values) are counted when the data is read and kept with it; without
  them a field is `summary`. A change after a reload is logged, the start log counts the fields.
- `check-config` prints each field's level and why, and the fields the automatic rule would list.
- `describe_source`: `withheld` and `hint` say what is kept back; a `show` field has `complete`.
- Findings are decided per field: `itemCase` for `show` and `values` fields, `itemUnknown` (the
  closest listed value) where a field's list is complete; `noRowsKept`, `filterEmpty`, `tableCut`
  and `chartCut` only for views whose fields are all `show`.
- `pivotkit-server/policy`: `withStats`, `levelInfo`, `autoLevel`, `AUTO_VALUES`,
  `AUTO_VALUES_DEFAULT`.
- `dataAsOf` in every result over a source's data (describe, suggest, validate, describe view, render,
  link, schedule draft): when the data is from, in UTC to the second (a file's modification time, a
  code source's `asOf` or when `load()` gave the data), parsed and written again by the server;
  render_view's message says it in words.
- Code sources can declare `params` (`sources.<id>.params`): values a caller passes with the source,
  checked, typed and written again before `load(params, { caller })` sees them, with a frozen copy of
  the caller and the data kept per caller and values. `list_sources` lists them; the tools and routes
  take `params` only when a source declares any. A source without `params` is called as before.
- `sources.<id>.fields.<name>.description`: the operator's words about a field, shown by
  describe_source.
- `auth.subjectClaim` (default `sub`): the claim that names the person behind an OAuth token, the
  identity data is kept for. A token without a usable subject gets nothing kept.

### Changed

- The 401 for a request without a token says `send Authorization: Bearer YOUR_TOKEN` (it said
  `<token>`, which PowerShell's error details leave out)
  ([upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1221)).
- The privacy page says what the server's memory holds of a hidden column of a code or HTTP source:
  nothing it keeps (the loads per person, the workers' data sets), measured by `test/memory.test.js`
  for texts and numbers, with and without a caller's identity, in the kept data and in heap snapshots
  of the main thread and the worker; the data it reads to drop the column is freed, and freed memory
  can hold its values until it is reused ([#456](https://github.com/eizedev/pivotkit/issues/456)).
- The docs: check-config in a container runs with `serve`'s flags; behind a published Docker port
  `address` can be the Docker network's gateway, which `http.trustProxy` cannot fix; Synology Log
  Center as measured (facility `daemon`, severity `err`, `rfc3164` the safe format).
- check-config's "New in this version" also names, where they apply: the client's IP address on the
  log's request lines (`log.address: "off"`), a start error as a JSON line over HTTP
  (`log.format: "text"`), and the `/downloads/` route, answered without a token since the link is
  the credential, wherever download links are on, also before a report gets one
  (`output.downloads.enabled: false`) ([#452](https://github.com/eizedev/pivotkit/issues/452)).
- `check-config` says first whether the server starts and how many problems and warnings it found,
  then every `PROBLEM` with what it does (`-> the server does not start`, or what fails while the
  server runs), then every `WARNING` named by its section, then the sections: one fact per line
  wrapped at 78 columns (a path alone on its line), three markers (PROBLEM, WARNING, plain), the
  limits that matter with their values, ASCII `->`. The Auth section names the MCP and the REST
  audience where they differ. "Would not start" is said only for what `serve` refuses: a missing source file,
  backend secret, download key or upload secret starts the server and is a PROBLEM it starts with.
  How a person gets a profile stands under `Auth:`; over stdio a `Transport:` section says there are
  no links and no signed-in person. It checks the download links' client secret, warns of an issuer
  whose metadata cannot be loaded (3 s, from the commands only, under the issuer's request rules) and of a backend's `auth` no source
  uses, says when there are no sources, names a secret file with its full path, and closes with "New
  in this version" in one line and the upgrading link. `checkConfig()` returns `warnings` and
  `stops` too ([#424](https://github.com/eizedev/pivotkit/issues/424)).
- `output.downloads.signIn.issuer` other than `auth.issuer` is compared after normalising (trailing
  slash, case of the scheme and host, a default port): a spelling difference says to leave the key
  out, another issuer points to the planned sign-in with an issuer of its own
  ([#434](https://github.com/eizedev/pivotkit/issues/434)).
- The requests to the OAuth issuer (metadata, keys, the download sign-in's token endpoint) go through
  guardedFetch, with its rules: no redirects, the address checked where the connection goes,
  link-local and cloud metadata addresses never, loopback and private addresses only with the new
  `auth.intranet`, an IP address as host only where the operator wrote it, the key set capped at
  256 KiB. The download sign-in reads the keys where the access tokens' are read (`auth.jwksUri`, or
  a `jwks_uri` on the issuer's origin). A refused request is a warning that names the setting;
  `check-config` prints the rules and a PROBLEM for an issuer on such an address
  ([#420](https://github.com/eizedev/pivotkit/issues/420)). The exported `discover(issuer)` follows
  the same rules and refuses a loopback or private issuer unless its second argument allows it
  (`{ intranet: true, insecure: false, origins: [] }`). After a failed read of the key set (also a
  non-200 answer or one without a `keys` list), tokens are refused for 5 seconds without asking the
  issuer again, and the warning comes at most once a minute. The download sign-in's token endpoint
  from the metadata must be on the issuer's origin; `output.downloads.signIn.tokenUrl` names another.
  `/readyz` answers 503 with `reason` in fixed words.
- A code source's operation is computed in a worker as a table job, as an HTTP source's: `load` and
  the reading of its rows stay in the host's thread, the encoding and the report are bounded by
  `compute.timeMs` and `compute.memoryMb` ([#414](https://github.com/eizedev/pivotkit/issues/414)).
  Its rows are kept packed (texts dictionary-coded, numbers, dates and true/false values in shared
  typed arrays) and measured exactly; a kept load (tables up to 64 MiB per person by default) goes to a
  worker once, later calls send its key only. Each worker keeps at most a quarter of `compute.memoryMb` of data sets. A source whose
  every field is hidden keeps its row count.
- Privacy ([#422](https://github.com/eizedev/pivotkit/issues/422)):
  - Data that belongs to one person counts as closed for download links and `output.baseUrl`: data
    sent in the request (`inline:`), a source with a parameter bound to a claim or a token exchange,
    and a code source with the new `sources.<id>.perPerson: true`. Their reports get a sign-in link
    for a caller with a subject, or no link. `isClosedForDelivery(options, ref)` (`src/registry.js`)
    is the one rule.
  - With `auth.groupProfiles` and no `auth.defaultProfile`, a person in none of the groups whom no
    client or scope profile names is refused with 403 ("your sign-in gives you no access to this
    server's data; ask the operator", `NOT_IN_GROUP`) instead of getting the sources' own policy.
  - A sign-in link's subject digest holds the link's nonce: two links of one person cannot be tied
    together.
  - Cache keys hold a caller's values, groups and claims only as a keyed digest; an HTTP source's
    answer is kept without the columns the caller's policy hides. A CSV answer is read once in a
    worker into a packed table without them, as a code source's rows are, and that table is kept
    ([#433](https://github.com/eizedev/pivotkit/issues/433)): reading it counts against
    `compute.timeMs` and `compute.memoryMb`, not the source's `timeMs`. A CSV answer whose every
    column is hidden reports its real row count (it said 0). If the reading fails (`BUSY`,
    `TIMEOUT`, a limit), the answer is dropped and the next call asks the backend again. For a
    caller without an identity nothing is kept, and the answer goes to the operation's worker as
    before.
  - Packed tables (code sources and CSV answers) keep a text column's dictionary as one UTF-8
    buffer in shared memory, its codes and whole-number columns in one, two or four bytes: a
    million rows of eight small whole numbers take 8 MB instead of 64 MB, and sending a table to
    a worker copies no text. A table over a quarter of `sourceCache.maxMb`, which is loaded on every
    call, gets one warning an hour per source in the log.
  - With `audit.subject` on, a sign-in link's `download` line names the person who signed in.
  - The markers of used one-time links are swept every ten minutes, not only on the next one-time
    download.
  - A REST and MCP log line names a source by a configured id, `inline:` or `file:`, else
    `unknown`, never the caller's text.
  - `check-config` warns under `Retention:` when `output.maxAgeDays` is 0 while closed sources or
    data sent in requests are on, lists the per-person sources under `Delivery:`, and says of a code
    source open by its fields that `perPerson: true` is for data that differs per caller.
  - The limiter drops an address within two minutes of its last refused token and a caller once its
    bucket is full again, on a timer, instead of keeping them until the 10,000-key cap.
- `ConfigError` is defined in `src/options/shared.js`; `pivotkit-server` exports it as before.
- A pattern of a source's parameter that runs out of time on a test value is tried once more before
  it is refused at start, so a busy host does not refuse a fast pattern.
- The message of a withheld render names the fields that are not fully shown.
- `REST_BASE`, `SOURCE_ID`, `TOKEN_SYNTAX`, `TOKEN_SYNTAX_TEXT`, `REST_ERRORS`, `PROBLEM_CODES` and
  `isLoopback` come from `pivotkit-cli/rest`, which the command line's remote mode checks against
  ([#306](https://github.com/eizedev/pivotkit/issues/306)); the exports keep their names.
  pivotkit-server needs pivotkit-cli 0.3.0, which has `pivotkit-cli/rest`.
- The sources sit behind one dispatch by kind (`src/sources/`); file sources read as before. The
  output directory's code moved to `src/output.js`.
- Depends on `pivotkit-core` `^0.7.0`, `pivotkit-report` `^0.3.0`, `pivotkit-cli` `^0.3.0` and
  `pivotkit-xlsx` `^0.4.0`.

### Fixed

- `token new --if-missing` refused a token file with spaces around the token, which the server
  takes. A kept file is now read as the server reads it: a token without the whitespace around it, a
  key without one line ending.
- `serve` exited 0 on SIGTERM or SIGINT even when closing the server failed. It now logs the error
  and exits 1.
- A request with a Host the server does not answer to got 403 "Invalid Host: <name>" without a way
  out. The answer and its `refused` line now add "add the name with http.allowHosts or --allow-host,
  or set http.publicUrl"; the line carries it as `hint`. On a server with MCP, the routes other than
  `/mcp` answer this with problem+json instead of JSON-RPC.
- `serve` (and pivotkit-mcp over HTTP) on loopback with `$PIVOTKIT_TOKEN` (`$PIVOTKIT_MCP_TOKEN`) set
  and no `auth.mode` started with auth none and said nothing. The start and `check-config` now warn:
  "PIVOTKIT_TOKEN is set but auth is none; use --auth token (or auth.mode token)". The mode is not
  switched.
- `healthcheck` asked `$PIVOTKIT_PORT` before the configuration's `http.port`. The image sets the
  variable, so it probed 3333 while the server listened on the configured port. It now takes the
  port in the order `serve` does: `--port`, `http.port`, `$PIVOTKIT_PORT`, 3333
  ([#439](https://github.com/eizedev/pivotkit/issues/439)). It also takes `--port` and `--help`;
  an unknown option, or a url together with `--port`, is a usage error (exit 1).
- `serve` and `mcp` started with a pivotkit-mcp of another release whose imports all resolved, and
  served MCP with its old code. A pivotkit-mcp whose declared `pivotkit-server` range does not hold
  this version is now refused with both versions and the update guide
  ([#382](https://github.com/eizedev/pivotkit/issues/382)). A range in a form the check cannot read
  (a path, a tag, a URL) is not refused.
- An unclosed quote in a shown cell of a CSV file pulled the rows after it, values of hidden columns
  too, into that cell, so `describe_source` and reports showed them. Such a file is now refused
  where a field is below `show`.
- A row with more cells than the header put a hidden column's value into a shown `Column N` under
  `"default": "show"`; such columns are now hidden. The cells after the stray separator also moved a
  hidden value into the next named column; such rows are now left out where a field is below `show`
  ([#479](https://github.com/eizedev/pivotkit/issues/479)).
- The download key (`output.downloads.key`) was read on every request to `/downloads/`, forged links
  included; a read is now shared for a second.
- A download sign-in's `state` was used once only because the browser drops its cookie; a callback
  replayed with the cookie from before it is now refused (a marker in `.pivotkit-downloads/`).
- A body over `rest.data.maxBytes` from a caller that may send data reset the connection after about
  8 MB instead of answering 413 to clients that read only after sending (.NET, PowerShell)
  ([#473](https://github.com/eizedev/pivotkit/issues/473)).
- REST logs a token in the address (`?access_token=`) as `token_in_address`, as MCP does, not as
  `no_token`.

- Every error answer (4xx and 5xx) has one log line under its `X-Request-Id`, a 404 or 405 only at
  `log.level` `debug`: its own line, or a `refused` line whose reason is the answer's problem code or
  its status's (`method_not_allowed` and `not_found` at `debug`, other 4xx at `warn`, a 5xx at
  `error`), plus an `internal` line at `error` when a request fails unexpectedly after it logged a
  line below 500. A link under `/downloads` that nobody has is `not_found` at `info`. A refused
  download has one line, not two ([#456](https://github.com/eizedev/pivotkit/issues/456)).
- What you will notice in the log: new `warn` `refused` lines for a body that is not JSON or an
  unsupported `mcp-protocol-version`, an `info` line for a download link nobody has, a `warn` line
  when `/readyz` finds the server not ready and an `info` line when it is ready again (no line per
  probe), and an `error` `refused` line for a 5xx that had no line of its own.
- A body found larger than the cap while it streams (no `Content-Length`, as a proxy forwards an
  HTTP/2 body) is answered 413 with its `X-Request-Id` at once; the connection is cut after four
  times the cap, at least 64 KiB, so a download's small cap still lets the client read the answer.
  A streamed body over a download's cap gets its `refused` line.
- A client that stops sending its body after a 413 leaves one `refused` line, not a second one of
  the HTTP parser.
- A handler that throws is answered 500 without detail and logged as one `refused` line at `error`
  with reason `internal`; a place it held for a large body is given back. A request whose method or
  headers cannot be read as a request (such as `TRACE`) is the client's: 400, `bad_request`. A 500
  has an `error` line also where the request logged a line below 500 first. A `CONNECT` is answered
  400 with an `X-Request-Id` and a `bad_request` line, and its connection is closed after the answer.
- check-config prints a source's policy rules in that source's own spelling, never another
  source's.
- An `http://` `auth.issuer` with download sign-in and no `output.downloads.signIn.issuer` is
  reported as `auth.issuer: must be an https:// address`.
- A compute worker's kept data set of a CSV (an HTTP source's answer or a file) no longer keeps the
  whole text it was read from in memory, the columns the policy hides included: its texts were
  slices of that text, which V8 keeps alive whole. The data set's texts are copies of their own, and
  a read ends by replacing the subject V8 keeps of the last regular expression run, which on Node 22
  and 24 kept the whole text too ([#456](https://github.com/eizedev/pivotkit/issues/456)).
- REST: `inline:` from a caller without `data: true` is 403 `NOT_ALLOWED` on every route that takes
  a source, on a server that offers data to no profile in MCP's words ("this server takes no data
  sent in the request ..."), instead of 400 `INVALID_INPUT` "input has no key \"data\""
  ([#453](https://github.com/eizedev/pivotkit/issues/453)).
- Findings of a live review ([#448](https://github.com/eizedev/pivotkit/issues/448)): a presign
  answer that is a JSON array (or any other non-object) is `PRESIGN_ANSWER`, as documented, not
  `UPLOAD_URL_MISSING`; HEAD on a sign-in download link answers 200 with a short page and starts no
  sign-in (no redirect, no cookie), so a link preview does not; `source-from-openapi` notes that a
  backend on a private address needs `intranet: true` and sets `http.asOf` to the answer's one
  timestamp field (`date-time`, or a name such as `generatedAt`); report file names keep
  parentheses (pivotkit-cli).
- `PIVOTKIT_PORT` set to `tcp://<address>:<port>`, as Kubernetes' service links do for a Service
  named pivotkit: `serve`, `check-config` and `healthcheck` say so and name `enableServiceLinks:
  false`, instead of "http.port: must be a whole number of 0 or more" (`healthcheck`: a failed
  request; it still exits 1). An empty `PIVOTKIT_PORT` counts as not set for `healthcheck`, as it
  does for `serve`.
- A client that leaves while a streamed answer waits (an MCP call over a slow source) frees its
  caller's slot at once, also when it left before the answer started: the stream was only given up
  when the socket was written to, so the slot stayed taken until the call ended.
- `output.dir` with a name longer than the file system allows, or a symbolic link loop in its path:
  `check-config` reports it as a directory that cannot be created, with the reason, as the start
  refuses it (it said "will be created at start"); with `output.create: false` both say it cannot
  be examined. Start errors name these reasons in words, keep any other file system code in a
  neutral sentence, and a link changed while the directory is made is refused with its reason
  instead of a raw error.
- `isLoopback` takes only literal loopback addresses: a host name that starts with `127.`
  (`127.example.com`) is no longer loopback, and `[::1]` as a URL writes it is. A listen host
  written short, `127.1` or `127.0.1`, no longer counts as loopback either: on it the server needs
  `auth` (or `--allow-unauthenticated`); write `127.0.0.1`.
- A pivotkit-mcp of another release beside pivotkit-server: `serve` and `mcp` stop with "pivotkit-mcp
  <x> does not fit pivotkit-server <y> (it needs pivotkit-server <range>; ...)" and a link to the
  update guide, instead of "could not start: The requested module ... does not provide an export
  named ...". `pivotkit-server mcp` no longer says "needs the package pivotkit-mcp" when
  pivotkit-mcp is installed but cannot be loaded; it names the error.

## [0.1.1] - 2026-11-14

### Upgrading from 0.1.0

What an operator checks; the [upgrade page](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1398) has the details.

- Reports and drafts are named `<name>.pivotkit-out.<format>`; reports written by 0.1.0 are neither
  counted nor deleted: remove them from the output directory by hand once.
- `output.maxMb` (default 1024) is new: a full directory deletes its oldest reports. Drafts may take
  at most half of `output.maxFiles` (none at 1).
- A missing `output.dir` is made at start instead of failing it; `output.create: false` keeps the
  error.
- The MCP endpoint over HTTP has request limits (`mcp.rateLimit`, `mcp.concurrency`; 429 over them);
  `http.maxConnectionsPerAddress` is new; a client has 5 seconds for its headers.
- A static token with characters a bearer token cannot carry, and an output directory the server
  cannot write, are problems in `check-config`; a policy rule that names no column is a warning.

### Added

- A missing `output.dir` is made at start (with its parents, mode 0700, or 0755 narrowed by the
  umask when `output.baseUrl` is set) with a warning in the log. It was an error before; that is now
  opt-in with `output.create: false`. `check-config` says whether the directory exists, will be
  made, or cannot be, and names one inside an allowed directory as the problem the start refuses.
- `mcp.rateLimit` and `mcp.concurrency`: the MCP endpoint over HTTP limits each caller and refused
  tokens per address as the REST service does, with counts of its own; `createLimits` is shared
  ([#270](https://github.com/eizedev/pivotkit/issues/270)).
- `output.maxMb` (default 1024): the megabytes of reports and drafts the output directory may hold
  ([#269](https://github.com/eizedev/pivotkit/issues/269)).
- `check-config` warns of a policy rule that names no column of its source (a typo leaves the real
  column at the default level), with the name probably meant, and prints field names in the data's
  spelling ([#298](https://github.com/eizedev/pivotkit/issues/298)).

### Changed

- A token is checked once per request: the precheck's sign-in is kept for the route (REST and MCP).
  A `GET` route answers `HEAD`; the OAuth protected-resource metadata no longer carries
  `Access-Control-Allow-Origin: *`, which the Origin check made untrue. The Host list, the body cap,
  the default port and the runners' common flags are defined once (`SHARED_FLAGS`)
  ([#291](https://github.com/eizedev/pivotkit/issues/291)).
- `output.maxFiles` 1 leaves no room for schedule drafts (a draft would block every render); the
  hint for a full set of drafts names `output.maxFiles` and `output.maxAgeDays`
  ([#288](https://github.com/eizedev/pivotkit/issues/288)).
- The log of refused connections names every bound that refused one (`total`, `loopbackReserve`,
  `perAddress`) and reports the refusals of the rest of the minute when it ends or at close, instead
  of dropping them; `/healthz` and `/readyz` answer `HEAD` ([#289](https://github.com/eizedev/pivotkit/issues/289)).
- Reports and schedule drafts are named `<name>.pivotkit-out.<format>` (`sales.pivotkit-out.xlsx`),
  so the server knows its own files: only those are counted, cleaned up by `output.maxAgeDays` and
  deleted to make room; the operator's files, and reports written by an earlier version, are not
  (remove those by hand once) ([#288](https://github.com/eizedev/pivotkit/issues/288)).
- A full output directory (`output.maxFiles`, `output.maxMb`) deletes its oldest reports to make room
  instead of refusing every caller, so one token can no longer stop rendering for everyone; any token
  that may render can push other callers' older reports out. Schedule drafts awaiting approval are
  never deleted this way and may take at most half of `output.maxFiles` (a draft over that is refused
  with 409 `NO_OUTPUT`), and nothing is deleted where the directory holds the configuration or a
  source, template or token file ([#288](https://github.com/eizedev/pivotkit/issues/288)).

### Fixed

- A missing or short token of `$PIVOTKIT_TOKEN` (or `$PIVOTKIT_MCP_TOKEN`) is named by its variable
  alone, not as `the token "token"`; a token of `auth.tokens` keeps its name in the message
  ([#303](https://github.com/eizedev/pivotkit/issues/303)).
- `output.maxAgeDays` also removes the temporary files of writes the server was killed in
  (`.<name>.pivotkit-out.<format>.<pid>-<random>.tmp`, older than an hour); they are not reports,
  so nothing else ever removed them ([#209](https://github.com/eizedev/pivotkit/issues/209)).
- A render whose filters keep no rows has the warning `noRowsKept` when the view uses shown fields
  only, as the command line has; for a view that touches a field whose values are not shown it stays
  out, since it would tell whether an item exists ([#302](https://github.com/eizedev/pivotkit/issues/302),
  [#290](https://github.com/eizedev/pivotkit/issues/290)).
- `suggest_view` and a layout read what `describe_source` shows: no span of a date field that is not
  shown (it is grouped by quarter whatever its span), no counts where `counts` is false
  ([#296](https://github.com/eizedev/pivotkit/issues/296)).
- `rows: false` keeps a render's `keptRows` back too: without a filter it is the source's row count
  ([#296](https://github.com/eizedev/pivotkit/issues/296)).
- The docs said a misspelt item of a shown field gets the item meant; only an item in another case
  or with other spaces does ([#283](https://github.com/eizedev/pivotkit/issues/283)).
- The file count of the output directory holds when many reports are written at once: writes into
  it run one at a time ([#269](https://github.com/eizedev/pivotkit/issues/269)).
- An output directory the server cannot write is a problem in `check-config` and a warning at start,
  and a report answers 409 `NO_OUTPUT` with a hint instead of 500 `INTERNAL`
  ([#297](https://github.com/eizedev/pivotkit/issues/297)).
- 16 of the 256 connections are kept for loopback, so clients on the network that hold connections
  without sending cannot lock out the health check; a client has 5 seconds for its headers (was 15,
  and checked only every 30 seconds); `http.maxConnectionsPerAddress` (default 0, no bound) caps one
  address, and refused connections are logged at most once a minute
  ([#289](https://github.com/eizedev/pivotkit/issues/289)).
- A request target in the absolute form (`GET http://host/path`) is read by its path, and `OPTIONS *`
  answers 400, instead of both reaching `/` ([#299](https://github.com/eizedev/pivotkit/issues/299)).
- A static token with characters a bearer token cannot carry is refused at start and in
  `check-config` (no request could send it); with OAuth and neither required scopes nor
  `auth.toolScopes`, the REST service warns at start as MCP does
  ([#299](https://github.com/eizedev/pivotkit/issues/299)).
- The issuer's metadata is read again every hour and when a token names an unknown key (after a
  read that found nothing new, not again within a minute), so a changed `jwks_uri` works without a
  restart
  ([#271](https://github.com/eizedev/pivotkit/issues/271)).

## [0.1.0] - 2026-11-14

First release.

### Added

- The package `pivotkit-server` ([#165](https://github.com/eizedev/pivotkit/issues/165), step 4;
  [#268](https://github.com/eizedev/pivotkit/issues/268)): what pivotkit-mcp and the REST service
  share, moved out of pivotkit-mcp: the options and their checks, the source registry, the exposure
  policy, the compute workers, the output directory, the log, sign-in (static tokens, OAuth 2.1
  resource server) and the Host check; `present()`, `presentedInput()` and `presentedOutput()`, the
  step after an operation (policy, output, inline result, message) and the schemas a caller sees.
- The REST service `pivotkit-server/rest`: `createRestHandler(context)`, a fetch handler with a route
  per operation under `/api/v1` (plus `GET /sources/{id}` and the download route
  `POST /views/render/file`), errors as RFC 9457 problem documents, `/openapi.json`, and
  `openApiDocument()`, the OpenAPI 3.1 document made from the same table (published as
  `docs/openapi.json`).
- A policy names a field without regard to case, Unicode form or the kind of whitespace (a no-break
  space in a header); two rules that name the same field keep the stricter level. A Host header that is not a host name and port is refused, and the path of a
  request comes from its request line only.
- Policy profiles (`policy.profiles`), bound to static tokens, OAuth clients or scopes; downloads only
  with `results: true`; files by path refused over REST; inline results off by default.
- A REST resource of its own for OAuth (`rest.resource`, its Protected Resource Metadata), CORS off
  by default (`rest.cors.origins`), limits per caller and per address for refused tokens
  (`rest.rateLimit`, `rest.concurrency`).
- The command `pivotkit-server`: `serve` (REST and, with pivotkit-mcp installed, MCP on one port,
  `/healthz`, `/readyz`, a graceful stop), `check-config`, `mcp`, `cli`, `healthcheck`.
- `output.maxAgeDays` deletes old reports, and refuses an output directory that is the configuration's
  directory or holds a source, print template or token file; `http.trustProxy` reads the client's address from
  `X-Forwarded-For`.
- The container image `ghcr.io/eizedev/pivotkit` (distroless Node 22, non-root, read-only), built
  and signed on each release of this package.

[Unreleased]: https://github.com/eizedev/pivotkit/compare/pivotkit-server@0.17.0...HEAD
[0.17.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-server@0.16.0...pivotkit-server@0.17.0
[0.16.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-server@0.15.0...pivotkit-server@0.16.0
[0.15.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-server@0.14.0...pivotkit-server@0.15.0
[0.14.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-server@0.13.1...pivotkit-server@0.14.0
[0.13.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-server@0.13.0...pivotkit-server@0.13.1
[0.13.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-server@0.12.0...pivotkit-server@0.13.0
[0.12.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-server@0.11.2...pivotkit-server@0.12.0
[0.11.2]: https://github.com/eizedev/pivotkit/compare/pivotkit-server@0.11.1...pivotkit-server@0.11.2
[0.11.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-server@0.11.0...pivotkit-server@0.11.1
[0.11.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-server@0.10.1...pivotkit-server@0.11.0
[0.10.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-server@0.10.0...pivotkit-server@0.10.1
[0.10.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-server@0.9.0...pivotkit-server@0.10.0
[0.9.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-server@0.8.0...pivotkit-server@0.9.0
[0.8.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-server@0.7.1...pivotkit-server@0.8.0
[0.7.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-server@0.7.0...pivotkit-server@0.7.1
[0.7.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-server@0.6.0...pivotkit-server@0.7.0
[0.6.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-server@0.5.0...pivotkit-server@0.6.0
[0.5.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-server@0.4.0...pivotkit-server@0.5.0
[0.4.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-server@0.3.2...pivotkit-server@0.4.0
[0.3.2]: https://github.com/eizedev/pivotkit/compare/pivotkit-server@0.3.1...pivotkit-server@0.3.2
[0.3.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-server@0.3.0...pivotkit-server@0.3.1
[0.3.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-server@0.2.0...pivotkit-server@0.3.0
[0.2.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-server@0.1.1...pivotkit-server@0.2.0
[0.1.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-server@0.1.0...pivotkit-server@0.1.1
[0.1.0]: https://github.com/eizedev/pivotkit/releases/tag/pivotkit-server@0.1.0
