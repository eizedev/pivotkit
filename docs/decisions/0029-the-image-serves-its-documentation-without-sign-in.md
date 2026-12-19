---
title: The image serves its documentation without sign-in
description: The container image serves this documentation at /docs/ without sign-in, on by default while the branding keeps pivotkit's name, with a policy of its own origin and hashes.
status: accepted
date: 2026-12-19
---

# 0029 The image serves its documentation without sign-in

Sources: [#1477](https://github.com/eizedev/pivotkit/issues/1477) and the approach in its comment,
[#1509](https://github.com/eizedev/pivotkit/pull/1509), [#1515](https://github.com/eizedev/pivotkit/issues/1515),
the code comments in `packages/pivotkit-server/src/docs.js` and `docs-policy.js`, the maintainer's
acceptance (2026-12-19)

## Context and Problem Statement

An installation without internet access cannot open pivotkit.eize.dev. The container image now
holds the documentation site of its release and serves it at `/docs/`. Every other route of the
server, apart from a few pages such as `/icon.png`, needs a token.

Do the pages need sign-in, are they on by default, and what may they load?

## Considered Options

- (a) Open pages, like `/icon.png`, on by default while the branding keeps pivotkit's name, with a
  setting to turn them off.
- (b) Pages behind sign-in (not discussed in a source).
- (c) Off by default, on with a setting. The body of #1477 proposed it: the pages add a route and
  image size, most installations can reach the public site, and nothing changes for existing ones.

## Decision Outcome

Chosen option: (a). The approach in #1477's comment replaced (c) with it.

- The pages need no token. They are the documentation of the software, not data of the
  installation (`docs.js`).
- `docs.serve` decides: `auto` (default) serves them while `branding.name` is pivotkit's, `on`
  serves them under any name, `off` never. Off, every path under `/docs` answers 404.
- With a name of its own, `auto` serves nothing: an operator who renamed the product gets no page
  that names pivotkit again (#1477).
- Each page and file allows the server's own origin, `data:` images, and the site's inline code by
  its hashes, never by `'unsafe-inline'`. The server reads the hashes from the site's files at the
  start (`docs-policy.js`). The server's other pages allow inline code by its hash too
  ([0027](0027-the-operators-colours-and-support-line-on-the-servers-pages.md)). The reason for
  hashes over `'unsafe-inline'` on these pages is not recorded.

Reason for open and on by default over (c), as the maintainer gave it when accepting this record:
it can be switched off. An operator who does not want pages without sign-in sets
`{ "docs": { "serve": "off" } }`.

[The container image](../reference/container.md#docs) describes the setting, and
[Security](../security.md#content-security-policy) lists the policy.

### Consequences

- Good: an installation without internet access has its documentation, at the version it runs,
  with nothing to set up.
- Good: the pages load nothing from another origin and send nothing elsewhere.
- Bad: every image that keeps pivotkit's name serves pages without sign-in until the operator turns
  them off. They share the server's origin with the API and its other pages.
- Bad: the browser refuses inline code that a theme update adds elsewhere. The image test
  (`docker/docs-check.mjs`) opens the pages in CI and fails on a refusal.
