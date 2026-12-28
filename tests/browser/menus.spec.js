// What the menus say and do: a filter in words with Pick all again, the clear × of text fields,
// the field list's Add to Filters, which opens the field's filter, the sentence on filtering in the Values menu, Expand and
// Collapse all only when they change something, the grip of a field, sort, top N and value conditions by a
// chosen value. Every test fails without its feature.
import { decodeViewLink, encodeViewLink } from "pivotkit-core/link";
import { fill } from "../../packages/pivotkit-react/src/labels.js";
import { animationsSettled, chipMenu, chips, expect, openLevel, openRules, openSaveAs, openZones, tableRows, test, TEXTS, textOf, toolbar } from "./fixtures.js";

const sumOf = (field) => fill(TEXTS.core.valueName, { agg: TEXTS.core.aggregators.sum, field });
const sumRevenue = sumOf("Revenue");
const oneOf = textOf("filterSummary", { shown: 1 });

/** The counts a test leaves open depend on the data. Match digits for those, the rest literally. */
function counts(text, { exact = true } = {}) {
    const pattern = text.split(/\{(?:shown|total|count|items|kept)\}/).map(RegExp.escape).join("\\d+");
    return new RegExp(exact ? `^${pattern}$` : pattern);
}

/**
 * Picks only the given item in an open filter (the popover or a menu's Filter level): "Only" shows on
 * hover. With unfold, the items are folded first, as they are while the field has a rule.
 */
async function pickOnly(scope, item, { unfold = false } = {}) {
    if (unfold) await scope.getByTestId("section-picks").click();
    const row = scope.locator(".pk-value", { hasText: item }).first();
    await row.hover();
    await row.locator(".pk-only").click();
}

/** Filters a field of the Filters zone or an axis to one value through its popover. */
async function onlyValue(page, value) {
    await pickOnly(page.locator(".pk-filter-popover"), value);
    await page.getByTestId("filter-apply").click();
}

test.describe("filters say what they keep", () => {
    /** Region's menu on the sales data, open on its first level. */
    async function regionMenu(page) {
        await page.goto("?data=sales");
        await chipMenu(page, "Region");
        return page.locator(".pk-chip-menu");
    }

    const regionBadge = (page) => page.locator('[data-zone="rows"] .pk-chip[data-chip="Region"] .pk-badge-text');

    test("with no filter the Filter row says All, and its level has nothing to clear or remove", async ({ page }) => {
        const menu = await regionMenu(page);
        // nothing set: "All", no dot
        await expect(menu.getByTestId("topic-state-filter")).toHaveText(TEXTS.filterAll);
        await expect(menu.getByTestId("topic-filter")).toHaveAccessibleName(`${TEXTS.filterTopic}, ${TEXTS.filterAll}`);
        await openLevel(menu, "filter");
        // nothing to clear or remove yet; the rules are folded while the field has none
        await expect(menu.getByTestId("filter-clear-picks")).toBeDisabled();
        await expect(menu.getByTestId("filter-remove-rules")).toBeDisabled();
        await expect(menu.getByTestId("section-rules")).toHaveAttribute("aria-expanded", "false");
    });

    test("Only applies at once and the level stays open; back on the first level, the Filter row says it with its dot and in words", async ({ page }) => {
        const menu = await regionMenu(page);
        await openLevel(menu, "filter");
        await pickOnly(menu, "West");
        await expect(regionBadge(page)).toHaveText(counts(oneOf));
        await expect(menu.getByTestId("filter-summary-head")).toHaveText(counts(textOf("summarySome", { shown: 1, noun: TEXTS.nouns.item.other })));
        await expect(menu.getByTestId("filter-summary-why")).toHaveText(counts(TEXTS.summaryPicks));
        await expect(menu.getByTestId("section-picks")).toContainText(counts(textOf("picksState", { picked: 1 }), { exact: false }));
        await menu.getByTestId("level-back").click();
        await expect(menu.getByTestId("topic-filter")).toBeFocused();
        await expect(menu.getByTestId("topic-state-filter")).toHaveText(counts(`● ${oneOf}`));
        await expect(menu.getByTestId("topic-filter")).toHaveAccessibleName(counts(`${TEXTS.filterTopic}, ${oneOf}${TEXTS.sectionChanged}`));
        // the title reads as a control, the state muted
        const [title, state] = await menu.getByTestId("topic-filter").evaluate((el) => [getComputedStyle(el).color, getComputedStyle(el.querySelector(".pk-topic-state")).color]);
        expect(title).not.toBe(state);
    });

    test("Pick all again in the Filter level shows every item again", async ({ page }) => {
        const menu = await regionMenu(page);
        await openLevel(menu, "filter");
        await pickOnly(menu, "West");
        await expect(regionBadge(page)).toHaveText(counts(oneOf));
        await menu.getByTestId("filter-clear-picks").click();
        await expect(regionBadge(page)).toHaveCount(0);
        await expect(menu.getByTestId("filter-summary-head")).toHaveText(counts(textOf("summaryAll", { noun: TEXTS.nouns.item.other })));
        await expect(menu.getByTestId("filter-summary-why")).toHaveText(TEXTS.summaryOk);
    });

    test("a field in Filters opens the same menu: its Filter level clears the picks", async ({ page }) => {
        await page.goto("?data=sales");
        await page.getByTestId("field-menu-Product").click();
        await page.getByTestId("field-filter-Product").click();
        await onlyValue(page, await page.locator(".pk-filter-popover .pk-value-label").first().textContent());
        await chipMenu(page, "Product", "filter");
        await page.locator(".pk-chip-menu").getByTestId("filter-clear-picks").click();
        await expect(page.locator('[data-zone="filters"] .pk-badge-text')).toHaveCount(0);
    });

    test("a rule on the names applies a moment after the typing; its × removes it at once, and Undo brings it back", async ({ page }) => {
        await page.goto("?data=sales");
        await chipMenu(page, "Country", "filter");
        const menu = page.locator(".pk-chip-menu");
        const before = (await tableRows(page)).length;
        await openRules(menu);
        // no rule yet: a button adds one, the focus goes to its comparison
        await expect(menu.getByTestId("rule")).toHaveCount(0);
        await menu.getByTestId("rule-add-name").click();
        await expect(menu.getByTestId("filter-condition-op")).toBeFocused();
        await expect(menu.getByTestId("filter-condition-op")).toHaveValue("contains");
        await menu.getByTestId("filter-condition-text").fill("an");
        await expect.poll(async () => (await tableRows(page)).length).toBeLessThan(before);
        await menu.getByTestId("level-back").click();
        const rule = `${TEXTS.labelOps.contains} ${textOf("quote", { text: "an" })}`;
        await expect(menu.getByTestId("topic-state-filter")).toHaveText(`● ${rule}`);
        // the chip says the same words, in its badge, its tooltip and its name
        const ruleBadge = page.locator('[data-zone="rows"] .pk-chip[data-chip="Country"] [data-testid="rule-badge"]');
        await expect(ruleBadge).toHaveText(rule);
        await expect(page.getByTestId("chip-menu-Country")).toHaveAttribute("title", `Country, ${rule}`);
        await expect(page.getByTestId("chip-menu-Country")).toHaveAccessibleName(`Country, ${rule}`);
        await openLevel(menu, "filter");
        // the summary says how many items the rule keeps; the rules are open with it, the others in the list's folded tail
        await expect(menu.getByTestId("filter-summary-head")).toHaveText(counts(textOf("summarySome", { noun: TEXTS.nouns.item.other })));
        await expect(menu.getByTestId("filter-summary-why")).toHaveText(counts(TEXTS.summaryRules.one));
        await expect(menu.getByTestId("section-rules")).toHaveAttribute("aria-expanded", "true");
        await expect(menu.getByTestId("rule-result")).toHaveText(counts(textOf("ruleKeeps", { noun: TEXTS.nouns.item.other })));
        await expect(menu.getByTestId("filter-condition-text")).toHaveValue("an");
        const filtered = (await tableRows(page)).length;
        await menu.getByTestId("rule-remove").click();
        // applied at once, the level stays open; the last rule gone, the rules fold and their header takes the focus
        await expect.poll(async () => (await tableRows(page)).length).toBeGreaterThan(filtered);
        await expect(menu.getByTestId("rule")).toHaveCount(0);
        await expect(menu.getByTestId("section-rules")).toHaveAttribute("aria-expanded", "false");
        await expect(menu.getByTestId("section-rules")).toBeFocused();
        // Escape: one level back, then the menu closes
        await page.keyboard.press("Escape");
        await expect(menu.getByTestId("topic-filter")).toBeFocused();
        await page.keyboard.press("Escape");
        await page.getByTestId("undo").click();
        await chipMenu(page, "Country");
        await expect(page.locator(".pk-chip-menu").getByTestId("topic-state-filter")).toHaveText(`● ${rule}`);
    });
});

