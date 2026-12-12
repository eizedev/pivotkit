// Keyboard, focus and screen reader behaviour (WCAG 2.2 AA): every test here fails without its fix.
import { SHOWN_MS } from "../../packages/pivotkit-react/src/toasts.jsx";
import { TEXTS, chipMenu, chips, drag, expect, startOver, tableRows, test, textOf, toolbar } from "./fixtures.js";

test.describe("keyboard and focus", () => {
    test("collapse and expand from the keyboard keep the focus on the toggle", async ({ page }) => {
        await page.goto("?data=sales");
        const toggle = page.getByRole("button", { name: "Collapse Central" });
        await toggle.focus();
        const before = (await tableRows(page)).length;
        await page.keyboard.press("Enter");
        await expect.poll(async () => (await tableRows(page)).length).toBeLessThan(before);
        await expect(page.getByRole("button", { name: "Expand Central" })).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(page.getByRole("button", { name: "Collapse Central" })).toBeFocused();
    });

    test("after a chip is removed the focus goes to its neighbour, then to the zone", async ({ page }) => {
        await page.goto("?data=sales");
        await page.getByRole("button", { name: "Remove Region" }).click();
        await expect(page.locator('[data-zone="rows"] .pk-chip[data-chip="Country"] .pk-chip-label')).toBeFocused();
        await page.getByRole("button", { name: "Remove Country" }).click();
        await expect(page.locator('[data-zone="rows"]')).toBeFocused();
        // removing from the chip's menu does the same
        await page.getByTestId("chip-menu-Category").click();
        await page.getByTestId("menu-remove").click();
        await expect(page.locator('[data-zone="cols"]')).toBeFocused();
    });

    test("with reduced motion a chip menu, a field's menu and a toolbar menu take the focus when they open", async ({ page }) => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.goto("?data=sales");
        await page.locator('[data-testid="pivot-table"]').waitFor();
        const inMenu = () => page.evaluate(() => Boolean(document.activeElement?.closest(".pk-popover")));
        for (const id of ["chip-menu-Region", "chip-menu-Sum of Revenue", "field-menu-Units", "export"]) {
            await page.getByTestId(id).focus();
            await page.keyboard.press("Enter");
            await expect(page.locator(".pk-popover")).toBeVisible();
            await expect.poll(inMenu, { message: id }).toBe(true);
            await page.keyboard.press("Escape");
            await expect(page.getByTestId(id)).toBeFocused();
        }
    });

    test("a field from the field list moves into a zone with the keyboard, with its position announced", async ({ page }) => {
        await page.goto("?data=sales");
        const handle = page.locator('.pk-field[data-field="Channel"] .pk-handle');
        await handle.focus();
        await page.keyboard.press("Space");
        // it starts in the field list, which is no zone
        await expect(page.locator('[data-testid="drag-status"]')).toHaveText("Channel is not over a zone.");
        await page.keyboard.press("ArrowRight");
        await expect(page.locator('[data-testid="drag-status"]')).toHaveText("Channel is over Rows, at the end.");
        await page.keyboard.press("ArrowLeft");
        await expect(page.locator('[data-testid="drag-status"]')).toHaveText("Channel is over Rows, position 2 of 3.");
        await page.keyboard.press("ArrowUp");
        await expect(page.locator('[data-testid="drag-status"]')).toHaveText("Channel is over Columns, at the end.");
        await page.keyboard.press("Space");
        await expect.poll(() => chips(page, "cols")).toEqual(["Category", "Channel"]);
        // a chip goes up from Rows to Columns and on to Filters
        const region = page.locator('[data-zone="rows"] .pk-chip[data-chip="Region"] .pk-handle');
        await region.focus();
        await page.keyboard.press("Space");
        await expect(page.locator('[data-testid="drag-status"]')).toHaveText("Region is over Rows, position 1 of 2.");
        await page.keyboard.press("ArrowUp");
        await expect(page.locator('[data-testid="drag-status"]')).toHaveText("Region is over Columns, at the end.");
        await page.keyboard.press("ArrowUp");
        await expect(page.locator('[data-testid="drag-status"]')).toHaveText("Region is over Filters, at the end.");
        await page.keyboard.press("Space");
        await expect.poll(() => chips(page, "filters")).toEqual(["Region"]);
    });

    test("after a drop to another zone the focus is on the chip there; after a drop on the field list, on the chip at its place or the zone (#1288)", async ({ page }) => {
        await page.goto("?data=sales");
        const region = page.locator('[data-zone="rows"] .pk-chip[data-chip="Region"] .pk-handle');
        await region.focus();
        await page.keyboard.press("Space");
        // the drag has started (its module loads on the focus), then it is over Columns
        await expect(region).toHaveAttribute("aria-pressed", "true");
        await page.keyboard.press("ArrowUp");
        await expect(page.locator('[data-zone="cols"]')).toHaveClass(/pk-over/);
        await page.keyboard.press("Space");
        await expect.poll(() => chips(page, "cols")).toEqual(["Category", "Region"]);
        await expect(page.locator('[data-zone="cols"] .pk-chip[data-chip="Region"] .pk-handle')).toBeFocused();
        // by mouse on its grip, from Columns to the field list: Region is removed, the chip before it has the focus
        const grip = (name) => page.locator(`[data-zone="cols"] .pk-chip[data-chip="${name}"] .pk-handle`);
        await drag(page, grip("Region"), page.locator(".pk-panel"));
        await expect.poll(() => chips(page, "cols")).toEqual(["Category"]);
        await expect(grip("Category")).toBeFocused();
        // the last chip of Columns: the zone has it
        await drag(page, grip("Category"), page.locator(".pk-panel"));
        await expect.poll(() => chips(page, "cols")).toEqual([]);
        await expect(page.locator('[data-zone="cols"]')).toBeFocused();
    });

    test("a keyboard drag is cancelled when the window is resized or the focus goes to a field outside the report; the keys are the field's again", async ({ page }) => {
        await page.goto("?data=sales");
        const status = page.locator('[data-testid="drag-status"]');
        const region = page.locator('[data-zone="rows"] .pk-chip[data-chip="Region"] .pk-handle');
        await region.focus();
        await page.keyboard.press("Space");
        await expect(status).toHaveText("Region is over Rows, position 1 of 2.");
        const size = page.viewportSize();
        await page.setViewportSize({ width: size.width - 40, height: size.height });
        await expect(status).toHaveText("Dragging Region was cancelled.");
        await page.setViewportSize(size);
        // the resize event of the size back comes with the next frame
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        // again, then a text field of the page takes the focus
        await region.focus();
        await page.keyboard.press("Space");
        await expect(status).toHaveText("Region is over Rows, position 1 of 2.");
        await page.evaluate(() => {
            const input = Object.assign(document.createElement("input"), { id: "outside" });
            document.body.prepend(input);
            input.focus();
        });
        await expect(status).toHaveText("Dragging Region was cancelled.");
        await page.keyboard.press("ArrowRight");
        await page.keyboard.type("ab");
        await page.keyboard.press("ArrowLeft");
        await page.keyboard.type(" ");
        await expect(page.locator("#outside")).toHaveValue("a b");
        expect(await chips(page, "rows")).toEqual(["Region", "Country"]);
    });

    test("a keyboard drag is cancelled by a press outside the report or when the focus goes to the page; the page gets its keys again", async ({ page }) => {
        await page.goto("?data=sales");
        const status = page.locator('[data-testid="drag-status"]');
        const region = page.locator('[data-zone="rows"] .pk-chip[data-chip="Region"] .pk-handle');
        // an empty area of the host page above the report, and a record of the keys the page sees
        await page.evaluate(() => {
            const empty = Object.assign(document.createElement("div"), { id: "empty" });
            empty.style.height = "40px";
            document.body.prepend(empty);
            window.seen = [];
            window.addEventListener("keydown", (e) => window.seen.push(e.code));
        });
        await region.focus();
        await page.keyboard.press("Space");
        await expect(status).toHaveText("Region is over Rows, position 1 of 2.");
        await page.locator("#empty").click();
        await expect(status).toHaveText("Dragging Region was cancelled.");
        await page.evaluate(() => (window.seen = []));
        await page.keyboard.press("ArrowDown");
        await page.keyboard.press("Space");
        expect(await page.evaluate(() => window.seen)).toEqual(["ArrowDown", "Space"]);
        // again, then the focus goes to the page itself without a press
        await region.focus();
        await page.keyboard.press("Space");
        await expect(status).toHaveText("Region is over Rows, position 1 of 2.");
        await page.evaluate(() => /** @type {HTMLElement} */ (document.activeElement).blur());
        await expect(status).toHaveText("Dragging Region was cancelled.");
        await page.evaluate(() => (window.seen = []));
        await page.keyboard.press("ArrowDown");
        await page.keyboard.press("Space");
        expect(await page.evaluate(() => window.seen)).toEqual(["ArrowDown", "Space"]);
        expect(await chips(page, "rows")).toEqual(["Region", "Country"]);
    });

    test("the drill-down keeps the focus inside and closes with Escape from anywhere", async ({ page }) => {
        await page.goto("?data=tickets");
        const cell = page.locator('[data-testid="pivot-table"] td.pk-clickable').first();
        await cell.click();
        const panel = page.getByTestId("drill-panel");
        await expect(panel.getByRole("button", { name: "Close" })).toBeFocused();
        for (let i = 0; i < 4; i++) {
            await page.keyboard.press("Tab");
            expect(await panel.evaluate((el) => el.contains(document.activeElement))).toBe(true);
        }
        await page.keyboard.press("Shift+Tab");
        expect(await panel.evaluate((el) => el.contains(document.activeElement))).toBe(true);
        // Escape works even when the focus is on the page outside the report
        await page.evaluate(() => document.body.focus());
        await page.keyboard.press("Escape");
        await expect(panel).toBeHidden();
    });

    test("a menu closes with Tab, a popover when the focus leaves it, both with Escape from outside", async ({ page, browserName }) => {
        await page.goto("?data=sales");
        // a field's menu in the field list is a menu: Tab leaves it
        await page.getByTestId("field-menu-Region").click();
        await expect(page.locator(".pk-popover [data-pk-option]").first()).toBeFocused();
        await page.keyboard.press("Tab");
        await expect(page.locator(".pk-popover")).toHaveCount(0);
        await expect(page.getByTestId("field-menu-Region")).toBeFocused();
        // Export is a dialog (Tab reaches the "i" of each format): Escape closes it
        await page.getByTestId("export").click();
        await expect(page.getByTestId("export-xlsx")).toBeFocused();
        if (browserName === "webkit") {
            // Safari's Tab skips buttons unless the user turns that on: the "i" is focused directly
            await page.getByTestId("setting-info-exportXlsx").focus();
        } else {
            await page.keyboard.press("Tab");
        }
        await expect(page.getByTestId("setting-info-exportXlsx")).toBeFocused();
        // the first Escape closes the explanation the focus opened, the next the dialog
        await page.keyboard.press("Escape");
        await expect(page.locator(".pk-info-pop")).toHaveCount(0);
        await page.keyboard.press("Escape");
        await expect(page.locator(".pk-popover")).toHaveCount(0);
        await expect(page.getByTestId("export")).toBeFocused();
        await page.getByTestId("chip-menu-Region").click();
        await expect(page.locator(".pk-popover")).toHaveCount(1);
        // once the menu has taken the focus (a frame after it opens), the focus leaving it closes it
        await expect(page.locator(".pk-popover [data-pk-option]").first()).toBeFocused();
        await page.getByTestId("swap").focus();
        await expect(page.locator(".pk-popover")).toHaveCount(0);
        await toolbar(page, "table-settings");
        await expect(page.locator(".pk-popover")).toHaveCount(1);
        await page.evaluate(() => document.body.focus());
        await page.keyboard.press("Escape");
        await expect(page.locator(".pk-popover")).toHaveCount(0);
    });

    test("narrow: the field drawer is a dialog that takes the focus and closes with Escape", async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto("?data=sales");
        await page.getByTestId("show-fields").click();
        const drawer = page.getByRole("dialog", { name: "Field list" });
        await expect(drawer).toBeVisible();
        await expect(drawer.getByRole("searchbox")).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(page.locator(".pk-panel")).toBeHidden();
        await expect(page.getByTestId("show-fields")).toBeFocused();
    });
});

