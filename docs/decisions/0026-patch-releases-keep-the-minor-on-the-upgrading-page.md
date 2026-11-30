---
title: A patch release keeps its minor release on the upgrading page
description: The release pull request of a patch release removes no section of the upgrading page. The sections of the current minor release stay until the next minor release. This amends 0018.
status: accepted
date: 2026-11-30
---

# 0026 A patch release keeps its minor release on the upgrading page

Source: [#1090](https://github.com/eizedev/pivotkit/pull/1090)

This record amends [0018](0018-upgrading-page-for-the-newest-release.md) for patch releases. 0018
stays binding for everything else. 0018 is accepted, so it is not edited here and does not link
this record.

## Context and Problem Statement

0018 says the release pull request renames "In the next release" and removes the section of the
release before. For 0.12.1, the release before is 0.12.0, whose section "From 0.11 to 0.12" holds
the breaks of the minor release. Someone on 0.11 who installs 0.12.1 needs it. What does a patch
release do with the sections of the upgrading page?

## Considered Options

- Remove the section of the release before, as 0018 says (not discussed in a source).
- Keep the sections of the current minor release until the next minor release.

## Decision Outcome

Chosen option: keep the sections of the current minor release, as the maintainer decided for the
0.12.1 round. Reason: someone on the minor release before, who installs the newest patch, needs the
minor release's breaks.

- A patch release names its section "From 0.y.z to 0.y.(z+1)" and removes nothing.
- The next minor release removes the sections of the minor release before.
- [RELEASING.md](https://github.com/eizedev/pivotkit/blob/main/RELEASING.md) lists the step.

### Consequences

- Good: a reader on the minor release before finds every action for the newest patch on one page.
- Bad: during a minor release with several patches, the page holds one section per patch.
