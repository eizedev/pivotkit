---
title: Load your own data
description: Load a CSV, TSV, text, JSON or Excel file into a pivotkit report in the browser - drop it onto the report, pick it from the Data menu or paste cells from Excel or Google Sheets, check the preview and the column types, go back to the original data.
---

# Load your own data

Where the application allows it, the report reads a file of yours. Drop it onto the report, or pick
it under **Data**, **Load data…**. Cells you copied in Excel or Google Sheets work too: paste them
into the report. Before the report replaces its data, a preview shows what it read. To try it with
your own file, open the [full-screen demo](https://pivotkit.eize.dev/playground/).

The data stays on your computer:

- Your browser reads it, and nothing is uploaded.
- After a reload, the application's own data is back.

![The Data menu: the data source with its name, rows and columns; Load data…, Paste data… with its keys, and the hint to drop a file or paste cells](../assets/screenshots/data-menu-light.png#only-light){ loading="lazy" width="1440" height="900" }
![The Data menu: the data source with its name, rows and columns; Load data…, Paste data… with its keys, and the hint to drop a file or paste cells](../assets/screenshots/data-menu-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

## Load a file

1. Drag the file from your desktop onto the report and let go, or open **Data** in the toolbar and
   pick **Load data…**.
2. Check the preview: the first rows, the type of each column, and the notes on what was read.
3. Change a column's type where it is wrong, for example a postcode to **Text**. Or pick another
   sheet of a workbook.
4. Click **Load data**. **Cancel** or Escape keeps the data you had.

| Format | Files |
| --- | --- |
| CSV, TSV, text | `.csv`, `.tsv`, `.txt`, `.tab`: commas, semicolons, tabs or vertical bars; German or English numbers and dates |
| JSON | `.json`: a list of records, or a table under a property |
| Excel workbook | `.xlsx`, where the application added the Excel plugin; one sheet at a time |

The Data menu says which formats the report reads, for example
"Reads Excel workbook, CSV or text, and JSON".

## Paste cells

1. Copy cells in Excel, Google Sheets or LibreOffice, with the row of column names. Lines of a CSV or
   text file work too.
2. Click the report and press Ctrl+V (⌘V on a Mac). **Paste data…** under **Data** shows these keys
   on its right. Or pick it, paste into its field and click **Show preview**.
3. The preview "Load pasted data" opens, as for a file. Check it and click **Load data**. The first
   paste can take a moment while the report loads what reads it. Meanwhile the result shows grey
   rows, a screen reader hears "Loading the report…", and another paste does nothing.

![Data, Paste data…: a hint on what to paste, a field with rows of tickets copied from a spreadsheet, and Show preview](../assets/screenshots/import-paste-light.png#only-light){ loading="lazy" width="1440" height="900" }
![Data, Paste data…: a hint on what to paste, a field with rows of tickets copied from a spreadsheet, and Show preview](../assets/screenshots/import-paste-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

- The report reads cells with a tab between them. So a German number such as `1,5` stays one value,
  and so does a date such as `10.11.2026`.
- The data is called "Pasted data": "Pasted data, only in this browser" under the result. Views you
  save on it come back when you paste cells with the same column names.
- A view or a link is no data. The report says to open it under **Views**, **Open view file…**.
- A paste into a text field of the report, such as the field search, stays in that field.

![A file dragged over the report: a dashed box says to let go and which formats the report reads](../assets/screenshots/import-drop-light.png#only-light){ loading="lazy" width="1440" height="900" }
![A file dragged over the report: a dashed box says to let go and which formats the report reads](../assets/screenshots/import-drop-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

## The preview

![The preview of tickets-2026.csv: 240 rows, 6 columns; the first rows with a type under each column name; four notes; Cancel and Load data](../assets/screenshots/import-preview-light.png#only-light){ loading="lazy" width="1440" height="900" }
![The preview of tickets-2026.csv: 240 rows, 6 columns; the first rows with a type under each column name; four notes; Cancel and Load data](../assets/screenshots/import-preview-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

| Part | What |
| --- | --- |
| Title | "Load tickets.csv", with the rows, the columns and the file's size. |
| Sheet | A workbook with more than one sheet: which one to read. A hidden sheet says "(hidden)". Another sheet reads the file again. |
| The first rows | Eight rows as they will be loaded, numbers in your language's notation. |
| Type | Under each column name: **Text**, **Number**, **Date** or **Yes/No**. The report picks one from the values. You can change it here. A value that does not fit the type you pick stays empty, and a note counts these values. |
| Decimal mark | If `1,234` could mean either 1234 or 1 point 234, choose the meaning under the column name or in the note. |
| Notes | How the report read the file and what it changed: the encoding, the separator, lines skipped above the column names, empty rows left out, columns renamed, values cut, formulas without a saved result, and numbers that could read two ways or were too long or too large. |

While the report reads a large file, the preview shows the progress, with **Cancel**. The preview
shows up to 60 columns. The others keep the type the report found.

??? info "How the types are found"
    - A column of whole and decimal numbers is a **Number**, in German (`1.234,5`) or English
      (`1,234.5`) notation. When some values read as different numbers in the two, such as
      `1,234`, a note names the decimal mark the report used. To change it, pick what the value means
      under the column name. For a column after the first 60, choose in the note itself.
    - Dates such as `10.11.2026`, `2026-11-10` or `11/10/2026` are a **Date**.
    - `true` and `false`, and also `WAHR` and `FALSCH`, are **Yes/No**.
    - A number stays **Text** when it has a leading zero, such as the postcode `01067`, or more than
      15 digits, such as an identifier. So nothing is lost.
    - Values counts a column with an ID-like name instead of summing it, such as ID, Nr, No, Number
      or Key. See [adding fields](fields.md#adding-fields).

### A column of a workbook is empty or 0 { #empty-column }

The report does not calculate formulas. It shows the results saved in the workbook, and some programs
save none. Then a note says "Formulas without a saved result are empty", with their number.

- A row that holds only such formulas is missing in the table, for example a row of totals.
- When more than half of the column names are such formulas, the first row of values becomes the names.

Other programs save 0 for a formula they cannot calculate, such as the Python library
[XlsxWriter](https://xlsxwriter.readthedocs.io/working_with_formulas.html). Excel calculates it when it
opens the file. The report shows the saved 0. When all formulas of a sheet from XlsxWriter are saved as
0, a note says so. There is no note when only some are 0, or for another program: these can be results.

In both cases:

- Open the file in Excel, save it, then load it again.
- In a PowerShell script with the ImportExcel module, `Export-Excel -Calculate` saves the results.

## After loading

![The report on the loaded file: Team in Rows, State in Columns, Sum of Hours; a dot on Data and "tickets-2026.csv, only in this browser" under the table](../assets/screenshots/import-loaded-light.png#only-light){ loading="lazy" width="1440" height="900" }
![The report on the loaded file: Team in Rows, State in Columns, Sum of Hours; a dot on Data and "tickets-2026.csv, only in this browser" under the table](../assets/screenshots/import-loaded-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

- The field list shows the file's columns. Fields of the report that the file has too stay where they
  were. The others go.
- **Data** carries a dot. The line under the result names the file, and for a workbook also the
  sheet: "tickets.csv, only in this browser".
- A bar at the top of the report says what the report loaded: "tickets.csv loaded: 240 rows, 6
  columns", for a workbook also the sheet. **Show fields** goes to the field list. **Undo** brings the
  earlier data back. The bar stays until you change the report or close it.
- Views you save then belong to this file. When you load a file with the same name and the same
  columns in the same order, **Views** offers them again. This also works for a newer export with
  other rows. A renamed file makes it other data. So do renamed columns, added columns or columns in
  another order. The application's data and other files do not show these views. See
  [saved views](views.md) and
  [how a file is named](../reference/import.md#how-a-loaded-file-is-named).
- A view saved on a sheet of a workbook remembers the sheet. While the report shows a workbook of
  that name, **Views** lists the views of its other sheets too, with the sheet on a line under each
  view's name ("Sheet “Q3”"). Opening one reads that sheet of the file again and shows the
  view on it, without the bar at the top. So after a reload, you load the workbook as it comes and
  open the view. The preview starts on the first sheet. A view file or link made on a sheet does the same under **Open view file…**. **Undo** first
  takes back the view, then the reading of the sheet.
- The sheet loads by itself, unless it has no rows or the reader has notes on it, such as a used
  range, values it could not read or columns it renamed. Then the preview stays open with the
  notes and a line that says which view needs the sheet:
  "Opening “Q3 by region” needs the sheet “Q3”." **Load data** loads the sheet and opens the view.
- If you pick another sheet in that preview, it does not load by itself. **Load data** loads it, and
  the report does not open the view:
  "“Q3 by region” was not opened: it was made for the sheet “Q3”."
- **Cancel** while the report reads the sheet, or in its preview, keeps the sheet and the view you
  had. The view you chose is dropped, so loading that sheet later does not open it. If you drop a
  file meanwhile, it takes the place
  of the read, and the report does not open the view on it.
- An application that checks the files you load checks that sheet too, and may refuse it. Then the
  report does not open the view, and a note says so.
- A view whose sheet the workbook no longer has says so, and the report shows it on the sheet you
  have: "“Q3 by region” was made for the sheet “Q3”, which quarters.xlsx does not have."

## Back to the original data

- **Data**, **Back to original data** shows the application's data again, with the view you had on it.
  The entry is there only while the report shows a file's data.
- **Undo** takes back loading too: first your changes on the file, then the loading itself. **Redo**
  goes forward again, file and changes included.
- Undo goes back over the last three data steps. Data steps are loads and Back to original data.
  The report lets older ones go, because each one keeps a whole data set.
- Reloading the page shows the application's data. The report does not keep the file.
- Some applications build the report anew on the same page, for example on a change of light and
  dark. Then the file comes back with your view and your Undo steps, as long as the application's
  data is the same. After **Back to original data** it does not come back.

## When a file cannot be loaded

The data you had stays, and a note says why. A note about a limit is in the report's language. Any
other reason is in the words of the reader, in English.

| Note | What to do |
| --- | --- |
| "tickets.csv could not be loaded: the quote that opens a value in line 12 is never closed." | Fix the line in the file, or export it again. |
| "big.csv could not be loaded: it has more than 1,000,000 rows (limits.rows): load a smaller extract of it, or ask the people who run this application to raise it" | Load a smaller extract. Or ask the people who run the application you use the report in to raise the limit: the name in brackets tells them which one. It can be lower for a file than for the application's own data. The same note names the other limits: columns, bytes, or values (rows x columns). For a workbook it also names too many different texts and formats, too many characters in repeated texts, the parts in its ZIP directory, or the bytes it unpacks to. |
| "… open the workbook in Excel and save it again." or "… the workbook is damaged …" | The file is cut off, or the program that wrote it did not keep to the Excel format. The report refuses it, so that no value is wrong without a word. Open it in Excel, check the values, save it and load it again. If Excel cannot open it, get the file again. If this happens with every file of a program, send the note to the people who run it. |
| "… the workbook holds macros …", "… an Excel 97-2003 workbook …", "… protected with a password …" | Save it as an Excel workbook (`.xlsx`) without macros, or as CSV. |
| "… no reader for this kind of file." | The report does not read this format, for example a PDF. Save the data as CSV. |
| "Drop one file at a time." | You dropped more than one file. |

An empty report of an application without data of its own says "Load data to start", with "Drop a
file onto the report, or", **Load data…** and "Or copy cells in Excel, click the report and press
Ctrl+V" (⌘V on a Mac).

When the report cannot read a sheet of a workbook, it says why above the sheet list. Pick another
sheet, or **Cancel**. A note about a file that could not be loaded closes when you drop or pick the
next file.

![The empty report: the three steps, and below them "Or load your own data: drop a file onto the report, or" with Load data… and the line about pasting cells](../assets/screenshots/import-empty-light.png#only-light){ loading="lazy" width="1440" height="1080" }
![The empty report: the three steps, and below them "Or load your own data: drop a file onto the report, or" with Load data… and the line about pasting cells](../assets/screenshots/import-empty-dark.png#only-dark){ loading="lazy" width="1440" height="1080" }

## Keyboard, screen readers, phones

- **Data** is a toolbar button like the others. Tab to it, and Enter opens it. **Load data…** is the
  first entry, **Paste data…** the second. On a narrow report it is a row in **More**, which then
  carries the dot. The row shows the data's name and rows and opens the same menu.
- Ctrl+V works when the focus is in the report, outside its text fields. A click on the report puts
  the focus there. **Paste data…** puts
  the focus in its field. A screen reader reads the field's hint as its description. Tab goes to the
  field's "×", then to **Show preview**.
- The preview is a dialog. The focus moves in, Tab stays inside, and Escape cancels. Afterwards the
  focus goes back to where it was.
- When the first rows are there, the focus is on **Load data**, so Enter loads. Tab from there goes
  to the sheet and the types, each a list named like "Type of Hours", and to the decimal marks, each
  named by its question and column, like "“1,234” means (decimal mark of Sales)". Shift+Tab goes to
  **Cancel**.
- After you pick another sheet, the focus stays on the sheet list.
- The dialog's description is its line of rows and columns and its notes, so a screen reader reads
  them out.
- Undo's keys, Ctrl+Z and Ctrl+Y, do nothing while the preview is open.
- On a phone the preview fills the width of the window. The table scrolls sideways.

![The preview on a phone: the table scrolls sideways, the notes below, Cancel and Load data](../assets/screenshots/import-phone-light.png#only-light){ loading="lazy" width="390" height="844" }
![The preview on a phone: the table scrolls sideways, the notes below, Cancel and Load data](../assets/screenshots/import-phone-dark.png#only-dark){ loading="lazy" width="390" height="844" }

!!! note "For developers"
    Loading data is off by default. `allowImport` (React) or the attribute `allow-import` (the web
    component) turns it on, pasting included. Excel needs the [pivotkit-xlsx plugin](../reference/plugins.md#pivotkit-xlsx)
    in `plugins`. `onDataLoad` (React) or the event `pivot-data-load` reports every change of the data
    shown and can refuse a file. A file comes back after a new mount of the report only with a
    `storageKey`: see the [details](../reference/react.md#prop-allowimport). A file's limits are
    [`importLimits`](../reference/react.md#prop-importlimits) over `limits`, so you can keep uploads
    smaller than the host's data. See the [React props](../reference/react.md#prop-allowimport), the
    [element reference](../reference/element.md#prop-allowimport) and
    [Loading files](../reference/import.md) for what the readers do.
