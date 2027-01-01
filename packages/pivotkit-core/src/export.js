/*
 * pivotkit-core/export: XLSX, CSV, TSV and JSON export of a grid, CSV and XLSX of source rows (a
 * drill-down's rows), the data itself as CSV or JSON to read again (dataToCsv, dataToJson), the
 * colour of a colour scale at a point (scaleColor, as the grid computes it) and its share of a cell
 * (SCALE_MIX), and the count of what an
 * export writes (exportCounter), for another writer such as pivotkit-report's table. A separate entry point,
 * so a UI that only renders the grid does not bundle fflate (the zip library behind the XLSX workbook).
 *
 *   import { toXlsx, toCsv, toCsvBytes, toTsv, toJson, rowsToCsv, rowsToCsvBytes, rowsToXlsx,
 *       dataToCsv, dataToCsvBytes, dataToCsvParts, dataToJson } from "pivotkit-core/export";
 */

export { isDataAsOf, toXlsx } from "./xlsx.js";
export { toCsv, toCsvBytes, toTsv, toJson } from "./csv.js";
export { dataToCsv, dataToCsvBytes, dataToCsvParts, dataToJson, rowsToCsv, rowsToCsvBytes, rowsToXlsx } from "./rows.js";
export { SCALE_MIX } from "./defaults.js";
export { scaleColor } from "./scales.js";
export { exportCounter } from "./export-counter.js";