test.describe("clearing text fields", () => {
    test("a value's name: Enter applies it, Escape gives it back, × gives the default name back at once, as one undo step", async ({ page }) => {
        await page.goto("?data=sales");
        await chipMenu(page, "Sum of Revenue", "name");
        const menu = page.locator(".pk-chip-menu");
        const name = menu.getByTestId("value-name");
        await expect(name).toBeFocused();
        await name.fill("Money");
        await name.press("Enter");
        await expect.poll(() => chips(page, "values")).toEqual(["Money"]);
        // Enter goes back to the first level, the row says the new name
        await expect(menu.getByTestId("topic-name")).toBeFocused();
        await expect(menu.getByTestId("topic-state-name")).toHaveText("● Money");
        await openLevel(menu, "name");
        await expect(name).toHaveValue("Money");
        // Escape gives back what applies, without a change
        await name.fill("Other");
        await name.press("Escape");
        await expect(name).toHaveValue("Money");
        await expect.poll(() => chips(page, "values")).toEqual(["Money"]);
        await menu.locator(".pk-clear-x").click();
        await expect.poll(() => chips(page, "values")).toEqual([sumRevenue]);
        await expect(name).toHaveValue("");
        await expect(name).toHaveAttribute("placeholder", sumRevenue);
        await expect(name).toBeFocused();
        await page.keyboard.press("Escape");
        await page.keyboard.press("Escape");
        await page.getByTestId("undo").click();
        await expect.poll(() => chips(page, "values")).toEqual(["Money"]);
    });

    test("the field search: ×, and Escape, empty it and keep the focus there", async ({ page }) => {
        await page.goto("?data=sales");
        const search = page.getByTestId("field-search");
        await search.fill("rev");
        await expect(page.locator(".pk-field")).toHaveCount(1);
        await page.locator(".pk-panel .pk-clear-x").click();
        await expect(search).toHaveValue("");
        await expect(search).toBeFocused();
        await expect(page.locator(".pk-field")).not.toHaveCount(1);
        await search.fill("rev");
        await search.press("Escape");
        await expect(search).toHaveValue("");
        await expect(search).toBeFocused();
        // no text: no ×
        await expect(page.locator(".pk-panel .pk-clear-x")).toHaveCount(0);
    });

    test("Escape in a menu's field empties it first; the next Escape goes back a level, then closes the menu", async ({ page }) => {
        await page.goto("?data=sales");
        await toolbar(page, "views");
        await openSaveAs(page);
        const name = page.getByTestId("saved-view-name");
        await expect(name).toBeFocused();
        await name.fill("Mine");
        await name.press("Escape");
        await expect(name).toHaveValue("");
        await expect(name).toBeVisible();
        await name.press("Escape");
        await expect(name).toHaveCount(0);
        await expect(page.getByTestId("save-as")).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(page.locator(".pk-popover")).toHaveCount(0);
    });
});

test("a long text pasted into the field search: the search field and its no-match note stay inside the panel, the note at most three lines", async ({ page }) => {
    await page.goto("?data=sales");
    const search = page.getByTestId("field-search");
    const hint = page.locator(".pk-field-list ~ .pk-hint");
    /** Whether an element's box lies inside the panel's, and the panel does not overflow. */
    const inPanel = (el) => {
        const panel = /** @type {HTMLElement} */ (el.closest(".pk-panel"));
        const box = el.getBoundingClientRect();
        const outer = panel.getBoundingClientRect();
        return box.left >= outer.left && box.right <= outer.right && box.bottom <= outer.bottom && panel.scrollHeight <= panel.clientHeight;
    };
    /** The note's height in lines, and whether it and the search field stay inside the panel. */
    const measure = async () => {
        await animationsSettled(page);
        return {
            lines: await hint.evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight))),
            inside: (await hint.evaluate(inPanel)) && (await search.evaluate(inPanel)),
        };
    };
    // a short search: the whole note, on one line
    await search.fill("zzz");
    await expect(hint).toHaveText(textOf("noFieldMatch", { query: "zzz" }));
    expect(await measure()).toEqual({ lines: 1, inside: true });
    // a pasted JSON array of thousands of characters, with spaces, and one long word without any
    const json = JSON.stringify(Array.from({ length: 80 }, (_, i) => ({ id: i, name: `Region ${i}`, revenue: i * 1000 })));
    for (const pasted of [json, "x".repeat(3000)]) {
        await search.fill(pasted);
        await expect(hint).toContainText(pasted);
        expect(await measure()).toEqual({ lines: 3, inside: true });
    }
});

