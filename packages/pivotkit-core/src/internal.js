/*
 * Helpers this repository's packages share with pivotkit-core (pivotkit-cli, pivotkit-report,
 * pivotkit-server, pivotkit-xlsx), so each is defined once. Not public API: no docs page names them, and any release may change them.
 */

export { CodedError, limitText } from "./errors.js";
export { whatIsWrong } from "./json-error.js";
export { suggester } from "./hints.js";
export { viewFileSchemaAt } from "./view-file-write.js";
export { contrastOf, TEXT_CONTRAST } from "./chart-colors.js";
export { createUniqueNames } from "./unique-names.js";
export { localeDecimal, pause } from "./util.js";
