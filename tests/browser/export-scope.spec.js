// What exportData lets out (#259, #263): off (the default), no Source data, and the drill-down shows
// its rows but has no copy and no download; drillDownExport turns those back on with every column;
// with { columns }, both hold only those columns, in that order, and with none that matches both
// are off. Each CSV comes for Excel and unchanged, unless unchangedCsv is false. A host page (tests/browser/pages/host.jsx) with 2,000 sales rows.
import { readFile } from "node:fs/promises";
import { captureClipboard, copied, expect, test, toolbar } from "./fixtures.js";

/** Opens the drill-down of the table's first value. */
async function openDrill(page) {
    await page.locator('[data-testid="pivot-table"] td.pk-clickable').first().click();
    const panel = page.getByTestId("drill-panel");
    await expect(panel).toBeVisible();
    await expect(panel.locator(".pk-drill-table tbody tr").first()).toBeVisible();
    return panel;
}
// the console warnings these tests ask for (they check it themselves)
test.use({ ignoreConsole: [/^pivotkit: (exportData\.columns (names no column of the data: "Nope"|is not a list)|unchangedCsv "false" is neither)/] });

const csvLines = async (download) => (await readFile(await download.path(), "utf8")).replace(/^\uFEFF/, "").trimEnd().split("\r\n");

test("exportData off (the default): no Source data; the drill-down shows its rows but has no copy and no download", async ({ page }) => {
    await page.goto("pages/host.html");
    await expect(page.locator(".pk-root")).toBeVisible();
    await toolbar(page, "export");
    await expect(page.getByTestId("topic-csv")).toBeVisible();
    await expect(page.getByTestId("topic-data")).toHaveCount(0);
    await page.keyboard.press("Escape");
    const panel = await openDrill(page);
    // the rows on screen, every column, but no Export menu
    expect(await panel.locator(".pk-drill-table thead th").allTextContents()).toEqual(["Region", "Country", "Product", "Category", "Channel", "Month", "Units", "Revenue", "Discount"]);
    await expect(panel.getByTestId("drill-enlarge")).toBeVisible();
    await expect(panel.getByTestId("drill-export")).toHaveCount(0);
});

test("drillDownExport with exportData off: the drill-down's copy and download hold every column; no Source data", async ({ page }) => {
    await captureClipboard(page);
    await page.goto("pages/host.html?drillexport");
    await expect(page.locator(".pk-root")).toBeVisible();
    await toolbar(page, "export");
    await expect(page.getByTestId("topic-csv")).toBeVisible();
    await expect(page.getByTestId("topic-data")).toHaveCount(0);
    await page.keyboard.press("Escape");
    const panel = await openDrill(page);
    const count = await panel.locator(".pk-drill-table tbody tr").count();
    await panel.getByTestId("drill-export").click();
    await page.getByTestId("drill-copy").click();
    const lines = (await copied(page)).trimEnd().split("\r\n");
    expect(lines[0].split("\t")).toEqual(["Region", "Country", "Product", "Category", "Channel", "Month", "Units", "Revenue", "Discount"]);
    expect(lines).toHaveLength(count + 1);
    await panel.getByTestId("drill-export").click();
    const [csv] = await Promise.all([page.waitForEvent("download"), page.getByTestId("drill-csv").click()]);
    expect((await csvLines(csv))[0]).toBe("Region,Country,Product,Category,Channel,Month,Units,Revenue,Discount");
});

test("drillDownExport with exportData columns: the drill-down keeps to those columns", async ({ page }) => {
    await captureClipboard(page);
    await page.goto("pages/host.html?drillexport&exportcolumns=Revenue,Region");
    await expect(page.locator(".pk-root")).toBeVisible();
    const panel = await openDrill(page);
    await panel.getByTestId("drill-export").click();
    await page.getByTestId("drill-copy").click();
    expect((await copied(page)).split("\r\n")[0].split("\t")).toEqual(["Revenue", "Region"]);
});

test("exportData with columns that name nothing of the data: off, the drill-down's Export menu too, said once in the console", async ({ page }) => {
    const warnings = [];
    page.on("console", (m) => m.type() === "warning" && m.text().startsWith("pivotkit:") && warnings.push(m.text()));
    await page.goto("pages/host.html?exportcolumns=Nope");
    await expect(page.locator(".pk-root")).toBeVisible();
    await toolbar(page, "export");
    await expect(page.getByTestId("topic-csv")).toBeVisible();
    await expect(page.getByTestId("topic-data")).toHaveCount(0);
    await page.keyboard.press("Escape");
    const panel = await openDrill(page);
    await expect(panel.getByTestId("drill-export")).toHaveCount(0);
    // the host page renders again every 200 ms with a new object: still said once
    await page.waitForTimeout(500);
    expect(warnings).toEqual(['pivotkit: exportData.columns names no column of the data: "Nope"; no column is left, so Source data and the drill-down\'s exports are off']);
});

