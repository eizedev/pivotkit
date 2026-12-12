// Sorting by a click on a table header (#55): a value's name sorts the innermost row field by it
// (largest first, smallest first, off), a row field's name toggles A to Z and Z to A; aria-sort, the
// arrow, the keyboard, Undo, and the same in the web component. A field's sort by a value shows on
// its own name: an outer field's (#1087), and the innermost field's, also where no value's name shows
// it (#1219).
import { encodeViewLink } from "pivotkit-core/link";
import { test, expect, chips, drag, tableRows, tokenColor } from "./fixtures.js";

/** Region in Rows, Units in Values. */
async function regionUnits(page) {
    await page.goto("?data=sales&empty");
    for (const field of ["Region", "Units"]) {
        await page.locator(`.pk-field[data-field="${field}"] .pk-field-name`).click();
    }
    await expect.poll(() => chips(page, "values")).toEqual(["Sum of Units"]);
}

const number = (text) => Number(text.replace(/[^\d.-]/g, ""));
/** The body rows without the grand total, as [region, units]; units null for labels without a value column. */
async function regionRows(page) {
    return (await tableRows(page)).filter((r) => r[0] !== "Grand Total").map((r) => [r[0], r.length > 1 ? number(r[1]) : null]);
}
const units = async (page) => (await regionRows(page)).map((r) => r[1]);
const names = async (page) => (await regionRows(page)).map((r) => r[0]);
const ascending = (list) => [...list].sort((a, b) => a - b);
const az = (list) => [...list].sort((a, b) => a.localeCompare(b));

