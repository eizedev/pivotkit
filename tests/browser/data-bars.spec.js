// Data bars keep --pk-bar-inset (3 px) from their cell's left and right edge, so the bars of two
// neighbouring cells never touch and read as one (#969). Measured in the pixels the browser draws.
import { expect, test } from "./fixtures.js";

/**
 * How far the longest bar stays from its cell's left and right edge, in CSS px: the run of pixels of
 * the cell's middle row, from either edge, that are not the bar's colour (taken at a quarter of the
 * width, where no digit of the right-aligned number is drawn).
 * @param {import("@playwright/test").Page} page
 */
async function gaps(page) {
    const bars = page.locator('[data-testid="pivot-table"] td.pk-has-bar');
    await expect(bars.first()).toBeVisible();
    const longest = await bars.evaluateAll((tds) => tds.findIndex((td) => getComputedStyle(td).getPropertyValue("--pk-bar").trim() === "100%"));
    expect(longest).toBeGreaterThanOrEqual(0);
    const cell = bars.nth(longest);
    const png = (await cell.screenshot({ animations: "disabled", scale: "css" })).toString("base64");
    return page.evaluate(async (png) => {
        const img = new Image();
        img.src = `data:image/png;base64,${png}`;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext("2d", { willReadFrequently: true }));
        ctx.drawImage(img, 0, 0);
        const row = ctx.getImageData(0, Math.floor(img.height / 2), img.width, 1).data;
        const at = (x) => [row[x * 4], row[x * 4 + 1], row[x * 4 + 2]];
        const bar = at(Math.floor(img.width / 4));
        const isBar = (x) => at(x).every((c, i) => Math.abs(c - bar[i]) <= 2);
        let left = 0;
        while (left < img.width && !isBar(left)) left++;
        let right = 0;
        while (right < img.width && !isBar(img.width - 1 - right)) right++;
        return { left, right, width: img.width };
    }, png);
}

for (const theme of ["light", "dark"]) {
    test(`${theme}: the longest bar keeps 3 px from both edges of its cell`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: theme });
        // the weather start "How many rain days per season? (2025)": Mumbai's Summer and Autumn sit side by side
        await page.goto("?data=weather&preset=2");
        const { left, right, width } = await gaps(page);
        // 3 px of the cell, and the cell's own border line where it draws one
        expect(left, `left of ${width}`).toBeGreaterThanOrEqual(3);
        expect(left, `left of ${width}`).toBeLessThanOrEqual(4);
        expect(right, `right of ${width}`).toBeGreaterThanOrEqual(3);
        expect(right, `right of ${width}`).toBeLessThanOrEqual(4);
    });
}

test("a host's --pk-bar-inset sets the room", async ({ page }) => {
    await page.goto("?data=weather&preset=2");
    await page.addStyleTag({ content: ".pk-root { --pk-bar-inset: 8px; }" });
    const { left, right } = await gaps(page);
    expect(left).toBeGreaterThanOrEqual(8);
    expect(left).toBeLessThanOrEqual(9);
    expect(right).toBeGreaterThanOrEqual(8);
    expect(right).toBeLessThanOrEqual(9);
});
