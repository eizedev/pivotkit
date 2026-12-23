/*
 * How a process ends that has nothing left to do. Node ends it by itself, with its exit code. A drive
 * that does not answer holds a file thread for good, though, in this thread or in a worker, and Node
 * waits for its file threads at every exit, process.exit() too. So after a limit the process ends
 * whatever still holds it. A worker that was stopped keeps the process until it is gone (worker-end.js):
 * Node would else begin its exit, and nothing could end it any more.
 */

import { accessSync, constants } from "node:fs";
import { flushed } from "./log.js";

/** How long a process that has nothing left to do may take to end by itself. */
const END_MS = 2000;

/**
 * Ends the process at once, whatever its threads do, with this exit code. It becomes another program
 * (execve) that only exits, with the environment a Node may need to start (LD_LIBRARY_PATH): that also
 * works as process 1 of a container, which no signal of its own ends. Where it cannot (Windows, Node's
 * permission model, a Node that is gone from its path) the process is killed: its exit code is then 1
 * on Windows, and the signal's elsewhere.
 * @param {number} code
 */
function force(code) {
    try {
        // where execve fails, Node 24 aborts instead of throwing
        accessSync(process.execPath, constants.X_OK);
        process.execve?.(process.execPath, [process.execPath, "-e", `process.exit(${code})`], { ...process.env, NODE_OPTIONS: "" });
    } catch {
        // no execve here
    }
    process.kill(process.pid, "SIGKILL");
}

/**
 * Lets the process end by itself, with this exit code, and ends it after `ms` when it has not.
 * @param {number} code
 * @param {number} [ms]
 */
export function endProcess(code, ms = END_MS) {
    process.exitCode = code;
    // unref'd: it does not keep the process itself
    setTimeout(async () => {
        await Promise.all([flushed(process.stdout), flushed(process.stderr)]);
        force(code);
    }, ms).unref();
}
