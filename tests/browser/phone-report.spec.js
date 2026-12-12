// The report on a phone (390 and 360 px, touch), as a person first sees it: the table's headers wrap
// between words, never inside one ("Categor" over "y", "Populatio" over "n"), in English and German.
// And a field dragged from the Fields drawer lands in the zone the finger aimed at, while a finger
// can still scroll the field list on a touch tablet (#1290).
import { TEXTS, animationsSettled, expect, test, textOf } from "./fixtures.js";

test.use({ hasTouch: true, isMobile: true });

/** The words of the table's headers that break across two lines. */
const brokenWords = (page) =>
    page.locator(".pk-table thead").evaluate((head) => {
        const out = [];
        for (const label of head.querySelectorAll(".pk-th-text")) {
            const walker = document.createTreeWalker(label, NodeFilter.SHOW_TEXT);
            for (let node = walker.nextNode(); node; node = walker.nextNode()) {
                for (const m of node.data.matchAll(/\S+/g)) {
                    const range = document.createRange();
                    range.setStart(node, m.index);
                    range.setEnd(node, m.index + m[0].length);
                    const tops = new Set([...range.getClientRects()].map((r) => Math.round(r.top)));
                    if (tops.size > 1) out.push(m[0]);
                }
            }
        }
        return out;
    });

const CASES = ["sales", "countries"].flatMap((data) => [390, 360].flatMap((width) => ["en", "de"].map((lang) => ({ data, width, lang }))));

for (const { data, width, lang } of CASES) {
    test(`${data}, ${width} px, ${lang}: the table's headers break between words only`, async ({ page, browserName }) => {
        test.skip(browserName === "firefox", "Firefox has no mobile emulation");
        await page.setViewportSize({ width, height: 844 });
        await page.goto(`?data=${data}&lang=${lang}`);
        await expect(page.locator(".pk-table")).toBeVisible();
        await expect(page.locator(".pk-root")).toHaveAttribute("data-pk-size", "narrow");
        expect(await brokenWords(page)).toEqual([]);
    });
}

test("a field long-pressed in the Fields drawer drops into the zone the finger aims at, and the page scrolls only at its edge (#1290)", async ({ page, browserName }) => {
    // touch events through the DevTools protocol, which only Chromium has here
    test.skip(browserName !== "chromium", "touch sequence through CDP");
    await page.setViewportSize({ width: 390, height: 664 });
    await page.goto("?data=tickets&lang=en");
    await page.locator('[data-testid="pivot-table"]').waitFor();
    await page.getByTestId("show-fields").click();
    await expect(page.locator(".pk-layout")).toHaveClass(/\bpk-drawer-open\b/);
    await animationsSettled(page);
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, p) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: p ? [{ x: p.x, y: p.y }] : [] });
    const moveTo = async (from, to) => {
        for (let i = 1; i <= 10; i++) {
            await touch("touchMove", { x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 });
        }
    };
    const status = page.getByTestId("drag-status");
    // Status sits low in the drawer: the finger rests in the lower part of the screen
    const grip = await page.locator('.pk-field[data-field="Status"] .pk-handle').boundingBox();
    const from = { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2 };
    await touch("touchStart", from);
    // a long press: longer than the touch sensor's delay
    await page.waitForTimeout(600);
    await touch("touchMove", { x: from.x + 3, y: from.y + 3 });
    // the drawer closes, the zones open: the finger goes to Columns where it shows now, and stays
    const cols = page.locator('[data-zone="cols"]');
    await expect(cols).toBeVisible();
    const box = await cols.boundingBox();
    const aim = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await moveTo({ x: from.x + 3, y: from.y + 3 }, aim);
    await expect(status).toHaveText(textOf("dragOverEnd", { field: "Status", zone: TEXTS.zones.cols }));
    // nothing happens for a while: the page does not scroll another zone under the finger
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await touch("touchEnd");
    await expect(status).toHaveText(textOf("dragEndEnd", { field: "Status", zone: TEXTS.zones.cols }));
    // right at the screen's edge the finger still scrolls the page, to a zone below it
    await page.getByTestId("show-fields").click();
    await expect(page.locator(".pk-layout")).toHaveClass(/\bpk-drawer-open\b/);
    await animationsSettled(page);
    // the drawer's first field, at its top
    const first = await page.locator(".pk-field .pk-handle").first().boundingBox();
    const start = { x: first.x + first.width / 2, y: first.y + first.height / 2 };
    await touch("touchStart", start);
    // a long press, as above
    await page.waitForTimeout(600);
    const edge = { x: 195, y: 664 - 6 };
    await moveTo(start, edge);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
    await touch("touchEnd");
});

