// The help's own questions with Show me on an element of the page (helpTopics' `show`). Those of
// #report point at a form far below it (#access-form), at its button (#request, which takes the
// focus), at an element the page hides (#folded) and at an id the page does not have; one has no
// `show`. #frame is a shadow host of the page's own with a second element
// inside and its target next to it in that shadow root (#inner-target): found outwards from the
// element's shadow root, not in the document.
import { DATASETS } from "../../../../examples/playground/src/data.js";

const answer = { en: "Use the form Request access below the report.\nYour team lead approves it.", de: "Nutze das Formular Zugang anfragen unter dem Bericht.\nDeine Teamleitung gibt ihn frei." };
const own = [
    { id: "request", question: { en: "Where do I ask for access?", de: "Wo frage ich Zugang an?" }, answer, show: { target: "access-form" } },
    { id: "request-text", question: "Where is the form?", answer: "Below the report.", show: { target: "access-form", text: { en: "The form is here.", de: "Hier ist das Formular." } } },
    { id: "button", question: "Where do I send it?", answer: "Press Request.", show: { target: "request", text: "The Request button." } },
    { id: "folded", question: "Where is the folded part?", answer: "It is folded away.", show: { target: "folded" } },
    { id: "missing", question: "Where is the archive?", answer: "There is no archive here.", show: { target: "no-such-element" } },
    { id: "plain", question: "Who answers questions?", answer: "Your team lead." }
];

const report = document.getElementById("report");
report.data = DATASETS.sales.make(2000);
report.defaultView = DATASETS.sales.presets[0].view;
report.helpTopics = { builtIn: false, own };

const shadow = document.getElementById("frame").attachShadow({ mode: "open" });
const inner = document.createElement("pivot-report");
inner.id = "inner";
inner.setAttribute("height", "480");
inner.data = DATASETS.sales.make(200);
inner.defaultView = DATASETS.sales.presets[0].view;
inner.helpTopics = { builtIn: false, own: [{ id: "inner", question: "Where is the note?", answer: "Next to the report.", show: { target: "inner-target" } }] };
const note = document.createElement("p");
note.id = "inner-target";
note.textContent = "The note next to the inner report";
shadow.append(inner, note);
