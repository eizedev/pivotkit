// The shared standard of looks that several products follow (docs/decisions/0033): shared-standard.css is
// a copy of its file. tests/shared-standard.test.js compares pivotkit's colours and sizes with the copy.
//
//   node scripts/shared-standard.js            exits 1 when the standard has changed since the copy
//                                              (.github/workflows/shared-standard.yml, weekly)
//   node scripts/shared-standard.js --update   takes the standard's file again
import { readFileSync, writeFileSync } from "node:fs";
import { isMain } from "./is-main.js";

const COPY = new URL("shared-standard.css", import.meta.url);
const SOURCE = "https://raw.githubusercontent.com/eizedev/powershell-universal-components/main/shared/css/base-values.css";

/** The first line of the copy. */
const HEADER = `/* A copy. Do not edit it: node scripts/shared-standard.js --update takes it from ${SOURCE} */\n`;

/**
 * The values of the standard, by their name without the prefix.
 * @param {string} [css]
 * @returns {{ light: Record<string, string>, dark: Record<string, string> }}  dark holds only what differs
 */
export function standardValues(css = readFileSync(COPY, "utf8")) {
    const [light, dark, ...more] = css.replace(/\/\*[^]*?\*\//g, "").split(':root[data-theme="dark"]');
    if (!dark || more.length) throw new Error("the standard needs exactly one dark block");
    const valuesOf = (/** @type {string} */ block) => Object.fromEntries([...block.matchAll(/--psu-default-([\w-]+): *([^;}]+)(?=[;}])/g)].map(([, name, value]) => [name, value.replace(/\s+/g, " ").trim()]));
    return { light: valuesOf(light), dark: valuesOf(dark) };
}

/**
 * The names whose value differs between two versions of the standard, with both values.
 * @param {ReturnType<typeof standardValues>} before
 * @param {ReturnType<typeof standardValues>} after
 */
export function changedValues(before, after) {
    return /** @type {const} */ (["light", "dark"]).flatMap((theme) =>
        [...new Set([...Object.keys(before[theme]), ...Object.keys(after[theme])])]
            .filter((name) => before[theme][name] !== after[theme][name])
            .map((name) => `${theme} ${name}: ${before[theme][name] ?? "none"} -> ${after[theme][name] ?? "none"}`)
    );
}

if (isMain(import.meta.url)) {
    const response = await fetch(SOURCE, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok) throw new Error(`${SOURCE}: HTTP ${response.status}`);
    const css = await response.text();
    const changed = changedValues(standardValues(), standardValues(css));
    console.log(changed.length ? changed.join("\n") : "the copy has the standard's values");
    if (process.argv.includes("--update")) writeFileSync(COPY, `${HEADER}${css}`);
    else if (changed.length) process.exitCode = 1;
}