test("exportData with columns that are no list: off, the drill-down's Export menu too, said once", async ({ page }) => {
    const warnings = [];
    page.on("console", (m) => m.type() === "warning" && m.text().startsWith("pivotkit:") && warnings.push(m.text()));
    await page.goto("pages/host.html?exportcolumnstext=Region");
    await expect(page.locator(".pk-root")).toBeVisible();
    await toolbar(page, "export");
    await expect(page.getByTestId("topic-csv")).toBeVisible();
    await expect(page.getByTestId("topic-data")).toHaveCount(0);
    await page.keyboard.press("Escape");
    const panel = await openDrill(page);
    await expect(panel.getByTestId("drill-export")).toHaveCount(0);
    expect(warnings).toEqual(["pivotkit: exportData.columns is not a list; Source data and the drill-down's exports are off"]);
});

test("exportData with columns: Source data and the drill-down's exports hold those columns only, in that order", async ({ page }) => {
    await captureClipboard(page);
    // a name in another case and one the data lacks: matched as the core's exporters match, the unknown left out
    const warnings = [];
    page.on("console", (m) => m.type() === "warning" && m.text().startsWith("pivotkit:") && warnings.push(m.text()));
    await page.goto("pages/host.html?exportcolumns=Revenue,region,Nope");
    await expect(page.locator(".pk-root")).toBeVisible();
    await toolbar(page, "export");
    await page.getByTestId("topic-data").click();
    const [csv] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-data-csv").click()]);
    const lines = await csvLines(csv);
    expect(lines[0]).toBe("Revenue,Region");
    expect(lines).toHaveLength(2001);
    await toolbar(page, "export");
    await page.getByTestId("topic-data").click();
    const [json] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-data-json").click()]);
    const rows = JSON.parse(await readFile(await json.path(), "utf8"));
    expect(rows).toHaveLength(2000);
    expect(Object.keys(rows[0])).toEqual(["Revenue", "Region"]);

    const panel = await openDrill(page);
    // the panel shows every column
    expect(await panel.locator(".pk-drill-table thead th").count()).toBeGreaterThan(2);
    await panel.getByTestId("drill-export").click();
    const [drillCsv] = await Promise.all([page.waitForEvent("download"), page.getByTestId("drill-csv").click()]);
    const drillLines = await csvLines(drillCsv);
    expect(drillLines[0]).toBe("Revenue,Region");
    await panel.getByTestId("drill-export").click();
    await page.getByTestId("drill-copy").click();
    expect((await copied(page)).split("\r\n")[0].split("\t")).toEqual(["Revenue", "Region"]);
    await panel.getByTestId("drill-export").click();
    await page.getByTestId("drill-json").click();
    expect(Object.keys(JSON.parse(await copied(page))[0])).toEqual(["Revenue", "Region"]);
    expect(warnings).toEqual(['pivotkit: exportData.columns names no column of the data: "Nope"']);
});

// the three places with a CSV, and how each is opened (the table's one CSV, `both` false, has no level)
const CSV_ENTRIES = [
    {
        id: "export-csv",
        name: "CSV",
        open: async (page, both = true) => {
            await toolbar(page, "export");
            if (both) await page.getByTestId("topic-csv").click();
        }
    },
    {
        id: "export-data-csv",
        name: "All rows as CSV",
        open: async (page) => {
            await toolbar(page, "export");
            await page.getByTestId("topic-data").click();
        }
    },
    { id: "drill-csv", name: "Download CSV", open: async (page) => (await openDrill(page)).getByTestId("drill-export").click() }
];

