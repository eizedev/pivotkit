---
title: Chart settings
description: Set value labels, the legend, the title, axis and group labels, colours and tooltips. Add an average, a trend, a target or high and low points.
---

# Chart settings { #display-settings }

Open **Chart settings** next to the [chart](charts.md) tabs. The chart types come first. Below them is one row per topic: Value labels,
Legend, Title, Axis, Tooltip, Reference lines, Entries and Layout. Each row shows what is set and opens
a level. **Back**, Escape or the left arrow goes back to the row. A topic the chart has nothing for
is left out: a pie has no Axis, a heatmap no Legend or Entries.

A choice applies at once, and the menu stays open, so the chart behind it shows the change. The
settings stay with the report: in saved views, links and the chart image. They also stay when the
chart type changes. An **i** explains Group labels, Tooltip, Zoom slider, Entries, Stacked to 100 % and the
labels of a pie. A line under Automatic, Every n-th, All on horizontal bars, Trend and Share in the tooltip says what each does.

![Chart settings: the chart types, then the rows Value labels, Legend, Title, Axis, Tooltip, Reference lines, Entries and Layout](../assets/screenshots/chart-display-light.png#only-light){ loading="lazy" width="1440" height="1080" }
![Chart settings: the chart types, then the rows Value labels, Legend, Title, Axis, Tooltip, Reference lines, Entries and Layout](../assets/screenshots/chart-display-dark.png#only-dark){ loading="lazy" width="1440" height="1080" }

| Setting | Path | Choices | Default |
| --- | --- | --- | --- |
| Value labels | Chart settings › Value labels | Automatic, Off, Value. A pie and a donut also offer Percent and Value and percent. | Automatic: a pie names its slices, or writes each share with its labels inside. A treemap writes each tile's name and value. A heatmap writes the numbers while it has 200 filled cells or fewer and its cells are large enough for them. Bars and lines write nothing. |
| Legend | Chart settings › Legend | Automatic, Bottom, Right, Off. Not for a treemap or a heatmap. | Automatic: above the chart when there is more than one series. A pie and a donut always have one. |
| Title | Chart settings › Title | Any text. The × removes it at once. | none |
| Axis labels | Chart settings › Axis | Automatic, All (slanted), Every n-th. Horizontal bars: All instead of All (slanted). | Automatic: straight if the labels fit, else slanted; every n-th if still too many. Horizontal bars keep them straight and leave some out; their All writes every one straight, even where they overlap. Every n-th keeps them straight, with gaps so none overlap. |
| Group labels | Chart settings › Axis | Automatic, On, Off. With two or more fields in Rows. | Automatic: shown while the chart has room for them |
| Zoom slider | Chart settings › Axis | Automatic, On, Off | Automatic: more than 20 categories, or an axis that would leave out 3 names or more between two |
| Tooltip | Chart settings › Tooltip | Automatic, All series | Automatic: the element under the pointer |
| Share in the tooltip | Chart settings › Tooltip | on, off. Not for a heatmap. Sums and counts get their share of the total, such as 25%; averages and values below zero get none. See "The share in the tooltip" below. | off |
| Entries | Chart settings › Entries | A switch per series, or per slice of a pie or a donut, with its colour beside it. One series is listed for its colour. | all shown, in the palette or the colours your app sets |
| Stacked to 100 % | Chart settings › Layout | on, off. Stacked bars and areas of sums and counts. | off |
| Reference lines | Chart settings › Reference lines | Average, Trend, High and low points, Target. Bars, lines and areas. See [below](#reference-lines). | none |
| Smooth lines | Chart settings › Layout | on, off. Lines and areas. | off |
| Labels of a pie | Chart settings › Layout | Outside, Inside. Not while value labels are Off. | Outside |
| Groups of Rows | Chart settings › Layout | **Show each Country**, **Show Region only**, named by the fields. See below. | each item shown |

??? info "Groups of Rows in a chart"
    With two or more fields in Rows, a collapsed group is one category of the chart. Layout names
    both choices by the fields:

    - **Show each Country** shows every item of the last field in Rows. It is the table's
      **Expand all**.
    - **Show Region only** keeps the groups of the first field. It is the table's **Collapse all**.
      In **Table settings**, Collapse all shows the same words beside it.

    Layout's row says how the groups show now: "Each Country", "Region only" or "Some groups
    collapsed", after its other settings.

    With one field in Rows both read **Show details** and **Show group totals only**. They are greyed
    out with the reason "Needs two or more fields in Rows." Either choice closes the menu and is one
    step for Undo.

??? info "Pie and donut labels"
    **Outside** writes each slice's name with what is chosen, on a line to the slice. On a narrow
    chart, such as on a phone, the labels get room beside the pie:

    - The pie gets smaller, down to 40 % of its radius.
    - A long label goes on two or more lines, broken at its spaces.
    - If a word still has no room at that size, the labels go on the slices where they fit there,
      as with **Inside**. This needs a legend.

    With a legend, each side of the pie writes as many labels as its height holds, those of the
    larger slices first. A smaller slice can then lose its label on the chart, in the chart image
    and in the HTML report. The legend still names it, and on screen the tooltip does too. With
    the legend **Off**, the smallest slices share one slice instead. See
    [many slices](charts.md#many-slices).

    ![A donut on a phone: a smaller ring, each region's name and revenue on two lines beside it](../assets/screenshots/donut-phone-light.png#only-light){ loading="lazy" width="300" height="649" }
    ![A donut on a phone: a smaller ring, each region's name and revenue on two lines beside it](../assets/screenshots/donut-phone-dark.png#only-dark){ loading="lazy" width="300" height="649" }

    **Inside** writes only the number on the slice, in a colour that reads on it. For Automatic, the
    number is the share. The legend names the slices. A slice narrower than 12 degrees gets no
    label. A low or narrow chart can make the ring of a donut too thin for the numbers. Then the
    chart writes them outside, on a line to their slice.

    A pie writes its share as your language writes percentages: "35.7%" or "35,7 %".

    ![A donut with the numbers on its slices and the region names in the legend above it](../assets/screenshots/donut-labels-light.png#only-light){ loading="lazy" width="1440" height="900" }
    ![A donut with the numbers on its slices and the region names in the legend above it](../assets/screenshots/donut-labels-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

??? info "Legend and title"
    On a chart narrower than 480 px, such as on a phone, a legend set to **Right** goes to the
    bottom. The pie or the plot keeps its width. A title wider than the chart ends in "…", on screen
    and in the chart image. The chart's name for screen readers includes the title:
    "Chart: Revenue by region".

??? info "Axis labels"
    **Automatic** writes the categories as follows:

    - every category straight when the longest name fits its place
    - slanted by 45 degrees when they would overlap
    - every n-th one, slanted, when not even that fits. A line under the chart then says
      "One label in every 3 is shown".

    **All (slanted)** always writes every label. **Every n-th** keeps them straight and leaves out as
    many as needed. A name longer than 120 px ends in "…", and the tooltip has it whole.

    Slanted names never take more than 40 % of the chart's height, not counting its margins and
    the group labels. In a low chart they end in "…" sooner, so the plot keeps its room.

    Horizontal bars write their names straight, every one while a line fits each bar. The value at
    the end of a horizontal bar keeps its room on the right. On a narrow chart the value axis
    writes fewer numbers, at even steps from 0, so they do not run into each other.

??? info "Heatmap row names"
    A heatmap names every row while each row is at least a pixel higher than the text. In a lower
    chart it names every second row, or every n-th one, so the names never overlap. The tooltip
    names the row of every cell.

??? info "Group labels"
    With two or more fields in Rows, such as Region, then Country, the axis names each category by
    its inner field, the country. It writes the outer field's item, the region, once under its
    categories, with a line between two groups. Horizontal bars put the groups left of the names.

    - **Off** writes the whole path at each category: "Asia / Japan".
    - **Automatic** shows group labels only where they can be read. The chart must be at least 420 x
      260 px, with at least 56 px under the axis for the smallest group. For horizontal bars, it
      needs 28 px beside the axis. In a smaller chart, such as on a phone, the axis writes the whole
      paths instead.
    - **On** always shows them.

    ![Bars of the three largest countries per region, the regions as group labels under the country names](../assets/screenshots/chart-groups-light.png#only-light){ loading="lazy" width="1440" height="900" }
    ![Bars of the three largest countries per region, the regions as group labels under the country names](../assets/screenshots/chart-groups-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

??? info "The share in the tooltip"
    Chart settings › Tooltip › Share in the tooltip adds each value's share after it, such as
    "Software 30 50.0%". On a 100 % stack the tooltip shows the share anyway.

    - With several series, it is the share of the category's total. A category with only one value
      left, the others empty or hidden, shows no share.
    - With one series, it is the share of the categories drawn.
    - A pie or a donut shows the slice's share of the slices shown.
    - Only sums and counts get a share, on a pie too, and only when no part is below zero.

??? info "Fixed colours"
    In Chart settings › Entries, the dot beside each series, slice or tile shows the colour the chart draws.
    Pick another colour there. A chart of one series lists it too, for its colour. The series keeps
    the colour in every chart of the view, whatever else the chart shows. **Default** gives back the
    colour it had. A colour for a name the chart no longer shows is listed at the end with
    **Remove**.

    A colour you pick is one colour for the light and the dark theme. Your app may set colours for
    names too, one per theme if it likes. A colour you pick wins over those.

??? info "Every series in the tooltip"
    Chart settings › Tooltip › All series lists every series at the pointer's category,
    wherever the pointer is. The series under the pointer comes first, its name in bold. Stacked bars
    and areas add the total. The setting stays with the view.

## Reference lines

1. Open **Chart settings** next to the tabs **Table** and **Chart**.
2. Open **Reference lines**. Its row says which lines are on, such as "Average, Target".
3. Switch on **Average**, **Trend** or **High and low points**. The level stays open, so you can
   switch more than one.
4. Open **Target**. Its row shows the target, or "No target". Type a number and press Enter, or
   click **Apply**. **Remove the target** or the **×** removes it.
5. **Back** or Escape returns one level.

![Chart settings open at Chart settings › Reference lines: Average and Trend switched on, the Target row with 500000](../assets/screenshots/chart-lines-level-light.png#only-light){ loading="lazy" width="1440" height="900" }
![Chart settings open at Chart settings › Reference lines: Average and Trend switched on, the Target row with 500000](../assets/screenshots/chart-lines-level-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

![A line of monthly revenue with its average dashed, its trend dotted and a target as a solid line](../assets/screenshots/chart-lines-light.png#only-light){ loading="lazy" width="1440" height="900" }
![A line of monthly revenue with its average dashed, its trend dotted and a target as a solid line](../assets/screenshots/chart-lines-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

| Line | Drawn as | Shows |
| --- | --- | --- |
| Average | dashed, in the series' colour | the mean of the series' values in the chart |
| Trend | dotted, in the series' colour | a straight line fitted through the series' values, from its first to its last point |
| Target | solid, in a neutral colour | the number you typed, once for the whole chart |

- Each line has a label right of the plot, at the line's height. It starts with a short sample of
  the line's dash in the line's colour, then the name and the value, written short as on the axis,
  such as "Target 500K". A label of a line close to another moves just below it.
- On a chart narrower than 480 px, such as on a phone, the names stay only where all labels fit in
  30 % of the width. Else a label writes the value (a trend its name) after its dash in the series'
  colour, as in the legend. A label that cannot sit near its line is left out; the tooltip names it.
- The value axis reaches every line. A target higher than every bar still shows.
- The tooltip lists the lines at the category with their whole values: a trend with its value there.
- The chart image, the HTML report and the chart as SVG draw the lines too.

### High and low points

**High and low points** marks the highest and lowest value of each series: a dot, ▲ or ▼ and the value.

![A line for each year of monthly temperatures, each year's highest and lowest month marked with a dot, most with a label: ▲ or ▼ and the value](../assets/screenshots/chart-points-light.png#only-light){ loading="lazy" width="1440" height="900" }
![A line for each year of monthly temperatures, each year's highest and lowest month marked with a dot, most with a label: ▲ or ▼ and the value](../assets/screenshots/chart-points-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

- The dot has the series' colour. Its label, in the muted text colour (`--pk-muted`), starts with
  ▲ for the highest value or ▼ for the lowest, then the value as the table writes it.
- On a line, the highest label sits above its dot and the lowest below it.
- On bars and areas, both labels sit above the dot. On a bar, that is past the bar's end.
- A label never stretches the axis across zero. Near zero, it sits beside its dot.
- Labels have an outline in the background's colour, so they read over a line.
- A stack marks the highest and lowest total, in the neutral colour of a target.
- Labels that would cover each other or another bar of a group move beside their dots or above
  the group. In dense grouped bars the chart's highest and lowest label come first, and some
  others are left out; the tooltip has the value.
- With more than 8 series, every dot stays, but only the chart's highest and lowest value keep a
  label.
- Where two categories share the highest value, the first one gets the dot. A series whose values
  are all the same gets none.
- The text for screen readers names the highest and lowest value and where it is. With several
  series, it names them for each series.
- The chart image, the HTML report and the chart as SVG draw the points too.

??? info "Which charts draw which line"
    The chart draws a line only where it means something. A line the chart cannot draw is greyed out
    in the menu, with the reason under it.

    | Chart or setting | What the chart can draw |
    | --- | --- |
    | Pie, donut, treemap or heatmap | There is no value axis for reference lines. |
    | Bars and lines on separate axes | No reference lines. |
    | Bars, lines or areas side by side | The average, trend and high and low points of each series. |
    | Stacked bars and areas | Lines and high and low points use the stack's total. Only sums and counts add up. A stack of averages, medians or maximums has no useful total, so it gets no lines, including a target. A stack set to 100 % gets none either. |
    | Other stacks with a part below zero | There is no single total. The average, trend and high and low points drop out. A target can stay. |
    | Trend | Put dates on Rows in date order, such as "Created by month". A sort by value loses that order. Categories such as countries have no order of their own for a trend. |
    | Target | All values need one unit. A count beside a sum or two values with different formats have no common target. |

    A setting that does not apply stays in the view. When you switch back to a chart that can draw
    the line, it is there again. A target that no longer applies keeps **Remove the target** in the
    menu.
    While the table is shown, the menu offers what the view allows and asks you to show the chart,
    which knows its numbers.

??? info "What the numbers are"
    - pivotkit works out the lines from the categories the chart draws. A chart draws at most 50.
    - The average and the trend leave out a category without a value.
    - The average is the plain mean of the points in the chart. For a value that is itself an
      average, such as the average order per month, the line is the mean of those averages. It does
      not weigh a month by its number of orders.
    - A trend fits a straight line to the points by least squares, over the real time between them.
      A gap of 8 months counts as 8 months, so the line bends where the axis leaves the gap out.
      When a category has no date, such as "(blank)", the trend counts the categories as evenly
      spaced, and the menu says so.
    - The target is a number in the value's own unit. For a value shown as a share in percent,
      type "25%" or the share, 0.25. A plain 25 there means 2,500 %, and the menu warns about it.
      For a value that counts in percent itself, type 25 or "25%". "%" works only for values shown
      in percent.
    - The tooltip and the text for screen readers write the numbers in the value's format. An
      average of whole numbers keeps its decimals.
