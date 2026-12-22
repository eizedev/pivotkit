# Changelog

All notable changes to `pivotkit-xlsx` are documented in this file. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this package adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- The reader in `dist/` is about 2.5 KiB smaller (gzip).
- Depends on read-excel-file 9.3.27 (was 9.3.20) and fflate 0.8.4 (was 0.8.3). Workbooks that other
  programs write read better:
    - Sheets whose rows and cells have no address (`r`) are read in their order. They were refused as
      damaged. They count against `rows` and `importCells` before they are parsed, as others do.
    - A date and time written as text (`t="d"`, a Strict Open XML workbook) reads as written. It was
      shifted by the time zone of the computer.
    - `true` and `false` are read in a true/false cell, beside `1` and `0`.
    - Japanese, Taiwanese and Buddhist era formats and long elapsed times (`[sss]`) are read as dates.

## [0.12.1] - 2026-12-14

### Changed

- Depends on `pivotkit-core` `^0.15.1` (was `^0.15.0`).

## [0.12.0] - 2026-12-13

### Changed

- Depends on `pivotkit-core` `^0.15.0` (was `^0.14.0`): a host updates both together, or it gets two
  copies of pivotkit-core.
- **Breaking:** the workbook's pivot sorts a text field of month or day names, such as a `Month` column of "Jan"
  to "Jun", in calendar order when the view does not sort it, from pivotkit-core.
  `{ "field": "Month", "by": "label" }` in the view keeps A to Z
  ([upgrading](https://github.com/eizedev/pivotkit/blob/ebc83c50efad58c33a2f4f8aa7a0601fc22d4491/docs/getting-started/upgrading.md?plain=1#L146), [#1297](https://github.com/eizedev/pivotkit/issues/1297)).

## [0.11.0] - 2026-12-10

### Changed

- Depends on `pivotkit-core` `^0.14.0` (was `^0.13.0`): a host updates both together, or it gets two
  copies of pivotkit-core.
- The reader keeps a workbook's first row as the header when one wide row follows it, as
  pivotkit-core's import does. Its budget is 33.7 KiB gzip
  ([#898](https://github.com/eizedev/pivotkit/issues/898)).

## [0.10.0] - 2026-12-01

### Changed

- Depends on `pivotkit-core` `^0.13.0` (was `^0.12.1`): a host updates both together, or it gets two
  copies of pivotkit-core.

## [0.9.1] - 2026-11-30

### Changed

- Depends on `pivotkit-core` `^0.12.1` (was `^0.12.0`).

## [0.9.0] - 2026-11-29

### Changed

- Depends on `pivotkit-core` `^0.12.0` (was `^0.11.0`): a host updates both together, or it gets
  two copies of pivotkit-core.
- Depends on read-excel-file 9.3.20 (was 9.3.17). The reader loads 33.5 KiB gzip.
- The README says that people drop a workbook onto the report, pick its sheet in the preview and
  check each column's type, with a link to loading your own data.

## [0.8.0] - 2026-11-26

### Changed

- Depends on `pivotkit-core` `^0.11.0` (was `^0.10.0`): a host updates both together, or it gets
  two copies of pivotkit-core.
- The README says that a minor release of 0.x can break things, with links to Versioning and Upgrading.

## [0.7.0] - 2026-11-24

### Fixed

- The column check before parsing counts a row as wide as the parser builds it. A row whose cells
  all name one column, such as `A1`, `A2` and `A3`, is as wide as its number of cells. Such a row
  over `limits.columns` or `limits.importCells` is refused before the sheet is parsed.
- A sheet name with a raw `>` in its quoted value, such as `name="A>B"`, names the sheet. That is
  legal XML, though Excel writes `&gt;`. pivotkit-xlsx refused such a workbook as having no worksheet.

### Changed

- Depends on `pivotkit-core` `^0.10.0` (was `^0.9.0`): a host updates both together, or it gets
  two copies of pivotkit-core.
- A text cell's number that both notations read reads in the notation of the `locale`, as in a
  comma-separated file, with the note `DECIMAL_MARK`. Before, such a cell read as German when it
  had a comma and as English when it had a point, in every locale:
  - `"1,234"` reads as 1.234 in a German locale, as before, and as 1234 in an English one.
  - `"1.500"` reads as 1500 in a German locale, where it read as 1.5, and as 1.5 in an English one.

  A column whose other values fit only one notation reads in that one, as `"2,5"` makes a column
  German. Needs the pivotkit-core of the same release.
- The XML checks of a workbook are split into smaller files: the declaration check, the guard, the
  sheet filter, the entry count, and how the parser reads tags and attributes. A workbook reads the
  same, and the messages stay the same.

## [0.6.0] - 2026-11-22

### Changed

- Depends on `pivotkit-core` `^0.9.0` (was `^0.8.0`): a host updates both together, or it gets
  two copies of pivotkit-core.
- **Breaking:** needs Node 24 or later. Node 22 is no longer supported
  ([upgrading](https://github.com/eizedev/pivotkit/blob/152bc7809fd41021a0650996f685e657cf1fbb89/docs/getting-started/upgrading.md?plain=1#L176), [#519](https://github.com/eizedev/pivotkit/issues/519)).
- Depends on read-excel-file 9.3.17 (was 9.3.14). The reader loads 32.5 KiB gzip.

## [0.5.0] - 2026-11-18

### Changed

- Depends on `pivotkit-core` `^0.8.0` (was `^0.7.0`): a host updates both together, or it gets
  two copies of pivotkit-core.

## [0.4.0] - 2026-11-16

### Changed

- Depends on `pivotkit-core` `^0.7.0` (was `^0.6.1`): a host updates both together, or it gets
  two copies of pivotkit-core.

## [0.3.1] - 2026-11-14

### Fixed

- Workbooks with namespace-prefixed elements are checked like unprefixed ones
  ([GHSA-c6vh-q36c-92r3](https://github.com/eizedev/pivotkit/security/advisories/GHSA-c6vh-q36c-92r3)).
- A workbook of a few hundred kilobytes with millions of shared strings or cell formats made
  read-excel-file keep an entry for each, bounded only by `limits.unpackedBytes`: 100 MiB of
  one-letter shared strings took 2.4 s and about 570 MB, 100 MiB of `<xf/>` about 2.2 GB. Only the
  shared strings up to the highest one a cell of the sheet names are now handed to the parser, and
  the strings and formats kept count together against `limits.importCells` (plus 1,000 rows for a
  title block; with a namespace prefix too), refused with `LIMIT_EXCEEDED` while they are unpacked;
  the first case now takes 0.3 s and about 120 MB
  ([#237](https://github.com/eizedev/pivotkit/issues/237)).
- A comment, CDATA section or processing instruction inside a row with `</row>` in it no longer ends
  the row early: the filter skips it as the parser does. Such a CDATA section made a readable sheet
  fail with `DAMAGED` ([#238](https://github.com/eizedev/pivotkit/issues/238)).
- A quoted `>` or `/>` in an attribute of a row tag no longer ends the tag in the sheet filter, which
  then left the row out as empty; the row is read and checked as any other
  ([#324](https://github.com/eizedev/pivotkit/issues/324)).
- A workbook whose relationships name the sheet itself as its shared strings or styles is refused as
  `DAMAGED` ([#237](https://github.com/eizedev/pivotkit/issues/237)).

## [0.3.0] - 2026-11-14

### Changed

- Depends on `pivotkit-core` `^0.6.0` (was `^0.5.0`): a host updates both together, or it gets
  two copies of pivotkit-core.

## [0.2.0] - 2026-11-13

### Changed

- Depends on `pivotkit-core` `^0.5.0` (was `^0.4.0`): a host updates both together, or it gets
  two copies of pivotkit-core.
- npm keywords `pivot-grid` and `pivottable`, as the repository's topics.
- npm keyword `pivot-table` ([#172](https://github.com/eizedev/pivotkit/issues/172)).
- A workbook over `limits.archiveEntries` or `limits.unpackedBytes` throws `LIMIT_EXCEEDED` with
  `details` `{ limit, value, max, file }`, as every other limit does, not `INVALID_FILE` with the
  reason `LIMIT` ([#208](https://github.com/eizedev/pivotkit/issues/208)).
- Markup between a sheet's rows that is no row (a comment) and what follows its `</sheetData>`
  (merged cells, conditional formats, print settings) are no longer handed to read-excel-file, which
  reads nothing there; shared strings and styles stream into the archive it gets instead of being
  unpacked whole first.

### Fixed

- A workbook a few dozen kilobytes small whose XML is padded with whitespace (tens of megabytes
  unpacked, under every default limit) took about a minute and a gigabyte of memory and then failed
  with `DAMAGED` ("Maximum call stack size exceeded"): read-excel-file parses a sheet in pieces and
  reads an unfinished text or tag again from its start with every piece. Runs of whitespace in text
  and between attributes are now cut to 128 KiB before it parses a part, and a text, comment, CDATA
  section or processing instruction of more than 1 MiB, or a tag of more than 256 KiB, is refused as
  `DAMAGED` at once (an Excel cell holds at most 32,767 characters). Such a workbook of 50 MiB unpacked is read in about half a
  second with about 200 MB of memory.
- The position of a cell or row (`r`) is read in single quotes, with whitespace around `=` and after
  a line break too, so such a value far out is refused before parsing like any other; a row of many
  unclosed `<c ` tags is scanned in linear time, no longer quadratic; a row inside a comment, CDATA
  section or processing instruction between rows is no longer read as data.

## [0.1.0] - 2026-11-11

First release.

### Added

- The reader plugin for Excel workbooks (.xlsx) of `pivotkit-core/import`, plugin API 1
  ([#44](https://github.com/eizedev/pivotkit/issues/44)): the first visible sheet or the one asked for
  (`sheets()` lists them), dates from the cell formats, a formula's saved value, a cell with an Excel
  error as blank with a note. Before anything is parsed: `.xls`, `.xlsb`, macro and password-protected
  workbooks are refused with what to do; the ZIP directory's parts and unpacked size are checked
  against `limits.archiveEntries` and `limits.unpackedBytes`; a part that unpacks to more than its
  directory states stops the read; `<!DOCTYPE` and `<!ENTITY` in an XML part are refused. Rows without
  a value (a used range of formatted empty cells) are left out while the sheet is unpacked. Built on
  read-excel-file 9.3.14 (MIT), which gets an uncompressed archive of only the parts it needs, so no
  worker is started and a strict Content-Security-Policy works. `dist/` holds a bundle for pages
  without a bundler, with `THIRD_PARTY_LICENSES.txt`.

[Unreleased]: https://github.com/eizedev/pivotkit/compare/pivotkit-xlsx@0.12.1...HEAD
[0.12.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-xlsx@0.12.0...pivotkit-xlsx@0.12.1
[0.12.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-xlsx@0.11.0...pivotkit-xlsx@0.12.0
[0.11.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-xlsx@0.10.0...pivotkit-xlsx@0.11.0
[0.10.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-xlsx@0.9.1...pivotkit-xlsx@0.10.0
[0.9.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-xlsx@0.9.0...pivotkit-xlsx@0.9.1
[0.9.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-xlsx@0.8.0...pivotkit-xlsx@0.9.0
[0.8.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-xlsx@0.7.0...pivotkit-xlsx@0.8.0
[0.7.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-xlsx@0.6.0...pivotkit-xlsx@0.7.0
[0.6.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-xlsx@0.5.0...pivotkit-xlsx@0.6.0
[0.5.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-xlsx@0.4.0...pivotkit-xlsx@0.5.0
[0.4.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-xlsx@0.3.1...pivotkit-xlsx@0.4.0
[0.3.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-xlsx@0.3.0...pivotkit-xlsx@0.3.1
[0.3.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-xlsx@0.2.0...pivotkit-xlsx@0.3.0
[0.2.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-xlsx@0.1.0...pivotkit-xlsx@0.2.0
[0.1.0]: https://github.com/eizedev/pivotkit/releases/tag/pivotkit-xlsx@0.1.0
