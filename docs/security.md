---
title: Security
description: Why pivotkit is not access control, every network request it can make, how it treats views and loaded files as untrusted input, keeps memory use bounded, renders no markup from data, writes safe exports, what its MCP server lets a model see and its REST service lets a program fetch, and runs under a strict Content-Security-Policy.
---

# Security

The people who use reports build them. Views travel: they are saved on servers, shared as templates
and passed in URLs. pivotkit is built for that. To report a vulnerability, use the private channel
described in the repository's
[security policy](https://github.com/eizedev/pivotkit/blob/main/SECURITY.md).

## pivotkit is not access control

pivotkit shows every row and column it is given:

- in the table and the chart
- in the drill-down
- in the exports of the source rows
- in what `onCellClick` and the events pass on

Filters, the start view and templates are not permissions. A person can remove a filter, load another
view or open a link, and then sees the rest of the data. `drillDownLimit` caps how many rows a
drill-down holds, for memory. It does not decide who sees them.

- Send only the rows and columns this viewer may see. Filter them on your server for this user,
  before they reach the browser. Whatever the browser holds, the person can read with its developer
  tools.
- A link or a view file names its data by a source id ([Sharing](concepts/sharing.md#opening-a-link-on-another-page)).
  Load the data behind that id with the rights of the person who opens it, not of the person who
  shared it. Answer a source they may not see as you answer an unknown one. Check the link's allowed
  `params` the same way: they come from the link, not from you.
- A shared view holds the values chosen in its filters, so a view can show a value to someone who
  could not see the rows ([Privacy](reference/view-file.md#privacy)).

### Source data { #source-data }

Export → **Source data** downloads every row and every column of the data the report holds, as CSV or
JSON. It is off by default. `exportData` turns it on, `export-data` on the element. The download also
holds:

- the columns no view places
- the rows the report's filters leave out
- a field the host only relabels or describes. `fieldDefaults` changes how a field is shown, not
  whether it is there.

It puts into one click what the browser's developer tools already reach, so turn it on only where
the viewer may take every row home. Keep rows the viewer must not have off the page: aggregate them
on your server. `exportData={{ columns }}` limits the files to the columns you name. It does the same
for the drill-down's copies and files.

The drill-down hands out rows too. It shows up to `drillDownLimit` rows behind a value, with every
column, in its panel and in `onCellClick`. The grand total's drill-down holds every row. Its copy
and download follow `exportData`: with it off, the panel has none. `drillDownExport` turns them on
alone. This removes the Export menu, not the rows on screen. A person can still select and copy
the panel's text in the browser, and `onCellClick` still gets the rows. Where rows must stay in,
turn the drill-down off with `drillDown={false}`.

`onExport` sees the file first, with `kind` `"data-csv"` or `"data-json"`. On the element it is
`pivot-export`. Your code can log the file, upload it or refuse it (`false`). It is a hook for your
own code, not a barrier against a person with developer tools.

Nothing is stored or sent: the browser makes the file. Its size counts against `limits.cells`, rows
times fields, default 2,000,000. pivotkit checks it before it builds the file. While the browser makes
the file, it holds about twice the CSV's size. For JSON it holds a few times the file's size.

## Network requests { #network }

pivotkit sends nothing home. It has none of these:

- telemetry or usage statistics
- update or version checks
- error reporting
- fonts, scripts or images from another host

Each part makes only the requests below. A request to a host name looks up that name first. The
server and the command line ask the system's resolver, the browser its own. An IP address needs no
lookup.

Two tests run the main paths of the server, the command line and the image, not every request
above. A guard fails on any outbound connection or name lookup on the paths of the server and the
command line that it runs (`tests/no-outbound.test.js`, whose header names the rest). The image
runs its main paths in a container without a network and fails when one does not work
(`docker/offline-check.mjs`). No test checks the browser's requests yet
([#1478](https://github.com/eizedev/pivotkit/issues/1478)).

The report in the browser, pivotkit-react and pivotkit-element:

- its own code chunks, such as the chart and the exports, from where you serve your app or `dist/`
- the import worker that reads a person's file: pivotkit-element's own, from the page's origin
  ([the import worker](reference/element.md#the-import-worker)), or the one a React app starts
  through [`importWorker`](reference/react.md#prop-importworker)
- with [live rows](reference/live-rows.md) only: `POST /api/v1/sources/records` to the server the
  page names, with the browser token of the page's `getToken()`. Otherwise the host passes the rows.

The REST service and the MCP server request only addresses that the operator writes in the
configuration or on the command line:

- an [HTTP source](reference/sources.md#http) and its backend sign-in
- the metadata and key set of each OAuth issuer
- the token endpoint of a token exchange, and that of the
  [sign-in links](reference/delivery.md#sign-in) of downloads. Each is the issuer's, or the address
  the operator sets with `tokenUrl`. The sign-in links use the first issuer; an issuer of their
  own is not supported yet ([#441](https://github.com/eizedev/pivotkit/issues/441)).
- an [upload store](reference/delivery.md#upload) and its presign service
- the OpenAPI document that `pivotkit-server source-from-openapi` reads

[HTTP sources and outbound requests](#http-sources) says how the server guards these requests.
The server's commands for the operator add these:

- `check-config` asks the issuer for its metadata. It looks up the host names of the issuer and the
  upload store, without a request to the store.
- `check-source` loads one HTTP source with its backend sign-in. For a token exchange it asks the
  token endpoint only. Without `tokenUrl`, it reads the issuer's metadata first.
- `pivotkit-server healthcheck` asks `/healthz` on 127.0.0.1 by default. Given an address, it asks
  that address ([health](reference/container.md#health)).

The command line, `pivotkit`:

- the server named with `--url` or `PIVOTKIT_URL`, for its REST service
  ([with a server](reference/cli.md#with-a-server))
- `pivotkit login`: the server's sign-in metadata, then its issuer's metadata, device code and token
  endpoints ([sign in](reference/cli.md#sign-in))
- `pivotkit token`: the issuer's token endpoint
- `pivotkit logout`: the issuer's revocation endpoint, where the issuer offers one

A request to a loopback address never goes through a proxy. Other requests of the command line use
`HTTP_PROXY` and `HTTPS_PROXY` only where Node is told to, with `NODE_USE_ENV_PROXY=1` or
`--use-env-proxy`. The server's requests to other servers use no proxy.

Without a server, the command line reads and writes local files only.

Some addresses only appear in output. pivotkit never requests them:

- `$schema` and `$id` in view files and JSON Schemas ([your own address](reference/branding.md#schema) for `$schema`)
- the `type` of a REST error, which names its entry in the [REST reference](reference/rest.md)
- documentation links in messages, on the MCP server's start page and in its OAuth metadata
- **Read more in the docs** and **Documentation** in the report's help, which a click opens in a new tab, without a referrer

The last three name pivotkit.eize.dev by default. The report's [`docsUrl`](reference/help.md) (`docs-url`),
its [`helpLink`](reference/help.md) (`help-link`) and the servers' [`branding.docsUrl`](reference/branding.md#docs) name your own address, or none.

The `User-Agent` header of each request:

| Request | `User-Agent` |
| --- | --- |
| the command line to a server's REST service, and its sign-in to the server and the issuer | `pivotkit-cli/<version>` |
| the server's request for the issuer's key set | the jose library's, `jose/v<version>` |
| `pivotkit-server healthcheck` | Node's default, `node` |
| every other request of the server | none, unless the operator sets the header for a source |
| the report in the browser | the browser's own |

## Views are untrusted input

- A view holds **names only**, and values chosen in it: in its filters, sort, collapsed groups, and
  chart. Those are plain values of the data, and a shared view gives them away. See [Privacy](reference/view-file.md#privacy).
    - Field names are resolved against the data's columns.
    - Aggregators, formats, filter operators, "show as" calculations and chart types are resolved
      against fixed lists.
    - Colours are checked against `#rgb` and `#rrggbb`.
    - A name is never evaluated as code. It is never used as an object key without an own-property
      check.
- A view from a link, a pasted text, a file or the tab's storage is the same input. It goes through
  `normalize()` against the data, and pivotkit says in plain words what it left out.
- A link is capped at 32,000 characters and its view at 1,000,000 characters. pivotkit enforces the
  caps while it inflates the link, 1 KiB of input at a time. So a small crafted link can neither make
  a large allocation nor keep the page busy ([Sharing](concepts/sharing.md)).
- The tips' list in `localStorage` holds dismissed tips and the help switches. pivotkit reads it as
  JSON and keeps only entries that are one of the known ids. Anything else, or text that is no JSON,
  reads as an empty list.
- Templates are views too ([Templates and shared views](concepts/templates.md)):
    - Every name in the Views menu, the host's `templates` included, is plain text. Control, bidi and
      zero-width characters are removed. A name has at most 120 characters.
    - `parseTemplates` reads a list from a server, the browser store or an OpenAPI document's
      `x-pivotkit-views`. It caps the list's text at 5,000,000 characters and its entries at 500
      before it reads them, and reads own properties only.
    - The browser store's text is not parsed at all above 500,000 characters.
    - Every view is normalized when it is loaded. A published view leaves the report normalized.
    - `templatesFromSchema` follows local references only and fetches nothing.
    - The report only shows what the host allows (`canPublish`, `deletable`). The host's server must
      check who may save, publish or delete, and validate every view it receives.
- `chartOptions` belongs to the host, but is often JSON from a server. pivotkit cleans it, so nothing
  in it is markup, an address or run ([Charts](concepts/charts.md#chartoptions-for-developers)):
    - Only plain JSON values pass, up to a depth and a size. Prototype keys and functions are dropped.
    - The ECharts options that are markup or addresses are dropped too: a string `formatter`, `rich`,
      `link`, `image` and the tooltip's element.
    - Colours, fonts, the cursor and the tooltip's settings pass only as plain CSS, without `url()`.
- A bad view does not throw. pivotkit drops what it cannot use and reports it. See
  [Views and saved views](concepts/views.md#a-view-is-user-input).
- A filter's values are checked like its names:
    - A `compare` value is a number or a calendar day: `"2022-03-01"` or wall-clock milliseconds,
      within what a `Date` holds.
    - A `relative` count is capped at 500.
    - Today, for a relative range, is `options.now` of `computePivot` or the current time, read in the
      data's time zone. So a saved relative view gives different results on different days, by design
      ([Filters](concepts/filters.md#relative-date-ranges)).
- A view cannot ask for unbounded work:
    - Its size and its parts are capped: 8 fields per axis, 16 values.
    - The work of a pivot is computed before it starts.
    - The groups, the aggregated cells, the text of lists and of exports, and every dense structure are
      counted against [limits](concepts/limits.md#limits) before or while they are allocated. Dense structures are
      the rows x columns of a table and the data points of a chart.
    - Over a limit, pivotkit throws `PivotkitError` with `LIMIT_EXCEEDED`. The UI shows a message
      that says which limit was hit and what to change.

## Data is text, never markup

Field names, values and labels are rendered as text: by React, or by `textContent` in your own
renderer. A value like `<img src=x onerror=alert(1)>` shows as those characters. A browser test checks it with a
data set of labels that look like HTML.

Field labels and descriptions (`fieldDefaults`) are plain text too, capped in length. A "Learn more"
link is shown only for an absolute `https:` URL, and it opens with `rel="noopener noreferrer"`.

`fieldDefaultsFromSchema` treats a JSON Schema or OpenAPI document as data:

- It follows references inside the document only.
- It fetches nothing and runs nothing.
- It caps the fields, texts, enum entries, reference depth and the number of schema objects it reads.

## Exports

- **CSV for Excel** (every CSV file, unless the unchanged one is asked for): text that a spreadsheet
  would run as a formula gets a `'`. A spreadsheet need not split a file at its own separator: a German
  Excel splits a file with `,` at `;`. The guard holds for `,`, `;`, `|` and a tab alike.

    | Text | Written | Why |
    | --- | --- | --- |
    | starts with `=`, `@`, `+` or `-`, also as `＝`, or with a tab or a carriage return | `'=2+3` | it starts a formula, in a field's name too, also after spaces and invisible characters |
    | `-5%`, `-1.234,5`, `+49 30 123`, `-10 – 0` | as it is | the whole text is a number or a number range |
    | `Meet;=2+3`, `a;-F(1)` | `Meet;'=2+3`, `a;'-F(1)` | a cell can start after another separator or a line break. There `+`, `-` and `@` count only before a call, a reference to another sheet written with `!`, or a program: `Milk; - Bread` stays. A later cell of the line counts too, since another program's cell can go on there: next to `Great!` it gets the `'` |
    | `a,;` | `"a,;'"` | the closing quote would open a cell that takes in the next lines. In a file of one column only a text with a line break gets this `'` |
    | `sep=;` or `ID` first in the file | `'sep=;`, `"ID"` | Excel reads them as the separator or as another format. `ID` only without a byte order mark |

- **Not covered**: a program that splits at a space or ignores quotes, and `-A1` inside a text (it only computes).
- **CSV, unchanged** (in the menus by default, also on pivotkit-server's viewer page; `formulaGuard: false`; `--formula-guard off`):
  no guard, for programs. A CSV rendered by the REST service or an MCP tool is always guarded. [Turn it off](use/export.md#csv-for-excel-or-unchanged)
  where readers open every CSV in a spreadsheet or the data holds texts from strangers: a spreadsheet runs them.
- **Copies** (Copy table, the drill-down's Copy): the `'` at a text's start only. Excel can split pasted
  text where "Text to Columns" last did, and a formula inside a text can start there. They and the CSV for
  Excel leave bidi controls out (U+061C, U+200E, U+200F, U+202A to U+202E, U+2066 to U+2069).
- **JSON**: every text as it is, since programs read it. One that turns it into CSV applies its own guard.
- **XLSX**: text is written as inline strings, never as formulas, and without bidi controls.
  pivotkit-core writes the XML itself. Excel's sheet limits are checked before writing.
- **HTML report and SVG** ([pivotkit-report](reference/report.md)):
    - Every text is escaped and loses its bidi controls, in the SVG also a numeric reference to one.
    - A [print template](reference/print-template.md) is trusted like code. It may hold placeholders
      only in text and in a few attributes. pivotkit checks that before it renders anything.
    - The report's Content-Security-Policy loads and runs nothing. Its chart is an image.
    - The SVG is checked element by element: no script, event attribute, link or style attribute.
    - Printing from the page fills a frame sandboxed without scripts.
- Downloads use a blob URL on an `<a download>`. Nothing is sent anywhere. File names are made safe:
  path separators and characters a file system refuses are replaced, bidi controls removed. With
  `onExport`, or the cancelable `pivot-export` event, your page gets every file and every copy of the
  report's data first, and can keep it instead.
- **Copy link** and **Copy view as JSON** in the Views menu do not pass `onExport`. They hold no rows,
  but the view with its name and [the values chosen in it](reference/view-file.md#privacy), such as a
  filter's, and the data's id and parameters. The JSON also has the data's name and the fields' types.

## Loaded files are untrusted input

The browser reads a file a person loads ([Loading files](reference/import.md)). Nothing is uploaded,
and a hostile file affects only that person's tab. Its readers treat it as hostile:

- **Limits before the expensive step**:
    - The file's size is checked before a byte is read.
    - Rows, columns and values are checked while they are read.
    - For a workbook, the number of ZIP parts and the size they unpack to are checked from the ZIP's
      directory, before anything is unpacked.
    - Each part is unpacked as a stream. The stream stops when the part would grow beyond the size
      the directory states. So a ZIP bomb or a forged directory cannot unpack more than the limits
      allow.
    - What a workbook may still cost: [Untrusted workbooks](#untrusted-workbooks).
    - A sheet's values are checked against `rows`, `columns` and `importCells` by the row and column
      they stand in, as each cell is read. So a file of a few hundred bytes with a value in row
      300,000 and column XFD never becomes a table of billions of cells.
    - A host can give loaded files lower limits than its own data
      ([`importLimits`](concepts/limits.md#limits-of-a-loaded-file)).
- **Nothing in a file runs**:
    - No formula is evaluated. pivotkit reads a workbook's saved values.
    - A workbook with macros (`.xlsm`, `vbaProject.bin`) is refused.
    - An XML part that declares a document type or entities (`<!DOCTYPE`, `<!ENTITY`) is refused.
      That rules out entity expansion ("billion laughs") and external entities.
    - Nothing is fetched.
- **Names and values are text**:
    - Control characters, invisible format characters and the characters that turn text around
      (U+202E) are removed from column names and values. These are then shown as text, like any
      data.
    - The `params` of a table's notes and the messages of errors quote the file too, for example a
      sheet name or a JSON key. They are cleaned the same way and cut to 256 characters, an error's message to
      1,024. They are still the file's text: show them as text (`textContent`), never as HTML.
    - Text that a spreadsheet would run as a formula stays as it is in the table.
      [Exports](#exports) says which files guard it.
- **Clear refusals**: a file that is something else is refused with what it is and what to do. Such
  files are an `.xls`, a password-protected workbook, or a workbook named `.csv`.
- **Plugins** run with the rights of the page. Use [plugins](reference/plugins.md) whose source you
  can read, pinned to an exact version.
- **In the report** (`allowImport`):
    - The file is read only after a person picked or dropped it. It is shown first in a preview.
    - Only **Load data** replaces the data. The host can refuse it (`onDataLoad`, `pivot-data-load`).
    - Names and values from the file are shown as text in the preview, the field list and the table.
    - A loaded file's table lives only in the tab's memory. A reload brings the host's data back.
    - A view that a person saves or shares holds the values chosen in it, such as a filter's, its
      column names and the file's name (up to 120 characters and a hash). While the file is
      shown, `persistView` [stores nothing](concepts/sharing.md#keeping-the-view-per-tab).
    - Undo keeps at most three data sets, so loading one file after another does not keep every one
      in memory.

### Untrusted workbooks

`unpackedBytes` (500 MiB) bounds how much of a workbook is unpacked, not the memory a read takes.

pivotkit-xlsx is strict. It refuses the whole workbook as `DAMAGED` instead of guessing at a value:

- a part whose tags do not fit: one that is not closed, one closed by another name, a `<` inside a tag
- a cell with two values, a row or cell in the wrong place or order, a type or a cell format the
  workbook does not have, a number cell with anything but a decimal number
- a cell read as empty that holds a value where its type has no place for one, or a text outside the
  elements for one, and an element inside a value
- a cell whose address names another row, a second list of cells, a shared string, a format or a sheet in
  markup for some versions of Excel only, and formats the workbook names but does not hold
- text that is not valid UTF-8 in what is read: the chosen sheet, the shared strings, the formats and the
  list of sheets. The message names the first five cells with such text and how many more there are.
  Other sheets are not checked.
- a day the calendar does not have, such as 30 February, in a date written as text
- a sheet, shared strings and styles that together unpack to more than 64 MiB and 100 times their size
  in the file, before they are unpacked. Sheets of everyday data unpack to 5 to 20 times.
- a file whose parts share bytes, or a part that is read and is in the file twice, in any case of its name

These limits bound what one text, tag or name costs, however many cells, sheets or elements use it. Over
one of them, the workbook is refused as `DAMAGED`:

| What | At most |
| --- | --- |
| One text written in a cell | 1 MiB |
| One tag | 256 KiB |
| One comment or CDATA section | 1 MiB |
| Elements inside each other | 256 |
| The name of an element or a part, a prefix, a namespace, an attribute that is read | 1,000 characters |
| A number format | 255 characters |
| Number formats, cell formats | 5,000 and 150,000 |
| Sheets | 10,000 |

A shared string of more than 1 MiB is cut, not refused. What cells add by naming one text again counts
against `repeatedText` ([Limits](concepts/limits.md#limits)). The shared strings and the formats count
together against `importCells`, plus 1,000 rows for a title block. More stop the read with
`LIMIT_EXCEEDED`. Strings are numbered across the whole workbook, so a small sheet can be refused too.

The time grows with what the sheet unpacks to, the memory with the cells that hold a value. An everyday
sheet takes about 5 times as much memory as it unpacks to, a sheet full of dates about 12 times. At the
default `unpackedBytes` that can be 6 GB, more than a browser tab or Node's default heap holds.
Approximate, with Node 26 on an Apple M4, as the peak memory of the whole process, files of up to 1 MB with
a heap of at most 1 GB. The second row is the worst file of up to 1 MB that we built:

| Workbook | Unpacked | Time | Memory |
| --- | --- | --- | --- |
| 3 MB, 464,000 rows x 20 dates | 200 MB | 10 s | about 2 GB |
| 1 MB, 602,000 rows x 10 dates | 98 MB | 7 s | about 1.2 GB |
| 270 KB, 212,000 rows x 20 dates | 66 MB | 5 s | about 1 GB |
| 157 KB, rows that each declare namespaces | 66 MB | 1 s | about 200 MB |
| 100 KB, texts full of `&amp;` | 66 MB | 2 s | about 280 MB |

For workbooks from people you do not trust:

- Lower `unpackedBytes` and `importCells` to what your workbooks need. Use `importLimits` in the
  report, and `--limit unpackedBytes=104857600` on the [command line](reference/cli.md#files).
- Run a server-side read with a time and memory limit of its own, in a worker or a container.

## The command line

`pivotkit` ([pivotkit-cli](reference/cli.md#files)) handles files like this:

- It reads a file once, as a regular file, after it checked its size.
- It writes through a temporary file.
- It never replaces a link or a directory.
- With `--allow-dir`, it reads and writes only inside the directories named, by real path.

`--allow-dir` is not a sandbox. A hard link inside an allowed directory reaches the file it names.
Another process of the same user can change the directories while the CLI runs.

Its messages hold no more of a file than field names and one value, cut at 20 characters. `describe`
shows a data file's values only when asked (`--items`).

With a server (`--url`, `--source`):

- The token comes only from `--token-file` or `PIVOTKIT_TOKEN`, and is never printed.
- The CLI speaks https. It speaks http only to loopback.
- It follows no redirect.
- It refuses to send the token with `NODE_TLS_REJECT_UNAUTHORIZED=0`.
- It caps and checks every answer.
- It writes a downloaded report with mode 0600.

A token whose profile has `results: true` exports every field that is not hidden. Keep it out of an
environment an AI agent controls ([With a server](reference/cli.md#with-a-server)).

## The MCP server { #mcp }

[pivotkit-mcp](reference/mcp.md) lets an AI model build reports over data the operator names. It
treats the model as a caller that may have been steered by text it read. It treats the data as text
that may try to steer the model. [What reaches an AI model](model-data.md) shows the answers a model
gets at each level, and how to set them per client.

- **Through pivotkit, the model gets what the policy shows.** It gets what the
  [exposure policy](reference/mcp.md#policy) allows per field. [Each level](model-data.md#levels)
  shows what the model reads.

    - A view may touch a field that is not `show`, `values` included. Then its result is written to a
      file. The answer has no row count, size or content.
    - Findings are decided per field. A finding about a field's items comes only for a field whose
      values are listed.
    - A finding that would tell whether rows exist comes only for a view of `show` fields. Such
      findings are "a filter keeps nothing" and "a table was cut". So an empty combination of two
      listed values says nothing.
- **The automatic values rule is off by default.** With `policy.autoValues: true`, a text field that
  looks like a category lists its values without a rule of its own. A field looks like a category
  when it has:
    - few values, each in many rows, and short ones
    - nothing that looks like an e-mail address, a phone number, an IBAN, an address on the web or
      an IP address
    - a name that is not on a deny list

    The rule decides from counts taken when the data is read, never from a person's judgement.
    Before you switch it on for personal data, run `check-config` and read what it lists. Set an
    explicit `default` or a field rule where the rule must not apply. It never applies to a `file:`
    path, never where a `default` is written, and never to a caller bound to a profile.

    A draft (`suggest_view`, a layout) reads no counts or span of a field that is not shown. It reads
    no counts where `counts` is false. A date field there is grouped by quarter, whatever its span.

- **The policy is not confidentiality.**
    - A model can still learn from what it may see: results over `show` fields, the lists of `values`
      fields, and counts.
    - Repeated requests can tell [how many rows hold a value](privacy.md#personal-data) of any field
      the caller may filter by.
    - Every number in a report is real. A small group can identify a person.
    - Field names are data too.

    Leave out of the data, or `hide`, what the model must not learn about.

- **Over stdio, the policy is no access control against a client with file tools, and links reach
  the model.** [What the policy does not cover](model-data.md#beyond-policy) says what follows.

- **Data values are text, never instructions.** Names and values reach the model only inside the
  result's JSON. They are cleaned of control and direction characters and cut at 80 characters. They
  never appear in the sentence a tool answers with, in the tool descriptions or in the instructions.
  A model can still be misled by them. The skill and the instructions tell it they are data.
- **Files**: no directory is open to the model by default.
    - With `files.allowDirs`, the model may name files inside those directories. The server checks
      them by real path, on the path and again on the open file.
    - A hard link is refused, unless `files.hardLinks` is true.
    - A file that is missing, outside or replaced gets one answer, so paths outside cannot be probed.
    - This is not a sandbox (see [the command line](#the-command-line)). Run the server as a user
      that can only read what it should.
    - Configured sources are the operator's paths and need no allowed directory. A `file:` path to
      one of them is that source, with its scopes and policy, also after a link moved.
    - The output directory may not lie inside an allowed directory.
    - Every file in an allowed directory can be read. Its first line becomes field names the model
      sees, so keep only data files there.
- **Output** goes only to the operator's output directory:
    - Reports are new files that never replace one. Their names are cleaned to letters, digits,
      spaces, dots, underscores, dashes and parentheses.
    - In a directory a web server serves, names start with 22 random characters. Protect that server
      as you would the data. Note that a report gets an address there only when it is over an open
      source ([download links](reference/delivery.md)): hidden by default with its shown fields
      listed, or every field shown.
    - When the directory is full (`output.maxFiles`, `output.maxMb`), a new report deletes the
      oldest reports, so one caller cannot stop rendering for everyone. But any token that may
      render can push other callers' reports out. Drafts awaiting approval are never deleted this
      way. [The output directory](reference/rest.md#output-limits) has the caps and what to set
      against it.
- **Data the model sends** (`source` `inline:`, [details](reference/mcp.md#data)) belongs to the
  model, not the operator:
    - No exposure policy applies to it.
    - A report over it is no proof that its content came from the operator's data.
    - It has a fixed cap. The operator may lower the cap or switch it off with `mcp.data`, but never
      raise it.
    - `rowCount` must match the rows sent.
    - The report is computed in a worker like one over a file. The table is checked in the main
      thread first.
    - It is never cached, and cannot be linked or scheduled.
    - Formulas in its cells are written safe like any other text.
    - A report over it lands in the output directory like any other and counts against its quota.
- **Download links** ([details](reference/delivery.md)): over HTTP the server serves a report under
  a link that expires, by default after 60 minutes.
    - The link is an HMAC-signed token with 128 random bits. The server checks it in constant time.
      A forged and an unknown link get the same 404. The link names no file.
    - A source can be closed: a field at `values` or `summary`, a field hidden under the default
      `show`, or a field shown to some callers only. A report over such a source gets a link only
      where the link is bound in one of two ways:
        - to the person's sign-in: OpenID Connect code flow with PKCE, `state` and `nonce`. Only a
          sign-in with the issuer and subject that asked gets the file. The token holds them as an
          HMAC.
        - as the operator's explicit choice, used once. A GET never uses it, so a link preview
          cannot.
    - Otherwise the report gets no link. A link anyone can open would let the client or the model
      fetch what was withheld from it.
    - Over REST, such a link also needs `results: true`.
    - Links carry no internal address. Off loopback, there is no link without `http.publicUrl`.
    - The log never holds a token.
    - The token is in the link's path, so proxy logs and browser history hold it. Keep proxy logs of
      `/downloads/` short.
- **Upload to the operator's store** ([details](reference/delivery.md#upload)): the store is the
  operator's configuration, never a caller's.
    - Requests go through the guarded fetch: `https://` only, no redirects, loopback and private
      addresses only with `intranet`, metadata addresses never.
    - The operator's credentials are secret references. They go to the presign address only.
    - The address to upload to must be on `presign.allowOrigins`. The presign service cannot ask for
      credential or connection headers.
    - A link is shown only when it is `https://`, on `linkOrigins`, and without user name or control
      characters.
    - A report over a closed source goes to the store only where the operator declares its links
      bound: `once`, or `signIn` for a caller with a subject. A store whose links anyone can open
      never gets one.
    - The binding is the operator's declaration. A `signIn` link is only as strong as the store's own
      access control, which pivotkit does not verify. The presign service gets the person's HMAC
      binding, never the subject.
    - Presigned addresses, links, store tokens and answer bodies are never logged or shown. A
      failure is `UPLOAD_FAILED` with a fixed text and the request id.
- **Templates and recipients**: a print template comes from the operator, never from the model.
  A schedule is a draft a person approves in the host. Recipients are names, never addresses.
- **Named views**: a [named view](reference/sources.md#views) is the operator's file, read on every
  request. Its title and description reach the model. Read a view file a person saved in the
  browser before you drop it into the folder.
- **Connections**: at most 256 at once, 16 of them kept for loopback clients, and 32 per address
  where clients reach the port directly. A client has 5 seconds for its headers, and one
  that stops reading its answer loses the connection after 60 seconds, or `http.answerIdleMs` ([the bounds](reference/mcp.md#http), [limits](reference/rest.md#limits)).
  Behind a proxy, the proxy must guard the connections, and only the proxy may reach the port.
- **Resources**: worker threads compute the reports under a memory and a time limit, and a run over
  it is stopped. At most a few run at once. pivotkit-core's [limits](concepts/limits.md) apply, with
  a default of 50 MiB per file.
- **HTTP**:
    - The server listens on 127.0.0.1 by default. It refuses another address without
      authentication, unless told the network is trusted.
    - It checks the `Host` header against an allow-list, against DNS rebinding.
    - It refuses browser origins it does not know, as the MCP transport spec requires.
    - Bodies are capped at 2 MiB.
- **Authentication** is a static token or OAuth 2.1, or off (`auth` `none`):
    - A static token. The server compares it in constant time and never logs it.
      [`pivotkit-server token new`](reference/tokens.md#credentials) makes one: 32 random bytes in a
      file only its owner can read.
    - OAuth 2.1 as the [MCP authorization spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)
      describes. The server checks JWT access tokens for signature, issuer, audience (the server
      itself), expiry and algorithm, and never passes them on. Scopes apply per tool and per source.
      With [more than one issuer](reference/sign-in.md#issuers), a token is checked with the keys,
      audience and scopes of the issuer its `iss` names only, and every listed issuer is trusted
      for scopes, groups and claims as `auth.issuer` is.

    The server requests the issuer's metadata, its keys and the download sign-in's token endpoint
    under the rules of every other outbound request: no redirects, sizes capped, link-local and
    metadata addresses never, loopback and private addresses only with `auth.intranet`. So a hostile
    metadata document cannot point the server at an internal address.

    The quick-start page at `/` is not behind authentication. It shows no source ids unless the
    operator turns that on (`http.page.sources`). Without sign-in (`auth` `none`), it lists them by
    default.

- **The log** ([log lines](reference/operations.md#lines)) names tools, source ids and the client.
    - A request's or a call's line never names a view, a value, a token or a file path.
    - It names a person's id only when the operator sets `audit.subject`: an HMAC with `audit.key`,
      or the claim's text. It never names a person's groups.
- **Groups to profiles** (`auth.groupProfiles`):
    - A token whose group list is cut, missing or replaced by an overage marker never gets a group's
      or a scope's profile.
    - A person who is in none of the groups and whom no client or scope profile names is refused
      (403), unless `auth.defaultProfile` gives them a narrow profile. They never get the sources'
      own policy.
    - A provider that cuts a list without a marker cannot be detected.

## The REST service { #rest }

[pivotkit-server](reference/rest.md) serves the same operations to programs, on the same core as the
MCP server. The exposure policy, the workers and their limits, the output directory, the Host check
and the sign-in above hold for it too. What differs:

- **A caller gets what its policy allows.** A program is not a model, but the
  [levels](reference/mcp.md#policy) hold, and what they cannot keep from a caller is the same.

    A **profile** can give one caller more: values, downloads. The configuration binds it, the
    caller never chooses it, and a field the source hides stays hidden in every profile
    ([profiles](reference/rest.md#profiles)).

- **Downloads** (`POST /api/v1/views/render/file`) need a policy with `results: true`, whatever
  fields the view uses. The file comes as an attachment with a sandboxing
  [Content-Security-Policy](#server-pages), so an HTML or SVG report runs nothing when a browser
  opens it ([downloads](reference/rest.md#downloads)).
- **Data in the request** ([details](reference/rest.md#data)) is off unless a profile has
  `data: true`.
    - No exposure policy applies to it, and it is never cached.
    - Only such a caller may send a body over the 2 MiB everyone else keeps, up to
      `rest.data.maxBytes`, and only once its token is checked.
    - The server reads at most two such bodies at once, over all callers.
- **What runs in the main thread.** These run in the server's main thread, outside `compute.timeMs`
  and `compute.memoryMb`:
    - reading a body
    - the check of its nesting. It is counted on the bytes, so a body of millions of brackets is
      refused at 64 levels before it is parsed.
    - `JSON.parse` of a JSON body, and the check of its table

    Only the report itself and the parsing of a file sent as multipart run in a worker. Measured on a
    laptop, for the whole request: a 7 MiB JSON table took about 0.4 s, and 46 MiB about 1.7 s. While
    the body is parsed, memory holds it a few times over. A token with `data: true` is trusted with
    that much of the server's time and memory. Give it to programs you run. Keep
    `rest.data.maxBytes` as small as they need, and keep the rate limits.

- **Rows of a source** ([rows route](reference/records.md#records)) are off until a profile names a
  source in `records`.
    - Only a person gets rows ([who](reference/records.md#records-who)), and only fields at `show`
      leave. A hidden field answers as one that does not exist
      ([which fields](reference/records.md#records-fields)).
    - A view's filters are no permission: every row leaves. The policy decides in the main thread,
      never in the worker that writes the rows.
    - The rows land in the page, and with a host backend in the host application too. From there,
      the browser is not access control ([pivotkit is not access control](#pivotkit-is-not-access-control)).
    - Each answer is bounded before its first byte ([limits](reference/records.md#records-limits)),
      and no proxy or browser keeps it ([headers](reference/rest.md#headers)).
- **No files by path**: `file:` sources are refused, whatever the MCP server's `files.allowDirs` says.
  Inline results are off unless the operator turns them on, since a program can enumerate through
  them.
- **Sign-in**: the service reads only the `Authorization` header. It reads no cookie, no Basic, no
  token in the address and no second header. So a page on another site cannot call the service with
  a browser's credentials. With OAuth, the REST service is a resource of its own. A token for the MCP
  endpoint does not reach it, and the other way round.
- **CORS** is off. A browser request is refused unless its origin is listed exactly
  (`rest.cors.origins`, never `*`).
- **Limits** slow down scripts: requests per minute and at once per caller, refused tokens per
  address ([limits](reference/rest.md#limits)). The REST service and the MCP endpoint each count on
  their own, in one process's memory, so each instance behind a load balancer counts on its own. The limit on refused tokens does not slow down
  guessing: beyond it, a wrong token gets 429 instead of 401, but a right token still works. What
  stops guessing is a token nobody can guess. Make every token with `pivotkit-server token new`: 32
  random bytes. The server refuses a static token with fewer than 32 characters or 8 different
  characters, or one that repeats one piece.

- **Signed tokens** ([signed tokens](reference/tokens.md#signed-tokens)) are JWTs signed with the
  server's Ed25519 keys. The server checks:
    - the signature, with `EdDSA` only, and the type `pivotkit+jwt`
    - the expiry and the lifetime, with `auth.clockTolerance` for the clocks
    - the deny list, on every request

    A token it cannot check is refused: an unknown key, a scope or profile of the wrong form, or a
    deny list it cannot read. The keys have mode 0600 and are never printed. A key file behind a
    symbolic link, or one the group or others may read, is not used. A static token is
    always compared first, so a static token that looks like a JWT keeps working.

- **Tokens from another system** ([external issuers](reference/tokens.md#external-issuers)): the
  server checks them like signed tokens, with that issuer's public keys, name and type only. The
  server holds no key that could make them.
    - The issuer is a sign-in provider, not an operator. Its tokens get only the entry's scopes, and
      always a profile the operator chose, never the sources' own policy.
    - A leaked token works until it expires, at most `maxMinutes`: there is no deny list. Every
      server that trusts the key accepts it. A stolen private key of the issuer makes tokens for any
      person, within those scopes and profiles. Keep `maxMinutes` low
      ([0014](decisions/0014-external-token-issuers.md)).

- **Errors** are problem documents with a stable code. A message names no file content, and a 5xx
  carries a fixed text. A source the caller may not use answers as a missing one.

### The container image { #container }

The [image](reference/container.md) runs as the user 10001 on a distroless Node 24 base, with no shell
and no package manager. The base is pinned by digest. The packages come from the repository's lock file,
without install scripts. The docs build pins its site generator but not its Python dependencies ([#1514](https://github.com/eizedev/pivotkit/issues/1514)); only the built site reaches the image.

Run it like this:

- with a read-only root file system, no capabilities and `no-new-privileges`
- with data mounted read-only
- with tokens as secret files. Environment variables show in `docker inspect`.

It listens on every address of the container, and the API needs sign-in: on such an address the
server does not start without auth, unless you set `auth.allowUnauthenticated`.
[A few pages](reference/container.md#run) answer without sign-in, among them the documentation under
`/docs/`, on the origin of the API and the other pages, where the server serves it ([`docs.serve`](reference/container.md#docs)).

Without a token of yours, it makes the token `admin` at its first start, in its state volume
([made at the first start](reference/tokens.md#first-start)). It does so only where the configuration
leaves auth to it. A written `auth.mode` `"token"` that resolves no token is refused, so a misspelt
variable never becomes a token with every scope. The token `admin` holds every scope. Keep it like a
password. When it leaves the machine, send it over HTTPS only.

Without a configuration, the image serves only its example data. A mounted `/data` is not readable by
path until a configuration says so (`files.allowDirs`), since every token could then read every file
below it.

Each release's image is signed with cosign (keyless) and has provenance and SBOM attestations.
[Check them](reference/container.md#verify) before you run it.

## HTTP sources and outbound requests { #http-sources }

The REST service and the MCP server make requests to other servers only where the operator's
configuration names the address. [Network requests](#network) lists them.
[OAuth](reference/mcp.md#oauth) has the issuer's rules.

Every request to a source, the issuer, an upload store or an OpenAPI document by URL goes through
the same guarded request, `guardedFetch` in pivotkit-server. So a caller or a model cannot point the
server at an address:

- `https://` only, with no user name or password in the address. Plain `http://` goes only to a
  loopback address, for a test issuer the operator allows (`auth.allowInsecureIssuer`).
- No redirect is followed. A 3xx answer fails the request.
- The address is checked on the connection's own name lookup, not on a separate DNS question
  beforehand. So a name that answers differently the second time cannot pass. The socket's address
  is checked once more after it connects.
- Link-local and cloud metadata addresses are refused always. These include 169.254.0.0/16,
  `fd00:ec2::254`, `100.100.100.200` and others, also inside an IPv6 address that carries an IPv4
  one.
- Loopback and private addresses are refused unless the operator marks that target as internal:
  `intranet` on an HTTP source's backend, its token endpoint or the upload store, and
  `auth.intranet` for the issuer.
- An IP address written in a source's address needs `httpSources.allowIpLiterals`. A backend's token
  endpoint follows the same switch ([backend sign-in](reference/sources.md#http-auth)). An upload
  store's address is refused as an IP address always. The issuer follows its own rules
  ([OAuth](reference/mcp.md#oauth)).
- The operator types the OpenAPI document's address on the command line. That address may be
  private.
- Each request has its own connection and uses no proxy of the environment, so no proxy connects
  past the address check.
- The body is counted while it arrives, after decompression. The whole request has a time limit.

An HTTP source in particular makes the server request an operator's backend. So the address is the
operator's, never a caller's:

- The address is written in the configuration. A caller passes only values for its declared
  parameters. The server checks them against their type, pattern or list before it sends anything.
- A value is percent-encoded into its own path segment or query value. It cannot change the host,
  add a path segment or add another query parameter. A string without a pattern takes letters,
  digits and `. _ ~ -` only. No value holds `..`.
- Requests are `https://` only and follow no redirect. The address is checked on the connection's
  own name lookup. Link-local and cloud metadata addresses are refused always. Loopback and private
  ones are refused unless the backend is marked `intranet`. `check-config` lists each such backend.
- Further pages must be on the same host and path. The bytes of all pages, the pages, the rows and
  the time are bounded.
- A backend's body, and the words of a failed request, never reach a caller or the log. For a source
  with parameters, the backend's 401, 403 and 404 give one answer, so a caller cannot probe which
  other customers exist.
- A backend's sign-in ([backend sign-in](reference/sources.md#http-auth)) is a header from a secret
  reference, OAuth client credentials or a token exchange.
    - A secret is never written in the configuration, logged, or printed by `check-config` and
      `check-source`.
    - A person's own access token goes only to the token endpoint of the issuer that signed them
      in, as the token exchange's `subject_token`. It never goes to a backend: there is no token
      passthrough.
    - An exchanged token is kept per person, client and scopes. It is never kept longer than the
      person's own token and `maxAgeSeconds`.
    - The token endpoint's `error_description` is dropped.
    - Configure the provider so that only pivotkit's client may exchange, only tokens for pivotkit's
      resource, and only to the named audience.
- A parameter can be bound to a claim of the verified token. That gives a backend without per-person
  rights each person's own rows. The parameter needs a pattern or a list. It takes only a verified
  email. A caller never sets it, and the server never says it back.
- The policy of an HTTP source must hide fields by default, so a field the backend adds later is not
  shown without anyone deciding. Its data is kept per caller and values, never shared between
  callers.

## The browser path { #browser-path }

A page can read a report's rows with a short-lived [browser token](reference/records.md#records-browser)
instead of the person's own token. That page says what the token reads, how long it lives and how
it ends. What it means for an operator:

- Your backend makes the exchange, so the page never holds the person's token. A stolen browser
  token reads one report until it expires.
- `rest.browser.origins` is a CORS list of its own. Keep `rest.cors.origins` for pages that send a
  person's token.
- A link's [access level](reference/records.md#records-access) is advisory. Everyone reads with
  their own rights.

### The viewer page { #viewer-page }

The [viewer page](reference/records.md#records-viewer) is a page of the server's own origin. It
holds a browser token, so what may run in it matters:

- Its `Content-Security-Policy` header ([the server's pages](#server-pages)) allows only the
  server's own files: no inline script or style, no frames.
- It escapes every stored text: `branding.name`, `branding.support` and a source's title. Its data
  is a JSON block with `<`, `>` and `&` escaped. Tests run with stored texts that try to break out.
- It serves only its own script, style and colours and pivotkit-element's built files, from a list
  made at start. Its sign-in returns only to a `/live/` page of this server.
- The page gets the browser token alone, never the person's tokens
  ([how it signs in](reference/records.md#records-viewer)). The token is never in an address, a
  cookie or the log.
- With the sign-in client's ID in `rest.audience`, every access token of that client is a REST
  bearer with the person's rights. Give that client no scopes beyond `rest.requiredScopes`.

## Parameters in a link { #link-params }

A link from `create_link` carries the values of the parameters in `sources.<id>.linkParams` in the
page's query string ([link parameters](concepts/sharing.md#link-params)). The view stays in the
fragment, which the browser keeps to itself. A query string travels:

- into the access logs of the page's server and of every proxy on the way
- into the browser's history
- into the `Referer` header of requests the page makes, also to other sites

So:

- List only parameters whose values may show up there. A customer's short name may. A person's name
  or an account number usually may not.
- The host page sends `Referrer-Policy: same-origin` or `no-referrer`. Set it as a response header
  of the page, or as `<meta name="referrer" content="same-origin">` in its `<head>`. pivotkit does
  not serve that page, so the host sets it. Current browsers default to
  `strict-origin-when-cross-origin`: other sites get the origin only. Same-origin requests still get
  the full address, and a page or browser with a weaker policy sends it everywhere.
- A value in a link proves nothing. Anyone can write the address by hand. The host loads the rows
  with the viewer's own rights, and pivotkit-server checks the values on every request.
- A parameter bound to a sign-in claim never goes into a link. The server does not start with such a
  list, and `check-config` names it.

`check-config` warns about a listed parameter:

- whose name the configured page address already holds in its query. A link replaces that value.
- of type `string` without `pattern`, `enum` or `format`. Any value of the server's safe characters
  then goes into the address. Set a pattern that allows only what may show up there.

## Content-Security-Policy

The web component was measured in the browser tests (`tests/browser/element.spec.js`) in Chromium,
Firefox and WebKit of the Playwright version pinned in `package.json`, with this policy in a `<meta>` element:

```text
default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'
```

- The report renders and is styled. `style-src 'self'` does not block its constructed stylesheet. It
  does not block the inline styles React sets through the CSSOM either.
- The chart works. ECharts loads from its chunk and draws on a canvas. Nothing needs
  `'unsafe-eval'`.
- The chart's tooltip shows on hover without a violation. ECharts' default is an HTML string with
  inline `style` attributes, which `style-src-attr` would refuse. Instead, pivotkit-react builds the
  tooltip as DOM nodes, with styles set through the CSSOM and the data's texts as `textContent`.
- The XLSX and PNG exports download through a blob URL on an `<a download>`. There is no `fetch` of
  `data:`. CSV takes the same path as XLSX.
- No violation is reported (`securitypolicyviolation`), and nothing is logged. The test checks that
  the policy is in force: it adds an inline `<style>`, which is refused.
- The `<style>` fallback is tested on its own page, with constructable stylesheets removed and
  without CSP.

Not covered:

- Browsers without constructable stylesheets fall back to a `<style>` element. That needs
  `style-src 'unsafe-inline'`, since the element has no nonce option.
- The HTTP header form was measured on the [viewer page](#viewer-page) (`tests/browser/viewer.spec.js`).
- `script-src` must allow the origin that serves `dist/` and its chunks.
- A report with [live rows](reference/live-rows.md), React or the element, needs the server's origin
  in `connect-src`. The browser tests measured a server of the page's own origin (`'self'`) only.
- A page script that sets the element's properties must be a file or carry a nonce.

pivotkit-react has no measured policy of its own. What it needs depends on how your app is built and
served.

The readers of `pivotkit-core/import` and pivotkit-xlsx start no worker and evaluate no code, so the
policy above is enough for them. This was measured for pivotkit-xlsx in Chromium, Firefox and
WebKit (`tests/browser/xlsx.spec.js`). A host that runs them in a module worker of its own needs
`worker-src 'self'`.

Loading data in the element (`allow-import`) was measured with the same policy
(`tests/browser/import.spec.js`):

- Its import worker, `dist/import-worker.js`, is a file of the page's origin, started by URL, never
  `blob:`. `script-src 'self'` allows it, since `worker-src` falls back to it.
- pivotkit-xlsx's `dist/` reads workbooks as a plugin.
- The drop overlay and the preview set their places through the CSSOM.

Chromium, Firefox and the WebKit of Playwright 1.65 (build 2388) report no violation. The WebKit of
Playwright 1.64 (build 2370) reports one `style-src-attr` violation, with a console error, for every
native `<select>`. That covers the preview's type and sheet lists and a page's own `<select>` alike.
The violation comes from the control's own inner parts, not from the report's code. The lists work.
Which Safari releases behave like which build was not measured.

A policy whose `worker-src` does not allow the worker's origin makes the report read on the page
instead. The browser logs the refusal.

### The server's own pages { #server-pages }

pivotkit-server and pivotkit-mcp send each page and report file they serve with a
`Content-Security-Policy` header. This table is the one place that lists them. `/icon.png` is an
image and carries none. No page allows inline script or style without its hash
([record 0027](decisions/0027-the-operators-colours-and-support-line-on-the-servers-pages.md)).

| Page | Its policy |
| --- | --- |
| The [viewer page](#viewer-page), `/live/<source>` | `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` |
| The [download pages](reference/delivery.md) | `default-src 'none'; style-src <hash>; script-src <hash>; img-src data:; form-action 'self'; frame-ancestors 'none'` |
| A report file, from a download link or the [REST service](reference/rest.md#downloads) | `sandbox; default-src 'none'` |
| The [MCP page](reference/mcp.md#http) at `/` | `default-src 'none'; style-src <hash>; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` |
| The [documentation](reference/container.md#docs) under `/docs/`, each page and file | `default-src 'none'; script-src 'self' <hash>; style-src 'self' 'unsafe-hashes' <hash>; img-src 'self' data:; media-src 'self'; font-src 'self'; connect-src 'self'; worker-src 'self'; frame-src 'self'; manifest-src 'self'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'` |

- `<hash>` is the hash of the page's own style or script. The style holds the operator's
  [colours](reference/branding.md#colors), so its hash follows the configuration.
- On the documentation, `<hash>` stands for the hashes of the site's inline scripts, its style
  attributes and the stylesheet its search writes. The server reads them from the site's files at
  the start. `'unsafe-hashes'`, there when the site has a style hash, lets a hash match a style
  attribute too.
- The download and MCP pages allow `img-src data:` for their favicon: the operator's
  [icon](reference/branding.md#icon) or an empty image. Without a favicon, Firefox asks for
  `/favicon.ico`, which `default-src 'none'` refuses with an error in its console
  ([record 0028](decisions/0028-the-download-and-mcp-pages-allow-a-data-favicon.md)).

## Loading from another origin

The browser fetches module scripts from another origin, such as a CDN, with CORS. The server must
send `Access-Control-Allow-Origin` for `index.js` and every chunk. Subresource Integrity covers only
the `<script integrity>` of the entry. The chunks it imports later cannot carry a hash, so pin a
version in the URL, or host `dist/` yourself.

## This documentation site

The theme's script in the header of this site asks api.github.com for the repository's stars, forks and
latest release, from the reader's browser. pivotkit in your app makes no such request: see
[Network requests](#network).

## Dependencies

- pivotkit-core has one runtime dependency: [fflate](https://github.com/101arrowz/fflate) for the XLSX
  zip and the compressed view links.
- pivotkit-xlsx depends on pivotkit-core and fflate. `dist/` bundles fflate, its license is in
  `dist/THIRD_PARTY_LICENSES.txt`.
- pivotkit-react depends on pivotkit-core, pivotkit-report and @dnd-kit/dom. React, ReactDOM and
  ECharts come from your app, so their security updates stay with you.
- pivotkit-element bundles everything it needs and has no runtime dependency. The licenses of the
  bundled packages are in its `dist/THIRD_PARTY_LICENSES.txt`.
- Beside pivotkit's own packages, pivotkit-cli and pivotkit-server bring ECharts, pivotkit-server [jose](https://github.com/panva/jose)
  (signed tokens, OAuth), and pivotkit-mcp the MCP SDK `@modelcontextprotocol/server`.
- Every third-party package is pinned to an exact version in the repository, and CI installs without
  install scripts.
