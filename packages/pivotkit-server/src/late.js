/**
 * What a call answers, or `late` when it has not after `ms`: a file call on a drive that does not answer
 * cannot be ended, only left.
 * @template T, L
 * @param {Promise<T>} call
 * @param {number} ms
 * @param {L} late
 * @returns {Promise<T | L>}
 */
export function orLate(call, ms, late) {
    /** @type {ReturnType<typeof setTimeout> | undefined} */
    let timer;
    const limit = new Promise((resolve) => (timer = setTimeout(resolve, ms, late)));
    return Promise.race([call, limit]).finally(() => clearTimeout(timer));
}
