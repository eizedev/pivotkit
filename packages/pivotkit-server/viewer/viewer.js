// The viewer page's script (pivotkit-server's src/viewer.js, record 0021). The server writes the
// page's step into its data block (#pk-live), a JSON block no browser runs:
//
// - "start": the link was opened. The view in the fragment never reaches the server, so the tab
//   keeps the link with it (sessionStorage) for the sign-in, which comes back with the report's
//   page. The same address where the report last showed rows (below), opened again by a reload or
//   Sign in again, brings back the view the person had (persist-view), not the link's: the link's
//   view is dropped. Before any rows came, the person had only the link's view, so it stays. Any
//   other address is another link: it opens with its own view, or the source's default, and the tab
//   drops the view shown and its address.
// - "report": signed in. The browser token is in the block; it stays in memory only. The link and
//   its view go back into the address bar, so Copy link uses the link, and the tab no longer keeps
//   them. The report reads its rows with the token; where it shows rows, the tab keeps that address.
//   When the report asks for another token (it reads again after the token expired), the page does
//   not leave: getToken() gives nothing, and the report says that the sign-in ended, in the page's
//   words (the block's texts), with Sign in again. That button loads the page again.
// - any other: a sign-in that failed; its button signs in again with the link this tab opened.

const STORE = "pivotkit-live:";
const SIGN_IN = "/live/_/sign-in";
/** The view shown, as the element keeps it for this tab (persist-view without storage-key; pivotkit-react's viewStorageName()). */
const SHOWN = "pivotkit:view:";

/** The tab's own store: nothing breaks where the browser refuses it. */
const session = {
    get(key) {
        try {
            return sessionStorage.getItem(STORE + key);
        } catch {
            return null;
        }
    },
    set(key, value) {
        try {
            sessionStorage.setItem(STORE + key, value);
        } catch {
            // a private window may refuse it: the link then opens without its view
        }
    },
    drop(key) {
        remove(STORE + key);
    },
    /** Drops the view shown (the element's entry), so the report opens with the link's view or the source's default. */
    dropShown() {
        remove(SHOWN);
    }
};

/** Removes an entry of the tab's sessionStorage, quietly where the browser refuses it. */
function remove(name) {
    try {
        sessionStorage.removeItem(name);
    } catch {
        // refused: nothing was kept
    }
}

/** The page's address as the report shows it: its link's path and query, and the view in the fragment. */
const here = () => location.pathname + location.search + location.hash;

/** Splits an address (here()) into its link, the path and query, and its view, the fragment. */
const partsOf = (address) => {
    const at = address.indexOf("#");
    return at < 0 ? { link: address, view: "" } : { link: address.slice(0, at), view: address.slice(at) };
};

/** Goes to the sign-in of a link (its path and query). */
const signIn = (to) => location.replace(`${SIGN_IN}?to=${encodeURIComponent(to)}`);

const block = document.getElementById("pk-live");
const data = block ? JSON.parse(block.textContent || "{}") : {};
// the block's token is not left in the page
block?.remove();

if (data.step === "start") {
    const link = location.pathname + location.search;
    // a reload, or the element's Sign in again, opens the address where the report showed rows: the
    // view shown comes back, also when this start's sign-in fails and the person reloads again. Any
    // other address, also this link with another view or none, is another link: it opens with its
    // own view or the source's default
    const again = session.get("shown") === here();
    if (again) {
        // the report's page opens at the link without its view: that is the address to come back to
        session.set("shown", link);
    } else {
        session.drop("shown");
        session.dropShown();
    }
    session.set("link", again ? link : here());
    signIn(link);
} else if (data.step === "report") {
    // the link's view, where the link this tab signs in with is this page's
    const kept = partsOf(session.get("link") ?? "");
    history.replaceState(null, "", data.to + (kept.link === data.to ? kept.view : ""));
    // the sign-in is done: a new one starts from the address again
    session.drop("link");
    await showReport(data);
} else {
    const again = document.querySelector('[data-action="sign-in"]');
    const last = session.get("link");
    if (again && last) {
        again.addEventListener("click", () => signIn(partsOf(last).link));
    } else {
        again?.closest("p")?.remove();
    }
}

/**
 * The report of a live link: pivot-report with the server's rows. Its first getToken() is the
 * sign-in's answer (a token, or the refusal the report shows as its state); a later one gives nothing,
 * so the report says that the sign-in ended, and its button loads this page again.
 * A refused person's page names neither the source nor its parameters: the report then takes the
 * source from the link they opened, and shows the refusal.
 * The help's "Read more in the docs" links follow the operator's documentation (branding.docsUrl):
 * the page names its base, or false for none; without it they go to pivotkit's site.
 * A view file the report saves names the operator's schema address (branding.schemaUrl) where the page has one.
 * @param {{ to: string, source?: string, params?: string[], lang: string, docs?: string | false, schema?: string, unchangedCsv?: false, texts?: object, token?: unknown, problem?: unknown, failed?: boolean }} page
 */
async function showReport(page) {
    await import("./element/index.js");
    const report = document.createElement("pivot-report");
    report.setAttribute("server-url", location.origin);
    report.setAttribute("server-source", page.source ?? new URL(page.to, location.origin).pathname.split("/")[2]);
    if (page.params?.length) {
        report.setAttribute("server-params", page.params.join(","));
    }
    // Copy link: this page's address with the link's parameters and access level, the view in the fragment
    report.setAttribute("share-link", "");
    // the page's height less its header; on a phone the report grows and the page scrolls
    report.setAttribute("height", "100%");
    report.setAttribute("grow", "on");
    // the tab keeps the view shown, so a reload or a sign-in on expiry brings it back
    report.setAttribute("persist-view", "session");
    if (page.lang === "de") {
        report.setAttribute("locale", "de-DE");
    }
    if (page.docs !== undefined) {
        report.setAttribute("docs-url", page.docs === false ? "false" : page.docs);
    }
    if (page.schema !== undefined) {
        report.setAttribute("schema-url", page.schema);
    }
    // the operator offers the CSV with the formula guard only (rest.browser.unchangedCsv)
    if (page.unchangedCsv !== undefined) {
        report.setAttribute("unchanged-csv", "false");
    }
    // the sign-in that ended says "Sign in again", as this page does
    if (page.texts) {
        report.labels = { server: page.texts };
    }
    // whether the report showed rows: only then does it keep a view of the person's own (persist-view),
    // and the tab keeps the address where it did, for the next start of the page
    let shown = false;
    report.addEventListener("pivot-server-state", (e) => {
        if (/** @type {CustomEvent} */ (e).detail?.state === "ready") {
            shown = true;
            session.set("shown", here());
        }
    });
    let answer = { token: page.token, problem: page.problem, failed: page.failed };
    report.getToken = () => {
        const first = answer;
        answer = null;
        if (!first) {
            // a new token needs a new sign-in: the report says so and waits for the person. Its
            // button (or a reload) signs in, and the report opens with the view it keeps for this
            // tab, or the link's when it never showed rows. The address is the one shown now, also
            // where a link opened in the page changed its fragment
            if (shown) {
                session.set("shown", here());
            }
            return null;
        }
        if (first.token) {
            return first.token;
        }
        if (first.problem) {
            throw Object.assign(new Error("refused"), { problem: first.problem });
        }
        // the sign-in could not read this person's rights: the report says the sign-in did not work
        throw new Error("sign-in failed");
    };
    document.getElementById("report")?.append(report);
}
