// Generate a source's parameters, path and query from the operation's parameters.
import { DOCS_SITE } from "../options/branding.js";
import { SECRET_NAME } from "../options/headers.js";
import { PARAM_LIMITS, PARAM_NAME, PARAM_TYPES, declaredProblems } from "../sources/params.js";
import { compileTemplate } from "../sources/template.js";
import { OPENAPI_LIMITS, UNSAFE_NAMES, OpenApiError, cleanText, docsRef, own, plainName, shown } from "./common.js";
import { typeOf } from "./resolver.js";

/**
 * Whether a document's value looks like a credential, whatever the parameter's name: a known token
 * prefix followed by at least 16 token characters (OpenAI and Stripe sk-/sk_/pk-/rk-, GitHub ghp_ and
 * github_pat_, Hugging Face hf_, Slack xox?-, AWS AKIA and ASIA, Google AIza and ya29., GitLab glpat-, SendGrid SG.,
 * Shopify shpat_, DigitalOcean dop_v1_), a JWT, or a run of 32 or more token characters with both
 * letters and digits that is no UUID (a long kebab-case word is no key). Such an example or list of
 * values is not copied; dropping an example is harmless, copying a key is not.
 * @param {unknown} value
 */
export function looksSecret(value) {
    if (typeof value !== "string") {
        return false;
    }
    if (JWT.test(value) || SECRET_PREFIX.test(value)) {
        return true;
    }
    return LONG_TOKEN.test(value) && /\d/.test(value) && /[A-Za-z]/.test(value) && !UUID.test(value);
}
/** The same for a text as it would be copied (cleanText), read without the joiners and selectors cleaning leaves in it. */
const copyLooksSecret = (/** @type {unknown} */ value) => looksSecret(typeof value === "string" ? cleanText(value, PARAM_LIMITS.length).replace(/\p{Default_Ignorable_Code_Point}/gu, "") : value);
const SECRET_PREFIX = /^(?:(?:sk|pk|rk)[-_]|gh[pousr]_|github_pat_|xox[abposr]-|AKIA|ASIA|AIza|glpat-|hf_|ya29\.|SG\.|shpat_|dop_v1_)[A-Za-z0-9+/=_.-]{16,}$/;
const JWT = /^eyJ[\w-]+\.[\w-]+\./;
const LONG_TOKEN = /^[A-Za-z0-9+/=_.-]{32,}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A safe, unused parameter name for a document's name ("customer-id" → "customer_id").
 * @param {string} name
 * @param {Set<string>} used  lower case, as query names compare
 */
function paramNameFor(name, used) {
    let base = PARAM_NAME.test(name) && !UNSAFE_NAMES.has(name) ? name : name.replace(/[^A-Za-z0-9_]+/g, "_").replace(/^_+|_+$/g, "");
    if (!base || UNSAFE_NAMES.has(base)) {
        base = "param";
    }
    if (/^\d/.test(base)) {
        base = `p_${base}`;
    }
    base = base.slice(0, 60);
    let candidate = base;
    for (let n = 2; used.has(candidate.toLowerCase()); n++) {
        candidate = `${base}_${n}`;
    }
    used.add(candidate.toLowerCase());
    return candidate;
}

/**
 * A declaration the server accepts: declaredProblems of sources/params.js runs on it, and an
 * optional key it refuses (an example outside the safe charset, too long an enum) is dropped.
 * @param {string} name
 * @param {Record<string, any>} declaration
 * @returns {{ declaration: Record<string, any>, dropped: string[] }}
 */
function accepted(name, declaration) {
    const dropped = [];
    let current = declaration;
    for (const key of ["example", "enum", "minLength", "maxLength", "minimum", "maximum", "format", "description"]) {
        if (!declaredProblems({ [name]: current }).length) {
            break;
        }
        if (Object.hasOwn(current, key)) {
            current = Object.fromEntries(Object.entries(current).filter(([k]) => k !== key));
            dropped.push(key);
        }
    }
    const problems = declaredProblems({ [name]: current });
    if (problems.length) {
        throw new OpenApiError(`the parameter ${shown(name)} cannot be declared: ${cleanText(problems.join("; "), 200)}`);
    }
    return { declaration: current, dropped };
}

/**
 * An operation overrides parameters of the path item with the same location and name.
 * @param {Record<string, any>} pathItem
 * @param {Record<string, any>} operation
 * @param {import("./resolver.js").Resolver} refs
 */
function operationParameters(pathItem, operation, refs) {
    /** @type {Map<string, Record<string, any>>} by "in:name" */
    const byKey = new Map();
    for (const list of [own(pathItem, "parameters"), own(operation, "parameters")]) {
        for (const [i, raw] of (Array.isArray(list) ? list : []).entries()) {
            const parameter = refs.resolve(raw, `parameter ${i + 1}`);
            const name = own(parameter, "name");
            const where = own(parameter, "in");
            if (!parameter || typeof name !== "string" || typeof where !== "string") {
                continue;
            }
            byKey.set(`${where}:${name}`, parameter);
        }
    }
    return byKey.values();
}

