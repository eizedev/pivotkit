#!/usr/bin/env node
import { runCommand } from "pivotkit-server/internal";
import { run } from "../src/runner.js";

await runCommand(run, import.meta.url);
