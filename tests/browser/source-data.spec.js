// Export → Source data: every row of the data behind the report as a file (the playground turns it on
// with exportData), set apart from the table's exports; and the round trip of a report built in the
// browser: the view and the data downloaded from it, rendered by the command line, give the table on
// the screen.
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { removeTempDirs, tempDir } from "../temp-dir.js";
import { expect, tableRows, test, toolbar, watchConsole } from "./fixtures.js";
import { fieldNames, fileOf, pickThroughMenu } from "./import-helpers.js";

const CLI = fileURLToPath(new URL("../../packages/pivotkit-cli/bin/pivotkit.js", import.meta.url));
const run = promisify(execFile);

test.afterAll(removeTempDirs);

/** The test ids of the Export menu's first level (the row of the source data's level: "topic-data"). */
const TABLE_EXPORTS = ["export-xlsx", "topic-csv", "export-html", "export-print", "export-copy-table", "export-copy-json"];

/** The groups of the open Export menu: each title with the entries' test ids, in order. */
const exportGroups = (page) =>
    page.locator(".pk-popover .pk-section").evaluateAll((groups) =>
        groups.map((g) => ({ title: g.querySelector(".pk-section-title")?.textContent?.trim() ?? "", items: [...g.querySelectorAll("[data-pk-option]")].map((e) => e.getAttribute("data-testid")) }))
    );

