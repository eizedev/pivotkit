# docker

The container image `ghcr.io/eizedev/pivotkit`. The root [AGENTS.md](../AGENTS.md) applies too.

## Commands

```bash
docker build -f docker/Dockerfile -t pivotkit .   # from the repository root
kubeconform -strict docker/kubernetes.example.yaml # after a change of the manifest
```

## Rules

- The image is built from the repository root at a release tag.
- It installs pivotkit-server, pivotkit-mcp and pivotkit-cli with `npm ci --omit=dev --ignore-scripts`.
- The stage `element` builds pivotkit-element for the viewer page. Only its `dist/` and `package.json` go into the image.
  CI's step "The viewer page with pivotkit-element's files" checks that `/live/` serves them.
- The stage `docs` builds the documentation site for `/docs/` with Zensical, Python only in that stage.
  `BRAND_COMMIT` equals the eizedev/brand pin of `.github/workflows/docs.yml`; `tests/workflows.test.js` checks it.
  The build fetches from GitHub, PyPI, npm and Debian. CI's step "The documentation under /docs" runs `docs-check.mjs`.
- CI's step "Without a network" runs `offline-check.mjs` in the image started with `--network none`.
- The base is a distroless Node 24 image on Debian 13, the build stages `node:24-trixie-slim`. It runs as user 10001.
- Each base is pinned by the digest of its multi-platform index in its `FROM` line, where Dependabot raises it.
  Never in an `ARG`: Dependabot does not read those.
- The last `FROM` is the runtime base: it stays last, without `AS` or `--platform`. The publish job reads it
  for the labels `org.opencontainers.image.base.name` and `.digest` and fails on any other form.
- No init process: the server uses worker threads, not child processes, and `stopOnSignals` handles SIGTERM as PID 1.
- The state directory is `/var/lib/pivotkit`, mode 0700. The image declares no `VOLUME`.
- The launcher `docker/pivotkit-server` puts `pivotkit-server` on the PATH.
- The image's paths are `IMAGE_PATHS` in pivotkit-server's `state.js`. `test/state.test.js` compares them with the Dockerfile.
- The image unpacks `sales.csv` from the CLI's example files for the built-in configuration.
- `pivotkit.example.json` and `compose.example.yml` are the minimal setup of the page "Server in 5 minutes" in the docs.
  The token comes from the first start. CI runs the Compose example.
- `pivotkit.secrets.example.json` and `compose.secrets.example.yml` use tokens of your own as secret files.
  CI's operator run uses them.
- The Compose and Kubernetes examples name pivotkit-server's version in full. `tests/ci.test.js` checks it.
- `kubernetes.example.yaml` is shown in `docs/getting-started/kubernetes.md` and
  `kubernetes-data.md` through `--8<--` snippets.
- `.github/workflows/image.yml` builds, tests and publishes it; `.github/actions/scan-image` scans it.
  Platforms and publishing: [RELEASING.md](../RELEASING.md#the-container-image); tags and the scan:
  [the container page](../docs/reference/container.md).
- The scan's findings never go into a public log or issue (SECURITY.md). A critical or high finding with a fix
  fails a pull request: raise the base digest in the `FROM` lines by hand when Dependabot's cooldown would make it wait.
