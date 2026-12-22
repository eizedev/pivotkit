// An error while the result renders (#853): a note takes the result's place, the field list, the zones
// and the toolbar keep working, and Undo or Start over shows the result again. The page breaks the
// table on purpose: while window.__breakTable.broken is set, the table's ResizeObserver throws as the table
// mounts (table.jsx observes its box in an effect, and React passes an effect's error to the boundary).
import { test as plain } from "@playwright/test";
import { chips, expect, test, textOf } from "./fixtures.js";
import { ROWS, VIEW } from "./chart/report.js";

const BROKEN = "pivotkit test: the result broke";

// React logs the error the boundary caught (React 18 and 19, production builds: the error itself)
// Chromium logs it with its stack after a line break, WebKit the message alone, Firefox only "Error"
// (the text of an Error object in its console); this spec throws no other error
// (one pattern: Playwright reads an option of two items as a value and its options)
test.use({ ignoreConsole: [new RegExp(`^((Error: )?${BROKEN}(\\n|$)|Error$)`)] });

/**
 * Run in the page: the table's ResizeObserver throws while `broken` is set (installed once).
 * @param {{ broken: boolean, message: string }} args
 */
const setBroken = ({ broken, message }) => {
    if (!window.__breakTable) {
        const observe = ResizeObserver.prototype.observe;
        ResizeObserver.prototype.observe = function (target, ...rest) {
            if (window.__breakTable.broken && target instanceof Element && target.classList.contains("pk-table-wrap")) {
                throw new Error(message);
            }
            return observe.call(this, target, ...rest);
        };
    }
    window.__breakTable = { broken };
};

/** @param {import("@playwright/test").Page} page @param {boolean} broken */
const breakTable = (page, broken) => page.evaluate(setBroken, { broken, message: BROKEN });

/** The table fails from the page's first render on. @param {import("@playwright/test").Page} page */
const brokenFromStart = (page) => page.addInitScript(setBroken, { broken: true, message: BROKEN });

test("a result that fails shows a note in its place, the rest of the report stays, and Undo shows the result again", async ({ page }) => {
    await page.goto("?data=sales");
    const table = page.locator(".pk-table");
    await expect(table).toBeVisible();
    await breakTable(page, true);
    // the chart, then the table again: the table mounts and fails
    await page.getByRole("tab", { name: textOf("chart") }).click();
    await page.getByRole("tab", { name: textOf("table") }).click();
    const note = page.getByTestId("result-failed");
    await expect(note).toHaveRole("alert");
    await expect(note).toContainText(textOf("resultFailed"));
    await expect(note).toContainText(textOf("resultFailedHint"));
    await expect(table).toHaveCount(0);
    // the error's own message never shows: it can name values of the data
    await expect(page.locator(".pk-root")).not.toContainText(BROKEN);
    // the rest of the report is there: the zones, the field list and the toolbar
    await expect(page.locator('[data-zone="rows"] .pk-chip').first()).toBeVisible();
    await expect(page.getByTestId("undo")).toBeEnabled();
    await expect(page.getByTestId("start-over")).toBeEnabled();

    await breakTable(page, false);
    await note.getByRole("button", { name: textOf("undo") }).click();
    await expect(note).toHaveCount(0);
    // the step before: the chart, and the focus in the report, not on the page
    await expect(page.getByRole("tab", { name: textOf("chart") })).toHaveAttribute("aria-selected", "true");
    await expect(page.locator(".pk-root")).toBeFocused();
    await page.getByRole("tab", { name: textOf("table") }).click();
    await expect(table).toBeVisible();
});

