// The table's header (#920): each field's name carries its zone's icon and fill (a value name repeated
// over the columns its icon alone), in the same fill as its chip and its mark in the field list; the
// values stay the lowest column level; the header cells keep their scope, the empty corner names the
// fields on each axis; a sort mark stands behind the name of every header that sorts: on the sorted
// header (a custom order and a field's name sorted by a value too) the sorted chip's mark in --pk-sort-arrow (the accent), on the others
// an up-down mark in --pk-sort-arrow-rest. The zones' colours keep 4.6:1 on the header and 3:1 on
// their fills, a chip's controls 3:1 on its fill: measured as the browser draws them, light and dark, wide and narrow,
// in English and German.
import { encodeViewLink } from "pivotkit-core/link";
import { expect, pinFont, test, tokenColor, weatherLongName } from "./fixtures.js";
import { installContrast } from "./contrast.js";

const count = { field: "Ticket", agg: "count" };
const lead = { field: "Lead hours", agg: "average", format: "duration:h" };
const sort = [{ field: "Team", by: "value", order: "desc" }];
const LAYOUTS = [
    { name: "one field on each axis, one value", view: { rows: ["Team"], cols: ["Priority"], values: [count], sort } },
    { name: "two fields on each axis, one value", view: { rows: ["Team", "Category"], cols: ["Priority", "Channel"], values: [count], sort } },
    { name: "one field on each axis, two values", view: { rows: ["Team"], cols: ["Priority"], values: [count, lead], sort } },
    { name: "two fields on each axis, two values", view: { rows: ["Team", "Category"], cols: ["Priority", "Channel"], values: [count, lead], sort } }
];
const VALUE_NAMES = { en: ["Count of Ticket", "Average of Lead hours"], de: ["Anzahl von Ticket", "Durchschnitt von Lead hours"] };
const CORNER = {
    en: "Rows: Team, Category; Columns: Priority, Channel",
    de: "Zeilen: Team, Category; Spalten: Priority, Channel"
};

/** The playground with a view, in a theme and a language. */
async function open(page, view, { theme = "light", lang = "en", data = "tickets" } = {}) {
    await page.goto(`?data=${data}&empty&lang=${lang}&theme=${theme}#pivot-playground=${encodeViewLink(view)}`);
    await expect(page.locator('[data-testid="pivot-table"] thead th').first()).toBeVisible();
}

/** Each field's name in the header, row by row: its text, zone, fill, scope and whether it has its zone's icon. */
const fieldNames = (page) =>
    page.getByTestId("pivot-table").locator("thead tr").evaluateAll((rows) =>
        rows.flatMap((tr, r) =>
            [...tr.querySelectorAll(".pk-th-field")].map((el) => {
                const zone = [...el.classList].find((c) => c.startsWith("pk-th-zone-"))?.slice("pk-th-zone-".length);
                const fill = el.classList.contains("pk-zone-fill") ? " filled" : "";
                const icon = el.querySelector(":scope > .pk-th-zone") ? "" : " NO ICON";
                return `${r}: ${el.querySelector(".pk-th-text").textContent} ${zone}${fill} ${el.closest("th").getAttribute("scope")}${icon}`;
            })
        )
    );

/** What the header should show for a layout: row field names in the last row, column field names one row each. */
function expected(view, lang, headerRows) {
    const last = headerRows - 1;
    const names = VALUE_NAMES[lang];
    const cols = view.cols.map((f, r) => `${r}: ${f} cols filled row`);
    const rows = view.rows.map((f) => `${last}: ${f} rows filled col`);
    return { cols, rows, values: view.values.map((_, i) => `${last}: ${names[i]} values${view.values.length < 2 ? " filled" : ""} col`) };
}

/**
 * The least contrast of what the header and the chips draw in the zones' colours, as the browser
 * resolves them: a zone's icon on the header's background and on its fill, a field's name on its
 * fill, a chip's controls (grip, menu arrow, x) on the chip's fill, a header's sort mark (the sorted
 * arrow and the up-down mark at rest) on its cell and, behind a field's name, on the name's fill as well.
 */