test.describe("sorting by a click on a header", () => {
    test("a value's name: largest first, smallest first, off; aria-sort, the arrow and what a screen reader hears", async ({ page }) => {
        await regionUnits(page);
        const header = page.getByRole("columnheader", { name: "Sum of Units" });
        const button = header.getByRole("button", { name: "Sum of Units" });
        const start = await names(page);
        expect(start).toEqual(az(start));
        await expect(header).not.toHaveAttribute("aria-sort");
        await expect(button).toHaveAttribute("title", "Sort by Sum of Units: largest first");

        await button.click();
        await expect(header).toHaveAttribute("aria-sort", "descending");
        await expect.poll(() => units(page)).toEqual(ascending(await units(page)).reverse());
        await expect(button).toHaveClass(/pk-sorted/);
        // the sorted header's arrow is in the sort colour; neither the pointer nor the focus the click left decides it
        await page.mouse.move(0, 0);
        await button.blur();
        await expect(button.locator(".pk-th-arrow")).toHaveCSS("color", await tokenColor(page, "--pk-sort-arrow"));
        await expect(page.getByTestId("sort-status")).toHaveText("Region sorted: Largest Sum of Units first");
        // the same sort entry the chip menu writes: its name says so
        await expect(page.getByTestId("chip-menu-Region")).toHaveAccessibleName("Region, sorted largest Sum of Units first");
        // a sorted header's tooltip: its order, then what the next click does
        await expect(button).toHaveAttribute("title", "Sorted: largest Sum of Units first. Click: smallest Sum of Units first");

        await button.click();
        await expect(header).toHaveAttribute("aria-sort", "ascending");
        await expect.poll(() => units(page)).toEqual(ascending(await units(page)));
        await expect(page.getByTestId("sort-status")).toHaveText("Region sorted: Smallest Sum of Units first");
        await expect(button).toHaveAttribute("title", "Sorted: smallest Sum of Units first. Click: A to Z");

        await button.click();
        await expect(header).not.toHaveAttribute("aria-sort");
        await expect.poll(() => names(page)).toEqual(start);
        await expect(page.getByTestId("sort-status")).toHaveText("Region sorted: A to Z");
        await expect(page.getByTestId("chip-menu-Region")).toHaveAccessibleName("Region");
        // the third click goes back to the field's order: the tooltip says so
        await expect(button).toHaveAttribute("title", "Sort by Sum of Units: largest first");
        await button.click();
        await button.click();
        await expect(button).toHaveAttribute("title", "Sorted: smallest Sum of Units first. Click: A to Z");
    });

    test("the table's tip says that a header sorts", async ({ page }) => {
        await regionUnits(page);
        await expect(page.getByTestId("tip-cells")).toContainText("click a header to sort");
    });

    test("a field in the host's own order: its name has aria-sort other; a click sorts it A to Z", async ({ page }) => {
        await page.goto("?data=weather&empty");
        await page.locator('.pk-field[data-field="Season"] .pk-field-name').click();
        await expect.poll(() => chips(page, "rows")).toEqual(["Season"]);
        const header = page.getByRole("columnheader", { name: "Season" });
        await expect(header).toHaveAttribute("aria-sort", "other");
        await expect(page.locator('[data-testid="pivot-table"] thead th[aria-sort]')).toHaveCount(1);
        await header.getByRole("button", { name: "Season" }).click();
        await expect(header).toHaveAttribute("aria-sort", "ascending");
        await expect.poll(() => names(page)).toEqual(az(["Spring", "Summer", "Autumn", "Winter"]));
    });

    test("a row field's name toggles Z to A and A to Z; each click is a step Undo takes back", async ({ page }) => {
        await regionUnits(page);
        const header = page.getByRole("columnheader", { name: "Region" });
        const button = header.getByRole("button", { name: "Region" });
        const start = await names(page);
        // A to Z is the default, not a chosen sort: no aria-sort (one header at a time), the up-down mark
        await expect(header).not.toHaveAttribute("aria-sort");
        await expect(button).not.toHaveClass(/pk-sorted/);
        await expect(button.locator(".pk-th-arrow")).toHaveCSS("color", await tokenColor(page, "--pk-sort-arrow-rest"));
        await button.click();
        await expect(header).toHaveAttribute("aria-sort", "descending");
        await expect.poll(() => names(page)).toEqual([...start].reverse());
        await expect(page.getByTestId("sort-status")).toHaveText("Region sorted: Z to A");
        // a sort by label reads the same way as a sort by a value
        await expect(button).toHaveAttribute("title", "Sorted: Z to A. Click: A to Z");
        await expect(button).toHaveAccessibleDescription("Sorted: Z to A. Click: A to Z");
        await button.click();
        await expect(header).not.toHaveAttribute("aria-sort");
        await expect.poll(() => names(page)).toEqual(start);
        await expect(page.getByTestId("sort-status")).toHaveText("Region sorted: A to Z");

        await page.getByTestId("undo").click();
        await expect(header).toHaveAttribute("aria-sort", "descending");
        await expect.poll(() => names(page)).toEqual([...start].reverse());
        // the note on screen; the screen reader's region holds the same words
        await expect(page.locator(".pk-toasts").getByText("Undone: sort of Region")).toBeVisible();
        await page.getByTestId("undo").click();
        await expect(header).not.toHaveAttribute("aria-sort");
        await expect.poll(() => names(page)).toEqual(start);
    });

    test("a sorted value's name: it and the sorted field's name carry aria-sort, a field in its default A to Z does not (#1219)", async ({ page }) => {
        await regionUnits(page);
        await page.locator(`.pk-field[data-field="Product"] .pk-field-name`).click();
        await page.getByRole("columnheader", { name: "Sum of Units" }).getByRole("button").click();
        const table = page.getByTestId("pivot-table");
        await expect(page.getByRole("columnheader", { name: "Sum of Units" })).toHaveAttribute("aria-sort", "descending");
        // Product, the innermost field, is sorted by the value: its name says so as well, as "other"
        await expect(table.getByRole("columnheader", { name: "Product", exact: true })).toHaveAttribute("aria-sort", "other");
        await expect(table.getByRole("columnheader", { name: "Region", exact: true })).not.toHaveAttribute("aria-sort");
        await expect(table.locator("thead th[aria-sort]")).toHaveCount(2);
    });

    test("the innermost field's sort by a value shows on its name where no value's name shows it (#1219)", async ({ page }) => {
        // two values without the Grand Total column: no value's name spans the whole row
        const values = [{ field: "Ticket", agg: "count" }, { field: "Lead hours", agg: "sum" }];
        const view = { rows: ["Team", "Category"], cols: ["Priority"], values, totals: { grandTotalColumn: false }, sort: [{ field: "Category", by: "value", order: "desc", value: values[0] }] };
        await page.goto(`?data=tickets&lang=en&empty#pivot-playground=${encodeViewLink(view)}`);
        const table = page.getByTestId("pivot-table");
        const header = table.getByRole("columnheader", { name: "Category", exact: true });
        const button = header.locator(".pk-th-sort");
        await expect(header).toHaveAttribute("aria-sort", "other");
        await expect(button).toHaveClass(/pk-sorted/);
        await expect(button).toHaveAccessibleDescription("Sorted: largest Count of Ticket first. Click: A to Z");
        await expect(button.locator(".pk-th-arrow")).toHaveCSS("color", await tokenColor(page, "--pk-sort-arrow"));
        const chip = page.locator('[data-zone="rows"] .pk-chip[data-chip="Category"] .pk-sort-glyph path');
        expect(await button.locator(".pk-th-arrow path").getAttribute("d")).toBe(await chip.getAttribute("d"));
        await expect(table.locator("thead th[aria-sort]")).toHaveCount(1);
        // a value that gives no number: no value's name sorts, the field's name still shows the sort
        const first = { field: "Team", agg: "first" };
        const text = { rows: ["Category"], values: [first], sort: [{ field: "Category", by: "value", order: "asc", value: first }] };
        await page.goto(`?data=tickets&lang=en&empty#pivot-playground=${encodeViewLink(text)}`);
        await expect(page.getByTestId("pivot-table").getByRole("columnheader", { name: "Category", exact: true })).toHaveAttribute("aria-sort", "other");
        await expect(page.getByTestId("pivot-table").locator("thead th[aria-sort]")).toHaveCount(1);
    });

    test("a sort by a value of a field outside the innermost one shows on the field's name, with the chip's glyph (#1087)", async ({ page }) => {
        // Team sorted by the count; a value's name sorts Category, the innermost field, so none shows Team's sort
        const view = { rows: ["Team", "Category"], cols: ["Priority"], values: [{ field: "Ticket", agg: "count" }], sort: [{ field: "Team", by: "value", order: "desc" }] };
        await page.goto(`?data=tickets&lang=en&empty#pivot-playground=${encodeViewLink(view)}`);
        const table = page.getByTestId("pivot-table");
        const header = table.getByRole("columnheader", { name: "Team", exact: true });
        const button = header.locator(".pk-th-sort");
        // "other": Team's labels are not in that order; the description says the order
        await expect(header).toHaveAttribute("aria-sort", "other");
        await expect(button).toHaveClass(/pk-sorted/);
        await expect(button).toHaveAccessibleDescription("Sorted: largest Count of Ticket first. Click: A to Z");
        await expect(button).toHaveAttribute("title", "Sorted: largest Count of Ticket first. Click: A to Z");
        await expect(button.locator(".pk-th-arrow")).toHaveCSS("color", await tokenColor(page, "--pk-sort-arrow"));
        // the same glyph as Team's chip
        const chip = page.locator('[data-zone="rows"] .pk-chip[data-chip="Team"] .pk-sort-glyph path');
        expect(await button.locator(".pk-th-arrow path").getAttribute("d")).toBe(await chip.getAttribute("d"));
        // Category keeps its default order: no mark of a chosen sort
        await expect(table.getByRole("columnheader", { name: "Category", exact: true })).not.toHaveAttribute("aria-sort");
        await expect(table.locator("thead th[aria-sort]")).toHaveCount(1);
        // in German
        await page.goto(`?data=tickets&lang=de&empty#pivot-playground=${encodeViewLink(view)}`);
        await expect(page.getByTestId("pivot-table").getByRole("columnheader", { name: "Team", exact: true }).locator(".pk-th-sort")).toHaveAttribute("title", "Sortiert: größte Anzahl von Ticket zuerst. Klick: A bis Z");
    });

    test("an outer and an inner field both sorted: each name carries aria-sort, the outer by a value as other (#1087)", async ({ page }) => {
        const view = { rows: ["Team", "Category"], cols: ["Priority"], values: [{ field: "Ticket", agg: "count" }], sort: [{ field: "Team", by: "value", order: "desc" }, { field: "Category", by: "label", order: "desc" }] };
        await page.goto(`?data=tickets&lang=en&empty#pivot-playground=${encodeViewLink(view)}`);
        const table = page.getByTestId("pivot-table");
        await expect(table.getByRole("columnheader", { name: "Team", exact: true })).toHaveAttribute("aria-sort", "other");
        await expect(table.getByRole("columnheader", { name: "Category", exact: true })).toHaveAttribute("aria-sort", "descending");
        await expect(table.locator("thead th[aria-sort]")).toHaveCount(2);
        await expect(table.locator("thead .pk-th-sort.pk-sorted")).toHaveCount(2);
        await expect(table.getByRole("columnheader", { name: "Category", exact: true }).locator(".pk-th-sort")).toHaveAccessibleDescription("Sorted: Z to A. Click: A to Z");
    });

    test("a header with its button still drags into a zone, and the drag does not sort", async ({ page }) => {
        await regionUnits(page);
        const header = page.locator('[data-testid="pivot-table"] thead th[data-kind="corner"]', { hasText: "Region" });
        await drag(page, header, page.locator('[data-zone="cols"]'));
        await expect.poll(() => chips(page, "cols")).toEqual(["Region"]);
        await expect.poll(() => chips(page, "rows")).toEqual([]);
        await expect(page.getByTestId("sort-status")).toHaveText("");
    });

    test("Enter and Space on the focused header sort; the focus stays on it", async ({ page }) => {
        await regionUnits(page);
        const header = page.getByRole("columnheader", { name: "Sum of Units" });
        const button = header.getByRole("button", { name: "Sum of Units" });
        await expect(button.locator(".pk-th-arrow")).toHaveCSS("color", await tokenColor(page, "--pk-sort-arrow-rest"));
        await button.focus();
        // focus strengthens the up-down mark to the text's colour; the sort colour is for a sorted header
        await expect(button.locator(".pk-th-arrow")).toHaveCSS("color", await tokenColor(page, "--pk-text"));
        await page.keyboard.press("Enter");
        await expect(header).toHaveAttribute("aria-sort", "descending");
        await expect(button).toBeFocused();
        await page.keyboard.press("Space");
        await expect(header).toHaveAttribute("aria-sort", "ascending");
        await expect(button).toBeFocused();
        // Ctrl+Z takes the sort back
        await page.keyboard.press("ControlOrMeta+z");
        await expect(header).toHaveAttribute("aria-sort", "descending");
    });

    test("with a column field every value name sorts, in its column or the grand total's over the whole row; the text is the target, not the cell", async ({ page }) => {
        // the start view: Region and Country in Rows, Category in Columns; a second value
        await page.goto("?data=sales");
        await page.locator('.pk-field[data-field="Units"] .pk-field-name').click();
        await expect.poll(() => chips(page, "values")).toEqual(["Sum of Revenue", "Sum of Units"]);
        const table = page.getByTestId("pivot-table");
        // the row fields' names, the column field's name, each category's two value names (#70) and the grand total's two
        const categories = await table.locator("thead tr:first-child th.pk-colHeader:not(.pk-grand)").count();
        await expect(table.locator("thead .pk-th-sort")).toHaveCount(2 + 1 + categories * 2 + 2);
        await expect(table.locator("thead tr:last-child th.pk-colHeader.pk-grand .pk-th-sort")).toHaveCount(2);
        // a category's value name sorts by it in that category; the grand total's over the whole row
        await expect(table.locator("thead tr:last-child th.pk-colHeader:not(.pk-grand) .pk-th-sort").first()).toHaveAttribute("title", /^Sort by Sum of Revenue in .+: largest first$/);
        await expect(table.locator("thead tr:last-child th.pk-colHeader.pk-grand .pk-th-sort").first()).toHaveAttribute("title", "Sort by Sum of Revenue: largest first");
        // the button is no wider than its text and arrow: the cell's edges stay free (a future resize handle)
        const total = table.locator("thead tr:last-child th.pk-colHeader.pk-grand").first();
        const [cell, button] = await Promise.all([total.boundingBox(), total.locator(".pk-th-sort").boundingBox()]);
        expect(button.width).toBeLessThan(cell.width);
    });
});