test.describe("names, roles and sizes", () => {
    test("Table | Chart are toggle buttons; the table has a name and a described hint", async ({ page }) => {
        await page.goto("?data=sales");
        await expect(page.getByRole("radio")).toHaveCount(0);
        await expect(page.getByRole("tab", { name: "Table" })).toHaveAttribute("aria-selected", "true");
        const table = page.getByRole("table", { name: "Pivot table" });
        await expect(table).toBeVisible();
        const hint = await table.getAttribute("aria-describedby");
        await expect(page.locator(`[id="${hint}"]`)).toContainText("press Enter");
        // an empty corner is no header without a name
        expect(await page.locator('[data-testid="pivot-table"] thead th').evaluateAll((ths) => ths.filter((th) => !th.textContent.trim()).length)).toBe(0);
    });

    test("where a field is and what is set on a chip is in its accessible name", async ({ page }) => {
        await page.goto("?data=sales");
        await expect(page.locator('.pk-field[data-field="Region"] .pk-field-name')).toHaveAccessibleName("Region, in Rows");
        await expect(page.getByTestId("chip-menu-Region")).toHaveAccessibleName("Region, sorted largest Sum of Revenue first");
        await chipMenu(page, "Region", "filter");
        const total = await page.locator(".pk-value").count();
        // applied at once: the chip's name says it while the level is still open
        await page.locator(".pk-value", { hasText: "West" }).locator("input").uncheck();
        await expect(page.getByTestId("chip-menu-Region")).toHaveAccessibleName(new RegExp(`^Region, filtered ${total - 1} of ${total}, sorted`));
    });

    test("an option's second line is read as its description, not as part of its name (#966)", async ({ page }) => {
        await page.goto("?data=sales");
        // Start over: Reset is off at the start view (why), New is on (what it does)
        const reset = await startOver(page, "reset");
        await expect(reset).toHaveAttribute("aria-disabled", "true");
        await expect(reset).toHaveAccessibleName(TEXTS.reset);
        await expect(reset).toHaveAccessibleDescription(TEXTS.resetAlready);
        const fresh = page.getByTestId("new-report");
        await expect(fresh).toHaveAccessibleName(TEXTS.newEmpty);
        await expect(fresh).toHaveAccessibleDescription(TEXTS.newHint);
        await page.keyboard.press("Escape");
        // after a change Reset is on: what it does
        await page.getByRole("button", { name: "Remove Region" }).click();
        const resetOn = await startOver(page, "reset");
        await expect(resetOn).not.toHaveAttribute("aria-disabled", "true");
        await expect(resetOn).toHaveAccessibleName(TEXTS.reset);
        await expect(resetOn).toHaveAccessibleDescription(TEXTS.resetHint);
        await page.keyboard.press("Escape");
        // Export, an option outside a menu: PNG needs the chart
        await toolbar(page, "export");
        const png = page.getByTestId("export-png");
        await expect(png).toHaveAccessibleName(TEXTS.exportPng);
        await expect(png).toHaveAccessibleDescription(TEXTS.exportPngNeedsChart);
        await page.keyboard.press("Escape");
        // Chart type: what Automatic draws now; a type the one value is not enough for, and why
        await toolbar(page, "chart-settings");
        const auto = page.getByTestId("chart-auto");
        await expect(auto).toHaveAccessibleName(TEXTS.chartTypes.auto);
        await expect(auto).toHaveAccessibleDescription(textOf("chartAutoNow", { type: TEXTS.chartTypes.bar }));
        const combo = page.getByTestId("chart-combo");
        await expect(combo).toHaveAccessibleName(TEXTS.chartTypes.combo);
        await expect(combo).toHaveAccessibleDescription(TEXTS.chartNeedsValues);
    });

    test("a field in the list describes what a click on it does from where it is", async ({ page }) => {
        await page.goto("?data=tickets");
        const field = (name) => page.locator(`.pk-field[data-field="${name}"] .pk-field-name`);
        await expect(field("Priority")).toHaveAccessibleName("Priority, in Columns");
        await expect(field("Priority")).toHaveAccessibleDescription("Move to Rows");
        await expect(field("Status")).toHaveAccessibleDescription("Add to Rows");
        await expect(field("Lead hours")).toHaveAccessibleDescription("Add to Values");
        await field("Priority").click();
        await expect.poll(() => chips(page, "rows")).toEqual(["Team", "Priority"]);
        await expect.poll(() => chips(page, "cols")).toEqual([]);
        // on Rows now: a click changes nothing, and nothing is described
        await expect(field("Priority")).toHaveAccessibleName("Priority, in Rows");
        await expect(field("Priority")).toHaveAccessibleDescription("");
        await field("Priority").click();
        await expect.poll(() => chips(page, "rows")).toEqual(["Team", "Priority"]);
        // the click is not lost in silence: the status line says why nothing moved
        await expect(page.locator(".pk-toasts")).toContainText("Priority is already in Rows");
    });

    test("Enter on a number in Values adds no second value; its menu does, as Add to Values again", async ({ page }) => {
        await page.goto("?data=tickets");
        const field = page.locator('.pk-field[data-field="Lead hours"] .pk-field-name');
        await field.focus();
        await page.keyboard.press("Enter");
        await expect.poll(() => chips(page, "values")).toEqual(["Count of Ticket", "Average of Lead hours"]);
        await expect(field).toHaveAccessibleName("Lead hours, in Values");
        await expect(field).toHaveAccessibleDescription("");
        // pressed again and again: nothing piles up, the status line says where the field is
        await page.keyboard.press("Enter");
        await page.keyboard.press("Enter");
        await expect(page.locator(".pk-toasts")).toContainText("Lead hours is already in Values");
        expect(await chips(page, "values")).toEqual(["Count of Ticket", "Average of Lead hours"]);
        await expect(field).toBeFocused();
        // a second value of the same field is a choice of its own, in the field's menu
        await page.getByTestId("field-menu-Lead hours").click();
        await expect(page.getByRole("menuitem", { name: "Add to Values", exact: true })).toHaveCount(0);
        await page.getByRole("menuitem", { name: "Add to Values again" }).click();
        // the second one is told apart by its number
        await expect.poll(() => chips(page, "values")).toEqual(["Count of Ticket", "Average of Lead hours", "Average of Lead hours (2)"]);
    });

    test("every control is at least 24 by 24 px (WCAG 2.5.8), wide and narrow", async ({ page }) => {
        // measured at rest: the chips scale in when they appear
        await page.emulateMedia({ reducedMotion: "reduce" });
        for (const width of [1440, 390]) {
            await page.setViewportSize({ width, height: 900 });
            await page.goto("?data=sales");
            await expect(page.locator(".pk-root")).toHaveAttribute("data-pk-size", width < 640 ? "narrow" : "wide");
            // measured once the layout of this width has settled
            const small = () => page.locator(".pk-root :is(button, [role=button], .pk-handle, input[type=search])").evaluateAll((els) =>
                els
                    .filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden")
                    .map((e) => ({ name: e.getAttribute("aria-label") || e.textContent.trim() || e.className, box: e.getBoundingClientRect() }))
                    .filter(({ box }) => box.width > 0 && (box.width < 23.5 || box.height < 23.5))
                    .map(({ name, box }) => `${name}: ${Math.round(box.width)}x${Math.round(box.height)}`)
            );
            await expect.poll(small, { message: `at ${width} px` }).toEqual([]);
        }
    });

    test("the chart has a text alternative with its numbers", async ({ page }) => {
        await page.goto("?data=sales");
        await page.getByTestId("show-chart").click();
        const chart = page.getByRole("img", { name: "Chart" });
        await expect(chart).toBeVisible();
        const id = await chart.getAttribute("aria-describedby");
        const text = await page.locator(`[id="${id}"]`).textContent();
        expect(text).toMatch(/^Bars: Sum of Revenue by Region \/ Country\. \d+ categories, 3 series\. Highest €[\d,.]+ at .+; lowest €[\d,.]+ at .+\. Switch to Table to read every value\.$/);
    });
});

