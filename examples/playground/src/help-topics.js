// The playground's own question in the report's help (`helpTopics`), first in the list, beside the
// built-in ones: where the ready reports are. `docs` is the page under docs/ and its heading anchor;
// tests/playground-help.test.js fails when they are gone. The playground turns it into a link under
// its docs address (main.jsx: DOCS_URL).

/** The playground's own question, with its docs page as a path under docs/. */
export const EXAMPLE = Object.freeze({
    id: "example",
    question: { en: "Where is an example?", de: "Wo finde ich ein Beispiel?" },
    answer: {
        en: "Each data set comes with ready reports, asked as questions. Pick one under Start, then change it: drag fields, open menus, switch to the chart.",
        de: "Jeder Datensatz hat fertige Berichte, als Fragen formuliert. Wähle einen unter Start und ändere ihn dann: Felder ziehen, Menüs öffnen, zum Diagramm wechseln."
    },
    docs: "learn.md#before-you-start"
});

/**
 * The report's `helpTopics`: every built-in question and the playground's own, its link under `docsUrl`.
 * @param {string} docsUrl  the docs site
 */
export function helpTopics(docsUrl) {
    const [page, anchor] = EXAMPLE.docs.split("#");
    return { own: [{ ...EXAMPLE, docs: new URL(`${page.replace(/\.md$/, "/")}#${anchor}`, docsUrl.replace(/\/?$/, "/")).href }] };
}
