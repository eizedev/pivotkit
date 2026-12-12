// A date in the Filters zone is grouped from its chip's menu (#100): Group offers the units, a unit
// puts the grouping in the date's place among the Filters, and its Filter level then lists those
// units' items (years, months), English and German.
import { encodeViewLink } from "pivotkit-core/link";
import { chipMenu, expect, test } from "./fixtures.js";

/** The sales data with Month and Product in Filters, Region in Rows. */
const VIEW = { rows: ["Region"], filters: [{ field: "Product", type: "in", items: [], not: true }, { field: "Month", type: "in", items: [], not: true }], values: [{ field: "Revenue", agg: "sum" }] };
const filterChips = (page) => page.locator('[data-zone="filters"] .pk-chip').evaluateAll((els) => els.map((e) => e.getAttribute("data-chip")));

for (const [lang, t] of [
    ["en", { group: "Group", year: "Year", grouped: "Month by year" }],
    ["de", { group: "Gruppieren", year: "Jahr", grouped: "Month nach Jahr" }]
]) {
    test(`${lang}: a date in Filters is grouped from its menu and keeps its place`, async ({ page }) => {
        await page.goto(`?data=sales&lang=${lang}&empty#pivot-playground=${encodeViewLink(VIEW)}`);
        await expect(page.getByTestId("pivot-table")).toBeVisible();
        expect(await filterChips(page)).toEqual(["Product", "Month"]);
        await chipMenu(page, "Month");
        const menu = page.locator(".pk-chip-menu");
        await expect(menu.getByTestId("topic-group")).toContainText(t.group);
        await menu.getByTestId("topic-group").click();
        await menu.getByRole("menuitemradio", { name: new RegExp(`^${t.year}\\b`) }).click();
        // the menu closes: the grouping is another chip, in the date's place
        await expect(page.locator(".pk-chip-menu")).toHaveCount(0);
        expect(await filterChips(page)).toEqual(["Product", t.grouped]);
        // its Filter level lists the years
        await chipMenu(page, t.grouped, "filter");
        await expect(page.locator(".pk-chip-menu .pk-values")).toContainText("2025");
        await page.keyboard.press("Escape");
        await page.keyboard.press("Escape");
        // Undo brings the date back, in its place
        await page.getByTestId("undo").click();
        expect(await filterChips(page)).toEqual(["Product", "Month"]);
    });
}

// #1299: a chip in Filters names what it keeps when that is short, else how many of how many; a
// filter that keeps everything says so. A click still opens its menu.
test("a chip in Filters says what it keeps: its items when short, else how many, all when nothing is filtered", async ({ page }) => {
    const view = {
        rows: ["Region"],
        filters: [
            { field: "Channel", type: "in", items: ["Direct"] },
            { field: "Product", type: "in", items: ["Gateway", "Sensor kit"] },
            { field: "Country", type: "in", items: ["Norway", "Sweden", "Denmark", "Spain"] },
            { field: "Category", type: "in", items: [], not: true, blanks: "include" }
        ],
        values: [{ field: "Revenue", agg: "sum" }]
    };
    for (const [lang, all, of, filtered] of [["en", "all", "of", "filtered"], ["de", "alle", "von", "gefiltert"]]) {
        await page.goto(`?data=sales&lang=${lang}#pivot-playground=${encodeViewLink(view)}`);
        await page.locator('[data-testid="pivot-table"]').waitFor();
        const chip = (field) => page.getByTestId(`chip-menu-${field}`);
        await expect(chip("Channel")).toHaveText("Channel: Direct");
        await expect(chip("Product")).toHaveText("Product: Gateway, Sensor kit");
        await expect(chip("Country")).toHaveText(`Country: 4 ${of} 15`);
        await expect(chip("Category")).toHaveText(`Category: ${all}`);
        // the whole of it is the chip's name too, with its state: the short text does not say it filters
        await expect(chip("Channel")).toHaveAccessibleName(`Channel: Direct, ${filtered}`);
        await expect(chip("Country")).toHaveAccessibleName(`Country: 4 ${of} 15, ${filtered}`);
        await expect(chip("Category")).toHaveAccessibleName(`Category: ${all}`);
        // on a desktop's narrow Filters shelf the field's name gives way: a count and "all" stay whole
        const cut = await page.locator('[data-zone="filters"] .pk-chip-kept-whole').evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth).map((el) => el.textContent));
        expect(cut).toEqual([]);
    }
    // a click opens the field's menu, as before
    await page.getByTestId("chip-menu-Channel").click();
    await expect(page.getByTestId("topic-filter")).toBeVisible();
});
