---
title: Filters, top N and sorting
description: Leave values out of a pivotkit report - tick values, pick a date range such as "Last 3 months", add rules such as "from 2022" or "Sum of Revenue > 2,000,000", keep the top N - and sort rows and columns.
---

# Filters, top N and sorting

For everyone who builds reports in the browser. A filter leaves rows out of the report. Top N keeps
only the largest or smallest items. Sorting changes the order of rows and columns.

## Where a filter works

Open a field's menu and choose **Filter**. Where the field sits decides what the filter changes:

- A field in **Filters** filters the whole report. Drag a field there, or use **Add to Filters** in
  the field list's menu or **+ Add** beside the zone.
- A field in **Rows** or **Columns** filters its own items. With Region on Rows, a filter on Region
  hides regions.

A field keeps its filter when you move it between Rows, Columns and Filters. Moved to Values, or
taken out of the report, it leaves its filter behind.

![The menu of Released in Filters: the Filter row says last 12 months with its months, then Group, Move to and Remove field](../assets/screenshots/filter-zone-light.png#only-light){ loading="lazy" width="1440" height="900" }
![The menu of Released in Filters: the Filter row says last 12 months with its months, then Group, Move to and Remove field](../assets/screenshots/filter-zone-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

??? info "Add to Filters, and dates in Filters"
    The field list's **Add to Filters** opens the filter first: **Apply** places the field with it,
    **Cancel** changes nothing. **Apply** keeps the saved pick if you leave the checkboxes alone.
    The dialog edits the first rule on names. The other rules stay in effect.
    A field you drag into Filters keeps every item until you filter it.

    A date in Filters is grouped by the span of its dates, as on Rows. **Group** in its chip's menu
    changes the unit, for example to **Year**, to filter whole years. The new grouping starts with every
    item; Undo brings the earlier filter back.

    ![The filter of Product opened from Add to Filters in the field list: its values with row counts, a search, Select all and Select none, a condition on the names, Cancel and Apply](../assets/screenshots/add-to-filters-light.png#only-light){ loading="lazy" width="1440" height="900" }
    ![The filter of Product opened from Add to Filters in the field list: its values with row counts, a search, Select all and Select none, a condition on the names, Cancel and Apply](../assets/screenshots/add-to-filters-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

The Filter level of the menu has three parts. They work together: an item stays when it is ticked
and meets every rule.

![The Filter level of the Region field: the summary card, the values with row counts under Pick items, a search, select all or none, and the folded Rules](../assets/screenshots/filter-light.png#only-light){ loading="lazy" width="1440" height="900" }
![The Filter level of the Region field: the summary card, the values with row counts under Pick items, a search, select all or none, and the folded Rules](../assets/screenshots/filter-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

At the top, a summary says what the table shows of the field and why not the rest, such as
"3 of 12 months shown, 9 left out by your picks". Its small line counts the rows, as the line under the result does
("1,104 of 4,386 rows"). **Reset filter** there takes every pick, date range and rule off the field. The chip of a filtered field says the same in short: "4 of 12",
"last 2 years", "Sum of Revenue > 1,000". A chip in **Filters** names what it keeps when that is
short: at most 3 items and at most 20 characters, such as "Year: 2025" or "Region: North, South".
Else it counts them: "Country: 4 of 15". One that keeps every item says so: "Year: all". A screen
reader hears that it filters too: "Year: 2025, filtered".

![A filtered field's menu: the Filter row says 1 of 5 with its dot](../assets/screenshots/filter-state-light.png#only-light){ loading="lazy" width="1440" height="900" }
![A filtered field's menu: the Filter row says 1 of 5 with its dot](../assets/screenshots/filter-state-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

## Tick the values to keep { #filter-by-values }

Under **Pick items**, untick the values to leave out, or click **Only** beside a value to keep it
alone (it shows when you point at a value or reach it with the keyboard, and always on a touch
screen). Each change applies at once. Each value shows its row count. Search finds a value in a long list. The list shows at most
300 values at a time.

If the field has more values than the [item limit](../concepts/limits.md), the menu says the list is
incomplete. Search finds only listed values, and the chip says **Filtered** without a count. **Only**
and **Select none** are not available because they need the full list. A tick changes only its own
value. The menu says when values that are not listed stay left out, and when the selection is full.
**Select all** without a search brings every value back.

The report remembers the values you left out, not the ones you kept, as Excel does. So a value that
is new in later data shows up. **Pick all again** ticks every value again.

## Pick a date range { #quick-choices-for-dates }

A date field, and a grouping of a date such as "Date by month", has **Quick choices**:

| Choice | Keeps |
| --- | --- |
| **All** | every date |
| **This year** (or quarter, month, week, day) | the current period |
| **Last 3 months** (any number and unit) | the current period and the ones before it, as whole calendar periods |
| **Next 2 years** (under More choices) | the current period and the ones after it, for dates such as end of life |
| **Before the last 2 years** (under More choices) | every date older than that |

A range moves with the calendar, so "Last 12 months" in a saved report stays right next month.
"Last 3 months" in November keeps September to November. Untick **Include the current month** to
keep August to October instead. **Rolling instead of whole calendar periods** under More choices
counts from today's date instead of whole months: Aug 12 to Nov 12.

??? info "Today, data that end, and groupings"
    Today is the day in the data's time zone. That is UTC unless the application sets another one.

    **Data that end.** For an archive or a closed year, set **Counted back from** to **the latest
    record**. Then "Last 12 months" are the last twelve months of the data, and the chip says "last 12
    months to Dec 2025". The level offers this when the data end before the current period. You can
    also count from the first record or a date of your own. The view keeps this choice, and every range of
    the field counts from it, a rule's range too.

    On a grouping, the range goes by the dates themselves: "Last 18 months" on a grouping by year keeps
    only the months of the oldest year that are in the range.

    Each choice shows the dates it keeps and its rows ("2022–2026 · 2,190 rows"), and names the dates
    without data: "last 2 years (2025; 2026 has no data)".

![More choices of EOL date by month on the end-of-life data, open with Next 2 years set: Next and Before the last with their counts and units, Rolling, and Counted back from](../assets/screenshots/filter-more-light.png#only-light){ loading="lazy" width="1440" height="900" }
![More choices of EOL date by month on the end-of-life data, open with Next 2 years set: Next and Before the last with their counts and units, Rolling, and Counted back from](../assets/screenshots/filter-more-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

![The Filter level of Date by month on the weather data: the summary, the quick choices with the data's share of each and their rows, This year not offered, and Counted back from today or the latest record](../assets/screenshots/filter-dates-light.png#only-light){ loading="lazy" width="1440" height="900" }
![The Filter level of Date by month on the weather data: the summary, the quick choices with the data's share of each and their rows, This year not offered, and Counted back from today or the latest record](../assets/screenshots/filter-dates-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

### Years combined { #years-combined }

Groupings that combine the years, such as month of the year or day of the week, have no date
range. **Years combined** shows one switch per year instead. Switch 2023 off, and the table combines
2024 and 2025. It shows for two to twelve years in the data; the last year that is on stays on. A rule
of your own on the grouping ("is from Jun") stays when you switch a year.

![The Filter level of Date by month of year on the weather data: Years combined with 2024 and 2025 ticked and 2023 not, the summary saying 2024–2025 combined, Pick items folded with all 12 picked, and the rule the quick choice made](../assets/screenshots/filter-cyclic-light.png#only-light){ loading="lazy" width="1440" height="900" }
![The Filter level of Date by month of year on the weather data: Years combined with 2024 and 2025 ticked and 2023 not, the summary saying 2024–2025 combined, Pick items folded with all 12 picked, and the rule the quick choice made](../assets/screenshots/filter-cyclic-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

## Add rules { #value-filter }

**Rules** are sentences that must all be true for an item to stay. Add one with a button under them.
Its **×** takes it away. With a complete list, each rule says what it keeps, such as "Keeps 7 of 12
months". A field takes up to 10 rules.

<figure markdown>
<video controls muted playsinline preload="none" width="800" height="600" poster="../../assets/clips/filter-dates.png" aria-label="Video: keep the months from Jun to Aug 2024 with a rule" aria-describedby="clip-filter-dates">
<source src="../assets/clips/filter-dates.webm" type="video/webm">
Your browser cannot play this video. The caption below says what it shows.
</video>
<figcaption id="clip-filter-dates">The silent video starts in Filter for Date by month. Add a rule, choose "is between" and pick Jun 2024 and Aug 2024. The table keeps those three months.</figcaption>
</figure>

| Rule | Example | For |
| --- | --- | --- |
| **Filter by** the item itself | "Released by year is from 2022", "Price is between 10 and 20", "Released is in the last 3 months" | numbers, dates and their groupings |
| **Filter by total** | "Region items whose Sum of Revenue is greater than 2,000,000" | every field |
| **Filter by name** | "The name does not begin with Service" | text, and numbers as the table writes them |

![The Filter level of Region scrolled to its rules: Sum of Revenue is greater than 2,000,000](../assets/screenshots/value-filter-light.png#only-light){ loading="lazy" width="1440" height="900" }
![The Filter level of Region scrolled to its rules: Sum of Revenue is greater than 2,000,000](../assets/screenshots/value-filter-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

![The Filter level of Date by month of year with a rule on the total: Average of Mean °C is greater than 25, its explanation open, its line saying it keeps 0 of 12 months with the lowest and the highest total, and the red summary](../assets/screenshots/filter-rules-light.png#only-light){ loading="lazy" width="1440" height="900" }
![The Filter level of Date by month of year with a rule on the total: Average of Mean °C is greater than 25, its explanation open, its line saying it keeps 0 of 12 months with the lowest and the highest total, and the red summary](../assets/screenshots/filter-rules-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

??? info "Good to know"
    - **A date compares its day.** "is before Mar 1, 2022" keeps every row of 28 February, whatever its
      time.
    - **Dates before year 1 or after 9999** get a text box instead of a date picker. The line under it
      gives the format: `2025-03-15`. A year before 0 or after 9999 takes a sign and six digits:
      `-000001-01-01` or `+010000-01-01`. A text that is no day turns red a moment after you stop
      typing, or when you press Enter or leave the box, and the rule waits until the day is complete.
      A rule on a day in year 0000 or earlier also keeps the text box. The rule's summary names the
      era: "Jan 1, 2 BC".
    - **Names ignore case and extra spaces.** "SERVER" matches "Server".
    - **A total names its value.** With several values in the report you pick one; with no value, the
      rule counts rows ("Count of rows"). A rule whose value has left the report keeps it.
    - **A total compares the computed value**, the sum or the average, not a "show as" percentage. For
      "Revenue as % of grand total", type the revenue, not 25 %.
    - **A total works within groups.** With a field above it on the same axis, a rule on the total
      applies within each item of that field, as top N does ([below](#top-n)).
    - If a rule keeps nothing in a complete list, its line gives the range: "Keeps 0 of 12 months – the
      totals go from 13.4 (Jan) to 22.2 (Jul)". The summary turns red.
    - **Remove** beside Rules takes the rules off. The ticked values and the date range stay.

### Items without a value { #items-without-a-value }

An item without a value shows as "(blank)". A rule on the item or its name keeps the items that
meet it, and "(blank)" meets none, so such rules leave it out. Tick **Also keep items without a
value** under the rules to keep it. A rule on the total compares the blank item's total like any
other.

![The rules of Country on the Nobel data: the name does not begin with united, and Also keep items without a value ticked with its 7 rows](../assets/screenshots/filter-blanks-light.png#only-light){ loading="lazy" width="1440" height="900" }
![The rules of Country on the Nobel data: the name does not begin with united, and Also keep items without a value ticked with its 7 rows](../assets/screenshots/filter-blanks-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

When the list is complete, choose **Select none** under Pick items and tick "(blank)" to show only items without a value.

## Top N { #top-n }

**Top items** in the field's menu keeps the largest items: **Top 3**, **Top 5**, **Top 10**, or
**Top N…** with a number of your own and **Top** or **Bottom**. It ranks by the report's first value,
or by the value you pick there.

Top N on Rows or Columns also sorts the items it keeps by that value, largest first:

- It sorts when you turn Top N on, also from Bottom, and the field has no sort yet. A sort you set
  stays, and so does the order an application gives a field, such as the seasons. Month and day
  names in [calendar order](#month-and-day-names) have no sort yet: Top N ranks them by the value
  too, and **Default order** brings the calendar back.
- When you pick another value later, its sort follows to the new value. A new count keeps it.
- **Off** and **Bottom** keep the sort. Choose **A to Z** to undo it.
- Editing a Top N does not sort: one that comes from a template or a loaded view keeps its order,
  and **A to Z** that you set after Top N stays.
- Top N on a field in Filters does not sort, also when you move the field to Rows later.

The sort is an ordinary sort of the field: change it in [Sorting](#sorting).

![The Top items level of Country: Off, Top 3 (checked, the template's), Top 5, Top 10 and Top N…, by Sum of Population, Also show items with the same value as the last one, and the items shown](../assets/screenshots/top-items-light.png#only-light){ loading="lazy" width="1440" height="900" }
![The Top items level of Country: Off, Top 3 (checked, the template's), Top 5, Top 10 and Top N…, by Sum of Population, Also show items with the same value as the last one, and the items shown](../assets/screenshots/top-items-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

With a field above it on Rows, a top N keeps N items per group, and the group totals count only
those items.

??? info "Per group, ties and Reset"
    - **Per group.** With Region and Country on Rows, "top 3 countries" keeps three countries per
      region, as in Excel. A region's total is then the total of its three countries, and percentages
      count only the items shown. A note above the table says so.
    - **Ties.** Top N keeps exactly N items. At a tie at the cut, the item that comes first in the data
      stays. Tick **Also show items with the same value as the last one** to keep every tied item, so
      "Top 6" may show 7.
    - **Reset filter** leaves top N as it is. **Off** takes it away.

## Type numbers { #numbers-in-the-menus }

Type numbers the way the report's own language writes them: "1.000,5" in a German report,
"1,000.5" in an English one. Every language also reads a plain "1000.5". Anything else is refused with a hint, not guessed.

## Sort { #sorting }

### With a click on the table's header { #sort-with-a-click-on-a-header }

| Click on | First click | Then |
| --- | --- | --- |
| A value's name, such as "Sum of Revenue" | sorts the innermost field in Rows by it, largest first | smallest first, then the field's own order again |
| A column's name, such as "Jul" | sorts the rows by that column's values, largest first; rows without a value there come last | smallest first, then the field's own order |
| A field's name, such as "Region" | Z to A; A to Z for [month or day names](#month-and-day-names) | back to A to Z, then Z to A again |

The **Grand Total** column's name sorts by the whole row. A value's name does nothing while Rows is
empty. Every name that sorts has a mark behind it, so you see that it sorts:

- The sorted header shows the mark of its order, bold and in the sort colour (blue by default), the same mark as on the field's chip.
- The field's menu shows the same mark beside each sort by a value and each custom order.
- A to Z and Z to A show an arrow up or down.
- A sort by a value shows bars beside the arrow, read like the rows: largest first has the longest bar on top.
- A custom order shows a list beside the arrow of its direction: up as listed, down reversed.
- Any other header shows a grey up-down mark (↕). On hover and on focus it takes the text's colour.

A sort by a value always shows on the sorted field's own name, in Rows or in Columns. For the
innermost field in Rows, the value's name shows it too while that name is on screen. A click on the
field's name sorts the field A to Z.

A screen reader hears each sorted name's order: ascending or descending on a value's name and for
A to Z or Z to A; "other" on a field's name sorted by a value or in a custom or calendar order, with
the order in words.

The tooltip of a sorted name says its order, then what the next click does, such as "Sorted:
largest Sum of Revenue first. Click: smallest Sum of Revenue first". On any other name it says what
a click does.
The keyboard reaches every name with Tab, then Enter.

### In the field's menu

The menu of a row or column field offers:

- **A to Z** and **Z to A** sort by the item's name, in natural order ("Item 2" before "Item 10").
  Numbers and dates sort by value. This is the default. "(blank)" comes last.
- **Largest … first** and **Smallest … first** sort by a value, within each group. With several
  values, **Sort by value** lists them.
- **Custom order** sorts in the order the application gives the field, such as the seasons, or in
  one a saved view stores. The application's order wins, and the field is sorted in it when you
  place it. Choose A to Z to use names instead.
- **Calendar order** sorts [month and day names](#month-and-day-names) January or Monday first, and
  **Calendar order, reversed** December or Sunday first.
- **Default order** takes the field back to its own order: A to Z, oldest first for a date, or its
  custom or calendar order. It is not the report's start view. It ends a sort by a value or by a
  column too. It is greyed out while the field already sorts this way.

??? info "Values that cannot sort"
    Values that give no number cannot sort: a list of distinct values, the first or last entry of a
    text, and the average, median, minimum or maximum of dates.

Undo takes back every filter and sort step.

### Month and day names { #month-and-day-names }

A field whose items are all month names or all day names sorts in calendar order, January or Monday
first. Only the items in the data are listed: January to June stays January to June. These items
count:

- English and German names, in full or short, with or without a dot: "Jan", "Sept.", "Mär", "Mrz",
  "Jänner", "Thurs", "Sonnabend". Case does not matter, except for the German two-letter days: "Mo"
  and "Fr" count, the country codes "MO" and "FR" do not.
- Every item is a name of one language, and at least 3 different months or days occur. Blanks do
  not count. A column of first names with "May" among them keeps A to Z.

The calendar order is the field's default order:

- A click on the field's name sorts A to Z, then Z to A. **Default order** in the field's menu
  brings the calendar back.
- [Top N](#top-n) ranks the items it keeps by the value. **Default order** brings the calendar back.
- The filter's checklist and a list of distinct values stay A to Z.
- **Calendar order, reversed** stays in the view: months that newer data adds fall into place.

## See also

- [Fields, zones and the table](fields.md): where a field goes, and its menu
- [Values and formats](values.md): what a total is, and date groupings such as month of the year
- [The rows behind a number](drill-down.md): which rows a filtered cell holds
- For developers: [Filters and sorting in a view](../concepts/filters.md), how a view stores what
  this page sets
