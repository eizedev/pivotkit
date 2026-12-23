/*
 * Files the report gives to the browser: a safe file name and a download of a Blob. No fetch() of
 * data: URLs, so a Content-Security-Policy without data: in connect-src does not stop the PNG export.
 */

import { withoutOwnExtension } from "pivotkit-core";

/**
 * The characters that turn the direction of text, as pivotkit-core's exports leave them out. A copy,
 * which a test keeps equal: a new subpath of pivotkit-core would break the pages with an import map.
 */
export const BIDI_CONTROLS = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
/** Characters no file system takes, path separators and control characters. */
// eslint-disable-next-line no-control-regex
const UNSAFE = /[<>:"/\\|?*\u0000-\u001F\u007F]+/g;
/**
 * Names Windows reserves for devices, also before an extension ("NUL.tar.gz" is NUL), with the
 * superscript digits it counts as digits (COM¹): Microsoft's "Naming Files, Paths, and Namespaces".
 */
const RESERVED = /^(con|prn|aux|nul|com[\d¹²³]|lpt[\d¹²³])(\.|$)/i;

/**
 * A safe name from the host's `fileName`, an extension it ends with kept (fileNameWith adds the
 * format's once): no path, no characters a file system
 * refuses, none that turn the direction of text ("x\u202Evsc.exe" shows as "xexe.csv"), no leading dots, at most 120 characters; "pivot" when nothing is left.
 * @param {unknown} name
 */
export function safeFileName(name) {
    const text = typeof name === "string" ? name : "";
    // cut first, then trim, so the name never ends in a dot or a space (Windows drops them)
    const cleaned = trimEnd(text.replace(BIDI_CONTROLS, "").replace(UNSAFE, "-").replace(/^[\s.-]+/, "").slice(0, 120));
    return cleaned && !RESERVED.test(cleaned) ? cleaned : "pivot";
}

/**
 * A file's name from a safe name and the extension of its format, the extension written once:
 * "sales" gives "sales.csv", and so does "sales.csv" (not "sales.csv.csv"), the rule the server's and
 * the MCP server's reports follow (pivotkit-core's withoutOwnExtension).
 * @param {string} base  from safeFileName()
 * @param {string} extension  without the dot
 */
export const fileNameWith = (base, extension) => `${withoutOwnExtension(base, extension)}.${extension}`;

/** The text without trailing dots and white space; a loop, since /[\s.]+$/ backtracks quadratically. */
function trimEnd(text) {
    let end = text.length;
    while (end > 0 && (text[end - 1] === "." || /\s/.test(text[end - 1]))) {
        end--;
    }
    return text.slice(0, end);
}

/**
 * A Blob from a data: URL (base64 or percent-encoded), as ECharts' getDataURL() gives it.
 * @param {string} url
 */
export function dataUrlToBlob(url) {
    const match = /^data:([^,;]*)((?:;[^,;]*)*?)(;base64)?,(.*)$/s.exec(url);
    if (!match) {
        throw new TypeError("not a data: URL");
    }
    const type = match[1] || "application/octet-stream";
    if (match[3]) {
        const bin = atob(match[4]);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) {
            bytes[i] = bin.charCodeAt(i);
        }
        return new Blob([bytes], { type });
    }
    return new Blob([decodeURIComponent(match[4])], { type });
}

/**
 * Starts the download of a Blob under a name, from the document the report is in.
 * @param {Blob} blob
 * @param {string} name
 * @param {Document} [doc]
 */
export function saveBlob(blob, name, doc = document) {
    const url = URL.createObjectURL(blob);
    const a = doc.createElement("a");
    a.href = url;
    a.download = name;
    a.rel = "noopener";
    doc.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * Puts a text on the clipboard: the Clipboard API, else a copy from a hidden text field inside the
 * report (`container`, so it works in a shadow root too). False when the browser allows neither (no
 * secure context, a frame without the permission).
 * @param {string} text
 * @param {HTMLElement | null} container
 * @returns {Promise<boolean>}
 */
export async function copyText(text, container) {
    try {
        if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch {
        // refused: try the older way below
    }
    if (!container) {
        return false;
    }
    const doc = container.ownerDocument;
    const field = doc.createElement("textarea");
    field.value = text;
    field.readOnly = true;
    field.className = "pk-sr";
    const before = /** @type {HTMLElement | null} */ (container.getRootNode() instanceof ShadowRoot ? /** @type {ShadowRoot} */ (container.getRootNode()).activeElement : doc.activeElement);
    container.appendChild(field);
    let ok;
    try {
        field.select();
        ok = typeof doc.execCommand === "function" && doc.execCommand("copy");
    } catch {
        ok = false;
    }
    field.remove();
    before?.focus?.({ preventScroll: true });
    return ok;
}

/**
 * Puts an image on the clipboard (the chart's PNG). The write starts in the click: Safari allows it
 * only there. false where the page has no clipboard for images, or the browser refuses.
 * @param {Blob} blob  image/png
 * @param {{ clipboard?: { write: (items: any[]) => Promise<void> }, ClipboardItem?: any }} [env]  the
 *   browser's, by default
 * @returns {Promise<boolean>}
 */
export async function copyImage(blob, env = { clipboard: typeof navigator !== "undefined" ? navigator.clipboard : undefined, ClipboardItem: typeof ClipboardItem !== "undefined" ? ClipboardItem : undefined }) {
    const { clipboard, ClipboardItem: Item } = env;
    if (!clipboard || typeof clipboard.write !== "function" || typeof Item !== "function") {
        return false;
    }
    try {
        await clipboard.write([new Item({ [blob.type || "image/png"]: blob })]);
        return true;
    } catch {
        return false;
    }
}
