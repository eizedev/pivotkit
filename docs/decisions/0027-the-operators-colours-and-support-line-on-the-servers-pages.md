---
title: The operator's colours and support line on the server's own pages
description: The operator sets an accent colour and the text on it, for light and dark, for the viewer, download and MCP pages and the viewer page's report, and a support name and link on the viewer page. No page's Content-Security-Policy is loosened, and the MCP page's is tightened. This amends 0021.
status: accepted
date: 2026-12-01
---

# 0027 The operator's colours and support line on the server's own pages

Sources: [#1054](https://github.com/eizedev/pivotkit/issues/1054),
[#1005](https://github.com/eizedev/pivotkit/issues/1005), the maintainer's choice of option (a)
and of the details below for 0.13.0 (2026-12-01)

This record amends [0021](0021-the-browser-path.md) for the look of the viewer page. 0021 stays
binding for everything else, its Content-Security-Policy included.

Amended by [0028](0028-the-download-and-mcp-pages-allow-a-data-favicon.md)
for the favicon on the download and MCP pages.

## Context and Problem Statement

An operator can set the server's name, icon and documentation link (`branding`), but not its
colours. The server's own pages use a fixed palette with a blue accent:

- the viewer page (`/live/<source>`): `viewer/viewer.css`, served as a file (`style-src 'self'`)
- the download pages: an inline style allowed by its hash
- the MCP server's page at `/`: an inline style (`style-src 'unsafe-inline'`), no accent at all

The report on the viewer page gets no `--pk-*` tokens, so it keeps its own blue too. A company
without blue in its design cannot match these pages. A reader who gets an error on the viewer page
also has no way to reach the operator's own help desk: the page names only the request id.

Inside a host page, the report's states already take the host's `--pk-*` tokens. That part needs no
change.

Which colours does an operator set, how do they reach the three pages without loosening their
policies, and how does the viewer page name the operator's support?

## Considered Options

- (a) A few colours in the configuration: an accent and the text on it, for light and dark.
- (b) An operator stylesheet file that the server serves next to its own.
- (c) Colours and free texts for every state of the viewer page now (not discussed in a source).
- No change: operators who need their colours put their own page in front (not discussed in a source).

## Decision Outcome

Chosen option: (a). A few named colours can be checked for contrast and keep working across
releases. A stylesheet (b) gives more control, but it can hide text, break the layout after an
update, and bring in content the policy then has to allow. Free texts (c) are a later step: they need
translations and an answer to how a changed text stays safe. This record keeps room for them.

### The settings

```json
"branding": {
  "name": "Example Co.",
  "colors": {
    "light": { "accent": "#0b6e4f", "accentText": "#ffffff" },
    "dark": { "accent": "#5fd6ac", "accentText": "#0d1117" }
  },
  "support": { "name": "IT Service Desk", "url": "https://intranet.example/help" }
}
```

- `branding.colors.light` and `.dark`: each an `accent` and an `accentText`, both `#rrggbb`. Other
  forms of colour are refused, so the server can check contrast and no value can carry CSS.
- Either scheme may be left out. That scheme keeps the default colours.
- `branding.support.name`: 1 to 60 characters, the rules of `branding.name`.
- `branding.support.url`: an absolute `https://` or `http://` address, the rules of `http.page.url`.
  Other schemes, `mailto:` among them, wait until someone asks for them.
- Both keys live in `src/options/branding.js`, next to the other branding keys.

### Where the colours go

| Page | Before | With `branding.colors` |
| --- | --- | --- |
| Viewer page | `viewer.css`, `style-src 'self'` | a second file of its own, `/live/_/brand.css`, made at start |
| Its report | the report's defaults | the same file sets `--pk-accent`, `--pk-accent-text` and `--pk-focus`, and mixes `--pk-accent-soft`, `--pk-drop` and `--pk-note` from the accent, light and dark |
| Download pages | an inline style allowed by its hash | the colours go into that style, and the policy allows it by its hash |
| MCP page | an inline style, `style-src 'unsafe-inline'`, no accent | a style allowed by its hash, as the download pages have. The colours go into it: links, the endpoint's frame, the focus ring |

- One function makes the colour block from the settings. Each page takes it from there.
- No page's Content-Security-Policy is loosened. The MCP page's is tightened.
- The report's tips take the accent through `--pk-note`, so they do not stay blue next to the
  operator's accent.
- The report's other colours stay: the zones, the charts, the heatmap and the warnings are not the
  accent. A host page that wants more sets the `--pk-*` tokens itself, as before.

### Contrast

`check-config` warns, per scheme, when:

- `accentText` on `accent` is below 4.5:1 (the buttons)
- `accent` on the pages' and the report's background, or on the tint the report mixes from it
  (`--pk-accent-soft`), is below 4.5:1 (links and the report's accent text)

It is a warning, not a problem: the server starts, and the operator decides. The start log says the
same once.

### The support line

- With `branding.support`, the viewer page's header names it as a link at the top right:
  "Help: IT Service Desk".
- The viewer page's own message pages ("Sign-in failed", "Report page not available") name it above
  the request id.
- The download pages and the MCP page do not show it.
- The report's own line for IT support stays as it is.

### Consequences

- Good: the three pages and the viewer's report match the operator's accent in light and dark.
- Good: no page's policy is loosened, and the MCP page's no longer allows any inline style. The
  colours are checked values, not CSS.
- Good: a reader on the viewer page sees whom to ask.
- Bad: two more settings to document and test, and one more file on the viewer page.
- Bad: only the accent changes. A design that needs another background or font needs a host page.
- Bad: the download and MCP pages' style hash depends on the configuration. A test pins it per
  setting.

## Later

- The free texts of #1005 (state words, the operator's own help text): a later record.
- `mailto:` and other schemes for `branding.support.url`, and the support line on the download and
  MCP pages, when someone asks.
