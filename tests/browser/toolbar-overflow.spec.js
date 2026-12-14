// Which toolbar buttons are in the toolbar and which in More, in English and German, at the desktop
// widths of issue #88 with the field list open and folded, without and with the Data button
// (allowImport, on in the playground unless ?import=off): a button moves into More only when the
// room left in the toolbar cannot hold it (measured with the texts shown), More is always there, and
// the toolbar stays on one line while one line holds the rest, its last buttons at its right end; two
// lines only where even with every button in More it does not fit (#1413). Before any button moves, the help's "How do I…?" shows its "?" alone,
// and only when its text does not fit (#919); after every button moved, Undo and Redo show their icons
// alone where that keeps the toolbar on one line (#1429). Table, Chart and their settings are on the result, not here (#580).
import { expect, pinFont, test, textOf, toolbar } from "./fixtures.js";
import { fileOf, pickThroughMenu } from "./import-helpers.js";

const WIDTHS = [1000, 1280, 1440, 1920];
/** The buttons that can move, by the test id of their button and of their row in More. */
const BUTTONS = { "start-over": "more-start-over", views: "more-views" };
/** The same with the Data button. */
const WITH_DATA = { ...BUTTONS, data: "more-data" };

/** Waits until the report has its data and its toolbar has settled (it measures after the fonts). */
async function settled(page) {
    await page.locator('[data-testid="pivot-table"], [data-testid="pivot-chart"], [data-testid="empty-state"]').first().waitFor();
    await page.evaluate(() => document.fonts.ready.then(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))));
}

/**
 * The width each movable button takes in the toolbar and the gap after it: read with every button in
 * the toolbar (a window 2560 px wide).
 */
async function buttonSizes(page, lang, query = "") {
    await page.setViewportSize({ width: 2560, height: 900 });
    await page.goto(`?data=sales&lang=${lang}${query}`);
    await settled(page);
    return page.locator(".pk-toolbar").evaluate((bar) => {
        const width = (id) => bar.querySelector(`[data-testid="${id}"]`).getBoundingClientRect().width;
        return {
            gap: parseFloat(getComputedStyle(bar).columnGap),
            widths: Object.fromEntries(["start-over", "views", "data", "help"].filter((id) => bar.querySelector(`[data-testid="${id}"]`)).map((id) => [id, width(id)]))
        };
    });
}

/** What the toolbar shows: the movable buttons in it, those in More, the free room, More's width. */
async function toolbarState(page, MOVABLE = BUTTONS) {
    const state = await page.locator(".pk-toolbar").evaluate((bar, movable) => {
        const shown = Object.keys(movable).filter((id) => bar.querySelector(`[data-testid="${id}"]`));
        // the middle of every part of the toolbar: one line when they all sit at the same height
        const middles = [...bar.children].filter((e) => e.getClientRects().length && !e.classList.contains("pk-grow")).map((e) => {
            const r = e.getBoundingClientRect();
            return r.top + r.height / 2;
        });
        const help = bar.querySelector('[data-testid="help"]');
        return {
            shown,
            // the help's button with its text, or its "?" alone (then its width)
            helpShort: help.querySelector(".pk-btn-text") ? null : help.getBoundingClientRect().width,
            free: bar.querySelector(".pk-grow").getBoundingClientRect().width,
            more: bar.querySelector('[data-testid="more"]')?.getBoundingClientRect().width ?? 0,
            oneLine: Math.max(...middles) - Math.min(...middles) < 4 && bar.scrollWidth <= bar.clientWidth + 1
        };
    }, MOVABLE);
    // More is always there, Help its first entry
    expect(state.more).toBeGreaterThan(0);
    await page.getByTestId("more").click();
    const inMore = await page.locator(".pk-popover [data-testid^='more-']").evaluateAll((els) => els.map((e) => e.dataset.testid));
    await page.keyboard.press("Escape");
    expect(inMore[0]).toBe("more-help");
    return { ...state, inMore };
}

