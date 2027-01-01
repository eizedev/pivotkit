# syntax=docker/dockerfile:1
#
# The container image of pivotkit: the REST service, the MCP server and the command line from one
# install, with pivotkit-element's built files for the viewer page and the documentation site for /docs
# (docs/reference/container.md). Built from this repository at a release tag, from the root lock file
# (no install scripts), onto a distroless Node 24 image that runs as a fixed non-root user.
#
#   docker build -f docker/Dockerfile -t pivotkit .
#
# The base images are Debian 13 (trixie), pinned by the digest of their multi-platform index, so
# amd64 and arm64 build from the same release. The pins stand in the FROM lines, where Dependabot
# raises them; the build stages name the same build image. .github/workflows/image.yml builds,
# tests, scans and publishes it.

# pivotkit-element, built from the packages here: pivotkit-server serves its dist/ to the viewer page
# (/live/). Only the dist and the package.json go into the image, none of what builds them. Built on
# the build machine's platform: the files are the same JavaScript on every platform
FROM --platform=$BUILDPLATFORM node:24-trixie-slim@sha256:fc3d17e5f2086c620cceb5410af6a7b1e44e6e3079865fbd991101784c896fe6 AS element
WORKDIR /src
COPY package.json package-lock.json ./
COPY packages/ packages/
# the docs site's address the help links to (scripts/site-url.js reads it from zensical.toml)
COPY zensical.toml ./
COPY scripts/is-main.js scripts/third-party-licenses.js scripts/site-url.js scripts/
RUN npm ci --ignore-scripts --no-audit --no-fund --include-workspace-root --workspace pivotkit-element \
    && node packages/pivotkit-element/build.js

# The documentation site, served at /docs/ (src/docs.js): the same pages as the public site, built
# with the same Zensical, stylesheet and footer from eizedev/brand. Its requirements.txt locks Zensical
# and every package it needs by hash; only wheels, as building a source package would fetch build tools
# it does not lock. BRAND_COMMIT is the commit .github/workflows/docs.yml builds with, and the
# files it fetches carry their SHA-256 of that commit; tests/workflows.test.js keeps them equal and says
# what to change.
# The site has no address of its own. Zensical takes only a full site_url, so the build gets the
# placeholder http://docs.invalid/docs/, a name reserved never to resolve; afterwards each link to it
# in llms.txt and the pages' Markdown copies becomes relative to its file. The pages have no edit
# links, canonical links, link preview tags (overrides/main.html adds them only for an https://
# site_url), sitemap or robots.txt. The live demo stays out (scripts/docs-demo.js --image).
# Python only lives in this stage. Built on the build machine's platform: the pages are the same on
# every platform.
FROM --platform=$BUILDPLATFORM node:24-trixie-slim@sha256:fc3d17e5f2086c620cceb5410af6a7b1e44e6e3079865fbd991101784c896fe6 AS docs
ARG BRAND_COMMIT=9ed6cf52f6f822a7d12b2862dcde0902696b666f
WORKDIR /tmp/brand
RUN apt-get update \
    && apt-get install --yes --no-install-recommends python3 python3-venv ca-certificates curl \
    && rm -rf /var/lib/apt/lists/*
# Retry temporary HTTP errors before checking each file once. A bad checksum stops the build.
RUN <<'BRAND'
set -eu
fetch() {
    curl --fail --retry 2 --silent --show-error --max-time 30 --create-dirs --output "$1" \
        "https://raw.githubusercontent.com/eizedev/brand/${BRAND_COMMIT}/docs-site/$1"
    printf '%s  %s\n' "$2" "$1" | sha256sum --check --strict -
}
fetch requirements.txt 4f2be5b1a53433c74604e7f40349cd8207ad96a33d3b4a6f17b977e77f094677
fetch site.css d3f9927a94204248694a2c4f3812092a54e740b3f7164383236f8827f42533e5
fetch image-zoom.js 5c503180a986dfebf804cb3463c9a0456cbed7c7331b223af209a173f8243fd0
fetch partials/copyright.html 7d34872c7a91b2958d3e74c6194e0df8282f9a044215ceeae7f403871d27256c
BRAND
WORKDIR /src
RUN python3 -m venv /tmp/zensical \
    && /tmp/zensical/bin/pip install --no-cache-dir --disable-pip-version-check --require-hashes \
        --only-binary :all: --requirement /tmp/brand/requirements.txt
COPY package.json package-lock.json ./
COPY packages/ packages/
# the schema and the example files the pages link to (scripts/docs-demo.js --image)
COPY scripts/docs-demo.js scripts/examples.js scripts/is-main.js scripts/site-url.js scripts/
COPY examples/playground/src/data.js examples/playground/src/
COPY examples/playground/data/ examples/playground/data/
COPY examples/report-templates/ examples/report-templates/
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund --include-workspace-root=false --workspace pivotkit-core
COPY zensical.toml ./
COPY overrides/ overrides/
COPY docs/ docs/
# the pages include the example manifest (pymdownx.snippets' base_path)
COPY docker/kubernetes.example.yaml docker/
RUN cp /tmp/brand/site.css /tmp/brand/image-zoom.js docs/assets/ \
    && cp /tmp/brand/partials/copyright.html overrides/partials/ \
    && node scripts/docs-demo.js --image \
    && sed -i -e 's|^site_url = .*|site_url = "http://docs.invalid/docs/"|' -e '/^repo_url = /d' \
        -e '/^repo_name = /d' -e '/^edit_uri = /d' zensical.toml \
    && /tmp/zensical/bin/zensical build --strict --clean \
    && find site -name '*.html' -exec sed -i '/<link rel="canonical"/d' {} + \
    && rm -f site/sitemap.xml site/robots.txt \
    && find site \( -name '*.md' -o -name 'llms*.txt' \) | while read -r file; do \
        up=$(dirname "$file" | sed -e 's|^site||' -e 's|/[^/]*|../|g'); \
        sed -i "s|http://docs.invalid/docs/|$up|g" "$file"; \
    done \
    && if grep -rlE 'docs\.invalid|\]\(<>\)' site; then \
        echo 'the placeholder site_url or an empty link is left in these files' >&2; exit 1; \
    fi

FROM node:24-trixie-slim@sha256:fc3d17e5f2086c620cceb5410af6a7b1e44e6e3079865fbd991101784c896fe6 AS build
WORKDIR /src
COPY package.json package-lock.json LICENSE ./
COPY packages/ packages/
# the CLI's example files (pivotkit example) are build output: made from the playground's data and
# the print templates
COPY scripts/examples.js scripts/is-main.js scripts/
COPY examples/playground/src/data.js examples/playground/src/
COPY examples/playground/data/ examples/playground/data/
COPY examples/report-templates/ examples/report-templates/
# only the three commands and what they need at run time, at the lock file's versions
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund --include-workspace-root=false \
        --workspace pivotkit-server --workspace pivotkit-mcp --workspace pivotkit-cli \
    && node scripts/examples.js \
    && mkdir -p /app/packages \
    && for p in core xlsx report node cli server mcp; do cp -a "packages/pivotkit-$p" /app/packages/; done \
    && rm -rf /app/packages/*/test /app/packages/*/bench /app/packages/*/node_modules \
    && cp -a node_modules LICENSE /app/ \
    && mkdir -p /app/examples /out \
    && gunzip -c packages/pivotkit-cli/examples/sales.csv.gz > /app/examples/sales.csv \
    && mkdir -m 0700 /state
