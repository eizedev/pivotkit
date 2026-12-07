// Which docs screenshots (docs/assets/screenshots/) show another picture than before. Pictures are
// compared pixel by pixel with a tolerance, not byte by byte: two runs on one machine can differ in a
// few pixels of a hover shot such as chart-tooltip.
//
//   npm run docs:screenshots && node scripts/screenshot-changes.js
//       the pictures that run changed against the committed ones (RELEASING.md, "1. Walk through the docs")
//   node scripts/screenshot-changes.js <baseline directory> <release tag>
//       .github/workflows/screenshots.yml: the pictures of this checkout against those of the baseline
//       directory, both taken on the same runner, this checkout's at HEAD and the baseline's at the
//       release tag. A picture committed again since the tag counts as retaken. With GITHUB_OUTPUT set,
//       it writes `count` and the issue's `body` there.
//
// Pictures taken on another system differ in every line of text (the pages use the system's fonts):
// compare only pictures taken on the same machine.
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { isMain } from "./is-main.js";
import { differingPixels } from "./png.js";

const root = new URL("../", import.meta.url);
const DIR = "docs/assets/screenshots/";

// Measured on one Mac, chart-tooltip in six runs: two variants per theme, 28 to 34 pixels apart, none
// by more than 16 in a channel. A changed word or icon moves hundreds of pixels by far more; a new
// shade of a colour moves every pixel that has it, by little.
/** A pixel differs clearly when a channel moves by more than this (0-255). */
const CHANNEL_TOLERANCE = 16;
/** A picture changed when more pixels than this differ clearly... */
const PIXEL_TOLERANCE = 20;
/** ...or when more pixels than this differ at all. */
const SHADE_TOLERANCE = 200;

/**
 * The names whose pictures differ beyond the tolerance. A name that one side lacks is left out.
 * @param {string[]} names
 * @param {(name: string) => Uint8Array | undefined} before
 * @param {(name: string) => Uint8Array | undefined} after
 * @returns {string[]}
 */
export function changedPictures(names, before, after) {
    return names.filter((name) => {
        const [a, b] = [before(name), after(name)];
        return a && b && !Buffer.from(a).equals(b) && (differingPixels(a, b, CHANNEL_TOLERANCE) > PIXEL_TOLERANCE || differingPixels(a, b, 0) > SHADE_TOLERANCE);
    });
}

/**
 * The text of the issue that lists the pictures to take again.
 * @param {{ tag: string, changed: string[], run?: string }} found
 */
export function issueBody({ tag, changed, run }) {
    return [
        `These docs screenshots look different when taken at the current main than at the last release, \`${tag}\`, and nobody has taken them again since.`,
        "",
        "The next release takes them again (RELEASING.md, \"1. Walk through the docs\"). This issue closes itself then.",
        "",
        `${changed.length} ${changed.length === 1 ? "picture" : "pictures"} in \`${DIR}\`:`,
        "",
        ...changed.map((name) => `- \`${name}\``),
        ...(run ? ["", `Found by ${run}.`] : [])
    ].join("\n");
}

if (isMain(import.meta.url)) {
    const cwd = fileURLToPath(root);
    const git = (...args) => execFileSync("git", args, { cwd, encoding: "buffer", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 256 * 1024 * 1024 });
    const own = (name) => (existsSync(new URL(DIR + name, root)) ? readFileSync(new URL(DIR + name, root)) : undefined);
    const lines = (buffer) => buffer.toString("utf8").split("\n").filter(Boolean);
    const [baseline, tag] = process.argv.slice(2);
    if (!baseline) {
        // the pictures the last docs:screenshots changed, against HEAD's
        const names = lines(git("-c", "core.quotepath=off", "diff", "--name-only", "HEAD", "--", DIR)).filter((f) => f.endsWith(".png")).map((f) => f.slice(DIR.length));
        const changed = changedPictures(names, (name) => git("show", `HEAD:${DIR}${name}`), own);
        const total = readdirSync(new URL(DIR, root)).filter((f) => f.endsWith(".png")).length;
        console.log(`${changed.length} of ${total} pictures changed${changed.map((name) => `\n  ${name}`).join("")}`);
        const same = names.filter((name) => !changed.includes(name));
        if (same.length) console.log(`Within the tolerance, the same picture (git restore them): ${same.join(", ")}`);
    } else {
        if (!tag) {
            console.error("usage: node scripts/screenshot-changes.js [<baseline directory> <release tag>]");
            process.exit(2);
        }
        const retaken = new Set(lines(git("-c", "core.quotepath=off", "diff", "--name-only", tag, "HEAD", "--", DIR)).map((f) => f.slice(DIR.length)));
        const names = readdirSync(baseline).filter((f) => f.endsWith(".png") && !retaken.has(f)).sort();
        const read = (name) => (existsSync(`${baseline}/${name}`) ? readFileSync(`${baseline}/${name}`) : undefined);
        const changed = changedPictures(names, read, own);
        const { GITHUB_OUTPUT, GITHUB_SERVER_URL, GITHUB_REPOSITORY, GITHUB_RUN_ID } = process.env;
        const run = GITHUB_RUN_ID ? `${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}` : undefined;
        const body = issueBody({ tag, changed, run });
        console.log(changed.length ? body : `No picture differs from ${tag}, apart from those taken again since.`);
        if (GITHUB_OUTPUT) {
            const end = `EOF_${randomUUID()}`;
            appendFileSync(GITHUB_OUTPUT, `count=${changed.length}\nbody<<${end}\n${body}\n${end}\n`);
        }
    }
}
