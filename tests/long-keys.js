// Whether Maps and Sets find long texts fast, without a clock. V8 hashes a text of more than 16,383
// characters by its length alone, and compares one it looks up with every other of its length, also in
// a Map that holds none of them. So of many long keys hardly any may have the same length.

const HASHED = 16_383;

/** Different texts of one length, too long for V8 to hash by their content. */
export const longTexts = (count) => Array.from({ length: count }, (_, i) => `${"y".repeat(HASHED + 10)}${String(i).padStart(6, "0")}`);

/**
 * Runs `work` and counts the long keys that Maps and Sets are given or asked for.
 * @param {() => unknown} work
 * @returns {Promise<{ keys: number, ofOneLength: number }>}  keys: the different ones; ofOneLength: the
 *   most of them that have the same length
 */
export async function longKeys(work) {
    const { add } = Set.prototype;
    /** @type {Map<number, Set<string>>} the ends of the keys, which tell longTexts apart, by length */
    const ends = new Map();
    const calls = [[Set.prototype, "add"], [Set.prototype, "has"], [Map.prototype, "set"], [Map.prototype, "get"], [Map.prototype, "has"]].map(([proto, name]) => ({ proto, name, own: proto[name] }));
    const { own: getOwn } = calls[3];
    const { own: setOwn } = calls[2];
    const saw = (key) => {
        if (typeof key !== "string" || key.length <= HASHED) return;
        if (!getOwn.call(ends, key.length)) setOwn.call(ends, key.length, new Set());
        add.call(getOwn.call(ends, key.length), key.slice(-20));
    };
    for (const { proto, name, own } of calls) {
        proto[name] = function (key, ...rest) {
            saw(key);
            return own.call(this, key, ...rest);
        };
    }
    try {
        await work();
    } finally {
        for (const { proto, name, own } of calls) proto[name] = own;
    }
    const counts = [...ends.values()].map((of) => of.size);
    return { keys: counts.reduce((a, b) => a + b, 0), ofOneLength: Math.max(0, ...counts) };
}

/**
 * Runs `work` and counts how often it goes through a whole long text to make its key (textKey reads it
 * character by character, from the first).
 * @param {() => unknown} work
 * @returns {number}
 */
export function keysMade(work) {
    const { charCodeAt } = String.prototype;
    let made = 0;
    String.prototype.charCodeAt = function (at) {
        if (at === 0 && this.length > HASHED) made++;
        return charCodeAt.call(this, at);
    };
    try {
        work();
    } finally {
        String.prototype.charCodeAt = charCodeAt;
    }
    return made;
}
