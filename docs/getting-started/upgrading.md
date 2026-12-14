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
follows that minor version's patches, and `latest` follows the release published last, which can be
a new minor version. Use the exact version or its digest in production, and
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
| A `fileName` that ends with the format's extension gets it once: `fileName="sales.csv"` downloads `sales.csv` from CSV (0.17.1: `sales.csv.csv`) and `sales.csv.xlsx` from Excel ([#1420](https://github.com/eizedev/pivotkit/issues/1420)) | your tests, scripts or `onExport` expect the doubled name | match the new name |
| pivotkit-react needs the next pivotkit-core: its exports import `withoutOwnExtension` | your page has no bundler and maps `pivotkit-core` with an import map | map the next pivotkit-core together with the next pivotkit-react |
| A result that fails to show says so in its place, with **Undo** and **Start over**: two new texts, `resultFailed` ("This result could not be shown.") and `resultFailedHint` | your `labels` give a language of your own | translate the two new ones, or they read in the locale's built-in language ([localisation](../reference/localisation.md#built-in-languages)) |

### From 0.17.0 to 0.17.1 { #from-0-17-0 }

A patch round: pivotkit-react and pivotkit-element 0.17.1, pivotkit-report, pivotkit-cli,
pivotkit-server and pivotkit-mcp 0.11.1, pivotkit-node 0.6.1. pivotkit-core and pivotkit-xlsx stay.
The table lists the changes that need an action. The packages' changelogs list the fixes.

