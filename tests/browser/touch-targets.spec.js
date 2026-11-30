// A phone (390 px, touch): every control of the report takes a tap 44 px across (WCAG 2.5.5), in the
// states a person reaches: the report, the zones open, a field's menu and its Filter level, More,
// Export, Data, the help, the field list and the chart. A control is big enough when a tap 21 px from its
// middle, up, down, left and right, still lands on it: its own box, or a hit area over it. Each
// control is scrolled into view first, so one below the fold counts too; one the report cuts off or a
// panel covers is out of reach and not judged. A row's fold arrow takes
// 44 px across and its row's height, so it never takes a tap meant for the next row. The field
// list's rows have their own test (review.spec.js): they keep their desktop rows with hit areas.
// A link inside a sentence ("Learn more") keeps the text's size, as WCAG 2.5.5 allows.
import { expect, test } from "./fixtures.js";

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

/** The controls a tap misses 21 px from their middle, with their test id or name, size and what the tap hit instead. */
const missed = (page) =>
    page.evaluate(async () => {
        // a chip pops in, a menu fades in: judge them at their size
        const ends = document.getAnimations().filter((a) => a.playState === "running" && a.effect?.getComputedTiming().iterations !== Infinity);
        await Promise.all(ends.map((a) => a.finished.catch(() => {})));
        const out = [];
        const controls = document.querySelectorAll(":is(.pk-root, .pk-layer) :is(button, [role=tab], [role^=menuitem], a[href], input:not([type=hidden]), select, summary)");
        for (const el of controls) {
            // not on screen at all: a closed drawer or menu, a part for screen readers only
            if (!el.getClientRects().length || el.closest(".pk-field, [inert], [aria-hidden=true], .pk-sr") || getComputedStyle(el).visibility === "hidden") {
                continue;
            }
            el.scrollIntoView({ block: "center", inline: "nearest" });
            // a header the table's sticky first column covers (the row headers stay while the table
            // scrolls) comes out beside it, as a person scrolls it there
            const sticky = el.closest("table")?.querySelector("thead th.pk-sticky");
            if (sticky && !el.closest(".pk-sticky")) {
                const edge = sticky.getBoundingClientRect().right;
                const left = el.getBoundingClientRect().left;
                if (left < edge + 22) {
                    el.closest(".pk-table-wrap")?.scrollBy({ left: left - edge - 22 });
                }
            }
            // likewise a control in a row the table's sticky header covers: a table too low to centre
            // the row below its header (on a phone the buttons beside the tabs can take a line of its
            // height, #706) scrolls it out below it, as a person does. The header's cells
            // stick, not the header, so its foot is their lowest edge
            const head = el.closest("tbody") ? [...el.closest("table").querySelectorAll("thead :is(th, td)")] : [];
            if (head.length) {
                const foot = Math.max(...head.map((c) => c.getBoundingClientRect().bottom));
                // the highest point the tap tries: the row's top, or 21 px above the control's middle
                const own = el.getBoundingClientRect();
                const top = Math.min(el.closest("tr").getBoundingClientRect().top, own.top + own.height / 2 - 21);
                if (top < foot + 2) {
                    el.closest(".pk-table-wrap")?.scrollBy({ top: top - foot - 2 });
                }
            }
            const box = el.getBoundingClientRect();
            const x = box.left + box.width / 2;
            const y = box.top + box.height / 2;
            // out of reach where it is: below the report's own edge, under a part that is no control,
            // or under an open menu or the field list. Under another control's hit area in its own layer it counts as missed.
            const atCentre = x >= 0 && y >= 0 && x <= innerWidth && y <= innerHeight ? document.elementFromPoint(x, y) : null;
            const layer = (node) => node.closest(".pk-popover, .pk-scrim, .pk-panel");
            if (!atCentre || (!el.contains(atCentre) && (!atCentre.closest("button, [role=tab], [role^=menuitem], a[href], input, select, summary") || layer(atCentre) !== layer(el)))) {
                continue;
            }
            const owns = ([px, py]) => {
                const hit = document.elementFromPoint(px, py);
                // a text field's frame (its search row, its label) focuses it
                return hit && (el.contains(hit) || (hit.contains(el) && hit.matches(".pk-search, label")));
            };
            // a row's fold chevron: 44 px wide from its left (the table's edge is there), as high as its row
            const row = el.matches(".pk-toggle") ? el.closest("tr").getBoundingClientRect() : null;
            const points = row ? [[box.left + 1, y], [box.left + 43, y], [x, row.top + 2], [x, row.bottom - 2]] : [[x, y - 21], [x, y + 21], [x - 21, y], [x + 21, y]];
            if (!points.every(owns)) {
                const where = points.filter((p) => !owns(p)).map(([px, py]) => document.elementFromPoint(px, py)?.className ?? "none");
                out.push(`${el.getAttribute("data-testid") ?? el.getAttribute("aria-label") ?? el.textContent.trim().slice(0, 24)} ${Math.round(box.width)}x${Math.round(box.height)} (${where.join(", ")})`);
            }
        }
        scrollTo(0, 0);
        return [...new Set(out)];
    });

