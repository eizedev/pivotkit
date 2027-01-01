// Export → HTML report, Chart as SVG (.svg) and Print or save as PDF: the files a person downloads, the
// report opened on its own (its policy loads and runs nothing), and the print frame the browser's
// dialog prints, with print() stubbed (a headless browser has no dialog).
import { readFile } from "node:fs/promises";
import { REPORT_TEXTS } from "pivotkit-report";
import { capturePrint, expect, test, TEXTS, textOf, toolbar, watchConsole } from "./fixtures.js";

const grandTotal = new RegExp(`^${RegExp.escape(TEXTS.core.grandTotal)}$`);
const printed = (page) => page.evaluate(() => /** @type {any} */ (window).__printed ?? null);

test.describe("Export menu: HTML report, SVG and print", () => {
    test("HTML report (.html): the table as shown, the details, a policy first in <head>; it opens on its own", async ({ page, context }) => {
        await page.goto("?data=tickets");
        await toolbar(page, "export");
        await expect(page.getByTestId("export-html")).toHaveText(new RegExp(RegExp.escape(TEXTS.exportHtml)));
        const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-html").click()]);
        expect(download.suggestedFilename()).toBe("pivotkit-tickets.html");
        await expect(page.locator(".pk-toasts")).toContainText(textOf("toastExported", { file: "pivotkit-tickets.html" }));
        const html = await readFile(await download.path(), "utf8");
        expect(html).toMatch(/^<!doctype html>\n<html lang="en-US" dir="ltr">\n<head>\n<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:/);
        // the table view has no chart in its report
        expect(html).not.toContain("pk-report-chart\"");
        // opened as a page of its own: the table, bold totals, nothing loaded or run
        const report = await context.newPage();
        const problems = watchConsole(report);
        await report.setContent(html);
        const grand = report.locator("th", { hasText: grandTotal }).first();
        await expect(grand).toBeVisible();
        expect(Number(await grand.evaluate((el) => getComputedStyle(el).fontWeight))).toBeGreaterThanOrEqual(700);
        await expect(report.locator("tbody tr").last().locator("td").last()).toHaveText("4,000");
        await expect(report.locator(".pk-report-details")).toContainText(REPORT_TEXTS.en.rows);
        expect(problems).toEqual([]);
        await report.close();
    });

    test("Export -> HTML of a combined table and chart report keeps table and chart synchronized in dark mode (#988)", async ({ page, context }) => {
        await page.goto("?data=sales");
        await page.getByTestId("show-both").click();
        await expect(page.locator('[data-testid="pivot-chart"] canvas')).toBeVisible();
        await expect(page.getByTestId("pivot-table")).toBeVisible();
        await toolbar(page, "export");
        const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-html").click()]);
        const html = await readFile(await download.path(), "utf8");
        const report = await context.newPage();
        const problems = watchConsole(report);
        const inspect = async (colorScheme, media) => {
            await report.emulateMedia({ colorScheme, media });
            await report.setContent(html);
            return report.evaluate(() => {
                const imgs = [...document.querySelectorAll(".pk-report-chart img")];
                return {
                    tableBg: getComputedStyle(document.querySelector(".pk-th.pk-row")).backgroundColor,
                    tableColor: getComputedStyle(document.querySelector(".pk-td")).color,
                    cardBg: getComputedStyle(document.querySelector(".pk-report-chart")).backgroundColor,
                    shownDark: imgs.filter((i) => getComputedStyle(i).display !== "none").map((i) => i.classList.contains("pk-chart-dark")),
                    shownSrc: imgs.find((i) => getComputedStyle(i).display !== "none")?.src ?? ""
                };
            });
        };
        const dark = await inspect("dark", "screen");
        expect(dark.cardBg).toBe(dark.tableBg);
        expect(dark.cardBg).not.toBe("rgb(255, 255, 255)");
        expect(dark.tableColor).not.toBe("rgb(33, 33, 33)");
        expect(dark.shownDark).toEqual([true]);
        expect(Buffer.from(dark.shownSrc.split(",")[1], "base64").toString("utf8")).toContain('fill="#1f1f1f"');
        const light = await inspect("light", "screen");
        expect(light.cardBg).toBe(light.tableBg);
        expect(light.cardBg).toBe("rgb(255, 255, 255)");
        expect(light.shownDark).toEqual([false]);
        expect(Buffer.from(light.shownSrc.split(",")[1], "base64").toString("utf8")).toContain('fill="#ffffff"');
        const print = await inspect("dark", "print");
        expect(print.cardBg).toBe("rgb(255, 255, 255)");
        expect(print.tableBg).toBe("rgb(255, 255, 255)");
        expect(print.shownDark).toEqual([false]);
        expect(problems).toEqual([]);
        await report.close();
    });

    test("HTML report: a host's font weights go along, in the dark theme too (#201)", async ({ page, context }) => {
        await page.goto("?data=tickets&theme=dark");
        await page.addStyleTag({ content: ".pk-root { --pk-weight-strong: 500; --pk-weight-bold: 800; }" });
        await toolbar(page, "export");
        const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-html").click()]);
        const html = await readFile(await download.path(), "utf8");
        expect(html).toContain("--pk-weight-bold:800");
        // the dark theme's colours stay out: a report on paper takes the light ones
        expect(html).toContain("<style>:root{--pk-surface:#ffffff;");
        const report = await context.newPage();
        const problems = watchConsole(report);
        await report.setContent(html);
        const grand = report.locator("th", { hasText: grandTotal }).first();
        await expect(grand).toBeVisible();
        expect(await grand.evaluate((el) => getComputedStyle(el).fontWeight)).toBe("800");
        expect(await report.locator("thead th").first().evaluate((el) => getComputedStyle(el).fontWeight)).toBe("500");
        expect(problems).toEqual([]);
        await report.close();
    });

    test("Chart as SVG (.svg): off while the table is shown, with the reason; with the chart an SVG that draws", async ({ page, context }) => {
        await page.goto("?data=tickets");
        await toolbar(page, "export");
        await expect(page.getByTestId("topic-chart")).toBeDisabled();
        await expect(page.getByTestId("topic-chart")).toContainText(TEXTS.exportPngNeedsChart);
        await page.keyboard.press("Escape");
        await page.getByTestId("show-chart").click();
        await expect(page.locator('[data-testid="pivot-chart"] canvas')).toBeVisible();
        await toolbar(page, "export");
        await page.getByTestId("topic-chart").click();
        const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-svg").click()]);
        expect(download.suggestedFilename()).toBe("pivotkit-tickets.svg");
        const svg = await readFile(await download.path(), "utf8");
        expect(svg).toMatch(/^<svg width="\d+" height="\d+" xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
        expect(svg).not.toMatch(/<script|\son\w+=|\sstyle=/i);
        // the chart's size on the screen, and its categories as text
        const box = await page.getByTestId("pivot-chart").boundingBox();
        expect(Number(/width="(\d+)"/.exec(svg)[1])).toBe(Math.round(box.width));
        // shown as an image, it draws (a broken SVG has no size)
        const viewer = await context.newPage();
        await viewer.setContent(`<img id="i" src="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}">`);
        await expect.poll(() => viewer.locator("#i").evaluate((img) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
        await viewer.close();
    });

    test("Print or save as PDF: the report in a sandboxed frame, styles adopted, the chart inline; the frame goes after printing", async ({ page, browserName }) => {
        await page.goto("?data=tickets");
        await capturePrint(page);
        await page.getByTestId("show-chart").click();
        await expect(page.locator('[data-testid="pivot-chart"] canvas')).toBeVisible();
        await toolbar(page, "export");
        await expect(page.getByTestId("export-print")).toHaveText(new RegExp(RegExp.escape(TEXTS.exportPrint)));
        await page.getByTestId("export-print").click();
        await expect.poll(() => printed(page)).not.toBeNull();
        const p = await printed(page);
        expect(p.sandbox).toBe("allow-same-origin allow-modals");
        expect(p.lang).toBe("en-US");
        expect(p.styleElements).toBe(0);
        expect(p.sheets).toBe(1);
        expect(p.css).toContain("@page");
        expect(p.css).toMatch(/thead \{ display: table-header-group; \}/);
        expect(Number(p.grand)).toBeGreaterThanOrEqual(700);
        expect(p.body).toMatch(/<figure class="pk-report-chart"><svg /);
        expect(p.body).toContain("<table class=\"pk-table\">");
        // nothing was downloaded, nothing said: the dialog is the answer
        await expect(page.locator(".pk-toasts")).not.toContainText(textOf("toastExported", { file: "" }).trim());
        // printing again replaces the frame: one frame, never two
        const frames = page.locator("iframe.pk-print-frame");
        await expect(frames).toHaveCount(1);
        await page.evaluate(() => {
            /** @type {any} */ (window).__printed = null;
        });
        await toolbar(page, "export");
        await page.getByTestId("export-print").click();
        await expect.poll(() => printed(page)).not.toBeNull();
        await expect(frames).toHaveCount(1);
        // the dialog closed (afterprint in the frame): the frame goes. WebKit runs no listener in a
        // frame without scripts (checked: not even one the page adds), so there it stays for the page's
        await page.evaluate(() => document.querySelector("iframe.pk-print-frame").contentWindow.dispatchEvent(new Event("afterprint")));
        if (browserName !== "webkit") {
            await expect(frames).toHaveCount(0);
            await toolbar(page, "export");
            await page.getByTestId("export-print").click();
            await expect(frames).toHaveCount(1);
        }
        await expect(frames).toHaveCount(1);
        // afterprint of the page: the frame goes in every browser
        await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
        await expect(frames).toHaveCount(0);
    });

    test("Print: print() runs in the click, the second time and after too, table and chart (#210)", async ({ page }) => {
        await page.goto("?data=tickets");
        await capturePrint(page);
        const frames = page.locator("iframe.pk-print-frame");
        const printOnce = async () => {
            await page.evaluate(() => {
                /** @type {any} */ (window).__printed = null;
            });
            await toolbar(page, "export");
            await page.getByTestId("export-print").click();
            await expect.poll(() => printed(page)).not.toBeNull();
            return printed(page);
        };
        for (const [n, display] of ["table", "table", "chart", "chart"].entries()) {
            if (display === "chart" && !(await page.locator('[data-testid="pivot-chart"] canvas').count())) {
                await page.getByTestId("show-chart").click();
                await expect(page.locator('[data-testid="pivot-chart"] canvas')).toBeVisible();
            }
            const p = await printOnce();
            // inside the click, with no wait for a load or an animation frame. The
            // first print may wait for the report's modules (they load when Print is pointed at, and
            // Playwright's click comes at once); from the second on they are there
            if (n > 0) {
                expect(p.inClick, `print ${n + 1} (${display})`).toBe(true);
                if (p.activation !== null) {
                    expect(p.activation).toBe(true);
                }
            }
            expect(p.body).toContain('<table class="pk-table">');
            if (display === "chart") {
                expect(p.body).toMatch(/<figure class="pk-report-chart"><svg /);
            } else {
                expect(p.body).not.toContain("pk-report-chart");
            }
            await expect(frames).toHaveCount(1);
        }
        // the menu opened again makes a frame ready; closed without a print, it takes that frame along
        // and leaves the printed one to its dialog
        await toolbar(page, "export");
        await expect(frames).toHaveCount(2);
        await page.keyboard.press("Escape");
        await expect(frames).toHaveCount(1);
        expect(await frames.evaluate((f) => f.contentDocument.body.innerHTML)).toContain('<table class="pk-table">');
        // the dialog closed: the frame goes
        await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
        await expect(frames).toHaveCount(0);
    });

    test("Print: a click before the menu's frame has loaded waits for it and prints once (#210)", async ({ page }) => {
        await page.goto("?data=tickets");
        await capturePrint(page);
        const frames = page.locator("iframe.pk-print-frame");
        await toolbar(page, "export");
        await expect(frames).toHaveCount(1);
        // as if the click came before the menu's frame was there: the print makes and loads its own
        await page.evaluate(() => document.querySelector("iframe.pk-print-frame").remove());
        await page.getByTestId("export-print").click();
        await expect.poll(() => printed(page)).not.toBeNull();
        expect((await printed(page)).body).toContain('<table class="pk-table">');
        expect(await page.evaluate(() => /** @type {any} */ (window).__prints)).toBe(1);
        await expect(frames).toHaveCount(1);
    });

    test("Print: a print() that throws leaves no frame behind and says the export failed (#210)", async ({ page }) => {
        await page.goto("?data=tickets");
        await capturePrint(page);
        await page.evaluate(() => {
            /** @type {any} */ (window).__printThrows = true;
        });
        await toolbar(page, "export");
        await page.getByTestId("export-print").click();
        await expect(page.locator(".pk-toasts")).toContainText("print refused");
        await expect(page.locator("iframe.pk-print-frame")).toHaveCount(0);
    });

    for (const strict of [false, true]) {
        test(`Print: a host that prints the report itself (onExport returns false) gets it, no frame stays${strict ? ", in StrictMode" : ""} (#210)`, async ({ page }) => {
            await page.goto(`pages/host.html?printself${strict ? "&strict" : ""}`);
            await capturePrint(page);
            const frames = page.locator("iframe.pk-print-frame");
            await toolbar(page, "export");
            // the menu's frame, one also after StrictMode's second mount
            await expect(frames).toHaveCount(1);
            await page.getByTestId("export-print").click();
            await expect.poll(() => page.evaluate(() => /** @type {any} */ (window).__hostPrinted ?? null)).toMatch(/\.html$/);
            await expect(frames).toHaveCount(0);
            expect(await page.evaluate(() => /** @type {any} */ (window).__prints ?? 0)).toBe(0);
        });
    }

    test("Print in StrictMode: print() runs in the click from the second print on, one frame (#210)", async ({ page }) => {
        await page.goto("pages/host.html?strict");
        await capturePrint(page);
        const frames = page.locator("iframe.pk-print-frame");
        for (const n of [1, 2, 3]) {
            await page.evaluate(() => {
                /** @type {any} */ (window).__printed = null;
            });
            await toolbar(page, "export");
            await expect(frames).toHaveCount(n === 1 ? 1 : 2);
            await page.getByTestId("export-print").click();
            await expect.poll(() => printed(page)).not.toBeNull();
            if (n > 1) {
                expect((await printed(page)).inClick).toBe(true);
            }
            await expect(frames).toHaveCount(1);
        }
        expect(await page.evaluate(() => /** @type {any} */ (window).__prints)).toBe(3);
    });

    test("Print: a page that gets no animation frame (a hidden one) prints all the same (#210)", async ({ page }) => {
        await page.goto("?data=tickets");
        await capturePrint(page);
        await toolbar(page, "export");
        // a hidden page gets no animation frame: printing waits for none
        await page.evaluate(() => {
            window.requestAnimationFrame = () => 0;
        });
        await page.getByTestId("export-print").click();
        await expect.poll(() => printed(page)).not.toBeNull();
        expect((await printed(page)).body).toContain('<table class="pk-table">');
    });
});
