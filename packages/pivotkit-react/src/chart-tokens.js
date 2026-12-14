/*
 * The chart draws again when the --pk-* tokens it was drawn with change without a theme switch (#1000):
 * a host's stylesheet that loads after the first draw, a <style> it adds or writes into later (a
 * CSS-in-JS theme), or a class or style attribute set on an element above the report (a host's own
 * theme switch, #956). Each draw notes the tokens it read and their values (tokenSignature); a
 * stylesheet's load, a stylesheet removed and such an attribute changed compare them again. A <style>
 * fires `load` too, when it is added and whenever its text changes, in Chromium, Firefox and WebKit
 * alike. Loads with ECharts (echarts.js): only a drawn chart needs it.
 */

/**
 * The values of `names` on `root`, with its font size (a token in em follows it), as one text: two
 * draws with the same text read the same tokens.
 * @param {HTMLElement} root
 * @param {Iterable<string>} names
 */
function tokenSignature(root, names) {
    const style = (root.ownerDocument.defaultView ?? window).getComputedStyle(root);
    return [...names, "font-size"].map((name) => `${name}:${style.getPropertyValue(name).trim()}`).join(";");
}

/** A node that brings a stylesheet: a <style>, or a <link> whose rel names "stylesheet" (in any case, among other words). */
const isSheet = (/** @type {Node | null} */ node) => node?.nodeName === "STYLE" || (node?.nodeName === "LINK" && /(^|\s)stylesheet(\s|$)/i.test(/** @type {HTMLLinkElement} */ (node).rel));

/** Whether a change removed a stylesheet, or an element holding one: that fires no `load`. */
function sheetRemoved(/** @type {MutationRecord} */ record) {
    for (let i = 0; i < record.removedNodes.length; i++) {
        const node = record.removedNodes[i];
        if (isSheet(node) || (node.nodeType === 1 && /** @type {Element} */ (node).querySelector("style, link"))) return true;
    }
    return false;
}

/**
 * The element above `el`: its parent, or the host of the shadow root it tops (null at the top).
 * use-theme.js's hostTheme walks the same way. A helper shared with it would cost the first load a
 * chunk of its own (about 0.6 KiB gzip), as this file loads with ECharts and shares no module with it.
 * @param {Element} el
 * @returns {Element | null}
 */
function parentOrHost(el) {
    if (el.parentElement) return el.parentElement;
    const root = el.getRootNode();
    return root.nodeType === 11 ? /** @type {ShadowRoot} */ (root).host : null;
}

/**
 * Watches the stylesheets of the chart's document and of every shadow root above it (a `load` does not
 * leave a shadow root): on a stylesheet's load (a <link>'s, a <style> added or its text changed) or a
 * stylesheet removed, the tokens the last draw read are compared with their values now, and
 * `onChange` runs when one differs. A stylesheet can be anywhere in the document, so the removals are
 * watched in all of it. A class or style attribute changed on an element above the chart, shadow hosts
 * included, is compared in the next frame, once for all the changes of that frame (a theme switch
 * often sets several at once): one computed-style read per frame at most. Only those elements are
 * watched, not the document's subtree as use-theme.js does for data-theme: a page changes classes
 * everywhere, all the time. Each draw takes them anew: a report moved elsewhere is watched there
 * from its next draw.
 * Not seen: a rule inserted into a sheet that is already there (insertRule, adoptedStyleSheets) and an
 * attribute other than class or style; the next draw reads those.
 * @param {HTMLElement} el  the chart's element
 * @param {() => void} onChange  draws the chart again
 * @returns {{ drawn: (root: HTMLElement, names: Iterable<string>) => void, dispose: () => void }}
 *   drawn: a draw read `names` on `root`
 */
export function tokenWatcher(el, onChange) {
    /** @type {{ root: HTMLElement, names: string[], signature: string } | null} */
    let last = null;
    const check = () => {
        if (last && last.root.isConnected && tokenSignature(last.root, last.names) !== last.signature) {
            last = null;
            onChange();
        }
    };
    const onLoad = (/** @type {Event} */ e) => {
        if (e.target && isSheet(/** @type {Node} */ (e.target))) check();
    };
    let frame = 0;
    const checkNextFrame = () => {
        if (!frame) {
            frame = requestAnimationFrame(() => {
                frame = 0;
                check();
            });
        }
    };
    const watching = typeof MutationObserver === "function";
    const mo = watching
        ? new MutationObserver((records) => {
              if (records.some(sheetRemoved)) check();
          })
        : null;
    // its own observer: the stylesheets' one watches a whole subtree, this one only the elements above
    const attributes = watching ? new MutationObserver(checkNextFrame) : null;
    const watchAbove = () => {
        attributes?.disconnect();
        for (let node = parentOrHost(el); attributes && node; node = parentOrHost(node)) {
            attributes.observe(node, { attributes: true, attributeFilter: ["class", "style"] });
        }
    };
    /** @type {Array<Document | ShadowRoot>} */
    const roots = [];
    let top = el.getRootNode();
    while (top.nodeType === 11) {
        roots.push(/** @type {ShadowRoot} */ (top));
        top = /** @type {ShadowRoot} */ (top).host.getRootNode();
    }
    if (top.nodeType === 9) roots.push(/** @type {Document} */ (top));
    for (const root of roots) {
        root.addEventListener("load", onLoad, true);
        // a document's sheets are in its head, or anywhere in its body
        mo?.observe(root.nodeType === 9 ? /** @type {Document} */ (root).documentElement : root, { childList: true, subtree: true });
    }
    return {
        drawn: (root, names) => {
            const list = [...names];
            last = { root, names: list, signature: tokenSignature(root, list) };
            watchAbove();
        },
        dispose: () => {
            mo?.disconnect();
            attributes?.disconnect();
            cancelAnimationFrame(frame);
            for (const root of roots) root.removeEventListener("load", onLoad, true);
        }
    };
}
