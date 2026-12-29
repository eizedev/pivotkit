# Contributing

Thanks for helping.

- Bug reports and concrete feature requests go into [issues](https://github.com/eizedev/pivotkit/issues).
- Questions and ideas go into [discussions](https://github.com/eizedev/pivotkit/discussions).
- Security reports go privately, see [SECURITY.md](SECURITY.md).
- Everyone follows the [Code of Conduct](CODE_OF_CONDUCT.md).

## Before you start

- Read [PRODUCT.md](PRODUCT.md). It says what pivotkit is and what a pull request delivers.
- A new feature answers PRODUCT.md's five questions in its issue.
- [AGENTS.md](AGENTS.md) holds the layout, the commands and the code rules.
  Packages have their own `AGENTS.md` with details. AI assistants read them on their own.

## Set up

You need Node.js 24 or later.

```bash
npm ci
npx playwright install   # once, for the browser tests
```

## Make a change

1. Fork the repository.
2. Create a branch named after the change's Conventional Commits type: `feat/...`, `fix/...`, `docs/...` and so on.
3. Write the test first for a fix. Watch it fail, then fix the code.
4. Run the checks below.
5. Update the docs. A changelog entry is welcome (see below).
6. Open a pull request.

## Check your change

Every change:

```bash
npm run lint
npm run types
npm test -w <package>   # the package you changed; CI runs every package and tests/
npm run growth
```

`npm run growth` checks that functions, unused exports, duplicated code and docs pages do not grow;
the header of `scripts/growth.js` explains each check. A small raise of a size budget or the docs
total is within the [growth tolerance](AGENTS.md#commands) and yours to make. If it fails otherwise:

- on a function or docs page that is already in `scripts/growth-baseline.json` under the same file
  and name, also when your change made it bigger, or on the total of all docs pages beyond the
  tolerance: name it in the pull request's Summary with why it grew, for example
  "growth fails on the known entry `LevelMenu`: ...". The red check is expected, and the maintainer decides before the merge. CI skips
  the later steps of that job, so run `npm test` and `npm run types` locally and say so.
- because an entry shrank: run `node scripts/growth.js --update` and commit the baseline.
- on anything else (a new entry, duplicated code, a renamed or moved function): that one is yours
  to fix.

Then, depending on what you changed:

| You changed | Also run |
| --- | --- |
| the engine | `npm run bench -w pivotkit-core`, compare with the baseline in `docs/reference/core.md` |
| the UI | the browser specs it touches (below), and look at `npm run playground` in light and dark, wide and narrow |
| the web component | `npm run size -w pivotkit-element` and the examples in `examples/` |
| a reader | tests on real files, see `packages/pivotkit-core/test/import-fixtures/SOURCES.md` |
| pivotkit-xlsx | `npm run size -w pivotkit-xlsx` and `npm run bench -w pivotkit-xlsx` |
| the HTML report's look | `npx playwright test tests/browser/report-` |
| the XLSX export | open an exported `.xlsx` in Excel or LibreOffice |
| a package's files, exports or `package.json` | `npm run pack:check` |

Locally, run the browser specs your change touches, in Chromium. After the push, CI runs every
package's tests and the node, cli and server tests on Windows and macOS; once the unit tests pass,
every spec in Chromium, unless the change touches only docs, Markdown or the Angular example. The
check `browser-done` sums them up: it passes when they passed or were not needed. Main
runs them in Firefox and WebKit too, with the same exception; when a pull request needs that before
the merge, a maintainer adds the label `full-browser`, which starts CI again. Run more locally only
to reproduce a CI job that failed:

```bash
npm run test:browser -- tests/browser/<spec> --project=chromium   # builds the playground, then the spec
npm run test:browser                                              # every spec, three browsers
```

The package's `AGENTS.md` lists its commands and what its tests cover.

## Tests

- The [hard rules](AGENTS.md#hard-rules) on tests apply: a fix with a test that fails without it,
  no test weakened or deleted, files on disk only in a `tempDir()`.
- If a test fails, the code or the test is wrong. Say which in the pull request.
- A test checks what people see or get: the visible result, with data shaped like real data, driven
  as a person drives it (mouse and keyboard in a browser test). It checks values and types, not the
  wording of a message.
- UI logic lives in plain `.js` modules, tested with `node --test`.
- What needs a browser is a Playwright test in `tests/browser/`.
  It fails on any console error or warning.

## Docs

Describe what people see on the [documentation site](https://pivotkit.eize.dev/). Its pages are in `docs/`.

The rules for overview pages are in [AGENTS.md](AGENTS.md#docs-and-changelogs), those for pages and screenshots in [docs/AGENTS.md](docs/AGENTS.md).

Preview the site:

```bash
npm run docs:demo
curl -fsSo docs/assets/site.css https://raw.githubusercontent.com/eizedev/brand/<commit>/docs-site/site.css
curl -fsSo docs/assets/image-zoom.js https://raw.githubusercontent.com/eizedev/brand/<commit>/docs-site/image-zoom.js
curl -fsSo overrides/partials/copyright.html https://raw.githubusercontent.com/eizedev/brand/<commit>/docs-site/partials/copyright.html
uvx zensical@<version> serve
```

After `uvx zensical@<version> build --strict`, `node scripts/check-readme-links.js site` checks that README links resolve.

- Take `<commit>` from the line `uses: eizedev/brand/docs-site@<commit>` in `.github/workflows/docs.yml`.
  CI builds the site with that commit of the design.
- Take `<version>` from `docs-site/requirements.txt` of eizedev/brand at that commit.
- CI runs `zensical build --strict`.

## Changelog and commits

- Add an entry under `[Unreleased]` in the `CHANGELOG.md` of each package you changed. It is welcome,
  not required: if it is missing, the maintainer adds it before the merge. This includes the entries
  a deprecation or a break needs.
- Once your pull request is open, end your entry with it and your name, after any issue link:
  `([#123](https://github.com/eizedev/pivotkit/pull/123), thanks @you)`. If you leave it out, the
  maintainer adds it. Each release also thanks its contributors by name, including those whose change
  has no entry.
- Use Conventional Commits with the package as scope: `feat(core): ...`, `fix(react): ...`.

## Pull request

- Link the issue. Write `Fixes #n` in the description, not in commit messages.
- Say what you tested.
- An independent review before you open the pull request is strongly recommended.
  [PRODUCT.md](PRODUCT.md#what-a-contribution-delivers) says why; [AGENTS.md](AGENTS.md#reviews)
  has the reviews a change gets and who merges it.

## Dependencies

- Check the licence of every library you add. It must be permissive and free for companies.
  The one exception: the devDependency `sharp` writes the README's GIF (`scripts/docs-clips.js`) and
  brings libvips, prebuilt under LGPL-3.0-or-later. It runs only where the clips are recorded and is
  never shipped with a package.
- Check that it is maintained: its last release, whether its repository is archived, whether npm
  marks it deprecated, and whether a successor is announced. Maintainers check the same for every
  dependency in each release round ([RELEASING.md](RELEASING.md#2-prepare-one-pull-request)).
- Pins and the ranges between this repository's packages follow [AGENTS.md](AGENTS.md#dependencies).
  What pivotkit-core may depend on is in AGENTS.md's [Never](AGENTS.md#never) list.
  [Versioning](docs/versioning.md) says what a caret range admits in 0.x.

### Bundles

- `pivotkit-element` and `pivotkit-xlsx` bundle their dependencies.
  Their licences land in `dist/THIRD_PARTY_LICENSES.txt` by themselves.
- React 19 for the browser tests has its own install and lock file in `tests/react19/`.

## Deprecate something

[docs/versioning.md](docs/versioning.md) has the policy. In 0.x, every break is marked
**Breaking** in the changelog, and the upgrading page lists the next release's breaks with what to do. From 1.0.0, nothing public goes away without a deprecation first.

A pull request that deprecates something delivers:

- the next free id `PK-DEP-NNNN` from the register on the versioning page
- a warning at run time when code uses the old form. It names the id and the replacement
- for the services, a `check-config` line that names the id
- where possible, the old form keeps working. pivotkit turns it into the new one
- a test that uses the old form and checks the warning and the result
- the register entry, a row on the upgrading page, and a changelog entry with the id (welcome, see
  [Changelog and commits](#changelog-and-commits))

The removal waits for the next major release.

## Record a decision

A lasting decision gets a record in `docs/decisions/`. Reversible choices with little impact do not.

1. Copy the layout of an existing record: front matter with `title`, `description`, `status` and
   `date`, then the sections of MADR's minimal template. `date` is the day the record was accepted,
   or the day it was proposed.
2. Take the next free number. Link the issue or pull request the decision comes from.
3. Write "reason not recorded" where no source gives the reason. Never guess one.
4. Run `node scripts/decisions.js`. It writes the index. `tests/decisions.test.js` checks both.

A record stays `proposed` while its behaviour is not on main. The pull request that merges the
behaviour sets it to `accepted` and sets the date.

An accepted record is not edited. The one exception is a link to a record that amends it.

To replace a decision, write a new record. Set the old one to `status: superseded` with
`superseded_by: <new file>`, and link both ways.

To change only part of a decision, write an amendment. Link the earlier record and say which
cases change and what still applies. [0026](docs/decisions/0026-patch-releases-keep-the-minor-on-the-upgrading-page.md)
and [0031](docs/decisions/0031-a-release-of-some-packages-keeps-the-others-sections.md) both amend
[0018](docs/decisions/0018-upgrading-page-for-the-newest-release.md). It stays `accepted` and
links to both amendments. Each amendment links back to 0018.

## Adding to the engine

Programs such as [Pagestone](https://github.com/eizedev/pagestone) use `pivotkit-core` without
the interface. They call `encode` and `normalize` to prepare the data and view, `computePivot` to
calculate the result and `toGrid` to lay it out for printing. Even a change to the order of month
names can change a printed table. If the same data and view give a different result, say what
changed in the pull request. The maintainer makes sure that the core changelog says so.

A new aggregator, filter type or view key is one table entry plus its tests.
See [Adding a view feature](packages/pivotkit-core/AGENTS.md#adding-a-view-feature).

## Releasing

Maintainers release. See [RELEASING.md](RELEASING.md).
