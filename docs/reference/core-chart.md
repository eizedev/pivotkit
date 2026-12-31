---
title: Chart marks and labels
description: Draw reference lines, mark extremes and place labels with pivotkit-core/chart.
---

# Chart marks and labels

Import `DEFAULT_THEME`, `valueAddsUp` and `stacksToPercent` from `pivotkit-core`. The drawing functions
come from [`pivotkit-core/chart`](core.md#chart-marks). See [Charts](../concepts/charts.md) for the report's settings.

## Chart options

Pass `chart` to [`toEChartsOption`](core.md#output) to override the view’s [chart settings](../concepts/charts.md).
Each key replaces the whole setting. With `referenceLines`, a setting you leave out is off.
Without that key, the view’s lines apply.

The keys are `type`, `stacked`, `horizontal`, `valueLabels`, `legend`, `title`, `smooth`, `axisLabels`,
`groupLabels`, `labelPosition`, `tooltip`, `zoom`, `stackPercent`, `hidden`, `referenceLines`, `colors`
and `tooltipShare`.

## Default theme

`DEFAULT_THEME` uses pivotkit-react’s light colours for conditional formats. Its `colorScale` runs from
`#e6eff8` for low values to `#1771be` for high values. Its `dataBar` is `#1771be`.

The chart title uses `strongWeight` (600) and `titleSize` (16 px). Other text uses `textSize` (14 px).
Marks use `markRadius` (4 px) for their corners, tooltips use `cardRadius` (8 px), and the theme also
sets the pie and donut radii. See [Chart theme](core.md#chart-theme).

## Reference lines and extremes

`referenceLines(result, { chart, series, words, locale })` gives the reference lines as numbers, in
the order a chart draws them: the averages, the trends, the target. Each line has:

- `kind`: `"average"`, `"trend"` or `"target"`.
- `series`: the series' index in `toSeries`, or `null` for a target or a stack's total.
- `name`: its word from `words` (`Labels.referenceLines`), "Average" by default.
- `value` for an average and a target. A trend has `first` and `last` (its categories), `from` and
  `to` (its values there) and `at(index)`.
- `format(value)`: writes a value in the series' format.

`chart` is what is drawn (`chartPlan`'s), `series` the `toSeries` result when the caller has it.
`toEChartsOption` draws them as `markLine`s. A trend's `at(index)` follows the categories' real time.

`extremePoints(result, { chart, series, locale })` gives the high and low points
(`chart.referenceLines.extremes`): per series, or of a stack's total, the highest first. Each point
has `kind` (`"max"` or `"min"`), `series` (`null` for a stack's total), `index` (its category),
`value` and `format(value)`. A series whose values are all the same has none.

### Which lines and points can the chart draw? { #reference-line-rules }

[`referenceLineRules(view, chart, data)`](core.md#referencelinerulesview-chart-data) checks the view.
`referenceLineChecks(result, { chart, series })` also checks the plotted values and returns
`{ average, trend, target, extremes, notes }`. High and low points follow the rules for the average.

| Chart | Average and extremes | Trend | Target |
| --- | --- | --- | --- |
| Pie, donut, heatmap, combo (bars and lines) or treemap | No | No | No |
| Bars, lines or areas side by side | Per series | Per series along a time line | Yes, in one unit |
| Stacked to 100 % or stacked with a value that does not add up | No | No | No |
| Other stacks with a part below zero | No | No | Yes, in one unit |
| All other stacks | Of the stack's total | Of the stack's total along a time line | Yes, in one unit |

A series hidden in the legend (`chart.hidden`) has no lines and contributes nothing to a stack's
total. The codes in `notes` explain which rules applied.

| Code | Meaning |
| --- | --- |
| `noTotal` | A value in the stack does not add up. `valueAddsUp(value)` checks this, just as it does for the tooltip's total. |
| `percentStack` | The chart stacks the values to 100 %. |
| `negative` | A visible part of the stack is below zero. |
| `noTime` | A trend needs at least one field on Rows. Every row field must be a date or a grouping along the time line. Sorting by a value or by hand breaks that order. |
| `byIndex` | A category has no date. The trend uses the categories' order at equal intervals. |
| `mixedUnits` | A target needs one format across the series shown. It cannot mix counts with a field's values. |

### Totals and names

| Name | What |
| --- | --- |
| `valueAddsUp(value)` | Whether a view's value adds up across a category's series: an additive aggregator (`CATALOG.additiveAggregators`), shown as itself or as a type of `CATALOG.additiveShowAs`. One that walks an axis must walk the rows. The tooltip's total, a stack's reference lines and pivotkit-react's tip on stacks use it. |
| `stacksToPercent(chart)` | Whether a view's `chart` is drawn stacked to 100 %: stacked bars or an area with `stackPercent`. |
| `withShownNames(chart, series)`, `storedName(chart, series, name)` | The names a view stores and the ones the chart shows differ in numbers: `1.5` and a German `1,5`. Every other part of a stored name follows the language. `toSeries()` gives the stored ones as a series' `storedName` and in `storedCategories`. `withShownNames` gives a view's `chart` with `hidden` and `colors` as shown. `storedName` gives the name to store for an entry shown. |

## Drawing the marks

`decorateOption(option, style, options)` puts a report's marks on `toEChartsOption`'s option.
`style` gives the `--pk-*` tokens through `getPropertyValue`: a computed style or a map. Options:

| Option | What |
| --- | --- |
| `width`, `height` | The chart's size in px. The defaults are 800 and 480. |
| `categoryNames` | The categories' whole names: the tooltip's title where the axis writes them shorter. |
| `axisLabels` | The view's `chart.axisLabels`. |
| `tooltipFormatter` | Builds the tooltip's formatter. Leave it out for a chart without a tooltip, such as an SVG. |
| `readColor`, `parseColor` | `readColor`: `(color) => color \| null`: a heatmap colour as ECharts can mix it. ECharts reads hex, `rgb()`, `hsl()` and some names only, and another form, such as `oklch()`, turns the cells black. An end with `null` takes `DEFAULT_THEME.colorScale`'s colour. `parseColor`: `(color) => [r, g, b, a] \| null`, such as ECharts' `color.parse`: a treemap's tile in a name or `hsl()` is then darkened for its text too. Without it, only hex and `rgb()` tiles are. |
| `zoom`, `zoomAt`, `timeline`, `touch` | The zoom slider of a chart on a screen. See below. |
| `metrics` | An optional text model with `getTextRect(text)` returning a `width` in px, such as `new echarts.Model(option.textStyle)`. Used for reference lines and high and low points. Without it, `decorateOption` estimates the width from the characters and the font size. |
| `barModel` | After a first draw: the ECharts model (`chart.getModel()`), for the width and position of grouped bars. The labels of high and low points on grouped bars use it. Without it, `decorateOption` estimates the bars. |
| `pixelOf`, `tileOf` | After a first draw. `pixelOf`: `(value) => px`, a value's height in the drawn chart, such as ECharts' `convertToPixel`: the labels of the reference lines then sit at their lines. `tileOf`: `(index, name) => { width, height } \| null`, the tile of a treemap's item `index` named `name`, such as `drawnTiles(chart)` gives: each label then writes what fits its tile. `drawnTiles` gives `null` for an item it cannot match by name, such as in a tree with children. |

It adds the theme's colours from the tokens, and:

- Bars and pie slices with `--pk-radius-chart` corners in px. A heatmap's cells get three quarters of
  it. The default is `DEFAULT_THEME.markRadius`, 4.
- A tooltip with `--pk-radius-card` corners, default 8 px.
- A bar that lights up alone under the pointer. A line lights up as a whole.
- 2 px lines.
- The room around a pie, and room beside it for the labels outside.
- A pie without a legend whose labels outside have no room: its smallest slices as one slice
  "Other (n)", last, in `--pk-chart-other`. Its data item lists them in `members`
  (`{ name, value }`). It has no `rowIndex`. Each original pie or donut slice keeps its label
  and its `rowIndex`, the index into `toSeries(result).categoryPaths` before slices are dropped or merged.
- A legend moved below a narrow chart.
- The category axis laid out for the chart's size (`categoryLabelLayout`: straight, slanted or every
  n-th, `chart.axisLabels`). The option's `axisEvery` says when every n-th label is written.
- Room on the right for the values at the end of horizontal bars, fewer value ticks on a narrow axis.
- A heatmap's row names and numbers where its cells have room. Each number takes the one of
  `--pk-text` and `--pk-surface` with the higher contrast on its cell if it reaches 4.5:1, else
  `#000000` or `#ffffff` (`labelColorOn`). A treemap's labels and tiles, the labels cut to their
  tiles with `tileOf`, as [Charts › Treemap](../use/charts.md#treemap) describes.

pivotkit-react adds its DOM tooltip through `tooltipFormatter`. Its `readColor` turns any colour the
browser reads into `#rrggbb`. pivotkit-report's keeps the colours ECharts reads. Any other one
takes the default. It follows the view's `chart.tooltip`
([Charts](../concepts/charts.md#display-settings-for-the-people-who-use-the-report)). [pivotkit-report](report.md) draws the
SVG with `decorateOption`. The layout measures the labels at the option's text size
(`textStyle.fontSize`, the theme's `textSize`).

The entry exports the layout functions and their constants too: `categoryLabelLayout`,
`categoryLabelWidth`, `columnLabelLayout`, `groupLabelsFit`, `heatmapCellLabels`, `pieLabelRoom`,
`ringLabelsFit` and `rowLabelInterval`. Those that measure text take its size in px as `fontSize`,
`DEFAULT_THEME.textSize` by default. They estimate a text's width per character: a whole em for CJK
and fullwidth characters, 0.7 em for a capital, 0.55 em for the others.

The constants, in px:

| Name | Value | What |
| --- | --- | --- |
| `RIGHT_LEGEND_MIN_WIDTH` | 480 | The narrowest chart that keeps a legend on its right. A narrower one gets the legend at the bottom. |
| `BOTTOM_LEGEND_ROOM` | 32 | The room a legend at the bottom of a chart takes. |
| `CATEGORY_LABEL_WIDTH` | 120 | The widest category label of bars, lines and areas. A longer one ends in "…". |
| `SLANTED_LABEL_WIDTH` | 120 | The widest slanted column name of a heatmap. A longer one ends in "…". |
| `GROUP_LABEL_ROOM` | `{ along: 56, across: 28, width: 420, height: 260 }` | What "auto" group labels need (`groupLabelsFit`). `along`: the room per group under a horizontal axis. `across`: the room per group beside a vertical axis. `width` and `height`: the smallest chart. |

`heatmapCellLabels` and `rowLabelInterval` take an optional last argument `frame`, `{ x, y }`: the
px of the chart that are not cells, beside them (`x`) and above and below them (`y`). By default it
is a heatmap of pivotkit-core with straight column names. `categoryLabelLayout` takes `reserved` in
its box: the px of the height that are neither plot nor category labels.

`zoom` is the view's `chart.zoom`. With it, bars, lines and areas get an ECharts `dataZoom` slider
when the axis cannot write every label, or always for `"on"`. The layout fits the labels to the
categories the slider shows first. Without `zoom`, as in an SVG, the chart draws every category. The
other three options steer the slider:

- `zoomAt`, `{ start, end }`: the slider's window from the last draw, kept on a redraw.
- `timeline: true`: the categories run along a time line, and the first window shows the latest.
- `touch: true`: a finger points, and the slider takes `--pk-target-touch`.

The entry imports nothing, so a report's first load does not carry it.

The view's display settings are part of the option:

- A `title`.
- The legend where `chart.legend` puts it, and room for it.
- Value labels (`label` of the series). A pie or a donut writes them outside. With
  `chart.labelPosition` `"inside"`, it writes them on the slices without a label line.
- `smooth` lines.
- With `chart.stackPercent`, stacked bars and areas as shares of their stack. Each part is
  `{ value: share, raw: value }`, and `tooltip.shareFormatter` writes a share in the locale's way.
- The hidden legend entries of `chart.hidden` as `legend.selected`. Without a legend, the option has
  one that is not shown.
- The reference lines (`chart.referenceLines`) as silent `markLine`s, with the value axis's
  `dataMin` and `dataMax` reaching them. The high and low points as silent `markPoint`s, their labels
  kept inside the plot and apart by `decorateOption` ([limits](../concepts/charts.md#high-and-low-points)).
- Fixed colours (`chart.colors`, `colorMap`) as `itemStyle.color` of a series or a slice, and the
  line's and the fill's colour of a line or an area. `tooltip.shareFormatter` writes a share in the
  locale's way.
- A second category axis with the outer field's items, once per group at its middle, with a
  separator tick where a group starts. It needs `chart.groupLabels` (`"auto"` or `"on"`) and two or
  more row fields. The UI hides `"auto"` ones in a small chart. `xAxis` or `yAxis` is then a list of
  two.
