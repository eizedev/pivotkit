// The report end to end in the playground: building it by drag and by menu, filters, the table and
// the chart, exports and templates, theme and language, the layout at wide and narrow widths, the
// virtual table of 100,000 rows and a result taller than its area.
import { readFile } from "node:fs/promises";
import { unzipSync, strFromU8 } from "fflate";
import { DARK_TOKENS, LIGHT_TOKENS } from "pivotkit-report";
import { animationsSettled, chipMenu, chips, drag, expect, expectChartType, openLevel, openSaveAs, tableRows, test, TEXTS, textOf, toolbar } from "./fixtures.js";
import { fill } from "../../packages/pivotkit-react/src/labels.js";
import { rgb } from "./report-contrast.js";

test.describe("building a report", () => {
    test("the empty state explains the first steps; fields are added by drag and by menu", async ({ page }) => {
        await page.goto("?empty");
        await expect(page.getByTestId("empty-state")).toBeVisible();
        await expect(page.locator(".pk-steps li")).toHaveCount(3);

        await drag(page, page.locator('.pk-field[data-field="Team"]'), page.locator('[data-zone="rows"]'));
        await expect.poll(() => chips(page, "rows")).toEqual(["Team"]);

        await page.getByTestId("field-menu-Priority").click();
        await page.getByRole("menuitem", { name: textOf("addTo", { zone: TEXTS.zones.cols }) }).click();
        await expect.poll(() => chips(page, "cols")).toEqual(["Priority"]);

        // a click on a number field adds it to Values, with the host's defaults (fieldDefaults: average)
        await page.locator('.pk-field[data-field="Lead hours"] .pk-field-name').click();
        await expect.poll(() => chips(page, "values")).toEqual(["Average of Lead hours"]);
        await expect(page.getByTestId("pivot-table")).toBeVisible();
        // the chip is the feedback of an add: no note
        await expect(page.locator(".pk-toast")).toHaveCount(0);
    });

    test("chips reorder by drag and by keyboard, and leave by x, by drag to the field list and by menu", async ({ page }) => {
        await page.goto("?data=sales");
        expect(await chips(page, "rows")).toEqual(["Region", "Country"]);

        await drag(page, page.locator('[data-zone="rows"] .pk-chip[data-chip="Country"]'), page.locator('[data-zone="rows"] .pk-chip[data-chip="Region"]'), { toPosition: { x: 8, y: 12 } });
        await expect.poll(() => chips(page, "rows")).toEqual(["Country", "Region"]);

        // keyboard: pick up with space, move with an arrow key, drop with space
        const handle = page.locator('[data-zone="rows"] .pk-chip[data-chip="Country"] .pk-handle');
        await handle.focus();
        await page.keyboard.press("Space");
        await expect(handle).toHaveAttribute("aria-pressed", "true");
        // picked up: over its own place
        await expect(page.locator('[data-testid="drag-status"]')).toHaveText(textOf("dragOverAt", { field: "Country", zone: TEXTS.zones.rows, position: 1, count: 2 }));
        await page.keyboard.press("ArrowRight");
        // the move is measured on an animation frame; drop once the live region announces the target
        await expect(page.locator('[data-testid="drag-status"]')).toHaveText(textOf("dragOverAt", { field: "Country", zone: TEXTS.zones.rows, position: 2, count: 2 }));
        await page.keyboard.press("Space");
        await expect.poll(() => chips(page, "rows")).toEqual(["Region", "Country"]);

        await drag(page, page.locator('[data-zone="cols"] .pk-chip[data-chip="Category"]'), page.locator(".pk-panel"));
        await expect.poll(() => chips(page, "cols")).toEqual([]);
        await expect(page.locator(".pk-toasts")).toContainText(textOf("toastRemoved", { field: "Category" }));

        await page.getByRole("button", { name: textOf("removeField", { field: "Country" }) }).click();
        await expect.poll(() => chips(page, "rows")).toEqual(["Region"]);
        // the toast offers Undo
        await page.locator(".pk-toast", { hasText: textOf("toastRemoved", { field: "Country" }) }).locator(".pk-toast-action").click();
        await expect.poll(() => chips(page, "rows")).toEqual(["Region", "Country"]);

        // Move to is a level of the menu
        await chipMenu(page, "Region", "move");
        await page.getByTestId("move-cols").click();
        await expect.poll(() => chips(page, "cols")).toEqual(["Region"]);
    });

    test("a column header of the table drags into a zone", async ({ page }) => {
        await page.goto("?data=sales");
        const header = page.locator('[data-testid="pivot-table"] thead th[data-kind="corner"]', { hasText: "Category" });
        await drag(page, header, page.locator('[data-zone="filters"]'));
        await expect.poll(() => chips(page, "filters")).toEqual(["Category"]);
        await expect.poll(() => chips(page, "cols")).toEqual([]);
    });

    test("undo, redo and reset, with buttons and shortcuts", async ({ page }) => {
        await page.goto("?data=sales");
        await page.getByRole("button", { name: textOf("removeField", { field: "Country" }) }).click();
        await expect.poll(() => chips(page, "rows")).toEqual(["Region"]);
        // the click undoes the last step and disables Undo: the focus stays in the report, so its keys work
        await page.getByTestId("undo").click();
        await expect.poll(() => chips(page, "rows")).toEqual(["Region", "Country"]);
        await expect(page.getByTestId("undo")).toBeDisabled();
        await expect(page.locator(".pk-toasts")).toContainText(textOf("toastUndone", { step: textOf("toastRemoved", { field: "Country" }) }));
        await page.keyboard.press("ControlOrMeta+Shift+z");
        await expect.poll(() => chips(page, "rows")).toEqual(["Region"]);
        await page.keyboard.press("ControlOrMeta+z");
        await expect.poll(() => chips(page, "rows")).toEqual(["Region", "Country"]);
        // the same for Redo
        await toolbar(page, "redo");
        await expect.poll(() => chips(page, "rows")).toEqual(["Region"]);
        await expect(page.getByTestId("redo")).toBeDisabled();
        await page.keyboard.press("ControlOrMeta+z");
        await expect.poll(() => chips(page, "rows")).toEqual(["Region", "Country"]);
        // by keyboard: Undo keeps the focus while it has a step left, then the report takes it
        await page.getByRole("button", { name: textOf("removeField", { field: "Country" }) }).click();
        await page.getByRole("button", { name: textOf("removeField", { field: "Region" }) }).click();
        await expect.poll(() => chips(page, "rows")).toEqual([]);
        await page.getByTestId("undo").focus();
        await page.keyboard.press("Enter");
        await expect.poll(() => chips(page, "rows")).toEqual(["Region"]);
        await expect(page.getByTestId("undo")).toBeFocused();
        await page.keyboard.press("Enter");
        await expect.poll(() => chips(page, "rows")).toEqual(["Region", "Country"]);
        await expect(page.locator(".pk-root")).toBeFocused();
        // the report's own key on a focused button that it disables: Ctrl+Shift+Z on Redo
        await page.getByTestId("redo").focus();
        await page.keyboard.press("ControlOrMeta+Shift+z");
        await expect.poll(() => chips(page, "rows")).toEqual(["Region"]);
        await expect(page.getByTestId("redo")).toBeEnabled();
        await page.keyboard.press("ControlOrMeta+Shift+z");
        await expect.poll(() => chips(page, "rows")).toEqual([]);
        await expect(page.locator(".pk-root")).toBeFocused();
        await page.keyboard.press("ControlOrMeta+z");
        await expect.poll(() => chips(page, "rows")).toEqual(["Region"]);
        await page.keyboard.press("ControlOrMeta+z");
        await expect.poll(() => chips(page, "rows")).toEqual(["Region", "Country"]);
        // a status note's buttons go with the note: its Undo, then its x
        await page.getByRole("button", { name: textOf("removeField", { field: "Country" }) }).click();
        await page.locator(".pk-toasts").getByRole("button", { name: TEXTS.undo }).click();
        await expect.poll(() => chips(page, "rows")).toEqual(["Region", "Country"]);
        await page.keyboard.press("ControlOrMeta+y");
        await expect.poll(() => chips(page, "rows")).toEqual(["Region"]);
        await page.locator(".pk-toast").last().getByRole("button", { name: TEXTS.close }).click();
        await page.keyboard.press("ControlOrMeta+z");
        await expect.poll(() => chips(page, "rows")).toEqual(["Region", "Country"]);
        await page.keyboard.press("ControlOrMeta+y");
        await expect.poll(() => chips(page, "rows")).toEqual(["Region"]);
        await toolbar(page, "reset");
        await expect.poll(() => chips(page, "rows")).toEqual(["Region", "Country"]);
        await expect(page.getByTestId("undo")).toBeEnabled();
    });

    test("value menu: common aggregators first, the statistics under them, show as renames the value, a colour scale", async ({ page }) => {
        await page.goto("?data=sales");
        await chipMenu(page, "Sum of Revenue");
        const menu = page.locator(".pk-chip-menu");
        // the first level is short: Remove field in view with it
        await expect(menu.getByTestId("menu-remove")).toBeInViewport();
        await openLevel(menu, "summarize");
        for (const agg of ["sum", "count", "average", "min", "max"]) await expect(menu.getByTestId(`agg-${agg}`)).toBeVisible();
        // the statistics under their heading, after the common ones
        const order = await menu.locator('[role="menuitemradio"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")));
        expect(order.indexOf("agg-stdev")).toBeGreaterThan(order.indexOf("agg-max"));
        await expect(menu.getByText(TEXTS.moreStatistics)).toBeVisible();
        await expect(menu.getByTestId("agg-stdev")).toHaveText(TEXTS.core.aggregators.stdev);
        await menu.getByTestId("level-back").click();
        await openLevel(menu, "showAs");
        await menu.getByTestId("showas-percentOfGrandTotal").click();
        await expect.poll(() => chips(page, "values")).toEqual(["% of grand total of Revenue"]);
        await expect(page.locator('[data-testid="pivot-table"] thead')).toContainText("% of grand total of Revenue");
        expect((await tableRows(page)).at(-1).at(-1)).toBe("100.0%");
        // the menu stays open on its first level, the value renamed
        await expect(menu.getByTestId("menu-head")).toHaveText("% of grand total of Revenue");
        await menu.getByTestId("cond-colorScale").click();
        await expect(page.locator(".pk-td.pk-has-scale").first()).toBeVisible();
    });

    test("a date is grouped by its span when it is placed; the chip keeps the date icon; months read Jan 2025", async ({ page }) => {
        await page.goto("?empty");
        await page.getByTestId("field-menu-Created").click();
        await page.getByRole("menuitem", { name: textOf("addTo", { zone: TEXTS.zones.rows }) }).click();
        await expect.poll(() => chips(page, "rows")).toEqual(["Created by month"]);
        await expect(page.locator('[data-zone="rows"] .pk-chip .pk-type')).toHaveClass(/pk-type-date/);
        const labels = (await tableRows(page)).map((r) => r[0]);
        expect(labels[0]).toMatch(/^[A-Z][a-z]{2} 20\d\d$/);
        await chipMenu(page, "Created by month", "group");
        await page.getByTestId("group-year").click();
        await expect.poll(() => chips(page, "rows")).toEqual(["Created by year"]);
        // without a value no grand total row: it would have no number (#156)
        expect((await tableRows(page)).map((r) => r[0])).toEqual(["2025", "2026"]);
        await chipMenu(page, "Created by year", "group");
        await page.getByTestId("group-none").click();
        await expect.poll(() => chips(page, "rows")).toEqual(["Created"]);
    });
});

test.describe("filter, table and chart", () => {
    test("the Filter level lists values with counts and filters the report", async ({ page }) => {
        await page.goto("?data=sales");
        await expect(page.getByTestId("row-count")).toHaveText("4,000 rows");
        await chipMenu(page, "Region", "filter");
        const west = page.locator(".pk-value", { hasText: "West" });
        const count = Number((await west.locator(".pk-count").textContent()).replace(/,/g, ""));
        expect(count).toBeGreaterThan(0);
        // applied at once
        await west.locator("input").uncheck();
        // the rows the filter keeps of the data's (#108)
        await expect(page.getByTestId("row-count")).toHaveText(`${(4000 - count).toLocaleString("en-US")} of 4,000 rows`);
        expect((await tableRows(page)).some((r) => r[0] === "West")).toBe(false);
        await expect(page.locator('[data-zone="rows"] .pk-chip[data-chip="Region"] .pk-chip-badge').first()).toBeVisible();
    });

    test("groups collapse and expand; totals switch off", async ({ page }) => {
        await page.goto("?data=sales");
        const before = (await tableRows(page)).length;
        await page.getByRole("button", { name: textOf("collapse", { label: "Central" }) }).click();
        await expect.poll(async () => (await tableRows(page)).length).toBe(before - 3);
        await page.getByRole("button", { name: textOf("expand", { label: "Central" }) }).click();
        await expect.poll(async () => (await tableRows(page)).length).toBe(before);
        await toolbar(page, "table-settings");
        await page.getByText(TEXTS.rowSubtotals).click();
        await expect.poll(async () => (await tableRows(page)).some((r) => r[0].endsWith(" Total") && r[0] !== TEXTS.core.grandTotal)).toBe(false);
    });

    test("a click on a value opens its rows and calls onCellClick; Enter works from the keyboard", async ({ page }) => {
        await page.goto("?data=tickets");
        const cell = page.locator('[data-testid="pivot-table"] td.pk-clickable').first();
        const value = Number((await cell.textContent()).replace(/,/g, ""));
        await cell.click();
        await expect(page.getByTestId("drill-panel")).toBeVisible();
        await expect(page.getByTestId("drill-count")).toHaveText(`${value} rows`);
        await expect(page.locator(".pk-drill-table tbody tr")).toHaveCount(value);
        await expect(page.getByTestId("pg-last-click")).toContainText(`${value} rows`);
        await page.keyboard.press("Escape");
        await expect(page.getByTestId("drill-panel")).toBeHidden();
        await expect(cell).toBeFocused();
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("Enter");
        await expect(page.getByTestId("drill-panel")).toBeVisible();
    });

    test("table and chart, chart types, and the PNG export", async ({ page }) => {
        // the report without the Data button (import=off)
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto("?data=tickets&import=off");
        await page.getByTestId("show-chart").click();
        await expect(page.locator('[data-testid="pivot-chart"] canvas')).toBeVisible();
        // no type chosen yet: the data decides (bars for teams); Chart settings names its group of types so
        await expectChartType(page, TEXTS.chartTypes.auto, "auto");
        await page.getByTestId("view-settings").click();
        await page.getByTestId("chart-pie").click();
        await expect(page.getByTestId("show-chart")).toHaveAttribute("aria-selected", "true");
        await expectChartType(page, TEXTS.chartTypes.pie, "pie");
        // the canvas has a text alternative
        await expect(page.getByTestId("chart-summary")).toContainText(textOf("chartSummary", { type: TEXTS.chartTypes.pie, values: fill(TEXTS.core.valueName, { agg: TEXTS.core.aggregators.count, field: "Ticket" }), categories: "Team" }));
        await page.getByTestId("export").click();
        await page.getByTestId("topic-chart").click();
        const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-png").click()]);
        expect(download.suggestedFilename()).toBe("pivotkit-tickets.png");
        const png = await readFile(await download.path());
        expect([...png.subarray(1, 4)].map((c) => String.fromCharCode(c)).join("")).toBe("PNG");
        await page.getByTestId("show-table").click();
        await expect(page.getByTestId("pivot-table")).toBeVisible();
    });

    test("XLSX and CSV exports download valid files with the table's numbers", async ({ page }) => {
        await page.goto("?data=tickets");
        await page.getByTestId("export").click();
        const [xlsx] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-xlsx").click()]);
        expect(xlsx.suggestedFilename()).toBe("pivotkit-tickets.xlsx");
        const files = unzipSync(new Uint8Array(await readFile(await xlsx.path())));
        expect(Object.keys(files)).toContain("xl/worksheets/sheet1.xml");
        const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
        expect(sheet).toContain("Grand Total");
        expect(sheet).toContain("<v>4000</v>");

        await page.getByTestId("export").click();
        await page.getByTestId("topic-csv").click();
        const [csv] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-csv").click()]);
        const text = (await readFile(await csv.path(), "utf8")).replace(/^\uFEFF/, "");
        const lines = text.trim().split(/\r?\n/);
        expect(lines.at(-1)).toMatch(/^Grand Total,.*,4000$/);
        await expect(page.locator(".pk-toasts")).toContainText(textOf("toastExported", { file: "pivotkit-tickets.csv" }));
    });

    test("templates: save, load, and delete only what the host allows, after asking", async ({ page }) => {
        await page.goto("?data=tickets");
        await page.getByRole("button", { name: textOf("removeField", { field: "Priority" }) }).click();
        await toolbar(page, "views");
        await openSaveAs(page);
        await page.getByTestId("saved-view-name").fill("Teams only");
        await page.getByRole("button", { name: TEXTS.save, exact: true }).click();
        // "saved" comes when the host's promise is kept
        await expect(page.locator(".pk-toasts")).toContainText(textOf("toastSaved", { name: "Teams only" }));
        await toolbar(page, "views");
        // a preset of the host has no delete button
        await expect(page.getByRole("menuitem", { name: textOf("deleteView", { name: "Open work per team (chart)" }) })).toHaveCount(0);
        await page.getByTestId("saved-view-Open work per team (chart)").click();
        await expect(page.getByTestId("show-chart")).toHaveAttribute("aria-selected", "true");
        await toolbar(page, "views");
        await page.getByTestId("saved-view-Teams only").click();
        await expect.poll(() => chips(page, "cols")).toEqual([]);
        await toolbar(page, "views");
        await page.getByRole("menuitem", { name: textOf("deleteView", { name: "Teams only" }) }).click();
        // asked in place, no window.confirm (a dialog would fail the test through the console check)
        await expect(page.getByText(textOf("deleteConfirm", { name: "Teams only" }))).toBeVisible();
        await page.getByTestId("confirm-delete").click();
        await expect(page.getByTestId("saved-view-Teams only")).toHaveCount(0);
        await expect(page.locator(".pk-toasts")).toContainText(textOf("toastDeleted", { name: "Teams only" }));
    });

    test("templates with the same name: every entry is shown, a delete asks for that entry only", async ({ page }) => {
        await page.goto("?data=tickets");
        const preset = "Tickets per team and priority";
        await toolbar(page, "views");
        await openSaveAs(page);
        await page.getByTestId("saved-view-name").fill(preset);
        await page.getByRole("button", { name: TEXTS.save, exact: true }).click();
        await expect(page.locator(".pk-toasts")).toContainText(textOf("toastSaved", { name: preset }));
        await toolbar(page, "views");
        // the host's preset and the user's template of the same name, one delete button (the saved one)
        await expect(page.getByTestId(`saved-view-${preset}`)).toHaveCount(2);
        await page.getByRole("menuitem", { name: textOf("deleteView", { name: preset }) }).click();
        // the question names it, in a level of its own
        await expect(page.getByTestId("delete-confirm")).toContainText(textOf("deleteConfirm", { name: preset }));
        await page.getByTestId("confirm-delete").click();
        await expect(page.getByTestId(`saved-view-${preset}`)).toHaveCount(1);
        await expect(page.getByRole("menuitem", { name: textOf("deleteView", { name: preset }) })).toHaveCount(0);
    });
});

test.describe("theme, language and layout", () => {
    test("theme follows html[data-theme] and the system setting", async ({ page }) => {
        await page.emulateMedia({ colorScheme: "dark" });
        await page.goto("?data=sales");
        const root = page.locator(".pk-root");
        await expect(root).toHaveAttribute("data-pk-theme", "dark");
        await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
        await expect(root).toHaveAttribute("data-pk-theme", "light");
        expect(await root.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(rgb(LIGHT_TOKENS["--pk-surface"]));
        await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
        await expect(root).toHaveAttribute("data-pk-theme", "dark");
        expect(await root.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(rgb(DARK_TOKENS["--pk-surface"]));
    });

    test("German labels and number format, and the report's language", async ({ page }) => {
        await page.goto("?data=tickets&lang=de");
        await expect(page.locator(".pk-root")).toHaveAttribute("lang", "de");
        await expect(page.locator('[data-zone="rows"] .pk-zone-title')).toHaveText("Zeilen");
        await expect(page.getByTestId("row-count")).toHaveText("4.000 Zeilen");
        expect((await tableRows(page)).at(-1)[0]).toBe("Gesamtergebnis");
    });

    test("text is at least 14 px", async ({ page }) => {
        await page.goto("?data=sales");
        const smallest = (locator) => locator.evaluateAll((els) => (els.length > 0 ? Math.min(...els.map((e) => parseFloat(getComputedStyle(e).fontSize))) : 0));
        expect(await smallest(page.locator(".pk-root :is(.pk-field-name, .pk-chip-label, .pk-td, .pk-btn, .pk-hint, .pk-zone-hint, .pk-zone-title, .pk-th, .pk-note, .pk-status, .pk-swap, .pk-badge-text)"))).toBeGreaterThanOrEqual(14);
        // the playground around the report, with a data set that has a credit line
        await page.goto("?data=weather");
        await expect(page.getByTestId("pg-credit")).toBeVisible();
        expect(await smallest(page.locator(".pg :is(h1, p, a, small, label, select, .pg-foot, .pg-foot *)"))).toBeGreaterThanOrEqual(14);
    });

    test("wide: field list beside the zones, no scrolling of the page sideways", async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto("?data=sales");
        await expect(page.locator(".pk-root")).toHaveAttribute("data-pk-size", "wide");
        const panel = await page.locator(".pk-panel").boundingBox();
        const zones = await page.locator(".pk-zones").boundingBox();
        expect(panel.x + panel.width).toBeLessThanOrEqual(zones.x);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });

    test("narrow: the field list is a drawer, zones stack, only the table scrolls sideways", async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto("?data=sales");
        await expect(page.locator(".pk-root")).toHaveAttribute("data-pk-size", "narrow");
        await expect(page.locator(".pk-panel")).toBeHidden();
        // a phone's report starts with its zones folded into one line; opened, they stack
        await page.getByTestId("layout-summary").click();
        const boxes = await page.locator(".pk-zone").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().x));
        expect(new Set(boxes.map(Math.round)).size).toBe(1);
        await page.getByTestId("show-fields").click();
        await expect(page.locator(".pk-panel")).toBeVisible();
        await page.locator('.pk-field[data-field="Channel"] .pk-field-name').click();
        await expect.poll(() => chips(page, "rows")).toEqual(["Region", "Country", "Channel"]);
        await expect(page.locator(".pk-panel")).toBeHidden();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        const wrap = page.getByTestId("pivot-table");
        expect(await wrap.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    });
});

