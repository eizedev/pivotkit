// pivotkit-react as hosts load it: its own dist file with React from the page (import map), the
// React version of the CI job, a host that renders again all the time, and a shadow root.
import { chips, drag, expect, openZones, test, toolbar } from "./fixtures.js";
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
        // drag and drop's library after the first render
        await expect.poll(() => loaded.some((p) => p.endsWith("/pages/vendor/dnd-kit-dom.js")), "vendor/dnd-kit-dom.js").toBe(true);
        await page.getByTestId("show-chart").click();
        await expect(page.locator('[data-testid="pivot-chart"] canvas')).toBeVisible();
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
