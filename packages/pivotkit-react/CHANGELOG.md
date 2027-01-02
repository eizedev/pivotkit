# Changelog

All notable changes to `pivotkit-react` are documented in this file. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this package adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.23.0] - 2027-01-02

### Added

- `--pk-toolbar-button-h`, the height of the toolbar's buttons
  ([#1916](https://github.com/eizedev/pivotkit/issues/1916)).

### Changed

- Depends on `pivotkit-core` `^0.20.0` (was `^0.19.0`) and `pivotkit-report` `^0.16.0` (was `^0.15.0`).
- Corners, distances and the toolbar's buttons follow the shared standard, so a report fits what stands
  beside it. Buttons, chips and fields have corners of 8 px (was 7), small parts of 4 px, and the
  toolbar's buttons are 36 px high (was 33). `--pk-space-5`, `-7` and `-10` are 8, 12 and 16 px (were 10,
  14 and 20). The room this saves goes to the table: `--pk-result-least` is 252 px (was 240).
  [Keep the former sizes](https://pivotkit.eize.dev/getting-started/upgrading/#from-0-22)
  ([#1916](https://github.com/eizedev/pivotkit/issues/1916)).
- `--pk-radius-xs`, `-mark` and `-icon` are half of `--pk-radius-sm`.
- The shadows are neutral instead of bluish. A chart's axis and grid lines and the table's lines have the
  standard's greys. The green of the values in the dark theme is a little lighter.
  [Keep the former values](https://pivotkit.eize.dev/getting-started/upgrading/#from-0-22)
  ([#1911](https://github.com/eizedev/pivotkit/issues/1911)).

## [0.22.0] - 2026-12-31

### Added

- Colour scale: **Neutral middle** sets the value that gets the middle colour: automatic, 0 or an own
  value, which is typed in percent for a percentage. The same distance is equally strong on both sides ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).
  An own value goes back to automatic when the aggregation or **Show as** changes, since its unit does.
- New texts in `labels`: `scaleMiddle` and the others that start with it ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).

### Changed

- Depends on `pivotkit-core` `^0.19.0` (was `^0.18.1`) and `pivotkit-report` `^0.15.0` (was
  `^0.14.0`).
- New default colours for the chart's series, the heatmap, data bars, errors and warnings, in light and
  dark. They follow [one colour standard](https://pivotkit.eize.dev/reference/theming/#colour-jobs). A host's own tokens win as before.
  [Upgrading](https://github.com/eizedev/pivotkit/blob/a8adfeabea143dc9598a6869fbd7a1e3cd21b5c6/docs/getting-started/upgrading.md?plain=1#L124) has the former values ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).
- Treemap: a tile keeps its colour, and its text is light or dark, whichever reads on it. Before, the
  text was white and a light tile was drawn darker. A host that sets `--pk-chart-tile-text` or
  `--pk-chart-tile-contrast` keeps the former look; neither has a default any more ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).
- New default colours for the interface: surfaces, greys, accent, focus ring and zones, in light and dark.
  The dark theme is a neutral grey instead of a bluish one. A host's own tokens win as before ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).
- Data bars without a colour of their own take the colour of an amount, `--pk-heat-high`, instead of
  `--pk-chart-1`, also in Excel. A host that set `--pk-chart-1` for them sets `--pk-heat-high` too ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).
- A chart has twelve series colours: `--pk-chart-9` to `--pk-chart-12` are new. A host with only eight of
  its own sees these from the ninth series on ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).
- The built-in colour scales have new colours, in light and dark tones of their own. A view that stores
  the former ones is drawn in the new ones. Other colours stay as they are on the page ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).
- Excel: a colour scale, also one of your own, has the light tones of the report on white, so black
  numbers read on them. Before, it had the full colours ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).

### Fixed

- The hint in an empty search field and the focus ring on a message have enough contrast, also in the dark theme.
- Treemap: a line break in a name is a space on its tile. It took the value's place
  before ([#1910](https://github.com/eizedev/pivotkit/pull/1910), thanks @9jaDevo).
- Excel: the middle colour of a scale of three stands halfway between the smallest and the largest value,
  as in the report. It stood at the median before ([#1907](https://github.com/eizedev/pivotkit/issues/1907)).

## [0.21.1] - 2026-12-30

### Changed

- Depends on `pivotkit-core` `^0.18.1` (was `^0.18.0`).
- A click on a pie or donut slice uses the row supplied by pivotkit-core
  ([#1850](https://github.com/eizedev/pivotkit/issues/1850)).

### Fixed

- Unticking or ticking a value in a list that is cut at the item limit keeps what the filter says of
  the values beyond it. Before, a left-out value could come back and change the totals. The menu says
  when such values are left out, and when a selection is full
  ([#1840](https://github.com/eizedev/pivotkit/issues/1840)).
- The field's chip and the first level of its menu name a saved rule on blank items, such as “is not
  (blank)” ([#1901](https://github.com/eizedev/pivotkit/issues/1901)).
- When a field has more values than the filter can list, both menus say so. They hide **Only**,
  disable **Select none** and say that search covers only listed values. The chip keeps its filter icon
  and says **Filtered** without a count
  ([#1836](https://github.com/eizedev/pivotkit/issues/1836),
  [#1841](https://github.com/eizedev/pivotkit/pull/1841), thanks @KirDE).
- The Filter level lists a saved rule on blank items and can remove it. Before, only **Reset filter**
  took it away ([#1850](https://github.com/eizedev/pivotkit/issues/1850), [#1871](https://github.com/eizedev/pivotkit/pull/1871), thanks @KirDE).
- After clearing a name rule with **×**, a new one takes its place. The field's filter popover
  opens on it, not on the next rule ([#1850](https://github.com/eizedev/pivotkit/issues/1850), [#1867](https://github.com/eizedev/pivotkit/pull/1867), thanks @KirDE).
- On a touch screen, the zones stay in one column until both halves have room for the start of a field
  name beside its badges ([#1866](https://github.com/eizedev/pivotkit/issues/1866),
  [#1877](https://github.com/eizedev/pivotkit/pull/1877), thanks @KirDE).
- On a touch screen, chips in Values move below the heading before their name is cut, at more widths
  ([#1894](https://github.com/eizedev/pivotkit/issues/1894), [#1895](https://github.com/eizedev/pivotkit/pull/1895), thanks @KirDE).
- On a touch screen, chips in Rows and Columns move below the heading before a field name is cut. Chips
  in Filters get more room. The zones can get taller, so a low report folds them sooner
  ([#1860](https://github.com/eizedev/pivotkit/issues/1860),
  [#1868](https://github.com/eizedev/pivotkit/pull/1868), thanks @KirDE).
- The toolbar checks which buttons fit when the host changes a label without resizing the report
  ([#1843](https://github.com/eizedev/pivotkit/issues/1843),
  [#1844](https://github.com/eizedev/pivotkit/pull/1844), thanks @KirDE).
- At a fixed height, **Show table** or **Show chart** folds the open zones when the result has too little
  room, also on a tablet and in a wide report. A tip waits until there is room for it
  ([#1853](https://github.com/eizedev/pivotkit/issues/1853),
  [#1861](https://github.com/eizedev/pivotkit/pull/1861), thanks @KirDE).

### Security

- This release fixes a vulnerability. Update every pivotkit package you use. Details:
  [security advisory](https://github.com/eizedev/pivotkit/security/advisories/GHSA-hw4h-5vvh-pppc).

## [0.21.0] - 2026-12-29

### Added

- New help question “How do I find a field?” (`find-field`). **Show me** points to the search of the
  field list. The answer about charts says when the chart appears
  ([#1174](https://github.com/eizedev/pivotkit/issues/1174),
  [#1741](https://github.com/eizedev/pivotkit/pull/1741), thanks @KirDE).
- New help questions “How do I move a field to another zone?” (`move-field`) and “How do I remove a
  field?” (`remove-field`). **Show me** points to the command in the field's menu without running it
  ([#1174](https://github.com/eizedev/pivotkit/issues/1174),
  [#1765](https://github.com/eizedev/pivotkit/pull/1765), thanks @KirDE).

### Changed

- Depends on `pivotkit-core` `^0.18.0` (was `^0.17.0`) and `pivotkit-report` `^0.14.0` (was
  `^0.13.0`).
- When a number can use either decimal mark, the import note says where to change it if the
  choice is under the column name. New text: `dataImport.markInHeader`
  ([#1693](https://github.com/eizedev/pivotkit/issues/1693),
  [#1701](https://github.com/eizedev/pivotkit/pull/1701), thanks @KirDE).
- Type the first few letters of an entry to reach it in **Start over** and chart point menus, as in
  field menus. Matching follows the report's language. In field menus too, repeating the first
  letter now cycles through the matches ([#843](https://github.com/eizedev/pivotkit/issues/843),
  [#1742](https://github.com/eizedev/pivotkit/pull/1742), thanks @KirDE).
- German menus, notes and help give instructions in one form, the infinitive: “„CSV“ wählen” instead of
  “Wähle „CSV“” ([#849](https://github.com/eizedev/pivotkit/issues/849),
  [#1610](https://github.com/eizedev/pivotkit/pull/1610), thanks @KirDE).

### Fixed

- Parameter titles in the note about a copied link leave out the direction characters U+206A to U+206F
  ([#1692](https://github.com/eizedev/pivotkit/issues/1692),
  [#1711](https://github.com/eizedev/pivotkit/pull/1711), thanks @KirDE).
- The **Top 10** guide now reaches the count. Choose **Do it for me** to apply it or **Done**
  to end the guide without changing it
  ([#1174](https://github.com/eizedev/pivotkit/issues/1174),
  [#1744](https://github.com/eizedev/pivotkit/pull/1744), thanks @KirDE).
- Running `npm pack` again after a source change leaves out the old JavaScript chunks from the
  previous build ([#1821](https://github.com/eizedev/pivotkit/issues/1821),
  [#1823](https://github.com/eizedev/pivotkit/pull/1823), thanks @KirDE).
- When a help answer asks you to add a field first, **How do I add a field?** guides you
  to **Add to Values** if a value is missing, otherwise to **Add to Rows**
  ([#1174](https://github.com/eizedev/pivotkit/issues/1174),
  [#1756](https://github.com/eizedev/pivotkit/pull/1756), thanks @KirDE).
- A cycle or BigInt in `limits` or `importLimits` no longer blanks the report. The report ignores
  the override it cannot read. A console warning names the prop once, also for `labels` and
  `fieldDefaults` ([#848](https://github.com/eizedev/pivotkit/issues/848),
  [#1734](https://github.com/eizedev/pivotkit/pull/1734), thanks @KirDE).
- On a phone, the menus of Views, Export, More and the Table and Chart settings show their name at
  the top. **Show me** marks the name when the menu covers its button. In a submenu the mark follows
  the title
  ([#1161](https://github.com/eizedev/pivotkit/issues/1161),
  [#1750](https://github.com/eizedev/pivotkit/pull/1750), thanks @KirDE).
- In a medium report the field list leaves enough room for “Responsibilities” beside its zone
  mark at 16 px in Arial ([#1724](https://github.com/eizedev/pivotkit/issues/1724),
  [#1733](https://github.com/eizedev/pivotkit/pull/1733), thanks @KirDE).
- On a phone, when open zones leave too little room for the table or the chart, they scroll and
  **Show table** or **Show chart** folds them. A tip waits until there is room. The Table and Chart
  tabs stay in reach. This holds for a report built from an empty one and for one opened with a view.
  New texts: `showTable`, `showChart`
  ([#1682](https://github.com/eizedev/pivotkit/issues/1682),
  [#1709](https://github.com/eizedev/pivotkit/issues/1709),
  [#1714](https://github.com/eizedev/pivotkit/pull/1714), thanks @KirDE,
  [#1851](https://github.com/eizedev/pivotkit/issues/1851)).
- The help's links about value labels, the legend, the title and reference lines of a chart open the
  page Chart settings directly ([#1849](https://github.com/eizedev/pivotkit/issues/1849)).
- A description shown on hover or focus in the field list, a zone or a chip stays above the
  page's fixed bars in browsers with the Popover API
  ([#223](https://github.com/eizedev/pivotkit/issues/223),
  [#1775](https://github.com/eizedev/pivotkit/pull/1775), thanks @KirDE).
- Treemap tiles measure text in the chart's font. Narrow tiles keep a
  shorter name or the full value where it fits
  ([#955](https://github.com/eizedev/pivotkit/issues/955),
  [#1739](https://github.com/eizedev/pivotkit/pull/1739), thanks @KirDE).
- When the report gets narrower or wider, the Table and Chart tabs check the room for their
  icons again as the padding changes ([#1687](https://github.com/eizedev/pivotkit/issues/1687),
  [#1700](https://github.com/eizedev/pivotkit/pull/1700), thanks @KirDE).
- Leaving the page while drag and drop loads no longer warns that the file failed to load.
  A failed load on the current page still gives a warning
  ([#1760](https://github.com/eizedev/pivotkit/issues/1760),
  [#1787](https://github.com/eizedev/pivotkit/pull/1787), thanks @KirDE).
- Dropping a chip on the field list now focuses the neighbouring chip's menu button or the empty
  zone, just like removing it with **×**. Focus follows a chip moved to another zone even when the
  application returns the view later ([#1402](https://github.com/eizedev/pivotkit/issues/1402),
  [#1715](https://github.com/eizedev/pivotkit/pull/1715), thanks @KirDE).
- After a field is removed, focus moves to the next chip, the previous one or the empty zone even
  when the application returns the view later. Focus you moved elsewhere in the meantime stays there
  ([#1552](https://github.com/eizedev/pivotkit/issues/1552),
  [#1597](https://github.com/eizedev/pivotkit/pull/1597), thanks @KirDE).
- Download names leave out the direction characters U+206A to U+206F
  ([#1600](https://github.com/eizedev/pivotkit/pull/1600), thanks @KirDE).
- In Filter, the count outside a quick date range no longer includes dates left out only by a saved
  blank rule ([#1716](https://github.com/eizedev/pivotkit/issues/1716),
  [#1722](https://github.com/eizedev/pivotkit/pull/1722), thanks @KirDE).
- **Add to Filters** keeps an untouched selection and any name rules beyond the one in the dialog
  ([#1838](https://github.com/eizedev/pivotkit/issues/1838),
  [#1839](https://github.com/eizedev/pivotkit/issues/1839),
  [#1842](https://github.com/eizedev/pivotkit/pull/1842), thanks @KirDE).
- On a pie or donut, a slice filters the category you clicked even when the chart skips empty or
  non-positive totals or groups small slices. **Other** keeps its tooltip and has no filter menu
  ([#1773](https://github.com/eizedev/pivotkit/issues/1773),
  [#1784](https://github.com/eizedev/pivotkit/pull/1784), thanks @KirDE).
- The chart menu leaves out **Only** and **Without** for a field with more items than the host allows.
  A click with no menu entries no longer stops tooltips from showing
  ([#1834](https://github.com/eizedev/pivotkit/issues/1834),
  [#1835](https://github.com/eizedev/pivotkit/issues/1835),
  [#1837](https://github.com/eizedev/pivotkit/pull/1837), thanks @KirDE).
- Labels of high and low points take the widths and gaps of the bars on screen into account,
  including those set in `chartOptions` ([#954](https://github.com/eizedev/pivotkit/issues/954),
  [#1735](https://github.com/eizedev/pivotkit/pull/1735), thanks @KirDE).
- A chart measures the labels of its reference lines and high and low points in the chart font.
  More labels fit in a narrow chart ([#955](https://github.com/eizedev/pivotkit/issues/955),
  [#1748](https://github.com/eizedev/pivotkit/pull/1748), thanks @KirDE).
- On narrow touch screens the Table and Chart tabs use less padding so that their buttons fit
  beside them in a padded host, including a 360 px phone in English or German
  ([#1084](https://github.com/eizedev/pivotkit/issues/1084),
  [#1662](https://github.com/eizedev/pivotkit/pull/1662), thanks @KirDE).
- A status note stays on screen while a button in it has the keyboard focus, also when the pointer
  passes over it, or while the pointer moves over it. After **Undo** or **×** the next note goes by
  itself: a pointer that only rests where it appears does not hold it
  ([#1340](https://github.com/eizedev/pivotkit/pull/1340), thanks @KirDE).
- A date filter's quick choices explain when the date they count from is before 1 AD and the
  field cannot show it. The field no longer reports an input error. New text: `anchorDayHidden`
  ([#358](https://github.com/eizedev/pivotkit/issues/358),
  [#1592](https://github.com/eizedev/pivotkit/pull/1592), thanks @KirDE).
- When a chip menu finishes loading after it opens, the first option gets the focus. The field
  description no longer opens over the choices ([#1776](https://github.com/eizedev/pivotkit/issues/1776),
  [#1781](https://github.com/eizedev/pivotkit/pull/1781), thanks @KirDE).

## [0.20.0] - 2026-12-28

### Added

- The import preview says when all formulas of a sheet from XlsxWriter are saved as 0, and what to
  do. New text: `notes.FORMULAS_ALL_ZERO` in `labels.dataImport`
  ([#1562](https://github.com/eizedev/pivotkit/issues/1562)).
- `pivotkit-react/labels` exports read-only `HELP_TEXTS.en` and `HELP_TEXTS.de`. A host can check
  its documentation against the help's controls, group headings and built-in questions by topic id
  ([#1247](https://github.com/eizedev/pivotkit/issues/1247),
  [#1596](https://github.com/eizedev/pivotkit/pull/1596), thanks @KirDE).

### Changed

- Depends on `pivotkit-core` `^0.17.0` (was `^0.16.1`) and `pivotkit-report` `^0.13.0` (was `^0.12.1`).
- The Export menu is shorter: **CSV**, **Chart** and, under Source data, **All rows** open a level with
  their entries, by the same keys as the other menus in levels: Tab closes it, and an **i** is for the
  pointer and read out by a screen reader. Print stands under Download. The chart
  as PNG and as SVG each have an **i** that explains them. The test ids of the entries stay; the rows
  that open a level are `topic-csv`, `topic-chart` and `topic-data`. New texts: `exportChart`,
  `exportAllRows`, `exportCsvKinds` and `exportChartKinds`, and in `settingInfo` `exportPng` and
  `exportSvg`. `exportCsv`, `exportCsvForExcel`, `exportCsvUnchanged`, `exportPng` and `exportSvg` have
  new wording, and `settingInfo.csvOther` names the entry it points to with `{name}`. `exportPrintGroup` is no longer shown
  ([#1567](https://github.com/eizedev/pivotkit/issues/1567)).
- After an Excel export, also of the rows behind a value, the note says how many cells were cut to Excel's
  32,767 characters, and that a CSV file has the whole text. New text: `cellsCut`
  ([#1563](https://github.com/eizedev/pivotkit/issues/1563)).
- Export → HTML report and Print use the host's `--pk-space-*` lengths for margins, padding and
  gaps ([#1447](https://github.com/eizedev/pivotkit/issues/1447),
  [#1595](https://github.com/eizedev/pivotkit/pull/1595), thanks @KirDE).
- The help search shows questions with the whole words searched first, then a matching phrase in
  the keywords. “share” finds sharing a view first, “data bars” finds colouring cells first
  ([#1654](https://github.com/eizedev/pivotkit/pull/1654), thanks @KirDE).
- Scrolling a long table does less work. In a field's filter menu, the rules on totals of one
  measure share these totals: ten such rules take 12 pivots instead of 21
  ([#845](https://github.com/eizedev/pivotkit/issues/845),
  [#1618](https://github.com/eizedev/pivotkit/pull/1618), thanks @KirDE).

### Fixed

- An empty report with a `height` shows its first steps on a phone and a small tablet. Below 1024 px
  of the report's width, with the zones in one column, each zone without a field takes one line, and
  the picture and the tip above the steps stay away. Wider reports and reports without a `height`
  look as before ([#1547](https://github.com/eizedev/pivotkit/issues/1547)).
- The texts of an empty report wrap on a phone instead of running past its right edge.
- An export file name keeps the last whole character that fits within the 120-unit limit
  ([#1625](https://github.com/eizedev/pivotkit/issues/1625),
  [#1630](https://github.com/eizedev/pivotkit/pull/1630), thanks @KirDE).
- With `allowImport`, the preview's note on a number column past the first 60 offers the choice of
  its decimal mark when the numbers fit both. The notes on the decimal mark and
  on further columns are shorter
  ([#952](https://github.com/eizedev/pivotkit/issues/952),
  [#1605](https://github.com/eizedev/pivotkit/pull/1605), thanks @KirDE).
- A host's help heading such as `FIELDS` joins the built-in Fields group even in a browser
  with Turkish case rules ([#1660](https://github.com/eizedev/pivotkit/issues/1660),
  [#1664](https://github.com/eizedev/pivotkit/pull/1664), thanks @KirDE).
- A change to `--pk-result-least` updates the report's minimum height even in a tall box.
  The report skips the layout measurement when a host renders it again with no layout change
  ([#1636](https://github.com/eizedev/pivotkit/issues/1636), [#845](https://github.com/eizedev/pivotkit/issues/845),
  [#1641](https://github.com/eizedev/pivotkit/pull/1641), thanks @KirDE).
- On a Mac, iPhone or iPad, a server-rendered report now shows Command for Undo, Redo and
  Paste after hydration. The shortcuts for screen readers update too
  ([#1653](https://github.com/eizedev/pivotkit/pull/1653), thanks @KirDE).
- A cycle or `BigInt` in `labels`, field details or a custom sort order no longer stops the report
  from rendering. It uses its defaults instead
  ([#848](https://github.com/eizedev/pivotkit/issues/848),
  [#1651](https://github.com/eizedev/pivotkit/pull/1651), thanks @KirDE).
- On a phone, a value's name below its icon has more room. In the Countries example, “Population”
  no longer breaks inside the word at 360 px on Windows
  ([#1601](https://github.com/eizedev/pivotkit/issues/1601),
  [#1606](https://github.com/eizedev/pivotkit/pull/1606), thanks @KirDE).
- Show me in the help goes on to the next step when a click opens the menu it waits for, also in
  a host that renders with React 18's `ReactDOM.render`
  ([#1192](https://github.com/eizedev/pivotkit/issues/1192),
  [#1603](https://github.com/eizedev/pivotkit/pull/1603), thanks @KirDE).

### Security

- This release fixes a vulnerability. Update every pivotkit package you use. Details:
  [security advisory](https://github.com/eizedev/pivotkit/security/advisories/GHSA-w7qv-76v5-wjqp).

## [0.19.1] - 2026-12-27

### Changed

- Depends on `pivotkit-core` `^0.16.1` (was `^0.16.0`) and `pivotkit-report` `^0.12.1` (was
  `^0.12.0`).

### Security

- This release fixes a vulnerability. Update every pivotkit package you use. Details:
  [security advisory](https://github.com/eizedev/pivotkit/security/advisories/GHSA-r64w-5r7h-rfjv).

## [0.19.0] - 2026-12-23

### Added

- The Export menu, Source data and the drill-down offer each CSV twice: "CSV for Excel", with a `'` before
  text a spreadsheet would run as a formula, and "CSV, unchanged" for other programs, whose file name
  ends in `-unchanged` ([which one is for what](https://pivotkit.eize.dev/use/export/#csv-for-excel-or-unchanged)). `unchangedCsv={false}` leaves the
  unchanged ones out. `onExport` gets `formulaGuard` with a CSV file. New texts: `exportCsvForExcel`,
  `exportCsvUnchanged`, `exportDataCsvForExcel`, `exportDataCsvUnchanged`, `drillCsvForExcel`,
  `drillCsvUnchanged`, `csvForExcel` and `csvForPrograms`, and in `settingInfo` `csvOther`,
  `exportCsvUnchanged`, `exportDataCsvUnchanged` and `drillCsvUnchanged`
  ([localisation](https://pivotkit.eize.dev/reference/localisation/#csv-texts)).
- **Calendar order, reversed** in the menu of a field of month or day names: December or Sunday first.
  The view stores no months, so months that newer data adds fall into place. New texts:
  `sortCalendarDesc` and `stateCalendarDesc`. A saved `custom` sort without `items` takes the
  host's order (`fieldDefaults.order`) in its own direction
  ([#1410](https://github.com/eizedev/pivotkit/issues/1410)).
- The preview of a workbook says how many formulas have no saved result and are empty, and what to do.
  New text: `notes.FORMULAS_WITHOUT_VALUE` in `labels.dataImport`. A saved view's sheet with such
  formulas no longer loads by itself: its preview stays open with the note, and **Load data** opens the
  view ([upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141)).
- The import has texts for a file over `limits.repeatedText` (`limitWhat.repeatedText`) and for cells that
  lack content for some versions of Excel only (`notes.CELLS_LEFT_OUT`), both in `labels.dataImport`.

### Changed

- Depends on `pivotkit-core` `^0.16.0` (was `^0.15.1`) and `pivotkit-report` `^0.12.0` (was `^0.11.2`).
- **Breaking:** Export → Source data → All rows as CSV for Excel has the separator and the decimal mark of the
  report's language, as the table's CSV has: `;` and `1234,5` in German. A German Excel opens it with a
  double click. A blank stands before a time in every language, `2026-07-03 08:15:00`, not a `T`. A program that reads the file, also from `onExport`, takes the unchanged CSV, which has `,`,
  `.` and the `T` in every language ([upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141)).
- **Breaking:** the text `notes.ERROR_CELLS` in `labels.dataImport` is one text, no longer one per plural
  form, and also names impossible dates. A host's own needs the same, or the built-in one shows
  ([upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141)).
- The note on a file over a limit tells the reader to ask the people who run the application to raise it.
  It spoke of "a host".
- **Breaking:** the note `SEPARATOR` in the `notes` of `onDataLoad` has only `separator` in its `params`.
  The English word, `name`, is gone
  ([upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141),
  [#940](https://github.com/eizedev/pivotkit/issues/940)).
- After loading a file or pasted data, a bar at the top of the report says what was loaded: the file,
  the sheet of a workbook, the rows and the columns. It offers **Show fields** and **Undo**, and stays
  until the report changes or the bar is closed. It replaces the status note, which was gone after six
  seconds. New texts in `labels.dataImport`: `loadedSheet` (in place of `loaded` for a workbook)
  and `loadedShowFields`. A test that looks for the note's text (`.pk-toast`) finds it in
  `[data-testid="load-bar"]`
  ([#1467](https://github.com/eizedev/pivotkit/issues/1467)).
- The bar after a load and the message that reading a server's rows failed do not fold the zones of a
  report that has just enough room for them
  ([#1467](https://github.com/eizedev/pivotkit/issues/1467)).
- Export → HTML report: the chart is dark on a dark screen, like the table next to it, with the dark
  colour of a `colorMap` pair. The file holds the chart twice and is larger by about its size. Paper
  and a print stay light
  ([#988](https://github.com/eizedev/pivotkit/issues/988),
  [#989](https://github.com/eizedev/pivotkit/pull/989), thanks @harshita-jangra).
- **Breaking:** a number item in a heading, a filter list, the chart and an export has the locale's
  decimal mark: `1234,5` for `de-DE`, not `1234.5`. `; ` stands between such numbers in a list, also in
  a filter's chip, the tooltip of a heatmap and the menu at a point of the chart: `1; 1,5`. A rule on a
  number's name takes `1,5` there, and the view stores `1.5`, so it keeps the same rows in every language
  ([pivotkit-core's changelog](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-core/CHANGELOG.md),
  [upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141), [#1481](https://github.com/eizedev/pivotkit/issues/1481)).

### Fixed

- Filter menus, the chart's legend and folded groups stay quick with thousands of texts of more than 16,383
  characters. A number of very many digits typed into a field no longer holds the page.
- A downloaded file's name no longer keeps characters that turn the direction of text, such as U+202E from a
  value's name in the drill-down.
- `persistView="session"` stores nothing while a loaded file's data is shown, since the view holds
  values of the file. A reload shows the host's data with the view from before the file
  ([keeping the view per tab](https://pivotkit.eize.dev/concepts/sharing/#keeping-the-view-per-tab)).
- **Back to original data** shows the view the host's data had also after more than three loads in a
  row. It kept the last file's view.
- The docs of `onExport` said it gets every copy. It gets every copy of the report's data, not **Copy
  link** and **Copy view as JSON** in the Views menu, which hold the view
  ([onExport](https://pivotkit.eize.dev/reference/react/#prop-onexport)).
- A printed report's details are as large as its table, not larger ([#1492](https://github.com/eizedev/pivotkit/issues/1492)).
- The import preview names a file's separator in German: "Werte getrennt durch Semikolons" instead
  of "semicolons". A host's own language gives the names in the new text `dataImport.separatorNames`
  ([#940](https://github.com/eizedev/pivotkit/issues/940),
  [#945](https://github.com/eizedev/pivotkit/pull/945), thanks @harshita-jangra).
- In the Views menu, Delete and Publish of a saved view whose sheet is shown under its name, and the
  question before them, name the sheet too: two views of one name, one per sheet, no longer sound
  alike to a screen reader. Three new texts: `viewOnSheet`, `deleteConfirmSheet` and
  `publishConfirmSheet` ([#1472](https://github.com/eizedev/pivotkit/issues/1472),
  [#1483](https://github.com/eizedev/pivotkit/pull/1483), thanks @KirDE).
- The **Fields** opener of the field list folded to a rail takes the rail's whole width. The field
  list's padding had left it 15 px of 40, narrower than its upright label: Show me's ring ran through
  the word, and the label stood off the rail's middle ([#1471](https://github.com/eizedev/pivotkit/issues/1471),
  [#1486](https://github.com/eizedev/pivotkit/pull/1486), thanks @KirDE).
- On a slow machine, removing a field from a zone or dismissing a tip could lose the focus to the
  page. It goes to the next chip or the zone, and to the next tip or the report, as it does otherwise
  ([#1551](https://github.com/eizedev/pivotkit/issues/1551)).
- A CSV file of the report or the drill-down with one column has a value that holds a comma, a semicolon,
  `|` or a tab in quotes, such as `"1,5"`, also in the unchanged CSV
  ([upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141)).

### Security

- **Breaking:** `chartOptions` is cleaned in full. Some of its texts still reached the page as markup or CSS,
  which matters where the options come from people you do not trust. Colours, fonts, `cursor` and the
  tooltip's settings, also those it takes from the top of the option, pass only as plain CSS. A data item's
  `tooltip` as a text, an `emptyImage://` symbol and markup in the toolbox's texts no longer pass. Colour
  functions, `var()`, font names in quotes and cursors such as `pointer` stay. The console names what was
  left out ([charts](https://pivotkit.eize.dev/concepts/charts/#chartoptions-for-developers),
  [upgrading](https://github.com/eizedev/pivotkit/blob/8826c179fbbf6be759aedd8762506db167f720d0/docs/getting-started/upgrading.md?plain=1#L141)).
- Text in the CSV files of the report and the drill-down could start a formula in a spreadsheet that
  splits at another separator than the file's. It gets a `'` there now, after a comma, a semicolon, `|`
  or a tab. The fix is in pivotkit-core
  ([its changelog](https://github.com/eizedev/pivotkit/blob/main/packages/pivotkit-core/CHANGELOG.md),
  [what is guarded](https://pivotkit.eize.dev/security/#exports)).
- A report whose lists of distinct values have more than 25,000,000 characters in all shows a message in
  place of the table: a view could turn a small table into a report that used up the browser's memory (`limits.listText`, [limits](https://pivotkit.eize.dev/concepts/limits/#limits)). The text is `tooMuchListText` in `labels`.
- An export whose cells hold more than 300,000,000 characters in all is refused with a note
  (`limits.exportText`, [limits](https://pivotkit.eize.dev/concepts/limits/#limits)). The text is `exportTooLong` in `labels`.
- The copies and downloads of a drill-down keep to the report's `limits`, for a loaded file to its
  `importLimits`. They used the defaults, so neither a higher nor a lower value of the host held there.

## [0.18.1] - 2026-12-15

### Fixed

- The note of a result that fails to show no longer offers Start over on an empty view, where it did
  nothing. Its hint names only the buttons it shows, in three new texts: `resultFailedHintUndo`,
  `resultFailedHintStartOver` and `resultFailedHintNone`
  ([#1450](https://github.com/eizedev/pivotkit/issues/1450)).
- A disabled option outside a menu, such as **PNG** in Export without a chart or **Bars and lines**
  with one value, keeps its keyboard focus, as menu entries do. So the arrow keys and a screen
  reader reach the reason under it. While the chart loads, the chart's images say "Loading chart…",
  and "The chart could not be loaded." when it failed. It looks like a disabled menu entry now:
  muted instead of faded ([#1117](https://github.com/eizedev/pivotkit/issues/1117)).
- For hosts: such an option (`.pk-option`, `[data-pk-option]`) has `aria-disabled="true"` and the
  class `pk-disabled` in place of the `disabled` attribute, so `:disabled` no longer matches it. A
  test or style that finds it by `disabled` uses `aria-disabled="true"`; Playwright's
  `toBeDisabled()` covers both ([#1117](https://github.com/eizedev/pivotkit/issues/1117)).
- In the Views menu, a saved view's sheet now stands on a line under the view's name instead of
  squeezing a long name from the right. A screen reader still reads the sheet with the name
  ([#1466](https://github.com/eizedev/pivotkit/issues/1466)).

## [0.18.0] - 2026-12-14

### Added

- Spacing and sizes are theme tokens, like colours and corners. A spacing scale of 11 steps,
  `--pk-space-1` (2 px) to `--pk-space-16` (32 px), sets every padding, gap, margin and offset of the stylesheet. Named
  size tokens set the menus' widths (`--pk-menu-min-w`, `--pk-menu-max-w`, `--pk-chip-menu-w` and
  others), heavier lines (`--pk-stroke`, `--pk-stroke-thick`) and the report's least heights
  (`--pk-min-h`, `--pk-result-least`). A host that wants a denser or roomier report sets tokens
  instead of overriding selectors. Every default keeps today's value, so nothing looks different.
  The zones' tokens (`--pk-shelf-gap`, `--pk-chip-gap`, `--pk-section-pad` and the others) keep
  their names and now default to a step of the scale. The chart's tooltip takes its gaps from the
  scale too. [Theming](https://pivotkit.eize.dev/reference/theming/#sizes-and-motion) lists
  them all, and the few sizes that stay fixed, such as the chart's layout on its canvas
  ([#1424](https://github.com/eizedev/pivotkit/issues/1424)).
- `--pk-tab-mark-color` sets the colour of the line on top of the tab shown (Table, Chart), apart
  from `--pk-accent`. It defaults to `--pk-accent`
  ([#618](https://github.com/eizedev/pivotkit/issues/618)).
- `loadingIndicator` puts the host page's own loading indicator in place of the skeleton's grey
  shapes, wherever the report shows its skeleton; `null` or `false` shows nothing there. The status
  message for assistive technology stays. Without the prop nothing changes
  ([#1281](https://github.com/eizedev/pivotkit/issues/1281)).

### Changed

- Depends on `pivotkit-core` `^0.15.1` (was `^0.15.0`) and `pivotkit-report` `^0.11.2` (was `^0.11.1`).
- **Show me** draws one strong ring per step, on the control to click now. The ring of the control
  a menu opened from (`.pk-guide-origin`) shows from the next step on, dashed, thinner and of less contrast,
  and never on the marked control. Before, the step that opens a menu drew two equal rings on the
  same control, and in the next step the origin's ring was as strong as the marked entry's.
  `--pk-guide-origin` is now `--pk-guide-ring` mixed into `--pk-surface` (was `--pk-guide-ring`), by
  the new token `--pk-guide-origin-mix` (`80%` light, `60%` dark); its width is the new token
  `--pk-guide-origin-width` (`2px`). A host that sets `--pk-guide-ring` gets a matching origin ring
  ([#1426](https://github.com/eizedev/pivotkit/issues/1426)).

### Fixed

- **Breaking:** a `fileName` that already ends with the extension of the format exported gets it
  once: `sales.csv` downloads as `sales.csv` from CSV, not `sales.csv.csv`, and as `sales.csv.xlsx` from Excel. This is
  the rule the server and the MCP server follow since pivotkit-report 0.11.1. It takes
  `withoutOwnExtension` from pivotkit-core 0.15.1 ([#1420](https://github.com/eizedev/pivotkit/issues/1420)).
- The chart draws again in a host's new tokens when a `class` or `style` attribute changes on an
  element above the report, such as `<html>`, `<body>` or the host of its shadow root. Before, a
  host that switched its theme that way saw the chart's old colours until the next draw
  ([#956](https://github.com/eizedev/pivotkit/issues/956)).
- A control **Show me** marks shows the keyboard focus: the focus ring inside the guide's ring, a
  double outline in forced colours. Before, the guide's ring looked the same with and without the
  focus (WCAG 2.4.7) ([#1426](https://github.com/eizedev/pivotkit/issues/1426)).
- A status note that times out or is replaced by a newer one while one of its buttons has the focus
  hands the focus to the report, as a note closed by its own button does. A note can time out that
  way after you switch to another window, because the switch takes the focus off its button. Before,
  the focus dropped to the page, and the report's keys did nothing until you clicked into it again ([#1284](https://github.com/eizedev/pivotkit/issues/1284)).
- The toolbar no longer takes two lines at widths where its buttons fit one line with Undo and
  Redo as icons. Once Start over, Data and Views are in **More** and the "?" of **How do I…?** shows
  alone, Undo and Redo now show their icons alone where that keeps Undo, Redo, Export, More and the
  "?" on one line. Their names stay as tooltip and accessible name, and the focus stays on them.
  Where even that is too wide, as on a phone, the toolbar takes two lines with their texts, as before.
  The name of a loaded view counts with its least width. A host's test that finds Undo or Redo by
  its visible text may miss them at those widths; by their role and name it finds them
  ([#1429](https://github.com/eizedev/pivotkit/issues/1429)).
- An error while the table or the chart renders no longer takes the whole report down. The result
  shows "This result could not be shown." in its place, with **Undo** and **Start over**, and the
  field list, the zones, the toolbar and the menus keep working. Any change of the view or the data
  shows the result again, and so does a new load: while it lasts, the report shows its skeleton or
  the host's `loadingIndicator`, not the note. Start over goes back to the start view, or to an
  empty report when the report already shows it. Two new texts, `resultFailed` and
  `resultFailedHint`, in English and German. The error stays inside the report: an error boundary
  of the host around it does not see it, and React logs it in the console
  ([#853](https://github.com/eizedev/pivotkit/issues/853),
  [#1455](https://github.com/eizedev/pivotkit/issues/1455)).

## [0.17.1] - 2026-12-14

### Changed

- Depends on `pivotkit-report` `^0.11.1` (was `^0.11.0`).

### Fixed

- The toolbar keeps Export, More and the "?" of **How do I…?** at its right end once Views, Start
  over and Data are in **More**. It now takes two lines only when its buttons, the name of a loaded
  view included, still overflow one line. Before, it took two lines as soon as all of them were in
  More, even with room to spare, and they sat at the left with a gap at the right end
  ([#1413](https://github.com/eizedev/pivotkit/issues/1413)).
- Start over, Data and Views keep their menus when they move into **More**. Each is a row like every
  row that opens a level: its icon, its name, its state on the right and "›". Start over says "At
  the start view" while there is nothing to reset. Data shows the data's name and rows, Views the
  loaded view's name or "No view loaded", each with a dot for a file's data or unsaved changes. The
  row opens the button's own menu inside More, under "‹ Back" and "More › Views". Escape and the left
  arrow go back to More with the focus on the row. A tip that asks for Views and a click on the loaded
  view's name open More at Views. The tips that point into More name the row: "Open More, then Start
  over, and choose Reset". Before, Reset and New stood apart as two entries, and Data and Views
  opened a menu of their own in More's place. New menu texts: `atStartView` and `noViewLoaded`
  ([#1414](https://github.com/eizedev/pivotkit/issues/1414)).
- In a long table the status line keeps the whole label of the row the focus is on when the table
  scrolls right after the focus moved. Before, the label could vanish while a cell kept the focus.
  The arrow keys now scroll the value they move to into view below the table's header
  ([#632](https://github.com/eizedev/pivotkit/issues/632),
  [#1411](https://github.com/eizedev/pivotkit/pull/1411), thanks @ChinesePrince07).
- The control **Show me** marks shows one ring when it has the keyboard focus, not the focus outline
  inside the guide's ring. A value inside a marked list keeps its focus outline, and in forced colours
  the mark stays an outline in the system's highlight
  ([#1200](https://github.com/eizedev/pivotkit/issues/1200),
  [#1204](https://github.com/eizedev/pivotkit/pull/1204), thanks @Archanachaurasiya30).

## [0.17.0] - 2026-12-13

### Added

- On a touch screen the Fields drawer's hint says how a finger drags: "Press and hold a field, then
  drag it into Rows, Columns, Values or Filters, or open its menu.", in English and German, in place
  of the generic hint. A desktop and a mouse keep the generic one
  ([#1291](https://github.com/eizedev/pivotkit/issues/1291)).

### Changed

- Depends on `pivotkit-core` `^0.15.0` (was `^0.14.0`) and `pivotkit-report` `^0.11.0` (was `^0.10.0`).
- **Breaking:** a text field of month or day names, such as a `Month` column of "Jan" to "Jun", is in
  calendar order on Rows and Columns, from pivotkit-core. Its menu, the table's header and its chip
  call that order **Calendar order**, with the new label keys `sortCalendar` and `stateCalendar`
  (German "Kalenderreihenfolge"). Choosing it writes no sort entry, and **A to Z** is a sort of its
  own. "Custom order, reversed" is offered only for a stored or the host's custom order. The host's
  `order` wins and keeps the name **Custom order**. Top N on such a field ranks the items it keeps by
  its value, as on a field in A to Z; **Default order** brings the calendar back. The chart's tip to
  switch a line to bars counts the calendar as an order. See pivotkit-core's
  changelog ([upgrading](https://github.com/eizedev/pivotkit/blob/ebc83c50efad58c33a2f4f8aa7a0601fc22d4491/docs/getting-started/upgrading.md?plain=1#L146), [#1297](https://github.com/eizedev/pivotkit/issues/1297)).
- npm keyword `data-analysis` in place of `self-service-bi`, as the repository's topics:
  pivotkit is no BI suite ([#840](https://github.com/eizedev/pivotkit/issues/840)).
- **Breaking:** Top N also sorts the items it keeps by the value it ranks by, largest first, when the field is
  still in its default order, so "Top 3" reads as a ranking, not A to Z. A sort the person set stays.
  The sort is stored in the view as any sort of the field and can be changed there
  ([#1298](https://github.com/eizedev/pivotkit/issues/1298)).
- **Breaking:** a chip in Filters names what it keeps when that is short ("Year: 2025", "Region: North, South"),
  else how many of how many ("Country: 4 of 15"), and one that keeps every item reads "Year: all",
  in English and German. Before, it showed only its name until a filter was set, then a count. A
  click still opens the field's menu ([#1299](https://github.com/eizedev/pivotkit/issues/1299)).
- **Breaking:** the notes on screen are no live region any more. The newest note's text is read from a region of
  its own, an error's from an alert ([#1292](https://github.com/eizedev/pivotkit/issues/1292)).
- **Breaking:** Download view names the file after a loaded file without its extension: `quarter.csv` gives
  `quarter.pivotkit.json`, not `quarter-csv.pivotkit.json`. A view's name and the host's `source.name`
  stay as they are ([#1389](https://github.com/eizedev/pivotkit/issues/1389)).

### Fixed

- A screen reader hears the newest status note once, its words alone
  ([#1292](https://github.com/eizedev/pivotkit/issues/1292)).
- A field dragged to the field list is no longer also announced by the drag's own live region
  ([#1292](https://github.com/eizedev/pivotkit/issues/1292)).
- A note's **Undo** is no longer read as part of its text ("Priority removedUndo")
  ([#1292](https://github.com/eizedev/pivotkit/issues/1292)).
- After Undo only the new note is read, not the old one beside it
  ([#1292](https://github.com/eizedev/pivotkit/issues/1292)).
- On a phone, a field dragged from the Fields drawer lands in the zone the finger aims at. A finger
  held in the lower part of the screen scrolled the page, by about 200 px, so another zone slid under
  it. A finger or a pen now scrolls the page only right at the screen's edge (5 %) and a list
  within 32 px of its edge, and only once it has moved from where the drag started; a mouse still
  within 15 %
  ([#1290](https://github.com/eizedev/pivotkit/issues/1290)).
- On a touch screen the field list no longer cuts the left part of a grip's 44 px hit area, so a tap
  just left of a grip reaches it ([#1291](https://github.com/eizedev/pivotkit/issues/1291)).
- The zones no longer fold right after a drop when the report is too low for them, such as at a
  window height of 800 px ([#1289](https://github.com/eizedev/pivotkit/issues/1289)).
- They stay open while the user works in the zones or the Fields list, and fold once the pointer and
  the focus have left both and the pointer has rested for 250 ms
  ([#1289](https://github.com/eizedev/pivotkit/issues/1289)).
- A chart whose code cannot be loaded (offline, or `dist/chunks/` not deployed) says "The chart could
  not be loaded." with **Try again**, as a menu does, instead of the browser's error with the chunk's
  URL. A new text, `chartFailed` ([#1294](https://github.com/eizedev/pivotkit/issues/1294)).
- A chip dropped in another zone keeps the focus it had, by keyboard or by mouse, instead of losing it
  to the page. A chip dropped on the field list hands it on as its **x** does: to the chip now at its
  place, the one before it, or the zone ([#1288](https://github.com/eizedev/pivotkit/issues/1288)).

## [0.16.1] - 2026-12-12

### Fixed

- The declaration of `ViewInput` in `types/index.d.ts` carries its `@deprecated` tag (PK-DEP-0001)
  again, so editors strike it through. TypeScript 7 leaves the tag of a JSDoc `@typedef` out; a step
  after `tsc` (`types.js`) puts it back ([#703](https://github.com/eizedev/pivotkit/issues/703),
  [#1362](https://github.com/eizedev/pivotkit/pull/1362), thanks @KirDE).
- At medium width (640 to 1023 px) the loading skeleton's field list is as wide as the report's,
  so the layout no longer moves by 4 px when the report loads. The skeleton takes the report's
  columns ([#1268](https://github.com/eizedev/pivotkit/issues/1268),
  [#1336](https://github.com/eizedev/pivotkit/pull/1336), thanks @KirDE).

## [0.16.0] - 2026-12-11

### Changed

- **Breaking** for a page without a bundler: drag and drop uses `@dnd-kit/dom` 0.5.3, the
  maintained rewrite of dnd-kit, instead of `@dnd-kit/core` 6.3.1 and `@dnd-kit/sortable` 10.0.0,
  which have had no release since December 2024. An import map names `@dnd-kit/dom` instead of the
  two old packages. Dragging looks and works as before, by mouse, touch and keyboard
  ([upgrading](https://github.com/eizedev/pivotkit/blob/a8f2486b91f82caddd2832949946f9414a2f8602/docs/getting-started/upgrading.md?plain=1#L135), [#1228](https://github.com/eizedev/pivotkit/issues/1228)).
- Drag and drop's library is no longer in the first load. It loads in a module of its own
  (`dnd-run.js`) when a pointer first moves over a field, chip or header, presses one, or the focus
  reaches one. A press that comes before it carries on once it is there, if the pointer is still
  down; a keyboard drag does if its grip still has the focus. Menus and "x" move fields without it.
  If it cannot load, the console says so once, and a later press or focus on such an item tries
  again, after a pause that doubles with each failure, from 2 s up to a minute ([#1228](https://github.com/eizedev/pivotkit/issues/1228),
  [#927](https://github.com/eizedev/pivotkit/issues/927)).
- `@dnd-kit/dom` adds an empty, non-passive `touchmove` listener to the window once drag and
  drop has loaded, and keeps it for the life of the page
  ([drag and drop and the host page](https://pivotkit.eize.dev/reference/react-layout/#drag-and-drop-and-the-host-page),
  [#1228](https://github.com/eizedev/pivotkit/issues/1228)).
- A dropped field moves to its new place in `--pk-duration`, as the report's other animations do,
  instead of a fixed 160 ms ([#1228](https://github.com/eizedev/pivotkit/issues/1228)).

### Fixed

- Ctrl+Shift+Z, Ctrl+Y and Ctrl+Z (Cmd on a Mac) work again after a click on **Undo** or **Redo**
  that takes its last step, and after a click on a status note's **Undo** or **×**. The focus
  dropped to the page, outside the report's keys; it now goes to the report
  ([#1274](https://github.com/eizedev/pivotkit/issues/1274)).
- Dragging a field under React 18's legacy `ReactDOM.render`, as PowerShell Universal mounts the
  report, no longer makes the browser report "ResizeObserver loop completed with undelivered
  notifications" ([#1130](https://github.com/eizedev/pivotkit/issues/1130)).
- Inside a shadow root, such as pivotkit-element's, a screen reader finds the drag instructions of
  a grip: they are an element of the report now, no longer of the page's `<body>`, which a grip's
  `aria-describedby` cannot reach from there ([#1228](https://github.com/eizedev/pivotkit/issues/1228)).

## [0.15.0] - 2026-12-10

### Added

- With `allowImport`, people load data by pasting: Ctrl+V or Cmd+V on the report, or **Data**,
  **Paste data…**. Cells copied in Excel, Google Sheets or LibreOffice, lines of a CSV or text file,
  and a JSON list open the same preview as a file, as "Pasted data". Cells are read with a tab
  between them, so German numbers such as `1,5` stay one value. A view or a link pasted on the
  report loads nothing and says to open it under Views. `onDataLoad` gets `file.pasted: true` for
  it. The empty report, the keyboard shortcuts of the help and the Data menu say so: **Paste data…**
  shows Ctrl+V or ⌘V on its right. New label `ctrlKey` for the Ctrl key in the shortcuts the
  report writes: German shows "Strg+V" and "Strg+Z", also on Undo and in the help. The first paste
  shows the result's skeleton while the import UI loads, and another paste then does nothing
  ([#753](https://github.com/eizedev/pivotkit/issues/753)).

### Changed

- Depends on `pivotkit-core` `^0.14.0` (was `^0.13.0`) and `pivotkit-report` `^0.10.0` (was `^0.9.0`).
- The Data button's dot reads "Your own data" ("Eigene Daten"), not "Data from a file", as it also
  marks pasted data ([#753](https://github.com/eizedev/pivotkit/issues/753)).
- The keyboard shortcuts' table loads with the help, no longer with the first render
  ([#753](https://github.com/eizedev/pivotkit/issues/753)).
- The folded line beside **Fields in the report** shows how many fields are placed ("4 fields",
  "4 Felder") where the list of zones and fields would be cut, such as on a phone. Where the list
  fits, it shows as before. The whole list is the line's tooltip and what a screen reader reads.
  New label `layoutCount` with plural forms, and the count's test id `zones-count` ([#1177](https://github.com/eizedev/pivotkit/issues/1177)).

### Fixed

- **Undo** and **Redo** name their keys for assistive technology as ARIA does: `aria-keyshortcuts`
  is `Control+Z` (`Meta+Z` on a Mac), no longer the shown text such as "Ctrl+Z" or, in German, "Strg+Z".
- The import preview has English and German texts for pivotkit-core's new note `JSON_KEYS_MERGED`:
  a key with a dot and a nested key in a JSON file give the same column
  ([#899](https://github.com/eizedev/pivotkit/issues/899)).
- The number format menu's **Compact** shows an example in the millions, such as "1.2M", in German
  "1,2 Mio.". German does not shorten thousands, so the old example showed "1234,5", like a plain
  number. The entry is now called **Compact**, in German **Kompakt**, without an example in its name:
  the example beside it is the one of the report's language ([#773](https://github.com/eizedev/pivotkit/issues/773)).
- A field description's **Learn more**, in the field's "i" and at the top of a chip's menu, tells a
  screen reader that it opens a new tab, as the help's links do: its name ends in "(opens in a new tab)",
  in German "(öffnet in einem neuen Tab)". The text is the new label `newTab`, which the help's links
  use as well; a host with its own language sets it there ([#1245](https://github.com/eizedev/pivotkit/issues/1245)).
- The loading skeleton on a phone lays out as the report will: no field list beside it, the toolbar
  wrapping, the zones in one column or folded to one line where the report starts them folded.
  Before, it kept the desktop layout ([#683](https://github.com/eizedev/pivotkit/issues/683)).
- A view whose `fieldLabels` give a field a name another field has too shows that warning once, and
  the warning's heading counts it once. The report listed it for the view as given and again for the
  view shown ([#729](https://github.com/eizedev/pivotkit/issues/729)).
- **Breaking:** the innermost field in Rows shows its sort by a value on its own name in the table's header, as
  every other field does since 0.14.0: the value sort's mark in the sort colour, `aria-sort="other"`
  and the order in words. The value's name still shows the sort as well. Before, only the value's
  name showed it. No header showed the sort when a filter hid the sorted column, when two values
  had no Grand Total column, or when the value gives no number
  ([upgrading](https://github.com/eizedev/pivotkit/blob/13c2808af527572c077a2c83b56ff2c0bb5c5d44/docs/getting-started/upgrading.md?plain=1#L118), [#1219](https://github.com/eizedev/pivotkit/issues/1219)).
- The field list's note that no field matches the search ends in "…" after three lines. A long
  search, such as a pasted JSON array, printed the whole text and ran past the bottom of the panel
  ([#1271](https://github.com/eizedev/pivotkit/issues/1271)).

## [0.14.0] - 2026-12-07

### Added

- The help's list ends with a link to the documentation, below **All questions**: **Documentation**,
  in German **Dokumentation (Englisch)** where it points to the pivotkit docs, else **Dokumentation**.
  Without the new prop `helpLink` it follows `docsUrl`: its base URL, none with `false`, else the
  pivotkit docs. `helpLink` points it to other documentation
  (an address, or `{ url, text }` with a text of its own in one or both languages) or leaves it
  out (`false`). A wrong address or text gives no link and a console warning ([#1132](https://github.com/eizedev/pivotkit/issues/1132)).

### Changed

- **Breaking:** a host's own help question has the test id `help-own-<id>` in the list, no longer
  `help-<id>`, so it never meets one of the help's own test ids. An own question may now take an id
  such as `all`, `shortcuts` or `docs`; only a built-in question's id stays taken. Tests that select
  an own question by `help-<id>` select `help-own-<id>` instead
  ([upgrading](https://github.com/eizedev/pivotkit/blob/7b34f67e9055d36233bdcc02734954cfad420f7c/docs/getting-started/upgrading.md?plain=1#L118), [#1147](https://github.com/eizedev/pivotkit/issues/1147)).
- **Breaking:** a `docsUrl` function that returns `undefined` for a built-in question gives it its default link,
  the pivotkit docs page or the base URL's. `null` and `false` still give none. Before, `undefined`
  gave none as well: a function that returns nothing for the questions it has no page for now links
  them to the pivotkit docs, so return `null` there to keep them without a link
  ([upgrading](https://github.com/eizedev/pivotkit/blob/7b34f67e9055d36233bdcc02734954cfad420f7c/docs/getting-started/upgrading.md?plain=1#L118), [#1181](https://github.com/eizedev/pivotkit/issues/1181)).
- A row label keeps its words whole while the first value column still fits beside the labels:
  "Applications" stays on one line on a phone instead of breaking inside the word. Where a whole
  word would push the first value column out of view, it breaks as before. A virtual table (300
  rows and more) still cuts a label with "…" ([#1088](https://github.com/eizedev/pivotkit/issues/1088)).
- A help question's link reads **Mehr in der Doku (Englisch)** in German only where it points to the
  pivotkit docs. A link to the host's own docs (a `docsUrl` base URL or a page its function returns)
  reads **Mehr in der Doku** ([#1242](https://github.com/eizedev/pivotkit/pull/1242)).

### Fixed

- A help link address starting with `//` or holding a backslash is no longer taken: `docsUrl`,
  `helpLink` and an own question's `docs` give no link for it. A relative address now stays on the
  page's host ([upgrading](https://github.com/eizedev/pivotkit/blob/7b34f67e9055d36233bdcc02734954cfad420f7c/docs/getting-started/upgrading.md?plain=1#L118), [#1246](https://github.com/eizedev/pivotkit/pull/1246)).
- A screen reader no longer reads the arrow "↗" after the help's links **Read more in the docs** and
  **Documentation**. It reads the link's text and "(opens in a new tab)"; the arrow still shows
  ([#1244](https://github.com/eizedev/pivotkit/pull/1244)).
- In a narrow host card on a phone, the table's first value column shows whole next to one or two
  levels of row labels. When the labels' least width (5.5em) pushes that column out of the report,
  the label columns share what it leaves, and the value's name wraps under its icon, as a field's
  name in the corner does. The labels keep their least width when they would get less than 2em, and
  with three levels or more. A field's name in the header, such as "Customer", still breaks inside
  the word, as it does in every capped table. Before, in a card about 307 px wide, the first value
  column was cut at the table's edge ([#1223](https://github.com/eizedev/pivotkit/issues/1223)).
- A sort by a value of a field in Rows outside the innermost one, or of a field in Columns, shows on
  the field's name in the table's header, with `aria-sort="other"` (its labels are not in that
  order) and the order in words for a screen reader. Before, every name stayed grey and only the
  field's chip showed the sort. When an outer and an inner field are both sorted, each name carries
  `aria-sort`. A sort by a value has a mark of its own on the header, on the chip and in the field's
  menu: bars beside the arrow, read like the rows, so largest first no longer looks like Z to A. The
  tooltip of every sorted header says its order, then what the next click does: "Sorted: largest
  Sum of Revenue first. Click: A to Z". The chip's name says a sort by a value and a custom order in lower
  case after "sorted". A host with its own language adds the new texts `stateValueDesc`,
  `stateValueAsc`, `stateCustom`, `stateCustomDesc` and `headerSortedHint`. A language typed as the
  full `UiLabels` needs them to compile; one passed as `labels` (`PartialLabels`) does not
  ([#1087](https://github.com/eizedev/pivotkit/issues/1087)).
- **Show me**'s card at a number in the table stands above the table, over the tip line and the
  tabs, its arrow pointing down to the number's column. Where there is no room above the table, it
  stands at the number. Before, it stood under the number and covered the numbers below it
  ([#1162](https://github.com/eizedev/pivotkit/issues/1162)).
- **Show me**'s card beside a menu keeps clear of the toolbar and the zones. Before, in a short
  window, it covered "Fields in the report" and the top of the zones
  ([#1171](https://github.com/eizedev/pivotkit/issues/1171)).
- While a live report tries again, automatically or after **Try again**, the line "Trying again in
  0 s." no longer stands above "Loading again…" ([#1153](https://github.com/eizedev/pivotkit/issues/1153),
  [#1205](https://github.com/eizedev/pivotkit/pull/1205), thanks @Yurii201811).
- German texts name a zone after "Bereich", so its name needs no declension and a zone a host
  renames fits as well: "Zum Bereich Werte hinzufügen", "Region ist bereits im Bereich Filter", "In
  den Bereich Zeilen verschieben". Before, they read "Zu Werte hinzufügen" or "ist bereits in
  Werte". Two or more zones read "in den Bereichen Zeilen oder Spalten". This covers the field list,
  "+ Hinzufügen", the menus' reasons and explanations, the steps of Undo, the announcements while
  dragging, the empty report's steps, the zones' descriptions, the tips, the messages at a limit,
  the list of unused parts of a view and the help. A field in two or more zones takes the new
  optional label `inZones` ("in den Bereichen Werte, Zeilen"); a host's own language may give it too.
  A language without it keeps `inZone`, so English and a host's own language read as before
  ([#1146](https://github.com/eizedev/pivotkit/issues/1146)).

## [0.13.1] - 2026-12-02

### Fixed

- **Show me** goes on to the next step when the reader clicks the ringed control in a host that
  mounts the report with React 18's legacy `ReactDOM.render`, as PowerShell Universal does. Before,
  such a click ended the guide in three questions: filtering, grouping dates, grouping numbers into
  ranges ([#1190](https://github.com/eizedev/pivotkit/issues/1190)).

## [0.13.0] - 2026-12-01

### Added

- **How do I…?**, the report's own help: a button after More, a list of the twelve questions people
  ask most with a search, **All questions** below it with 33 questions in six groups (fields, filter
  and sort, table, chart, values, export and more), and an answer per question with its steps,
  **Show me** and a link to the docs page of the topic. The search finds every question by the
  start of its words, also by other words ("pdf", "undo"), with "ae", "oe", "ue" and "ss" for "ä",
  "ö", "ü" and "ß" ([#1150](https://github.com/eizedev/pivotkit/issues/1150)). The steps follow the report as it is: folded zones or a button in
  More are said first. Short of room, the button shows its "?" alone before any other button moves
  into More. The list, the topics (English and German) and Show me load on first use, after the
  menus ([#919](https://github.com/eizedev/pivotkit/issues/919)).
- **Show me** walks a question step by step, the reader clicking: it rings one control at a time (a
  field's chip, the entry of its menu, the values to untick) with a card at it, "Step 2 of 3", the
  step and **Do it for me**, or **Done** at the last. Nothing changes the report without the
  reader's click or Do it for me. The control a menu opens from keeps a ring to the end, where the
  menu covers it (a bottom sheet, a short window) the menu's head with the zone; the rest of the
  report is dimmed. The card stays off that control and its ring: in a short window it moves along
  the menu, and above a bottom sheet without room for it, it goes to the window's top edge, or to
  the bottom over the end of the sheet's list ([#1166](https://github.com/eizedev/pivotkit/issues/1166),
  [#1167](https://github.com/eizedev/pivotkit/issues/1167)). What has to open first (the
  zones, the field list, the other tab, More) is a step of its own. A question about a date or a
  number field that is in the data but not in Rows or Columns names it and walks the reader through
  adding it to Rows first;
  one whose type the data lacks is not listed. Saving a view goes on to Copy link, and without a
  link the answer says so. A control greyed out now (Reset at the start view, Undo before a change,
  subtotals with one field) is explained, not marked. A date's units are ringed with the whole
  Group level, its line on the data's range in view under the head
  ([#1163](https://github.com/eizedev/pivotkit/issues/1163)). The rings show as outlines in forced
  colours ([#1138](https://github.com/eizedev/pivotkit/issues/1138)) ([#919](https://github.com/eizedev/pivotkit/issues/919)).
- Props `help` (`true`, `"more"` for More only, `false` for none) and `docsUrl` (a base URL, a
  function of the topic's id, or `false`). A `docsUrl` function that throws gives no link and a
  console warning, and the help keeps working ([#919](https://github.com/eizedev/pivotkit/issues/919)).
- Prop `helpTopics`: which built-in questions the help lists (`builtIn`: `true`, `false` or a list of
  ids), and the host's own questions (`own`), listed first, each with its answer as text, an optional
  group, its own docs link and an optional Show me (`show: { target, text? }`) that scrolls to an
  element of the host's page by its id, rings it and says `text` on the card. Wrong entries are left
  out with a console warning. The list shows the first 12 questions; All questions and the search
  hold the rest. A text without `de` is marked English in a German report ([#1133](https://github.com/eizedev/pivotkit/issues/1133)), a group named
  like a built-in one joins it ([#1134](https://github.com/eizedev/pivotkit/issues/1134)), and a long answer wraps inside the help ([#1135](https://github.com/eizedev/pivotkit/issues/1135))
  ([#919](https://github.com/eizedev/pivotkit/issues/919)).
- Theme tokens `--pk-help-button-text`, `--pk-help-button-border`, `--pk-help-button-bg`,
  `--pk-help-all-text`, `--pk-help-all-count-bg`, `--pk-guide-ring`, `--pk-guide-width`,
  `--pk-guide-card-bg`, `--pk-guide-card-border`, `--pk-guide-card-text`, `--pk-guide-arrow`,
  `--pk-guide-origin`, `--pk-guide-origin-offset` and `--pk-guide-dim` ([#919](https://github.com/eizedev/pivotkit/issues/919)).

### Changed

- Depends on `pivotkit-core` `^0.13.0` (was `^0.12.1`) and `pivotkit-report` `^0.9.0` (was
  `^0.8.1`).
- The field list's keys, in the keyboard shortcuts and for a screen reader, name a field's "drag
  handle" and its "“i”" instead of "grip" and "its i"
  ([#919](https://github.com/eizedev/pivotkit/issues/919)).
- A live report that tries again on its own after a busy server's `Retry-After` adds 0 to 20 % of
  the wait at random, so reports that got the same answer do not all ask again in the same second.
  The seconds it shows and says include that share
  ([#1040](https://github.com/eizedev/pivotkit/issues/1040)).
- More starts with the group "Tips and help": How do I…?, the switch "Help button in the toolbar"
  and the tips' switches. The keyboard shortcuts are the help's last row. With `help={false}` More
  keeps Help as before. The switch closes More both ways; the first time the button goes, a note on
  More says where the help is. The switch and that the note was shown are new entries of the
  dismissed tips, `"-help"` and `"-help-noted"`: a host that stores `dismissedTips` itself keeps
  them like the others ([#919](https://github.com/eizedev/pivotkit/issues/919)).
- `dist/menus.js` holds its code in a chunk it shares with the help; a host that copies `dist/` as
  a whole changes nothing ([#919](https://github.com/eizedev/pivotkit/issues/919)).
- **Breaking:** the menu search says how many more hits match than it shows: "12 more results. Type
  more to narrow the search." `labels.searchMore` is a count with plural forms. Its `{count}` is now
  the number of hits beyond the first 8, no longer the 8 shown: a host's own text that names the hits
  shown needs new words. A host's single text still applies to every count
  ([#1037](https://github.com/eizedev/pivotkit/issues/1037)).

### Fixed

- A data bar keeps 3 px from its cell's left and right edge, so the bars of two cells side by side
  no longer touch and read as one bar. The new token `--pk-bar-inset` sets the room. The Excel
  export is unchanged ([#969](https://github.com/eizedev/pivotkit/issues/969)).
- A live report keeps its message or banner while it reads again after **Try again** or its own try
  after a busy server, and keeps the rows it shows. "Loading again…" (`unreachable.retrying`) takes
  the button's place and the focus. When the read fails again the focus goes back to **Try again**,
  and when rows come it goes to the table. The report's own try moves the focus only when it was
  in the message ([#1039](https://github.com/eizedev/pivotkit/issues/1039)).
- The text box of a date rule, which data with years before 1 or after 9999 get instead of a date
  picker, shows its format under it ("As YYYY-MM-DD, such as 2025-03-15"). A text that is no day
  is marked a moment after the typing stops, or on Enter and when the box is left: the box is
  `aria-invalid` and a red line takes the format's place. The texts are `dateHint` and
  `dateInvalid` ([#1052](https://github.com/eizedev/pivotkit/issues/1052)).
- A live report whose server ran out of memory for the rows (`compute.memoryMb`), or whose source
  set its own limit, says the server could not prepare this much data at once, and to tell IT
  support if it keeps happening, instead of naming too many values. The text is `large.textServer`
  under `labels.server` ([#1095](https://github.com/eizedev/pivotkit/issues/1095)).
- Export's HTML report and the page to print write their filters and summary in the labels'
  language, as their table, instead of the locale's: a German UI under `locale="en-US"` gets German
  words, and English labels under `locale="de-DE"` get English ones ([#950](https://github.com/eizedev/pivotkit/issues/950)).
- The `PartialLabels` type takes what `labels` takes at run time: a count as one text or in any of
  its language's plural forms (`few`, `many`), and nested groups such as `dataImport` in part
  ([#1073](https://github.com/eizedev/pivotkit/issues/1073)).
- A screen reader reads the second line of a menu option, such as what Reset does or why Export as
  PNG is off, as the option's description, not as part of its name. The field name under the chart
  point menu's "Only North" stays in the name, since it says which field the entry filters
  ([#966](https://github.com/eizedev/pivotkit/issues/966)).

## [0.12.1] - 2026-11-30

### Changed

- Depends on `pivotkit-core` `^0.12.1` (was `^0.12.0`) and `pivotkit-report` `^0.8.1` (was
  `^0.8.0`).

### Fixed

- A rule's list of items, opened again right after the first rule was added, no longer closes at
  once: the Filter level took the focus in the list for lost and moved it to the Rules header
  ([#964](https://github.com/eizedev/pivotkit/issues/964)).
- Count complete expanded-year days in relative quick choices
  ([#374](https://github.com/eizedev/pivotkit/pull/374), thanks @KirDE).
- A comparison rule on dates before year 1 or after 9999 has a text field instead of a date picker.
  It takes an ISO day with a signed six-digit year, such as `-000001-01-01` or `+010000-01-01`. A
  saved rule with such a day, or with one in year 0000, keeps the text field
  ([#374](https://github.com/eizedev/pivotkit/pull/374), thanks @KirDE).
- A long hit of a menu's search no longer runs into its path, as "Anzahl verschiedener Werte" did
  in German: the path goes on a line below the hit when both do not fit side by side
  ([#1026](https://github.com/eizedev/pivotkit/issues/1026)).
- On a phone, the sort mark of a field's name in the table's header stays inside the name's zone
  fill, as on a wide report ([#983](https://github.com/eizedev/pivotkit/issues/983)).
- On a small touch phone in German, 360 or 375 px wide, the buttons beside the tabs Table and Chart
  no longer take a second line above the tabs, which cost the table 48 px of height. Where only that
  saves the line, the tabs show their names without their icons; wherever there is room, the icons
  stay ([#943](https://github.com/eizedev/pivotkit/issues/943)).
- A busy server's wait of one second says "1 second", not "1 seconds", in English and German:
  `labels.server.busy.textAfter`, `saidAuto` and `stoppedAfter` take plural forms, and a host's
  single text still applies to every count ([#1041](https://github.com/eizedev/pivotkit/issues/1041)).
- After the second busy answer, the report does not try on its own once more and asks the person to
  choose Try again, by the button's name (`labels.server.busy.stopped` and `stoppedAfter`, with
  `{action}`) ([#1041](https://github.com/eizedev/pivotkit/issues/1041)).
- A host with its own busy texts keeps them after the automatic try too: its `busy.text` and
  `textAfter` stand in until it gives `stopped` and `stoppedAfter`
  ([#1041](https://github.com/eizedev/pivotkit/issues/1041)).
- The type `PartialLabels` takes each server text on its own, and a count as one text or as plural
  forms ([#1041](https://github.com/eizedev/pivotkit/issues/1041)).

## [0.12.0] - 2026-11-29

### Added

- `server={{ url, source, getToken, allowParams, refreshKey }}`: the report reads its rows from
  pivotkit-server with a short-lived browser token from `getToken()`
  ([live rows](https://pivotkit.eize.dev/reference/live-rows/)). The address and the source come
  from the page's code, never from a link. The parameters come from the query string, only the names
  in `allowParams`. The token goes into the `Authorization` header only and is renewed before it
  expires or after a 401 ([#621](https://github.com/eizedev/pivotkit/issues/621)).
- Its states: a message in place of the report while it shows no rows (no access, the link not
  shared with this account or no longer working, a link that does not fit, the sign-in ended, failed
  or too large, too much data, the server busy or not reachable), a banner above the report when
  reading rows again fails, and after 3 seconds a line over the skeleton. A line for IT support
  names the server's code and request id where there is one. `onServerState` gets every state,
  never the token. The texts are `labels.server`, English and German
  ([#621](https://github.com/eizedev/pivotkit/issues/621)).
- A busy server's `Retry-After` of up to 60 seconds is counted down, and the report then reads
  again on its own, once; **Try again** stays. A host with its own language adds the new texts
  `labels.server.busy.textAuto` and `saidAuto`
  ([#1018](https://github.com/eizedev/pivotkit/issues/1018)).
- Copy link of a report with a server keeps the parameters it read and `pk-access`. The toast and
  the share note name the parameters ([#621](https://github.com/eizedev/pivotkit/issues/621)).
- The rows' state, the network code, the states and their texts load on first use
  (`dist/chunks/server-module-*.js`). A report without `server` loads none of it; a report with one
  shows its skeleton until it is here.
- A report with a server names its parameters in the toast and the share note by the server's
  `title` for them, else by their name in the link
  ([#1019](https://github.com/eizedev/pivotkit/issues/1019)).

### Changed

- Depends on `pivotkit-core` `^0.12.0` (was `^0.11.0`) and `pivotkit-report` `^0.8.0` (was
  `^0.7.0`): a host that also lists pivotkit-core updates both together, or it gets two copies.
- A treemap's labels are white at each tile's top left, as in ECharts, and a tile too light for
  them is drawn darker, just enough for 4.6:1. See pivotkit-core's changelog. New tokens:
  `--pk-chart-tile-text`, `--pk-chart-tile-contrast`, `--pk-chart-tile-size`,
  `--pk-chart-tile-weight` and `--pk-chart-tile-padding` ([#984](https://github.com/eizedev/pivotkit/issues/984)).
- The README names the table and chart side by side, the drill-down from a chart point, the
  `--pk-*` tokens, a file people drop onto the report, and `server` among the features a host turns
  on.
- The README's table of docs links is shorter: one row per topic, plus the live demo and the FAQ
  ([#1030](https://github.com/eizedev/pivotkit/pull/1030), thanks @ItsHardikSoni).

### Fixed

- The chart draws again when the `--pk-*` tokens it was drawn with change without a theme switch: a
  stylesheet that loads or is removed after the first draw, or a `<style>` added or written into
  later. Before, it kept the old colours until the next theme switch
  ([#1000](https://github.com/eizedev/pivotkit/issues/1000)).
- Chart settings › Entries of a treemap shows each tile's colour beside it. Before, a tile in the
  palette's colour had an empty swatch and its colour field started at black, and a pale colour set
  there showed lighter than its tile. The picker opens on the colour set, and a hidden tile keeps
  its colour in the list ([#1009](https://github.com/eizedev/pivotkit/issues/1009)).
- The menu search says when it shows only the first 8 results
  ([#851](https://github.com/eizedev/pivotkit/issues/851), [#941](https://github.com/eizedev/pivotkit/pull/941), thanks @harshita-jangra).

## [0.11.0] - 2026-11-26

### Added

- Each zone has a colour: `--pk-zone-rows`, `--pk-zone-columns`, `--pk-zone-values` and
  `--pk-zone-filters` (the values colour is `#0b785c`, so a value's name keeps 4.6:1 on the Grand
  Total column's header too). Its chips, its marks in the field list and a field's name in the
  table's header take a fill mixed from it (`--pk-zone-tint`, 16 %, into `--pk-zone-tint-base`). New
  tokens for a chip's controls (`--pk-control-icon`), the sort colour (`--pk-sort-arrow`, the accent
  by default), the up-down mark of a header that is not sorted (`--pk-sort-arrow-rest`) and a
  field's hover in the field list (`--pk-field-hover`)
  ([#920](https://github.com/eizedev/pivotkit/issues/920)).
- Each field's name in the table's header carries its zone's icon and fill; with two or more values
  each value's name carries the icon alone. A long name wraps beside its icon. In a narrow report
  (under 640 px), a long row field's name in the corner wraps under its icon, so that a value stays in
  view. Header cells name the cells they head (`scope`), and the empty corner names the fields in Rows
  and Columns for a screen reader ([#920](https://github.com/eizedev/pivotkit/issues/920)).
- The package exports `TIP_IDS` and `NOTICE_IDS`, the ids of the tips and of the notices. A host
  that checks a `tips` list no longer reads them from an internal chunk
  ([#720](https://github.com/eizedev/pivotkit/issues/720)).
- The import preview lets a person pick a column's decimal mark. Under a number column with the
  note `DECIMAL_MARK`, a label asks what the note's example means, such as "“1,234” means". It
  names the choice, which offers "1234 (thousands)" and "1 point 234" ("1 Komma 234" in German).
  The note points there first. New texts `markOf`, `markQuestion` and `markOption` in
  `labels.dataImport`
  ([#787](https://github.com/eizedev/pivotkit/issues/787)).
- A field's menu on Rows or Columns has **Default order** ("Standardreihenfolge"), in a group named
  "Sort order". It takes the field back to its own order: A to Z, oldest first, or the host's
  order. It ends a sort by a value or by a column too. While the field already sorts this way, it
  is greyed out with "Already the default order.". The search finds it by "reset" and "unsorted"
  too, and Undo names it "default order of Region". New texts `sortOrder`, `sortDefault`,
  `sortIsDefault`, `sortDefaultKeywords` and `steps.sortDefault`
  ([#917](https://github.com/eizedev/pivotkit/issues/917)).
- Chart settings says what a choice does where its name alone does not. A line under Automatic says
  what it shows on this chart: under Value labels, Legend and Axis labels. Lines under Every n-th,
  Trend and Share in the tooltip say what they do. The Tooltip's **i** says when Share in the
  tooltip adds a share: for sums and counts, not for averages or values below zero. New texts
  `chartNotes`
  ([#916](https://github.com/eizedev/pivotkit/issues/916)).

### Changed

- Depends on `pivotkit-core` `^0.11.0` (was `^0.10.0`) and `pivotkit-report` `^0.7.0` (was
  `^0.6.0`): a host that also lists pivotkit-core updates both together, or it gets two copies.
- A sort mark stands behind the name of every header that sorts, so readers see that it sorts, as
  in AG Grid. It follows the name's last word, on a name in two lines too, and keeps a gap to the
  cell's edge. It takes no room in the text, so no word breaks for it. A header that sorts has
  0.25em more room at its end. A row of months keeps its width, and a column as wide as its
  header's name grows by that 0.25em. The focus ring goes round the name and the mark. A header
  that is not sorted shows an up-down mark (↕) in grey (`--pk-sort-arrow-rest`, 3:1 on the header
  and on each zone's fill), in the text colour on hover
  and focus. The sorted header shows the arrow of its order, bold, in the sort colour
  (`--pk-sort-arrow`, the accent blue by default; set it to red, say, to change it), the same arrow
  as on the sorted chip. A custom order shows a list beside the arrow of its direction on both. On a
  field's filled name the mark stands inside the fill, as far from its end as the zone's icon from
  its start. In forced colours the marks take the system's text colour. The sorted header's
  description says its order and what the next click does
  ([#920](https://github.com/eizedev/pivotkit/issues/920)).
- Chips of rows, columns and values have the zone's fill and no coloured frame; a filter's chip
  stays neutral. The field type icons are neutral: `--pk-type-*` default to `--pk-muted` and stay
  overridable. They are drawn at 16px, so their letters stand as tall as 11px text. Chips take
  `--pk-radius-sm`, and `--pk-radius` is 8px (was 10px)
  ([#920](https://github.com/eizedev/pivotkit/issues/920)).
- The README says that a minor release of 0.x can break things, with links to Versioning and Upgrading.
- Chart settings › **Series** is now **Entries** ("Reihen" is now "Einträge" in German): readers did
  not know the word "series". The search still finds it by "series" ("Reihen", "Serien"). New text
  `shownSeriesKeywords`
  ([#918](https://github.com/eizedev/pivotkit/issues/918)).
- The chart's ECharts instance, its events and each draw are in `chart-draw.js`, which loads with
  ECharts. A report that never shows a chart no longer loads that code
  ([#772](https://github.com/eizedev/pivotkit/issues/772)).

### Fixed

- A heatmap's Chart settings no longer list Legend. Its colour scale takes the legend's place, so
  none of its choices changed anything
  ([#916](https://github.com/eizedev/pivotkit/issues/916)).
- On horizontal bars, Chart settings › Axis names its choice **All** ("Alle"), not "All (slanted)":
  those labels are never slanted. A line under it says that it writes every name straight. New text
  `axisLabelAllStraight`
  ([#963](https://github.com/eizedev/pivotkit/issues/963)).
- A menu's search shows a greyed-out choice greyed out, with its reason, as its level does. Before,
  a hit such as Default order or Reset filter looked like one to pick and did nothing.
- The line under a menu choice, what it does or why it is greyed out, is read as the choice's
  description, not as part of its name.
- The chart's text on coloured fills reads in both themes, with pivotkit-core's fix
  ([#913](https://github.com/eizedev/pivotkit/issues/913), [#914](https://github.com/eizedev/pivotkit/issues/914)):
  a treemap's labels on plates in the background colour, in the middle of their tiles and cut to fit, a heatmap's numbers in the ink that reads on
  each cell, the ▲ and ▼ of high and low points in the muted text colour (`--pk-muted`).
- A report mounted again while a link is in the page's address, such as a second report on the page
  or one a host mounts anew on a theme switch, opens the link. Before, it threw a `TypeError` and
  showed nothing, because the link opened before the report was ready for it
  ([#735](https://github.com/eizedev/pivotkit/issues/735)).

## [0.10.0] - 2026-11-24

### Added

- English and German texts for the import notes `DECIMAL_MARK`, `NUMBERS_TOO_LARGE` and
  `NUMBERS_ROUNDED` of pivotkit-core, and for its view issues `notSwitch` and `notSection`. The
  warning about unused parts names the switches and the sort by name.

### Changed

- Depends on `pivotkit-core` `^0.10.0` (was `^0.9.0`) and `pivotkit-report` `^0.6.0` (was
  `^0.5.0`): a host that also lists pivotkit-core updates both together, or it gets two copies.
- **Breaking:** the theme token `--pk-knob` is gone, as announced for 0.9.0: nothing draws a switch.
  A page that sets it keeps its value unused; remove it.
- **Breaking:** the label `settingsShort` is gone: no text uses it. TypeScript code that sets it in
  `labels` no longer compiles; remove it.
- `<PivotReport>` is built from hooks and small components, one per concern, instead of one large
  component. Its props, events, markup and behaviour stay the same.

### Fixed

- The menus count with the host's `limits`, as the report does: a field's items in the Filter level,
  the totals its rules compare and the items a Top N shows. With a raised `limits.groups` or
  `limits.cells`, a view the report showed could stop the menu with an error nothing caught. Over a
  limit, a menu now leaves its counts out; the report says what is over it. The Filter level counts
  what each rule keeps again when the host changes `limits`.
- A chart or a link whose part failed to load (offline, a deploy in between) loads again on the next
  try. Before, the failed import was kept for the life of the page. Every part that loads on demand
  now follows one rule (`lazy.js`).
- An error note stays until it is closed, also when two newer notes come.
- The report ignores a view kept for the tab with `persistView="session"` when it is longer than a
  view file may be, and shows its start view. Storage counts as outside input.
- The flash of a zone that takes a field and the floating chips of the empty report last a multiple
  of `--pk-duration`, as the other animations do. A host that sets `--pk-duration: 0ms` stops them,
  and a longer value makes them longer. The flash ends with its animation, not after a fixed 600 ms.
  The chips' short start delays stay fixed.
- The report reads `chartOptions` without calling a getter. It leaves a getter out and names it in
  the console warning. Past 2,000 entries the warning has one line for it, not one per object still
  to come.
- A `fileName` that is a Windows device name before a dot, such as `aux.data`, becomes `pivot`, as
  `aux` alone did. Windows reserves `AUX.data.csv` too, and `COM¹` as `COM1`.
- Type-ahead and the search compare letters in the language of the menu's texts. This holds in a
  field's menu, the settings menus, More, and Views. Before, they used the browser's language or the
  number locale.
- The help of the chart's zoom says that the arrow keys move the slider. It said the slider could
  not be moved by keyboard yet.
- On a phone, the settings button beside the tabs shows its icon only, as Enlarge and Full screen
  do. Its whole name stays its tooltip and its name for a screen reader. The tabs and the buttons
  now share one line on a 390 px phone in German too; before, the buttons moved to a line above the
  tabs.
- The table's headers wrap between words only. On a phone, "Category" or "Population" broke inside
  the word. Every header's sort arrow now sits before its text, in the cell's padding, as a column's
  arrow already did.
- On a phone, one note shows above the result at a time. A notice that the result is cut ("Region
  shows the top 3 only") takes the place of a tip; the tip shows once the notice is gone. A wider
  report still shows both.
- The empty report's tip says what to do without dragging: **+ Add**, or a field's menu (⋮).
- No tooltip shows over the menu of a clicked bar or point while it is open. Before, the tooltip of
  the bar under the pointer covered part of the menu.
- A menu that a low window cuts off shows that it goes on: its last line fades out until the list is
  scrolled to its end.
- **Number format** lists the euro once. A view's `currency:EUR` was a checked entry of its own above
  **Currency**, with the same name. Another currency is named with its code and shows its example:
  **Currency (USD)**, `$1,234.50`.
- The buttons beside the tabs Table and Chart were cut off at the report's right edge, on phones and
  on reports whose field list takes room beside the result. When their whole names have no room,
  they now show their short form, as on a phone. When even that has no room, they move to a line
  above the tabs ([#706](https://github.com/eizedev/pivotkit/issues/706)).
- **Only** beside a value in a field's filter is reached with Tab and shows while its row has the
  focus. A touch screen always shows it. Before, a tap at the end of a row hit the hidden button and
  kept only that value.
- The **Filter** level of a field's menu says **Applies at once** beside Select all and Select none.
  The button of **Pick items** that picks every item again reads **Pick all again**, not Clear,
  which read like Select none. Its state ("4 of 5 picked") takes a line of its own on a narrow
  menu instead of being cut off.
- **Number format** offers one entry for whole numbers. **Whole number** looked the same as
  **Number, no decimals** and has left the menu. A view with the `integer` format shows
  Number, no decimals checked, and a search for "whole" finds it. **Percent** shows that it reads the
  value as a share: 0.25 → 25%.
- **Publish** of a view in **Views › My views** has an icon of its own. It looked like
  **Open view file…**.

## [0.9.0] - 2026-11-22

### Added

- A click on a bar, a point, a slice or a heatmap cell opens a small menu at it: **Show the rows**,
  then **Only …** and **Without …** for its item and its series' item. A filter from it shows on the
  chip, and Undo takes it back. A double click opens the rows at once. In English and German
  ([filter from the chart](https://pivotkit.eize.dev/use/charts/#filter-from-the-chart), [#53](https://github.com/eizedev/pivotkit/issues/53)).
- **Name** in the chip menu of a field in Rows, Columns or Filters: a name of the report's own for it.
  The chip, the table, the chart and the exports show it. The field list shows the field's own name
  under it and finds the field by either. In English and German
  ([fields](https://pivotkit.eize.dev/use/fields/), [#158](https://github.com/eizedev/pivotkit/issues/158)).
- The tab **Both** shows the table and the chart side by side on a wide report, with a divider to
  drag or move with the arrow keys, and **Table settings** and **Chart settings** beside each other.
  A narrower report shows the table. In English and German
  ([table and chart side by side](https://pivotkit.eize.dev/use/charts/#both), [#51](https://github.com/eizedev/pivotkit/issues/51)).
- The view type is exported as `PivotView`, the name pivotkit-element uses too ([#563](https://github.com/eizedev/pivotkit/issues/563)).
- A date in Filters has **Group** in its chip's menu, as on Rows and Columns. A unit such as Year
  puts the grouping in the date's place among the Filters, with every item kept
  ([#100](https://github.com/eizedev/pivotkit/issues/100)).
- A tip on stacked bars or areas of an average, a minimum or another value that does not add up:
  the top of the stack is no total. **Switch to Bars** shows the parts side by side, in English and German
  ([#536](https://github.com/eizedev/pivotkit/issues/536)).
- Highlight › Colour scale has a row **Colours**: the theme's light to dark blue, blue to orange,
  blue to red and red to green, each with a strip of its colours. A choice writes the value's own
  colours (`conditional.colors`), so older versions show them too
  ([#95](https://github.com/eizedev/pivotkit/issues/95)).
- A click on a column's name in the table sorts the rows by that column ("Largest Average of Mean °C
  in Jul first"); a column field's name sorts that field. Every name that sorts shows a faint arrow
  at rest, on a desktop too, and a column's arrow takes no room of its own
  ([#70](https://github.com/eizedev/pivotkit/issues/70)).
- Chart settings offers **Bars and lines** and **Treemap**. Bars and lines needs two fields in
  Values and says so. A treemap's labels take the token colour that reads on each tile
  ([chart types](https://pivotkit.eize.dev/use/charts/#chart-types), [#518](https://github.com/eizedev/pivotkit/issues/518)).
- A pie or donut without a legend keeps a whole label on each slice: where they have no room, the
  smallest slices go into one grey slice "Other (n)". Its tooltip lists them. The token
  `--pk-chart-other` colours it
  ([many slices](https://pivotkit.eize.dev/use/charts/#many-slices), [#544](https://github.com/eizedev/pivotkit/issues/544)).
- Chart settings › Reference lines › High and low points puts a dot with ▲ or ▼ and the value at
  each series' highest and lowest value. The text for screen readers names them
  ([high and low points](https://pivotkit.eize.dev/use/charts/#high-and-low-points), [#574](https://github.com/eizedev/pivotkit/issues/574)).
- The warning above the result names a field that a view names twice, and two fields of one name,
  in English and German (pivotkit-core's `labelTwice` and `labelTaken`,
  [#699](https://github.com/eizedev/pivotkit/issues/699)).

### Changed

- Depends on `pivotkit-core` `^0.9.0` (was `^0.8.0`) and `pivotkit-report` `^0.5.0` (was `^0.4.0`): a host
  that also lists pivotkit-core updates both together, or it gets two copies.
- `onCellClick` for a chart point comes at **Show the rows** or a double click, no longer at the
  click that opens the point's menu
  ([upgrading](https://github.com/eizedev/pivotkit/blob/152bc7809fd41021a0650996f685e657cf1fbb89/docs/getting-started/upgrading.md?plain=1#L138), [#53](https://github.com/eizedev/pivotkit/issues/53)).
- A sheet on a phone closes at a click on its scrim only when the press started there.
- A field's filter says "Only if the name…" with "(any name)" instead of "Text condition". While
  every value is ticked and no condition is set, its count says "All 14 selected · nothing filtered
  yet" ([#595](https://github.com/eizedev/pivotkit/issues/595)).
- The buttons that add a rule in the Filter level read "Filter by <field>", "Filter by total" and
  "Filter by name" (German "Nach <Feld> filtern", "Nach Gesamtwert filtern", "Nach Name filtern"). The
  menu's search finds them by "rule" too ([#177](https://github.com/eizedev/pivotkit/issues/177)).
- On a touch screen every button takes a finger, at least 44 x 44 px: the toolbar, the tabs,
  Settings, Enlarge, Full screen, the zones' heading, the chips and the small text buttons. Every
  menu's rows are at least 44 px high, Export and Data too, and so are a filter's values and a
  rule's fields. A row's fold arrow and a field's name in the field list keep their size, with a
  hit area 44 px across. The taller toolbar, tabs and chips leave the table about a seventh less
  room on a phone ([#72](https://github.com/eizedev/pivotkit/issues/72)).
- `dist/index.js` imports `dist/deferred.js`, a file of its own with the German texts of the first
  render and the tips' table. The report works as before. pivotkit-element bundles another file in
  its place to load them later. A host that copies files by hand deploys the whole `dist/` folder, as
  before. `package.json` lists `dist/chunks/*.js` under `sideEffects`, so a bundler keeps the order
  of the package's modules without a warning
  ([#546](https://github.com/eizedev/pivotkit/issues/546)).
- The messages about a loaded view no longer name pivotkit, in English and German: "This is not a
  view.", "This is neither a view in JSON nor a link to a report.", "This link is damaged or not a
  link to a report." and "This view comes from a newer version and cannot be read here. Update the
  application to open it." The notes about unused parts of a view say the same
  ([upgrading](https://github.com/eizedev/pivotkit/blob/152bc7809fd41021a0650996f685e657cf1fbb89/docs/getting-started/upgrading.md?plain=1#L138), [#612](https://github.com/eizedev/pivotkit/issues/612)).
- The month names of a combined month grouping and of the grouping hint come from pivotkit-core's
  `monthName`, so the names are defined in one place. They read as before
  ([#662](https://github.com/eizedev/pivotkit/issues/662)).

### Deprecated

- PK-DEP-0001: the type `ViewInput`. Use `PivotView`, the same type. `ViewInput` goes no earlier than
  2.0.0 ([upgrading](https://github.com/eizedev/pivotkit/blob/152bc7809fd41021a0650996f685e657cf1fbb89/docs/getting-started/upgrading.md?plain=1#L138), [#563](https://github.com/eizedev/pivotkit/issues/563)).

### Fixed

- The menu at a chart point offers **Show the rows** only when the rows go somewhere: the drill-down
  panel or `onCellClick`. With `drillDown={false}` and no `onCellClick`, the entry did nothing
  ([#705](https://github.com/eizedev/pivotkit/issues/705)).

## [0.8.2] - 2026-11-19

### Fixed

- The arrow keys in a long table no longer leave the focus one cell behind. When the table scrolled
  between two key presses, the focus could stay on the cell before the one the keys moved to, and
  the status line named that row ([#416](https://github.com/eizedev/pivotkit/issues/416)).

## [0.8.1] - 2026-11-18

### Added

- Theme tokens for the tabs, icon buttons, button frames and primary buttons, so a host themes them
  without changing the general tokens: `--pk-tab-bg`, `--pk-tab-text`, `--pk-tab-selected-bg`,
  `--pk-tab-selected-text`, `--pk-icon-button-text`, `--pk-icon-button-hover-bg`,
  `--pk-button-border`, `--pk-button-border-hover`, `--pk-primary-bg`, `--pk-primary-text` and
  `--pk-primary-hover-bg`. Their defaults are today's colours
  ([#604](https://github.com/eizedev/pivotkit/issues/604)).

### Changed

- The four zones form an even grid. From 640 px of the main area, Filters and Columns sit on top
  and Rows and Values below, in equal halves at every width. Below 640 px they stand in one column.
  A chip never widens a zone, so the drop targets stay in place while fields are added
  ([#605](https://github.com/eizedev/pivotkit/issues/605)).
- A zone narrower than 26em puts its title row above its chips, as on a phone.
- Each zone has a frame, from the new token `--pk-zone-border`, and a little more height,
  from the new token `--pk-shelf-pad-block`. `--pk-shelf-min` is now the least width of a half of
  the grid.
- The Filters hint is shorter: "Add or drop a field to filter".

## [0.8.0] - 2026-11-18

### Upgrading from 0.7

- Table and Chart are tabs on top of the result, with "Table settings" or "Chart settings" beside
  them. The chart type button, Options and Layout left the toolbar. More is always at its end, with
  Help first. The zones fold under the heading "Fields in the report", and Swap rows and columns sits
  at the end of that row. The labels `layout`, `showLayout`, `options` and `chartDisplay` are no longer
  shown, and the test ids `chart-type`, `options` and `layout` are gone
  ([#580](https://github.com/eizedev/pivotkit/issues/580),
  [upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L511)).
- The chart type menu lists the types, then a row per Display topic that opens a level: Value
  labels, Legend, Title, Axis, Tooltip, Series and Layout ([#106](https://github.com/eizedev/pivotkit/issues/106)). Tests open the
  level first; a choice is a menu item with `aria-checked`.
- Bars, lines and areas with more than 20 categories get a zoom slider. Display › Axis › Zoom slider
  › Off draws every category as before. A click on the legend changes the view, so Undo takes it
  back ([upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L471)).
- With `exportData` off, the default, the drill-down panel has no Export menu: no copy and no
  download of its rows. Set `drillDownExport` to keep it
  ([upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L669)).
- The row count under the result says "2,190 of 4,386 rows" when a filter leaves rows out. A host
  whose `labels` set `rowsCount` or add a language sets the new label `rowsFiltered` too
  ([upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L679)).

### Deprecated

- The theme token `--pk-knob` is unused: the chart's Display settings have no switch any more. It
  goes in 0.9.0 ([#106](https://github.com/eizedev/pivotkit/issues/106)).

### Added

- "+ Add" in each zone opens "Add to Rows" (or the zone's name): every field with its type and the
  field list's search. A field placed elsewhere shows its zone and moves. A pick that would change
  nothing is disabled with its reason. Values takes a field again, and Filters opens the field's
  filter first. The focus goes to the new chip, and a status region says what happened. Test ids:
  `add-field-<zone>`, `add-pick-<field>`, `zones-status`. New labels: `addField`, `addFieldTo`,
  `movedFrom`; the menu adds `addAlready`, `addMoves` and `addSecond`
  ([#581](https://github.com/eizedev/pivotkit/issues/581)).
- The `zones` prop (`"open"` or `"folded"`) sets whether the zones start open or folded. Without it,
  the report's height decides ([#580](https://github.com/eizedev/pivotkit/issues/580)).
- Chart settings › Layout folds the groups of Rows in the words of the fields: "Show each Country",
  "Show Region only". Table settings' Collapse all says what it keeps
  ([#580](https://github.com/eizedev/pivotkit/issues/580)).
- Theme tokens for the zones' section (`--pk-section-*`) and the tab shown (`--pk-tab-mark`)
  ([#580](https://github.com/eizedev/pivotkit/issues/580)).
- The data's date range before filters ("Data before filters: …"): in the footer next to the row count, and in a date
  field's "i". The title of a cyclic grouping such as "Month of year" in the table and the chart
  says which years it combines: "Date by month of year · 2023–2025 combined". With one year left,
  month and quarter items carry it ("Jan 2025"); weekday, hour and week say "· 2025 only" in the
  title. Exports keep the plain items and names.
  Group lists the data's range first and shows hints from the data, under "One item per period"
  and "Same period, years combined" ([#109](https://github.com/eizedev/pivotkit/issues/109)).
- A zoom slider under a long category axis, Display › Axis › Zoom slider (Automatic, On, Off). It
  works by mouse, touch and keyboard, and keeps its place when the chart is drawn again. The PNG
  image leaves it out ([#36](https://github.com/eizedev/pivotkit/issues/36)), ([#575](https://github.com/eizedev/pivotkit/issues/575)).
- A click on the legend hides or shows a series, or a slice. The view keeps it, a screen reader
  hears it, and Undo takes it back. Display › Series does the same by keyboard ([#36](https://github.com/eizedev/pivotkit/issues/36)).
- Display › Layout › Stacked to 100 % for stacked bars and areas of sums and counts. The tooltip
  shows each part's value and share, and the total of the values ([#36](https://github.com/eizedev/pivotkit/issues/36)).
- Export › **Copy chart image**: the chart as a PNG on the clipboard. `onExport` sees it first as
  `"copy-chart"` ([#54](https://github.com/eizedev/pivotkit/issues/54)).
- The `colorMap` prop: a fixed colour per series or slice name across charts, one colour or one per
  theme. Display › Series has a colour beside each series or slice, a view's own colour
  ([#54](https://github.com/eizedev/pivotkit/issues/54)).
- Display › Tooltip › Share in the tooltip: each value's share of the category's total, of a single
  series' total, or of a pie ([#54](https://github.com/eizedev/pivotkit/issues/54)).
- Display › **Reference lines** in the chart type menu, for bars, lines and areas: a level with
  **Average**, **Trend** and a **Target** (`chart.referenceLines`, [#48](https://github.com/eizedev/pivotkit/issues/48)).
  Its row says which lines are on. The level offers only the lines the chart can draw, with a note
  on the rest. The Target field reads "25%" as a share, with a hint for a value shown in percent.
  The tooltip names the lines at the category, and the chart's text alternative names each with
  its value.
- `labels.chartLines` and `labels.chartTrendSpan`: the reference lines in the chart's text
  alternative ("Reference lines: {lines}.", "from {from} to {to}"), and the token
  `--pk-chart-reference` for a target and the lines of a stack's total (default `--pk-muted`).
- Display › **Tooltip** in the chart type menu, for bars, lines and areas: **Automatic** or **All
  series** (`chart.tooltip`, [#106](https://github.com/eizedev/pivotkit/issues/106)). All series lists
  every series at the pointer's category, the hovered one first, its name in the strong weight.
- `labels.chartTotal`, the tooltip's "Total" line (German "Gesamt"), and `labels.chartMore`, the
  line for the series that do not fit ("+{count} more"), and `labels.chartMoreInTotal` for it when
  a total is shown ("+{count} more (in the total)").
- `--pk-tooltip-name-w` (default `12em`): the widest series name in the tooltip. A longer one ends
  in "…".

- `drillDownExport`: the drill-down panel's copy and download while `exportData` is off, with every
  column. Off by default.

### Changed

- Depends on `pivotkit-core` `^0.8.0` (was `^0.7.0`) and `pivotkit-report` `^0.4.0` (was `^0.3.0`): a host
  that also lists pivotkit-core updates both together, or it gets two copies.
- The open zones are shelves: each zone's title, "i" and "+ Add" at its left, its chips beside them.
  Shelves sit side by side while they fit and take a line of their own when they need it. The dashed
  drop outline shows only while something is dragged. On a phone, "+ Add" sits at the right end of
  the shelf's title row. A report with no field placed starts with its zones open, whatever its
  height, unless `zones` says otherwise. The empty report's steps and the empty zones' hints name
  "+ Add" too. A value that is in the view twice is "Sum of Revenue (2)" on its chip and in the
  table. New tokens: `--pk-shelf-gap`, `--pk-shelf-pad`,
  `--pk-shelf-min`, `--pk-chip-gap`, `--pk-chip-h`, `--pk-add-gap`, `--pk-add-hover`
  ([#581](https://github.com/eizedev/pivotkit/issues/581)).
- The chart's tooltip names the element under the pointer
  ([#376](https://github.com/eizedev/pivotkit/issues/376)):
  - A bar or a line point shows that series alone.
  - A segment of stacked bars, or a point of a stacked area, adds the sum of the stack's parts. A
    value that does not add up gets no total: only sums and counts do, and not when shown as a rank
    or a percent difference.
  - Between the elements it lists every series at the category. Between stacked bars it shows the
    total only.
  - A series without a value at the category is left out, not shown as an empty line.
  - Pie, donut and heatmap keep the tooltip of the slice or cell.
  - The tooltip stays inside the chart. When more series are there than fit, the last line says how
    many more there are.

- The drill-down panel's copy and download follow `exportData`. With it off, the panel shows the
  rows but offers no copy and no download ([#263](https://github.com/eizedev/pivotkit/issues/263)).
- pivotkit-core's ECharts option (`toEChartsOption`) loads with ECharts, from `pivotkit-core/chart`,
  not with the first load ([#546](https://github.com/eizedev/pivotkit/issues/546)).
- The row count under the result says how many of the data's rows the filters keep: "2,190 of 4,386
  rows", German "2.190 von 4.386 Zeilen". With nothing filtered it says "4,386 rows" ([#108](https://github.com/eizedev/pivotkit/issues/108)).
  Its words are pivotkit-core's `ROW_COUNT_TEXTS`, so the HTML report says the same ([#547](https://github.com/eizedev/pivotkit/issues/547)).

### Fixed

- The chart's tooltip names the element under the pointer after a redraw, and after the pointer
  left the chart in one move, such as a tap elsewhere. It listed every series instead
  ([#576](https://github.com/eizedev/pivotkit/issues/576)).
- On a touch screen, a menu's rows and its Back row are at least 44 px high (`--pk-target-touch`)
  on every level. They were 35 and 28 px ([#582](https://github.com/eizedev/pivotkit/issues/582)).
- Row labels, the field names above them and the value names keep their natural width, on one
  line, when the table fits the report. Only a table that would be wider than the report wraps them,
  between words first. Then the row labels share the room the value columns leave, not a fixed 40 %
  of the width. A word breaks only when it alone is wider than its column ([#584](https://github.com/eizedev/pivotkit/issues/584)).
- On a touch screen, the first tap on a bar, a point or a heatmap cell shows its tooltip. The second
  tap on it opens the rows behind it and calls `onCellClick`. The tooltip no longer stays over the
  panel, and the panel no longer closes right after it opens ([#538](https://github.com/eizedev/pivotkit/issues/538)).
- A heatmap whose `--pk-heat-low` or `--pk-heat-high` is in a form ECharts cannot mix, such as
  `oklch()` or `rgb()` with spaces, shows the host's colours instead of black cells. So do the HTML
  report and the SVG of the Export menu, whose table also takes an `oklch()` colour scale ([#386](https://github.com/eizedev/pivotkit/issues/386)).
- With a field on Columns, a pie's, a donut's and a heatmap's tooltip is titled by the value, not by
  the first column, from pivotkit-core ([#537](https://github.com/eizedev/pivotkit/issues/537)).
- A view's locale that the browser has no data for, such as `xx-XX`, is reported as unknown, and
  the report takes the `locale` prop. Such a `locale` prop takes `en-US` with a warning. Before,
  both took the machine's locale, from pivotkit-core ([#552](https://github.com/eizedev/pivotkit/issues/552)).
- Export → Source data is greyed out while the data have no rows, like the table's entries. It says
  "The data has no rows yet." ([#585](https://github.com/eizedev/pivotkit/issues/585)).
- A relative date filter that holds today no longer says that the days from today on have no data,
  while the data have no date after today. Data up to yesterday give "last 4 weeks (Oct 26,
  2026–Nov 22, 2026)", not a second part for the rest of the week. Days before today without rows
  are still named, also in a range with no data at all: "last 1 week (Nov 16, 2026 has no data)".
  A range wholly after today, and data with rows dated after today, name every day without data.
  The "Include the current …" checkbox and its count back from the latest record follow the same
  rule. The chip, its tooltip, the summary, the menu's first level and the Filter level's choices
  say the same ([#586](https://github.com/eizedev/pivotkit/issues/586)).
- "Table as CSV" in a locale whose own decimal mark is `٫` (`ar-EG`, `ar-SA`, `fa-IR`, `ur-IN`,
  `ps-AF` and others) writes the decimal mark the locale uses with Latin digits, from pivotkit-core:
  `9.6`, not `9٫6`, which parsers misread ([#478](https://github.com/eizedev/pivotkit/issues/478)).
- The chart's labels at small sizes, from pivotkit-core: slanted category names leave the plot its
  height, a donut's outside labels stay whole, the value at the end of a horizontal bar is not cut,
  and a heatmap names every row that has room ([#228](https://github.com/eizedev/pivotkit/issues/228), [#229](https://github.com/eizedev/pivotkit/issues/229), [#230](https://github.com/eizedev/pivotkit/issues/230),
  [#231](https://github.com/eizedev/pivotkit/issues/231)).
- The zones fold when they no longer fit the report's box, also when the box keeps its size. Longer
  texts in another language, more fields in Rows, a tip or a late stylesheet made them taller without
  a resize, and they stayed open over a squeezed result. Folded that way, they open again once they
  fit ([#93](https://github.com/eizedev/pivotkit/issues/93)).

## [0.7.0] - 2026-11-16

### Upgrading from 0.6

What a host checks; the [upgrade page](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L803) has the details.

- Export → HTML report carries the host's dark colours too. On a dark screen a colour scale's middle
  colour (`--pk-scale-mid`) is the one your dark theme sets, not the light one; without it the cells
  run halfway between the dark low and high colours ([upgrading](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1280)).
- A field's Filter level shows its rules in a single column as wide as the menu, in every browser.
  Tests or screenshots of that form take the new layout.
- pivotkit-core moves to `^0.7.0` and pivotkit-report to `^0.3.0` with it.

### Changed

- Depends on `pivotkit-core` `^0.7.0` (was `^0.6.1`) and `pivotkit-report` `^0.3.0` (was `^0.2.1`): a host
  that also lists pivotkit-core updates both together, or it gets two copies.

### Fixed

- The rules in a field's Filter level show in the WebKit of Playwright 1.65 (build 2388): the rule
  list stacked in a wrapping column got no size there, so a new rule's row and its value field could
  not be seen or used. The rules form is a single column as wide as the menu, each row with room for
  its value, in every browser. Whether a Safari release shows the same fault was not checked
  ([#474](https://github.com/eizedev/pivotkit/issues/474)).
- Export → HTML report carries the host's dark colours too (pivotkit-report's `darkTokens`), read
  from the report's dark theme whichever theme it shows: a reader on a dark screen sees the host's
  dark design, not pivotkit's default dark colours. Paper and a print stay light. The report's
  `--pk-scale-mid` on a dark screen is the one your dark theme resolves (pivotkit-report no longer
  takes the light one there) ([#385](https://github.com/eizedev/pivotkit/issues/385)).
- Print or save as PDF opens the print dialog in the click itself: the Export menu makes the print
  frame ready when it opens, and the report's modules load when Print is pointed at or focused. A
  page hidden while it printed (it gets no animation frame) did not print at all. Safari still asks
  "This webpage is trying to print" after a cancelled print dialog: that is Safari's own rule
  ([print or save as PDF](https://pivotkit.eize.dev/use/export/)) ([#210](https://github.com/eizedev/pivotkit/issues/210)).
- A second click on a menu's button closes the menu in Safari and other WebKit browsers, as in the
  others: the toolbar's menus (Export, Views, Data, Start over, More) and a field's chip menu. WebKit
  does not focus a clicked button, so the press moved the focus out of the menu, which closed it,
  and the click opened it again ([#393](https://github.com/eizedev/pivotkit/issues/393)).
- `import "pivotkit-react/styles.css"` compiles in a strict TypeScript project without a bundler's
  CSS types: the stylesheet ships its own declaration (`styles.css.d.ts`, the `types` condition of
  its export); TypeScript answered TS2882 before
  ([#165](https://github.com/eizedev/pivotkit/issues/165)).

## [0.6.1] - 2026-11-14

### Added

- `exportData={{ columns: [...] }}`: Source data and the drill-down's copies and files hold only
  those columns, in that order (matched case-insensitively, derived fields never). A name the data
  lacks is left out and said once in the console; with no column left, or `columns` that is no list
  (said once too), Source data and the drill-down's Export menu are off; an `exportData` of another
  shape is off, as `false` ([#259](https://github.com/eizedev/pivotkit/issues/259)).

### Changed

- Source data as CSV is built in pieces of whole lines (pivotkit-core's `dataToCsvParts`), so the
  browser holds about twice the file's size while it is made, not about five times
  ([#260](https://github.com/eizedev/pivotkit/issues/260)).

### Fixed

- Filter level: Years combined (its year buttons, "The table shows … only" and the summary) writes a
  year before 1 AD as the table does ("5 BC", not "-4"); the reference date's field shows and takes a
  day after 9999 ("+010000-01-01" was cut off and could not be typed), and whether a quick choice
  reaches the data compares days, not their text, for years with a sign
  ([#351](https://github.com/eizedev/pivotkit/issues/351)).
- An open menu no longer moves when its own content is scrolled: a click on a control reached by
  scrolling (Rolling under More choices of a date's quick choices) could land beside it when the
  menu was placed again between the press and the release. A menu whose content grew while it was
  already as tall as its room is placed again in the next frame instead
  ([#222](https://github.com/eizedev/pivotkit/issues/222)).
- A workbook whose shared strings and formats reach `limits.importCells` is said as "more than …
  different texts and formats" (`labels.dataImport.workbookCells`), chosen by the reader's
  `details.what`, not as "values (rows x columns)", which stays for a table's own extent
  ([#325](https://github.com/eizedev/pivotkit/issues/325)).
- Filter level: a rule's × clicked while its value still waits to apply (a moment after typing)
  takes the rule away; before, the field's blur applied the value and the click was lost. What waits
  in a removed row applies nothing ([#320](https://github.com/eizedev/pivotkit/issues/320)).
- Filter level: emptying the value of a rule on the item or on its total takes the rule off, as
  emptying the text of a rule on the name does; its row stays, says "Applies once it is complete."
  and applies again with the next value, in its place among the rules. Before, the field looked empty
  while the previous rule kept filtering ([#244](https://github.com/eizedev/pivotkit/issues/244)).
- Filter level: a rule added while the text or number of a new rule still waits to apply is a row of
  its own; the comparison and the value chosen next no longer change the first rule. The add buttons
  keep the focus in the field until the click, and a new row not yet complete stays in its place when
  another one is added ([#245](https://github.com/eizedev/pivotkit/issues/245)).
- Filter level: a click on a date's quick choice (All, This, Last, …) focuses it in Safari too, as
  Top items' choices do; both use one radio button that takes the focus on a click
  ([#203](https://github.com/eizedev/pivotkit/issues/203)).
- A saved view that reads another sheet of the loaded workbook no longer loads that sheet unseen when
  the reader has notes on it (a used range, values not read, columns renamed): the preview stays
  open with the notes and a line naming the view that needs the sheet, and **Load data** loads the
  sheet and opens the view. Another sheet picked in that preview does not load by itself, and loaded
  it does not open the view; a note says so
  ([#274](https://github.com/eizedev/pivotkit/issues/274)). Browser tests cover Cancel, a host's
  refusal, another file dropped during the read and a sheet without rows
  ([#277](https://github.com/eizedev/pivotkit/issues/277)).
- A controlled report whose host does not pass its views back (it rejects or ignores
  `onViewChange`) keeps at most 100 of the views it told the host waiting, the newest ones, instead
  of one more with every change ([#204](https://github.com/eizedev/pivotkit/issues/204)).
- The dashed rule between the parts of a menu's group (the chart's Display: Value labels, Legend,
  Title) uses `--pk-rule`, 3:1 against the menu as the rule between groups, instead of `--pk-border`
  (about 1.3:1) ([#205](https://github.com/eizedev/pivotkit/issues/205)).
- The filter's texts and Years combined read and write years before 0 and after 9999 (signed ISO
  days), compare such days in time order, and write years before 1 AD as the table does ("2 BC");
  Years combined keeps the first and last year a `Date` holds as far as it holds
  ([#349](https://github.com/eizedev/pivotkit/issues/349)).
- The import UI takes a plugin's table as pivotkit-core's `readFile` completes it; its own
  `completeTable` is gone ([#130](https://github.com/eizedev/pivotkit/issues/130)).

## [0.6.0] - 2026-11-14

### Upgrading from 0.5

What a host checks; the [upgrade page](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1490) has the details.

- Export → **CSV file (.csv)** is called **Table as CSV (.csv)** (German **Tabelle als CSV (.csv)**);
  its label key `exportCsv` and its `onExport` kind `"csv"` stay. Tests or screenshots that look for
  the old text take the new one.
- `exportData` (Export → Source data) is new and off by default.
- pivotkit-core moves to `^0.6.0` with it.

### Added

- `onSaveTemplate(name, view, { scope, source })` and `onPublishTemplate(name, view, { source })`
  get the data shown as a view file names it (`{ id, name, params }`, `null` without a source id),
  so a host that keeps views can keep a workbook's sheet with them; Publish of a view file or of a
  view of the browser store made for other data gives that data ([#252](https://github.com/eizedev/pivotkit/issues/252)).
- `exportData` (default `false`): the Export menu's last group **Source data** with **All rows as CSV
  (.csv)** and **All rows as JSON (.json)**: every row of the data shown, every column except derived
  fields, under the fields' own names, values not formatted (`<fileName>-data.csv`,
  `<fileName>-data.json`; `onExport` kinds `"data-csv"`, `"data-json"`). With the view file of
  Download view, `pivotkit render` makes the report again. It holds what the report holds, also
  columns no view places, so it is off unless the host turns it on ([Security, Source data](https://pivotkit.eize.dev/security/#source-data)).

### Changed

- The identifier rule of the field list (`isIdentifierName`), the names of groupings and a loaded
  file's source id come from pivotkit-core; nothing changes in the report ([#253](https://github.com/eizedev/pivotkit/issues/253)).
- Export → **CSV file (.csv)** is called **Table as CSV (.csv)** (German **Tabelle als CSV (.csv)**),
  and its "i" says it is the table, not the rows behind it; its `kind` stays `"csv"`.
- Depends on `pivotkit-core` `^0.6.0` (was `^0.5.0`) and `pivotkit-report` `^0.2.0` (was `^0.1.0`): a host
  that also lists pivotkit-core updates both together, or it gets two copies.

### Fixed

- A view made on a sheet of a loaded workbook other than the first opens on that sheet again after
  the same workbook is loaded anew: views saved, downloaded and linked from a workbook's sheet name it
  in `source.params.sheet`; while a workbook is shown, Views lists the views of its other sheets with
  "Sheet “…”" next to them, and opening one (or such a view file) reads that sheet of the file again
  (a step Undo takes back) before the view is shown. The browser store keeps a view of a name per
  sheet. A view whose sheet the workbook does not have says so ([#252](https://github.com/eizedev/pivotkit/issues/252)).
- A rule on the name whose text is emptied (select all and delete, the field's ×, or only spaces)
  no longer keeps filtering by its last text while the field looks empty: the rule leaves the view
  a moment later, its row stays as a rule not yet complete, and a new text applies it again in its
  place among the rules, with its blank items kept as before ([#159](https://github.com/eizedev/pivotkit/issues/159)).

## [0.5.0] - 2026-11-13

### Upgrading from 0.4

What a host checks; the [upgrade page](https://github.com/eizedev/pivotkit/blob/5e36b19f07b8c9cff75a14c57316576d8dd9d50b/docs/getting-started/upgrading.md?plain=1#L1554) has the details.

- **Breaking:** views, view files and links are written in format version 2; pivotkit 0.4 refuses
  them as newer. Version 1 loads with the same result.
- **Breaking:** dark colours of a host go on `.pk-root[data-pk-theme="dark"]`, not on an attribute of
  the page (`html[data-theme="dark"] .pk-root`): the Excel export and the HTML report read the light
  theme by showing it on the report for a moment, and a rule on the page's attribute would put the
  dark colours into the file.
- **Breaking:** a page with an import map maps `pivotkit-report` and `pivotkit-core/chart`.
- The colour scale's default is blue; red, yellow, green come back with `--pk-scale-low: #f8696b`,
  `--pk-scale-mid: #ffeb84`, `--pk-scale-high: #63be7b` (dark: `#c2413f`, `#b39a2e`, `#3f9a5c`).
  `--pk-scale-mid` is no longer set.
- The label key `filter` is removed (a host's text for it is ignored).
- The font weights 550 and 650 are 600 (`--pk-weight-strong`).
- The chart's text is 14 px, not 12 px.
- Column subtotals are off by default: a start view or template without `totals.colSubtotals` adds
  `totals: { colSubtotals: true }` to keep them.

### Changed

- Depends on `pivotkit-core` `^0.5.0` (was `^0.4.0`): a host updates both together, or it gets
  two copies of pivotkit-core.
- The chart's axes, legend and labels are 14 px or more (`--pk-chart-text-size`, by default
  `var(--pk-small)`), not ECharts' 12 px; the labels are laid out for that size ([#221](https://github.com/eizedev/pivotkit/issues/221)).
- Export → HTML report takes the report's font size (`--pk-font-size` and `--pk-small` in px, so a
  report on a 16 px page writes a 16 px file) and a host's `--pk-report-title-size`,
  `--pk-print-size` and `--pk-print-small` ([#220](https://github.com/eizedev/pivotkit/issues/220)).
- A colour scale in the theme's colours runs from light to strong blue (`--pk-scale-low` and
  `--pk-scale-high` are `var(--pk-heat-low)` and `var(--pk-heat-high)`, the heatmap's colours), not
  from red over yellow to green: it says "more", not "good" or "bad". `--pk-scale-mid` is no longer
  set; a host that sets it gets a three-colour scale ([#212](https://github.com/eizedev/pivotkit/issues/212)).
- The chart's plan, its colours from the tokens and its marks are pivotkit-core's (`chartPlan`,
  `chartThemeFrom`, `pivotkit-core/chart`), so an SVG and a printed report of pivotkit-report draw
  the same chart; the report looks the same. A host page with an import map adds
  `pivotkit-core/chart` next to `pivotkit-core/export`, and `pivotkit-report` (a dependency, loaded on
  the first HTML report, SVG or print of the Export menu) ([#165](https://github.com/eizedev/pivotkit/issues/165)).
- The table follows pivotkit-core's totals ([#155](https://github.com/eizedev/pivotkit/issues/155), [#156](https://github.com/eizedev/pivotkit/issues/156)): column subtotals off in a new report,
  no empty column and no total rows for fields in Rows without a value, no subtotal for a group of
  one item (its arrow stays). Labels without a value column next to them take up to 85 % of the
  report's width instead of 40 %, so a name on a phone is not broken inside a word.
- A subtotal column is set apart from its group: a line before it (`--pk-border-strong`) and a
  slightly darker `--pk-total` (light `#eef1f5`, dark `#21252d`; text on it 14.9:1 and 12.8:1, the
  muted header text 5.4:1 and 6.6:1), and its header's tooltip says what it adds up ([#156](https://github.com/eizedev/pivotkit/issues/156)).
- Options: a total switch that changes nothing is disabled without a tick; every total also needs a
  field in Values ("Needs a field in Values.", `needsValue`). The explanations of the subtotals say
  "subtotal", name a subtotal's label ("North Total") and say that a group of one item has none ([#156](https://github.com/eizedev/pivotkit/issues/156)).
- The npm description names views as JSON files, as the README and the docs do, instead of templates
  ([#191](https://github.com/eizedev/pivotkit/issues/191)).
- npm keywords `pivot-grid`, `pivottable` and `excel-export`, the terms people search for ([#172](https://github.com/eizedev/pivotkit/issues/172)).
- The report reads and writes pivotkit-core's view version 2 ([#165](https://github.com/eizedev/pivotkit/issues/165)):
  the picks of a field are an `in` filter with `not: true` and `blanks`, a rule on the names a `text`
  filter (case and runs of whitespace ignored, `on: "label"` for a field that is not text), "is not",
  "does not contain" and "is not between" the positive operator with `not: true`. Views of version 1
  (stored, shared, the host's) load with the same result. A rule the menus have no word for (a
  loaded view's "is not greater than") is said as "not (…)".
- A relative range the quick choices do not write (a loaded view's hours, or a second range of a
  field) says what it keeps in words, in English and German, and stays as it is: its row in the
  Filter level can only be removed.
- A comparison of dates by another precision (a loaded view's) says its unit ("Feb 2026", "from Q2
  2026") and stays as it is.
- The view files and links the report writes are of format version 2, with the `$schema`
  `https://pivotkit.eize.dev/schema/view-file-2.json` by default; files and links of version 1 load as
  before. The link's place in the fragment is pivotkit-core's (`linkFragment`, `withLinkFragment`).
- A view read from a link, a file, pasted JSON or the tab's storage keeps at most 50 filters and is
  at most 1,000,000 characters long (pivotkit-core's `outsideLimits`), or the host's lower limits.
- The field list's menu has one entry for filtering, **Add to Filters**, instead of two that did almost
  the same ([#157](https://github.com/eizedev/pivotkit/issues/157)): it opens the field's filter at
  once, **Apply** puts the field into Filters with the choice, **Cancel** places nothing. A field on
  Rows or Columns moves to Filters on Apply; a field in Filters opens its filter. "Filter…" is gone,
  and with it the label `filter` (a host's text for it is ignored).

### Added

- The token `--pk-chart-text-size`: the chart's text but the title, resolved to px like
  `--pk-chart-title-size`; it reaches the PNG, the SVG and the HTML report too ([#221](https://github.com/eizedev/pivotkit/issues/221)).
- Corners, the code font, the focus ring and the chart's title and marks as tokens ([#216](https://github.com/eizedev/pivotkit/issues/216)):
  `--pk-radius-xs`, `--pk-radius-mark` and `--pk-radius-icon` (4, 5 and 6 px, four, five and six
  sevenths of `--pk-radius-sm`, so a host that sets `--pk-radius-sm` changes them too),
  `--pk-radius-card` (8 px, the chart's tooltip), `--pk-radius-chart` (the chart's bars and slices,
  `var(--pk-radius-xs)`), `--pk-font-mono` (the JSON text field), `--pk-chart-title-size`
  (`max(16px, var(--pk-font-size))`: 16 px as before up to a 16 px font, as large as the report's text
  above it), `--pk-focus-width` and `--pk-focus-offset` (2 px), `--pk-glow-width` (3 px, the soft ring
  of a focused text field and of a zone a field is dragged over) and `--pk-ring-width` (2 px, the
  inset rings). The report looks the same with the defaults. The chart resolves its title size and
  corners to px, so a host may write them in `em` or `calc()`. A test fails on a corner radius, a
  font family or a ring width written outside the token blocks, and on a radius or a title size set
  from code.
- Font weights as tokens ([#201](https://github.com/eizedev/pivotkit/issues/201)):
  `--pk-weight-normal` (400), `--pk-weight-medium` (500), `--pk-weight-strong` (600) and
  `--pk-weight-bold` (700), documented in Theming. Every rule uses them, the chart's tooltip, title
  and group labels too, so a host whose font looks too heavy or too light sets four tokens instead of
  overriding selectors. The weights 550 (field chips, the drill-down's path) and 650 (titles, table
  headers) are now 600, to keep the scale at four steps; a font without those faces drew them as 600
  or 700 anyway. The HTML report and print take the report's weights along, in the dark theme too
  (its colours only in the light theme, as before). A test fails on a colour or font weight written
  outside the token blocks.
- Export → "HTML report (.html)", "Chart image (.svg)" and a group "Print" with "Print or save as
  PDF…": the table as it is shown (and the chart when it is shown) as a page that opens anywhere and
  prints well, the chart as SVG, and the same report in the browser's print dialog, from a sandboxed
  frame a strict Content-Security-Policy allows. `onExport` gets the kinds `html`, `svg` and `print`
  (with the report's HTML; `false` prints nothing). pivotkit-report is a new dependency, loaded on the
  first of these exports ([#165](https://github.com/eizedev/pivotkit/issues/165)).
- The tip `colSubtotals`: while a Total column shows (column subtotals on, two or more fields in
  Columns, a value, an open column group of two or more items), it says that a Total column adds up the group before it, with the button **Hide column subtotals** ([#156](https://github.com/eizedev/pivotkit/issues/156)).
- The prop `importLimits` ([#169](https://github.com/eizedev/pivotkit/issues/169)): the limits a file
  loaded with `allowImport` is read and shown with, merged key by key over `limits`. The host's data
  keeps `limits`, so a host can keep uploads small (`importLimits={{ rows: 1000 }}`) without capping
  its own data. Without it a file has `limits`, as before. A key of `importLimits` is not capped by
  `limits`, so a file may also get more. Compared by value, as `limits`.
- The Filter level edits what view version 2 can say:
  - A rule on the name offers "does not begin with" and "does not end with".
  - **Also keep items without a value (N rows)** under the rules, for a field with blank items and a
    rule on its items or a quick choice: every such rule keeps the blank items (`blanks: "include"`),
    a new rule too; off, none does. Only the blanks stay a pick: Select none, then "(blank)".
  - A date's quick choices count in a unit: **This [unit]** (the units whose current period has
    data) and **Last [N] [unit]**, with **Include the current <unit>** under it while it is set;
    **More choices**, folded: **Next [N] [unit]**, **Before the last [N] [unit]** and **Rolling
    instead of whole calendar periods**. No unit is finer than the grouping (by month: months,
    quarters, years; a date or by day: days and weeks too). Last keeps its count when the unit
    changes while it reaches the data. **Counted back from** offers the first record and a date of
    your own as well; it stands under the choices when the data end before the current period or it
    is not today, else among More choices. A date being typed keeps the last whole date for the
    ranges and says so; left incomplete, the field shows that date again. When Last's current period
    has no data, **Count back from the latest record (date) instead** under it does that in one
    click. A loaded view's next, this, before, rolling, quarter or week range is its quick choice,
    editable there.
  - **Top items**: **Also show items with the same value as the last one** while a top is set
    (`ties: "all"`); another count or measure keeps it. Under it the level says how many items
    show ("7 items shown"), or, for a field below another on its axis, that a group can show more.
  - The menu's search finds the rule on the name by its operators ("does not begin with").
  Texts in English and German. The chip says a range of quarters, weeks or this period by its
  periods ("this quarter (Q4 2026)", "last 3 months, current period excluded (Aug–Oct 2026)"); a
  rolling range counted from a date says its days, not midnight as a time. The unit selects of the
  quick choices are named after their choice ("Unit of “Last …”") and as high as the count beside
  them. In German, a range counted from the latest or first record says "Datensatz", as the menu
  does.
- The warning about a view's unused parts says when a filter's item is in the data in another case
  (“north”, but “North”), and names a key inside a part of the view by itself. It says when an item
  is longer than 10,000 characters, and how many more problems it does not list.

### Fixed

- The warning about unused view parts keeps the view's or host's locale when the pivot fails
  (including the work and group limits), and falls back to English for an invalid locale
  ([#162](https://github.com/eizedev/pivotkit/pull/162)).
- A workbook and an HTML report exported from the dark theme carry the host's light colours
  (`--pk-scale-*`, `--pk-heat-*`, `--pk-chart-1` and the rest of the light theme): the report reads
  its light theme for the export, without a transition or a frame in between, also inside
  pivotkit-element. Before, they got pivotkit-core's and pivotkit-report's defaults. The HTML report
  takes a host's `--pk-scale-mid` too ([#217](https://github.com/eizedev/pivotkit/issues/217)).
- A change made while a controlled host is still passing back an earlier view (a host whose view
  goes through its server) builds on the report's own history, also when some of the earlier views
  have come back in between: Undo takes back the user's steps one by one and records no "change
  from outside" ([#141](https://github.com/eizedev/pivotkit/issues/141)).
- The Excel export writes a colour scale and data bars in the theme's colours the report resolves
  from its tokens (`--pk-scale-low`, `--pk-scale-mid`, `--pk-scale-high`, `--pk-chart-1`), so a
  theme of the host's carries over; a dark report writes the light theme's colours. Before, the
  workbook always had Excel's red, yellow, green ([#212](https://github.com/eizedev/pivotkit/issues/212)).
- The explanation of an "i" inside a menu (Copy table in Export, a total in Options) is drawn above
  the menu; at the window's right edge the menu in the browser's top layer covered it ([#213](https://github.com/eizedev/pivotkit/issues/213)).
- A description shown on hover of an "i" stays while the pointer is on its way from the "i" to it
  (beside the "i" towards a description moved aside to stay in the window, or in the gap between
  them) for up to one and a half seconds, so a slow move gets there; a pointer that took more than a
  quarter of a second there closed it ([#213](https://github.com/eizedev/pivotkit/issues/213)).
- A choice clicked in a field's Top items level keeps the focus, also in Safari, where a click does
  not focus a radio button ([#119](https://github.com/eizedev/pivotkit/issues/119)).
- The rule between a menu's groups had 1.3:1 contrast in the light theme and 1.2:1 in the dark one,
  and in More, whose groups have no titles, it is the only thing that tells them apart. It is drawn
  in the new token `--pk-rule`, 3:1 against the menu in both themes
  ([#128](https://github.com/eizedev/pivotkit/issues/128)).
- An open menu or popover follows its anchor when the anchor moves or changes size while it is open
  (the zones' open animation, a transition of the host page)
  ([#120](https://github.com/eizedev/pivotkit/issues/120)).
- A delayed popover autofocus frame no longer steals focus from a control already in use
  ([#139](https://github.com/eizedev/pivotkit/issues/139)).
- Outside pie and donut labels appear on the first draw, including their chosen values
  ([#103](https://github.com/eizedev/pivotkit/issues/103)).
- The menus' text actions drew as plain text in the text colour, so they did not look clickable:
  **Back**, **Reset filter**, **Clear**, **Remove**, **change it above**, **Select all**, **Select
  none**, **Only** and **Swap rows and columns** are in the accent colour and semibold (Back at the
  size of the text around it, the others at the small size); Reset filter, Clear, Remove and Swap
  are greyed out while they would change nothing. A status note's **Undo** is semibold in a tint of
  the accent that reads on the note. The reset that gives buttons and fields the report's font and
  colour had outranked these styles; it no longer does, so the other controls look as designed too:
  the icon buttons (×, "i", a field's menu, a tip's ×, a table row's expand arrow) and the folding
  lines of the Filter level (More choices, the items left out by the rules) are muted until hovered,
  a chip's name is semibold, the folded field list's **Fields** button is bold, the link **Skip to
  the toolbar** (shown only while it has the keyboard focus) is in the accent colour and semibold,
  and the folded layout line is at the small size. A field's menu button is
  no longer faded on top of that, so it keeps 3:1. Text fields and selects keep the report's font
  ([#193](https://github.com/eizedev/pivotkit/issues/193)).
- The Filter level's **Count back from the latest record (…) instead** looked like a note, not like
  something to click: it is a small button as the level's **Compare** buttons (a border, an icon
  before its words, at least 24 px high, its text wrapping inside it at a narrow width)
  ([#179](https://github.com/eizedev/pivotkit/issues/179)).
- The note of a file over a limit named the file twice (`big.csv could not be loaded: "big.csv" has
  more than …`) and only `limits.*` as what a host raises, although `importLimits` may set the limit.
  It says the limit in the report's language (English, German), with its key in brackets, and that a
  host can raise this limit: "big.csv could not be loaded: it has more than 1,000 rows (limits.rows):
  load a smaller extract of it, or a host can raise this limit"; other errors of a reader lose the
  file's name in front in both of its forms ([#185](https://github.com/eizedev/pivotkit/issues/185)).
- A workbook over pivotkit-xlsx's limits `archiveEntries` or `unpackedBytes` is said in the report's
  language too ("book.xlsx could not be loaded: it has more than 524,288,000 bytes unpacked
  (limits.unpackedBytes): …"), with the words in `labels.dataImport.limitWhat`; it showed
  pivotkit-xlsx's English message ([#239](https://github.com/eizedev/pivotkit/issues/239)).
- A rule on the names ("begins with “ACTIVE DIRECTORY”") keeps the items whose names hold a no-break
  space or other whitespace, and a space typed at the end does not matter
  ([#159](https://github.com/eizedev/pivotkit/issues/159)).
- The search of a field's item list and of a grouping's item picker finds an item whose label holds
  a no-break space or another run of whitespace when a plain space is typed, and ignores spaces
  typed at the ends ([#159](https://github.com/eizedev/pivotkit/issues/159)). Both searches fold
  text with pivotkit-core's `foldText`.

## [0.4.0] - 2026-11-11

### Added

- Loading data in the browser ([#44](https://github.com/eizedev/pivotkit/issues/44)), with the new
  prop `allowImport` (off by default): a **Data** button before Views (under More on a narrow report)
  with the data source (name, rows × columns), **Load data…** and **Back to original data**; a file
  dropped onto the report, with an overlay while it is dragged; a preview before the data is
  replaced: the sheet of a workbook, the first rows, a type per column (Text, Number, Date, Yes/No),
  the readers' notes, progress and **Cancel** while it reads, Escape to cancel. A file that cannot be
  read keeps the data and says why with the reader's message. Loading is a step of the undo history
  (Undo and Redo move between the data sets with their own views, up to three kept); a dot on Data
  and a line under the result name the file while its data is shown. The empty report offers to load a
  file ("Load data to start" without data). Texts in English and German (`labels.dataImport`).
- `plugins`: reader plugins of `pivotkit-core/import` (pivotkit-xlsx for Excel workbooks);
  `onDataLoad`: every change of the data shown (`cause` "load", "original", "undo", "redo"; returning
  `false` refuses a file); `importWorker`: a module worker (the new entry `pivotkit-react/import-worker`)
  that reads CSV and JSON off the page, with the page as the fallback.
- While a file's data is shown the report's source is the file's: its name and the first 16 hex digits
  of the SHA-256 of its name and column names, so the browser store keeps views per file.
- A report mounted again by its host ([#131](https://github.com/eizedev/pivotkit/issues/131)), as
  PowerShell Universal does on its light/dark switch and on `Sync-UDElement`, shows the loaded file
  again with its view and its undo steps, when it has the same `storageKey` and the host's data is
  the same (`dataKey`, else its columns, and `source`). Kept in the page's memory only, never in
  browser storage, for up to four reports; let go when the host's data is shown again. `onDataLoad`
  hears it as `cause` "restore".
- `data` takes columnar data (`{ columns, types, data }`), as pivotkit-core's `encode` does.
- The import UI is a file of its own, `dist/import-ui.js` (with `pivotkit-core/import`, which this
  release needs from pivotkit-core), loaded on its first use; the first load keeps the Data button and
  the drop handler.

- Identifier fields ([#113](https://github.com/eizedev/pivotkit/issues/113)): a number field of whole numbers whose name ends in the word ID, Nr,
  No, Number, Key or "#" ("ID", "CustomerId", "customer_id", "Order No", "Serial #", "userID2", "ID
  (Asset)"; not "Paid", "UUID" or "Number of items"), for which
  `fieldDefaults` sets none of `agg`, `format` and `drillFormat`, is counted when it is added to
  Values (from the field list, by a drag or by Move to; Sum stays a choice) and shows its numbers as
  they are in the drill-down (27000, not 27,000). Any of the three entries overrides it.
- The token `--pk-layer-z` (default `50`): the z-index of the layer of menus, sheets and popups in a
  browser without the Popover API ([#111](https://github.com/eizedev/pivotkit/issues/111)).
- The host's own view (`view`, else the first `defaultView`) is warned about like a loaded view when
  the data cannot use parts of it, once per distinct view, not while `loading` ([#83](https://github.com/eizedev/pivotkit/issues/83)).

### Changed

- UI: **Start over** in the toolbar, a menu button after Undo and Redo, replaces the Reset button. It
  holds **Reset** ("Back to the start view. Your data stays.") and **New, empty report** ("No fields.
  Undo brings it back. Your data stays."), each greyed out with its reason ("Already at the start
  view.", "The report is empty already."); Reset is also off when the start view is the empty report
  ("The start view is empty: use New, empty report."). When both are off, Start over itself is off
  (focusable, `aria-disabled`, with the reason "The report is empty already." as its description
  and tooltip). Enter, Space or the down arrow opens it. In
  More, Reset and New are entries of their own. The test id `reset` is now Reset's entry in that menu
  (`start-over` is the button; `new-report` and `more-new-report` New's), so a host's test that
  clicked `reset` opens Start over first. New labels `startOver`, `resetAlready`, `resetStartEmpty`,
  `newHint`; `resetHint` is the new longer text; `newAlready` is a first-load text now
  ([#88](https://github.com/eizedev/pivotkit/issues/88)).
- UI: the Views menu holds what persists, in four groups: This view (Save, Save as…), Shared views,
  My views, Share this view (Copy link, Copy view as JSON, Download view, Open view file…), with no
  Share level in between. "New, empty report" left it for Start over; "Load view…" reads "Open view
  file…" (the label `loadView`; German "Ansichtsdatei öffnen…"), its level "Views › Open view file".
  The labels `share` and `settingInfo.newReport` are gone.
- UI: every menu draws its groups alike: each group's title in bold, as Export's, with a rule between
  one group and the next (Options, Views, the chart type, More, a chip menu's levels such as "More
  statistics"); More has rules only; the chart's Display parts its own groups (Value labels, Legend,
  Title, ...) with a dashed rule, each a named group for a screen reader. One component draws them
  (`Group` in popover.jsx) ([#105](https://github.com/eizedev/pivotkit/issues/105)).
- An item of a toolbar menu (Start over, More) that is greyed out stays reachable with the arrow keys
  (`aria-disabled`), so a screen reader hears its reason.
- Reset's note "Back to the start view" has **Undo**, as New's has. In More, a letter jumps to the
  next entry that starts with it, as in the other menus, and Layout is a checkbox item
  (`menuitemcheckbox`), not one of a set of choices.

### Fixed

- A loaded file shown again after a new mount lost its view when the host mounted the report twice in
  a row (PowerShell Universal's `Sync-UDElement`, two mounts within about 30 ms) or mounted it again
  before it passed back a view it was told: the report now starts on the kept view history at once,
  and keeps the view it told a host that controls the view, not the host's view from before
  ([#135](https://github.com/eizedev/pivotkit/issues/135)).
- Toolbar buttons moved into More although the free room would hold some of them (a report about
  1,000 px wide showed Reset, Layout and Options in More next to a wide gap). A button moves now only
  when the room left cannot hold it: the room is measured with the texts of the report's language
  (not the longest of every language), and a button that fits stays even when one before it in the
  order had to go. The chart type keeps the room of its longest type, so picking one never moves a
  button, and while a toolbar menu is open nothing moves (a language change keeps the menu, its
  button and its focus). The order is Layout, Options, the chart type, then Start over (where New is) and Views
  last; More lists them in groups
  ([#88](https://github.com/eizedev/pivotkit/issues/88)).
- Menus, bottom sheets and "i" popups opened by a click open in the browser's top layer
  (`popover="manual"`; a description shown on hover stays in the report's layer): a host's
  fixed navigation above z-index 50 (PowerShell Universal's drawer at 1200) no longer covers the left
  of a sheet or an "About" popup at 800 px or less ([#111](https://github.com/eizedev/pivotkit/issues/111)). They stay in the report's DOM, so its
  tokens and the web component's shadow styles apply; Tab inside them is moved by the report (WebKit
  left a top-layer popover for the page's body), past the last control a popover closes and the
  focus goes back to its button.
- A large table scrolls in one box: the screen reader texts of empty cells no longer made the result
  area scroll as well, with two scroll bars side by side ([#112](https://github.com/eizedev/pivotkit/issues/112)).
- A virtual table's row label column (300 rows or more) keeps its width while the table scrolls:
  measured per view and data over its 50 longest labels in the table's own font (again when the font,
  its size or a web font changes), at most 28em, a longer label cut with "…" and whole in its tooltip
  ([#110](https://github.com/eizedev/pivotkit/issues/110), [#121](https://github.com/eizedev/pivotkit/issues/121)).
- Tab in a bottom sheet: one Tab from a chip menu's first level closes it and moves on from its chip;
  a level with fields keeps Tab inside the sheet (Chromium let it out to the page). One definition of
  a Tab stop for every layer (`tabStops`).
- Field names in the field list break between words only; a word too long for its line ends in "…"
  ([#114](https://github.com/eizedev/pivotkit/issues/114)). The field list is wider (`--pk-panel-w`
  288 px, at most 284 px on a medium report; it was 268 and 244) and a field's menu button takes the
  least room a control may (24 px), so a name of up to about 16 characters fits next to its zone mark.
- A description opened on a narrow report is a bottom sheet as wide as the window, not a 320 px box.
- Every `input`, `select` and `textarea` has a `name` of its own report (unique also across two web
  components on a page) and a label; Chrome listed them as form fields without an id or name
  ([#115](https://github.com/eizedev/pivotkit/issues/115)).
- A line of the warning about a view's unused parts goes once its part of the view is changed by
  hand, and comes back with Undo ([#82](https://github.com/eizedev/pivotkit/issues/82)).
- A modal layer (the file preview, the drill-down, the field drawer) whose first frame comes late
  (WebKit) no longer takes the focus back from a control inside it: **Load data** keeps the focus once
  the first rows are read, and the sheet list keeps it after a sheet over the limits
  ([#136](https://github.com/eizedev/pivotkit/issues/136)).

## [0.3.0] - 2026-11-09

### Added

- The Filter level rebuilt. A summary card that stays in view: what the table shows of the field in
  bold ("3 of 12 months shown", "Nothing shown" in red), why the rest does not, each reason with its
  count ("9 left out by your picks", "24 outside last 2 years (2025; 2026 has no data)", "11 left out
  by the rule"), with nothing shown the one reason and the nearest totals ("No month has a total
  Average of Mean °C that is greater than 25 – the totals go from 13.4 (Jan) to 22.2 (Jul)."), the
  rows and the data's dates; **Reset filter**. Three sections that fold, with their state on the
  header and Clear or Remove beside it: **Quick choices** (a date along the time line only; only the
  choices that keep a row, each with the data's share of its days and its rows, a line naming the
  ones not offered, counts that start where the data end, Last [N] days for a date field, and
  **Counted back from** today or the latest record when the data end before the current period, saved
  as the filter's `anchor`), **Years combined** instead for a grouping that repeats every year (a
  toggle per year of the data, written as whole-year comparisons on the dates), **Pick items** (the
  items a rule leaves out in a folded tail group, their ticks kept) and **Rules** (an "i" per rule
  with what it compares and an example - the total's names its Grand Total scope -, a line under
  each with what it keeps, the quick choice among them as a line to read, not a rule; a searchable
  list instead of a native select for a grouping with more than twelve items). The first rule or
  quick choice opens Rules and folds Pick items, the last one going does the reverse, a fold by hand
  wins afterwards; on a phone one of them is open at a time. A quick choice says the data's share on
  the chip and the menu's first level too ("last 2 years (2025; 2026 has no data)", "last 12 months
  to Dec 2025"); the chip says Years combined as years ("2024 to 2025"). New labels (`summary*`,
  `nouns`, `quickRows`, `quickHidden`, `anchor*`, `yearsCombined*`, `pickItems`, `picksState`,
  `rulesState`, `tailOut`, `ruleKeeps*`, `ruleInfo`, `scope*`, `picker*`, `relativeTo`, `withShare`,
  `noData`, `summaryQuickOnly` and more); gone: `moreFilters`, `itemsPicked`, `itemsShown*`, `pickedPlus`, `ruleOut`,
  `quickCustom`, `conditionOnNames`, `removeConditions`. New tokens `--pk-danger-soft` and
  `--pk-warn`. Text actions in the menus (Reset filter, Clear, Remove, Select all, "change it above")
  are quiet buttons, disabled while they would change nothing. The data range in the footer and the
  axis title and the Group level's names come in a separate change.
- Filter rules ([#89](https://github.com/eizedev/pivotkit/issues/89),
  [#90](https://github.com/eizedev/pivotkit/issues/90)). The Filter level of a date field (or a
  grouping of one) starts with quick choices: All, This year, Last [N] years and, unless it is
  grouped by year or quarter, Last [N] months, each with the days it keeps ("2022–2026"), relative to
  today in the data's time zone; "Custom rules" while the rules hold more. Under "More ways to
  filter" a rule editor: sentences that all apply together, added and removed one by one, each
  applied once complete: the item itself compared ("Released by year is from 2022", for dates also
  "is in the last N years"), its total compared ("Count of Released is greater than 3"; "Count of
  rows" with nothing in Values) and a rule on its name. The chip, the menu's first level and the
  level say the same words: "last 5 years (2022–2026)", "from 2022", "Count of rows > 3".
- A field in Filters opens a menu of its own with the same Filter level (Filter, Move to, Remove
  field) instead of the filter popover.
- The menu search finds the rules ("rule"), the quick choices with the count typed ("last 3
  years") and a year compared ("from 2022"), and applies them at once.

### Changed

- A quick choice replaces the field's relative ranges only: its comparisons stay as rules, and
  "Remove" beside Rules keeps the quick choice. "Last [N] years" starts at 2 ("Last 1 year" is This
  year); a month-of-the-year grouping (and the other groupings that repeat every year) has no quick
  choices.
- The text condition and the condition on a value of the Filter level are rules now: each is added
  with its button and taken away with its ×; "is anything" and "No condition" are gone. "Remove the
  conditions" is "Remove the rules" and takes the quick choice of a date too.
- A sort, Top items or a value condition by the row count the view does not show is named "Count
  of rows" ("Anzahl der Zeilen").
- The filter popover is only the field list's "Filter…" of a field not placed yet, so its "Remove
  filter" is gone (with the label `removeFilter`).
- The menus of a chip and Options are in levels instead of long accordions. The first level is a
  short summary: one row per topic with what is set on its right ("Filter · All", "Top items · Off",
  "Number format · ● Currency"; the dot and ", changed" in its accessible name where it is not the
  default), or a topic's few choices right there (A to Z and Z to A, a value's Highlight, the totals
  and help switches). A row opens the topic's own level in place, titled with the field ("Month ›
  Group"), with **‹ Back**. The first level and the levels of choices are ARIA menus (WAI-ARIA
  Authoring Practices: one Tab stop, arrow keys, Home and End, type-ahead; Enter or the right arrow
  into a level, Escape or the left arrow back to the row it came from, Escape on the first level
  closes the menu, Tab closes it and moves on); a level with form controls is a group with its
  heading. A search above a chip menu's first level finds a choice of any level, with its path.
- Every choice in these menus applies at once, without Apply: the values of the Filter level (in a
  chip's menu; the filter popover of a Filters chip keeps its draft and Apply), the text condition and
  the numbers a moment after the typing stops (or with Enter), a value's name with Enter or when the
  field is left; Escape in a field gives back what applies. Number ranges keep Apply (size and start
  apply together).
- The Filter level of a field: how many items the list keeps, **Remove filter** (now also taking the
  value condition; Top N stays), the values with their counts, the condition on the names, and the
  condition on a value as a sentence ("Keep Region items whose Sum of Revenue is greater than …";
  "is anything" takes it off). The Top items level: Off, Top 3, Top 5, Top 10, or **Top N…** with Top
  or Bottom and a count. The Group level of a date: one column, each unit's example on its right,
  under "Along the time line" and "Same period every year". Sorting by a value: on the first level
  for one value, else in the level **Sort by value**.
- Options: the totals and help switches are menu items (`menuitemcheckbox`); one that would change
  nothing is `aria-disabled` with its reason, so the arrow keys still reach it; the "i" next to a
  total is for the pointer, its text is the item's description; Keyboard shortcuts is a level.
- The Views menu is in levels too: its first level is the flat list to scan (This view with Save “…”,
  Save as… and New, Shared views, My views, Share); Save as…, Share (copy link, copy JSON, download,
  Load view…) and the questions before a delete, a publish or a Save over a shared view open levels of
  their own. An entry's Publish and Delete are items next to it, reached by the arrow keys; after a
  delete the focus goes to the entry that takes its place.
- The Views menu's **Share** row sits under a group heading of its own, **Share this view** (German
  "Diese Ansicht teilen"), like This view, Shared views and My views, so it is not lost under the lists.
- No menu folds any more: the chart type menu (its Display settings shown at once) and the Export
  menus are flat lists in titled groups. The folding (`SECTIONS`, `open:<section>` and
  `closed:<section>` in the tips' list) and **Reset menu sections** are gone; a stored state of a
  section is dropped when the list is read, and `dismissedTips` and `onTipDismiss` carry only tips and
  switches.
- After a usability review: the Filter level shows the list first and folds "More ways to filter"
  (the text condition and the condition on a value) each time it opens; its first line names the
  conditions; Clear picks and Remove the conditions replace Remove filter there; the comparison has a
  line of its own. A typed name, count or number applies when the menu closes from a click outside.
  The search knows "percent", "%", "rename", "top 5" and the two conditions, and `/` goes to it. A
  format the menu does not offer (number:1) is a checked entry by its name. The levels of choices are
  one column, the chip menus 420 px wide. The Sort row names a sort by a value; the menu's head names
  the field as its levels do; Expand all has a neutral icon; Select all and the Filter level's
  actions are underlined. A popover keeps its side while its content changes.
- A menu whose entries are all off (the Export menu of an empty report) no longer puts the focus on
  its first "i", whose explanation opened over the entries; the menu takes the focus itself.
- Text fields, searches and selects in the menus have an edge of 3:1 contrast in both themes: the new
  token `--pk-input-border`.
- Labels of the menus (a host's `labels` for them): new `shareThisView`, `back`, `backTo`, `levelTitle`, `searchMenu`,
  `searchMenuShort`, `searchResults`, `searchNothing`, `sortByValue`, `sortOldestShort`,
  `sortNewestShort`, `filterTopic`, `filterAll`, `groupTopic`, `groupNoneShort`, `off`,
  `moveToTitle`, `topOwn`, `binsOff`, `itemsPicked`, `valueConditionTitle`, `keepWhose`,
  `valueOpAny`, `nameHint`, `showAsKeywords`, `nameKeywords`, `filterKeywords`, `formatDecimals`,
  `pickedPlus`, `conditionOnNames`, `conditionOnValue`, `listAnd`, `clearPicks`, `removeConditions`,
  `moreFilters`; changed: `valueOps` is the comparison inside the sentence ("is greater
  than", German "größer als"), `groupCyclic` reads "Same period every year"; gone (no longer shown):
  `chooseValues`, `valueFilter`, `change`, `removeSetting`, `topStart`, `binsStart`, `filterIs`,
  `groupBy`, `resetSections`, `resetSectionsDone`. A host's text for a key that is gone is ignored.

### Fixed

- A press inside a menu that a chip or a field opened no longer drags that chip or field: selecting
  text in the menu, pressing a native select of a rule, or a click that moves a little (Clear picks
  over the Values zone) moved the field to another zone and lost its filters. The menu is rendered
  through a portal, and React passed its mouse and touch events up to the chip's drag listeners;
  they now take only events from the chip's or field's own elements.
- Filter rules after review: a rule on the names shows its words on the chip ("contains “linux”");
  the pick list marks the items the field's rules leave out and the first line counts what shows
  ("2 of 36 items shown: last 2 years (2025–2026)"); the quick choices follow Undo; a count above
  500 says so; a new rule and the opened rules scroll into view; a narrow chip cuts the rule, not the
  field's name; "is not" says blank items are not kept; counts of one have their own words ("Letztes
  1 Jahr", "im letzten 1 Monat"); the rule on a total names the items ("Region items whose …"); the
  search offers "from 2022" for a grouping by year only. The labels `labelOps` load first now (the
  chip says them).
- On a touch screen the field list keeps its desktop rows: the grip, the "i" and the menu of a
  field keep their size and get a hit area 44 px high instead (the grip's 44 px wide), within their
  own row; they made every row 44 px or more high and broke names such as "Sunshine h" into two lines.
- Highlight keeps a value's own colours: Colour scale while it is checked changes nothing (it
  replaced a view's own colours by the theme's), and None or Data bars and back bring the value's
  colours of an earlier step of the history back.
- The "i" popover (and every other popover) appears at its final size and place
  ([#91](https://github.com/eizedev/pivotkit/issues/91)). Where the area of fixed elements ends before
  the window's edge (a classic scroll bar, as on Windows; a transformed host element), it narrowed a
  little on every placement, over about a second; it now takes its own width (`width: max-content`,
  capped as before) and is placed inside the window without its scroll bars.
- With reduced motion a chip's menu (and every other menu) takes the focus when it opens
  ([#78](https://github.com/eizedev/pivotkit/issues/78)). The reduced-motion rule gave every element a
  transition of 1 ms, also those without one of their own (`transition-property` is `all` by
  default), so a popover shown from `visibility: hidden` was still hidden in the frame its focus
  moved; reduced motion now turns animations and transitions off (`animation: none`,
  `transition: none`), so nothing moves at all.
- German texts quote with German quotation marks
  ([#79](https://github.com/eizedev/pivotkit/issues/79)): a text condition in a chip's menu
  ("enthält „an“") and the fields a view for other data names ("Felder, die diese Daten
  nicht haben: „Country“") take their quotes from the new label `quote` (`"“{text}”"` in English,
  `"„{text}“"` in German); they were English quotes in every language.
- The empty report's first steps ("Build your report in three steps" with its **Start with …**
  buttons) are no longer cut off in a report lower than they are (a host's height, the result's least
  height of 240 px): the result's area scrolls what is taller than it (`.pk-result` is
  `overflow: auto`); the table keeps scrolling in its own box.

## [0.2.0] - 2026-11-08

### Added

- A view's unused parts as a warning in plain words
  ([#56](https://github.com/eizedev/pivotkit/issues/56)). What a saved view (the host's templates
  and the browser store's), a link or a loaded file asks for and the data or this version cannot
  give is a notice above the result, open the first time it shows for a view (another view loaded
  opens it again, also with the same parts) and folded with its title: "2 parts of this view could
  not be used", one line per part with what it is about in bold (the value's name, the field, the
  part of the report; two entries of one name say which one, "Sum of Units (no. 2 in Values)"),
  what is wrong and what is used instead ("Quakes: the colour scale needs two or three colours - the
  default colours are used"), and below it, small, the path and pivotkit-core's message for
  developers. An open warning shows its first three lines (two on a narrow report) and "Show N more"
  for the rest. A screen reader hears it once (the title through a live region, or the status note
  "View loaded; some parts did not fit this data" alone); it never takes the focus; its x dismisses
  it and moves the focus to what follows it. The words for every issue code (pivotkit-core's
  `VIEW_ISSUE_CODES`) load on demand when a view has such parts (`unused-texts.js`, German in a file
  of its own); until then, or when they fail, each line shows the core's English message, and a
  German report falls back to English. A code a newer pivotkit-core adds gets a general text.
  The plain words need the pivotkit-core release with issue codes (the next release); with an
  earlier pivotkit-core each line shows the core's English message.
  Labels: `unusedParts` (the title, a count), `unusedPath` ("For developers:"), `unusedMore` (a
  count) and `unusedFewer` are new; the texts of the lines are `labels.unused` (`codes`, `dropped`,
  `sections`, `settings`, `view`, `quote`, `position`, `other`, `item`), which a host overrides as
  any label and which `pivotkit-react/labels` has in `LABELS`. Hosts that override labels: `issues`
  is gone (the title is `unusedParts` now, with the count in it), and so are `viewMissingFields`,
  `viewOtherIssue` and `viewOtherIssues` (each part has its own line now).
- Sorting with a click on a table header
  ([#55](https://github.com/eizedev/pivotkit/issues/55)). A value's name sorts the innermost row
  field by that value: largest first, smallest first, then the field's own order again; a row
  field's name toggles A to Z and Z to A. It writes the same sort entry as the chip menu, as one step
  Undo takes back. Only the name is the button (the cell's edges stay free), reached with Tab and
  pressed with Enter or Space; with column fields only the grand total column's value names sort.
  The header whose sort was chosen carries `aria-sort` (one at a time; `other` for a custom order;
  the default A to Z none); an
  arrow marks the chosen order and, on hover and focus, the next one, and a faint arrow every name
  that sorts on a touch screen, where the name is a 44 px target; a screen reader hears the new
  order. The table's tip ("Click a value, ...") and `shortcuts.open` say that a header sorts. New
  labels: `headerSort`, `headerSortDesc` and `headerSortAsc` (the tooltip of a row field's and a
  value's name) and `headerSorted` (what is read out).
- Save, Save as and New for views
  ([#60](https://github.com/eizedev/pivotkit/issues/60)). The toolbar shows the name of the view
  loaded (a saved view, a view file, a link) next to Views, with a dot while it has unsaved changes
  (`labels.unsavedChanges`); the name is a button that opens Views. The Views menu starts with
  "This view": **Save “…”** writes the loaded view under its name in one click (a view of the
  browser store in its place, a user's view of the host through `onSaveTemplate`, a shared view
  through `onPublishTemplate` with `canPublish`, after "Replace the shared view “…” for everyone?").
  It is off with the reason for a shared view the user may not change, for a view from a file or a
  link and while the report is empty. **Save as…** is the name field (its button "Save as"): a
  name that exists among the user's views asks "“…” exists. Replace it?" first. **New, empty report** (in
  the menu) empties the report to the start screen in one step. The name belongs to the history's steps: New and Reset take it away
  (the report no longer shows that view), Undo and Redo move it with the view. A view of the browser
  store is known by its name and the data it names, so two views of one name (one saved without
  named data) stay apart; another source with the same columns keeps the view but not its name. A
  reload with `persistView` keeps the view, not its name. A save that answers after New, another
  view loaded or a change names nothing it did not save. New labels: `newEmpty`,
  `unsavedChanges`, `steps.new`, and in the menus `thisView`, `saveNamed`, `saveAs`,
  `saveSharedLocked`, `saveNotInViews`, `replaceConfirm`, `replaceSharedConfirm`, `replaceAction`,
  `newAlready`, `settingInfo.newReport`.
- Publish as shared view hands over the view in the same form as Save: normalized against the data,
  with the host's custom orders (`fieldDefaults.order`) the report shows.
- Host notes: Save and Save as call `onSaveTemplate(name, view, { scope: "user" })` and
  `onPublishTemplate(name, view)` with a name that exists: the host replaces the view of that name
  (an upsert by name), it does not add a second one.

### Changed

- The field chip menu shows each setting first, one line per setting
  ([#57](https://github.com/eizedev/pivotkit/issues/57)): "Top 10 by Sum of Revenue · Change ·
  Remove", "Ranges of 0.5 from 4.5 · Change · Remove", "Sum of Units > 1,000 · Change · Remove",
  "Filter: 15 of 45 · Remove" (each Remove takes only its own setting); with nothing set, one item
  ("Show top items…", "Group into ranges…", "Value condition…") opens its form in place, with Apply
  and Cancel (Cancel puts the focus back on the line; the form scrolls into view). Filters offer
  "Choose values…" and "Value condition…" as equals. Order: Sort, Filters, Top items, Group, Move.
  The field's description (with its link), and in a value's menu the note that values are not
  filtered there, are behind an "i" next to the field's name in the menu's first row, instead of a
  paragraph.
- Menu sections: a folded title says what the section holds, muted at its end ("Number format ·
  Automatic"), with a dot (read as ", changed") when it is not the default; titles read as controls
  (the text's colour, a larger chevron, 44 px high on a touch screen). Share (Views) and Display
  (chart type) start folded; Options → Rows, the value's Name and its Filters note fold no more.
  Options → Help has "Reset menu sections" (the focus then on the Help title, a status says it);
  "Show dismissed tips again" keeps the folding, as before. The drill-down's Export menu has Download
  before Copy, as the toolbar's. My views, empty in the browser store, is one line.
- Labels for hosts that override them: `topN` reads "Top items", `bins` "Number ranges", `valueFilter`
  "Value condition…"; new are `change`, `topStart`, `binsStart`, `binsState`, `chooseValues`,
  `noViewsStore`, `resetSections`, `resetSectionsDone`, `sectionChanged` and
  `settingInfo.valuesFilter`. `valuesFilterHint` is gone (its text is `settingInfo.valuesFilter`): a
  host's text for it is no longer used. The `dismissedTips` entries `open:`/`closed:` of `name`,
  `valueFilters` and `folding` are dropped.

- What runs only after a click in a menu loads with the menus, not with the report
  ([#73](https://github.com/eizedev/pivotkit/issues/73)): the view changes only the menus make and
  the filter's summary (`menu-ops.js`), sharing's Copy link, Copy view as JSON, Download view and
  Load view (`share-actions.js`), the drill-down's table (`drill-table.js`, built when the panel
  opens), and the texts only these show (the totals and their reasons, Expand and Collapse all's
  notes, the filter's text conditions, sharing's notes, `toastExported`, `chartDisplay`) move to
  `menu-labels.js`. The chart's label layout (`chart-layout.js`) loads with ECharts. A host's
  `labels` for them still win, `LABELS` of `pivotkit-react/labels` is unchanged, and the files of
  `dist/` stay the same; a value clicked before the menus are there opens its rows once they are.

- The menus' German texts are a file of their own, `dist/menu-texts-de.js`, loaded with the menus
  only for a German report, or when the locale changes to German
  ([#73](https://github.com/eizedev/pivotkit/issues/73)). A menu waits for them ("Loading…"), so it
  never shows English first, and keeps its texts (and its state and focus) while the language
  changes with it open; when the file cannot load, the menus open in English and the next menu tries
  again. A host's `labels` still win; `labels` with `lang: "de"` load the file too. The loading line
  is announced to screen readers. The menus' sections and the "i" of the
  settings (`section.jsx`) load with the menus, not with the report; their context is `help.js`.
  The element's menus are 2.7 KiB gzip smaller for every page that is not German. `LABELS` of
  `pivotkit-react/labels` is unchanged. A host that copies `dist/` by hand copies the new file too
  (it is in `dist/`).

- The README, the package's page on npm, is a short landing page: what pivotkit-react is, one screenshot,
  install, one example and a table of links into the
  [documentation site](https://pivotkit.eize.dev/), which holds the details.
- Views stays in the toolbar from a window about 1280 px wide: it is the last button to move into
  "More" (`OVERFLOW_ORDER`: Reset, Layout, Options, the chart type, Views), so it shows wherever one
  button besides Undo, Redo and Export fits, with the loaded view's name before it. Options and the
  chart type move into "More" before Views: at about 1280 px the chart type is in "More", from
  about 1440 px both show. The name is cut with "…" but never below 4em.
- Every save closes the Views menu, as Save “…” does: also the first Save of a view without a name
  and Save as (it stayed open with Copy link). The focus goes back to Views (or More), the note says
  "View “…” saved".
- The question before a view is replaced ("“…” exists. Replace it?", "Replace the shared view “…”
  for everyone?") has the focus on Cancel, so Enter replaces nothing.
- The view loaded has a check mark (and `aria-current="true"`) in Shared views or My views; while
  Views is in "More", More shows the dot for unsaved changes too.
- The texts of the keyboard shortcuts (`labels.shortcuts`) load with the menus, where Options, Help
  shows them (`menu-labels.js`): a host's texts for them apply as before. This made room in the first
  load for sorting by a header.
- The forms of a row or column field's menu (number ranges, Top N, value condition) remove what
  they set with **Remove** (was "Clear"; label key `removeSetting`, was `clear`), and Apply with an
  empty number removes it too instead of asking for a number. One undo step, as before.
- The foot of a chip menu reads **Remove field** ("Feld entfernen"), so it is not mistaken for a
  form's Remove.

### Fixed

- Copy table, Copy data as JSON, Excel, CSV and PNG are off for an empty report (no field placed),
  with the reason "Add a field first." (`labels.exportNeedsField`); they produced empty output
  before, and no `onExport` call happens for them now
  ([#61](https://github.com/eizedev/pivotkit/issues/61)).
- A click or Enter on a field of the field list that is in Values already no longer adds it again
  ("Count of Ticket 2", "3", ... on a repeated Enter): it stays, and the status line says "Ticket is
  already in Values", as for a field in Rows. A second value of the same field is "Add to Values
  again" in the field's menu (label `addAgain`).
- A donut on a narrow chart: a legend on the right of a chart narrower than 480 px is drawn at the
  bottom, so the ring keeps its width, and numbers inside a ring too thin for them are written
  outside on a line instead of spilling over its edges.
- A colour scale in the theme's colours (Highlight, "Colour scale") no longer shows "Some parts of the
  view were not used" (pivotkit-core's normalize).

## [0.1.0] - 2026-11-07

First release.

### Added

- The Export menus (the toolbar's and the drill-down's) fold their sections Download and Copy
  (`exportDownload`, `exportCopy`), remembered as the other sections. Copy table and the drill-down's
  Copy say in their "i" and their note that the copy is tab-separated and pastes into Excel or Google
  Sheets as columns. The status notes show above the drill-down panel, so its copies and exports are
  seen. The popovers' layer is no longer inside a clipping box: the report's layout clips its content
  instead of the report, so Safari no longer cuts a popover (the filter from the field list) at the
  report's edge.
- The field list collapses to a rail of about 40 px (`--pk-rail-w`): « next to "Fields"
  (`collapseFields`, `aria-expanded`), the rail with "Fields" upright (`expandFields`) and a search
  button that opens the list with the focus in its search field; a chip dropped on the rail leaves
  the report (the rail reads "Drop here to remove" while one is dragged); another `fieldList` value
  is ignored with a console warning; the choice is kept with the tips (`-fields`); `fieldList` (`"open"`, `"collapsed"`)
  starts it so. Not on a narrow report (the drawer); Enlarge hides it. The check and merge of
  `chartOptions` and the report's marks on the chart's option load with ECharts
  (`dist/echarts.js`), so the first load stays small; the `chartOptions` warning comes when the chart
  is drawn.
- Templates in two groups of the Views menu, "Shared views" and "My views" (labels `sharedViews`,
  `myViews`; "Gemeinsame Ansichten", "Meine Ansichten"), each shown only with entries ("My views"
  also while people can save; `noViews` when there is nothing at all). `templates` entries take
  `scope` (`"shared"` or `"user"`; without it a `deletable` entry is the user's own) and `file`, a
  view file instead of `view` (its name the default). A shared entry that cannot be deleted has an
  "i": "Only admins can change shared views." (`labels.settingInfo.sharedView`), where someone can
  change shared views (a deletable shared entry, or Publish). Every name is plain text, at most 120
  characters; a deletable entry without `scope` is listed under My views with a console warning once.
  A published view is sent normalized against the data. `onSaveTemplate`
  gets `{ scope: "user" }` and `onDeleteTemplate` `{ scope }`. `canPublish` with `onPublishTemplate`
  offers "Publish as shared view" on the user's views, asked in place (`publishView`,
  `publishConfirm`, `publishAction`, `toastPublished`, `toastPublishFailed`,
  `toastPublishRejected`). After a delete, a publish or Cancel the focus goes back to the entry in
  that place. `templateStore="browser"` keeps the user's views in localStorage
  (`pivotkit:views:<storageKey>`) as view files per data (`source`), at most 100 views and 500,000
  characters for a save (a delete is never refused; a text over the cap is not read), a delete
  changed in another tab meanwhile refused (`storeChanged`), read after hydration, with a note that they stay in this browser (`storeNote`) and
  the reasons a save is refused (`storeFull`, `storeTooLarge`, `storeRefused`); the host's
  `onSaveTemplate` wins. The texts of save and delete (`toastSaved`, `toastDeleted`,
  `toastSaveFailed`, `toastDeleteFailed`, `toastSaveRejected`, `toastDeleteRejected`) load with the
  menus, as does the browser store with pivotkit-core/templates, so the first load stays small.
- The drill-down panel: Enlarge fills the report with it (Reduce or Escape brings it back, a second
  Escape closes it; the focus stays on the button; not on a narrow report, not part of the view),
  columns as wide as their content with a long text wrapping, and an Export menu: Copy (the rows as
  shown, tab-separated with a header row, for a spreadsheet), Copy as JSON (field names and raw
  values), Download CSV and Download Excel (pivotkit-core's rows exporters, the panel's formats, named
  after the cell: "Central – Jul 2026"). With more rows behind the value than `drillDownLimit`, every
  export holds the rows shown, and the menu and the note say so ("Copied 1,000 of 4,212 rows").
- Export, Copy table (the table as shown, tab-separated, headers and totals) and Copy data as JSON
  (pivotkit-core's `toJson`: header texts, labels and raw values; not the view, which Views, Copy view
  as JSON copies); a page that does not allow copying gets a note. `onExport` gets every copy too:
  kinds `copy-table`, `copy-json`, `drill-copy`, `drill-json`, `drill-csv`, `drill-xlsx`, with `text`
  for a copy and `rows: { shown, count }` for a drill-down export; returning false keeps it from the
  clipboard or the download. The Export menu and its texts load with the menus; the export module
  starts loading when the Export menu or the drill-down opens, so a copy happens in the click.
- The filter and the chip menus (a scrolling middle, a foot that stays in view) may cover their anchor
  when they fit neither below nor above it: placed against the window's edge, as tall as the window
  allows (`fill` of the popover); every other popover stays next to its anchor and scrolls. The
  filter is a column with a scrolling middle (values and condition, the list of values giving way
  first), its head and Apply and Cancel always in view.
- Enlarge of the result and of the drill-down: the name says what a click does (Enlarge, Reduce), so
  the button is no toggle (no `aria-pressed`); the highlight shows the state.
- Sort by value and Top N by any value that gives numbers: the sort section lists "Largest … first"
  and "Smallest … first" for each such value, Top N has a "by" select; the first value is the
  default. A value condition on a row or column field ("Value filter…" in the Filters section of its
  menu: a value, an operator of `CATALOG.valueOps` and a number, two for between), pivotkit-core's
  `value` filter, shown on the chip and in the menu as "Sum of Revenue > 1,000"; Clear removes it,
  Remove filter too; editing changes only the condition (or top N) being edited, and a measure no
  longer among the values stays a choice. Numbers in the menus (value condition, Top N, number
  ranges) are text fields read in the report's locale ("1.000,5" in German, a plain "1000.5"
  everywhere), with a note under a field that holds no number. Labels `numberInvalid`,
  `countInvalid`, `sizeInvalid`, `topBy`, `valueFilter`, `valueFilterBy`, `valueFilterOp`,
  `valueFilterNumber`, `valueFilterTo`, `valueOps` and `valueConditions`.
- Chart display settings in the chart type menu ("Display"): value labels, legend, title, smooth
  lines, axis labels (all straight when they fit, slanted, else every n-th with a note; long names cut
  with "…", whole in the tooltip), long titles cut with "…", and group labels under the axis for two
  or more row fields (automatic: only where the chart has room; on, off); kept in
  the view, so saved views, links and the PNG export show them. A tip suggests bars for lines over
  categories without an order (`chartTrend`, "Switch to Bars").
- Chart type Donut (a ring; the pie is a whole circle), and "Labels: Outside / Inside" for a pie or a
  donut (`chart.labelPosition`): inside writes only the number on the slice (the share when
  Automatic) in a colour that reads on it, the legend names the slices. Labels `chartTypes.donut`,
  `labelPosition`, `labelPositionNames`.
- `chartOptions`: plain JSON merged over the ECharts option (lists entry by entry, an object into
  every entry of a list); it wins over the view's settings; functions, values that are not JSON and
  the ECharts options that are markup or addresses (a string `formatter` at any depth, `rich`, `link`,
  `sublink`, `image`, the tooltip's element) are left out with a warning.
- The Views menu (labels `views`, `share`; "Ansichten" in German) with the templates and Share: Copy link (with `shareLink`:
  `true` or a base URL; the view in the fragment, `#pivot=` or `#pivot-<storageKey>=`, only that
  entry changed so a hash route stays; `true` links to the page without its query; read after the
  first render as the start, and on a fragment change as one undoable step), Copy view as JSON,
  Download view (.pivotkit.json) (`onExport` kind `"json"`), Load view… from a pasted view file, JSON,
  a link or a file, and a line on what a shared view gives away (`sharePrivacy`).
- The prop `schemaUrl`: the `$schema` of the view files the report writes (a self-hosted copy of the
  schema, or `null` / `""` for none); loading never depends on it.
- Views are shared as pivotkit-core's view file: the envelope with the view's name, its source and
  the fields it uses, `generator` with this package's version from its `package.json`; a link carries
  its link profile. A bare view and a link with one still load; a newer format or view version is
  refused with "Update pivotkit to open it."
- Props `source` (`{ id, name }`), `sources` and `onSourceSwitch`: a view made for another source, or
  with fields this data lacks or has with another type, asks before it is loaded (Load anyway,
  Cancel, "Switch to “…” and load"); labels `loadCheckTitle`, `loadCheckSource`,
  `loadCheckOtherSource`, `loadCheckMissing`, `loadCheckChanged`, `loadAnyway`, `switchAndLoad`.
- A loaded view is one undoable step with a note that has Undo and goes by itself ("View loaded",
  `toastViewLoadedPartly` when parts were left out: a warning, not an error); what was left out stays
  in the collapsible "Some parts of the view were not used" area above the result until it is
  dismissed (`dismissIssues`) or another view is loaded; so does a saved view trimmed to the limits
  (`viewTrimmed`).
- `persistView="session"`: the view kept per tab in `sessionStorage`; Reset stores the start view.
- `loading` and a skeleton (toolbar, zones, table rows, `role="status"` announced once, reduced motion
  respected) while the host loads data, while more than 10,000 rows are encoded the first time and
  while a link is read.
- Filters say what they keep: "Filter: 15 of 45" or the condition in the chip menu, in the accent
  colour, with "Remove filter" right below; "Remove filter" at the top of the filter popover; the ×
  of the text condition removes it at once.
- One clear "×" for every text field in a menu (field search, value name, "Starting at", saved
  view's name, filter search and condition, Load view): it empties the field and keeps the focus there,
  Escape does the same first; a value's name goes back to its default at once, as one undo step.
- "Filter…" in the field list for a field not placed: its filter opens at once, Apply puts it into
  Filters with the selection.
- The Values menu says where filtering happens; an "i" next to each zone's title explains it with an
  example; the field list's grip says "Drag into a zone" and opens the field's menu on a click.
- Options, Help: two switches, "Show tips" and "Show explanations" (every "i": of the settings, the
  zones and the field descriptions), remembered with the tips (`"-explanations"` in
  `dismissedTips`); `fieldInfo`, `zoneInfo` and `settingInfo` ("on", "off") decide one kind each for
  the host, whatever the switch says.
- One way to explain a setting: the "i" (hover, focus, tap) next to the totals, Show as, Along, the
  export formats (the export menu is a dialog), and a pie's Labels and the Group labels; menu rows stay
  one line (`aboutSetting`, `settingInfo`).
- An entry that would change nothing is disabled and says why, only while disabled: the grand total
  row needs a field in Rows, the grand total column one in Columns, subtotals two or more fields on
  their axis (`needsRowField`, `needsColField`, `needsRowFields`, `needsColFields`), the chart image
  "Switch to Chart first." (`exportPngNeedsChart`).
- Long menus: the wheel and the swipe stay in the menu (the table and the page behind never scroll),
  a menu is never higher than the window; sections fold with their title, the frequent ones open, the
  user's choice kept with the tips (`"open:<id>"`, `"closed:<id>"` in `dismissedTips`); "More
  formats" for the rarer number formats.
- Enlarge and Full screen at the top right of the result: Enlarge lets the result fill the report
  (Escape or the button, which then reads "Reduce", restores; label `reduce`), Full screen uses the Fullscreen API on the report's root (also in a
  shadow root) and is offered only where the browser has it; neither is part of the view.
- Expand all and Collapse all are offered only when they change something, say why not, and report
  what they did ("5 groups collapsed").
- Notices and tips above the result, from one table (`tips.js`). Notices, always shown and not
  dismissible: a filter that leaves nothing (with "Remove filter"), top N, the chart's category cap.
  Tips: what 100 % is for a percentage, dates on Columns and many
  series in a chart (with "Swap rows and columns"), a text field in Values, an ungrouped date with
  many columns (with "Group by"), many columns (swap), Rows without Values, Undo after the first drag,
  saving after five changes (opens Views; after a save it waits for five more), the empty report and
  how to open a value; a chosen chart type over dates ("Show as lines over time", `chartOverTime`),
  a pie or donut of more than 7 slices ("Switch to Bars", `pieSlices`) and one whose columns it adds
  up (`pieColumns`). One tip at a time, the most important first, the next one waiting until it is
  followed or dismissed; in the flow above the result, each with an x; Options has
  "Show tips", "Show dismissed tips again" and the keyboard shortcuts. Props `tips` ("on", "off" or ids),
  `storageKey` (localStorage per report, read after the first render so server rendering and
  hydration match), `dismissedTips` and `onTipDismiss`. The texts are `labels.tips`; the earlier keys
  `topNote`, `bottomNote`, `noValuesHint`, `cellHint`, `emptyHint`, `chartManySeries`,
  `chartDatesOnColumns` and `chartCapped` still apply as aliases of their tip.
- `fieldDefaults[field].label`, `.description`, `.href` and `.type`: a display name everywhere a field
  name shows (chips, headers, value names, drill-down, chart, CSV and XLSX; views keep the names), an
  "i" with the description on hover, focus and tap ("Learn more" for an https link), the description
  at the top of the chip menu and on table and drill-down headers, field search by label and
  description, and the column type for encode. A label two fields share, or another field's name,
  gets the field's name in parentheses. A field without them looks as before.

- `<PivotReport>`: field list with search, type icons, quick add and a menu per field; Rows, Columns,
  Values and Filters zones with chips that are dragged, reordered and removed and say what is set on
  them ("3 of 4", "Top 5", the sort); chip menus for sort, date grouping, number ranges, top N,
  filter, aggregator (common ones first), "show as", number format, highlighting, name and move.
- Controlled (`view` + `onViewChange`) and uncontrolled (`defaultView`) use; the undo history stays in
  the report however often the host renders, new data with the same columns keeps it; `dataKey`
  encodes a new array only when its key changes. Undo notes say what was undone.
- A date is grouped by the span of its values when it is placed (day, month, quarter or year);
  `fieldDefaults` gives a field's aggregator and format in Values.
- Drag and drop with @dnd-kit (mouse, touch and keyboard with positions announced), a drag preview
  above everything, auto-scroll, drop on the field list to remove, header cells dragged into a zone.
- Table with sticky header and row labels (their offsets follow the report's width and fractional row
  heights), expand and collapse, totals on and off, colour scales and
  data bars, keyboard navigation, drill-down panel and `onCellClick`; virtual scrolling from 300 rows.
- The chart type "Automatic" (the default, `chart.type: "auto"`): lines when a date or a grouping of
  one along the time line is on Rows (a weekday or hour of day is bars); with dates on Columns only, lines too, with rows and columns swapped for the chart
  alone (the table keeps its layout); bars otherwise. The toolbar's button shows the type ("Automatic",
  "Bars"; its name "Chart type: …"), the menu's "Automatic" what it draws now (`chartAutoNow`). A
  type the user picks stays.
- Chart with Apache ECharts (a peer dependency, loaded on first use): bars, stacked and horizontal
  bars, lines, area, pie, donut, heatmap (its colour scale in the value's number format), themed from the `--pk-*` tokens, with a text alternative, at most 50
  categories, tips for many series and dates on Columns, and "Swap rows and columns"; a stacked area
  or line chart is named "Area" or "Lines" in the toolbar and the picker.
- Filter popover with values and row counts, search, select all or none and a condition on the labels
  by the field's type: "Text condition" for text, "Condition on the label" for a number (label
  `conditionNumber`), none for a date or a grouping of one and a yes/no field.
- Undo, redo and reset; saved views (the `templates` prop: load, save, delete of entries marked
  `deletable` after an in-page confirmation; the host's callbacks may return a promise); export to XLSX, CSV and PNG, with
  `onExport` seeing every file before its download and able to skip it (then without the "Exported"
  note).
- Popovers and menus open at their button also inside an ancestor with a transform, a filter or
  `contain`, which becomes the containing block of fixed elements.
- The toolbar moves buttons into "More" by a fixed priority (Reset, Layout, Views, Options, chart
  type) and the report's width, not by the length of its texts: the same buttons show at the same
  width in English and German; Redo stays next to Undo. On a narrow report More and every other menu
  are a sheet at the bottom of the window, as high as 82 % of it, scrolling inside.
- The field list is one stop of the Tab order: arrow keys move between the fields (up, down, Home,
  End) and a field's grip, name, "i" and menu (left, right), Shift+F10 or the context menu key opens
  its menu, Enter on a name adds it; a "Skip to the toolbar" link before it (label `skipToToolbar`);
  both in Options → Help → Keyboard shortcuts. A long field name takes two lines, with the whole name
  as its title.
- A date grouping is named in words: "Created by month", "Erstellt nach Monat" (labels
  `derivedName`, `unitInName`).
- Status notes sit at the bottom edge of the report's part on screen, also when the report reaches
  past the window. The Views menu stays open after "Save", with the new entry and Copy link in it.
- Row labels on a narrow report wrap between words and keep at least 5.5em, so a common word is not
  cut in two; a longer one breaks at a hyphen of its own (labels are data, not the UI's
  language), a word longer than the column only as a last resort.
- On a touch screen (a coarse pointer) the ×, the "i", a field's menu and grip and a tip's x are at
  least 44 px (token `--pk-target-touch`).
- The texts only the menus show load with them (`menu-labels.js`); a host's `labels` for them still
  apply. `LABELS` (every text, English and German) is the subpath export `pivotkit-react/labels`.
- The medium layout narrows the field list without setting `--pk-panel-w` on the root, so a host's
  value of the token stays in force.
- Notes in the status line under the table (none for adding a field), kept while hovered or focused.
- Themes light and dark (`theme="auto"` follows the nearest `data-theme`, also across a shadow root,
  and `prefers-color-scheme`), CSS custom properties `--pk-*` with zero-specificity defaults,
  `prefers-reduced-motion`. Works inside a shadow root with the stylesheet linked there.
- Layouts for wide, medium and narrow reports; toolbar buttons keep their text and move into "More"
  when there is no room; field list as a modal drawer below 640 px.
- Labels in English and German with plain words; `labels` overrides single texts and ignores entries
  of the wrong type; the report's `lang` follows the labels.
- Labels `toastSaveRejected` and `toastDeleteRejected` ("The server could not save the view."),
  shown when the host's save or delete callback throws or rejects without a message; a message the host
  gives (an `Error`, a text) is shown instead.
- Compact layout: below 600 px of height, 820 px in the narrow layout (border box, measured before
  the first paint), the zones start folded into one line that says what is in them, and at most one
  tip shows; the line and the Layout toggle of the toolbar (a stable text with `aria-pressed`; its
  place in the toolbar or in "More" depends on the width only) open and fold them, and a drag opens
  them while it lasts. A fold waits while a menu or popover is open, and a focus in the zones moves to
  the folded line. Labels `layout`, `showLayout` and `layoutEmpty`.
- The result keeps a least height (240 px, 280 px narrow): a report without `height` that needs more
  grows past its 640 px (an inline `min-height`), so the page scrolls; with a `height` it stays inside
  and its table scrolls. The prop `grow` ("on", "off") decides it either way.
- The menus' panels load on demand (`dist/menus.js`, `dist/chunks/`); a failed load says so in the
  menu with Try again, and the next try imports again.
- A link in the page's address made for other data asks before it opens (Load anyway, Cancel, Switch),
  as a pasted view file does; the load check takes the focus when it appears.
- The `label` prop names the report's region landmark (default `labels.report`); several reports on
  one page need one name each.
- A limit of pivotkit-core in place of the result says which one and what to change: too many
  rows in the data (`tooManyRows`), too many cell updates (`tooMuchWork`), groups (`tooManyGroups`) or
  cells with subtotals (`tooManyCells`) in the layout, besides the dense grid's `tooLarge`.
- A field beyond pivotkit-core's limit of its zone (8 per axis, 16 values) is refused with a note
  (`zoneFull`); a saved view with more loads the fields that fit and says so above the result
  (`viewTrimmed`).
- Number ranges: size and "Starting at" (Excel's origin; empty is 0); a new size keeps the start, and
  a start so far from the field's numbers that every row would be blank is refused with a note.
- `fieldDefaults[field].order`: the field's custom order of items. A field placed on Rows or Columns
  is sorted in it, and so is one in a view or template without a sort entry for it; its menu offers
  "Custom order" and "Custom order, reversed" (also for a view's own custom sort).
- Another aggregator in a value's menu keeps the field's format (`fieldDefaults` or the user's own)
  while the result is in the field's unit, not for a count; "show values as" starts again.
- Long row labels wrap: the label columns share at most 40 % of the report's main area and a value's
  name wraps beyond 30 %, so a phone shows values next to nested row labels. From 300 rows on, where
  rows have one height, a label is cut with an ellipsis; the status line shows the whole label of a
  tapped label or of the focused value until the focus leaves the table or the table is scrolled.
- A blank value cell with no rows behind it is not clickable and Enter does nothing; `onCellClick` is
  not called for it. Every empty cell stays an arrow-key stop and a screen reader hears "No rows" or
  "No value" (`labels.emptyCell`, `labels.emptyValue`); a copied selection keeps the cell empty.
- A narrow chip shortens the field's name with an ellipsis and keeps a few characters of it, never a
  badge ("Top 10", "15 of 45"); on a phone a zone's name stands above its chips.
- Heatmaps slant their column names where they would overlap, write every row name where a line
  fits each row (else every n-th), and show the numbers only where the formatted numbers fit the
  cells.
- The export menu says what each file keeps: the XLSX every decimal, the CSV percentages and
  calculations as the table shows them.
- Tested against the five real public data sets of the playground and the documentation site:
  weather (Open-Meteo), countries (World Bank), earthquakes (USGS), Nobel laureates and the release
  cycles of software products (endoflife.date).

[Unreleased]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.23.0...HEAD
[0.23.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.22.0...pivotkit-react@0.23.0
[0.22.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.21.1...pivotkit-react@0.22.0
[0.21.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.21.0...pivotkit-react@0.21.1
[0.21.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.20.0...pivotkit-react@0.21.0
[0.20.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.19.1...pivotkit-react@0.20.0
[0.19.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.19.0...pivotkit-react@0.19.1
[0.19.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.18.1...pivotkit-react@0.19.0
[0.18.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.18.0...pivotkit-react@0.18.1
[0.18.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.17.1...pivotkit-react@0.18.0
[0.17.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.17.0...pivotkit-react@0.17.1
[0.17.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.16.1...pivotkit-react@0.17.0
[0.16.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.16.0...pivotkit-react@0.16.1
[0.16.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.15.0...pivotkit-react@0.16.0
[0.15.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.14.0...pivotkit-react@0.15.0
[0.14.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.13.1...pivotkit-react@0.14.0
[0.13.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.13.0...pivotkit-react@0.13.1
[0.13.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.12.1...pivotkit-react@0.13.0
[0.12.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.12.0...pivotkit-react@0.12.1
[0.12.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.11.0...pivotkit-react@0.12.0
[0.11.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.10.0...pivotkit-react@0.11.0
[0.10.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.9.0...pivotkit-react@0.10.0
[0.9.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.8.2...pivotkit-react@0.9.0
[0.8.2]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.8.1...pivotkit-react@0.8.2
[0.8.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.8.0...pivotkit-react@0.8.1
[0.8.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.7.0...pivotkit-react@0.8.0
[0.7.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.6.1...pivotkit-react@0.7.0
[0.6.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.6.0...pivotkit-react@0.6.1
[0.6.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.5.0...pivotkit-react@0.6.0
[0.5.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.4.0...pivotkit-react@0.5.0
[0.4.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.3.0...pivotkit-react@0.4.0
[0.3.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.2.0...pivotkit-react@0.3.0
[0.2.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-react@0.1.0...pivotkit-react@0.2.0
[0.1.0]: https://github.com/eizedev/pivotkit/releases/tag/pivotkit-react@0.1.0
