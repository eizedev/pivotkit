/*
 * check-config's section for the documentation the container image brings (docs.js), served under
 * /docs/ over HTTP. Left out where the installation has no pages and the configuration sets no
 * docs.serve, so an installation from npm reads as before.
 *
 *   Documentation:
 *     served at /docs/, without sign-in
 *
 * It says why the pages are off (a name of the operator's, or docs.serve off), and that docs.serve
 * does nothing where the installation has no pages. check/index.js says what a section returns.
 */

import { docsState, readDocsSite } from "../docs.js";
import { heading, plain } from "./format.js";

/** @type {import("./index.js").Section} */
export async function section(options, _registry, runtime) {
    if (!runtime.http) {
        return { items: [], upgrade: [] };
    }
    const state = docsState(options, await readDocsSite(runtime.docsDir));
    if (state === "none" && options.docs?.serve === undefined) {
        return { items: [], upgrade: [] };
    }
    const serve = options.docs?.serve ?? "auto";
    const text = {
        served: "served at /docs/, without sign-in",
        off: serve === "off" ? "off (docs.serve off)" : 'off: branding.name is set and the pages name pivotkit; docs.serve "on" serves them anyway',
        none: "none: this installation has no documentation pages (the container image brings them), so docs.serve does nothing"
    }[state];
    return { items: [heading("Documentation:"), plain(text)], upgrade: [] };
}
