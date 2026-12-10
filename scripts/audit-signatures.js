// npm audit signatures, tried again when npm cannot read the registry's answer (FETCH_ERROR): the
// registry sometimes answers an attestation request with text that is no JSON, at times for minutes
// (#1225). Up to five tries, the pause doubling from 15 s (15, 30, 60, 120 s: under four minutes, so
// the test job stays inside its 15-minute limit). Any other failure, a signature that does not verify
// above all, fails at once.
// A Cloudflare edge in front of registry.npmjs.org can keep such an answer ("OK" as text) for a year,
// and a runner routed to that edge gets it on every try (#814, npm/cli#10368). So after five unread
// answers the check runs once more against registry.npmjs.com: the same registry under another name,
// with its own cache entries. It verifies the same signatures and attestations; only its signing
// keys come from that registry directly instead of through TUF. CI and the release both run this
// script, so the release takes that path too after five unread answers. Remove the fallback once
// npm/cli#10368 is fixed on the registry's side.
// PIVOTKIT_AUDIT_PAUSE_MS sets the first pause (tests/audit-signatures.test.js).
import { spawnSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const TRIES = 5;
const FIRST_PAUSE_MS = Number(process.env.PIVOTKIT_AUDIT_PAUSE_MS) || 15_000;
const UNCACHED_NAME = "https://registry.npmjs.com/";

/** One run of npm audit signatures with `extra` arguments, its output passed on. */
function audit(extra = []) {
    const run = spawnSync("npm", ["audit", "signatures", ...extra], { encoding: "utf8", shell: process.platform === "win32" });
    if (run.error) console.error(`npm audit signatures could not start: ${run.error.message}`);
    process.stdout.write(run.stdout ?? "");
    process.stderr.write(run.stderr ?? "");
    return { status: run.status ?? 1, unread: /\bFETCH_ERROR\b/.test(`${run.stdout}${run.stderr}`) };
}

for (let attempt = 1; ; attempt++) {
    const run = audit();
    if (run.status === 0 || !run.unread) process.exit(run.status);
    if (attempt === TRIES) {
        console.error(`npm audit signatures: the registry's answer could not be read in ${TRIES} tries; checking once more against ${UNCACHED_NAME}`);
        process.exit(audit([`--registry=${UNCACHED_NAME}`]).status);
    }
    const pause = FIRST_PAUSE_MS * 2 ** (attempt - 1);
    console.error(`npm audit signatures: the registry's answer could not be read (try ${attempt} of ${TRIES}); trying again in ${pause / 1000} s`);
    await sleep(pause);
}