test.describe("the field list's menu", () => {
    test("Add to Filters opens the field's filter: Cancel places nothing, Apply places it with the choice, and it keeps the filter on Rows", async ({ page }) => {
        await page.goto("?data=sales");
        const addToFilters = page.getByRole("menuitem", { name: textOf("addTo", { zone: TEXTS.zones.filters }) });
        await page.getByTestId("field-menu-Product").click();
        // one entry: no second one that also filters (#157)
        await expect(page.getByRole("menuitem", { name: new RegExp(`^${RegExp.escape(TEXTS.filterTopic)}`) })).toHaveCount(0);
        await addToFilters.click();
        await expect(page.locator(".pk-filter-popover h3")).toHaveText(textOf("filterTitle", { field: "Product" }));
        // Cancel changes nothing
        await page.locator(".pk-filter-popover").getByRole("button", { name: TEXTS.cancel }).click();
        await expect(page.locator(".pk-filter-popover")).toHaveCount(0);
        expect(await chips(page, "filters")).toEqual([]);
        await page.getByTestId("field-menu-Product").click();
        await addToFilters.click();
        const first = await page.locator(".pk-filter-popover .pk-value-label").first().textContent();
        await onlyValue(page, first);
        await expect.poll(() => chips(page, "filters")).toEqual(["Product"]);
        // the chip in Filters names the one product it keeps (#1299)
        await expect(page.getByTestId("chip-menu-Product")).toHaveText(textOf("filterKept", { field: "Product", items: first.trim() }));
        // moved to Rows, it keeps the filter: one product row per region
        await page.locator('.pk-field[data-field="Product"] .pk-field-name').click();
        await expect.poll(() => chips(page, "rows")).toEqual(["Region", "Country", "Product"]);
        await chipMenu(page, "Product");
        await expect(page.locator(".pk-chip-menu").getByTestId("topic-state-filter")).toHaveText(counts(`● ${oneOf}`));
    });

    test("Add to Filters of a field on Rows opens its filter there: Cancel keeps it on Rows, Apply moves it with the choice", async ({ page }) => {
        await page.goto("?data=sales");
        const addToFilters = page.getByRole("menuitem", { name: textOf("addTo", { zone: TEXTS.zones.filters }) });
        await page.getByTestId("field-menu-Region").click();
        await addToFilters.click();
        await expect(page.locator(".pk-filter-popover h3")).toHaveText(textOf("filterTitle", { field: "Region" }));
        await page.locator(".pk-filter-popover").getByRole("button", { name: TEXTS.cancel }).click();
        expect(await chips(page, "rows")).toEqual(["Region", "Country"]);
        expect(await chips(page, "filters")).toEqual([]);
        await page.getByTestId("field-menu-Region").click();
        await addToFilters.click();
        const region = (await page.locator(".pk-filter-popover .pk-value-label").first().textContent()).trim();
        await onlyValue(page, region);
        await expect.poll(() => chips(page, "filters")).toEqual(["Region"]);
        expect(await chips(page, "rows")).toEqual(["Country"]);
        // the chip in Filters names the one region it keeps (#1299)
        await expect(page.getByTestId("chip-menu-Region")).toHaveText(textOf("filterKept", { field: "Region", items: region }));
        // in Filters already: the entry opens its filter with the choice made, and Cancel keeps it
        await page.getByTestId("field-menu-Region").click();
        await addToFilters.click();
        await expect(page.locator(".pk-filter-popover").getByText(new RegExp(`^${RegExp.escape(textOf("selected", { count: 1 }))}$`))).toBeVisible();
        await page.locator(".pk-filter-popover").getByRole("button", { name: TEXTS.cancel }).click();
        expect(await chips(page, "filters")).toEqual(["Region"]);
        await expect(page.getByTestId("chip-menu-Region")).toHaveText(textOf("filterKept", { field: "Region", items: region }));
    });

    test("the grip says it is dragged, and a click on it opens the field's menu", async ({ page }) => {
        await page.goto("?data=sales");
        const grip = page.locator('.pk-field[data-field="Product"] .pk-handle');
        await expect(grip).toHaveAttribute("title", TEXTS.dragIntoZone);
        await grip.click();
        await expect(page.getByRole("menuitem", { name: textOf("addTo", { zone: TEXTS.zones.cols }) })).toBeVisible();
        await expect(page.getByRole("menuitem", { name: textOf("addTo", { zone: TEXTS.zones.filters }) })).toBeVisible();
    });
});

test.describe("menus explain themselves", () => {
    test("the Values menu says where filtering happens, behind its i", async ({ page }) => {
        await page.goto("?data=sales");
        await page.getByTestId("chip-menu-Sum of Revenue").click();
        // a head row of its own: the value's name and its i
        await expect(page.locator(".pk-chip-menu").getByTestId("menu-head")).toHaveText(sumRevenue);
        const info = page.locator(".pk-chip-menu").getByTestId("menu-info");
        await expect(info).toHaveAccessibleName(textOf("aboutField", { field: sumRevenue }));
        await expect(info).toHaveAccessibleDescription(/move a field to Filters/);
        await info.click();
        await expect(page.locator(".pk-info-pop")).toContainText("move a field to Filters");
        // without a description and with the explanations off, no i
        await page.keyboard.press("Escape");
        await page.keyboard.press("Escape");
        await toolbar(page, "help");
        await page.getByTestId("show-explanations").focus();
        await page.getByTestId("show-explanations").press("Space");
        await expect(page.getByTestId("show-explanations")).not.toBeChecked();
        await page.keyboard.press("Escape");
        await page.getByTestId("chip-menu-Sum of Revenue").click();
        await expect(page.getByTestId("topic-summarize")).toBeVisible();
        // the name stays as the menu's head; with nothing to explain it has no i
        await expect(page.locator(".pk-chip-menu").getByTestId("menu-head")).toHaveText(sumRevenue);
        await expect(page.locator(".pk-chip-menu").getByTestId("menu-info")).toHaveCount(0);
    });

    test("Expand all and Collapse all: enabled only when they change something, with why not, and a status", async ({ page }) => {
        await page.goto("?data=sales");
        await toolbar(page, "table-settings");
        await expect(page.getByTestId("expand-all")).toBeDisabled();
        await expect(page.getByTestId("expand-all")).toContainText(TEXTS.expandNothing);
        await page.getByTestId("collapse-all").click();
        await expect(page.locator(".pk-toasts")).toContainText(counts(TEXTS.groupsCollapsed.other, { exact: false }));
        await toolbar(page, "table-settings");
        await expect(page.getByTestId("collapse-all")).toBeDisabled();
        await expect(page.getByTestId("collapse-all")).toContainText(TEXTS.collapseAllDone);
        await page.getByTestId("expand-all").click();
        await expect(page.locator(".pk-toasts")).toContainText(counts(TEXTS.groupsExpanded.other, { exact: false }));
        // one field in Rows: nothing to collapse
        await page.getByRole("button", { name: textOf("removeField", { field: "Country" }) }).click();
        await toolbar(page, "table-settings");
        await expect(page.getByTestId("collapse-all")).toContainText(TEXTS.collapseNeedsRows);
    });
});

// Options' totals that would change nothing, with their reasons: texts that load with the menus, in the report's language
test("a total that would change nothing is off and says why, in English and in German", async ({ page }) => {
    await page.goto("?data=sales");
    await toolbar(page, "table-settings");
    await expect(page.getByTestId("total-colSubtotals")).toBeDisabled();
    await expect(page.getByTestId("total-colSubtotals-reason")).toHaveText(TEXTS.needsColFields);
    await page.goto("?data=sales&lang=de");
    await toolbar(page, "table-settings");
    await expect(page.getByTestId("total-colSubtotals-reason")).toHaveText("Braucht zwei oder mehr Felder im Bereich Spalten.");
    await expect(page.getByText("Teilergebnisse der Spalten")).toBeVisible();
});

