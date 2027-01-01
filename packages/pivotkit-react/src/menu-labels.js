/*
 * The texts only the menus show (the chip menus, the chart type, Options, Views, the filter and the
 * drill-down), in English; German is menu-labels-de.js, a chunk of its own. They load with the menus
 * (menus.js), so the first load of a page stays small; menuLabels() adds them to the report's
 * labels, with a host's text for one of them (the `labels` prop, kept aside by resolveLabels) over the default, as for any other label.
 */

import { MENU_TEXTS, mergeLabels } from "./labels.js";

/** @typedef {typeof en} MenuTexts */

export const en = {
    // the "i" next to a setting that needs explaining (Options → Help → Show explanations)
    aboutSetting: "About {setting}",
    settingInfo: {
        grandTotalRow: "A last row with the total of every column.",
        grandTotalColumn: "A last column with the total of every row.",
        rowSubtotals: "With two or more fields in Rows: a subtotal row (“North Total”) under each group of the outer field that has more than one item.",
        colSubtotals: "With two or more fields in Columns: a subtotal column (“North Total”) after each group of the outer field that has more than one item.",
        along: "The direction the calculation walks: Rows goes down the rows of each column, Columns across the columns of each row. A running total adds up along it, a difference compares with the item before it.",
        showAs: "Shows each value as a share, a difference, a running total or a rank instead of the number itself. For percentages, a tip above the result says what 100% is.",
        exportXlsx: "Every number with all its decimals, formats kept, ready to calculate with.",
        exportCsv: "The table as it is shown, with its totals and its percentages, as plain text. A text that Excel, LibreOffice or Google Sheets could run as a formula gets a ' in front: @anna becomes '@anna. Numbers stay as they are.",
        exportCsvUnchanged: "The same table, every text exactly as it is here, without a ' in front. To read into another program, or into this report again. Do not open it in Excel: a text that looks like a formula can run as one there.",
        // after the "i" of a CSV for Excel, while the menu has the unchanged one
        csvOther: "For another program, take “{name}”.",
        exportHtml: "A page with the table as it is shown, the chart when the chart is shown, and the filters: opens in any browser, prints well.",
        exportPng: "The chart as it is drawn here, as a picture at twice the screen's resolution. For a slide or a message.",
        exportSvg: "The chart as a drawing that stays sharp at any size. For a document, a print layout or a drawing program.",
        exportPrint: "The same report in the browser's print dialog: print it, or pick Save as PDF there.",
        exportDataCsv: "All the original rows behind the report, before grouping, filters and totals, with every field. For your own analysis. A text that Excel, LibreOffice or Google Sheets could run as a formula gets a ' in front: @anna becomes '@anna. Numbers keep all their digits. An Excel in the report's language opens it with a double click.",
        exportDataCsvUnchanged: "The same rows, every text exactly as it is in the data, without a ' in front, always with a comma between values and a decimal point. For another program, or to build this report again elsewhere with its view (Views → Download view). Do not open it in Excel: a text that looks like a formula can run as one there.",
        exportDataJson: "The same rows as JSON, for a program: numbers as numbers, text as text, a blank as null.",
        copyTable: "The table as it is shown, headers and totals included: tab-separated, pastes into Excel or Google Sheets as columns.",
        copyDataJson: "The table's numbers with their labels as JSON, for a program. Not the view itself: that is Views → Copy view as JSON.",
        drillCsv: "The rows as the panel shows them, with a header row. A text that Excel, LibreOffice or Google Sheets could run as a formula gets a ' in front: @anna becomes '@anna. Numbers stay as they are.",
        drillCsvUnchanged: "The same rows, every text exactly as it is here, without a ' in front. To read into another program. Do not open it in Excel: a text that looks like a formula can run as one there.",
        drillCopy: "The rows as the panel shows them, with a header row: tab-separated, pastes into Excel or Google Sheets as columns.",
        drillJson: "The rows as JSON objects, with the data's field names and raw values, for a program.",
        groupLabels: "With two or more fields in Rows: the outer field's items written once under the axis, below their categories.",
        chartColors: "A switch shows or hides each series or slice. The colour beside it fixes its colour by name, in the view and in every chart that shows that name.",
        tooltip: "Automatic: a bar, segment or point shows only itself. Between them, every series shows. Stacked sums and counts also show the total. All series: always every series of that category. Share in the tooltip adds the share of sums and counts: of the series' total with one series, of the category's total with several. Not for averages, values below zero or a category with one value left.",
        stackPercent: "Each stack fills the axis; each part shows its share. Value labels show the share too. Only for sums and counts. A stack with parts below zero does not fill the axis, and one that adds up to nothing is left out.",
        zoom: "A slider under the axis shows a part of the categories. Automatic: with more than 20 categories, or when the axis would leave out 3 names or more between two. The arrow keys move it once it has the focus. Off shows every category. Files and prints show every category.",
        labelPosition: "Outside: each slice's name and number next to it. Inside: the number on the slice, the names in the legend; outside when a donut's ring is too thin for it.",
        sharedView: "Only admins can change shared views.",
        valuesFilter: "Values are not filtered here: filter a field on Rows or Columns through its menu, or move a field to Filters."
    },
    // a menu in levels: the way back, a level's title, the search of a menu
    back: "Back",
    backTo: "Back to the menu of {name}",
    levelTitle: "{name} › {topic}",
    // the state of a toolbar button's row in More: Start over with nothing to reset, Views with no view loaded
    atStartView: "At the start view",
    noViewLoaded: "No view loaded",
    searchMenu: "Search in the menu of {name}",
    searchMenuShort: "Search in this menu (key /)",
    searchResults: "Results",
    searchNothing: "Nothing found. Try another word, or clear the search.",
    searchMore: { one: "1 more result. Type more to narrow the search.", other: "{count} more results. Type more to narrow the search." },
    // the menu of "+ Add" in a zone: a field there already, one that moves, a second value
    addAlready: "Already in {zone}.",
    addMoves: "Moves it from {zone}.",
    addSecond: "Adds a second value of it.",
    // the topics of a field's menu and what they show when nothing is set
    sortByValue: "Sort by value",
    sortOldestShort: "Oldest",
    sortNewestShort: "Newest",
    // back to the order of a new view (#917), and why it is greyed out
    sortOrder: "Sort order",
    sortDefault: "Default order",
    sortIsDefault: "Already the default order.",
    sortDefaultKeywords: "reset unsorted",
    filterTopic: "Filter",
    filterAll: "All",
    groupTopic: "Group",
    groupNoneShort: "None",
    off: "Off",
    moveToTitle: "Move to",
    topOwn: "Top N…",
    binsOff: "Remove ranges",
    // the Filter level: how many items the list keeps, the condition on a value as a sentence
    valueConditionTitle: "Condition on a value",
    nameHint: "Applies with Enter or when you leave the field; Escape gives the name back.",
    // more words the search of a menu finds an entry by
    showAsKeywords: "percent % share",
    nameKeywords: "rename label title",
    // a field's own name in the report (#158)
    fieldNameHint: "The table, the chart and the exports show this name.",
    fieldNameReset: "Use the field's name",
    filterKeywords: "values pick choose rule rules condition range dates",
    formatDecimals: { one: "Number, {count} decimal", other: "Number, {count} decimals" },
    // the Filter level: what it keeps in words, what its buttons take away, its folded part
    listAnd: " and ",
    // the Filter level's summary card: what shows, why not the rest, the rows and the data's dates
    summaryAll: "All {total} {noun} shown",
    summarySome: "{shown} of {total} {noun} shown",
    summaryNone: "Nothing shown",
    summaryOk: "Every item is picked, no rules.",
    summaryKept: "Every item is picked; the rules keep them all.",
    summaryQuickOnly: "Every item is picked; {quick}.",
    summaryPicks: "{count} left out by your picks",
    summaryQuick: "{count} outside {quick}",
    // {items}: the items left out; the plural form goes by the number of rules
    summaryRules: { one: "{items} left out by the rule", other: "{items} left out by the rules" },
    summaryTotals: { one: "{items} left out by the rule on the total", other: "{items} left out by the rules on the totals" },
    summaryRows: "{rows} of {total} rows",
    summaryData: "data {range}",
    yearsAll: "{years} combined",
    yearsOne: "{year} only",
    emptyPicks: "Nothing is picked.",
    emptyRules: "No {noun} meets {rules}.",
    emptyTotal: "No {noun} has a total {rule} – {spread}.",
    totalSpread: "the totals go from {low} ({lowItem}) to {high} ({highItem})",
    totalWords: "{measure} that {op} {number}",
    totalWordsTwo: "{measure} that {op} {from} and {to}",
    resetFilter: "Reset filter",
    // the nouns of a field's items, by its grouping ("3 of 12 months shown")
    nouns: {
        item: { one: "item", other: "items" },
        value: { one: "value", other: "values" },
        date: { one: "date", other: "dates" },
        year: { one: "year", other: "years" },
        quarter: { one: "quarter", other: "quarters" },
        month: { one: "month", other: "months" },
        week: { one: "week", other: "weeks" },
        day: { one: "day", other: "days" },
        weekday: { one: "weekday", other: "weekdays" },
        hour: { one: "hour", other: "hours" },
        range: { one: "range", other: "ranges" }
    },
    // the Filter level of a date field: its quick choices ("Last [5] years" around the number typed),
    // each with the data's share and the rows it keeps, the ones not offered, the reference date
    quickTitle: "Quick choices",
    quickCount: { year: "Number of years", quarter: "Number of quarters", month: "Number of months", week: "Number of weeks", day: "Number of days" },
    quickRows: "{rows} rows",
    quickHidden: { one: "{choices} is not offered: the data end {latest}.", other: "{choices} are not offered: the data end {latest}." },
    // under the choice that is set: whether its periods take the current one ("Last 3 months" with November)
    quickCurrent: { year: "Include the current year", quarter: "Include the current quarter", month: "Include the current month", week: "Include the current week", day: "Include today" },
    // the rare choices, folded: Next N, Before the last N, rolling periods
    quickMore: "More choices",
    quickRolling: "Rolling instead of whole calendar periods",
    // the names of the unit selects, after their choice: "Unit of “Last …”"; This's select picks the period
    quickUnitOf: "Unit of “{choice} …”",
    quickThisUnit: "Current period",
    anchorLabel: "Counted back from",
    anchorToday: "today ({date})",
    anchorLatest: "the latest record ({date})",
    anchorFirst: "the first record ({date})",
    anchorDate: "a date…",
    anchorDay: "The date counted from",
    // the date field without a whole date: the range keeps the one before
    anchorDayIncomplete: "Enter a whole date; the ranges still count from {date}.",
    anchorDayHidden: "The ranges count from {date}. This field cannot show that date. Enter a date to change it.",
    // under a choice whose current period has no data (the data end before it)
    anchorUseLatest: "Count back from the latest record ({date}) instead",
    quickLine: "Quick choice: {text}",
    changeAbove: "change it above",
    // a cyclic grouping ("month of the year") combines the years: the ones ticked
    yearsCombined: "Years combined",
    yearsCombinedHint: "one {noun} over the years ticked",
    yearsCombinedOne: "The table shows {year} only.",
    // the foldable sections: the items to pick, the rules, with their state and what takes them off
    pickItems: "Pick items",
    picksState: "{picked} of {total} picked",
    picksAll: "all {total} picked",
    clear: "Pick all again",
    clearPicks: "Pick all again",
    rulesState: { one: "{count} rule", other: "{count} rules" },
    rulesNoneState: "No rules",
    removeAll: "Remove",
    removeRules: "Remove the rules",
    tailOut: { one: "Left out by the rules ({count}) – its tick applies again once they go", other: "Left out by the rules ({count}) – their ticks apply again once they go" },
    rulesKeep: "Keep the {noun} for which all of these are true:",
    rulesNone: "Keep the {noun} for which all of these are true. Add one below.",
    ruleKeeps: "Keeps {kept} of {total} {noun}",
    ruleKeepsNone: "Keeps 0 of {total} {noun} – {spread}.",
    ruleIncomplete: "Applies once it is complete.",
    explainRule: "Explain this rule",
    // the "i" of a rule: what it compares, with an example
    ruleInfo: {
        number: "Compares the value itself, not its total. Example: “is between 20 and 25” keeps the values from 20 to 25.",
        date: "Compares each date by its calendar day. Example: “is before Mar 1, 2022” keeps every day up to Feb 28, 2022.",
        group: "Compares each {noun} by its place on the time line. Example: “is from 2022” keeps 2022 and every later one.",
        cyclic: "Compares each {noun} by its place in the year, over all the years combined. Example: “is from Jun” keeps Jun to Dec.",
        total: "The total is the {noun}’s Grand Total – the {measure} over {scope}, as the Grand Total row shows it – not a single cell. Example: “is greater than 20” keeps the {nouns} whose total is above 20.",
        name: "Compares the name of each {noun} as the table writes it. Example: “contains ar” keeps Mar and March."
    },
    scopeItems: "all {count} {field} items",
    scopeDates: "the dates {range}",
    scopeRows: "every row",
    // the searchable picker of a rule's item (a long list): its search, its matches
    pickerSearch: "Search items",
    pickerMatch: "{count} of {total} match",
    pickerNone: "No match",
    // the rules under "More ways to filter", all of them together: on the item, its total, its name
    rulesTitle: "Rules",
    ruleAnd: "and",
    addRule: "Add a rule",
    addRuleItem: "Filter by {field}",
    addRuleTotal: "Filter by total",
    addRuleName: "Filter by name",
    removeRule: "Remove this rule",
    rulesFull: "At most {max} rules per field.",
    ruleName: "The name",
    ruleValue: "Value",
    ruleDate: "Date",
    dateOps: { "=": "is", "!=": "is not", ">": "is after", ">=": "is from", "<": "is before", "<=": "is up to", between: "is between", notBetween: "is not between" },
    lastOp: { one: "is in the last", other: "is in the last" },
    ruleUnits: { year: { one: "year", other: "years" }, month: { one: "month", other: "months" }, day: { one: "day", other: "days" } },
    // a rule on the total, as a sentence: "Product items whose / Count of Cycle / is greater than / 3"
    ruleWhose: "{field} items whose total",
    ruleFixed: "Kept as the view has it; the rules here cannot change it yet.",
    blanksOut: "Blank items are not kept.",
    // under the rules on the items: the field's blank items kept with them
    rulesBlanks: { one: "Also keep items without a value ({rows} row)", other: "Also keep items without a value ({rows} rows)" },
    ruleUnit: "Unit",
    moveLeft: "Move left",
    moveRight: "Move right",
    // the last item of a chip menu: takes the field (or value) out of the report
    remove: "Remove field",
    // the hint of "Automatic" in the chart type menu: the type it draws for this view
    chartAutoNow: "Now: {type}",
    // a chart type that needs more values than the report has (bars and lines need two)
    chartNeedsValues: "Needs two values.",
    // the Views menu: the host's shared views, the user's own ("My views") and the browser store
    sharedViews: "Shared views",
    myViews: "My views",
    noViews: "No saved views yet.",
    // My views of the browser store while it is empty: one line with the storage note's gist
    noViewsStore: "None yet. Saved views stay in this browser only.",
    publishView: "Publish {name} as a shared view",
    publishConfirm: "Publish “{name}” as a shared view? Everyone who uses this report sees it.",
    publishAction: "Publish",
    storeNote: "Kept in this browser only: not on other devices, and gone when the site's data is cleared.",
    storeFull: "this browser keeps at most {max} views",
    storeTooLarge: "the views would take more than {max} characters",
    storeRefused: "this browser did not keep it (storage blocked or full)",
    storeChanged: "the views were changed in another tab; open the menu again",
    // next to a saved view made on a workbook's sheet, while a workbook is shown
    viewSheet: "Sheet “{sheet}”",
    // Delete and Publish of such a view, and their questions, name the sheet too: two views of one
    // name can be kept, one per sheet
    viewOnSheet: "{name} on sheet “{sheet}”",
    deleteConfirmSheet: "Delete “{name}” on sheet “{sheet}”?",
    publishConfirmSheet: "Publish “{name}” on sheet “{sheet}” as a shared view? Everyone who uses this report sees it.",
    // what a save, a delete or a publish in the Views menu came to; "Rejected": the host refused
    // without saying why (a rejected promise without a message)
    toastSaved: "View “{name}” saved",
    toastDeleted: "View “{name}” deleted",
    toastPublished: "View “{name}” published",
    toastSaveFailed: "The view could not be saved: {message}",
    toastDeleteFailed: "The view could not be deleted: {message}",
    toastPublishFailed: "The view could not be published: {message}",
    toastSaveRejected: "The server could not save the view.",
    toastDeleteRejected: "The server could not delete the view.",
    toastPublishRejected: "The server could not publish the view.",
    deleteView: "Delete {name}",
    deleteConfirm: "Delete “{name}”?",
    deleteAction: "Delete",
    saveView: "Save current view",
    viewName: "Name of the view",
    // the Views menu's first group: the view shown; Save writes the loaded view under its name
    thisView: "This view",
    saveNamed: "Save “{name}”",
    saveAs: "Save as…",
    saveSharedLocked: "Shared view: you cannot change it. Use Save as.",
    saveNotInViews: "Not saved yet. Use Save as.",
    replaceConfirm: "“{name}” exists. Replace it?",
    replaceAction: "Replace",
    replaceSharedConfirm: "Replace the shared view “{name}” for everyone?",
    save: "Save",
    cancel: "Cancel",
    expandAll: "Expand all",
    collapseAll: "Collapse all",
    // chip menus
    aggregation: "Summarize by",
    moreStatistics: "More statistics",
    showAsNone: "The value itself",
    moreCalculations: "More calculations",
    showAsNames: {
        percentOfGrandTotal: "% of grand total",
        percentOfRowTotal: "% of row total",
        percentOfColumnTotal: "% of column total",
        percentOfParentRow: "% of parent row",
        percentOfParentColumn: "% of parent column",
        differenceFromPrevious: "Difference from previous",
        percentDifferenceFromPrevious: "% difference from previous",
        runningTotal: "Running total",
        percentRunningTotal: "% running total",
        rankAscending: "Rank, smallest first",
        rankDescending: "Rank, largest first"
    },
    along: "Along",
    format: "Number format",
    formatAuto: "Automatic",
    formats: {
        number: "Number",
        "number:0": "Number, no decimals",
        "number:2": "Number, 2 decimals",
        integer: "Whole number",
        currency: "Currency",
        percent: "Percent",
        compact: "Compact",
        bytes: "Bytes (KB, MB)",
        "duration:h": "Duration from hours",
        "duration:s": "Duration from seconds"
    },
    // more words the search finds a format by
    formatKeywords: { "number:0": "whole integer", compact: "short thousand K million M" },
    conditional: "Highlight",
    conditionalNone: "None",
    // Highlight › Colour scale: its colours, low to high
    scaleColors: "Colours",
    scaleKeywords: "colour color scale palette",
    scaleNames: { theme: "Theme colours, light to dark", blueOrange: "Low blue, high orange", blueRed: "Low blue, high red", redGreen: "Low red, high green" },
    scaleRedGreenHint: "Some people cannot tell red and green apart. Blue and orange are easier.",
    scaleOwn: "The view's own colours",
    // Highlight › Colour scale of three colours: the value that gets the middle one
    scaleMiddle: "Neutral middle",
    scaleMiddleKeywords: "middle centre center midpoint zero target threshold diverging",
    scaleMiddleAuto: "Automatic",
    scaleMiddleAutoNote: "Halfway between the smallest and the largest value",
    scaleMiddleZero: "At 0",
    scaleMiddleZeroNote: "Below 0 one colour, above 0 the other",
    scaleMiddleOwn: "Own value",
    scaleMiddleOwnNote: "Such as a target or a limit",
    scaleMiddleHint: "This value gets the neutral colour. The same distance is equally strong on both sides.",
    scaleMiddlePercent: "Type 5 for 5%.",
    // the small menu at a clicked bar, point or slice of the chart (#53)
    pointMenu: "Filter or open {name}",
    pointRows: "Show the rows",
    pointOnly: "Only {item}",
    pointWithout: "Without {item}",
    colorScale: "Colour scale",
    dataBar: "Data bars",
    rename: "Name",
    sortOldest: "Oldest first",
    sortNewest: "Newest first",
    groupNone: "No grouping (every date and time)",
    groupTimeline: "One item per period",
    groupCyclic: "Same period, years combined",
    // under the range when the field is filtered: what a new grouping does to the filter
    groupClearsFilter: "Another grouping starts with every item; Undo brings the filter back.",
    groupDataRange: {one: "Data before filters: {range} ({count} day)", other: "Data before filters: {range} ({count} days)"},
    groupYearsTogether: {one: "{count} year together", other: "{count} years together"},
    unitHints: {
        year: "2025", yearQuarter: "Q1 2025", yearMonth: "Jan 2025", yearWeek: "2025-W03", day: "Jan 15, 2025",
        quarter: "Q1 of every year", month: "Jan of every year", week: "W03 of every year", weekday: "Mon to Sun", hour: "00:00 to 23:00",
        bin: ""
    },
    bins: "Number ranges",
    binsState: "Ranges of {size} from {start}",
    binSize: "Range size",
    binStart: "Starting at",
    binStartFar: "Ranges from {start} cannot hold this field's values ({min} to {max}): every row would be blank. Pick a start closer to them.",
    apply: "Apply",
    // the Top items level
    topN: "Top items",
    topCount: "Count",
    bottom: "Bottom",
    topBy: "by",
    topTies: "Also show items with the same value as the last one",
    // under it: how many items the top shows (the field first on its axis), else that a group can show more
    topShown: { one: "{count} item shown", other: "{count} items shown" },
    topTiesGroups: "A group can show more than {count} items.",
    searchValues: "Search values",
    selectAll: "Select all",
    selectNone: "Select none",
    // beside Select all and Select none in a field's Filter level, whose every tick applies at once
    appliesAtOnce: "Applies at once",
    onlyThis: "Only",
    partialList: "The list is incomplete. Untick a listed value to leave it out.",
    searchListed: "Search listed values only",
    // beside a list cut at the limit: what the picks leave out beyond it; a tick that did not fit
    unlistedOut: "Some values that are not listed are left out too.",
    picksFull: "Nothing was changed: a selection can name at most {max} values. Use a rule instead.",
    listedCount: "{count} listed",
    scopeAll: "all {field} items",
    valuesShown: "{shown} of {total} values; search to find more",
    conditionNumber: "Only if the name…",
    conditionNone: "(any name)",
    conditionValue: "Text",
    selected: "{count} selected",
    // every value ticked and no condition: the filter keeps everything
    selectedAll: "All {count} selected · nothing filtered yet",
    // the Export menu
    exportDownload: "Download",
    exportCopy: "Copy",
    exportXlsx: "Excel workbook (.xlsx)",
    // what the row that opens the two CSVs holds
    exportCsvKinds: "for Excel, unchanged",
    // that row, and the one CSV where the host leaves the unchanged one out
    exportCsv: "CSV (.csv)",
    exportCsvForExcel: "CSV for Excel (.csv)",
    exportCsvUnchanged: "CSV, unchanged (.csv)",
    // the second line of every CSV entry
    csvForExcel: "Against formulas: a ' before some texts",
    csvForPrograms: "For a database, a CRM, other programs",
    exportChart: "Chart",
    exportChartKinds: "image, SVG",
    exportPng: "Chart as image (.png)",
    exportSvg: "Chart as SVG (.svg)",
    exportHtml: "HTML report (.html)",
    // shown nowhere since Print stands under Download; kept for hosts whose `labels` set it
    exportPrintGroup: "Print",
    exportPrint: "Print or save as PDF…",
    exportPngNeedsChart: "Switch to Chart first.",
    exportNeedsField: "Add a field first.",
    exportNeedsRows: "The data has no rows yet.",
    exportDataGroup: "Source data",
    exportAllRows: "All rows",
    exportDataCsv: "All rows as CSV (.csv)",
    exportDataCsvForExcel: "All rows as CSV for Excel (.csv)",
    exportDataCsvUnchanged: "All rows as CSV, unchanged (.csv)",
    exportDataJson: "All rows as JSON (.json)",
    copyTable: "Copy table",
    copyChart: "Copy chart image",
    toastChartCopied: "Chart copied as an image",
    toastImageCopyBlocked: "This page does not allow copying the image.",
    toastChartNotDrawn: "The chart is not drawn yet. Try again in a moment.",
    downloadPng: "Download PNG",
    copyDataJson: "Copy data as JSON",
    toastTableCopied: "Table copied: tab-separated, pastes into Excel or Google Sheets as columns",
    toastDataCopied: "Data copied as JSON",
    toastCopyBlocked: "This page does not allow copying. Download a file instead.",
    toastPrintBlocked: "This page does not allow printing the report. Download the HTML report instead.",
    // drill-down
    drillTitle: "Rows behind this value",
    drillCount: { one: "{count} row", other: "{count} rows" },
    drillShown: "Showing the first {shown} of {count} rows",
    drillCopy: "Copy",
    drillJson: "Copy as JSON",
    drillCsv: "Download CSV",
    drillCsvForExcel: "Download CSV for Excel",
    drillCsvUnchanged: "Download CSV, unchanged",
    drillXlsx: "Download Excel",
    // what an export of the panel's rows holds: all of them, or the first of more
    drillPart: "{shown} of {count} rows",
    drillCopied: "Copied {rows}: tab-separated, pastes into Excel or Google Sheets as columns",
    drillCopiedJson: "Copied {rows} as JSON",
    drillExported: "Exported {file} ({rows})",
    drillExportNote: "Holds the first {shown} of {count} rows, as shown here.",
    // More's group of the tips' and the help's switches, while the report has its help (`help`)
    tipsAndHelp: "Tips and help",
    helpInToolbar: "Help button in the toolbar",
    showTips: "Show tips",
    // the "i" of the settings, the zones and the field descriptions
    showSettingInfo: "Show explanations",
    resetTips: "Show dismissed tips again",
    // read after the state of a menu row when it is not the default (its dot)
    sectionChanged: ", changed",
    help: "Help",
    // More's first entry without the report's help (`help={false}`): it opens Help
    helpAndShortcuts: "Help and keyboard shortcuts",
    shortcutsTitle: "Keyboard shortcuts",
    // the keys of the shortcuts; "Mod" is Ctrl, or ⌘ on a Mac
    keys: { Mod: "Ctrl", Shift: "Shift", "Arrow keys": "Arrow keys", Enter: "Enter", Space: "Space", Escape: "Escape", F10: "F10" },
    shortcuts: {
        undo: "Undo",
        redo: "Redo",
        move: "Move between values in the table",
        open: "Open the rows behind a value; sort by a header; open a menu",
        drag: "Pick up a field or chip, and drop it",
        close: "Close a menu, a panel or a tip",
        fields: "In the field list: up and down between fields, left and right to a field's drag handle, its “i” and its menu",
        fieldMenu: "Open the menu of the field in focus",
        paste: "Paste cells or lines copied from Excel, Google Sheets or a text file as the report's data"
    },
    valueLabels: "Value labels",
    valueLabelNames: { auto: "Automatic", off: "Off", value: "Value", percent: "Percent", both: "Value and percent" },
    legend: "Legend",
    legendNames: { auto: "Automatic", bottom: "Bottom", right: "Right", off: "Off" },
    chartTitle: "Title",
    chartTitleNone: "No title",
    smoothLines: "Smooth lines",
    // the chart's reference lines (Average, Trend and Target are pivotkit-core's words, labels.core)
    referenceLines: "Reference lines",
    targetNone: "No target",
    // the Reference lines row when none is on
    linesOff: "Off",
    // the switch for a dot with ▲ or ▼ at each series' highest and lowest value
    linesExtremes: "High and low points",
    targetPercent: "A percentage: type 25% or 0.25.",
    targetPercent100: "A percentage: type 25 or 25%.",
    // a bare number above 1 for a value shown as a share: {typed} as typed, {shown} what it means
    targetPercentHigh: "{typed} is {shown}. Type {typed}% for {share}.",
    targetRemove: "Remove the target",
    // why a reference line is not offered (pivotkit-core's referenceLineRules notes)
    linesNotes: {
        noTotal: "These lines need a total. Switch to Bars, not stacked, to draw them.",
        negative: "A stack with values below zero has no single total, so it gets no average and no trend.",
        percentStack: "Every stack to 100 % is the same height, so it gets no lines.",
        noTime: "A trend needs dates on Rows, in date order.",
        byIndex: "Some categories have no date, so the trend counts them as evenly spaced.",
        mixedUnits: "The values have different units, so one target does not fit them.",
        table: "The lines show here once the chart is drawn."
    },
    labelPosition: "Labels",
    labelPositionNames: { outside: "Outside", inside: "Inside" },
    axisLabels: "Axis labels",
    axisLabelNames: { auto: "Automatic", all: "All (slanted)", nth: "Every n-th" },
    // horizontal bars write every name straight (#963)
    axisLabelAllStraight: "All",
    groupLabels: "Group labels under the axis",
    groupLabelNames: { auto: "Automatic", on: "On", off: "Off" },
    tooltip: "Tooltip",
    tooltipNames: { auto: "Automatic", axis: "All series" },
    zoom: "Zoom slider",
    zoomNames: { auto: "Automatic", on: "On", off: "Off" },
    stackPercent: "Stacked to 100 %",
    shownSeries: "Entries",
    // the search still finds Entries by its former name
    shownSeriesKeywords: "series",
    seriesShownOf: "{shown} of {count} shown",
    chartAxis: "Axis",
    chartLayout: "Layout",
    tooltipShare: "Share in the tooltip",
    // the line under a choice of Chart settings that says what it does (#916): what Automatic
    // writes or where it puts the legend, by chart, Every n-th, All on horizontal bars, the trend
    // and the share in the tooltip
    chartNotes: {
        none: "None; the tooltip shows the numbers.",
        names: "Each slice's name.",
        shares: "Each slice's share.",
        treemap: "Each tile's name and value.",
        heatmap: "The numbers, up to 200 filled cells, when the cells are large enough.",
        legend: "Above, with two or more series.",
        legendSlices: "Above.",
        axis: "Straight if they fit, else slanted; every n-th if still too many.",
        axisSide: "All if they fit, else every n-th.",
        nth: "Straight, with gaps so none overlap.",
        allStraight: "Every name, straight, even where they overlap.",
        trend: "A straight line that best fits the values.",
        share: "Sums and counts with their share of the total, such as 25%. Not for averages."
    },
    colorOf: "Colour of {name}",
    colorDefault: "Default",
    colorRemove: "Remove",
    colorsNotShown: "Colours of names not shown",
    seriesOnly: "The only series is always shown",
    defaultName: "Use the default name",
    // sharing a view (the Views menu): the group's title
    shareThisView: "Share this view",
    copyLink: "Copy link",
    copyJson: "Copy view as JSON",
    downloadView: "Download view (.pivotkit.json)",
    // said where a view leaves the report as a file, as JSON or as a link
    sharePrivacy: "A view holds the names of fields and, in its filters, the values chosen there: share it only where those may be seen.",
    // before sharePrivacy, on a report with a server whose link keeps parameters
    shareKeeps: "The link keeps {params}. Whoever opens it sees the data their own account may see.",
    loadView: "Open view file…",
    loadViewHint: "Paste a view file, a view as JSON or a link, or choose a .pivotkit.json file.",
    loadViewText: "View as JSON or link",
    chooseFile: "Choose file…",
    load: "Load",
    // before a view for other data is loaded: what does not fit, and the choices
    loadCheckTitle: "This view may not fit this data",
    loadAnyway: "Load anyway",
    switchAndLoad: "Switch to “{source}” and load",
    switchStartsFresh: "Switching shows the other data with this view; Undo starts there.",
    numberInvalid: "Enter a number, such as {example}.",
    countInvalid: "Enter a whole number of 1 or more.",
    countMax: "Enter a whole number up to {max}.",
    sizeInvalid: "Enter a number above 0, such as {example}.",
    // a date rule's text field (years outside 1 to 9999): its format under it, and in its place while the text is no day
    dateHint: "As YYYY-MM-DD, such as 2025-03-15",
    dateInvalid: "Enter a date as YYYY-MM-DD, such as 2025-03-15. Years before 0 take a minus and six digits, such as -000044-03-15.",
    valueFilterBy: "Value",
    valueFilterOp: "Condition",
    valueFilterNumber: "Number",
    valueFilterTo: "and",
    // a value condition as a sentence: "… whose Sum of Units is greater than 10"
    valueOps: { "=": "is", "!=": "is not", ">": "is greater than", ">=": "is at least", "<": "is less than", "<=": "is at most", between: "is between", notBetween: "is not between" },
    // the second group of a level's choices
    moreFormats: "More formats",
    // Options: the totals, and why one would change nothing; expand and collapse all, and what they did
    totals: "Totals",
    grandTotalRow: "Grand total row",
    grandTotalColumn: "Grand total column",
    rowSubtotals: "Row subtotals",
    colSubtotals: "Column subtotals",
    needsRowField: "Needs a field in Rows.",
    needsColField: "Needs a field in Columns.",
    needsRowFields: "Needs two or more fields in Rows.",
    needsColFields: "Needs two or more fields in Columns.",
    needsValue: "Needs a field in Values.",
    expandNothing: "Nothing is collapsed.",
    collapseNeedsRows: "Needs two or more fields in Rows.",
    collapseAllDone: "Every group is collapsed already.",
    groupsCollapsed: { one: "{count} group collapsed", other: "{count} groups collapsed" },
    groupsExpanded: { one: "{count} group expanded", other: "{count} groups expanded" },
    // Expand all and Collapse all in Chart settings › Layout, named by the fields of Rows (the table's
    // Collapse all shows chartShowOnly as its hint); the plain words with one field in Rows
    chartShowEach: "Show each {field}",
    chartShowOnly: "Show {field} only",
    chartShowDetails: "Show details",
    chartShowTotals: "Show group totals only",
    // Layout's row: how the groups of Rows show now
    chartFoldEach: "Each {field}",
    chartFoldOnly: "{field} only",
    chartFoldSome: "Some groups collapsed",
    // what sharing and the exports said (share-actions.js, export-run.js)
    toastExported: "Exported {file}",
    // after the note of an Excel file; {max}: the characters a cell of Excel holds
    cellsCut: { one: "{count} cell was cut to {max} characters, Excel's limit. A CSV file has the whole text.", other: "{count} cells were cut to {max} characters, Excel's limit. A CSV file has the whole text." },
    exportTooLong: "the cells hold more than {max} characters in all. Filter the report, or take off a field or value with long texts.",
    toastLinkCopied: "Link copied",
    // a report with a server: the parameters the copied link keeps in its address
    toastLinkCopiedWith: "Link copied, with {params}",
    toastJsonCopied: "View copied as JSON",
    toastCopyFailed: "This page does not allow copying. Use “Download view” instead.",
    toastLinkTooLong: "This view is too large for a link. Use “Download view” instead.",
    // the result that failed to render (result-failed.jsx, resultFailed in labels.js): what still works and the
    // buttons it offers (recover.js): undo and startOver, Undo alone, Start over alone, or neither
    resultFailedHint: "The fields and menus still work. Undo your last step, or start over.",
    resultFailedHintUndo: "The fields and menus still work. Undo your last step.",
    resultFailedHintStartOver: "The fields and menus still work. Start over.",
    resultFailedHintNone: "The fields and menus still work."
};

