// The findings of a UI and UX review: the chart type the data suggests, one tip at a
// time, the toolbar by priority, the phone's More sheet and row labels, pies of many slices, the
// filter by field type, the field list as one stop for the keyboard, the help switches, the names of
// date groupings, the status notes in view, long field names, touch targets and the drawer's line on a
// long press. Every test here fails without its change.
import { toViewFile } from "pivotkit-core";
import { encodeViewLink } from "pivotkit-core/link";
import { TEXTS, animationsSettled, chipMenu, chips, expect, expectChartType, openSaveAs, openZones, test, toolbar } from "./fixtures.js";

/** The playground's address of a view (its link parameter). */
const withView = (query, view) => `?${query}#pivot-playground=${encodeViewLink(toViewFile(view, {}, { link: true }))}`;
const BY_MONTH = { name: "Month by month", field: "Month", by: "yearMonth" };

test.describe("the chart type the data suggests", () => {
    test("no type chosen: dates on Columns draw lines with the months along the axis; the table keeps its layout", async ({ page }) => {
        // the report without the Data button (import=off)
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(withView("data=sales&import=off", { rows: ["Region"], cols: ["Month by month"], derived: [BY_MONTH], values: [{ field: "Revenue", agg: "sum" }], display: "chart" }));
        await expect(page.locator('[data-testid="pivot-chart"] canvas')).toBeVisible();
        await expect(page.getByTestId("chart-summary")).toContainText(/^Lines: Sum of Revenue by Month by month\./);
        await expectChartType(page, "Automatic", "auto");
        await expect(page.getByTestId("tips").locator('[data-tip^="chart"]')).toHaveCount(0);
        // the view is not changed: Region stays on Rows
        await expect.poll(() => chips(page, "rows")).toEqual(["Region"]);
        await page.getByTestId("show-table").click();
        await expect(page.locator(".pk-table thead")).toContainText("Jan 2025");
    });

    test("a type the user chose stays, with a one-click suggestion that draws lines over time", async ({ page }) => {
        // the report without the Data button (import=off)
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(withView("data=sales&import=off", { rows: ["Region"], cols: ["Month by month"], derived: [BY_MONTH], values: [{ field: "Revenue", agg: "sum" }], display: "chart", chart: { type: "bar" } }));
        await expect(page.getByTestId("chart-summary")).toContainText(/^Bars: /);
        const tip = page.getByTestId("tip-chartOverTime");
        await expect(tip).toContainText("Month by month is a date: lines show how the values change over time.");
        await tip.getByRole("button", { name: "Show as lines over time" }).click();
        await expect(page.getByTestId("chart-summary")).toContainText(/^Lines: Sum of Revenue by Month by month\./);
        await expectChartType(page, "Automatic", "auto");
        await expect(page.getByTestId("tip-chartOverTime")).toHaveCount(0);
        // one step Undo takes back
        await page.getByTestId("undo").click();
        await expect(page.getByTestId("chart-summary")).toContainText(/^Bars: /);
    });
});

test("a pie of many slices suggests bars; a pie with columns says it adds them up", async ({ page }) => {
    const top = (count) => ({ rows: ["Country"], values: [{ field: "Population", agg: "sum" }], filters: [{ field: "Country", type: "top", count, by: { field: "Population", agg: "sum" } }], display: "chart", chart: { type: "donut" } });
    await page.goto(withView("data=countries", top(12)));
    const tip = page.getByTestId("tip-pieSlices");
    await expect(tip).toContainText("A pie works for up to about 7 parts; this one has 12.");
    await tip.getByRole("button", { name: "Switch to Bars" }).click();
    await expect(page.getByTestId("chart-summary")).toContainText(/^Bars: /);
    await page.goto(withView("data=sales&import=off", { rows: ["Region"], cols: ["Channel"], values: [{ field: "Revenue", agg: "sum" }], display: "chart", chart: { type: "pie" } }));
    await expect(page.getByTestId("tip-pieColumns")).toContainText("adds up the columns (Channel)");
});

