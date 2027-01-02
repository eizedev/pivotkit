# Changelog

All notable changes to `pivotkit-mcp` are documented in this file. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this package adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.17.0] - 2027-01-02

### Changed

- Depends on `pivotkit-report` `^0.16.0` (was `^0.15.0`) and `pivotkit-server` `^0.17.0` (was
  `^0.16.0`).
- The chart in an HTML report and in an SVG file has the shared standard's greys for its axis and grid lines.
  [Keep the former values](https://pivotkit.eize.dev/getting-started/upgrading/#from-0-22)
  ([#1911](https://github.com/eizedev/pivotkit/issues/1911)).

## [0.16.0] - 2026-12-31

### Changed

- Depends on `pivotkit-report` `^0.15.0` (was `^0.14.0`) and `pivotkit-server` `^0.16.0` (was
  `^0.15.0`).
- Reports have the new default colours of `pivotkit-report`, and views take `conditional.midpoint`.
  The page at `/` has the colours of the report ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).

## [0.15.0] - 2026-12-29

### Changed

- Depends on `pivotkit-report` `^0.14.0` (was `^0.13.0`) and `pivotkit-server` `^0.15.0` (was
  `^0.14.0`).
- The descriptions of `render_view`, `create_link` and `draft_schedule` name the conflicts each tool
  can report. Reconnect the client to refresh them
  ([#1423](https://github.com/eizedev/pivotkit/issues/1423),
  [#1743](https://github.com/eizedev/pivotkit/pull/1743), thanks @KirDE).

## [0.14.0] - 2026-12-28

### Added

- The notes of `describe_source` say when all formulas of a sheet from XlsxWriter are saved as 0
  (`FORMULAS_ALL_ZERO`), for a source whose fields are all `show`
  ([#1562](https://github.com/eizedev/pivotkit/issues/1562)).
- `render_view` as `xlsx` has the finding `cellsCut` when texts are longer than the 32,767 characters of an Excel
  cell, for a view whose fields are all `show` ([#1563](https://github.com/eizedev/pivotkit/issues/1563)).
- The `call` log line names the setting in `limit` where known for `LIMIT_EXCEEDED` and `BUSY`,
  including the caps on data sent in a call ([#1157](https://github.com/eizedev/pivotkit/issues/1157),
  [#1604](https://github.com/eizedev/pivotkit/pull/1604), thanks @KirDE).

### Changed

- Depends on `pivotkit-report` `^0.13.0` (was `^0.12.1`) and `pivotkit-server` `^0.14.0` (was
  `^0.13.1`).
- **Breaking:** on the `refused` log line for a body that is too large, `limit` is the word `body`, not
  the number of bytes. The number is in the new field `max`
  ([upgrading](https://github.com/eizedev/pivotkit/blob/d6427d9c614c728217f836c7f4e22ffa0246e1f8/docs/getting-started/upgrading.md?plain=1#L132),
  [#1158](https://github.com/eizedev/pivotkit/issues/1158)).

### Security

- This release fixes a vulnerability. Update every pivotkit package you use. Details:
  [security advisory](https://github.com/eizedev/pivotkit/security/advisories/GHSA-w7qv-76v5-wjqp).

## [0.13.1] - 2026-12-27

### Changed

- Depends on `pivotkit-report` `^0.12.1` (was `^0.12.0`) and `pivotkit-server` `^0.13.1` (was
  `^0.13.0`).

### Security

- This release fixes a vulnerability. Update every pivotkit package you use. Details:
  [security advisory](https://github.com/eizedev/pivotkit/security/advisories/GHSA-r64w-5r7h-rfjv).

## [0.13.0] - 2026-12-23

### Added

- `suggest_view` writes the operator's schema address (`branding.schemaUrl`) into the draft's `$schema`
  ([#1476](https://github.com/eizedev/pivotkit/issues/1476)).

### Changed

- Depends on `pivotkit-report` `^0.12.0` (was `^0.11.2`) and `pivotkit-server` `^0.13.0` (was `^0.12.0`).
- **Breaking:** a number item in what `render_view` returns, except in `xlsx`, has the locale's decimal mark:
  `1234,5` for `de-DE`, not `1234.5`. A list of distinct numbers has `; ` between its items there
  ([pivotkit-core's changelog](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-core/CHANGELOG.md),
  [upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141), [#1481](https://github.com/eizedev/pivotkit/issues/1481)).
- The HTML report's chart is dark on a dark screen, like the table next to it; the file is larger by
  about the size of the chart. A print template that sets its chart colours only in a plain `:root`
  rule shows the default dark colours there: set yours in its rule for a dark screen too
  ([dark mode](https://pivotkit.eize.dev/reference/print-template/#dark-mode),
  [#988](https://github.com/eizedev/pivotkit/issues/988)).
- Depends on `@modelcontextprotocol/server` 2.5.0 (was 2.4.0), which brings `@opentelemetry/api`. Its
  tracing is off, and pivotkit-mcp does not turn it on. The tools and their results stay the same.
- **Breaking:** an answer has an idle limit: when its client stops reading it for 60 seconds while
  bytes wait, the server closes the connection and logs a warning with the request's id. A client that
  reads very slowly can be cut off too, and a browser download paused for over a minute breaks off. A
  [one-time link](https://pivotkit.eize.dev/reference/delivery/#once) then counts as used. The time the
  server needs for an answer does not count. `http.answerIdleMs` sets another time, `0` none
  ([upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141), [#1520](https://github.com/eizedev/pivotkit/issues/1520)).

### Fixed

- The server goes on when nobody reads its log any more, for example after a pipe was closed. Before, the
  next log line ended it with exit code 1. Over stdio, a report that is being made is written even when
  the client's process is gone.
- **Breaking:** a network drive that does not answer no longer stops the other sources or the start, and
  `--check-config` ends after its report. A source whose file takes more than 5 seconds to look up answers
  `FILE_NOT_AVAILABLE`, also on a drive that is only slow. When it stops during a read, other sources may
  answer `BUSY` for up to `compute.timeMs`, once for each file on it. Over stdio, the server ends once its client is
  gone and its running calls are done, also beside such a drive ([network drives](https://pivotkit.eize.dev/reference/network-drives/),
  [upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141)).
- **Breaking:** where a source's file, a print template, a view or a token file cannot be looked up at the
  start, the server deletes no report until its next start, since the file may lie in `output.dir`. When
  that directory is full, new reports are refused ([upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141)).
- At most 100 `itemUnknown` findings are listed, as of every other code; `tooManyIssues` counts the rest.
- The CSV reports, also those that come back inline: a file of one column has a value that holds a comma,
  a semicolon, `|` or a tab in quotes, such as `"1,5"`
  ([upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141)).

### Security

Update pivotkit-mcp and pivotkit-server together. The first three entries concern you in these cases:

- A field is at `summary` or `values`: all three, in every earlier version.
- A source has parameters that clients set: the one on a load over a limit, since 0.2.0.

The entries:

- An xlsx render over Excel's limit of rows or columns answered with the exact number. With a filter on
  a field at `summary` or `values`, a client could read from it how many rows hold a value. The error now says
  what to do, without a number. By repeated requests this can still be worked out; only `hide` prevents
  it ([privacy](https://pivotkit.eize.dev/privacy/#personal-data)).
- A load over a limit named the size of what a client's parameter gave, and with `rows: false` or
  `counts: false` a limit's error named sizes too. Such an error has no numbers now; the log has them.
- The number of findings left out (`tooManyIssues`) and the response time told whether a value exists in
  a field at `summary`. Such a field's items are no longer looked up for a finding.
- The CSV reports, also those that come back inline, could start a formula in a spreadsheet that splits at
  another separator than the file's. Text gets a `'` there now, after a comma, a semicolon, `|` or a
  tab. The fix is in pivotkit-core
  ([its changelog](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-core/CHANGELOG.md),
  [what is guarded](https://pivotkit.eize.dev/security/#exports)).
- With `files.allowDirs`, a source's file that changed its place after the start, or appeared later, could
  be read by path under `files.policy` and `files.scopes`. The server now decides on every request which
  file is a source's. Older and newer versions beside a source's file are under `files.policy`: check that
  it fits them; `check-config` warns where it is less strict
  ([files by path](https://pivotkit.eize.dev/reference/mcp/#sources)). This concerns every earlier version.
- A column whose header repeats another's is read as "Email (2)". It kept to the rule of "Email" only where
  that was `hide`. Now it keeps to every rule stricter than its own level, unless a rule names
  "Email (2)". A column really called so is treated the same
  ([names](https://pivotkit.eize.dev/privacy/#personal-data)). This concerns every earlier version.
- The log warns when a policy rule that keeps a field back matches no column of the loaded data, for
  example after a rename ([renamed columns](https://pivotkit.eize.dev/privacy/#renamed-columns)).
- A report whose lists of distinct values have more than 25,000,000 characters in all is refused with
  `LIMIT_EXCEEDED`. `limits.listText` sets another value ([limits](https://pivotkit.eize.dev/concepts/limits/#limits)).
- An export whose cells hold more than 300,000,000 characters in all is refused with `LIMIT_EXCEEDED`.
  `limits.exportText` sets another value ([limits](https://pivotkit.eize.dev/concepts/limits/#limits)).

## [0.12.0] - 2026-12-19

### Changed

- Depends on `pivotkit-server` `^0.12.0` (was `^0.11.2`). Install both of this release in one command
  ([upgrading](https://pivotkit.eize.dev/getting-started/upgrading/#update)).

### Fixed

- The page at `/` no longer makes Firefox log a Content-Security-Policy error for `/favicon.ico`.
  Without `branding.icon` it carries an empty `data:` favicon. So its policy now allows `data:` images
  also without an icon ([record 0028](https://pivotkit.eize.dev/decisions/0028-the-download-and-mcp-pages-allow-a-data-favicon/))
  ([#811](https://github.com/eizedev/pivotkit/issues/811), [#1496](https://github.com/eizedev/pivotkit/pull/1496)).

## [0.11.2] - 2026-12-14

### Changed

- Depends on `pivotkit-report` `^0.11.2` (was `^0.11.1`) and `pivotkit-server` `^0.11.2` (was `^0.11.1`).

## [0.11.1] - 2026-12-14

### Changed

- Depends on `pivotkit-report` `^0.11.1` (was `^0.11.0`) and `pivotkit-server` `^0.11.1` (was `^0.11.0`).
- The `name` input of `render_view` says that a name ending with the format's extension does not
  get it twice: `sales.csv` written as CSV gives `sales.csv`. Clients that keep the tool list
  reconnect once to read it ([upgrading](https://github.com/eizedev/pivotkit/blob/ebc83c50efad58c33a2f4f8aa7a0601fc22d4491/docs/getting-started/upgrading.md?plain=1#L134),
  [#1417](https://github.com/eizedev/pivotkit/issues/1417)).

## [0.11.0] - 2026-12-13

### Changed

- Depends on `pivotkit-report` `^0.11.0` (was `^0.10.0`) and `pivotkit-server` `^0.11.0` (was `^0.10.1`).
- **Breaking:** the MCP tools' pivots sort a text field of month or day names, such as a `Month` column of "Jan"
  to "Jun", in calendar order when the view does not sort it, from pivotkit-core.
  `{ "field": "Month", "by": "label" }` in the view keeps A to Z
  ([upgrading](https://github.com/eizedev/pivotkit/blob/ebc83c50efad58c33a2f4f8aa7a0601fc22d4491/docs/getting-started/upgrading.md?plain=1#L146), [#1297](https://github.com/eizedev/pivotkit/issues/1297)).

## [0.10.1] - 2026-12-12

### Changed

- The tools that take a source declare `params` on every server. Where no source takes parameters,
  a call with `params` answered with the MCP SDK's schema error ("data must NOT have additional
  properties"); it now answers `INVALID_INPUT` "this server has no source that takes params; leave
  params out (list_sources lists the sources)", as REST does. Clients reconnect once to read the new
  schemas ([upgrading](https://github.com/eizedev/pivotkit/blob/a8f2486b91f82caddd2832949946f9414a2f8602/docs/getting-started/upgrading.md?plain=1#L124),
  [#525](https://github.com/eizedev/pivotkit/issues/525),
  [#1330](https://github.com/eizedev/pivotkit/pull/1330), thanks @KirDE).

## [0.10.0] - 2026-12-10

### Changed

- Depends on `pivotkit-report` `^0.10.0` (was `^0.9.0`) and `pivotkit-server` `^0.10.0` (was `^0.9.0`).
  Install pivotkit-server and pivotkit-mcp 0.10.0 in one command ([update](https://pivotkit.eize.dev/getting-started/upgrading/#update-global)).

## [0.9.0] - 2026-12-07

### Changed

- Depends on `pivotkit-server` `^0.9.0` (was `^0.8.0`). Install pivotkit-server and pivotkit-mcp
  0.9.0 in one command ([update](https://pivotkit.eize.dev/getting-started/upgrading/#update-global)).

## [0.8.0] - 2026-12-01

### Added

- The page at `/` takes the operator's accent colour (`branding.colors`) for its links, the
  endpoint's frame and the focus ring. Without it the page looks as before
  ([#1054](https://github.com/eizedev/pivotkit/issues/1054)).

### Changed

- Depends on `pivotkit-report` `^0.9.0` (was `^0.8.1`) and `pivotkit-server` `^0.8.0` (was
  `^0.7.1`). Install pivotkit-server and pivotkit-mcp 0.8.0 in one command
  ([update](https://pivotkit.eize.dev/getting-started/upgrading/#update-global)).
- The page at `/` allows its style by its hash, as the download pages do. Its
  Content-Security-Policy no longer allows `'unsafe-inline'` styles
  ([#1054](https://github.com/eizedev/pivotkit/issues/1054)).
- `describe_view` writes relative date ranges in plain English: "Date is this year", "Date is
  yesterday", "Date is before the last 2 months". See pivotkit-core's changelog ([#925](https://github.com/eizedev/pivotkit/issues/925)).

## [0.7.1] - 2026-11-30

### Changed

- Depends on `pivotkit-report` `^0.8.1` and `pivotkit-server` `^0.7.1`. Install pivotkit-server and
  pivotkit-mcp 0.7.1 in one command
  ([update](https://pivotkit.eize.dev/getting-started/upgrading/#update-global)).

### Fixed

- With `auth.issuers`, the resource metadata (`/.well-known/oauth-protected-resource/mcp`) answers
  once one issuer is loaded and names the first issuer as configured. It answered 404 until the
  first issuer was loaded. The issuer's own metadata for older clients
  (`/.well-known/oauth-authorization-server`) still waits for it
  ([#1013](https://github.com/eizedev/pivotkit/issues/1013)).
- `create_link` takes a group of up to 256 characters in `access.group` (was 200). Connect a client
  again so it sees the new input ([#1050](https://github.com/eizedev/pivotkit/issues/1050)).

## [0.7.0] - 2026-11-29

### Added

- The MCP endpoint accepts the tokens of every issuer in `auth.issuers`
  ([#587](https://github.com/eizedev/pivotkit/issues/587)). Its resource metadata names the first.
  A token without its issuer's own required scopes gets 403 `insufficient_scope`.
- `create_link` takes `access`, the access level of a live link (`me`, `signedIn`, or `group` with
  `group`, by its title where the operator gives one), and its answer names the level
  ([#1038](https://github.com/eizedev/pivotkit/issues/1038)). `list_sources` gives a parameter's
  `title` where the source declares one ([#1019](https://github.com/eizedev/pivotkit/issues/1019)).
  See pivotkit-report's changelog. MCP clients reconnect to see the new input and output.

### Changed

- Depends on `pivotkit-report` `^0.8.0` and `pivotkit-server` `^0.7.0`. Install pivotkit-server and
  pivotkit-mcp 0.7.0 in one command
  ([update](https://pivotkit.eize.dev/getting-started/upgrading/#update-global)).
- The skill says what `create_link`'s `access: { level, group }` does: who may open a live link
  (`me`, `signedIn` or one of the user's groups), advisory, each reader still seeing only what their
  own rights allow.
- The README links the page on what reaches an AI model, and says that the server shows your name
  and icon instead of pivotkit's.

## [0.6.0] - 2026-11-26

### Changed

- Depends on `pivotkit-report` `^0.7.0` and `pivotkit-server` `^0.6.0`. Install pivotkit-server and
  pivotkit-mcp 0.6.0 in one command
  ([update](https://pivotkit.eize.dev/getting-started/upgrading/#update-global)).
- The README says that a minor release of 0.x can break things, with links to Versioning and Upgrading.

## [0.5.0] - 2026-11-24

### Fixed

- The quick-start page escapes the address of `branding.icon` in its HTML, as it escapes every other
  value. The server makes the address from the icon's file, so the page looks the same.

### Changed

- Depends on `pivotkit-report` `^0.6.0` and `pivotkit-server` `^0.5.0`. Install pivotkit-server and
  pivotkit-mcp 0.5.0 in one command
  ([update](https://pivotkit.eize.dev/getting-started/upgrading/#update-global)).
- The skill no longer names the caps of inline data. It points to `list_sources`, which names the
  caps the server has, also when `mcp.data` lowers them.
- The HTTP handler runs its requests through pivotkit-server's route handler (`createRouteHandler`
  of `pivotkit-server/internal`), so it needs the pivotkit-server of the same release. The answers and
  log lines stay the same.

## [0.4.0] - 2026-11-22

### Added

- The skill names the chart types `combo` and `treemap`
  ([chart types](https://pivotkit.eize.dev/use/charts/#chart-types), [#518](https://github.com/eizedev/pivotkit/issues/518)).
- `create_link` writes the values of a source's `linkParams` into the page's query string, and
  `list_sources` names `linkParams`. The tool's description says so: MCP clients reconnect to read it
  ([link parameters](https://pivotkit.eize.dev/concepts/sharing/#link-params), [#619](https://github.com/eizedev/pivotkit/issues/619)).
- `list_sources` gives a source's row count (`rows`) and `dataAsOf` where pivotkit-server knows them
  from the last read. Clients see the two keys in the output schema after they reconnect
  ([row count and data date](https://pivotkit.eize.dev/reference/rest/#source-list), [#617](https://github.com/eizedev/pivotkit/issues/617)).
- Branding for intranet deployments
  ([your own name and links](https://pivotkit.eize.dev/reference/branding/), [#608](https://github.com/eizedev/pivotkit/issues/608), [#612](https://github.com/eizedev/pivotkit/issues/612)):
    - `branding.name` is the `serverInfo.title`, the OAuth metadata's `resource_name` and the
      quick-start page's title. The page's client configurations and a static token's realm use it
      as a short identifier. `serverInfo.name` stays `pivotkit-mcp`.
    - `branding.icon` is `serverInfo.icons` and the page's favicon, and is served at `/icon.png`.
    - `branding.docsUrl` sets the page's and the metadata's documentation links. With `null` there
      are none.
    - `http.page.url` sends `/`, and a browser that opens `/mcp`, to the operator's page.

### Changed

- Depends on `pivotkit-report` `^0.5.0` and `pivotkit-server` `^0.4.0`. Install pivotkit-server and
  pivotkit-mcp 0.4.0 in one command
  ([update](https://pivotkit.eize.dev/getting-started/upgrading/#update-global)).
- **Breaking:** `http.publicUrl` and `--public-url` take an origin. A path, user name, password,
  query or fragment stops the start with an error that names the remedy. The quick-start page names
  the endpoint under the origin, without a user name or password
  ([upgrading](https://github.com/eizedev/pivotkit/blob/152bc7809fd41021a0650996f685e657cf1fbb89/docs/getting-started/upgrading.md?plain=1#L160), [#629](https://github.com/eizedev/pivotkit/issues/629)).
- **Breaking:** `auth.resource` and `rest.resource` with a user name, password, query or fragment
  stop the start. They appear in metadata and messages ([#629](https://github.com/eizedev/pivotkit/issues/629)).
- **Breaking:** needs Node 24 or later. Node 22 is no longer supported
  ([upgrading](https://github.com/eizedev/pivotkit/blob/152bc7809fd41021a0650996f685e657cf1fbb89/docs/getting-started/upgrading.md?plain=1#L176), [#519](https://github.com/eizedev/pivotkit/issues/519)).
- `create_link` and `draft_schedule` take a `layout` instead of a `view`, as `render_view` does.
  The schema's placeholder `layout` that refused every layout is gone ([#469](https://github.com/eizedev/pivotkit/issues/469)).
- `render_view`, `create_link` and `draft_schedule` take the name of a view the operator published
  ([named views](https://pivotkit.eize.dev/reference/sources/#views), [#616](https://github.com/eizedev/pivotkit/issues/616)). MCP clients reconnect
  to read the new schemas.
- **Breaking:** `pivotkit-mcp/policy` exports the policy's public part, as `pivotkit-server/policy`
  does ([JavaScript exports](https://pivotkit.eize.dev/reference/service-exports/),
  [upgrading](https://github.com/eizedev/pivotkit/blob/152bc7809fd41021a0650996f685e657cf1fbb89/docs/getting-started/upgrading.md?plain=1#L182), [#561](https://github.com/eizedev/pivotkit/issues/561)).
- pivotkit-mcp imports what it shares with pivotkit-server from `pivotkit-server/internal`. Install
  pivotkit-server and pivotkit-mcp of one release.

### Fixed

- Inside pivotkit-server, a path nobody serves gets the server's 404, which names the REST service
  and the OpenAPI document. `createHttpHandler` takes the answer as `notFound`. A server of
  pivotkit-mcp alone still answers a plain "not found"
  ([#630](https://github.com/eizedev/pivotkit/issues/630)).

## [0.3.2] - 2026-11-19

### Changed

- Depends on `pivotkit-server` `^0.3.2`. Install pivotkit-server and pivotkit-mcp 0.3.2 in one command
  ([update](https://pivotkit.eize.dev/getting-started/upgrading/#update-global)).

## [0.3.1] - 2026-11-18

### Changed

- Depends on `pivotkit-server` `^0.3.1`. Install pivotkit-server and pivotkit-mcp 0.3.1 in one command
  ([update](https://pivotkit.eize.dev/getting-started/upgrading/#update-global)).

## [0.3.0] - 2026-11-18

### Changed

- Depends on `pivotkit-report` `^0.4.0` and `pivotkit-server` `^0.3.0`.
- `render_view`'s description says the workbook holds the table, no chart. A chart view rendered as
  xlsx has the finding `chartNotInXlsx`. Clients see the description after they reconnect
  ([#360](https://github.com/eizedev/pivotkit/issues/360)).
- `render_view` takes `locale`, `numbers` and `flatHeader`, and every tool result carries
  `requestId`, also at the end of its summary line. Inline csv and json round numbers as the view
  shows them (saved files keep full precision), inline json is on one line, and saved reports and
  drafts are named in lower case without spaces. A `resource_link`'s `title` is the report's title.
  Reconnect a client to see the new inputs; a session that stays connected keeps working ([#478](https://github.com/eizedev/pivotkit/issues/478), [#481](https://github.com/eizedev/pivotkit/issues/481),
  [upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L705)).
- Behaviour change from pivotkit-server: a source hidden by default whose named fields are all
  `show` or `hide` is open, and its reports get plain download links. "Show everything except"
  stays closed
  ([#510](https://github.com/eizedev/pivotkit/issues/510),
  [upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L599)).
- Behaviour change from pivotkit-server: over HTTP, one address may hold at most 32 connections by
  default, none with `http.trustProxy` (`http.maxConnectionsPerAddress`)
  ([#511](https://github.com/eizedev/pivotkit/issues/511),
  [upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L637)).
- Behaviour change from pivotkit-server: schedule drafts may take at most half of `output.maxMb`,
  and `output.draftMaxAgeDays` lets waiting drafts expire
  ([#513](https://github.com/eizedev/pivotkit/issues/513),
  [upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L619)).

### Fixed

- Behaviour change from pivotkit-server: on a busy host, a parameter pattern's time limit no longer
  refuses fast, valid values and patterns. Matches run under 75 ms with retries. A value that runs
  out of time twice, or a request whose pattern checks take over 150 ms, answers `BUSY`
  ([#528](https://github.com/eizedev/pivotkit/issues/528)).

## [0.2.0] - 2026-11-16

### Upgrading from 0.1.1

- Copy the reports you want to keep out of `output.dir` before you update: reports older than
  `output.maxAgeDays` (30 by default) are deleted at the first start; this release's
  `--check-config` counts them. Schedule drafts (`*.pivotkit-out.report.json`) that still wait for
  approval stay
  ([upgrading, from 0.6.1 / 0.1.1](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L803)).
- Behaviour change: `mcp.rateLimit` and `mcp.concurrency` count per person, no longer per OAuth
  client; one client's people together get eight times both ([upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1199)).
  Needs pivotkit-server 0.2.0 (`limitKeyOf`).
- The log ([upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1227)): on a terminal it
  is text unless `log.format` is `json`; JSON lines only gain fields; over HTTP the client's address
  is logged by default (`log.address: "off"` keeps it out).
- Behaviour change: pivotkit-server's `output.maxAgeDays` is 30 by default, so reports older than 30
  days are deleted from `output.dir` at start and every hour. A schedule draft whose `status` is
  still `"draft"` waits for approval and stays; one the host gave another status goes by age. Set
  `output.maxAgeDays: 0` for no age limit ([upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1064)).
- Breaking: a trivial static token keeps the server from starting: one with fewer than 8 different
  characters, or one that repeats one piece, "is too easy to guess". The rule stops trivial tokens;
  it does not measure strength. Make one with `npx -y pivotkit-server token new`.
- Behaviour change: where a caller sees a field below `show`, a CSV, TSV or TXT file with a quoted
  value that spans lines is refused with `INVALID_FILE`: an unclosed quote pulled the rows after
  it, hidden values too, into one shown cell.
- Over HTTP with `output.dir` and without `output.baseUrl`, reports come with pivotkit-server's
  [download links](https://pivotkit.eize.dev/reference/delivery/) under `/downloads/`: route that path
  to the server, or set `output.downloads.enabled: false`. With `output.baseUrl`, reports over a
  source with a field that is not `show` carry no `url` any more.
- With OAuth, the issuer's metadata, its keys and the download sign-in's token endpoint are requested
  through the server's guarded requests: an issuer on a loopback or private address needs
  `auth.intranet: true`, the environment's proxy is not used, and a key set over 256 KiB is refused
  ([upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1382)).
- Behaviour change: a source's print template (`sources.<id>.template`) is checked at start and by
  `--check-config`; one with an unknown placeholder, over 1 MiB or not a regular file keeps the
  server from starting; a missing template file is a warning, as a missing source file ([upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L965)).

### Added

- `--state-dir` (`$PIVOTKIT_STATE_DIR`): with `--http` off loopback and no token, the server makes the
  token `admin` there at its first start instead of refusing, and keeps the download links' key and
  the audit key there; over stdio nothing is made
  ([made at the first start](https://pivotkit.eize.dev/reference/rest/#first-start)). Needs
  pivotkit-server 0.2.0 (`prepareHttpServe`).
- `--help` names where a token for `--auth token` comes from: `npx -y pivotkit-server token new`
  ([tokens and keys](https://pivotkit.eize.dev/reference/rest/#credentials)).
- `render_view` takes `save: false`: the csv or json result comes back inline only, with no file,
  no upload and no link, for a result asked for in the chat; csv when no format is given. Where it
  cannot come back inline (xlsx, html or svg, inline results off, a field that is not `show`, a result over the `inline` limits) the call
  fails and says to leave out `save`; it never saves a file instead. The call line has `saved: false`
  ([inline only](https://pivotkit.eize.dev/reference/mcp/#inline-only), [#472](https://github.com/eizedev/pivotkit/issues/472)).
- The log settings of pivotkit-server ([operations](https://pivotkit.eize.dev/reference/operations/)):
  `--log-format`, `--log-address` and `--log warn|error`, with their keys and variables. A `call`
  line has `status` and `outcome` and its level follows the status; over HTTP a call's id is its
  request's, so the answer's `X-Request-Id`, the `call` line and the error's "(request id ...)" name
  one id, and the call line carries the request's `traceId`. `refused` lines give a `reason`, also
  for the per-caller 429s and a body over the cap. The HTTP server ends with a `stopped` line; a
  configuration error at start is a JSON line with `--log-format json` or `PIVOTKIT_LOG_FORMAT=json`.
  Lines name `service` `pivotkit-mcp` when it runs on its own.
- Reports can go to the operator's store (pivotkit-server's `output.upload`,
  [#332](https://github.com/eizedev/pivotkit/issues/332)): render_view then carries the store's link
  in its text and as a `resource_link`; a failed upload is the tool error `UPLOAD_FAILED` with a
  fixed text and the request id. Needs pivotkit-server 0.2.0.
- pivotkit-server's operator controls ([#331](https://github.com/eizedev/pivotkit/issues/331)):
  groups to profiles (`auth.groupProfiles`), `auth.defaultProfile`, the person on `call` lines
  (`audit.subject`), the sources' scopes in the Protected Resource Metadata with
  `auth.offerSourceScopes: true` (off by default), the hint of an empty `list_sources`. A token whose groups are unknown, with
  `auth.groupProfiles` and no default profile, gets 403 `access_denied` without a scope challenge.
  Needs pivotkit-server's `groupRefusal`.
- HTTP sources of pivotkit-server ([#328](https://github.com/eizedev/pivotkit/issues/328)) in
  `sources.<id>.http`, with their parameters in `list_sources`. A `SOURCE_UNAVAILABLE` tool error says
  the fixed text its reason picks (not available right now, the backend refused pivotkit's access,
  the source is not set up correctly). A call over HTTP whose connection closed stops waiting for a source's load,
  and the load is aborted when no other call waits for it. Needs pivotkit-server
  0.2.0 (`serverTextOf` with a reason).
- Data in the request ([#326](https://github.com/eizedev/pivotkit/issues/326)): the tools that take
  a source offer `data`, a small table of the model's own with `source` `inline:` (at most 500 rows,
  5,000 cells and 256 KiB; `mcp.data` lowers the cap or switches it off). Its description says that
  the operator's exposure policy does not apply to it. The `call` log line counts its rows and
  columns. The instructions and the skill explain it where it is offered. Needs pivotkit-server
  0.2.0 (it imports `inlineLogFields`); the range is `^0.2.0` and pivotkit-server is released first.
- render_view and draft_schedule results with a download link carry it in the text and, after it, as
  a `resource_link` for clients of protocol 2025-06-18 or later (`size` only for a report the
  assistant was shown in full); the message names the file, the address is `output.url`
  ([#327](https://github.com/eizedev/pivotkit/issues/327)). The HTTP transport serves `/downloads/`
  before its Origin check and body cap (a browser's form, not an MCP client). Release pivotkit-server
  first: this version needs its new exports (`createDownloadHandler`, `DOWNLOAD_BODY_BYTES`).
- The exposure policy's level `values` and the opt-in automatic rule (`policy.autoValues`) of
  pivotkit-server ([#362](https://github.com/eizedev/pivotkit/issues/362)); `--check-config` prints
  each field's level and why.
- The instructions and the skill explain the levels once per conversation, `values` included, and
  `itemUnknown`.
- Every tool result over a source's data has `dataAsOf` (when the data is from); render_view's
  message ends with it in words. The tools that take a source take `params` when a configured code
  source declares parameters ([pivotkit-server](https://pivotkit.eize.dev/reference/mcp/#configuration)).
- Each tool call has a request id on its log lines, and every tool error ends with
  `(request id ...)`, in one parenthesis with the source and whether to try again (inside the
  message's own closing parenthesis where it ends in one), for the person to give the operator.
  Unknown options read `unknown option "--bogus"; run "pivotkit-mcp --help"`; the help's Usage
  lines name `--version`. render_view's summary line leaves out the link's note, which its message says. An error of status 500 or more says pivotkit-server's fixed text
  (`INTERNAL`: "internal error"), with the source and whether trying again may work; `BUSY`,
  `NOT_READY` and `TIMEOUT` keep their own words. Release pivotkit-server first: this version needs
  its new exports (`serverTextOf`, `withRequestId`, `callerFields`, `offeredScopes`).
- Code sources of a library host have a time limit, share parallel loads, keep data per caller and
  give last good data with `stale` after a transient failure; a failing load is `SOURCE_UNAVAILABLE`;
  the report over their data is computed in a worker under `compute.timeMs` and `compute.memoryMb`
  ([code sources](https://pivotkit.eize.dev/reference/sources/#code)).

### Changed

- `--check-config` prints pivotkit-server's new layout: whether the server starts, the counts and
  every `PROBLEM` first, one fact per line; over stdio a `Transport:` section says there are no
  download links and no signed-in person. With `--http` it also asks the OAuth issuer for its
  metadata and warns when it cannot be loaded ([#424](https://github.com/eizedev/pivotkit/issues/424)).
- The log names a tool call's source by a configured id, `inline:` or `file:` (no file name), else
  `unknown`, never the model's text; a request the protocol layer refuses is logged with its
  error's class and the SDK's name for the refusal, its message (which can quote the body) only with
  `--log debug` ([#422](https://github.com/eizedev/pivotkit/issues/422)).
- The README links the page on what reaches an AI model at each level of the exposure policy, and
  how to give each client its own profile ([#338](https://github.com/eizedev/pivotkit/issues/338)).
- Depends on `pivotkit-report` `^0.3.0` and `pivotkit-server` `^0.2.0`.

### Fixed

- The npm description, the quick-start page, the skill, the plugin and the instructions sent to the
  model said the model never reads the data. Through pivotkit it reads only what the operator's
  policy shows; they now say so. A client gets the new instructions when it reconnects.
- `--http` exited 0 on SIGTERM or SIGINT even when closing the server failed. It now logs the error
  and exits 1.
- A request with a Host the server does not answer to got the SDK's JSON-RPC "Invalid Host: <name>"
  on every route. `/mcp` still answers JSON-RPC, the other routes (`/`, `/healthz`,
  `/.well-known/...`) answer problem+json, and both add "add the name with http.allowHosts or
  --allow-host, or set http.publicUrl". The `refused` line carries it as `hint`.
- Over HTTP on loopback with `$PIVOTKIT_MCP_TOKEN` set and no `auth.mode`, the start warns:
  "PIVOTKIT_MCP_TOKEN is set but auth is none; use --auth token (or auth.mode token)".
- Every refusal of the protocol layer is one `refused` line with its status, a reason, the path
  `/mcp`, the error's class and the SDK's name for it (its message only at debug, on the same line):
  a body that is not JSON, an unsupported `mcp-protocol-version`, a wrong `Content-Type` (415) or
  `Accept`. What you will notice: these lines replace the `warning` "request refused by the
  protocol layer" ([#456](https://github.com/eizedev/pivotkit/issues/456)).

## [0.1.1] - 2026-11-14

### Upgrading from 0.1.0

What an operator checks; the [upgrade page](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1398) has the details.

- Over HTTP, each caller is limited (`mcp.rateLimit`: 120 per minute, burst 30; `mcp.concurrency`: 4);
  over a limit the answer is 429 with `Retry-After`. A method other than `POST` on `/mcp` is 405.
- Reports and drafts are named `<name>.pivotkit-out.<format>`; reports written by 0.1.0 are neither
  counted nor deleted: remove them by hand once. `output.maxMb` (default 1024) is new. A missing
  `--output` directory is made at start instead of failing it; `output.create: false` keeps the
  error.
- A static token with characters a bearer token cannot carry is refused at start.

### Added

- A missing `--output` directory is made at start with mode 0700 (0755 narrowed by the umask when
  `output.baseUrl` is set), as pivotkit-server does; the former error is opt-in with
  `output.create: false`.
- Request limits over HTTP, as the REST service has them: `mcp.rateLimit.perMinute`, `.burst`,
  `.failedAuthPerMinute` and `mcp.concurrency`; over a limit the answer is 429 with `Retry-After`
  ([#270](https://github.com/eizedev/pivotkit/issues/270)). `/mcp` answers a method other than
  `POST` with 405 before it takes a request slot.

### Changed

- A token is checked once per request; the Host list, the body cap, the default port and the common
  flags come from pivotkit-server ([#291](https://github.com/eizedev/pivotkit/issues/291)).
- The output directory and `--check-config` follow pivotkit-server's: reports and drafts are named
  `<name>.pivotkit-out.<format>`, a full directory deletes its oldest reports (never drafts), `output.maxMb`, `NO_OUTPUT` with a hint for a directory the server
  cannot write, and a warning for a policy rule that names no column
  ([#269](https://github.com/eizedev/pivotkit/issues/269), [#288](https://github.com/eizedev/pivotkit/issues/288),
  [#297](https://github.com/eizedev/pivotkit/issues/297), [#298](https://github.com/eizedev/pivotkit/issues/298)).

### Fixed

- `create_link` and `draft_schedule` given a `layout` answer with one short error that says to make
  the view with `validate_view` first, instead of the input schema's list of what is missing;
  `draft_schedule` with a `layout` that also lacks schedule fields still lists those fields first
  ([#303](https://github.com/eizedev/pivotkit/issues/303)).
- The HTTP server's connection limits, request targets, start-time token checks and issuer
  metadata refresh follow pivotkit-server's ([#289](https://github.com/eizedev/pivotkit/issues/289),
  [#299](https://github.com/eizedev/pivotkit/issues/299), [#271](https://github.com/eizedev/pivotkit/issues/271)).
- `render_view` says `noRowsKept` when the filters of a view of shown fields keep no rows, and
  `suggest_view` reads no span or counts the policy keeps back (pivotkit-server's,
  [#302](https://github.com/eizedev/pivotkit/issues/302), [#296](https://github.com/eizedev/pivotkit/issues/296)).

## [0.1.0] - 2026-11-14

First release.

### Added

- The tool `suggest_view`, and a `layout` (a view by field names) for `validate_view` and
  `render_view`; the skill names both ([#253](https://github.com/eizedev/pivotkit/issues/253)).
- The MCP server `pivotkit-mcp` ([#165](https://github.com/eizedev/pivotkit/issues/165), step 3):
  the tools `list_sources`, `describe_source`, `get_view_guide`, `validate_view`, `describe_view`,
  `render_view`, `create_link` and `draft_schedule` from pivotkit-report's operation table, over
  stdio and Streamable HTTP (the official SDK v2: protocol 2026-07-28 and the 2025 era).
- Sources by id from the operator's configuration, or `file:` paths inside allowed directories (real
  path, no hard links, one answer for a missing or outside file).
- The exposure policy per field: `show`, `summary` (default) and `hide`; results that touch a field
  the model may not see are written to a file with their shape withheld.
- Reports computed in worker threads with memory and time limits (`compute`), written as new files
  into the output directory, never replacing one.
- HTTP: Host and Origin checks, a quick-start page at `/`, `/healthz`; authentication `none`, static
  tokens (named, with scopes) or OAuth 2.1 as a protected resource (RFC 9728 metadata, JWT access
  tokens checked against the issuer's keys, scopes per tool and source).
- The skill `pivotkit-reports`, served as MCP skills, the prompt `pivotkit_report` and the server's
  instructions, and installable as a Claude Code plugin.
- `--check-config` prints what the server would expose (sources, fields by level, files, output,
  auth, token scopes no source names) and exits 1 when a file or directory it names is missing.
- `pivotkit-mcp/policy`: the exposure policy for another front end over the same sources.
- Built on `pivotkit-server`, which holds what the MCP server and the REST service share (options,
  sources, policy, workers, output, sign-in); `pivotkit-mcp/policy` is `pivotkit-server/policy`
  ([#268](https://github.com/eizedev/pivotkit/issues/268)). Policy profiles per token, OAuth client or
  scope apply to the tools too.
- On SIGTERM the HTTP server lets running requests finish (`http.graceMs`, 25 seconds by default);
  two `Authorization` headers are refused, also when node:http would keep only the first; an input
  nested deeper than 64 levels is `INVALID_INPUT` before it reaches a worker.

[Unreleased]: https://github.com/eizedev/pivotkit/compare/pivotkit-mcp@0.17.0...HEAD
[0.17.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-mcp@0.16.0...pivotkit-mcp@0.17.0
[0.16.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-mcp@0.15.0...pivotkit-mcp@0.16.0
[0.15.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-mcp@0.14.0...pivotkit-mcp@0.15.0
[0.14.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-mcp@0.13.1...pivotkit-mcp@0.14.0
[0.13.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-mcp@0.13.0...pivotkit-mcp@0.13.1
[0.13.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-mcp@0.12.0...pivotkit-mcp@0.13.0
[0.12.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-mcp@0.11.2...pivotkit-mcp@0.12.0
[0.11.2]: https://github.com/eizedev/pivotkit/compare/pivotkit-mcp@0.11.1...pivotkit-mcp@0.11.2
[0.11.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-mcp@0.11.0...pivotkit-mcp@0.11.1
[0.11.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-mcp@0.10.1...pivotkit-mcp@0.11.0
[0.10.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-mcp@0.10.0...pivotkit-mcp@0.10.1
[0.10.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-mcp@0.9.0...pivotkit-mcp@0.10.0
[0.9.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-mcp@0.8.0...pivotkit-mcp@0.9.0
[0.8.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-mcp@0.7.1...pivotkit-mcp@0.8.0
[0.7.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-mcp@0.7.0...pivotkit-mcp@0.7.1
[0.7.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-mcp@0.6.0...pivotkit-mcp@0.7.0
[0.6.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-mcp@0.5.0...pivotkit-mcp@0.6.0
[0.5.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-mcp@0.4.0...pivotkit-mcp@0.5.0
[0.4.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-mcp@0.3.2...pivotkit-mcp@0.4.0
[0.3.2]: https://github.com/eizedev/pivotkit/compare/pivotkit-mcp@0.3.1...pivotkit-mcp@0.3.2
[0.3.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-mcp@0.3.0...pivotkit-mcp@0.3.1
[0.3.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-mcp@0.2.0...pivotkit-mcp@0.3.0
[0.2.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-mcp@0.1.1...pivotkit-mcp@0.2.0
[0.1.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-mcp@0.1.0...pivotkit-mcp@0.1.1
[0.1.0]: https://github.com/eizedev/pivotkit/releases/tag/pivotkit-mcp@0.1.0