test.describe("notes", () => {
    test("no note for an add; Undone names the step; notes sit in view, under the table when its end is on screen; a note stays while hovered", async ({ page }) => {
        // the notes' time is counted on the page's clock
        await page.clock.install();
        await page.goto("?data=sales");
        await page.locator('.pk-field[data-field="Channel"] .pk-field-name').click();
        await expect.poll(() => chips(page, "rows")).toEqual(["Region", "Country", "Channel"]);
        await expect(page.locator(".pk-toast")).toHaveCount(0);
        await page.keyboard.press("ControlOrMeta+z");
        const toast = page.locator(".pk-toast");
        await expect(toast).toHaveText(/Undone: Channel added to Rows/);
        // in view, at the bottom edge of what is on screen of the report; with the report's end on
        // screen, under the table
        await expect(toast).toBeInViewport({ ratio: 1 });
        await page.locator(".pk-status").scrollIntoViewIfNeeded();
        await expect.poll(async () => {
            const table = await page.getByTestId("pivot-table").boundingBox();
            return (await toast.boundingBox()).y - (table.y + table.height);
        }).toBeGreaterThanOrEqual(0);
        await toast.hover();
        await page.clock.fastForward(SHOWN_MS + 800);
        await expect(toast).toBeVisible();
        await page.mouse.move(0, 0);
        await page.clock.fastForward(SHOWN_MS);
        await expect(toast).toHaveCount(0);
    });
});

