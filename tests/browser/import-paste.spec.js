// Loading data by pasting (allowImport, issue #753): Ctrl+V or Cmd+V on the report and the Data
// menu's "Paste data…" open the preview a file opens, as "Pasted data"; cells copied in a spreadsheet
// are read with a tab between values, German numbers and dates included; Load data replaces the data
// and Undo brings it back. A paste into a field, a view or a link, and a report without allowImport
// open no preview. By keyboard alone, on an empty report, in the element's shadow root under a strict
// CSP, and once with the real clipboard and keys (Chromium).
//
// A paste is a ClipboardEvent whose DataTransfer holds what Excel and Google Sheets put on the
// clipboard: the cells as tab-separated text/plain and as a text/html table.
import { chips, expect, test, textOf, toolbar } from "./fixtures.js";
import { dataMenu, fieldNames, pasteKey } from "./import-helpers.js";
import { en as importEn } from "../../packages/pivotkit-react/src/import-labels.js";
import { fill } from "../../packages/pivotkit-react/src/labels.js";

// German cells as Excel copies them: a date and numbers with a decimal comma, rows ending in CRLF
const CELLS = "Region\tDatum\tUmsatz\r\nNord\t10.11.2026\t1.234,5\r\nSüd\t11.11.2026\t1,5\r\n";
const CELLS_HTML = "<html><body><table><tr><td>Region</td><td>Datum</td><td>Umsatz</td></tr><tr><td>Nord</td><td>10.11.2026</td><td>1.234,5</td></tr></table></body></html>";

/** Pastes on an element as a browser does on Ctrl+V: a paste event holding the clipboard's flavours. */
async function pasteOn(target, text, html = "") {
    await target.evaluate((el, [t, h]) => {
        const clipboard = new DataTransfer();
        clipboard.setData("text/plain", t);
        if (h) {
            clipboard.setData("text/html", h);
        }
        const event = new ClipboardEvent("paste", { clipboardData: clipboard, bubbles: true, cancelable: true, composed: true });
        // an engine whose ClipboardEvent constructor leaves clipboardData out, or (Firefox) hands the
        // page an empty copy of it, gets it set
        if (event.clipboardData?.getData("text/plain") !== t) {
            Object.defineProperty(event, "clipboardData", { value: clipboard });
        }
        el.dispatchEvent(event);
    }, [text, html]);
}

/** The preview's column names, types and first rows. */
async function preview(dialog) {
    await expect(dialog.getByTestId("import-preview")).toBeVisible();
    return dialog.getByTestId("import-preview").evaluate((box) => ({
        columns: [...box.querySelectorAll("thead th")].map((th) => th.firstChild.textContent),
        types: [...box.querySelectorAll("thead select[data-testid^='import-type-']")].map((s) => s.value),
        rows: [...box.querySelectorAll("tbody tr")].map((tr) => [...tr.children].map((td) => td.textContent))
    }));
}

