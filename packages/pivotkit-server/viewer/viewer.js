// The viewer page's script (pivotkit-server's src/viewer.js, record 0021). The server writes the
// page's step into its data block (#pk-live), a JSON block no browser runs:
//
// - "start": the link was opened. The view in the fragment never reaches the server, so the tab
//   keeps it (sessionStorage) and goes to the sign-in, which comes back with the report's page.
//   After a sign-in that ended while the report showed rows (below), the page's address as it was
//   brings back the view the person had (persist-view), not the link's: the tab keeps no view of
//   it. Before any rows came, the person had only the link's view, so it stays. Another link to the
//   report opens with its own view, or the source's default: the tab drops the view shown.
// - "report": signed in. The browser token is in the block; it stays in memory only. The link's
//   address and view go back into the address bar, so a reload or Copy link uses the link, and the
//   report reads its rows with the token. When the report asks for another (it reads again after
//   the token expired), the page does not leave: getToken() gives nothing, and the report says that
//   the sign-in ended, in the page's words (the block's texts), with Sign in again. That button
//   loads the page again, which signs in.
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
    /** Drops the view shown, so the report opens with the link's view or the source's default. */
    dropShown() {
        try {
            sessionStorage.removeItem(SHOWN);
        } catch {
            // refused: nothing was kept
        }
    }
};

/** Goes to the sign-in of a link (its path and query). */
const signIn = (to) => location.replace(`${SIGN_IN}?to=${encodeURIComponent(to)}`);

const block = document.getElementById("pk-live");
const data = block ? JSON.parse(block.textContent || "{}") : {};
// the block's token is not left in the page
block?.remove();

if (data.step === "start") {
    const link = location.pathname + location.search;
    // the sign-in that ended is this address as the report left it: the element's Sign in again
    // reloads it, and a GET of /live/<source> is always this step. Another link to the report, with
    // a view of its own, opens with that view; the same address opened anew counts as that reload
    const ended = session.get("ended") === link + location.hash;
    session.set("ended", "");
    // the view shown is the address the tab opened last (its link and view, as the report step put
    // them in the address bar): any other address, also this link with another view or none, is
    // another link and opens with its own view or the source's default
    if (!ended && (session.get("last") !== link || session.get(`view:${link}`) !== location.hash)) {
        session.dropShown();
    }
    session.set(`view:${link}`, ended ? "" : location.hash);
    session.set("last", link);
    signIn(link);
} else if (data.step === "report") {
    history.replaceState(null, "", data.to + (session.get(`view:${data.to}`) ?? ""));
    await showReport(data);
} else {
    const again = document.querySelector('[data-action="sign-in"]');
    const last = session.get("last");
    if (again && last) {
        again.addEventListener("click", () => signIn(last));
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
 * @param {{ to: string, source?: string, params?: string[], lang: string, texts?: object, token?: unknown, problem?: unknown, failed?: boolean }} page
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
    // the tab keeps the view shown, so a sign-in on expiry brings it back
    report.setAttribute("persist-view", "session");
    if (page.lang === "de") {
        report.setAttribute("locale", "de-DE");
    }
    // the sign-in that ended says "Sign in again", as this page does
    if (page.texts) {
        report.labels = { server: page.texts };
    }
    // whether the report showed rows: only then does it keep a view of the person's own (persist-view)
    let shown = false;
    report.addEventListener("pivot-server-state", (e) => {
        shown ||= /** @type {CustomEvent} */ (e).detail?.state === "ready";
    });
    let answer = { token: page.token, problem: page.problem, failed: page.failed };
    report.getToken = () => {
        const first = answer;
        answer = null;
        if (!first) {
            // a new token needs a new sign-in: the report says so and waits for the person. Its
            // button (or a reload) signs in, and the report opens with the view it keeps for this
            // tab, or the link's when it never showed rows
            if (shown) {
                session.set("ended", location.pathname + location.search + location.hash);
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
