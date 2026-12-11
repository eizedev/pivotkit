// pivotkit-react as hosts load it: its own dist file with React from the page (import map), the
// React version of the CI job, a host that renders again all the time, and a shadow root.
import { chipMenu, chips, drag, expect, openZones, test, toolbar } from "./fixtures.js";
import { mountReport } from "./chart/report.js";
import { HISTORY_LIMIT } from "../../packages/pivotkit-react/src/view-history.js";

const wanted = process.env.PIVOTKIT_REACT === "19" ? /^19\./ : /^18\./;

test("the playground runs on the React of this job", async ({ page }) => {
    await page.goto("?data=sales");
    await expect(page.locator(".pk-root")).toBeVisible();
    expect(await page.evaluate(() => window.__pivotkitReact)).toMatch(wanted);
});

test.describe("a host page that provides React", () => {
    test("pivotkit-react loads as its own file on the page's React, and every package comes from the import map", async ({ page }) => {
        const loaded = [];
        page.on("request", (r) => loaded.push(new URL(r.url()).pathname));
        await page.goto("pages/host.html");
        await expect(page.locator(".pk-root")).toBeVisible();
        expect(await page.evaluate(() => window.__pivotkitReact)).toMatch(wanted);
        for (const file of ["pivotkit-react.js", "vendor/react.js", "vendor/react-dom-client.js", "vendor/pivotkit-core.js"]) {
            expect(loaded.some((p) => p.endsWith(`/pages/${file}`)), file).toBe(true);
        }
        // drag and drop's library: on the pointer over a field, not before
        const dnd = () => loaded.some((p) => p.endsWith("/pages/vendor/dnd-kit-dom.js"));
        // not with the first render, also a moment later
        await page.waitForTimeout(300);
        expect(dnd(), "vendor/dnd-kit-dom.js before a sign of a drag").toBe(false);
        await page.locator('.pk-field[data-field="Channel"]').hover();
        await expect.poll(dnd, "vendor/dnd-kit-dom.js").toBe(true);
        await page.getByTestId("show-chart").click();
        await expect(page.locator('[data-testid="pivot-chart"] canvas')).toBeVisible();
    });

    test("a press on a field before drag and drop's library is there carries on as a drag once it is", async ({ page }) => {
        let release = () => undefined;
        const held = new Promise((done) => (release = done));
        let asked = false;
        await page.route("**/pages/vendor/dnd-kit-dom.js", async (route) => {
            asked = true;
            await held;
            await route.continue();
        });
        await page.goto("pages/host.html");
        await expect(page.locator(".pk-root")).toBeVisible();
        const field = await page.locator('.pk-field[data-field="Channel"]').boundingBox();
        const from = { x: field.x + Math.min(40, field.width / 2), y: field.y + field.height / 2 };
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await expect.poll(() => asked).toBe(true);
        // the file arrives while the button is down
        release();
        await expect.poll(() => page.evaluate(() => performance.getEntriesByType("resource").some((e) => e.name.endsWith("/vendor/dnd-kit-dom.js")))).toBe(true);
        const rows = await page.locator('[data-zone="rows"]').boundingBox();
        const to = { x: rows.x + rows.width - 8, y: rows.y + rows.height / 2 };
        await expect(async () => {
            await page.mouse.move(from.x + 12, from.y + 12, { steps: 4 });
            await expect(page.locator(".pk-overlay")).toHaveCount(1, { timeout: 500 });
        }).toPass();
        await page.mouse.move(to.x, to.y, { steps: 16 });
        await expect(page.locator('[data-zone="rows"]')).toHaveClass(/\bpk-over\b/);
        await page.mouse.up();
        await expect.poll(() => chips(page, "rows")).toEqual(["Region", "Country", "Channel"]);
    });

    test("touch: a long press on a field before drag and drop's library is there drags it once it is", async ({ page, browserName }) => {
        // touch events through the DevTools protocol, which only Chromium has here
        test.skip(browserName !== "chromium", "touch sequence through CDP");
        let release = () => undefined;
        const held = new Promise((done) => (release = done));
        let asked = false;
        await page.route("**/pages/vendor/dnd-kit-dom.js", async (route) => {
            asked = true;
            await held;
            await route.continue();
        });
        await page.goto("pages/host.html");
        await expect(page.locator(".pk-root")).toBeVisible();
        const cdp = await page.context().newCDPSession(page);
        const touch = (type, p) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: p ? [{ x: p.x, y: p.y }] : [] });
        const field = await page.locator('.pk-field[data-field="Channel"]').boundingBox();
        const from = { x: field.x + Math.min(40, field.width / 2), y: field.y + field.height / 2 };
        const filters = await page.locator('[data-zone="filters"]').boundingBox();
        const to = { x: filters.x + filters.width / 2, y: filters.y + filters.height / 2 };
        await touch("touchStart", from);
        await expect.poll(() => asked).toBe(true);
        release();
        await expect.poll(() => page.evaluate(() => performance.getEntriesByType("resource").some((e) => e.name.endsWith("/vendor/dnd-kit-dom.js")))).toBe(true);
        // the finger rests past the touch sensor's delay, counted from when the library took the press
        await page.waitForTimeout(400);
        for (let i = 1; i <= 12; i++) {
            await touch("touchMove", { x: from.x + ((to.x - from.x) * i) / 12, y: from.y + ((to.y - from.y) * i) / 12 });
        }
        await expect(page.locator('[data-zone="filters"]')).toHaveClass(/\bpk-over\b/);
        await touch("touchEnd");
        await expect.poll(() => chips(page, "filters")).toEqual(["Channel"]);
    });

    test("after a drag and a remount, the first Space on a field's grip lifts the field", async ({ page }) => {
        await page.goto("pages/host.html?remount");
        const status = page.locator('[data-testid="drag-status"]');
        const grip = page.locator('.pk-field[data-field="Channel"] .pk-handle');
        await grip.focus();
        await page.keyboard.press("Space");
        await expect(status).toHaveText("Channel is not over a zone.");
        // a lost Space depended on when React ran the new report's effects: several remounts catch it
        for (let i = 0; i < 6; i++) {
            await page.keyboard.press("Escape");
            await expect(status).toHaveText("Dragging Channel was cancelled.");
            // the host mounts the report again; drag and drop's library is loaded already
            const old = await page.locator(".pk-root").elementHandle();
            await page.getByTestId("host-remount").click();
            await expect.poll(() => old.evaluate((n) => n.isConnected)).toBe(false);
            // the focus brings the library to the new report, and the Space right after it starts the drag
            await grip.focus();
            await page.keyboard.press("Space");
            await expect(status, `remount ${i + 1}`).toHaveText("Channel is not over a zone.", { timeout: 2000 });
        }
    });

    test.describe("without drag and drop's library", () => {
        // one pattern: two would read as a value and its options
        // Chromium and WebKit name the blocked file "Failed to load resource", Firefox "Loading failed for the module"
        test.use({ ignoreConsole: [/^(pivotkit: drag and drop did not load, fields move through their menus only: |Failed to load resource: |\[JavaScript Warning: "Loading failed for the module with source “[^”]+\/(vendor\/dnd-kit-dom|chunks\/dnd-run-[^/”]+)\.js”\.")/] });
        test("when its file did not load, a press or focus tries again after a pause, not every pointer move, and dragging works", async ({ page }) => {
            // the chunk itself: a failed static import inside it stays failed in WebKit until a reload
            let asks = 0;
            await page.route(/\/chunks\/dnd-run-[^/]+\.js$/, (route) => (++asks === 1 ? route.abort() : route.continue()));
            await page.goto("pages/host.html");
            await expect(page.locator(".pk-root")).toBeVisible();
            const failed = page.waitForEvent("console", (m) => m.text().startsWith("pivotkit: drag and drop did not load"));
            await page.locator('.pk-field[data-field="Channel"]').hover();
            await failed;
            const grip = page.locator('.pk-field[data-field="Product"] .pk-handle');
            // pointers passing over fields, a press and the focus right after the failure ask for nothing
            for (const field of ["Product", "Channel", "Product"]) {
                await page.locator(`.pk-field[data-field="${field}"]`).hover();
            }
            await grip.focus();
            await page.locator('.pk-field[data-field="Channel"] .pk-handle').focus();
            expect(asks).toBe(1);
            // the pause after a first failure is 2 s (useDragLibrary in dnd.jsx)
            await page.waitForTimeout(2100);
            await page.locator('.pk-field[data-field="Channel"]').hover();
            expect(asks).toBe(1);
            await grip.focus();
            await expect.poll(() => asks).toBe(2);
            await drag(page, page.locator('.pk-field[data-field="Channel"]'), page.locator('[data-zone="filters"]'));
            await expect.poll(() => chips(page, "filters")).toEqual(["Channel"]);
        });

        test("fields move by click, menu, keyboard and x when its file cannot load", async ({ page }) => {
            let asked = false;
            await page.route("**/pages/vendor/dnd-kit-dom.js", (route) => {
                asked = true;
                return route.abort();
            });
            await page.goto("pages/host.html");
            await expect(page.locator(".pk-root")).toBeVisible();
            await page.locator('.pk-field[data-field="Channel"]').hover();
            await expect.poll(() => asked).toBe(true);
            // a click on a field in the list
            await page.locator('.pk-field[data-field="Channel"] .pk-field-name').click();
            await expect.poll(() => chips(page, "rows")).toEqual(["Region", "Country", "Channel"]);
            // the chip's menu: Move to
            await chipMenu(page, "Region", "move");
            await page.getByTestId("move-cols").click();
            await expect.poll(() => chips(page, "cols")).toEqual(["Category", "Region"]);
            // the same by keyboard, from the chip's menu button
            await page.getByTestId("chip-menu-Country").focus();
            await page.keyboard.press("Enter");
            await expect(page.locator(".pk-chip-menu .pk-levels")).toBeVisible();
            await page.locator(".pk-chip-menu").getByRole("menuitem", { name: "Move to" }).focus();
            await page.keyboard.press("Enter");
            await page.getByTestId("move-filters").focus();
            await page.keyboard.press("Enter");
            await expect.poll(() => chips(page, "filters")).toEqual(["Country"]);
            // the grip's Space starts nothing, and x removes
            await page.locator('[data-zone="rows"] .pk-chip[data-chip="Channel"] .pk-handle').focus();
            await page.keyboard.press("Space");
            await expect(page.locator('[data-testid="drag-status"]')).toHaveText("");
            await page.getByRole("button", { name: "Remove Channel" }).click();
            await expect.poll(() => chips(page, "rows")).toEqual([]);
        });
    });

    test("controlled and rendered again every 200 ms: undo keeps its steps, the rows are encoded once", async ({ page }) => {
        await page.goto("pages/host.html");
        await expect(page.locator(".pk-root")).toBeVisible();
        await page.getByRole("button", { name: "Remove Country" }).click();
        await page.getByRole("button", { name: "Remove Category" }).click();
        await expect.poll(() => chips(page, "rows")).toEqual(["Region"]);
        // several renders of the host with a new array each time
        const before = Number(await page.getByTestId("host-renders").textContent());
        await expect.poll(async () => Number(await page.getByTestId("host-renders").textContent())).toBeGreaterThan(before + 4);
        await page.locator(".pk-status").click();
        await page.keyboard.press("ControlOrMeta+z");
        await expect.poll(() => chips(page, "cols")).toEqual(["Category"]);
        await page.keyboard.press("ControlOrMeta+z");
        await expect.poll(() => chips(page, "rows")).toEqual(["Region", "Country"]);
        await expect(page.locator(".pk-toasts")).toContainText("Undone: Country removed");
        await page.keyboard.press("ControlOrMeta+Shift+z");
        await expect.poll(() => chips(page, "rows")).toEqual(["Region"]);
        const encodes = await page.evaluate(() => performance.getEntriesByName("pivotkit:encode").length);
        expect(encodes).toBe(1);
    });
});

