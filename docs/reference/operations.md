---
title: Operations and logs
description: Running pivotkit-server and pivotkit-mcp in production - the log's settings, levels, events and fields, request ids and trace ids, correlation with a reverse proxy, error codes in the log, what to do with a code and request id a reader sends, shipping the log with Docker's gelf and syslog drivers or a Kubernetes log agent, how the fields map to the OpenTelemetry log data model, and sizing the memory for the compute workers.
---

# Operations and logs

pivotkit-server and pivotkit-mcp write one line per event to stderr and keep no log file. On stdio,
stdout is the MCP protocol. What happens to the lines is up to your container runtime or service
manager: `docker logs`, journald, a log driver or a cluster's log agent. This page says what a line
holds and how to get the lines where you search them, [OpenTelemetry](#opentelemetry) included.
Whether a server is up and can take work is for `/healthz` and `/readyz`, not the log
([health checks](rest.md#running)). There is no metrics
endpoint: count events from the log lines below. [Memory and workers](#sizing) says how much memory
a container needs. Outside the image, `--state-dir` keeps the token and keys the server makes
([state directory](container.md#state-dir)).

## Settings { #settings }

Each setting is a key in the configuration file, a flag and an environment variable. A flag wins,
then the file, then the variable.

| Key | Flag | Variable | Default | Values |
| --- | --- | --- | --- | --- |
| `log.level` | `--log` | `PIVOTKIT_LOG_LEVEL` | `info` | `debug`, `info`, `warn`, `error`, `off` |
| `log.format` | `--log-format` | `PIVOTKIT_LOG_FORMAT` | `auto` | `auto`, `text`, `json` |
| `log.address` | `--log-address` | `PIVOTKIT_LOG_ADDRESS` | `on` | `on`, `off` |

```json
{ "log": { "level": "info", "format": "json", "address": "on" } }
```

`"log": "debug"` (a level alone) is short for `{ "level": "debug" }`.

- **`log.level`**: a line is written when its level reaches the setting.
    - `warn` keeps every failure and drops successful requests and calls.
    - `error` keeps only server errors (5xx other than 503 `BUSY`) and unexpected errors.
    - The `started` and `stopped` lines are written at every level but `off`.
    - `debug` is for setting a server up. Its lines hold more, an error's own message among them,
      which may quote a value or a request's body, so do not leave it on.
    - Where you only look at what went wrong (a busy server, a log you pay for by volume), `warn` is
      the level to run with.
- **`log.format`**:
    - `json` writes one JSON object per line.
    - `text` writes `key=value` pairs (logfmt, in the style of Go's `slog` TextHandler) for a person
      at a terminal.
    - `auto` writes text when stderr is a terminal, and JSON otherwise.
    - Both formats carry the same fields, except that text leaves out `severity`, `service`,
      `version` (the `started` line names it) and `traceId`.
    - Text is coloured only on a terminal, and only when `NO_COLOR` is not set.
    - The [container image](container.md) sets `PIVOTKIT_LOG_FORMAT=json`, because `docker run -t`
      gives the process a terminal.
- **`log.address`**: `on`, the default, puts the client's address on every line of a request:
    - `address`, the client as best known: with `http.trustProxy` the last entry of
      `X-Forwarded-For`, else the socket's peer
    - `peerAddress`, the socket's peer, where it differs (behind a proxy, the proxy)

    An address is personal data ([privacy](../privacy.md#logs)). `off` leaves both out:
    `"log": { "address": "off" }`, `--log-address off` or `PIVOTKIT_LOG_ADDRESS=off`.

`started` names the format it chose (`logFormat`), so a log that suddenly reads as text or JSON
tells you why.

An error at start, before the log exists, follows the same rule: for example a configuration that
cannot be read, or an unknown flag. It is a JSON line (`event` `error`, `code` `CONFIG`) where
stderr is no terminal or JSON is asked for. It is the plain line `pivotkit-server: ...` on a terminal
or with `--log-format text`. check-config prints the log's settings and does not log.

## Lines { #lines }

Every line has these fields:

| Field | What it holds |
| --- | --- |
| `time` | When, in UTC (ISO 8601 with milliseconds) |
| `level` | `debug`, `info`, `warn` or `error` |
| `severity` | The level as an RFC 5424 number: `error` 3, `warn` 4, `info` 6, `debug` 7 |
| `event` | What happened ([events](#events)) |
| `msg` | A short sentence: `describe_source failed`, `request refused: no_token`, the text of a warning |
| `message` | Not on every line, and on JSON lines only: the same text as `msg` ([which lines](#events)) |
| `service` | `pivotkit-server`, or `pivotkit-mcp` when pivotkit-mcp runs on its own |
| `version` | The package's version |

A line written while a request or tool call runs adds its scope:

| Field | What it holds |
| --- | --- |
| `requestId` | 11 random characters, the same on every line of the request, in its `X-Request-Id` answer header and in its error ([correlation](#correlation)) |
| `traceId` | 32 hex characters: the trace id of a valid W3C `traceparent` header, else a new one |
| `upstreamRequestId` | The `X-Request-Id` the request came with (a proxy's id), 1 to 128 letters, digits and `_ . : + / = -`. Any other value is not logged. The caller or a proxy chooses it, so it can hold a user id or a session id. No setting leaves it out ([privacy](../privacy.md#logs)) |
| `address` | The client as best known, unless `log.address` is `off`. With `http.trustProxy`, the last entry of `X-Forwarded-For`, or `invalid` when that is no IP address (the request is never put on the proxy's address). Without it, the socket's peer |
| `peerAddress` | The socket's peer, where it differs from `address` (behind a trusted proxy, the proxy) |

`traceId` and `upstreamRequestId` come from the caller's headers. They are checked for their form,
not for who sent them, so they are hints to join lines with other systems, not proof of where a
request came from.

Lines of calls, requests, downloads and refusals add:

| Field | On | What it holds |
| --- | --- | --- |
| `operation`, `route` | `request`, `download` | The REST operation and its route (`POST /sources/describe`) |
| `tool` | `call` | The MCP tool |
| `client` | `call`, `request`, `download`, `records` | The static token's name or the OAuth client id |
| `subject` | `call`, `request`, `download`, `records`, `refused` | The person, only with [`audit.subject`](#audit-subject) |
| `source` | `call`, `request`, `download`, `records` | A configured id, `inline:`, `file:` (any file by path) or `unknown` (anything else a caller typed). At most 64 characters |
| `status` | `call`, `request`, `download`, `records`, `refused` | The HTTP status. On a `call` line, the status REST answers the same error with |
| `outcome` | `call`, `request`, `download`, `records`, `viewer`, `refused` | `ok` or `error`. The field `ok`, where a line has it, is the same fact |
| `code` | failures | The [error code](#codes) |
| `ms` | `call`, `request`, `records` | The time the work took, in milliseconds |
| `saved` | `call`, `request` | `false` for a `render_view` with `save: false`, which writes no file ([inline only](mcp.md#inline-only)) |
| `rows`, `columns` | `call`, `request`, `records` | For [data sent in the request](rest.md#data) as JSON, or the rows an answer of the rows route holds: how many rows and columns, never a value or a name |
| `format`, `bytes` | `request`, `download` | A file sent as data in the request, or the report the file route handed out: its format and size in bytes |
| `via`, `bound` | `download` | A [download link](delivery.md)'s line: `via: "link"` and its binding (`none`, `once` or `signIn`). |
| `reason` | `refused` | Why the request was refused. The values are listed [below the table](#reasons) |
| `limit` | `request`, `call`, `refused` | The name of the limit the request or call ran into, where known: a setting or a fixed word, never a number. The values are listed [below the table](#limits) |
| `max`, `size` | `refused` | `max`: the number behind `limit`, where it has one: the bytes or the places allowed. `size`: for `body_too_large`, the size the request declared, if it did |
| `path` | `refused` | The route family that refused it (`/api/v1`, `/openapi.json`, `/mcp`, `/downloads`, `/live`, `/docs`), never the path the request asked for |
| `error`, `refusal`, `detail` | `refused` | For a request the MCP protocol layer refused: its error's class, the SDK's fixed name for the refusal (such as `name-header-mismatch`) and, only at `debug`, its message, which can quote the request's body |
| `host`, `origin` | `refused` | For `reason` `host` or `origin`: the Host or Origin the request sent (at most 100 characters) |
| `hint` | `refused` | For `reason` `host`: how to allow the name (`http.allowHosts`, `--allow-host` or `http.publicUrl`) |
| `parserError` | `refused` | For a request the HTTP parser refused (answered 400, 408 or 431 with an `X-Request-Id`): the parser's code, such as `HPE_INVALID_HEADER_TOKEN`. A `CONNECT` (a tunnel, which the server never opens) is answered 400 with a `bad_request` line without it |

| <a id="limits"></a>`limit` | What ran over the limit |
| --- | --- |
| `limits.*`, such as `limits.fileBytes`, `limits.rows` or `limits.groups` | Loading the data or making the report. Where the policy keeps sizes back, the answer gives no numbers. An `info` line with the same `requestId` has `exceeded` (such as `groups`) and, where known, `value` and `max` |
| `mcp.data.rows`, `mcp.data.cells`, `mcp.data.bytes` | [Data sent in an MCP call](mcp.md#data) |
| `policy.inline.cells`, `policy.inline.bytes` | A result that must come back [inline](mcp.md#inline-only) |
| `rest.records.maxRows`, `sources.<id>.records.maxRows`, `rest.records.maxCells`, `rest.records.concurrency` | The rows, the cells or, on `refused` lines with `busy`, the places on the [rows route](records.md#records-limits) |
| `compute.memoryMb`, `compute.queueMs` | A worker's memory or the wait for a free worker |
| `source` | An HTTP source's own `http.maxBytes` or `http.maxPages` |
| `pattern` | The time to check a value against a parameter's pattern |
| `body`, `rest.data.maxBytes` | On `refused` lines, a body: `rest.data.maxBytes` where that setting decided (a caller that may [send data](rest.md#data), or a body over the most anyone can send), else `body`, which no setting changes: 2 MiB, or 1 KiB for the download links, the viewer page and the documentation |
| `rate`, `clientRate`, `concurrency`, `clientShare` | On `refused` lines with `rate_limited`, after sign-in and without `max`. `rate`: the caller's own bucket. `clientRate`: the bucket of one OAuth client's people together, eight times as large. `concurrency`: the caller's own requests at once. `clientShare`: the requests of one OAuth client's people together, eight times `concurrency`. Limits count per person. The line names the person as `subject` only with `audit.subject` |
| No `limit` | No known setting, as for the number of columns an Excel sheet can hold. On `download` lines with `code` `RATE_LIMITED`: a sign-in callback over 20 a minute from one address. On `refused` lines: too many refused tokens from one address (`rate_limited`). Behind a proxy, both need `http.trustProxy`, or everyone shares the proxy's address. Also on `refused` lines: two [large bodies](rest.md#data) read already (`busy`) |

<a id="reasons"></a>The values of `reason`:

- `no_token`, `bad_token`, `rate_limited`, `body_too_large`, `host`, `origin`, `insufficient_scope`,
  `token_in_address`, `busy`
- `not_allowed`: the person's groups
- `not_ready`: the issuer is not loaded yet
- `bad_request`: a body or a request the HTTP parser cannot read, a method the server never takes
  such as `TRACE`, a body that is not JSON, or an `mcp-protocol-version` the MCP endpoint does not
  support. A method such as `TRACE` gets 400 and a line at `warn` by design.
- `unsupported_media_type` and `not_acceptable`: the MCP endpoint's `Content-Type` and `Accept`
  checks
- `internal`: a 5xx without a line of its own
- At `debug` only:
    - `method_not_allowed`: a method a route does not take, such as a GET of the MCP endpoint, which
      clients send to open a stream
    - `not_found`: a path nobody serves, also under `/api/v1`. Under `/downloads`, a link nobody has
      is at `info`, since a person asks you about it.
- Any other error answer without a line of its own gives its problem's code in lower case, or one of
  these by its status.

The level of a `call`, `request`, `download` or `refused` line follows its status: `info` below 400,
`warn` for 4xx, `error` for 5xx. A 503 `BUSY` is `warn`: the server is full, not broken, and the
client may try again. A refused request is `warn` or `error`, except the two routine ones above
(`method_not_allowed`, `not_found`), which are `debug`.

Every error answer (4xx and 5xx) has one line under the `requestId` of its `X-Request-Id`: its own
`call`, `request` or `download` line, or a `refused` line. A request that fails unexpectedly after
it logged a line below 500 gets an `internal` `refused` line at `error` besides it.

A log line names the route family. The path, query and body a request sent are never logged. A host
or origin refusal names the refused Host or Origin value, cut to 100 characters.

`/healthz` and `/readyz` write no line per probe. `/readyz` writes one when the server stops being
ready (`warn`, with what is missing) and one when it is ready again (`info`).

A body larger than the cap is answered 413 at once. One that keeps coming after four times the cap
(at least 64 KiB) has its connection cut. A client that sends with no `Content-Length`, such as a
proxy forwarding an HTTP/2 body, still gets the 413 with its `X-Request-Id` first. A proxy may
report a stream error to its own client instead. The `refused` line with `body_too_large` is
written either way. Look it up by time and `peerAddress`.

A warning about a backend adds these fields. A backend is an [HTTP source](sources.md), its
sign-in, or the [upload store](delivery.md#upload).

| Field | What it holds |
| --- | --- |
| `cause` | `timeout`, `connection`, `tls`, `dns`, `blocked_address` (an address it may not reach), `http_status`, `bad_body` (an answer that cannot be read as configured), `setup` (the request cannot be sent as configured), `sign_in_failed` (a backend's sign-in: the token endpoint refused or answered badly), `upload_failed` (an upload that failed otherwise) |
| `backend` | The backend's name in `httpSources.backends`, where the source uses one |
| `upstreamStatus` | The backend's (or the store's, the token endpoint's) status, where it answered |
| `upstreamMs` | The time since the request to it started, in milliseconds |

A warning's text (`msg`) is free text and may change between versions. Query by `event`, `cause`,
`backend` and `source`, which stay. The warning of an HTTP source's error status also holds
`template`: the source's configured address template with the backend's host, never a value of a
parameter.

No line holds a view, a value, a token, or a person's groups or other claims. A request's or a
call's line holds no file path. Lines at start can name the operator's own file paths. Text a
caller or a backend controls is cut, and its control characters (C0, C1, the bidi controls, the line
separators) are removed in both formats, so it cannot start a line of its own, a field in the text
format, or a terminal escape in a log viewer.

An example request line in each format:

```json
{"time":"2026-11-15T11:12:45.066Z","level":"warn","severity":4,"event":"request","msg":"describe_source failed","service":"pivotkit-server","version":"<version>","requestId":"F0iFBi9CZjQ","traceId":"4bf92f3577b34da6a3ce929d0e0e4736","operation":"describe_source","route":"POST /sources/describe","client":"reports","address":"192.0.2.10","source":"web","status":404,"outcome":"error","code":"DATA_NOT_AVAILABLE","ms":15}
```

```text
time=2026-11-15T11:12:45.066Z level=warn event=request msg="describe_source failed" requestId=F0iFBi9CZjQ operation=describe_source route="POST /sources/describe" client=reports address=192.0.2.10 source=web status=404 outcome=error code=DATA_NOT_AVAILABLE ms=15
```

## The person on a line { #audit-subject }

`audit.subject` names the person of an OAuth token (its `auth.subjectClaim`) or of an external
issuer's token (its `sub`) on `call`, `request`, `download` and `records` lines, and on `refused`
lines of a request refused after sign-in, such as `rate_limited`. A request refused before sign-in
names no one. A static token's caller is named by the token's `client` already.

| `audit.subject` | `subject` on the line |
| --- | --- |
| `off` (default) | none |
| `hash` | the first 16 hex characters of `HMAC-SHA256(audit.key, JSON.stringify([issuer, subject]))`, hex-encoded. The same person gets the same value, and without the key it cannot be turned back into a name. Without `audit.key`, the key is random per start (a warning), so the values change with every restart |
| `plain` | the subject as the token carries it, without control characters, at most 128 characters |

With `plain`, and with `hash` while you keep the key, the log holds personal data. Say so where the
log goes, and keep it no longer than you need it.

Keep `audit.key` as a secret: a file only the server's user reads.
`pivotkit-server key new --for audit --file <path>` makes one. The key is read at start, and only
with OAuth or an external issuer. One that cannot be read or is shorter than 16 characters stops the
start. A rotated key changes every person's value from the next restart, so older lines no longer match.

To find a person's lines, compute their value with the key, for example in Node:

```js
import { createHmac } from "node:crypto";
createHmac("sha256", key).update(JSON.stringify([issuer, subject])).digest("hex").slice(0, 16);
```

`issuer` is the token's `iss` exactly as the server checks it (`auth.issuer` or an `auth.issuers` entry), `subject` the value
of `auth.subjectClaim`.

## Events { #events }

| `event` | When |
| --- | --- |
| `info` with `msg` `started` | The server listens: `version`, `transport`, over HTTP `url`, what it serves, the auth mode, `sources` (how many) and `sourceIds`, whether an output directory is set (`output`), `files` (only when pivotkit-mcp runs on its own: whether files by path are allowed), `logLevel`, `logFormat`, over HTTP `logAddress` and `docs` (the [documentation](container.md#docs) under `/docs/`: `served`, `off`, or `none` where the installation has no pages), and with static tokens their names (`tokens`), never a value. Ids and names at most 64 characters |
| `info` with `msg` `stopped` | The HTTP server has stopped after the running requests finished or the grace time ended (`ms`). Written after SIGTERM or SIGINT, before the process ends |
| `call` | An MCP tool call |
| `request` | A REST request that reached an operation |
| `download` | A file handed out: by the REST file route or a [download link](delivery.md) (`via: "link"`) |
| `viewer` | A sign-in on the [viewer page](records.md#records-viewer): the browser token's ID (`token`), or the refusal's `code`, `reason` and `linkAccess` |
| `records` | The end of an answer of the [rows route](records.md#records), whole or cut off. Besides the fields above: `profile` and the browser token's ID (`token`). Whole: `status` 200. Cut off: `outcome` `error`, a `reason` ([which](records.md#records-log)), no `status`, level `warn` |
| `refused` | A request refused before it reached an operation, with its `reason` |
| `warning` | Something the operator should look at: a backend that failed, refused connections, a client that [stopped reading its answer](mcp.md#http), a setting that does not fit, a source's file that cannot be looked up (no permission, a network drive that does not answer: no file is read by path until it can), a file whose read still hangs after its `TIMEOUT` (`source`), a static token's file that cannot be used, with the cause (at most once a minute per token), or a policy rule that keeps a field back and <a id="rules-without-column"></a>matches no column of the loaded data ([a renamed column](../privacy.md#renamed-columns)), with the `source` and the `rule` as your configuration spells it, such as `sources.pay.policy.fields.Salary`. That one comes once until the rule matches again, and only for a rule stricter than the default level. Data that differs by caller or parameter warns once per rule until a restart. A rule for several sources (`policy.fields`, a profile's, `files.policy`) warns when a source loses the column while the server runs. It also warns when every configured source was read and none has the column (not for `files.policy`). The log cannot tell a rename when another column has the rule's name, or when the data has no columns, such as an empty JSON list |
| `info` | Something that changed: the issuer's metadata loaded, old reports deleted (to make room, or by `output.maxAgeDays`: one line per sweep, "reports and schedule drafts no longer waiting older than N days deleted", with the counts `reports` and `drafts` and `maxAgeDays`; or by `output.draftMaxAgeDays`: "schedule drafts still waiting for approval older than N days deleted", with `drafts` and `draftMaxAgeDays`), a source's file that can be looked up again after the warning or whose read has ended (`source`) |
| `error` | An unexpected error: its class, its message only at `debug`, never its stack |
| `debug` | Only at `debug`: why a token was refused, what a backend answered, a large body that took one of the [places for large bodies](rest.md#data) (`held`: the number of places taken now) |

On JSON lines, `message` repeats `msg` on the lines of the events `info` (`started` and `stopped`
included), `warning` and `debug`, and on the `error` line of a start that fails. The text format
leaves it out. It is kept for collectors and queries that read that name. Query by `msg`,
`outcome` and `level` where you can.

## Error codes in the log { #codes }

`code` on a line is the code the caller got: REST's [problem codes](rest.md#errors) and MCP's
[tool error codes](mcp.md#errors), with the same names on both. A few to watch:

| Code | What it says about the server |
| --- | --- |
| `SOURCE_UNAVAILABLE` | A backend or a source's code failed, or the print template cannot be read. The `warning` line of the same `requestId` has the `cause` |
| `DATA_NOT_AVAILABLE` | The backend refused or did not know the data (401, 403, 404 of a parameterised source) |
| `TIMEOUT` | A report, or the rows of the rows route, took longer than `compute.timeMs` |
| `BUSY` | The server was full. On the rows route mostly its places (`rest.records.*`, with a `refused` line `reason: busy`). Elsewhere no compute worker was free within `compute.queueMs`, two [large bodies](rest.md#data) were read already (never on a live report's routes), or a parameter's pattern was not checked in time. [Below](#support-codes) tells them apart |
| `INTERNAL` | An unexpected error. The `error` line of the same `requestId` has its class, and `--log debug` its message |
| `INVALID_TOKEN`, `RATE_LIMITED` | On `refused` lines with `reason`. Many from one `address` are someone guessing tokens. Behind a proxy, that holds only with `http.trustProxy`, else `address` is the proxy for every client. An `address` of `invalid` is a forwarded header the proxy should not have passed |

## A reader sends you a code { #support-codes }

A live report that gets no rows tells the reader what happened and adds a line for IT support:
`For IT support: BUSY, request q3Zr8mT0aXw` (German: `Für den IT-Support: BUSY, Anfrage …`). The
code is the server's [problem code](rest.md#errors), the request the `requestId` of its log lines.
Without an answer from the server, the line names no code: `no answer from <host>`, or
`the answer from <host> broke off`.

**1. Find the request's lines.** Search for the id. Keep the `--`: an id can start with `-`.

```bash
docker logs <container> 2>&1 | grep -F -- '<id>'
journalctl -u <unit> -o cat | grep -F -- '<id>'
kubectl logs <pod> | grep -F -- '<id>'
grep -F -- '<id>' <log file>
# JSON lines: the request's lines as objects, other lines skipped
docker logs <container> 2>&1 | jq -cR 'fromjson? | objects | select(.requestId == "<id>")'
```

- The lines of a 4xx and of a 503 `BUSY` are `warn`, other 5xx are `error`. At `log.level` `error`, only
  the `error` lines are written.
- The log never holds the answer's `detail`. The reader's text says some of it, such as a row limit.
- The [viewer page](records.md#records-viewer) writes a `viewer` line with the `code`.

**2. Read the code.** The reader's heading is in quotes.

| Code | The reader sees | The cause, and where the log shows it | What to change |
| --- | --- | --- | --- |
| `BUSY` with a `refused` line `reason: busy` and `limit` | "The report server is busy" | All places of the rows route were taken (`limit`: `rest.records.concurrency`, `max`: the number of places, 1 by default) for `rest.records.waitMs`, the same person had a request running, or 32 waited already | [`rest.records.concurrency`](records.md#records-limits) and `compute.workers` together, or `waitMs` for short peaks |
| `BUSY` with a `refused` line `reason: busy` without `limit` | Not from a live report | Two [large bodies](rest.md#data) were read already. Only callers that send data have them; the rows and token routes take none | Nothing for live reports. For the callers that send data, fewer at once |
| `BUSY`, only a `request` line with `limit: compute.queueMs` | "The report server is busy" | No compute worker was free. Rows, reports and MCP calls share them | [`compute.workers`](#sizing), with the memory it needs, or `compute.queueMs` |
| `BUSY`, only a `request` line with `limit: pattern` | "The report server is busy" | A parameter's `pattern` could not check the value in time (150 ms per request): the host's CPU was busy | The host's load, or a simpler pattern ([parameters](sources.md)) |
| `RATE_LIMITED` | "The report server is busy" | A `refused` line `reason: rate_limited`. `limit` says which: `rate`, `clientRate`, `concurrency`, `clientShare` | [`rest.rateLimit`, `rest.concurrency`](rest.md#limits). Behind a proxy, `http.trustProxy` |
| `NOT_READY` | "The report server is busy" | Only the `request` line: the server is stopping | Nothing, once it runs again |
| `AUTH_NOT_READY` | "The report server is busy" | A `refused` line `reason: not_ready`: the server has not loaded its OAuth issuer (`/readyz` names it) | Whether the server reaches the issuer |
| `LIMIT_EXCEEDED` | "Too much data for one report" | The `request` line's [`limit`](#limits) names the setting, such as `rest.records.maxRows` or `limits.rows`, or `source` for a source's own limit. The reader's text names the row limit, the values, or, without either, the server, and asks to tell IT support | A parameter in the link for less data, or the [limit](records.md#records-limits) the line names |
| `LIMIT_EXCEEDED` | "Your sign-in carries too much for this report" | The person's groups and claims do not fit a browser token | Fewer groups in the token, at the identity provider |
| `NOT_ALLOWED` | "No access to this data", or a link "not shared with this account" or that "no longer works" | The profile does not name the source in `records`, or the fields asked for are not at `show`. A `refused` line `reason: not_allowed` is a person in none of `auth.groupProfiles`. A link's level adds `linkAccess` | [Who gets rows](records.md#records-who), [which fields leave](records.md#records-fields), [access levels](records.md#records-access) |
| `INSUFFICIENT_SCOPE` | "No access to this data" | A `refused` line `reason: insufficient_scope` | The scopes of `rest.requiredScopes` in the person's token |
| `SOURCE_NOT_FOUND` | "No access to this data" | The person's token lacks the source's `sources.<id>.scopes`, or the source serves another issuer's people (an `info` line says so) | The source's scopes in the person's token |
| `DATA_NOT_AVAILABLE` | "No access to this data" | A `warning` line of the source with the backend's `upstreamStatus` | The backend's rights for these values ([HTTP sources](sources.md#http-errors)) |
| `INVALID_INPUT` | "The link does not fit this report" | Only the `request` line | A new link: a value of it is not one the source takes |
| `INVALID_TOKEN` | "Your sign-in has ended" | A `refused` line `reason: bad_token`, or `no_token` when a host's backend asked the token route without the person's token. Why only with `--log debug` | Replicas without one shared [`rest.browser.key`](records.md#records-browser-settings), the clocks, an encrypted access token ([browser path](records.md#records-browser)) |
| `SOURCE_UNAVAILABLE` | "The report server cannot be reached" | A `warning` line of the source with `cause`, `backend` and `upstreamStatus`. On the rows route, one with `setting: rest.records.loadMs`: the load took longer than that | The backend or the source's settings ([HTTP sources](sources.md#http-errors)). For `loadMs`: a faster source, or [`rest.records.loadMs`](records.md#records-limits) up to the source's `timeMs` |
| `TIMEOUT` | "The report server cannot be reached" | Only the `request` line | The load took longer than `compute.timeMs` |
| `INTERNAL` | "The report server cannot be reached" | An `error` line with the class, its message with `--log debug` | An [issue](https://github.com/eizedev/pivotkit/issues) with the class and the `route`, without addresses |
| no code, `no answer from <host>` | "The report server cannot be reached" | No line, or a `refused` line `reason: origin` | The network, the proxy, TLS, [`rest.browser.origins`](records.md#records-browser-origins), the page's `connect-src` |
| no code, `the answer from <host> broke off` | "The report server cannot be reached" | A `records` line with `outcome: error` and its `reason` ([the log](records.md#records-log)) | `idle`, `slow`: `rest.records.idleMs`, `writeMs`. `timeout`: `compute.timeMs` |

With rows on screen already, a report that cannot read them again shows a banner. For "Your sign-in
has ended" and "cannot be reached" it adds no line for IT support, so the reader may send no code.

The viewer page's own pages "The page failed", "Report page not available" and "Sign-in not ready"
show a request id without a code. Its lines say why: an `error` line, pivotkit-element missing
(`check-config`), or the sign-in's issuer not loaded.

## Correlation with a reverse proxy { #correlation }

Every answer carries `X-Request-Id` with the request's own id. A person who quotes the id of an
error finds every line of that request ([how](#support-codes)). The id is the server's own: an
`X-Request-Id` the request came with is logged as `upstreamRequestId` and never replaces it.

To find a proxy's access log line next to pivotkit's:

- Let the proxy send its own id as `X-Request-Id` (nginx: `proxy_set_header X-Request-Id $request_id;`
  and `$request_id` in its log format) and search pivotkit's log for `upstreamRequestId`.
- Or let the proxy log the answer's header (nginx: `$upstream_http_x_request_id`) and search for
  `requestId`.
- A proxy or service mesh with W3C trace context propagation turned on (its OpenTelemetry tracing)
  sends `traceparent`. Its trace id becomes `traceId`, so lines join a trace in your tracing tool. A
  `traceparent` that does not parse strictly (version 00 with exactly four lower-case hex fields, or
  a later version) is ignored, and a new trace id is made.
- With `http.trustProxy`, `address` is the client the proxy saw and `peerAddress` the proxy. Without
  it, `address` is the proxy's own address.
- When the proxy runs in a container whose port Docker publishes (`ports:` in Compose, `-p`), the
  proxy itself may see the Docker network's gateway (such as `172.17.0.1`) instead of the client,
  depending on how Docker forwards the connection on that host. `address` is then the gateway for
  every client, and `http.trustProxy` cannot fix that: the proxy never learned the client's address.
  Check the proxy's own access log. If it shows the gateway, change how the proxy receives
  connections (for example host networking for the proxy's container).

## Docker log drivers { #docker }

The JSON lines go to Docker's logging driver as they are. Docker's own `json-file` and `local`
drivers keep them for `docker logs`. Give them a size, so they do not fill the disk. To send them to
a log server, use the `gelf` or `syslog` driver
([Docker's driver options](https://docs.docker.com/engine/logging/configure/)).

GELF (Graylog, or anything that takes GELF over UDP or TCP), in `compose.yml`:

```yaml
services:
  pivotkit:
    image: ghcr.io/eizedev/pivotkit:<version>
    logging:
      driver: gelf
      options:
        gelf-address: "udp://graylog.example.com:12201"
        tag: "pivotkit"
```

syslog (rsyslog, syslog-ng, a SIEM, a NAS's log center), in RFC 5424 format. Over TLS:

```yaml
services:
  pivotkit:
    image: ghcr.io/eizedev/pivotkit:<version>
    logging:
      driver: syslog
      options:
        syslog-address: "tcp+tls://logs.example.com:6514"
        syslog-format: "rfc5424"
        tag: "pivotkit"
```

To a plain receiver on port 514, over TCP or UDP, whichever the receiver listens on. `rfc3164` is
the safe choice for a NAS's log center. Use `rfc5424` for a receiver that expects it:

```yaml
    logging:
      driver: syslog
      options:
        syslog-address: "tcp://nas.example:514"   # or "udp://nas.example:514"
        syslog-format: "rfc3164"                  # or "rfc5424"
        tag: "pivotkit"
```

On a Synology NAS, Log Center receives syslog on port 514 and files it per sending host. Whether it
takes UDP or TCP depends on the receiving rule in Log Center > Log Receiving.

A BSD (RFC 3164) receiving rule accepts the driver's `rfc3164` and `rfc5424` output over UDP and
TCP. Check one test line in your Log Center before relying on how it shows the tag and severity.

Both drivers put pivotkit's whole JSON line into the message (GELF `short_message`, the syslog
message text). The driver's own level is the stream's, the same for every line of stderr (the
syslog driver: facility `daemon`, severity `err`), so it says nothing. Let the log server parse the
message as JSON and use pivotkit's `level` (or `severity`).

In Graylog, add a JSON extractor on the message (or a pipeline rule that parses it as JSON). Use its
`level` and `severity` fields instead of the GELF level the driver sets. `time` stays a text field
until you map it to a date, or use the message's own timestamp, which the driver sets when it
receives the line.

## Without a container: journald and rsyslog { #journald }

When the server runs as a systemd service, its stderr goes to the journal. Name the syslog identifier
(`SyslogIdentifier`). The log stays JSON, since stderr is no terminal there:

```ini
# /etc/systemd/system/pivotkit.service (the parts about the log)
[Service]
ExecStart=/usr/bin/npx pivotkit-server serve --config /etc/pivotkit/pivotkit.json
StandardError=journal
SyslogIdentifier=pivotkit
```

```bash
journalctl -u pivotkit -o cat | jq 'select(.level != "info")'   # every warning and error
```

rsyslog reads the journal through its `imjournal` module and can pass the lines on over TCP. Many
distributions load the module already in `/etc/rsyslog.conf`. Keep the `module` line only where
yours does not, since loading it twice is an error.

The template `RSYSLOG_SyslogProtocol23Format` is rsyslog's IETF draft form (syslog-protocol-23),
close to RFC 5424. `RSYSLOG_SyslogRFC5424Format` is the strict one, but it ends a message without a
line feed, which a receiver reading lines over TCP may not split:

```text
# /etc/rsyslog.d/pivotkit.conf
module(load="imjournal")   # only where /etc/rsyslog.conf does not load it
if $programname == 'pivotkit' then @@logs.example.com:514;RSYSLOG_SyslogProtocol23Format
```

## Kubernetes { #kubernetes }

Kubernetes has no log driver per pod. The container runtime writes each container's stderr to a file
on the node. `kubectl logs` reads that file, and a log agent of the cluster (Fluent Bit, Vector, the
OpenTelemetry Collector, Grafana Alloy) ships it.

- Keep `log.format` at `json`, the image's setting.
- Let the agent parse each line as JSON and keep its fields: [OpenTelemetry](#opentelemetry) says where each goes.

See [Kubernetes](../getting-started/kubernetes.md) for the deployment itself.

## OpenTelemetry { #opentelemetry }

A collector that reads the JSON lines into the
[OpenTelemetry log data model](https://opentelemetry.io/docs/specs/otel/logs/data-model/) maps the
fields this way:

| Field | OpenTelemetry |
| --- | --- |
| `time` | `Timestamp` |
| `level` | `SeverityText` |
| `severity` | `SeverityNumber`, converted: `debug` 5, `info` 9, `warn` 13, `error` 17. The two scales run in opposite directions, so do not copy the number |
| `msg` | `Body` |
| `traceId` | `TraceId`, on the lines written inside a request. Without a valid `traceparent` the server makes a trace id itself. No field tells the two apart, so such a trace has only this server's lines |
| `service`, `version` | the resource attributes `service.name` and `service.version` |
| `message`, `ok` | they repeat `msg` ([events](#events)) and `outcome` ([lines](#lines)). Drop them only where nothing downstream reads them |
| every other field | `Attributes`, under its own name |

A line has no span id: `traceId` joins it to a trace, not to a span. `address`, `peerAddress`,
`upstreamRequestId` and, with [`audit.subject`](#audit-subject), `subject` can hold personal data
([privacy](../privacy.md#logs)). `log.address` `off` leaves out the two addresses. Drop the others at
the collector where you do not need them.

The OpenTelemetry Collector's `filelog` receiver does the mapping with these operators. On
Kubernetes, the `container` operator goes first: it takes the line out of the runtime's format. The
example keeps `message` and `ok`.

```yaml
operators:
  - type: json_parser
    timestamp:
      parse_from: attributes.time
      layout: "%Y-%m-%dT%H:%M:%S.%LZ"
      drop_field: true
    severity:
      parse_from: attributes.level   # the default preset maps debug, info, warn and error
      drop_field: true
    trace:
      trace_id:
        parse_from: attributes.traceId
  - type: move
    from: attributes.msg
    to: body
  - type: move
    from: attributes.service
    to: resource["service.name"]
  - type: move
    from: attributes.version
    to: resource["service.version"]
  - type: remove
    field: attributes.severity   # the RFC 5424 number; SeverityNumber replaces it
  - type: remove                 # trace parsing keeps its field
    field: attributes.traceId
    if: "attributes.traceId != nil"
```

## Memory and workers { #sizing }

A pool of worker threads computes the reports over a file. `compute.*` in
[the configuration](mcp.md#configuration) sets it up:

| Key | Default | What it does |
| --- | --- | --- |
| `compute.workers` | 2 (at most 16) | Reports computed at once |
| `compute.memoryMb` | 1024 | The JavaScript heap a worker may use. A report that needs more fails with `LIMIT_EXCEEDED`, and the server replaces the worker |
| `compute.timeMs` | 30000 | The longest a report may compute (`TIMEOUT`) |
| `compute.queueMs` | 10000 | How long a call waits for a free worker before `BUSY` |
| `limits.fileBytes` | 50 MB | The largest file the server reads |

`compute.memoryMb` bounds a worker's JavaScript heap, but not all of its memory:

- The bound covers the old generation. The young generation adds up to 64 MB.
- The bytes of the file the worker reads lie outside the heap.
- The encoded columns lie outside it too. They take, as typed arrays, up to 12 bytes per row and column.
- Each worker keeps the last four data sets it read, so its memory stays up after a report instead
  of going back down. The encoded columns of all four count.

As a starting point for the container's memory limit:

```text
memory limit  =  main process  +  compute.workers x (compute.memoryMb + 64 MB + limits.fileBytes)
```

With the defaults that is about 150 MB + 2 x (1024 + 64 + 50) MB, about 2.4 GB. The
[Kubernetes example](../getting-started/kubernetes.md) sets 2560Mi. Large files with many columns need more than this for the encoded columns the workers keep.
Watch the pod's memory with your own data.

With a limit below the sum, a report that alone would fail with `LIMIT_EXCEEDED` becomes an OOM
kill of the whole container, with every report running in it. For a smaller container, lower
`compute.memoryMb` or the workers, not the limit alone. With `compute.memoryMb` 512 and 2 workers,
a limit of about 1.4 GB is a starting point.

With code or HTTP sources, the main process also keeps up to `sourceCache.maxMb` of loaded data,
256 MiB by default ([bounds](code-sources.md#code-cache)). Add it to the limit, or lower
`sourceCache.maxMb`.

For an idea of real use, here is one measurement. It ran once with Node 26 on macOS, not with the
image. Take it as a rough order and check your own data with `docker stats` or `kubectl top pod`. The source was a CSV
file of 30 MB with 700,000 rows and 6 columns. The process used about 100 MB without work. Each
worker that had computed a report over the file added about 470 MB.

An HTTP source's first call loads the backend's answer and computes over it. This table shows how
much the server process grew during that call. The main thread and the workers count together. It
also shows the largest JavaScript heap of the main thread, without the answer's bytes. It ran on
one laptop with Node 26 on macOS, with seven columns, one of them hidden. Each value is the median
of three runs and only a rough order. The 66 MB and 34 MB answers needed a larger `sources.<id>.http.maxBytes`
and `limits.fileBytes`.

| Answer | Rows | Size | Memory added | Main thread heap |
| --- | ---: | ---: | ---: | ---: |
| JSON | 10,000 | 1 MB | about 70 MB | about 20 MB |
| JSON | 100,000 | 13 MB | about 250 MB | about 60 MB |
| JSON | 151,550 | 20 MB | about 290 MB | about 70 MB |
| JSON | 500,000 | 66 MB | about 570 MB | about 140 MB |
| CSV | 10,000 | 1 MB | about 70 MB | about 20 MB |
| CSV | 100,000 | 7 MB | about 240 MB | about 20 MB |
| CSV | 293,222 | 20 MB | about 440 MB | about 20 MB |
| CSV | 500,000 | 34 MB | about 640 MB | about 20 MB |

A worker reads a CSV answer, so its heap shows in the memory added, not in the main thread's.

The server reads a JSON answer while it arrives, as [memory](sources.md#http-memory)
explains. It holds a CSV answer whole until a worker has read it.

The memory added is the process's highest resident memory during the call, minus what it used
before. The benchmark reads the heap at each garbage collection, so its true peak may be a little
higher.

To measure on your own machine, run this in a checkout of the repository. It needs `openssl` and
runs every size of the table.

```bash
node bench/server/http-source.js
```

A report runs on one worker thread. Give the container about one CPU per worker that should compute
at the same time.

## Privacy { #privacy }

What the log holds about people, and how long to keep it, is on the [privacy page](../privacy.md#logs).