for (const [lang, query, MOVABLE] of [["en", "&import=off", BUTTONS], ["de", "&import=off", BUTTONS], ["en", "", WITH_DATA], ["de", "", WITH_DATA]]) {
    test(`${lang}${query ? ", with Data" : ""}: a button moves into More only when the room left cannot hold it`, async ({ page }) => {
        test.slow();
        const sizes = await buttonSizes(page, lang, query);
        const seen = {};
        const seenShort = {};
        for (const width of WIDTHS) {
            for (const fields of ["open", "folded"]) {
                await page.setViewportSize({ width, height: 900 });
                await page.goto(`?data=sales&lang=${lang}${query}`);
                await settled(page);
                // the field list keeps its state in the browser: set it either way
                const toggle = page.getByTestId(fields === "folded" ? "collapse-fields" : "expand-fields");
                if (await toggle.count()) {
                    await toggle.click();
                    await settled(page);
                }
                const at = `${width} px, field list ${fields}`;
                const s = await toolbarState(page, MOVABLE);
                seen[at] = s.shown;
                const hidden = Object.keys(MOVABLE).filter((id) => !s.shown.includes(id));
                // one line, unless even with every button in More it does not fit (then it wraps)
                expect(s.oneLine || s.shown.length === 0, `${at}: one line`).toBe(true);
                // every button is either in the toolbar or in More
                for (const id of hidden) expect(s.inMore, `${at}: ${id} in More`).toContain(MOVABLE[id]);
                // a button moved only after the help showed its "?" alone, which it does only when its
                // text does not fit beside every button
                if (hidden.length) expect(s.helpShort, `${at}: the help short first`).not.toBeNull();
                const back = hidden.reduce((n, id) => n + sizes.widths[id] + sizes.gap, 0);
                if (s.helpShort !== null) expect(s.free + s.helpShort - back, `${at}: the help's text would fit`).toBeLessThan(sizes.widths.help + 12);
                seenShort[at] = s.helpShort !== null;
                // the room left: the free room (More stays either way)
                const room = s.free;
                for (const id of hidden) {
                    const need = sizes.widths[id] + sizes.gap;
                    // the toolbar keeps one px per part for rounding (text widths are fractional): at
                    // most one per part of a toolbar of up to 12 parts
                    expect(room, `${at}: ${id} (${Math.round(need)} px) would fit in ${Math.round(room)} px`).toBeLessThan(need + 12);
                }
            }
        }
        // the cases of issue #88 and #580: from 1280 px on, every button stays, in both languages,
        // with the field list open or folded
        for (const width of [1280, 1440, 1920]) {
            for (const fields of ["open", "folded"]) expect(seen[`${width} px, field list ${fields}`], `${width} px, ${fields}`).toEqual(Object.keys(MOVABLE));
        }
        // German with the Data button at 1280 px and the field list open: the help shows its "?" alone,
        // and that is all that gives way (#919); at 1920 px it has its text
        if (lang === "de" && MOVABLE === WITH_DATA) expect(seenShort["1280 px, field list open"]).toBe(true);
        expect(seenShort["1920 px, field list open"]).toBe(false);
        // Views is the last to go: wherever any button besides it shows, Views does too; Data goes
        // before Start over (OVERFLOW_ORDER). A button earlier in the order stays without a later one
        // only where it is the narrower one: the room left holds it, not the later one (overflow.js:
        // a button that fits stays; at 1000 px, beside the help's "?", #919)
        for (const [at, shown] of Object.entries(seen)) {
            if (!shown.includes("views")) for (const id of shown) expect(sizes.widths[id], `${at}: ${id} without Views`).toBeLessThan(sizes.widths.views);
            if (MOVABLE === WITH_DATA && shown.includes("data") && !shown.includes("start-over")) expect(sizes.widths.data, `${at}: Data without Start over`).toBeLessThan(sizes.widths["start-over"]);
        }
    });
}

test("showing the chart and picking another chart type never moves a toolbar button", async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 900 });
    await page.goto("?data=sales&lang=de");
    await settled(page);
    const before = (await toolbarState(page, WITH_DATA)).shown;
    await page.getByTestId("show-chart").click();
    await page.getByTestId("view-settings").click();
    await page.getByTestId("chart-horizontal").click();
    await expect(page.getByTestId("chart-summary")).toContainText(/^Liegende Balken/);
    await settled(page);
    expect((await toolbarState(page, WITH_DATA)).shown).toEqual(before);
});