test.describe("sort, top N and value conditions by a chosen value", () => {
    /** Region in Rows, Units and Revenue in Values; the body rows without the grand total, as [region, units, revenue]. */
    async function twoValues(page) {
        await page.goto("?data=sales&empty");
        for (const field of ["Region", "Units", "Revenue"]) {
            await page.locator(`.pk-field[data-field="${field}"] .pk-field-name`).click();
        }
        await expect.poll(() => chips(page, "values")).toEqual([sumOf("Units"), sumRevenue]);
    }
    const number = (text) => Number(text.replace(/[^\d.-]/g, ""));
    async function regionRows(page) {
        return (await tableRows(page)).filter((r) => r[0] !== TEXTS.core.grandTotal).map((r) => [r[0], number(r[1]), number(r[2])]);
    }
    /** twoValues, then the region rows, the row with the least revenue, and a limit just above it. */
    async function leastRevenue(page) {
        await twoValues(page);
        const rows = await regionRows(page);
        const least = [...rows].sort((a, b) => a[2] - b[2])[0];
        return { rows, least, limit: Math.floor(least[2]) + 1 };
    }

    test("the sort level offers every value and marks the one it sorts by", async ({ page }) => {
        await twoValues(page);
        await chipMenu(page, "Region");
        const menu = page.locator(".pk-chip-menu");
        // two values: their sorts are a level of their own
        await openLevel(menu, "sortValue");
        await expect(menu.getByTestId("level-title")).toHaveText(textOf("levelTitle", { name: "Region", topic: TEXTS.sortByValue }));
        await expect(menu.getByTestId("sort-value-desc-0")).toHaveText(textOf("sortValueDesc", { value: sumOf("Units") }));
        await expect(menu.getByTestId("sort-value-desc-1")).toHaveText(textOf("sortValueDesc", { value: sumRevenue }));
        const smallest = textOf("sortValueAsc", { value: sumRevenue });
        await expect(menu.getByTestId("sort-value-asc-1")).toHaveText(smallest);
        await menu.getByTestId("sort-value-asc-1").click();
        const order = textOf("stateValueAsc", { value: sumRevenue });
        await expect(page.getByTestId("chip-menu-Region")).toHaveAccessibleName(`Region, ${textOf("stateSorted", { order })}`);
        const rows = await regionRows(page);
        const revenues = rows.map((r) => r[2]);
        expect(revenues).toEqual([...revenues].sort((a, b) => a - b));
        // back on the first level, the row names the sort; the level marks the value it sorts by
        await expect(menu.getByTestId("topic-sortValue")).toBeFocused();
        await expect(menu.getByTestId("topic-state-sortValue")).toHaveText(`● ${smallest}`);
        await expect(menu.getByTestId("sort-label-asc")).toHaveAttribute("aria-checked", "false");
        await openLevel(menu, "sortValue");
        await expect(menu.getByTestId("sort-value-asc-1")).toHaveAttribute("aria-checked", "true");
        await expect(menu.getByTestId("sort-value-asc-0")).toHaveAttribute("aria-checked", "false");
        // the checked choice takes the focus in a level
        await expect(menu.getByTestId("sort-value-asc-1")).toBeFocused();
    });

    test("Top N ranks by the value chosen", async ({ page }) => {
        const { rows, least: [least] } = await leastRevenue(page);
        await chipMenu(page, "Region");
        const menu = page.locator(".pk-chip-menu");
        // bottom 1 by revenue keeps the region with the least revenue
        await openLevel(menu, "top");
        await expect(menu.getByTestId("top-off")).toBeChecked();
        await expect(menu.getByTestId("top-by")).toHaveValue("0");
        await menu.getByTestId("top-by").selectOption({ label: sumRevenue });
        await menu.getByTestId("top-own").check();
        await menu.getByTestId("top-bottom").click();
        await menu.getByTestId("top-count").fill("1");
        await menu.getByTestId("top-count").press("Enter");
        await expect.poll(async () => (await regionRows(page)).map((r) => r[0])).toEqual([least]);
        await menu.getByTestId("level-back").click();
        await expect(menu.getByTestId("topic-state-top")).toHaveText(`● ${textOf("bottomBadge", { count: 1 })} ${textOf("by", { value: sumRevenue })}`);
        await openLevel(menu, "top");
        await expect(menu.getByTestId("top-by")).toHaveValue("1");
        await expect(menu.getByTestId("top-own")).toBeChecked();
        // a quick choice: Top 3, at once
        await menu.getByTestId("top-3").check();
        await expect.poll(async () => (await regionRows(page)).length).toBe(3);
        await menu.getByTestId("top-off").check();
        await expect.poll(async () => (await regionRows(page)).length).toBe(rows.length);
    });

    const compareRevenue = (op, number) => fill(TEXTS.valueConditions.compare, { value: sumRevenue, op, number });
    const betweenRevenue = (to) => fill(TEXTS.valueConditions.between, { value: sumRevenue, from: 0, to });

    /**
     * Region's Filter level with a rule on the total: Sum of Revenue > a limit just above the least
     * revenue, or between 0 and it. The menu stays on the Filter level.
     */
    async function revenueRule(page, { between = false } = {}) {
        const { rows, least, limit } = await leastRevenue(page);
        const shown = limit.toLocaleString("en-US");
        await chipMenu(page, "Region", "filter");
        const menu = page.locator(".pk-chip-menu");
        await openRules(menu);
        await menu.getByTestId("rule-add-total").click();
        await menu.getByTestId("value-filter-by").selectOption({ label: sumRevenue });
        await menu.getByTestId("value-filter-number").fill(String(limit));
        const badge = page.locator('[data-zone="rows"] .pk-chip[data-chip="Region"] [data-testid="condition-badge"]');
        await expect(badge).toHaveText(compareRevenue(">", shown));
        if (between) {
            await menu.getByTestId("value-filter-op").selectOption("between");
            await menu.getByTestId("value-filter-number2").fill("0");
            await expect(badge).toHaveText(betweenRevenue(shown));
        }
        return { menu, badge, rows, least, shown };
    }

    test("a value condition is a sentence in the Filter level; text that is no number says what is wrong", async ({ page }) => {
        const { limit } = await leastRevenue(page);
        await chipMenu(page, "Region", "filter");
        const menu = page.locator(".pk-chip-menu");
        // a rule on the total: a sentence of the value, its comparison and a number
        await openRules(menu);
        await menu.getByTestId("rule-add-total").click();
        await expect(menu.getByTestId("rules")).toContainText(textOf("rulesKeep", { noun: TEXTS.nouns.item.other }));
        await expect(menu.getByTestId("value-filter-op")).toBeFocused();
        await menu.getByTestId("value-filter-by").selectOption({ label: sumRevenue });
        await expect(menu.getByTestId("value-filter-op")).toHaveValue(">");
        await menu.getByTestId("value-filter-number").fill("1000,5");
        await expect(menu.getByTestId("value-filter-number-problem")).toHaveText(textOf("numberInvalid", { example: "1,234.5" }));
        await expect(menu.getByTestId("value-filter-number")).toHaveAttribute("aria-invalid", "true");
        await expect(menu.getByTestId("value-filter-number")).toHaveAttribute("aria-describedby", /.+/);
        await menu.getByTestId("value-filter-number").fill(String(limit));
        await expect(menu.getByTestId("value-filter-number-problem")).toHaveCount(0);
    });

    test("a value condition applies as it is typed and shows on the chip; a new comparison applies at once", async ({ page }) => {
        const { menu, badge, rows, least, shown } = await revenueRule(page);
        await expect.poll(async () => (await regionRows(page)).map((r) => r[0]).sort()).toEqual(rows.map((r) => r[0]).filter((r) => r !== least[0]).sort());
        await expect(page.getByTestId("chip-menu-Region")).toHaveAccessibleName(`Region, ${compareRevenue(">", shown)}`);
        await menu.getByTestId("value-filter-op").selectOption("<");
        await expect.poll(async () => (await regionRows(page)).map((r) => r[0])).toEqual([least[0]]);
        await expect(badge).toHaveText(compareRevenue("<", shown));
    });

    test("between waits for its second number, the smaller number first, as the engine compares", async ({ page }) => {
        const { menu, badge, shown } = await revenueRule(page);
        await menu.getByTestId("value-filter-op").selectOption("between");
        await expect(badge).toHaveText(compareRevenue(">", shown));
        await menu.getByTestId("value-filter-number2").fill("0");
        await expect(badge).toHaveText(betweenRevenue(shown));
    });

    test("Escape in a number gives back what applies; Escape again goes back a level, whose row names the rule", async ({ page }) => {
        const { menu, badge, shown } = await revenueRule(page, { between: true });
        await menu.getByTestId("value-filter-number2").fill("5");
        await menu.getByTestId("value-filter-number2").press("Escape");
        await expect(menu.getByTestId("value-filter-number2")).toHaveValue("0");
        await expect(badge).toHaveText(betweenRevenue(shown));
        await menu.getByTestId("value-filter-number2").press("Escape");
        await expect(menu.getByTestId("topic-filter")).toBeFocused();
        await expect(menu.getByTestId("topic-state-filter")).toHaveText(`● ${betweenRevenue(shown)}`);
    });

    test("with items picked too, the rule's × takes only the rule off, and Undo brings it back", async ({ page }) => {
        const { menu, badge, least, shown } = await revenueRule(page, { between: true });
        await menu.getByTestId("level-back").click();
        await openLevel(menu, "filter");
        await pickOnly(menu, least[0], { unfold: true });
        await expect(menu.getByTestId("filter-summary-head")).toHaveText(counts(textOf("summarySome", { shown: 1, noun: TEXTS.nouns.item.other })));
        await expect(menu.getByTestId("filter-summary-why")).toHaveText(counts(TEXTS.summaryPicks));
        await menu.getByTestId("rule-remove").click();
        await expect(badge).toHaveCount(0);
        await expect(page.locator('[data-zone="rows"] .pk-chip[data-chip="Region"] .pk-badge-text')).toHaveText(counts(oneOf));
        await page.keyboard.press("Escape");
        await page.keyboard.press("Escape");
        await page.getByTestId("undo").click();
        await expect(badge).toHaveText(betweenRevenue(shown));
    });

    test("Remove the rules and Pick all again each take only their own", async ({ page }) => {
        const { menu, badge, least } = await revenueRule(page, { between: true });
        await menu.getByTestId("level-back").click();
        await openLevel(menu, "filter");
        await pickOnly(menu, least[0], { unfold: true });
        await page.keyboard.press("Escape");
        await page.keyboard.press("Escape");
        await chipMenu(page, "Region", "filter");
        await menu.getByTestId("filter-remove-rules").click();
        await expect(badge).toHaveCount(0);
        await expect(page.locator('[data-zone="rows"] .pk-chip[data-chip="Region"] .pk-badge-text')).toHaveText(counts(oneOf));
        await menu.getByTestId("filter-clear-picks").click();
        await expect(badge).toHaveCount(0);
        await expect(page.locator('[data-zone="rows"] .pk-chip[data-chip="Region"] .pk-badge-text')).toHaveCount(0);
    });

    test("the menus follow a change of the language at runtime", async ({ page }) => {
        await page.goto("?data=sales");
        await chipMenu(page, "Region");
        await expect(page.getByTestId("topic-top")).toContainText(TEXTS.topN);
        await page.keyboard.press("Escape");
        await page.getByTestId("pg-lang").selectOption("de");
        await expect(page.locator(".pk-root")).toHaveAttribute("lang", "de");
        await chipMenu(page, "Region");
        await expect(page.getByTestId("topic-top")).toContainText("Oberste Einträge");
        await expect(page.getByTestId("topic-state-top")).toHaveText("Aus");
    });

    test("the value condition in German", async ({ page }) => {
        await page.goto("?data=sales&empty&lang=de");
        for (const field of ["Region", "Revenue"]) {
            await page.locator(`.pk-field[data-field="${field}"] .pk-field-name`).click();
        }
        await chipMenu(page, "Region", "filter");
        const menu = page.locator(".pk-chip-menu");
        await expect(menu.getByTestId("level-title")).toHaveText("Region › Filter");
        await openRules(menu);
        await menu.getByTestId("rule-add-total").click();
        await expect(menu.getByTestId("rules")).toContainText("Einträge behalten, für die alles zutrifft:");
        await menu.getByTestId("value-filter-op").selectOption({ label: "mindestens" });
        // typed as Germans write it, key by key
        await menu.getByTestId("value-filter-number").pressSequentially("1.000,5");
        const badge = page.locator('[data-zone="rows"] .pk-chip[data-chip="Region"] [data-testid="condition-badge"]');
        await expect(badge).toHaveText("Summe von Revenue ≥ 1.000,5");
        // the level shows it back in German; a plain point number reads too, an English grouping does not
        await menu.getByTestId("level-back").click();
        await openLevel(menu, "filter");
        await openRules(menu);
        await expect(menu.getByTestId("value-filter-number")).toHaveValue("1000,5");
        await menu.getByTestId("value-filter-number").fill("1,000.5");
        await expect(menu.getByTestId("value-filter-number-problem")).toHaveText("Eine Zahl eingeben, etwa 1.234,5.");
        await menu.getByTestId("value-filter-number").fill("2500.25");
        await expect(badge).toHaveText("Summe von Revenue ≥ 2.500,25");
        // Top N says what a count must be
        await menu.getByTestId("level-back").click();
        await openLevel(menu, "top");
        await menu.getByTestId("top-own").check();
        await menu.getByTestId("top-count").fill("0");
        await expect(menu.getByTestId("top-count-problem")).toHaveText("Eine ganze Zahl ab 1 eingeben.");
    });

    test("editing the value condition keeps a second one, and a measure no longer shown stays chosen", async ({ page }) => {
        const view = {
            rows: ["Region"],
            values: [{ field: "Units", agg: "sum" }],
            filters: [
                { field: "Region", type: "value", op: ">", value: 1, by: { field: "Revenue", agg: "sum" } },
                { field: "Region", type: "value", op: "<", value: 1e12, by: { field: "Units", agg: "sum" } }
            ]
        };
        await page.goto(`?data=sales&empty#pivot-playground=${encodeViewLink(view)}`);
        await chipMenu(page, "Region", "filter");
        const menu = page.locator(".pk-chip-menu");
        // Revenue is no value of the view any more: it is still the chosen measure; each rule a row
        await openRules(menu);
        await expect(menu.getByTestId("rule")).toHaveCount(2);
        await expect(menu.getByTestId("value-filter-by").first()).toHaveValue("1");
        await expect(menu.getByTestId("value-filter-by").first().locator("option:checked")).toHaveText(sumRevenue);
        await menu.getByTestId("value-filter-number").first().fill("2");
        // the playground writes the view into its address on every change
        const conditions = async () => {
            const text = new URL(page.url()).hash.match(/pivot-playground=([^&]+)/)?.[1] ?? "";
            // the link carries a view file's link profile: the view is inside it
            const shown = /** @type {any} */ (decodeViewLink(text).view)?.view;
            return (shown?.filters ?? []).filter((f) => f.type === "value").map((f) => [f.by.field, f.op, f.value]);
        };
        await expect.poll(conditions).toEqual([["Revenue", ">", 2], ["Units", "<", 1e12]]);
    });
});