// PowerShell Universal mounts the report with the legacy ReactDOM.render: there a drag raised the
// browser's "ResizeObserver loop" message once per drag (#1130), an error event a page's monitoring sees
for (const legacy of [false, true]) {
    test(`a drag between zones raises no error event, ${legacy ? "legacy root" : "createRoot"} (#1130)`, async ({ page }) => {
        test.skip(legacy && process.env.PIVOTKIT_REACT === "19", "React 19 has no ReactDOM.render");
        await page.goto("pages/host.html");
        await expect(page.locator("#app .pk-root")).toBeVisible();
        await page.evaluate(() => {
            // the host's own report goes: one report on the page, the one mounted here
            document.getElementById("app").remove();
            window.__errors = [];
            window.addEventListener("error", (e) => window.__errors.push(e.message));
        });
        const rows = Array.from({ length: 12 }, (_, i) => ({ Region: ["East", "West", "North"][i % 3], Channel: ["Web", "Shop"][i % 2], Revenue: 10 * i }));
        await mountReport(page, { id: "drag", rows, view: { rows: ["Region", "Channel"], values: [{ field: "Revenue", agg: "sum" }] }, height: 700, legacy });
        const report = page.locator("#drag");
        await expect(report.getByTestId("pivot-table")).toBeVisible();
        await openZones(report);
        await drag(page, report.locator('[data-zone="rows"] .pk-chip[data-chip="Channel"]'), report.locator('[data-zone="cols"]'));
        await expect.poll(() => chips(report, "cols")).toEqual(["Channel"]);
        await drag(page, report.locator('[data-zone="cols"] .pk-chip[data-chip="Channel"]'), report.locator('[data-zone="rows"] .pk-chip[data-chip="Region"]'));
        await expect.poll(() => chips(report, "rows")).toEqual(["Channel", "Region"]);
        // the browser reports a loop in the frame after the drop
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        expect(await page.evaluate(() => window.__errors)).toEqual([]);
    });
}

