/*
 * The option of the documentation the container image brings (docs.js), served under /docs/:
 *
 *   "docs": { "serve": "auto" }
 *
 * - `docs.serve`: `auto` (default) serves the pages while `branding.name` is pivotkit's, since the
 *   pages name pivotkit throughout; `on` serves them under any name; `off` never. An installation
 *   from npm has no pages, so it serves none whatever this says.
 *
 * The documentation links the server hands out keep following `branding.docsUrl`; pointing it at
 * `<http.publicUrl>/docs/` makes them use the copy in the image.
 *
 * A key is declared here once, never also in config.js or another fragment (options/index.js refuses a
 * second declaration).
 */

export const NAME = "docs";

/** The values of docs.serve. */
export const DOCS_SERVE = Object.freeze(["auto", "on", "off"]);

/** @type {Readonly<Partial<Record<import("./shared.js").Slot, Record<string, any>>>>} */
export const KEYS = Object.freeze({ top: { docs: { object: { serve: { enum: DOCS_SERVE } } } } });

/** The schema says it all. */
export function validate() {}
