/*
 * The visible lines of a pivot axis, shared by the grid and the chart. Not part of the public API.
 */

import { textKey } from "./text-key.js";

/**
 * @typedef {{ end: boolean, next: Map<unknown, CollapsedKeys> }} CollapsedKeys  the collapsed paths by their
 *   keys, level by level; `end`: a path ends here
 */

/**
 * The collapsed paths as a tree of their keys, so only the groups on such a path are looked up.
 * @param {any[][]} paths
 * @returns {CollapsedKeys}
 */
function collapsedKeys(paths) {
    /** @type {CollapsedKeys} */
    const root = { end: false, next: new Map() };
    for (const path of paths) {
        let at = root;
        for (const key of path.map(textKey)) {
            const next = at.next.get(key) ?? { end: false, next: new Map() };
            at.next.set(key, next);
            at = next;
        }
        at.end = true;
    }
    return root;
}

/**
 * The visible lines of an axis in display order: leaves, collapsed groups, subtotals after their
 * children and the grand total last. A group with a single child has no subtotal: it would only
 * repeat that child.
 * @param {import("./tree.js").PivotNode} root
 * @param {number} depth  number of fields on the axis
 * @param {any[][]} collapsedPaths
 * @param {boolean} subtotals
 * @param {boolean} grandTotal
 * @returns {Array<{ node: import("./tree.js").PivotNode, kind: "leaf" | "collapsed" | "subtotal" | "grand" }>}
 */
export function axisLines(root, depth, collapsedPaths, subtotals, grandTotal) {
    const lines = [];
    if (depth === 0) {
        lines.push({ node: root, kind: "leaf" });
        return lines;
    }
    const visit = (node, /** @type {CollapsedKeys | undefined} */ above) => {
        if (node.children.length === 0) {
            lines.push({ node, kind: "leaf" });
            return;
        }
        const keys = above?.next.size ? above.next.get(textKey(node.key)) : undefined;
        if (keys?.end) {
            lines.push({ node, kind: "collapsed" });
            return;
        }
        node.children.forEach((child) => visit(child, keys));
        if (subtotals && node.children.length > 1) {
            lines.push({ node, kind: "subtotal" });
        }
    };
    const collapsed = collapsedKeys(collapsedPaths);
    root.children.forEach((child) => visit(child, collapsed));
    if (grandTotal || lines.length === 0) {
        lines.push({ node: root, kind: "grand" });
    }
    return lines;
}