test("a host that renders again does not move the focus inside an open popover", async ({ page }) => {
    await page.goto("pages/host.html");
    await page.getByTestId("chip-menu-Region").click();
    await page.getByTestId("topic-filter").click();
    await expect(page.locator(".pk-chip-menu input[type=search]").last()).toBeFocused();
    const second = page.locator(".pk-chip-menu .pk-value input").nth(1);
    await second.focus();
    const before = Number(await page.getByTestId("host-renders").textContent());
    await expect.poll(async () => Number(await page.getByTestId("host-renders").textContent())).toBeGreaterThan(before + 4);
    await expect(second).toBeFocused();
});

test.describe("inside a shadow root", () => {
    test("styles, theme from the shadow host, popovers, focus and the drill-down work", async ({ page }) => {
        await page.goto("pages/shadow.html");
        const root = page.locator(".pk-root");
        await expect(root).toBeVisible();
        expect(await root.evaluate((el) => getComputedStyle(el).borderTopStyle)).toBe("solid");
        await page.evaluate(() => document.getElementById("shadow-host").setAttribute("data-theme", "dark"));
        await expect(root).toHaveAttribute("data-pk-theme", "dark");
        // an element inside the shadow root, above the report, is nearer and observed too
        await page.evaluate(() => document.getElementById("shadow-host").shadowRoot.querySelector("div").setAttribute("data-theme", "light"));
        await expect(root).toHaveAttribute("data-pk-theme", "light");
        await page.evaluate(() => document.getElementById("shadow-host").shadowRoot.querySelector("div").removeAttribute("data-theme"));
        await expect(root).toHaveAttribute("data-pk-theme", "dark");
        // a popover: focus inside the shadow root, closes on a click outside, the focus goes back
        await page.getByTestId("export").click();
        await expect(page.getByTestId("export-xlsx")).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(page.locator(".pk-popover")).toHaveCount(0);
        await expect(page.getByTestId("export")).toBeFocused();
        await toolbar(page, "table-settings");
        await expect(page.locator(".pk-popover")).toHaveCount(1);
        await page.locator('[data-testid="pivot-table"] tbody').click({ position: { x: 5, y: 5 } });
        await expect(page.locator(".pk-popover")).toHaveCount(0);
        // a click inside the popover keeps it open (composed path, not the shadow host)
        await toolbar(page, "table-settings");
        await page.getByText("Row subtotals").click();
        await expect(page.locator(".pk-popover")).toHaveCount(1);
        await page.keyboard.press("Escape");
        // the drill-down takes the focus and gives it back
        const cell = page.locator('[data-testid="pivot-table"] td.pk-clickable').first();
        await cell.click();
        await expect(page.getByTestId("drill-panel").getByRole("button", { name: "Close" })).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(cell).toBeFocused();
        // drag and drop
        await drag(page, page.locator('.pk-field[data-field="Channel"]'), page.locator('[data-zone="filters"]'));
        await expect.poll(() => chips(page, "filters")).toEqual(["Channel"]);
    });
});

