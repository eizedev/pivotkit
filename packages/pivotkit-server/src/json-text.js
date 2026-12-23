/*
 * JSON a file or another server gives, parsed so that a failure quotes nothing of it: the engine's own
 * message can hold the start of the text, and so a secret of the configuration, and it lands in a log.
 */
import { whatIsWrong } from "pivotkit-core/internal";

/**
 * JSON.parse of a text, with or without a byte order mark.
 * @param {string} text
 * @param {(problem: string) => Error} refusal  the error to throw: problem is "not valid JSON" and, where known, what is wrong and the place
 * @returns {any}
 */
export function parseJson(text, refusal) {
    const body = text.replace(/^\uFEFF/, "");
    try {
        return JSON.parse(body);
    } catch (e) {
        // core names the character there; it can be a secret's first one
        const wrong = whatIsWrong(body, /** @type {Error} */ (e).message).replace(/unexpected ".*" at/, "unexpected character at");
        throw refusal(`not valid JSON${wrong}`);
    }
}
