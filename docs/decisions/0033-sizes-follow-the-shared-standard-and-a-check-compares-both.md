---
title: Sizes follow the shared standard, and a check compares both
description: Corners, distances and the height of the toolbar's buttons follow the shared standard as the colours do. Tests compare pivotkit with a copy of the standard, and a weekly run compares the copy with its source. This amends 0032.
status: accepted
date: 2027-01-02
---

# 0033 Sizes follow the shared standard, and a check compares both

Sources: [#1911](https://github.com/eizedev/pivotkit/issues/1911),
[#1916](https://github.com/eizedev/pivotkit/issues/1916)

This record amends [0032](0032-default-colours-follow-a-shared-standard.md). That one covers colours
only, and says that no test compares the values. It stays binding for everything else.

## Context and Problem Statement

A report had the shared colours, but corners, distances and buttons of its own. Beside other parts of a page
it still looked different. The standard lies in another repository, so nobody noticed when one of the two
changed. What else follows the standard, and how does a difference show?

## Considered Options

- Colours only, and a comparison by hand.
- Every size of the standard, also for text and for the buttons over the table.
- The sizes that cost the table no room, and a check.

## Decision Outcome

Chosen option: the sizes that cost the table no room, and a check.

- Corners, distances and the height of the toolbar's buttons are the standard's, by the rules of 0032. An own
  value needs a written reason. The [theming page](../reference/theming.md#sizes-standard) lists them.
- The table shows at least as many rows as before.
- `scripts/shared-standard.css` is a copy of the standard's file. A test compares pivotkit's colours and sizes
  with it. Once a week a run compares the copy with its source and fails when a value differs.

### Consequences

- Good: a changed value that pivotkit takes from the standard is named, by a test or by the weekly run.
- Good: a pull request needs no other repository, since it is compared with the copy.
- Bad: the standard's file has no value of its own for a chart's grid and axis. The ECharts module draws them in
  other colours of that file, and a test compares those. When the module chooses others, no check says so, and
  when one of those colours changes alone, the test fails although the module's lines stay. Shared values for the
  lines would end both ([proposal](https://github.com/eizedev/powershell-universal-components/issues/875)).
- Bad: a change of the standard is noticed up to a week later, and somebody has to take it over.
