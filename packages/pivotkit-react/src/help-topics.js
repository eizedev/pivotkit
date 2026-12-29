/*
 * The questions of the report's "How do I…?" help as data: each with its group, its question, more
 * words the search finds it by, steps in English and German, the docs page that owns the topic, and
 * what "Show me" marks (help-show.js). The help's own words are HELP_TEXTS. Loaded with the help
 * (help-module.js), not in the first load.
 *
 * Steps name the report's controls by their labels: `{rows}`, `{filter}` and the other names of
 * helpNames() come from labels.js and menu-labels.js in the report's language, so a step never names
 * a control by a word the control does not show. test/help.test.js fails on a name it cannot fill.
 * A step with `needs` shows only where the report is so now (a toolbar button in More, the zones
 * folded away) or offers that feature. Every step is a whole sentence.
 *
 * The host's `helpTopics` picks the built-in questions and adds its own (help-own.js): an own
 * question has its answer as text, and "Show me" only where it names an element of the page by its
 * id (`show`, help-show.js: hostElement). The list shows the host's own questions and the built-in
 * ones marked `top`, at most HELP_LIST; "All questions" below them opens every question in its group,
 * and the search finds every question (help-search.js).
 */

import { fill } from "./labels.js";

/** @typedef {{ en: string, de: string, from?: "en" }} Text  `from`: the German is the English text (a host's, textLang) */
/**
 * @typedef {"save" | "link" | "unchangedCsv" | "viewsInMore" | "dataInMore" | "startOverInMore" | "zonesFolded" | "tableHidden" | "chartHidden"} Now
 * @typedef {{ en: string, de: string, needs?: Now | Now[], unless?: Now }} Step
 *   `needs`: shown only where the report offers saving, a link or the unchanged CSV, a button is in More now, the zones
 *   are folded away or the other tab shows (each of a list); `unless`: not where that holds
 */
/**
 * @typedef {object} HelpTopic
 * @property {string} id
 * @property {"fields" | "filter" | "table" | "chart" | "values" | "export"} group
 * @property {Text} question
 * @property {Text} [keywords]  more words the search finds it by
 * @property {Step[]} steps
 * @property {string} docs  the page under docs/ and its heading anchor (tests/help-docs.test.js checks both)
 * @property {"drillDown" | "share" | "import" | "fullScreen" | "date" | "number"} [needs]  shown only where the report offers it, or where its data has a field of that type
 * @property {true} [top]  one of the questions the list shows first
 */

/** The groups of the questions, in order. */
export const HELP_GROUPS = Object.freeze(["fields", "filter", "table", "chart", "values", "export"]);

/** The help's own words. */
export const HELP_TEXTS = Object.freeze({
    en: {
        search: "Search the questions",
        nothing: "No question matches.",
        clear: "Clear the search to see all questions",
        groups: { general: "General", fields: "Fields", filter: "Filter and sort", table: "Table", chart: "Chart", values: "Values", export: "Export and more" },
        all: "All questions",
        showMe: "Show me",
        readMore: "Read more in the docs",
        readMoreSite: "Read more in the docs",
        docs: "Documentation",
        site: "Documentation",
        noAxis: "There is no field in {rows} or {columns} yet. Add one first.",
        noRows: "There is no field in {rows} yet. Add one first.",
        noValue: "There is no value in {values} yet. Add one first.",
        needDate: "There is no date field in {rows} or {columns} yet. This data has one: “{field}”. “{showMe}” first shows you how to add it to {rows}.",
        needNumber: "There is no number field in {rows} or {columns} yet. This data has one: “{field}”. “{showMe}” first shows you how to add it to {rows}.",
        noField: "This report has no fields.",
        noLink: "This report offers no link to share a view.",
        noSubtotals: "There are no subtotals now: they show with two or more fields in {rows} or {columns}.",
        noGroups: "There is nothing to expand or collapse now: that needs two or more fields in {rows}.",
        atStart: "The report shows its start view now, so “{reset}” has nothing to do.",
        nothingToUndo: "There is nothing to undo yet: “{undo}” works once the report has changed.",
        stepOf: "Step {n} of {m}",
        doIt: "Do it for me",
        done: "Done",
        noTarget: "There is nothing to show on this page.",
        moved: "Help is now under {more}."
    },
    de: {
        search: "Fragen durchsuchen",
        nothing: "Keine Frage passt.",
        clear: "Suche leeren, um alle Fragen zu sehen",
        groups: { general: "Allgemein", fields: "Felder", filter: "Filtern und sortieren", table: "Tabelle", chart: "Diagramm", values: "Werte", export: "Export und mehr" },
        all: "Alle Fragen",
        showMe: "Zeig es mir",
        readMore: "Mehr in der Doku",
        readMoreSite: "Mehr in der Doku (Englisch)",
        docs: "Dokumentation",
        site: "Dokumentation (Englisch)",
        noAxis: "In den Bereichen {rows} oder {columns} steht noch kein Feld. Zuerst eines hinzufügen.",
        noRows: "Im Bereich {rows} steht noch kein Feld. Zuerst eines hinzufügen.",
        noValue: "Im Bereich {values} steht noch kein Wert. Zuerst einen hinzufügen.",
        needDate: "In den Bereichen {rows} oder {columns} steht noch kein Datumsfeld. „{showMe}“ zeigt zuerst, wie sich das Datumsfeld „{field}“ zum Bereich {rows} hinzufügen lässt.",
        needNumber: "In den Bereichen {rows} oder {columns} steht noch kein Zahlenfeld. „{showMe}“ zeigt zuerst, wie sich das Zahlenfeld „{field}“ zum Bereich {rows} hinzufügen lässt.",
        noField: "Dieser Bericht hat keine Felder.",
        noLink: "Dieser Bericht bietet keinen Link zum Teilen einer Ansicht.",
        noSubtotals: "Gerade gibt es keine Teilergebnisse: Es gibt sie erst mit zwei oder mehr Feldern in den Bereichen {rows} oder {columns}.",
        noGroups: "Gerade gibt es nichts auf- oder zuzuklappen: Dafür braucht es zwei oder mehr Felder im Bereich {rows}.",
        atStart: "Der Bericht zeigt gerade seine Startansicht, „{reset}“ hat also nichts zu tun.",
        nothingToUndo: "Noch gibt es nichts rückgängig zu machen: „{undo}“ geht, sobald sich der Bericht geändert hat.",
        stepOf: "Schritt {n} von {m}",
        doIt: "Für mich erledigen",
        done: "Fertig",
        noTarget: "Auf dieser Seite gibt es dazu nichts zu zeigen.",
        moved: "Die Hilfe ist jetzt unter {more}."
    }
});

