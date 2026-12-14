---
title: The report's help
description: The help "How do I…?" of pivotkit-react and pivotkit-element - its list, levels and search, the built-in questions and their ids, a host's own questions and their limits, Show me, and the props that set it.
---

# The report's help

The help **How do I…?** ([Help](../use/help.md)) is a button after More and the first entry of More.
Its list is a dialog: a search, a list box of the questions in groups, the keyboard shortcuts last.
It shows the first 12 questions: the host's own, then the built-in ones asked most (where `builtIn`
lists none of those, its first ones). Below it, after a rule, **All questions** opens a level with
every question in its group, where the list does not hold them all; a search hides it. The search
finds every question, by its words and by more words of a built-in question ("pdf", "undo"). Last
on this first level, also during a search, a link opens the documentation (`helpLink`). The levels
of All questions, of a question and of the shortcuts do not show it.

| Prop | Values |
| --- | --- |
| `help` | `true` (default): the button and More's entry; short of room the button shows its "?" alone before any other button moves. `"more"`: More's entry only. `false`: neither; More starts with Help, the tips' switches and the keyboard shortcuts. |
| `docsUrl` | A base URL, followed by the page's path and anchor (`use/filters/#top-n`); a function of the topic's id (`"top-n"`) that returns a URL, `undefined` for that question's default link, or `null` or `false` for none (one that throws gives no link, said once in the console); or `false` for no links. Default: the pivotkit docs. Only an http(s) address, or a relative one that stays on the page's host, becomes a link. An own question's `docs` wins over it. The link reads "Read more in the docs"; in German "Mehr in der Doku (Englisch)" where it points to the pivotkit docs, else "Mehr in der Doku". |
| `helpLink` | The link last on the help's first level, below the list and All questions: an address; `{ url, text }`, with `text` one text for every language or `{ en, de }`, at most 200 characters; `false` for none. Without it, or without `url`, the address follows `docsUrl`: a base URL is that base, `false` none, else the pivotkit docs. Without `text` it reads "Documentation"; in German "Dokumentation (Englisch)" where it points to the pivotkit docs, else "Dokumentation". Only an http(s) address, or a relative one that stays on the page's host, becomes a link. A wrong address or text gives none, said once in the console. |
| `helpTopics` | `{ builtIn, own }`. `builtIn`: `true` (default) every built-in question, `false` none, a list of ids only those. `own`: the host's own questions, listed before the built-in ones. |

The built-in questions' ids, by group: `add-field` (Fields); `filter`, `date-range`, `top-n`, `sort-value`, `group-dates`, `filter-rule`,
`number-ranges` (Filter and sort); `drill-down`, `subtotals`, `grand-totals`, `expand-collapse`,
`swap` (Table); `chart`, `chart-type`, `value-labels`, `legend`, `chart-title`, `reference-line`,
`chart-image` (Chart); `percent`, `summarize`, `number-format`, `highlight`, `rename` (Values);
`export`, `export-csv`, `print`, `share`, `load-data`, `undo`, `start-over` and `full-screen`
(Export and more). The list shows `add-field`, `filter`, `date-range`, `top-n`, `sort-value`,
`group-dates`, `drill-down`, `chart`, `percent`, `export`, `share` and `load-data` first.
`drill-down`, `share`, `load-data` and `full-screen` show only where the report offers them,
`date-range`, `group-dates` and `number-ranges` only where the data has a date or a number field. To
leave one out, list the others. An own question is an object:

- `id`: 1 to 64 letters, digits, `-` or `_`, not a built-in question's id. Its row's test id is
  `help-own-<id>`, so it never meets one of the help's own test ids.
- `question` (at most 200 characters) and `answer` (at most 2,000): one text for every language, or
  `{ en, de }`. Without `de`, a German report shows `en`, marked `lang="en"`. One text counts as
  every language's. Give English text as `{ en }`, and a German report marks it English. A line break in the answer starts a paragraph.
- `group`: a built-in group's id (`fields`, `filter`, `table`, `chart`, `values`, `export`) or a
  heading of its own (at most 60 characters). A heading that is a built-in group's name in English
  or German, in any case ("Fields", "Felder"), is that group. Without it, the question goes under General. The
  host's own headings come first, in the order of their first question, then the built-in groups.
  In a built-in group, the host's own questions come first.
