// Runs the CLI as a user would: a spawned process with its arguments, stdin, working directory and
// environment, giving the exit code, stdout and stderr.
import { execFileSync, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { tempDir as sharedTempDir } from "../../../tests/temp-dir.js";

export const BIN = fileURLToPath(new URL("../bin/pivotkit.js", import.meta.url));

/** A write's error codes when the reading end of the pipe has closed: EPIPE, and EOF on Windows. */
const CLOSED_PIPE = new Set(["EPIPE", "EOF"]);

/**
 * @param {string[]} args
 * @param {{ cwd?: string, input?: string | Uint8Array, env?: Record<string, string>, timeout?: number }} [options]
 * @returns {Promise<{ code: number | null, stdout: string, stderr: string, bytes: Buffer }>}
 */
export function run(args, { cwd, input, env = {}, timeout = 30_000 } = {}) {
    return new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [BIN, ...args], { cwd, env: { PATH: process.env.PATH, HOME: process.env.HOME, ...env }, stdio: ["pipe", "pipe", "pipe"] });
        const out = [];
        const err = [];
        /** Stops the child and fails the run. */
        const fail = (e) => {
            clearTimeout(timer);
            child.kill("SIGKILL");
            reject(e);
        };
        const timer = setTimeout(() => fail(new Error(`pivotkit ${args.join(" ")} did not end within ${timeout} ms`)), timeout);
        child.stdout.on("data", (c) => out.push(c));
        child.stderr.on("data", (c) => err.push(c));
        child.on("error", fail);
        child.on("close", (code) => {
            clearTimeout(timer);
            const bytes = Buffer.concat(out);
            resolve({ code, stdout: bytes.toString("utf8"), stderr: Buffer.concat(err).toString("utf8"), bytes });
        });
        // the child ended before it read all of its stdin (EPIPE; EOF on Windows): its outcome still
        // comes with "close"
        child.stdin.on("error", (e) => {
            if (!CLOSED_PIPE.has(/** @type {NodeJS.ErrnoException} */ (e).code ?? "")) {
                fail(e);
            }
        });
        child.stdin.end(input ?? "");
    });
}

/** A new empty directory (its real path), removed when the test file ends (tests/temp-dir.js). */
export const tempDir = (prefix = "pivotkit-cli-") => sharedTempDir(prefix);

/** Whether a program runs here (`bash`, `fish`, `pwsh`): a test that needs one skips without it. */
export function has(program) {
    try {
        execFileSync(program, ["--version"], { stdio: "ignore" });
        return true;
    } catch {
        return false;
    }
}

export const SALES_CSV = "Region,Product,Units,Date\nNorth,A,3,2026-01-05\nSouth,B,4,2026-09-01\nNorth,B,2,2026-10-01\nWest,A,5,2025-06-30\n";

export const BY_REGION = { format: "pivotkit-view", formatVersion: 2, name: "By region", view: { rows: ["Region"], values: [{ field: "Units", agg: "sum" }] } };