test("Start over goes back to the start view, and to an empty report from there; a change in the zones clears the note", async ({ page }) => {
    await page.goto("?data=sales");
    const table = page.locator(".pk-table");
    await expect(table).toBeVisible();
    const rows = await chips(page, "rows");
    await page.getByTestId("swap").click();
    await expect.poll(() => chips(page, "cols")).toEqual(rows);
    const note = page.getByTestId("result-failed");
    const fail = async () => {
        await page.getByRole("tab", { name: textOf("chart") }).click();
        await page.getByRole("tab", { name: textOf("table") }).click();
        await expect(note).toBeVisible();
    };
    await breakTable(page, true);
    await fail();
    // Reset: the start view, whose table fails too, so the note shows again
    await note.getByRole("button", { name: textOf("startOver") }).click();
    await expect.poll(() => chips(page, "rows")).toEqual(rows);
    await expect(note).toBeVisible();
    // at the start view, Start over is New: the empty report's start screen
    await note.getByRole("button", { name: textOf("startOver") }).click();
    await expect(page.getByTestId("empty-state")).toBeVisible();
    await expect(note).toHaveCount(0);
    await breakTable(page, false);
    await page.getByTestId("undo").click();
    await expect(table).toBeVisible();

    // the zones work under the note: a swap shows the result again
    await breakTable(page, true);
    await fail();
    await breakTable(page, false);
    await page.getByTestId("swap").click();
    await expect(note).toHaveCount(0);
    await expect(table).toBeVisible();
});

test("the note's texts are German in a German report", async ({ page }) => {
    await page.goto("?data=sales&lang=de");
    await expect(page.locator(".pk-table")).toBeVisible();
    await breakTable(page, true);
    await page.getByRole("tab", { name: "Diagramm" }).click();
    await page.getByRole("tab", { name: "Tabelle" }).click();
    const note = page.getByTestId("result-failed");
    await expect(note).toContainText("Dieses Ergebnis konnte nicht angezeigt werden.");
    await expect(note.getByRole("button")).toHaveText(["Rückgängig", "Neu beginnen"]);
});

test("a result that fails at the first render leaves the focus on the page; without a step to undo, the note offers Start over alone", async ({ page }) => {
    await brokenFromStart(page);
    // a page nobody used yet: Playwright's navigation counts as use (sticky activation), a person's does not
    await page.addInitScript(() => Object.defineProperty(navigator, "userActivation", { value: { hasBeenActive: false } }));
    await page.goto("?data=sales");
    const note = page.getByTestId("result-failed");
    await expect(note).toBeVisible();
    // its focus is not the report's to take
    await expect(note).not.toBeFocused();
    await expect(note.getByRole("button")).toHaveText([textOf("startOver")]);
    // the hint names Start over alone
    await expect(note).toContainText(textOf("resultFailedHintStartOver"));
    await breakTable(page, false);
    // at the start view, Start over is New: the start screen, and the focus in the report
    await note.getByRole("button", { name: textOf("startOver") }).click();
    await expect(page.getByTestId("empty-state")).toBeVisible();
    await expect(page.locator(".pk-root")).toBeFocused();
});

// the note loads with the menus: where they cannot load, it still says what failed, and loads on Try again
plain("a result that fails while the menus cannot load says so, with Try again", async ({ page }) => {
    let blocked = true;
    await page.route(/\/chunks\/menus-[^/]+\.js$/, (route) => (blocked ? route.abort() : route.continue()));
    await brokenFromStart(page);
    await page.goto("?data=sales");
    const failed = page.getByTestId("menu-failed");
    await expect(failed).toHaveText(`${textOf("resultFailed")}${textOf("tryAgain")}`);
    blocked = false;
    await failed.getByRole("button", { name: textOf("tryAgain") }).click();
    await expect(page.getByTestId("result-failed")).toContainText(textOf("resultFailedHintStartOver"));
});

test("a result that fails while the focus has dropped to the page takes the focus", async ({ page }) => {
    await page.goto("?data=sales");
    await page.locator(".pk-table td").first().click();
    await breakTable(page, true);
    // the tabs clicked from script: the focus stays on the page's body, where it dropped
    await page.evaluate(() => {
        document.activeElement?.blur();
        const tab = (name) => [...document.querySelectorAll('[role="tab"]')].find((t) => t.textContent.trim() === name);
        tab("Chart").click();
        requestAnimationFrame(() => tab("Table").click());
    });
    await expect(page.getByTestId("result-failed")).toBeFocused();
});

/**
 * Mounts a PivotReport on the host page, in a section #own at the top, with a table view or `view`,
 * and the page's spinner as loadingIndicator when `indicator` is set; window.__set(changes) renders it again.
 * @param {import("@playwright/test").Page} page @param {{ indicator: boolean, view?: object }} options
 */
