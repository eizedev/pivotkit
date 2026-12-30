// The videos on the docs pages (docs/assets/clips/, recorded by scripts/docs-clips.js) follow one
// pattern, and their files exist. The strict build checks neither:
// - The build rewrites a <source src> as a link relative to the Markdown file, but leaves `poster` as it
//   is. The page is served one folder deeper (fields.md is use/fields/), so the poster takes one "../" more.
// - A clip plays only when asked: controls, no autoplay (WCAG 2.2.2), muted, nothing loaded before.
// - A caption names the clip, and the video names it as its description. The words for what the clip
//   shows (WCAG 1.2.1) are in the caption, or, where they would take several lines, in a closed
//   <details> right below it, which the video names with aria-details: a closed <details> keeps its
//   text out of aria-describedby (Chromium reads only its summary), while aria-details points a screen
//   reader to it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { runInNewContext } from "node:vm";
import sharp from "sharp";
import { filesUnder, root } from "./source-files.js";

const docs = join(root, "docs");

test("the start page's video poster keeps every pixel at fewer bytes (#1433)", async () => {
    const home = readFileSync(join(docs, "index.md"), "utf8");
    assert.match(home, /<video\b[^>]*\bposter="assets\/clips\/tour\.webp"/);
    const poster = (type) => readFileSync(join(docs, "assets", "clips", `tour.${type}`));
    const png = poster("png");
    const webp = poster("webp");
    assert.ok(webp.length < png.length);
    const pixels = (bytes) => sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual(await pixels(webp), await pixels(png));
});

const FIGURE = /<figure\b[^>]*>([\s\S]*?)<\/figure>/g;
const attr = (tag, name) => tag.match(new RegExp(`\\b${name}(?:="([^"]*)")?(?=[\\s>])`))?.[1] ?? (new RegExp(`\\b${name}(?=[\\s>=])`).test(tag) ? "" : undefined);

/** The folder a page is served from: use/fields.md is use/fields/, an index.md its own folder. */
const servedDir = (page) => (basename(page) === "index.md" ? dirname(page) : page.replace(/\.md$/, ""));

/** Every <figure> with a <video> in the docs, with its page. */
function clips() {
    return filesUnder(docs, (name) => name.endsWith(".md")).flatMap((page) =>
        [...readFileSync(page, "utf8").matchAll(FIGURE)].filter((m) => m[1].includes("<video")).map((m) => ({ page, figure: m[1], name: `${relative(root, page)}: ${m[1].match(/<source[^>]*src="([^"]*)"/)?.[1]}` }))
    );
}

test("the docs show at least one clip, so the checks below check something", () => {
    assert.ok(clips().length > 0);
});

test("the first press on play loads a clip anew, which an iPhone needs; a later one goes on where it was", () => {
    const script = "assets/play-clips.js";
    assert.match(readFileSync(join(root, "zensical.toml"), "utf8"), new RegExp(`^extra_javascript = .*"${script}"`, "m"), "every page loads the script");
    let onPlay;
    const addEventListener = (type, listener, capture) => {
        if (type === "play" && capture === true) onPlay = listener;
    };
    runInNewContext(readFileSync(join(docs, script), "utf8"), { document: { addEventListener } });
    const done = [];
    const clip = { preload: "none", load: () => done.push(`load ${clip.preload}`), play: () => (done.push("play"), Promise.reject(new Error("paused"))) };
    onPlay({ target: clip });
    onPlay({ target: clip });
    assert.deepEqual(done, ["load auto", "play"]);
});

for (const { page, figure, name } of clips()) {
    test(`a clip plays only when asked, with its caption: ${name}`, () => {
        const video = figure.match(/<video\b[^>]*>/)[0];
        for (const flag of ["controls", "muted", "playsinline"]) assert.equal(attr(video, flag), "", `<video> has ${flag}`);
        assert.equal(attr(video, "autoplay"), undefined, "no autoplay: the clip starts when the reader asks");
        assert.equal(attr(video, "preload"), "none", "nothing loads before the reader asks");
        assert.match(attr(video, "width") ?? "", /^\d+$/, "a width keeps the page from jumping");
        assert.match(attr(video, "height") ?? "", /^\d+$/, "a height keeps the page from jumping");
        const caption = figure.match(/<figcaption\b[^>]*\bid="([^"]+)"[^>]*>([^<]+)<\/figcaption>/);
        assert.ok(caption, "a <figcaption> with an id says what the clip shows");
        assert.equal(attr(video, "aria-describedby"), caption[1], "the video names its caption as its description");
        const details = attr(video, "aria-details");
        if (details !== undefined) {
            const block = readFileSync(page, "utf8").match(new RegExp(`<details\\b[^>]*\\bid="${details}"[^>]*>\\s*<summary>[^<]+</summary>\\s*\\S`));
            assert.ok(block, `aria-details="${details}" names a <details> on the page with a <summary> and the steps in it`);
        }
    });

    test(`a clip's files exist where the built page looks for them: ${name}`, () => {
        const video = figure.match(/<video\b[^>]*>/)[0];
        const sources = [...figure.matchAll(/<source\b[^>]*>/g)].map((m) => m[0]);
        assert.ok(sources.length > 0, "the video names its file in a <source>");
        for (const source of sources) {
            assert.equal(attr(source, "type"), "video/webm");
            assert.ok(existsSync(resolve(dirname(page), attr(source, "src"))), `${attr(source, "src")} exists, relative to the Markdown file`);
        }
        const poster = attr(video, "poster");
        assert.ok(poster, "a poster: the still a reader sees before playing and with reduced motion");
        assert.ok(existsSync(resolve(servedDir(page), poster)), `${poster} exists, relative to the page as served`);
    });
}

// The README shows the tour as a GIF (GitHub plays no video from the repository there): its file exists
// and it has alt text. The alt text names the demo link around it, so it stays one sentence
test("the README's GIF exists and has a short alt text", () => {
    const readme = readFileSync(join(root, "README.md"), "utf8");
    const gifs = [...readme.matchAll(/<img\b[^>]*\bsrc="(docs\/assets\/clips\/[^"]+\.gif)"[^>]*>/g)];
    assert.ok(gifs.length > 0, "the README shows a clip as a GIF");
    for (const [img, src] of gifs) {
        assert.ok(existsSync(join(root, src)), `${src} exists`);
        const alt = attr(img, "alt") ?? "";
        assert.ok(alt.length > 0, `${src} has alt text`);
        assert.ok(alt.split(/\s+/).length <= 40, `${src}: the alt text is the link's name, at most 40 words`);
    }
});
