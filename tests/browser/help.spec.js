// The report's "How do I…?" help (#919, pivotkit-react's help-*.js): it never opens by itself; its
// list has a search and the questions in their groups; every question's Show me ends with its control
// marked by a ring of its own and visible, with the step on a card beside it, at desktop and phone
// width, light and dark, English and German; Escape goes back and gives the focus back; More holds
// the help and its button's switch; help={false} and help="more"; a host's docsUrl in every link;
// the web component's shadow root; a host's own questions (helpTopics): listed first, a built-in one
// left out, past HELP_LIST only by the search, their own links, and Show me on an element of the page
// (pages/element/help.html). tests/help-docs.test.js checks that the docs anchors exist, pivotkit-react's
// test/help.test.js what Show me plans for each question and how helpTopics is checked.
import { expect, test, textOf, toolbar, twoFrames, TEXTS } from "./fixtures.js";
import { HELP_GROUPS, HELP_LIST, HELP_TEXTS, HELP_TOPICS } from "../../packages/pivotkit-react/src/help-topics.js";

const PHONE = { width: 390, height: 844 };
/** The ring's colour in each theme (styles.css: --pk-guide-ring). */
const RING = { light: "rgb(181, 74, 0)", dark: "rgb(255, 166, 92)" };

/** The playground as the docs site embeds it (a date in Columns), or another data set, with its data and toolbar settled. */
async function open(page, query = "", data = "weather") {
    await page.goto(`?data=${data}${query}`);
    await expect(page.locator('[data-testid="pivot-table"], [data-testid="empty-state"]').first()).toBeVisible();
    await expect(page.getByTestId("skeleton")).toHaveCount(0);
    await twoFrames(page);
}

/** Opens the help from its button, or from More where the button is not in the toolbar. */
async function openHelp(page) {
    const button = page.getByTestId("help");
    if (await button.count()) {
        await button.click();
    } else {
        await page.getByTestId("more").click();
        await page.getByTestId("more-help").click();
    }
    await expect(page.getByTestId("help-list")).toBeVisible();
}

/**
 * Whether the marked control is in the window, not under anything else of the page (the card takes
 * no pointer, so a point under it finds the control), and not under the card's box.
 */
function markedInView(page) {
    return page.evaluate(() => {
        const marked = document.querySelector("[data-pk-guided]");
        const card = document.querySelector('[data-testid="help-card"]');
        if (!marked || !card) return "nothing marked";
        const r = marked.getBoundingClientRect();
        const x = r.left + Math.min(r.width / 2, 40);
        const y = r.top + r.height / 2;
        if (r.width === 0 || r.top < 0 || r.bottom > innerHeight + 1 || r.left < 0 || r.right > innerWidth + 1) return `out of the window: ${JSON.stringify(r)}`;
        const hit = document.elementFromPoint(x, y);
        if (!hit || !(marked.contains(hit) || hit.contains(marked))) return `covered by ${hit?.className}`;
        const c = card.getBoundingClientRect();
        if (c.width === 0 || c.top < 0 || c.bottom > innerHeight + 1) return "the card is not in the window";
        if (x >= c.left && x <= c.right && y >= c.top && y <= c.bottom) return "the card covers it";
        return "ok";
    });
}

test("the help never opens by itself; its button names it, its list has a search and the questions in groups", async ({ page }) => {
    await open(page);
    await expect(page.getByTestId("help")).toHaveAccessibleName(textOf("helpButton"));
    await expect(page.getByTestId("help")).toHaveAttribute("aria-haspopup", "dialog");
    // a moment with nothing done: still closed
    await page.waitForTimeout(300); // a fixed sleep: checks that nothing opens for a while
    await expect(page.getByTestId("help-panel")).toHaveCount(0);
    await page.getByTestId("help").click();
    const dialog = page.getByRole("dialog", { name: textOf("helpButton") });
    await expect(dialog).toBeVisible();
    // the search takes the focus; the list is a list box, not a menu
    await expect(page.getByTestId("help-search")).toBeFocused();
    await expect(dialog.getByRole("menu")).toHaveCount(0);
    const list = dialog.getByRole("listbox");
    await expect(list.getByRole("group")).toHaveText([/^Fields/, /^Filter and sort/, /^Table/, /^Chart/, /^Values/, /^Export and more/, /Keyboard shortcuts/]);
    // the playground offers drill-down, saving, links and files: the twelve questions asked most, then
    // the shortcuts; below them, outside the list, All questions with how many there are
    const first = HELP_TOPICS.filter((t) => t.top);
    expect(first.length).toBeLessThanOrEqual(HELP_LIST);
    await expect(list.getByRole("option")).toHaveText([...first.map((t) => t.question.en), textOf("shortcutsTitle")]);
    const all = dialog.getByTestId("help-all");
    await expect(all).toHaveAccessibleName(new RegExp(`^${HELP_TEXTS.en.all} \\(\\d+\\)$`));
    await expect(list.getByTestId("help-all")).toHaveCount(0);
    // the down arrow goes from the search into the list, and on past the shortcuts to All questions
    await page.keyboard.press("ArrowDown");
    await expect(page.getByTestId(`help-${first[0].id}`)).toBeFocused();
    await page.keyboard.press("End");
    await expect(all).toBeFocused();
    // the search finds every question, also one not listed first, also by another word (N1 of the review)
    const width = await dialog.evaluate((el) => el.getBoundingClientRect().width);
    await page.getByTestId("help-search").fill("own file");
    await expect(list.getByRole("option")).toHaveText([HELP_TOPICS.find((t) => t.id === "load-data").question.en]);
    await expect(all).toHaveCount(0);
    await page.getByTestId("help-search").fill("excel");
    await expect(list.getByRole("option")).toHaveText(["How do I export to Excel?", "How do I use my own file?"]);
    await page.getByTestId("help-search").fill("pdf");
    await expect(list.getByRole("option")).toHaveText(["How do I print or save as PDF?"]);
    await page.getByTestId("help-search").fill("nothing like it");
    await expect(page.getByTestId("help-nothing")).toHaveText(HELP_TEXTS.en.nothing);
    // the popover keeps its width, and the way out clears the search
    expect(await dialog.evaluate((el) => el.getBoundingClientRect().width)).toBe(width);
    await page.getByTestId("help-clear").click();
    await expect(page.getByTestId("help-search")).toHaveValue("");
    await expect(page.getByTestId("help-search")).toBeFocused();
    await expect(list.getByRole("option")).toHaveCount(first.length + 1);
});

