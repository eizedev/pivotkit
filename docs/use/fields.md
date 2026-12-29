---
title: Fields, zones and the table
description: Put fields into Rows, Columns, Values and Filters by drag and drop, a click, a menu or + Add in each zone; what a chip shows and its menu; field descriptions; the table with its groups, totals and the swap of rows and columns.
---

# Fields, zones and the table

You build a report by putting the fields of your data into four zones:

- **Rows** and **Columns** say how the table is split.
- **Values** says what the table computes in its cells.
- **Filters** says what the whole report leaves out.

A field in a zone is a **chip**. Its menu changes how the report shows the field.

## The parts

| Part | Where | What it does |
| --- | --- | --- |
| **Fields** | left | Every column of the data, with a search and an icon for its type: text, number, date or yes/no. A mark in the zone's colour next to a field shows which zone it is in. When the application describes a field, an **i** next to it says what the field means. A long field name takes two lines and breaks between words only. A word too long for its line ends in "…", and pointing at the name shows it whole. |
| **The zones** | below the toolbar | **Rows**, **Columns**, **Values** and **Filters**, each a shelf: its title, its **i** and **+ Add** on the left, its chips beside them. Each zone has a colour and an icon, by default blue for Rows, orange for Columns, green for Values. Their chips take a light tint of it; a filter's chip has none. On a wide report the shelves form a grid of two equal columns: Filters and Columns on top, Rows and Values below. On a narrow one they stand one below the other. A shelf keeps its width when you add a field, and its chips wrap inside it. The **i** next to a zone's title says what the zone does, with an example. More, Help, **Show explanations** switches these off and on. The zones sit under the heading **Fields in the report**, which folds them. **Swap rows and columns** is at the right end of that heading. |
| **The toolbar** | top | Undo, Redo, Start over (Reset, New), the name of the view you loaded, Views, Export, **More** and **How do I…?**. **More** holds **Tips and help** first, then a row for each button that does not fit. See [small screens](layout.md#small-screens). |
| **The result** | below | The tabs **Table**, **Chart** and, on a wide report, **Both** on top, with the settings of the view shown, **Enlarge** and **Full screen** beside them. Tips stand above the tabs, a status line below the result. |

## Adding fields

| To put a field into a zone | How |
| --- | --- |
| Drag | Drag the field into a zone. While you drag, each zone's frame turns into a dashed outline. The field you drag stays above everything. Near the edge of the page or a list, the drag scrolls it. A finger or a pen scrolls only right at the edge and only once it has moved a little, so a field held low on a phone stays where it is. A mouse scrolls from a little further away. On a touch screen a drag starts when you press and hold a field; the Fields drawer's hint says so. |
| Click | Click the field, or press Enter on it. Numbers go to Values, everything else to Rows. |
| Menu | Open the field's menu and choose **Add to Rows**, **Columns**, **Values** or **Filters**. To open the menu, click the three dots, or the drag handle left of the field, which says "Drag into a zone". |
| **+ Add** | Click **+ Add** next to a zone's title. Its menu lists every field with its type and a search. Pick a field. |

<figure markdown>
<video controls muted playsinline preload="none" width="800" height="600" poster="../../assets/clips/drag-field.png" aria-label="Video: drag a field into Rows" aria-describedby="clip-drag-field">
<source src="../assets/clips/drag-field.webm" type="video/webm">
Your browser cannot play this video. The caption below says what it shows.
</video>
<figcaption id="clip-drag-field">Video without sound: the pointer drags Region from the field list into Rows. Rows takes the drop, and the table lists the regions.</figcaption>
</figure>

All four give the same result. A field that is in Values already can go there a second time:
its menu has **Add to Values again**.

??? info "More about adding fields"
    - A click on a field in Columns or Filters moves it to Rows. A field that is in that zone already
      stays, and the status line says so, for example "Region is already in Rows" or
      "Revenue is already in Values". So a second click or Enter never adds it twice.
    - For a field that is in Values already, the menu entry reads **Add to Values again**. It adds a
      second value of the field, for example a second "Sum of Revenue" to show it as a share.
        - The second is named "Sum of Revenue (2)" on its chip, in the table's header, in the exports
          and in the chart's legend.
        - A sort, a top N or a condition by a value names the field and its aggregation. It cannot
          tell the two apart, so give one of them a name of its own in its menu.
    - The report counts a number field that is an identifier instead of summing it. A field is an
      identifier when it holds whole numbers and its name ends in the word ID, Nr, No, Number, Key or
      "#". Examples: "ID", "CustomerId", "customer_id", "Order No", "Serial #", "userID2",
      "ID (Asset)".
        - You get "Count of ID" instead of a sum no one needs. **Sum** stays a choice of its menu.
        - Its numbers show as they are, 27000 and not 27,000: on Rows and Columns and in the rows behind
          a value.
        - The application can set this otherwise. See
          [field settings](../concepts/fields.md#identifier-fields).
    - **Add to Filters** opens the field's filter first. **Apply** puts the field into Filters with what
      you chose. **Cancel** places nothing. See
      [Filters](filters.md#where-a-filter-works).
    - **+ Add** works on a phone too, where the field list is a drawer. Its menu:
        - is titled for its zone, for example **Add to Rows**
        - finds a field as the field list's search does
        - marks a field that is placed already with its zone, for example "Columns". The line under it
          says "Moves it from Columns.", and after the pick a screen reader hears "Category moved from
          Columns to Rows". A field in Values stays there as well.
        - says "Adds a second value of it." under a field that is in Values already, in Values' menu
        - shows a field that is in this zone already as unavailable, with its reason ("Already in Rows").
          A date counts as the grouping it would get.
        - in Filters, opens the field's filter first. **Apply** places it, **Cancel** and **Back** return
          to the list.
        - puts the focus on the new chip after a pick, so its menu is one Enter away
    - An empty report shows three first steps and up to three saved views to start from.
    - On a phone, open zones can leave too little room for the table or the chart. Click
      **Show table** or **Show chart** at the bottom of the report to fold them. To add more fields,
      click **Fields in the report** to open the zones again.
    - The report groups a date as soon as you place it, by the span of its values:
        - up to 62 days: by day
        - up to two years: by month ("Jan 2025")
        - up to six years: by quarter
        - longer: by year

        The chip says so: "Created by month". See
        [dates and number ranges](values.md#dates-and-number-ranges).

![+ Add of Rows open: a search, every field with its type, Category marked Columns, Region and Country unavailable as they are in Rows](../assets/screenshots/add-menu-light.png#only-light){ loading="lazy" width="1440" height="900" }
![+ Add of Rows open: a search, every field with its type, Category marked Columns, Region and Country unavailable as they are in Rows](../assets/screenshots/add-menu-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

## What a field means

When the application describes its fields, an **i** stands next to such a field in the list and on
its chips. Point at it, or move the focus to it with Tab, and the description appears. Click or tap
it to keep it open. When there is a page about the field, the description has **Learn more**.
Escape closes it.

??? info "Dates, phones and the search"
    - A date field has an **i** without a description too. It gives the first and the last date in
      the data before filters, after the description if there is one: "Data before filters: Jan 1,
      2023 – Dec 31, 2025".
    - On a phone a chip has no **i**. The chip's menu has it at its top, next to the field's name. The
      field's headers in the table and in the drill-down carry the same text.
    - The field search finds a field by its name, by the name the application gives it and by words of
      its description. Its **×** and Escape empty the search.
    - The application may give a field a clearer name than the data's. The report uses that name
      everywhere, also in the exported files.

![A field's description next to the field list: what the World Bank counts as population, with Learn more](../assets/screenshots/field-info-light.png#only-light){ loading="lazy" width="1440" height="900" }
![A field's description next to the field list: what the World Bank counts as population, with Learn more](../assets/screenshots/field-info-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

!!! note "For developers"
    Labels, descriptions and links come from `fieldDefaults` or a JSON Schema or OpenAPI document.
    See [Field descriptions and names](../concepts/fields.md).

## Chips

Every field in a zone is a chip. A chip shows what is set on it:

- "3 of 4" for a filter on Rows or Columns. A chip in Filters says what it keeps after its name:
  "Year: 2025", "Country: 4 of 15", or "Year: all" without a filter. When only rules, Top N or a
  value condition filter it, its badges say so instead. See
  [where a filter works](filters.md#where-a-filter-works).
- "Top 5"
- a value condition such as "Sum of Revenue > 1,000". A long condition ends in "…".
- the sort

Screen readers hear the same.

| To | Do |
| --- | --- |
| Reorder a chip or move it to another zone | Drag it. A press inside its open menu never moves it, for example when you select text or choose in a list. A chip that had the focus keeps it, also in another zone. |
| Remove it | Drag it back to the field list, or press its **x**. A note in the status line offers Undo ("Region removed"). If the chip had focus, the next chip's menu button takes it. At the end of a zone the previous chip's menu button takes it, or the zone itself if empty. |
| Change everything else | Open its menu: the arrow. |

A field that leaves the report takes its filters and its sort with it. A field leaves by its **x**,
by **Remove field**, or when you drag it to the field list.

### The menu of a row or column field

The menu is in levels. Its first level is short:

- the field's name, with an **i** when the field has a description
- a search
- one row per topic, with what is set on its right: "Filter · All", "Top items · Off"

A row opens the topic's own level in the menu's place. The level's title names the field:
"Month › Group". **‹ Back**, Escape or the left arrow key go back to the row it came from. A setting
that differs from the one the report starts with has a dot before it: "Filter · ● 4 of 12". A
screen reader hears ", changed" after it.

![The Region menu has A to Z and Z to A side by side, Largest Sum of Revenue first selected, then Smallest Sum of Revenue first, Default order, Filter, Top items, Name, Move to and Remove field](../assets/screenshots/field-menu-light.png#only-light){ loading="lazy" width="1440" height="900" }
![The Region menu has A to Z and Z to A side by side, Largest Sum of Revenue first selected, then Smallest Sum of Revenue first, Default order, Filter, Top items, Name, Move to and Remove field](../assets/screenshots/field-menu-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

| Topic | What it offers |
| --- | --- |
| **Sort** | A to Z and Z to A side by side on the first level. For a date they read Oldest and Newest. While the field sorts by a value, the row says by which: "Largest Sum of Revenue first". |
| Sort by value | With one value in the report: "Largest Sum of Revenue first" and "Smallest Sum of Revenue first" on the first level. With more values, or a custom order: a level **Sort by value**. It has a pair for each value that gives a number. When the field has a custom order, such as the seasons in the order of the year, it also has "Custom order" and "Custom order, reversed". See [sorting](filters.md#sorting). Its row names the sort in use. |
| Sort order | **Default order** on the first level: the field's own order. See [sorting](filters.md#sorting). Greyed out, with "Already the default order.", while the field sorts this way. |
| **Filter** | A level that starts with a summary of what shows. Then come, for a date, its quick choices, such as "Last 2 years". For a month-of-the-year grouping these are the years combined. Then the values to keep, and its rules as sentences with what each keeps: the item itself compared, its total compared, a rule on its name. See [filters](filters.md). Its row says what the filter keeps: "4 of 12", "last 2 years (2025; 2026 has no data)", "from 2022", "Sum of Revenue > 1,000". The chip of a field in **Filters** names what it keeps when that is at most 3 items and 20 characters, such as "Year: 2025" (see [filters](filters.md#where-a-filter-works)). A chip in **Filters** has a menu of its own: Filter, Group for a date, Name, Move to and Remove field. |
| **Group** (dates) | A level with the data's range on top and three kinds of choice. One item per period: year, quarter, month, week, day. Same period, years combined: quarter, month, week of the year, weekday, hour. Or no grouping. See [dates](values.md#dates-and-number-ranges). |
| **Number ranges** (numbers) | A level with the size of the ranges and where they start. See [ranges](values.md#number-ranges). |
| **Top items** | A level: Off, Top 3, Top 5, Top 10, or **Top N…**. **Top N…** takes a count of your own, top or bottom, by a value you choose. See [top N](filters.md#top-n). |
| **Name** | A level with a name of the report's own for the field, such as "City" for `cn`. The chip, the table, the chart and the exports show it. The field list shows it with the field's own name under it. Its search and the **+ Add** menus find the field by both names. The × in the level gives the field its name back. The name goes when the field leaves the report. A date grouped after it was renamed takes the name into the grouping's, such as "When by year". A name that another field in Rows, Columns, Values or Filters already has gets a warning above the result, because the two headers read alike. |
| **Move to** | A level: another zone, left or right. |
| **Remove field** | The menu's last entry. |

Every choice applies at once, and Undo takes back each change as one step.

??? info "How the menu moves after a choice"
    The table behind the menu changes while the menu is open.

    - A choice in a list goes back to the first level. The focus is on the row, which then says the new
      setting.
    - A choice that makes the chip another one closes the menu, because the report replaces the chip
      the menu belongs to. Examples are a grouping, which renames the field, and a move.

    The menu's head and its levels' titles name the field as the chip does: "Created by month".

The menu of a value is on [Values and formats](values.md#the-menu-of-a-value).

## The table

- Groups expand and collapse with the arrow next to them. **Table settings** has **Expand all** and
  **Collapse all** for the groups of Rows.
- **Swap rows and columns**, in the heading row of the zones, swaps the fields.
- **Table settings** switches subtotals and grand totals on and off. A new report has the grand
  totals and the row subtotals.
- A click on a value's name or on a field's name in Rows sorts the rows. See
  [sort with a click on a header](filters.md#sort-with-a-click-on-a-header).

??? info "Expand and collapse"
    - Collapse all says what it keeps: "Show Region only". Groups of Columns open and close with
      their arrows only.
    - The report offers each of the two only when it changes something. Otherwise a line under it
      says why: "Nothing is collapsed.", "Needs two or more fields in Rows.",
      "Every group is collapsed already."
    - After a click, the status line says what it did: "5 groups collapsed".
    - A collapsed column group shows only its total: one column under the group's name.

??? info "Swap rows and columns"
    The swap also takes which groups are collapsed, and the direction of calculations. "% of row
    total" becomes "% of column total", and a running total along Rows runs along Columns. It works
    while the zones are folded too. On a phone the button shows its icon only.

??? info "Totals and subtotals"
    Each switch has an **i** that says what it does. The column subtotals are off at first. A switch
    that would change nothing in this layout is greyed out, without a tick, with the reason under it:

    | Total | Needs |
    | --- | --- |
    | Grand total row | a field in Rows |
    | Grand total column | a field in Columns |
    | Row subtotals | two or more fields in Rows |
    | Column subtotals | two or more fields in Columns |
    | Every total | a field in Values |

    - A subtotal ("North Total") adds up a group of the outer field. A group with a single item has
      none, because it would repeat that item. Its arrow still collapses it.
    - With column subtotals on, a subtotal column has a line before it and a darker background. Its
      header's tooltip says what it adds up. While a Total column shows, a tip says the same, with
      **Hide column subtotals**. On a phone there is no tooltip, so you read it in the tip.

    ![Tickets per team by priority and channel with column subtotals: a line before each Total column, and the tip that says what it adds up](../assets/screenshots/column-subtotals-light.png#only-light){ loading="lazy" width="1440" height="900" }
    ![Tickets per team by priority and channel with column subtotals: a line before each Total column, and the tip that says what it adds up](../assets/screenshots/column-subtotals-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

??? info "Headers, labels and long tables"
    - The header and the row labels stay in place while you scroll.
    - Fields in Rows without a value show their labels only. They have no empty column, and no
      total rows. The arrows still collapse the groups.
    - Each field's name in the header carries its zone's icon and tint, the same as its chip: Rows
      above the row labels, Columns left of their items, Values under the items.
    - You can drag field names and value names from the header into a zone.
    - With one value, its name stands once over all of its columns. With two or more, each value's
      name repeats under each column with its icon and without the tint.
    - The table is as wide as its columns and scrolls sideways when it is wider than the report.
    - Long row labels wrap, so on a phone numbers stay in view next to them. See [small screens](layout.md#small-screens).
    - A long table draws only the rows in view, so it stays fast. A row label is then cut to one
      line. The status line under the table shows the whole label of the row the focus is on, or of
      a label you tap. The status line follows the focus as you use the arrow keys, and clears when
      that row scrolls out of view or the focus leaves the table. The cut label's tooltip shows it too.

![Table settings: the totals, each with an "i", a total that changes nothing greyed out with what it needs, then Expand all and Collapse all](../assets/screenshots/explanations-light.png#only-light){ loading="lazy" width="1440" height="900" }
![Table settings: the totals, each with an "i", a total that changes nothing greyed out with what it needs, then Expand all and Collapse all](../assets/screenshots/explanations-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

!!! note "For developers"
    How the table's columns follow the report's width, the least widths, and the least heights are
    in the [layout reference](../reference/react-layout.md#layout).

