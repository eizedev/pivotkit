# Releasing

The maintainer releases. This page says how a release runs, so contributors know what happens after
the maintainer merges a change. The exact commands and the account and repository settings are
not kept here.

## Publish order

A round releases the packages that changed, and every package that depends on a changed minor
version of another. Each package goes live only after the packages of this repository it depends
on are live at the versions in the tagged commit: pivotkit-core first, pivotkit-mcp last. The
release workflow waits for that by itself. In 0.x a caret range admits one minor version only, so
a host never gets two copies of pivotkit-core.

## Each release

### 1. Walk through the docs

The maintainer packs every package, installs the tarballs in fresh projects and follows the
getting-started pages as written. Someone who did not write it reviews the documentation against
the release. The maintainer takes the screenshots again, and records the clips again where the way
the report works changed. Between releases, `.github/workflows/screenshots.yml` keeps an issue
open on pictures that differ from the last release.

### 2. Prepare one pull request

One release pull request:

- moves each package's `[Unreleased]` changelog entries under the new version
- renames the upgrading page's "In the next release" section after the versions it leads to
- sets the versions by [versioning](docs/versioning.md), the ranges between the packages, and the
  few pages that name a current version
- checks that every dependency is still maintained

CI checks the changelogs, the upgrading page and the versions (`scripts/check-release-pr.js`,
`tests/ci.test.js`). The maintainer merges it.

### 3. Tag

The maintainer tags the merge commit, one annotated tag `<package>@<version>` per package of the
round. Each tag starts a run of the release workflow (`.github/workflows/release.yml`). It waits
for the green CI run of that commit and for the packages it depends on.

### 4. Approve on npm

The workflow builds and packs each package, checks the registry signatures of what it installed,
then runs lint, types and tests, which cannot change the tarball. It stages the tarball on npm with
provenance. No npm token is stored in GitHub, and the workflow cannot publish on its own: a version
goes live only after the maintainer approves it on npm with two-factor authentication.

### 5. GitHub release

Each tag gets a GitHub release with a summary, a link to its changelog and a section that thanks
its contributors. The round gets one announcement in Discussions. A release also publishes the
[documentation site](https://pivotkit.eize.dev/) (`.github/workflows/docs.yml`).

## The container image

The pivotkit-server tag also starts `.github/workflows/image.yml`. It builds
`ghcr.io/eizedev/pivotkit` for linux/amd64 and linux/arm64 from the tagged commit, starts and tests
it on both platforms and scans it. After the maintainer approves, it pushes the image, signs it
with cosign (keyless) and attaches provenance and an SBOM. The maintainer approves the image
after pivotkit-server and pivotkit-mcp are live on npm, so it never holds versions npm does not
offer.
Its tags and the weekly scan are described on the [container page](docs/reference/container.md).

## Check what you install

- npm packages: `npm audit signatures` checks the registry signatures and provenance of what you
  installed ([Update an installation](docs/getting-started/upgrading.md#update)).
- The container image: [Check the image](docs/reference/container.md#verify) verifies its signature
  and shows its provenance, SBOM and base image.
- [SECURITY.md](SECURITY.md) says how image findings lead to a patch release, and how to report a
  vulnerability.