/** The first step of a question about a field's menu where the zones are folded away (a phone). */
const ZONES_FOLDED = Object.freeze({ en: "{rows}, {columns} and {values} are folded away now: open “{zonesTitle}” first.", de: "{rows}, {columns} und {values} sind gerade eingeklappt. Zuerst „{zonesTitle}“ öffnen.", needs: "zonesFolded" });
/** A field's menu, and a value's. */
const AXIS_MENU = Object.freeze({ en: "Click a field in {rows} or {columns}: its menu opens.", de: "Auf ein Feld in den Bereichen {rows} oder {columns} klicken, um sein Menü zu öffnen." });
const VALUE_MENU = Object.freeze({ en: "Click a value in {values}: its menu opens.", de: "Auf einen Wert im Bereich {values} klicken, um sein Menü zu öffnen." });
const FIELD_MENU = Object.freeze({ en: "Click a field in a zone: its menu opens.", de: "Auf ein Feld in einem Bereich klicken, um sein Menü zu öffnen." });
/** The tab to show first where the other one shows. */
const TABLE_FIRST = Object.freeze({ en: "The table is not shown now: switch to the tab “{table}” first.", de: "Die Tabelle ist gerade nicht zu sehen. Zuerst zum Tab „{table}“ wechseln.", needs: "tableHidden" });
const CHART_FIRST = Object.freeze({ en: "The chart is not shown now: switch to the tab “{chart}” first.", de: "Das Diagramm ist gerade nicht zu sehen. Zuerst zum Tab „{chart}“ wechseln.", needs: "chartHidden" });
/** The settings above the result; on a phone their button shows its icon alone. */
const TABLE_SETTINGS = Object.freeze({ en: "Open “{tableSettings}” above the table, at the right. On a phone, it shows its icon alone.", de: "Rechts über der Tabelle „{tableSettings}“ öffnen. Am Handy zeigt der Knopf nur sein Symbol." });
const CHART_SETTINGS = Object.freeze({ en: "Open “{chartSettings}” above the chart, at the right. On a phone, it shows its icon alone.", de: "Rechts über dem Diagramm „{chartSettings}“ öffnen. Am Handy zeigt der Knopf nur sein Symbol." });

/**
 * What the card of "Show me" says at a step that is not one of the answer's (help-show.js): a control
 * to open, by `{name}`, the words it shows (help-guide.jsx fills them in from the control).
 */
export const CARD = Object.freeze({
    openMenu: { en: "Click “{name}” to open its menu.", de: "Auf „{name}“ klicken, um das Menü zu öffnen." },
    choose: { en: "Choose “{name}”.", de: "„{name}“ wählen." },
    fieldMenu: { en: "Click the dots next to “{field}” to open its menu.", de: "Auf die Punkte neben „{field}“ klicken, um das Menü zu öffnen." },
    notPlaced: { en: "“{field}” is not in the report yet. Click the dots next to it to open its menu.", de: "„{field}“ ist noch nicht im Bericht. Auf die Punkte daneben klicken, um das Menü zu öffnen." },
    click: { en: "Click “{name}”.", de: "Auf „{name}“ klicken." },
    chartType: { en: "Pick a chart type under “{chartType}”.", de: "Unter „{chartType}“ eine Art wählen." },
    nameView: { en: "Give the view a name and save it.", de: "Der Ansicht einen Namen geben und sie speichern." },
    addToZone: { en: "Choose “{addToZone}”. This adds the field to your report.", de: "„{addToZone}“ wählen. Das fügt das Feld dem Bericht hinzu." },
    openFields: { en: "Click “{name}”: the field list opens.", de: "Auf „{name}“ klicken, um die Feldliste zu öffnen." },
    zones: ZONES_FOLDED,
    tableFirst: TABLE_FIRST,
    chartFirst: CHART_FIRST
});