test("All questions: every question in its group as a level of its own; Back and Escape go back the way they came", async ({ page }) => {
    await open(page);
    await page.getByTestId("help").click();
    await page.getByTestId("help-all").click();
    await expect(page.getByTestId("help-title")).toHaveText(HELP_TEXTS.en.all);
    await expect(page.getByTestId("help-title")).toBeFocused();
    const list = page.getByTestId("help-list");
    await expect(list.getByRole("group")).toHaveText([/^Fields/, /^Filter and sort/, /^Table/, /^Chart/, /^Values/, /^Export and more/]);
    // every question the playground offers (full screen only where the browser can)
    const full = await page.evaluate(() => document.fullscreenEnabled);
    await expect(list.getByRole("option")).toHaveCount(HELP_TOPICS.length - (full ? 0 : 1));
    await expect(page.getByTestId("help-all")).toHaveCount(0);
    // the list scrolls in its level: a fade at its edge says it goes on (M2 of the review)
    await expect(list).toHaveAttribute("data-pk-more", "");
    // a question there, then Back: All questions again, the focus on the question
    await page.getByTestId("help-undo").click();
    await expect(page.getByTestId("help-title")).toHaveText("How do I undo a step?");
    // the title takes the focus without a ring around it (N4 of the review)
    await expect(page.getByTestId("help-title")).toBeFocused();
    expect(await page.getByTestId("help-title").evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("none");
    await page.getByTestId("help-back").click();
    await expect(page.getByTestId("help-title")).toHaveText(HELP_TEXTS.en.all);
    await expect(page.getByTestId("help-undo")).toBeFocused();
    await page.getByTestId("help-undo").click();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("help-undo")).toBeFocused();
    // Escape on All questions: the list, the focus on All questions; again: closed
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("help-all")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("help-panel")).toHaveCount(0);
});

test("a question opens its answer as a level with Back: steps, Show me, the docs; Escape goes back, then closes", async ({ page }) => {
    await open(page);
    await page.getByTestId("help").click();
    await page.getByTestId("help-top-n").click();
    await expect(page.getByTestId("help-title")).toHaveText("How do I show only the top 10?");
    await expect(page.getByTestId("help-title")).toBeFocused();
    await expect(page.getByTestId("help-steps").getByRole("listitem")).toHaveText(["Click a field in Rows: its menu opens.", "Choose “Top items”, then “Top 10” or a count of your own."]);
    await expect(page.getByTestId("help-show")).toHaveText(HELP_TEXTS.en.showMe);
    const docs = page.getByTestId("help-docs");
    await expect(docs).toHaveAttribute("href", /\/use\/filters\/#top-n$/);
    await expect(docs).toHaveAttribute("target", "_blank");
    await expect(docs).toHaveAccessibleName(`${HELP_TEXTS.en.readMore} ↗ ${HELP_TEXTS.en.newTab}`);
    // Escape: back to the list, the focus on the question; again: closed, the focus on the button
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("help-top-n")).toBeFocused();
    await page.getByTestId("help-top-n").click();
    await page.getByTestId("help-back").click();
    await expect(page.getByTestId("help-top-n")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("help-panel")).toHaveCount(0);
    await expect(page.getByTestId("help")).toBeFocused();
    // the keyboard shortcuts are the list's last row
    await page.getByTestId("help").click();
    await page.getByTestId("help-shortcuts").click();
    await expect(page.getByTestId("help-title")).toHaveText(textOf("shortcutsTitle"));
    await expect(page.getByTestId("shortcuts")).toContainText("Undo");
});

