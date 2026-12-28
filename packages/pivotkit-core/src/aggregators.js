/*
 * Aggregators with Excel PivotTable semantics (PivotTable.js for first and last). Each one is a kernel
 * over typed arrays: create(column, cellCount) returns { add(cell, row), get(cell) }, so a pivot of
 * 100,000 rows allocates arrays per cell, not objects per row.
 *
 * Blank values are skipped by every aggregator. A cell with rows but no numbers is 0 for sum and
 * null for average, median, min, max and the variances (Excel shows #DIV/0! or 0 there).
 */

/** @typedef {"number" | "text" | "date"} ResultType */

/** @typedef {{ values: string[], separator: string }} ValueList  a list of distinct values, not joined */

/**
 * @typedef {object} Kernel
 * @property {(cell: number, row: number) => void} add
 * @property {(cell: number) => number | string | null} get
 * @property {(cell: number) => ValueList} [listOf]  the values `get` joins
 */

/**
 * @typedef {object} AggregatorDef
 * @property {boolean} numeric        needs a number, boolean or date column
 * @property {boolean} [dates]        a numeric aggregator that also makes sense on dates
 * @property {boolean} [additive]     values of groups add up to the value of their union, so running
 *   totals make sense (sum, count); not true for average, median, countUnique, ...
 * @property {boolean} [keepsValues]  keeps a value per source row and cell (a list or a set), so its
 *   memory grows with the rows, not only with the cells; counts heavier against `limits.work`
 * @property {boolean} [needsRanks]  reads the field's sort order. Otherwise `create` gets null for `ranks`.
 * @property {(columnType: string) => ResultType} resultType
 * @property {(column: import("./encode.js").Column | null, cells: number, ranks: Int32Array | null, labelOf: (code: number) => string, separator: string, grow: (length: number) => void) => Kernel} create
 *   `separator`: between the items of a list (labels.js listSeparator); `grow`: told the characters a
 *   list grows by, before it is joined; it throws over `limits.listText`
 */

/** @type {(columnType: string) => ResultType} */
const numberResult = () => "number";
/** @type {(columnType: string) => ResultType} */
const textResult = () => "text";

function count(column, cells) {
    const n = new Float64Array(cells);
    if (!column) {
        return { add: (cell) => { n[cell]++; }, get: (cell) => n[cell] };
    }
    const codes = column.codes;
    return {
        add: (cell, row) => {
            if (codes[row] !== -1) {
                n[cell]++;
            }
        },
        get: (cell) => n[cell]
    };
}

/** Sets of distinct codes, one per cell. `add` returns the size of the cell's set when the row's code is new in it, else 0. */
function uniqueSets(column, cells) {
    const sets = new Array(cells);
    const codes = column.codes;
    return {
        sets,
        add: (cell, row) => {
            const code = codes[row];
            if (code === -1) {
                return 0;
            }
            let s = sets[cell];
            if (s === undefined) {
                s = sets[cell] = new Set();
            }
            const before = s.size;
            s.add(code);
            return s.size > before ? s.size : 0;
        }
    };
}

function sum(column, cells) {
    const s = new Float64Array(cells);
    const values = column.values;
    return {
        add: (cell, row) => {
            const v = values[row];
            if (v === v) {
                s[cell] += v;
            }
        },
        get: (cell) => s[cell]
    };
}

function average(column, cells) {
    const s = new Float64Array(cells);
    const n = new Float64Array(cells);
    const values = column.values;
    return {
        add: (cell, row) => {
            const v = values[row];
            if (v === v) {
                s[cell] += v;
                n[cell]++;
            }
        },
        get: (cell) => (n[cell] > 0 ? s[cell] / n[cell] : null)
    };
}

function extreme(sign) {
    return (column, cells) => {
        const m = new Float64Array(cells).fill(NaN);
        const values = column.values;
        return {
            add: (cell, row) => {
                const v = values[row];
                if (v === v && !(m[cell] * sign >= v * sign)) {
                    m[cell] = v;
                }
            },
            get: (cell) => (Number.isNaN(m[cell]) ? null : m[cell])
        };
    };
}

function median(column, cells) {
    const lists = new Array(cells);
    const values = column.values;
    return {
        add: (cell, row) => {
            const v = values[row];
            if (v === v) {
                (lists[cell] ??= []).push(v);
            }
        },
        get: (cell) => {
            const list = lists[cell];
            if (!list || list.length === 0) {
                return null;
            }
            const sorted = Float64Array.from(list).sort();
            const mid = sorted.length >> 1;
            return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
        }
    };
}

// Welford's online algorithm: numerically stable in one pass
function variance(sample, root) {
    return (column, cells) => {
        const n = new Float64Array(cells);
        const mean = new Float64Array(cells);
        const m2 = new Float64Array(cells);
        const values = column.values;
        return {
            add: (cell, row) => {
                const v = values[row];
                if (v === v) {
                    const k = ++n[cell];
                    const delta = v - mean[cell];
                    mean[cell] += delta / k;
                    m2[cell] += delta * (v - mean[cell]);
                }
            },
            get: (cell) => {
                const k = n[cell];
                const divisor = sample ? k - 1 : k;
                if (divisor <= 0) {
                    return null;
                }
                const result = Math.max(0, m2[cell]) / divisor;
                return root ? Math.sqrt(result) : result;
            }
        };
    };
}

