// The groups of the toolbar's menus as people see them: each group under a title in the weight of
// Export's titles, a rule between groups (none above the first), and what each group holds, in order.
// Table settings, Views, Chart settings, More, a value's menu; the Views menu holds only what persists.
import { installContrast } from "./contrast.js";
import { chipMenu, expect, test, toolbar } from "./fixtures.js";

/**
 * The groups of a menu as drawn: each group's title (null without one), whether a rule is drawn
 * above it, whether its title is bold, and the test ids of its own items, in order.
 * @param {import("@playwright/test").Locator} scope
 */
async function groupsOf(scope) {
    return scope.locator(".pk-section").evaluateAll((els) =>
        els.map((el) => {
            const title = el.querySelector(":scope > .pk-section-head .pk-section-title");
            const s = getComputedStyle(el);
            return {
                title: title ? title.textContent : null,
                rule: parseFloat(s.borderTopWidth) >= 1 && s.borderTopStyle !== "none" && s.borderTopColor !== "rgba(0, 0, 0, 0)",
                bold: title ? Number(getComputedStyle(title).fontWeight) >= 600 : null,
                items: [...el.querySelectorAll('[role^="menuitem"]')].filter((i) => i.closest(".pk-section") === el && i.getClientRects().length).map((i) => i.dataset.testid)
            };
        })
    );
}

/** A rule above every group but the first. */
const ruled = (groups) => groups.map((g) => g.rule);

test("Table settings: Totals and Rows under bold titles, a rule between them", async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1000 });
    await page.goto("?data=sales");
    await toolbar(page, "table-settings");
    const menu = page.getByRole("menu", { name: "Table settings" });
    const groups = await groupsOf(menu);
    expect(groups.map((g) => g.title)).toEqual(["Totals", "Rows"]);
    expect(ruled(groups)).toEqual([false, true]);
    expect(groups.every((g) => g.bold)).toBe(true);
    // the groups keep their names for a screen reader
    await expect(menu.getByRole("group", { name: "Totals" })).toBeVisible();
    await expect(menu.getByRole("group", { name: "Rows" })).toBeVisible();
});

test("Views: only what persists - This view, Shared views, My views, Share this view - each with a rule", async ({ page }) => {
    await page.goto("?data=tickets");
    await toolbar(page, "views");
    const menu = page.getByRole("menu", { name: "Views" });
    const groups = await groupsOf(menu);
    expect(groups.map((g) => g.title)).toEqual(["This view", "Shared views", "My views", "Share this view"]);
    expect(ruled(groups)).toEqual([false, true, true, true]);
    expect(groups.every((g) => g.bold)).toBe(true);
    expect(groups[0].items).toEqual(["save-as"]);
    // sharing is right there, its entries in the group; a view file is opened, not "loaded"
    expect(groups[3].items).toEqual(["copy-link", "copy-json", "download-view", "load-view"]);
    await expect(menu.getByTestId("load-view")).toHaveText("Open view file…");
    await expect(menu.getByRole("group", { name: "Share this view" }).getByTestId("share-privacy")).toHaveCount(0);
    await expect(menu.getByTestId("share-privacy")).toBeVisible();
    // New is no longer here: it is under Start over
    await expect(menu.getByTestId("new-report")).toHaveCount(0);
    await expect(menu).not.toContainText("New, empty report");
    // Open view file… opens its level; Back goes to its entry
    await menu.getByTestId("load-view").click();
    await expect(page.getByTestId("level-title")).toHaveText("Views › Open view file");
    await expect(page.getByTestId("load-view-text")).toBeFocused();
    await page.getByTestId("level-back").click();
    await expect(page.getByTestId("load-view")).toBeFocused();
});

test("Views in German: the same groups, Ansichtsdatei öffnen…", async ({ page }) => {
    await page.goto("?data=tickets&lang=de");
    await toolbar(page, "views");
    const menu = page.getByRole("menu", { name: "Ansichten" });
    const groups = await groupsOf(menu);
    expect(groups.map((g) => g.title)).toEqual(["Diese Ansicht", "Gemeinsame Ansichten", "Meine Ansichten", "Diese Ansicht teilen"]);
    expect(ruled(groups)).toEqual([false, true, true, true]);
    await expect(menu.getByTestId("load-view")).toHaveText("Ansichtsdatei öffnen…");
});

test("Chart settings: Chart type, then a row per Display topic that opens its level (#106)", async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1100 });
    await page.goto("?data=sales&preset=1");
    await toolbar(page, "chart-settings");
    const menu = page.locator(".pk-chart-menu");
    const groups = await groupsOf(menu);
    expect(groups.map((g) => g.title)).toEqual(["Chart type"]);
    expect(groups.every((g) => g.bold)).toBe(true);
    // the rows that open levels, each with what is set: lines over months have every topic
    const rows = await menu.locator("[data-pk-level]").evaluateAll((els) => els.map((el) => el.dataset.testid));
    expect(rows).toEqual(["topic-valueLabels", "topic-legend", "topic-title", "topic-axis", "topic-tooltip", "topic-lines", "topic-series", "topic-layout"]);
    await expect(menu.getByRole("menu", { name: "Chart settings" })).toBeVisible();
});

