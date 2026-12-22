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
| A number item on Rows, on Columns, in a filter list or in a chart has the locale's decimal mark: `1234,5` in a German report, not `1234.5`. It stays ungrouped, so `2024` and `10115` do not change. List Unique writes `; ` between numbers there: `1; 1,5; 2`. The CSV, TSV, HTML and JSON exports write the same text. An Excel workbook keeps the item as a number. Saved views that name such an item as `1.5`, in a rule on the label or as a chart's hidden or coloured entry, work as before, in every language ([#1481](https://github.com/eizedev/pivotkit/issues/1481)) | the report has a locale with a decimal comma, and a script reads such items or the lists of List Unique from an export, or your page reads headings or labels from `toGrid()`, `toSeries()`, `fieldItems()` or a chart event | read the item with the comma and split such a list at `;`, or set the view's `formatting.locale` to `en-US`. In chart data, `storedName` and `storedCategories` hold the names with a dot. A `colorMap` may name an entry either way |
| The note `SEPARATOR` of a loaded file no longer has `params.name`, the English word for the separator. This holds for pivotkit-core's readers, `onDataLoad` and `pivot-data-load` ([#940](https://github.com/eizedev/pivotkit/issues/940)) | your own code reads `params.name` of this note | name the character in `params.separator` in your language, or show the note's English `message` |
| The import preview takes a separator's name from the new text `dataImport.separatorNames` ([#940](https://github.com/eizedev/pivotkit/issues/940)) | your `labels` are in a language of your own | add [`separatorNames`](../reference/localisation.md). Without it the names are English, as before |
| **Calendar order, reversed** in a field's menu writes a `custom` sort without `items` into the view ([#1410](https://github.com/eizedev/pivotkit/issues/1410)). The view version stays 2, but an earlier pivotkit takes such a sort for an error, `sortNoItems`. Its report shows the months forwards. Its server and MCP tools render no file and make no link or schedule of the view, and drop it as a configured saved view. Its CLI writes a file only with `--lenient`. The JSON Schemas of earlier releases refuse it too | a report with this release saves or shares views that an earlier server, MCP server, CLI or schema check reads, or your own code reads `items` of every `custom` sort | update the servers and the CLI before you save such views. In your code, read a sort without `items` as the field's own order |
| pivotkit-server, pivotkit-mcp over HTTP and `serveFetch` close the connection of a client that stops reading its answer for 60 seconds ([#1520](https://github.com/eizedev/pivotkit/issues/1520)) | people pause large downloads for longer or read over very slow networks, or a program stops reading a large answer for longer | set [`http.answerIdleMs`](../reference/mcp.md#http) to a longer time, or to `0` for no limit. A host of `serveFetch` sets [`limits.idleMs`](../reference/service-exports.md) |

### pivotkit-server and pivotkit-mcp: from 0.11 to 0.12 { #from-0-11 }

pivotkit-server and pivotkit-mcp move from 0.11 to 0.12. The other packages stay. The release
changes the container image and the pivotkit-element pivotkit-server takes. The table lists the changes that need an action. The [changelog](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-server/CHANGELOG.md) lists the others.

| Change | Applies to you when | Action |
| --- | --- | --- |
| The image runs on distroless Node 24 on Debian 13 (was Debian 12) | you build an image of your own `FROM` it and copy programs or libraries into it, or your scanner or policy expects Debian 12 | rebuild what you copy for Debian 13, and update the policy |
| The image is about 43 MB larger (linux/amd64): it holds this documentation site | your registry, mirror or offline transfer has a size limit | allow for it |
| The image serves this documentation at `/docs/`, without a token, while `branding.name` is pivotkit's ([#1477](https://github.com/eizedev/pivotkit/issues/1477)) | you do not want pages without sign-in on the server | add `"docs": { "serve": "off" }` to your configuration ([the documentation](../reference/container.md#docs)) |
| The pages need their own path through a reverse proxy | you keep the pages on, and your proxy forwards a list of paths | add `/docs/` to it ([the list](../reference/rest.md#running)) |
| pivotkit-server 0.12.0 takes pivotkit-element 0.18.1 for the [viewer page](../reference/records.md#records-viewer). npm updates pivotkit-element 0.18.0 with it, or stops with `ERESOLVE` where 0.18.0 is pinned exactly | you run pivotkit-server with pivotkit-element installed | update both together: `npm install pivotkit-server@0.12.0 pivotkit-element@0.18.1` |
| `latest` moves only to the highest release, and `<major>.<minor>` only to the highest release of that minor version ([#1487](https://github.com/eizedev/pivotkit/issues/1487)) | you pull `latest` or `<major>.<minor>` and expect every release there | pull the exact `<version>` |

### pivotkit-react and pivotkit-element: from 0.18.0 to 0.18.1 { #from-0-18-0 }

A patch release of pivotkit-react and pivotkit-element. The other packages stay. pivotkit-server
0.11.2 takes pivotkit-element 0.18.1 too: its peer range admits every 0.18 patch. So with
pivotkit-server 0.11.2, update pivotkit-element alone; pivotkit-server 0.12.0 needs it
([the row above](#from-0-11)). The table lists the changes that need an action. The packages'
changelogs list the fixes.

| Change | Applies to you when | Action |
| --- | --- | --- |
| The note of a failed result offers **Undo** and **Start over**, each only where it does something, and its hint names only the buttons shown: three new texts, `resultFailedHintUndo`, `resultFailedHintStartOver` and `resultFailedHintNone` ([#1450](https://github.com/eizedev/pivotkit/issues/1450)) | your `labels` give a language of your own, or override `resultFailedHint` | translate or override the three new ones too, or they read in the locale's built-in language ([localisation](../reference/localisation.md#built-in-languages)) |
| A disabled option outside a menu, such as **PNG** in Export without a chart or a chart type that does not fit, has `aria-disabled="true"` and the class `pk-disabled` in place of the `disabled` attribute, so it keeps the keyboard focus ([#1117](https://github.com/eizedev/pivotkit/issues/1117)) | your tests or styles find such an option (`.pk-option`, `[data-pk-option]`) by `disabled` or `:disabled` | match `[aria-disabled="true"]` or `.pk-disabled`; Playwright's `toBeDisabled()` covers both |

### pivotkit-react and pivotkit-element: from 0.17 to 0.18 { #from-0-17 }

pivotkit-react and pivotkit-element move from 0.17 to 0.18. The other packages are patch releases:
pivotkit-core 0.15.1, pivotkit-xlsx 0.12.1, pivotkit-report 0.11.2, pivotkit-node 0.6.2, and
pivotkit-cli, pivotkit-server and pivotkit-mcp 0.11.2. The table lists the changes that need an
action. The packages' changelogs list the others.

| Change | Applies to you when | Action |
| --- | --- | --- |
| A `fileName` that ends with the format's extension gets it once: `fileName="sales.csv"` downloads `sales.csv` from CSV (0.17: `sales.csv.csv`) and `sales.csv.xlsx` from Excel ([#1420](https://github.com/eizedev/pivotkit/issues/1420)) | your tests, scripts or `onExport` expect the doubled name | match the new name |
| pivotkit-react 0.18.0 needs pivotkit-core 0.15.1: its exports import `withoutOwnExtension` | your page has no bundler and maps `pivotkit-core` with an import map | map pivotkit-core 0.15.1 together with pivotkit-react 0.18.0 |
| pivotkit-server 0.11.2 takes pivotkit-element 0.18.0 for the [viewer page](../reference/records.md#records-viewer), so npm does not keep pivotkit-element 0.17 next to it | you run pivotkit-server with pivotkit-element installed | update both together: `npm install pivotkit-server@0.11.2 pivotkit-element@0.18.0` |
| A result that fails to show says so in its place, with **Undo** and **Start over**: two new texts, `resultFailed` ("This result could not be shown.") and `resultFailedHint` | your `labels` give a language of your own | translate the two new ones, or they read in the locale's built-in language ([localisation](../reference/localisation.md#built-in-languages)) |
| An error while the table or the chart renders stays inside the report: it shows the note in the result's place, and an error boundary of yours around the report no longer sees it. React logs the error in the console ([#853](https://github.com/eizedev/pivotkit/issues/853)) | your error boundary or monitoring reports errors of the report | read them from the console, or from your monitoring's console capture |
| At widths where the toolbar fits one line only with Undo and Redo as icons, they show their icons alone; their names stay as tooltip and accessible name ([#1429](https://github.com/eizedev/pivotkit/issues/1429)) | your tests find Undo or Redo by their visible text | find them by role and name: `getByRole("button", { name: "Undo" })` |

## Older releases { #older }

The changes of 0.17 and earlier are in each package's changelog:
[pivotkit-react](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-react/CHANGELOG.md),
[pivotkit-server](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-server/CHANGELOG.md),
[pivotkit-mcp](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-mcp/CHANGELOG.md),
[pivotkit-cli](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-cli/CHANGELOG.md) and
the [other packages](https://github.com/eizedev/pivotkit/tree/main/packages). Read the entries marked
**Breaking** and the sections "Upgrading from" of every minor version from yours to the new one.
Earlier versions of this page have the details:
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