// PivotTable.js semantics: first and last in the natural sort order of the values
function firstLast(isLast) {
    return (column, cells, ranks) => {
        const best = new Int32Array(cells).fill(-1);
        const codes = column.codes;
        return {
            add: (cell, row) => {
                const code = codes[row];
                if (code === -1) {
                    return;
                }
                const current = best[cell];
                if (current === -1 || (isLast ? ranks[code] > ranks[current] : ranks[code] < ranks[current])) {
                    best[cell] = code;
                }
            },
            get: (cell) => {
                const code = best[cell];
                if (code === -1) {
                    return null;
                }
                const v = column.dict[code];
                return typeof v === "boolean" ? String(v) : v;
            }
        };
    };
}

/** @type {(columnType: string) => ResultType} */
const dateOrNumber = (t) => (t === "date" ? "date" : "number");
/** @type {(columnType: string) => ResultType} */
const sameAsColumn = (t) => (t === "date" ? "date" : t === "number" ? "number" : "text");

/** @type {Readonly<Record<string, AggregatorDef>>} */
export const AGGREGATORS = Object.freeze({
    count: { numeric: false, additive: true, resultType: numberResult, create: count },
    countUnique: {
        numeric: false,
        keepsValues: true,
        resultType: numberResult,
        create: (column, cells) => {
            const u = uniqueSets(column, cells);
            return { add: u.add, get: (cell) => (u.sets[cell] ? u.sets[cell].size : 0) };
        }
    },
    listUnique: {
        numeric: false,
        keepsValues: true,
        needsRanks: true,
        resultType: textResult,
        create: (column, cells, ranks, labelOf, separator, grow) => {
            const u = uniqueSets(column, cells);
            const lengths = new Int32Array(column.dict.length).fill(-1);
            const valuesOf = (cell) => (u.sets[cell] ? [...u.sets[cell]].sort((a, b) => ranks[a] - ranks[b]).map(labelOf) : null);
            return {
                add: (cell, row) => {
                    const size = u.add(cell, row);
                    if (size > 0) {
                        const code = column.codes[row];
                        if (lengths[code] < 0) {
                            lengths[code] = labelOf(code).length;
                        }
                        grow(lengths[code] + (size > 1 ? separator.length : 0));
                    }
                },
                get: (cell) => valuesOf(cell)?.join(separator) ?? null,
                listOf: (cell) => ({ values: valuesOf(cell) ?? [], separator })
            };
        }
    },
    sum: { numeric: true, additive: true, resultType: numberResult, create: sum },
    average: { numeric: true, dates: true, resultType: dateOrNumber, create: average },
    median: { numeric: true, dates: true, keepsValues: true, resultType: dateOrNumber, create: median },
    min: { numeric: true, dates: true, resultType: dateOrNumber, create: extreme(-1) },
    max: { numeric: true, dates: true, resultType: dateOrNumber, create: extreme(1) },
    stdev: { numeric: true, resultType: numberResult, create: variance(true, true) },
    stdevp: { numeric: true, resultType: numberResult, create: variance(false, true) },
    var: { numeric: true, resultType: numberResult, create: variance(true, false) },
    varp: { numeric: true, resultType: numberResult, create: variance(false, false) },
    first: { numeric: false, needsRanks: true, resultType: sameAsColumn, create: firstLast(false) },
    last: { numeric: false, needsRanks: true, resultType: sameAsColumn, create: firstLast(true) }
});

export const AGGREGATOR_NAMES = Object.freeze(Object.keys(AGGREGATORS));

/** Names of aggregators in other tools, hinted as ours ("avg": did you mean "average"?); never accepted. */
export const AGGREGATOR_ALIASES = Object.freeze({ avg: "average", mean: "average", cnt: "count", total: "sum", distinct: "countUnique", stddev: "stdev" });

/** The aggregator definition of a name; null for an unknown one (an own-property check). */
export function aggregatorOf(agg) {
    return typeof agg === "string" && Object.hasOwn(AGGREGATORS, agg) ? AGGREGATORS[agg] : null;
}

/** True when the aggregator can run on a column of this type. */
export function aggregatorFits(agg, columnType) {
    const def = aggregatorOf(agg);
    if (!def) {
        return false;
    }
    if (!def.numeric) {
        return true;
    }
    // a sum of dates means nothing; their average, median, min and max are dates again
    return columnType === "number" || columnType === "boolean" || columnType === "null" || (columnType === "date" && def.dates === true);
}

/**
 * The aggregators that work on a field of this type, for a UI's list.
 * @param {string} columnType
 * @returns {string[]}
 */
export function aggregatorsFor(columnType) {
    return AGGREGATOR_NAMES.filter((agg) => aggregatorFits(agg, columnType));
}
