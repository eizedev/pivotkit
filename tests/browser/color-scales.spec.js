// Highlight › Colour scale › Colours (#95): the theme's blue scale first, then blue to orange, blue to
// red, red to green, each with its colours as a strip. A pick colours the cells with the scale and
// writes the view's own colours; the theme's colours take them away again.
import { encodeViewLink } from "pivotkit-core/link";
import { chipMenu, expect, test, TEXTS, valueName, DE as de } from "./fixtures.js";

/** The background colours of the table's smallest and largest value, once their fade has ended. */
const ends = (page, locale) =>
    page.locator(".pk-table tbody").evaluate(async (body, locale) => {
        const cells = [...body.querySelectorAll("td.pk-has-scale")].filter((td) => td.textContent.trim());
        const parts = new Intl.NumberFormat(locale).formatToParts(12_345.6);
        const group = parts.find(({ type }) => type === "group").value;
        const decimal = parts.find(({ type }) => type === "decimal").value;
        const value = (td) => Number(td.textContent.replaceAll(group, "").replace(decimal, ".").replace(/[^\d.-]/g, ""));
        const sorted = cells.sort((a, b) => value(a) - value(b));
        const pair = [sorted[0], sorted[sorted.length - 1]];
        const colours = () => pair.map((td) => getComputedStyle(td).backgroundColor);
        // a cell's colour fades to the next: judge it where it ends. Each round reads the colours
        // first, as an engine may start a fade only then. A fade that has ended is not yet its end colour:
        // WebKit still lists it, as finished, and gives its last frame's colour until the next frame
        // (#1025). So the wait goes frame by frame until neither cell has a fade, finished or not.
        do {
            colours();
            await new Promise((frame) => requestAnimationFrame(frame));
        } while (pair.some((td) => td.getAnimations().length > 0));
        return colours();
    }, locale);

test("German currency cells are ordered across thousands groups", async ({ page }) => {
    await page.setContent(`<table class="pk-table"><tbody><tr>
        <td class="pk-has-scale" style="background-color: white">1.234.567,89 €</td>
        <td class="pk-has-scale" style="background-color: grey">950,75 €</td>
        <td class="pk-has-scale" style="background-color: grey">1.025,75 €</td>
        <td class="pk-has-scale" style="background-color: black">950,25 €</td>
    </tr></tbody></table>`);
    expect(await ends(page, "de-DE")).toEqual(["rgb(0, 0, 0)", "rgb(255, 255, 255)"]);
});

for (const [lang, locale, t] of [
    ["en", "en-US", TEXTS],
    ["de", "de-DE", de]
]) {
    test(`${lang}: a value's colour scale takes other colours from the menu, and the theme's back`, async ({ page }) => {
        await page.goto(`?data=sales&lang=${lang}`);
        await expect(page.locator(".pk-table")).toBeVisible();
        await chipMenu(page, valueName("Revenue", "sum", t));
        const menu = page.locator(".pk-chip-menu");
        await expect(menu.getByTestId("topic-scaleColors")).toHaveCount(0);
        await menu.getByTestId("cond-colorScale").click();
        await expect(menu.getByTestId("topic-scaleColors")).toContainText(t.scaleColors);
        await expect(menu.getByTestId("topic-scaleColors")).toContainText(t.scaleNames.theme);
        const before = await ends(page, locale);
        await menu.getByTestId("topic-scaleColors").click();
        // the theme's first, each with a strip of its colours; red and green with a word of warning
        await expect(menu.locator('[data-pk-item^="scale-"]')).toHaveCount(4);
        await expect(menu.locator('[data-pk-item^="scale-"] .pk-scale-swatch')).toHaveCount(4);
        await expect(menu.locator('[data-pk-item="scale-redGreen"]')).toContainText(t.scaleNames.redGreen);
        await menu.locator('[data-pk-item="scale-blueOrange"]').click();
        await expect(menu.getByTestId("topic-scaleColors")).toContainText(t.scaleNames.blueOrange);
        // the highest value turns orange: more red than blue
        await expect.poll(async () => (await ends(page, locale))[1]).not.toBe(before[1]);
        // rgb(…) or color(srgb …) as the engine writes a mixed colour: red above blue either way
        const high = (await ends(page, locale))[1].replace(/^[^(]*\((srgb )?/, "").match(/[\d.]+/g).map(Number);
        expect(high[0]).toBeGreaterThan(high[2]);
        // the theme's colours again: as before
        await menu.getByTestId("topic-scaleColors").click();
        await menu.locator('[data-pk-item="scale-theme"]').click();
        await expect.poll(() => ends(page, locale)).toEqual(before);
    });
}

for (const [lang, locale, t] of [
    ["en", "en-US", TEXTS],
    ["de", "de-DE", de]
]) {
    test(`${lang}: the neutral middle of a scale is set by keyboard, in percent for a share, and undone`, async ({ page }) => {
        const colors = ["#1771be", "#e4e6e9", "#d97d00"];
        const share = { field: "Revenue", agg: "sum", label: "Share", showAs: { type: "percentOfGrandTotal", axis: "rows" }, conditional: { type: "colorScale", colors } };
        await page.goto(`?data=sales&empty&lang=${lang}#pivot-playground=${encodeViewLink({ rows: ["Region"], values: [share] })}`);
        const before = await ends(page, locale);
        await chipMenu(page, "Share");
        const menu = page.locator(".pk-chip-menu");
        await expect(menu.getByTestId("topic-scaleMiddle")).toContainText(t.scaleMiddleAuto);
        await menu.getByTestId("topic-scaleMiddle").click();
        await menu.locator('[data-pk-item="middle-own"]').click();
        const field = menu.getByTestId("scale-middle");
        await expect(field).toBeFocused();
        await page.keyboard.type(lang === "de" ? "2,5" : "2.5");
        await page.keyboard.press("Enter");
        await expect(menu.locator('[data-pk-item="middle-own"]')).toContainText(lang === "de" ? "2,5" : "2.5%");
        // every region has more than 2.5 % of the total: one direction, the lowest no longer blue
        await expect.poll(async () => (await ends(page, locale))[0]).not.toBe(before[0]);
        await page.keyboard.press("Escape");
        await page.keyboard.press("Escape");
        await page.keyboard.press("Escape");
        await page.getByTestId("undo").click();
        await expect.poll(() => ends(page, locale)).toEqual(before);
    });
}
