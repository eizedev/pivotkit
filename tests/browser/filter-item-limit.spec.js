// A field can have more values than the host allows in a filter (#1836).
import { chipMenu, expect, openRules, openZones, tableRows, test, TEXTS, textOf } from "./fixtures.js";
import { mountReport } from "./chart/report.js";

const rows = [{ Place: "A", Sales: 2 }, { Place: "B", Sales: 4 }, { Place: "C", Sales: 8 }];

async function report(page, items, filters = [], data = rows, fields = ["Place"]) {
    await page.goto("pages/host.html");
    await mountReport(page, { id: "limited", rows: data, view: { rows: fields, filters, values: [{ field: "Sales", agg: "sum" }] }, height: 810, props: { limits: { items } } });
    const scope = page.locator("#limited");
    await openZones(scope);
    return scope;
}

test("an incomplete list says so and keeps individual checkboxes, with no count for the whole field", async ({ page }) => {
    const scope = await report(page, 2);
    await chipMenu(page, "Place", "filter");
    const menu = page.locator(".pk-chip-menu");
    await expect(menu.locator(".pk-value-label")).toHaveText(["A", "B"]);
    await expect(menu.locator(".pk-only")).toHaveCount(0);
    await expect(menu.getByTestId("select-none")).toBeDisabled();
    const picks = menu.getByTestId("section-picks");
    await expect(picks).toHaveText(TEXTS.pickItems);
    await expect(menu.getByTestId("filter-summary-head")).toHaveText(TEXTS.partialList);
    await menu.getByRole("checkbox", { name: /^B/ }).uncheck();
    await expect.poll(() => tableRows(scope)).toEqual([["A", "2"], ["C", "8"], [TEXTS.core.grandTotal, "10"]]);
    await expect(picks).toHaveText(TEXTS.pickItems);
    await menu.getByTestId("level-back").click();
    await expect(menu.getByTestId("topic-state-filter")).toHaveText(`● ${TEXTS.stateFiltered}`);
    const badge = scope.locator('[data-chip="Place"] .pk-badge-text');
    await expect(badge).toHaveText(TEXTS.filtered);
    await expect(badge.locator("svg")).toBeVisible();
    await expect(scope.getByTestId("chip-menu-Place")).toHaveAccessibleName(new RegExp(TEXTS.stateFiltered));
});

test("Add to Filters also identifies an incomplete list before Apply", async ({ page }) => {
    const scope = await report(page, 2);
    await scope.getByTestId("field-menu-Place").click();
    await page.getByTestId("field-filter-Place").click();
    const menu = page.locator(".pk-filter-popover");
    await expect(menu.getByTestId("filter-selected")).toHaveText(TEXTS.partialList);
    await expect(menu.getByTestId("filter-search")).toHaveAccessibleName(TEXTS.searchListed);
    await expect(menu.locator(".pk-only")).toHaveCount(0);
    await expect(menu.getByTestId("select-none")).toBeDisabled();
    await menu.getByRole("checkbox", { name: /^B/ }).uncheck();
    await menu.getByTestId("filter-apply").click();
    await expect.poll(() => tableRows(scope)).toEqual([[TEXTS.core.grandTotal, "10"]]);
    await expect(scope.locator('[data-zone="filters"] [data-chip="Place"] .pk-badge-text')).toHaveText(TEXTS.filtered);
});

test("a rule can keep just the unlisted value without saying that it keeps none", async ({ page }) => {
    const scope = await report(page, 2);
    await chipMenu(page, "Place", "filter");
    const menu = page.locator(".pk-chip-menu");
    await openRules(menu);
    await menu.getByTestId("rule-add-name").click();
    await expect(menu.getByTestId("rule-result")).toHaveText(TEXTS.ruleIncomplete);
    await menu.getByTestId("filter-condition-text").fill("C");
    await expect.poll(() => tableRows(scope)).toEqual([["C", "8"], [TEXTS.core.grandTotal, "8"]]);
    await expect(menu.getByTestId("rule")).toBeVisible();
    await expect(menu.getByTestId("rule-result")).toHaveCount(0);
});

test("a pick beyond the end of the list can still be cleared", async ({ page }) => {
    const scope = await report(page, 2, [{ field: "Place", type: "in", items: ["C"], not: true }]);
    await chipMenu(page, "Place", "filter");
    const menu = page.locator(".pk-chip-menu");
    await expect.poll(() => tableRows(scope)).toEqual([["A", "2"], ["B", "4"], [TEXTS.core.grandTotal, "6"]]);
    await expect(menu.getByTestId("filter-reset")).toBeEnabled();
    await menu.getByTestId("filter-clear-picks").click();
    await expect.poll(() => tableRows(scope)).toEqual([["A", "2"], ["B", "4"], ["C", "8"], [TEXTS.core.grandTotal, "14"]]);
    await expect(menu.getByTestId("filter-clear-picks")).toBeDisabled();
});

/** Reports with C, beyond the end of the list, left out. */
const WITHOUT_C = [{ field: "Place", type: "in", items: ["C"], not: true, blanks: "include" }];

