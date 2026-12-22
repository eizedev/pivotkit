---
title: Your own name, colours and links
description: Run pivotkit-server and pivotkit-mcp under your own name - the name end users see, your own documentation address or no links at all, your own address for the JSON Schema, an icon, your accent colour on the server's pages, a support link on the viewer page, and your own page at / - for intranet and air-gapped deployments.
---

# Your own name, colours and links

An intranet deployment can show its own name instead of pivotkit's. It can link its own copy of the
documentation, or no documentation at all. Its pages can take its accent colour and name its help
desk. It can also send `/` to its own page.

- Every setting is optional. Without them, the server says pivotkit and links pivotkit.eize.dev.
- These are names and links only. The server never requests pivotkit.eize.dev, with or without them
  ([network requests](../security.md#network)).
- The same configuration works for `pivotkit-server serve` and `pivotkit-mcp --http`.
- On the server's own pages, only the accent changes. A report in your own page takes its colours,
  fonts and sizes from its `--pk-*` tokens: [theming](theming.md).

## The settings { #settings }

| Key | Default | What it does |
| --- | --- | --- |
| `branding.name` | `pivotkit` | The name end users and clients see. 1 to 60 characters, no control or direction characters |
| `branding.docsUrl` | `https://pivotkit.eize.dev/` | The base of every documentation link the server hands out. `null`: no documentation links at all |
| `branding.schemaUrl` | `https://pivotkit.eize.dev/schema/` | The folder of the [view file's JSON Schema](#schema), written into `$schema` of the view files the server makes |
| `branding.icon` | none | A PNG file of at most 64 KiB, relative to the configuration file. The icon of the MCP server and its page, served at `/icon.png` |
| `branding.colors` | pivotkit's blue | The accent and the text on it, for light and dark, on the viewer, download and MCP pages ([colours](#colors)) |
| `branding.support` | none | A name and a link of your help desk, on the viewer page ([support](#support)) |
| `http.page.url` | none | `/` sends a browser to this address instead of the built-in page. A browser that opens `/mcp` goes there too |
| `docs.serve` | `"auto"` | Whether `/docs/` serves the documentation the [container image](container.md#docs) brings: `"auto"` while `branding.name` is pivotkit's, `"on"` with any name, `"off"` never. An installation from npm has no pages |

```json
{
  "branding": {
    "name": "Sales Team",
    "docsUrl": null,
    "schemaUrl": "https://intranet.example/pivotkit-schema/",
    "icon": "team-icon.png",
    "colors": {
      "light": { "accent": "#0b6e4f", "accentText": "#ffffff" },
      "dark": { "accent": "#5fd6ac", "accentText": "#0d1117" }
    },
    "support": { "name": "IT Service Desk", "url": "https://intranet.example/help" }
  },
  "http": { "page": { "url": "https://intranet.example/reports-help" } }
}
```

These keys go next to the rest of your configuration, such as `sources` and `output`
([a whole configuration](../getting-started/rest.md)).

The server checks the values at start. A wrong value stops the start and names the key.
`check-config` shows them in a section `Branding` ([check it](#check)).

## The name { #name }

`branding.name` replaces pivotkit's name where people and clients show it. The server adds "report",
"REST" or "MCP server" after it, so pick a name that reads well before those words:

- the download pages: "Sales Team report" in the title and over the heading, and the icon
- the MCP server's `serverInfo.title`, its page's title and heading
- the OpenAPI document's title: "Sales Team REST"
- the OAuth metadata: `resource_name` "Sales Team REST" for REST, "Sales Team" for MCP

Two places need the name as a short identifier. The server makes one from it: lower-case letters,
digits and dashes, such as `sales-team`. A name without any of these gives `pivotkit`.

- the server's key in the client configurations on the MCP page, such as `"sales-team"`
- the `realm` of the 401 answer with static tokens: `sales-team` for REST, `sales-team-mcp` for MCP

A name of your own also turns off the documentation the container image serves at `/docs/`, since
its pages name pivotkit. `docs.serve: "on"` serves them anyway ([the documentation](container.md#docs)).

## Documentation links { #docs }

Give `branding.docsUrl` the address of your own copy of this site. The server adds the same paths
as on pivotkit.eize.dev, such as `reference/rest/#error-source-not-found`. Zensical builds the site
from `docs/` in the repository. A copy of the published site works too. The help of the report on
the [viewer page](records.md#records-viewer) links its questions and its **Documentation** there as well.
A German report marks these links "(Englisch)" only where they point to pivotkit.eize.dev, so links
to your own copy read without it.
A report in your own page takes `docsUrl` (`docs-url`) instead ([the help](help.md)).

With `branding.docsUrl: null`, the server hands out no documentation link:

- A REST error's `type` is `about:blank`, as RFC 9457 allows. Its `code` still names the error.
- The help of the viewer page's report leaves out **Read more in the docs** and **Documentation**.
- The OAuth metadata of REST and MCP leave out `resource_documentation`.
- The OpenAPI document leaves out its documentation links.
- The MCP page leaves out its section "Documentation".
- `check-config` and the start error of mismatched versions leave out the link to the upgrading page.

The settings change the operator's output too:

- `check-config` links the upgrading page under your address.
- A download sign-in with another issuer [names your address](delivery.md#sign-in-issuer).
- `pivotkit-server source-from-openapi --config <file>` links its notes under the file's
  `branding.docsUrl`. It reads only that key of the file.

The `--help` texts of `pivotkit-server`, `pivotkit-mcp` and `pivotkit` still name pivotkit.eize.dev,
and so do some messages of `pivotkit` and the view files `pivotkit example` writes.

## The schema of view files { #schema }

A view file names its JSON Schema in `$schema`. pivotkit never fetches it, but an editor does, to
check the file while you write. In a network without internet access, point it at a copy:

1. Serve the schema files in your network:
    - The container image has them under `/docs/schema/`, without sign-in. With a `branding.name` of
      your own, that path answers only with `docs.serve: "on"` ([the documentation](container.md#docs)).
    - Any web server can serve the files of the installed pivotkit-core's `schema/` folder. Copy them again after
      every update: a schema gains keys, and an older copy marks them as errors.
2. Give the address of that folder, without a file's name, to what writes your view files:
    - **The server**: `branding.schemaUrl`, such as `https://reports.example.com/docs/schema/`. The
      drafts of `suggest_view` (MCP) and `POST /views/suggest` (REST) and the report on the
      [viewer page](records.md#records-viewer) then write it.
    - **The command line** on local files: `--schema-url` or `PIVOTKIT_SCHEMA_URL`
      ([options](cli.md#options)). With a server, `pivotkit describe --suggest` writes the server's.
    - **A report in your own page**: [`schemaUrl`](react.md#prop-schemaurl). It takes the whole
      address, with the file's name.
3. Allow the address in your editor where it asks for that. VS Code loads schemas only from the hosts
   in its setting `json.schemaDownload.trustedDomains`.

`check-config` shows the server's address. With `http.publicUrl` set, it also warns when the address
lies under this server's `/docs/` but the server does not serve it.

Files written before keep their address. The schemas' own `$id` stays pivotkit.eize.dev, as it is
their name.

## The icon { #icon }

`branding.icon` names a PNG file of at most 64 KiB. The server reads it once at start. A missing
file, another format or a larger file stops the start.

- MCP clients get it in `serverInfo.icons` as a `data:` address, with its size.
- The MCP page and the download pages show it as their favicon
  ([their policies](../security.md#server-pages)).
- `/icon.png` serves it without sign-in. Without `branding.icon`, `/icon.png` is not found.

## Colours { #colors }

`branding.colors` gives the server's own pages your accent colour. `light` and `dark` each take an
`accent` and an `accentText`, the text on the accent. Both are written `#rrggbb`. A scheme you leave
out keeps pivotkit's blue.

| Page | What takes the accent |
| --- | --- |
| The [viewer page](records.md#records-viewer) | its buttons and links, and the report in it: tabs, buttons, focus rings, the field drop zones and the tips |
| The [download pages](delivery.md) | the Download button and its focus ring |
| The [MCP page](mcp.md#http) at `/` | its links, the endpoint's frame and the focus ring |

- Only the accent changes. The report's zone, chart and warning colours stay, and so do the pages'
  backgrounds and fonts.
- The colours loosen no page's Content-Security-Policy. The viewer page loads the colours as a
  file of its own, `/live/_/brand.css`. The download and MCP pages carry them in their style, which
  the policy allows by its hash.
- `check-config` warns when `accentText` on `accent` is below 4.5:1. So it does for `accent` on the
  page, or on the light tint the report mixes from it for a chosen tab or a badge. The server starts
  anyway, and its log says the same once.

## Support { #support }

`branding.support` names your help desk on the viewer page:

- at the top right of a report: "Help: IT Service Desk", a link that opens in a new tab
- on the page's messages, such as "Sign-in failed", above the request id

`name` takes 1 to 60 characters, as `branding.name`. `url` is an absolute `https://` or `http://`
address. The download pages and the MCP page do not show it.

## Your page at / { #page }

With `http.page.url`, `/` answers 302 to your address. This also holds for a REST-only server
(`http.enable: ["rest"]`). A browser that opens `/mcp` goes straight there.

- The address is absolute, `http://` or `https://`.
- `http.page.url` and `http.page.sources: true` exclude each other: the server shows no page to list
  sources on. `sources: false` beside `url` is fine.
- Without `http.page.url`, a REST-only server answers `/` with a 404 problem as before.

Behind a reverse proxy, forward `/` and `/icon.png` too ([behind a reverse proxy](rest.md#running)).

## What stays pivotkit { #stays }

Some names are identifiers. Renaming them would break clients, saved views and log pipelines, so no
setting changes them:

- the JSON Schemas and their `$id`
- the view file's `format: "pivotkit-view"`, the `.pivotkit.json` extension and `generator`
- the `x-pivotkit-*` keys, the signed tokens' `typ`, the download cookie's name, the `.pivotkit-out.`
  mark of reports and the browser's storage keys
- the names of tools, prompts and the skill, and the `PIVOTKIT_*` variables
- the MCP `serverInfo.name` (`pivotkit-mcp`), the log's `service` field, the image labels and the
  `User-Agent` headers
- the HTML report's `<meta name="generator">`. Your [print template](print-template.md) replaces the
  whole page.
- the MCP server's instructions and tool descriptions, which tell the model how pivotkit works
- the view schema's description in the OpenAPI document ("A pivotkit view"), which names the format

Exports carry no product name. An xlsx file names no author or company. CSV, JSON, SVG and PNG
files carry no metadata.

## Check it { #check }

`check-config` shows the branding when you set any of it:

```text
Branding:
  name: Sales Team
  documentation links: none (branding.docsUrl null)
  schema of view files: https://intranet.example/pivotkit-schema/view-file-2.json
  icon: /srv/pivotkit/team-icon.png, 64x64 PNG
  page: / goes to https://intranet.example/reports-help, and a browser that opens /mcp too
  colors: light accent #0b6e4f, text #ffffff; dark accent #5fd6ac, text #0d1117
  support: IT Service Desk, https://intranet.example/help (on the viewer page)
```

With the viewer page off, the support line says it shows nowhere. An icon the server cannot use is a `PROBLEM` there that stops the start. Colours below 4.5:1 are a
`WARNING`.
