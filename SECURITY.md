# Security policy

## Scope

These are in scope:

- the packages in this repository: `pivotkit-core`, `pivotkit-react`, `pivotkit-element`,
  `pivotkit-xlsx`, `pivotkit-report`, `pivotkit-node`, `pivotkit-cli`, `pivotkit-server` and
  `pivotkit-mcp`
- the container image built from it

pivotkit treats these as untrusted: a view, also called a report template, the data, a loaded CSV,
JSON or workbook file and a host's theme tokens. For the REST service and the MCP server also the
callers, their views, parameters and data, and an AI model.

A [print template](https://pivotkit.eize.dev/reference/print-template/) is not among them. It is
trusted like code: its own markup goes into the report as it is, scripts and remote resources
included. It comes from the host, the operator or the person who runs the command line. Never take
one from someone you would not let write code for you. What pivotkit fills into a template is
untrusted: a value that becomes markup, a link or code there is in scope.

Report a way to:

- run code from any of them
- load or read what a user should not, such as a file outside the directories
  `pivotkit-cli --allow-dir` names, or a resource from an HTML report
- make an exported CSV, XLSX, HTML report or SVG dangerous to open, with the exceptions below for CSV
- make the server send a request it should not, known as SSRF, past the address rules in
  [Security](https://pivotkit.eize.dev/security/#http-sources): through an HTTP source, a parameter,
  an upload store or the issuer's metadata
- leak a token, a backend's secret or a download link into a result, a log line, an error or a page
- open a download link as someone other than the person it belongs to, after it expired, or a second
  time
- get a field's values or rows above the level the policy gives a caller or a model
- exhaust memory or CPU around the limits, or far beyond what the
  [Limits](https://pivotkit.eize.dev/concepts/limits/#limits) page says the defaults allow

Two things about CSV are outside that promise on purpose:

- A CSV written without the guard: **CSV, unchanged** in the menus, `formulaGuard: false` in the library
  and `--formula-guard off` on the command line. It holds every text as it is, for a database or another
  program, so a spreadsheet can run a text in it as a formula. A file from the menus has a name that ends
  in `-unchanged.csv`. The other two take the name they are given. The application or the server's
  operator can turn the menus' entry off.
- What [Security](https://pivotkit.eize.dev/security/#exports) lists as not covered by the guard.

Every other CSV guards such texts. The same page has the rules.

A view cannot run code, but it decides how much work the engine does. The limits in `LIMITS` count
that work before the memory it guards is allocated, or while it grows. The defaults suit a browser
tab: a pivot at the defaults can still take seconds and up to about 1.5 GB. The data itself, rows
times columns, is the host's to bound: only its rows are limited. A host that takes views or data from
untrusted users lowers the limits to what its reports need and catches `PivotkitError`.

A vulnerability in a dependency, such as Apache ECharts or fflate, belongs to that project. Tell us
too if a package ships an affected version.

## Reporting a vulnerability

Please report privately through GitHub's
[Report a vulnerability](https://github.com/eizedev/pivotkit/security/advisories/new)
(Security tab, Advisories), not in a public issue. If you cannot use GitHub, email `oss@eize.dev`.

Include the package and version, the host (browser, framework), steps to reproduce and what you
expected.

## The container image

Grype scans the container image for known vulnerabilities that have a fix: on every pull request
that changes it, and weekly against the published `latest`. Older release images are not scanned.
The public log, and the issue a weekly finding opens, say only how many findings there are of each
severity. The findings themselves go to the repository's code scanning, which only maintainers see.
A critical or high finding with a fix in `latest` leads to a patch release.

## Supported versions

The latest released version of each package.
