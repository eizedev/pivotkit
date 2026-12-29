// The empty report in a height of the host's (#1547): where its zones stand one below the other, each
// is one line, so the first step is in view without scrolling, and the first result after it. Wide
// reports, and those that grow, keep the zones' hints, the picture and the tip. On a phone, a report
// opened with a view behaves the same once its zones are open (#1851).
import { de } from "../../packages/pivotkit-react/src/labels-de.js";
import { TEXTS, chips, drag, expect, test, untilStable } from "./fixtures.js";

/** What of the start screen and the zones is in view, once the report has settled. */
const layout = (page) =>
    untilStable(() =>
        page.locator(".pk-root").evaluate((root) => {
            const box = (/** @type {string} */ s) => root.querySelector(s)?.getBoundingClientRect() ?? null;
            const area = root.querySelector(".pk-result");
            const a = area.getBoundingClientRect();
            const step = box(".pk-steps li");
            return {
                zones: [...root.querySelectorAll(".pk-zone")].map((z) => Math.round(z.getBoundingClientRect().height)),
                stepInView: Boolean(step) && step.top >= a.top && step.bottom <= a.bottom && a.bottom <= root.getBoundingClientRect().bottom,
                cut: area.scrollWidth - area.clientWidth,
                hints: [...root.querySelectorAll(".pk-zone-hint")].filter((h) => h.getClientRects().length).length,
                art: (box(".pk-empty-art")?.height ?? 0) > 0,
                tip: (box('[data-tip="menus"]')?.height ?? 0) > 0
            };
        })
    );

const HEIGHT = 640;
/** A zone in one line: its "+ Add" (24 px) and its frame, not a second line of text. */
const ONE_LINE = 34;

for (const width of [390, 768, 834]) {
    for (const lang of ["en", "de"]) {
        test(`${width} px, ${lang}: one line per zone, the first step in view, no text cut`, async ({ page }) => {
            await page.setViewportSize({ width, height: 900 });
            await page.goto(`?empty&height=${HEIGHT}&lang=${lang}`);
            await expect(page.getByTestId("empty-state")).toBeVisible();
            const now = await layout(page);
            expect(now).toMatchObject({ stepInView: true, cut: 0, hints: 0, art: false, tip: false });
            expect(Math.max(...now.zones)).toBeLessThanOrEqual(ONE_LINE);
        });
    }
}

test("a narrow report in a wide window is laid out as on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`?empty&height=${HEIGHT}&lang=de`);
    await page.addStyleTag({ content: ".pk-root { width: 390px; }" });
    await expect(page.locator(".pk-root")).toHaveAttribute("data-pk-size", "narrow");
    expect(await layout(page)).toMatchObject({ stepInView: true, cut: 0, hints: 0, art: false, tip: false });
});

test("390 px: a saved view with a long name wraps in its button", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto(`?empty&height=${HEIGHT}&lang=de`);
    const button = page.locator(".pk-empty-actions .pk-btn").first();
    // the page's own name may fill two lines already, depending on the system's font
    const heightWith = async (/** @type {string} */ text) => {
        await button.locator(".pk-btn-text").evaluate((el, t) => (el.textContent = t), text);
        return (await button.boundingBox()).height;
    };
    const line = await heightWith("Beginnen");
    expect(await heightWith("Mit „Offene Tickets je Standort, Team und Priorität im letzten Quartal“ beginnen")).toBeGreaterThan(line);
    expect((await layout(page)).cut).toBe(0);
});