test("unticking a value keeps an exclusion beyond the end of the list, and the menu names it (#1840)", async ({ page }) => {
    const scope = await report(page, 2, WITHOUT_C);
    await chipMenu(page, "Place", "filter");
    const menu = page.locator(".pk-chip-menu");
    await expect(menu.getByTestId("picks-note")).toHaveText(TEXTS.unlistedOut);
    await menu.getByRole("checkbox", { name: /^A/ }).uncheck();
    await expect.poll(() => tableRows(scope)).toEqual([["B", "4"], [TEXTS.core.grandTotal, "4"]]);
    // the filter holds two values now: a third is refused, and the box stays ticked
    await menu.getByRole("checkbox", { name: /^B/ }).click();
    await expect(menu.getByTestId("picks-note")).toHaveText(textOf("picksFull", { max: 2 }));
    await expect(menu.getByRole("checkbox", { name: /^B/ })).toBeChecked();
    await expect.poll(() => tableRows(scope)).toEqual([["B", "4"], [TEXTS.core.grandTotal, "4"]]);
    await menu.getByRole("checkbox", { name: /^A/ }).check();
    await expect(menu.getByTestId("picks-note")).toHaveText(TEXTS.unlistedOut);
    await menu.getByTestId("select-all").click();
    await expect.poll(() => tableRows(scope)).toEqual([["A", "2"], ["B", "4"], ["C", "8"], [TEXTS.core.grandTotal, "14"]]);
    await expect(menu.getByTestId("picks-note")).toHaveText("");
});

test("Add to Filters keeps an exclusion beyond the end of the list too (#1840)", async ({ page }) => {
    const scope = await report(page, 2, WITHOUT_C);
    await scope.getByTestId("field-menu-Place").click();
    await page.getByTestId("field-filter-Place").click();
    const menu = page.locator(".pk-filter-popover");
    await expect(menu.getByTestId("picks-note")).toHaveText(TEXTS.unlistedOut);
    await menu.getByRole("checkbox", { name: /^A/ }).uncheck();
    await menu.getByRole("checkbox", { name: /^B/ }).click();
    await expect(menu.getByTestId("picks-note")).toHaveText(textOf("picksFull", { max: 2 }));
    await menu.getByTestId("filter-apply").click();
    await expect.poll(() => tableRows(scope)).toEqual([[TEXTS.core.grandTotal, "4"]]);
});

test("ticks keep a saved list of values a list of values to keep (#1840)", async ({ page }) => {
    const data = [...rows, { Place: "D", Sales: 16 }];
    const scope = await report(page, 2, [{ field: "Place", type: "in", items: ["C"], not: false, blanks: "exclude" }], data);
    await chipMenu(page, "Place", "filter");
    const menu = page.locator(".pk-chip-menu");
    await menu.getByRole("checkbox", { name: /^A/ }).check();
    await expect.poll(() => tableRows(scope)).toEqual([["A", "2"], ["C", "8"], [TEXTS.core.grandTotal, "10"]]);
    await menu.getByRole("checkbox", { name: /^A/ }).uncheck();
    await expect.poll(() => tableRows(scope)).toEqual([["C", "8"], [TEXTS.core.grandTotal, "8"]]);
});

test("Only still keeps one value when the field fits the limit exactly", async ({ page }) => {
    const scope = await report(page, 3);
    await chipMenu(page, "Place", "filter");
    const menu = page.locator(".pk-chip-menu");
    await expect(menu.getByTestId("select-none")).toBeEnabled();
    await expect(menu.getByTestId("section-picks")).toContainText(textOf("picksAll", { total: 3 }));
    const first = menu.locator(".pk-value").first();
    await first.hover();
    await first.locator(".pk-only").click();
    await expect.poll(() => tableRows(scope)).toEqual([["A", "2"], [TEXTS.core.grandTotal, "2"]]);
});

test("search only covers listed values, including those past the first 300 shown", async ({ page }) => {
    const data = Array.from({ length: 700 }, (_, i) => ({ Place: "P" + String(i).padStart(3, "0"), Sales: 1 }));
    await report(page, 400, [], data);
    await chipMenu(page, "Place", "filter");
    const menu = page.locator(".pk-chip-menu");
    const search = menu.getByTestId("filter-search");
    await expect(search).toHaveAccessibleName(TEXTS.searchListed);
    await expect(menu.locator(".pk-value-label")).toHaveCount(300);
    await expect(menu.locator(".pk-values-more")).toHaveCount(0);
    await search.fill("P399");
    await expect(menu.locator(".pk-value-label")).toHaveText(["P399"]);
    await search.fill("P699");
    await expect(menu.locator(".pk-value-label")).toHaveCount(0);
});

test("the rules count only the listed values they leave out", async ({ page }) => {
    await report(page, 2, [{ field: "Place", type: "text", op: "contains", value: "C" }]);
    await chipMenu(page, "Place", "filter");
    const menu = page.locator(".pk-chip-menu");
    await menu.getByTestId("section-picks").click();
    await expect(menu.getByTestId("tail-toggle")).toContainText(textOf("listedCount", { count: 2 }));
});

test("the scope of a total omits the count on another axis whose list is incomplete", async ({ page }) => {
    const data = rows.map((row) => ({ ...row, Group: "North" }));
    await report(page, 2, [], data, ["Group", "Place"]);
    await chipMenu(page, "Group", "filter");
    const menu = page.locator(".pk-chip-menu");
    await openRules(menu);
    await menu.getByTestId("rule-add-total").click();
    await menu.getByTestId("rule-info").click();
    await expect(menu.getByTestId("rule-info-text")).toContainText(textOf("scopeAll", { field: "Place" }));
});

test("the menu names blank items left out beyond the end of the list (#1840)", async ({ page }) => {
    const data = [...rows, { Place: null, Sales: 16 }];
    await report(page, 2, [{ field: "Place", type: "in", items: [], not: true, blanks: "exclude" }], data);
    await chipMenu(page, "Place", "filter");
    await expect(page.locator(".pk-chip-menu").getByTestId("picks-note")).toHaveText(TEXTS.unlistedOut);
});
