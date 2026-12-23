/*
 * Names told apart as a loaded file's are: its columns, and the sheets of a workbook.
 */

/**
 * Names made unique in any case: one that is taken gets a number, "Data (2)". The last number of each name is
 * kept, so that a name many have is not counted up again for each of them.
 * @returns {(name: string) => string}
 */
export function createUniqueNames() {
    const taken = new Set();
    /** @type {Map<string, number>} */
    const last = new Map();
    return (name) => {
        const key = name.toLowerCase();
        let unique = name;
        let n = last.get(key) ?? 1;
        while (taken.has(unique.toLowerCase())) unique = `${name} (${++n})`;
        last.set(key, n);
        taken.add(unique.toLowerCase());
        return unique;
    };
}