test.describe("a touch screen", () => {
    test.use({ hasTouch: true });
    test("390 px: the first step is in view with controls of a finger's size", async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 900 });
        await page.goto(`?empty&height=${HEIGHT}&lang=de`);
        await expect(page.getByTestId("empty-state")).toBeVisible();
        expect(await layout(page)).toMatchObject({ stepInView: true, cut: 0, hints: 0 });
    });

    const add = async (page, zone, field) => {
        await page.getByTestId(`add-field-${zone}`).click();
        await page.locator(".pk-add-menu").getByTestId(`add-pick-${field}`).click();
    };

    test("390 px, German: Show table waits for a click, folds the zones and brings back the tip (#1682)", async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 1100 });
        await page.goto(`?data=sales&empty&height=${HEIGHT}&lang=de`);
        const show = page.getByRole("button", { name: de.showTable });
        const summary = page.getByTestId("layout-summary");
        const tip = page.locator('[data-tip="cells"]');
        const spoken = page.getByTestId("tips-live").getByRole("paragraph");
        await expect(page.getByTestId("empty-state")).toBeVisible();
        await expect(show).toBeHidden();
        await add(page, "rows", "Region");
        await add(page, "values", "Revenue");
        await expect(summary).toHaveAttribute("aria-expanded", "true");
        await expect(show).toBeInViewport({ ratio: 1 });
        await expect(tip).toBeHidden();
        await expect(spoken).toHaveCount(0);
        await show.press("Enter");
        await expect(summary).toBeFocused();
        await expect(summary).toHaveAttribute("aria-expanded", "false");
        await expect(show).toBeHidden();
        await expect(tip).toBeVisible();
        await expect(spoken).toHaveText(await tip.locator(".pk-tip-text").innerText());
        await expect(page.getByTestId("pivot-table").locator("tbody td").first()).toBeInViewport({ ratio: 1 });
        await summary.click();
        await expect(show).toBeVisible();
        // More room for the first row, still too little for the tip as well.
        await page.locator(".pk-root").evaluate((root) => (root.style.height = "760px"));
        await expect(show).toBeHidden();
        await expect(page.getByTestId("pivot-table").locator("tbody td").first()).toBeInViewport({ ratio: 1 });
        await expect(tip).toBeHidden();
        await page.locator(".pk-root").evaluate((root) => (root.style.height = "1000px"));
        await expect(show).toBeHidden();
        await expect(tip).toBeVisible();
        await expect(summary).toHaveAttribute("aria-expanded", "true");
    });

    test("a chart keeps room for its tabs while more fields are added on a phone (#1709)", async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 1100 });
        await page.goto("?data=sales&empty&height=790&lang=de");
        await add(page, "rows", "Region");
        await add(page, "values", "Revenue");
        await page.getByTestId("show-chart").tap();
        const chart = page.getByTestId("pivot-chart");
        await expect(chart).toBeVisible();
        for (const field of ["Country", "Category", "Product", "Channel"]) await add(page, "rows", field);
        await expect(chart).toBeInViewport({ ratio: 1 });
        const table = page.getByTestId("show-table");
        await expect(table).toBeInViewport({ ratio: 1 });
        await table.tap();
        await expect(table).toHaveAttribute("aria-selected", "true");
        await expect(page.getByRole("button", { name: de.showTable })).toBeVisible();
    });

    for (const [lang, texts] of /** @type {const} */ ([["de", de], ["en", TEXTS]])) {
        test(`390 px, ${lang}: a report opened with a view keeps its tabs in reach with the zones unfolded (#1851)`, async ({ page }) => {
            await page.setViewportSize({ width: 390, height: 1100 });
            await page.goto(`?data=sales&height=790&lang=${lang}`);
            const summary = page.getByTestId("layout-summary");
            await expect(summary).toHaveAttribute("aria-expanded", "false");
            await summary.tap();
            await expect(summary).toHaveAttribute("aria-expanded", "true");
            await expect(page.getByTestId("show-chart")).toBeInViewport({ ratio: 1 });
            await page.getByTestId("show-chart").tap();
            // the zones scroll first; a lower report offers to fold them
            const chart = page.getByTestId("pivot-chart");
            const showChart = page.getByRole("button", { name: texts.showChart });
            const plot = () => untilStable(() => chart.locator("canvas, svg").first().evaluate((el) => Math.round(el.getBoundingClientRect().height)));
            await expect(chart).toBeInViewport({ ratio: 1 });
            await expect(showChart).toBeHidden();
            expect(await plot()).toBeGreaterThan(170);
            await page.locator(".pk-root").evaluate((root) => (root.style.height = "640px"));
            await expect(showChart).toBeInViewport({ ratio: 1 });
            await expect(chart).toBeHidden();
            await showChart.tap();
            await expect(summary).toBeFocused();
            await expect(summary).toHaveAttribute("aria-expanded", "false");
            await expect(showChart).toBeHidden();
            await expect(chart).toBeInViewport({ ratio: 1 });
            expect(await plot()).toBeGreaterThan(250);
            await summary.tap();
            await page.locator(".pk-root").evaluate((root) => (root.style.height = "790px"));
            await page.getByTestId("show-table").tap();
            const show = page.getByRole("button", { name: texts.showTable });
            await expect(show).toBeInViewport({ ratio: 1 });
            await show.tap();
            await expect(summary).toHaveAttribute("aria-expanded", "false");
            await expect(page.getByTestId("pivot-table").locator("tbody td").first()).toBeInViewport({ ratio: 1 });
        });
    }

    test("390 px: a tip waits for room instead of taking the chart's while the zones are open (#1851)", async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 1100 });
        await page.goto("?data=sales&height=790&lang=en");
        await page.getByTestId("layout-summary").tap();
        for (const tab of ["show-chart", "show-table", "show-chart", "show-table", "show-chart"]) await page.getByTestId(tab).tap();
        const tip = page.getByTestId("tip-saveTemplate");
        const chart = page.getByTestId("pivot-chart");
        await expect(tip).toBeAttached();
        await expect(tip).toBeHidden();
        await expect(chart).toBeInViewport({ ratio: 1 });
        // with the zones folded there is room for both
        await page.getByTestId("layout-summary").tap();
        await expect(tip).toBeInViewport({ ratio: 1 });
        await expect(chart).toBeInViewport({ ratio: 1 });
    });

    test("many fields scroll above Show table while the zones stay open", async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 1100 });
        await page.goto(`?data=sales&empty&height=${HEIGHT}&lang=en`);
        await add(page, "rows", "Region");
        await add(page, "values", "Revenue");
        const show = page.getByRole("button", { name: TEXTS.showTable });
        await expect(show).toBeInViewport({ ratio: 1 });
        const bottom = () => untilStable(() => show.evaluate((button) => Math.round(button.getBoundingClientRect().bottom)));
        const edge = await bottom();
        for (const field of ["Country", "Category", "Product", "Channel"]) await add(page, "rows", field);
        const shelves = page.locator(".pk-zones");
        await expect.poll(() => shelves.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(0);
        await shelves.evaluate((el) => (el.scrollTop = el.scrollHeight));
        await expect(page.getByTestId("add-field-values")).toBeInViewport({ ratio: 1 });
        expect(await bottom()).toBe(edge);
        // The tab taking focus must stay in the report while the fold button is away.
        await page.getByTestId("show-chart").tap();
        await expect(show).toBeHidden();
        await expect(page.getByRole("button", { name: TEXTS.showChart })).toBeInViewport({ ratio: 1 });
        await expect(page.getByTestId("show-table")).toBeInViewport({ ratio: 1 });
        await page.getByTestId("show-table").tap();
        await expect(show).toBeInViewport({ ratio: 1 });
        await show.tap();
        await expect(page.getByTestId("layout-summary")).toHaveAttribute("aria-expanded", "false");
    });
});

