---
title: How do I…? Help in the report
description: The report's own help - the questions people ask most, all questions by group, their steps, and Show me, which opens the menu and marks the entry to choose.
---

# How do I…? Help in the report

**How do I…?** at the end of the toolbar answers questions about the report in the report itself:
fields, filtering and sorting, the table, charts, values, export and more.

1. Click **How do I…?**. Where the toolbar is short of room, it shows a **?** alone.
2. Pick a question and read its steps. The list shows the twelve questions people ask most.
   **All questions**, below them, lists every question in its group. The search finds every
   question, also by other words such as "pdf", "undo" or "csv".
3. Click **Show me**. The report opens the menu and rings the one entry to choose. A card beside it
   says the step. Choose the entry, or press **Escape** to close menu and card.

![How do I…?: the search, the questions asked most in their groups, and All questions below them](../assets/screenshots/help-list-light.png#only-light)
![How do I…?: the search, the questions asked most in their groups, and All questions below them](../assets/screenshots/help-list-dark.png#only-dark)

![Show me: a field's menu with Filter marked by a ring, the step on a card beside the menu](../assets/screenshots/help-show-light.png#only-light)
![Show me: a field's menu with Filter marked by a ring, the step on a card beside the menu](../assets/screenshots/help-show-dark.png#only-dark)

??? info "More about the help"
    - Where the report has nothing to show yet, such as no field in Rows, the answer says so.
    - The steps follow the report as it is. On a phone, an answer first says when the zones are
      folded away, or when the button it needs is in **More**. Where the table shows and the
      question is about the chart, **Show me** rings the tab **Chart** and the card says to switch.
    - When no question matches the search, **Clear the search to see all questions** empties it.
    - **Read more in the docs** opens the page about the question. An application may link to its
      own docs instead, or leave the link out. Saving, sharing and your own files show where the
      application offers them.
    - An application may add questions of its own, which come first, and leave some of these out.
      Its own questions have an answer, and **Show me** where they are about a place on the
      application's page: it scrolls there and rings that place.
    - The last row, **Keyboard shortcuts**, lists the keys ([Keyboard](keyboard.md)).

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
    `help`, `docsUrl` and `helpTopics`: [the help](../reference/react-layout.md#help).
