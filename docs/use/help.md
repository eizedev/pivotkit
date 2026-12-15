---
title: How do I…? Help in the report
description: The report's own help - the questions people ask most, all questions by group, their steps, and Show me, which walks you through them in the report.
---

# How do I…? Help in the report

**How do I…?** at the end of the toolbar answers questions about the report in the report itself:
fields, filtering and sorting, the table, charts, values, export and more.

1. Click **How do I…?**. Where the toolbar is short of room, it shows a **?** alone.
2. Pick a question and read its steps. The list shows up to twelve questions people ask most, then
   **Keyboard shortcuts**, which lists the keys ([Keyboard](keyboard.md)).
   **All questions**, below them, lists every question in its group. The search finds every
   question, also by other words such as "pdf", "undo" or "csv".
3. Click **Show me**. The report walks you through the steps. It rings the control to click, and a
   card at it says what to do there: **Step 1 of 3**, **Step 2 of 3**. Click the control yourself, or
   **Do it for me** on the card. **Done**, **Escape** or a click elsewhere ends it.

![How do I…?: the search, the questions asked most in their groups, and All questions below them](../assets/screenshots/help-list-light.png#only-light)
![How do I…?: the search, the questions asked most in their groups, and All questions below them](../assets/screenshots/help-list-dark.png#only-dark)

![Show me, step 2 of 3: a field's menu with Filter ringed, the field's chip ringed as where the menu came from, the card with Do it for me beside the menu, the rest of the report dimmed](../assets/screenshots/help-show-light.png#only-light)
![Show me, step 2 of 3: a field's menu with Filter ringed, the field's chip ringed as where the menu came from, the card with Do it for me beside the menu, the rest of the report dimmed](../assets/screenshots/help-show-dark.png#only-dark)

??? info "More about Show me"
    - Nothing in the report changes until you click, or until you choose **Do it for me**. A step
      that changes the report, such as **Add to Rows**, says so on its card. **Undo** takes it back.
    - The control a menu opens from, such as the field's chip, keeps a quieter, dashed ring from the
      next step to the end, so the control to click is the one with the strong ring. The rest of the
      report is dimmed. Where the menu covers the chip, on a phone or in a short window, the
      menu's head carries the ring and names the zone, such as "Team · Rows". The card stays off
      that ring and the chip, and beside a menu off the toolbar and the zones too. On a phone it
      stands above the menu. Where the window is too short for that, it stands over the end of the
      menu's list.
    - At a number in the table, the card stands above the table, over the tip line and the tabs,
      its arrow pointing down to the number's column, so it covers no number. Where there is no
      room above the table, it stands at the number.
    - What has to open first is a step of its own: on a phone the zones or the field list, the tab
      **Chart** for a question about the chart, or **More** for a button that is in it.
    - Where a question needs a field that is in the data but not in the report, such as a date to
      group by month, the answer names that field. **Show me** first walks you through adding it to
      **Rows**.
      A question about dates or numbers is not listed where the data has none.
    - **How do I save or share a view?** waits while you name the view, and goes on to **Copy link**
      once you saved it. Where the application offers no link, the answer says so.
    - With the keyboard, the marked control has the focus: **Enter** takes the step. **Escape**
      ends it.
    - A control that does nothing now, such as **Reset** at the start view, is not marked. The
      answer says why. Where the report has nothing to show yet, such as no field in Rows, the
      answer says so too.

??? info "More about the help"
    - When no question matches the search, **Clear the search to see all questions** empties it.
      The search finds the start of a word, and "ae", "oe", "ue" and "ss" for "ä", "ö", "ü" and "ß".
    - **Read more in the docs** opens the page about the question. **Documentation**, at the end of
      the first page of the help, opens these docs. An application may link to its own docs instead, or leave the links out. Saving, sharing and your own files show where the
      application offers them.
    - An application may add questions of its own, which come first, and leave some of these out.
      Its own questions have an answer, and **Show me** where they are about a place on the
      application's page: it scrolls there and rings that place, with a card alone.

## Help in More { #help-in-more }

**More** starts with **Tips and help**: **How do I…?** and the switches, which the report remembers
like the [tips](layout.md#tips). Where an application switches the help off, **More**, **Help** holds
the switches and **Keyboard shortcuts**.

- **Help button in the toolbar** takes the button out, or puts it back. Either way **More** closes.
  The first time the button goes, a note on **More** says where it went. The report remembers that
  it said so, like the switches.
- **Show tips** switches all tips off and on. **Show explanations** switches every **i**: of the
  fields, the zones and the settings of the menus.
- **Show dismissed tips again** is greyed out until you dismiss a tip. It keeps the switches.

!!! note "For developers"
    `help`, `docsUrl`, `helpLink` and `helpTopics`: [the help](../reference/help.md).
