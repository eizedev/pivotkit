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

Each release of pivotkit-server builds the image. It holds the other packages of
the same commit, so a release without pivotkit-server reaches the image with the next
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

The report's corners, distances and toolbar follow [the shared standard](../reference/theming.md#sizes-standard).
Values you set yourself stay as they are.

| Change | Applies to you when | Action |
| --- | --- | --- |
| New default sizes in pivotkit-react and pivotkit-element | you want to keep the former ones | set the [former values](#former-sizes) |
| `--pk-radius-xs`, `--pk-radius-mark` and `--pk-radius-icon` are half of `--pk-radius-sm` | you set `--pk-radius-sm` without them | look at the small corners. Set the three to give them a size of their own |

#### Keep the former sizes { #former-sizes }

Put this into the page's stylesheet, after pivotkit's:

```css
.pk-root,
pivot-report {
    --pk-radius-sm: 7px;
    --pk-radius-xs: 4px;
    --pk-radius-mark: 5px;
    --pk-radius-icon: 6px;
    --pk-space-5: 10px;
    --pk-space-7: 14px;
    --pk-space-10: 20px;
    --pk-toolbar-button-h: 2.35em;
    --pk-result-least: 240px;
}
```

### From 0.21 to 0.22 { #from-0-21 }

Every package moves one minor with this release, because pivotkit-core does: pivotkit-react and
pivotkit-element from 0.21 to 0.22, pivotkit-core from 0.18 to 0.19, pivotkit-server, pivotkit-mcp and
pivotkit-xlsx from 0.15 to 0.16, pivotkit-cli and pivotkit-report from 0.14 to 0.15 and pivotkit-node
from 0.9 to 0.10. [Update](#update) the packages you use together.

The default colours are new: the chart's series, the heatmap, data bars, errors, warnings, the
built-in colour scales, and the interface with its surfaces, greys, accent and zones. A treemap's tile
keeps its series colour, with light or dark text on it.
Colours you set yourself stay as they are, with one exception: Excel gets a colour scale of your own in
the light tones the screen shows, so numbers read on it. The new colours follow [one standard](../reference/theming.md#colour-jobs).

The table lists the changes that need an action. The packages'
[changelogs](https://github.com/eizedev/pivotkit/tree/main/packages) list the other changes.

| Change | Applies to you when | Action |
| --- | --- | --- |
| New default colours in the UI and in HTML, SVG and Excel | you want to keep the former ones | set the [former values](#former-colours) |
| Data bars take the colour of an amount, `--pk-heat-high`, instead of the first series colour, `--pk-chart-1` | you set `--pk-chart-1`, and data bars should have it | set `--pk-heat-high` too. The heatmap and the default colour scale end with it as well |
| The surfaces, the text and the accent have new defaults | you set only some of them, such as a surface without the text on it | look at the report in light and dark. Set the others too where they do not fit |
| A chart has twelve series colours instead of eight: `--pk-chart-9` to `--pk-chart-12` are new | you set your own eight, and a chart has more than eight series: from the ninth on it shows pivotkit's | set the four too. `--pk-chart-9: var(--pk-chart-1)` and so on repeat yours |
| `--pk-chart-tile-text` and `--pk-chart-tile-contrast` have no default | you set one of them, or your code reads them from the report | remove them to get the new tiles, each in its own colour. In your code read `null` as "not set" |
| A view that stores the former colours of a built-in scale is drawn in the new ones | you want the former scale | change one of its colours by a step, such as `#2a78d6` to `#2a78d7`: it is then a scale of your own |
| Excel draws a colour scale in light tones, one of your own too, and the middle one halfway instead of at the median | you compare workbooks with earlier ones | expect other colours, not other numbers |
| `check-config` of pivotkit-server measures `branding.colors` on stronger tints | you run a server with an accent close to 4.5:1 | run `check-config`. It can warn about colours that passed before; the server starts all the same. Take a darker accent for light, a lighter one for dark |
| New texts that start with `scaleMiddle`, and `scaleMidpoint`, the message when a middle value is ignored | your `labels` are in a language of your own | add [the texts](../reference/localisation.md#another-language) |

#### Keep the former colours { #former-colours }

Put this into the page's stylesheet, after pivotkit's:

```css
.pk-root,
pivot-report {
    --pk-chart-1: #2a78d6;
    --pk-chart-2: #eb6834;
    --pk-chart-3: #1baf7a;
    --pk-chart-4: #eda100;
    --pk-chart-5: #e87ba4;
    --pk-chart-6: #008300;
    --pk-chart-7: #6250d6;
    --pk-chart-8: #e34948;
    --pk-chart-9: var(--pk-chart-1);
    --pk-chart-10: var(--pk-chart-2);
    --pk-chart-11: var(--pk-chart-3);
    --pk-chart-12: var(--pk-chart-4);
    --pk-heat-low: #eaf1fb;
    --pk-heat-high: #2a78d6;
    --pk-danger: #b42318;
    --pk-warn: #8a5a00;
    --pk-surface-2: #f6f7f9;
    --pk-surface-3: #eceff3;
    --pk-text: #1a1d23;
    --pk-muted: #5a6270;
    --pk-border: #dde1e7;
    --pk-border-strong: #c3c9d2;
    --pk-input-border: #7d8592;
    --pk-drop-border: #868e9a;
    --pk-rule: #868e9a;
    --pk-grid: #edf0f3;
    --pk-accent: #2b5fd9;
    --pk-accent-soft: #e9effc;
    --pk-drop: #dfe8fd;
    --pk-total: #eef1f5;
    --pk-total-strong: #e9edf3;
    --pk-focus: #2b5fd9;
    --pk-note: #eef3fd;
    --pk-zone-rows: #1d5fcc;
    --pk-zone-columns: #a85a00;
    --pk-chart-tile-text: #ffffff;
}
.pk-root[data-pk-theme="dark"],
pivot-report[data-pk-theme="dark"] {
    --pk-chart-1: #3987e5;
    --pk-chart-2: #d95926;
    --pk-chart-3: #199e70;
    --pk-chart-4: #c98500;
    --pk-chart-5: #d55181;
    --pk-chart-6: #008300;
    --pk-chart-7: #9085e9;
    --pk-chart-8: #e66767;
    --pk-chart-9: var(--pk-chart-1);
    --pk-chart-10: var(--pk-chart-2);
    --pk-chart-11: var(--pk-chart-3);
    --pk-chart-12: var(--pk-chart-4);
    --pk-heat-low: #1d2735;
    --pk-heat-high: #3987e5;
    --pk-danger: #ff8b80;
    --pk-warn: #f3c56b;
    --pk-surface: #16181d;
    --pk-surface-2: #1c1f25;
    --pk-surface-3: #262a32;
    --pk-surface-raised: #22262d;
    --pk-text: #e8eaef;
    --pk-muted: #a3aab7;
    --pk-border: #2f343e;
    --pk-border-strong: #454c58;
    --pk-input-border: #737b88;
    --pk-drop-border: #6f7785;
    --pk-rule: #6f7785;
    --pk-grid: #23272e;
    --pk-accent: #84a3ff;
    --pk-accent-text: #0d1426;
    --pk-accent-soft: #232d48;
    --pk-drop: #263a6b;
    --pk-total: #21252d;
    --pk-total-strong: #252a33;
    --pk-focus: #84a3ff;
    --pk-note: #1e2638;
    --pk-zone-rows: #8db4ff;
    --pk-zone-columns: #f2b559;
    --pk-zone-values: #5fd6ac;
    --pk-chart-tile-text: #ffffff;
}
```

For reports made without the UI, pass the same names as `tokens` and `darkTokens`
([report](../reference/report.md)). The command line, REST and MCP take no tokens. Their HTML reports keep
the former colours with a [print template](../reference/print-template.md#template-design). It needs other
selectors, after its `{{style}}`:

```html
<style>
:root { /* the light values from above */ }
@media screen and (prefers-color-scheme: dark) {
    :root:not([data-pk-theme="light"]) { /* the dark values from above */ }
}
/* only for a template that is always dark: <html data-pk-theme="dark"> */
@media screen {
    :root[data-pk-theme="dark"] { /* the dark values from above */ }
}
</style>
```

Their Excel and SVG files have the new colours, apart from colours of your own in a view.

## Older releases { #older }

The changes of 0.21 and earlier, with pivotkit-server and pivotkit-mcp 0.15, are in each package's changelog:
[pivotkit-react](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-react/CHANGELOG.md),
[pivotkit-server](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-server/CHANGELOG.md),
[pivotkit-mcp](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-mcp/CHANGELOG.md),
[pivotkit-cli](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-cli/CHANGELOG.md) and
the [other packages](https://github.com/eizedev/pivotkit/tree/main/packages). Read the entries marked
**Breaking** and the sections "Upgrading from" of every minor version from yours to the new one.
Earlier versions of this page have the details:
[0.21](https://github.com/eizedev/pivotkit/blob/262284c197b8a93a3fa5cdb7aebd85cacb8f5a04/docs/getting-started/upgrading.md?plain=1#L124),
[0.20](https://github.com/eizedev/pivotkit/blob/d6427d9c614c728217f836c7f4e22ffa0246e1f8/docs/getting-started/upgrading.md?plain=1#L132),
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