async function mountHost(page, { indicator, view = { ...VIEW, display: "table" } }) {
    await page.goto("pages/host.html");
    await page.evaluate(
        async ({ rows, view, indicator }) => {
            const React = await import("react");
            const { createRoot } = await import("react-dom/client");
            const { PivotReport } = await import("pivotkit-react");
            const el = document.createElement("section");
            el.id = "own";
            document.body.prepend(el);
            const root = createRoot(el);
            const spinner = React.createElement("div", { className: "host-spinner", "aria-hidden": "true" }, "spinning");
            let props = { data: rows, defaultView: view, height: 600, zones: "open", loading: false, ...(indicator ? { loadingIndicator: spinner } : {}) };
            window.__set = (changes) => {
                props = { ...props, ...changes };
                root.render(React.createElement(PivotReport, props));
            };
            window.__set({});
        },
        { rows: ROWS, view, indicator }
    );
}

// an empty view shows the start screen in the table's place, and the chart in the chart's: its draw breaks
// (in an effect, it reads the theme's lengths through CSS.supports)
test("on an empty view the note leaves out Start over, which would do nothing, and its hint names only what it offers (#1450)", async ({ page }) => {
    await page.addInitScript((message) => {
        const supports = CSS.supports;
        CSS.supports = (...args) => {
            if (args[0] === "margin-left") {
                throw new Error(message);
            }
            return supports.apply(CSS, args);
        };
    }, BROKEN);
    await mountHost(page, { indicator: false, view: { rows: [], cols: [], values: [], display: "chart" } });
    const own = page.locator("#own");
    const note = own.getByTestId("result-failed");
    // the start view, empty: no step to undo, no view to go back to
    await expect(note).toContainText(textOf("resultFailedHintNone"));
    await expect(note).not.toContainText(textOf("resultFailedHintUndo"));
    await expect(note.getByRole("button")).toHaveCount(0);
    // the focus on the page's body: the note takes it, with no button too
    await expect(note).toBeFocused();
    // a step on the empty view: Undo alone
    await own.getByRole("tab", { name: textOf("table") }).click();
    await expect(own.getByTestId("empty-state")).toBeVisible();
    await own.getByRole("tab", { name: textOf("chart") }).click();
    await expect(note).toContainText(textOf("resultFailedHintUndo"));
    await expect(note.getByRole("button")).toHaveText([textOf("undo")]);
    await note.getByRole("button", { name: textOf("undo") }).click();
    await expect(own.getByTestId("empty-state")).toBeVisible();
    await expect(own.locator(".pk-root")).toBeFocused();
});

for (const indicator of [true, false]) {
    test(`a new load after a failed result shows the ${indicator ? "host's indicator" : "skeleton"} and its status, then tries the result again`, async ({ page }) => {
        await mountHost(page, { indicator });
        const own = page.locator("#own");
        const skeleton = own.getByTestId("skeleton");
        await expect(own.locator(".pk-table")).toBeVisible();
        await breakTable(page, true);
        // a wait unmounts the table; after it the table mounts again and throws. Once the wait shows: on a
        // slow machine React may take both changes in one render, and the table would stay
        await page.evaluate(() => window.__set({ loading: true }));
        await expect(skeleton).toBeVisible();
        await page.evaluate(() => window.__set({ loading: false }));
        await expect(own.getByTestId("result-failed")).toBeVisible();
        // the host loads again: the wait shows, not the note
        await page.evaluate(() => window.__set({ loading: true }));
        await expect(skeleton).toBeVisible();
        await expect(own.getByTestId("result-failed")).toHaveCount(0);
        await expect(own.getByRole("status").filter({ hasText: textOf("loadingReport") })).toHaveCount(1);
        await expect(indicator ? skeleton.locator(".host-spinner") : skeleton.locator(".pk-skel").first()).toBeVisible();
        // the same view and data after the load: a result that still fails shows the note again ...
        await page.evaluate(() => window.__set({ loading: false }));
        await expect(own.getByTestId("result-failed")).toBeVisible();
        // ... and one that renders now shows the table
        await breakTable(page, false);
        await page.evaluate(() => window.__set({ loading: true }));
        await expect(skeleton).toBeVisible();
        await page.evaluate(() => window.__set({ loading: false }));
        await expect(own.locator(".pk-table")).toBeVisible();
        await expect(own.getByTestId("result-failed")).toHaveCount(0);
    });
}