| Change | Applies to you when | Action |
| --- | --- | --- |
| In pivotkit-report's operations, which pivotkit-server's REST service and MCP tools and pivotkit-mcp run, a report's name that ends with the extension of its format does not get it twice: data sent as `sales.csv` and written as CSV is stored as `sales.pivotkit-out.csv` and downloaded as `sales.csv` (0.17.0: `sales.csv.csv`). `render_view`'s `name` input says so in its description. The React export still adds it twice ([#1420](https://github.com/eizedev/pivotkit/issues/1420)) | you use pivotkit-mcp or pivotkit-server's MCP route with a client that keeps the tool list it read | reconnect the client once, so it reads the new description |
| pivotkit-server 0.11.1 takes pivotkit-element 0.17.1 for the [viewer page](../reference/records.md#records-viewer). Server 0.11.1 asks for 0.17.1, so npm does not keep pivotkit-element 0.17.0 next to it | you run pivotkit-server with pivotkit-element installed | update both together: `npm install pivotkit-server@0.11.1 pivotkit-element@0.17.1` |
| Start over, Data and Views keep their menus in **More**: Reset and New sit in the Start over level of More, under "‹ Back", not as two entries of their own. Two new texts, `atStartView` ("At the start view") and `noViewLoaded` ("No view loaded"), and the tips that point into More name the row ("Open More, then Start over, and choose Reset") | your tests open More's entries or select the default texts, or your `labels` give a language of your own | open the row's level first and match the new texts; translate the two new ones, or they read in the locale's built-in language ([localisation](../reference/localisation.md#built-in-languages)) |

### From 0.16 to 0.17 { #from-0-16 }

Every package moves one minor with this release, because pivotkit-core does: pivotkit-react and
pivotkit-element from 0.16 to 0.17, pivotkit-core from 0.14 to 0.15, pivotkit-server, pivotkit-mcp
and pivotkit-cli from 0.10 to 0.11, pivotkit-xlsx from 0.11 to 0.12, pivotkit-report from 0.10 to
0.11 and pivotkit-node from 0.5 to 0.6. The table lists the changes that need an action. The
packages' changelogs mark them **Breaking** and list the fixes.

| Change | Applies to you when | Action |
| --- | --- | --- |
| [Versions move together](#update) | you list pivotkit-core, pivotkit-report or pivotkit-xlsx yourself | update them to the release of pivotkit-react 0.17.0: core 0.15.0, report 0.11.0, xlsx 0.12.0 |
| pivotkit-react 0.17.0 needs pivotkit-core 0.15.0: its menus import `withoutExtension` and `sluggable` | your page has no bundler and maps `pivotkit-core` with an import map | map pivotkit-core 0.15.0 together with pivotkit-react 0.17.0; else every menu says "This menu could not be loaded." |
| pivotkit-mcp 0.11 needs pivotkit-server 0.11 | you run pivotkit-server and pivotkit-mcp | [update both in one command](#update-global) |
| pivotkit-server 0.11.0 takes pivotkit-element 0.17.0 for the [viewer page](../reference/records.md#records-viewer). Server 0.10.1 asks for 0.16, so npm refuses pivotkit-element 0.17.0 next to it | you run pivotkit-server with pivotkit-element installed | update both together: `npm install pivotkit-server@0.11.0 pivotkit-element@0.17.0` |
| A text field whose items are all month names or all day names, English or German, sorts in calendar order when the view does not sort it: "Jan, Feb, Mar" instead of "Feb, Jan, Mar". `encode()` gives the field the order as `order` in `schema.fields` ([month and day names](../concepts/filters.md#calendar-order)) | your data has such a field on Rows or Columns, and a CLI run, a server or MCP answer, an export or a test expects its A to Z order | to keep A to Z, give the field a sort in the view: `{ "field": "Month", "by": "label" }` |
| Such a field has a new key in `schema.fields`: `order`, its items in calendar order ([`encode`](../reference/core.md#encoderows-options)) | your code or a test compares `schema.fields` with a fixed value | expect the `order` key on month and day name fields |
| New and changed texts: a chip in Filters names what it keeps ("Year: 2025", "Country: 4 of 15", "Year: all", `filterKept` and `filterKeptAll`), the Fields drawer on a touch screen says how a finger drags (`fieldsTouchHint`), a chart that cannot load says so (`chartFailed`), and a field in calendar order says **Calendar order** (`sortCalendar` and `stateCalendar`) | your tests select the default texts, or your `labels` give a language of your own | match the new texts; translate the new ones, or they read in the locale's built-in language ([localisation](../reference/localisation.md#built-in-languages)) |
| The status notes are no live region any more: the newest note's text is read from a hidden `role="status"` of its own, an error's from a hidden `role="alert"` | your tests find a note through `role="status"` or `role="alert"` on the notes | find the note by its text, or read the announcement from those regions: they fill 100 ms after the note and empty after 8 seconds, so wait for the text |
| Download view names the file after a loaded file without its extension: `quarter.csv` gives `quarter.pivotkit.json`, not `quarter-csv.pivotkit.json` | your tests or scripts expect the old file name | match the new name |
| Top N, set on a field still in its default order, also sorts the items it keeps by the value it ranks by, and the view stores that sort | your tests or code read the view or the items' order after Top N is set | expect the sort, largest first |
| pivotkit-report's `render_view` drops an extension from the data's name only where `data()` returns `nameIsFile: true`. Data sent in a request keeps its name's dots (`Tickets.v2`) | your own front end runs pivotkit-report's operations and names the data by its file | return `nameIsFile: true` with such a name |
| pivotkit-server names a report without a `name` or `title` after a source's title or the sent data's name with its dots: a source titled `orders.v2` gives `orders.v2.pivotkit-out.csv` (was `orders.pivotkit-out.csv`), data sent as `sales.csv` and written as Excel gives `sales.csv.pivotkit-out.xlsx` (was `sales.pivotkit-out.xlsx`). A `file:` path still drops its extension | a script or link expects a report's old file name in the output directory | pass `name` with the render, or read the name from the answer's `output.name` |

## Older releases { #older }

The changes of 0.16 and earlier are in each package's changelog:
[pivotkit-react](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-react/CHANGELOG.md),
[pivotkit-server](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-server/CHANGELOG.md),
[pivotkit-mcp](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-mcp/CHANGELOG.md),
[pivotkit-cli](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-cli/CHANGELOG.md) and
the [other packages](https://github.com/eizedev/pivotkit/tree/main/packages). Read the entries marked
**Breaking** and the sections "Upgrading from" of every minor version from yours to the new one.
Earlier versions of this page have the details:
[0.16](https://github.com/eizedev/pivotkit/blob/a8f2486b91f82caddd2832949946f9414a2f8602/docs/getting-started/upgrading.md?plain=1#L124),
[0.15](https://github.com/eizedev/pivotkit/blob/13c2808af527572c077a2c83b56ff2c0bb5c5d44/docs/getting-started/upgrading.md?plain=1#L118),
[0.14](https://github.com/eizedev/pivotkit/blob/7b34f67e9055d36233bdcc02734954cfad420f7c/docs/getting-started/upgrading.md?plain=1#L118),
[0.13](https://github.com/eizedev/pivotkit/blob/bf53d3d1109513c224a00dffcbf3e19c2c6607fc/docs/getting-started/upgrading.md?plain=1#L118),
[0.12](https://github.com/eizedev/pivotkit/blob/e067be1fbab81946c7116ffda2aa2803ea52ed22/docs/getting-started/upgrading.md?plain=1#L118),
[0.11](https://github.com/eizedev/pivotkit/blob/fb7696cde3196b091ff25f2e068850aa0b00d572/docs/getting-started/upgrading.md?plain=1#L114),
[0.10](https://github.com/eizedev/pivotkit/blob/a1ff8bd8b3e91317d6fae46b074b87d019ebfcb9/docs/getting-started/upgrading.md?plain=1#L114),
[0.9](https://github.com/eizedev/pivotkit/blob/152bc7809fd41021a0650996f685e657cf1fbb89/docs/getting-started/upgrading.md#from-0-8-2)
and [0.4 to 0.8](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md).
