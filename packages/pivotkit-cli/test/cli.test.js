// The CLI end to end, as a spawned process: exit codes, stdout and stderr, --json, stdin and stdout,
// files read and written the safe way, and what it refuses.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, symlinkSync, truncateSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { encodeViewLink } from "pivotkit-core/link";
import { BY_REGION, SALES_CSV, run, tempDir } from "./helpers.js";

/** A directory with sales.csv and view.json. */
function fixtureDir() {
    const dir = tempDir();
    writeFileSync(join(dir, "sales.csv"), SALES_CSV);
    writeFileSync(join(dir, "view.json"), JSON.stringify(BY_REGION));
    return dir;
}

test("help: pivotkit, a command's help and help <command>; an unknown command is a usage error with a hint", async () => {
    const top = await run([]);
    assert.equal(top.code, 0);
    for (const c of ["render", "validate", "describe", "completion", "help"]) assert.ok(top.stdout.includes(`  ${c} `), c);
    assert.match(top.stdout, /Exit codes: 0 done, 1 findings/);
    assert.match(top.stdout, /3 the sign-in has ended/);
    const render = await run(["render", "--help"]);
    assert.equal(render.code, 0);
    assert.match(render.stdout, /-o, --output <file>/);
    assert.match(render.stdout, /--now <date> .*\[env PIVOTKIT_NOW\]/);
    assert.equal((await run(["help", "render"])).stdout, render.stdout);
    const wrong = await run(["rendr"]);
    assert.equal(wrong.code, 2);
    assert.equal(wrong.stdout, "");
    assert.equal(wrong.stderr, 'pivotkit: unknown command "rendr"; did you mean render? run "pivotkit --help"\n');
    const flag = await run(["render", "--formt", "csv"]);
    assert.equal(flag.code, 2);
    assert.equal(flag.stderr, 'pivotkit: unknown option "--formt"; did you mean --format? run "pivotkit render --help"\n');
    // an option before the command: where it goes; the JSON names the command, not the option
    const early = await run(["--json", "sources"]);
    assert.equal(early.code, 2);
    const envelope = JSON.parse(early.stdout);
    assert.equal(envelope.command, "sources");
    assert.equal(envelope.error.message, '"--json" comes after the command: pivotkit sources --json; run "pivotkit --help"');
    assert.equal((await run(["--bogus"])).stderr, 'pivotkit: unknown option "--bogus"; run "pivotkit --help"\n');
    // Node's own parse error ends with a full stop: it goes before the "; run"
    const parseError = JSON.parse((await run(["render", "x.csv", "--title", "--json"])).stdout).error.message;
    assert.match(parseError, /--title/);
    assert.match(parseError, /[^.]; run "pivotkit render --help"$/);
    // a message of pivotkit's own that ends in "..." keeps it
    const suggestOnly = await run(["describe", "sales.csv", "--rows", "Region"], { cwd: fixtureDir() });
    assert.equal(suggestOnly.code, 2);
    assert.equal(suggestOnly.stderr, 'pivotkit: --rows acts with --suggest only: pivotkit describe <data> --suggest --rows ...; run "pivotkit describe --help"\n');
    // run as "pivotkit-server cli", the pointers name that
    const { main } = await import("../src/cli.js");
    const err = [];
    const io = { stdin: process.stdin, stdout: { write() {} }, stderr: { write: (t) => err.push(t) }, env: {}, cwd: process.cwd(), program: "pivotkit-server cli" };
    assert.equal(await main(["render", "--bogus"], io), 2);
    assert.equal(await main(["bogus"], io), 2);
    assert.deepEqual(err, ['pivotkit: unknown option "--bogus"; run "pivotkit-server cli render --help"\n', 'pivotkit: unknown command "bogus"; run "pivotkit-server cli --help"\n']);
});

test("--version names the CLI, pivotkit-report and pivotkit-core", async () => {
    const r = await run(["--version"]);
    assert.equal(r.code, 0);
    assert.match(r.stdout, /^pivotkit-cli \d+\.\d+\.\d+ \(pivotkit-report \d+\.\d+\.\d+, pivotkit-core \d+\.\d+\.\d+\)\n$/);
});

test("render to stdout: CSV of the view over the data, nothing else on stdout; info notes stay off stderr", async () => {
    const dir = fixtureDir();
    const r = await run(["render", "view.json", "--data", "sales.csv", "--format", "csv"], { cwd: dir });
    assert.equal(r.code, 0);
    // no byte order mark on stdout: the first header cell is "Region" for cut, diff or a CSV reader
    assert.equal(r.stdout, "Region,Sum of Units\r\nNorth,5\r\nSouth,4\r\nWest,5\r\nGrand Total,14\r\n");
    assert.equal(r.stderr, "");
});

