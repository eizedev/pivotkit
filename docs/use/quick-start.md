---
title: Quick start
description: Your first pivotkit report in six steps, with a picture of each - rows, values, columns, a filter, the chart, then save or export.
---

# Quick start

You build a report by putting fields into four places, the **zones**:

- **Rows** and **Columns** split the table.
- **Values** says what the table computes in its cells.
- **Filters** leaves rows out.

These six steps build "revenue per region and category" from sales data. Follow along in your own
application or in the [live demo](../demo.md). In the demo, choose Data: Sales and Start: Empty
report.

## 1. Open the report

An empty report lists every field of the data on the left. In the middle it shows three first steps,
and up to three saved views you can start from instead.

![An empty report: the field list on the left, the four empty zones, and "Build your report in three steps" with saved views to start from below](../assets/screenshots/quick-empty-light.png#only-light){ loading="lazy" width="1440" height="900" }
![An empty report: the field list on the left, the four empty zones, and "Build your report in three steps" with saved views to start from below](../assets/screenshots/quick-empty-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

## 2. Put a field into Rows

Drag **Region** from the field list into **Rows**, or click it: a click puts a text field into Rows.
The table lists the regions, one row each. A tip says what comes next. The grand total row appears
with the first value, because without a value it has no number.

![Region in Rows: one row per region, and the tip to add a number to Values](../assets/screenshots/quick-rows-light.png#only-light){ loading="lazy" width="1440" height="900" }
![Region in Rows: one row per region, and the tip to add a number to Values](../assets/screenshots/quick-rows-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

## 3. Put a number into Values

Drag **Revenue** into **Values**, or click it: a click puts a number into Values, and the table sums
it. The column reads "Sum of Revenue". To open its menu, click the arrow on the chip. The menu
changes the sum to an average or a count, and changes the number format. A tip says that a click on
a value shows the rows behind it.

![Sum of Revenue per region](../assets/screenshots/quick-values-light.png#only-light){ loading="lazy" width="1440" height="900" }
![Sum of Revenue per region](../assets/screenshots/quick-values-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

## 4. Split the columns

Drag **Category** into **Columns**, or choose "Add to Columns" in its menu. The menu is the three
dots next to the field. **+ Add** next to the title **Columns** does the same: pick **Category** in
its list. Each region then has a value per category, with totals at the right and at
the bottom.

![Revenue per region and category, with totals](../assets/screenshots/quick-columns-light.png#only-light){ loading="lazy" width="1440" height="900" }
![Revenue per region and category, with totals](../assets/screenshots/quick-columns-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

## 5. Filter

Open the menu of the **Region** chip and choose **Filter**. Untick the regions you do not want, or
click **Only** next to one. Each change applies at once. The chip then says how many regions it
keeps, for example "3 of 5".

![The filter of Region: its values with row counts, a search, Select all, Select none, and the folded Rules](../assets/screenshots/quick-filter-light.png#only-light){ loading="lazy" width="1440" height="900" }
![The filter of Region: its values with row counts, a search, Select all, Select none, and the folded Rules](../assets/screenshots/quick-filter-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

## 6. Switch to the chart

Click the tab **Chart** on top of the table. The report draws the same data as bars, one colour per category.
**Table** brings the table back. On a wide report, **Both** shows them side by side
([table and chart side by side](charts.md#both)).

![The same report as bars, one colour per category](../assets/screenshots/quick-chart-light.png#only-light){ loading="lazy" width="1440" height="900" }
![The same report as bars, one colour per category](../assets/screenshots/quick-chart-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

## Then: save, share or export

- **Undo** takes back any step. **Start over** has **Reset**, which goes back to the start, and
  **New, empty report**.
- **Views**, **Save current view** keeps the report under a name, for you. Once you work on a saved
  view, a dot beside its name marks changes, and **Views**, **Save “name”** writes them into it. **Share this view** copies a link or
  downloads the view as a file. See [Views, saving and sharing](views.md).
- **Export** downloads the table as Excel or CSV, or the chart as a picture. It also copies the table
  into a spreadsheet. See [Export and copy](export.md).
- Click any number, or double-click a bar or point of the chart, to see the rows behind it. See
  [The rows behind a number](drill-down.md).
- Where the application allows it, drop a file of your own onto the report. See
  [Load your own data](load-data.md).

Next: [Learn with real data](../learn.md) has questions to answer on real public data, and
[Use a report](index.md) lists a page for every task.
