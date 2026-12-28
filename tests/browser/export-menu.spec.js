// The Export menu in levels (#1567): what stands on the first level and in what order, the levels of
// CSV, Chart and Source data with their explanations, the keyboard, and the whole first level on a phone.
import { TEXTS, animationsSettled, expect, test, toolbar } from "./fixtures.js";

/** The entries of the level shown: each one's text (without its state and explanation) in order. */
const entries = (page) => page.locator(".pk-popover [data-pk-option] .pk-option-text").allTextContents();

/** The playground's tickets with the chart shown and drawn. */
async function openChart(page, query = "") {
    await page.goto(`?data=tickets${query}`);
    await page.getByTestId("show-chart").click();
    await expect(page.locator('[data-testid="pivot-chart"] canvas').first()).toBeVisible();
}

test("the first level: files, then copies, then the source data; what comes in several kinds is one row that names them", async ({ page }) => {
    await openChart(page);
    await toolbar(page, "export");
    await expect(page.locator(".pk-popover .pk-section-title")).toHaveText([TEXTS.exportDownload, TEXTS.exportCopy, TEXTS.exportDataGroup]);
    expect(await entries(page)).toEqual([TEXTS.exportXlsx, TEXTS.exportCsv, TEXTS.exportHtml, TEXTS.exportChart, TEXTS.exportPrint, TEXTS.copyTable, TEXTS.copyDataJson, TEXTS.copyChart, TEXTS.exportAllRows]);
    for (const [id, state, title, held] of [
        ["csv", TEXTS.exportCsvKinds, "Export › CSV", [TEXTS.exportCsvForExcel + TEXTS.csvForExcel, TEXTS.exportCsvUnchanged + TEXTS.csvForPrograms]],
        ["chart", TEXTS.exportChartKinds, "Export › Chart", [TEXTS.exportPng, TEXTS.exportSvg]],
        ["data", "CSV, JSON", "Export › Source data", [TEXTS.exportDataCsvForExcel + TEXTS.csvForExcel, TEXTS.exportDataCsvUnchanged + TEXTS.csvForPrograms, TEXTS.exportDataJson]]
    ]) {
        await expect(page.getByTestId(`topic-state-${id}`)).toHaveText(state);
        await page.getByTestId(`topic-${id}`).click();
        await expect(page.getByTestId("level-title")).toHaveText(title);
        expect(await entries(page)).toEqual(held);
        await page.getByTestId("level-back").click();
    }
});

test("PNG and SVG each have an i that explains them, as the other entries have", async ({ page }) => {
    await openChart(page);
    await toolbar(page, "export");
    await page.getByTestId("topic-chart").click();
    for (const [entry, info] of [["export-png", "exportPng"], ["export-svg", "exportSvg"]]) {
        await expect(page.getByTestId(entry)).toHaveAccessibleDescription(TEXTS.settingInfo[info]);
        await page.getByTestId(`setting-info-${info}`).hover();
        await expect(page.locator(".pk-info-pop")).toContainText(TEXTS.settingInfo[info]);
        // the text lies over the next entry: the pointer leaves it first
        await page.mouse.move(0, 0);
        await expect(page.locator(".pk-info-pop")).toHaveCount(0);
    }
});

test("keyboard: Enter or the right arrow opens a level, Escape or the left arrow goes back to its row, Escape then closes the menu", async ({ page }) => {
    await openChart(page);
    await page.getByTestId("export").focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("export-xlsx")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    const csv = page.getByTestId("topic-csv");
    await expect(csv).toBeFocused();
    for (const [open, back] of [["Enter", "Escape"], ["ArrowRight", "ArrowLeft"]]) {
        await page.keyboard.press(open);
        await expect(page.getByTestId("export-csv")).toBeFocused();
        await page.keyboard.press("ArrowDown");
        await expect(page.getByTestId("export-csv-unchanged")).toBeFocused();
        await page.keyboard.press(back);
        await expect(csv).toBeFocused();
    }
    await page.keyboard.press("Escape");
    await expect(page.locator(".pk-popover")).toHaveCount(0);
    await expect(page.getByTestId("export")).toBeFocused();
});

test.describe("on a phone", () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

    for (const lang of ["en", "de"]) {
        for (const chart of [true, false]) {
            test(`the whole first level shows without scrolling, ${chart ? "with the chart" : "with the table"}, ${lang}`, async ({ page }) => {
                await (chart ? openChart(page, `&lang=${lang}`) : page.goto(`?data=tickets&lang=${lang}`));
                await toolbar(page, "export");
                await expect(page.locator(".pk-popover [data-pk-option]")).toHaveCount(9);
                // the sheet has slid in
                await animationsSettled(page);
                const hidden = await page.locator(".pk-popover .pk-level-first").evaluate((list) => {
                    const box = list.getBoundingClientRect();
                    const cut = [...list.querySelectorAll("[data-pk-option]")].filter((el) => {
                        const r = el.getBoundingClientRect();
                        return r.top < box.top || r.bottom > Math.min(box.bottom, window.innerHeight) || r.right > box.right;
                    });
                    return { below: list.scrollHeight - list.clientHeight, cut: cut.map((el) => el.textContent) };
                });
                expect(hidden).toEqual({ below: 0, cut: [] });
            });
        }
    }
});
