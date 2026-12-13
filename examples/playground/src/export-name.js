// The name of the report's exports (its fileName prop), without an extension: the report adds its own.
import { sluggable, viewFileName, withoutExtension } from "pivotkit-core";

/**
 * The data set's name while it shows, else the loaded file's without its extension, as a slug like a
 * view file's: "weather.xlsx" gives "weather", so Excel's export is "weather.xlsx", not "weather-xlsx.xlsx".
 * pivotkit-core's withoutExtension says what the extension is; when its stem makes no slug
 * ("報告.csv", sluggable), the exports are "pivotkit-data".
 * @param {string | null} file  the loaded file's name, null while the data set shows
 * @param {string} dataset
 */
export function exportName(file, dataset) {
    if (file === null) return `pivotkit-${dataset}`;
    const name = withoutExtension(file);
    if (!sluggable(name)) return "pivotkit-data";
    // viewFileName makes the slug and appends ".pivotkit.json", which an export does not take
    return viewFileName(name).replace(/\.pivotkit\.json$/, "");
}
