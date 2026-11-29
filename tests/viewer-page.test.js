// pivotkit-server's viewer page against what it repeats of other places: the element's texts it
// writes its own words over (labels.server, merged by key, so a renamed key would drop the page's
// words without an error), the element's entry of the view shown in sessionStorage, and what
// docs/privacy.md says the tab keeps.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TEXTS } from "../packages/pivotkit-server/src/viewer/pages.js";
import { de, en, stateWords } from "../packages/pivotkit-react/src/server-labels.js";
import { mergeLabels } from "../packages/pivotkit-react/src/labels.js";
import { viewStorageName } from "../packages/pivotkit-react/src/share.js";
import { assertStates } from "./docs-facts.js";

const SCRIPT = readFileSync(new URL("../packages/pivotkit-server/viewer/viewer.js", import.meta.url), "utf8");
const ELEMENT = Object.freeze({ en, de });

/** The key paths of a text object, such as "expired.title". */
const pathsOf = (texts, prefix = "") => Object.entries(texts).flatMap(([key, value]) => (typeof value === "string" ? [prefix + key] : pathsOf(value, `${prefix}${key}.`)));
const at = (texts, path) => path.split(".").reduce((t, key) => (t !== undefined && Object.hasOwn(t, key) ? t[key] : undefined), texts);
const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

test("every text the viewer page gives the report is a text of the element, with the same placeholders", () => {
    for (const lang of /** @type {const} */ (["en", "de"])) {
        for (const path of pathsOf(TEXTS[lang].report)) {
            const theirs = at(ELEMENT[lang], path);
            assert.equal(typeof theirs, "string", `${lang}: the element has no text at labels.server.${path}`);
            assert.deepEqual(placeholders(at(TEXTS[lang].report, path)), placeholders(theirs), `${lang}: labels.server.${path} takes other placeholders`);
        }
    }
});

test("a sign-in that ended says the viewer page's words, with and without rows shown", () => {
    for (const lang of /** @type {const} */ (["en", "de"])) {
        const page = TEXTS[lang].report;
        const t = mergeLabels(ELEMENT[lang], page);
        const before = stateWords({ state: "expired" }, t, { locale: lang });
        assert.deepEqual([before.title, before.text], [page.expired.title, page.expired.text], lang);
        const over = stateWords({ state: "expired" }, t, { locale: lang, shownAt: Date.UTC(2026, 10, 29, 9, 30) });
        assert.equal(over.title, page.expired.title, lang);
        assert.match(over.text, new RegExp(`^${page.expiredData.text.split("{time}").map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".+")}$`), lang);
    }
});

test("the viewer page drops the element's entry of the view shown under the element's own name", () => {
    const shown = /const SHOWN = (["'`])([^"'`]*)\1;/.exec(SCRIPT);
    assert.ok(shown, "viewer.js names no SHOWN");
    assert.equal(shown[2], viewStorageName(undefined), "viewer.js's SHOWN is not viewStorageName() of a report without storage-key");
});

test("docs/privacy.md names each entry the viewer page keeps in the tab, and how long", () => {
    const privacy = readFileSync(new URL("../docs/privacy.md", import.meta.url), "utf8");
    // the facts docs/privacy.md states of each entry the script keeps (session.set), and of the element's (SHOWN)
    const kept = {
        link: ["While the person signs in", "`sessionStorage`", "the link's address with its view"],
        shown: ["Until another link opens or the tab closes", "the address where the report last showed rows", "a reload"],
        SHOWN: ["Until another link opens or the tab closes", "the view shown there"]
    };
    const set = new Set([...SCRIPT.matchAll(/session\.set\(\s*[`"']([A-Za-z][\w-]*)/g)].map((m) => m[1]));
    assert.deepEqual([...set, "SHOWN"].sort(), Object.keys(kept).sort(), "an entry of the viewer page's sessionStorage without its facts in docs/privacy.md");
    for (const parts of Object.values(kept)) {
        assertStates(privacy, "docs/privacy.md", ...parts);
    }
    // every address kept is the whole link: its parameters, its access level and its view
    assertStates(privacy, "docs/privacy.md", "These addresses hold", "parameters", "`pk-access`", "its view", "filter values");
    // what the page holds while the person signs in, the report deletes
    assert.match(SCRIPT, /session\.drop\(\s*["'`]link["'`]/, "the report keeps the link");
    assertStates(privacy, "docs/privacy.md", "report deletes it when it opens", "after a failed sign-in it stays until the next start or the tab closes");
});
