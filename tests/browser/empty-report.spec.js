// The empty report in a height of the host's (#1547): where its zones stand one below the other, each
// is one line, so the first step is in view without scrolling, and the first result after it. Wide
// reports, and those that grow, keep the zones' hints, the picture and the tip.
import { chips, drag, expect, test, untilStable } from "./fixtures.js";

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