test("cells pasted on the report open the preview as pasted data; Load data replaces the data, Undo brings it back", async ({ page }) => {
    await page.goto("?data=sales&import");
    await expect(page.getByTestId("pivot-table")).toBeVisible();
    const before = await fieldNames(page);
    await pasteOn(page.getByTestId("pivot-table"), CELLS, CELLS_HTML);
    const dialog = page.getByRole("dialog", { name: importEn.paste.previewTitle });
    await expect(dialog).toBeVisible();
    const p = await preview(dialog);
    expect(p.columns).toEqual(["Region", "Datum", "Umsatz"]);
    // a date and German numbers, in a report in English: the tab keeps "1,5" one value
    expect(p.types).toEqual(["string", "date", "number"]);
    expect(p.rows).toEqual([["Nord", "2026-11-10", "1,234.5"], ["Süd", "2026-11-11", "1.5"]]);
    await expect(dialog.getByTestId("import-notes").locator("li[data-code='SEPARATOR']")).toContainText("tabs");
    await expect(dialog.getByTestId("import-apply")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(dialog).toHaveCount(0);
    await expect.poll(() => fieldNames(page)).toEqual(["Region", "Datum", "Umsatz"]);
    await expect(page.getByTestId("source-line")).toHaveText(fill(importEn.sourceLine, { name: importEn.pastedName }));
    await expect(page.getByTestId("pg-last-load")).toHaveText(`onDataLoad: load, ${importEn.pastedName}, 2 rows, 3 columns`);
    await dataMenu(page);
    await expect(page.getByTestId("data-name")).toHaveText(importEn.pastedName);
    await expect(page.getByTestId("data-menu")).toContainText(importEn.paste.fromFile);
    await expect(page.getByTestId("back-to-original")).toContainText(importEn.paste.backHint);
    await page.keyboard.press("Escape");
    // Undo: the playground's data again; Redo: the pasted data again
    await page.getByTestId("undo").click();
    await expect.poll(() => fieldNames(page)).toEqual(before);
    await expect(page.getByTestId("source-line")).toHaveCount(0);
    await page.getByTestId("redo").click();
    await expect.poll(() => fieldNames(page)).toEqual(["Region", "Datum", "Umsatz"]);
});

test("the first paste shows the report's skeleton while the import UI loads; another paste meanwhile, or while the preview is open, does nothing", async ({ page }) => {
    // the import UI arrives late, as on a slow connection; the route lets it through when the test says so
    let release;
    const late = new Promise((resolve) => (release = resolve));
    await page.route(/\/import-ui(-\w+)?\.js$/, async (route) => {
        await late;
        await route.continue();
    });
    await page.goto("?data=sales&import");
    const table = page.getByTestId("pivot-table");
    await expect(table).toBeVisible();
    // a focus in the result goes to the report, as the skeleton takes the result's place
    await table.locator("[tabindex]").first().focus();
    await pasteOn(table, CELLS, CELLS_HTML);
    const skeleton = page.getByTestId("skeleton");
    await expect(skeleton).toBeVisible();
    await expect(skeleton).toHaveRole("status");
    await expect(skeleton).toHaveText(textOf("loadingReport"));
    await expect(page.locator(".pk-root")).toBeFocused();
    // a second paste while it loads
    await pasteOn(page.locator(".pk-root"), "Team\tHours\nNetwork\t2\n");
    release();
    const dialog = page.getByRole("dialog", { name: importEn.paste.previewTitle });
    expect((await preview(dialog)).columns).toEqual(["Region", "Datum", "Umsatz"]);
    await expect(page.getByTestId("import-dialog")).toHaveCount(1);
    await expect(skeleton).toHaveCount(0);
    // a paste on the report behind the open preview
    await pasteOn(page.locator(".pk-root"), "Team\tHours\nNetwork\t2\n");
    expect((await preview(dialog)).columns).toEqual(["Region", "Datum", "Umsatz"]);
    // Cancel: the table again, the focus back on the report; the next paste opens the preview at once
    await dialog.getByTestId("import-cancel").click();
    await expect(table).toBeVisible();
    await expect(page.locator(".pk-root")).toBeFocused();
    await pasteOn(page.locator(".pk-root"), "Team\tHours\nNetwork\t2\n");
    expect((await preview(dialog)).columns).toEqual(["Team", "Hours"]);
});

test.describe(() => {
    // the browser logs the failed request of the import UI
    test.use({ ignoreConsole: [/import-ui-\w+\.js|^Failed to load resource: net::ERR_FAILED$/] });
    test("the first paste when the import UI cannot load: the skeleton goes, the report says so, the next paste tries again", async ({ page }) => {
        let fail = true;
        await page.route(/\/import-ui(-\w+)?\.js$/, (route) => (fail ? route.abort() : route.continue()));
        await page.goto("?data=sales&import");
        const table = page.getByTestId("pivot-table");
        await expect(table).toBeVisible();
        await pasteOn(table, CELLS, CELLS_HTML);
        await expect(page.locator(".pk-toast").last()).toContainText(textOf("menuFailed"));
        await expect(page.getByTestId("skeleton")).toHaveCount(0);
        await expect(table).toBeVisible();
        fail = false;
        await pasteOn(table, CELLS, CELLS_HTML);
        const dialog = page.getByRole("dialog", { name: importEn.paste.previewTitle });
        expect((await preview(dialog)).columns).toEqual(["Region", "Datum", "Umsatz"]);
    });
});

test("a paste into a field, a view or a link, or a report without allowImport opens no preview", async ({ page }) => {
    await page.goto("?data=sales&import");
    await expect(page.getByTestId("pivot-table")).toBeVisible();
    // a field keeps its paste
    await pasteOn(page.getByTestId("field-search"), CELLS);
    // a view pasted into Open view file… goes on loading the view
    await toolbar(page, "views");
    await page.getByTestId("load-view").click();
    const viewFile = JSON.stringify({ format: "pivotkit-view", formatVersion: 2, name: "By region", view: { rows: ["Region"] } });
    await pasteOn(page.getByTestId("load-view-text"), viewFile);
    await page.getByTestId("load-view-text").fill(viewFile);
    await page.getByTestId("load-view-apply").click();
    await expect(page.getByTestId("view-name")).toHaveText("By region");
    await expect.poll(() => chips(page, "rows")).toEqual(["Region"]);
    // a link on the report: no data, it says where links open
    await pasteOn(page.getByTestId("pivot-table"), "https://example.com/report#pivot=1.abc");
    await expect(page.locator(".pk-toast", { hasText: fill(importEn.pasteNotData, { views: textOf("views") }) })).toHaveCount(1);
    await expect(page.getByTestId("import-dialog")).toHaveCount(0);
    // without allowImport the report leaves a paste alone
    await page.goto("?data=sales&import=off");
    await expect(page.getByTestId("pivot-table")).toBeVisible();
    await pasteOn(page.getByTestId("pivot-table"), CELLS, CELLS_HTML);
    await expect(page.getByTestId("data")).toHaveCount(0);
    await expect(page.getByTestId("import-dialog")).toHaveCount(0);
});

test("by keyboard alone: Data, Paste data…, the field, Show preview, Load data; Ctrl+Z goes back", async ({ page }) => {
    await page.goto("?data=sales&import");
    await expect(page.getByTestId("pivot-table")).toBeVisible();
    const before = await fieldNames(page);
    await page.getByTestId("data").focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("load-file")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    const option = page.getByTestId("paste-data");
    await expect(option).toBeFocused();
    // its key on the right, as desktop menus show it; only seen: the field's hint says it to a screen reader
    const keys = await pasteKey(page);
    await expect(option.locator(".pk-option-keys")).toHaveText(keys);
    await expect(option).toHaveAccessibleName(importEn.pasteData);
    const [text, key] = [await option.locator(".pk-option-text").boundingBox(), await option.locator(".pk-option-keys").boundingBox()];
    const box = await option.boundingBox();
    expect(key.x).toBeGreaterThan(text.x + text.width);
    expect(Math.abs(key.x + key.width - (box.x + box.width))).toBeLessThan(16);
    await page.keyboard.press("Enter");
    const field = page.getByTestId("paste-text");
    await expect(field).toBeFocused();
    // the hint is the field's description, with the keys of the platform
    const hint = fill(importEn.pasteHint, { keys: "(Ctrl\\+V|⌘V)" }).replace(/[.]/g, "\\.");
    await expect(field).toHaveAccessibleDescription(new RegExp(`^${hint}$`));
    // a row of cells stays on one line
    await expect(field).toHaveCSS("white-space", /^pre/);
    await expect(page.getByTestId("paste-preview")).toBeDisabled();
    // lines of a semicolon CSV, typed: the reader finds the separator
    await page.keyboard.insertText("Team;Hours\nNetwork;1,5\nServer;2\n");
    // Tab: the field's "×", then Show preview
    await page.keyboard.press("Tab");
    await expect(page.getByTestId("paste-form").getByTestId("clear-input")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByTestId("paste-preview")).toBeFocused();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: importEn.paste.previewTitle });
    await expect(dialog.getByTestId("import-apply")).toBeFocused();
    expect((await preview(dialog)).types).toEqual(["string", "number"]);
    await page.keyboard.press("Enter");
    await expect.poll(() => fieldNames(page)).toEqual(["Team", "Hours"]);
    await page.locator(".pk-root").focus();
    await page.keyboard.press("ControlOrMeta+z");
    await expect.poll(() => fieldNames(page)).toEqual(before);
});