/**
 * Skip an unsupported query value, refuse an unusable path.
 * @param {Record<string, any>} parameter
 * @param {import("./resolver.js").Resolver} refs
 * @param {(note: string) => void} note
 * @param {Set<string>} credentialNames
 */
function parameterSchema(parameter, refs, note, credentialNames) {
    const { name: original, in: where } = parameter;
    const label = `${where} parameter ${shown(original)}`;
    const fatal = (why) => {
        throw new OpenApiError(`the path parameter ${shown(original)} ${why}, so the address cannot be written as an HTTP source's path`);
    };
    if (where === "header" || where === "cookie") {
        note(`Skipped the ${label}: an HTTP source sends no ${where} values from a caller (static headers go to http.headers, a credential to the backend's auth).`);
        return null;
    }
    if (where !== "path" && where !== "query") {
        note(`Skipped the parameter ${shown(original)}: its "in" is ${shown(where)}, a place OpenAPI does not define.`);
        return null;
    }
    if (!plainName(original)) {
        if (where === "path") fatal("has a name that cannot be a key");
        note(`Skipped the ${label}: its name cannot be a key of the configuration.`);
        return null;
    }
    if (where === "query" && credentialNames.has(original.toLowerCase())) {
        note(`Skipped the ${label}: the document sends a credential in it; a credential never comes from a caller.`);
        return null;
    }
    const style = own(parameter, "style");
    if ((style !== undefined && style !== (where === "path" ? "simple" : "form")) || own(parameter, "allowReserved") === true) {
        if (where === "path") fatal(`has the style ${shown(String(style ?? "allowReserved"))}`);
        note(`Skipped the ${label}: its style or allowReserved writes values in a way an HTTP source does not.`);
        return null;
    }
    const schema = refs.schema(own(parameter, "schema"), label);
    const type = typeOf(schema);
    if (!schema || !PARAM_TYPES.includes(/** @type {string} */ (type))) {
        if (where === "path") fatal(`is ${type === "array" || type === "object" ? `of type ${type}` : "of no type a parameter has"}`);
        note(`Skipped the ${label}: ${type === "array" || type === "object" ? `an ${type} value` : "a value of no single type"} is not a parameter of an HTTP source (string, integer, number, boolean).`);
        return null;
    }
    if (own(parameter, "explode") !== undefined) {
        note(`The ${label}'s explode is left out: it makes no difference for a single value.`);
    }
    return { original, where, label, schema, type };
}

/** The example and list of choices may contain credentials. Decide whether to copy them together. */
function copyChoices(declaration, parameter, schema, label, note) {
    const secretLooking = SECRET_NAME.test(parameter.name);
    const values = own(schema, "enum");
    const exampleOf = own(parameter, "example") ?? own(schema, "example") ?? (Array.isArray(own(schema, "examples")) ? schema.examples[0] : undefined);
    const secretValues = (Array.isArray(values) && values.some(copyLooksSecret)) || copyLooksSecret(exampleOf);
    if (secretValues && !secretLooking) {
        note(`The ${label}'s example or list of values looks like a credential, so neither is copied.`);
    }
    if (!secretLooking && !secretValues) {
        // an enum is copied only as it stands: a value that cleaning would change is no value the API takes
        const usable = Array.isArray(values) ? values.filter((v) => v !== null) : [];
        if (usable.length && usable.every((v) => typeof v === "number" || typeof v === "boolean" || (typeof v === "string" && v === cleanText(v, PARAM_LIMITS.length)))) {
            declaration.enum = usable;
        } else if (usable.length) {
            note(`The ${label}'s list of values is not copied: it holds values that are not plain texts, numbers or true and false.`);
        }
        const example = exampleOf;
        if (example !== undefined && example !== null && typeof example !== "object") {
            declaration.example = typeof example === "string" ? cleanText(example, PARAM_LIMITS.length) : example;
        }
    } else if (secretLooking) {
        note(`The ${label}'s name looks like a credential's, so its example and list of values are not copied. A caller would send this value: if it is the API's key, remove the parameter and configure the backend's auth instead.`);
    }
}

/** Keep only the bounds an HTTP source can express for this type. */
function copyBounds(declaration, schema, label, note) {
    const { type } = declaration;
    if (type === "string") {
        for (const key of ["minLength", "maxLength"]) {
            const n = own(schema, key);
            if (Number.isSafeInteger(n) && n >= 0) {
                declaration[key] = Math.min(n, PARAM_LIMITS.length);
                if (n > PARAM_LIMITS.length) {
                    note(`The ${label}'s ${key} ${n} is ${PARAM_LIMITS.length}, the most a parameter's value has.`);
                }
            }
        }
    } else if (type === "integer" || type === "number") {
        for (const key of ["minimum", "maximum"]) {
            const n = own(schema, key);
            if (typeof n === "number" && Number.isFinite(n)) {
                declaration[key] = n;
            }
        }
    }
}

