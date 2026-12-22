// The bar at the top of the report after loading data (load-bar.jsx, issue #1467): what was loaded,
// Show fields and Undo. It takes the status note's place and stays until the next step or until it is
// closed: on an empty report, on one with fields, for a workbook's sheet and for pasted data, in
// German on a phone, by keyboard, with the field list on its rail or behind Enlarge.
import { chips, expect, test, TEXTS } from "./fixtures.js";
import { dropFiles, fieldNames, fileOf, pasteOn } from "./import-helpers.js";
import { SHEET_BOOKS } from "../../packages/pivotkit-xlsx/test/make-xlsx.js";
import { de, en } from "../../packages/pivotkit-react/src/import-labels.js";
import { LABELS, fill } from "../../packages/pivotkit-react/src/labels.js";
import { de as firstDe } from "../../packages/pivotkit-react/src/labels-de.js";
import { SHOWN_MS } from "../../packages/pivotkit-react/src/toasts.jsx";

const TICKETS = fileOf("tickets.csv", "text/csv", "Team,Hours\nClient,2\nServer,3\n");
const QUARTERS = fileOf("quarters.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", SHEET_BOOKS.quarters());
const CELLS = "Region\tUmsatz\nNord\t1\nSüd\t2\n";

const bar = (page) => page.getByTestId("load-bar");
const report = (page) => page.locator(".pk-root");
const search = (page) => page.getByTestId("field-search");

/** Drops a file on the report and loads it as the preview shows it. */
async function load(page, file) {
    await dropFiles(page, report(page), [file]);
    await page.getByTestId("import-apply").click();
    await expect(page.getByTestId("import-dialog")).toHaveCount(0);
}

test("an empty report: the bar names the file, its rows and columns, outlasts a status note and is said once; Show fields goes to the field list", async ({ page }) => {
    await page.clock.install();
    await page.goto("?data=sales&import&start=empty");
    await expect(page.getByTestId("empty-state")).toBeVisible();
    await load(page, TICKETS);
    const title = "tickets.csv loaded: 2 rows, 2 columns";
    await expect(bar(page)).toHaveAccessibleName(title);
    // no second message, and a screen reader hears it where it hears the notes
    await expect(page.locator(".pk-toast")).toHaveCount(0);
    await page.clock.runFor(200);
    await expect(page.getByTestId("toast-status")).toHaveText(title);
    // at the top: above the toolbar and the field list
    const top = await bar(page).boundingBox();
    for (const part of [page.getByRole("toolbar").first(), page.locator(".pk-panel")]) {
        expect((await part.boundingBox()).y).toBeGreaterThan(top.y + top.height);
    }
    await page.clock.fastForward(SHOWN_MS * 10);
    await expect(bar(page)).toBeVisible();
    // Show fields: all of them, an earlier search is gone; Undo stays at hand in the bar
    await search(page).fill("hours");
    await expect.poll(() => fieldNames(page)).toEqual(["Hours"]);
    // the list lights up: noted when it does, as the light is short
    await page.locator(".pk-panel").evaluate((el) => new MutationObserver(() => el.classList.contains("pk-flash") && (el.dataset.lit = "")).observe(el, { attributeFilter: ["class"] }));
    await bar(page).getByRole("button", { name: en.loadedShowFields }).click();
    await expect(search(page)).toBeFocused();
    await expect(page.locator(".pk-panel")).toHaveAttribute("data-lit", "");
    expect(await fieldNames(page)).toEqual(["Team", "Hours"]);
    await expect(bar(page)).toBeVisible();
});

