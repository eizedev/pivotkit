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

/** What the bar says: its title and the hint under it. */
const saying = (title, texts = en) => new RegExp(`^${[title, texts.loadedHint].map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s*")}`);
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
    await expect(bar(page)).toHaveText(saying(title));
    await expect(bar(page)).toHaveAccessibleName(title);
    // no second message, and a screen reader hears it where it hears the notes
    await expect(page.locator(".pk-toast")).toHaveCount(0);
    await page.clock.runFor(200);
    await expect(page.getByTestId("toast-status")).toHaveText(`${title}. ${en.loadedHint}`);
    // at the top: above the toolbar and the field list
    const top = await bar(page).boundingBox();
    for (const part of [page.getByRole("toolbar").first(), page.locator(".pk-panel")]) {
        expect((await part.boundingBox()).y).toBeGreaterThan(top.y + top.height);
    }
    await page.clock.fastForward(SHOWN_MS * 10);
    await expect(bar(page)).toBeVisible();
    await bar(page).getByRole("button", { name: en.showFields }).click();
    await expect(search(page)).toBeFocused();
    await expect(bar(page)).toHaveCount(0);
});

test("a report with fields and a workbook: the bar names the sheet; Undo brings the data back, Redo shows no bar again", async ({ page }) => {
    await page.goto("?data=sales&import");
    await expect(page.getByTestId("pivot-table")).toBeVisible();
    const before = await fieldNames(page);
    await load(page, QUARTERS);
    await expect(bar(page)).toHaveText(saying("quarters.xlsx, sheet “Q1”, loaded: 2 rows, 2 columns"));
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

test("closed by keyboard, the bar leaves the focus on the report", async ({ page }) => {
    await page.goto("?data=sales&import");
    await load(page, TICKETS);
    const close = bar(page).getByRole("button", { name: LABELS.en.close });
    await close.focus();
    await page.keyboard.press("Enter");
    await expect(bar(page)).toHaveCount(0);
    await expect(report(page)).toBeFocused();
});

test("Show fields opens the field list from its rail, and out of Enlarge", async ({ page }) => {
    await page.goto("?data=sales&import");
    await page.getByTestId("collapse-fields").click();
    await page.getByTestId("enlarge").click();
    await expect(page.getByTestId("field-rail")).toBeHidden();
    await load(page, TICKETS);
    await bar(page).getByRole("button", { name: en.showFields }).click();
    await expect(search(page)).toBeVisible();
    await expect(search(page)).toBeFocused();
});

test.describe("a phone, in German", () => {
    test.use({ viewport: { width: 360, height: 760 } });

    test("pasted data: the bar fits the report, stays in sight where the report is scrolled, and Show fields opens the drawer", async ({ page }) => {
        await page.goto("?data=sales&import&start=empty&lang=de&theme=dark");
        await expect(page.getByTestId("empty-state")).toBeVisible();
        await page.getByTestId("empty-load").scrollIntoViewIfNeeded();
        await pasteOn(report(page), CELLS);
        await page.getByTestId("import-apply").click();
        await expect(bar(page)).toHaveText(saying("Eingefügte Daten geladen: 2 Zeilen, 2 Spalten", de));
        await expect(bar(page)).toBeInViewport({ ratio: 1 });
        const [box, root] = await Promise.all([bar(page).boundingBox(), report(page).boundingBox()]);
        expect(box.x).toBeGreaterThan(root.x);
        expect(box.x + box.width).toBeLessThan(root.x + root.width);
        for (const button of await bar(page).getByRole("button").all()) {
            const { x, width, height } = await button.boundingBox();
            expect(Math.min(width, height)).toBeGreaterThanOrEqual(24);
            expect(x + width).toBeLessThanOrEqual(box.x + box.width);
        }
        await bar(page).getByRole("button", { name: de.showFields }).click();
        await expect(page.getByRole("dialog", { name: firstDe.panel })).toBeVisible();
        await expect(search(page)).toBeFocused();
        await expect(bar(page)).toHaveCount(0);
    });
});