test("render: a text column of month names comes in calendar order; a sort of the view's own wins (#1297)", async () => {
    const dir = tempDir();
    writeFileSync(join(dir, "months.csv"), "Month,Amount\nMar,3\nJan,1\nApr,4\nFeb,2\n");
    const view = (sort) => ({ format: "pivotkit-view", formatVersion: 2, view: { rows: ["Month"], values: [{ field: "Amount", agg: "sum" }], sort } });
    writeFileSync(join(dir, "calendar.json"), JSON.stringify(view([])));
    writeFileSync(join(dir, "az.json"), JSON.stringify(view([{ field: "Month", by: "label" }])));
    const months = async (file) => {
        const r = await run(["render", file, "--data", "months.csv", "-f", "csv"], { cwd: dir });
        assert.equal(r.code, 0, r.stderr);
        // the CSV's records (no quoted fields here): a header, the rows, then Grand Total
        const [header, ...records] = r.stdout.split("\r\n").filter(Boolean).map((line) => line.split(","));
        assert.deepEqual(header, ["Month", "Sum of Amount"]);
        assert.equal(records.at(-1)?.[0], "Grand Total");
        return records.slice(0, -1).map(([month]) => month);
    };
    assert.deepEqual(await months("calendar.json"), ["Jan", "Feb", "Mar", "Apr"]);
    assert.deepEqual(await months("az.json"), ["Apr", "Feb", "Jan", "Mar"]);
});

test("--bom: a CSV file of -o starts with a byte order mark for Excel, stdout not; on and off decide", async () => {
    const dir = fixtureDir();
    const bom = (bytes) => bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
    assert.equal((await run(["render", "view.json", "--data", "sales.csv", "-o", "auto.csv"], { cwd: dir })).code, 0);
    assert.ok(bom(readFileSync(join(dir, "auto.csv"))));
    assert.equal((await run(["render", "view.json", "--data", "sales.csv", "-o", "off.csv", "--bom", "off"], { cwd: dir })).code, 0);
    assert.ok(!bom(readFileSync(join(dir, "off.csv"))));
    assert.ok(bom((await run(["render", "view.json", "--data", "sales.csv", "-f", "csv", "--bom", "on"], { cwd: dir })).bytes));
});

test("--formula-guard: a ' before a formula in a CSV by default and with on, every text as it is with off", async () => {
    const dir = fixtureDir();
    writeFileSync(join(dir, "notes.csv"), "Note,N\r\n=1+1,1\r\n@anna,2\r\n");
    const render = (...flags) => run(["render", "notes.csv", "--rows", "Note", "--values", "sum:N", "-f", "csv", ...flags], { cwd: dir });
    const guarded = (await render()).stdout;
    assert.match(guarded, /\n'@anna,2\r\n'=1\+1,1\r\n/);
    assert.equal((await render("--formula-guard", "on")).stdout, guarded);
    assert.equal((await render("--formula-guard", "off")).stdout, guarded.replaceAll("'", ""));
    const wrong = await render("--formula-guard", "no");
    assert.equal(wrong.code, 2);
    assert.match(wrong.stderr, /--formula-guard/);
    const html = await run(["render", "notes.csv", "--rows", "Note", "--values", "sum:N", "-f", "html", "--formula-guard", "off"], { cwd: dir });
    assert.match(html.stderr, /--formula-guard does nothing in html \(only in csv\)/);
});

test("-o names the format by a known extension; another extension or none is a usage error, not HTML in a .pdf", async () => {
    const dir = fixtureDir();
    for (const [file, message] of [["report.pdf", /report\.pdf: \.pdf is no format pivotkit writes; give -f html, csv, json, xlsx, svg/], ["report", /report: no extension to take the format from/]]) {
        const r = await run(["render", "view.json", "--data", "sales.csv", "-o", file], { cwd: dir });
        assert.equal(r.code, 2, file);
        assert.match(r.stderr, message);
        assert.ok(!existsSync(join(dir, file)), file);
    }
    // -f decides whatever the extension; .htm is HTML
    assert.equal((await run(["render", "view.json", "--data", "sales.csv", "-o", "report.pdf", "-f", "html"], { cwd: dir })).code, 0);
    assert.equal((await run(["render", "view.json", "--data", "sales.csv", "-o", "page.htm"], { cwd: dir })).code, 0);
    assert.ok(readFileSync(join(dir, "page.htm"), "utf8").startsWith("<!doctype html>"));
});

test("an option that does nothing in the format is a warning (exit 1 with --strict); a device as -o says to leave it out", async () => {
    const dir = fixtureDir();
    const r = await run(["render", "view.json", "--data", "sales.csv", "-f", "csv", "--width", "800", "--title", "T"], { cwd: dir });
    assert.equal(r.code, 0);
    assert.match(r.stderr, /warning ignoredOption: --title does nothing in csv \(only in html, xlsx\)/);
    assert.match(r.stderr, /warning ignoredOption: --width does nothing in csv \(only in svg, html\)/);
    assert.equal((await run(["render", "view.json", "--data", "sales.csv", "-f", "csv", "--width", "800", "--strict"], { cwd: dir })).code, 1);
    // a device: /dev/null, on Windows the name NUL in any directory
    const device = await run(["render", "view.json", "--data", "sales.csv", "-f", "csv", "-o", process.platform === "win32" ? "NUL" : "/dev/null"], { cwd: dir });
    assert.equal(device.code, 2);
    assert.match(device.stderr, /(null|NUL): exists and is a device or another special file; not replaced; to write to stdout, leave out -o/);
});