test("Show me opens the field's menu, marks the entry, and one Escape closes menu and card, the focus on the chip", async ({ page }) => {
    await open(page);
    await page.getByTestId("help").click();
    await page.getByTestId("help-filter").click();
    await page.getByTestId("help-show").click();
    const marked = page.locator(".pk-chip-menu [data-pk-guided]");
    await expect(marked).toHaveAttribute("data-testid", "topic-filter");
    // the marked entry takes the focus, so Enter runs the step; the card says the step
    await expect(marked).toBeFocused();
    await expect(page.getByTestId("help-card")).toHaveText("Choose “Filter”.");
    await expect(page.getByTestId("help-card")).toHaveAttribute("role", "status");
    // the card describes the marked entry for a screen reader (N3 of the review)
    const cardId = await page.getByTestId("help-card").getAttribute("id");
    await expect(marked).toHaveAttribute("aria-describedby", new RegExp(`(^| )${cardId.replace(/[^\w]/g, "\\$&")}$`));
    expect(await markedInView(page)).toBe("ok");
    // its own ring, not the focus ring
    await expect.poll(() => marked.evaluate((el) => getComputedStyle(el).boxShadow)).toContain(RING.light);
    await page.keyboard.press("Escape");
    await expect(page.locator(".pk-popover")).toHaveCount(0);
    await expect(page.getByTestId("help-card")).toHaveCount(0);
    await expect(page.locator("[data-pk-guided]")).toHaveCount(0);
    await expect(page.getByTestId("chip-menu-City")).toBeFocused();
    // the reader acts: Enter on the marked entry opens its level, and the card goes
    await page.getByTestId("help").click();
    await page.getByTestId("help-filter").click();
    await page.getByTestId("help-show").click();
    await expect(page.locator("[data-pk-guided]")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator(".pk-chip-menu").getByTestId("level-filter")).toBeVisible();
    await expect(page.getByTestId("help-card")).toHaveCount(0);
});

/** The data set a question's Show me needs: a number in Rows, for its ranges. */
const DATA = { "number-ranges": "earthquakes" };

for (const [size, viewport] of [["1280 px", { width: 1280, height: 900 }], ["390 px", PHONE]]) {
    for (const lang of ["en", "de"]) {
        for (const theme of ["light", "dark"]) {
            for (const group of HELP_GROUPS) {
            test(`every question's Show me ends with its control marked and visible: ${group}, ${size}, ${lang}, ${theme}`, async ({ page }) => {
                test.slow();
                await page.setViewportSize(viewport);
                for (const topic of HELP_TOPICS.filter((t) => t.group === group)) {
                    await open(page, `&lang=${lang}&theme=${theme}`, DATA[topic.id]);
                    // a phone report first draws its field list, then folds it behind the Fields button
                    // once it has measured its width: pick only after that, as a reader's tap comes
                    if (viewport === PHONE) await expect(page.getByTestId("field-list")).toBeHidden();
                    await openHelp(page);
                    // a question not listed first: by the search
                    if (!(await page.getByTestId(`help-${topic.id}`).count())) await page.getByTestId("help-search").fill(topic.question[lang]);
                    // full screen only where the browser can do it
                    if (topic.needs === "fullScreen" && !(await page.evaluate(() => document.fullscreenEnabled))) {
                        await expect(page.getByTestId(`help-${topic.id}`)).toHaveCount(0);
                        continue;
                    }
                    await page.getByTestId(`help-${topic.id}`).click();
                    await expect(page.getByTestId("help-title")).toHaveText(topic.question[lang]);
                    await expect(page.getByTestId("help-none"), topic.id).toHaveCount(0);
                    await page.getByTestId("help-show").click();
                    await expect(page.getByTestId("help-card"), topic.id).toBeVisible();
                    await expect(page.locator("[data-pk-guided]"), topic.id).toHaveCount(1);
                    // the card and the menu settle (the menu fades in): then judged
                    await expect.poll(() => markedInView(page), { message: topic.id }).toBe("ok");
                    // its own ring, once it has drawn (a cell's ring fades in)
                    await expect.poll(() => page.locator("[data-pk-guided]").evaluate((el) => getComputedStyle(el).boxShadow), { message: topic.id }).toContain(RING[theme]);
                    await expect(page.getByTestId("help-card"), topic.id).not.toHaveText("");
                }
            });
            }
        }
    }
}

test("sorting by the numbers: Show me marks the one entry the step names, Largest … first (H1 of the review)", async ({ page }) => {
    await open(page);
    await page.getByTestId("help").click();
    await page.getByTestId("help-sort-value").click();
    const step = page.getByTestId("help-steps").getByRole("listitem").nth(1);
    await expect(step).toHaveText(/^Choose “Largest (.+) first” or “Smallest \1 first”\. With two or more values, they are under “Sort by value”\. A click on the header of a value's column in the table sorts too\.$/);
    const said = await step.textContent();
    await page.getByTestId("help-show").click();
    const marked = page.locator("[data-pk-guided]");
    await expect(marked).toHaveCount(1);
    await expect(marked).toHaveAttribute("role", "menuitemradio");
    await expect(marked).toHaveText(/^Largest .+ first$/);
    await expect(page.getByTestId("help-card")).toHaveText(said);
});

test("a control that draws no mark of its own: Show me marks it, describes it and takes the mark away again", async ({ page }) => {
    await open(page);
    await page.getByTestId("help").click();
    await page.getByTestId("help-all").click();
    await page.getByTestId("help-swap").click();
    await page.getByTestId("help-show").click();
    const swap = page.getByTestId("swap");
    await expect(swap).toHaveAttribute("data-pk-guided", "");
    await expect(page.getByTestId("help-card")).toHaveText("Click “Swap rows and columns” in the heading row of “Fields in the report”. On a phone, it shows its icon alone.");
    await expect.poll(() => swap.evaluate((el) => getComputedStyle(el).boxShadow)).toContain(RING.light);
    await expect(swap).toHaveAttribute("aria-describedby", await page.getByTestId("help-card").getAttribute("id"));
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("help-card")).toHaveCount(0);
    await expect(swap).not.toHaveAttribute("data-pk-guided");
    await expect(swap).not.toHaveAttribute("aria-describedby");
});