test("a wide report and one that grows keep the hints, the picture and the tip", async ({ page }) => {
    for (const [width, query] of [[1024, ""], [1440, ""], [1440, "&grow=on"], [390, "&grow=on"]]) {
        await page.setViewportSize({ width: Number(width), height: 900 });
        await page.goto(`?empty&height=${HEIGHT}&lang=de${query}`);
        await expect(page.getByTestId("empty-state")).toBeVisible();
        expect(await layout(page), `${width}${query}`).toMatchObject({ cut: 0, hints: 4, art: true, tip: true });
    }
});

test("390 px: the first field by + Add shows its chip and the table; the zones without a field stay one line", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto(`?data=sales&empty&height=${HEIGHT}&lang=en`);
    await page.getByTestId("add-field-rows").click();
    await page.locator(".pk-add-menu").getByTestId("add-pick-Region").click();
    await expect(page.locator('[data-zone="rows"] .pk-chip')).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId("pivot-table").locator("tbody th").first()).toBeInViewport({ ratio: 1 });
    expect((await layout(page)).hints).toBe(0);
    // a second field: still the same report being built
    await page.getByTestId("add-field-values").click();
    await page.locator(".pk-add-menu").getByTestId("add-pick-Revenue").click();
    await expect(page.locator('[data-zone="values"] .pk-chip')).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId("layout-summary")).toHaveAttribute("aria-expanded", "true");
});

test("768 px: a field dragged from the list lands in a one-line zone, and the zones stay open", async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 900 });
    await page.goto(`?data=sales&empty&height=${HEIGHT}&lang=en`);
    for (const [field, zone] of [["Region", "rows"], ["Channel", "cols"], ["Revenue", "values"]]) {
        await drag(page, page.locator(`[data-field="${field}"] .pk-handle`), page.locator(`[data-zone="${zone}"]`));
        await expect.poll(() => chips(page, zone)).toHaveLength(1);
    }
    await expect(page.getByTestId("pivot-table")).toBeVisible();
    await page.getByTestId("pivot-table").hover();
    // away from the zones and the list a waiting fold runs after 250 ms: none may come
    await page.waitForTimeout(600);
    await expect(page.getByTestId("layout-summary")).toHaveAttribute("aria-expanded", "true");
});

test("a saved view loaded into the empty report folds the zones as any loaded view does", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto(`?data=sales&empty&height=${HEIGHT}&lang=en`);
    await page.locator(".pk-empty-actions .pk-btn").first().click();
    await expect(page.getByTestId("pivot-table").or(page.getByTestId("pivot-chart")).first()).toBeVisible();
    await expect(page.getByTestId("layout-summary")).toHaveAttribute("aria-expanded", "false");
});
