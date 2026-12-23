---
title: Rows of a source
description: The REST route POST /api/v1/sources/records - the rows of a source for a person who signed in, for a live pivotkit report - how to turn it on, who gets rows, which fields leave, its limits, the three ways to show them (a host backend that fetches the rows, a page that reads them with a browser token, the server's viewer page), the log and sizing.
---

# Rows of a source

This page is for the people who run pivotkit-server and build a host application on it. The other
routes are in [pivotkit-server (REST)](rest.md#routes).

## What the route gives { #records }

A live report shows the rows of a source that only pivotkit-server can reach, for the person who
opens it. It gets them in one of three ways:

- [A host backend fetches the rows](#records-host), and the page hands them to the components.
- [A page reads the rows itself](#records-browser), with a short-lived browser token.
- The server's own [viewer page](#records-viewer) signs the person in and shows the report.

This route is off by default. [Record 0015](../decisions/0015-live-rows-for-a-host-page.md) says
why it works this way.

`POST /sources/records` answers the rows of one source:

```bash
curl -s -H "Authorization: Bearer $PERSON_TOKEN" -H "Content-Type: application/json" \
  -d '{"source":"sales","fields":["Region","Sales"]}' \
  https://reports.example.com/api/v1/sources/records
```

```json
{ "columns": ["Region", "Sales"], "types": ["string", "number"], "rowCount": 2,
  "dataAsOf": "2026-11-18T08:00:00Z", "withheld": ["Customer"], "requestId": "Ab3_xY9-k2Q",
  "data": [["North", "South"], [10, 20]] }
```

- `columns`, `types` and `data` are the columnar shape the components take: one array per column.
  pivotkit-core's `encode` reads it as it is.
- A date is ISO text without an offset, such as `2026-11-18` or `2026-11-18T08:30:00`. It means the
  same day and time in every time zone.
- `rowCount` is every row of the source. The policy's `rows: false` and `counts: false` do not
  hide it here, since `data` holds every row anyway.
- `withheld` names the fields at `values` or `summary` for the caller. They are left out.
- `paramTitles` gives the `title` of each parameter the caller sent, where the source's declaration
  has one ([sources](sources.md)): `{ "customer": "Customer number" }`. A parameter bound to a claim
  is never named. Without any title, the answer has no `paramTitles`.
- `dataAsOf` and `stale` are as on every other route.

The input:

| Key | Required | What it is |
| --- | --- | --- |
| `source` | yes | A source id whose entry in `GET /sources` has `records: true` |
| `params` | no | The source's parameters, as on the other routes |
| `fields` | no | The fields to answer, in this order. Names match as the policy matches them: case, Unicode form and extra spaces do not count |
| `view` | no | A view, or its JSON text. Only the fields it uses are answered |

Give `fields` or `view`, not both. Without either, every field at `show` is answered.

The server does not apply a view's filters. Filters are no permission. Every row of the source
leaves, also when the view filters most of them out.

## Turn it on { #records-setup }

1. Give a profile the right, as a list of source ids: `"records": ["sales"]`.
2. Set each field that may leave to `show` for that profile.
3. Bind the profile to people, for example with `auth.groupProfiles` or `auth.defaultProfile`.
4. Run `check-config`. It lists per profile the sources and the fields that would leave.

```json
{
  "sources": { "sales": { "file": "data/sales.csv", "policy": { "fields": { "Customer": "hide" } } } },
  "policy": { "profiles": { "staff": { "records": ["sales"], "fields": { "Region": "show", "Sales": "show" } } } },
  "auth": { "mode": "oauth", "issuer": "https://login.example.com", "resource": "https://reports.example.com/mcp",
    "defaultProfile": "staff" }
}
```

There is no switch for every caller or every source. A source added later stays closed until a
profile names it.

## Who gets rows { #records-who }

Only a person gets rows:

- an OAuth token of the configured issuer with a subject (`auth.subjectClaim`)
- a [token from another system](tokens.md#external-issuers) with a subject

Everyone else gets 403 `NOT_ALLOWED`: a static token, a signed token, an OAuth token without a
subject, and every caller of a server without sign-in.

A machine's token with a subject cannot be told apart from a person's. Give no such client a
profile with `records`.

A caller whose profile does not name the source gets 403 `NOT_ALLOWED`. A source that does not
exist answers the same. The `detail` names the caller's profile, or says that the caller has none.

`GET /sources` adds `"records": true` to each source the caller may read the rows of.

MCP has no tool for this route. A model gets results, never rows.

## Which fields leave { #records-fields }

Only fields at `show` for the caller leave.

| The request names | Answer |
| --- | --- |
| nothing | every field at `show`; the others in `withheld` |
| fields at `show` only | those fields |
| a field at `values` or `summary` | 403 `NOT_ALLOWED`. `detail` names the fields, `notShown` lists them for programs |
| a hidden field | 400 `INVALID_INPUT`, as for a field that does not exist. Neither is named |
| a view with errors, or one that uses a hidden field | 400 `INVALID_INPUT`. Check the view with `POST /views/validate` |
| a [named view](sources.md#views) by its name | the fields it uses |
| a named view that uses a field at `values` or `summary` | 403 `NOT_ALLOWED`. `detail` and `notShown` name those fields only |
| a named view that uses a hidden field | 400 `INVALID_INPUT`, as for a name that does not exist |

```json
{ "type": "https://pivotkit.eize.dev/reference/rest/#error-not-allowed", "title": "Not allowed",
  "status": 403, "code": "NOT_ALLOWED", "detail": "Team is not at show for you, so its values cannot leave: leave it out, or ask the operator to show it",
  "requestId": "Ab3_xY9-k2Q", "notShown": ["Team"] }
```

Under a profile with `"default": "show"`, a column the data gains later leaves too. `check-config`
warns about such a profile.

## Limits { #records-limits }

!!! warning "One rows request at a time by default"

    `rest.records.concurrency` is 1 by default, for the whole server. One person's rows request
    holds the route from before its source loads until its answer is read, so the route starts at
    most `concurrency` loads at a time. Every other person waits up to `rest.records.waitMs` (5 s),
    then gets 503 `BUSY`. A slow load (up to `loadMs`, 10 s) or a slow reader (up to `writeMs`, 10 s) outlasts
    that wait. Raise `waitMs` for short peaks, or `rest.records.concurrency` and `compute.workers`
    together when several people open live reports at once.

The load stays bounded by the server's other limits: `limits.rows`, `limits.fileBytes`,
`http.maxBytes` and `sourceCache.maxMb`. These keys bound what one answer hands out. The smallest
limit wins.

| Key | Default | What it is |
| --- | --- | --- |
| `policy.profiles.<name>.records` | none | The source ids whose rows the profile may read |
| `rest.records.maxRows` | 50000 | The most rows of one answer (1 to 10,000,000) |
| `rest.records.maxCells` | 1000000 | The most values of one answer: rows times fields (1 to 100,000,000) |
| `rest.records.concurrency` | 1 | Rows requests at once over all callers, one per person (1 to 64). Keep it below `compute.workers` (default 2) |
| `rest.records.waitMs` | 5000 | How long a request waits for a place before 503 `BUSY` (0 to 60000; 0: no wait) |
| `rest.records.loadMs` | 10000 | How long a code or HTTP source may load for a rows request before 502 `SOURCE_UNAVAILABLE` (1000 to 600000). The source's own `timeMs` ends it sooner when it is shorter |
| `rest.records.idleMs` | 30000 | A reader that reads nothing for this long loses its place (1000 to 600000). The server's own limit, [`http.answerIdleMs`](mcp.md#http), gives way to a longer one. Then raise `writeMs` too, which still ends the answer |
| `rest.records.writeMs` | 10000, at most `compute.timeMs` | A reader that has not read the whole answer within this time loses its place (1000 to 600000, not above `compute.timeMs`) |
| `sources.<id>.records.maxRows` | `rest.records.maxRows` | A lower row limit for one source. It cannot be higher than the server's |

- Over a row or cell limit, the answer is 413 `LIMIT_EXCEEDED`, for example "this source has too
  many rows to open here (60,000, the limit is 50,000); filter it with a parameter or ask the
  operator". Where the policy hides the row count (`rows: false`), the message leaves the count out.
  It names a parameter only for a source that takes one the caller sends. The problem holds the
  limit as a number too: `maxRows` or `maxCells`. The server checks the fields and the limits
  before it writes the first byte.
- Beyond `concurrency`, a request waits up to `waitMs` for a place, first come first served. After
  that, and at once for a second request of the same person or beyond 32 waiting requests, the
  answer is 503 `BUSY` with `Retry-After` and `retryable: true`. The log tells it from the other
  causes of `BUSY` ([a reader sends you a code](operations.md#support-codes)).
- A load over `loadMs` answers as a source that does not answer in time: its last good data where
  it keeps some (`maxStale`), else 502 `SOURCE_UNAVAILABLE` with `retryable: true`. The place is
  free then, and a `warn` line names `setting: rest.records.loadMs`. The load stops unless a report
  or another caller waits for the same data; a code source's `load()` that ignores its `signal`
  keeps its load slot until it ends. Reports and MCP calls get the source's whole `timeMs`.
- A source that needs longer gives rows only from data a report or MCP call kept for it
  ([`ttl`](sources.md)): raise `loadMs`, up to its `timeMs`. `check-config` names each source whose `timeMs` is longer. A file
  source has no load of its own: the worker reads it within `compute.timeMs`.
- `auth.toolScopes` cannot name this route, since it is no operation. `rest.requiredScopes` and the
  source's `scopes` apply.
- The places for [large bodies](rest.md#data) are not used here.
- One request holds a [compute worker](mcp.md#configuration) while its answer is written. Keep
  `concurrency` below `compute.workers`, so reports still find a worker. `check-config` warns
  otherwise.
- After its wait for a place, the whole request, reading and writing, must end within
  `compute.timeMs`, and the writing within `writeMs`. A slow reader's answer is cut off then, and
  the connection ends without the closing bracket. `writeMs` cuts an honest reader on a slow link
  too: the default answer of 50,000 rows is about 4 MiB ([sizing](#records-sizing)), which needs
  about 3.5 Mbit/s within 10 s.
- The answer has no `Content-Length`. Read it to its end, then parse it.

## A host backend fetches the rows { #records-host }

A page shows a live report over a source that only pivotkit-server can reach, such as an HTTP source
with a token exchange. The page's own backend fetches the rows for the person who opens it. The
page hands them to the report.

The operator sets up pivotkit-server once:

1. A profile names the source in `records`. The fields that may leave are `show` for it.
2. The profile is bound to the people, for example with `auth.defaultProfile` or
   `auth.groupProfiles`.
3. With OAuth, the backend sends the person's access token from your application's own sign-in.
   pivotkit-server must be an intended audience of it: list your application's audience in
   `rest.audience`, beside the REST resource. The token needs the scopes of `rest.requiredScopes`
   and of the source (`sources.<id>.scopes`).
4. Or your application signs a token for the person ([tokens from another
   system](tokens.md#external-issuers)). Such a token cannot read a source with a token
   exchange.

```json
{
  "rest": { "audience": ["https://reports.example.com/api/v1", "host-app"], "requiredScopes": ["pivotkit"] },
  "policy": { "profiles": { "staff": { "records": ["vms"], "default": "hide", "fields": { "Name": "show", "Cpu": "show" } } } },
  "auth": { "mode": "oauth", "issuer": "https://login.example.com", "resource": "https://reports.example.com/mcp", "defaultProfile": "staff" }
}
```

The backend forwards the answer as text, and the page encodes it:

```js
// the host application's backend, for the signed-in person
const answer = await fetch("https://reports.example.com/api/v1/sources/records", {
    method: "POST",
    headers: { authorization: `Bearer ${personAccessToken}`, "content-type": "application/json" },
    body: JSON.stringify({ source: "vms", params: { customer: "acme" } })
});
if (!answer.ok) throw new Error((await answer.json()).detail);
// pass the text on as it is: no objects of your own in between
response.setHeader("content-type", "application/json");
response.setHeader("cache-control", "no-store");
response.end(await answer.text());
```

```js
// the page: the columnar answer is what <pivot-report> takes as data
const { columns, types, data } = await (await fetch("/my-app/report-rows")).json();
document.querySelector("pivot-report").data = { columns, types, data };
```

- On an error, the problem's `code` says what to do: 503 `BUSY` means try again after
  `Retry-After` seconds; `notShown` names the fields to leave out.
- An answer that does not parse was cut off (an idle or slow reader, `compute.timeMs`). Ask again.
- A backend short of memory can pipe `answer.body` to its own answer instead of reading the text.
- The answer is the person's rows. Keep `Cache-Control: no-store` on your own answer.
- The page holds every row. The browser is not access control: send only what the person may see.
- The rows' memory: [sizing](#records-sizing).

## A page reads the rows itself { #records-browser }

The page reads the rows from pivotkit-server directly, with a short-lived **browser token**. Your
backend still makes that token: it holds the person's own token, which never reaches the page.
[Record 0021](../decisions/0021-the-browser-path.md) says why it works this way.

1. Your backend exchanges the person's token at `POST /api/v1/sources/records/token` for a browser
   token: OAuth of your issuer, or a [token from another system](tokens.md#external-issuers) with a
   subject.
2. The page reads the rows with the browser token, and asks your backend for a new one on expiry.
   The [components](live-rows.md) do this with the `getToken()` the page gives them.

Without a page of your own, the server's [viewer page](#records-viewer) opens a live link and signs
the person in itself.

```bash
curl -s -H "Authorization: Bearer $PERSON_TOKEN" -H "Content-Type: application/json" \
  -d '{"source":"sales","params":{"customer":"acme"}}' \
  https://reports.example.com/api/v1/sources/records/token
```

```json
{ "token": "eyJhbGciOiJkaXIi…", "tokenType": "Bearer", "expiresIn": 300,
  "expiresAt": "2026-11-28T10:47:00Z", "source": "sales" }
```

| Key | Required | What it is |
| --- | --- | --- |
| `source` | yes | A source id the person may read rows of (`records` of the person's profile) |
| `params` | no | The source's parameters. The token holds them, and reads only these |
| `access` | no | The `pk-access` value of the link's query string: the link's [access level](#records-access) |

The browser token:

- reads `POST /api/v1/sources/records` for its source and parameters only. Another source or other
  parameters are 403 `NOT_ALLOWED`.
- is refused as an unknown token everywhere else: every other route, `/openapi.json`, MCP and the
  exchange route itself. It cannot make another token.
- lives [`rest.browser.minutes`](#records-browser-settings), never longer than the person's token.
- is encrypted, read only from the `Authorization` header, and logged by its ID only.
- carries the person's issuer, subject, profile and scopes, and only the claims the source's
  parameters are bound to. A code source gets the groups and every claim the server reads too.

The exchange route refuses a source whose backend exchanges the person's own token. A browser token
never carries it. Read such a source [through the host's backend](#records-host).

An expired browser token is 401 `INVALID_TOKEN` with `expired: true`. Get a new one. A refused one
does not count against the address's limit of failed sign-ins. A sign-in with more groups or claims
than a browser token holds is 413 `LIMIT_EXCEEDED` with `limit: "token"`. An access token that the
identity provider encrypts has a browser token's shape. The rows route tells them apart by the
header's `typ`. It refuses such a token as not a browser token that the server can read (401
`INVALID_TOKEN`). Set the provider to sign its access tokens without encrypting them.

### Pages of another origin { #records-browser-origins }

`rest.browser.origins` lists the pages that read rows with a browser token. The server's own origin
may always. These origins get CORS on the rows route only, and only with a browser token or for the
preflight. A person's own token from such a page is 403 `FORBIDDEN_ORIGIN`. `rest.cors.origins` is
separate and unchanged. Behind a proxy that ends TLS, set `http.publicUrl` to the `https` address:
the server's own origin comes from it.

### Access levels of a live link { #records-access }

`create_link` takes `access`, the people who may open the link:

| `level` | Who opens the link |
| --- | --- |
| `me` | Only the person who made it |
| `signedIn` | Everyone who signs in and may read the rows (the default) |
| `group` | The members of `group`, one of the maker's own groups (the `groups` claim) |

A level is advisory, not a data boundary. Rows stay limited to what each person may see, with or
without the link.

The answer's `access` names the level, and a group by its title where it has one (`title`), else as
the sign-in carries it (`group`).

- The level goes signed into the link's query string as `pk-access`, for the link's source only.
  The person and the group are in it as keyed digests, different for each link.
- The exchange route checks it. A refusal is 403 `NOT_ALLOWED` with `linkAccess`: `"refused"` when
  the level shuts this person out, `"invalid"` when the value is not valid, no longer offered, or
  missing. Then the person needs a new link.
- `rest.browser.levels` lists the levels an instance offers. A link without `pk-access` opens as
  `signedIn` where that is offered, and is refused otherwise. So `me` and `group` beside `signedIn`
  hold only while the link keeps its `pk-access`. `check-config` warns about this mix.
- A person of an [external issuer](tokens.md#external-issuers) gets `signedIn` links only.
- The [viewer page](#records-viewer) signs people in at the first entry of `auth.issuers`. A `me`
  link to it (`http.publicUrl` + `/live/`) from a person of another issuer would never open for
  them, so `create_link` and `POST /views/link` refuse it with `NOT_ALLOWED`. A host page's `me`
  link is not affected.

### Group titles of a live link { #records-group-titles }

The groups claim often carries IDs, such as the object IDs of Microsoft Entra ID. Give such groups
titles, and `create_link` takes `group` by its title too:

```json
"rest": { "browser": { "levels": ["group"], "groupTitles": [
  { "group": "6f1c2d3e-0000-4000-8000-000000000001", "title": "Sales" }
] } }
```

- Without `rest.browser.groupTitles`, `group` is the group as the sign-in carries it. Remove the
  list to switch titles off.
- A title is one line of at most 80 characters, without spaces at either end and without control,
  bidi or other invisible characters. Each group has one title at most. The maker and their AI
  client see it: write no internal names into it.
- `create_link` looks `group` up among the maker's own groups only, exactly as written. A group as
  the sign-in carries it comes first, then a title. So titles never change a link made by a group.
- The refusal is the same for a title nobody gave, a group or a title the maker is not in, and a
  server without titles. It does not say whether a title exists.
- A title that names more than one of the maker's groups is refused. The maker then gives the group
  as the sign-in carries it.
- `pk-access` holds the group's digest, never its title. A link keeps opening for the group when its
  title changes or goes.
- `check-config` counts the titles. It warns when `rest.browser.levels` has no `group`, when the
  sign-in is not OAuth, and when several groups share a title.

### Settings { #records-browser-settings }

| Key | Default | What it is |
| --- | --- | --- |
| `rest.browser.origins` | none | Pages that read rows with a browser token: exact origins, as for `rest.cors.origins` |
| `rest.browser.minutes` | 5 | How long a browser token lives (1 to 60) |
| `rest.browser.key` | made in the state directory | The key of the tokens and of `pk-access`: a secret like `output.downloads.key` (`{ "env" }` or `{ "file" }`, 32 bytes or more) |
| `rest.browser.levels` | `["signedIn"]` | The access levels live links may carry: `me`, `signedIn`, `group` |
| `rest.browser.viewer` | `false` | The server's own [viewer page](#records-viewer) for live links, at `/live/<source>` |
| `rest.browser.unchangedCsv` | `true` | The viewer page's Export menu has the CSV [for Excel and unchanged](../use/export.md#csv-for-excel-or-unchanged). `false`: only the one with a `'` against formulas |
| `rest.browser.groupTitles` | none | [Titles](#records-group-titles) for groups of the groups claim: `[{ "group", "title" }]`, at most 1,000 |

- With a state directory, the server makes the key at the first start where a profile reads rows
  (`<state>/secrets/browser.key`). Make one yourself with `pivotkit-server key new --for browser`.
- Without a key and a state directory, the key is random per process. Browser tokens then end on a
  restart and differ between replicas, and so do the levels of links. `check-config` warns.
- A new key ends every browser token within a second, without a restart. It also ends the levels
  of the links made before it.
- `check-config` has a section "Browser path". It names the lifetime, the pages, the levels, the
  group titles and the key, and the sources the browser path refuses.

### The viewer page { #records-viewer }

The viewer page is pivotkit-server's own page for a live link: `http.publicUrl` + `/live/<source>`.
It signs the person in, makes the browser token on the server, and shows the report. People see it
as [Open a shared live report](../use/open-a-shared-report.md).

1. Set `"rest": { "browser": { "viewer": true } }`.
2. Set the source's `link` to the page: `"link": "https://reports.example.com/live/sales"`.
   `create_link` then gives that address with the view, the `linkParams` and `pk-access`.
3. Install pivotkit-element where pivotkit-server is installed, in the range pivotkit-server names
   as an optional peer dependency, with `--global` for a global install. `check-config` prints the
   exact command. The [container image](container.md#oauth) holds it already. Without it the page
   answers 503. pivotkit-server is tested with the versions in that range only; another one may
   work. The log and `check-config` warn in both cases.
4. The sign-in is the one of [sign-in links](delivery.md#sign-in), with its client
   `output.downloads.signIn`. At the provider, add the redirect URI
   `https://reports.example.com/live/_/callback` to that client: `http.publicUrl` +
   `/live/_/callback`.
5. The sign-in must give an access token the REST service accepts: list the service's scopes in
   `output.downloads.signIn.scopes` beside `openid`, such as `["openid", "pivotkit"]`. Its `aud`
   must be in `rest.audience`: a provider that puts the client ID there, as Authentik does, needs
   that client ID in the list ([audience](sign-in.md)). The page reads the person's rights
   from it as from a bearer: `rest.requiredScopes`, the groups, the profile.

```json
{
  "sources": { "sales": { "file": "data/sales.csv", "link": "https://reports.example.com/live/sales", "linkParams": ["customer"] } },
  "output": { "downloads": { "signIn": { "clientId": "pivotkit-web", "scopes": ["openid", "pivotkit"] } } },
  "rest": { "browser": { "viewer": true, "levels": ["me", "group"] } },
  "http": { "publicUrl": "https://reports.example.com" }
}
```

- Opening the link, a link preview or a HEAD starts no sign-in. The page's script does, and keeps
  the view of the fragment in the tab's `sessionStorage` meanwhile.
- A reload keeps the view shown. Any other link opened in the tab opens with its own view, and so
  does the first link opened again after it ([what the tab keeps](../privacy.md#records)).
- The callback checks the ID token as a sign-in link does. The access token of the same answer must
  name the same issuer and subject. The page gets only the browser token, never the person's tokens.
- A short cookie, `__Host-pivotkit-live`, holds the sign-in under way. The answer clears it.
- No session follows: when the report needs a new browser token, it says that the sign-in ended,
  with **Sign in again**. The page does not leave on its own. After the sign-in, the report comes
  back with the view the person had.
- A link over 2,048 characters gets "Link too long" (414): its sign-in would not fit the cookie.
- A used sign-in is marked in the server's memory, so a callback replayed on another replica fails
  only at the provider, which takes a code once.
- A sign-in counts against the person's REST rate limit and concurrency (`rest.rateLimit`), as a
  request to the token route does. One address takes at most 20 sign-ins a minute. Behind a proxy
  that writes `X-Forwarded-For`, set [`http.trustProxy`](container.md#oauth), or every person
  counts as the proxy's one address.
- A person who may not read the report gets its state, such as "This link is not shared with this
  account", but neither the title nor the source's parameters. The refusal's text, which may name
  the required scopes, stays in the log.
- The report's help links its questions under [`branding.docsUrl`](branding.md#docs), or nowhere
  where it is `null`.
- The page's files carry no version in their names. A browser asks again on every use and gets 304
  while a file is unchanged.
- The page needs `auth.mode` `"oauth"` and an `https` `http.publicUrl`. On loopback it may go
  without one. Its policy allows no inline script or style
  ([security](../security.md#viewer-page)).
- `check-config` names the page's address, the redirect URI to register and the scopes. It warns
  without pivotkit-element or with one outside the range, when `http.enable` leaves out `rest`, when
  the sign-in's scopes lack `rest.requiredScopes`, without `http.trustProxy` behind an `https`
  address, and when a source's `link` is a `/live/` address while the page is off.
- Each sign-in ends with a `viewer` log line: the browser token's ID, or the `code` and `reason` of
  a refusal.

## What the log says { #records-log }

Every answer that started ends with a `records` line, never with a value
([its fields](operations.md#events)). The [viewer page](#records-viewer) writes `viewer` lines of its own.

An answer cut off has `outcome: "error"` and a `reason`:

- `idle`
- `slow`: not read within `writeMs`
- `client`: the reader left
- `timeout`
- `error`

## Sizing { #records-sizing }

By default the route serves one request at a time, server-wide: `rest.records.concurrency` is 1
([limits](#records-limits)). Size for the number of people who open live reports at the same moment.

An answer holds every row of the source. Three places hold it.

- **The browser.** The components encode the rows and compute every view there. The
  [browser benchmark](../concepts/limits.md#measured-in-the-browser) measured about 10 MB for the
  data and 13 MB for the report at 100,000 rows of 9 columns. A rows answer of 50,000 rows takes
  about half of that, as an estimate: it was not measured with the rows route.
- **The host application's server.** It receives the whole answer, then passes it to the page as
  text. Pass it on as text, never as objects of your own: objects of its own language take more
  memory than the text. The answer's size is in the table below.
- **pivotkit-server.** It reads the source as for a report and keeps it in a worker. It writes the
  answer in pieces of about 256 KiB, one piece per read. The main thread holds at most one piece of
  an answer.

Measured in pivotkit-server with `npm run bench:records -w pivotkit-server`. Node 26 on an Apple M4
with 10 cores. A CSV source of 8 columns, the REST handler in one process without sockets, each
answer read to its end. Cold: a fresh server reads the file. Warm: the worker kept the data. RSS
counts the main thread and the workers. The render is a pivot of the same source as csv, through
the [file route](rest.md#downloads).

| Rows | Answer | CPU rows, cold / warm | CPU render, cold / warm | RSS rows, cold / warm | RSS render, cold / warm | Main heap rows, warm |
| --- | --- | --- | --- | --- | --- | --- |
| 10,000 | 0.8 MiB | 197 ms / 18 ms | 205 ms / 7 ms | 43 MiB / 11 MiB | 45 MiB / 0 MiB | 0 MiB |
| 50,000 | 4.2 MiB | 427 ms / 61 ms | 403 ms / 7 ms | 101 MiB / 9 MiB | 98 MiB / 1 MiB | 0 MiB |
| 100,000 | 8.3 MiB | 694 ms / 118 ms | 617 ms / 25 ms | 134 MiB / 5 MiB | 142 MiB / 2 MiB | 0 MiB |

- 50,000 rows is the default row limit. The 100,000 row run raised `rest.records.maxRows`.
- Reading the source costs most. Once the worker keeps the data, a rows request costs more CPU in
  pivotkit-server than a render of the same source. The pivoting then happens in the browser.
- The main thread's heap does not grow with the answer.
- These are numbers of one machine and one run. Measure your own data before you raise a limit.