for (const size of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    test(`every CSV has two entries, each with a line that says what for, at ${size.width} px`, async ({ page }) => {
        await page.setViewportSize(size);
        await page.goto("pages/host.html?exportdata");
        await expect(page.locator(".pk-root")).toBeVisible();
        for (const { id, name, open } of CSV_ENTRIES) {
            await open(page);
            const forExcel = page.getByTestId(id);
            const unchanged = page.getByTestId(`${id}-unchanged`);
            await expect(forExcel).toContainText(`${name} for Excel`);
            await expect(unchanged).toContainText(`${name}, unchanged`);
            for (const [entry, line] of [[forExcel, "Against formulas: a ' before some texts"], [unchanged, "For a database, a CRM, other programs"]]) {
                await entry.scrollIntoViewIfNeeded();
                await expect(entry.getByText(line)).toBeVisible();
                // a screen reader hears the line too: in the name or as the description
                const heard = await entry.evaluate((el) => `${el.textContent} ${(el.getAttribute("aria-describedby") ?? "").split(" ").map((i) => (i ? el.getRootNode().getElementById(i)?.textContent : "")).join(" ")}`);
                expect(heard).toContain(line);
                expect(await entry.getAttribute("aria-label")).toBeNull();
            }
            // from a level back to the first one, then the menu closes
            await page.keyboard.press("Escape");
            if (id !== "drill-csv") await page.keyboard.press("Escape");
        }
    });
}

test("CSV for Excel guards a name, CSV unchanged writes it as it is, in a file of its own name", async ({ page }) => {
    await page.goto("pages/host.html?drillexport&atname");
    await expect(page.locator(".pk-root")).toBeVisible();
    const download = async (id) => (await Promise.all([page.waitForEvent("download"), page.getByTestId(id).click()]))[0];
    await toolbar(page, "export");
    await page.getByTestId("topic-csv").click();
    const guarded = await download("export-csv");
    await toolbar(page, "export");
    await page.getByTestId("topic-csv").click();
    const unchanged = await download("export-csv-unchanged");
    expect([guarded, unchanged].map((d) => d.suggestedFilename())).toEqual(["pivot.csv", "pivot-unchanged.csv"]);
    const [a, b] = [await csvLines(guarded), await csvLines(unchanged)];
    expect(a.join("\n")).toContain("'@Region");
    expect(b).toEqual(a.map((line) => line.replace("'@Region", "@Region")));
    const panel = await openDrill(page);
    await panel.getByTestId("drill-export").click();
    expect((await csvLines(await download("drill-csv")))[0]).toMatch(/^'@Region,/);
    await panel.getByTestId("drill-export").click();
    const rows = await download("drill-csv-unchanged");
    expect(rows.suggestedFilename()).toMatch(/-unchanged\.csv$/);
    expect((await csvLines(rows))[0]).toMatch(/^@Region,/);
});

test("unchangedCsv with a value that is no boolean: the unchanged entries are off, and the console says so", async ({ page }) => {
    const said = [];
    page.on("console", (message) => said.push(message.text()));
    await page.goto("pages/host.html?exportdata&unchangedcsv=false");
    await toolbar(page, "export");
    await expect(page.getByTestId("export-csv")).toContainText("CSV (.csv)");
    await page.getByTestId("topic-data").click();
    await expect(page.getByTestId("export-data-csv")).toBeVisible();
    await expect(page.getByText("CSV, unchanged")).toHaveCount(0);
    expect(said).toContain('pivotkit: unchangedCsv "false" is neither true nor false; the unchanged CSV is off');
});

test("unchangedCsv false: only the CSV for Excel, whose text does not name the other", async ({ page }) => {
    await page.goto("pages/host.html?exportdata&unchangedcsv=off");
    await expect(page.locator(".pk-root")).toBeVisible();
    await toolbar(page, "export");
    await page.getByTestId("setting-info-exportCsv").click();
    await expect(page.getByRole("dialog", { name: "About CSV (.csv)" })).toContainText("@anna becomes '@anna");
    await expect(page.getByText("CSV, unchanged")).toHaveCount(0);
    // the text over the menu closes first
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    for (const { id, name, open } of CSV_ENTRIES) {
        await open(page, false);
        await expect(page.getByTestId("topic-csv")).toHaveCount(0);
        await expect(page.getByTestId(id)).toBeVisible();
        // with no other to tell it from, it has its plain name; what the ' is for stays under it
        await expect(page.getByTestId(id).locator(".pk-option-text")).toHaveText(`${name}${id === "drill-csv" ? "" : " (.csv)"}Against formulas: a ' before some texts`);
        await expect(page.getByTestId(`${id}-unchanged`)).toHaveCount(0);
        await page.keyboard.press("Escape");
        if (id === "export-data-csv") await page.keyboard.press("Escape");
    }
});
