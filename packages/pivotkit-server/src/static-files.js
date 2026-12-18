/*
 * What the server's own static files share, on the viewer page (viewer/assets.js) and the
 * documentation (docs.js): their headers and the check of a client's If-None-Match.
 */

/** The headers of every file: checked again on every use, never sniffed, for this origin's pages only. */
export const FILE_HEADERS = Object.freeze({ "cache-control": "no-cache", "x-content-type-options": "nosniff", "cross-origin-resource-policy": "same-origin", "referrer-policy": "no-referrer" });

/**
 * Whether the client holds the file already: its If-None-Match names the ETag, weak or not.
 * @param {string | null} known  the request's If-None-Match
 * @param {string} etag
 */
export const holdsEtag = (known, etag) => known !== null && known.split(",").some((t) => t.trim().replace(/^W\//, "") === etag);
