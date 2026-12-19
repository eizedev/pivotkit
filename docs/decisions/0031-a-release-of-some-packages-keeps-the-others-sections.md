---
title: A release of some packages keeps the other packages' sections on the upgrading page
description: When not all packages move, the upgrading page's heading names those that do, and the release removes only their sections. This amends 0018.
status: accepted
date: 2026-12-19
---

# 0031 A release of some packages keeps the other packages' sections on the upgrading page

Sources: [#1522](https://github.com/eizedev/pivotkit/pull/1522), the maintainer's decision for the pivotkit-server
and pivotkit-mcp 0.12.0 round (2026-12-19)

This record amends [0018](0018-upgrading-page-for-the-newest-release.md) for releases in which not
all packages move. 0018 stays binding for everything else. 0018 is accepted, so it is not edited
here and does not link this record, as [0026](0026-patch-releases-keep-the-minor-on-the-upgrading-page.md)
does for patch releases.

## Context and Problem Statement

0018 says the release pull request removes the section of the release before. The packages have
version lines of their own: pivotkit-server 0.12.0 follows pivotkit-react and pivotkit-element
0.18.1, whose sections "From 0.17 to 0.18" and "From 0.18.0 to 0.18.1" still hold what someone on
pivotkit-react 0.17 must do. A heading "From 0.11 to 0.12" also does not say which packages it is about.

What does a release of some packages do with the upgrading page?

## Considered Options

- Remove every older section, as 0018 says (not discussed in a source).
- Name the packages in the heading, and remove only the sections of the packages that move.

## Decision Outcome

Chosen option: name the packages and remove only their sections. The reason is not recorded.

- When not all packages move, the heading names those that do: "pivotkit-server and pivotkit-mcp:
  from 0.11 to 0.12".
- A minor release removes the sections of the minor release before of each package it moves to a
  new minor. The sections of the other packages stay.
- [RELEASING.md](https://github.com/eizedev/pivotkit/blob/main/RELEASING.md) lists the step, and
  `scripts/check-release-pr.js` checks it.

### Consequences

- Good: a reader of a package that did not move still finds its actions on the page.
- Bad: the page can hold sections of several version lines at once.
- Bad: the check knows a section's packages only from its heading. A heading without names counts
  for every package whose minor release before it leads to.