/** Closes what is open and waits until no popover is left. */
async function closeAll(page) {
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(page.locator(".pk-popover")).toHaveCount(0);
}

test("every control of the report takes a 44 px tap on a phone", async ({ page, browserName }) => {
    test.skip(browserName === "firefox", "Firefox has no mobile emulation");
    await page.goto("?data=sales");
    await expect(page.locator(".pk-root")).toHaveAttribute("data-pk-size", "narrow");
    expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
    await expect(page.locator(".pk-table")).toBeVisible();
    expect(await missed(page), "the report").toEqual([]);
    await page.getByTestId("layout-summary").click();
    await expect(page.locator('[data-testid^="chip-menu-"]').first()).toBeVisible();
    expect(await missed(page), "the zones open").toEqual([]);
    // a field's menu and its Filter level with both sections open
    await page.getByTestId("chip-menu-Region").click();
    await expect(page.locator(".pk-chip-menu")).toBeVisible();
    expect(await missed(page), "a field's menu").toEqual([]);
    await page.locator(".pk-chip-menu").getByTestId("topic-filter").click();
    await expect(page.locator(".pk-chip-menu").getByTestId("level-filter")).toBeVisible();
    const rules = page.locator(".pk-chip-menu").getByTestId("section-rules");
    if ((await rules.getAttribute("aria-expanded")) !== "true") await rules.click();
    // a rule on the total, with its comparison and its number
    await page.locator(".pk-chip-menu").getByTestId("rule-add-total").click();
    await expect(page.locator(".pk-chip-menu").getByTestId("value-filter-op")).toBeVisible();
    expect(await missed(page), "the Filter level").toEqual([]);
    await closeAll(page);
    // the help's list too (#919): its button is its "?" alone on a phone, with a finger's target
    for (const menu of ["more", "export", "data", "help"]) {
        // a narrow toolbar keeps Data in More
        if (await page.getByTestId(menu).isVisible()) {
            await page.getByTestId(menu).click();
        } else {
            await page.getByTestId("more").click();
            await page.getByTestId(`more-${menu}`).click();
        }
        await expect(page.locator(".pk-popover").first()).toBeVisible();
        expect(await missed(page), menu).toEqual([]);
        await closeAll(page);
    }
    await page.getByTestId("show-fields").click();
    await expect(page.locator(".pk-field").first()).toBeVisible();
    expect(await missed(page), "the field list").toEqual([]);
    await page.keyboard.press("Escape");
    // the zones folded again, so the tabs are in the window
    await page.getByTestId("layout-summary").click();
    await page.getByTestId("show-chart").click();
    await expect(page.locator(".pk-chart canvas").first()).toBeVisible();
    expect(await missed(page), "the chart").toEqual([]);
});
