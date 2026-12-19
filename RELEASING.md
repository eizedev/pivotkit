# Releasing

Only maintainers release. This page is their checklist.

The release workflow (`.github/workflows/release.yml`) stages each package on npm.
A maintainer approves the staged version with two-factor authentication. Then it goes live.

## Publish order

Release packages in this order. It follows their run-time dependencies. The tags are pushed
together ([step 3](#3-tag)); the order is the one in which their versions are staged and approved
on npm, since each `build` job waits for the packages it depends on.

1. `pivotkit-core` - no pivotkit dependency
2. `pivotkit-xlsx` - core
3. `pivotkit-report` - core
4. `pivotkit-react` - core, report
5. `pivotkit-element` - bundles core, react and report as devDependencies
6. `pivotkit-node` - core, report, xlsx
7. `pivotkit-cli` - core, node, report, xlsx
8. `pivotkit-server` - core, node, report, xlsx, element as an optional peer (the viewer page),
   and cli by name
9. `pivotkit-mcp` - report, server

- pivotkit-cli and pivotkit-server import `pivotkit-node/files` and `pivotkit-node/rest`.
  Release pivotkit-node before them when it changed.
  Before you release either, give its first version the [one-time setup](#one-time-setup).
- When pivotkit-node's minor moves, release pivotkit-cli and pivotkit-server in the same round.
- pivotkit-server imports `pivotkit-report/operations`. Release it before when it changed.
- Release pivotkit-mcp after pivotkit-server whenever pivotkit-server changed.
- pivotkit-server loads pivotkit-cli for its `cli` command, and pivotkit-mcp, by name.
  It depends on neither, so there is no cycle. Its tests use both as devDependencies.
- When pivotkit-core's minor moves, release every package that depends on it.
  Do this even without changes of their own.
  In 0.x a caret range admits one minor only, so a host would otherwise get two copies.
- `tests/ci.test.js` requires every range to be the version in this repository.

## Each release

### 1. Walk through the docs

- `npm pack` every package.
- Install the tarballs in fresh projects.
- Follow each getting-started page and the CLI's "Try it" exactly as written.
- Fix what does not run.
- Have someone who did not write it review the whole documentation against the release: READMEs, package READMEs, the docs site and the changelogs.
- Take the docs screenshots again: `npm run docs:screenshots`. Then `node scripts/screenshot-changes.js`
  counts the pictures that changed. It names those that changed only within its pixel tolerance: `git restore` them.
  Look at each changed picture. A UI change it shows may need words on its page too.
  Take them on the machine that took the committed ones: other fonts change every picture.
  The changed pictures go into the release pull request.
- Between releases, `.github/workflows/screenshots.yml` keeps one issue open on pictures that differ
  from their baseline: the commit that last took them after the newest release tag, else the tag.
  A listed picture stays listed, also across releases, until a commit after its baseline takes it again.
  An entry whose baseline git cannot find stays listed until someone edits the issue's body.
  The issue closes when none is left.
- Read each commit `node scripts/clips-drift.js` lists, then run `node scripts/clips-drift.js --checked`.
  Record a clip again only when the way the report works changed in what it shows: a different drag
  and drop, export buttons in another place, views created or shown differently, chart choices moved
  into another level, a new layout. A changed text, file name or colour is no reason. The clips show
  in under a minute what pivotkit does and how it feels; the docs and screenshots carry the details.
  Each recording stays in the history for good, about 12 MB for the tour's GIF and video. To record
  one: `npm run build:playground && CLIPS=<name> node scripts/docs-clips.js`, then watch it.

### 2. Prepare one pull request

- Move the `[Unreleased]` entries of `packages/<package>/CHANGELOG.md` under the new version and date.
- On the upgrading page, rename "In the next release":
  - A minor release: "From 0.x to 0.y". Remove the sections of the minor release before; their
    breaks stay in the changelogs.
  - A patch release: "From 0.y.z to 0.y.(z+1)". Remove nothing: the sections of the current minor
    release stay until the next minor release.
  - When not all packages move, the heading names those that do: "pivotkit-server and pivotkit-mcp:
    from 0.11 to 0.12". Remove only the sections of the packages that move: a minor release of
    pivotkit-server keeps the sections of pivotkit-react and pivotkit-element. Packages on different
    version lines get a section each. The check reads a section's packages from its heading.
    A heading without names counts for every package whose minor release before it leads to
    ([record 0031](docs/decisions/0031-a-release-of-some-packages-keeps-the-others-sections.md)).
  - The anchor names the version it starts from: "From 0.13 to 0.14" is `{ #from-0-13 }`,
    "From 0.13.0 to 0.13.1" is `{ #from-0-13-0 }`. When two sections start at the same version, the
    second one's anchor begins with its first package: `{ #pivotkit-react-from-0-13 }`.
  - Point the changelogs' `upgrading/#next` links in the released sections at that anchor.
- Set `version` in `packages/<package>/package.json`.
  Pick it by [docs/versioning.md](docs/versioning.md). From 1.0.0, only a major removes a deprecated thing.
- Update the caret range or devDependency of every package that uses it.
- Update `examples/reader-plugin/package.json` too. It takes pivotkit-core from npm.
- Update the statements that name the current version. `tests/ci.test.js` checks them:
  - the pivotkit row of `docs/compare.md`, version and date
  - the example's `generator` in `docs/reference/view-file.md`
  - the pivotkit-core minor pivotkit-xlsx needs, in `docs/reference/plugins.md`
  - pivotkit-server's full version in `docs/getting-started/server-in-5-minutes.md`:
    every image tag, the release tag `pivotkit-server@<version>` and `PIVOTKIT_VERSION`
  - the release tag `pivotkit-server@<version>` in `docs/getting-started/kubernetes.md`
  - the image tag of the docker line in `README.md`
  - the example version in `docker/compose*.example.yml` and `docker/kubernetes.example.yaml`
- Two more files carry a version. Their package's tests check them:
  - `docs/openapi.json`. Run `node scripts/openapi.js`.
  - `packages/pivotkit-mcp/.claude-plugin/plugin.json`
- Check the npm that `publish` pins: `NPM_VERSION` in `.github/workflows/release.yml` against
  `npm view npm dist-tags.latest`. When it is behind, raise it in this pull request: both values in
  one commit. `npm view npm@<version> dist.integrity` prints the integrity. Take it on a machine you
  trust, not in a CI run: CI compares against it and cannot check it. A new major of npm can change
  `npm stage`: read its release notes first.
- Check that every dependency is still maintained, as [CONTRIBUTING.md](CONTRIBUTING.md#dependencies)
  says for a new one. Name what you find in the pull request.
- Write the release summary for the maintainer: every user-visible change, with a screenshot where
  it shows. The maintainer reads it before the tag.
- Paste the checklist below into the pull request's description and tick it.
- CI checks the CHANGELOG sections and their `#next` links, the upgrading page's headings and unreleased dependencies
  (`scripts/check-release-pr.js`), and the versions, ranges and version statements (`tests/ci.test.js`).
- Merge the pull request.

```markdown
## Release checklist (RELEASING.md)

Before the merge:

- [ ] 1. Docs walked through with the packed packages
- [ ] 1. Docs reviewed by someone who did not write them
- [ ] 1. Screenshots taken again: <n> changed, each looked at
- [ ] 2. Upgrading page's text, dependencies maintained, npm pin, release summary

After the merge:

- [ ] 3. All tags of the round pushed right after the merge, one push each; one Release run per tag
- [ ] 4. Each package approved on npm
- [ ] 5. GitHub releases with contributors, then the round's discussion; entry pages looked at
- [ ] Image approved after pivotkit-server and pivotkit-mcp
```

### 3. Tag

- Tag the merge commit with annotated tags, one per package of the round:
  `git tag -a <package>@<version> -m "<package> <version>" <sha>`.
- Push all tags of the round right after the release pull request is merged, one push per tag,
  without waiting in between: `for t in <package>@<version> ...; do git push origin "$t"; done`.
  GitHub creates no event for tags when more than three are pushed at once, so a single push of a
  whole round starts no release runs. Check in Actions that each tag has its run of "Release".
- Push the pivotkit-server tag with the others: the docs site deploys on every push to main, and
  `docs/getting-started/server-in-5-minutes.md` and `docs/getting-started/kubernetes.md` link files at
  the tag `pivotkit-server@<version>`. Until the tag exists, those links fail.
- Each tag's `build` job waits (`scripts/release-wait.js`), up to 330 minutes in all, and says in its
  log what it waits for:
  - for the green CI run of the push to main for the tagged commit. A CI run that failed or was
    cancelled ends the wait: re-run that CI run, then the job.
  - until every package of this repository that it depends on is live on npm at the version in this
    commit, that is, until you approved it ([step 4](#4-approve-on-npm)). The log names the state of
    each one's release run.
- The wait fails at once when a dependency still has `[Unreleased]` entries in its CHANGELOG. It fails
  when the tag of a dependency it waits for is still not on the repository 15 minutes after the job
  began to wait for the dependencies. After the wait,
  `scripts/check-release.js --published` checks the dependencies once more.
- When the time runs out, the job says what is missing: approve that, then re-run the job.

### 4. Approve on npm

- The `build` job checks tag, version, main and CI.
- It packs the tarball right after the install. Then it runs lint, types and tests.
- Before the pack, only the compilers and bundlers run: tsc and the package's prepack (esbuild).
  The pack needs them.
- Lint, the tests and their dependencies run after the pack. They cannot change the tarball.
- It records the tarball's integrity right after the pack. `publish` refuses a tarball with another one.
- Between the install and the pack, the job runs `scripts/audit-signatures.js`, which runs
  `npm audit signatures`: the registry signatures and attestations of every installed package. CI
  runs it too. A signature that does not verify fails at once.
- When npm cannot read the registry's answer (`FETCH_ERROR`), the script tries again, up to five times.
  After five unread answers it checks once more against `https://registry.npmjs.com/`, the same
  registry under another name: a CDN edge can keep an unreadable answer for `registry.npmjs.org`
  ([#814](https://github.com/eizedev/pivotkit/issues/814), [npm/cli#10368](https://github.com/npm/cli/issues/10368)).
  The log then says "checking once more against https://registry.npmjs.com/".
- That last run verifies the same signatures and attestations. It reads the signing keys from that
  registry directly, not through TUF. If it passes, every signature verified, against keys read that way.
- Remove the fallback from the script once npm/cli#10368 is fixed.
- Before approving on npm, read `.github/workflows/release.yml` at the tag. That version ran.
- `publish` stages the tarball with provenance (`npm stage publish`).
- Provenance comes from the workflow's `--provenance`, not from `publishConfig`.
- Staging needs npm 11.15.0 or later. Trusted publishing needs Node 22.14.0 or later. The pinned npm
  states the Node versions it runs on in its `engines`; the `publish` job's `node-version` must meet them.
- `publish` runs the npm version that `NPM_VERSION` pins in `.github/workflows/release.yml`.
  It installs npm only from a tarball whose integrity matches `NPM_INTEGRITY` there.
- Raise npm as [step 2](#2-prepare-one-pull-request) says. Dependabot does not update the pin.
- The run's summary names the tarball and its integrity.
- To check the staged tarball itself, fetch it with `npm stage download <stage-id>`.
  `echo "sha512-$(openssl dgst -sha512 -binary <file> | openssl base64 -A)"` must print the summary's integrity.
- Check name, version and publisher. Then approve with two-factor authentication:

```bash
npm stage list <package>
npm stage approve <stage-id>   # or: npm stage reject <stage-id>
```

- You can also approve on npmjs.com, account settings, tab Staged Packages.
- No workflow token can approve. An unapproved version never goes live.
- After approval, `npm view <package>@<version> dist.integrity` shows the integrity from the summary.
- If nobody approves it, the `build` job of each tag that depends on it waits, then fails. The GitHub release waits too.
- Approve each package as soon as it is staged. A full round is five levels deep: core and element;
  xlsx and report; react and node; cli and server; mcp. Each level stages only after the one before
  is approved and its own build has run. The last package's job gives up 330 minutes after it began
  to wait.
- Approve pivotkit-server promptly, then pivotkit-mcp as soon as it is staged. Approve the
  image after both ([below](#the-container-image)).

### 5. GitHub release

- Publish a GitHub release for each tag. Its text: a short summary, a link to the CHANGELOG, and a
  section `## Contributors`.
- `## Contributors` thanks everyone whose pull request is in the release and who is neither a
  maintainer (`.github/CODEOWNERS`) nor a bot, also for tests, CI and docs that the CHANGELOG leaves
  out. One line per person: `@login: #n, #m. Thank you!`, or
  `@login made their first contribution: #n, #m. Thank you!` when they had no merged pull request
  here before (`gh pr list --author <login> --state merged`).
- Find them with `gh pr list --state merged --search "merged:>=<date of the round's previous tag>" --json number,author,files`.
  A package's release names the pull requests that touch it. Pull requests that touch no package
  (docs, CI, root tests) go into the round's last release, and the round's discussion names everyone.
- Announce the round in one discussion of its own, not on a package's release: a discussion made with
  `gh release create --discussion-category` takes that package's title. After the round's last
  release, create it in Announcements with the title `pivotkit <highest version in the round>`, such
  as `pivotkit x.y.z`. Its text sums up the round, links the release of every package in it
  and ends with `## Contributors` for everyone in the round. `gh` has no command for it; use the
  GraphQL API:

  ```sh
  gh api graphql -f query='{repository(owner:"eizedev",name:"pivotkit"){id discussionCategories(first:20){nodes{id name}}}}'
  gh api graphql -f query='mutation($r:ID!,$c:ID!,$t:String!,$b:String!){createDiscussion(input:{repositoryId:$r,categoryId:$c,title:$t,body:$b}){discussion{url}}}' \
    -f r=<repository id> -f c=<id of Announcements> -f t="pivotkit x.y.z" -F b=@round.md
  ```

- A release also publishes the documentation site (`.github/workflows/docs.yml`).
- Once it is published, look at the entry pages in light and dark, wide and at phone width: the
  README, the docs start page and the package READMEs on npm. Each image must show, in the theme it
  was made for. A problem here is fixed in the docs, or with a patch release.
- The site build uses the newest release tag on main, whichever release started it.
- To publish the site by hand: Actions, Docs site, Run workflow, input `tag`.
- The input `tag` may be any release tag, or `main` for a preview.

## The container image

`.github/workflows/image.yml` builds `ghcr.io/eizedev/pivotkit` on each `pivotkit-server@<version>` tag.

- Its `publish` job waits for a reviewer of the environment `ghcr`. Approved, it pushes the image
  to ghcr as `<version>`, for example `0.2.0`. Its last step moves `<major>.<minor>` (`0.2`) to the
  signed image only when the tag is the highest release of that minor version, and `latest` only
  when it is the highest pivotkit-server release. Both compare git tags, not published images: while
  the highest tag's image is not published (waiting for approval, rejected, failed), a lower patch
  does not move them. Approve or re-run the highest tag's `publish` job.
- Approve it after pivotkit-server and pivotkit-mcp are approved on npm. Else the image holds
  versions npm does not offer yet.
- Approved, it waits for the green CI run of the tagged commit, as the release's `build` job does.
- It builds for linux/amd64 and linux/arm64. Before the push, its `test` job builds and starts the
  image on a runner of each platform. The scan in `test` logs counts only and does not stop a
  release (`continue-on-error`).
- It attaches provenance and an SBOM and signs with cosign, keyless.
- Pull requests build, smoke-test and scan it on both platforms without pushing. A critical or high
  finding with a fix fails the pull request: raise the base digest in `docker/Dockerfile` by hand
  when Dependabot's cooldown would make it wait.
- The docs name the image by pivotkit-server's version.
- A new base image: Dependabot raises the digests in the `FROM` lines of `docker/Dockerfile`. By hand,
  update every `FROM` line; the build stages name the same image.
- The scan's Grype is pinned by version and SHA-256 in `.github/actions/scan-image/action.yml` and
  updated by hand.
- Weekly, the workflow scans the published `latest`. A critical or high finding with a fix, or a scan
  that did not finish, opens the issue "Weekly image scan failed" with the counts, or comments on the
  open one. Release pivotkit-server with the fixed base, then
  close the issue.

```bash
docker buildx imagetools inspect <image>:<tag>   # shows the index digest
```

## One-time setup

Done once. A new package needs steps 1 and 2 at its first release.
`npm view <package>` answers E404 when a package is not on npm yet.
All nine packages publish through staging: their trusted publishers have "Allow npm publish" unchecked.

1. Create the package on npm by hand with a placeholder version `0.0.0-stage`. It must not be the
   version in this repository: the release tag stages that one, and npm refuses a version twice.
   The placeholder is a folder of its own with a `package.json` (`name`, `"version": "0.0.0-stage"`,
   `"description": "Temporary package placeholder for staged publishing"`, `license`, `repository`
   with the package's `directory`) and a short README. In that folder:

   ```bash
   npm pack --pack-destination ..
   npm publish ../<package>-0.0.0-stage.tgz --access public --tag stage
   ```

   npm requires `--tag` for a prerelease version. On a first publish npm still points `latest` at the
   placeholder; the first approved release moves `latest` to the real version.

   Use an npm account with two-factor authentication.
2. On npm, add a trusted publisher to each package:
   - owner `eizedev`, repository `pivotkit`, workflow `release.yml`, environment `npm`
   - "Allow npm publish" unchecked and no dist-tag action. The workflow can then only stage.
   - A new trusted publisher expires unless it publishes within two days.
     Create it when the next release is ready.
   - Then set publishing access to "Require two-factor authentication and disallow tokens" on each package.
3. Create the environment `npm` without required reviewers. Deploy from tags `*@*` only.
4. Add a tag ruleset for `*@*`: only maintainers create, move or delete release tags.
5. Set the repository variable `NPM_RELEASE_ENABLED` to `true`.

For the container image:

1. Create the environment `ghcr` with required reviewers. Deploy from tags `pivotkit-server@*` only.
2. The first publishing run creates the package on GHCR.
3. Make it public. Check that this repository has write access in the "Manage Actions access" section.
4. Set the repository variable `IMAGE_RELEASE_ENABLED` to `true`.

## Why the setup looks like this

- No npm token is stored in GitHub.
- A version goes live only when a maintainer approves it on npm with two-factor authentication.
  The workflow can only stage, and only maintainers create release tags. So the environment `npm`
  has no reviewers: a second approval in GitHub would gate the same step again
  ([#1382](https://github.com/eizedev/pivotkit/issues/1382)).
- The `build` job has no publishing right. Only `publish` holds the OIDC token.
- Provenance attests the workflow and the commit. It does not prove `dist/` is unaltered.
- `publish` checks the tarball's integrity, and that its name and version match the tag.
- `publish` installs npm only from a tarball whose sha512 is committed in `release.yml`. Node comes from `setup-node`.
- No check compares a package's imports with the lowest core version its range admits.
  Exact ranges and `check-release.js` cover that instead.
- `npm run pack:check` shows what would be published. It fails while a package is `"private": true`.
