// The name of the report's exports (its fileName prop), without an extension: the report adds its own.
import { viewFileName } from "pivotkit-core";

/**
 * The data set's name while it shows, else the loaded file's without its extension, as a slug like a
 * view file's: "weather.xlsx" gives "weather", so Excel's export is "weather.xlsx", not "weather-xlsx.xlsx".
 * @param {string | null} file  the loaded file's name, null while the data set shows
 * @param {string} dataset
 */
export function exportName(file, dataset) {
    return file !== null ? viewFileName(file.replace(/\.[^.]*$/, "")).replace(/\.pivotkit\.json$/, "") : `pivotkit-${dataset}`;
}