test("a report with fields and a workbook: the bar names the sheet; Undo brings the data back, Redo shows no bar again", async ({ page }) => {
    await page.goto("?data=sales&import");
    await expect(page.getByTestId("pivot-table")).toBeVisible();
    const before = await fieldNames(page);
    await load(page, QUARTERS);
    await expect(bar(page)).toHaveAccessibleName("quarters.xlsx loaded, sheet “Q1”: 2 rows, 2 columns");
    await expect(page.getByTestId("toast-status")).toHaveText("quarters.xlsx loaded, sheet “Q1”: 2 rows, 2 columns");
    await bar(page).getByRole("button", { name: TEXTS.undo }).click();
    await expect.poll(() => fieldNames(page)).toEqual(before);
    await expect(bar(page)).toHaveCount(0);
    await expect(report(page)).toBeFocused();
    await expect(page.locator(".pk-toast")).toContainText(fill(TEXTS.toastUndone, { step: "quarters.xlsx loaded" }));
    await page.getByTestId("redo").click();
    await expect.poll(() => fieldNames(page)).toEqual(["Region", "Units"]);
    await expect(bar(page)).toHaveCount(0);
});

test("the next step of the report takes the bar away, and undoing that step does not bring it back; another file has its own", async ({ page }) => {
    await page.goto("?data=sales&import&start=empty");
    await load(page, TICKETS);
    await expect(bar(page)).toBeVisible();
    await page.locator('.pk-field[data-field="Team"] .pk-field-name').click();
    await expect.poll(() => chips(page, "rows")).toEqual(["Team"]);
    await expect(bar(page)).toHaveCount(0);
    await page.getByTestId("undo").click();
    await expect.poll(() => chips(page, "rows")).toEqual([]);
    await expect(bar(page)).toHaveCount(0);
    await load(page, QUARTERS);
    await expect(bar(page)).toContainText("quarters.xlsx");
    // Undo shows the first file again: the status note says so, its bar stays away
    await page.getByTestId("undo").click();
    await expect.poll(() => fieldNames(page)).toEqual(["Team", "Hours"]);
    await expect(bar(page)).toHaveCount(0);
});

test("closed by keyboard, the bar leaves the focus on the report, and a report mounted again does not bring it back", async ({ page }) => {
    await page.goto("pages/host.html?import&remount");
    await load(page, TICKETS);
    const close = bar(page).getByRole("button", { name: LABELS.en.close });
    await close.focus();
    await page.keyboard.press("Enter");
    await expect(bar(page)).toHaveCount(0);
    await expect(report(page)).toBeFocused();
    await report(page).evaluate((el) => (el.dataset.old = ""));
    await page.getByTestId("host-remount").click();
    // the file's data is back, its bar is not
    await expect(page.locator(".pk-root:not([data-old])").getByTestId("source-line")).toContainText("tickets.csv");
    await expect(bar(page)).toHaveCount(0);
});

test("a report mounted again with its data keeps the bar, and leaves the page where the reader scrolled it", async ({ page }) => {
    await page.goto("pages/host.html?import&remount");
    await load(page, TICKETS);
    await expect(bar(page)).toBeVisible();
    await report(page).evaluate((el) => {
        el.dataset.old = "";
        el.ownerDocument.body.style.paddingBottom = "4000px";
        window.scrollTo(0, 3000);
    });
    await expect(bar(page)).not.toBeInViewport();
    // pressed from the page's end: a click would scroll to the button
    await page.getByTestId("host-remount").evaluate((el) => el.click());
    await expect(page.locator(".pk-root:not([data-old])")).toBeVisible();
    await expect(bar(page)).toHaveAccessibleName("tickets.csv loaded: 2 rows, 2 columns");
    await expect(bar(page)).not.toBeInViewport();
});

