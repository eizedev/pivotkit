# pivotkit-xlsx

The reader plugin for Excel workbooks. A workbook is hostile input.
The root [AGENTS.md](../../AGENTS.md) and pivotkit-core's reader rules apply too.
What is refused and what a workbook may cost: [Untrusted workbooks](../../docs/file-security.md#untrusted-workbooks).

## Commands

```bash
npm test -w pivotkit-xlsx       # node --test on generated workbooks
npm run build -w pivotkit-xlsx  # dist/ for pages without a bundler
npm run size -w pivotkit-xlsx   # gzip size; fails above SIZE_BUDGET_KIB
npm run bench -w pivotkit-xlsx  # a 94,000-row workbook (-- --browser for Chromium)
```

Run `size` and `bench` after a change of the reader.

## How a workbook is read

- `src/index.js` is the descriptor. It imports nothing: the reader loads with the first workbook.
- `zip.js` checks the ZIP directory before it unpacks anything. It unpacks a part piece by piece, never
  beyond the size the directory states.
- `xml-reader.js`, with `utf8.js` and `xml-tag.js`, is the only code that reads the bytes of an XML
  part. Never search or parse a part anywhere else: what is checked must be what is read.
- Each part has a grammar: the elements it may hold and what each one does (`workbook.js`, `styles.js`,
  `sheet.js`, `shared-strings.js`). An element without a place in it is left out with all it holds, or
  refused when the grammar names it in `fixed`.
- The sheet is read before the shared strings, so only the strings its cells name are kept.
- pivotkit-core's `createTable` builds the table.

## Rules

- **Refuse, never guess.** Where a value could be read in two ways or would be lost, the read ends as
  `DAMAGED`. The message names the part or the cell. Cells left out on purpose are counted in a note.
- **Text is UTF-8.** Invalid bytes are refused, never replaced. `part.js` then reads the part again
  only to name the cells.
- **No document type, no entities.** Both are refused as `XML_DECLARATION`.
- **Bound before you keep.** Count what grows with the file before you store it:

  | What | Bound |
  | --- | --- |
  | parts, and what they unpack to | `archiveEntries`, `unpackedBytes` |
  | rows, columns and cells with a value | `rows`, `columns`, `importCells` |
  | shared strings and formats | `importCells`, together |
  | the text cells add by naming one string again | `repeatedText` |
  | one text, tag, name, attribute or section, the depth, the sheets and the formats | a constant in the file that reads it |

- **Time grows with the length of the part.** A pattern must not read a text again and again. Do not use a
  long text as a key of a `Map` or an object: names have at most 1,000 characters for that reason.
- **Keep no piece of the part.** A short text cut from it keeps the whole piece in memory. Pass a text
  that stays through `ownText`.
- **Give the event loop its turns.** Call `between` in every loop that grows with the file (`createTurns` in `pivotkit-core/internal`).
  It also ends an aborted read.
- **No worker.** A plugin runs on the page, and a strict CSP blocks `blob:` workers. So use fflate's
  synchronous `Inflate`.

## Dependencies

- pivotkit-core takes a caret range, fflate an exact version.
- `dist/` bundles both. fflate's licence is in `dist/THIRD_PARTY_LICENSES.txt`.
- read-excel-file is a devDependency of pivotkit-core: tests read our Excel exports with it. The reader
  does not use it.

## Tests

- `test/make-xlsx.js` generates every workbook the tests read. None is committed.
- `SHEET_BOOKS` there are the multi-sheet workbooks the CLI and browser tests share.
- A new grammar or bound: test it with the part cut into pieces at every place (`xml-reader.test.js`,
  `utf8.test.js`), and with long texts (`hostile-texts.test.js`).
- `test/bench.js` measures the 94,000-row workbook.
