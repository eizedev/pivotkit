/*
 * Which names of an XML part belong to the part's own namespace, the one of its first element. A
 * prefix may be declared on any element and holds for all in it. A prefix that is declared nowhere
 * counts as the part's own, so a careless writer's file is still read.
 *
 * Not part of the public API.
 */

/** The names kept per scope for the next tag that has them: a sheet uses a handful. */
const MAX_NAMES = 1_000;

const prefixOf = (name) => name.slice(0, Math.max(0, name.indexOf(":")));

/**
 * What the elements in one element inherit: the prefixes it declares, each with whether it stands for the
 * part's own namespace, and the scope around it. A namespace is compared once, where it is declared, and
 * never again for the elements and attributes that use it.
 * @typedef {{ outer: Scope | null, own: Map<string, boolean>, locals: Map<string, string | null> }} Scope
 */

export function createNamespaces() {
    /** @type {Scope} */
    let scope = { outer: null, own: new Map(), locals: new Map() };
    /** @type {{ uri: string | undefined } | null} the namespace of the first element */
    let first = null;
    const isOwn = (prefix) => {
        for (let s = /** @type {Scope | null} */ (scope); s; s = s.outer) {
            const own = s.own.get(prefix);
            if (own !== undefined) return own;
        }
        return true;
    };
    return {
        /** Whether an attribute's prefix stands for the part's own namespace. */
        isOwn,
        /**
         * Enters an element: its name without prefix, or null when it is of another namespace.
         * @param {string} name
         * @param {Map<string, string> | null} declared  the prefixes its tag declares, "" for the default
         */
        enter(name, declared) {
            first ??= { uri: declared?.get(prefixOf(name)) };
            if (declared) scope = { outer: scope, own: new Map([...declared].map(([prefix, uri]) => [prefix, uri === first?.uri])), locals: new Map() };
            let local = scope.locals.get(name);
            if (local === undefined) {
                const prefix = prefixOf(name);
                local = isOwn(prefix) ? name.slice(prefix === "" ? 0 : prefix.length + 1) : null;
                if (scope.locals.size < MAX_NAMES) scope.locals.set(name, local);
            }
            return local;
        },
        /** The scope now, to go back to with `restore` when the element ends. */
        scope: () => scope,
        /** @param {Scope} before */
        restore(before) {
            scope = before;
        }
    };
}
