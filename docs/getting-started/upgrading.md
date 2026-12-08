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
| **Breaking:** a host's own help question has the test id `help-own-<id>`, no longer `help-<id>` | your tests select an own question of `helpTopics` by its test id | select `help-own-<id>` ([test ids](../reference/react-layout.md#test-ids)) |
| **Breaking:** a `docsUrl` function that returns `undefined` for a built-in question gives it its default link to the pivotkit docs. Before, it gave none | your `docsUrl` function returns nothing for some questions, and they should have no link | return `null` for them ([`docsUrl`](../reference/react-layout.md#help)) |
| The help's list ends with **Documentation**. It links where `docsUrl` (`docs-url`) points: its base URL, none with `false`, else the pivotkit docs | you set no `docsUrl`, or a function: your report now shows a link to the pivotkit docs | set `helpLink` (`help-link`) to your docs, or `false` to hide it ([`helpLink`](../reference/react-layout.md#help)) |
| Texts and attributes of the sort and the German zones changed. A sorted header's tooltip and description read "Sorted: largest Sum of Revenue first. Click: A to Z". A chip's name says "sorted largest Sum of Revenue first" and "sorted custom order" in lower case. A field in Columns, or in Rows outside the innermost one, that is sorted by a value carries `aria-sort="other"` on its name in the header, and several headers can carry `aria-sort`. German names a zone after "Bereich": "im Bereich Werte", "Zum Bereich Werte hinzufügen" | your tests select the default texts, a sorted header's `title` or description, or `aria-sort`; or your `labels` give a language of your own | match the new texts and attributes ([pivotkit-react's changelog](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-react/CHANGELOG.md)); translate the new sort texts, or they read in the locale's built-in language ([localisation](../reference/localisation.md#built-in-languages)) |
| The help's links (`docsUrl`, `helpLink`, an own question's `docs`) are only taken for an http(s) address or a relative one that stays on the page's host. An address starting with `//` or holding a backslash gives no link | your `docsUrl` base or function, `helpLink` or `docs` gives such an address, such as `//docs.example/` | write the full address, such as `https://docs.example/` ([`docsUrl`](../reference/react-layout.md#help)) |

### From 0.13.0 to 0.13.1 { #from-0-13-0 }

