// CPU time for tests that bound how long work takes. A wall-clock bound fails when other processes
// share the machine (test suites run in parallel, a busy CI runner): the process waits for a core,
// and its wall time grows while its work does not. CPU time counts only what this process ran.
// It counts every thread of the process (worker threads and the garbage collector's too), so a
// runaway loop in any of them still breaks the bound. The collector's threads can push it above
// the wall time: the hostile view of limits.test.js used 641 ms of CPU in 390 ms on an idle machine.
// It does not count child processes, or time spent waiting for a timer, the network or another
// process: bound only work this process computes.

import assert from "node:assert/strict";

/**
 * Starts a clock of this process's CPU time.
 * @returns {() => number} the CPU time used since the start, in ms
 */
export function cpuClock() {
    const start = process.cpuUsage();
    return () => {
        const used = process.cpuUsage(start);
        return (used.user + used.system) / 1000;
    };
}

/**
 * Checks that `work` costs less than `most` ms of CPU. A slow machine, or one that counts coverage at each
 * character, needs more for any input: there `work` may cost `times` as much as `usual`, the same work on
 * an input that is not made to be slow, or on a quarter of it (four times the input costs about 4 times as
 * much, and 16 times when each item is compared with all others).
 * @template T
 * @param {number} most
 * @param {() => T | Promise<T>} work
 * @param {() => unknown} usual
 * @param {{ times?: number, what?: string }} [options]  what: names the case in the message
 * @returns {Promise<T>} what `work` returns
 */
export async function costsAtMost(most, work, usual, { times = 8, what = "" } = {}) {
    const cpu = cpuClock();
    const result = await work();
    const used = Math.round(cpu());
    if (used >= most) {
        const again = cpuClock();
        await usual();
        const least = Math.round(again());
        assert.ok(used < times * least, `${what}${used} ms of CPU, and ${least} for the usual input`);
    }
    return result;
}
