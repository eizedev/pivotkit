// pivotkit-server's viewer page against what it repeats of other places: the element's texts it
// writes its own words over (labels.server, merged by key, so a renamed key would drop the page's
// words without an error), and the element's entry of the view shown in sessionStorage.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TEXTS } from "../packages/pivotkit-server/src/viewer/pages.js";
import { de, en, stateWords } from "../packages/pivotkit-react/src/server-labels.js";
import { mergeLabels } from "../packages/pivotkit-react/src/labels.js";
import { viewStorageName } from "../packages/pivotkit-react/src/share.js";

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
    assert.ok(SCRIPT.includes(`const SHOWN = ${JSON.stringify(viewStorageName(undefined))};`), "viewer.js's SHOWN is not viewStorageName() of a report without storage-key");
});
