/*
 * The start of the two commands (bin/pivotkit-server.js, pivotkit-mcp's bin). check-config runs in a
 * process of its own, which is killed once it has said everything: it ends at once beside a drive that
 * does not answer (exit.js), and this one ends with its exit code. Both commands also set the number of
 * file threads (file-threads.js), once the runner has read the options (`io.withOptions`).
 */

import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import { endProcess } from "./exit.js";
import { sizeFileThreads } from "./file-threads.js";

/** The first argument of the process that does the check. */
const APART = "--pivotkit-check-process";

/** Whether a command line asks for the check: the command, or the flag that stands for it. */
const checks = (argv) => argv[0] === "check-config" || argv.includes("--check-config");

/** Resolves once what the command said is out, however long its reader takes. */
const written = () => Promise.all([process.stdout, process.stderr].map((stream) => new Promise((resolve) => stream.write("", resolve))));

/**
 * Runs a command line and sets the exit code; a server it started keeps the process.
 * @param {(argv: string[], io: any) => Promise<number | null>} run  the runner's
 * @param {string} bin  import.meta.url of the command's file
 */
export async function runCommand(run, bin) {
    // nobody is left to read the log: that ends neither a server nor a report that is being written.
    // Without a listener, Node ends the process on a stream's error
    process.stderr.on("error", () => undefined);
    const argv = process.argv.slice(2);
    const io = { env: process.env, stdout: process.stdout, stderr: process.stderr, stdin: process.stdin, cwd: process.cwd(), withOptions: (options) => sizeFileThreads(options, process.env) };
    if (argv[0] === APART) {
        // the command was stopped: nobody else would end this process on a drive that does not answer
        process.once("disconnect", () => process.kill(process.pid, "SIGKILL"));
        const code = await run(argv.slice(1), io);
        await written();
        process.send?.(code ?? 0);
        return;
    }
    const code = checks(argv) ? await runApart(fileURLToPath(bin), argv) : await run(argv, io);
    if (code !== null) {
        process.exitCode = code;
        await written();
        endProcess(code);
    }
}

/**
 * Runs a command line in a process of its own, with this one's streams, and kills that process once
 * it has given its exit code.
 * @param {string} bin
 * @param {string[]} argv
 * @returns {Promise<number>}
 */
function runApart(bin, argv) {
    return new Promise((resolve, reject) => {
        const child = fork(bin, [APART, ...argv], { stdio: ["inherit", "inherit", "inherit", "ipc"] });
        child.once("error", reject);
        // it ended without an exit code of ours: a crash, or a signal
        child.once("exit", (code) => resolve(code || 1));
        child.once("message", (code) => {
            resolve(Number(code));
            child.kill("SIGKILL");
            // a call the system cannot end keeps that process, never this one
            child.disconnect();
            child.unref();
        });
    });
}