test.describe("menus in levels", () => {
    test("Highlight keeps a value's own colours: its checked choice changes nothing, None and back brings them back, Undo too", async ({ page }) => {
        // the weather start: a colour scale from blue to red of the view's own
        await page.goto("?data=weather&preset=0");
        const colours = () => page.locator('[data-testid="pivot-table"] tbody tr[data-r]').first().locator("td").evaluateAll((tds) => tds.map((td) => getComputedStyle(td).backgroundColor).join(" "));
        await expect.poll(colours).toContain("rgb(");
        const own = await colours();
        const value = page.getByTestId("chip-menu-Average of Mean °C");
        const menu = page.locator(".pk-chip-menu");
        await value.click();
        await expect(menu.getByTestId("cond-colorScale")).toHaveAttribute("aria-checked", "true");
        await menu.getByTestId("cond-colorScale").click();
        await expect(page.getByTestId("undo")).toBeDisabled();
        expect(await colours()).toBe(own);
        await menu.getByTestId("cond-none").click();
        await expect.poll(colours).not.toBe(own);
        await menu.getByTestId("cond-dataBar").click();
        await menu.getByTestId("cond-colorScale").click();
        await expect.poll(colours).toBe(own);
        await page.keyboard.press("Escape");
        // Undo walks back through data bars and None, Redo brings the own colours again
        await page.getByTestId("undo").click();
        await page.getByTestId("undo").click();
        await page.getByTestId("undo").click();
        await expect.poll(colours).toBe(own);
        await expect(page.getByTestId("undo")).toBeDisabled();
    });

    test("a value's first level says what each topic holds, a change marked and said in words", async ({ page }) => {
        await page.goto("?data=sales");
        await chipMenu(page, "Sum of Revenue");
        const menu = page.locator(".pk-chip-menu");
        await expect(menu.getByTestId("topic-state-summarize")).toHaveText(TEXTS.core.aggregators.sum);
        await expect(menu.getByTestId("topic-state-showAs")).toHaveText(TEXTS.showAsNone);
        // the start view's format (currency:EUR) reads as its name, marked: it is not Automatic
        await expect(menu.getByTestId("topic-state-format")).toHaveText(`● ${TEXTS.formats.currency}`);
        // the dot is said in words: "changed"
        await expect(menu.getByTestId("topic-format")).toHaveAccessibleName(`${TEXTS.format}, ${TEXTS.formats.currency}${TEXTS.sectionChanged}`);
        await expect(menu.getByTestId("topic-showAs")).toHaveAccessibleName(`${TEXTS.showAs}, ${TEXTS.showAsNone}`);
        // no section folds any more
        await expect(menu.locator("[data-section]")).toHaveCount(0);
    });

    test("a value's level is titled with the value, the rare formats under a heading; a choice applies and goes back to its row", async ({ page }) => {
        await page.goto("?data=sales");
        await chipMenu(page, "Sum of Revenue");
        const menu = page.locator(".pk-chip-menu");
        await openLevel(menu, "format");
        await expect(menu.getByTestId("level-title")).toHaveText(textOf("levelTitle", { name: sumRevenue, topic: TEXTS.format }));
        // Percent says that it reads the value as a share
        await expect(menu.getByTestId("format-percent")).toContainText("0.25 → 25%");
        // the rare formats under their heading, not behind a fold
        await expect(menu.getByText(TEXTS.moreFormats)).toBeVisible();
        await expect(menu.getByTestId("format-bytes")).toBeVisible();
        // a choice applies at once and goes back with the focus on its row
        await menu.getByTestId("format-percent").click();
        await expect(menu.getByTestId("topic-format")).toBeFocused();
        await expect(menu.getByTestId("topic-state-format")).toHaveText(`● ${TEXTS.formats.percent}`);
    });

    test("Highlight on a value's first level: a choice applies, keeps the focus and says the change in words", async ({ page }) => {
        await page.goto("?data=sales");
        await chipMenu(page, "Sum of Revenue");
        const menu = page.locator(".pk-chip-menu");
        await expect(menu.getByTestId("cond-none")).toHaveAttribute("aria-checked", "true");
        await menu.getByTestId("cond-dataBar").click();
        await expect(menu.getByTestId("cond-dataBar")).toHaveAttribute("aria-checked", "true");
        await expect(menu.getByTestId("cond-dataBar")).toBeFocused();
        // the choices side by side say a change in words too
        await expect(menu.getByRole("group", { name: `${TEXTS.conditional}${TEXTS.sectionChanged}` })).toBeVisible();
        await expect(page.locator(".pk-has-bar").first()).toBeVisible();
    });

    test("no menu folds any more: no title is a fold, Options has no Reset menu sections, a stored fold is dropped", async ({ page }) => {
        // a fold stored before (with the tips, under the playground's storageKey) is left out on the next write
        await page.addInitScript(() => {
            if (!sessionStorage.getItem("seeded")) {
                sessionStorage.setItem("seeded", "1");
                localStorage.setItem("pivotkit:tips:playground", JSON.stringify(["closed:share", "open:format"]));
            }
        });
        await page.goto("?data=sales");
        await chipMenu(page, "Region");
        await expect(page.locator(".pk-chip-menu [data-section]")).toHaveCount(0);
        await page.keyboard.press("Escape");
        for (const menu of ["table-settings", "more", "views", "export", "chart-settings"]) {
            await toolbar(page, menu);
            // no title is a button that folds
            await expect(page.locator(".pk-popover [data-section], .pk-popover button.pk-section-title")).toHaveCount(0);
            await page.keyboard.press("Escape");
        }
        await toolbar(page, "table-settings");
        await expect(page.getByTestId("reset-sections")).toHaveCount(0);
        await page.keyboard.press("Escape");
        // Chart settings with its Display topics is a menu in levels, its first level shown at once (#106)
        await toolbar(page, "chart-settings");
        await expect(page.getByRole("menu", { name: TEXTS.chartSettings })).toBeVisible();
        await page.keyboard.press("Escape");
        // Show tips off writes the list: the stored folds are not in it
        await toolbar(page, "help");
        await page.getByTestId("show-tips").click();
        await expect.poll(() => page.evaluate(() => localStorage.getItem("pivotkit:tips:playground"))).toBe(JSON.stringify(["*"]));
    });

    test("the wheel over a menu never scrolls the table or the page behind it", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 520 });
        await page.goto("?data=countries&height=1200");
        await toolbar(page, "table-settings");
        const menu = page.locator(".pk-popover");
        await expect(menu).toBeVisible();
        const before = await page.evaluate(() => window.scrollY);
        const box = await menu.boundingBox();
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        // far past the end of the menu's own scroll
        for (let i = 0; i < 6; i++) {
            await page.mouse.wheel(0, 600);
        }
        // nothing behind the menu scrolls, also once the wheel's scrolling would be done
        await page.waitForTimeout(300);
        expect(await page.evaluate(() => window.scrollY)).toBe(before);
        await expect(menu).toBeVisible();
    });

    test("a switch that changes nothing is off and says why", async ({ page }) => {
        await page.goto("?data=tickets");
        await toolbar(page, "table-settings");
        // one row field, one column field: subtotals would change nothing
        await expect(page.getByTestId("total-rowSubtotals")).toBeDisabled();
        await expect(page.getByTestId("total-rowSubtotals-reason")).toHaveText(TEXTS.needsRowFields);
        await expect(page.getByTestId("total-colSubtotals-reason")).toHaveText(TEXTS.needsColFields);
        await expect(page.getByTestId("total-grandTotalRow")).toBeEnabled();
        await expect(page.getByTestId("total-grandTotalRow-reason")).toHaveCount(0);
    });

    test("an i explains a setting: its text shows to the pointer, and a screen reader reads it with the item", async ({ page }) => {
        await page.goto("?data=tickets");
        await toolbar(page, "table-settings");
        // the arrow keys stay on the items: the text is the item's description, not a stop of its own
        const info = page.getByTestId("setting-info-rowSubtotals");
        await expect(page.getByTestId("total-rowSubtotals")).toHaveAccessibleDescription(/a subtotal row \(“North Total”\) under each group/);
        await info.hover();
        await expect(page.locator(".pk-info-pop")).toContainText("a subtotal row (“North Total”) under each group");
    });

    test("the image export needs the chart: disabled, with the reason, which the arrow keys reach (#1117)", async ({ page }) => {
        await page.goto("?data=tickets");
        await page.getByTestId("export").click();
        const chart = page.getByTestId("topic-chart");
        await expect(chart).toBeDisabled();
        // its name and the reason, not what it would hold
        await expect(chart).toHaveText(TEXTS.exportChart + TEXTS.exportPngNeedsChart);
        await expect(chart).toHaveAccessibleName(TEXTS.exportChart);
        // a disabled row keeps its focus, so a keyboard and a screen reader reach why it is off
        await expect(page.getByTestId("export-xlsx")).toBeFocused();
        // over CSV and the HTML report
        for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowDown");
        await expect(chart).toBeFocused();
        await expect(chart).toHaveAttribute("aria-disabled", "true");
        await expect(chart).toHaveAccessibleDescription(TEXTS.exportPngNeedsChart);
        // it does nothing: no level opens and the focus stays on it
        for (const key of ["Enter", "Space", "ArrowRight"]) await page.keyboard.press(key);
        await chart.click({ force: true });
        await expect(chart).toBeVisible();
        await expect(chart).toBeFocused();
    });

    test("while the chart loads, its image entries are off and say so (#1117)", async ({ page }) => {
        let release = () => {};
        const held = new Promise((resolve) => (release = resolve));
        await page.route(/\/chunks\/echarts-[^/]+\.js$/, async (route) => {
            await held;
            await route.continue();
        });
        await page.goto("?data=sales");
        await toolbar(page, "chart-settings");
        await page.getByTestId("chart-bar").click();
        await toolbar(page, "export");
        await expect(page.getByTestId("export-copy-chart")).toHaveAccessibleDescription(textOf("loadingChart"));
        await page.getByTestId("topic-chart").click();
        const png = page.getByTestId("export-png");
        await expect(png).toBeDisabled();
        await expect(png).toContainText(textOf("loadingChart"));
        // drawn anew from the view: it waits for nothing
        await expect(page.getByTestId("export-svg")).toBeEnabled();
        release();
        await expect(png).toBeEnabled();
    });

    // the aborted chunk is the browser's error, not the report's
    test.describe("the chart's code blocked", () => {
        test.use({ ignoreConsole: [/^(Failed to load resource: |\[JavaScript Warning: "Loading failed for the module with source “[^”]+\/chunks\/echarts-[^/”]+\.js”\.")/] });

        test("when the chart cannot be loaded, its image entries say so instead of loading for ever, and come on after Try again (#1117)", async ({ page }) => {
            let blocked = true;
            await page.route(/\/chunks\/echarts-[^/]+\.js$/, (route) => (blocked ? route.abort() : route.continue()));
            await page.goto("?data=sales");
            await toolbar(page, "chart-settings");
            await page.getByTestId("chart-bar").click();
            const failed = page.locator(".pk-chart-note[role=alert]");
            await expect(failed).toContainText(textOf("chartFailed"));
            await toolbar(page, "export");
            await expect(page.getByTestId("export-copy-chart")).toHaveAccessibleDescription(textOf("chartFailed"));
            await page.getByTestId("topic-chart").click();
            const png = page.getByTestId("export-png");
            await expect(png).toBeDisabled();
            await expect(png).toContainText(textOf("chartFailed"));
            // Try again loads the chart: its images are on again
            await page.keyboard.press("Escape");
            await page.keyboard.press("Escape");
            blocked = false;
            await failed.getByRole("button", { name: textOf("tryAgain") }).click();
            await expect(failed).toHaveCount(0);
            await toolbar(page, "export");
            await expect(page.getByTestId("export-copy-chart")).toBeEnabled();
            await page.getByTestId("topic-chart").click();
            await expect(png).toBeEnabled();
        });
    });

    test("a chart type the values are not enough for is reached by the arrow keys, with its reason, and does nothing (#1117)", async ({ page }) => {
        await page.goto("?data=sales");
        await toolbar(page, "chart-settings");
        const combo = page.getByTestId("chart-combo");
        await expect(combo).toBeDisabled();
        // one value: Bars and lines needs two; the arrow keys stop on it on their way down
        for (let i = 0; i < 12 && !(await combo.evaluate((el) => el === document.activeElement)); i += 1) {
            await page.keyboard.press("ArrowDown");
        }
        await expect(combo).toBeFocused();
        await expect(combo).toHaveAccessibleDescription(textOf("chartNeedsValues"));
        const pressed = () => page.locator('[data-testid^="chart-"][aria-pressed="true"]').evaluateAll((els) => els.map((el) => el.dataset.testid));
        const before = await pressed();
        await page.keyboard.press("Enter");
        await expect(combo).toBeVisible();
        await expect(combo).toBeFocused();
        // the chart type shown stays the one pressed before
        expect(before).toContain("chart-auto");
        expect(await pressed()).toEqual(before);
    });

    test("Show explanations off hides every i and keeps the reasons; back on, the export formats explain themselves again", async ({ page }) => {
        await page.goto("?data=tickets");
        // Show explanations (More) off: no i anywhere, the reason stays (it is state)
        await toolbar(page, "help");
        const show = page.getByTestId("show-explanations");
        await show.focus();
        await show.press("Space");
        await expect(show).not.toBeChecked();
        await page.keyboard.press("Escape");
        await page.keyboard.press("Escape");
        await toolbar(page, "table-settings");
        await expect(page.locator('[data-testid^="setting-info-"]')).toHaveCount(0);
        await expect(page.getByTestId("total-rowSubtotals-reason")).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(page.locator(".pk-popover")).toHaveCount(0);
        await page.getByTestId("export").click();
        await expect(page.getByTestId("setting-info-exportXlsx")).toHaveCount(0);
        await page.keyboard.press("Escape");
        // back on: the export formats explain themselves with an i, one line each
        await toolbar(page, "help");
        // the menu has taken the focus (from More it opens a frame later), so it does not take it back
        await expect.poll(() => page.evaluate(() => Boolean(document.activeElement?.closest(".pk-popover")))).toBe(true);
        await page.getByTestId("show-explanations").focus();
        await page.getByTestId("show-explanations").press("Space");
        await expect(page.getByTestId("show-explanations")).toBeChecked();
        // Escape closes More (its switches are on its first level); a second one finds nothing open
        await page.keyboard.press("Escape");
        await page.keyboard.press("Escape");
        await expect(page.locator(".pk-popover")).toHaveCount(0);
        await page.getByTestId("export").click();
        await expect(page.getByTestId("setting-info-exportXlsx")).toBeVisible();
        await page.getByTestId("topic-csv").click();
        await expect(page.getByTestId("setting-info-exportCsv")).toBeVisible();
        await expect(page.getByTestId("export-csv").locator(".pk-option-text")).toHaveText(TEXTS.exportCsvForExcel + TEXTS.csvForExcel);
    });
});