/** Whether the toolbar is on one line, the help's button where it ends, and how far from the toolbar's end (px). */
function helpAtEnd(page) {
    return page.locator(".pk-toolbar").evaluate((bar) => {
        const style = getComputedStyle(bar);
        const middles = [...bar.children].filter((e) => e.getClientRects().length && !e.classList.contains("pk-grow")).map((e) => {
            const r = e.getBoundingClientRect();
            return r.top + r.height / 2;
        });
        const help = bar.querySelector('[data-testid="help"]');
        const end = bar.getBoundingClientRect().right - parseFloat(style.paddingRight) - parseFloat(style.borderRightWidth);
        return {
            moved: Number(bar.dataset.overflow),
            helpShort: !help.querySelector(".pk-btn-text"),
            // Undo and Redo with their icons alone, and the room they take so
            bare: ["undo", "redo"].map((id) => !bar.querySelector(`[data-testid="${id}"] .pk-btn-text`)),
            bareWidth: ["undo", "redo"].reduce((n, id) => n + bar.querySelector(`[data-testid="${id}"]`).getBoundingClientRect().width, 0),
            // either way: a help's button past the end is as wrong as one short of it
            fromEnd: Math.abs(end - help.getBoundingClientRect().right),
            // the room left on one line, and the least a view's name takes there (4em and the gap)
            free: bar.querySelector(".pk-grow").getBoundingClientRect().width,
            nameLeast: 4 * parseFloat(style.fontSize) + parseFloat(style.columnGap),
            fits: bar.scrollWidth <= bar.clientWidth + 1,
            oneLine: Math.max(...middles) - Math.min(...middles) < 4 && bar.scrollWidth <= bar.clientWidth + 1
        };
    });
}

/** The playground in English at a window wider than the search starts, its font pinned: the toolbar decides on the first resize. */
async function openWide(page) {
    await page.setViewportSize({ width: 1200, height: 900 });
    await page.goto("?data=sales&lang=en");
    await pinFont(page);
    await settled(page);
}

/** Saves the view as "Mine": its name shows in the toolbar. */
async function saveView(page) {
    await toolbar(page, "views");
    await page.getByTestId("save-as").click();
    await page.getByTestId("saved-view-name").fill("Mine");
    await page.getByTestId("saved-view-name").press("Enter");
    await expect(page.getByTestId("view-name")).toBeVisible();
    await page.keyboard.press("Escape");
    await settled(page);
}

/** Checks the toolbar is on one line with the help's button at its right end. */
function atEnd(s, where) {
    expect(s.oneLine, `${where}: one line`).toBe(true);
    expect(s.fromEnd, `${where}: the help's button at the right end`).toBeLessThan(2);
}

/**
 * Narrows the window (the texts' widths differ between machines) and checks every width at which Data,
 * Start over and Views are all in More, the help shows its "?" alone and one line is enough: the
 * widest such window, with the room left there, and the narrowest one before two lines. 8 px steps:
 * narrower than any part of the toolbar and than a view's name at its least (4em), so the tightest
 * width leaves less room than a name takes.
 */
async function oneLineWidths(page) {
    let widest = null;
    let tightest = null;
    for (let width = 1000; width >= 300; width -= 8) {
        await page.setViewportSize({ width, height: 900 });
        await settled(page);
        const s = await helpAtEnd(page);
        if (s.moved !== Object.keys(WITH_DATA).length || !s.helpShort) continue;
        if (!s.oneLine) break;
        atEnd(s, `${width} px`);
        widest ??= { width, free: s.free };
        tightest = width;
    }
    expect(widest, "a width with every button in More").not.toBeNull();
    return { widest, tightest };
}

/** Sets the window's width and waits for the toolbar. */
async function widthOf(page, width) {
    await page.setViewportSize({ width, height: 900 });
    await settled(page);
}

test("with every button in More and one line enough, the help's button stays at the right end; two lines only where one is not enough (#1413)", async ({ page }) => {
    test.slow();
    await openWide(page);
    const { widest } = await oneLineWidths(page);
    await widthOf(page, 390);
    expect((await helpAtEnd(page)).oneLine, "390 px: Undo, Redo, Export, More and the help's \"?\" are wider than the toolbar, so two lines").toBe(false);
    await widthOf(page, widest.width);
    atEnd(await helpAtEnd(page), `${widest.width} px again`);
});