test("a long press on a field at the bottom edge of the screen does not scroll the page until the finger moves (#1290)", async ({ page, browserName }) => {
    // touch events through the DevTools protocol, which only Chromium has here
    test.skip(browserName !== "chromium", "touch sequence through CDP");
    await page.setViewportSize({ width: 390, height: 664 });
    await page.goto("?data=tickets&lang=en");
    await page.locator('[data-testid="pivot-table"]').waitFor();
    await page.getByTestId("show-fields").click();
    await expect(page.locator(".pk-layout")).toHaveClass(/\bpk-drawer-open\b/);
    await animationsSettled(page);
    // a field whose grip is in the screen's lowest 40 px, where a moving finger scrolls the page
    const low = await page.locator(".pk-field .pk-handle").evaluateAll((grips) =>
        grips.map((g) => g.getBoundingClientRect()).map((r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 })).find((p) => p.y > innerHeight - 40 && p.y < innerHeight)
    );
    expect(low, "a grip at the screen's bottom edge").toBeTruthy();
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, p) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: p ? [{ x: p.x, y: p.y }] : [] });
    await touch("touchStart", low);
    // a long press: longer than the touch sensor's delay
    await page.waitForTimeout(600);
    await touch("touchMove", { x: low.x + 2, y: low.y + 2 });
    await expect(page.locator(".pk-overlay")).toHaveCount(1);
    // nothing happens for a while: the finger rests, the page stays
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await touch("touchEnd");
});

// Guards the list's 32 px strip against a plain 5 % for every scroller, which left this finger 20 px
// short of the list's strip. The code before #1290 passes it too (its 15 % reaches it): the drawer
// tests above guard against that.
test("on a touch tablet a finger at the field list's lower edge scrolls the list while it drags a field (#1290)", async ({ page, browserName }) => {
    // touch events through the DevTools protocol, which only Chromium has here
    test.skip(browserName !== "chromium", "touch sequence through CDP");
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto("?data=tickets&lang=en");
    await page.locator('[data-testid="pivot-table"]').waitFor();
    const list = page.getByTestId("field-list");
    const box = await list.boundingBox();
    const sizes = await list.evaluate((el) => ({ scroll: el.scrollHeight, client: el.clientHeight }));
    expect(sizes.scroll, "a field list that scrolls").toBeGreaterThan(sizes.client);
    expect(box.height * 0.05, "24 px is more than the page's 5 % of this list").toBeLessThan(24);
    expect(box.y + box.height, "the list ends on the screen").toBeLessThan(768 - 24);
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, p) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: p ? [{ x: p.x, y: p.y }] : [] });
    const grip = await page.locator(".pk-field .pk-handle").first().boundingBox();
    const from = { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2 };
    await touch("touchStart", from);
    // a long press: longer than the touch sensor's delay
    await page.waitForTimeout(600);
    // down to 24 px above the list's lower edge: more than 5 % of the list, within a finger's strip
    const to = { x: from.x, y: box.y + box.height - 24 };
    for (let i = 1; i <= 10; i++) {
        await touch("touchMove", { x: from.x, y: from.y + ((to.y - from.y) * i) / 10 });
    }
    await expect(page.locator(".pk-overlay")).toHaveCount(1);
    await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await touch("touchEnd");
});

test("a finger over a short list low on the screen scrolls the list at its edge, never the page beyond 5 % (#1290)", async ({ page, browserName }) => {
    // touch events through the DevTools protocol, which only Chromium has here
    test.skip(browserName !== "chromium", "touch sequence through CDP");
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto("?data=tickets&lang=en");
    await page.locator('[data-testid="pivot-table"]').waitFor();
    // a field list of 200 px low on the screen, on a page that can scroll: the list's strip of 32 px is
    // 16 % of it, which as the page's threshold would scroll the page within 123 px of its edge
    await page.addStyleTag({ content: "body { padding-bottom: 1200px } .pk-field-list { flex: none; height: 200px } .pk-panel-head { margin-top: 190px }" });
    const list = page.getByTestId("field-list");
    await expect.poll(() => list.evaluate((el) => el.getBoundingClientRect().height)).toBe(200);
    const box = await list.boundingBox();
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, p) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: p ? [{ x: p.x, y: p.y }] : [] });
    const grip = await page.locator(".pk-field .pk-handle").first().boundingBox();
    const from = { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2 };
    const moveTo = async (a, b) => {
        for (let i = 1; i <= 10; i++) {
            await touch("touchMove", { x: a.x, y: a.y + ((b.y - a.y) * i) / 10 });
        }
    };
    await touch("touchStart", from);
    // a long press: longer than the touch sensor's delay
    await page.waitForTimeout(600);
    // in the list, 50 px above its lower edge and about 100 px above the screen's: nothing scrolls
    const inside = { x: from.x, y: box.y + box.height - 50 };
    await moveTo(from, inside);
    await expect(page.locator(".pk-overlay")).toHaveCount(1);
    // nothing happens for a while: the finger rests in the list and the page does not scroll
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    expect(await list.evaluate((el) => el.scrollTop)).toBe(0);
    // in its strip: the list scrolls, the page stays
    await moveTo(inside, { x: from.x, y: box.y + box.height - 16 });
    await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await touch("touchEnd");
});