A patch release: pivotkit-react and pivotkit-element move from 0.13.0 to 0.13.1. The other
packages stay at their versions of the 0.13.0 round; pivotkit-element 0.13.1 is in the range
pivotkit-server 0.8.0 takes for the [viewer page](../reference/records.md#records-viewer). No change
needs an action, and `npm update` takes the patch: **Show me** goes on after the reader's click in a
host that mounts the report with React 18's legacy `ReactDOM.render`, such as PowerShell Universal.
Coming from 0.12, read [From 0.12 to 0.13](#from-0-12) too.

### From 0.12 to 0.13 { #from-0-12 }

Every package moves one minor with this release: pivotkit-core, pivotkit-react and pivotkit-element
from 0.12 to 0.13, pivotkit-server and pivotkit-mcp from 0.7 to 0.8, pivotkit-cli from 0.8 to 0.9,
pivotkit-xlsx from 0.9 to 0.10, pivotkit-report from 0.8 to 0.9 and pivotkit-node from 0.3 to 0.4.
The table lists the changes that need an action. The changelogs list changes of texts, of the
layout, and new options.

| Change | Applies to you when | Action |
| --- | --- | --- |
| **Breaking:** the rows route gives a code or HTTP source's load `rest.records.loadMs` (default 10 s), then answers `SOURCE_UNAVAILABLE` | a profile reads rows (`records`) of a source that loads for longer than 10 s | raise [`rest.records.loadMs`](../reference/records.md#records-limits), at most to the source's `timeMs` |
| **Breaking:** `describeView` writes relative date ranges as `{field} is {range}`, and each range brings its own preposition: "Date is in the this year" is "Date is this year", "Date is in the before 2 months" is "Date is before the last 2 months". `describe_view`, `pivotkit describe` and the HTML report's filters read the same | you pass your own `relative` or `ranges` to `describeView`'s `labels`, `describeLabels` or pivotkit-report's `describeLabels`, or your code or prompts match the English texts | take "in the" out of `relative` (`"{field} is {range}"`) and write it into each range (`"in the last {count} days"`); match the new texts |
| **Breaking:** the `{count}` of `labels.searchMore` is the number of a menu search's hits beyond the 8 it shows, no longer the 8 shown | you pass your own `searchMore` text | reword it for the hits not shown, such as `"{count} more results"`, or give it plural forms (`one`, `other`) ([single texts](../reference/localisation.md#changing-single-texts)) |
| **Breaking:** one whole unit has words of its own: a range's `current` ("today"), `adjacent` ("yesterday", "last year") and, from an anchor, `anchoredRanges` ("on the day before") | your words are in another language | give each range its `current` and `adjacent`, and give `anchoredRanges`, or one whole unit reads in English ([`DESCRIBE_LABELS`](../reference/core.md#helpers)) |
| The report has a help, **How do I…?**: a button after More, and More starts with its group "Tips and help" in place of Help ([Help](../use/help.md)) | your page, its tests or your own docs name More → Help, or your toolbar has no room to spare | nothing: short of room the button shows a "?" alone. `help="more"` keeps it in More only, `help={false}` keeps More → Help as before ([`help`](../reference/react-layout.md#help)) |
| The list of dismissed tips has two new switches: `"-help"`, the help's button out of the toolbar, and `"-help-noted"`, its note on More shown once | you store `dismissedTips` yourself (`onTipDismiss`, `pivot-tip-dismiss`) | store and pass them back as the other entries. A list without `"-help"` shows the button; one without `"-help-noted"` shows the note again the next time the button goes |
| The help's "Read more in the docs" links go to the pivotkit docs | your users read docs of your own | set `docsUrl` (`docs-url`), or `false` for no links |
| pivotkit-mcp 0.8 needs pivotkit-server 0.8 | you run pivotkit-server and pivotkit-mcp | [update both in one command](#update-global) |
| pivotkit-server 0.8 takes pivotkit-element 0.13 for the [viewer page](../reference/records.md#records-viewer). With 0.12, the page still runs, and the start's log line and `check-config` warn | you turn the viewer page on | update pivotkit-element beside pivotkit-server in the same command ([update](#update-global)). `check-config` prints the command |
| [Versions move together](#update) | you list pivotkit-core, pivotkit-report or pivotkit-xlsx yourself | update them to the release of pivotkit-react 0.13: core 0.13.0, report 0.9.0, xlsx 0.10.0 |

## Older releases { #older }

The changes of 0.12 and earlier are in each package's changelog:
[pivotkit-react](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-react/CHANGELOG.md),
[pivotkit-server](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-server/CHANGELOG.md),
[pivotkit-mcp](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-mcp/CHANGELOG.md),
[pivotkit-cli](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-cli/CHANGELOG.md) and
the [other packages](https://github.com/eizedev/pivotkit/tree/main/packages). Read the entries marked
**Breaking** and the sections "Upgrading from" of every minor version from yours to the new one.
Earlier versions of this page have the details:
[0.12](https://github.com/eizedev/pivotkit/blob/e067be1fbab81946c7116ffda2aa2803ea52ed22/docs/getting-started/upgrading.md?plain=1#L118),
[0.11](https://github.com/eizedev/pivotkit/blob/fb7696cde3196b091ff25f2e068850aa0b00d572/docs/getting-started/upgrading.md?plain=1#L114),
[0.10](https://github.com/eizedev/pivotkit/blob/a1ff8bd8b3e91317d6fae46b074b87d019ebfcb9/docs/getting-started/upgrading.md?plain=1#L114),
[0.9](https://github.com/eizedev/pivotkit/blob/152bc7809fd41021a0650996f685e657cf1fbb89/docs/getting-started/upgrading.md#from-0-8-2)
and [0.4 to 0.8](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md).