test("a question about the chart while the table shows: the answer and Show me both start with the tab Chart", async ({ page }) => {
    await open(page);
    await page.getByTestId("help").click();
    await page.getByTestId("help-all").click();
    await page.getByTestId("help-legend").click();
    const first = "The chart is not shown now: switch to the tab “Chart” first.";
    await expect(page.getByTestId("help-steps").getByRole("listitem").first()).toHaveText(first);
    await page.getByTestId("help-show").click();
    await expect(page.locator("[data-pk-guided]")).toHaveAttribute("data-testid", "show-chart");
    await expect(page.getByTestId("help-card")).toHaveText(first);
    // on the chart: the step drops out, Show me opens Chart settings at Reference lines, the row
    // whole in the menu's window, not under the fade at its edge (UX review of round 3)
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("show-chart")).toHaveAttribute("aria-selected", "true");
    await page.getByTestId("help").click();
    await page.getByTestId("help-all").click();
    await page.getByTestId("help-reference-line").click();
    await expect(page.getByTestId("help-steps").getByRole("listitem")).toHaveCount(2);
    await page.getByTestId("help-show").click();
    const marked = page.locator("[data-pk-guided]");
    await expect(marked).toHaveAttribute("data-testid", "topic-lines");
    await expect
        .poll(() =>
            marked.evaluate((el) => {
                const r = el.getBoundingClientRect();
                const body = el.closest(".pk-level-first, .pk-level-body") ?? el.closest(".pk-popover");
                const b = body.getBoundingClientRect();
                // the fade covers the last 3.5em of a list that goes on
                const fade = body.hasAttribute("data-pk-more") ? 3.5 * parseFloat(getComputedStyle(body).fontSize) : 0;
                return r.top >= b.top - 1 && r.bottom <= b.bottom - fade + 1;
            })
        )
        .toBe(true);
});

test("on a phone the answer says first what is folded away or in More (H2 of the review)", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await open(page);
    await expect(page.getByTestId("field-list")).toBeHidden();
    await openHelp(page);
    await page.getByTestId("help-filter").click();
    await expect(page.getByTestId("help-steps").getByRole("listitem").first()).toHaveText("Rows, Columns and Values are folded away now: open “Fields in the report” first.");
    await page.getByTestId("help-back").click();
    await page.getByTestId("help-share").click();
    await expect(page.getByTestId("help-steps").getByRole("listitem").first()).toHaveText("“Views” is under “More” now: open “More”, then “Views…”.");
});

test("a question about what the page does not offer is not listed: your own file without allowImport", async ({ page }) => {
    await open(page, "&import=off");
    await page.getByTestId("help").click();
    await expect(page.getByTestId("help-export")).toBeVisible();
    await expect(page.getByTestId("help-load-data")).toHaveCount(0);
    // the up arrow on the first question goes back to the search
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowUp");
    await expect(page.getByTestId("help-search")).toBeFocused();
});

test("where there is nothing to show, one sentence says so instead of Show me", async ({ page }) => {
    await open(page, "&start=empty");
    await page.getByTestId("help").click();
    await page.getByTestId("help-filter").click();
    await expect(page.getByTestId("help-show")).toHaveCount(0);
    await expect(page.getByTestId("help-none")).toHaveText("There is no field in Rows or Columns yet. Add one first.");
    // the link to the docs is still there
    await expect(page.getByTestId("help-docs")).toBeVisible();
});

test("the field list folded to its rail opens for Show me of adding a field", async ({ page }) => {
    await open(page);
    await page.getByTestId("collapse-fields").click();
    await expect(page.getByTestId("field-rail")).toBeVisible();
    await page.getByTestId("help").click();
    await page.getByTestId("help-add-field").click();
    await page.getByTestId("help-show").click();
    await expect(page.locator("[data-pk-guided]")).toHaveText(textOf("addTo", { zone: TEXTS.zones.rows }));
    await expect(page.getByTestId("field-rail")).toHaveCount(0);
});

