---
title: Small screens, menus and tips
description: Give the result of a pivotkit report more room (field rail, Enlarge, Full screen), use it on a phone or in a low card, find your way in long menus with their "i" and "×", the tips above the result, and the report in German.
---

# Small screens, menus and tips

The report adapts to the room it has. The field list folds away, the zones fold under their heading,
and on a phone menus open from the bottom. **Enlarge** and **Full screen** give the result all the room.

- Tips above the result say what the report shows.
- An **i** explains a setting.
- A chip's menu says on its first level what is set, and opens each topic in a level of its own.

## More room for the result

| Button | Where | Does |
| --- | --- | --- |
| **«** | next to "Fields" | Collapses the field list to a slim rail at the side of the report, about 40 px wide. The rail shows "Fields" upright and a search button. The zones and the result get the list's room. |
| **Fields in the report** | the heading above the zones | Folds the zones. The heading row then says what is placed. |
| **Enlarge** | top right of the result | The table or the chart fills the report, as described below. |
| **Full screen** | next to it | The whole report on the screen. |

None of them is part of the saved view.

![The field list collapsed to a rail with "Fields" and a search button](../assets/screenshots/field-rail-light.png#only-light){ loading="lazy" width="1440" height="900" }
![The field list collapsed to a rail with "Fields" and a search button](../assets/screenshots/field-rail-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

??? info "The field rail"
    A click on the rail opens the list again. The search button opens it with the cursor in the
    search field. The focus stays on the button that takes the place of the one you pressed.

    A chip you drag onto the rail leaves the report, as on the open list. While you drag one, the
    rail reads "Drop here to remove", and a screen reader hears it.

    The report remembers the choice, together with the tips. An application can start the list open
    or collapsed. On a narrow report the field list is a drawer instead. See
    [small screens](#small-screens). Enlarge hides the rail too.

??? info "Enlarge"
    The field list, the zones, the tips and the notes above the result step aside. One line above
    the tabs says which fields the report shows: "Rows: Team · Columns: Priority · Values: Count of
    Ticket". The toolbar and the tabs stay.

    The same button then reads **Reduce** (in German **Verkleinern**) and is highlighted. It or
    **Escape** brings everything back. The button's name says what a click does, so a screen reader
    hears "Enlarge" or "Reduce", not a pressed switch. The drill-down's Enlarge works the same.

    ![Enlarge: the table fills the report, one line above it names the fields](../assets/screenshots/enlarged-light.png#only-light){ loading="lazy" width="1440" height="900" }
    ![Enlarge: the table fills the report, one line above it names the fields](../assets/screenshots/enlarged-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

??? info "Full screen"
    **Escape** or the button leaves it. The report offers it only where the browser can do it. Safari
    on an iPhone, for example, cannot. It works in the web component too.

## Small screens

The report adapts to its own width, not the window's.

| Report width | Layout |
| --- | --- |
| Wide | The field list on the left, the zones as shelves in two equal columns: Filters and Columns on top, Rows and Values below. Fold the field list with **«** for wider zones. |
| Narrow: below 640 px of the report's own width | The field list is a drawer that **Fields** in the toolbar opens. Menus open as sheets from the bottom of the window. The zones stand in one column. |
| A narrow zone | On a phone, and where the two columns are narrow, each zone's title and its **i** stand in a row above its chips, so field names stay whole. **+ Add** sits at the right end of that row. |

![The report at phone width: toolbar, the zones folded under their heading, one tip, the tabs with their icon buttons, and the table below](../assets/screenshots/phone-light.png#only-light){ loading="lazy" width="320" height="693" }
![The report at phone width: toolbar, the zones folded under their heading, one tip, the tabs with their icon buttons, and the table below](../assets/screenshots/phone-dark.png#only-dark){ loading="lazy" width="320" height="693" }

- **Fields** in the toolbar opens the field list on a phone. **More** at the end of the toolbar holds
  Help, and the buttons that do not fit.
- Menus open as sheets from the bottom of the window and scroll inside.

??? info "The drawer, sheets, icons and notes"
    - **The drawer** closes with its **x** ("Close field list"), Escape or a tap beside it. It also
      closes by itself, so you see where the field lands:
        - once you add a field from it
        - when its **Add to Filters** opens the filter
        - when a drag starts
    - **Sheets**: on a phone, **More** and every menu are a sheet at the bottom of the window. A sheet
      takes at most 82 % of the window's height and scrolls inside, so every entry is reachable.
    - **Icons**: **Swap rows and columns**, and next to the tabs **Table settings** or **Chart
      settings**, **Enlarge** and **Full screen**, show their icon only. Each keeps its whole name as
      a tooltip and for a screen reader. Where these buttons still do not fit beside the tabs, the
      tabs show their names without their icons, if that brings the row onto one line. Where it still
      does not fit, the tabs keep their icons and the buttons move to a line above them. What counts
      is the report's own width and its language. A report on a 360 px phone in German, in a page
      with a margin around it, takes two lines.
    - **Notes above the result**: on a narrow report one note shows at a time; a notice, such as the
      one about a top N, takes a tip's place.
    - **The table**: row labels wrap between words when the table is wider than the phone. A word
      such as "Applications" stays whole while the first value column still fits beside the labels;
      otherwise it breaks between two letters, without a hyphen. A table that is still too wide scrolls
      sideways.

??? info "What moves into More"
    **More** is always at the end of the toolbar, before **How do I…?** ([Help](help.md)). Its first
    group is **Tips and help**. Toolbar buttons that do not fit move into **More**, below it.

    - They move in a fixed order: Data first, then Start over and Views last. Start over holds Reset
      and New, and Views is where you save.
    - Only the buttons that the room left in the toolbar cannot hold move. A button that fits stays,
      even when one before it in that order had to go.
    - The report measures the room with the texts of the report's language, so a shorter language
      keeps more buttons.
    - While a menu of the toolbar is open, nothing moves, even when the window gets narrower or the
      language changes. The buttons settle when the menu closes.
    - Undo with Redo next to it, Export, More and **How do I…?** always stay. Short of room, **How do
      I…?** shows its **?** alone first, before any button moves. Shorter still, once every other
      button moved, Undo and Redo show their icons alone where that keeps one line. Their names stay
      as tooltips and for screen readers.
    - The toolbar takes two lines only when its buttons, the name of a loaded view included, still do
      not fit one line. Undo and Redo then keep their texts.
    - Export, More and **How do I…?** stay at the toolbar's right end while one line holds them.
    - Below Tips and help and a line, each button that moved is a row: Start over, Data, Views. Like
      every row that opens a level, it shows its icon, its name, its state on the right and "›".
      Start over says "At the start view" while there is nothing to reset. Data shows the data's name
      and rows, Views the name of the view you loaded, or "No view loaded". A dot marks a file's data
      and unsaved changes.
    - A row opens the button's own menu inside **More**, under "‹ Back" and the title "More › Views".
      Its deeper levels add to the title, such as "More › Views › Save as". **Escape** or **Left**
      goes back one level, from the button's menu to **More**, with the focus on its row. So does
      **Escape** in Data's paste form.
    - The name of the view you loaded takes the room that is left on its line. The report shortens it
      with "…", never to less than a few letters. A tap on it opens Views, in **More** while Views
      is there. So does a tip that asks for Views.

    ![More on a phone: Tips and help first, then a line and the rows Start over and Views, each with its state on the right](../assets/screenshots/more-menu-light.png#only-light){ loading="lazy" width="390" height="844" }
    ![More on a phone: Tips and help first, then a line and the rows Start over and Views, each with its state on the right](../assets/screenshots/more-menu-dark.png#only-dark){ loading="lazy" width="390" height="844" }

### A low report

A low report, such as one in a small card or on a phone, starts with its zones folded. The heading
**Fields in the report** stays, and next to it, in the same line, what is placed: "Rows: Team ·
Columns: Priority · Values: Count of Ticket". Where that line would be cut, such as on a phone, it
says how many fields are placed instead, "3 fields". With a mouse, point at it to read the whole line;
on a touch screen, open the zones. At most one tip shows.

A click on the heading opens the zones again.

??? info "When the zones fold and open"
    - When the zones need more room than the report has, they fold after you leave the area, not while
      you work in it. The area is the zones and the Fields list. Adding, moving or removing fields
      never folds them under your hand.
    - While the focus is in the zones or the Fields list, the zones stay open.
    - After a drop the zones stay open until you move away. They fold only once the pointer rests
      outside the area, so crossing the table on the way back to the Fields list does not fold them.
    - A click on the heading or on what is placed folds or opens the zones. The chevron on its left
      turns.
    - The **i** next to the heading says what the section is for.
    - The heading row is one line on every screen. Where what is placed does not fit, it shows as a
      count of fields.
    - **Swap rows and columns** sits at the right end of the heading row. It works while the zones are
      folded too.
    - A drag from the field list or the table opens the zones while it lasts. Zones you folded with
      the heading, or that the application starts folded, fold again after the drop: your choice wins.
    - Your click holds until the page is loaded again, also after **Start over** or **New, empty
      report**.
    - A report with no field placed starts with its zones open, so **+ Add** is there to start with.
      They stay open as you add fields. A saved view or a template loaded into an empty report folds
      them as any loaded view does.
    - On a phone or a small tablet, in a report whose height the application sets, each zone without
      a field is one line while you build the report from an empty one, so you see the first steps.
      Once the report is built, fold the zones with the heading, so the result has the room.

    The report's box can be lower than its toolbar, its zones, its tips and the least height of the
    result need. In that case:

    - A report whose height the application sets, such as a card, stays inside that height, and its
      table scrolls.
    - A report without such a height grows, and the page scrolls. This keeps the table from being
      squeezed into a sliver.

## Menus and text fields

- A setting that needs explaining has an **i** next to it. Pointing at it or moving the focus to it
  shows the explanation. A tap opens it.
    - It is the same **i** everywhere: at totals, Show as, the export formats, the chart's Labels and
      Group labels. So every menu row stays one line.
    - Next to an item of Table settings or Export the **i** is for the pointer. A screen reader reads the
      explanation with the item.
    - **More**, **Help**, **Show explanations** hides them all.

??? info "Text fields and loading"
    - Every text field in a menu has an **×** while it holds text. The **×** empties the field and keeps
      the focus there. Ctrl+Z in the field brings the text back. These text fields are:
        - the field search
        - a value's name
        - "Starting at" of number ranges
        - a saved view's name
        - the text of a filter condition
        - the box of Open view file
    - **Escape** in such a field empties it first. The next Escape closes the menu. In a level of a
      chip's menu, a field applies as you type. There Escape gives back what applies and then goes back
      a level.
    - While the report waits for its data, or opens a shared link, it shows grey shapes where the
      toolbar, the zones and the table will be. A screen reader hears "Loading the report…". A large
      data set of more than 10,000 rows shows them for a moment too, while the report reads it.

## Menus that are long

The menu of a chip, **Table settings**, **Chart settings**, **More** and **Views** are in levels, so
their first level stays short:

- The first level has one row per topic, with what is set muted on its right: "Filter · All",
  "Number format · Automatic".
    - A dot in the accent colour before the setting means it differs from the one the report starts
      with: "Number format · ● Currency". A screen reader hears "Number format, Currency, changed".
    - A topic with only a few choices has them right there: A to Z and Z to A, a value's Highlight,
      the totals of Table settings.
- A row opens the topic's level in the menu's place. The level's title names the field:
  "Month › Group". **‹ Back**, Escape or the left arrow key go back to the row it came from.

??? info "Choices, the search and scrolling"
    - Every choice applies at once. The table behind the menu changes while the menu is open, and Undo
      takes back each change as one step.
        - A number applies a moment after you stop typing, or with Enter.
        - A value's name applies with Enter or when you leave the field.
        - Escape in a field gives back what applies.
    - The search above a chip menu's first level finds any choice of any level, with where it is:
      "Percent · Number format". It also finds the levels by their titles. **/** goes to the search from
      the menu.
        - It knows a few more words. "percent" and "%" find the shares of Show as first. "rename" finds
          Name. "top 5", or "5", applies Top 5. "text condition" or "value condition" opens the Filter
          level on its conditions.
        - It shows the first 8 hits. When more match, a line below them says how many, such as "12 more
          results"; typing more narrows the search.
        - The arrow keys move into the hits, and Enter runs one. "Nothing found" says when there is none.
    - A name, a count or a number you typed applies when you leave the field, press Enter, go back a
      level or click outside the menu. Escape in the field gives back what applied.
    - Entries few people need come last in their level, under a heading: **More statistics**,
      **More calculations**, **More formats** (whole number, compact, bytes, durations).
    - A menu keeps the mouse wheel to itself. At its end it stops, and the table or the page behind it
      does not scroll. Scrolling a long menu by touch stops at its end too. A menu is never higher than
      the window. What does not fit scrolls inside it.

    **Views** is in levels too. Its first level is the list to scan: This view, Shared views, My views,
    Share this view. Save as…, Open view file… and the questions before a delete or a publish open
    levels of their own. See [views](views.md#the-views-menu). In **Chart settings**, below the chart
    types, Value labels, Legend, Title, Axis, Tooltip, Entries and Layout are rows that open levels. See
    [charts](charts.md#display-settings). In **More**, **Help**, **Start over**, **Data** and **Views**
    are rows that open a level. In **Export**, **CSV**, **Chart** and **All rows** are. The drill-down's
    Export menu and **Start over** in the toolbar are flat lists. No menu folds.

    Every menu draws its groups alike. Each group stands under its title in bold, with a line between one
    group and the next:

    | Menu | Groups |
    | --- | --- |
    | Table settings | Totals and Rows |
    | Views | This view, Shared views, My views and Share this view |
    | Chart settings | Chart type and Display |
    | Export | Download and Copy |
    | A value's levels | More statistics and the like |

    Below Help, **More** has lines only, no titles. Inside the chart's Display, a dashed line parts its
    own groups, such as Value labels, Legend and Title.

![A value's menu on a phone: a sheet at the bottom, its first level with Number format · ● Currency and Highlight side by side](../assets/screenshots/phone-value-menu-light.png#only-light){ loading="lazy" width="320" height="693" }
![A value's menu on a phone: a sheet at the bottom, its first level with Number format · ● Currency and Highlight side by side](../assets/screenshots/phone-value-menu-dark.png#only-dark){ loading="lazy" width="320" height="693" }

## Tips

Short tips above the result say what the report shows and what you can do next. One shows at a
time, the most important first. The next waits until you follow or dismiss the one shown. Tips are
never over the table.

| A tip says | With |
| --- | --- |
| a top 5 changes what the totals mean | |
| what 100 % is for a percentage | |
| a text field in Values is counted | |
| a date makes a column per day | a button to group it by month |
| a filter leaves nothing | **Remove filter** |
| you could save the view | **Save view**, which opens Views. After a save the tip waits for more changes. |
| a chart over dates reads better as lines | **Show as lines over time** |
| a pie has too many slices | **Switch to Bars** |

- The **x** of a tip hides that tip, and the report remembers it. Tab reaches the **x**.
- The notes that say the result is cut or empty always stay. They have no x. Such notes are about a
  top 5, the first 50 categories of a chart, or a filter that leaves nothing.

- **More**, **Tips and help** switches all tips or every **i** off, and shows dismissed tips again
  ([Help in More](help.md#help-in-more)).

![Above the table: the notice that the top 3 cover these items only, and a tip with its x](../assets/screenshots/tips-light.png#only-light){ loading="lazy" width="1440" height="900" }
![Above the table: the notice that the top 3 cover these items only, and a tip with its x](../assets/screenshots/tips-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

## In German

The report speaks English and German. Numbers, dates and currency follow the language as well.

![The report in German: Felder, Zeilen, Spalten, Werte, amounts as 1.041.224,25 €](../assets/screenshots/german-light.png#only-light){ loading="lazy" width="1440" height="900" }
![The report in German: Felder, Zeilen, Spalten, Werte, amounts as 1.041.224,25 €](../assets/screenshots/german-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

!!! note "For developers"
    The report's height, `grow`, `fieldList`, `zones`, the width classes and the least heights are in the
    [layout reference](../reference/react-layout.md#layout). The tips, their ids and
    `storageKey` are in [Tips](../reference/react.md#tips). The texts and languages are in
    [Localisation](../reference/localisation.md).
