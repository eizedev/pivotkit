# Releasing

The maintainer releases. This page says what happens to a merged change on its way to npm and the
container image.

## Publish order

Packages go live in the order of their dependencies: pivotkit-core first, pivotkit-mcp last. When
the minor version of a package moves, the packages that depend on it are released in the same
round, also without changes of their own. The release workflow waits for each package's
dependencies by itself.

## Each release

### 1. Collect the changes

A maintainer collects the changes of a release on a local branch `release/<version>`, one commit per
change, and has the finished branch reviewed as a whole. A contributor's pull request is merged by
itself and does not wait for a release.

Before the upload, the maintainer follows the getting-started pages with the packed packages, takes
the screenshots again and, for far-reaching changes to pivotkit-react, checks the
[pivot module on PSU](AGENTS.md#pull-requests-and-interfaces).

### 2. Prepare one pull request

The branch goes up as one draft pull request with the label `full-browser`, so that Firefox and
WebKit run before the merge too. The maintainer merges it with "Rebase and merge", which keeps the
commits. That merge decides on the release. A fix after the upload is a commit of its own. When the
branch conflicts with `main`, the maintainer builds it anew on `main` and opens a new pull request.

Besides the changes, it moves each package's `[Unreleased]` changelog entries under the new
version, sets the versions by [versioning](docs/versioning.md), and renames the upgrading page's
"In the next release" section as decision records
[0018](docs/decisions/0018-upgrading-page-for-the-newest-release.md),
[0026](docs/decisions/0026-patch-releases-keep-the-minor-on-the-upgrading-page.md) and
[0031](docs/decisions/0031-a-release-of-some-packages-keeps-the-others-sections.md) say. CI checks
it (`scripts/check-release-pr.js`, `tests/ci.test.js`).

### 3. Tag

Right after the merge, the maintainer pushes one tag `<package>@<version>` per package of the
round on the newest commit the pull request brought to main, one push per tag. Each tag starts the
release workflow, which waits for the green CI run of that commit and for the packages it depends on.

### 4. Approve on npm

The workflow builds, tests and stages each package on npm with provenance. A version goes live only
after the maintainer approves it on npm with two-factor authentication.

### 5. GitHub release

Each tag gets a GitHub release that thanks its contributors by name. A release also publishes the
[documentation site](https://pivotkit.eize.dev/).

## The container image

The pivotkit-server tag also builds `ghcr.io/eizedev/pivotkit`. After the maintainer approves, the
image is pushed, signed with cosign and given provenance and an SBOM. Its tags and the weekly scan
are on the [container page](docs/reference/container.md).

## Check what you install

- npm packages: `npm audit signatures` checks the registry signatures and provenance of what you
  installed ([Update an installation](docs/getting-started/upgrading.md#update)).
- The container image: [Check the image](docs/reference/container.md#verify).