test("100,000 rows: the table body is virtualized and scrolls", async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto("?data=tickets&rows=100000&empty");
    await page.getByTestId("field-menu-Ticket").click();
    await page.getByRole("menuitem", { name: textOf("addTo", { zone: TEXTS.zones.rows }) }).click();
    await page.locator('.pk-field[data-field="Lead hours"] .pk-field-name').click();
    const wrap = page.getByTestId("pivot-table");
    await expect(wrap.locator("tbody tr[data-r]").first()).toBeVisible();
    expect(await wrap.locator("tbody tr[data-r]").count()).toBeLessThan(200);
    await wrap.evaluate((el) => { el.scrollTop = el.scrollHeight / 2; });
    await expect(wrap.locator('tbody tr[data-r="50000"]')).toBeAttached();
    const timings = await page.evaluate(() => Object.fromEntries(performance.getEntriesByType("measure").filter((e) => e.name.startsWith("pivotkit:")).map((e) => [e.name, Math.round(e.duration)])));
    test.info().annotations.push({ type: "timings", description: JSON.stringify(timings) });
});

test("virtual table: a cut row label is shown whole in the status line, for a focused value or a tapped label", async ({ page }) => {
    await page.goto("?data=endoflife&empty");
    for (const field of ["Product", "Cycle"]) {
        await page.getByTestId(`field-menu-${field}`).click();
        await page.getByRole("menuitem", { name: textOf("addTo", { zone: TEXTS.zones.rows }) }).click();
    }
    await page.getByTestId("field-menu-Support years").click();
    await page.getByRole("menuitem", { name: textOf("addTo", { zone: TEXTS.zones.values }) }).click();
    const wrap = page.getByTestId("pivot-table");
    await expect(wrap.locator("table.pk-virtual")).toBeAttached();
    // a phone: the label columns share 40 % of the width
    await page.setViewportSize({ width: 390, height: 844 });
    await wrap.scrollIntoViewIfNeeded();
    // the sticky offsets follow the narrower label columns: no gap between Product and Cycle
    await expect.poll(() => wrap.locator("thead tr:last-child").evaluate((tr) => Math.round(tr.children[1].getBoundingClientRect().left - tr.children[0].getBoundingClientRect().right))).toBe(0);
    // a label the column cuts to one line (a long product name)
    const labels = wrap.locator("tbody th.pk-rowHeader");
    const cutAt = await labels.locator(".pk-th-text").evaluateAll((els) => els.findIndex((el) => el.scrollWidth > el.clientWidth));
    expect(cutAt).toBeGreaterThanOrEqual(0);
    const cut = labels.nth(cutAt);
    const name = (await cut.textContent()).trim();
    await expect(page.getByTestId("row-label")).toHaveCount(0);
    await cut.click();
    await expect(page.getByTestId("row-label")).toContainText(`${textOf("rowLabel", { label: name })} / `);
    // a value reached with the arrow keys names its row: product and cycle
    const tr = wrap.locator('tbody tr[data-r="4"]');
    const cycle = (await tr.locator("th").last().textContent()).trim();
    // the table's one focus stop is its first value
    await wrap.locator('tbody tr[data-r="0"] td').first().focus();
    for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowDown");
    await expect(page.getByTestId("row-label")).toHaveText(new RegExp(` / ${cycle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
    // Focus and scroll in one turn, before React has rendered the new label. Row 4 leaves view.
    const next = wrap.locator('tbody tr[data-r="6"]');
    const nextCycle = (await next.locator("th").last().textContent()).trim();
    await wrap.evaluate((el) => {
        const cell = el.querySelector('tbody tr[data-r="6"] td');
        el.scrollTop = 6 * cell.getBoundingClientRect().height;
        cell.focus({ preventScroll: true });
        el.dispatchEvent(new Event("scroll"));
    });
    await animationsSettled(page);
    await expect(next.locator("td").first()).toBeFocused();
    await expect(page.getByTestId("row-label")).toContainText(` / ${nextCycle}`);
    // the focus leaves the table: the label goes
    await page.getByTestId("export").focus();
    await expect(page.getByTestId("row-label")).toHaveCount(0);
    // a tapped label stays while its row is in view; scrolled out of view, it goes
    await cut.click();
    await expect(page.getByTestId("row-label")).toBeVisible();
    await wrap.evaluate((el) => { el.scrollTop += 2; });
    // the label stays, also a moment after the scroll
    await page.waitForTimeout(100);
    await expect(page.getByTestId("row-label")).toBeVisible();
    await wrap.evaluate((el) => { el.scrollTop += 2000; });
    await expect(page.getByTestId("row-label")).toHaveCount(0);
});

test("sticky header at 1024 px: its rows stay at the top and close up, nothing of the body shows between them", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto("?data=sales");
    const wrap = page.getByTestId("pivot-table");
    await wrap.evaluate((el) => { el.scrollTop = 400; });
    await expect.poll(() => wrap.evaluate((el) => el.scrollTop)).toBeGreaterThan(300);
    const gaps = await wrap.evaluate((el) => {
        const rows = [...el.querySelectorAll("thead tr")].map((tr) => [...tr.children].map((c) => c.getBoundingClientRect()));
        const top = el.getBoundingClientRect().top;
        return [Math.min(...rows[0].map((r) => r.top)) - top, ...rows.slice(1).map((cells, i) => Math.min(...cells.map((r) => r.top)) - Math.max(...rows[i].map((r) => r.bottom)))];
    });
    // two header rows (the categories, then the value), the first at the top of the box
    expect(gaps.length).toBe(2);
    for (const gap of gaps) expect(Math.abs(gap)).toBeLessThan(0.05);
});

test("a popover opens at its button also inside a transformed ancestor (a containing block for fixed elements)", async ({ page }) => {
    // no opening animation: the place is measured once
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("?data=sales");
    // a host's animation or dialog: transform makes #app the containing block of position: fixed
    await page.evaluate(() => Object.assign(document.getElementById("app").style, { transform: "translateZ(0)", marginTop: "160px", marginLeft: "40px" }));
    const button = page.getByTestId("export");
    await button.click();
    const menu = page.locator(".pk-popover");
    await expect(menu).toBeVisible();
    const b = await button.boundingBox();
    const m = await menu.boundingBox();
    // below the button, its right edge on the button's (align end), as without the transform
    expect(Math.abs(m.y - (b.y + b.height + 6))).toBeLessThan(3);
    expect(Math.abs(m.x + m.width - (b.x + b.width))).toBeLessThan(3);
});

test.describe("a result taller than its area scrolls inside it", () => {
    /** Turns the mouse wheel over the result until `target` is inside the result's box (or 40 turns). */
    async function wheelTo(page, target) {
        const area = page.locator(".pk-result");
        const box = await area.boundingBox();
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        const inside = () =>
            target.evaluate((el) => {
                const r = el.getBoundingClientRect();
                const a = el.closest(".pk-result").getBoundingClientRect();
                return r.top >= a.top - 1 && r.bottom <= a.bottom + 1 && r.height > 0;
            });
        for (let i = 0; i < 40 && !(await inside()); i++) {
            await page.mouse.wheel(0, 200);
            // a hand's pace between turns; the loop reads where the target is after each
            await page.waitForTimeout(50);
        }
        return inside();
    }

    for (const height of [640, 480]) {
        test(`the empty report's start help at ${height} px: the wheel reaches its last "Start with" button`, async ({ page }) => {
            await page.setViewportSize({ width: 1280, height: 800 });
            await page.goto(`?empty&height=${height}`);
            const empty = page.getByTestId("empty-state");
            await expect(empty).toBeVisible();
            // an empty report shows its zones whatever its height; folded by hand, the start help
            // has the room this test scrolls through
            const fold = page.getByTestId("layout-summary");
            if ((await fold.getAttribute("aria-expanded")) === "true" && height < 600) {
                await fold.click();
            }
            const last = empty.locator(".pk-empty-actions .pk-btn").last();
            await expect(last).toHaveText(/^Start with /);
            expect(await wheelTo(page, last)).toBe(true);
            // and the title at the top is reachable again: the wheel back up (Firefox scrolls it
            // smoothly, over a few frames, and at most about a screen per turn: the start help with
            // the Data button's "Or load your own data" takes two turns at 480 px) reaches the top,
            // where the title is in view
            const top = () => page.locator(".pk-result").evaluate((el) => el.scrollTop);
            for (let turn = 0; turn < 4 && (await top()) > 0; turn++) {
                await page.mouse.wheel(0, -2000);
                await expect.poll(top, { timeout: 2000 }).toBeLessThan(1).catch(() => undefined);
            }
            expect(await top()).toBe(0);
            expect(await wheelTo(page, empty.locator("h2"))).toBe(true);
        });
    }

    test("a table taller than a 480 px report: the wheel reaches its Grand Total row", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.goto("?data=sales&height=480");
        await page.locator('[data-testid="pivot-table"]').waitFor();
        const total = page.locator('[data-testid="pivot-table"] tbody tr[data-r]').last();
        await expect(total.locator("th").first()).toHaveText(TEXTS.core.grandTotal);
        expect(await wheelTo(page, total)).toBe(true);
    });
});
