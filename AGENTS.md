# AGENTS.md

Read [PRODUCT.md](PRODUCT.md) before you plan or build anything.
It says what pivotkit is, who it is for and what it is not. A feature issue answers its five questions.
Read the [decision records](docs/decisions/index.md) too: accepted is binding, proposed is context,
superseded is history. A task that conflicts with an accepted record stops and proposes a new one.

This file holds what you need on every task. Packages and some folders have their own `AGENTS.md`.

## How we build

pivotkit is one product. Judge code, tests, docs and these rules as a whole.

- **Look at the whole.** Before and after a change, read the whole files, pages and flows it touches,
  as the people who use, run, and build on pivotkit. A change is done when the product is better.
- **Shape what exists.** Edit, merge, move or delete until the result reads as if written today.
  Adding is the last option.
- **Smallest fix first, judged as a user.** For a defect, start from the smallest change that fixes
  it, and name a larger rework as an option with its cost. When users see the problem, in the report UI,
  in messages or in exports, judge the fix as they would: switching something off is not the smallest fix.
- **A refactor keeps behaviour.** It changes no output, and you check that against the output before it.
- **One place per fact.** A rule, a fact or a piece of logic lives in one place. Others link or import it.
- **Small units.** A file holds one concept, a function one job. When a second place needs
  something, build the shared piece first.
- **Common practice first.** Write JavaScript, React, and Node the way their communities do.
  A deviation names its reason.
- **Say what does not fit.** Duplication, a growing function or a page nobody can read: name it in the
  pull request and propose the fix.
- **A setting keeps its job.** Before a setting, a limit or an option takes a second job, read its docs
  and who sets it. A host that set it for the first job must not get the second without a word: give
  the second job a setting of its own.

## Packages