test.describe("server rendering", () => {
    test("hydration with dismissed tips in localStorage: no mismatch, the stored dismissal applies after it", async ({ page }) => {
        await page.addInitScript(() => localStorage.setItem("pivotkit:tips:hydrate", JSON.stringify(["cells"])));
        await page.goto("pages/hydrate.html");
        await expect(page.locator(".pk-root")).toBeVisible();
        // the server knows no storage: its markup shows the tip, as the first client render does
        expect(await page.evaluate(() => window.__serverTips)).toEqual(["cells"]);
        // after hydration the stored dismissal is read
        await expect(page.getByTestId("tip-cells")).toHaveCount(0);
        await expect(page.getByTestId("cell-hint")).toHaveCount(1);
    });
});

// Explicit host acknowledgements test the pending window without relying on machine speed.
for (const intermediate of [false, true]) {
    test(`delayed controlled history keeps two steps (intermediate echo: ${intermediate}) #141`, async ({ page }) => {
        // the zones open throughout: the shelves' height follows their chips, and in this 702 px box
        // a change of chips can fold them where fonts are wider (CI's Linux), hiding the chips read here
        await page.goto("pages/host.html?manualecho&zonesopen");
        await openZones(page);
        await page.getByRole("button", { name: "Remove Country" }).click();
        await expect.poll(() => page.evaluate(() => window.__order.length)).toBe(1);
        await page.getByRole("button", { name: "Remove Category" }).click();
        await expect.poll(() => page.evaluate(() => window.__order.length)).toBe(2);
        // Controlled rendering remains the host's responsibility, not an optimistic UI (#142).
        await expect.poll(() => chips(page, "rows")).toEqual(["Region", "Country"]);
        if (intermediate) {
            await page.evaluate(() => window.__echoNext());
            await expect.poll(() => chips(page, "rows")).toEqual(["Region"]);
        }
        await page.locator(".pk-status").click();
        await page.keyboard.press("ControlOrMeta+z");
        await expect(page.locator(".pk-toasts")).toContainText("Undone: Category removed");
        // Drain pending host messages, including the Undo acknowledgement.
        if (!intermediate) await page.evaluate(() => window.__echoNext());
        await page.evaluate(() => window.__echoNext());
        await page.evaluate(() => window.__echoNext());
        await expect.poll(() => chips(page, "rows")).toEqual(["Region"]);
        await expect.poll(() => chips(page, "cols")).toEqual(["Category"]);
        await page.keyboard.press("ControlOrMeta+z");
        await expect(page.locator(".pk-toasts")).toContainText("Undone: Country removed");
        await page.evaluate(() => window.__echoNext());
        await expect.poll(() => chips(page, "rows")).toEqual(["Region", "Country"]);
        await page.keyboard.press("ControlOrMeta+Shift+z");
        await page.evaluate(() => window.__echoNext());
        await expect.poll(() => chips(page, "rows")).toEqual(["Region"]);
    });
}