- `docs`: the address of "Read more in the docs", or `false` for none. Without it, a `docsUrl`
  function gives the address for the question's id. A base URL or `false` in `docsUrl` does not
  apply to own questions.
- `show`: `{ target, text? }`, optional. With it, the answer has **Show me**: it scrolls the page's
  element with the id `target` into view, rings it, gives it the focus where it takes one, and says
  `text` on a card alone (one step, no count), else the answer's first paragraph, cut to 200 characters.
  The reader's next press or key ends it. `target` is an id like `id` above, never a
  selector; `text` has at most 200 characters, like `question`. An element whose id holds other
  characters (`.`, `:`) needs another id. Give a long answer a short `text` that names the element:
  the card is what a screen reader says. Where the page has no such element, or hides it, the answer
  says so instead.

**Show me** of an own question looks the id up with `getElementById` in the document or shadow root
the report is in, then in the tree of each shadow host around it, out to the document. So the web
component finds an element of the page around `<pivot-report>`. An element inside another shadow
root, one of the report's own, or one the page does not show (`display: none`, a closed `<details>`) is not found. Of
two elements with the same id, the tree's first counts. The card ends when the element leaves the
page or is hidden.

The help shows these texts as text. A text with `<` before a letter, `/`, `!` or `?` reads as
markup and is refused. At most 50 own questions count. A wrong entry is left out, and the console
says once which one and why, when the help first opens. A wrong `builtIn` lists every built-in
question, a wrong `own` none of its own.

```jsx
<PivotReport
  data={rows}
  helpTopics={{
    builtIn: ["filter", "top-n", "chart", "export"],
    own: [{ id: "access", question: { en: "Who may see this data?", de: "Wer darf diese Daten sehen?" }, answer: "Your team lead grants access.", docs: "https://intranet.example/pivot-access" },
      { id: "request", question: "Where do I ask for access?", answer: "Use the form Request access next to the report.", show: { target: "access-form" } }]
  }}
/>
```

- The reader's switch "Help button in the toolbar" is `-help` in [`dismissedTips`](react.md#prop-dismissedtips).
  The note on More shows the first time the reader takes the button out; `-help-noted` there keeps that
  it did. Without `storageKey`, the report keeps it only while it is on the page.
- **Show me** walks the steps a reader clicks: a chip or a toolbar button, the entry of its menu, the
  entry of its level. Each step marks one control with `data-pk-guided`, a ring of its own
  (`--pk-guide-ring`), and gives it the focus. While it has the keyboard focus, the focus ring shows
  inside the guide's ring (a double outline in forced colours). A card in the top layer says the step: "Step 2 of 3"
  (`role="status"`), what to do, and **Do it for me** (a click on the control) or, at the last step,
  **Done**. The reader's click on the control, or Enter, takes the step. Nothing changes the report
  otherwise. Escape, Done, a click elsewhere or the control going away ends it. The marked control's
  `aria-describedby` names the card's text. The control a menu opens from gets
  `data-pk-guide-origin`, and from the next step to the end a quieter ring over it: dashed, thinner
  and of less contrast (`--pk-guide-origin`), so each step has one strong ring, on the control to
  click. Where
  the menu covers it (a bottom sheet, a short window) that ring goes around the menu's head or level
  title, with the zone after it. The rest of the report is dimmed
  (`--pk-guide-dim`), except in forced colours. An element of the page is not marked: the report
  draws the same ring over it (`help-ring`). Do it for me and Done take a pointer; by the keyboard,
  Enter on the marked control takes the step and Escape ends it.
- What has to open first is a step of its own: the zones, the field list, the other tab, More. A
  question about a type of field that is in the data but not in Rows or Columns names it
  (`help-notice`) and walks the reader through adding it to Rows first. A control greyed out now is not marked: the answer says
  why (`help-none`). Saving a view has a step for naming it, without Do it for me, then goes on to
  Copy link; without a link, `help-note` says so. A question of one step (Swap, Undo) has Done and
  no count.
- The built-in questions are English and German; a report in another language shows them in English.
