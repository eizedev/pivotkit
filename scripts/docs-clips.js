// Records the short videos of the documentation site (docs/assets/clips/) from the built playground
// with Playwright's Chromium: what a picture cannot show, such as a drag, a filter set step by step or a
// click on the chart. Build the playground first:
//
//   npm run build:playground && node scripts/docs-clips.js
//   CLIPS=drag-field node scripts/docs-clips.js   # only these clips
//
// Every clip is one entry in CLIPS: the playground's URL parameters, a view for the fragment and the
// steps, played with a visible pointer. Each clip writes `<name>.webm` and `<name>.png`, the poster:
// the last frame, the result of the steps. A clip with `gif` writes `<name>.gif` too: the README shows
// it, as GitHub plays no video from the repository in a README.
//
// - The video is Playwright's screencast (page.screencast, Playwright 1.59 and later). It starts once
//   the report has its data, so a clip holds the steps only. Playwright writes VP9 in WebM; its docs
//   name no format, the file says it. Browsers that play WebM: https://caniuse.com/webm
// - The pointer is Playwright's action decoration (screencast.showActions, cursor "pointer"). Each
//   pointer action is shown for POINTER_MS, so a step's length is its number of moves times that.
// - The report fills the window: the playground's header and frame are hidden, so a clip is the
//   report only.
// - The browser's clock starts at noon of the data snapshot's day (tests/snapshot-day.js), as for the
//   screenshots, so a clip that compares dates with "today" shows the same day in any year.
// - Clips are light only. The site switches pictures by theme with `#only-light`/`#only-dark` on
//   images; it has no such switch for a video.
// - The page that shows a clip uses the pattern in docs/AGENTS.md ("Pages and screenshots").
// - A GIF is made from the screencast's frames (JPEG, each with its time) by sharp: the frames are kept
//   at most GIF_FPS a second, each shown as long as it was on screen, and the last one stays a moment.
//   Playwright's own ffmpeg writes WebM only.
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { mkdir, readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { SNAPSHOT_DAY } from "../tests/snapshot-day.js";
import { unpack } from "../examples/playground/data/sources.js";
import { makeXlsx } from "../packages/pivotkit-xlsx/test/make-xlsx.js";
import { encodeViewLink, hideToasts, openPlayground, openZones, startPlayground } from "./docs-playground.js";

const out = fileURLToPath(new URL("../docs/assets/clips/", import.meta.url));
const SIZE = { width: 800, height: 600 };
/** Frames per second: the pointer and the drag stay smooth, the file stays small. */
const FPS = 12;
/** How long Playwright shows each pointer action, in milliseconds. */
const POINTER_MS = 45;
/** The size a clip should stay under: a reader on a slow line waits for it after pressing play. */
const BUDGET_KB = 500;
/**
 * The window of the README's screenshots (scripts/docs-screenshots.js): the table and the chart side by side.
 * It sets how much room pivotkit has in the recording: the toolbar with all its buttons, a wide table.
 * Keep it at least this size and record at full size. A smaller window, chosen for a smaller file or for
 * larger text once GitHub scales the GIF down, squeezes the report and shows less of what it can do.
 */
const WIDE = { width: 1440, height: 900 };
/**
 * Frames per second of a GIF at most: browsers show a frame of less than 20 ms for 100 ms, so frames are
 * thinned. The screencast sends a frame only when the page changes, so fewer barely shrink the file
 * (8 instead of 10 saved 1 % on the tour).
 */
const GIF_FPS = 10;
/** How long a GIF shows its last frame before it starts again, in milliseconds. */
const GIF_HOLD_MS = 3000;
/**
 * The report alone: the playground's header and footer hidden, the report over the whole window. The
 * tips above the result are hidden too: they take the room the result needs in a small window.
 */
const REPORT_ONLY = ".pg-head, .pg-foot, .pk-tips { display: none !important; } .pk-root { position: fixed !important; inset: 0 !important; margin: 0 !important; border: 0 !important; border-radius: 0 !important; }";

/** The weather by month: the rows a date range filters. */
const MONTHS = encodeViewLink({
    derived: [{ name: "Date by month", field: "Date", by: "yearMonth" }],
    rows: ["Date by month"],
    values: [{ field: "Mean °C", agg: "average", format: "number:1" }]
});

/** Revenue per region as bars: a click on a bar opens its menu. */
const BARS = encodeViewLink({
    rows: ["Region"],
    values: [{ field: "Revenue", agg: "sum", format: "currency:EUR" }],
    sort: [{ field: "Region", by: "value", order: "desc" }],
    display: "chart",
    chart: { type: "bar" }
});

/** Where the pointer is: Playwright's mouse does not say, and a glide starts there. */
const pointer = { x: SIZE.width / 2, y: SIZE.height - 40 };

/**
 * Pixels per pointer step: 50 in the 800 pixels wide window, as many more as a wider window is wider,
 * so a way across the window takes as long in any clip. record() sets it per clip.
 */
let stepPx = 50;

/**
 * Moves the pointer to a point in steps, so the clip shows the way and a drag follows it. A step is one
 * pointer action of POINTER_MS: by default one per stepPx pixels, at least 3, so a short way is quick.
 */
async function glide(page, to, steps = Math.max(3, Math.round(Math.hypot(to.x - pointer.x, to.y - pointer.y) / stepPx))) {
    const from = { ...pointer };
    for (let i = 1; i <= steps; i++) {
        pointer.x = from.x + ((to.x - from.x) * i) / steps;
        pointer.y = from.y + ((to.y - from.y) * i) / steps;
        await page.mouse.move(pointer.x, pointer.y);
    }
}

/** The middle of an element, or a point `dx` from its left edge. */
async function middle(locator, dx) {
    await locator.scrollIntoViewIfNeeded();
    const box = await locator.boundingBox();
    return { x: box.x + (dx ?? box.width / 2), y: box.y + box.height / 2 };
}

/** Glides to an element and clicks it, as a person would. */
async function clickOn(page, locator) {
    await glide(page, await middle(locator));
    await page.mouse.click(pointer.x, pointer.y);
}

/**
 * Drags an element onto another with the mouse, slow enough to see where it goes. `toDx` drops it that
 * far from the target's left edge, such as behind the chips a zone holds; by default in its middle.
 */
async function dragOnto(page, from, to, toDx) {
    await glide(page, await middle(from, 40));
    await page.mouse.down();
    await glide(page, await middle(to, toDx));
    await page.waitForTimeout(400);
    await page.mouse.up();
}

/** Picks an item of a rule from its searchable list: the list opens, the search finds it, Enter picks. */
async function pickItem(page, button, label) {
    await clickOn(page, button);
    await page.getByTestId("picker-search").fill(label);
    await page.waitForTimeout(250);
    await page.getByTestId("picker-search").press("Enter");
}

/**
 * The middle of a bar of the chart, found before the clip starts: the pointer goes along a line through
 * the bars until the tooltip shows, and the bar is where it shows. The pointer goes back afterwards.
 */
async function barMiddle(page) {
    const chart = page.getByTestId("pivot-chart");
    const tooltip = chart.locator(":scope > div:not(:first-child)");
    const box = await chart.boundingBox();
    const y = box.y + box.height * 0.75;
    const on = [];
    for (let x = box.x + box.width * 0.1; x < box.x + box.width * 0.6; x += 6) {
        await page.mouse.move(x, y);
        await page.waitForTimeout(30);
        if (await tooltip.isVisible()) on.push(x);
        else if (on.length) break;
    }
    if (!on.length) throw new Error("docs-clips: no bar found on the chart");
    await page.mouse.move(pointer.x, pointer.y);
    await tooltip.waitFor({ state: "hidden" });
    return { x: (on[0] + on.at(-1)) / 2, y };
}

/**
 * How much slower than the short clips a clip plays: its pointer moves and its pauses take this many
 * times as long. A tour shows many steps to someone who has never seen the report, so it reads slowly.
 * record() sets it per clip.
 */
let pace = 1;

/** Lets the reader see what a step did before the next one starts. */
const pause = (page, ms = 700) => page.waitForTimeout(ms * pace);

/** Clicks an entry of a menu and holds a moment, so the reader sees what opened before the next click. */
async function choose(page, locator) {
    await clickOn(page, locator);
    await pause(page, 350);
}

/**
 * The playground's weather of 14 cities as an Excel workbook, the file someone drops in the tour:
 * one sheet, a header row, the dates as Excel dates. Written by pivotkit-xlsx's test generator.
 */
async function weatherWorkbook() {
    const rows = unpack(JSON.parse(await readFile(new URL("../examples/playground/data/weather.json", import.meta.url), "utf8")));
    const columns = Object.keys(rows[0]);
    const cell = (row, column) => (column === "Date" ? { date: new Date(`${row[column]}T00:00:00Z`) } : row[column]);
    return makeXlsx({ sheets: [{ name: "Weather", rows: [columns, ...rows.map((row) => columns.map((column) => cell(row, column)))] }] });
}

/**
 * The workbook as files a drop carries, made before the clip starts: writing and passing it takes
 * seconds the clip need not show.
 */
async function workbookDrag(page) {
    const base64 = Buffer.from(await weatherWorkbook()).toString("base64");
    return page.evaluateHandle((data) => {
        const transfer = new DataTransfer();
        const type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
        transfer.items.add(new File([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], "weather.xlsx", { type }));
        return transfer;
    }, base64);
}

/**
 * Drops the workbook onto the report and loads it from the preview. A drag from the desktop is not part
 * of the page's picture, so the pointer comes in from the left while the page gets the drag events
 * a browser sends for files (as tests/browser/import-helpers.js does).
 */
async function dropWorkbook(page, files) {
    const report = page.locator(".pk-root");
    const box = await report.boundingBox();
    const at = { clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 };
    Object.assign(pointer, { x: 10, y: at.clientY });
    await page.mouse.move(pointer.x, pointer.y);
    await report.dispatchEvent("dragenter", { dataTransfer: files, ...at });
    await report.dispatchEvent("dragover", { dataTransfer: files, ...at });
    await glide(page, { x: at.clientX, y: at.clientY });
    await pause(page, 300);
    await report.dispatchEvent("drop", { dataTransfer: files, ...at });
    await page.getByTestId("import-apply").waitFor();
    await pause(page, 1200);
    await choose(page, page.getByTestId("import-apply"));
    await page.getByTestId("import-apply").waitFor({ state: "detached" });
    await pause(page, 300);
}

/** A field into Rows, Date into Columns (grouped by quarter by itself), Mean °C into Values. */
async function buildReport(page, rows) {
    const field = (name) => page.locator(`.pk-field[data-field="${name}"]`);
    await dragOnto(page, field(rows), page.locator('[data-zone="rows"]'));
    await openZones(page);
    await dragOnto(page, field("Date"), page.locator('[data-zone="cols"]'));
    await dragOnto(page, field("Mean °C"), page.locator('[data-zone="values"]'));
    await pause(page);
}

/** A file brings no defaults: the temperatures are summed, so the value is summarized by average. */
async function averageOf(page) {
    await choose(page, page.getByTestId("chip-menu-Sum of Mean °C"));
    await choose(page, page.getByTestId("topic-summarize"));
    await choose(page, page.getByTestId("agg-average"));
    await page.keyboard.press("Escape");
    await pause(page);
}

/** A colour scale on the average temperatures, blue to orange: cold to warm. */
async function colourScale(page) {
    await choose(page, page.getByTestId("chip-menu-Average of Mean °C"));
    await choose(page, page.getByTestId("cond-colorScale"));
    await choose(page, page.getByTestId("topic-scaleColors"));
    await choose(page, page.locator('[data-pk-item="scale-blueOrange"]'));
    await pause(page);
    await page.keyboard.press("Escape");
    await pause(page, 300);
}

/** Only Europe picked in the filter of Continent, wherever Continent is, with its Only button. */
async function keepEurope(page) {
    await choose(page, page.getByTestId("chip-menu-Continent"));
    await choose(page, page.getByTestId("topic-filter"));
    // "Only" beside the item: one click, and the report never shows nothing in between
    await choose(page, page.getByRole("button", { name: "Only: Europe" }));
    await pause(page);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await pause(page, 300);
}

/** Back to the table alone, with the field list and the zones open again for the next field. */
async function backToTable(page) {
    await choose(page, page.getByTestId("show-table"));
    await choose(page, page.getByTestId("expand-fields"));
    await choose(page, page.getByTestId("layout-summary"));
}

/** Country into Rows under Continent, then only Europe: the countries of Europe, each with its cities' average. */
async function europeByCountry(page) {
    const rows = page.locator('[data-zone="rows"]');
    // behind Continent, at the end of the zone: Country goes under it
    await dragOnto(page, page.locator('.pk-field[data-field="Country"]'), rows, (await rows.boundingBox()).width - 30);
    await pause(page);
    await keepEurope(page);
}

/** The field list and the zones folded away, the table and the chart side by side over the whole width. */
async function tableAndChart(page) {
    await choose(page, page.getByTestId("collapse-fields"));
    await choose(page, page.getByTestId("layout-summary"));
    await choose(page, page.getByTestId("show-both"));
    await page.locator('[data-testid="pivot-chart"] canvas').waitFor();
    await pause(page, 1200);
}

/** Table settings › the subtotal rows switched off: one row per country, Europe's own row gone. */
async function noSubtotals(page) {
    // the table alone has one settings button; beside the chart it is "table-settings"
    await choose(page, page.getByTestId("view-settings"));
    await choose(page, page.getByTestId("total-rowSubtotals"));
    await pause(page);
    await page.keyboard.press("Escape");
    await pause(page, 300);
}

/**
 * A click on a number of a row opens the rows behind it, Enlarge gives them the whole report; then closed.
 * Each holds longer than a menu: the reader takes in a new panel of rows.
 */
async function rowsBehind(page, row) {
    await choose(page, page.locator('[data-testid="pivot-table"] tr', { hasText: row }).locator("td.pk-clickable").nth(2));
    const panel = page.getByTestId("drill-panel");
    await panel.waitFor();
    await pause(page, 1200);
    await choose(page, page.getByTestId("drill-enlarge"));
    await pause(page, 2600);
    await choose(page, panel.getByRole("button", { name: "Close" }));
}

/** The report saved as a view; Views then lists it. */
async function saveView(page, name) {
    await choose(page, page.getByTestId("views"));
    await choose(page, page.getByTestId("save-as"));
    await page.keyboard.type(name, { delay: 70 });
    await page.keyboard.press("Enter");
    await pause(page, 1500);
    await page.keyboard.press("Escape");
}

/** Export › Excel workbook: the menu shows what else there is, the click downloads the file. */
async function exportExcel(page) {
    await choose(page, page.getByTestId("export"));
    await pause(page, 900);
    const download = page.waitForEvent("download");
    await choose(page, page.getByTestId("export-xlsx"));
    await download;
}

/**
 * `toasts` keeps the notes at the bottom of the report: a tour shows what a save or an export said.
 * `pace` slows a clip down (see pace above).
 * @type {{ name: string, query: string, hash?: string, chart?: boolean, size?: { width: number, height: number }, gif?: { budgetKb: number },
 *   budgetKb?: number, toasts?: boolean, pace?: number, before?: (page: import("@playwright/test").Page) => Promise<any>,
 *   play: (page: import("@playwright/test").Page, ready: any) => Promise<void> }[]}
 */
const CLIPS = [
    {
        // docs/use/fields.md: a field dragged from the list into Rows; the table groups by it
        name: "drag-field",
        query: "data=sales&empty",
        play: (page) => dragOnto(page, page.locator('.pk-field[data-field="Region"]'), page.locator('[data-zone="rows"]'))
    },
    {
        // for docs/use/filters.md: the months kept to a range with a rule, "is between" Jun 2024 and Aug 2024
        name: "filter-dates",
        query: "data=weather&empty",
        hash: MONTHS,
        before: openZones,
        play: async (page) => {
            const menu = page.locator(".pk-chip-menu");
            await clickOn(page, page.getByTestId("chip-menu-Date by month"));
            await clickOn(page, menu.getByTestId("topic-filter"));
            const rules = menu.getByTestId("section-rules");
            if ((await rules.getAttribute("aria-expanded")) !== "true") await clickOn(page, rules);
            await clickOn(page, menu.getByTestId("rule-add-item"));
            // a native select's list is not part of the page's picture: the choice shows in the field
            await glide(page, await middle(menu.getByTestId("rule-item-op")));
            await menu.getByTestId("rule-item-op").selectOption("between");
            await page.waitForTimeout(250);
            await pickItem(page, menu.getByTestId("rule-item-value"), "Jun 2024");
            await pickItem(page, menu.getByTestId("rule-item-value2"), "Aug 2024");
            await page.waitForTimeout(300);
            await page.keyboard.press("Escape");
            await page.keyboard.press("Escape");
        }
    },
    {
        // for docs/use/drill-down.md: a click on a bar opens its menu, Show the rows lists the rows behind it
        name: "chart-rows",
        query: "data=sales&empty",
        hash: BARS,
        chart: true,
        before: barMiddle,
        play: async (page, bar) => {
            await glide(page, bar);
            await page.mouse.click(bar.x, bar.y);
            await page.waitForTimeout(500);
            await clickOn(page, page.getByRole("menu").getByRole("menuitem", { name: "Show the rows" }));
            await page.getByTestId("drill-panel").waitFor();
        }
    },
    {
        // README.md as a GIF, docs/index.md as a video: the tour, from a dropped workbook to the Excel export.
        // The README's first picture: legible at full width first, its weight second. The video plays when
        // asked, so the docs' start page stays fast
        name: "tour",
        query: "data=tickets&empty&import",
        size: WIDE,
        gif: { budgetKb: 6000 },
        toasts: true,
        pace: 1.3,
        // Playwright's VP9 at this size weighs about as much as the GIF; it loads only when played
        budgetKb: 7000,
        before: workbookDrag,
        play: async (page, files) => {
            await dropWorkbook(page, files);
            // six continents: a chart of six lines, the southern seasons against the northern ones
            await buildReport(page, "Continent");
            await averageOf(page);
            await colourScale(page);
            await tableAndChart(page);
            await backToTable(page);
            await europeByCountry(page);
            await noSubtotals(page);
            await rowsBehind(page, "Italy");
            await saveView(page, "Europe by country");
            await exportExcel(page);
        }
    }
];

/**
 * Writes the frames as a GIF at the window's size: at most GIF_FPS frames a second, each shown until the
 * next one it keeps, the last one for GIF_HOLD_MS.
 * @param {{ data: Buffer, timestamp: number }[]} frames  timestamps in milliseconds, as Playwright gives them
 */
async function writeGif(frames, path) {
    const step = 1000 / GIF_FPS;
    const picked = [];
    for (const frame of frames) if (!picked.length || frame.timestamp - picked.at(-1).timestamp >= step) picked.push(frame);
    // a GIF counts in hundredths of a second
    const delay = picked.map((frame, i) => (i + 1 < picked.length ? Math.max(20, Math.round((picked[i + 1].timestamp - frame.timestamp) / 10) * 10) : GIF_HOLD_MS));
    await sharp(picked.map((frame) => frame.data), { join: { animated: true } }).gif({ delay, loop: 0, effort: 10, interFrameMaxError: 0 }).toFile(path);
}

/** Prints a file's size, and that it is over `budget` KB. */
async function report(file, budget) {
    const kb = Math.round((await stat(file)).size / 1024);
    console.log(`${file.slice(out.length)} ${kb} KB${kb > budget ? `, over ${budget} KB: shorten its steps` : ""}`);
}

/** Records one clip, its poster and, with `gif`, its GIF; the page closes even when a step fails. */
async function record(browser, base, clip) {
    const size = clip.size ?? SIZE;
    stepPx = (50 * size.width) / SIZE.width;
    pace = clip.pace ?? 1;
    const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1, reducedMotion: "reduce", colorScheme: "light" });
    try {
        await page.clock.setSystemTime(SNAPSHOT_DAY);
        await openPlayground(page, base, { query: `${clip.query}&height=${size.height}`, hash: clip.hash, theme: "light" });
        await page.addStyleTag({ content: REPORT_ONLY });
        if (!clip.toasts) await hideToasts(page);
        if (clip.chart) await page.locator('[data-testid="pivot-chart"] canvas').waitFor();
        const ready = await clip.before?.(page);
        Object.assign(pointer, { x: size.width / 2, y: size.height - 40 });
        await page.mouse.move(pointer.x, pointer.y);
        // fonts and the first frame
        await page.waitForTimeout(400);
        const webm = `${out}${clip.name}.webm`;
        /** @type {{ data: Buffer, timestamp: number }[]} */
        const frames = [];
        await page.screencast.start({ path: webm, size, fps: FPS, ...(clip.gif ? { quality: 90, onFrame: ({ data, timestamp }) => frames.push({ data, timestamp }) } : {}) });
        await page.screencast.showActions({ cursor: "pointer", duration: POINTER_MS * pace, style: { title: "display: none" } });
        await page.waitForTimeout(600);
        await clip.play(page, ready);
        // the result stays a moment, and is the poster
        await page.waitForTimeout(1200);
        await page.screencast.hideActions();
        await page.screenshot({ path: `${out}${clip.name}.png` });
        await page.screencast.stop();
        await report(webm, clip.budgetKb ?? BUDGET_KB);
        if (clip.gif) {
            await writeGif(frames, `${out}${clip.name}.gif`);
            await report(`${out}${clip.name}.gif`, clip.gif.budgetKb);
        }
    } finally {
        await page.close();
    }
}

const only = process.env.CLIPS?.split(",");
const unknown = only?.filter((name) => !CLIPS.some((c) => c.name === name));
if (unknown?.length) throw new Error(`docs-clips: no clip named ${unknown.join(", ")}`);
const playground = await startPlayground(4175);
try {
    await mkdir(out, { recursive: true });
    const browser = await chromium.launch();
    try {
        for (const clip of CLIPS.filter((c) => !only || only.includes(c.name))) await record(browser, playground.base, clip);
    } finally {
        await browser.close();
    }
} finally {
    playground.stop();
}
