/*
 * --check-config: what the server would expose with these options, for the operator to read before a
 * client connects. The options are checked as the start checks them; each concern says what it found
 * in its section (check/<name>.js, in check/index.js SECTIONS' order), and check/format.js puts it on
 * the page: the verdict and the counts first, then every PROBLEM, then the sections. Source files are
 * read once for their column names and statistics, never to show a value.
 */

import { validateOptions } from "./config.js";
import { planState, unusedTokenText } from "./state.js";
import { createRegistry } from "./registry.js";
import { SECTIONS, runSections, upgradingUrlOf } from "./check/index.js";
import { docsOf } from "./options/branding.js";
import { render } from "./check/format.js";

/**
 * What the server would expose with these options. The options are checked first as createContext
 * checks them (validateOptions): what it refuses throws the same ConfigError here.
 * @param {import("./config.js").ServerOptions} given
 * @param {{ http?: boolean, env?: Record<string, string | undefined>, name?: string, tokenEnv?: string, stateDir?: string | null, rest?: boolean, mcp?: boolean, discover?: (issuer: string, rules: import("./issuer.js").IssuerRules, how: { signal: AbortSignal }) => Promise<unknown>, sections?: ReadonlyArray<{ name: string, section: import("./check/index.js").Section }>, viewerFiles?: Parameters<typeof import("./viewer/assets.js").viewerAssets>[0], docsDir?: string }} [runtime]  http: an HTTP server is planned (default false); env: the environment secrets are read from; name: the name the first line starts with (default "pivotkit-mcp"); tokenEnv: the one static token's variable; stateDir: the state directory (state.js), whose defaults apply over HTTP; rest: the REST service is served too; mcp: the MCP server is (default true); discover: loads an issuer's metadata (the runners pass auth.js discover; without it no issuer is asked); sections: the sections (default check/index.js SECTIONS; tests); viewerFiles: other directories of the viewer page's files (viewer/assets.js viewerAssets; tests); docsDir: another directory of the documentation's pages (docs.js; tests)
 * @returns {Promise<{ text: string, problems: number, warnings: number, stops: number }>}  problems: what keeps the server from starting (stops) or a source or feature from working; warnings: what to look at
 */
export async function checkConfig(given, { http = false, env = {}, name = "pivotkit-mcp", tokenEnv = "PIVOTKIT_MCP_TOKEN", stateDir = null, rest = false, mcp = true, discover, sections = SECTIONS, viewerFiles, docsDir } = {}) {
    validateOptions(given);
    // over HTTP the start's defaults of the state directory, as serve resolves them (nothing is made)
    const state = http ? planState(given, { env, host: given.http?.host ?? "127.0.0.1", tokenEnv, stateDir }) : null;
    const options = state?.options ?? given;
    const registry = await createRegistry(options);
    const runtime = { http, env, name, tokenEnv, rest, mcp, discover, viewerFiles, docsDir, state, unusedToken: http ? unusedTokenText(given, options, env, tokenEnv) : null, columns: new Map(), everyColumn: null };
    const said = await runSections(sections, options, registry, runtime);
    return render(name, said.sections, said.upgrade, upgradingUrlOf(docsOf(options)));
}
