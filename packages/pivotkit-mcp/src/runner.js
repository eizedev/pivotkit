/*
 * The runner `pivotkit-mcp`: reads the configuration file and the flags into options, then serves
 * over stdio (default) or Streamable HTTP (--http). `--check-config` prints what the server would
 * expose and exits. The flags are one table (FLAGS): the parser and the help are made from it.
 */

import { ConfigError } from "pivotkit-server";
import { FILE_FLAGS, SHARED_FLAGS, endProcess, flagLines, httpFlags, optionsFrom as sharedOptionsFrom, startErrorLine, startFields, startFormatOf, stopOnSignals } from "pivotkit-server/internal";
import { VERSION, createMcpContext } from "./context.js";

/** @type {Readonly<Record<string, { type: "string" | "boolean", multiple?: boolean, short?: string, value?: string, text: string }>>} */
export const FLAGS = Object.freeze({
    config: { type: "string", value: "file", text: "The configuration file (JSON); default $PIVOTKIT_MCP_CONFIG." },
    source: SHARED_FLAGS.source,
    ...FILE_FLAGS,
    output: SHARED_FLAGS.output,
    http: { type: "boolean", text: "Serve Streamable HTTP instead of stdio." },
    ...httpFlags("HTTP: "),
    log: SHARED_FLAGS.log,
    "log-format": SHARED_FLAGS["log-format"],
    "log-address": SHARED_FLAGS["log-address"],
    "check-config": SHARED_FLAGS["check-config"],
    version: { type: "boolean", short: "v", text: "Print the version and exit." },
    help: SHARED_FLAGS.help
});

/** The help text, from the table. */
export function helpText() {
    const lines = flagLines(FLAGS);
    return `pivotkit-mcp ${VERSION}: an MCP server for pivotkit reports.\n\nUsage: pivotkit-mcp [options]\n       pivotkit-mcp --version\n\nOptions:\n${lines.join("\n")}\n\nA token for --auth token ($PIVOTKIT_MCP_TOKEN or auth.tokens): npx -y pivotkit-server token new [--file <path>].\nDocs: https://pivotkit.eize.dev/reference/mcp/\n`;
}

/**
 * The options from the configuration file and the flags (a flag wins; lists add to the file's).
 * @param {string[]} argv
 * @param {Record<string, string | undefined>} env
 */
export async function optionsFrom(argv, env) {
    return sharedOptionsFrom(argv, env, { flags: FLAGS, configEnv: "PIVOTKIT_MCP_CONFIG", program: "pivotkit-mcp" });
}

/**
 * Runs the server; resolves when it has started (stdio, HTTP) or with the exit code (help, version,
 * check-config, an error).
 * @param {string[]} argv
 * @param {{ env: Record<string, string | undefined>, stdout: { write(t: string): unknown }, stderr: { write(t: string): unknown, isTTY?: boolean }, withOptions?: (options: any) => void }} io  withOptions is called with the options before any file is read by a file thread (pivotkit-server's command.js)
 * @returns {Promise<number | null>}  an exit code, or null while it serves
 */
export async function run(argv, io) {
    try {
        if (argv.includes("--help") || argv.includes("-h")) {
            io.stdout.write(helpText());
            return 0;
        }
        if (argv.includes("--version") || argv.includes("-v")) {
            io.stdout.write(`pivotkit-mcp ${VERSION}\n`);
            return 0;
        }
        const { options, values, stateDir } = await optionsFrom(argv, io.env);
        io.withOptions?.(options);
        if (values["check-config"]) {
            const [{ checkConfig }, { discover }] = await Promise.all([import("pivotkit-server"), import("pivotkit-server/internal")]);
            // the issuer is asked only where it is used: over HTTP
            const { text, problems } = await checkConfig(options, { http: Boolean(values.http), env: io.env, ...(values.http ? { discover, stateDir } : {}) });
            io.stdout.write(text);
            return problems ? 1 : 0;
        }
        if (values.http) {
            const { listen } = await import("./http.js");
            const server = await listen(options, { env: io.env, stderr: io.stderr, stateDir });
            stopOnSignals(server, { log: server.context.log, stderr: io.stderr });
            return null;
        }
        const context = await createMcpContext(options, { showPaths: true, stderr: io.stderr, env: io.env });
        if ((options.auth?.mode ?? "none") !== "none" || options.http?.host || options.http?.port) {
            // stdio takes no credentials and listens nowhere (the authorization spec: from the environment)
            context.log.warn("auth and http settings do nothing over stdio; add --http to serve HTTP");
        }
        const { serveStdio } = await import("@modelcontextprotocol/server/stdio");
        context.log.started({ version: VERSION, transport: "stdio", sources: context.registry.ids().length, files: context.registry.allow.length > 0, output: Boolean(context.output), ...startFields(options, context.registry, context.log, { http: false }) });
        void context.countAutoValues();
        serveStdio((ctx) => context.server(ctx), { legacy: "serve", onerror: (e) => context.log.error(e, { where: "stdio" }) });
        // the client is gone, and serveStdio answers nothing more: calls that run are finished, so their
        // reports are still written; the turn in between lets a call that just came in start
        const end = () => setImmediate(async () => {
            await context.calls.none();
            endProcess(0);
        });
        process.stdin.once("end", end);
        // a client that no longer reads: serveStdio then stops reading too, so stdin never ends
        process.stdout.once("error", end);
        return null;
    } catch (e) {
        const text = e instanceof ConfigError ? e.message : `could not start: ${String(e?.message ?? e).slice(0, 300)}`;
        // an error before the log exists: a JSON line where the log is asked to be JSON
        const line = argv.includes("--check-config") ? null : startErrorLine(startFormatOf(argv, io.env, io.stderr), text, { service: "pivotkit-mcp", version: VERSION, code: e instanceof ConfigError ? "CONFIG" : "START" });
        io.stderr.write(line ?? `pivotkit-mcp: ${text}\n`);
        return 2;
    }
}
