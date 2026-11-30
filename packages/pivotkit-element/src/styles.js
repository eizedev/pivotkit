/*
 * The report's styles in the element's shadow root: one constructed stylesheet shared by every
 * element of the document (adoptedStyleSheets), or a <style> element where a browser has no
 * constructable stylesheets or refuses to adopt one (an element moved into another document).
 * Nothing is added to the page's own styles.
 *
 * The rules only a group loaded later matches (the menus' panels, the live report's states, the
 * help) load with that group (build.js, src/css-split.js): addStyles() puts them back in their place,
 * in the shared sheet and in every <style> element.
 */

import { first, slots } from "pivotkit-react/styles.css";
import { joinStyles } from "./css-split.js";

/** The runs of rules of each group that is loaded. @type {Record<string, readonly string[]>} */
const loaded = {};

/** @type {CSSStyleSheet | null | undefined} undefined: not tried yet; null: not available */
let shared;

/** The <style> elements of the fallback, held weakly: an element that is gone is not kept. @type {Set<WeakRef<HTMLStyleElement>>} */
const styleElements = new Set();

/** The stylesheet as it is now: the first load's rules, with those of each group that is here. */
const cssNow = () => joinStyles(first, slots, loaded);

/** The shared sheet, built on first use. */
function sheet() {
    if (shared === undefined) {
        try {
            shared = new CSSStyleSheet();
            shared.replaceSync(cssNow());
        } catch {
            shared = null;
        }
    }
    return shared;
}

/**
 * Adds the styles to a shadow root.
 * @param {ShadowRoot} shadow
 * @returns {"adopted" | "style"} how (the browser tests read it from the shadow root instead)
 */
export function adoptStyles(shadow) {
    const s = sheet();
    if (s && "adoptedStyleSheets" in shadow) {
        try {
            shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, s];
            return "adopted";
        } catch {
            // a sheet of another document: fall through to a <style> element
        }
    }
    const style = shadow.ownerDocument.createElement("style");
    style.textContent = cssNow();
    // a group's rules may still come: this element gets them then
    styleElements.add(new WeakRef(style));
    shadow.prepend(style);
    return "style";
}

/**
 * A group's rules, in their place among the others: called once by the group's module when it loads.
 * @param {string} group
 * @param {readonly string[]} runs
 */
export function addStyles(group, runs) {
    if (Object.hasOwn(loaded, group)) {
        return;
    }
    loaded[group] = runs;
    const css = cssNow();
    shared?.replaceSync(css);
    for (const ref of styleElements) {
        const style = ref.deref();
        if (style) {
            style.textContent = css;
        } else {
            styleElements.delete(ref);
        }
    }
}
