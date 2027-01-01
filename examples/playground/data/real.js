// The playground's public data sets and their presets. `npm run docs:data` fetches the snapshots
// in this folder. See SOURCES.md for sources and licences.
import { FACTS } from "./labels.js";
import { unpack } from "./sources.js";

/** A loaded snapshot module: its rows and the day it was fetched ("YYYY-MM-DD"), shown as "as of". */
const snapshot = (m) => ({ rows: unpack(m.default), fetched: m.default.fetched });

/**
 * The real data sets: `load()` reads the snapshot (its own chunk, loaded when it is picked), `source`
 * is the attribution the page shows next to the data, as the licences ask.
 */
export const REAL = {
    weather: {
        label: `Weather of ${FACTS.weather.cities}, ${FACTS.weather.years}`,
        load: () => import("./weather.json").then(snapshot),
        source: {
            text: "Weather data by Open-Meteo.com",
            href: "https://open-meteo.com/",
            licence: "CC BY 4.0",
            licenceHref: "https://creativecommons.org/licenses/by/4.0/",
            // Open-Meteo's "best match" combines ECMWF IFS, ERA5 and ERA5-Land; the Copernicus Climate
            // Data Store asks for this attribution of ERA5 and ERA5-Land (see ./SOURCES.md)
            credit: "Contains modified Copernicus Climate Change Service information 2023 (ERA5) and 2019 (ERA5-Land), and ECMWF IFS data. Neither the European Commission nor ECMWF is responsible for any use that may be made of the Copernicus information or data it contains."
        },
        // temperatures and sunshine are averaged when they are added to Values; rain days add up
        fieldDefaults: {
            "Max °C": { agg: "average", format: "number:1" },
            "Min °C": { agg: "average", format: "number:1" },
            "Mean °C": { agg: "average", format: "number:1" },
            "Sunshine h": { agg: "average", format: "number:1" },
            "Rain mm": { agg: "sum", format: "number:0" },
            "Rain day": { agg: "sum" },
            // the seasons in the order of the year, offered as "Custom order" in the field's menu
            Season: { order: ["Spring", "Summer", "Autumn", "Winter"] }
        },
        presets: [
            {
                name: "How warm is each city, month by month?",
                view: {
                    rows: ["City"],
                    cols: ["Date by month of year"],
                    derived: [{ name: "Date by month of year", field: "Date", by: "month" }],
                    values: [{ field: "Mean °C", agg: "average", format: "number:1", conditional: { type: "colorScale", colors: ["#1771be", "#e4e6e9", "#c8372d"] } }],
                    totals: { grandTotalRow: false },
                    // a short name for the grouping: the table's corner shows "Month" instead of the long
                    // "Date by month of year · 2023–2025 combined", which wraps over two lines
                    fieldLabels: { "Date by month of year": "Month" }
                }
            },
            {
                name: "Which city is the sunniest? (top 3)",
                view: {
                    rows: ["City"],
                    values: [{ field: "Sunshine h", agg: "average", format: "number:1", label: "Sunshine hours per day" }],
                    filters: [{ field: "City", type: "top", count: 3, by: { field: "Sunshine h", agg: "average" } }],
                    sort: [{ field: "City", by: "value", order: "desc" }]
                }
            },
            {
                name: "How many rain days per season? (2025)",
                view: {
                    rows: ["City"],
                    cols: ["Season"],
                    derived: [{ name: "Year", field: "Date", by: "year" }],
                    values: [{ field: "Rain day", agg: "sum", label: "Rain days", conditional: { type: "dataBar" } }],
                    filters: [{ field: "Year", type: "in", items: [2025], blanks: "exclude" }],
                    sort: [{ field: "City", by: "value", order: "desc" }]
                }
            },
            {
                name: "Was 2025 warmer than 2023 in Berlin? (chart)",
                view: {
                    rows: ["Date by month of year"],
                    cols: ["Date by year"],
                    derived: [{ name: "Date by month of year", field: "Date", by: "month" }, { name: "Date by year", field: "Date", by: "year" }],
                    values: [{ field: "Mean °C", agg: "average", format: "number:1" }],
                    filters: [{ field: "City", type: "in", items: ["Berlin"], blanks: "exclude" }],
                    display: "chart",
                    chart: { type: "line" }
                }
            }
        ]
    },
    countries: {
        label: `Countries: population, GDP, CO2, ${FACTS.countries.years}`,
        load: () => import("./countries.json").then(snapshot),
        source: { text: "World Bank, World Development Indicators", href: "https://data.worldbank.org/", licence: "CC BY 4.0", licenceHref: "https://creativecommons.org/licenses/by/4.0/" },
        fieldDefaults: {
            Population: { format: "integer" },
            "GDP (US$)": { format: "compact" },
            "CO2 (Mt)": { format: "number:0" },
            Year: { drillFormat: "text" }
        },
        presets: [
            {
                name: "Where do most people live? Region, then country (2024)",
                view: {
                    rows: ["Region", "Country"],
                    values: [{ field: "Population", agg: "sum", format: "compact" }],
                    filters: [{ field: "Year", type: "in", items: [2024], blanks: "exclude" }, { field: "Country", type: "top", count: 3, by: { field: "Population", agg: "sum" } }],
                    sort: [{ field: "Region", by: "value", order: "desc" }, { field: "Country", by: "value", order: "desc" }]
                }
            },
            {
                name: "What share of the world's CO2 comes from each region?",
                view: {
                    rows: ["Region"],
                    cols: ["Year"],
                    values: [{ field: "CO2 (Mt)", agg: "sum", label: "Share of CO2", showAs: { type: "percentOfColumnTotal" } }],
                    filters: [{ field: "Year", type: "in", items: [2005, 2010, 2015, 2020, 2024], blanks: "exclude" }],
                    sort: [{ field: "Region", by: "value", order: "desc" }]
                }
            },
            {
                name: "How much did GDP change from the year before?",
                view: {
                    rows: ["Income group"],
                    cols: ["Year"],
                    values: [{ field: "GDP (US$)", agg: "sum", label: "GDP change", showAs: { type: "percentDifferenceFromPrevious", axis: "cols" } }],
                    filters: [{ field: "Year", type: "in", items: [2019, 2020, 2021, 2022, 2023, 2024], blanks: "exclude" }],
                    totals: { grandTotalColumn: false }
                }
            },
            {
                name: "How has population grown per income group? (chart)",
                view: {
                    rows: ["Year"],
                    cols: ["Income group"],
                    values: [{ field: "Population", agg: "sum", format: "compact" }],
                    display: "chart",
                    chart: { type: "bar", stacked: true }
                }
            }
        ]
    },
    earthquakes: {
        label: `Earthquakes of magnitude ${FACTS.earthquakes.minMagnitude}+, ${FACTS.earthquakes.years}`,
        load: () => import("./earthquakes.json").then(snapshot),
        source: { text: "U.S. Geological Survey, ANSS Comprehensive Catalog", href: "https://earthquake.usgs.gov/earthquakes/search/", licence: "public domain", licenceHref: "https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits" },
        fieldDefaults: {
            Magnitude: { agg: "max", format: "number:1" },
            "Depth km": { agg: "average", format: "number:0" }
        },
        presets: [
            {
                name: "How strong were the quakes? (magnitude ranges)",
                view: {
                    rows: ["Magnitude (by 0.5)"],
                    derived: [{ name: "Magnitude (by 0.5)", field: "Magnitude", by: "bin", size: 0.5, origin: 4.5 }],
                    values: [{ field: "Time", agg: "count", label: "Quakes" }, { field: "Time", agg: "count", label: "Share", showAs: { type: "percentOfGrandTotal" } }]
                }
            },
            {
                name: "Which regions shook most often? (top 10)",
                view: {
                    rows: ["Region"],
                    values: [{ field: "Time", agg: "count", label: "Quakes", conditional: { type: "dataBar" } }, { field: "Magnitude", agg: "max", format: "number:1" }],
                    filters: [{ field: "Region", type: "top", count: 10, by: { field: "Time", agg: "count" } }],
                    sort: [{ field: "Region", by: "value", order: "desc" }]
                }
            },
            {
                name: "Where were the quakes of 7 and more? Click a count for the quakes",
                view: {
                    rows: ["Region"],
                    cols: ["Tsunami flag"],
                    values: [{ field: "Time", agg: "count", label: "Quakes" }],
                    filters: [{ field: "Magnitude (by 1)", type: "in", items: [7, 8], blanks: "exclude" }],
                    derived: [{ name: "Magnitude (by 1)", field: "Magnitude", by: "bin", size: 1, origin: 0 }],
                    sort: [{ field: "Region", by: "value", order: "desc" }]
                }
            },
            {
                name: "Did some months shake more than others? (chart)",
                view: {
                    rows: ["Time by month"],
                    derived: [{ name: "Time by month", field: "Time", by: "yearMonth" }],
                    values: [{ field: "Time", agg: "count", label: "Quakes" }],
                    display: "chart",
                    chart: { type: "bar" }
                }
            }
        ]
    },
    nobel: {
        label: `Nobel Prize laureates, ${FACTS.nobel.years}`,
        load: () => import("./nobel.json").then(snapshot),
        source: { text: "Nobel Prize Outreach, api.nobelprize.org", href: "https://www.nobelprize.org/about/developer-zone-2/", licence: "CC0", licenceHref: "https://creativecommons.org/publicdomain/zero/1.0/" },
        fieldDefaults: { Year: { drillFormat: "text" }, "Age at award": { agg: "average", format: "number:0" } },
        presets: [
            {
                name: "How many laureates per category and decade?",
                view: {
                    rows: ["Category"],
                    cols: ["Year (by 10)"],
                    derived: [{ name: "Year (by 10)", field: "Year", by: "bin", size: 10, origin: 1900 }],
                    values: [{ field: "Laureate", agg: "count", label: "Laureates" }]
                }
            },
            {
                name: "The same, decades down: swap rows and columns (chart)",
                view: {
                    rows: ["Year (by 10)"],
                    cols: ["Category"],
                    derived: [{ name: "Year (by 10)", field: "Year", by: "bin", size: 10, origin: 1900 }],
                    values: [{ field: "Laureate", agg: "count", label: "Laureates" }],
                    display: "chart",
                    chart: { type: "bar", stacked: true }
                }
            },
            {
                name: "What share of laureates are women, per category?",
                view: {
                    rows: ["Category"],
                    cols: ["Gender"],
                    values: [{ field: "Laureate", agg: "count", label: "Laureates", showAs: { type: "percentOfRowTotal" } }],
                    filters: [{ field: "Type", type: "in", items: ["Person"], blanks: "exclude" }],
                    sort: [{ field: "Category", by: "label", order: "asc" }]
                }
            },
            {
                name: "Which countries have the most laureates? (top 10)",
                view: {
                    rows: ["Country"],
                    values: [{ field: "Laureate", agg: "count", label: "Laureates" }, { field: "Age at award", agg: "average", format: "number:0" }],
                    filters: [{ field: "Country", type: "top", count: 10, by: { field: "Laureate", agg: "count" } }],
                    sort: [{ field: "Country", by: "value", order: "desc" }]
                }
            }
        ]
    },
    endoflife: {
        label: `Software end of life, ${FACTS.endoflife.products}`,
        load: () => import("./endoflife.json").then(snapshot),
        source: {
            text: "endoflife.date",
            href: "https://endoflife.date/",
            licence: "MIT",
            licenceHref: "https://github.com/endoflife-date/endoflife.date/blob/master/LICENSE",
            // the MIT License asks for its copyright notice with every copy of the data
            credit: "Copyright 2020 endoflife.date contributors."
        },
        fieldDefaults: {
            "Support years": { agg: "average", format: "number:1" },
            "Days to EOL": { agg: "min", format: "integer" },
            "Release year": { drillFormat: "text" }
        },
        presets: [
            {
                name: "How many release cycles reach end of life per year? (chart)",
                view: {
                    rows: ["EOL date by year"],
                    derived: [{ name: "EOL date by year", field: "EOL date", by: "year" }],
                    values: [{ field: "Cycle", agg: "count", label: "Release cycles" }],
                    filters: [{ field: "EOL date by year", type: "in", items: [2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030], blanks: "exclude" }],
                    display: "chart",
                    chart: { type: "bar" }
                }
            },
            {
                name: "Which products have the most supported release cycles right now? (top 10)",
                view: {
                    rows: ["Product"],
                    values: [{ field: "Cycle", agg: "count", label: "Supported cycles", conditional: { type: "dataBar" } }, { field: "Released", agg: "min", label: "Oldest supported" }],
                    filters: [{ field: "Maintained", type: "in", items: [true], blanks: "exclude" }, { field: "Product", type: "top", count: 10, by: { field: "Cycle", agg: "count" } }],
                    sort: [{ field: "Product", by: "value", order: "desc" }]
                }
            },
            {
                name: "How long is a release supported, by category? (ranges of 2 years)",
                view: {
                    rows: ["Category"],
                    cols: ["Support years (by 2)"],
                    derived: [{ name: "Support years (by 2)", field: "Support years", by: "bin", size: 2, origin: 0 }],
                    values: [{ field: "Cycle", agg: "count", label: "Release cycles", showAs: { type: "percentOfRowTotal" }, conditional: { type: "colorScale" } }],
                    // a cycle without a known end of life has no support length
                    filters: [{ field: "Support years (by 2)", type: "blank", not: true }],
                    sort: [{ field: "Category", by: "label", order: "asc" }]
                }
            },
            {
                name: "Are LTS releases supported longer? (average years)",
                view: {
                    rows: ["Category"],
                    cols: ["LTS"],
                    values: [{ field: "Support years", agg: "average", format: "number:1" }],
                    sort: [{ field: "Category", by: "value", order: "desc" }]
                }
            },
            {
                name: "What reaches end of life in the next 12 months? Click a count for the cycles",
                view: {
                    rows: ["Category", "Product"],
                    cols: ["EOL date by quarter"],
                    derived: [{ name: "EOL date by quarter", field: "EOL date", by: "yearQuarter" }, { name: "Days to EOL (by 365)", field: "Days to EOL", by: "bin", size: 365, origin: 0 }],
                    values: [{ field: "Cycle", agg: "count", label: "Release cycles" }],
                    filters: [{ field: "Days to EOL (by 365)", type: "in", items: [0], blanks: "exclude" }],
                    sort: [{ field: "Category", by: "value", order: "desc" }, { field: "Product", by: "value", order: "desc" }]
                }
            }
        ]
    }
};
