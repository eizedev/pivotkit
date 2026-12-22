/*
 * check-config's section for the branding (branding.js): the name, the documentation links, the
 * schema's address, the icon and where / goes. Left out when the operator set none of them, so a
 * configuration without them reads as before.
 *
 *   Branding:
 *     name: Team reports
 *     documentation links: none (branding.docsUrl null)
 *     schema of view files: https://reports.intranet.example/docs/schema/view-file-2.json
 *     icon: /srv/pivotkit/team-icon.png, 64x64 PNG
 *     page: / goes to https://intranet.example/reports
 *     colors: light accent #0b6e4f, text #ffffff; dark accent #5fd6ac, text #0d1117
 *     support: IT Service Desk, https://intranet.example/help (on the viewer page)
 *
 * The support shows only on the viewer page: with the page off, its line says it shows nowhere.
 * A schema's address under this server's own /docs/ (http.publicUrl) is a WARNING where the server
 * has no such file: its pages are off, or the folder is not /docs/schema/.
 * An icon that cannot be used is a PROBLEM that stops the start, as createContext refuses it. Colours
 * below 4.5:1 are a WARNING (colorWarnings): the server starts with them, and its log says the same.
 * check/index.js says what a section returns.
 */

import { DEFAULT_NAME, docsLink, docsOf, iconOf, schemaOf } from "../branding.js";
import { SCHEMES, colorWarnings, colorsOf } from "../brand-colors.js";
import { publicOriginOf } from "../config.js";
import { docsState, readDocsSite } from "../docs.js";
import { browserSettingsOf } from "../options/browser.js";
import { heading, plain, problem, warning } from "./format.js";

/** @type {import("./index.js").Section} */
export async function section(options, _registry, runtime) {
    const branding = options.branding ?? {};
    const page = options.http?.page;
    const pageUrl = typeof page === "object" && page?.url ? page.url : null;
    if (!Object.keys(branding).length && !pageUrl) {
        return { items: [], upgrade: [] };
    }
    const items = [heading("Branding:")];
    items.push(plain(`name: ${branding.name ?? `${DEFAULT_NAME} (the default)`}`));
    const docs = docsOf(options);
    items.push(plain(docs === null ? "documentation links: none (branding.docsUrl null)" : `documentation links: ${docsLink(docs, "")}...`));
    const schema = schemaOf(options);
    if (schema) {
        items.push(plain(`schema of view files: ${schema}`));
        const own = `${publicOriginOf(options)}/docs/`;
        if (schema.startsWith(own) && !/^schema\/[^/]+$/.test(schema.slice(own.length))) {
            items.push(warning(`branding.schemaUrl lies under this server's /docs/, which has the schema files in ${own}schema/ only`));
        } else if (schema.startsWith(own) && docsState(options, await readDocsSite(runtime.docsDir)) !== "served") {
            items.push(warning('branding.schemaUrl lies under this server\'s /docs/, which it does not serve: set docs.serve "on" in the container image, or serve the schema files elsewhere'));
        }
    }
    if (branding.icon !== undefined) {
        try {
            const icon = /** @type {NonNullable<Awaited<ReturnType<typeof iconOf>>>} */ (await iconOf(options));
            items.push(plain(`icon: ${icon.path}, ${icon.width}x${icon.height} PNG`));
        } catch (e) {
            items.push(problem(/** @type {Error} */ (e).message, { stops: true }));
        }
    }
    if (pageUrl) {
        items.push(plain(`page: / goes to ${pageUrl}${runtime.mcp !== false ? ", and a browser that opens /mcp too" : ""}`));
    }
    const colors = colorsOf(options);
    if (colors) {
        items.push(plain(`colors: ${SCHEMES.map((s) => (colors[s] ? `${s} accent ${colors[s].accent}, text ${colors[s].accentText}` : `${s} the default`)).join("; ")}`));
        items.push(...colorWarnings(colors).map(warning));
    }
    if (branding.support) {
        const where = browserSettingsOf(options).viewer ? "on the viewer page" : "shown nowhere: rest.browser.viewer is off";
        items.push(plain(`support: ${branding.support.name}, ${branding.support.url} (${where})`));
    }
    return { items, upgrade: [] };
}
