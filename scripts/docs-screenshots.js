// Takes the screenshots of the documentation site (docs/assets/screenshots/) from the built playground
// with Playwright's Chromium, so they show the current UI. Build the playground first:
//
//   npm run build:playground && node scripts/docs-screenshots.js
//   SHOTS=quick-rows,chart node scripts/docs-screenshots.js   # only these shots
//
// docs-shots.js lists the playground views and the print templates rendered by pivotkit-report.
// Each shot gives two pictures, `<name>-light.png` and `<name>-dark.png`, which the pages show with
// `#only-light` and `#only-dark`.
// The generated data has a fixed seed, the real data is a committed snapshot and the browser's clock
// starts at noon of the snapshot's day (tests/snapshot-day.js), so the numbers are the same on every run,
// also for filters relative to today. The clock runs on from there: a clock that stands still stops
// ECharts' animations midway, and a chart can show its labels without its slices. A shot opened from
// a link hides the toast the link gives.
//
// One picture is not taken here: xlsx-result-light.png and xlsx-result-dark.png (one image twice,
// since a workbook has no dark theme). Take it again by hand when the export's look changes:
//   1. pivotkit render weather.pivotkit.json --data weather.csv -o weather.xlsx
//   2. Open it in Microsoft Excel for Mac at 100 % on a Retina screen. Set Excel's region to one that
//      writes a decimal point (en_US): Excel formats numbers by its region (AppleLocale).
//   3. Capture Excel's window only (screencapture -o -l <window id>) and crop it to cells A1:N16.
//      Or let Excel copy these cells (AppleScript: copy picture, appearance screen) and draw the PDF from
//      the clipboard at double size. This leaves out the lines of the frozen panes.
//   4. Replace both PNGs and run node scripts/docs-previews.js for the start page.
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { hideToasts, openPlayground, startPlayground } from "./docs-playground.js";
import { writePreviews } from "./docs-previews.js";
import { REPORT_SHOTS, SHOTS } from "./docs-shots.js";
import { SNAPSHOT_DAY } from "../tests/snapshot-day.js";
import { screenshotPng } from "./screenshot-png.js";

const out = fileURLToPath(new URL("../docs/assets/screenshots/", import.meta.url));
const THEMES = ["light", "dark"];

/**
 * Waits until the chart's canvas, where one shows, stays the same for 300 ms, at most 5 s: an update after the first
 * draw (a resize, labels that need room) animates again, and a picture taken during it shows a
 * half-drawn chart.
 */
async function chartSettled(page) {
    const canvas = page.locator('[data-testid="pivot-chart"] canvas').first();
    if (!(await canvas.count())) return;
    let last = "";
    for (const end = Date.now() + 5000; Date.now() < end;) {
        const now = await canvas.evaluate((el) => el.toDataURL());
        if (now === last) return;
        last = now;
        await page.waitForTimeout(300);
    }
}

/** Takes the report shots: the HTML report opened as a page of its own, as a reader opens the file. */
async function reportShots(browser, only) {
    const shots = REPORT_SHOTS.filter((s) => !only || only.includes(s.name));
    if (!shots.length) return;
    const [{ render }, { readFile: readTable }, echarts, { buildExamples }] = await Promise.all([import("pivotkit-report"), import("pivotkit-core/import"), import("echarts"), import("./examples.js")]);
    const built = await buildExamples();
    const { encode } = await import("pivotkit-core");
    const data = encode(await readTable(new File([built.files.get("sales.csv")], "sales.csv")));
    for (const shot of shots) {
        const report = await render(built.files.get(shot.view), data, { format: "html", echarts, template: built.files.get(shot.template), source: "sales.csv", now: "2026-11-13T10:00:00Z" });
        for (const theme of shot.light ? ["light"] : THEMES) {
            const page = await browser.newPage({ viewport: shot.size, deviceScaleFactor: 1, reducedMotion: "reduce", colorScheme: theme });
            await page.setContent(report.text);
            const picture = await screenshotPng(await page.screenshot());
            await page.close();
            for (const name of shot.light ? THEMES.map((t) => `${shot.name}-${t}.png`) : [`${shot.name}-${theme}.png`]) {
                await writeFile(`${out}${name}`, picture);
                console.log(name);
            }
        }
    }
}

const playground = await startPlayground(4174);
try {
    await mkdir(out, { recursive: true });
    const browser = await chromium.launch();
    const only = process.env.SHOTS?.split(",");
    for (const shot of SHOTS.filter((s) => !only || only.includes(s.name))) {
        for (const theme of THEMES) {
            const page = await browser.newPage({ viewport: shot.size, deviceScaleFactor: 1, reducedMotion: "reduce", colorScheme: theme });
            await page.clock.setSystemTime(SNAPSHOT_DAY);
            await openPlayground(page, playground.base, { query: shot.query, hash: shot.hash, theme });
            // "Opened the view from the link" is no part of what a shot shows
            if (shot.hash) await hideToasts(page);
            if (shot.chart) await page.locator('[data-testid="pivot-chart"] canvas').waitFor();
            if (shot.open) await shot.open(page);
            // fonts, the chart's first frame, the popover's position
            await page.waitForTimeout(600);
            await chartSettled(page);
            const name = `${shot.name}-${theme}.png`;
            const picture = await page.screenshot({ fullPage: Boolean(shot.fullPage) });
            await writeFile(`${out}${name}`, await screenshotPng(picture));
            await page.close();
            console.log(name);
        }
    }
    await reportShots(browser, only);
    await browser.close();
    await writePreviews(only);
} finally {
    playground.stop();
}
