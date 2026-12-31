import { assets, random, sales, tickets } from "../data/generators.js";
import { REAL } from "../data/real.js";

export { REAL, assets, random, sales, tickets };

/** The data sets of the playground with their start presets. */
export const DATASETS = {
    ...REAL,
    tickets: {
        label: "IT tickets",
        make: tickets,
        // a duration is averaged, not summed, when it is added to Values
        fieldDefaults: { "Lead hours": { agg: "average", format: "duration:h" } },
        presets: [
            {
                name: "Tickets per team and priority",
                view: { rows: ["Team"], cols: ["Priority"], values: [{ field: "Ticket", agg: "count" }], sort: [{ field: "Team", by: "value", order: "desc" }] }
            },
            {
                name: "Median lead time by month",
                view: {
                    rows: ["Created (Year and month)"],
                    cols: ["Priority"],
                    derived: [{ name: "Created (Year and month)", field: "Created", by: "yearMonth" }],
                    values: [{ field: "Lead hours", agg: "median", format: "duration:h", conditional: { type: "colorScale", colors: ["#00a781", "#e4e6e9", "#c8372d"] } }],
                    filters: [{ field: "Status", type: "in", items: ["Resolved", "Closed"], blanks: "exclude" }]
                }
            },
            {
                name: "Open work per team (chart)",
                view: {
                    rows: ["Team"],
                    cols: ["Status"],
                    values: [{ field: "Ticket", agg: "count" }],
                    filters: [{ field: "Status", type: "in", items: ["Open", "In progress", "Waiting"], blanks: "exclude" }],
                    display: "chart",
                    chart: { type: "bar", stacked: true }
                }
            }
        ]
    },
    sales: {
        label: "Sales",
        make: sales,
        presets: [
            {
                name: "Revenue by region and category",
                view: { rows: ["Region", "Country"], cols: ["Category"], values: [{ field: "Revenue", agg: "sum", format: "currency:EUR" }], sort: [{ field: "Region", by: "value", order: "desc" }] }
            },
            {
                name: "Monthly revenue trend (chart)",
                view: {
                    rows: ["Month (Year and month)"],
                    cols: ["Category"],
                    derived: [{ name: "Month (Year and month)", field: "Month", by: "yearMonth" }],
                    values: [{ field: "Revenue", agg: "sum", format: "currency:EUR" }],
                    display: "chart",
                    chart: { type: "line" }
                }
            },
            {
                name: "Top 3 products per region",
                view: {
                    rows: ["Region", "Product"],
                    values: [{ field: "Units", agg: "sum" }, { field: "Revenue", agg: "sum", format: "currency:EUR", conditional: { type: "dataBar" } }],
                    filters: [{ field: "Product", type: "top", count: 3, by: { field: "Revenue", agg: "sum" } }],
                    sort: [{ field: "Product", by: "value", order: "desc", value: { field: "Revenue", agg: "sum" } }]
                }
            }
        ]
    },
    assets: {
        label: "Assets per source system",
        make: assets,
        fieldDefaults: { "Inventory number": { drillFormat: "text" }, Cost: { format: "currency:EUR" } },
        presets: [
            {
                name: "Assets per source system and type",
                view: { rows: ["Source system"], cols: ["Status"], values: [{ field: "Asset", agg: "count" }] }
            },
            {
                name: "Cost by type and location",
                view: { rows: ["Type", "Location"], values: [{ field: "Cost", agg: "sum", format: "currency:EUR" }, { field: "Cost", agg: "average", format: "currency:EUR" }], filters: [{ field: "Status", type: "in", items: ["Retired"], not: true, blanks: "include" }] }
            },
            {
                name: "Purchases per year (chart)",
                view: {
                    rows: ["Purchased by year"],
                    cols: ["Source system"],
                    derived: [{ name: "Purchased by year", field: "Purchased", by: "year" }],
                    values: [{ field: "Asset", agg: "count" }],
                    display: "chart",
                    chart: { type: "bar", stacked: true }
                }
            }
        ]
    },
    // not in the page's menu (?data=markup): labels that look like HTML, for the browser test that
    // nothing from the data is rendered as markup
    markup: {
        make: (n) => Array.from({ length: Math.min(n, 60) }, (_, i) => ({ Label: i % 2 ? "<img src=x onerror=window.__pwned=1>" : `<b>bold ${i % 3}</b>`, Value: i })),
        presets: [{ name: "Markup", view: { rows: ["Label"], values: [{ field: "Value", agg: "sum" }] } }]
    }
};