test("stacked bars of an average say the stack is no total and switch to bars; sums stack without the tip", async ({ page }) => {
    const view = (agg) => ({ rows: ["Region"], cols: ["Channel"], values: [{ field: "Revenue", agg }], display: "chart", chart: { type: "bar", stacked: true } });
    await page.goto(withView("data=sales&import=off", view("average")));
    const tip = page.getByTestId("tip-stackedTotal");
    await expect(tip).toContainText("Average of Revenue does not add up, so the top of a stack is no total.");
    await tip.getByRole("button", { name: "Switch to Bars" }).click();
    await expect(page.getByTestId("chart-summary")).toContainText(/^Bars: /);
    await expect(page.getByTestId("tip-stackedTotal")).toHaveCount(0);
    await page.goto(withView("data=sales&import=off", view("sum")));
    await expect(page.getByTestId("chart-summary")).toContainText(/^Stacked bars: /);
    await expect(page.getByTestId("tip-stackedTotal")).toHaveCount(0);
});

// which buttons each language shows at which width: toolbar-overflow.spec.js (issue #88: measured
// with the texts shown, so a shorter language keeps more buttons)
test("the toolbar keeps Undo next to Redo in English and German", async ({ page }) => {
    for (const width of [1100, 1440, 1920]) {
        await page.setViewportSize({ width, height: 900 });
        for (const lang of ["en", "de"]) {
            await page.goto(`?data=sales&lang=${lang}`);
            await expect(page.getByTestId("undo")).toBeVisible();
            const [undo, redo] = await Promise.all(["undo", "redo"].map((id) => page.getByTestId(id).boundingBox()));
            expect(Math.abs(undo.y - redo.y), `${lang} ${width}: Undo and Redo in one line`).toBeLessThan(2);
            expect(redo.x, `${lang} ${width}: Redo right after Undo`).toBeGreaterThan(undo.x);
        }
    }
});

test.describe("phone", () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test("a level of a field's menu shows its whole form, Back and the title in view", async ({ page }) => {
        await page.goto("?data=countries&preset=0");
        await page.locator('[data-testid="pivot-table"]').waitFor();
        if (await page.getByTestId("layout-summary").isVisible()) await page.getByTestId("layout-summary").click();
        await chipMenu(page, "Country", "top");
        await page.getByTestId("top-own").check();
        await page.getByTestId("top-count").focus();
        await expect(page.getByTestId("top-count")).toBeInViewport();
        await expect(page.getByTestId("top-by")).toBeInViewport();
        await expect(page.getByTestId("level-back")).toBeInViewport();
        await expect(page.getByTestId("level-title")).toHaveText("Country › Top items");
    });

    test("More is a sheet at the bottom of the window: every entry is reachable", async ({ page }) => {
        await page.goto("?data=sales");
        await page.getByTestId("more").click();
        const sheet = page.locator(".pk-popover.pk-sheet");
        await expect(sheet).toBeVisible();
        // after its slide-in: its bottom is the window's
        await expect.poll(async () => { const box = await sheet.boundingBox(); return Math.round(box.y + box.height); }).toBeLessThanOrEqual(845);
        const views = page.getByTestId("more-views");
        await views.scrollIntoViewIfNeeded();
        const v = await views.boundingBox();
        expect(v.y + v.height).toBeLessThanOrEqual(844 + 1);
        await views.click();
        await expect(page.getByTestId("copy-json")).toBeVisible();
    });

    test("row labels break between words, never inside one, and a value stays in view", async ({ page }) => {
        await page.goto("?data=sales");
        // one line each: the word is not cut in two
        for (const word of ["Central", "Switzerland"]) {
            const label = page.locator(".pk-table tbody th.pk-rowHeader .pk-th-text").filter({ hasText: new RegExp(`^${word}$`) }).first();
            await expect(label).toBeVisible();
            expect((await label.boundingBox()).height, word).toBeLessThan(26);
        }
        const visible = await page.evaluate(() => {
            const wrap = document.querySelector(".pk-table-wrap").getBoundingClientRect();
            return [...document.querySelectorAll(".pk-table tbody td")].filter((td) => td.textContent !== "" && td.getBoundingClientRect().right <= wrap.right + 0.5).length;
        });
        expect(visible).toBeGreaterThan(0);
    });
});