test("a view's name brings two lines where one cannot hold it; it keeps its focus and the order to Tab through follows the screen (#1413)", async ({ page }) => {
    test.slow();
    await openWide(page);
    const { widest, tightest } = await oneLineWidths(page);
    await widthOf(page, tightest);
    const before = await helpAtEnd(page);
    expect(before.free, `${tightest} px: less room left than a name takes`).toBeLessThan(before.nameLeast);
    expect(widest.free, `${widest.width} px: room left for a name`).toBeGreaterThan(before.nameLeast);
    await saveView(page);
    const named = await helpAtEnd(page);
    expect(named.oneLine, `${tightest} px with a name: two lines`).toBe(false);
    expect(named.fits, `${tightest} px with a name: nothing cut off`).toBe(true);
    // on two lines the name comes last, on screen and to Tab through: after the help's button
    await page.getByTestId("help").focus();
    await page.keyboard.press("Tab");
    await expect(page.getByTestId("view-name"), "Tab from the help's button").toBeFocused();
    const [help, name] = await Promise.all(["help", "view-name"].map((id) => page.getByTestId(id).boundingBox()));
    expect(name.y > help.y + help.height / 2 || name.x > help.x, "the name after the help's button on screen").toBe(true);
    // a focused name keeps its focus and its place while the window changes; it is not taken out of
    // the toolbar meanwhile, not even for a moment (a move can drop the focus)
    await page.locator(".pk-toolbar").evaluate((bar) => {
        window.nameMoves = 0;
        new MutationObserver((records) => {
            for (const r of records) window.nameMoves += [...r.removedNodes].filter((n) => n.dataset?.testid === "view-name").length;
        }).observe(bar, { childList: true });
    });
    for (const width of [tightest - 8, tightest]) {
        await widthOf(page, width);
        await expect(page.getByTestId("view-name"), `${width} px: the name keeps its focus`).toBeFocused();
    }
    expect(await page.evaluate(() => window.nameMoves), "the name stays in its place while the window changes").toBe(0);
    // from two lines to one and back: the name goes to its other place, its focus with it; another
    // button's focus stays where it is
    for (const focused of ["view-name", "export"]) {
        await page.getByTestId(focused).focus();
        for (const [width, oneLine] of [[widest.width, true], [tightest, false]]) {
            await widthOf(page, width);
            expect((await helpAtEnd(page)).oneLine, `${width} px with a name: ${oneLine ? "one line" : "two lines"}`).toBe(oneLine);
            await expect(page.getByTestId(focused), `${width} px: ${focused} keeps its focus`).toBeFocused();
        }
    }
    await toolbar(page, "new-report");
    await expect(page.getByTestId("view-name")).toHaveCount(0);
    await settled(page);
    atEnd(await helpAtEnd(page), `${tightest} px without the name`);
});

test("a file's data loaded while Data is in More: More takes its mark, and nothing is cut off (#1413)", async ({ page }) => {
    test.slow();
    await openWide(page);
    const { tightest } = await oneLineWidths(page);
    await widthOf(page, tightest);
    await pickThroughMenu(page, page, fileOf("tiny.csv", "text/csv", "Region,Revenue\nNorth,1\nSouth,2\n"));
    await page.getByTestId("import-dialog").getByTestId("import-apply").click();
    await expect(page.getByTestId("more-loaded")).toBeVisible();
    await settled(page);
    expect((await helpAtEnd(page)).fits, `${tightest} px with a file's data: nothing cut off`).toBe(true);
});

