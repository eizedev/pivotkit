---
title: Localisation
description: Languages, number and date formats, and how to change single texts of the pivotkit report or add a language of your own.
---

# Localisation

Two settings decide how a report reads:

- **`locale`** is a prop or attribute, default `"en-US"`. It sets numbers, dates, currency, sorting,
  and the language of the labels.
    - A locale starting with `de` picks German. Every other locale picks English.
    - A view's own `formatting.locale` wins for the numbers and dates of that report.
    - The report never uses the browser's language, so a report looks the same for everyone.
    - On the web component, the report uses the element's own `lang` attribute when `locale` is not
      set.
- **`labels`**: single texts merged over the language's labels.

![The report in German](../assets/screenshots/german-light.png#only-light){ loading="lazy" width="1440" height="900" }
![The report in German](../assets/screenshots/german-dark.png#only-dark){ loading="lazy" width="1440" height="900" }

## Built-in languages

| Language | Picked by | Labels |
| --- | --- | --- |
| English | every locale not listed below | `LABELS.en` |
| German | `de`, `de-DE`, `de-AT`, `de-CH`, ... | `LABELS.de` |

pivotkit-react exports `LABELS` and `HELP_TEXTS` from a subpath of its own, so the report's first
load carries neither the menus' texts nor the help's questions.

```js
import { HELP_TEXTS, LABELS } from "pivotkit-react/labels";
```

`LABELS` lists the texts a host can change with `labels`. In pivotkit-react's source, they live
in `src/labels.js`, `src/labels-de.js`, `src/menu-labels.js`,
`src/menu-labels-de.js`, `src/unused-texts.js`, `src/unused-texts-de.js`, `src/import-labels.js` and
`src/server-labels.js`.

The texts of the tabs and the zones' section are `table`, `chart`, `tableSettings`, `chartSettings`,
`zonesTitle`, `zonesHint` and `more`. The folded line says `layoutEmpty` with no field placed, and
`layoutCount` where the line of fields would be cut, a count with plural forms like `rowsCount`.
"+ Add" in each zone is `addField`, named by `addFieldTo`; its menu adds `addAlready`, `addMoves` and `addSecond`. After a pick, the zones' status line says
`steps.added` ("{field} added to {zone}") or `movedFrom` ("{field} moved from {from} to {zone}").
`steps.added` is a key inside `steps`, the texts of "Undone: …": set it as
`labels: { steps: { added: "…" } }`. A field list entry names the zones its field is in:
`inZone` for one zone, and `inZones`, optional, for two or more, falling back to `inZone`. German
uses it for the plural ("in den Bereichen Werte, Zeilen"); a host's own language may give it too.

A sort in use reads in words in two places. A chip's name and tooltip say `stateSorted` ("sorted
{order}"). A sorted table header's tooltip and description say `headerSortedHint` ("Sorted:
{order}. Click: {next}"). Their `{order}` and `{next}` take `stateValueDesc` and `stateValueAsc`
("largest {value} first") for a sort by a value, `stateCustom` and `stateCustomDesc` ("custom
order", "custom order, reversed") for a custom order, `stateCalendar` and `stateCalendarDesc`
("calendar order", "calendar order, reversed") for
[month or day names](../use/filters.md#month-and-day-names) in their calendar order, and
`sortLabelAsc` or `sortLabelDesc` ("A to Z") for the labels' order. The six `state` texts stand
mid-sentence, so English writes them in lower case, and German too except its nouns
("Kalenderreihenfolge"). The field's menu says `sortCalendar` and `sortCalendarDesc` ("Calendar
order", "Calendar order, reversed") for that order.
A host's `labels` without one of these keys keep the text of the language the locale picks, English
or German, as any key left out does.

<a id="csv-texts"></a>The menus' CSV entries have three texts per place: the table (`exportCsv`), the source data
(`exportDataCsv`) and the drill-down (`drillCsv`). The plain key names the only entry when the host
leaves the unchanged CSV out. With both, the entries are `exportCsvForExcel` and `exportCsvUnchanged`,
and likewise for the other two. The second line of an entry is `csvForExcel` or `csvForPrograms`. The
texts behind the **i** are in `settingInfo`, under the plain key and the one with `Unchanged`;
`settingInfo.csvOther` points to the unchanged entry, `{name}`.

The Export menu's rows that open a level are `exportCsv`, `exportChart` and `exportAllRows`. What
the first two hold stands beside them: `exportCsvKinds` and `exportChartKinds`.

The help's button is `helpButton`. Its built-in questions and answers are in English and German
only. A host's own questions ([`helpTopics`](help.md)) can use one text for every language.

A host can check its documentation against the read-only `HELP_TEXTS.en` and `HELP_TEXTS.de`.
They include the help's controls, group headings (`groups`) and every built-in question by
[topic id](help.md). For example, `HELP_TEXTS.en.showMe` is "Show me" and
`HELP_TEXTS.en.questions["add-field"]` is "How do I add a field?"

The menus' texts include `tipsAndHelp`, `helpInToolbar`,
`helpAndShortcuts`, `help`,
`chartShowEach`, `chartShowOnly`, `chartShowDetails`, `chartShowTotals`, `chartFoldEach`,
`chartFoldOnly` and `chartFoldSome`. `LABELS.en` lists them all.

The report ignores the keys `layout`, `showLayout`, `options` and `chartDisplay`. It says once in the
console which key holds that text now.

The report's `lang` attribute follows the labels, so screen readers use the right voice.

Export's HTML report and print page write filters and summary in the labels' language, with the
locale's numbers; a language without such words writes English ([`describeLabels`](report.md#options)).

The web component loads the German texts of the first render as a file of its own:

- Only a German report loads it, before it renders. Until then the report shows its skeleton without
  a word. It never shows English first.
- A report that changes to German keeps its English texts until the German ones are there.
- When the file cannot load, or does not arrive within 4 seconds, the report shows in English and
  says so once in the console. German texts that arrive later still take their place.
- A report that mounts after such a failure shows English at once and tries the file again. It
  takes the German texts when they arrive.

pivotkit-react has these texts at once.

The texts that only the menus show load with the menus, right after the first render:

- The English texts come with the menus.
- The German texts are a file of their own. Only a German report loads it, also when `locale`
  changes to German later.

The file follows the labels' language, not the locale alone. `labels` with `lang: "de"`, such as a
host's whole German object, loads it too. Any other `lang` takes the English menu texts under its
`labels`.

A menu waits for its language's texts and shows "Loading…" until then. It never shows English first.
When the language changes while a menu is open, the menu keeps its texts until the new ones are
there. A host's text for a menu entry wins over the built-in one in every language.

The words that describe a view's [unused parts](../use/behaviour.md#parts-of-a-view-that-were-not-used)
are `labels.unused`. They load only when a view has such parts. English loads first, and a German
report loads German as a second small file. Until they arrive, or when they cannot load, each line
shows pivotkit-core's short English message. German falls back to English.

These parts of the warning are in the first load:

- its title, `unusedParts` (a count)
- the prefix of its technical line, `unusedPath`
- its button for the lines past the first few, `unusedMore` (a count) and `unusedFewer`

`labels.unused.codes` has one text per issue code (`VIEW_ISSUE_CODES` of pivotkit-core). The texts
use the placeholders `{field}`, `{value}`, `{agg}`, `{type}`, `{max}`, `{zone}`, `{setting}` and
`{dropped}`. `{dropped}` is what the report does instead, taken from `labels.unused.dropped` by the
part of the view. Further keys:

- `other` is the text for a code the report does not know.
- `item` puts the subject and the text together (`"{subject}: {text}"`).
- `quote` quotes a key of the view (`"“{key}”"`).
- `position` tells two lines of one name apart (`"{subject} (no. {n} in {part})"`).

The texts of [loading data](../use/load-data.md) are `labels.dataImport`. They cover:

- the Data menu, the drop overlay and the preview
- pasting data: **Paste data…** with its field, hint and button, the name of pasted data
  (`pastedName`), and in `paste` the texts of the preview and the Data menu that read otherwise
  for pasted data than for a file
- the paste key in `{keys}` of `dropHint` and `pasteHint`, which the Data menu also shows next to
  **Paste data…**: `ctrlKey` and V, on a Mac ⌘V.
- the bar after a load: `loaded` or, for a sheet of a workbook, `loadedSheet` (with `{sheet}`), and
  the button `loadedShowFields`
- the readers' notes per note code, in `labels.dataImport.notes`
- the separators of a delimited file, in `separatorNames` by character, and `other` for one without a
  name, with the character in `{separator}`. The note `SEPARATOR` gets the name as `{name}`.
- a file over a limit, in `overLimit`, with the limit's words in `limitWhat`
- `workbookCells`, for when a workbook's texts and formats reach `importCells`
- the decimal mark choice of a column whose numbers fit both marks, such as `1,234`:
    - `markQuestion` is the question above the choice, with the note's value as written in `{example}`.
    - `markOf` names the column, in `{column}`. A screen reader reads it right after the question.
    - `markOption.thousands` and `markOption.decimal` are the two options: the separator read as a
      thousands separator or as the decimal mark. Both get the characters of the value as written:
      `{whole}` and `{fraction}` on each side of the separator, and `{value}`, both joined without it.
    - The decimal text must not show the separator. "“1,234” means 1,234" answers nothing. Spell the
      mark out instead, as in `"{whole} point {fraction}"`.
    - Without one of these texts, the preview shows no choice.

They load with the import UI, English and German in one file. A host's own language takes English
there unless its `labels` give `dataImport`.

These texts are part of the first load:

- the Data button's text, `data`
- its dot's words for a screen reader, `dataLoaded`
- the empty report's lines and button: `emptyLoad`, `emptyNoData`, `emptyDrop`, `emptyPaste`, `loadData`
- the Ctrl key in the shortcuts the report writes, `ctrlKey` ("Ctrl+", German "Strg+"), such as
  on **Undo** and in `emptyPaste`. On a Mac they show ⌘.
- the note after a link that opens a new tab, `newTab` ("(opens in a new tab)"): the help's links
  and a field's **Learn more** end in it for screen readers.

The texts of a report with a [server](live-rows.md) are `labels.server`: one heading and text per
state, the buttons, and the lines for IT support
([what the operator does with them](operations.md#support-codes)). `{limit}`, `{seconds}`, `{time}`,
`{code}`, `{id}` and `{host}` are filled in, and in the busy texts `{action}`, the name of the button
(`unreachable.action`). `unreachable.retrying` takes that button's place while the report reads
again; a host that gives `server` in its own language gives this one too, or it shows in English. A busy server has six texts besides its heading: `busy.text`, and
`busy.textAfter` with the server's wait; `busy.textAuto` on screen and `busy.saidAuto` for a screen
reader while the report counts down; `busy.stopped` and `busy.stoppedAfter`, which ask for
**Try again** after the report tried on its own. A host's own `busy.text` and `busy.textAfter`
stand in for the last two until it gives them: they should promise no automatic try, or the host
gives `busy.stopped` and `busy.stoppedAfter` too. The texts load with the network code, English and
German in one file. A host's own language takes English there unless its `labels` give `server`.

`labels.dataImport.formatNames` names the formats of the built-in readers and pivotkit-xlsx by the
reader's `name`. The report shows another plugin's own `label` as it is.

## Changing single texts

The report merges `labels` deeply over the language's labels. It ignores an entry of the wrong type.
`labels.core` holds the texts pivotkit-core writes into the table and the chart: "Grand Total",
"(blank)", "Sum of ...".

```jsx
<PivotReport
    data={rows}
    locale="de-DE"
    labels={{ zones: { values: "Kennzahlen" }, core: { grandTotal: "Summe" } }}
/>
```

```js
// the web component: labels is a property
report.labels = { zones: { values: "Kennzahlen" }, core: { grandTotal: "Summe" } };
```

The report fills in the `{name}` placeholders in a text. A count is an object with one text per
plural category of the language. The report picks the text with `Intl.PluralRules` for the labels'
`lang`. Counts are, for example:

- `rowsCount`, `rowsFiltered`, `drillCount`, `chartCategories` and `chartSeries`
- `searchMore`: the hits of a menu's search beyond the 8 it shows
- a busy server's seconds in `server.busy.textAfter`, `saidAuto` and `stoppedAfter`, which fill
  `{seconds}` instead of `{count}`

```js
{ rowsCount: { one: "{count} row", other: "{count} rows" } }
```

A single text instead of the object applies to every count. In an object, a form the host leaves
out keeps the language's text when the language has it: `{ other: "…" }` alone leaves its `one` in
place.

`rowsFiltered` is the row count when a filter leaves rows out ("2,190 of 4,386 rows"). `{count}` is
the data's rows and picks the form. `{shown}` is the rows the filters keep.

A language with more forms adds them (`few`, `many`). A form neither the host nor the language
gives falls back to `other`.

`quote` is how the language quotes, in a sentence, a text the user typed or a field's name. Examples
are "Filter: contains “an”" and "Fields this data does not have: “Country”". It uses the placeholder
`{text}`:

- `"“{text}”"` in English
- `"„{text}“"` in German
- `"« {text} »"` for French

More groups of texts:

- `labels.tips` holds the tips, one text per tip id. `labels.tips.showAs` has one text per
  percentage calculation.
- A text under an earlier key still applies unless `labels.tips` has the tip's own entry. The earlier
  keys are `topNote`, `bottomNote`, `noValuesHint`, `cellHint`, `emptyHint`, `chartManySeries`,
  `chartDatesOnColumns` and `chartCapped`.
- `labels.tipActions` holds the tips' buttons.
- `labels.shortcuts` and `labels.keys` hold the keyboard shortcuts of the help.

Field names are not labels. A field's display name in any language comes from `fieldDefaults`
(`label`), see [Field descriptions and names](../concepts/fields.md). A host that shows German names
passes German labels there. Views keep the field names, so a saved view works in every language.

## Another language

There is no registry of languages. Another language is a whole labels object with its own `lang`.
Pass it as `labels`, next to the `locale` for its numbers and dates.

```jsx
import { LABELS } from "pivotkit-react/labels";

const fr = { ...LABELS.en, lang: "fr", zones: { ...LABELS.en.zones, rows: "Lignes", cols: "Colonnes" } /* ... */ };

<PivotReport data={rows} locale="fr-FR" labels={fr} />
```

Start from a copy of `LABELS.en`, so every key exists, and translate what you need. Keys you do not
translate stay English.