test("More: the group Tips and help; the button's switch moves the help into More, with a note the first time, kept in the browser", async ({ page }) => {
    await page.goto("?data=sales");
    await expect(page.getByTestId("pivot-table")).toBeVisible();
    await twoFrames(page);
    // a tip dismissed, so Show dismissed tips again has one to bring back
    await page.getByTestId("tip-cells").getByRole("button", { name: "Dismiss tip" }).click();
    await page.getByTestId("more").click();
    await expect(page.getByTestId("topic-title-tipsHelp")).toHaveText(textOf("tipsAndHelp"));
    await expect(page.getByTestId("topic-tipsHelp").locator("[data-testid]")).toHaveText([textOf("helpButton"), textOf("helpInToolbar"), textOf("showTips"), textOf("showSettingInfo"), textOf("resetTips")]);
    await expect(page.getByTestId("more-help")).toHaveAttribute("aria-haspopup", "dialog");
    // the keyboard shortcuts are the help's now, not More's
    await expect(page.getByTestId("more").locator("..").getByTestId("shortcuts")).toHaveCount(0);
    const sw = page.getByTestId("help-in-toolbar");
    await expect(sw).toHaveAttribute("aria-checked", "true");
    await sw.click();
    // off: More closes, the button is gone, the note on More says where the help went
    await expect(page.locator(".pk-popover:not(.pk-help-moved)")).toHaveCount(0);
    await expect(page.getByTestId("help")).toHaveCount(0);
    await expect(page.getByTestId("help-moved")).toHaveText("Help is now under More.");
    // once: the next key ends it
    await page.keyboard.press("Shift");
    await expect(page.getByTestId("help-moved")).toHaveCount(0);
    // More's "How do I…?" opens the help at More
    await page.getByTestId("more").click();
    await page.getByTestId("more-help").click();
    await expect(page.getByTestId("help-list")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("more")).toBeFocused();
    // kept with the tips: a reload, and Show dismissed tips again, keep it out
    await page.reload();
    await expect(page.getByTestId("pivot-table")).toBeVisible();
    await twoFrames(page);
    await expect(page.getByTestId("help")).toHaveCount(0);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("pivotkit:tips:playground") ?? "[]"))).toContain("-help");
    await toolbar(page, "help");
    await page.getByTestId("reset-tips").click();
    await expect(page.getByTestId("tip-cells")).toBeVisible();
    await expect(page.getByTestId("help-in-toolbar")).toHaveAttribute("aria-checked", "false");
    await expect(page.getByTestId("help")).toHaveCount(0);
    // back on: the button is there again, and More closes as it does when the button goes (M6 of the review)
    await page.getByTestId("help-in-toolbar").click();
    await expect(page.getByTestId("help")).toBeVisible();
    await expect(page.locator(".pk-popover")).toHaveCount(0);
    await page.getByTestId("more").click();
    await expect(page.getByTestId("help-in-toolbar")).toHaveAttribute("aria-checked", "true");
    // the note only the first time: out again, More closes, and nothing more is said
    await page.getByTestId("help-in-toolbar").click();
    await expect(page.getByTestId("help")).toHaveCount(0);
    await expect(page.locator(".pk-popover")).toHaveCount(0);
    await expect(page.getByTestId("help-moved")).toHaveCount(0);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("pivotkit:tips:playground") ?? "[]"))).toContain("-help-noted");
});

test("More's How do I…? with the button in the toolbar opens the help at its button", async ({ page }) => {
    await open(page);
    await page.getByTestId("more").click();
    await page.getByTestId("more-help").click();
    await expect(page.getByTestId("help-list")).toBeVisible();
    await expect(page.getByTestId("help")).toHaveAttribute("aria-expanded", "true");
});

test("help={false}: no button, no group; More → Help with the tips' switches and the shortcuts, as before", async ({ page }) => {
    await open(page, "&help=off");
    await expect(page.getByTestId("help")).toHaveCount(0);
    await page.getByTestId("more").click();
    await expect(page.getByTestId("more-help")).toHaveText(textOf("helpAndShortcuts"));
    await expect(page.getByTestId("more-help")).toHaveAttribute("aria-haspopup", "menu");
    await expect(page.getByTestId("topic-tipsHelp")).toHaveCount(0);
    await page.getByTestId("more-help").click();
    await expect(page.getByTestId("level-help").locator("[data-testid]")).toHaveText([textOf("showTips"), textOf("showSettingInfo"), textOf("resetTips"), textOf("shortcutsTitle")]);
    await expect(page.locator("[data-pk-guided]")).toHaveCount(0);
});

test('help="more": no button and no switch; More opens the help', async ({ page }) => {
    await open(page, "&help=more");
    await expect(page.getByTestId("help")).toHaveCount(0);
    await page.getByTestId("more").click();
    await expect(page.getByTestId("help-in-toolbar")).toHaveCount(0);
    await page.getByTestId("more-help").click();
    await page.getByTestId("help-export").click();
    await page.getByTestId("help-show").click();
    await expect(page.locator("[data-pk-guided]")).toHaveAttribute("data-testid", "export-xlsx");
});

