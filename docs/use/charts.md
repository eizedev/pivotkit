---
title: Charts
description: Choose a chart, show it beside the table, zoom in, hide a series, read the tooltip, filter from a point or save a picture.
---

# Charts

The tab **Chart** on top of the result draws the same report as a chart. The tab **Table** brings
the table back.

- The items of Rows are the categories along the axis.
- Each item of Columns and each value is a series.
- Pick the type in **Chart settings** next to the tabs. [Chart settings](chart-settings.md) also has
  the value labels, the legend, the title, reference lines and
  [high and low points](chart-settings.md#high-and-low-points){ #high-and-low-points }.
- With the table shown, the same button reads **Table settings**. It holds the totals, **Expand all**
  and **Collapse all**.

![A line chart of monthly revenue per category](../assets/screenshots/chart-light.png#only-light){ loading="lazy" width="1440" height="900" }
![A line chart of monthly revenue per category](../assets/screenshots/chart-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

## Table and chart side by side { #both }

The tab **Both** shows the table on the left and the chart on the right. It is there on a wide
report: the report itself, field list included, is at least 1,024 pixels wide.

- Drag the line between them to give the table more or less room. With the focus on the line, the
  left and right arrow keys move it, **Home** and **End** to the narrowest and widest table. The line
  stays where you put it while the report is open.
- **Table settings** and **Chart settings** stand side by side, one for each part.
- The chart follows what the table shows: its filters, its sort and its folded groups.
- **Enlarge** and **Full screen** take both parts.
- The export of a picture takes the chart.
- A narrower report, such as a phone, shows the table. Its tabs are **Table** and **Chart**.
- A static HTML report of such a view has the table and the chart.

## Chart types

| Type | Draws |
| --- | --- |
| **Automatic** | What fits the data, as described below. It is the default until you pick a type. |
| Bars, stacked bars, horizontal bars | A bar per category and series. |
| Lines, area | A line per series. Area fills the space below the line. |
| Pie | A whole circle, one slice per row with a positive total. |
| Donut | A ring, one slice per row with a positive total. |
| Heatmap | A grid of rows and columns, coloured by value. |
| Bars and lines | The first value as bars, every other value as a line on an axis of its own. See [bars and lines](#bars-and-lines). |
| Treemap | A tile per row, its size the row's total. See [treemap](#treemap). |

**Automatic** decides by the data:

- A date on Rows draws **lines**, with the dates along the axis. So does a date grouped along the
  time line by day, week, month, quarter or year, such as "Created by month".
- A grouping that repeats gives categories and draws **bars**: weekday, hour of day, month,
  quarter or week of year.
- When the dates are on Columns only, the chart draws **lines** too. For the chart alone, pivotkit
  swaps rows and columns, so the dates run along the axis and each item of Rows is a line. The
  table keeps its layout, and the view does not change. Clicking a point opens
  [its menu](#filter-from-the-chart), with its rows as in the table.
- Anything else draws **bars**.

### Bars and lines { #bars-and-lines }

**Bars and lines** shows two values of different sizes in one chart, such as revenue and units.

![Revenue per month as bars on the left axis, units as a line on the right axis](../assets/screenshots/chart-combo-light.png#only-light){ loading="lazy" width="1440" height="900" }
![Revenue per month as bars on the left axis, units as a line on the right axis](../assets/screenshots/chart-combo-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

- The first field in **Values** draws bars on the left axis.
- Every other value draws a line on the right axis.
- Each axis is named after its values, with a small square in its series' colour. On a phone the
  legend names them.
- To swap bars and line, move the other value to the first place in **Values**.
- It needs two fields in **Values**. With one, the type is greyed out and says "Needs two values."
- The two axes have their own scales. Where the bars and the line meet means nothing.
- It draws no reference lines.

### Treemap { #treemap }

**Treemap** shows many parts of a whole. Each row is a tile, and its size is the row's total.

![A treemap of 20 countries by population, each tile named with its value](../assets/screenshots/chart-treemap-light.png#only-light){ loading="lazy" width="1440" height="900" }
![A treemap of 20 countries by population, each tile named with its value](../assets/screenshots/chart-treemap-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

- Each tile shows its name in bold and its value below it, at its top left, in one text colour.
  A line break in the name is shown as a space on the tile.
- A tile too light for that text is drawn darker, just enough for it to read.
- A name wider than its tile ends in "…". If even the first letter and "…" are too wide, the tile
  shows just the value when it fits. Values are never shortened. Point at or tap a tile to see its
  full name and value.
- A row with a total of 0 or less gets no tile.
- The colours only tell the tiles apart. They do not stand for a value.
- The text's colour, size and weight, its padding and the contrast are tokens ([Theming](../reference/theming.md#chart-colours)).
- It has no legend. **Chart settings › Entries** hides a tile or sets its colour. A pale colour is
  drawn darker: the dot in Entries and the tooltip show the tile, the picker opens on your colour.
- With a field on Columns, a tile adds up every column, as a pie does.
- A click on a tile opens no rows.

The icon of the tab **Chart** shows the type drawn. In **Chart settings**, a screen reader hears the
group of types as "Chart type: Bars". "Automatic" says what it draws now, such as "Now: Lines". A
type you pick stays.

## Tips the chart gives

| When | The tip |
| --- | --- |
| The chart is over dates, and you picked a type that is not lines, such as bars or a pie | **Show as lines over time** goes back to Automatic. It is one step, and Undo takes it back. |
| A pie or a donut has more than about 7 slices | **Switch to Bars**. |
| Stacked bars or areas of an average, a minimum, a maximum or a median | A stack adds up its parts, and that sum is no useful total. **Switch to Bars** shows the parts side by side. The tooltip leaves out the stack's total for such a value. |
| A pie has a field on Columns | It adds the columns up into one slice per row. |
| Lines or an area over categories without an order, such as countries or teams | "Lines connect points into a trend. For categories such as countries, bars fit better." with **Switch to Bars**. The tip does not show for dates, number ranges or a custom order such as the seasons. Nor does it show when the dates are on Columns: then the next tip offers to swap. |
| More than 8 series, or lines with the dates on Columns | **Swap rows and columns**. It also sits in the heading row of the zones. |
| More than 50 categories | The chart draws at most 50, with a note that always shows. |

## Many slices without a legend { #many-slices }

With the legend **Off**, the labels are the only names of the slices. When they have no room, the
smallest slices go into one grey slice, such as "Other (12)".

![A donut of 20 countries on a phone: the eight largest with their names, the rest as one grey slice "Other (12)"](../assets/screenshots/donut-other-light.png#only-light){ loading="lazy" width="300" height="649" }
![A donut of 20 countries on a phone: the eight largest with their names, the rest as one grey slice "Other (12)"](../assets/screenshots/donut-other-dark.png#only-dark){ loading="lazy" width="300" height="649" }

- The number says how many slices it holds. Its size is their sum.
- Point at it, or tap it on a phone, to see each slice it holds with its value, the largest first.
- Every other slice keeps its whole label.
- When even two slices and the grey one have no room, the chart draws every slice with its label, even where two labels touch.
- The rule follows the room. A phone shows fewer slices than a wide screen. The chart image, the
  HTML report and printing follow the same rule at their size.
- The numbers stay the same: the table and the export list every slice.
- To see every slice on the chart, set **Legend** to **Bottom** or **Right**, or show the table.
- A slice you hid in the legend stays hidden. It is not part of the grey slice.

## Zoom and series { #zoom-and-series }

A chart with many categories, such as 40 countries, gets a **zoom slider** under the axis.
Automatic shows it for more than 20 categories. With fewer, it shows it only when the axis would
leave out 3 names or more between two. Horizontal bars get the slider on the right.

The slider first shows as many categories as the axis can name: the latest ones over dates, else
the first ones. Drag it to move along the axis. Drag its ends to show more or fewer categories, up
to all of them. The axis then names its categories again. The chart keeps the slider's place when
it is drawn again, for example in a narrower window. On a touch screen the slider is as thick as a
finger needs.

The slider works by keyboard too. Press Tab until it has the focus ring.

- The left and right arrows move the window by one category.
- Shift with an arrow makes it one category larger or smaller.
- Page Up and Page Down move it by its own width. Home and End go to the first and last categories.
- A screen reader hears what it shows: "Categories 12 to 30 of 40".

Chart settings › Axis › Zoom slider › Off draws every category instead. Then the axis may name only
every n-th one. The chart image, the SVG, the HTML report and a print always show every category.

![Bars of 40 countries on a phone: the zoom slider under the axis, each country in its window named](../assets/screenshots/chart-zoom-light.png#only-light){ loading="lazy" width="300" height="649" }
![Bars of 40 countries on a phone: the zoom slider under the axis, each country in its window named](../assets/screenshots/chart-zoom-dark.png#only-dark){ loading="lazy" width="300" height="649" }

Click a series in the legend to hide it. Click it again to show it. A screen reader hears "Software
hidden" or "Software shown". The view keeps it, and **Undo** takes it back. Chart settings › Entries has a
switch per series, or per slice of a pie, for the keyboard. It lists every series; a long list
scrolls.

Chart settings › Layout › Stacked to 100 % makes each stack as high as the axis. It is offered for stacked
bars and areas of sums and counts, the values that add up. An area is stacked by it.

- Each part shows its share, in the value labels too. A part of 0 shows "0.0%".
- The tooltip shows a part's value and its share, such as "Hardware 20 33.3%". Its **Total** adds
  the values.
- A hidden series does not count. The other parts share the stack.
- A stack with parts below zero does not fill the axis: its parts above and below zero share the
  100 %, and the axis runs from -100 %. A stack that adds up to nothing gets no bar.

## Read the chart

Point at a bar, a segment of stacked bars or a point of a line to see a tooltip.

- The tooltip names the element under the pointer: the series' colour, its name and the value
  formatted as in the table. Its title is the category's whole name.
- After the chart is drawn again, such as after a legend click, the next move names the element.
- A stacked segment, or a point of a stacked area, adds a **Total** line: the sum of the stack's
  parts. A part below zero counts against it.
- Only sums and counts add up. An average, a median or a maximum gets no total. Neither does a
  value shown as a rank or as a percent difference.
- Between the elements, the tooltip lists every series at that category. So does the fill of an
  area. Between stacked bars, it shows the total only.
- A series without a value at the category is left out.
- A long series name ends in "…". When more series are there than fit, the last line says how many
  more there are, and whether the total includes them.
- On a phone, tap a bar, a point, a heatmap cell or a treemap tile to see its tooltip. Tap a bar, a
  point or a cell again to open [its menu](#filter-from-the-chart).
- A pie's tooltip shows the value's name, the slice and its value. With a field on Columns, a slice
  adds up every column.
- A heatmap's tooltip shows the value's name, the cell's row and column and its value.
- The tooltip is plain text: nothing from the data is read as markup.
- A heatmap's colour scale writes its ends in the value's number format.
- Use [a point's menu](#filter-from-the-chart) to filter or [open the rows behind a number](drill-down.md).
- The chart has a text alternative for screen readers: type, values, counts, highest and lowest
  value, the reference lines with their values, and each series' high and low points.

![Stacked bars with the tooltip of one segment: its series, its value and the stack's total](../assets/screenshots/chart-tooltip-light.png#only-light){ loading="lazy" width="1440" height="900" }
![Stacked bars with the tooltip of one segment: its series, its value and the stack's total](../assets/screenshots/chart-tooltip-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

### Filter from the chart { #filter-from-the-chart }

Click a bar, a point, a slice or a heatmap cell, and a small menu opens at it:

| Entry | What it does |
| --- | --- |
| **Show the rows** | Opens the rows behind the value, as clicking a value in the table does. A slice adds up every column, so it has no rows of its own. With the drill-down turned off, the entry is there only when the page takes the rows itself. |
| **Only North** | Keeps only that item of the field on the axis. |
| **Without North** | Leaves that item out of the report. |
| **Only Software**, **Without Software** | The same for the series: the item of the field on Columns. |

- Under each filter entry is the name of its field. With two fields on an axis, the entry filters the
  inner field: **Only Software** keeps Software in every region.
- A filter from the menu is the field's pick, as in its [filter](filters.md). The field's chip shows
  it, and **Undo** takes it back. A text rule or a top N on the field stays as it is.
- The menu leaves out filters that would hide everything or need more items than the field's [limit](../concepts/limits.md).
- A double click opens the rows at once. On a slice it does nothing as a slice has no rows of its own.
- The [grey Other slice](#many-slices) and treemap tiles show a tooltip but open no menu.
- The arrow keys move through the menu, Enter picks an entry, and Escape closes it.
- On a phone, the first tap shows the tooltip and the second opens the menu at the bottom.
- Without a mouse, use the table: Enter on a value opens its rows. A field's chip menu has its
  filter.

## Save the chart as a picture

**Export**, **Copy chart image** puts the chart as a picture on the clipboard, to paste into a slide
or a message. **Export**, **Chart**, **Chart as image (.png)** saves the chart as it is drawn, at twice the screen's resolution,
on the report's background colour. The picture has the chart's title, legend, value labels and group
labels. While the chart is not shown or not drawn yet, both entries are greyed out and
[say why](behaviour.md#greyed-out-buttons-and-entries). See [export](export.md).

!!! note "For developers"
    [Charts](../concepts/charts.md) describes:

    - the view's `chart` settings
    - what "auto" stands for (`autoChartType`)
    - `colorMap`: a fixed colour per series or slice name for every view, one per theme if you like
      ([fixed colours](../concepts/charts.md#fixed-colours))
    - `chartOptions`: plain JSON merged over the ECharts option, for what the menus do not offer.