# where the install's link node_modules/pivotkit-element points
COPY --from=element /src/packages/pivotkit-element/package.json /app/packages/pivotkit-element/
COPY --from=element /src/packages/pivotkit-element/dist /app/packages/pivotkit-element/dist
# where src/docs.js reads the site from
COPY --from=docs /src/site /app/packages/pivotkit-server/site

FROM gcr.io/distroless/nodejs24-debian13:nonroot@sha256:5fdb66b60fd1637afb585b529db7d4a3c58df77d6deecae93e6fb918844497fe
LABEL org.opencontainers.image.title="pivotkit" \
      org.opencontainers.image.description="pivotkit's REST service, MCP server and command line" \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.documentation="https://pivotkit.eize.dev/reference/container/"
COPY --from=build /app /app
# an output directory for a configuration that names /out, owned by the user that writes it (a named
# volume mounted there takes that owner). No VOLUME, as for the state directory below: an anonymous
# volume nobody named keeps nothing anyone finds again
COPY --from=build --chown=10001:10001 /out /out
# the state directory: the token and keys made at the first start (state.js), only this user's. No
# VOLUME: an anonymous volume would hide that nothing keeps it; mount a named one (-v pivotkit:/var/lib/pivotkit),
# which takes this owner and mode when it is new
COPY --from=build --chown=10001:10001 --chmod=0700 /state /var/lib/pivotkit
# `pivotkit-server` on the PATH, for docker exec / kubectl exec (distroless has no /usr/bin/env)
COPY --chmod=0755 docker/pivotkit-server /usr/local/bin/pivotkit-server
WORKDIR /app
# /config/pivotkit.json missing and /config empty: the built-in example configuration (state.js)
ENV NODE_ENV=production \
    PIVOTKIT_CONFIG=/config/pivotkit.json \
    PIVOTKIT_STATE_DIR=/var/lib/pivotkit \
    PIVOTKIT_PORT=3333
# the log as JSON lines: docker run -t gives the process a terminal, where "auto" would write text;
# a configuration's log.format still wins
ENV PIVOTKIT_LOG_FORMAT=json
# a fixed user and group, not the base image's: the operator owns /out by this id
USER 10001:10001
EXPOSE 3333
HEALTHCHECK --interval=30s --timeout=6s --start-period=15s --retries=3 \
    CMD ["/nodejs/bin/node", "/app/packages/pivotkit-server/bin/pivotkit-server.js", "healthcheck"]
ENTRYPOINT ["/nodejs/bin/node", "/app/packages/pivotkit-server/bin/pivotkit-server.js"]
# serve on every address of the container: without a token of its own the server makes one in the
# state directory (pivotkit-server token show admin prints it); it never serves without auth here
CMD ["serve", "--host", "0.0.0.0"]