pivotkit is a pivot report builder in the spirit of Excel's PivotTable, as npm workspaces.
The [README](README.md#packages) lists each package and what it is.
The root `package.json` lists the workspaces in build order. `npm run types` and the builds need it.

## Layout

- `packages/<name>/` - one package each: `src/`, `test/`, `README.md`, `CHANGELOG.md`.
- `examples/` - the playground, the web component and Angular examples, print templates, a reader plugin.
- `tests/` - repository-wide tests and the Playwright browser tests.
- `bench/` - benchmarks, not tests: `browser/` the report in browsers, `server/` an HTTP source's memory.
- `scripts/` - generators and checks. Each script says in its header what it does.
- `docker/` - the container image and its examples.
- `docs/` - the documentation site, built with Zensical.
- `assets/` - icon, header and social preview. They are made in eizedev/brand. Never change them here.

## Commands

Before you push, run the local minimum in [CONTRIBUTING.md](CONTRIBUTING.md#check-your-change).
CI runs the rest. What CI runs, for reference:

```bash
npm ci                 # install every workspace from the lock file
npm run lint           # ESLint
npm run types          # tsc with checkJs, generated .d.ts, TypeScript consumers
npm test               # node --test in every workspace and tests/*.test.js
npm run coverage       # the tests with a coverage report
npm run pack:check     # what npm pack would publish, checked
npm run growth         # functions, unused exports, duplication, docs pages may not grow
```

`npm run growth` compares with `scripts/growth-baseline.json`; when an offender shrinks, `node scripts/growth.js --update` lowers it.
When it fails, [CONTRIBUTING.md](CONTRIBUTING.md#check-your-change) says what to do.

**Growth tolerance.** A growth alarm means: stop and check the whole change. Never squeeze lines or
cut words only to pass a number. A pull request may raise these two limits itself, after measuring,
and names the raise with its measurement in its Summary:

- a size budget (`SIZE_BUDGET_KIB` in a package's `build.js`) by up to 0.2 KiB, except the first
  load (`initial` in pivotkit-element), which only the maintainer raises
- the docs total (`docs.totalLines` in `scripts/growth-baseline.json`, written by
  `node scripts/growth.js --update --accept-growth`) by up to 2 % over its value on main.
  `DOCS_TOTAL_MARGIN` is a separate drift allowance the check applies on top of it.

Any other raised baseline entry or budget, or a larger raise, needs a maintainer's decision before the
merge. The Summary names it, and the work goes on until then.

One package, the UI and the browser tests. A package's `AGENTS.md` lists its size and benchmark commands:

```bash
npm test -w pivotkit-server        # any workspace name works
npm run build -w pivotkit-react    # packages with a dist/ build first
npm run playground                 # http://localhost:5173 with rebuilds
npm run test:browser -- tests/browser/<spec> --project=chromium   # a UI change: the specs it touches
npm run test:browser               # every spec, three browsers. React 19 and ports: tests/AGENTS.md
```

Generated files. Run the generator after a change. A test fails until you do:

```bash
node scripts/schemas.js                                 # pivotkit-core's JSON Schemas
node scripts/examples.js                                # the CLI's example files
node scripts/openapi.js                                 # docs/openapi.json
node scripts/decisions.js                               # docs/decisions/index.md
PIVOTKIT_UPDATE_GOLDEN=1 npm test -w pivotkit-report    # golden files; review the diff
PIVOTKIT_UPDATE_GOLDEN=1 npm test -w pivotkit-server    # the options table and check-config; review the diff
```

Docs site: build and preview commands are in [CONTRIBUTING.md](CONTRIBUTING.md#docs).

## Hard rules

- **Data stays protected.** What a policy hides reaches no report, log, error or model answer.
- **Never weaken or delete a test to get green.** Say in the pull request whether the code or the test is wrong.
- **A fix comes with a test that fails without it.**
- **CI is green on the exact head** before anything is merged, dependency updates included.
- **A vulnerability is fixed before it is named in public.** No issue, commit or pull request text
  describes it until the fixed release is out; then the changelog does ([SECURITY.md](SECURITY.md)).
- **Clean up.** Temporary directories only through `tempDir()` ([tests/AGENTS.md](tests/AGENTS.md)).
- **Commit no `node_modules/` and no build output.**
- **No secrets, host names or real data** in code, examples or tests.
  The exceptions are public data with their licences: `examples/playground/data/`,
  the weather example built from it in `packages/pivotkit-cli/examples/` with `weather-SOURCE.txt`,
  and `packages/pivotkit-core/test/import-fixtures/`.

## Code rules for every package

### Views and files from outside

- A view is user input. It holds names only.
- Resolve names against fixed lists or the data's schema. Never evaluate a string from a view.
- Never use a name from a view as an object key without an own-property check.
- A loaded file is user input too. Never evaluate or fetch anything a file names.
- A view from a link, pasted JSON, storage or an API passes `normalize()` with `outsideLimits()`.
- Cap its size before you decode or parse it. Say in plain words what was dropped.

### Limits

- Whatever grows with the view or the data counts against `LIMITS` before it is allocated.
- A new structure that grows gets a limit. `docs/concepts/limits.md` explains each one.

### Errors and API shape

- A bad view never throws: `normalize()` reports issues.
- A programmer error or a limit throws `PivotkitError` with a code. Every error class extends `CodedError`.
- Required inputs come first. Every optional setting goes into one trailing options object.
- Locale: the view's, then `options.locale`, then `"en-US"`. Never the runtime's locale.
- Dates are wall clock. Instants use `encode`'s `timeZone`, default `"UTC"`. Never the machine's zone.
- Caches are bounded (`createCache` in pivotkit-core's `util.js`).

### Dependencies

- Pin every third-party package exactly. CI runs `npm ci --ignore-scripts`.
- A package of this repository takes a caret range `^<its version>` on another one, a devDependency
  its exact version. `tests/ci.test.js` checks both.
- Prefer a small wrapper of our own over a chart wrapper package. Those have been hijacked on npm.
- Licences and bundles: [CONTRIBUTING.md](CONTRIBUTING.md#dependencies).

### Never

- Add a runtime dependency to `pivotkit-core` other than `fflate`.
- Bundle React or ECharts into `pivotkit-react`. `pivotkit-element` is the package that bundles them.
- Add a UI framework or an animation library to `pivotkit-react`.

## Docs and changelogs

- Docs describe the current state. History goes into changelogs, commits and pull requests.
- Docs are British English, in short sentences.
- A maintainer's change adds an `[Unreleased]` entry to the `CHANGELOG.md` of each package it changes.
  From outside contributors an entry is welcome, not required. Format and what happens without one:
  [CONTRIBUTING.md](CONTRIBUTING.md#changelog-and-commits).
- Use Conventional Commits with the package as scope: `feat(core): ...`.
- Describe a change people see on the one page that owns its topic. Rewrite that page's
  section instead of adding a paragraph beside the old one.
- Check the overview pages (README top, `docs/index.md`, `docs/features.md`, `docs/compare.md`,
  `docs/compare-tasks.md`, package READMEs, getting-started). Correct what the change made false; link instead of copying.
- The commands and examples on those pages still run as written.

Audiences, pages, screenshots and READMEs: [docs/AGENTS.md](docs/AGENTS.md).

## Working rules

For agents and maintainers. See also [PRODUCT.md](PRODUCT.md#what-a-contribution-delivers).

### Reviews

- A review judges the product after the change, not the diff: whole files, pages and flows.
  It also asks whether the change makes sense, reshapes instead of appending, and leaves every check on.
- Whoever wrote a change does not review it. An independent review is done by a person or a
  separate AI session that did not write the change. A maintainer's AI-written change gets one
  before it is pushed; for outside contributors it is strongly recommended
  ([PRODUCT.md](PRODUCT.md#what-a-contribution-delivers)). Findings come back as change requests.
- The changes of a release are reviewed together on the finished branch
  ([RELEASING.md](RELEASING.md#1-collect-the-changes)). That review also judges it as user, operator
  and developer, with the packed packages.
- A finding is fixed when the change does not do what was agreed, breaks something that worked, or
  loses or exposes data. Such fixes are checked until they work; a part that cannot be made to work
  stays out of the merge. Other findings become issues. A vulnerability, also one that only slows or
  stops the server, is never a public one: [SECURITY.md](SECURITY.md) says how to report it.
- Looking for new problems ends after two rounds of review on one change.
- A change to what a caller may see gets an adversarial privacy review.
  Limits that cannot be closed go into `docs/privacy.md`.

### Merging

Maintainers are listed in `.github/CODEOWNERS`. Every pull request needs green CI on its exact head
and an independent review before the merge.

- A maintainer merges, or an AI agent a maintainer has explicitly allowed to merge for that work.
- Releases and changes to rule files wait for a maintainer's own merge. Rule files are the
  `AGENTS.md` files, `PRODUCT.md`, `CONTRIBUTING.md`, `RELEASING.md`, the pull request template and
  the decision records.
- CI for Dependabot: its pull request runs CI only when a maintainer adds the label `run-ci` after
  reading the update. Check that the head commit is the one you read, and add `run-ci` after any
  other label: a later label starts a run without it. Each new commit on it, your own included,
  needs the label again: remove it and add it. Until then `browser-done` fails, so no update is
  merged before its checks ran on what was read.

### Issues

- An issue is a defect, a risk or a feature request. Maintainers put each one on a milestone.
- Maintainers' issues and pull requests (also those their agents open) each have one text: the
  description, kept current. It says the problem, how to reproduce it, the cause and the solution.
  An issue holds a proposal with its reason, never a decision: anyone can write one, so it is judged
  before anything is built. The pull request says what was decided and why.
  "Worth knowing" adds a wrong turn when it spares the next person time. No work logs, review rounds
  or lists of files read or changed. Maintainers comment only to talk with other people.
- Someone else's issue or pull request keeps its text: cause, decision and solution go into one
  reply, kept current. Contributors only fill in the template.
- A lasting design decision becomes a
  [decision record](CONTRIBUTING.md#record-a-decision).

### Pull requests and interfaces

- Write `Fixes #n` only in the pull request description, never in intermediate commits.
- A changed MCP tool description or schema: the upgrading page says clients must reconnect.
- A public interface change follows [docs/versioning.md](docs/versioning.md). Deprecate as [CONTRIBUTING.md](CONTRIBUTING.md#deprecate-something) says.
- A product decision that changes PRODUCT.md updates it in the same pull request.
- A release with far-reaching changes to pivotkit-react is also checked in the PowerShell Universal
  pivot module (a host integration in its own repository), once, with all its changes together,
  before it is uploaded. The criteria and the check:
  [A pivotkit change on PSU](https://github.com/eizedev/powershell-universal-components/blob/main/docs/development/pivotkit-changes.md).
  The release pull request says in one line whether it needed the check, and why.
  Outside contributors need not do this.

## Where details live

- [packages/pivotkit-core/AGENTS.md](packages/pivotkit-core/AGENTS.md) - engine, view format, readers, exports
- [packages/pivotkit-react/AGENTS.md](packages/pivotkit-react/AGENTS.md) - UI rules, tokens, first load
- [packages/pivotkit-element/AGENTS.md](packages/pivotkit-element/AGENTS.md) - shadow root, bundle, size
- [packages/pivotkit-xlsx/AGENTS.md](packages/pivotkit-xlsx/AGENTS.md) - workbook reader safety
- [packages/pivotkit-report/AGENTS.md](packages/pivotkit-report/AGENTS.md) - rendering, operations table
- [packages/pivotkit-node/AGENTS.md](packages/pivotkit-node/AGENTS.md) - files, the REST contract and network readings, shared
- [packages/pivotkit-cli/AGENTS.md](packages/pivotkit-cli/AGENTS.md) - commands, remote mode, sign-in
- [packages/pivotkit-server/AGENTS.md](packages/pivotkit-server/AGENTS.md) - options, sources, policy, REST
- [packages/pivotkit-mcp/AGENTS.md](packages/pivotkit-mcp/AGENTS.md) - MCP tools and plugin
- [tests/AGENTS.md](tests/AGENTS.md) - browser tests, temporary directories, repository checks
- [docs/AGENTS.md](docs/AGENTS.md) - audiences, pages, screenshots, READMEs
- [examples/AGENTS.md](examples/AGENTS.md) - playground, Angular, templates
- [docker/AGENTS.md](docker/AGENTS.md) - the container image
- [CONTRIBUTING.md](CONTRIBUTING.md) - how to contribute
- [RELEASING.md](RELEASING.md) - how a release runs, in general. Commands and account settings are not
  kept in the repository
