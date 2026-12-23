// The bare imports of dist/, as a page without a bundler maps them in its import map: a name that is
// missing there leaves the page empty. docs/getting-started/react.md lists them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { options } from "../build.js";

/** The names in code font between the heading "Bundlers and import maps" and the next one, without files and prose. */
function documentedImports() {
    const page = readFileSync(new URL("../../../docs/getting-started/react.md", import.meta.url), "utf8");
    const section = page.split("## Bundlers and import maps\n")[1].split("\nAny bundler")[0];
    const names = [...section.matchAll(/`([^`\s]+)`/g)].map((m) => m[1]);
    return new Set(names.filter((name) => /^(@[a-z-]+\/)?[a-z][a-z-]*(\/[a-z-]+)?$/.test(name) && !/^dist\//.test(name)));
}

test("every bare import of a file in dist/ is in the documented list, and the list names no other", async () => {
    // from a build of its own: dist/ may still hold chunks of an earlier one
    const { metafile } = await build({ ...options, write: false, metafile: true, logLevel: "silent" });
    const files = Object.entries(metafile.outputs).filter(([file]) => file.endsWith(".js"));
    assert.ok(files.length > 10, "the build writes its files");
    const names = files.flatMap(([, { imports }]) => imports.filter((i) => i.external && !i.path.startsWith(".")).map((i) => i.path));
    assert.deepEqual([...new Set(names)].sort(), [...documentedImports()].sort());
});