/**
 * The operation's parameters as params, http.query and http.path.
 * @param {string} path  the document's path ("/customers/{customerId}/vms")
 * @param {Record<string, any>} pathItem
 * @param {Record<string, any>} operation
 * @param {import("./resolver.js").Resolver} refs
 * @param {(note: string) => void} note
 * @param {Set<string>} credentialNames  query names a security scheme sends a credential in (lower case)
 */
export function parametersOf(path, pathItem, operation, refs, note, credentialNames, docs = DOCS_SITE) {
    /** @type {Array<{ name: string, where: "path" | "query", declaration: Record<string, any>, original: string }>} */
    const taken = [];
    const used = new Set();
    for (const parameter of operationParameters(pathItem, operation, refs)) {
        const usable = parameterSchema(parameter, refs, note, credentialNames);
        if (!usable) continue;
        const { original, where, label, schema, type } = usable;
        /** @type {Record<string, any>} */
        const declaration = { type };
        if (where === "path" || own(parameter, "required") === true) {
            declaration.required = true;
        }
        const description = own(parameter, "description") ?? own(schema, "description");
        if (typeof description === "string" && cleanText(description)) {
            declaration.description = cleanText(description);
        }
        if (own(schema, "pattern") !== undefined) {
            note(`The ${label}'s pattern is not copied (a document's regular expression could take very long on a caller's value); ${type === "string" ? "the safe default applies: letters, digits and . _ ~ -" : "it has no effect on this type"}. Write your own pattern if the values need more.`);
        }
        if (type === "string" && own(schema, "format") === "date") {
            declaration.format = "date";
        }
        copyChoices(declaration, parameter, schema, label, note);
        copyBounds(declaration, schema, label, note);
        const name = paramNameFor(original, used);
        const { declaration: ok, dropped } = accepted(name, declaration);
        if (dropped.length) {
            note(`The ${label}: left out ${dropped.join(", ")}, which the server would refuse (sources.<id>.params rules).`);
        }
        if (name !== original) {
            note(`The ${label} is the parameter ${name} (a parameter's name is letters, digits and "_").`);
        }
        taken.push({ name, where, declaration: ok, original });
    }
    // at most PARAM_LIMITS.count: path and required ones first
    const ordered = [...taken.filter((p) => p.declaration.required), ...taken.filter((p) => !p.declaration.required)];
    if (ordered.filter((p) => p.declaration.required).length > PARAM_LIMITS.count) {
        throw new OpenApiError(`the operation needs more than ${PARAM_LIMITS.count} parameters, the most a source has`);
    }
    const kept = ordered.slice(0, PARAM_LIMITS.count);
    for (const p of ordered.slice(PARAM_LIMITS.count)) {
        note(`Skipped the query parameter ${shown(p.original)}: a source has at most ${PARAM_LIMITS.count} parameters.`);
    }
    if (!path.startsWith("/") || /[?#]/.test(path) || path.includes("//") || path.length > OPENAPI_LIMITS.path) {
        throw new OpenApiError(`the path ${shown(path)} is no path an HTTP source can use (it starts with "/", has no "?", "#" or empty segment, and at most ${OPENAPI_LIMITS.path} characters)`);
    }
    // the path with each {original} as {name}, in one pass: a name may be another's original
    const pathNames = new Map(kept.filter((k) => k.where === "path").map((p) => [p.original, p.name]));
    const httpPath = path.replace(/\{([^}]*)\}/g, (whole, original) => (pathNames.has(original) ? `{${pathNames.get(original)}}` : whole));
    const params = Object.fromEntries(kept.map((p) => [p.name, p.declaration]));
    const query = Object.fromEntries(kept.filter((p) => p.where === "query").map((p) => [p.original, `{${p.name}}`]));
    try {
        // the server's own check of an address template, on a stand-in origin
        compileTemplate(`https://api.example.com${httpPath}`, query, params);
    } catch (e) {
        throw new OpenApiError(`the path ${shown(path)} cannot be an HTTP source's address: ${cleanText(/** @type {Error} */ (e).message, 200)}`);
    }
    const queryish = kept.filter((p) => p.where === "query" && /^(page|page_?size|per_?page|offset|limit|cursor|skip|top|\$top|\$skip)$/i.test(p.original));
    if (queryish.length) {
        note(`The query parameters ${queryish.map((p) => p.original).join(", ")} look like paging: if the API pages, remove them from params and http.query and set http.paging instead${docsRef(docs, "http-paging")}.`);
    }
    return { params, query, httpPath };
}