test("--locale, --time-zone and --now are checked by every command, and name the variable they came from", async () => {
    const dir = fixtureDir();
    for (const command of [["render", "view.json", "--data", "sales.csv", "-f", "csv"], ["validate", "view.json", "--data", "sales.csv"], ["describe", "sales.csv"]]) {
        const env = await run(command, { cwd: dir, env: { PIVOTKIT_NOW: "garbage" } });
        assert.equal(env.code, 2, command[0]);
        assert.match(env.stderr, /--now "garbage" is not a date .* \(from PIVOTKIT_NOW\)/, command[0]);
        const flag = await run([...command, "--locale", "not_a_locale"], { cwd: dir });
        assert.equal(flag.code, 2, command[0]);
        assert.match(flag.stderr, /--locale "not_a_locale" is not a locale tag/);
        assert.ok(!flag.stderr.includes("options.locale") && !flag.stderr.includes("from PIVOTKIT"));
        // well-formed, but no locale this runtime knows: Intl would take the machine's (#552)
        const unknown = await run([...command, "--locale", "xx-XX"], { cwd: dir });
        assert.equal(unknown.code, 2, command[0]);
        assert.match(unknown.stderr, /--locale "xx-XX" is not a locale tag/);
        const zone = await run([...command, "--time-zone", "Mars/Olympus"], { cwd: dir });
        assert.equal(zone.code, 2, command[0]);
        assert.match(zone.stderr, /--time-zone "Mars\/Olympus" is not a time zone/);
    }
});

test("stdin: the view or the data, not both; data from stdin needs its format", async () => {
    const dir = fixtureDir();
    const view = await run(["render", "-", "--data", "sales.csv", "-f", "json"], { cwd: dir, input: JSON.stringify(BY_REGION) });
    assert.equal(view.code, 0);
    assert.equal(JSON.parse(view.stdout).rows.at(-1).values[0], 14);
    const data = await run(["render", "view.json", "--data", "-", "--data-format", "csv", "-f", "csv"], { cwd: dir, input: SALES_CSV });
    assert.equal(data.code, 0);
    assert.ok(data.stdout.includes("Grand Total,14"));
    for (const format of ["tsv", "txt"]) {
        const tabs = await run(["render", "view.json", "--data", "-", "--data-format", format, "-f", "csv"], { cwd: dir, input: SALES_CSV.replaceAll(",", "\t") });
        assert.equal(tabs.code, 0, tabs.stderr);
        assert.ok(tabs.stdout.includes("Grand Total,14"), format);
    }
    const noFormat = await run(["render", "view.json", "--data", "-"], { cwd: dir, input: SALES_CSV });
    assert.equal(noFormat.code, 2);
    assert.match(noFormat.stderr, /--data - needs --data-format csv, tsv, txt, json or xlsx/);
    const both = await run(["render", "-", "--data", "-", "--data-format", "csv"], { cwd: dir, input: "{}" });
    assert.equal(both.code, 2);
    assert.match(both.stderr, /only one input can come from stdin/);
});

test("-o: the format from the extension, a file replaced whole, --json with the output's facts", async () => {
    const dir = fixtureDir();
    writeFileSync(join(dir, "out.html"), "old content that is much longer than nothing ".repeat(1000));
    const r = await run(["render", "view.json", "--data", "sales.csv", "-o", "out.html", "--json", "--now", "2026-11-13"], { cwd: dir });
    assert.equal(r.code, 0);
    const result = JSON.parse(r.stdout);
    assert.deepEqual(result.output, { file: "out.html", format: "html", mediaType: "text/html;charset=utf-8", bytes: statSync(join(dir, "out.html")).size });
    assert.deepEqual([result.ok, result.exitCode, result.command], [true, 0, "render"]);
    assert.ok(result.findings.every((f) => f.severity === "info"));
    const html = readFileSync(join(dir, "out.html"), "utf8");
    assert.ok(html.startsWith("<!doctype html>") && html.includes("<h1>By region</h1>") && !html.includes("old content"));
    // no temporary file is left next to it
    assert.deepEqual(readdirSync(dir).sort(), ["out.html", "sales.csv", "view.json"]);
    const noFile = await run(["render", "view.json", "--data", "sales.csv", "--json"], { cwd: dir });
    assert.equal(noFile.code, 2);
    assert.equal(JSON.parse(noFile.stdout).error.code, "JSON_NEEDS_OUTPUT");
});

