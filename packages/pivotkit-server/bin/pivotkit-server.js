#!/usr/bin/env node
// pivotkit-server: the REST service, the MCP server and the command line in one (docs/reference/rest.md).
import { runCommand } from "../src/command.js";
import { run } from "../src/runner.js";

await runCommand(run, import.meta.url);