test("the web component sorts by a click on a header too", async ({ page }) => {
    await page.goto("pages/element-two.html");
    const sales = page.locator("#sales");
    // the start view: Region, then Country in Rows; a value's name sorts the innermost (Country)
    const header = sales.getByRole("columnheader", { name: "Sum of Revenue" });
    await header.getByRole("button", { name: "Sum of Revenue" }).click();
    await expect(header).toHaveAttribute("aria-sort", "descending");
    await expect
        .poll(() => page.evaluate(() => window.__events.filter((e) => e.type === "pivot-view-change" && e.target === "sales").at(-1)?.detail.view.sort))
        .toContainEqual({ field: "Country", by: "value", order: "desc", value: { field: "Revenue", agg: "sum" } });
    await page.keyboard.press("ControlOrMeta+z");
    await expect(header).not.toHaveAttribute("aria-sort");
});

test("a host that controls the view: the header's sort goes through onViewChange and stays over the host's renders", async ({ page }) => {
    await page.goto("pages/host.html");
    const header = page.getByRole("columnheader", { name: "Sum of Revenue" });
    await header.getByRole("button", { name: "Sum of Revenue" }).click();
    await expect(header).toHaveAttribute("aria-sort", "descending");
    // the page renders again every 200 ms with the view it got from onViewChange
    const before = Number(await page.getByTestId("host-renders").textContent());
    await expect.poll(async () => Number(await page.getByTestId("host-renders").textContent())).toBeGreaterThan(before + 4);
    await expect(header).toHaveAttribute("aria-sort", "descending");
    await header.getByRole("button", { name: "Sum of Revenue" }).click();
    await expect(header).toHaveAttribute("aria-sort", "ascending");
    await page.getByTestId("undo").click();
    await expect(header).toHaveAttribute("aria-sort", "descending");
});