/** @type {ReadonlyArray<HelpTopic>} */
export const HELP_TOPICS = Object.freeze([
    {
        id: "add-field",
        group: "fields",
        top: true,
        question: { en: "How do I add a field?", de: "Wie füge ich ein Feld hinzu?" },
        keywords: { en: "drag drop place put field list", de: "ziehen ablegen platzieren feldliste" },
        steps: [
            { en: "Drag a field from the field list into {rows}, {columns} or {values}.", de: "Ein Feld aus der Feldliste in einen der Bereiche {rows}, {columns} oder {values} ziehen." },
            { en: "Without dragging: open “{optionsFor}” (⋯) next to the field and choose “{addToZone}”.", de: "Ohne Ziehen geht es auch. „{optionsFor}“ (⋯) neben dem Feld öffnen und „{addToZone}“ wählen." }
        ],
        docs: "use/fields.md#adding-fields"
    },
    {
        id: "find-field",
        group: "fields",
        question: { en: "How do I find a field?", de: "Wie finde ich ein Feld?" },
        keywords: { en: "search fields list", de: "suchen Feldliste" },
        steps: [
            { en: "In “{searchFields}”, type part of the field’s name or description.", de: "In „{searchFields}“ einen Teil des Namens oder der Beschreibung eingeben." }
        ],
        docs: "use/fields.md#what-a-field-means"
    },
    {
        id: "move-field",
        group: "fields",
        question: { en: "How do I move a field to another zone?", de: "Wie verschiebe ich ein Feld in einen anderen Bereich?" },
        keywords: { en: "drag drop", de: "ziehen verschieben" },
        steps: [ZONES_FOLDED, FIELD_MENU, { en: "Choose “{moveToTitle}”, then the zone.", de: "„{moveToTitle}“ und dann den Bereich wählen." }],
        docs: "use/fields.md#chips"
    },
    {
        id: "remove-field",
        group: "fields",
        question: { en: "How do I remove a field?", de: "Wie entferne ich ein Feld?" },
        keywords: { en: "delete", de: "entfernen löschen" },
        steps: [ZONES_FOLDED, FIELD_MENU, { en: "Choose “{remove}”.", de: "„{remove}“ wählen." }],
        docs: "use/fields.md#chips"
    },
    {
        id: "filter",
        group: "filter",
        top: true,
        question: { en: "How do I filter?", de: "Wie filtere ich?" },
        keywords: { en: "exclude hide remove leave out values pick", de: "ausschließen ausblenden entfernen weglassen werte auswählen" },
        steps: [
            ZONES_FOLDED,
            AXIS_MENU,
            { en: "Choose “{filter}”.", de: "„{filter}“ wählen." },
            { en: "Untick the values to leave out. Each change applies at once, and {undo} takes it back.", de: "Die Haken bei den Werten entfernen, die wegfallen sollen. Jede Änderung gilt sofort, {undo} nimmt sie zurück." }
        ],
        docs: "use/filters.md#filter-by-values"
    },
    {
        id: "date-range",
        group: "filter",
        top: true,
        question: { en: "How do I show only a date range?", de: "Wie zeige ich nur einen Zeitraum?" },
        keywords: { en: "dates period month year last days", de: "datum periode monat jahr letzte tage" },
        steps: [
            ZONES_FOLDED,
            { en: "Click a date field in {rows} or {columns}: its menu opens.", de: "Auf ein Datumsfeld in den Bereichen {rows} oder {columns} klicken, um sein Menü zu öffnen." },
            { en: "Choose “{filter}”, then a choice under “{quickChoices}”, such as the last 3 months.", de: "„{filter}“ wählen und dann unter „{quickChoices}“ etwa die letzten 3 Monate." },
            { en: "Is the date not in the report? Open “{optionsFor}” (⋯) in the field list and choose “{addToFilters}”.", de: "Steht das Datum nicht im Bericht? „{optionsFor}“ (⋯) in der Feldliste öffnen und „{addToFilters}“ wählen." }
        ],
        docs: "use/filters.md#quick-choices-for-dates",
        needs: "date"
    },
    {
        id: "top-n",
        group: "filter",
        top: true,
        question: { en: "How do I show only the top 10?", de: "Wie zeige ich nur die obersten 10?" },
        keywords: { en: "best largest highest ranking bottom", de: "top zehn beste größte höchste rangliste unterste" },
        steps: [
            ZONES_FOLDED,
            { en: "Click a field in {rows}: its menu opens.", de: "Auf ein Feld im Bereich {rows} klicken, um sein Menü zu öffnen." },
            { en: "Choose “{topItems}”.", de: "„{topItems}“ wählen." },
            { en: "Apply “{top10}” or another count.", de: "„{top10}“ oder eine eigene Anzahl wählen." }
        ],
        docs: "use/filters.md#top-n"
    },
    {
        id: "sort-value",
        group: "filter",
        top: true,
        question: { en: "How do I sort by the numbers?", de: "Wie sortiere ich nach den Zahlen?" },
        keywords: { en: "sort order largest smallest value descending ascending", de: "sortieren reihenfolge größte kleinste wert absteigend aufsteigend" },
        steps: [
            ZONES_FOLDED,
            AXIS_MENU,
            { en: "Choose “{sortLargest}” or “{sortSmallest}”. With two or more values, they are under “{sortByValue}”. A click on the header of a value's column in the table sorts too.", de: "„{sortLargest}“ oder „{sortSmallest}“ wählen. Bei zwei oder mehr Werten stehen sie unter „{sortByValue}“. Ein Klick auf den Kopf der Spalte eines Werts in der Tabelle sortiert auch." }
        ],
        docs: "use/filters.md#sorting"
    },
    {
        id: "group-dates",
        group: "filter",
        top: true,
        question: { en: "How do I group dates by month or year?", de: "Wie gruppiere ich Daten nach Monat oder Jahr?" },
        keywords: { en: "group dates month year quarter week day", de: "gruppieren datum monat jahr quartal woche tag" },
        steps: [
            ZONES_FOLDED,
            { en: "Click a date field in {rows} or {columns}: its menu opens.", de: "Auf ein Datumsfeld in den Bereichen {rows} oder {columns} klicken, um sein Menü zu öffnen." },
            { en: "Choose “{group}”.", de: "„{group}“ wählen." },
            { en: "Choose a unit, such as months or years.", de: "Eine Einheit wählen, etwa Monate oder Jahre." }
        ],
        docs: "use/values.md#dates-and-number-ranges",
        needs: "date"
    },
    {
        id: "filter-rule",
        group: "filter",
        question: { en: "How do I filter by a rule, such as a total over 100?", de: "Wie filtere ich nach einer Regel, etwa Gesamtwert über 100?" },
        keywords: { en: "rule condition greater less than total name contains", de: "regel bedingung größer kleiner als gesamtwert name enthält" },
        steps: [
            ZONES_FOLDED,
            AXIS_MENU,
            { en: "Choose “{filter}”, then “{addRuleTotal}” under “{rulesTitle}”.", de: "„{filter}“ wählen und dann unter „{rulesTitle}“ „{addRuleTotal}“." },
            { en: "Pick a comparison and type the number, such as 100.", de: "Einen Vergleich wählen und die Zahl eintippen, etwa 100." }
        ],
        docs: "use/filters.md#value-filter"
    },
    {
        id: "number-ranges",
        group: "filter",
        question: { en: "How do I group numbers into ranges?", de: "Wie gruppiere ich Zahlen in Bereiche?" },
        keywords: { en: "bins buckets intervals histogram group numbers", de: "klassen intervalle histogramm gruppieren zahlen" },
        steps: [
            ZONES_FOLDED,
            { en: "Click a number field in {rows} or {columns}: its menu opens.", de: "Auf ein Zahlenfeld in den Bereichen {rows} oder {columns} klicken, um sein Menü zu öffnen." },
            { en: "Choose “{bins}” and set “{binSize}”: how wide each range is.", de: "„{bins}“ wählen und unter „{binSize}“ angeben, wie breit jeder Bereich ist." }
        ],
        docs: "use/values.md#number-ranges",
        needs: "number"
    },
    {
        id: "drill-down",
        group: "table",
        top: true,
        question: { en: "Which rows are behind a number?", de: "Welche Zeilen stecken hinter einer Zahl?" },
        keywords: { en: "details records source data drill down", de: "details datensätze quelldaten drilldown" },
        steps: [
            { en: "Click a number in the table, or move to it with the arrow keys and press Enter.", de: "Auf eine Zahl in der Tabelle klicken oder mit den Pfeiltasten dorthin gehen und Enter drücken." },
            { en: "The panel “{drillTitle}” lists them.", de: "Der Bereich „{drillTitle}“ listet sie auf." }
        ],
        docs: "use/drill-down.md#open-and-close-the-panel",
        needs: "drillDown"
    },
    {
        id: "subtotals",
        group: "table",
        question: { en: "How do I hide subtotals?", de: "Wie blende ich Teilergebnisse aus?" },
        keywords: { en: "subtotal total rows group", de: "teilergebnis summe zwischensumme zeilen gruppe" },
        steps: [
            TABLE_FIRST,
            TABLE_SETTINGS,
            { en: "Untick “{rowSubtotals}” or “{colSubtotals}”. They show only with two or more fields in {rows} or {columns}.", de: "Den Haken bei „{rowSubtotals}“ oder „{colSubtotals}“ entfernen. Es gibt sie nur mit zwei oder mehr Feldern in den Bereichen {rows} oder {columns}." }
        ],
        docs: "use/fields.md#the-table"
    },
    {
        id: "grand-totals",
        group: "table",
        question: { en: "How do I show or hide the grand totals?", de: "Wie blende ich die Gesamtergebnisse ein oder aus?" },
        keywords: { en: "grand total sum last row column", de: "gesamtergebnis summe gesamt letzte zeile spalte" },
        steps: [TABLE_FIRST, TABLE_SETTINGS, { en: "Tick or untick “{grandTotalRow}” and “{grandTotalColumn}”.", de: "Die Haken bei „{grandTotalRow}“ und „{grandTotalColumn}“ setzen oder entfernen." }],
        docs: "use/fields.md#the-table"
    },
    {
        id: "expand-collapse",
        group: "table",
        question: { en: "How do I expand or collapse all groups?", de: "Wie klappe ich alle Gruppen auf oder zu?" },
        keywords: { en: "expand collapse fold open close groups details", de: "aufklappen zuklappen öffnen schließen gruppen details" },
        steps: [
            TABLE_FIRST,
            TABLE_SETTINGS,
            { en: "Choose “{collapseAll}” or “{expandAll}”. Both need two or more fields in {rows}. The arrow next to a group in the table expands or collapses that group alone.", de: "„{collapseAll}“ oder „{expandAll}“ wählen. Beide brauchen zwei oder mehr Felder im Bereich {rows}. Der Pfeil neben einer Gruppe in der Tabelle klappt nur diese Gruppe auf oder zu." }
        ],
        docs: "use/fields.md#the-table"
    },
    {
        id: "swap",
        group: "table",
        question: { en: "How do I swap rows and columns?", de: "Wie tausche ich Zeilen und Spalten?" },
        keywords: { en: "swap switch transpose pivot flip axes", de: "tauschen vertauschen transponieren drehen achsen" },
        steps: [{ en: "Click “{swap}” in the heading row of “{zonesTitle}”. On a phone, it shows its icon alone.", de: "In der Kopfzeile von „{zonesTitle}“ auf „{swap}“ klicken. Am Handy zeigt der Knopf nur sein Symbol." }],
        docs: "use/fields.md#the-table"
    },
    {
        id: "chart",
        group: "chart",
        top: true,
        question: { en: "How do I make a chart?", de: "Wie mache ich ein Diagramm?" },
        keywords: { en: "chart graph plot diagram bars lines pie", de: "diagramm grafik balken linien kreis" },
        steps: [
            { en: "The chart appears as soon as you select the tab “{chart}” or, on a wide report, “{both}”.", de: "Das Diagramm erscheint sofort beim Wechsel zum Tab „{chart}“ oder bei einem breiten Bericht zu „{both}“." },
            { en: "To change it, open “{chartSettings}” and pick a different “{chartType}”.", de: "Bei Bedarf in „{chartSettings}“ unter „{chartType}“ eine andere Art wählen." }
        ],
        docs: "use/charts.md#chart-types"
    },
    {
        id: "chart-type",
        group: "chart",
        question: { en: "How do I change the chart type?", de: "Wie ändere ich den Diagrammtyp?" },
        keywords: { en: "bars lines pie donut area heatmap treemap type kind", de: "balken linien kreis ring fläche heatmap treemap typ art" },
        steps: [CHART_FIRST, CHART_SETTINGS, { en: "Pick a type under “{chartType}”, such as “{lines}”.", de: "Unter „{chartType}“ eine Art wählen, etwa „{lines}“." }],
        docs: "use/charts.md#chart-types"
    },
    {
        id: "value-labels",
        group: "chart",
        question: { en: "How do I show the numbers on the chart?", de: "Wie zeige ich die Zahlen im Diagramm?" },
        keywords: { en: "value labels numbers data labels on bars", de: "wertbeschriftung zahlen beschriftung balken" },
        steps: [CHART_FIRST, CHART_SETTINGS, { en: "Open “{valueLabels}” and choose “{valueLabelValue}”.", de: "„{valueLabels}“ öffnen und „{valueLabelValue}“ wählen." }],
        docs: "use/chart-settings.md#display-settings"
    },
    {
        id: "legend",
        group: "chart",
        question: { en: "How do I show or hide the legend?", de: "Wie blende ich die Legende ein oder aus?" },
        keywords: { en: "legend series names key", de: "legende reihen namen" },
        steps: [CHART_FIRST, CHART_SETTINGS, { en: "Open “{legend}” and choose where it goes, or “{legendOff}”.", de: "„{legend}“ öffnen und eine Position oder „{legendOff}“ wählen." }],
        docs: "use/chart-settings.md#display-settings"
    },
    {
        id: "chart-title",
        group: "chart",
        question: { en: "How do I change the chart's title or axis labels?", de: "Wie ändere ich Titel oder Achsenbeschriftung des Diagramms?" },
        keywords: { en: "title heading axis labels slanted", de: "titel überschrift achse beschriftung schräg" },
        steps: [
            CHART_FIRST,
            CHART_SETTINGS,
            { en: "Open “{chartTitle}” and type a title. “{chartAxis}” there sets how the labels along the axis show.", de: "„{chartTitle}“ öffnen und einen Titel eintippen. „{chartAxis}“ legt dort fest, wie die Beschriftungen an der Achse erscheinen." }
        ],
        docs: "use/chart-settings.md#display-settings"
    },
    {
        id: "reference-line",
        group: "chart",
        question: { en: "How do I add a reference line, such as the average?", de: "Wie füge ich eine Bezugslinie hinzu, etwa den Durchschnitt?" },
        keywords: { en: "reference line average trend target goal mean", de: "bezugslinie durchschnitt trend ziel mittelwert" },
        steps: [CHART_FIRST, CHART_SETTINGS, { en: "Open “{referenceLines}” and tick “{average}” or “{trend}”.", de: "„{referenceLines}“ öffnen und den Haken bei „{average}“ oder „{trend}“ setzen." }],
        docs: "use/chart-settings.md#reference-lines"
    },
    {
        id: "chart-image",
        group: "chart",
        question: { en: "How do I save the chart as a picture?", de: "Wie speichere ich das Diagramm als Bild?" },
        keywords: { en: "image picture png svg screenshot save chart", de: "bild grafik png svg bildschirmfoto speichern" },
        steps: [CHART_FIRST, { en: "Open “{exportLabel}” and choose “{exportChart}”, then “{png}” or “{svg}”.", de: "„{exportLabel}“ öffnen und „{exportChart}“ wählen, dann „{png}“ oder „{svg}“." }],
        docs: "use/charts.md#save-the-chart-as-a-picture"
    },
    {
        id: "percent",
        group: "values",
        top: true,
        question: { en: "How do I show percentages?", de: "Wie zeige ich Prozente?" },
        keywords: { en: "percent share % of total", de: "prozent anteil % von gesamt" },
        steps: [ZONES_FOLDED, VALUE_MENU, { en: "Choose “{showAs}”, then “{grandTotal}”.", de: "„{showAs}“ wählen und dann „{grandTotal}“." }],
        docs: "use/values.md#show-as"
    },
    {
        id: "summarize",
        group: "values",
        question: { en: "How do I show a sum instead of a count or average?", de: "Wie zeige ich eine Summe statt Anzahl oder Durchschnitt?" },
        keywords: { en: "sum count average total minimum maximum aggregate", de: "summe anzahl durchschnitt minimum maximum zusammenfassen" },
        steps: [ZONES_FOLDED, VALUE_MENU, { en: "Choose “{aggregation}”, then “{sum}”.", de: "„{aggregation}“ wählen und dann „{sum}“." }],
        docs: "use/values.md#summarize-by"
    },
    {
        id: "number-format",
        group: "values",
        question: { en: "How do I change the number format?", de: "Wie ändere ich das Zahlenformat?" },
        keywords: { en: "format decimals currency percent euro dollar", de: "format nachkommastellen dezimalstellen währung prozent euro" },
        steps: [ZONES_FOLDED, VALUE_MENU, { en: "Choose “{format}”, then a format such as “{currency}”.", de: "„{format}“ wählen und dann ein Format wie „{currency}“." }],
        docs: "use/values.md#number-format"
    },
    {
        id: "highlight",
        group: "values",
        question: { en: "How do I colour cells by their value?", de: "Wie färbe ich Zellen nach ihrem Wert?" },
        keywords: { en: "colour color highlight heat scale data bars conditional formatting", de: "farbe färben hervorheben farbskala datenbalken bedingte formatierung" },
        steps: [ZONES_FOLDED, VALUE_MENU, { en: "Under “{conditional}”, choose “{colorScale}” or “{dataBar}”.", de: "Unter „{conditional}“ „{colorScale}“ oder „{dataBar}“ wählen." }],
        docs: "use/values.md#highlight"
    },
    {
        id: "rename",
        group: "values",
        question: { en: "How do I rename a field or a value?", de: "Wie benenne ich ein Feld oder einen Wert um?" },
        keywords: { en: "rename name label title caption", de: "umbenennen name bezeichnung titel" },
        steps: [
            ZONES_FOLDED,
            { en: "Click a field or a value in {rows}, {columns} or {values}: its menu opens.", de: "Auf ein Feld oder einen Wert in den Bereichen {rows}, {columns} oder {values} klicken, um das Menü zu öffnen." },
            { en: "Choose “{rename}” and type the new name.", de: "„{rename}“ wählen und den neuen Namen eintippen." }
        ],
        docs: "use/values.md#name"
    },
    {
        id: "export",
        group: "export",
        top: true,
        question: { en: "How do I export to Excel?", de: "Wie exportiere ich nach Excel?" },
        keywords: { en: "excel xlsx download spreadsheet", de: "excel xlsx herunterladen tabelle" },
        steps: [
            { en: "Open “{exportLabel}” and choose “{xlsx}”.", de: "„{exportLabel}“ öffnen und „{xlsx}“ wählen." },
            { en: "The same menu has CSV, a web page, printing and the chart as a picture.", de: "Im selben Menü gibt es CSV, eine Webseite, Drucken und das Diagramm als Bild." }
        ],
        docs: "use/export.md#what-each-one-holds"
    },
    {
        id: "export-csv",
        group: "export",
        question: { en: "How do I export to CSV or a web page?", de: "Wie exportiere ich als CSV oder Webseite?" },
        keywords: { en: "csv html web page text download", de: "csv html webseite text herunterladen" },
        steps: [
            { en: "Open “{exportLabel}” and choose “{csv}” or “{html}”.", de: "„{exportLabel}“ öffnen und „{csv}“ oder „{html}“ wählen." },
            { en: "“{csv}” opens two entries: “{csvForExcel}”, and “{csvUnchanged}” for a database or another program, whose texts have no ' in front.", de: "„{csv}“ öffnet zwei Einträge: „{csvForExcel}“ und, für eine Datenbank oder ein anderes Programm, „{csvUnchanged}“, dessen Texte kein ' davor haben.", needs: "unchangedCsv" }
        ],
        docs: "use/export.md#csv-for-excel-or-unchanged"
    },
    {
        id: "print",
        group: "export",
        question: { en: "How do I print or save as PDF?", de: "Wie drucke ich oder speichere als PDF?" },
        keywords: { en: "print pdf paper printer", de: "drucken pdf papier drucker" },
        steps: [
            { en: "Open “{exportLabel}” and choose “{print}”. In the browser's print dialog, print the report or choose to save it as a PDF.", de: "„{exportLabel}“ öffnen und „{print}“ wählen. Im Druckdialog des Browsers den Bericht drucken oder als PDF speichern." }
        ],
        docs: "use/export.md#what-each-one-holds"
    },
    {
        id: "share",
        group: "export",
        top: true,
        question: { en: "How do I save or share a view?", de: "Wie speichere oder teile ich eine Ansicht?" },
        keywords: { en: "save share link url send bookmark", de: "speichern teilen link adresse senden lesezeichen" },
        steps: [
            { en: "“{views}” is under “{more}” now: open “{more}”, then “{views}”.", de: "„{views}“ steht gerade unter „{more}“. Zuerst „{more}“ und dann „{views}“ öffnen.", needs: "viewsInMore" },
            { en: "Open “{views}” and choose “{saveView}…” to keep this view.", de: "„{views}“ öffnen und „{saveView}…“ wählen, um diese Ansicht zu behalten.", needs: "save", unless: "viewsInMore" },
            { en: "There, “{saveView}…” keeps this view.", de: "Dort behält „{saveView}…“ diese Ansicht.", needs: ["save", "viewsInMore"] },
            { en: "“{copyLink}” under “{views}” copies an address that opens the same report.", de: "„{copyLink}“ unter „{views}“ kopiert eine Adresse, die denselben Bericht öffnet.", needs: "link" }
        ],
        docs: "use/views.md#share-a-view",
        needs: "share"
    },
    {
        id: "load-data",
        group: "export",
        top: true,
        question: { en: "How do I use my own file?", de: "Wie nutze ich meine eigene Datei?" },
        keywords: { en: "load import open upload csv json excel file data paste clipboard cells google sheets", de: "laden importieren öffnen hochladen csv json excel datei daten einfügen zwischenablage zellen google sheets" },
        steps: [
            { en: "“{data}” is under “{more}” now: open “{more}”, then “{data}”.", de: "„{data}“ steht gerade unter „{more}“. Zuerst „{more}“ und dann „{data}“ öffnen.", needs: "dataInMore" },
            { en: "Drop a CSV, JSON or Excel file onto the report, or open “{data}” and choose “{loadData}”. The file is read in this browser. Nothing is uploaded.", de: "Eine CSV-, JSON- oder Excel-Datei auf den Bericht ziehen oder „{data}“ öffnen und „{loadData}“ wählen. Die Datei wird in diesem Browser gelesen. Nichts wird hochgeladen." },
            { en: "Cells copied in Excel or Google Sheets: click the report and press {pasteKeys}.", de: "In Excel oder Google Sheets Zellen kopieren, in den Bericht klicken und {pasteKeys} drücken." }
        ],
        docs: "use/load-data.md#load-a-file",
        needs: "import"
    },
    {
        id: "undo",
        group: "export",
        question: { en: "How do I undo a step?", de: "Wie mache ich einen Schritt rückgängig?" },
        keywords: { en: "undo redo back revert mistake", de: "rückgängig wiederholen zurück fehler" },
        steps: [{ en: "Click “{undo}” in the toolbar, or press {undoKeys}. “{redo}” next to it repeats the step.", de: "In der Werkzeugleiste auf „{undo}“ klicken oder {undoKeys} drücken. „{redo}“ daneben wiederholt den Schritt." }],
        docs: "use/views.md#undo-redo-start-over"
    },
    {
        id: "start-over",
        group: "export",
        question: { en: "How do I start over?", de: "Wie fange ich neu an?" },
        keywords: { en: "start over reset new empty clear begin again", de: "neu beginnen zurücksetzen leer anfangen" },
        steps: [
            { en: "Open “{more}”, then “{startOver}”, and choose “{reset}” to go back to the start view.", de: "„{more}“ und dann „{startOver}“ öffnen. „{reset}“ wählen, um zur Startansicht zurückzukehren.", needs: "startOverInMore" },
            { en: "Open “{startOver}” and choose “{reset}” to go back to the start view.", de: "„{startOver}“ öffnen und „{reset}“ wählen, um zur Startansicht zurückzukehren.", unless: "startOverInMore" },
            { en: "“{newEmpty}” there empties the report. {undo} brings it back.", de: "„{newEmpty}“ leert dort den Bericht. {undo} holt ihn zurück." }
        ],
        docs: "use/views.md#start-over"
    },
    {
        id: "full-screen",
        group: "export",
        question: { en: "How do I show the report on the full screen?", de: "Wie zeige ich den Bericht im Vollbild?" },
        keywords: { en: "full screen fullscreen bigger enlarge maximize", de: "vollbild größer vergrößern maximieren" },
        steps: [{ en: "Click “{fullScreen}” above the result, at the right. On a phone, it shows its icon alone. Escape or the same button leaves it.", de: "Rechts über dem Ergebnis auf „{fullScreen}“ klicken. Am Handy zeigt der Knopf nur sein Symbol. Escape oder derselbe Knopf beendet das Vollbild." }],
        docs: "use/layout.md#more-room-for-the-result",
        needs: "fullScreen"
    }
]);

