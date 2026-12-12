// The name of the report's exports (its fileName prop), without an extension: the report adds its own.
import { viewFileName } from "pivotkit-core";

/**
 * The data set's name while it shows, else the loaded file's without its extension, as a slug like a
 * view file's: "weather.xlsx" gives "weather", so Excel's export is "weather.xlsx", not "weather-xlsx.xlsx".
 * Only a short last part counts as an extension ("Q1 v2.5 report" keeps its "5 report"). A name with
 * no Latin letter or digit left gives "pivotkit-data".
 * @param {string | null} file  the loaded file's name, null while the data set shows
 * @param {string} dataset
 */
export function exportName(file, dataset) {
    if (file === null) return `pivotkit-${dataset}`;
    const name = file.replace(/\.[a-z0-9]{1,5}$/i, "");
    // viewFileName's own fallback for an empty slug, "view", would name every such file alike
    if (!/[a-z0-9]/i.test(name.normalize("NFKD"))) return "pivotkit-data";
    // viewFileName makes the slug and appends ".pivotkit.json", which an export does not take
    return viewFileName(name).replace(/\.pivotkit\.json$/, "");
}
