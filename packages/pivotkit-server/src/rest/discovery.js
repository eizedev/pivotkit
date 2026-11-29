/*
 * What the REST service says about itself: the OpenAPI document (/openapi.json) and, with OAuth, the
 * Protected Resource Metadata of /api/v1 (RFC 9728), which names the authorization server, the
 * scopes on offer and the CLI's public client.
 */

import { REST_BASE, SIGN_IN_CLIENT_FIELD } from "pivotkit-node/rest";
import { publicOriginOf } from "../config.js";
import { docsLink } from "../branding.js";
import { offeredScopes } from "../scopes.js";
import { openApiDocument } from "./openapi.js";
import { json } from "./problem.js";

/** The PRM path of the REST resource. */
export const PRM_PATH = `/.well-known/oauth-protected-resource${REST_BASE}`;

/**
 * The service's documents.
 * @param {any} context  createContext's
 * @param {{ core: any, mode: "none" | "token" | "oauth", resource: URL, requiredScopes: string[], branding: ReturnType<typeof import("../branding.js").brandingOfContext>, problem: import("./problem.js").Problem }} how  core: context.auth's; mode: auth.mode
 */
export function createDiscovery(context, { core, mode, resource, requiredScopes, branding, problem }) {
    const options = context.options;
    const authOptions = options.auth ?? {};
    let document = null;

    /**
     * The OpenAPI document, made once; with OAuth, kept only once the first issuer's metadata is
     * loaded, so a document asked for earlier does not keep the scheme without its endpoints.
     */
    function openapi() {
        if (document) {
            return document;
        }
        const issuer = core.metadata?.() ?? null;
        const made = openApiDocument({ branding, auth: authOptions, publicUrl: publicOriginOf(options) ?? undefined, issuer, resource: resource.href, requiredScopes, offers: context.offers?.rest });
        if (mode !== "oauth" || issuer) {
            document = made;
        }
        return made;
    }

    /**
     * The Protected Resource Metadata: not found without OAuth for every method, read only (GET or HEAD,
     * RFC 9728), AUTH_NOT_READY until one issuer is loaded. It names the first issuer as configured, so
     * a client discovers the server while only that issuer is loading (issuer.js checks that its
     * metadata names the same issuer).
     * @param {string} method  the request's method
     */
    function resourceMetadata(method) {
        if (mode !== "oauth") {
            return problem("NOT_FOUND", "no such route");
        }
        if (method !== "GET" && method !== "HEAD") {
            return problem("METHOD_NOT_ALLOWED", "use GET or HEAD", { headers: { allow: "GET, HEAD" } });
        }
        if (!core.ready()) {
            return problem("AUTH_NOT_READY", "", { headers: { "retry-after": "10" } });
        }
        const offered = offeredScopes(options, "rest");
        const signInClient = options.rest?.signIn?.clientId;
        return json({ resource: resource.href, authorization_servers: [core.issuer], ...(offered ? { scopes_supported: offered } : {}), resource_name: `${branding.name} REST`, ...(branding.docs !== null ? { resource_documentation: docsLink(branding.docs, "reference/rest/") } : {}), ...(signInClient ? { [SIGN_IN_CLIENT_FIELD]: signInClient } : {}) }, 200, { "cache-control": "max-age=300" });
    }

    return { openapi, resourceMetadata };
}