test("the web component: a host's docs-url in every link, a function as the property, Show me in its shadow root", async ({ page }) => {
    await page.goto("pages/element-views.html");
    const host = page.locator("#views");
    await expect(host.locator(".pk-root")).toBeVisible();
    await page.evaluate(() => document.getElementById("views").setAttribute("docs-url", "https://docs.example.com/pivot/"));
    await toolbar(host, "more");
    await page.keyboard.press("Escape");
    await host.getByTestId("help").click();
    // the list comes with the help's load group: wait for its options, evaluateAll does not wait
    const options = host.getByTestId("help-list").locator('[role="option"]');
    await expect(options.first()).toBeVisible();
    const ids = await options.evaluateAll((els) => els.map((e) => e.dataset.testid.slice(5)).filter((id) => id !== "shortcuts"));
    expect(ids.length).toBeGreaterThan(8);
    for (const id of ids) {
        await host.getByTestId(`help-${id}`).click();
        const topic = HELP_TOPICS.find((t) => t.id === id);
        const [page_, anchor] = topic.docs.split("#");
        await expect(host.getByTestId("help-docs")).toHaveAttribute("href", `https://docs.example.com/pivot/${page_.replace(/\.md$/, "/")}#${anchor}`);
        await host.getByTestId("help-back").click();
    }
    // a function of the topic, or none
    await page.evaluate(() => {
        document.getElementById("views").docsUrl = (topic) => (topic === "export" ? `https://wiki.example/${topic}` : null);
    });
    await host.getByTestId("help-export").click();
    await expect(host.getByTestId("help-docs")).toHaveAttribute("href", "https://wiki.example/export");
    await host.getByTestId("help-back").click();
    await host.getByTestId("help-filter").click();
    await expect(host.getByTestId("help-docs")).toHaveCount(0);
    await host.getByTestId("help-back").click();
    await host.getByTestId("help-export").click();
    await host.getByTestId("help-show").click();
    await expect(host.locator("[data-pk-guided]")).toHaveAttribute("data-testid", "export-xlsx");
    await expect(host.getByTestId("help-card")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(host.getByTestId("help-card")).toHaveCount(0);
    await expect(host.getByTestId("export")).toBeFocused();
});

test.describe("a page's own questions", () => {
    // the wrong entry below is said in the console
    test.use({ ignoreConsole: [/^pivotkit: helpTopics\.own\[1\] "bad id" is left out: id must be/] });

    test("the web component's helpTopics: own first, a built-in left out, past HELP_LIST only by the search, own links", async ({ page }) => {
        const warnings = [];
        page.on("console", (m) => m.type() === "warning" && warnings.push(m.text()));
        await page.goto("pages/element-views.html");
        const host = page.locator("#views");
        await expect(host.locator(".pk-root")).toBeVisible();
        const builtIn = HELP_TOPICS.map((t) => t.id).filter((id) => id !== "percent");
        // more own questions than the list shows, one in a group of its own with its own link, one wrong
        await page.evaluate((ids) => {
            const own = Array.from({ length: 13 }, (_, i) => ({ id: `q${i}`, question: `Own question ${i}?`, answer: `Answer ${i}.` }));
            own[0] = { id: "vpn", question: { en: "How do I reach the VPN?", de: "Wie erreiche ich das VPN?" }, answer: "Open the portal.\nSign in with your account.\n", group: { en: "Network", de: "Netzwerk" }, docs: "https://intranet.example/vpn" };
            own.splice(1, 0, { id: "bad id", question: "Left out?", answer: "Yes." });
            document.getElementById("views").helpTopics = { builtIn: ids, own };
        }, builtIn);
        await toolbar(host, "more");
        await page.keyboard.press("Escape");
        await host.getByTestId("help").click();
        const list = host.getByTestId("help-list");
        const options = list.getByRole("option");
        await expect(options.first()).toHaveText("How do I reach the VPN?");
        // the first HELP_LIST questions, then the shortcuts; All questions holds the others
        await expect(options).toHaveCount(HELP_LIST + 1);
        await expect(list.getByRole("group").first()).toHaveText(/^Network/);
        await expect(host.getByTestId("help-all")).toBeVisible();
        await expect(host.getByTestId("help-q12")).toHaveCount(0);
        await expect(host.getByTestId("help-export")).toHaveCount(0);
        // the built-in question left out is not found either; the others are, by the search
        await host.getByTestId("help-search").fill("percentages");
        await expect(host.getByTestId("help-nothing")).toBeVisible();
        await host.getByTestId("help-search").fill("Own question 12");
        await expect(options).toHaveText(["Own question 12?"]);
        // a search shows every hit, more than the list shows first
        await host.getByTestId("help-search").fill("?");
        await expect(host.getByTestId("help-q12")).toBeVisible();
        await expect(host.getByTestId("help-export")).toBeVisible();
        expect(await options.count()).toBeGreaterThan(HELP_LIST);
        await host.getByTestId("help-search").fill("xlsx");
        await expect(options).toHaveText(["How do I export to Excel?"]);
        await host.getByTestId("help-search").fill("");
        // All questions: the own ones in their own group first, then the built-in ones; the one left out is not there
        await host.getByTestId("help-all").click();
        await expect(list.getByRole("group").first()).toHaveText(/^Network/);
        await expect(host.getByTestId("help-q12")).toBeVisible();
        await expect(host.getByTestId("help-percent")).toHaveCount(0);
        await host.getByTestId("help-back").click();
        // an own question: its answer as text, a paragraph per line (none for the last line break), its own link, no Show me
        await host.getByTestId("help-vpn").click();
        await expect(host.getByTestId("help-answer").locator("p")).toHaveText(["Open the portal.", "Sign in with your account."]);
        await expect(host.getByTestId("help-show")).toHaveCount(0);
        await expect(host.getByTestId("help-docs")).toHaveAttribute("href", "https://intranet.example/vpn");
        await host.getByTestId("help-back").click();
        // without a link of its own: the page's docsUrl function, else none
        await host.getByTestId("help-q2").click();
        await expect(host.getByTestId("help-docs")).toHaveCount(0);
        await host.getByTestId("help-back").click();
        await page.evaluate(() => {
            document.getElementById("views").docsUrl = (topic) => `https://wiki.example/${topic}`;
        });
        await host.getByTestId("help-q2").click();
        await expect(host.getByTestId("help-docs")).toHaveAttribute("href", "https://wiki.example/q2");
        expect(warnings.filter((w) => w.startsWith("pivotkit: helpTopics"))).toEqual([expect.stringMatching(/^pivotkit: helpTopics\.own\[1\] "bad id" is left out: id must be/)]);
    });

    test("a long own answer and a long word in it wrap inside the help, at any width (#1135)", async ({ page }) => {
        for (const width of [1440, 1000, 390]) {
            await page.setViewportSize({ width, height: 900 });
            await page.goto("pages/element-views.html");
            const host = page.locator("#views");
            await expect(host.locator(".pk-root")).toBeVisible();
            await page.evaluate(() => {
                const answer = `${"A long answer of the page's own question. ".repeat(12)}\nThe address: https://intranet.example/a/long/path/that/has/no/place/to/break/at/all/in/it`;
                document.getElementById("views").helpTopics = { own: [{ id: "long", question: "How do I ask about something that needs a long answer with many words?", answer }] };
            });
            await host.getByTestId("help").click();
            await host.getByTestId("help-long").click();
            // each paragraph inside the help's box, none cut off at its right
            const cut = await host.getByTestId("help-answer").evaluate((answer) => {
                const box = answer.closest(".pk-popover").getBoundingClientRect();
                return [...answer.querySelectorAll("p")].filter((p) => p.scrollWidth > p.clientWidth + 1 || p.getBoundingClientRect().right > box.right - 4).length;
            });
            expect(cut, `${width} px`).toBe(0);
        }
    });

    test("in a German report: an own text in English alone is marked English, a group named like a built-in one joins it (#1133, #1134)", async ({ page }) => {
        await page.goto("pages/element-views.html");
        const host = page.locator("#views");
        await expect(host.locator(".pk-root")).toBeVisible();
        await page.evaluate(() => {
            const el = document.getElementById("views");
            el.setAttribute("locale", "de-DE");
            el.helpTopics = {
                builtIn: ["add-field"],
                own: [
                    { id: "english", question: { en: "Where is the VPN?" }, answer: { en: "Open the portal." }, group: "Fields" },
                    { id: "both", question: { en: "Which printer?", de: "Welcher Drucker?" }, answer: "Room 2." }
                ]
            };
        });
        await expect(host.getByTestId("help")).toHaveText("Wie geht …?");
        await host.getByTestId("help").click();
        const list = host.getByTestId("help-list");
        // one group Felder: the own question first in it, then the built-in one
        await expect(list.getByRole("group")).toHaveText([/^Allgemein/, /^Felder/, /Tastenkürzel/]);
        await expect(list.getByRole("group").nth(1).getByRole("option")).toHaveText(["Where is the VPN?", "Wie füge ich ein Feld hinzu?"]);
        // English alone: its row, title and answer say so; German text and one text for both do not
        await expect(host.getByTestId("help-english").locator(".pk-option-text")).toHaveAttribute("lang", "en");
        await expect(host.getByTestId("help-both").locator(".pk-option-text")).not.toHaveAttribute("lang");
        await host.getByTestId("help-english").click();
        await expect(host.getByTestId("help-title")).toHaveAttribute("lang", "en");
        await expect(host.getByTestId("help-answer")).toHaveAttribute("lang", "en");
        await host.getByTestId("help-back").click();
        await host.getByTestId("help-both").click();
        await expect(host.getByTestId("help-title")).not.toHaveAttribute("lang");
        await expect(host.getByTestId("help-answer")).not.toHaveAttribute("lang");
    });
});

test.describe("an own question's Show me on an element of the page", () => {
    /** The element page with own questions that point at the page (pages/element/help.html), settled. */
    async function openOwn(page, id) {
        await page.goto("pages/element-help.html");
        const host = page.locator("#report");
        await expect(host.locator(".pk-root")).toBeVisible();
        await toolbar(host, "more");
        await page.keyboard.press("Escape");
        await host.getByTestId("help").click();
        await host.getByTestId(`help-${id}`).click();
        return host;
    }

    /** The target's and the ring's boxes, whether the target is in the window, and the ring's shadow. */
    const boxes = (page) =>
        page.evaluate(() => {
            const target = document.getElementById("access-form").getBoundingClientRect();
            const ring = document.getElementById("report").shadowRoot.querySelector('[data-testid="help-ring"]');
            const r = ring?.getBoundingClientRect();
            const near = (a, b) => Math.abs(a - b) <= 1;
            return {
                // scrolled to the nearest edge: its bottom on the window's, up to a sub-pixel (Firefox, WebKit)
                inView: target.top >= 0 && target.bottom <= innerHeight + 1,
                ringOnTarget: Boolean(r && near(r.top, target.top) && near(r.left, target.left) && near(r.width, target.width) && near(r.height, target.height)),
                shadow: ring ? getComputedStyle(ring).boxShadow : ""
            };
        });

    test("Show me scrolls the page's element into view, rings it and says the answer's first paragraph; Escape ends both, the element untouched", async ({ page }) => {
        const host = await openOwn(page, "request");
        const form = page.locator("#access-form");
        const before = await form.evaluate((el) => el.outerHTML);
        expect((await boxes(page)).inView).toBe(false);
        await expect(host.getByTestId("help-none")).toHaveCount(0);
        await host.getByTestId("help-show").click();
        await expect(host.getByTestId("help-panel")).toHaveCount(0);
        await expect(host.getByTestId("help-card")).toHaveText("Use the form Request access below the report.");
        await expect(host.getByTestId("help-card")).toHaveAttribute("role", "status");
        // in the window, the ring over it in the ring's colour, the card beside it
        await expect.poll(() => boxes(page)).toEqual({ inView: true, ringOnTarget: true, shadow: expect.stringContaining(RING.light) });
        // the report marks nothing of its own, and writes nothing into the page's element
        await expect(host.locator("[data-pk-guided]")).toHaveCount(0);
        expect(await form.evaluate((el) => el.outerHTML)).toBe(before);
        await page.keyboard.press("Escape");
        await expect(host.getByTestId("help-card")).toHaveCount(0);
        await expect(host.getByTestId("help-ring")).toHaveCount(0);
        // a press anywhere ends it too; a question's own card text, in German as well
        await host.getByTestId("help").click();
        await host.getByTestId("help-request-text").click();
        await host.getByTestId("help-show").click();
        await expect(host.getByTestId("help-card")).toHaveText("The form is here.");
        await expect(host.getByTestId("help-ring")).toBeVisible();
        await page.mouse.click(5, 5);
        await expect(host.getByTestId("help-card")).toHaveCount(0);
        await expect(host.getByTestId("help-ring")).toHaveCount(0);
        await page.evaluate(() => document.getElementById("report").setAttribute("lang", "de-DE"));
        await host.getByTestId("help").click();
        await host.getByTestId("help-request-text").click();
        await host.getByTestId("help-show").click();
        await expect(host.getByTestId("help-card")).toHaveText("Hier ist das Formular.");
    });

    test("where the page has no such element, hides it or takes it away, one sentence says so instead of Show me", async ({ page }) => {
        const host = await openOwn(page, "missing");
        await expect(host.getByTestId("help-show")).toHaveCount(0);
        await expect(host.getByTestId("help-none")).toHaveText(HELP_TEXTS.en.noTarget);
        await host.getByTestId("help-back").click();
        await host.getByTestId("help-folded").click();
        await expect(host.getByTestId("help-none")).toHaveText(HELP_TEXTS.en.noTarget);
        // without show: no Show me and no sentence
        await host.getByTestId("help-back").click();
        await host.getByTestId("help-plain").click();
        await expect(host.getByTestId("help-answer")).toHaveText("Your team lead.");
        await expect(host.getByTestId("help-show")).toHaveCount(0);
        await expect(host.getByTestId("help-none")).toHaveCount(0);
        // taken away while the answer shows: Show me says so instead of pointing at nothing
        await host.getByTestId("help-back").click();
        await host.getByTestId("help-request").click();
        await page.evaluate(() => document.getElementById("access-form").remove());
        await host.getByTestId("help-show").click();
        await expect(host.getByTestId("help-none")).toHaveText(HELP_TEXTS.en.noTarget);
        await expect(host.getByTestId("help-card")).toHaveCount(0);
    });

    test("an element that takes the focus gets it; Enter there ends ring and card", async ({ page }) => {
        const host = await openOwn(page, "button");
        await host.getByTestId("help-show").click();
        await expect(host.getByTestId("help-card")).toHaveText("The Request button.");
        await expect(page.locator("#request")).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(host.getByTestId("help-card")).toHaveCount(0);
        await expect(host.getByTestId("help-ring")).toHaveCount(0);
    });

    for (const [how, change] of [["leaving the page", (el) => el.remove()], ["hidden", (el) => el.setAttribute("hidden", "")]]) {
        test(`the element ${how} ends ring and card`, async ({ page }) => {
            const host = await openOwn(page, "request");
            await host.getByTestId("help-show").click();
            await expect(host.getByTestId("help-ring")).toBeVisible();
            await page.locator("#access-form").evaluate(change);
            await expect(host.getByTestId("help-card")).toHaveCount(0);
            await expect(host.getByTestId("help-ring")).toHaveCount(0);
        });
    }

    test("an element inside a shadow root of the page: found from a pivot-report in that root, outwards from its own", async ({ page }) => {
        await page.goto("pages/element-help.html");
        const inner = page.locator("#inner");
        await expect(inner.locator(".pk-root")).toBeVisible();
        await toolbar(inner, "more");
        await page.keyboard.press("Escape");
        await inner.getByTestId("help").click();
        await inner.getByTestId("help-inner").click();
        await expect(inner.getByTestId("help-none")).toHaveCount(0);
        await inner.getByTestId("help-show").click();
        await expect(inner.getByTestId("help-card")).toHaveText("Next to the report.");
        const onNote = () =>
            page.evaluate(() => {
                const frame = document.getElementById("frame").shadowRoot;
                const note = frame.getElementById("inner-target").getBoundingClientRect();
                const ring = frame.getElementById("inner").shadowRoot.querySelector('[data-testid="help-ring"]')?.getBoundingClientRect();
                return Boolean(ring && Math.abs(ring.top - note.top) <= 1 && Math.abs(ring.width - note.width) <= 1);
            });
        await expect.poll(onNote).toBe(true);
    });
});