// Collect the names in the built-in steps once. A step can use a label by its own key.
// The cards' {name} is filled later from the marked control.
/** @type {Set<string>} */
const STEP_NAMES = new Set();
for (const { steps } of HELP_TOPICS) {
    for (const { en, de } of steps) {
        for (const [, key] of `${en} ${de}`.matchAll(/\{(\w+)\}/g)) STEP_NAMES.add(key);
    }
}

/**
 * The names a step may use, from the report's labels with the menus' texts: what each control shows.
 * @param {any} labels
 * @param {string} field  the field a step is about, for "Options for {field}"
 * @param {string} [value]  the value a sort goes by, for "Largest {value} first"
 * @param {string} [mod]  "⌘" on a Mac, else the language's Ctrl key: the keys of Undo and of pasting data
 * @param {"rows" | "values"} [target]  where the guide adds a field
 */
export function helpNames(labels, field, value = "…", mod = labels.ctrlKey, target = "rows") {
    const zone = (z) => fill(labels.addTo, { zone: labels.zones[z] });
    const words = labels.core?.referenceLines ?? {};
    /** @type {Record<string, string>} */
    const names = {
        rows: labels.zones.rows,
        columns: labels.zones.cols,
        values: labels.zones.values,
        zonesTitle: labels.zonesTitle,
        more: labels.more,
        moveToTitle: labels.moveToTitle,
        remove: labels.remove,
        field,
        searchFields: labels.searchFields,
        optionsFor: fill(labels.fieldMenu, { field }),
        showMe: HELP_TEXTS[labels.lang === "de" ? "de" : "en"].showMe,
        addToZone: zone(target),
        addToFilters: zone("filters"),
        filter: labels.filterTopic,
        undoKeys: `${mod}Z`,
        pasteKeys: `${mod}V`,
        quickChoices: labels.quickTitle,
        topItems: labels.topN,
        top10: fill(labels.topBadge, { count: 10 }),
        sortLargest: fill(labels.sortValueDesc, { value }),
        sortSmallest: fill(labels.sortValueAsc, { value }),
        grandTotal: labels.showAsNames?.percentOfGrandTotal,
        group: labels.groupTopic,
        sum: labels.core?.aggregators?.sum,
        currency: labels.formats?.currency,
        lines: labels.chartTypes?.line,
        valueLabelValue: labels.valueLabelNames?.value,
        legendOff: labels.legendNames?.off,
        average: words.average,
        trend: words.trend,
        xlsx: labels.exportXlsx,
        // alone where the host leaves the unchanged CSV out (help-panel.jsx)
        csv: labels.exportCsv,
        csvForExcel: labels.exportCsvForExcel,
        csvUnchanged: labels.exportCsvUnchanged,
        html: labels.exportHtml,
        png: labels.exportPng,
        svg: labels.exportSvg,
        print: labels.exportPrint
    };
    for (const key of STEP_NAMES) {
        if (!Object.hasOwn(names, key) && Object.hasOwn(labels, key)) names[key] = labels[key];
    }
    return names;
}

