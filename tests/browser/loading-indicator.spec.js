// The host's own loading indicator in place of the skeleton's grey shapes (#1281): the React prop
// loadingIndicator and the web component's slot="loading" and loading-indicator="none", in the whole
// report before its first data and in the result on later loads. The status message stays.
import { expect, test, textOf } from "./fixtures.js";
import { ROWS, VIEW } from "./chart/report.js";

const TABLE_VIEW = { ...VIEW, display: "table" };

/**
 * Mounts a PivotReport on the host page with `loading` and a spinner of the page as loadingIndicator
 * (`indicator`: "spinner", "none" for null, or "unset") in a section #own at the top of the page, whose
 * own report stays below; window.__set(changes) renders it again.
 * @param {import("@playwright/test").Page} page
 */
async function mount(page, { loading, indicator }) {
    await page.goto("pages/host.html");
    await page.evaluate(
        async ({ rows, view, loading, indicator }) => {
            const React = await import("react");
            const { createRoot } = await import("react-dom/client");
            const { PivotReport } = await import("pivotkit-react");
            const el = document.createElement("section");
            el.id = "own";
            document.body.prepend(el);
            const root = createRoot(el);
            const spinner = React.createElement("div", { className: "host-spinner", "aria-hidden": "true" }, "spinning");
            let props = { data: rows, defaultView: view, height: 600, zones: "open", loading, ...(indicator === "unset" ? {} : { loadingIndicator: indicator === "none" ? null : spinner }) };
            window.__set = (changes) => {
                props = { ...props, ...changes };
                root.render(React.createElement(PivotReport, props));
            };
            window.__set({});
        },
        { rows: ROWS, view: TABLE_VIEW, loading, indicator }
    );
}

test("React: the host's element takes the shapes' place before the first data and over the result later; the status message stays", async ({ page }) => {
    await mount(page, { loading: true, indicator: "spinner" });
    const own = page.locator("#own");
    const skeleton = own.getByTestId("skeleton");
    await expect(skeleton.locator(".host-spinner")).toHaveText("spinning");
    await expect(skeleton.getByRole("status")).toHaveText(textOf("loadingReport"));
    await expect(own.locator(".pk-skel")).toHaveCount(0);
    // centred in the report's box
    const [box, spin] = await Promise.all([own.locator(".pk-root").boundingBox(), skeleton.locator(".host-spinner").boundingBox()]);
    expect(Math.abs(box.x + box.width / 2 - (spin.x + spin.width / 2))).toBeLessThan(2);

    await page.evaluate(() => window.__set({ loading: false }));
    await expect(own.locator(".pk-table")).toBeVisible();
    await expect(skeleton).toHaveCount(0);
    // a later load: the spinner in the result, the zones stay
    await page.evaluate(() => window.__set({ loading: true }));
    await expect(own.locator(".pk-result .host-spinner")).toBeVisible();
    await expect(own.locator(".pk-result").getByRole("status")).toHaveText(textOf("loadingReport"));
    await expect(own.locator('[data-zone="rows"] .pk-chip')).toHaveCount(1);
    await expect(own.locator(".pk-skel")).toHaveCount(0);
});

test("React: null shows no shapes, only the status message; without the prop the skeleton is as before", async ({ page }) => {
    await mount(page, { loading: true, indicator: "none" });
    const own = page.locator("#own");
    await expect(own.getByTestId("skeleton").getByRole("status")).toHaveText(textOf("loadingReport"));
    await expect(own.locator(".pk-skel")).toHaveCount(0);
    await page.evaluate(() => window.__set({ loadingIndicator: undefined }));
    await expect(own.locator(".pk-skel-table")).toBeVisible();
    await expect(own.getByTestId("skeleton")).toHaveRole("status");
});

test("web component: a child with slot=\"loading\" shows in place of the shapes, loading-indicator=\"none\" shows nothing", async ({ page }) => {
    await page.goto("pages/element-two.html");
    await page.evaluate(
        ({ rows, view }) => {
            const el = document.createElement("pivot-report");
            el.id = "own";
            el.setAttribute("loading", "");
            el.setAttribute("height", "600");
            const spinner = document.createElement("div");
            spinner.slot = "loading";
            spinner.className = "page-spinner";
            spinner.textContent = "spinning";
            el.append(spinner);
            el.data = rows;
            el.defaultView = view;
            document.body.prepend(el);
        },
        { rows: ROWS, view: TABLE_VIEW }
    );
    const own = page.locator("#own");
    const spinner = own.locator(".page-spinner");
    await expect(spinner).toBeVisible();
    await expect(own.getByTestId("skeleton").getByRole("status")).toHaveText(textOf("loadingReport"));
    await expect(own.locator(".pk-skel")).toHaveCount(0);
    // later loads: in the result
    await own.evaluate((el) => (el.loading = false));
    await expect(own.locator(".pk-table")).toBeVisible();
    await expect(spinner).toBeHidden();
    await own.evaluate((el) => (el.loading = true));
    await expect(spinner).toBeVisible();
    await expect(own.locator(".pk-result .pk-skeleton-own")).toHaveCount(1);
    // "none" wins over the child; removing the attribute and the child brings the shapes back
    // an unknown value is ignored; the property false is "none", as in React
    await own.evaluate((el) => el.setAttribute("loading-indicator", "spinner"));
    await expect(spinner).toBeVisible();
    await own.evaluate((el) => (el.loadingIndicator = false));
    await expect(spinner).toBeHidden();
    expect(await own.evaluate((el) => el.getAttribute("loading-indicator"))).toBe("none");
    await own.evaluate((el) => el.setAttribute("loading-indicator", "None"));
    await expect(spinner).toBeHidden();
    await expect(own.getByTestId("skeleton").getByRole("status")).toHaveText(textOf("loadingReport"));
    expect(await own.evaluate((el) => el.loadingIndicator)).toBe("none");
    await own.evaluate((el) => {
        el.loadingIndicator = null;
        el.querySelector(".page-spinner").remove();
    });
    await expect(own.locator(".pk-result .pk-skel-table")).toBeVisible();
    // a child that is already there and gets slot="loading" later takes the shapes' place too
    await own.evaluate((el) => {
        const late = document.createElement("div");
        late.className = "late-spinner";
        late.textContent = "late";
        el.append(late);
    });
    await expect(own.locator(".pk-result .pk-skel-table")).toBeVisible();
    await expect(own.locator(".late-spinner")).toBeHidden();
    await own.evaluate((el) => (el.querySelector(".late-spinner").slot = "loading"));
    await expect(own.locator(".late-spinner")).toBeVisible();
    await expect(own.locator(".pk-skel")).toHaveCount(0);
    // changes inside the slotted spinner render nothing; its slot attribute does. Each render looks the
    // slotted child up, so the lookups count the renders.
    const renders = () =>
        own.evaluate(async (el) => {
            await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
            return window.__lookups;
        });
    await own.evaluate((el) => {
        window.__lookups = 0;
        el.querySelector = function (selector) {
            if (selector.includes('slot="loading"')) window.__lookups += 1;
            return HTMLElement.prototype.querySelector.call(this, selector);
        };
        const late = el.querySelector(".late-spinner");
        late.textContent = "still late";
        late.append(document.createElement("span"));
        late.setAttribute("data-step", "2");
    });
    expect(await renders()).toBe(0);
    await own.evaluate((el) => el.querySelector(".late-spinner").removeAttribute("slot"));
    await expect(own.locator(".pk-result .pk-skel-table")).toBeVisible();
    expect(await renders()).toBeGreaterThan(0);
});