const contrasts = (page) =>
    page.evaluate(() => {
        const { parse, ratio, behind } = /** @type {any} */ (window).__pkContrast;
        const least = (pairs) => Math.min(...pairs.map(([fg, bg]) => ratio(parse(getComputedStyle(fg).color), behind(bg))));
        const header = [...document.querySelectorAll(".pk-table thead .pk-th-field")];
        const filled = header.filter((el) => el.classList.contains("pk-zone-fill"));
        const chips = [...document.querySelectorAll(".pk-chip.pk-zone-fill")];
        const controls = chips.flatMap((chip) => [...chip.querySelectorAll(".pk-handle, .pk-caret, .pk-chip-x")].map((c) => [c, chip]));
        const onGrand = (el) => el.closest("th").classList.contains("pk-grand");
        const onCell = (marks) => marks.flatMap((a) => [[a, a.closest("th")], ...(a.closest(".pk-zone-fill") ? [[a, a.closest(".pk-zone-fill")]] : [])]);
        const arrows = onCell([...document.querySelectorAll(".pk-table thead .pk-th-sort:not(.pk-sorted) .pk-th-arrow")]);
        const sortedArrows = onCell([...document.querySelectorAll(".pk-table thead .pk-th-sort.pk-sorted .pk-th-arrow")]);
        return {
            iconOnHeader: least(header.filter((el) => !onGrand(el)).map((el) => [el.querySelector(".pk-th-zone"), el.closest("th")])),
            iconOnGrand: header.some(onGrand) ? least(header.filter(onGrand).map((el) => [el.querySelector(".pk-th-zone"), el.closest("th")])) : Infinity,
            iconOnFill: least(filled.map((el) => [el.querySelector(".pk-th-zone"), el])),
            nameOnFill: least(filled.map((el) => [el.querySelector(".pk-th-text"), el])),
            controlsOnFill: controls.length ? least(controls) : Infinity,
            arrowAtRest: arrows.length ? least(arrows) : Infinity,
            arrowSorted: sortedArrows.length ? least(sortedArrows) : Infinity
        };
    });