test.describe("a second click on a menu's button closes it", () => {
    // WebKit does not focus a button a person clicks: the press moves the focus out of the open menu
    // to the report around it, which closed the menu, and the click then opened it again (#393). Real
    // mouse clicks, in every engine.
    test("the toolbar's menus and a chip menu close on a second click on their button and open on a third", async ({ page }) => {
        await page.goto("?data=tickets");
        await openZones(page);
        // every menu button the toolbar shows at this width (Options is in "More" here), and the first
        // field's chip menu
        const ids = ["export", "views", "data", "start-over", "more", await page.locator('[data-testid^="chip-menu-"]').first().getAttribute("data-testid")];
        for (const id of ids) {
            const button = page.getByTestId(id);
            const panel = page.locator(".pk-popover");
            await button.click();
            await expect(button, id).toHaveAttribute("aria-expanded", "true");
            await expect(panel, id).toHaveCount(1);
            // the menu has taken the focus, as a person sees it before the second click
            await expect.poll(() => page.evaluate(() => Boolean(document.activeElement?.closest(".pk-popover"))), id).toBe(true);
            await button.click();
            await expect(button, id).toHaveAttribute("aria-expanded", "false");
            await expect(panel, id).toHaveCount(0);
            await button.click();
            await expect(button, id).toHaveAttribute("aria-expanded", "true");
            await page.keyboard.press("Escape");
            await expect(panel, id).toHaveCount(0);
        }
    });
});

