// Checks that every link and image of the documentation site in the READMEs (the root's and the
// packages') and the packages' CHANGELOGs points at a page and heading anchor, or a file, that exist
// in a built site. A link counts in Markdown, [text](url) and ![alt](url), and in HTML, href="url"
// and src="url", also in single quotes.
// - Published npm READMEs cannot be changed, so their paths and anchors are a contract: a page,
//   heading or image they name keeps its address.
// - A CHANGELOG entry outlives what it links: a release removes the upgrading page's older sections
//   (docs/decisions/0018). Its link then becomes one to the page as that release had it, at a fixed
//   commit on GitHub.
//
//   node scripts/check-readme-links.js site      # the directory `zensical build` wrote
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { isMain } from "./is-main.js";
import { siteUrl as readSiteUrl } from "./site-url.js";

/**
 * The links and images of `siteUrl` in a README's text, each once.
 * @param {string} text
 * @param {string} siteUrl  without a trailing slash
 * @returns {string[]}
 */
export function siteLinks(text, siteUrl) {
    const escaped = siteUrl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // the site's address, then a path or an anchor: never a longer host name that starts the same
    const pattern = new RegExp(`\\]\\((${escaped}(?:[/#][^)\\s]*)?)\\)|(?<![\\w-])(?:href|src)=(["'])(${escaped}(?:[/#][^"'\\s]*)?)\\2`, "g");
    return [...new Set([...text.matchAll(pattern)].map((m) => m[1] ?? m[3]))];
}

/**
 * The links to the site in a README's or CHANGELOG's text that the built site does not have.
 * @param {string} text
 * @param {string} siteUrl  without a trailing slash
 * @param {string} siteDir  the directory `zensical build` wrote
 * @returns {{ checked: number, problems: string[] }}  how many links there are, and what is wrong with which
 */
export function deadSiteLinks(text, siteUrl, siteDir) {
    const links = siteLinks(text, siteUrl);
    const problems = links.flatMap((url) => {
        const [path, anchor] = url.slice(siteUrl.length).split("#");
        const file = join(siteDir, path.endsWith("/") || path === "" ? join(path, "index.html") : path);
        if (!existsSync(file)) return [`no page or file for ${url}`];
        return anchor && !readFileSync(file, "utf8").includes(`id="${anchor}"`) ? [`no anchor for ${url}`] : [];
    });
    return { checked: links.length, problems };
}

if (isMain(import.meta.url)) {
    const siteDir = process.argv[2];
    if (!siteDir) {
        console.error("usage: node scripts/check-readme-links.js <built site directory>");
        process.exit(2);
    }
    const repo = new URL("..", import.meta.url);
    const siteUrl = readSiteUrl();
    const packages = readdirSync(new URL("packages/", repo)).sort();
    const files = ["README.md", ...["README.md", "CHANGELOG.md"].flatMap((file) => packages.map((name) => `packages/${name}/${file}`))];
    let checked = 0;
    const problems = [];
    for (const file of files) {
        const result = deadSiteLinks(readFileSync(new URL(file, repo), "utf8"), siteUrl, siteDir);
        checked += result.checked;
        const hint = file.endsWith("CHANGELOG.md") ? ": link the page's file on GitHub as that release had it, at a fixed commit and line (blob/<commit>/docs/<page>.md?plain=1#L<line>)" : "";
        problems.push(...result.problems.map((problem) => `${file}: ${problem}${hint}`));
    }
    console.log(`${checked} links to ${siteUrl} checked`);
    if (problems.length) {
        console.error(problems.join("\n"));
        process.exit(1);
    }
}