test("exit 1: an error in the view writes nothing; --lenient writes it and still exits 1; --strict counts warnings", async () => {
    const dir = fixtureDir();
    const bad = JSON.stringify({ rows: ["Regoin"], values: [{ field: "Units", agg: "sum" }] });
    const r = await run(["render", bad, "--data", "sales.csv", "-o", "out.csv"], { cwd: dir });
    assert.equal(r.code, 1);
    // a field the data does not have leads, with the hint; the unknownField behind it is in --json
    assert.match(r.stderr, /^error dataMismatch: sales\.csv does not have the fields the view uses$/m);
    assert.match(r.stderr, /^ {2}missing: "Regoin" \(did you mean "Region"\?\)$/m);
    const json = JSON.parse((await run(["render", bad, "--data", "sales.csv", "-o", "out.csv", "--json"], { cwd: dir })).stdout);
    assert.equal(json.findings.find((f) => f.code === "unknownField").suggestion, "Region");
    assert.match(r.stderr, /nothing written/);
    assert.ok(!existsSync(join(dir, "out.csv")));
    const lenient = await run(["render", bad, "--data", "sales.csv", "-o", "out.csv", "--lenient"], { cwd: dir });
    assert.equal(lenient.code, 1);
    assert.ok(readFileSync(join(dir, "out.csv"), "utf8").includes("Grand Total"));
    // a key this version does not know is a warning: exit 0, with --strict exit 1
    const warn = JSON.stringify({ rows: ["Region"], values: [{ field: "Units", agg: "sum", colour: "red" }] });
    const loose = await run(["validate", warn, "--data", "sales.csv", "--json"], { cwd: dir });
    assert.equal(loose.code, 0);
    assert.equal(JSON.parse(loose.stdout).findings.find((f) => f.severity === "warning").code, "unknownKey");
    const strict = await run(["validate", warn, "--data", "sales.csv", "--strict"], { cwd: dir });
    assert.equal(strict.code, 1);
    // render with --strict and a warning only: the note names --strict, not errors the view does not have
    const strictRender = await run(["render", warn, "--data", "sales.csv", "-o", "out2.csv", "--strict"], { cwd: dir });
    assert.equal(strictRender.code, 1);
    assert.match(strictRender.stderr, /nothing written: --strict counts the view's warnings as errors\./);
    assert.doesNotMatch(strictRender.stderr, /the view has errors/);
});

test("exit 2 for two inputs where one would be left out: a view next to --link, data next to --data in describe", async () => {
    const dir = fixtureDir();
    const link = `https://example.test/report#pivot=${encodeViewLink(BY_REGION)}`;
    const both = await run(["render", "view.json", "--link", link, "--data", "sales.csv", "-o", "x.csv", "--json"], { cwd: dir });
    assert.equal(both.code, 2);
    assert.equal(JSON.parse(both.stdout).error.code, "VIEW_AND_LINK");
    writeFileSync(join(dir, "other.csv"), "Region,Units\nNorth,1\n");
    const twice = await run(["describe", "sales.csv", "--data", "other.csv", "--json"], { cwd: dir });
    assert.equal(twice.code, 2);
    assert.equal(JSON.parse(twice.stdout).error.code, "DATA_TWICE");
});

test("exit 2 with the kind in --json: usage, a missing file, a limit, a bad template", async () => {
    const dir = fixtureDir();
    const kind = async (args) => {
        const r = await run([...args, "--json"], { cwd: dir });
        const out = JSON.parse(r.stdout);
        assert.equal(r.code, 2, args.join(" "));
        assert.equal(out.exitCode, 2);
        return [out.error.kind, out.error.code];
    };
    assert.deepEqual(await kind(["validate", "view.json"]), ["usage", "MISSING_DATA"]);
    assert.deepEqual(await kind(["validate", "nope.json", "--data", "sales.csv"]), ["io", "NOT_FOUND"]);
    assert.deepEqual(await kind(["validate", "view.json", "--data", "sales.csv", "--limit", "rows=2"]), ["limit", "LIMIT_EXCEEDED"]);
    assert.deepEqual(await kind(["validate", "view.json", "--data", "sales.csv", "--limit", "rowz=2"]), ["usage", "UNKNOWN_LIMIT"]);
    writeFileSync(join(dir, "t.html"), '<a href="{{source}}">x</a>');
    assert.deepEqual(await kind(["render", "view.json", "--data", "sales.csv", "--template", "t.html", "-o", "r.html"]), ["template", "attribute"]);
    assert.deepEqual(await kind(["render", "view.json", "--data", "sales.csv", "--format", "pdf", "-o", "r.pdf"]), ["usage", "BAD_VALUE"]);
});

test("a file over fileBytes is refused before it is read (a sparse file of 101 MiB)", async () => {
    const dir = fixtureDir();
    writeFileSync(join(dir, "huge.csv"), "");
    truncateSync(join(dir, "huge.csv"), 101 * 1024 * 1024);
    const started = Date.now();
    const r = await run(["describe", "huge.csv"], { cwd: dir });
    assert.equal(r.code, 2);
    assert.match(r.stderr, /huge\.csv: 105,906,176 bytes exceed the limit of 104,857,600 \(limits\.fileBytes\)/);
    assert.ok(Date.now() - started < 10_000); // wall time: event latency (a child process)
});

test("--allow-dir is a hard limit: a link out of it, .. and an output outside are refused; inside works", async () => {
    const root = tempDir();
    const inside = join(root, "inside");
    const outside = join(root, "outside");
    mkdirSync(inside);
    mkdirSync(outside);
    writeFileSync(join(inside, "sales.csv"), SALES_CSV);
    writeFileSync(join(inside, "view.json"), JSON.stringify(BY_REGION));
    writeFileSync(join(outside, "secret.csv"), "Secret\nTOP-SECRET-VALUE\n");
    symlinkSync(join(outside, "secret.csv"), join(inside, "link.csv"));
    const allow = ["--allow-dir", inside];
    const ok = await run(["render", "view.json", "--data", "sales.csv", "-o", "out.csv", ...allow], { cwd: inside });
    assert.equal(ok.code, 0);
    for (const [args, what] of [[["describe", "link.csv"], "link.csv"], [["describe", "../outside/secret.csv"], "secret.csv"], [["render", "view.json", "--data", "sales.csv", "-o", "../outside/out.csv"], "out.csv"]]) {
        const r = await run([...args, ...allow], { cwd: inside });
        assert.equal(r.code, 2, args.join(" "));
        // the allowed directories are named by their base names, as every path in a message
        assert.match(r.stderr, new RegExp(`${what.replace(".", "\\.")}: outside the allowed directories \\(--allow-dir inside\\)`));
        assert.ok(!r.stderr.includes("TOP-SECRET") && !r.stdout.includes("TOP-SECRET"));
    }
    assert.ok(!existsSync(join(outside, "out.csv")));
    // a name that starts with ".." is a name inside the directory, not a way out of it
    writeFileSync(join(inside, "..data.csv"), SALES_CSV);
    assert.equal((await run(["describe", "..data.csv", ...allow], { cwd: inside })).code, 0);
    // without --allow-dir the user's own rights apply: the link is followed
    assert.equal((await run(["describe", "link.csv"], { cwd: inside })).code, 0);
});

test("only regular files: a FIFO is refused without waiting for a writer, a directory as data, a link as output", async () => {
    const dir = fixtureDir();
    // Windows has no FIFO in the file system (named pipes live under \\.\pipe\)
    if (process.platform !== "win32") {
        execFileSync("mkfifo", [join(dir, "pipe.csv")]);
        const fifo = await run(["describe", "pipe.csv"], { cwd: dir, timeout: 10_000 });
        assert.equal(fifo.code, 2);
        assert.match(fifo.stderr, /pipe\.csv: not a regular file/);
    }
    mkdirSync(join(dir, "folder.csv"));
    const folder = await run(["describe", "folder.csv"], { cwd: dir });
    assert.equal(folder.code, 2);
    assert.match(folder.stderr, /folder\.csv: not a regular file/);
    writeFileSync(join(dir, "target.txt"), "keep me");
    symlinkSync(join(dir, "target.txt"), join(dir, "link.csv"));
    const link = await run(["render", "view.json", "--data", "sales.csv", "-o", "link.csv"], { cwd: dir });
    assert.equal(link.code, 2);
    assert.match(link.stderr, /link\.csv: exists and is a symbolic link; not replaced/);
    assert.equal(readFileSync(join(dir, "target.txt"), "utf8"), "keep me");
    const toFolder = await run(["render", "view.json", "--data", "sales.csv", "-o", "folder.csv"], { cwd: dir });
    assert.equal(toFolder.code, 2);
    assert.match(toFolder.stderr, /folder\.csv: exists and is a directory; not replaced/);
    // a long name: the temporary file next to it still fits a file name's 255 bytes
    const long = `${"ä".repeat(120)}.csv`;
    const longRun = await run(["render", "view.json", "--data", "sales.csv", "-o", long], { cwd: dir });
    assert.equal(longRun.code, 0, longRun.stderr);
    assert.ok(existsSync(join(dir, long)));
});

test("no file content in a message: a broken view, data that cannot be read, a hostile field name cleaned", async () => {
    const dir = fixtureDir();
    writeFileSync(join(dir, "broken.json"), '{ "rows": ["SECRET-IN-VIEW" ');
    const view = await run(["validate", "broken.json", "--data", "sales.csv"], { cwd: dir });
    assert.equal(view.code, 1);
    assert.match(view.stderr, /not a view: not valid JSON/);
    assert.ok(!view.stderr.includes("SECRET"));
    writeFileSync(join(dir, "bad.json"), '[{"a": "SECRET-IN-DATA"');
    const data = await run(["describe", "bad.json", "--as", "data"], { cwd: dir });
    assert.equal(data.code, 2);
    assert.ok(!data.stderr.includes("SECRET"), data.stderr);
    writeFileSync(join(dir, "ansi.csv"), "Re\u001b]8;;https://x\u0007gion\u001b[31m,Units\nNorth,1\n");
    const ansi = await run(["validate", JSON.stringify({ rows: ["Nope\u001b[2J"] }), "--data", "ansi.csv"], { cwd: dir });
    assert.equal(ansi.code, 1);
    // eslint-disable-next-line no-control-regex
    assert.ok(!/[\u0000-\u0008\u000b-\u001f]/.test(ansi.stderr), JSON.stringify(ansi.stderr));
});

test("describe: data shows names, types and counts, values only with --items; a view needs its data", async () => {
    const dir = fixtureDir();
    const plain = await run(["describe", "sales.csv", "--json"], { cwd: dir });
    assert.equal(plain.code, 0);
    const out = JSON.parse(plain.stdout);
    assert.equal(out.kind, "data");
    const region = out.description.fields.find((f) => f.name === "Region");
    assert.deepEqual([region.type, region.distinct, region.items], ["string", 3, []]);
    const units = out.description.fields.find((f) => f.name === "Units");
    assert.equal(units.min, undefined);
    assert.ok(!plain.stdout.includes("North"));
    const items = JSON.parse((await run(["describe", "sales.csv", "--json", "--items", "2"], { cwd: dir })).stdout);
    assert.deepEqual(items.description.fields.find((f) => f.name === "Region").items, ["North", "South"]);
    const view = await run(["describe", "view.json"], { cwd: dir });
    assert.equal(view.code, 2);
    assert.match(view.stderr, /needs its data/);
    const withData = await run(["describe", "view.json", "--data", "sales.csv"], { cwd: dir });
    assert.equal(withData.code, 0);
    assert.equal(withData.stdout, "By region: sum of Units by Region\n");
    // a JSON file of rows is data; a view read as data has no table
    writeFileSync(join(dir, "rows.json"), JSON.stringify([{ a: 1, b: "x" }, { a: 2, b: "y" }]));
    assert.equal(JSON.parse((await run(["describe", "rows.json", "--json"], { cwd: dir })).stdout).kind, "data");
    const forced = JSON.parse((await run(["describe", "view.json", "--as", "data", "--json"], { cwd: dir })).stdout);
    assert.deepEqual([forced.exitCode, forced.error.code], [2, "NO_TABLE"]);
});

test("PIVOTKIT_NOW gives the default of --now: a relative filter keeps other rows; the option wins", async () => {
    const dir = fixtureDir();
    const view = JSON.stringify({ rows: ["Region"], values: [{ field: "Units", agg: "sum" }], filters: [{ field: "Date", type: "relative", unit: "month", count: 3 }] });
    const nov = await run(["render", view, "--data", "sales.csv", "-f", "csv"], { cwd: dir, env: { PIVOTKIT_NOW: "2026-11-13" } });
    assert.ok(nov.stdout.includes("South,4") && nov.stdout.includes("North,2") && !nov.stdout.includes("West"));
    const flag = await run(["render", view, "--data", "sales.csv", "-f", "csv", "--now", "2025-08-01"], { cwd: dir, env: { PIVOTKIT_NOW: "2026-11-13" } });
    assert.ok(flag.stdout.includes("West,5") && !flag.stdout.includes("South"));
});

test("--link reads the view from a pivotkit link; an XLSX goes to a file, never to stdout of a terminal", async () => {
    const dir = fixtureDir();
    const link = `https://example.com/report#pivot=${encodeViewLink(BY_REGION.view)}`;
    const r = await run(["render", "--link", link, "--data", "sales.csv", "-f", "csv"], { cwd: dir });
    assert.equal(r.code, 0);
    assert.ok(r.stdout.includes("Grand Total,14"));
    const xlsx = await run(["render", "view.json", "--data", "sales.csv", "-o", "out.xlsx"], { cwd: dir });
    assert.equal(xlsx.code, 0);
    assert.deepEqual([...readFileSync(join(dir, "out.xlsx")).subarray(0, 2)], [0x50, 0x4b]);
});

test("XLSX data: a workbook is read with pivotkit-xlsx; unpacking more than the limit is refused before it is unpacked", async () => {
    const { makeXlsx } = await import("../../pivotkit-xlsx/test/make-xlsx.js");
    const dir = fixtureDir();
    const rows = [["Region", "Units"], ...Array.from({ length: 2_000 }, (_, i) => [i % 2 ? "North" : "South", 1])];
    writeFileSync(join(dir, "sales.xlsx"), makeXlsx({ sheets: [{ name: "Sales", rows }] }));
    const ok = await run(["render", "view.json", "--data", "sales.xlsx", "-f", "csv"], { cwd: dir });
    assert.equal(ok.code, 0, ok.stderr);
    assert.ok(ok.stdout.includes("Grand Total,2000"));
    const bomb = await run(["render", "view.json", "--data", "sales.xlsx", "-o", "out.csv", "--limit", "unpackedBytes=20000", "--json"], { cwd: dir });
    assert.equal(bomb.code, 2);
    assert.equal(JSON.parse(bomb.stdout).error.kind, "limit");
    assert.equal(JSON.parse(bomb.stdout).error.code, "LIMIT_EXCEEDED");
});

test("a view file's field types decide how a CSV column is read: text that looks like a number stays text", async () => {
    const dir = tempDir();
    // product codes of text, as a host's data had them; a CSV cannot say so, the view file can
    writeFileSync(join(dir, "data.csv"), "Code,Units\n1e3,3\n2e3,4\n2e3,5\n");
    const file = { format: "pivotkit-view", formatVersion: 2, name: "Units per code", source: { fields: [{ name: "code", type: "string" }, { name: "Units", type: "number" }] }, view: { rows: ["Code"], values: [{ field: "Units", agg: "sum" }] } };
    writeFileSync(join(dir, "view.pivotkit.json"), JSON.stringify(file));
    const r = await run(["render", "view.pivotkit.json", "--data", "data.csv", "-f", "csv", "--strict", "--json", "-o", "out.csv"], { cwd: dir });
    assert.equal(r.code, 0, r.stdout);
    assert.equal(readFileSync(join(dir, "out.csv"), "utf8").replace(/^\uFEFF/, ""), "Code,Sum of Units\r\n1e3,3\r\n2e3,9\r\nGrand Total,12\r\n");
    // said in --json as an info finding, so a script sees why the column was read so
    const note = JSON.parse(r.stdout).findings.find((f) => f.code === "typeFromView");
    assert.equal(note?.severity, "info");
    assert.match(note.message, /Code/);
    // validate reads the data the same way
    assert.equal((await run(["validate", "view.pivotkit.json", "--data", "data.csv", "--strict"], { cwd: dir })).code, 0);
    // without the types the codes are the numbers 1000 and 2000
    delete file.source;
    writeFileSync(join(dir, "plain.json"), JSON.stringify(file));
    const plain = await run(["render", "plain.json", "--data", "data.csv", "-f", "csv", "--strict"], { cwd: dir });
    assert.equal(plain.stdout, "Code,Sum of Units\r\n1000,3\r\n2000,9\r\nGrand Total,12\r\n");
});

test("a view file's type that the data's values do not fit is not applied: a warning, the column as read", async () => {
    const dir = tempDir();
    // a view file made for other data: its "Units" are numbers, these are words
    writeFileSync(join(dir, "data.csv"), "Region,Units\nNorth,many\nSouth,few\n");
    const file = { format: "pivotkit-view", formatVersion: 2, name: "Count", source: { fields: [{ name: "Region", type: "string" }, { name: "Units", type: "number" }] }, view: { rows: ["Units"], values: [{ field: "Region", agg: "count" }] } };
    writeFileSync(join(dir, "view.pivotkit.json"), JSON.stringify(file));
    const r = await run(["render", "view.pivotkit.json", "--data", "data.csv", "-f", "csv", "--json", "-o", "out.csv"], { cwd: dir });
    assert.equal(r.code, 0, r.stdout);
    const warning = JSON.parse(r.stdout).findings.find((f) => f.code === "typeFromViewFailed");
    assert.equal(warning?.severity, "warning");
    assert.match(warning.message, /"Units".*number.*many/);
    // of a long value the message shows its start only
    writeFileSync(join(dir, "long.csv"), "Region,Units\nNorth,a value that is confidential\n");
    const long = await run(["render", "view.pivotkit.json", "--data", "long.csv", "-f", "csv", "--json", "-o", "long-out.csv"], { cwd: dir });
    assert.match(long.stdout, /its value \\"a value that is conf…\\" \(row 1\)/);
    assert.ok(!long.stdout.includes("confidential"));
    // the values stay: never blanked by a type that does not fit
    assert.match(readFileSync(join(dir, "out.csv"), "utf8"), /many,1/);
    assert.equal((await run(["render", "view.pivotkit.json", "--data", "data.csv", "-f", "csv", "--strict"], { cwd: dir })).code, 1);
});

test("render: a chart view as xlsx warns that the workbook holds the table; --strict exits 1 for it (#360)", async () => {
    const dir = fixtureDir();
    writeFileSync(join(dir, "chart.json"), JSON.stringify({ ...BY_REGION, view: { ...BY_REGION.view, display: "chart", chart: { type: "line" } } }));
    const r = await run(["render", "chart.json", "--data", "sales.csv", "-o", "chart.xlsx"], { cwd: dir });
    assert.equal(r.code, 0, r.stderr);
    assert.match(r.stderr, /warning chartNotInXlsx: The workbook holds the table\. The chart is in html or svg\./);
    assert.ok(existsSync(join(dir, "chart.xlsx")));
    const strict = await run(["render", "chart.json", "--data", "sales.csv", "-o", "strict.xlsx", "--strict"], { cwd: dir });
    assert.equal(strict.code, 1, strict.stderr);
    assert.match(strict.stderr, /chartNotInXlsx/);
    // the table view: no warning
    const table = await run(["render", "view.json", "--data", "sales.csv", "-o", "table.xlsx"], { cwd: dir });
    assert.equal(table.code, 0);
    assert.doesNotMatch(table.stderr, /chartNotInXlsx/);
});

test("render: a text Excel cannot hold warns that it was cut; --strict exits 1 and writes nothing; csv has it whole (#1563)", async () => {
    const dir = tempDir();
    writeFileSync(join(dir, "orders.csv"), `Order\n${Array.from({ length: 5_000 }, (_, i) => `ORD-${i + 100_000}`).join("\n")}\n`);
    const layout = ["render", "orders.csv", "--values", "listUnique:Order"];
    const r = await run([...layout, "-o", "list.xlsx"], { cwd: dir });
    assert.equal(r.code, 0, r.stderr);
    assert.match(r.stderr, /warning cellsCut: 1 cell was cut to 32,767 characters, Excel's limit \(first: B2\)\. The whole text is in csv\./);
    const strict = await run([...layout, "-o", "strict.xlsx", "--strict"], { cwd: dir });
    assert.equal(strict.code, 1, strict.stderr);
    assert.match(strict.stderr, /cellsCut/);
    assert.ok(!existsSync(join(dir, "strict.xlsx")));
    const csv = await run([...layout, "-o", "list.csv", "--strict"], { cwd: dir });
    assert.equal(csv.code, 0, csv.stderr);
    assert.equal(readFileSync(join(dir, "list.csv"), "utf8").match(/ORD-\d{6}/g)?.length, 5_000);
});

test("render --numbers shown warns about the values it writes as 0 that are not 0 (#662)", async () => {
    const dir = tempDir();
    writeFileSync(join(dir, "t.csv"), "Region,Sales\nNorth,0.001\nEast,0.002\nSouth,2.5\n");
    const layout = ["render", "t.csv", "--rows", "Region", "--values", "sum:Sales"];
    for (const format of ["csv", "json"]) {
        const shown = await run([...layout, "-f", format, "--numbers", "shown"], { cwd: dir });
        assert.equal(shown.code, 0, shown.stderr);
        assert.match(shown.stderr, /shownZeros: 2 non-zero values round to 0/);
        const full = await run([...layout, "-f", format, "--numbers", "full"], { cwd: dir });
        assert.equal(full.code, 0, full.stderr);
        assert.doesNotMatch(full.stderr, /shownZeros/);
    }
    const strict = await run([...layout, "--strict", "--numbers", "shown", "-o", "strict.csv", "--json"], { cwd: dir });
    assert.equal(strict.code, 1, strict.stdout);
    assert.equal(JSON.parse(strict.stdout).findings.find((f) => f.code === "shownZeros")?.severity, "warning");
    assert.ok(!existsSync(join(dir, "strict.csv")));
    writeFileSync(join(dir, "one.csv"), "Region,Sales\nNorth,0.001\nSouth,2.5\n");
    const one = await run(["render", "one.csv", "--rows", "Region", "--values", "sum:Sales", "-f", "csv", "--numbers", "shown"], { cwd: dir });
    assert.equal(one.code, 0, one.stderr);
    assert.match(one.stderr, /shownZeros: 1 non-zero value rounds to 0/);
});

test("render --numbers shown applies exportText to the CSV even when the count uses a longer JSON text", async () => {
    const input = "Region,Sales\nNorth,0.001\nSouth,2\n";
    const csv = ["render", "--data", "-", "--data-format", "csv", "--rows", "Region", "--values", "sum:Sales", "-f", "csv", "--numbers", "shown"];
    const fits = await run([...csv, "--limit", "exportText=45"], { input });
    assert.equal(fits.code, 0, fits.stderr);
    assert.match(fits.stdout, /North,0\r?\n/);
    assert.match(fits.stderr, /shownZeros/);
    const over = await run([...csv, "--limit", "exportText=10"], { input });
    assert.equal(over.code, 2);
    assert.match(over.stderr, /limits\.exportText/);
    assert.equal(over.stdout, "");
});

test("render --numbers shown|full and --flat-header: csv and json as a server writes them (#553)", async () => {
    const dir = tempDir();
    writeFileSync(join(dir, "t.csv"), "Region,Channel,Sales\nNorth,Web,0.1\nNorth,Web,0.2\nNorth,Shop,1.23456\nSouth,Web,2.5\n");
    const layout = ["render", "t.csv", "--rows", "Region", "--cols", "Channel", "--values", "sum:Sales"];
    // without the flags: full precision and a header row per column field
    const full = await run([...layout, "-f", "csv"], { cwd: dir });
    assert.equal(full.code, 0, full.stderr);
    const lines = (text) => text.replace(/\r\n/g, "\n");
    assert.equal(lines(full.stdout), "Channel,Shop,Web,Grand Total\nRegion,Sum of Sales,,\nNorth,1.23456,0.3,1.53456\nSouth,,2.5,2.5\nGrand Total,1.23456,2.8,4.03456\n");
    assert.equal((await run([...layout, "-f", "csv", "--numbers", "full"], { cwd: dir })).stdout, full.stdout);
    // the decimals the view shows, and one header row
    const shown = await run([...layout, "-f", "csv", "--numbers", "shown", "--flat-header"], { cwd: dir });
    assert.equal(shown.code, 0, shown.stderr);
    assert.equal(lines(shown.stdout), "Region,Shop,Web,Grand Total\nNorth,1.23,0.3,1.53\nSouth,,2.5,2.5\nGrand Total,1.23,2.8,4.03\n");
    // json rounds too; it has one shape, so --flat-header does nothing there and says so
    const json = await run([...layout, "-f", "json", "--numbers", "shown", "--flat-header"], { cwd: dir });
    assert.equal(json.code, 0, json.stderr);
    assert.deepEqual(JSON.parse(json.stdout).rows[0].values, [1.23, 0.3, 1.53]);
    assert.match(json.stderr, /--flat-header does nothing in json \(only in csv\)/);
    const html = await run([...layout, "-f", "html", "--numbers", "shown"], { cwd: dir });
    assert.match(html.stderr, /--numbers does nothing in html \(only in csv, json\)/);
    // a value that is none of the choices is a usage error
    const bad = await run([...layout, "-f", "csv", "--numbers", "rounded"], { cwd: dir });
    assert.equal(bad.code, 2);
    assert.match(bad.stderr, /--numbers/);
    // the help names both
    const help = await run(["render", "--help"]);
    assert.match(help.stdout, /--numbers <how>/);
    assert.match(help.stdout, /--flat-header/);
});