// A host that never passes views back (#204): the report waits for at most HISTORY_LIMIT of the views
// it told, the newest. Seen from outside: the first view told, passed back late, is still an answer
// while it is among the last HISTORY_LIMIT told (Undo goes on in the report's own steps), and a change
// from outside once more views were told after it (Undo takes that change back first).
for (const [told, kept] of [[HISTORY_LIMIT, true], [HISTORY_LIMIT + 1, false]]) {
    test(`a host that never answers: the first of ${told} views told, passed back, ${kept ? "is still awaited" : "is a change from outside"} #204`, async ({ page }) => {
        test.setTimeout(120_000);
        await page.goto("pages/host.html?manualecho");
        await openZones(page);
        const views = () => page.evaluate(() => window.__order.filter((o) => o === "view").length);
        // three steps: A (Country removed), B (Category removed), C (Region removed)
        for (const [n, field] of [[1, "Country"], [2, "Category"], [3, "Region"]]) {
            await page.getByRole("button", { name: `Remove ${field}` }).click();
            await expect.poll(views).toBe(n);
        }
        // then Undo and Redo between B and C, each a view told, none of them A again
        await page.locator(".pk-status").click();
        for (let n = 4; n <= told; n++) {
            await page.keyboard.press(n % 2 === 0 ? "ControlOrMeta+z" : "ControlOrMeta+Shift+z");
            await expect.poll(views).toBe(n);
        }
        // the host passes back A, the first view it was told
        await page.evaluate(() => window.__echoNext());
        await expect.poll(() => chips(page, "rows")).toEqual(["Region"]);
        await page.keyboard.press("ControlOrMeta+z");
        await expect(page.locator(".pk-toasts")).toContainText(kept ? "Undone: Category removed" : "Undone: change from outside the report");
    });
}
