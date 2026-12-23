/** The tool calls that run now: over stdio the process ends only once none does (runner.js). */
export function createCalls() {
    let running = 0;
    /** @type {Array<() => void>} */
    const waiting = [];
    return {
        /**
         * Runs a call's work and counts it while it runs.
         * @template T
         * @param {() => Promise<T>} work
         */
        async run(work) {
            running++;
            try {
                return await work();
            } finally {
                running--;
                if (!running) {
                    waiting.splice(0).forEach((resolve) => resolve());
                }
            }
        },
        /** Resolves once no call runs. @returns {Promise<void>} */
        none: () => (running ? new Promise((resolve) => waiting.push(resolve)) : Promise.resolve())
    };
}
