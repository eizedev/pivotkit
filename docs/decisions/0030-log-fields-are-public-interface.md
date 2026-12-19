---
title: The server's log fields are public interface
description: The field names and event values of the server's log are public interface under the same rules as every other one. Before 1.0.0, a minor release may rename or remove one and marks it Breaking; there is no stronger promise.
status: accepted
date: 2026-12-19
---

# 0030 The server's log fields are public interface

Sources: [#1489](https://github.com/eizedev/pivotkit/issues/1489),
[#1521](https://github.com/eizedev/pivotkit/pull/1521), the maintainer's acceptance (2026-12-19)

## Context and Problem Statement

Operators parse the server's log: collectors map its fields to their own model, and alerts match
its `event` values. Pagestone takes over the same format (#1489). A renamed field breaks such a
parser without a word.

Are the field names and `event` values public interface, and what does pivotkit promise about them?

## Considered Options

- (a) Public interface under the rules of [Versioning](../versioning.md), like every other one.
- (b) Not public interface: free to change in any release (not discussed in a source).
- (c) A stronger promise than the rest, such as no rename before 1.0.0 (not discussed in a source).

## Decision Outcome

Chosen option: (a). Before 1.0.0, a minor release may rename or remove a field or an `event`
value, and its changelog marks that **Breaking**. There is no stronger promise. Reason: renaming a field is a break for the operators who parse it (#1489). The reason for
no stronger promise is not recorded.

[Versioning](../versioning.md#what-is-public-interface) lists the log among the public interface, and
[its lines](../reference/operations.md#lines) list the fields.

### Consequences

- Good: an operator finds every rename in the changelog and the upgrading page, as for any other break.
- Bad: before 1.0.0, a minor release can still change a field. A parser checks the changelog at each
  minor release.
