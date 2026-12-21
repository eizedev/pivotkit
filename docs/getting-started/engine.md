---
title: Getting started with the engine
description: Use pivotkit-core without UI - encode rows, compute a pivot table, render its grid, build an ECharts option, export XLSX and CSV - in the browser or in Node.
---

# Getting started with the engine

`pivotkit-core` is the pivot engine in plain JavaScript, without UI and without a framework. Use it
to draw your own table, to build ECharts options, or to export a report on a server. It runs in
browsers and in Node 24 or later. Its only dependency is [fflate](https://github.com/101arrowz/fflate)
(MIT) for the XLSX zip and the compressed view links. Only the `pivotkit-core/export` and
`pivotkit-core/link` entries load it. The TypeScript declarations come from the JSDoc types.

```bash
npm install pivotkit-core
```

pivotkit-core is an ES module package: use `import`, not `require`. In Node, write the examples in a
`.mjs` file or in a package with `"type": "module"` in its `package.json`.

## From rows to a table

```js
import { encode, normalize, computePivot, toGrid, toEChartsOption } from "pivotkit-core";
import { toXlsx, toCsv } from "pivotkit-core/export";

const data = encode([
    { Region: "North", Product: "A", Units: 3, Date: "2026-01-05" },
    { region: "South", product: "B", units: 7, date: "2026-02-14" }
]);

// the view is the report as JSON: save it, send it to the browser, undo it
const input = {
    rows: ["Region"],
    cols: ["Month"],
    derived: [{ name: "Month", field: "Date", by: "yearMonth" }],
    values: [{ field: "Units", agg: "sum", format: "number:0" }],
    sort: [{ field: "Region", by: "value", order: "desc" }],
    formatting: { locale: "en-US" }
};

const { view, issues } = normalize(input, data); // issues: what was dropped: path, message, code
const result = computePivot(data, view);          // normalizes again, so raw user input is fine too
const grid = toGrid(result);                      // grid.rows[r][c]: { text, value, rowSpan, colSpan, total, ... }
const xlsx = toXlsx(grid);                        // Uint8Array, opens in Excel, LibreOffice and Numbers
const csv = toCsv(grid);
const option = toEChartsOption(result, { chart: { type: "bar", stacked: true } });
```

The steps:

1. **`encode(rows)`** turns an array of objects into typed columns once: text, numbers, booleans and
   dates (including ISO strings). Column names match case-insensitively, so `Region` and `region`
   above are one field.
2. **`normalize(view, data)`** checks a view against the data. It drops unknown fields, aggregators
   or formats and lists them in `issues`. Each issue has its path and a `code`, so you can say it in
   your own words. See [Issues](../concepts/views.md#issues-for-developers). You do not have to call
   `normalize`: every function that takes a view normalizes it first.
3. **`computePivot(data, view)`** builds the row and column trees with subtotals and totals.
4. **`toGrid(result)`** lays the result out as table rows with merged header cells, formatted text and
   raw values, for any table renderer and for the export.
5. **`toEChartsOption(result)`** returns a plain option object for an
   [Apache ECharts](https://echarts.apache.org/) instance. pivotkit-core does not import ECharts.
6. **`toXlsx(grid)`** and **`toCsv(grid)`** export what the grid shows.

## Check the issues before you trust the numbers { #check-issues }

By default `computePivot` never throws for a bad view. It leaves out what it cannot use and lists it in
`result.issues`. A filter it leaves out keeps every row, so the numbers then cover all the data.
A filter on a misspelled field is enough for that.

Check the issues before you show or send a result:

```js
const result = computePivot(data, input);
const errors = result.issues.filter((issue) => issue.severity === "error");
if (errors.length > 0) {
    // say what was left out, or refuse the report
}
```

Or let `computePivot` refuse such a view. With `strict: true` it throws a `PivotkitError` with the
code `INVALID_VIEW`, and `error.details.issues` lists the errors: a field the data lacks, a view made
for another time zone than the data's, and the other error issues. Warnings do not throw:

```js
try {
    const result = computePivot(data, input, { strict: true });
} catch (error) {
    if (error.code !== "INVALID_VIEW") throw error;
    // error.details.issues: what is wrong with the view
}
```

To check a view before you compute, call `validate(view, data)` from `pivotkit-core`. It gives the same problems as
`errors` and `warnings`.

## Drawing the grid

`grid.rows` holds the header rows first, then the body. `grid.headerRows` says how many header rows
there are. A cell covered by a merge is `null`. The cell that starts a merge carries `rowSpan` and
`colSpan`. A minimal HTML table:

```js
function renderTable(grid) {
    const table = document.createElement("table");
    grid.rows.forEach((cells, r) => {
        const tr = table.insertRow();
        for (const cell of cells) {
            if (cell === null) continue;                          // covered by a merge
            const td = document.createElement(r < grid.headerRows || cell.kind === "rowHeader" ? "th" : "td");
            td.textContent = cell.text;                            // text only, never HTML
            if (cell.rowSpan > 1) td.rowSpan = cell.rowSpan;
            if (cell.colSpan > 1) td.colSpan = cell.colSpan;
            if (cell.total) td.className = cell.total === 2 ? "grand-total" : "subtotal";
            tr.append(td);
        }
    });
    return table;
}
```

Each cell has these keys:

- `kind`: `"corner"`, `"colHeader"`, `"rowHeader"` or `"value"`
- `total`: 0 none, 1 subtotal, 2 grand total
- `text`: the formatted text
- `value`: the raw value

Value cells also carry `rowPath`, `colPath` and `valueIndex`.
[`cellRows`](../reference/core.md#drill-down) turns them into the source rows behind the cell.

## Two locales { #collation-locale }

`locale` orders text and writes numbers, dates and month names. A host whose readers' language and
date format differ passes a second one, `collationLocale`, to `computePivot` and `fieldItems`:

```js
// German text order, English month names
const result = computePivot(data, view, { locale: "en-GB", collationLocale: "de-DE" });
```

- `collationLocale` orders text, and text filters on a label (`on: "label"`) read the label in it. A
  rule on a month's name then looks for "Mai", while the table shows "May".
- Without it, `locale` does both.
- A view's own `formatting.locale` wins over both options. Label filters decide which rows count, so
  such a view gives the same numbers in every host.
- One the runtime does not know gives way to `locale`, with the warning `unknownLocale`.

`result.collationLocale` is the one used.

## On a server

Everything except the browser download works in Node. Build the workbook and send it:

```js
import { createServer } from "node:http";
import { encode, computePivot, toGrid } from "pivotkit-core";
import { toXlsx } from "pivotkit-core/export";

const rows = [{ Team: "Support", Status: "open" }, { Team: "Sales", Status: "closed" }];   // your rows, e.g. from a database
const savedView = { rows: ["Team"], cols: ["Status"], values: [{ agg: "count" }] };    // a view a user saved in the browser

createServer((request, response) => {
    const bytes = toXlsx(toGrid(computePivot(encode(rows), savedView)), { sheetName: "Tickets" });
    response.setHeader("content-type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    response.end(bytes);
}).listen(8080);
```

A view from a browser is user input. It cannot run code, and the [limits](../concepts/limits.md)
keep its memory use bounded. A view that would need more throws `PivotkitError` with the code
`LIMIT_EXCEEDED`. A server then answers with an error instead of a report.

## Next steps { #next }

- [pivotkit-core reference](../reference/core.md): every function and its options.
- [Views and saved views](../concepts/views.md): the view's keys.
- [Locale, time zones, limits and errors](../concepts/limits.md).
