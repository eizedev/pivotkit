// The reader of a workbook's XML parts: what it calls for which XML, and that it is the same wherever
// a piece of the part ends.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { strToU8 } from "fflate";
import { SKIP, STOP, createXmlReader } from "../src/xml-reader.js";
import { MAX_TAG } from "../src/xml-tag.js";
import { MAIN } from "./workbooks.js";

/** Reads `xml` in pieces of `size` bytes and returns the calls: "a(x=1)", its text, "/a". */
function calls(xml, size = Infinity, { fixed, answers = {}, textIn } = {}) {
    const bytes = typeof xml === "string" ? strToU8(xml) : xml;
    const seen = [];
    const element = (name, holds) => ({
        open(attr) {
            const x = attr("x");
            seen.push(x === undefined ? name : `${name}(x=${x})`);
            return answers[name];
        },
        text(raw, decode) {
            // a text may come in several pieces
            if (typeof seen.at(-1) === "object") seen.at(-1).text += decode(raw);
            else seen.push({ text: decode(raw) });
        },
        close() {
            seen.push(`/${name}`);
            return answers[`/${name}`];
        },
        // an element of text only has no list of those it holds
        ...(name === textIn ? {} : { holds: holds ?? {} })
    });
    const reader = createXmlReader("b.xlsx", "p.xml", { root: { a: element("a", { b: element("b", { c: element("c") }) }) }, fixed });
    for (let i = 0; i < bytes.length; i += size) reader.push(bytes.slice(i, i + size));
    reader.end();
    return seen.map((call) => (typeof call === "object" ? `"${call.text}"` : call)).filter((call) => call !== '""');
}
const refused = (xml, what, options) => {
    for (const size of [1, 7, Infinity]) assert.throws(() => calls(xml, size, options), (e) => e.details?.reason === "DAMAGED" && e.details.part === "p.xml" && e.message.includes(what), `${xml.slice(0, 60)} in pieces of ${size}`);
};

test("elements, attributes and text in their order; what the grammar does not hold is left out", () => {
    assert.deepEqual(calls("<a><b x='1'>t<c/></b><d><b>no</b></d><c>no</c></a>"), ["a", "b(x=1)", '"t"', "c", "/c", "/b", "/a"]);
    assert.deepEqual(calls('\ufeff<?xml version="1.0"?>\n<a\n x = "1&amp;&#50;&#x33;" ><!-- <b/> --><b>&lt;<![CDATA[<c/>&lt;]]>&unknown;</b ></a>\n'), ["a(x=1&23)", "b", '"<<c/>&lt;&unknown;"', "/b", "/a"]);
    assert.deepEqual(calls("<a><b/><b>x</b></a>", Infinity, { answers: { b: SKIP } }), ["a", "b", "b", "/a"]);
});

test("nothing after STOP is read, not even broken XML", () => {
    assert.deepEqual(calls("<a><b/><b/></a>", Infinity, { answers: { "/b": STOP } }), ["a", "b", "/b"]);
    assert.deepEqual(calls("<a><b/><<<", 1, { answers: { "/b": STOP } }), ["a", "b", "/b"]);
});

test("a prefix stands for the namespace declared for it, in the element that declares it", () => {
    const own = 'xmlns:p="urn:own"';
    assert.deepEqual(calls(`<p:a ${own}><p:b p:x="1"><p:c/></p:b></p:a>`), ["a", "b(x=1)", "c", "/c", "/b", "/a"]);
    // another namespace, by prefix and by default; the element after it is the part's own again
    assert.deepEqual(calls('<a xmlns="urn:own" xmlns:q="urn:q"><q:b/><b xmlns="urn:q"/><b q:x="1"/></a>'), ["a", "b", "/b", "/a"]);
    assert.deepEqual(calls(`<a xmlns="urn:own"><d ${own}/><b ${own}><p:c/></b></a>`), ["a", "b", "c", "/c", "/b", "/a"]);
    // a prefix nobody declares
    assert.deepEqual(calls('<a xmlns="urn:own"><z:b z:x="1"/></a>'), ["a", "b(x=1)", "/b", "/a"]);
    // a declaration is no attribute
    assert.deepEqual(calls('<a xmlns="urn:own" xmlns:x="urn:x"/>'), ["a", "/a"]);
});

test("broken XML is refused with what is wrong", () => {
    refused("", "XML that ends too early");
    refused("<a>", "XML that ends too early");
    refused("<a><b", "XML that ends inside a tag");
    refused("<a><!-- ", "XML that ends inside a tag");
    refused("<x/>", "no <a>");
    refused("<a><b></a></b>", "an end tag that does not match");
    refused("<a></a></a>", "an end tag that does not match");
    refused("<a x></a>", "an attribute without a value");
    refused("<a x=1></a>", "an attribute without quotes");
    refused('<a x="<"></a>', '"<" in a tag');
    refused("<a/ >", "a broken tag");
    refused("< a/>", "a tag without a name");
    refused("<a><d><c/></d><c/></a>", "<c> where none belongs", { fixed: ["c"] });
    refused(`<a>${"<b>".repeat(300)}`, "nested more than 256 deep");
    refused("<a><b><c>1<d/></c></b></a>", "<d> inside a text", { textIn: "c" });
});