test("the zones do not fold for the bar, in a growing report that just fits them", async ({ page }) => {
    const url = (height) => `?data=sales&import&grow=on&height=${height}`;
    const zones = page.locator(".pk-root:not([data-pk-layout])");
    // what the report needs with its zones open
    await page.goto(url(2000));
    await expect(page.getByTestId("pivot-table")).toBeVisible();
    const need = await report(page).evaluate((el) => {
        const result = el.querySelector(".pk-result");
        return Math.ceil(el.offsetHeight - result.offsetHeight + parseFloat(getComputedStyle(result).getPropertyValue("--pk-result-least")));
    });
    // room for that, but not for the bar too
    await page.goto(url(need + 20));
    await expect(zones).toBeVisible();
    // the same fields, so every one placed stays and the zones need as much as before
    const names = await fieldNames(page);
    const placed = await page.locator(".pk-zone-section .pk-chip").count();
    await load(page, fileOf("sales.csv", "text/csv", `${names.join(",")}\n${names.map(() => "1").join(",")}\n`));
    expect((await bar(page).boundingBox()).height).toBeGreaterThan(20);
    // over the result: over the zones or the field list a fold would wait
    await page.getByTestId("pivot-table").hover();
    await page.waitForTimeout(500); // longer than a waiting fold (REST_MS, use-report-size.js)
    await expect(zones).toBeVisible();
    await expect(page.locator(".pk-zone-section .pk-chip")).toHaveCount(placed);
    await bar(page).getByRole("button", { name: LABELS.en.close }).click();
    await expect(bar(page)).toHaveCount(0);
    await page.waitForTimeout(500); // as above
    await expect(zones).toBeVisible();
});

test("Show fields opens the field list from its rail, and out of Enlarge", async ({ page }) => {
    await page.goto("?data=sales&import");
    await page.getByTestId("collapse-fields").click();
    await page.getByTestId("enlarge").click();
    await expect(page.getByTestId("field-rail")).toBeHidden();
    await load(page, TICKETS);
    await bar(page).getByRole("button", { name: en.loadedShowFields }).click();
    await expect(search(page)).toBeVisible();
    await expect(search(page)).toBeFocused();
});

test.describe("a phone, in German", () => {
    test.use({ viewport: { width: 360, height: 760 } });

    test("pasted data: the bar comes into sight where the report was scrolled, fits it, and Show fields opens the drawer", async ({ page }) => {
        await page.goto("?data=sales&import&start=empty&lang=de&theme=dark");
        await expect(page.getByTestId("empty-state")).toBeVisible();
        await page.getByTestId("empty-load").scrollIntoViewIfNeeded();
        await pasteOn(report(page), CELLS);
        await page.getByTestId("import-apply").click();
        await expect(bar(page)).toHaveAccessibleName("Eingefügte Daten geladen: 2 Zeilen, 2 Spalten");
        await expect(bar(page)).toBeInViewport({ ratio: 1 });
        const [box, root] = await Promise.all([bar(page).boundingBox(), report(page).boundingBox()]);
        expect(box.x).toBeGreaterThan(root.x);
        expect(box.x + box.width).toBeLessThan(root.x + root.width);
        for (const button of await bar(page).getByRole("button").all()) {
            const { x, width, height } = await button.boundingBox();
            expect(Math.min(width, height)).toBeGreaterThanOrEqual(24);
            expect(x + width).toBeLessThanOrEqual(box.x + box.width);
        }
        await bar(page).getByRole("button", { name: de.loadedShowFields }).click();
        await expect(page.getByRole("dialog", { name: firstDe.panel })).toBeVisible();
        await expect(search(page)).toBeFocused();
        // a field added: drawer and bar go, and the focus stays in the report, on the drawer's button
        await page.locator('.pk-field[data-field="Region"] .pk-field-name').click();
        await expect(bar(page)).toHaveCount(0);
        await expect(page.getByTestId("show-fields")).toBeFocused();
    });

    test("a long file name without a space breaks inside the bar", async ({ page }) => {
        await page.goto("?data=sales&import&lang=de");
        await load(page, { ...TICKETS, name: `${"quartalsbericht_vertrieb_".repeat(5)}2026.csv` });
        await expect(bar(page)).toContainText("geladen: 2 Zeilen, 2 Spalten");
        const [box, root] = await Promise.all([bar(page).boundingBox(), report(page).boundingBox()]);
        expect(box.x + box.width).toBeLessThan(root.x + root.width);
        expect(await bar(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    });
});
