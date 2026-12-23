// The token endpoint of the local OpenID provider (local-issuer.js) for sign-ins in a browser: the code
// flow with PKCE, checked as a provider does. A test plays the provider's sign-in page: it puts a
// grant into the returned Map under a code and sends the browser back with that code.
import { createHash } from "node:crypto";
import { SignJWT } from "jose";

/**
 * Adds the token endpoint to a provider.
 * @param {Awaited<ReturnType<typeof import("./local-issuer.js").localIssuer>>} provider
 * @param {string} resource  the audience of the access tokens, unless a grant names another (aud)
 * @returns {Map<string, any>}  the grants by code: what the endpoint checks and what its answer holds
 */
export function codeGrants(provider, resource) {
    const codes = new Map();
    // the token endpoint: a code for an ID token and an access token for the REST service
    provider.routes["/token"] = (req, res) => {
        const chunks = [];
        req.on("data", (c) => chunks.push(c));
        req.on("end", async () => {
            const form = new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
            const grant = codes.get(form.get("code"));
            codes.delete(form.get("code"));
            const verifier = form.get("code_verifier") ?? "";
            const ok = grant && form.get("grant_type") === "authorization_code" && form.get("client_id") === grant.clientId && form.get("redirect_uri") === grant.redirectUri && createHash("sha256").update(verifier).digest("base64url") === grant.challenge;
            if (!ok) {
                res.writeHead(400, { "content-type": "application/json" });
                res.end(JSON.stringify({ error: "invalid_grant" }));
                return;
            }
            const idToken = await new SignJWT({ nonce: grant.nonce }).setProtectedHeader({ alg: "RS256", kid: "k1" }).setIssuer(provider.url).setAudience(grant.clientId).setSubject(grant.sub).setIssuedAt().setExpirationTime("5m").sign(provider.key.privateKey);
            const access = grant.access === null ? {} : { access_token: await provider.token({ claims: { client_id: grant.clientId, groups: grant.groups ?? [], ...(grant.scope ? { scope: grant.scope } : {}) }, aud: grant.aud ?? resource, sub: grant.accessSub ?? grant.sub }) };
            res.writeHead(200, { "content-type": "application/json" });
            res.end(JSON.stringify({ ...access, token_type: "Bearer", id_token: idToken }));
        });
    };
    return codes;
}