test("the filter of a date has no condition on the names; text has one, a number one on its label", async ({ page }) => {
    await page.goto("?data=sales");
    for (const [field, legend] of [["Month", null], ["Channel", "Only if the name…"], ["Units", "Only if the name…"]]) {
        await page.getByTestId(`field-menu-${field}`).click();
        await page.getByTestId(`field-filter-${field}`).click();
        await expect(page.getByTestId("filter-search")).toBeVisible();
        if (legend) {
            await expect(page.locator(".pk-condition legend")).toHaveText(legend);
        } else {
            await expect(page.locator(".pk-condition")).toHaveCount(0);
        }
        await page.keyboard.press("Escape");
        await page.keyboard.press("Escape");
        await expect(page.locator(".pk-filter")).toHaveCount(0);
    }
});

test.describe("the field list for the keyboard", () => {
    test("one stop of the Tab order; arrow keys between fields and their controls, Shift+F10 opens the menu", async ({ page, browserName }) => {
        test.skip(browserName === "webkit", "Safari's Tab skips buttons unless the user turns that on");
        await page.goto("?data=sales");
        // a named list that says its keys
        const list = page.getByRole("list", { name: "Fields" });
        await expect(list).toHaveAccessibleDescription(/Arrow keys up and down move between the fields/);
        await page.getByTestId("field-search").focus();
        await page.keyboard.press("Tab");
        const name = (field) => page.locator(`.pk-field[data-field="${field}"] .pk-field-name`);
        await expect(name("Region")).toBeFocused();
        // the next Tab leaves the list: one stop for all fields
        await page.keyboard.press("Tab");
        expect(await page.evaluate(() => Boolean(document.activeElement?.closest(".pk-field-list")))).toBe(false);
        await page.keyboard.press("Shift+Tab");
        await expect(name("Region")).toBeFocused();
        await page.keyboard.press("ArrowDown");
        await page.keyboard.press("ArrowDown");
        await expect(name("Product")).toBeFocused();
        await page.keyboard.press("End");
        await expect(name("Discount")).toBeFocused();
        await page.keyboard.press("Home");
        await page.keyboard.press("ArrowRight");
        await expect(page.getByTestId("field-menu-Region")).toBeFocused();
        await page.keyboard.press("ArrowLeft");
        await page.keyboard.press("ArrowLeft");
        await expect(page.locator('.pk-field[data-field="Region"] .pk-handle')).toBeFocused();
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("Shift+F10");
        await expect(page.getByRole("menu", { name: "Options for Region" })).toBeVisible();
        await expect(page.getByRole("menuitem", { name: "Add to Rows" })).toBeVisible();
        // the menu takes the focus a frame after it opens; an Escape before that leaves it on the name
        await expect(page.getByRole("menu", { name: "Options for Region" }).locator(":focus")).toHaveCount(1);
        await page.keyboard.press("Escape");
        // the focus goes back to the menu button, and Tab back into the list returns to it
        await expect(page.getByTestId("field-menu-Region")).toBeFocused();
        await page.getByTestId("field-search").focus();
        await page.keyboard.press("Tab");
        await expect(page.getByTestId("field-menu-Region")).toBeFocused();
        // Enter on a name adds the field to its zone
        await page.keyboard.press("ArrowDown");
        await page.keyboard.press("ArrowLeft");
        await page.keyboard.press("Enter");
        await expect.poll(() => chips(page, "rows")).toContain("Country");
    });

    test("a link before the field list skips to the toolbar", async ({ page, browserName }) => {
        test.skip(browserName === "webkit", "Safari's Tab skips buttons unless the user turns that on");
        await page.goto("?data=sales");
        await page.locator(".pk-root").focus();
        await page.keyboard.press("Tab");
        const skip = page.getByTestId("skip-to-toolbar");
        await expect(skip).toBeFocused();
        await expect(skip).toBeInViewport();
        await page.keyboard.press("Enter");
        // the toolbar's first button that takes the focus: Undo and Redo have nothing to do yet
        await expect(page.getByTestId("start-over")).toBeFocused();
    });
});