test("the mark of unsaved changes on More and the name never push the toolbar's buttons out of it (#1413)", async ({ page }) => {
    test.slow();
    await openWide(page);
    await saveView(page);
    // narrowing while the name with every button in More still fits on one line: a change of the view
    // adds its mark to More and to the name, and the toolbar takes two lines where that does not fit
    let checked = 0;
    for (let width = 1000; width >= 300; width -= 8) {
        await page.setViewportSize({ width, height: 900 });
        await settled(page);
        const s = await helpAtEnd(page);
        if (s.moved !== Object.keys(WITH_DATA).length) continue;
        if (!s.oneLine) break;
        await page.getByTestId("swap").click();
        await expect(page.getByTestId("more-changed")).toBeVisible();
        await settled(page);
        expect((await helpAtEnd(page)).fits, `${width} px with the mark: nothing cut off`).toBe(true);
        await page.getByTestId("undo").click();
        await expect(page.getByTestId("more-changed")).toHaveCount(0);
        await settled(page);
        expect((await helpAtEnd(page)).oneLine, `${width} px without the mark: one line again`).toBe(true);
        checked++;
    }
    expect(checked, "widths with the name on one line").toBeGreaterThan(0);
});

test("Undo and Redo show their icons alone where one line holds the rest only so; on two lines they keep their texts; their names stay (#1429)", async ({ page }) => {
    test.slow();
    await openWide(page);
    // a step to undo: Undo is on and takes the focus
    await page.getByTestId("swap").click();
    const undo = page.getByTestId("undo");
    const redo = page.getByTestId("redo");
    // Undo and Redo with their texts, before anything gives way
    const full = await page.locator(".pk-toolbar").evaluate((bar) => ["undo", "redo"].reduce((n, id) => n + bar.querySelector(`[data-testid="${id}"]`).getBoundingClientRect().width, 0));
    await undo.focus();
    let oneLineBare = null;
    let twoLines = null;
    for (let width = 1000; width >= 300; width -= 8) {
        await widthOf(page, width);
        const s = await helpAtEnd(page);
        const where = `${width} px`;
        expect(s.bare[0], `${where}: Undo and Redo together`).toBe(s.bare[1]);
        if (s.bare[0]) {
            // the last step: every button is in More, the help shows its "?"
            expect(s.moved, `${where}: every button in More first`).toBe(Object.keys(WITH_DATA).length);
            expect(s.helpShort, `${where}: the help's "?" first`).toBe(true);
            // their texts would not fit in the room left (one px per part for rounding, as above)
            expect(s.free + s.bareWidth, `${where}: Undo and Redo's texts would fit`).toBeLessThan(full + 12);
            // and only where that keeps one line
            expect(s.oneLine, `${where}: bare on two lines`).toBe(true);
            oneLineBare ??= width;
        }
        // where all of it does not fit one line even so: two lines, with their texts
        if (!s.oneLine) twoLines ??= width;
        // the button stays the same, so its focus does
        await expect(undo, `${where}: Undo keeps its focus`).toBeFocused();
    }
    expect(oneLineBare, "a width where one line holds the toolbar with Undo and Redo bare").not.toBeNull();
    expect(twoLines, "a width where even that is too wide").not.toBeNull();
    // bare, each keeps its name, for a screen reader and as its tooltip, and its shortcut
    await widthOf(page, oneLineBare);
    for (const [button, key] of [[undo, "undo"], [redo, "redo"]]) {
        await expect(button).toHaveAccessibleName(textOf(key));
        await expect(button).toHaveAttribute("title", new RegExp(`^${textOf(key)} \\(`));
        await expect(button).toHaveAttribute("aria-keyshortcuts", /Z$/);
    }
    await expect(page.getByRole("button", { name: textOf("undo"), exact: true })).toBeFocused();
    // wider again: their texts are back
    await widthOf(page, 1000);
    await expect(undo.locator(".pk-btn-text")).toHaveText(textOf("undo"));
    await expect(redo.locator(".pk-btn-text")).toHaveText(textOf("redo"));
    await expect(undo).toBeFocused();
    // a loaded view's name keeps its least width on the line: Undo and Redo go bare where that keeps
    // one line with it, and never on two lines
    await saveView(page);
    let namedBare = null;
    for (let width = 1000; width >= 300; width -= 8) {
        await widthOf(page, width);
        const s = await helpAtEnd(page);
        if (s.bare[0]) {
            expect(s.oneLine, `${width} px with a name: bare on two lines`).toBe(true);
            namedBare ??= width;
        }
    }
    expect(namedBare, "a width where the name and Undo and Redo bare hold one line").not.toBeNull();
    expect(namedBare, "the name makes them bare at a wider window").toBeGreaterThan(oneLineBare);
});
