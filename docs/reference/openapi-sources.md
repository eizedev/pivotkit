---
title: HTTP sources from an OpenAPI document
description: Use pivotkit-server source-from-openapi to propose a source for one GET operation. See what the command reads, what it writes and which values you need to supply.
---

# HTTP sources from an OpenAPI document { #openapi }

`pivotkit-server source-from-openapi` reads an API's OpenAPI document. It proposes the
configuration of an [HTTP source](sources.md#http) for one of its GET operations:

- the address with its parameters
- the parameters' types and descriptions
- where the rows are
- the fields' descriptions

You review the result, fill in what it leaves to you and add it to your configuration. The command
is for you at the command line. The server never reads the document.

```text
pivotkit-server source-from-openapi <file or https URL> --operation <operationId | "GET /path"> [--id <source id>] [--backend <name>]
```

`--operation` names the operation by its `operationId`. For a document without them, it names the
method and path as the document writes it (`--operation "GET /pet/{petId}"`). An unknown name lists
the document's GET operations in both forms.

The command prints the block as JSON on stdout. On stderr it prints what you must still check and
decide. It exits 0 when it wrote a block. It exits 2 on a usage error, a document it does not read,
or an operation that cannot be a source.

- `--id` names the source. The default is the `operationId`, else the path: `pet-petId`.
- `--backend` names the backend. The default is the document's `info.title` in lower case with `-`,
  else `api`.

`pivotkit-server source-from-openapi --help` lists the options.

With the public Swagger Petstore (OpenAPI 3) document:

```text
$ pivotkit-server source-from-openapi https://petstore3.swagger.io/api/v3/openapi.json --operation findPetsByStatus --backend petstore > petstore.json
```

```json
{
  "httpSources": {
    "backends": {
      "petstore": {
        "url": "TODO: https://... (the document names the relative address /api/v3, which is https://petstore3.swagger.io/api/v3 from the document's address; check it)"
      }
    }
  },
  "sources": {
    "findPetsByStatus": {
      "title": "Finds Pets by status.",
      "description": "Multiple status values can be provided with comma separated strings.",
      "http": {
        "backend": "petstore",
        "path": "/pet/findByStatus",
        "query": {
          "status": "{status}"
        },
        "rows": ""
      },
      "params": {
        "status": {
          "type": "string",
          "required": true,
          "description": "Status values that need to be considered for filter",
          "enum": [
            "available",
            "pending",
            "sold"
          ]
        }
      },
      "fields": {
        "status": {
          "description": "pet status in the store"
        }
      },
      "policy": {
        "default": "hide",
        "fields": {
          "id": "hide",
          "name": "hide",
          "category": "hide",
          "photoUrls": "hide",
          "tags": "hide",
          "status": "hide"
        }
      }
    }
  }
}
```

```text
The API host comes from the document; check it before adding credentials.

Still to decide: 1 value says TODO, and the server refuses the configuration until none does:
  httpSources.backends.petstore.url: TODO: https://... (the document names the relative address /api/v3, which is https://petstore3.swagger.io/api/v3 from the document's address; check it)

Notes:
  - The document's sign-in is not one pivotkit writes for you (petstore_auth: OAuth for people, not client credentials): configure the backend's auth by hand (https://pivotkit.eize.dev/reference/sources/#http-auth); for each person's own access, use tokenExchange.
  - The query parameter "status"'s explode is left out: it makes no difference for a single value.
  - Every field is hidden (sources.findPetsByStatus.policy): set the ones a caller may see to "show", "values" or "summary".

Review these as text the model will read:
  sources.findPetsByStatus.title: "Finds Pets by status."
  sources.findPetsByStatus.description: "Multiple status values can be provided with comma separated strings."
  sources.findPetsByStatus.params.status.description: "Status values that need to be considered for filter"
  sources.findPetsByStatus.params.status.enum: "available, pending, sold"
  sources.findPetsByStatus.fields.status.description: "pet status in the store"

Add the block to your configuration, fill in every TODO, then run pivotkit-server check-config and check-source findPetsByStatus. Docs: https://pivotkit.eize.dev/reference/sources/#openapi
```

The document names its server as `/api/v3`, an address relative to the document's own, so the TODO
names both. Its sign-in is OAuth for people (an implicit flow). The command does not write that. You
configure a token exchange or another backend auth yourself.

## What it reads { #openapi-input }

- **OpenAPI 3.0 or 3.1 in JSON** (`"openapi": "3.1.0"`, also `"3.1"`), at most 5 MiB and 128
  levels deep. The command refuses a YAML document and says how to convert it, for example
  `npx js-yaml openapi.yaml > openapi.json`. js-yaml's command writes a YAML file as JSON. The
  command refuses Swagger 2.0. Convert it to OpenAPI 3 first.
- **A file, or an `https://` URL.** The command fetches a URL once, within 10 seconds and without
  credentials. It uses the guarded fetch of HTTP sources: no redirects, no cloud metadata or
  link-local addresses, and the size limit while it streams. You name the address yourself, so a
  private address is allowed here without `intranet`. For a document behind a sign-in or on plain
  `http://`, download it and pass the file.
- **Local references only.** The command follows `$ref` values that start with `#/`, with these
  limits:
    - own properties only
    - at most 32 in a chain
    - `allOf` at most 8 deep, merging at most 1,000 properties. Each schema is merged once per
      depth, however often it is referenced.
    - one budget of 100,000 nodes for the whole run. Every property read counts against it.
    - finding the operation has a budget of its own, about 200,000 paths.

    A document over a limit is refused, or shortened with a note, quickly. The command never fetches
    a reference to another file or address (`file:`, `https:`, `http://169.254.169.254/...`). It
    names it in a note and goes on without it. It names a circular reference the same way.

## What it writes { #openapi-output }

| From the document | In the block |
| --- | --- |
| The server address (`servers`, the operation's or path's first) | The backend's `url`, as a `TODO` that names the address without a user name, password, query or fragment; an address with variables as written with their defaults (`https://{region}.example.com (region=eu)`); a relative address with what it is relative to the document's URL |
| A server on a private address (a loopback or private IP address, `localhost`, a name of one label or ending in `.local`, `.lan`, `.internal`, `.intranet`, `.corp`, `.home`, `.home.arpa`, `.localdomain`) | A note that the backend needs `intranet: true`; the block does not set it (no name is looked up). A link-local, unspecified or metadata IP address (169.254.0.0/16, fe80::/10, 0.0.0.0, a cloud's metadata address) gets a note that the server refuses it even with `intranet` |
| The operation's path | `http.path`, with each path parameter as `{name}`; a path over 2,000 characters or with an empty segment refuses the operation |
| Path parameters | Required `params` |
| Query parameters | `params` and `http.query`; `required` is kept |
| A parameter's `type`, `enum`, `minLength`, `maxLength`, `minimum`, `maximum`, `format: date`, `description`, `example` | The same keys of the parameter, as far as the server accepts them (an `example` outside the safe characters, a `maxLength` over 256 or an `enum` of more than 100 values is left out or capped, with a note) |
| A parameter's `pattern` | Never copied: a document's regular expression could take very long on a caller's value; a text parameter without a pattern takes letters, digits and `. _ ~ -` only. Write your own pattern where values need more |
| A name that is no parameter's name (`created-after`, `filter[name]`) | The parameter `created_after`, `filter_name`; the query keeps the document's name |
| Header and cookie parameters, array and object values, a `style` or `allowReserved` | Left out, with a note (a path parameter like that refuses the operation) |
| A JSON answer (the first 2xx) that is a list | `http.rows: ""` |
| An object with exactly one list | `http.rows` pointing at it (`/items`) |
| The object's one property in `date-time` format, else its one property named like a time (`generatedAt`, `updated_at`, `timestamp`, ...; a text or a number) | `http.asOf` pointing at it, with a note; two of a kind give none and a note |
| Any other answer | `http.rows` as a `TODO` |
| A `text/csv` answer | `http.format: "csv"` |
| The row's properties | `fields.<name>.description` where the document describes them, and every property in `policy.fields` as `hide`, under `policy.default: "hide"` |
| The operation's `summary` and `description` | The source's `title` and `description` |
| The security scheme | A skeleton of the backend's [sign-in](http-auth.md#http-auth), see below |

Descriptions and other texts lose control characters, terminal escape sequences, bidi controls and
other invisible characters. These stay: a joiner or selector inside an emoji or a keycap, and a
single joiner beside a letter of a script that is not Latin, Greek or Cyrillic, such as Persian or Hindi. Line breaks become
spaces. Texts are cut at 500 characters, a title at 200.

The model reads these texts through `list_sources` and `describe_source`. An API's documentation can
hold instructions meant for a model. So the command prints each text under "Review these as text the
model will read".

Some parameters keep no example and no list of values, and a note names each one:

- a parameter whose name looks like a credential's: `key`, `token`, `secret`, `auth`, `pass`
- a parameter whose example or values look like a credential:
    - a known token prefix such as `sk-`, `ghp_`, `hf_`, `xoxb-`, `AKIA`, `AIza`, `ya29.` or `SG.`
      followed by at least 16 token characters
    - a JWT
    - 32 or more token characters with letters and digits that are no UUID

The command leaves out a query parameter in which the document's own security scheme sends an API
key. A credential never comes from a caller.

The command takes the sign-in from the operation's `security`, else from the document's. It uses the
first alternative of one scheme that maps:

| Security scheme | Backend auth |
| --- | --- |
| `apiKey` in a header | `header` with the header's name (listed for review; `Cookie`, `Authorization`, `Origin`, `Referer` or a header of the connection becomes a `TODO`) and `value: { "env": "TODO: ..." }` |
| `http` with `bearer` | `header` with `prefix: "Bearer "` |
| `http` with `basic` | `header` with `prefix: "Basic "`; the secret holds the base64 of `user:password` |
| `oauth2` with a `clientCredentials` flow | `clientCredentials` with `tokenUrl`, `clientId` and `clientSecret` as `TODO`s and the operation's scopes (a scope starting with `TODO` is left out) |
| An API key in the query or a cookie, OAuth for people, OpenID Connect, mutual TLS, two schemes together | No auth, with a note: configure it by hand; for each person's own access use `tokenExchange` |

## TODO values { #openapi-todo }

Every value you must decide starts with `TODO: `, the same word everywhere, so `grep TODO` finds
them. The server refuses a configuration with a value under `httpSources` or a source's `http` that
still starts with `TODO: `. It checks this right after the keys and their types, before the other
rules. `pivotkit-server check-config` and `serve` exit 2 while one is left:

```text
pivotkit-server: 1 value still says TODO: httpSources.backends.petstore.url; replace each with the real value
```

No address from the document becomes a value by itself. A document could name an attacker's host as
the API or the token endpoint, and that host would then receive your credentials. Check the host,
write it into `url` and `tokenUrl`, then add the credentials. Other texts, such as a title or a
description, are ordinary values. So is a value that is just `TODO`, such as a query value a ticket
API takes.

Then decide which fields a caller may see (`policy.fields`). Test the source with
`pivotkit-server check-config` and [`check-source`](sources.md#check-source). `check-source` also prints the
fields the backend really sends.
