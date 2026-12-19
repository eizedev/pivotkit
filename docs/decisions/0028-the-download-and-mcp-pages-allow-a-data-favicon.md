---
title: The download and MCP pages allow a data favicon
description: The download pages and the MCP page always carry a favicon, the operator's icon or an empty data image, and their Content-Security-Policy always allows data images. This amends 0027.
status: accepted
date: 2026-12-19
---

# 0028 The download and MCP pages allow a data favicon

Sources: [#811](https://github.com/eizedev/pivotkit/issues/811),
[#1496](https://github.com/eizedev/pivotkit/pull/1496), the maintainer's acceptance (2026-12-19)

This record amends [0027](0027-the-operators-colours-and-support-line-on-the-servers-pages.md),
which says that no page's Content-Security-Policy is loosened. 0027 stays binding for everything
else. 0027 is accepted, so it is not edited here and does not link this record, as
[0025](0025-the-viewer-tab-keeps-the-view-until-another-link-opens.md) explains for amending records.

## Context and Problem Statement

The download pages and the MCP page send `default-src 'none'`. They allowed `img-src data:` only
with the operator's icon (`branding.icon`). Without it they had no favicon link. Firefox then asks
for `/favicon.ico` on its own, the policy refuses it, and the console shows an error on every such
page. The browser tests ignored that message.

The viewer page is not affected. It has no icon link without `branding.icon` either, but its
policy has `img-src 'self'`. So Firefox's own `/favicon.ico` request is allowed, the server answers
404, and the console stays clean. It keeps no icon link.

How do the download and MCP pages stop that request without an error?

## Considered Options

- (a) An empty favicon, `<link rel="icon" href="data:,">`, and `img-src data:` in the policy always.
- (b) The empty favicon alone, with the policy unchanged.
- (c) `img-src 'self'` and a `/favicon.ico` route (not discussed in a source).

## Decision Outcome

Chosen option: (a). #811 names only the `<link>`, that is option (b). The `img-src data:` change
is new in this record, because (b) alone does not work. Measured in the Playwright versions of the
browser tests: with (b), Firefox and Chromium both log a refusal of `data:,`. With (a), no engine
logs anything and no `/favicon.ico` request is made.

### Consequences

- Good: no console error on these pages in any engine, and the browser tests need no ignore.
- Good: one policy per page, the same with and without `branding.icon`.
- Bad: every deployment's download and MCP pages allow `data:` images, as those with an icon
  already did. A `data:` image loads nothing from elsewhere and sends nothing. The pages escape
  every text they write, so no image can be injected.
- Not chosen, (c): it would keep `data:` images out of the policy. But every page would load
  `/favicon.ico` from the server on each visit, and the server would need a route that answers
  only that. Pages behind a proxy or a path prefix would also have to reach it.
