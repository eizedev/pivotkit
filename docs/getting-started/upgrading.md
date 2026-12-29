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

| Change | Applies to you when | Action |
| --- | --- | --- |
| `pivotkit render --url --strict` exits 1 when the [server reports a cut Excel cell](../reference/rest.md#downloads) (`cellsCut`) | a script downloads workbooks with very long texts or lists | render CSV for the whole text, or omit `--strict` to write the workbook with a warning |
| New texts: `anchorDayHidden` for the date a quick range counts from, and `dataImport.markInHeader` for the decimal mark in the import | your `labels` are in a language of your own | add [the texts](../reference/localisation.md#another-language) |

### From 0.19 to 0.20 { #from-0-19 }

Every package moves one minor with this release, because pivotkit-core does: pivotkit-react and
pivotkit-element from 0.19 to 0.20, pivotkit-core from 0.16 to 0.17, pivotkit-server, pivotkit-mcp and
pivotkit-xlsx from 0.13 to 0.14, pivotkit-cli and pivotkit-report from 0.12 to 0.13 and pivotkit-node
from 0.7 to 0.8. [Update](#update) the packages you use together.

The table lists the changes that need an action. The packages'
[changelogs](https://github.com/eizedev/pivotkit/tree/main/packages) mark the breaks **Breaking** and list the other changes.

| Change | Applies to you when | Action |
| --- | --- | --- |
| `pivotkit render --strict --numbers shown` exits 1 if a non-zero value rounds to 0 (`shownZeros`) | a script renders CSV or JSON from local data with these flags | use JSON with [`--numbers full`](../reference/cli.md#options) to keep 15 significant digits, or omit `--strict` to write the rounded values with a warning |
| `pivotkit render` and `validate` stop with exit 2 when `--limit` drops the sheet a view names. They read the workbook's first sheet before, without a message. `describe` stops too; it read the view's sheet ([#806](https://github.com/eizedev/pivotkit/issues/806)) | a script runs them on a workbook with a low `--limit srcParamLength` or `srcParams` | give [`--sheet`](../reference/cli.md#the-sheet-of-a-workbook), or raise the limit |
| On the server's `refused` log lines, `limit` is always the name of the limit, such as `rest.records.concurrency`. Its number is in the new field `max` | a log parser, dashboard or alert reads the number from `limit` | read the number from [`max`](../reference/operations.md#lines), and `limit` as a text |
| A sheet of a workbook written by XlsxWriter whose formulas are all saved as 0 gives the new warning `FORMULAS_ALL_ZERO`. `pivotkit render`, `validate` and `describe` with `--strict` exit 1 for it. A saved view made on another sheet with such formulas does not load that sheet by itself ([#1562](https://github.com/eizedev/pivotkit/issues/1562)) | you load workbooks that a Python script wrote with XlsxWriter, also through pandas | [save the results](../use/load-data.md#empty-column): open the workbook in Excel and save it, or give each formula's result in the script |
| In the Export menu, the CSV files, the chart's images and all rows are one level deeper, under **CSV**, **Chart** and **All rows** ([#1567](https://github.com/eizedev/pivotkit/issues/1567)) | your tests click `export-csv`, `export-png`, `export-svg` or an `export-data-…` entry | click `topic-csv`, `topic-chart` or `topic-data` first. With `unchangedCsv` off, `export-csv` stays on the first level |
| New texts for the menu: `exportChart`, `exportAllRows`, `exportCsvKinds`, `exportChartKinds`, `settingInfo.exportPng` and `settingInfo.exportSvg`; for a shortened cell: `cellsCut` and `core.listMore`; for the import: `dataImport.notes.FORMULAS_ALL_ZERO`. `settingInfo.csvOther` takes `{name}` | your `labels` are in a language of your own | add [the texts](../reference/localisation.md#csv-texts), and put `{name}` into your `csvOther` |
| `pivotkit render --strict` as `xlsx` exits 1 if a text is longer than the 32,767 characters of an Excel cell (`cellsCut`) | a script renders workbooks with very long texts or lists from local data with `--strict` | render `csv`, which has the whole text, or omit `--strict` to write the workbook with a warning |

## Older releases { #older }

The changes of 0.19 and earlier, with pivotkit-server and pivotkit-mcp 0.13, are in each package's changelog:
[pivotkit-react](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-react/CHANGELOG.md),
[pivotkit-server](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-server/CHANGELOG.md),
[pivotkit-mcp](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-mcp/CHANGELOG.md),
[pivotkit-cli](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-cli/CHANGELOG.md) and
the [other packages](https://github.com/eizedev/pivotkit/tree/main/packages). Read the entries marked
**Breaking** and the sections "Upgrading from" of every minor version from yours to the new one.
Earlier versions of this page have the details:
[0.19](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141),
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
