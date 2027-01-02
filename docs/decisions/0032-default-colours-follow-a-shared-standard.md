---
title: The default colours follow a shared standard
description: A default colour is chosen by its job, then the shared value is taken. An own value needs a written reason, and a value that is better for every product changes the standard.
status: accepted
date: 2026-12-31
---

# 0032 The default colours follow a shared standard

Source: [#1907](https://github.com/eizedev/pivotkit/issues/1907)

Amended by [0033](0033-sizes-follow-the-shared-standard-and-a-check-compares-both.md) for sizes and the check.

## Context and Problem Statement

pivotkit had picked its default colours one by one. A report beside other charts on a page looked
different from them, and nothing said what a colour was for. How are the default colours chosen?

## Considered Options

- Colours of pivotkit's own, each the best for its place.
- One standard shared with other products, with as few differences as possible.

## Decision Outcome

Chosen option: the shared standard, so that a report and what stands beside it look alike.

- A colour is chosen by its job: telling things apart, an amount, two directions, a status, or a part of
  the interface such as a surface, a text, a line or the accent. Then the standard's value for that job is
  taken, in the light and in the dark theme.
- An own value is allowed only where no shared value can do the job. It needs a written reason.
  Measuring a little better in one theme is none.
- A value that is better for every product changes the standard, not only pivotkit. Three came
  this way: the accent `#176bc4`, and the orange and green for text and symbols, `#9a5700` and
  `#0b785c`.
- Where the standard has no value for a job, pivotkit has its own and names it as such.
- A value that is not aligned yet is a difference without a reason. The theming page says so there.
- The values and the reasons are in `scripts/colour-values.js`. The
  [theming page](../reference/theming.md#colour-jobs) has the jobs, every difference and the colours of
  pivotkit's own.

The PowerShell Universal components use the same standard. For people who work on both, further reading is their
[decision 0016](https://github.com/eizedev/powershell-universal-components/blob/main/docs/decisions/0016-a-colour-has-one-job.md),
[section 5 of their module standard](https://github.com/eizedev/powershell-universal-components/blob/main/docs/development/module-standard.md#5-it-fits-the-app)
and [their values](https://github.com/eizedev/powershell-universal-components/blob/main/shared/css/base-values.css).

### Consequences

- Good: a new use starts from its job. A test compares every package's copy with the colour file, and asks for a
  reason or a note where that file has an own value.
- Bad: pivotkit cannot change a shared colour alone.
- Bad: the values are kept in two repositories, so a change to the standard has to be made in both. No test
  compares them.
