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
| <span id="pivotkit-xlsx"></span>[`pivotkit-xlsx`](https://www.npmjs.com/package/pivotkit-xlsx) | Excel workbooks (`.xlsx`): one sheet, the first visible one or the one asked for; dates from the cell formats; the values Excel saved, never formulas. Refuses `.xls`, `.xlsb`, macro and password-protected workbooks, ZIP bombs and XML with a document type, before anything is parsed. | 0.2 KiB descriptor, 21 KiB when the first workbook is read | 0.19 (plugin API 1) |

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
| Refused | - `.xls` (Excel 97-2003), `.xlsb` and `.xlsm`<br>- any workbook with `vbaProject.bin` or the macro content type<br>- password-protected workbooks and encrypted ZIP entries<br>- a ZIP whose directory names more than `limits.archiveEntries` parts or more than `limits.unpackedBytes` bytes, checked before anything is unpacked<br>- a part that unpacks to more than its directory states<br>- `<!DOCTYPE` or `<!ENTITY` in any XML part it reads<br>- a workbook whose tags do not fit or whose text is not valid UTF-8 in what is read, as `DAMAGED` with the place ([what exactly](../file-security.md#untrusted-workbooks)) |
| Content-Security-Policy | It uses no worker, no `eval` and no inline script. A strict policy (`script-src 'self'`) works. |

??? info "Measured: 94,000 rows x 20 columns"
    `npm run bench -w pivotkit-xlsx` reads a generated ticket export of 94,000 rows and 20 columns
    of mixed types, then the same data with all 20 columns formatted to row 900,000.

    Medians of three runs on 2026-12-29 (Windows 11, Intel Core Ultra 9 285, 64 GB, Node 24.22.3).
    Each read starts in a fresh Node process without a warm-up. Timing starts with the file in
    memory and includes loading the reader. Memory is the largest increase in resident memory
    (RSS) sampled every 5 ms, on progress and at the end. Short peaks can be missed.

    | File | Unpacked | Time | More memory (RSS) |
    | --- | --- | --- | --- |
    | 12.2 MB, 94,000 rows | 81.1 MB | 2.3 s | 328 MB |
    | 52.2 MB, used range to row 900,000 | 482.4 MB | 9.3 s | 434 MB |

    In the second file, most of the time goes into unpacking and passing over 16 million empty cells.

??? info "From choosing an Excel file to its preview"
    The same 424,448 rows took 177 MB plain and 200 MB with a fill on every cell. The plain
    workbook took over 1 GB of extra memory to preview. The formatted one exceeded the limit on
    unpacked parts. Raising the [file size limit](../concepts/limits.md) alone cannot make it fit.

    Each pair has identical values in 20 columns, ten 32-character codes and ten numbers per row.
    The formatted sheet uses 256 different fills, filters the range and freezes the header.

    Each browser column gives the time from the file input's change to the preview or refusal
    and the largest increase in resident memory over the level before choosing the file.
    Sizes are in decimal MB. At this point the preview holds the values as read and as typed.
    The encoded columns the report builds on import cost more memory again.

    | File (MB) | Rows | Unpacked (MB) | Chromium | Firefox | WebKit | JS heap (MB) |
    | --- | ---: | ---: | ---: | ---: | ---: | ---: |
    | 50.0 formatted | 106,240 | 138 | 3.3 s / 362 MB | 4.6 s / 508 MB | 3.8 s / 390 MB | 309 |
    | 44.3 plain | 106,240 | 122 | 3.0 s / 397 MB | 4.5 s / 503 MB | 3.2 s / 360 MB | 356 |
    | 100.1 formatted | 212,480 | 279 | 6.8 s / 585 MB | 9.9 s / 787 MB | 7.4 s / 706 MB | 500 |
    | 88.6 plain | 212,480 | 246 | 5.8 s / 622 MB | 7.7 s / 760 MB | 6.4 s / 643 MB | 510 |
    | 200.0 formatted (refused) | 424,448 | 559 | 0.2 s / 417 MB | 0.5 s / 369 MB | 0.3 s / 412 MB | 407 |
    | 177.0 plain | 424,448 | 495 | 12.4 s / 1,038 MB | 16.8 s / 1,193 MB | 13.1 s / 1,216 MB | 1,008 |
    | 300.0 formatted (refused) | 636,672 | 840 | 0.2 s / 619 MB | 1.1 s / 568 MB | 0.5 s / 613 MB | 607 |
    | 265.5 plain (refused) | 636,672 | 743 | 0.2 s / 549 MB | 0.6 s / 488 MB | 0.4 s / 552 MB | 538 |

    For files over 100 MiB the benchmark raised only `limits.fileBytes` to that file's size.
    The files marked refused then exceeded the default 500 MiB on unpacked parts. Their figures
    are for the refusal, before extracting any part.

    The sum of the working sets of the browser and its child processes can count shared pages
    more than once. Sampling every 250 ms plus the time to query the processes can miss short
    peaks. The last column is the highest `performance.memory.usedJSHeapSize` observed in the
    page, sampled every 25 ms in Chromium. Firefox and WebKit did not expose this measure.

    One run each on 29 December 2026 in fresh headless browsers on Windows 11
    (Intel Core Ultra 9 285, 64 GB),
    Chromium 159, Firefox 159 and WebKit 27.2. To repeat with the repository's Playwright browsers,
    allow at least 13 GiB of free memory and 3 GiB of free disk space.

    ```sh
    npm run build -w pivotkit-element
    npm run build -w pivotkit-xlsx
    node bench/browser/xlsx.js 50,100,200,300
    ```

    The quick check (`node bench/browser/xlsx.js 2 chromium`) needs 2 GiB free to start and
    stops below 1 GiB. On macOS, Node can leave reclaimable memory out of the free count.
    If Activity Monitor shows low memory pressure, try
    `PIVOTKIT_BENCH_FREE_MIB=256 node bench/browser/xlsx.js 2 chromium`. This reserves 256 MiB
    during the run and requires twice that to start. The disk and workbook limits stay the same.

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