test.describe("a press on a menu's button that never ends in a click", () => {
    // the window loses the focus (Alt-Tab) or the release happens where no click is sent while the
    // button is held: no click and no pointercancel reach the page. The menu must still close when the
    // focus then leaves it by other means than a click or Tab (those are handled elsewhere).
    test("the focus leaving an open menu closes it after a press on its button that got no click", async ({ page }) => {
        await page.goto("?data=tickets");
        await openZones(page);
        const button = page.getByTestId("export");
        await button.click();
        await expect(button).toHaveAttribute("aria-expanded", "true");
        // the menu has taken the focus (a frame after it opens, later on a busy page): only a focus that
        // leaves the menu closes it, and the menu's own move to its first control must not come after
        // the move below
        await expect.poll(() => page.evaluate(() => Boolean(document.activeElement?.closest(".pk-popover")))).toBe(true);
        // the press only (a pointerdown, as a held button leaves it), no click after it
        await button.evaluate((el) => el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true, pointerType: "mouse", button: 0 })));
        // the focus leaves without a key or a press (assistive technology, a script): the blur closes it
        await page.getByTestId("views").focus();
        await expect(button).toHaveAttribute("aria-expanded", "false");
    });

    // a press keeps the menu open while the focus moves to the report around its button (WebKit's
    // click), but only for PRESS_MS (1 s, popover.jsx): a press that never ends in a click does not
    // keep it open for longer
    test("the focus moving to the report around the button keeps the menu open right after a press, not a second later", async ({ page }) => {
        await page.goto("?data=tickets");
        await openZones(page);
        const button = page.getByTestId("export");
        // the focus to an element around the button, as WebKit moves it at a press
        const focusAround = () => button.evaluate((el) => {
            const around = /** @type {HTMLElement} */ (el.parentElement);
            around.tabIndex = -1;
            around.focus();
        });
        const pressWithoutClick = () => button.evaluate((el) => el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true, pointerType: "mouse", button: 0 })));
        const menuHasFocus = () => page.evaluate(() => Boolean(document.activeElement?.closest(".pk-popover")));
        for (const [wait, open] of [[0, "true"], [1_500, "false"]]) {
            await button.click();
            await expect(button).toHaveAttribute("aria-expanded", "true");
            await expect.poll(menuHasFocus).toBe(true);
            await pressWithoutClick();
            // right after the press, or longer after it than PRESS_MS
            await page.waitForTimeout(wait);
            await focusAround();
            await expect(button, `${wait} ms after the press`).toHaveAttribute("aria-expanded", open);
            if (open === "true") {
                // still open a moment later: the blur was taken for the press
                await page.waitForTimeout(200);
                await expect(button).toHaveAttribute("aria-expanded", "true");
                await page.keyboard.press("Escape");
                await expect(button).toHaveAttribute("aria-expanded", "false");
            }
        }
    });
});