test("a date grouping is named in words: Month by month, Month nach Monat", async ({ page }) => {
    for (const [lang, name] of [["en", "Month by month"], ["de", "Month nach Monat"]]) {
        await page.goto(`?data=sales&empty&lang=${lang}`);
        await page.getByTestId("field-menu-Month").click();
        await page.locator(".pk-popover [data-pk-option]").nth(1).click();
        await expect.poll(() => chips(page, "cols")).toEqual([name]);
    }
});

test("a save closes the Views menu, the focus back on Views; the saved view is marked there, and the save tip goes", async ({ page }) => {
    await page.goto("?data=tickets");
    // five changes make the tip to save; the tips before it in the queue are dismissed
    for (let i = 0; i < 5; i++) await page.getByTestId("swap").click();
    for (let i = 0; i < 6 && !(await page.getByTestId("tip-saveTemplate").count()); i++) {
        await page.getByTestId("tips").locator(".pk-tip-x").first().click();
    }
    await expect(page.getByTestId("tip-saveTemplate")).toBeVisible();
    await page.getByTestId("tip-action-saveTemplate").click();
    await openSaveAs(page);
    await page.getByTestId("saved-view-name").fill("Mine");
    await page.getByTestId("saved-view-name").press("Enter");
    await expect(page.locator(".pk-toasts")).toContainText("View “Mine” saved");
    await expect(page.getByTestId("views")).toBeFocused();
    await toolbar(page, "views");
    await expect(page.getByTestId("saved-view-Mine")).toHaveAttribute("aria-current", "true");
    await expect(page.getByTestId("copy-link")).toBeVisible();
    // the name field starts empty again
    await openSaveAs(page);
    await expect(page.getByTestId("saved-view-name")).toHaveValue("");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("tip-saveTemplate")).toHaveCount(0);
});

test("a status note shows at the bottom of the window when the report reaches past it", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 600 });
    await page.goto("?data=sales&height=1400");
    await page.getByTestId("swap").click();
    await page.getByTestId("undo").click();
    const note = page.locator(".pk-toast").first();
    await expect(note).toContainText("Undone");
    await expect(note).toBeInViewport({ ratio: 1 });
    // the report's own end is far below
    expect((await page.locator(".pk-status").boundingBox()).y).toBeGreaterThan(600);
});

test("a long field name takes two lines and has the whole name as its title", async ({ page }) => {
    await page.goto("?data=endoflife");
    const label = page.locator('.pk-field[data-field="Active support until"] .pk-field-title');
    await expect(label).toHaveAttribute("title", "Active support until");
    const fits = await label.evaluate((el) => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1);
    expect(fits).toBe(true);
});