test("a late popover frame leaves focus on the control already in use (#139)", async ({ page }) => {
    await page.addInitScript(() => {
        window.requestAnimationFrame = (callback) => window.setTimeout(() => callback(performance.now()), 2000);
        window.cancelAnimationFrame = (id) => window.clearTimeout(id);
    });
    await page.goto("?data=sales");
    await page.getByTestId("chip-menu-Region").click();
    const search = page.getByTestId("menu-search");
    await search.focus();
    await expect(search).toBeFocused();
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(undefined))));
    await expect(search).toBeFocused();
});

test("a late parent frame leaves focus inside a sibling child popover (#139)", async ({ page }) => {
    await page.addInitScript(() => {
        window.requestAnimationFrame = (callback) => window.setTimeout(() => callback(performance.now()), 2000);
        window.cancelAnimationFrame = (id) => window.clearTimeout(id);
    });
    await page.goto("?data=sales");
    await page.getByTestId("chip-menu-Region").click();
    // A child uses the same sibling-portal contract as the rule picker, not DOM containment.
    await page.locator(".pk-chip-menu").evaluate((parent) => {
        const child = document.createElement("div");
        child.className = "pk-popover";
        child.dataset.pkParent = parent.id;
        child.setAttribute("popover", "manual");
        const input = document.createElement("input");
        input.dataset.testid = "child-search";
        child.append(input);
        parent.parentElement.append(child);
        child.showPopover?.();
        input.focus();
    });
    const search = page.getByTestId("child-search");
    await expect(search).toBeFocused();
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(undefined))));
    await expect(search).toBeFocused();
});
