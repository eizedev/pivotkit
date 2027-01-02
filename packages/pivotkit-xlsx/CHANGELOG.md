# Changelog

All notable changes to `pivotkit-xlsx` are documented in this file. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this package adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.17.0] - 2027-01-02

### Changed

- Depends on `pivotkit-core` `^0.20.0` (was `^0.19.0`).

## [0.16.0] - 2026-12-31

### Changed

- Depends on `pivotkit-core` `^0.19.0` (was `^0.18.0`).

## [0.15.0] - 2026-12-29

### Added

- `decimal` picks the decimal mark of text in a number column by name or position. Excel numbers stay as they are
  ([#953](https://github.com/eizedev/pivotkit/issues/953),
  [#1708](https://github.com/eizedev/pivotkit/pull/1708), thanks @KirDE).

### Changed

- Depends on `pivotkit-core` `^0.18.0` (was `^0.17.0`).

### Fixed

- Cancel works between columns while the workbook reader finds the types and converts the values
  ([#1561](https://github.com/eizedev/pivotkit/issues/1561),
  [#1593](https://github.com/eizedev/pivotkit/pull/1593), thanks @KirDE).

## [0.14.0] - 2026-12-28

### Added

- The note `FORMULAS_ALL_ZERO`: a sheet of an XlsxWriter workbook whose formulas are all saved as 0, the value
  it writes for a result it does not know. The table keeps the 0
  ([#1562](https://github.com/eizedev/pivotkit/issues/1562)).

### Changed

- Depends on `pivotkit-core` `^0.17.0` (was `^0.16.1`).

### Security

- This release fixes a vulnerability. Update every pivotkit package you use. Details:
  [security advisory](https://github.com/eizedev/pivotkit/security/advisories/GHSA-w7qv-76v5-wjqp).

## [0.13.1] - 2026-12-27

### Changed

- Depends on `pivotkit-core` `^0.16.1` (was `^0.16.0`).

### Security

- This release fixes a vulnerability. Update every pivotkit package you use. Details:
  [security advisory](https://github.com/eizedev/pivotkit/security/advisories/GHSA-r64w-5r7h-rfjv).

## [0.13.0] - 2026-12-23

### Added

- The note `FORMULAS_WITHOUT_VALUE` counts the formulas a program saved without their result, as
  ImportExcel does without `-Calculate`. It counts them in every row, also in one that holds nothing else
  and is missing in the table. They were empty without a word
  ([what to do](https://pivotkit.eize.dev/use/load-data/#empty-column)).

### Changed

- Depends on `pivotkit-core` `^0.16.0` (was `^0.15.1`): a host updates both together, or it gets two
  copies of pivotkit-core.
- pivotkit-xlsx reads workbooks with a reader of its own instead of read-excel-file. An ordinary workbook
  gives the same table, in less time and memory, and the reader is 20.5 KiB instead of 33.0 KiB (gzip).
- **Breaking:** more workbooks that break the file format are refused as `DAMAGED`, instead of read with a
  value missing or wrong. The entries below say which. Open such a workbook in Excel and save it, or correct
  the program that writes it ([upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141)).
- A workbook with tags that do not fit, such as one that is not closed, is refused as `DAMAGED`. So is a
  cell that breaks the format, such as one with two values, and the message names it where it can. Some of
  these workbooks were read with a value missing or a wrong one.
- A workbook with text that is not valid UTF-8 is refused as `DAMAGED`. The message names the first five
  cells with such text and how many more there are. Such text was read with wrong characters.
- An ISO date with a day the calendar does not have, such as 30 February, is refused as `DAMAGED`. It was
  read as a day in the next month.
- Content for some versions of Excel only is left out, with the note `CELLS_LEFT_OUT` where a cell lacks
  some. Around a shared string, a format or a sheet it is refused.
- A number that is not decimal, such as `0x1F`, a cell in the wrong row and a second list of cells are
  refused as `DAMAGED`. A number in a date format that is no date is an empty cell, with the
  note `ERROR_CELLS`: a negative one with a time, such as a duration below zero, or one after the year
  9999. It gave a wrong date such as `1899-12-28T04:30:00` or `+010000-01-01`. A day before 1900 stays a
  date. Where the format has a section for negative numbers (`yyyy-mm-dd;-0`), a negative one is that number.
- A cell with a value where its type has no place for it, such as `<is>` in a number cell, is refused as
  `DAMAGED`. It was read as empty. So is a cell or a shared string without a value that holds a text outside the
  elements for one, and an element inside a value.
- A workbook is refused as `DAMAGED` when a part that is read is in the file twice, also when the two names
  differ only in upper and lower case. Programs differ in which of the two they read. The parts read are the
  chosen sheet, the shared strings, the formats, the list of sheets, its relationships and the content types.
- `sheets()` gives the names of the sheets cleaned as column names are, and numbers those that look the same.
  `sheet` takes the name in the file too. A workbook with more than 10,000 sheets is refused as `DAMAGED`.
- A workbook that names its formats in a part it does not hold is refused as `DAMAGED`. Its dates were
  read as numbers. A part whose name differs only in upper and lower case is found.

### Fixed

- A long read lets the page run about every 100 ms. The page froze, and Cancel had no effect until the
  whole workbook was read ([#161](https://github.com/eizedev/pivotkit/issues/161)).
- Numbers in a date format without separators (`yyyymmdd`, `hhmm`) or with an era or a Buddhist year are
  dates. A cell without a format takes the workbook's first one. A format that shows only negative
  numbers as dates, such as `0;yyyy`, no longer makes a date of the others.
- A workbook written by SheetJS is no longer refused as a macro workbook
  ([#1556](https://github.com/eizedev/pivotkit/issues/1556)).
- A date written as text in the ISO form is the date and time in the file. It shifted by the time zone of
  the machine ([#1557](https://github.com/eizedev/pivotkit/issues/1557)).
- A workbook that writes its 1904 date system as `date1904="true"` gets the right dates. They were
  1,462 days too early.
- A sheet whose name holds one of Excel's escapes, such as `_x005F_`, is listed by the name Excel shows and
  can be read.
- Cells and rows without an address, values `true` and `false` in a cell, and text in CDATA are read.
  Some of these workbooks were refused, or the text was missing.

### Security

- A crafted workbook of a few kilobytes could take minutes to read and gigabytes of memory. Affected:
  every version up to and including 0.12.1. The reader now bounds
  what one part, tag, name, attribute, text and format may cost, however many use it. It refuses a sheet
  whose cells repeat texts to more than `limits.repeatedText`. Memory still grows with the cells: the
  [measured costs and limits](https://pivotkit.eize.dev/security/#untrusted-workbooks) are in the docs.
  Update pivotkit-core too.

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

[Unreleased]: https://github.com/eizedev/pivotkit/compare/pivotkit-xlsx@0.17.0...HEAD
[0.17.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-xlsx@0.16.0...pivotkit-xlsx@0.17.0
[0.16.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-xlsx@0.15.0...pivotkit-xlsx@0.16.0
[0.15.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-xlsx@0.14.0...pivotkit-xlsx@0.15.0
[0.14.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-xlsx@0.13.1...pivotkit-xlsx@0.14.0
[0.13.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-xlsx@0.13.0...pivotkit-xlsx@0.13.1
[0.13.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-xlsx@0.12.1...pivotkit-xlsx@0.13.0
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