test("the empty report says cells can be pasted, and Ctrl+V on its Load data… opens the preview", async ({ page }) => {
    await page.goto("?data=sales&empty&import");
    const load = page.getByTestId("empty-load");
    // with the key of the platform, as the help writes it
    const keys = await pasteKey(page);
    await expect(page.getByTestId("empty-paste")).toHaveText(fill(textOf("emptyPaste"), { keys }));
    await expect(load).toHaveAccessibleDescription(fill(textOf("emptyPaste"), { keys }));
    await load.focus();
    await pasteOn(load, "Team\tHours\nNetwork\t1,5\n");
    const dialog = page.getByRole("dialog", { name: importEn.paste.previewTitle });
    await expect(dialog.getByTestId("import-apply")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect.poll(() => fieldNames(page)).toEqual(["Team", "Hours"]);
});

test("the element: cells pasted in its shadow root under a strict CSP, pivot-data-load names the paste", async ({ page }) => {
    await page.goto("pages/element-import.html");
    await page.waitForFunction(() => window.__ready === true);
    const report = page.locator("pivot-report");
    await expect(report.getByTestId("pivot-table")).toBeVisible();
    await pasteOn(report.getByTestId("pivot-table"), CELLS, CELLS_HTML);
    await report.getByTestId("import-apply").click();
    await expect.poll(() => fieldNames(report)).toEqual(["Region", "Datum", "Umsatz"]);
    const loads = await page.evaluate(() => window.__loads);
    expect(loads).toHaveLength(1);
    expect(loads[0]).toMatchObject({ cause: "load", rows: 2, file: { name: importEn.pastedName, size: new TextEncoder().encode(CELLS).length, type: "text/plain", pasted: true } });
    expect(loads[0].columns.map((c) => c.type)).toEqual(["string", "date", "number"]);
    expect(await page.evaluate(() => window.__violations)).toEqual([]);
});

test("the real clipboard and keys: copied cells, then Ctrl+V or Cmd+V on the report", async ({ page, browserName, context }) => {
    // Firefox and WebKit in Playwright give a page no clipboard to write; the events above cover them
    test.skip(browserName !== "chromium", "writing the clipboard needs Chromium's clipboard permission");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("?data=sales&import");
    await expect(page.getByTestId("pivot-table")).toBeVisible();
    await page.evaluate((text) => navigator.clipboard.writeText(text), CELLS);
    await page.locator(".pk-root").focus();
    await page.keyboard.press("ControlOrMeta+v");
    const dialog = page.getByRole("dialog", { name: importEn.paste.previewTitle });
    expect((await preview(dialog)).columns).toEqual(["Region", "Datum", "Umsatz"]);
});