test.describe("the table's header names its fields by zone (#920)", () => {
    for (const layout of LAYOUTS) {
        test(`${layout.name}: icons, fills, scopes and contrast, light and dark, 1280 and 390 px, English and German`, async ({ page }) => {
            const least = { iconOnHeader: Infinity, iconOnGrand: Infinity, iconOnFill: Infinity, nameOnFill: Infinity, controlsOnFill: Infinity, arrowAtRest: Infinity, arrowSorted: Infinity };
            for (const theme of ["light", "dark"]) {
                for (const width of [1280, 390]) {
                    for (const lang of ["en", "de"]) {
                        const where = `${theme}, ${width} px, ${lang}`;
                        await page.setViewportSize({ width, height: 900 });
                        await open(page, layout.view, { theme, lang });
                        const table = page.getByTestId("pivot-table");
                        const headerRows = await table.locator("thead tr").count();
                        const names = await fieldNames(page);
                        const want = expected(layout.view, lang, headerRows);
                        expect(names.filter((n) => n.includes(" cols ")), where).toEqual(want.cols);
                        expect(names.filter((n) => n.includes(" rows ")), where).toEqual(want.rows);
                        // the values stay the lowest column level: each value's name, once per column with two values
                        const values = names.filter((n) => n.includes(" values "));
                        expect([...new Set(values)], where).toEqual(want.values);
                        // the empty corner names the fields on each axis; a corner with a field's name is that header
                        const blank = table.locator("thead td.pk-blank");
                        if (layout.view.rows.length > 1) {
                            await expect(blank.locator(".pk-sr"), where).toHaveText(CORNER[lang]);
                        }
                        // the field's name is text in the text's colour, never in the zone's
                        const colours = await table.locator("thead .pk-th-field .pk-th-text").evaluateAll((els) => [...new Set(els.map((e) => getComputedStyle(e).color))]);
                        const text = await page.locator(".pk-root").evaluate((el) => getComputedStyle(el).color);
                        expect(colours, where).toEqual([text]);
                        await installContrast(page);
                        const measured = await contrasts(page);
                        for (const key of Object.keys(least)) {
                            least[key] = Math.min(least[key], measured[key]);
                        }
                    }
                }
            }
            // on the header, and on the Grand Total column's darker header as well
            expect(least.iconOnHeader).toBeGreaterThanOrEqual(4.6);
            expect(least.iconOnGrand).toBeGreaterThanOrEqual(4.6);
            expect(least.iconOnFill).toBeGreaterThanOrEqual(3);
            expect(least.nameOnFill).toBeGreaterThanOrEqual(4.5);
            expect(least.controlsOnFill).toBeGreaterThanOrEqual(3);
            // the up-down mark of every header that sorts, and the sorted header's arrow (#920)
            expect(least.arrowAtRest).toBeGreaterThanOrEqual(3);
            expect(least.arrowAtRest).toBeLessThan(Infinity);
            expect(least.arrowSorted).toBeGreaterThanOrEqual(3);
            // Team's sort by the value shows on a header in every layout: on the value's name with Team
            // alone in Rows, on Team's own name with Category inside it (#1087)
            expect(least.arrowSorted).toBeLessThan(Infinity);
            test.info().annotations.push({ type: "contrast", description: JSON.stringify(Object.fromEntries(Object.entries(least).map(([k, v]) => [k, Number(v.toFixed(2))]))) });
        });
    }

    test("a screen reader hears the header cells as headers: field names without their icon, a data cell under its row and column items", async ({ page }) => {
        await open(page, LAYOUTS[1].view);
        const table = page.getByTestId("pivot-table");
        // a column field's name heads its row of items, a row field's name its column of labels
        await expect(table.getByRole("rowheader", { name: "Priority", exact: true })).toHaveAttribute("scope", "row");
        await expect(table.getByRole("rowheader", { name: "Channel", exact: true })).toHaveAttribute("scope", "row");
        await expect(table.getByRole("columnheader", { name: "Team", exact: true })).toHaveAttribute("scope", "col");
        await expect(table.getByRole("columnheader", { name: "Category", exact: true })).toHaveAttribute("scope", "col");
        await expect(table.getByRole("columnheader", { name: "Count of Ticket", exact: true })).toHaveAttribute("scope", "col");
        await expect(table.getByRole("columnheader", { name: "Chat", exact: true }).first()).toHaveAttribute("scope", "col");
        // the empty corner is no header: it names the axes in words of its own
        await expect(table.locator("thead td.pk-blank")).toHaveCount(1);
        await expect(table.locator("thead th").filter({ hasText: /^$/ })).toHaveCount(0);
        // the first value cell of the first row: the headers over its column and beside its row, as a
        // screen reader takes them from the table (th with scope col above it, th of its row)
        const heard = await table.locator('tbody tr[data-r="0"] td').first().evaluate((td) => {
            const box = td.getBoundingClientRect();
            const middle = box.left + box.width / 2;
            const tbl = td.closest("table");
            const columns = [...tbl.querySelectorAll('thead th[scope="col"]')].filter((th) => {
                const b = th.getBoundingClientRect();
                return b.left <= middle && middle <= b.right;
            });
            const rows = [...td.closest("tr").querySelectorAll('th[scope="row"]')];
            return { columns: columns.map((th) => th.textContent.trim()), rows: rows.map((th) => th.textContent.trim()) };
        });
        expect(heard.rows).toEqual(["Service Desk", "Access"]);
        expect(heard.columns).toContain("Count of Ticket");
        expect(heard.columns).toEqual(expect.arrayContaining(["P1 Critical", "Chat", "Count of Ticket"]));
    });

    test("the sort mark: behind the name, on the sorted headers the sorted chip's mark in the sort colour; up and down in grey on every other header that sorts", async ({ page }) => {
        await open(page, LAYOUTS[0].view);
        const table = page.getByTestId("pivot-table");
        // Team, sorted by the value: the value's name and Team's own name show it (#1219)
        await expect(table.locator("thead .pk-th-sort.pk-sorted")).toHaveText(["Team", "Count of Ticket"]);
        const field = table.locator("thead .pk-th-sort.pk-sorted", { hasText: "Team" });
        await expect(field.locator(".pk-th-arrow")).toHaveCSS("color", await tokenColor(page, "--pk-sort-arrow"));
        const sorted = table.locator("thead .pk-th-sort.pk-sorted", { hasText: "Count of Ticket" });
        // the order in words is the button's description, not its name: the name heads every cell below
        await expect(sorted).toHaveAccessibleName("Count of Ticket");
        // its order, then what the next click does: the same text as the tooltip
        await expect(sorted).toHaveAccessibleDescription("Sorted: largest Count of Ticket first. Click: smallest Count of Ticket first");
        await expect(sorted).toHaveAttribute("title", "Sorted: largest Count of Ticket first. Click: smallest Count of Ticket first");
        // a reader that skips aria-description still hears the order from the header cell itself
        const cellOf = (text) => table.locator("thead th", { has: page.locator(".pk-th-sort.pk-sorted", { hasText: text }) });
        await expect(cellOf("Count of Ticket")).toHaveAttribute("aria-sort", "descending");
        await expect(cellOf("Team")).toHaveAttribute("aria-sort", "other");
        const arrow = sorted.locator(".pk-th-arrow");
        await expect(arrow).toBeVisible();
        // the sort colour is the accent by default (#920)
        await expect(arrow).toHaveCSS("color", await tokenColor(page, "--pk-sort-arrow"));
        expect(await tokenColor(page, "--pk-sort-arrow")).toBe(await tokenColor(page, "--pk-accent"));
        // behind the name
        const [name, mark] = await Promise.all([sorted.locator(".pk-th-text").boundingBox(), arrow.boundingBox()]);
        expect(mark.x).toBeGreaterThanOrEqual(name.x + name.width - 1);
        // one glyph for one order: the chip of Team, sorted by the value, draws the same arrow in the same colour
        const glyph = page.locator('[data-zone="rows"] .pk-chip .pk-sort-glyph');
        expect(await glyph.locator("path").getAttribute("d")).toBe(await arrow.locator("path").getAttribute("d"));
        expect(await field.locator(".pk-th-arrow path").getAttribute("d")).toBe(await arrow.locator("path").getAttribute("d"));
        const look = (loc) => loc.evaluate((el) => [getComputedStyle(el).color, getComputedStyle(el).strokeWidth]);
        expect(await look(glyph)).toEqual(await look(arrow));
        // every other header that sorts: an up-down mark at rest, so a reader sees that it sorts, in the
        // grey of --pk-sort-arrow-rest and drawn thinner; in the text's colour on hover and on focus
        const rest = await tokenColor(page, "--pk-sort-arrow-rest");
        const strong = await tokenColor(page, "--pk-sort-arrow");
        const text = await tokenColor(page, "--pk-text");
        expect(rest).not.toBe(strong);
        const others = table.locator("thead .pk-th-sort:not(.pk-sorted) .pk-th-arrow");
        expect(await others.count()).toBeGreaterThan(1);
        const upDown = await others.first().locator("path").getAttribute("d");
        expect(upDown).not.toBe(await arrow.locator("path").getAttribute("d"));
        expect(await others.evaluateAll((els) => els.map((e) => [getComputedStyle(e).opacity, getComputedStyle(e).visibility, getComputedStyle(e).color, e.querySelector("path").getAttribute("d")]))).toEqual(
            Array.from({ length: await others.count() }, () => ["1", "visible", rest, upDown])
        );
        expect(Number.parseFloat(await others.first().evaluate((e) => getComputedStyle(e).strokeWidth))).toBeLessThan(Number.parseFloat((await look(arrow))[1]));
        const item = table.getByRole("columnheader", { name: "P1 Critical", exact: true }).locator(".pk-th-sort");
        const itemArrow = item.locator(".pk-th-arrow");
        await expect(itemArrow).toHaveCSS("color", rest);
        await item.hover();
        await expect(itemArrow).toHaveCSS("color", text);
        await page.mouse.move(0, 0);
        await expect(itemArrow).toHaveCSS("color", rest);
        await item.focus();
        await expect(itemArrow).toHaveCSS("color", text);
        // the sorted header keeps its sort colour while it is pointed at or focused
        await sorted.hover();
        await expect(arrow).toHaveCSS("color", strong);
        await sorted.focus();
        await expect(arrow).toHaveCSS("color", strong);
    });

    test("a header's focus ring goes round its name and its arrow and stays inside the cell", async ({ page }) => {
        await open(page, LAYOUTS[0].view);
        const table = page.getByTestId("pivot-table");
        await expect(table.locator("thead .pk-th-sort").first()).toBeVisible();
        const count = await table.locator("thead .pk-th-sort").count();
        expect(count).toBeGreaterThan(1);
        for (let i = 0; i < count; i++) {
            const button = table.locator("thead .pk-th-sort").nth(i);
            await button.focus();
            const box = await button.evaluate((b) => {
                const s = getComputedStyle(b);
                const ring = Number.parseFloat(s.outlineWidth) + Number.parseFloat(s.outlineOffset);
                const own = b.getBoundingClientRect();
                const arrow = b.querySelector(".pk-th-arrow").getBoundingClientRect();
                const cell = b.closest("th").getBoundingClientRect();
                return { name: b.textContent, style: s.outlineStyle, holds: arrow.left >= own.left && arrow.right <= own.right + 0.5 && arrow.top >= own.top && arrow.bottom <= own.bottom, inside: [own.left - ring - cell.left, cell.right - (own.right + ring)] };
            });
            expect(box.style, box.name).toBe("solid");
            expect(box.holds, box.name).toBe(true);
            expect(box.inside[0], box.name).toBeGreaterThanOrEqual(0);
            expect(box.inside[1], box.name).toBeGreaterThanOrEqual(0);
        }
    });

    test("a host sets the sort colour with one token: the sorted header's arrow, the sorted chip's and a custom order's mark turn red, the up-down marks stay grey", async ({ page }) => {
        const red = "rgb(220, 38, 38)";
        const table = page.getByTestId("pivot-table");
        const glyph = page.locator('[data-zone="rows"] .pk-chip .pk-sort-glyph');
        for (const theme of ["light", "dark"]) {
            for (const sort of [[{ field: "Team", by: "value", order: "desc" }], [{ field: "Team", by: "custom", items: ["Server", "Network"] }]]) {
                await open(page, { rows: ["Team"], cols: ["Priority"], values: [count], sort }, { theme });
                const rest = await tokenColor(page, "--pk-sort-arrow-rest");
                // by a value, Team's name and the value's name are sorted (#1219); a custom order Team's name
                const marks = table.locator("thead .pk-th-sort.pk-sorted .pk-th-arrow");
                await expect(marks, theme).toHaveCount(sort[0].by === "value" ? 2 : 1);
                // the default: the accent of the theme
                for (const mark of await marks.all()) {
                    await expect(mark, theme).toHaveCSS("color", await tokenColor(page, "--pk-accent"));
                }
                await page.addStyleTag({ content: ".pk-root { --pk-sort-arrow: #dc2626; }" });
                for (const mark of await marks.all()) {
                    await expect(mark, theme).toHaveCSS("color", red);
                }
                await expect(glyph, theme).toHaveCSS("color", red);
                const others = table.locator("thead .pk-th-sort:not(.pk-sorted) .pk-th-arrow");
                expect(await others.count()).toBeGreaterThan(1);
                expect(new Set(await others.evaluateAll((els) => els.map((e) => getComputedStyle(e).color)))).toEqual(new Set([rest]));
            }
        }
    });

    test("one glyph for one state: the chip and the table's header agree for no sort, A to Z, Z to A, by a value and a custom order", async ({ page }) => {
        const cases = [
            ["no sort", [], null],
            ["A to Z", [{ field: "Team", by: "label", order: "asc" }], ["Team"]],
            ["Z to A", [{ field: "Team", by: "label", order: "desc" }], ["Team"]],
            // by a value: on Team's name and on the value's name (#1219)
            ["by a value", [{ field: "Team", by: "value", order: "desc" }], ["Team", "Count of Ticket"]],
            // a custom order, as listed and reversed: a list beside the arrow of its direction, on both
            ["custom", [{ field: "Team", by: "custom", items: ["Server", "Network"] }], ["Team"]],
            ["custom reversed", [{ field: "Team", by: "custom", order: "desc", items: ["Server", "Network"] }], ["Team"]]
        ];
        const glyphs = new Map();
        const table = page.getByTestId("pivot-table");
        const glyph = page.locator('[data-zone="rows"] .pk-chip .pk-sort-glyph');
        const sorted = table.locator("thead .pk-th-sort.pk-sorted");
        for (const [name, sort, header] of cases) {
            await open(page, { rows: ["Team"], cols: ["Priority"], values: [count], sort });
            if (header === null) {
                await expect(sorted, name).toHaveCount(0);
                await expect(glyph, name).toHaveCount(0);
                continue;
            }
            await expect(sorted, name).toHaveText(header);
            await expect(glyph, name).toHaveCount(1);
            const d = await glyph.locator("path").getAttribute("d");
            for (const arrow of await sorted.locator(".pk-th-arrow").all()) {
                await expect(arrow, name).toHaveCSS("color", await tokenColor(page, "--pk-sort-arrow"));
                expect(await arrow.locator("path").getAttribute("d"), name).toBe(d);
            }
            glyphs.set(name, d);
        }
        // one glyph for one order: a sort by a value has bars beside its arrow, so largest first does
        // not read as Z to A (#1087); a custom order either way round has a glyph of its own
        expect(new Set(glyphs.values()).size).toBe(5);
        expect(glyphs.get("by a value")).not.toBe(glyphs.get("Z to A"));
        expect(glyphs.get("custom reversed")).not.toBe(glyphs.get("custom"));
        // the custom order says so to a screen reader, on the chip, on the header cell and on its button
        await expect(page.getByTestId("chip-menu-Team")).toHaveAccessibleName(/sorted custom order, reversed/);
        await expect(table.locator("thead th", { has: page.locator(".pk-th-sort") }).filter({ hasText: "Team" })).toHaveAttribute("aria-sort", "other");
        await expect(sorted).toHaveAccessibleDescription("Sorted: custom order, reversed. Click: A to Z");
    });

    test("a zone's fill is one colour in the field area, the field list and the table; a filter's chip and the type icons stay neutral", async ({ page }) => {
        const view = { ...LAYOUTS[0].view, values: [count, lead], filters: [{ field: "Status", type: "in", items: ["Open"], blanks: "exclude" }] };
        for (const theme of ["light", "dark"]) {
            await open(page, { ...view, values: [count] }, { theme });
            const bg = (selector) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).backgroundColor);
            for (const [zone, chip] of [["rows", "rows"], ["cols", "cols"], ["values", "values"]]) {
                const fill = await bg(`.pk-chip-${chip}`);
                expect(await bg(`.pk-badge-${zone}`), `${theme} ${zone}`).toBe(fill);
                expect(await bg(`.pk-table thead .pk-th-zone-${zone}.pk-zone-fill`), `${theme} ${zone}`).toBe(fill);
                expect(fill, `${theme} ${zone}`).not.toBe(await bg(".pk-root"));
            }
            await open(page, view, { theme });
            expect(await bg(".pk-chip-filters"), theme).toBe(await bg(".pk-root"));
            // the type icons are neutral: the muted colour of the hints
            const muted = await page.locator(".pk-root").first().evaluate((root) => {
                const probe = root.appendChild(document.createElement("span"));
                probe.style.color = "var(--pk-muted)";
                const color = getComputedStyle(probe).color;
                probe.remove();
                return color;
            });
            const types = await page.locator(".pk-field .pk-type, .pk-chip .pk-type").evaluateAll((els) => [...new Set(els.map((e) => getComputedStyle(e).color))]);
            expect(types, theme).toEqual([muted]);
        }
    });

    test("a type icon's letters stand as tall as 11 px text, in the field list and on chips, wide and narrow", async ({ page }) => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        for (const width of [1280, 390]) {
            await page.setViewportSize({ width, height: 900 });
            await open(page, LAYOUTS[0].view);
            if (await page.locator(".pk-zone").first().isHidden()) {
                await page.getByTestId("zone-section").locator(".pk-section-fold").click();
            }
            if (width < 640) {
                await page.getByRole("button", { name: "Fields", exact: true }).first().click();
            }
            await expect(page.locator(".pk-field .pk-type-string").first()).toBeVisible();
            const sizes = await page.evaluate(() => {
                // the cap height of 11 px text in the report's font
                const ctx = document.createElement("canvas").getContext("2d");
                ctx.font = `11px ${getComputedStyle(document.querySelector(".pk-root")).fontFamily}`;
                const cap = ctx.measureText("H").actualBoundingBoxAscent;
                // the "A" of the text type's icon spans 12 of its 24 units (icons.jsx)
                const letters = [...document.querySelectorAll(":is(.pk-field, .pk-chip) .pk-type-string svg")]
                    .filter((svg) => svg.getClientRects().length)
                    .map((svg) => (svg.getBoundingClientRect().height * 12) / 24);
                return { cap, letters };
            });
            expect(sizes.letters.length, `${width} px`).toBeGreaterThan(1);
            expect(Math.min(...sizes.letters), `${width} px`).toBeGreaterThanOrEqual(sizes.cap);
        }
    });

    test("a long name wraps beside its zone's icon, which stays on the first line: the weather start view's corner in two lines at 1440 px; every name wide, and all but the corner's narrow", async ({ page }) => {
        const names = () =>
            page.getByTestId("pivot-table").locator("thead .pk-th-field").evaluateAll((els) =>
                els.map((el) => {
                    const icon = el.querySelector(":scope > .pk-th-zone").getBoundingClientRect();
                    const node = el.querySelector(".pk-th-text").firstChild;
                    const range = document.createRange();
                    range.selectNodeContents(node);
                    const rects = [...range.getClientRects()];
                    const lines = [...new Set(rects.map((r) => Math.round(r.top)))];
                    const first = rects.find((r) => Math.round(r.top) === lines[0]);
                    // a word that breaks over two lines draws two boxes; a line may break after a dash ("2023–")
                    const broken = [...node.textContent.matchAll(/[^\s–-]+/g)].filter((m) => {
                        const word = document.createRange();
                        word.setStart(node, m.index);
                        word.setEnd(node, m.index + m[0].length);
                        return new Set([...word.getClientRects()].map((r) => Math.round(r.top))).size > 1;
                    });
                    return {
                        text: node.textContent,
                        corner: el.closest("th").classList.contains("pk-corner"),
                        lines: lines.length,
                        beside: icon.right <= range.getBoundingClientRect().left + 1,
                        offset: Math.abs(icon.top + icon.height / 2 - (first.top + first.height / 2)),
                        broken: broken.map((m) => m[0])
                    };
                })
            );
        const besideAll = (list, at) => {
            for (const name of list) {
                expect(name.beside, `${at}: ${name.text}`).toBe(true);
                expect(name.offset, `${at}: ${name.text}`).toBeLessThanOrEqual(2);
                expect(name.broken, `${at}: ${name.text}`).toEqual([]);
            }
        };
        // the weather start view: the column field's long name over the row labels. The font is pinned
        // and set before the window takes its width, so the table fits its labels to that font
        await page.setViewportSize({ width: 1400, height: 900 });
        await page.goto(weatherLongName("&lang=en"));
        await pinFont(page);
        await page.setViewportSize({ width: 1440, height: 900 });
        await expect(page.locator('[data-testid="pivot-table"] thead th').first()).toBeVisible();
        await expect.poll(async () => (await names())[0].lines).toBeLessThanOrEqual(2);
        const start = await names();
        expect(start.map((n) => n.text)).toEqual(["Date by month of year · 2023–2025 combined", "City", "Average of Mean °C"]);
        besideAll(start, "start view, 1440 px");

        // every place a name stands: column fields, five row fields in the corner and a long value name
        const many = {
            rows: ["Team", "Category", "Channel", "Status", "SLA met"],
            cols: ["Priority"],
            values: [{ ...lead, label: "Average of the lead hours per ticket" }]
        };
        await page.setViewportSize({ width: 1280, height: 900 });
        await open(page, many);
        const wide = await names();
        expect(wide.length).toBe(7);
        besideAll(wide, "five row fields, 1280 px");

        // on a phone a row label column's least width has no room for the icon beside a word (#584): a
        // corner name takes the column's whole width once it wraps; every other name keeps its icon beside
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto("?data=weather&lang=en");
        await expect(page.locator(".pk-root")).toHaveAttribute("data-pk-size", "narrow");
        const narrow = await names();
        besideAll(narrow.filter((n) => !n.corner), "start view, 390 px");
        expect(narrow.flatMap((n) => n.broken)).toEqual([]);
    });

    test("a host's zone colours, fill share and type colours take effect", async ({ page }) => {
        await open(page, LAYOUTS[0].view);
        await page.addStyleTag({ content: ".pk-root { --pk-zone-rows: #6b2fa0; --pk-zone-tint: 50%; --pk-zone-tint-base: #ffffff; --pk-type-string: #b00020; }" });
        await expect(page.locator(".pk-table thead .pk-th-zone-rows .pk-th-zone")).toHaveCSS("color", "rgb(107, 47, 160)");
        // half of #6b2fa0 in white
        const fill = await page.locator(".pk-chip-rows").evaluate((el) => getComputedStyle(el).backgroundColor);
        expect(fill).toMatch(/^(rgb\(181, 151, 208\)|color\(srgb 0\.7\d* 0\.59\d* 0\.81\d*\))$/);
        await expect(page.locator('.pk-field[data-field="Team"] .pk-type')).toHaveCSS("color", "rgb(176, 0, 32)");
    });

    test("forced colours: a field's fill becomes a frame; the sort marks take the system's text colour", async ({ page, browserName }) => {
        test.skip(browserName !== "chromium", "Playwright emulates forced colours in Chromium only");
        await page.emulateMedia({ forcedColors: "active" });
        await open(page, LAYOUTS[0].view);
        await expect(page.locator(".pk-table thead .pk-th-field.pk-zone-fill").first()).toHaveCSS("border-top-style", "solid");
        await expect(page.locator(".pk-badge.pk-zone-fill").first()).toHaveCSS("border-top-style", "solid");
        const text = await page.locator(".pk-root").evaluate((root) => {
            const probe = root.appendChild(document.createElement("span"));
            probe.style.color = "CanvasText";
            const color = getComputedStyle(probe).color;
            probe.remove();
            return color;
        });
        const marks = page.locator(".pk-table thead .pk-th-arrow, .pk-chip .pk-sort-glyph");
        expect(await marks.count()).toBeGreaterThan(2);
        expect(new Set(await marks.evaluateAll((els) => els.map((e) => getComputedStyle(e).color)))).toEqual(new Set([text]));
        const item = page.getByTestId("pivot-table").getByRole("columnheader", { name: "P1 Critical", exact: true }).locator(".pk-th-sort");
        await item.hover();
        await expect(item.locator(".pk-th-arrow")).toHaveCSS("color", text);
    });

    test("a filled name that sorts holds its mark inside the fill, as far from the fill's end as the zone's icon from its start (a wide report)", async ({ page }) => {
        for (const theme of ["light", "dark"]) {
            await open(page, LAYOUTS[0].view, { theme });
            const gaps = await page.locator(".pk-table thead .pk-th-field.pk-zone-fill:has(> .pk-th-sort)").evaluateAll((els) =>
                els.map((f) => {
                    const fill = f.getBoundingClientRect();
                    // the fill runs on past the box as a shadow, which takes no room
                    const tail = Number(/(-?[\d.]+)px/.exec(getComputedStyle(f).boxShadow)?.[1]);
                    const icon = f.querySelector(".pk-th-zone").getBoundingClientRect();
                    const mark = f.querySelector(".pk-th-arrow").getBoundingClientRect();
                    return [icon.left - fill.left, fill.right + tail - mark.right];
                })
            );
            expect(gaps.length, theme).toBeGreaterThan(1);
            for (const [start, end] of gaps) {
                expect(start, theme).toBeGreaterThan(2);
                expect(Math.abs(end - start), theme).toBeLessThanOrEqual(0.5);
            }
        }
    });

    test("a filled name that sorts holds its mark inside the fill on a phone too: 390, 430 and 640 px, one and two fields per axis, sorted and not, in German (#983)", async ({ page }) => {
        const seen = new Set();
        for (const width of [390, 430, 640]) {
            await page.setViewportSize({ width, height: 900 });
            for (const layout of [LAYOUTS[0], LAYOUTS[3]]) {
                await open(page, layout.view, { lang: "de" });
                await expect(page.locator(".pk-root")).toHaveAttribute("data-pk-size", "narrow");
                const marks = await page.locator(".pk-table thead .pk-th-field.pk-zone-fill:has(> .pk-th-sort)").evaluateAll((els) =>
                    els.map((f) => {
                        const fill = f.getBoundingClientRect();
                        // the fill runs on past the box as a shadow, which takes no room
                        const tail = Number(/(-?[\d.]+)px/.exec(getComputedStyle(f).boxShadow)?.[1]);
                        const mark = f.querySelector(".pk-th-arrow").getBoundingClientRect();
                        return { name: f.textContent, sorted: Boolean(f.querySelector(".pk-sorted")), inside: mark.left >= fill.left && mark.right <= fill.right + tail };
                    })
                );
                const where = `${width} px, ${layout.name}`;
                expect(marks.length, where).toBeGreaterThan(1);
                expect(marks.filter((m) => !m.inside), where).toEqual([]);
                for (const m of marks) seen.add(m.sorted);
            }
        }
        // a sorted name (the sort colour's arrow) and names that are not (the grey up-down mark)
        expect(seen).toEqual(new Set([true, false]));
    });

    test("reflow: at 640 px (1280 px at 200 %) the zones stand in one column and the page does not scroll sideways; at 390 px neither", async ({ page }) => {
        for (const width of [640, 390]) {
            await page.setViewportSize({ width, height: 900 });
            await open(page, LAYOUTS[3].view);
            expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width} px`).toBeLessThanOrEqual(0);
        }
        await page.setViewportSize({ width: 640, height: 900 });
        await open(page, LAYOUTS[3].view);
        const zones = page.locator(".pk-zone");
        if (await zones.first().isHidden()) {
            await page.getByTestId("zone-section").locator(".pk-section-fold").click();
        }
        await expect(zones.first()).toBeVisible();
        const lefts = await zones.evaluateAll((els) => [...new Set(els.map((e) => Math.round(e.getBoundingClientRect().left)))]);
        expect(lefts).toHaveLength(1);
    });
});