/**
 * A text of the help with its names filled in.
 * @param {string} text
 * @param {Record<string, string>} names
 */
export const helpText = (text, names) => fill(text, names);

/**
 * The most questions the list shows before "All questions": the host's own first, then the built-in
 * ones marked `top`. Every question marked `top` fits (test/help.test.js).
 */
export const HELP_LIST = 12;

/** The most own questions of a host, and the longest texts of one. */
export const OWN_LIMITS = Object.freeze({ count: 50, id: 64, question: 200, answer: 2000, group: 60 });

/**
 * @typedef {string | { en: string, de?: string }} HelpText  one text for every language, or English and German
 * @typedef {object} HelpTopicInput  a question of the host's own
 * @property {string} id  letters, digits, "-" and "_"; not a built-in question's id
 * @property {HelpText} question
 * @property {HelpText} answer  shown as text; a line break starts a paragraph
 * @property {HelpText} [group]  a heading of its own, or a built-in group's id; without it "General"
 * @property {string | false} [docs]  the address "Read more" opens, or false for none
 * @property {{ target: string, text?: HelpText }} [show]  "Show me" rings the page's element with the id `target` (like `id`) and its card says `text`, else the answer's first paragraph
 * @typedef {{ builtIn?: boolean | string[], own?: HelpTopicInput[] }} HelpTopicsInput
 * @typedef {{ target: string, text: Text | null }} OwnShow
 * @typedef {{ id: string, own: true, group: string | Text, question: Text, answer: Text, docs?: string | false, show?: OwnShow }} OwnTopic
 */
