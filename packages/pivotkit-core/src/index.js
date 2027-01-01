/*
 * pivotkit-core: the pivot engine without UI. The documented entry points are exported here and in
 * "pivotkit-core/export"; every other module is internal and may change in any release.
 *
 *   const data = encode(rows);                       // typed columns; options.timeZone, default "UTC"
 *   const { view, issues } = normalize(input, data); // a view is user input: names only
 *   const result = computePivot(data, view);         // normalizes again, so any input is safe
 *   const grid = toGrid(result);                     // table cells with merges and formatted text
 *   const option = toEChartsOption(result);          // for an Apache ECharts instance
 *   const unit = suggestDateUnit(data, "Created");     // "day", "yearMonth", ... from the span of a date field
 *   const { defaults, issues } = fieldDefaultsFromSchema(openapi, { schema: "Release" }); // names, descriptions, types
 *   const file = toViewFile(view, { name, source: { id }, data }); // the view file; fromViewFile reads one
 *   // import { parseTemplates, templatesFromSchema } from "pivotkit-core/templates" (named views)
 *   // import { toXlsx, toCsv } from "pivotkit-core/export"
 *   // import { decorateOption } from "pivotkit-core/chart" (a report's marks on the chart's option)
 *
 * Conventions: required inputs first (the subject leads), everything optional in one trailing options
 * object. Locale: view.formatting.locale, then options.locale, then "en-US". Errors: a bad view never
 * throws; a programmer error or a resource limit throws a PivotkitError.
 */

/**
 * @typedef {import("./encode.js").Encoded} Encoded
 * @typedef {import("./encode.js").Column} Column
 * @typedef {import("./encode.js").ColumnType} ColumnType
 * @typedef {import("./encode.js").SchemaField} SchemaField
 * @typedef {import("./encode.js").ColumnarData} ColumnarData
 * @typedef {import("./encode.js").EncodeIssue} EncodeIssue
 * @typedef {import("./view.js").View} View
 * @typedef {import("./suggest.js").Layout} Layout
 * @typedef {import("./suggest.js").LayoutPick} LayoutPick
 * @typedef {import("./suggest.js").LayoutNote} LayoutNote
 * @typedef {import("./suggest.js").LayoutDescription} LayoutDescription
 * @typedef {import("./suggest.js").LayoutView} LayoutView
 * @typedef {import("./view.js").ValueSpec} ValueSpec
 * @typedef {import("./view.js").ValueRef} ValueRef
 * @typedef {import("./view.js").FilterSpec} FilterSpec
 * @typedef {import("./view.js").DerivedSpec} DerivedSpec
 * @typedef {import("./view.js").SortSpec} SortSpec
 * @typedef {import("./view.js").Issue} Issue
 * @typedef {import("./view.js").IssueParams} IssueParams
 * @typedef {import("./view.js").ItemHints} ItemHints
 * @typedef {import("./pivot.js").PivotResult} PivotResult
 * @typedef {import("./tree.js").PivotNode} PivotNode
 * @typedef {import("./grid.js").Grid} Grid
 * @typedef {import("./items.js").FieldItem} FieldItem
 * @typedef {import("./grid.js").GridCell} GridCell
 * @typedef {import("./chart.js").ChartTheme} ChartTheme
 * @typedef {import("./format.js").Formatter} Formatter
 * @typedef {import("./limits.js").Limits} Limits
 * @typedef {import("./labels.js").Labels} Labels
 * @typedef {import("./describe-labels.js").DescribeLabels} DescribeLabels
 * @typedef {import("./describe-labels.js").DescribeLabelsInput} DescribeLabelsInput
 * @typedef {import("./schema.js").SchemaFieldDefaults} SchemaFieldDefaults
 * @typedef {import("./errors.js").PivotkitErrorCode} PivotkitErrorCode
 * @typedef {import("./view-file.js").ViewFileMeta} ViewFileMeta
 * @typedef {import("./view-file.js").ViewFileRead} ViewFileRead
 * @typedef {import("./view-file.js").ViewFileCompatibility} ViewFileCompatibility
 * @typedef {import("./view-file.js").ViewFileSource} ViewFileSource
 * @typedef {import("./text-match.js").TextMatch} TextMatch
 * @typedef {import("./link.js").ViewLinkRead} ViewLinkRead
 */

export { encode } from "./encode.js";
export { normalize, validate, migrate, emptyView, viewFields, VIEW_VERSION, VIEW_ISSUE_CODES, VIEW_ISSUES } from "./view.js";
export { computePivot } from "./pivot.js";
export { findNode, cellRows } from "./tree.js";
export { fieldItems } from "./items.js";
export { dateUnitFor, monthName, suggestDateUnit } from "./derive.js";
export { relativeDateRange } from "./filters.js";
export { MAX_DATE_MS, isDateMs } from "./time.js";
export { foldText, MATCH_DEFAULTS } from "./text-match.js";
export { closest, HINT_LIMITS } from "./hints.js";
export { textKey } from "./text-key.js";
export { numberRepeats, toGrid } from "./grid.js";
export { autoChartType, toSeries } from "./chart-series.js";
export { toEChartsOption } from "./chart.js";
export { chartPlan, swapAxes, CHART_COLORS, stacksToPercent, valueAddsUp } from "./chart-plan.js";
export { referenceLineRules } from "./chart-line-rules.js";
export { chartThemeFrom } from "./chart-theme.js";
export { createHistory } from "./history.js";
export { formatter, isFormat } from "./format.js";
export { aggregatorsFor, AGGREGATOR_ALIASES } from "./aggregators.js";
export { CATALOG } from "./catalog.js";
export { describeSource, describeView, DESCRIBE_LIMITS } from "./describe.js";
export { DESCRIBE_LABELS, describeLabels } from "./describe-labels.js";
export { DEFAULT_LABELS, GROUPING_NAMES, PLURAL_CATEGORIES, ENGLISH_REPORT_LABELS, ROW_COUNT_TEXTS, fieldLabel, groupingName, listSeparator, numberItemText, pluralForm, withFieldLabels } from "./labels.js";
export { REPORT_LABELS, reportLabels } from "./report-labels.js";
export { fieldDefaultsFromSchema } from "./schema.js";
export { COLOR_SCALES, DEFAULT_THEME } from "./defaults.js";
export { builtInScale } from "./scales.js";
export { ISSUE_CAP, LIMITS, OUTSIDE_LIMITS, outsideLimits } from "./limits.js";
export { PivotkitError } from "./errors.js";
export { linkFragment, linkParam } from "./link-fragment.js";
export { withLinkFragment } from "./link-fragment-write.js";
export { suggestLayout, viewFromLayout, SUGGEST_LIMITS, LAYOUT_LIMITS } from "./suggest.js";
export { isIdentifierName } from "./identifier-name.js";
export { fromViewFile, renameFields, viewFileFields, VIEW_FILE_FORMAT, VIEW_FILE_VERSION, VIEW_FILE_SCHEMA, VIEW_FILE_LIMITS } from "./view-file.js";
export { sluggable, toViewFile, viewFileText, viewFileName, withoutExtension } from "./view-file-write.js";
export { withoutOwnExtension } from "./file-name.js";
