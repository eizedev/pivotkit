// Builds the package into dist/: ES modules that hold everything the element needs, React 18.3.1 and
// ReactDOM, pivotkit-react, pivotkit-core and @dnd-kit, so a page needs no bundler, no import map and
// no React of its own.
//
// - dist/index.js defines <pivot-report>; dist/element.js has the same exports and defines nothing.
// - ECharts and the XLSX/CSV export (pivotkit-core/export with fflate) are loaded on first use, from
//   chunks next to the entry (dist/chunks/), as pivotkit-react's dynamic imports ask for them. The
//   chart chunks hold only the parts of ECharts pivotkit-react's dist/echarts.js imports by name.
// - pivotkit-react's styles.css becomes a string with its tokens moved to :host (src/host-css.js).
// - dist/THIRD_PARTY_LICENSES.txt holds the license texts of every bundled package.
//
// pivotkit-react's dist/ is built first, from its own build options: the element bundles the package
// as it ships.
//
//   node build.js          build
//   node build.js --size   build, print the gzip size of what a page loads, fail above SIZE_BUDGET_KIB
import * as esbuild from "esbuild";
import { readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { gzipSync } from "node:zlib";
import { options as reactOptions } from "../pivotkit-react/build.js";
import { thirdPartyLicenses } from "../../scripts/third-party-licenses.js";
export { bundledPackages } from "../../scripts/third-party-licenses.js";
import { hostStyles } from "./src/host-css.js";
import { splitStyles } from "./src/css-split.js";
import { isMain } from "../../scripts/is-main.js";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const pkg = JSON.parse(await readFile(join(here, "package.json"), "utf8"));

/**
 * The groups loaded later whose style rules load with them (src/css-split.js), each with the file of
 * pivotkit-react's dist/ that starts it: the menus' panels, a live report's states (server-url) and
 * the help ("How do I…?"). The rules only that file and what it alone imports write load with it.
 * `after`: a group that loads only once another one is there (the help shows the menus' texts): what
 * that one loads counts as its, not as this group's.
 * @type {Readonly<Record<string, { file: RegExp, after?: string }>>}
 */
const STYLE_GROUPS = Object.freeze({
    menus: { file: /(?:^|[\\/])menus\.js$/ },
    server: { file: /chunks[\\/]server-module-[^\\/]+\.js$/ },
    help: { file: /chunks[\\/]help-module-[^\\/]+\.js$/, after: "menus" }
});

/**
 * pivotkit-react's code as texts: the code each group of STYLE_GROUPS loads and nothing before it
 * does, and the rest. The classes each writes decide which rules load with which group
 * (src/css-split.js). From pivotkit-react's own build, the dist/ the element bundles; the rest
 * includes every other part loaded on demand, so a rule that the import UI or the HTML report shares
 * with a group stays first. `firstFiles`: the files of pivotkit-react's dist/ the first load holds
 * ("dist/index.js", "dist/chunks/…"), for barrelOff. Built once per process.
 * @returns {Promise<{ first: string, groups: Record<string, { code: string, after?: string }>, firstFiles: Set<string> }>}
 */
function reactCode() {
    return (reactParts ??= reactBuild());
}

/** @type {ReturnType<typeof reactCode> | undefined} */
let reactParts;

/** esbuild uses slashes in the metafile and native paths in outputFiles. */
export function outputText(files, name) {
    const file = files.find((f) => f.path.replaceAll("\\", "/").endsWith(`/${name}`));
    if (!file) {
        throw new Error(`pivotkit-element build: no output for ${name}`);
    }
    return file.text;
}

/** reactCode's build, once per process. */
async function reactBuild() {
    const react = await esbuild.build({ ...reactOptions, write: false, metafile: true, logLevel: "silent" });
    const out = react.metafile.outputs;
    const key = (/** @type {RegExp} */ file) => {
        const found = Object.keys(out).find((k) => file.test(k));
        if (!found) {
            throw new Error(`pivotkit-element build: pivotkit-react's dist/ has no file ${file}`);
        }
        return found;
    };
    const closure = (start) => {
        const seen = new Set();
        const walk = (f) => {
            if (f && !seen.has(f)) {
                seen.add(f);
                out[f].imports.filter((i) => i.kind === "import-statement" && out[i.path]).forEach((i) => walk(i.path));
            }
        };
        start.forEach((file) => walk(key(file)));
        return seen;
    };
    const before = closure([/dist[\\/]index\.js$/, /dist[\\/]deferred-late\.js$/]);
    const text = (f) => outputText(react.outputFiles, f);
    /** @type {Record<string, { code: string, after?: string }>} */
    const groups = {};
    const inGroups = new Set();
    for (const [name, { file, after }] of Object.entries(STYLE_GROUPS)) {
        const earlier = after ? closure([STYLE_GROUPS[after].file]) : new Set();
        const own = [...closure([file])].filter((f) => !before.has(f) && !earlier.has(f));
        own.forEach((f) => inGroups.add(f));
        groups[name] = { code: own.map(text).join("\n"), after };
    }
    const js = Object.keys(out).filter((f) => f.endsWith(".js"));
    return { first: js.filter((f) => !inGroups.has(f)).map(text).join("\n"), groups, firstFiles: new Set([...before].map((f) => f.replace(/^.*?(dist\/)/, "$1"))) };
}

/** The virtual modules of each group's rules (shadowStyles). */
const GROUP_STYLES = "pivotkit-element:styles/";

/** @type {Promise<{ first: string[], slots: string[], groups: Record<string, string[]> }> | undefined} */
let styleRuns;

/**
 * pivotkit-react/styles.css for the shadow root: its tokens moved to :host (src/host-css.js), minified,
 * in the runs of the first load and of each group of STYLE_GROUPS (src/css-split.js). Read from
 * pivotkit-react's dist/, once per process.
 */
export function shadowStyleRuns() {
    return (styleRuns ??= (async () => {
        const css = hostStyles(await readFile(join(here, "..", "pivotkit-react", "dist", "styles.css"), "utf8"));
        const { code } = await esbuild.transform(css, { loader: "css", minify: true });
        const { first, groups } = await reactCode();
        return splitStyles(code, first, groups);
    })());
}

/**
 * The stylesheet's modules: the first load's runs (and where each group's go) are
 * pivotkit-react/styles.css; each group's runs are a module that the group's file in pivotkit-react's
 * dist/ imports, so they arrive with it and never after it (src/styles.js puts them in their place).
 */
const shadowStyles = {
    name: "shadow-styles",
    setup(build) {
        build.onLoad({ filter: /pivotkit-react[\\/]dist[\\/]styles\.css$/ }, async () => {
            const { first, slots } = await shadowStyleRuns();
            return { contents: `export const first = ${JSON.stringify(first)};\nexport const slots = ${JSON.stringify(slots)};`, loader: "js" };
        });
        build.onResolve({ filter: new RegExp(`^${GROUP_STYLES}`) }, (args) => ({ path: args.path, namespace: "group-styles" }));
        build.onLoad({ filter: /.*/, namespace: "group-styles" }, async (args) => ({ contents: `export const runs = ${JSON.stringify((await shadowStyleRuns()).groups[args.path.slice(GROUP_STYLES.length)])};`, loader: "js" }));
        build.onLoad({ filter: /pivotkit-react[\\/]dist[\\/].*\.js$/ }, async (args) => {
            const group = Object.keys(STYLE_GROUPS).find((name) => STYLE_GROUPS[name].file.test(args.path));
            if (!group) {
                return undefined;
            }
            const add = `import { addStyles } from ${JSON.stringify(join(here, "src", "styles.js"))};\nimport { runs } from "${GROUP_STYLES}${group}";\naddStyles(${JSON.stringify(group)}, runs);\n`;
            return { contents: `${await readFile(args.path, "utf8")}\n${add}`, loader: "js", resolveDir: dirname(args.path) };
        });
    }
};

/**
 * pivotkit-core's index.js without the re-exports that only chunks loaded on demand use. esbuild's
 * code splitting puts a file into the chunks of every entry whose static import records reach it. A
 * re-export (`export { x } from "./x.js"`) is such a record, whatever names the importer uses, and
 * "sideEffects": false does not change it. Tree shaking only drops a file nothing uses at all. So a
 * file only the chart or the HTML report uses would land in the first load: the first load imports
 * index.js, and index.js re-exports it. Nothing else holds these files there: no namespace import, no
 * `export *` outside PART_CORE.
 * - chart.js (toEChartsOption): the chart loads the option from pivotkit-core/chart instead
 *   (pivotkit-react's echarts.js, pivotkit-report's svg.js), so the option's code goes to the chart group.
 * - link-fragment-write.js (withLinkFragment): Copy link takes it from pivotkit-core/link with the
 *   encoder. Only reading a fragment (link-fragment.js) belongs in the first load.
 * - file-name.js (withoutOwnExtension): the menus and the HTML report name files for export.
 * - describe.js (describeView and the rest) and describe-labels.js (its English and German words):
 *   only pivotkit-report uses them.
 * - report-labels.js (REPORT_LABELS, reportLabels): the German texts, which only a German report and the
 *   HTML report need; the first load has the English ones (labels.js).
 * - suggest.js (viewFromLayout and the rest): the page does not use it, and it reads the German texts.
 * - chart-theme.js (chartThemeFrom), chart-line-rules.js (referenceLineRules), defaults.js (COLOR_SCALES,
 *   DEFAULT_THEME) and view-file-write.js (toViewFile and the rest): only a drawn chart, the menus, an
 *   export and the HTML report read them.
 * The imports of "pivotkit-core" in pivotkit-report's files, and in pivotkit-react's that the first load
 * does not hold, get the barrel with the lines whose names the file reads (PART_CORE, #928). Only
 * those: with every line, a chart would load the menus' code for view files.
 * A bundled named or namespace import of these names from "pivotkit-core" anywhere else fails the
 * build (logOverride below); so does a change of the lines below. A dynamic import("pivotkit-core")
 * would not: none exists, keep it so.
 */
const BARREL_OFF = Object.freeze({
    names: 'export { withoutOwnExtension } from "./file-name.js";\n',
    chart: 'export { toEChartsOption } from "./chart.js";\n',
    link: 'export { withLinkFragment } from "./link-fragment-write.js";\n',
    report: 'export { describeSource, describeView, DESCRIBE_LIMITS } from "./describe.js";\nexport { DESCRIBE_LABELS, describeLabels } from "./describe-labels.js";\n',
    texts: 'export { REPORT_LABELS, reportLabels } from "./report-labels.js";\n',
    suggest: 'export { suggestLayout, viewFromLayout, SUGGEST_LIMITS, LAYOUT_LIMITS } from "./suggest.js";\n',
    late: 'export { chartThemeFrom } from "./chart-theme.js";\n',
    lines: 'export { referenceLineRules } from "./chart-line-rules.js";\n',
    defaults: 'export { COLOR_SCALES, DEFAULT_THEME } from "./defaults.js";\n',
    write: 'export { sluggable, toViewFile, viewFileText, viewFileName, withoutExtension } from "./view-file-write.js";\n'
});
const CORE_SRC = join(here, "..", "pivotkit-core", "src");
/** The virtual modules PART_CORE + keys of BARREL_OFF ("late+defaults"): the barrel with those lines. */
const PART_CORE = "pivotkit-element:part-core/";
/** The lines of BARREL_OFF a part loaded on demand can get back, by key, each with its names to find in a file's code. */
const PART_LINES = Object.entries(BARREL_OFF)
    .filter(([key]) => key !== "chart" && key !== "link")
    .map(([key, lines]) => ({ key, names: new RegExp(`\\b(?:${[...lines.matchAll(/\{([^}]*)\}/g)].flatMap((m) => m[1].split(",").map((n) => n.trim())).join("|")})\\b`) }));
const barrelOff = {
    name: "barrel-off",
    setup(build) {
        build.onLoad({ filter: /pivotkit-core[\\/]src[\\/]index\.js$/ }, async (args) => {
            let code = await readFile(args.path, "utf8");
            for (const line of Object.values(BARREL_OFF)) {
                if (!code.includes(line)) {
                    throw new Error(`pivotkit-element build: pivotkit-core's index.js has no line ${JSON.stringify(line.trim())}`);
                }
                code = code.replace(line, "");
            }
            return { contents: code, loader: "js" };
        });
        build.onResolve({ filter: /^pivotkit-core$/ }, async (args) => {
            // a file of pivotkit-report, or one of pivotkit-react loaded on demand
            const report = /pivotkit-report[\\/]src[\\/]/.test(args.importer);
            const react = args.importer.match(/pivotkit-react[\\/](dist[\\/].*)$/);
            if (!report && (!react || (await reactCode()).firstFiles.has(react[1].replaceAll("\\", "/")))) {
                return undefined;
            }
            const code = await readFile(args.importer, "utf8");
            const keys = PART_LINES.filter(({ key, names }) => (report || key !== "report") && names.test(code)).map(({ key }) => key);
            return keys.length ? { path: `${PART_CORE}${keys.join("+")}`, namespace: "part-core" } : undefined;
        });
        // resolved from pivotkit-core's src/, as index.js resolves its own lines
        build.onLoad({ filter: /.*/, namespace: "part-core" }, (args) => {
            const lines = args.path.slice(PART_CORE.length).split("+").map((key) => /** @type {Record<string, string>} */ (BARREL_OFF)[key]);
            return { contents: `export * from "pivotkit-core";\n${lines.join("")}`, loader: "js", resolveDir: CORE_SRC };
        });
    }
};

/**
 * pivotkit-react's dist/deferred-late.js in place of its dist/deferred.js (pivotkit-react's build.js
 * keeps that one a file of its own for this): the German first-load texts load before the first render
 * of a German report only, the tips' table after the first render. Both stay out of the first load.
 */
const DEFERRED_FILE = /pivotkit-react[\\/]dist[\\/]index\.js$/;
const deferredLate = {
    name: "deferred-late",
    setup(build) {
        build.onResolve({ filter: /^\.\/deferred\.js$/ }, (args) => (DEFERRED_FILE.test(args.importer) ? { path: join(dirname(args.importer), "deferred-late.js") } : undefined));
    }
};

/**
 * @dnd-kit/dom's getWindow(node) takes any node with a `defaultView` for a document and returns that
 * value as its window. A pointer event that reaches the document is retargeted to <pivot-report>,
 * whose `defaultView` is the start view, so a drag throws once the page sets one. Bundled, a
 * document is known by its nodeType instead. A workaround until @dnd-kit/dom fixes it; the build
 * fails when the line is gone, so a new version is checked again.
 */
const DND_GET_WINDOW = Object.freeze({ file: /@dnd-kit[\\/]dom[\\/]utilities\.js$/, line: '  if ("defaultView" in target) {', fixed: "  if (target.nodeType === 9) {" });
const dndHost = {
    name: "dnd-host",
    setup(build) {
        build.onLoad({ filter: DND_GET_WINDOW.file }, async (args) => {
            const code = await readFile(args.path, "utf8");
            if (!code.includes(DND_GET_WINDOW.line)) {
                throw new Error(`pivotkit-element build: @dnd-kit/dom's utilities.js has no line ${JSON.stringify(DND_GET_WINDOW.line.trim())}`);
            }
            return { contents: code.replace(DND_GET_WINDOW.line, DND_GET_WINDOW.fixed), loader: "js" };
        });
    }
};

/** @type {import("esbuild").BuildOptions} */
export const options = {
    absWorkingDir: here,
    entryPoints: { index: "src/index.js", element: "src/element.js" },
    outdir: "dist",
    bundle: true,
    splitting: true,
    chunkNames: "chunks/[name]-[hash]",
    format: "esm",
    platform: "browser",
    target: reactOptions.target,
    minify: true,
    define: { "process.env.NODE_ENV": '"production"', __PIVOTKIT_ELEMENT_VERSION__: JSON.stringify(pkg.version), __PIVOTKIT_IMPORT_WORKER__: JSON.stringify("../import-worker.js") },
    // the license texts go into one file (licenses() below), not into comments of the bundle
    legalComments: "none",
    metafile: true,
    plugins: [shadowStyles, barrelOff, deferredLate, dndHost],
    // a namespace import of a name barrelOff removes would be undefined at run time: fail the build
    logOverride: { "import-is-undefined": "error" },
    logLevel: "warning"
};

/**
 * dist/import-worker.js: pivotkit-react's import worker with pivotkit-core's CSV and JSON readers in
 * one file, started by the element to read a file off the page (allow-import). A build of its own, so
 * the modules it shares with the report do not split the report's first load into more files; the
 * element's code, in dist/chunks/, finds it at ../import-worker.js (__PIVOTKIT_IMPORT_WORKER__).
 * @type {import("esbuild").BuildOptions}
 */
export const workerOptions = {
    ...options,
    entryPoints: { "import-worker": "../pivotkit-react/dist/import-worker.js" },
    splitting: false,
    plugins: [],
    metafile: false
};

/** The license and notice files of the bundled packages, as one text. */
async function licenses(metafile) {
    return thirdPartyLicenses(metafile, here,
        "pivotkit-element bundles the following packages. Their license texts follow; pivotkit-core,\n" +
        "pivotkit-react and pivotkit-report are part of pivotkit (MIT, see LICENSE).");
}

/**
 * The most a page may load per group, gzip, in KiB, as CI's official Node build measures it.
 * - The first load ("initial") is a hard line. A feature that needs room there makes it by moving
 *   something out of the first load. Only the maintainer raises it.
 * - The groups loaded later keep about 0.5 KiB above what CI measures. A change may raise one of them
 *   by up to 0.2 KiB itself (AGENTS.md, growth tolerance); a larger raise is the maintainer's.
 * - A change that takes a group over its budget raises it on purpose, with the measure and the reason
 *   in the commit. The commits that raised each budget: `git log -p -- build.js`.
 * - Before moving code out of the first load, measure a probe build with `--size`: more chunk files
 *   can make the first load larger.
 * `--size` fails above it.
 */
export const SIZE_BUDGET_KIB = { initial: 174.6, chart: 265.4, export: 15.3, link: 7.5, menus: 68.6, texts: 10.2, unused: 6.5, import: 27.3, report: 33.7, template: 3.2, lang: 7.2, tips: 1.8, server: 8.5, help: 21.1, drag: 33.3 };

/**
 * The load group of each chunk a page loads on demand, by its file name (esbuild's `[name]-[hash]`),
 * in the order of `SIZE_BUDGET_KIB`. `loadGroups` fails on a chunk that matches none.
 * @type {ReadonlyArray<[string, RegExp]>}
 */
export const CHUNK_GROUPS = Object.freeze([
    ["chart", /^echarts-/],
    ["export", /^export-/],
    ["link", /^link-/],
    ["menus", /^menus-/],
    ["texts", /^menu-texts-/],
    ["unused", /^unused-texts-/],
    ["import", /^import-(?:ui|csv|json)-/],
    ["report", /^report-run-/],
    ["template", /^template-style-/],
    ["lang", /^labels-[a-z]+-/],
    ["tips", /^tips-/],
    ["server", /^server-module-/],
    ["help", /^help-module-/],
    ["drag", /^dnd-run-/]
]);

/**
 * What a page loads, from the build's metafile: the entry with its static imports ("initial"), and
 * each group of dynamic imports with what they add ("chart": ECharts, "export": XLSX and CSV, "link":
 * a view in a link, pivotkit-core/link with fflate's deflate and inflate, "menus": the menus' panels,
 * "texts": the menus' texts of a language besides English, "unused": the plain words of a view's
 * unused parts, English and every other language, "import": loading data with allow-import, the import
 * UI with its texts and pivotkit-core/import with its CSV and JSON readers, "report": the HTML report,
 * the chart as SVG and printing, pivotkit-report with ECharts' SVG renderer, beyond the chart group;
 * "template": pivotkit-report's reading of a print template's own CSS, which the element never loads;
 * "lang": the first load's texts of a language besides English, before a report in it renders;
 * "tips": the tips' table, right after the first render; "server": a report's rows from pivotkit-server
 * (server-url), the network code with its states' texts and parts; "help": the help's list, topics and
 * Show me, on its first use, beyond the menus; "drag": drag and drop's library, @dnd-kit, on the
 * first sign of a drag).
 * @param {import("esbuild").Metafile} metafile
 * @returns {{ group: string, files: string[] }[]}
 */
export function loadGroups(metafile) {
    const closure = (start, seen = new Set()) => {
        const walk = (file) => {
            if (seen.has(file)) {
                return;
            }
            seen.add(file);
            for (const imp of metafile.outputs[file]?.imports ?? []) {
                if (imp.kind === "import-statement") {
                    walk(imp.path);
                }
            }
        };
        start.forEach(walk);
        return seen;
    };
    const initial = closure(["dist/index.js"]);
    // dynamic imports of the first load and of the chunks they load (the menus load the export)
    const dynamic = [];
    const scan = (files) => {
        for (const f of files) {
            for (const i of metafile.outputs[f]?.imports ?? []) {
                if (i.kind === "dynamic-import" && !dynamic.includes(i.path)) {
                    dynamic.push(i.path);
                    scan(closure([i.path]));
                }
            }
        }
    };
    scan(initial);
    // a chunk loaded on demand that no pattern names fails the build: its bytes would count nowhere
    const groupOf = (file) => {
        const name = file.split(/[\\/]/).pop() ?? file;
        const found = CHUNK_GROUPS.find(([, pattern]) => pattern.test(name));
        if (!found) {
            throw new Error(`build.js: ${file} loads on demand but belongs to no load group; add it to CHUNK_GROUPS`);
        }
        return found[0];
    };
    const groups = [{ group: "initial", files: [...initial] }];
    for (const [name] of CHUNK_GROUPS) {
        const files = [...closure(dynamic.filter((f) => groupOf(f) === name))].filter((f) => !initial.has(f));
        groups.push({ group: name, files });
    }
    // the report always loads the chart first (ECharts draws its SVG): it counts what it adds to it
    const chart = new Set(groups.find((g) => g.group === "chart")?.files);
    const report = groups.find((g) => g.group === "report");
    if (report) {
        report.files = report.files.filter((f) => !chart.has(f));
    }
    // the help loads after the menus (it shows their texts): it counts what it adds to them
    const menus = new Set(groups.find((g) => g.group === "menus")?.files);
    const help = groups.find((g) => g.group === "help");
    if (help) {
        help.files = help.files.filter((f) => !menus.has(f));
    }
    // a print template's CSS is read after the report has loaded: it counts what it adds to both
    const template = groups.find((g) => g.group === "template");
    if (template && report) {
        const loaded = new Set([...chart, ...report.files]);
        template.files = template.files.filter((f) => !loaded.has(f));
    }
    return groups;
}

/**
 * The size of each load group, raw and gzip (level 9), in bytes.
 * @param {import("esbuild").Metafile} metafile
 */
async function sizes(metafile) {
    const out = [];
    for (const { group, files } of loadGroups(metafile)) {
        let raw = 0;
        let gzip = 0;
        for (const file of files) {
            const bytes = await readFile(join(here, file));
            raw += bytes.length;
            gzip += gzipSync(bytes, { level: 9 }).length;
        }
        out.push({ group, files: files.length, raw, gzip });
    }
    return out;
}

/**
 * The Node release of CI's size steps (.github/workflows/ci.yml; tests/workflows.test.js checks it).
 * One release, not the newest of its line: a Node release can bundle another zlib, which can move
 * the gzip sizes by more than some load groups have room for (#1010). Raise it on purpose, and
 * measure the budgets again.
 */
export const SIZE_NODE = "24.22.3";

/**
 * Which zlib measured the gzip sizes, and a warning when CI would measure other ones. CI runs the
 * size check on an official build of SIZE_NODE, which compresses with the zlib bundled in Node. A
 * Node built against the system's zlib (Homebrew's, for one) compresses the same bytes differently:
 * Homebrew's Node 26 on a Mac measured the first load 0.6 KiB smaller than CI. Another Node release
 * can bundle another zlib build. An official Node of SIZE_NODE gives CI's numbers.
 * @param {{ version: string, versions: { zlib?: string }, config: { variables: Record<string, unknown> } }} [node]  process, or a stand-in
 * @returns {string[]}
 */
export function zlibNote(node = process) {
    const line = `gzip level 9 with zlib ${node.versions.zlib}, Node ${node.version}`;
    const shared = Boolean(node.config.variables.node_shared_zlib);
    if (!shared && node.version === `v${SIZE_NODE}`) {
        return [line];
    }
    const why = shared ? "this Node uses the system's zlib" : `this is Node ${node.version}`;
    return [line, `CI measures with an official Node v${SIZE_NODE} build and its bundled zlib; ${why}, so the sizes can differ from CI's.`];
}

if (isMain(import.meta.url)) {
    await esbuild.build(reactOptions);
    await rm(join(here, "dist"), { recursive: true, force: true });
    const result = await esbuild.build(options);
    await esbuild.build(workerOptions);
    await writeFile(join(here, "dist", "THIRD_PARTY_LICENSES.txt"), await licenses(result.metafile));
    if (process.argv.includes("--size")) {
        const kb = (n) => `${(n / 1024).toFixed(1)} KiB`;
        zlibNote().forEach((line) => console.log(line));
        let over = false;
        for (const { group, files, raw, gzip } of await sizes(result.metafile)) {
            const budget = SIZE_BUDGET_KIB[group];
            const fits = gzip / 1024 <= budget;
            over ||= !fits;
            console.log(`${group.padEnd(8)} ${String(files).padStart(3)} files ${kb(raw).padStart(11)} ${kb(gzip).padStart(11)} gzip  (budget ${budget} KiB${fits ? "" : ", OVER"})`);
        }
        if (over) {
            console.error("pivotkit-element: a load group is over its size budget (SIZE_BUDGET_KIB in build.js)");
            process.exit(1);
        }
    }
}
