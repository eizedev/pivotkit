// PowerShell Universal mounts the report with React 18's legacy ReactDOM.render. Two bugs showed only
// there (#1130, #1190), and every other spec mounts with createRoot: the common paths of a reader run
// here once under the legacy root, in Chromium on React 18 (#1214). The host page has a report of its
// own, so every locator stays inside the one mounted here.
import { mountReport } from "./chart/report.js";
import { expect, openLevel, openZones, test, toolbar } from "./fixtures.js";

const ROWS = Array.from({ length: 24 }, (_, i) => ({ Region: ["East", "West", "North"][i % 3], Channel: ["Online", "Store"][i % 2], Revenue: 10 * (i + 1) }));

test("under a legacy root: a field dragged into Columns, a filter and its undo, an export and the chart", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium" || process.env.PIVOTKIT_REACT === "19", "Chromium on React 18: React 19 has no ReactDOM.render");
    await page.goto("pages/host.html");
    await mountReport(page, { id: "legacy", rows: ROWS, view: { rows: ["Region"], values: [{ field: "Revenue", agg: "sum" }] }, height: 700, exports: true, legacy: true });
    const report = page.locator("#legacy");
    await expect(report.getByTestId("pivot-table")).toBeVisible();
    await openZones(report);

    // a mouse drag with the moves dnd-kit needs, as drag() in fixtures.js, onto this report's Columns
    const from = await report.locator('.pk-field[data-field="Channel"] .pk-handle').boundingBox();
    const cols = report.locator('[data-zone="cols"]');
    const to = await cols.boundingBox();
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(from.x + 12, from.y + 12, { steps: 4 });
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 16 });
    await expect(cols).toHaveClass(/\bpk-over\b/);
    await page.mouse.up();
    await expect(cols.locator('.pk-chip[data-chip="Channel"]')).toHaveCount(1);

    const regions = () => report.locator('[data-testid="pivot-table"] tbody tr[data-r] > :first-child').allTextContents();
    await report.getByTestId("chip-menu-Region").click();
    await openLevel(page.locator(".pk-chip-menu"), "filter");
    await page.locator(".pk-value", { hasText: "West" }).locator("input").uncheck();
    await page.keyboard.press("Escape");
    await expect.poll(regions).not.toContain("West");
    await report.getByTestId("undo").click();
    await expect.poll(regions).toContain("West");

    await toolbar(report, "export");
    await report.getByTestId("topic-csv").click();
    await report.getByTestId("export-csv").click();
    await expect.poll(() => page.evaluate(() => window.__exports.map((e) => e.kind))).toEqual(["csv"]);

    await report.getByTestId("show-chart").click();
    await expect(report.getByTestId("pivot-chart").locator("canvas").first()).toBeVisible();
});
