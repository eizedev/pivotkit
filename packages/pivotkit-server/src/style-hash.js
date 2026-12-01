/*
 * The hash a Content-Security-Policy allows an inline style or script by (CSP Level 3, hash-source).
 * The download pages and pivotkit-mcp's page allow their style this way, so no page needs
 * 'unsafe-inline'.
 */

import { createHash } from "node:crypto";

/** The value of a Content-Security-Policy that allows exactly this text of an inline style or script. */
export const hashOf = (text) => `'sha256-${createHash("sha256").update(text).digest("base64")}'`;