test.describe("Export → Source data", () => {
    test("a group of its own after the table's exports, each entry explained; on while no field is placed", async ({ page }) => {
        await page.goto("?data=sales&empty");
        await toolbar(page, "export");
        const groups = await exportGroups(page);
        expect(groups.map((g) => g.title)).toEqual(["Download", "Copy", "Source data"]);
        await expect(page.getByTestId("topic-data")).toContainText("All rowsCSV, JSON");
        // no field placed: the table's exports are off, the rows are there
        await expect(page.getByTestId("topic-csv")).toBeDisabled();
        await page.getByTestId("topic-data").click();
        await expect(page.getByTestId("level-title")).toHaveText("Export › Source data");
        expect((await exportGroups(page))[0].items).toEqual(["export-data-csv", "export-data-csv-unchanged", "export-data-json"]);
        await expect(page.getByTestId("export-data-csv")).toContainText("All rows as CSV for Excel (.csv)");
        await expect(page.getByTestId("export-data-csv-unchanged")).toContainText("All rows as CSV, unchanged (.csv)");
        await expect(page.getByTestId("export-data-csv")).toBeEnabled();
        await page.getByTestId("setting-info-exportDataCsv").click();
        await expect(page.locator(".pk-info-pop")).toContainText("before grouping, filters and totals");
    });

    test("German: Quelldaten, Alle Zeilen als CSV", async ({ page }) => {
        await page.goto("?data=sales&lang=de");
        await toolbar(page, "export");
        expect((await exportGroups(page)).at(-1).title).toBe("Quelldaten");
        await page.getByTestId("topic-csv").click();
        await expect(page.getByTestId("export-csv")).toContainText("CSV für Excel (.csv)");
        await page.keyboard.press("Escape");
        await page.getByTestId("topic-data").click();
        await expect(page.getByTestId("export-data-csv")).toContainText("Alle Zeilen als CSV für Excel (.csv)");
    });

    test("All rows as CSV and as JSON: every row, the fields' own names, values not formatted, the report's filters not applied", async ({ page }) => {
        // the preset filters to the open tickets; the file has every ticket
        await page.goto("?data=tickets&preset=2&rows=2000");
        await toolbar(page, "export");
        await page.getByTestId("topic-data").click();
        const [csv] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-data-csv").click()]);
        expect(csv.suggestedFilename()).toBe("pivotkit-tickets-data.csv");
        await expect(page.locator(".pk-toasts")).toContainText("Exported pivotkit-tickets-data.csv");
        const lines = (await readFile(await csv.path(), "utf8")).replace(/^\uFEFF/, "").trimEnd().split("\r\n");
        expect(lines[0]).toBe("Ticket,Team,Priority,Status,Category,Channel,Created,Lead hours,SLA met,Reopened");
        expect(lines).toHaveLength(2001);
        // a time with a blank before it, as a spreadsheet reads it, a duration in hours as the number it is, yes/no as true/false
        expect(lines[1]).toMatch(/^INC-100000,[^,]+,P\d [A-Za-z]+,[A-Za-z ]+,[A-Za-z]+,[A-Za-z]+,\d{4}-\d\d-\d\d \d\d:\d\d:\d\d,(\d+(\.\d)?)?,(true|false)?,(true|false)$/);
        await toolbar(page, "export");
        await page.getByTestId("topic-data").click();
        const [json] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-data-json").click()]);
        expect(json.suggestedFilename()).toBe("pivotkit-tickets-data.json");
        const rows = JSON.parse(await readFile(await json.path(), "utf8"));
        expect(rows).toHaveLength(2000);
        expect(Object.keys(rows[0])).toEqual(["Ticket", "Team", "Priority", "Status", "Category", "Channel", "Created", "Lead hours", "SLA met", "Reopened"]);
        expect(new Set(rows.map((r) => r.Status)).size).toBeGreaterThan(3);
    });

    test("the view and the data downloaded from the report, rendered by the CLI, give the table on the screen", async ({ page, context }) => {
        await page.goto("?data=weather");
        // the snapshot loads as a chunk of its own: the table of the 14 cities first
        await expect.poll(async () => (await tableRows(page)).length).toBe(14);
        const screen = await tableRows(page);
        await toolbar(page, "views");
        const [view] = await Promise.all([page.waitForEvent("download"), page.getByTestId("download-view").click()]);
        await toolbar(page, "export");
        await page.getByTestId("topic-data").click();
        const [data] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-data-csv").click()]);
        const dir = tempDir("source-data");
        const viewFile = join(dir, "weather.pivotkit.json");
        const dataFile = join(dir, "weather.csv");
        await view.saveAs(viewFile);
        await data.saveAs(dataFile);
        const out = join(dir, "weather-report.html");
        const { stdout } = await run(process.execPath, [CLI, "render", viewFile, "--data", dataFile, "-o", out, "--strict", "--json"]);
        expect(JSON.parse(stdout).ok).toBe(true);
        // the report's table opened as a page: its body rows as the screen shows them
        const report = await context.newPage();
        const problems = watchConsole(report);
        await report.setContent(await readFile(out, "utf8"));
        const rendered = await report.locator("table tbody tr").evaluateAll((trs) => trs.map((tr) => [...tr.children].map((c) => c.textContent.trim())));
        expect(rendered).toEqual(screen);
        expect(problems).toEqual([]);
        await report.close();
    });

    test("no rows yet: Source data is off and says why, and on once a file is loaded (#585)", async ({ page }) => {
        // a host with an empty -Data, Source data and loading data on, before the reader loads a file
        await page.goto("pages/host.html?nodata&exportdata&import");
        await expect(page.getByTestId("empty-state")).toBeVisible();
        await toolbar(page, "export");
        for (const id of [...TABLE_EXPORTS, "topic-data"]) {
            await expect(page.getByTestId(id)).toBeDisabled();
        }
        // the table's entries wait for a field, the source data for rows: a field would not turn them on
        await expect(page.getByTestId("topic-csv")).toContainText("Add a field first.");
        await expect(page.getByTestId("topic-data")).toContainText("The data has no rows yet.");
        await page.keyboard.press("Escape");
        // a file with rows: Source data is on, the table's exports wait for a field
        await pickThroughMenu(page, page, fileOf("tickets.csv", "text/csv", "Id,Team,Hours\n1,Network,2\n2,Server,3\n"));
        await page.getByTestId("import-apply").click();
        await expect.poll(() => fieldNames(page)).toEqual(["Id", "Team", "Hours"]);
        await toolbar(page, "export");
        await expect(page.getByTestId("topic-csv")).toBeDisabled();
        await expect(page.getByTestId("topic-data")).not.toContainText("The data has no rows yet.");
        await page.getByTestId("topic-data").click();
        for (const id of ["export-data-csv", "export-data-json"]) {
            await expect(page.getByTestId(id)).toBeEnabled();
        }
    });

    test("columns but no rows: the table's exports stay on, Source data is off and says why (#585)", async ({ page }) => {
        await page.goto("pages/host.html?nodata=columns&exportdata");
        await expect(page.getByTestId("pivot-table")).toBeVisible();
        await toolbar(page, "export");
        await expect(page.getByTestId("topic-csv")).toBeEnabled();
        await expect(page.getByTestId("topic-data")).toBeDisabled();
        await expect(page.getByTestId("topic-data")).toContainText("The data has no rows yet.");
    });
});
