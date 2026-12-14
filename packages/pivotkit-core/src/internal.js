/*
 * Helpers this repository's packages share with pivotkit-core (pivotkit-cli, pivotkit-server,
 * pivotkit-xlsx, pivotkit-report, pivotkit-react), so each is defined once. Not public API: no docs page names them, and any release may change them.
 */

export { CodedError, limitText } from "./errors.js";
export { localeDecimal } from "./locale-decimal.js";
export { contrastOf, TEXT_CONTRAST } from "./chart-colors.js";
export { withoutOwnExtension } from "./view-file-write.js";