/** The rows of More's first level for the buttons that moved: test id, and whether a rule stands above it. */
const movedRows = (menu) =>
    menu.locator(".pk-topic-row").evaluateAll((els) => els.filter((el) => el.dataset.testid !== "more-help").map((el) => [el.dataset.testid, el.previousElementSibling?.getAttribute("role") === "separator"]));

test("More: Help first, then a row per button that moved, after one rule (help={false})", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    // a report without the Data button (the next test has it)
    await page.goto("?data=sales&import=off&help=off");
    await toolbar(page, "more");
    const menu = page.getByRole("menu", { name: "More" });
    const items = await menu.locator('[role^="menuitem"]').evaluateAll((els) => els.map((el) => el.dataset.testid));
    expect(items).toEqual(["more-help", "more-start-over", "more-views"]);
    expect(await movedRows(menu)).toEqual([["more-start-over", true], ["more-views", false]]);
    // a rule parts Help from the buttons that moved
    await expect(menu.locator('[role="separator"]')).toHaveCount(1);
});

test("More with the report's help: Tips and help under its bold title first, then a row per button that moved (#919, #1414)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("?data=sales&import=off");
    await toolbar(page, "more");
    const menu = page.getByRole("menu", { name: "More" });
    const groups = await groupsOf(menu);
    expect(groups.map((g) => g.title)).toEqual(["Tips and help"]);
    expect(groups[0].bold).toBe(true);
    expect(groups.map((g) => g.items)).toEqual([["more-help", "help-in-toolbar", "show-tips", "show-explanations", "reset-tips"]]);
    expect(await movedRows(menu)).toEqual([["more-start-over", true], ["more-views", false]]);
    await expect(menu.locator('[role="separator"]')).toHaveCount(1);
    await expect(menu.getByRole("group", { name: "Tips and help" })).toBeVisible();
});

test("More with the Data button (allowImport): Data's row between Start over's and Views', its menu in a level of More", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("?data=sales&import");
    await toolbar(page, "more");
    const menu = page.getByRole("menu", { name: "More" });
    expect(await movedRows(menu)).toEqual([["more-start-over", true], ["more-data", false], ["more-views", false]]);
    // the data shown as its state
    await expect(page.getByTestId("topic-state-data")).toHaveText("Sales · 4,000 rows");
    // Data's menu holds a form (paste), so the row says it opens a dialog
    await expect(page.getByTestId("more-data")).toHaveAccessibleName("Data, Sales · 4,000 rows");
    await expect(page.getByTestId("more-data")).toHaveAttribute("aria-haspopup", "dialog");
    // its row opens the Data menu in a level of More, under More's head
    await page.getByTestId("more-data").click();
    await expect(page.getByTestId("level-title")).toHaveText("More › Data");
    await expect(page.getByRole("dialog", { name: "More" }).getByTestId("data-menu")).toBeVisible();
    await expect(page.getByTestId("load-file")).toBeFocused();
});

test("a value's Summarize by: More statistics under its title, a rule above it", async ({ page }) => {
    await page.goto("?data=sales");
    await chipMenu(page, "Sum of Revenue", "summarize");
    const level = page.getByTestId("level-summarize");
    const groups = await groupsOf(level);
    expect(groups.map((g) => g.title)).toEqual([null, "More statistics"]);
    expect(ruled(groups)).toEqual([false, true]);
    expect(groups[1].bold).toBe(true);
    await expect(level.getByRole("group", { name: "More statistics" })).toBeVisible();
});

/**
 * The contrast of each group's rule against the menu behind it, as drawn: the rule's colour and the
 * background of the first ancestor with one (the popover), composed over white.
 * @param {import("@playwright/test").Locator} scope
 */
async function ruleContrasts(scope) {
    await installContrast(scope.page());
    // a group's rule, or the rule of a menu in levels before its rows (More's rows of the buttons that moved)
    return scope.locator(".pk-section, .pk-group-rule").evaluateAll((els) => {
        const { parse, over, ratio, behind: behindOf } = window.__pkContrast;
        return els
            .filter((el) => parseFloat(getComputedStyle(el).borderTopWidth) >= 1)
            .map((el) => {
                const behind = behindOf(el);
                const rule = over(parse(getComputedStyle(el).borderTopColor), behind);
                return Math.round(ratio(rule, behind) * 100) / 100;
            });
    });
}

for (const theme of ["light", "dark"]) {
    test(`the rules between groups stand 3:1 against the menu in the ${theme} theme: More, whose groups have no titles, and Table settings`, async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        // without the Data button: the rows below Help have one rule
        await page.goto(`?data=sales&theme=${theme}&import=off`);
        await toolbar(page, "more");
        const more = await ruleContrasts(page.getByRole("menu", { name: "More" }));
        expect(more).toHaveLength(1);
        for (const ratio of more) expect(ratio, `More: ${more.join(", ")}`).toBeGreaterThanOrEqual(3);
        await page.keyboard.press("Escape");
        await page.setViewportSize({ width: 1920, height: 1000 });
        await toolbar(page, "table-settings");
        const options = await ruleContrasts(page.getByRole("menu", { name: "Table settings" }));
        expect(options).toHaveLength(1);
        for (const ratio of options) expect(ratio, `Table settings: ${options.join(", ")}`).toBeGreaterThanOrEqual(3);
    });
}
