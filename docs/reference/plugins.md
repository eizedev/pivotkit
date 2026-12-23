---
title: Plugins
description: The official pivotkit plugins (pivotkit-xlsx for Excel workbooks), how to install them for React and the web component, and how to find and list plugins.
---

# Plugins

A plugin is a package of its own that adds what not every host needs. The report stays small for
the other hosts. Plugin API version 1 knows one kind of plugin: **readers**, which read a file format
into a table ([Loading files](import.md)). A plugin is a small descriptor. Its code loads only when a
person reads a file of its kind.

## Official plugins

Official plugins:

- are named `pivotkit-*`
- live in the [pivotkit repository](https://github.com/eizedev/pivotkit) next to the engine
- are tested with every change
- are published to npm by the repository's release workflow, with npm provenance

| Plugin | What | Size (gzip) | pivotkit-core |
| --- | --- | --- | --- |
| <span id="pivotkit-xlsx"></span>[`pivotkit-xlsx`](https://www.npmjs.com/package/pivotkit-xlsx) | Excel workbooks (`.xlsx`): one sheet, the first visible one or the one asked for; dates from the cell formats; the values Excel saved, never formulas. Refuses `.xls`, `.xlsb`, macro and password-protected workbooks, ZIP bombs and XML with a document type, before anything is parsed. | 0.2 KiB descriptor, 20.5 KiB when the first workbook is read | 0.16 (plugin API 1) |

### pivotkit-xlsx

With a bundler, for React or the web component in a built app:

```bash
npm install pivotkit-xlsx
```

In the report, it serves the Data menu and files dropped onto the report
([Load your own data](../use/load-data.md)):

```jsx
import xlsxReader from "pivotkit-xlsx";

<PivotReport data={rows} allowImport plugins={[xlsxReader]} />
```

```js
import "pivotkit-element";
import xlsxReader from "pivotkit-xlsx";

const report = document.querySelector("pivot-report");   // <pivot-report allow-import>
report.plugins = [xlsxReader];
```

pivotkit-element does not bundle pivotkit-xlsx. A page that reads only CSV and JSON loads none of it.

You can also use it on its own, with `readFile`:

```js
import { readFile } from "pivotkit-core/import";
import xlsxReader from "pivotkit-xlsx";

const table = await readFile(file, { plugins: [xlsxReader] });
```

Without a bundler, for the web component on a plain page, use the package's `dist/`. It holds the
plugin as ES modules with fflate bundled. Serve the whole `dist/` folder, because
the reader is a chunk that loads on demand. Its licences are in `dist/THIRD_PARTY_LICENSES.txt`.

```html
<pivot-report allow-import></pivot-report>
<script type="module" src="/assets/pivotkit-element/dist/index.js"></script>
<script type="module">
    import xlsxReader from "/assets/pivotkit-xlsx/dist/index.js";
    document.querySelector("pivot-report").plugins = [xlsxReader];
</script>
```

The plugin is code of the page. The report reads its files on the page, never in the import worker.
The workbook's reader loads only when the report reads the first workbook.

What it reads and refuses:

| | |
| --- | --- |
| Sheets | The first visible worksheet. Another one by name or position (`sheet`). `sheets(file)` from `pivotkit-xlsx/reader` lists them with `visible`, their names cleaned as column names are. It lists hidden sheets but reads one only when asked for it, or when all are hidden. Hidden rows and columns of a sheet are read like the others. |
| Values | - numbers, text (shared and inline) and booleans; Excel's escapes such as `_x000D_` are decoded, in sheet names too<br>- a date where the cell's format is a date format<br>- a formula's saved value. Formulas are not calculated: one that a program saved without its value is blank, with a note ([what to do](../use/load-data.md#empty-column)).<br>A cell with an Excel error (`#N/A`) or a number in a date format that is no date (a negative one with a time, or one after the year 9999) is blank, with a note. A time without a date reads as that time on 30 December 1899, Excel's day 0. |
| Dates and times | A date is wall clock, as the cell shows it. A date written as text in the ISO form, which some programs do, is too; with a time zone, it is converted to UTC. Whether a number is a date follows from the first section of its format, the one for positive numbers. |
| The used range | The reader leaves out rows without a value. A sheet whose formatting reaches row 900,000 below 94,000 rows of data reads as 94,000 rows, with a note. A value beyond `limits.rows` or `limits.columns`, or values that span more than `limits.importCells`, stop the read at that cell. |
| Shared strings and formats | The reader keeps only the shared strings the cells of the sheet name. The strings up to the highest one named and the formats count together against `limits.importCells`, plus 1,000 rows for a title block. Strings are numbered across the workbook, so the reader refuses a sheet that names a string past that limit. |
| Files of other programs | Cells and rows without an address count on from the one before. Prefixed names (`x:row`) and elements of other programs between the cells are fine. What is in markup for some versions of Excel only (`mc:AlternateContent`) is left out, with a note where a cell lacks something. |
| Refused | - `.xls` (Excel 97-2003), `.xlsb` and `.xlsm`<br>- any workbook with `vbaProject.bin` or the macro content type<br>- password-protected workbooks and encrypted ZIP entries<br>- a ZIP whose directory names more than `limits.archiveEntries` parts or more than `limits.unpackedBytes` bytes, checked before anything is unpacked<br>- a part that unpacks to more than its directory states<br>- `<!DOCTYPE` or `<!ENTITY` in any XML part it reads<br>- a workbook whose tags do not fit or whose text is not valid UTF-8 in what is read, as `DAMAGED` with the place ([what exactly](../security.md#untrusted-workbooks)) |
| Content-Security-Policy | It uses no worker, no `eval` and no inline script. A strict policy (`script-src 'self'`) works. |

??? info "Measured: 94,000 rows x 20 columns"
    `npm run bench -w pivotkit-xlsx` read two files on a Mac (Apple silicon, Node 26):

    - a generated ticket export of 94,000 rows and 20 columns of mixed types (12 MB)
    - the same with all 20 columns formatted to row 900,000 (52 MB)

    The numbers are approximate. Machines differ.

    | File | Time | More memory (RSS) |
    | --- | --- | --- |
    | 12 MB, 94,000 rows | 1.8 s | about 350 MB |
    | 52 MB, used range to row 900,000 | 7 s | about 460 MB |

    In the second file, most of the time goes into unpacking and passing over 16 million empty cells.

## Find plugins

- Official plugins: the table above, and `pivotkit-*` packages of the repository.
- Plugins of others carry the npm keyword `pivotkit-plugin`:
  [search npm](https://www.npmjs.com/search?q=keywords%3Apivotkit-plugin).
- To list your plugin on this page, open a pull request that adds it to a table "Plugins of others"
  here, with a link to its source.

!!! warning "A plugin runs in your page"
    A reader plugin is code that runs with the rights of your page. It sees the files people read
    with it. Use plugins whose source you can read, pin them to an exact version, and check a new
    version before you update. pivotkit checks a plugin's descriptor (`validatePlugin`) and the
    shape of the table it returns (`readFile`). It cannot make a plugin's own code safe.

## Write a plugin

The contract, the rules a reader follows and a complete example to copy:
[Write a plugin](write-a-plugin.md).