/**
 * The menus' texts of each language loaded: English always (the fallback), another once its chunk
 * has loaded (menu-labels-de.js; lazy-menus.jsx loads it with the menus and adds it here).
 * @type {Map<string, MenuTexts>}
 */
const LOADED = /* @__PURE__ */ new Map([["en", en]]);

/** Adds the menus' texts of a language, once its chunk has loaded. */
export function addMenuTexts(lang, texts) {
    LOADED.set(lang, texts);
}

/** Whether the menus' texts of a language are here. */
export const hasMenuTexts = (lang) => LOADED.has(lang);

/** Labels and the menus' texts merged once per labels object (and the language's texts it used). */
const done = /* @__PURE__ */ new WeakMap();

/**
 * The report's labels with the menus' texts of their language (English for a language of a host's
 * own, or while that language's texts still load), a host's own texts for them applied.
 * @param {import("./labels.js").UiLabels} labels
 * @returns {import("./labels.js").UiLabels}
 */
export function menuLabels(labels) {
    const base = LOADED.get(labels.lang) ?? en;
    const known = done.get(labels);
    if (known && known.base === base) {
        return known.out;
    }
    // a host's texts (kept aside by resolveLabels) over the defaults, checked as every label is
    const out = /** @type {import("./labels.js").UiLabels} */ ({ ...labels, ...mergeLabels(base, /** @type {any} */ (labels)[MENU_TEXTS]) });
    done.set(labels, { base, out });
    return out;
}