test("an attribute that is read and a namespace have at most 1,000 characters, decoded", () => {
    const most = "y".repeat(1_000);
    assert.deepEqual(calls(`<a x="${most}" xmlns:q="${most}"/>`), [`a(x=${most})`, "/a"]);
    assert.deepEqual(calls(`<a x="${"&quot;".repeat(1_000)}"/>`), [`a(x=${'"'.repeat(1_000)})`, "/a"]);
    refused(`<a x="${most}y"/>`, 'an attribute "x" of more than 1,000 characters');
    refused(`<a xmlns="${most}y"/>`, 'an attribute "xmlns" of more than 1,000 characters');
    refused(`<a xmlns:q="${most}y"/>`, 'an attribute "xmlns:q" of more than 1,000 characters');
    // a link or a tooltip is not read
    assert.deepEqual(calls(`<a y="${most.repeat(50)}"><d x="${most.repeat(50)}"/></a>`), ["a", "/a"]);
});

test("an element with a name every object has is left out as any other", () => {
    for (const name of ["constructor", "toString", "hasOwnProperty", "__proto__"]) {
        assert.deepEqual(calls(`<a><${name}><b/></${name}><b/></a>`, Infinity, { fixed: ["b"] }), ["a", "b", "/b", "/a"], name);
    }
});

test("a document type is refused wherever a piece ends", () => {
    for (const xml of ['<?xml version="1.0"?><!DOCTYPE x [<!ENTITY a "b">]><a/>', "<a><!ENTITY></a>", "<a><!"]) {
        for (const size of [1, 3, 5, Infinity]) assert.throws(() => calls(xml, size), (e) => e.details?.reason === "XML_DECLARATION", xml);
    }
});

test("a tag has at most 256 KiB, a comment or section 1 MiB, wherever a piece ends", () => {
    // an attribute that nobody reads
    const tag = (n) => `<a y="${"y".repeat(n - 8)}"/>`;
    for (const size of [4_096, 65_536, Infinity]) {
        assert.equal(calls(tag(MAX_TAG - 1), size).length, 2);
        assert.throws(() => calls(tag(MAX_TAG + 1), size), /a tag of more than 256 KiB/);
        for (const [start, end] of [["<!--", "-->"], ["<![CDATA[", "]]>"], ["<?", "?>"]]) {
            assert.throws(() => calls(`<a>${start}${"x".repeat(1024 * 1024 + 1)}${end}</a>`, size), /a comment or section of more than 1 MiB/);
        }
    }
});

test("the calls are the same wherever a piece of the part ends", () => {
    const xml = '<?xml version="1.0"?>\n<p:a xmlns:p="urn:own" xmlns:q=\'urn:q\'><!-- > --><p:b x="a&#x5B;&amp;>\u6f22"> \u00e9\ud83d\ude00 &amp; &#128512;&nope; <q:b>no</q:b><![CDATA[ ]] > ]]><p:c\n/></p:b\n><?pi "?><p:b/></p:a>';
    const bytes = strToU8(xml);
    const whole = calls(xml);
    assert.ok(whole.length > 6);
    for (let size = 1; size <= bytes.length; size++) assert.deepEqual(calls(xml, size), whole, `pieces of ${size} bytes`);
});

test("the number formats of a workbook keep no piece of the part in memory", () => {
    const run = spawnSync(process.execPath, ["--expose-gc", "--input-type=module", "-e", `
        import { createStyles } from ${JSON.stringify(new URL("../src/styles.js", import.meta.url).href)};
        import { createXmlReader } from ${JSON.stringify(new URL("../src/xml-reader.js", import.meta.url).href)};
        const styles = createStyles("b.xlsx", "styles.xml", () => {});
        const reader = createXmlReader("b.xlsx", "styles.xml", styles);
        const push = (xml) => reader.push(new TextEncoder().encode(xml));
        const used = () => (globalThis.gc(), process.memoryUsage().heapUsed);
        push('<styleSheet xmlns="${MAIN}"><numFmts>');
        const before = used();
        for (let i = 0; i < 40; i++) push(\`<numFmt numFmtId="\${200 + i}" formatCode="yyyy-mm-dd hh:mm\${"-".repeat(i)}"/>\` + "<e/>".repeat(250_000));
        const grown = Math.round((used() - before) / 1e6);
        push("</numFmts><cellXfs>" + Array.from({ length: 40 }, (_, i) => \`<xf numFmtId="\${200 + i}"/>\`).join("") + "</cellXfs></styleSheet>");
        console.log(JSON.stringify([styles.dates().filter((format) => format.positive).length, grown]));
    `], { encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    const [dates, mb] = JSON.parse(run.stdout);
    assert.equal(dates, 40);
    assert.ok(mb < 8, `${mb} MB of 40`);
});

test("the attributes of a tag keep no piece of the part in memory", () => {
    // each tag has fewer attributes than the one before it, in another piece of 1 MB
    const run = spawnSync(process.execPath, ["--expose-gc", "--input-type=module", "-e", `
        import { createXmlReader } from ${JSON.stringify(new URL("../src/xml-reader.js", import.meta.url).href)};
        const reader = createXmlReader("b.xlsx", "p.xml", { root: { a: { holds: { b: { open: (attr) => void attr("x") } } } } });
        const push = (xml) => reader.push(new TextEncoder().encode(xml));
        const used = () => (globalThis.gc(), process.memoryUsage().heapUsed);
        push("<a>");
        const before = used();
        for (let count = 40; count > 0; count--) push("<b " + Array.from({ length: count }, (_, i) => \`attribute-number-\${i}="value of attribute \${i}"\`).join(" ") + "/>" + "<b/>".repeat(250_000));
        console.log(Math.round((used() - before) / 1e6));
    `], { encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    assert.ok(Number(run.stdout) < 8, `${run.stdout.trim()} MB of 40`);
});
