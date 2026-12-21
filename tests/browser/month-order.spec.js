// A text field of month names in calendar order (#1297): a CSV with a Month column of "Jan" to
// "Jun" is loaded, Month goes to Rows, and the rows read Jan to Jun. The field's menu calls that order
// Calendar order; A to Z sorts by name, Default order brings the calendar back, and Calendar order,
// reversed (#1410) shows Jun to Jan.
import { chips, drag, expect, test } from "./fixtures.js";
import { dropFiles, fieldNames } from "./import-helpers.js";

const MONTHS = { name: "months.csv", type: "text/csv", text: "Month,Amount\nMar,3\nJan,1\nJun,6\nFeb,2\nMay,5\nApr,4\n" };
const rowNames = (page) => page.locator(".pk-table tbody th.pk-rowHeader").allTextContents();
const CALENDAR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];

test("a loaded Month column of names sorts Jan to Jun; A to Z and Default order in its menu", async ({ page }) => {
    await page.goto("?data=sales&import");
    await expect(page.getByTestId("pivot-table")).toBeVisible();
    await dropFiles(page, page.getByTestId("pivot-table"), [MONTHS]);
    await page.getByRole("dialog", { name: "Load months.csv" }).getByTestId("import-apply").click();
    await expect.poll(() => fieldNames(page)).toEqual(["Month", "Amount"]);
    await drag(page, page.locator('.pk-field[data-field="Month"]'), page.locator('[data-zone="rows"]'));
    await drag(page, page.locator('.pk-field[data-field="Amount"]'), page.locator('[data-zone="values"]'));
    await expect.poll(() => chips(page, "values")).toEqual(["Sum of Amount"]);
    await expect.poll(() => rowNames(page)).toEqual([...CALENDAR, "Grand Total"]);
    // the header and the chip say the order: the calendar
    await expect(page.locator(".pk-table thead th[aria-sort]")).toHaveAttribute("aria-sort", "other");
    await expect(page.getByTestId("chip-menu-Month")).toHaveAccessibleName(/^Month, sorted calendar order/);

    const menu = page.locator(".pk-chip-menu");
    await page.getByTestId("chip-menu-Month").click();
    await expect(menu.getByTestId("sort-default")).toHaveAttribute("aria-disabled", "true");
    await menu.getByTestId("sort-label-asc").click();
    await expect.poll(() => rowNames(page)).toEqual(["Apr", "Feb", "Jan", "Jun", "Mar", "May", "Grand Total"]);
    await expect(menu.getByTestId("sort-default")).not.toHaveAttribute("aria-disabled");
    await menu.getByTestId("sort-default").click();
    await expect.poll(() => rowNames(page)).toEqual([...CALENDAR, "Grand Total"]);
    // with one value, Calendar order is inline beside Largest and Smallest first, checked
    await expect(menu.getByTestId("sort-custom")).toHaveAttribute("aria-checked", "true");
    await expect(menu.getByTestId("sort-custom")).toContainText("Calendar order");
    await menu.getByTestId("sort-custom-desc").click();
    await expect.poll(() => rowNames(page)).toEqual([...CALENDAR.toReversed(), "Grand Total"]);
    await expect(menu.getByTestId("sort-custom-desc")).toHaveAttribute("aria-checked", "true");
    await expect(page.getByTestId("chip-menu-Month")).toHaveAccessibleName(/^Month, sorted calendar order, reversed/);
});