test.describe("touch", () => {
    test.use({ hasTouch: true, isMobile: true, viewport: { width: 820, height: 1180 } });

    test("on a touch screen the small controls are at least 44 px", async ({ page, browserName }) => {
        test.skip(browserName === "firefox", "Firefox has no mobile emulation");
        // a report high enough for its open zones
        await page.goto("?data=countries&height=1048");
        expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
        await expect(page.locator(".pk-chip-x").first()).toBeVisible();
        // the field list's controls have a hit area of that size instead (the next test)
        const small = () => page.locator(".pk-root :is(.pk-chip-x, .pk-info, .pk-field-menu, .pk-handle, .pk-tip-x)").evaluateAll((els) =>
            els.filter((e) => e.getClientRects().length && !e.closest(".pk-field")).map((e) => [e.className, Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height)]).filter(([, w, h]) => w < 44 || h < 44)
        );
        await expect.poll(small).toEqual([]);
        // on a phone the tip's x stays in the line of its text (a view without a notice, which would
        // take the tip's place on a phone)
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto("?data=sales");
        await expect(page.locator(".pk-root")).toHaveAttribute("data-pk-size", "narrow");
        const tip = page.locator(".pk-tip:not(.pk-notice)").first();
        await expect(tip).toBeVisible();
        // once the layout has settled: the x overlaps the text's line, it does not sit below it
        await expect.poll(async () => {
            const [text, x] = await Promise.all([tip.locator(".pk-tip-text").boundingBox(), tip.locator(".pk-tip-x").boundingBox()]);
            return x.y < text.y + text.height && x.y + x.height > text.y;
        }).toBe(true);
    });

    test("the field list keeps its desktop rows; its name, grip, i and menu get a 44 px high hit area that stays in their row", async ({ page, browserName }) => {
        test.skip(browserName === "firefox", "Firefox has no mobile emulation");
        // an iPad in landscape, as PowerShell Universal shows it
        await page.setViewportSize({ width: 1180, height: 820 });
        await page.goto("?data=weather&preset=0");
        expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
        await page.locator('.pk-field[data-field="Sunshine h"]').evaluate((el) => el.scrollIntoView({ block: "center" }));
        const result = await page.evaluate(() => {
            const list = document.querySelector(".pk-root .pk-field-list").getBoundingClientRect();
            // the rows the list shows whole, with room for their hit area (a row at its scrolled edge is cut)
            const rows = [...document.querySelector(".pk-root").querySelectorAll(".pk-field")].filter((li) => {
                const b = li.getBoundingClientRect();
                return b.top - 4 >= list.top && b.bottom + 4 <= Math.min(list.bottom, innerHeight);
            });
            const out = { fields: rows.map((li) => li.dataset.field), heights: [], twoLines: [], short: [], stolen: [] };
            for (const li of rows) {
                const box = li.getBoundingClientRect();
                out.heights.push(Math.round(box.height));
                const title = li.querySelector(".pk-field-title");
                if (title.getBoundingClientRect().height > parseFloat(getComputedStyle(title).lineHeight) * 1.5) out.twoLines.push(li.dataset.field);
                for (const control of li.querySelectorAll(":scope > :is(.pk-handle, .pk-info, .pk-field-menu, .pk-field-name)")) {
                    const c = control.getBoundingClientRect();
                    const x = c.x + c.width / 2;
                    const mid = c.y + c.height / 2;
                    // 44 px high: a tap 21 px above and below its middle still reaches it
                    for (const y of [mid - 21, mid + 21]) {
                        if (!control.contains(document.elementFromPoint(x, y))) out.short.push(`${li.dataset.field} ${control.className}`);
                    }
                }
                // every tap inside a row reaches that row, never a control of the one above or below
                for (let y = box.top + 1; y < box.bottom; y += 3) {
                    for (let x = box.left + 2; x < box.right; x += 4) {
                        const hit = document.elementFromPoint(x, y)?.closest(".pk-field");
                        if (hit && hit !== li) out.stolen.push(`${li.dataset.field} at ${Math.round(x)},${Math.round(y)}`);
                    }
                }
            }
            return out;
        });
        // as on a desktop: rows of the same height, a short name such as "Sunshine h" on one line
        expect(result.fields).toContain("Sunshine h");
        expect(Math.max(...result.heights)).toBeLessThan(40);
        expect(result.twoLines).toEqual([]);
        expect(result.short).toEqual([]);
        expect(result.stolen).toEqual([]);
    });

    test("on a touch phone the Fields drawer says a long press drags, and the grip takes a tap 22 px to its left and right (#1291)", async ({ page, browserName }) => {
        test.skip(browserName === "firefox", "Firefox has no mobile emulation");
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto("?data=tickets&lang=en");
        await page.getByTestId("show-fields").click();
        await expect(page.locator(".pk-layout")).toHaveClass(/\bpk-drawer-open\b/);
        await animationsSettled(page);
        // one hint, the one for a finger, in place of the generic one
        const hints = page.locator(".pk-panel > .pk-hint");
        await expect(hints.filter({ visible: true })).toHaveText([TEXTS.fieldsTouchHint]);
        // every grip the list shows whole: a tap 22 px left and right of its middle lands on it, not
        // on the panel beside the list (the list once cut its hit area on the left)
        const missed = await page.evaluate(() => {
            const list = document.querySelector(".pk-root .pk-field-list").getBoundingClientRect();
            const out = [];
            for (const grip of document.querySelectorAll(".pk-root .pk-field .pk-handle")) {
                const g = grip.getBoundingClientRect();
                const y = g.y + g.height / 2;
                if (y - 22 < list.top || y + 22 > Math.min(list.bottom, innerHeight)) continue;
                for (const x of [g.x + g.width / 2 - 22, g.x + g.width / 2 + 22]) {
                    if (!grip.contains(document.elementFromPoint(x, y))) out.push(`${grip.closest(".pk-field").dataset.field} at ${Math.round(x)}: ${document.elementFromPoint(x, y)?.className}`);
                }
            }
            return out;
        });
        expect(missed).toEqual([]);
    });

    test("on a phone the rows of a menu's levels and their Back row are at least 44 px high (#582)", async ({ page, browserName }) => {
        test.skip(browserName === "firefox", "Firefox has no mobile emulation");
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto("?data=sales&preset=1");
        expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
        /** The visible rows and Back buttons of the open levels lower than 44 px: [text, height]. */
        const short = (menu) => menu.locator(".pk-levels :is(.pk-option, .pk-level-back)").evaluateAll((els) =>
            els.filter((e) => e.getClientRects().length).map((e) => [e.textContent.trim() || e.getAttribute("aria-label"), Math.round(e.getBoundingClientRect().height)]).filter(([, h]) => h < 44)
        );
        // the chart's Display levels, each opened and left with a tap
        await page.getByTestId("show-chart").tap();
        await page.getByTestId("view-settings").tap();
        const menu = page.locator(".pk-chart-menu");
        const topics = await menu.locator("[data-pk-level]").evaluateAll((els) => els.map((el) => el.dataset.testid.replace(/^topic-/, "")));
        expect(topics).toContain("legend");
        expect(await short(menu)).toEqual([]);
        for (const topic of topics) {
            await menu.getByTestId(`topic-${topic}`).tap();
            // the level by its topic: "level-title" is also the test id of a level's heading
            await expect(menu.locator(`.pk-levels[data-level="${topic}"]`)).toBeVisible();
            await expect(menu.getByTestId("level-back")).toBeVisible();
            expect({ topic, short: await short(menu) }).toEqual({ topic, short: [] });
            await menu.getByTestId("level-back").tap();
            await expect(menu.getByTestId(`topic-${topic}`)).toBeVisible();
        }
        // a field's menu: its first level and a level of choices
        await page.keyboard.press("Escape");
        await expect(menu).toHaveCount(0);
        await openZones(page);
        await page.getByTestId("chip-menu-Category").tap();
        const chip = page.locator(".pk-chip-menu");
        await expect(chip.locator(".pk-levels")).toBeVisible();
        expect(await short(chip)).toEqual([]);
        await chip.getByTestId("topic-top").tap();
        await expect(chip.getByTestId("level-top")).toBeVisible();
        expect(await short(chip)).toEqual([]);
    });
});

test("with a mouse the Fields drawer and the list keep their generic hint (#1291)", async ({ page }) => {
    // a narrow report with a mouse: the drawer, without the touch screen's line
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("?data=tickets&lang=en");
    await page.getByTestId("show-fields").click();
    await expect(page.locator(".pk-layout")).toHaveClass(/\bpk-drawer-open\b/);
    await expect(page.getByTestId("fields-touch-hint")).toBeHidden();
    await expect(page.locator(".pk-panel > .pk-hint").filter({ visible: true })).toHaveText([TEXTS.fieldsHint]);
    // a desktop: the open list has none at all
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("?data=tickets&lang=en");
    await page.getByTestId("field-list").waitFor();
    await expect(page.getByTestId("fields-touch-hint")).toHaveCount(0);
});
