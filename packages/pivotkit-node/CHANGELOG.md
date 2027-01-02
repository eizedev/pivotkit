# Changelog

All notable changes to `pivotkit-node` are documented in this file. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this package adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.11.0] - 2027-01-02

### Changed

- Depends on `pivotkit-core` `^0.20.0` (was `^0.19.0`), `pivotkit-report` `^0.16.0` (was `^0.15.0`) and
  `pivotkit-xlsx` `^0.17.0` (was `^0.16.0`).

## [0.10.0] - 2026-12-31

### Changed

- Depends on `pivotkit-core` `^0.19.0` (was `^0.18.0`), `pivotkit-xlsx` `^0.16.0` (was `^0.15.0`)
  and `pivotkit-report` `^0.15.0` (was `^0.14.0`).

## [0.9.0] - 2026-12-29

### Added

- `pivotkit-node/rest` names the direct download's warning header (`FILE_WARNINGS`)
  ([#1685](https://github.com/eizedev/pivotkit/issues/1685),
  [#1710](https://github.com/eizedev/pivotkit/pull/1710), thanks @KirDE).

### Changed

- Depends on `pivotkit-core` `^0.18.0` (was `^0.17.0`), `pivotkit-xlsx` `^0.15.0` (was `^0.14.0`)
  and `pivotkit-report` `^0.14.0` (was `^0.13.0`).

## [0.8.0] - 2026-12-28

### Changed

- Depends on `pivotkit-core` `^0.17.0` (was `^0.16.1`), `pivotkit-report` `^0.13.0` (was `^0.12.1`) and
  `pivotkit-xlsx` `^0.14.0` (was `^0.13.1`).

### Security

- This release fixes a vulnerability. Update every pivotkit package you use. Details:
  [security advisory](https://github.com/eizedev/pivotkit/security/advisories/GHSA-w7qv-76v5-wjqp).

## [0.7.1] - 2026-12-27

### Changed

- Depends on `pivotkit-core` `^0.16.1` (was `^0.16.0`), `pivotkit-xlsx` `^0.13.1` (was `^0.13.0`)
  and `pivotkit-report` `^0.12.1` (was `^0.12.0`).

### Security

- This release fixes a vulnerability. Update every pivotkit package you use. Details:
  [security advisory](https://github.com/eizedev/pivotkit/security/advisories/GHSA-r64w-5r7h-rfjv).

## [0.7.0] - 2026-12-23

### Changed

- Depends on `pivotkit-core` `^0.16.0` (was `^0.15.1`), `pivotkit-report` `^0.12.0` (was `^0.11.2`)
  and `pivotkit-xlsx` `^0.13.0` (was `^0.12.1`).

## [0.6.2] - 2026-12-14

### Changed

- Depends on `pivotkit-core` `^0.15.1` (was `^0.15.0`), `pivotkit-report` `^0.11.2` (was `^0.11.1`)
  and `pivotkit-xlsx` `^0.12.1` (was `^0.12.0`).

## [0.6.1] - 2026-12-14

### Changed

- Depends on `pivotkit-report` `^0.11.1` (was `^0.11.0`).

## [0.6.0] - 2026-12-13

### Changed

- Depends on `pivotkit-core` `^0.15.0` (was `^0.14.0`), `pivotkit-report` `^0.11.0` (was `^0.10.0`)
  and `pivotkit-xlsx` `^0.12.0` (was `^0.11.0`).

## [0.5.1] - 2026-12-12

### Added

- `NETWORK_CODE_LENGTH` in `pivotkit-node/net`: the most characters of a connection's code the
  front ends pass on (64) ([#738](https://github.com/eizedev/pivotkit/issues/738),
  [#1322](https://github.com/eizedev/pivotkit/pull/1322), thanks @KirDE).

### Changed

- `retryAfterSeconds` reads digits as seconds however many there are; its `maxDigits` option is
  gone ([#738](https://github.com/eizedev/pivotkit/issues/738),
  [#1322](https://github.com/eizedev/pivotkit/pull/1322), thanks @KirDE).

## [0.5.0] - 2026-12-10

### Changed

- Depends on `pivotkit-core` `^0.14.0` (was `^0.13.0`), `pivotkit-report` `^0.10.0` (was `^0.9.0`)
  and `pivotkit-xlsx` `^0.11.0` (was `^0.10.0`).

## [0.4.0] - 2026-12-01

### Changed

- Depends on `pivotkit-core` `^0.13.0` (was `^0.12.1`), `pivotkit-report` `^0.9.0` (was `^0.8.1`)
  and `pivotkit-xlsx` `^0.10.0` (was `^0.9.1`).

## [0.3.1] - 2026-11-30

### Changed

- Depends on `pivotkit-core` `^0.12.1` (was `^0.12.0`), `pivotkit-report` `^0.8.1` (was `^0.8.0`)
  and `pivotkit-xlsx` `^0.9.1` (was `^0.9.0`).

## [0.3.0] - 2026-11-29

### Changed

- Depends on `pivotkit-core` `^0.12.0`, `pivotkit-report` `^0.8.0` and `pivotkit-xlsx` `^0.9.0`.

## [0.2.0] - 2026-11-26

### Changed

- Depends on `pivotkit-core` `^0.11.0`, `pivotkit-report` `^0.7.0` and `pivotkit-xlsx` `^0.8.0`.

### Fixed

- `EISDIR` from `link()` counts as "no hard links", so `writeNew` and `writeSafe` with `exclusive`
  write in place. libuv reports Windows' `ERROR_INVALID_FUNCTION` as `EISDIR`, the error reported for
  hard links on FAT and exFAT. This was not tested on Windows.

## [0.1.0] - 2026-11-24

### Added

- The first release: the file handling of `pivotkit-cli/files` and the REST contract of
  `pivotkit-cli/rest`, which pivotkit-cli and pivotkit-server now share from here. `writeNew` and
  `writeSafe` with `exclusive` also work on file systems without hard links, such as FAT, exFAT and
  some SMB mounts.
- `pivotkit-node/net`: `ipBytes`, `isLoopback`, `retryAfterSeconds` and `networkCodeOf`, the one copy
  of how both front ends read addresses, Retry-After headers and failed connections.
  `NETWORK_FAILURES` is the one table of a failed connection's codes: the command line's words and
  which codes may work again.
- `CliError` extends `CodedError` of `pivotkit-core/internal`.

[Unreleased]: https://github.com/eizedev/pivotkit/compare/pivotkit-node@0.11.0...HEAD
[0.11.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-node@0.10.0...pivotkit-node@0.11.0
[0.10.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-node@0.9.0...pivotkit-node@0.10.0
[0.9.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-node@0.8.0...pivotkit-node@0.9.0
[0.8.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-node@0.7.1...pivotkit-node@0.8.0
[0.7.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-node@0.7.0...pivotkit-node@0.7.1
[0.7.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-node@0.6.2...pivotkit-node@0.7.0
[0.6.2]: https://github.com/eizedev/pivotkit/compare/pivotkit-node@0.6.1...pivotkit-node@0.6.2
[0.6.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-node@0.6.0...pivotkit-node@0.6.1
[0.6.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-node@0.5.1...pivotkit-node@0.6.0
[0.5.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-node@0.5.0...pivotkit-node@0.5.1
[0.5.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-node@0.4.0...pivotkit-node@0.5.0
[0.4.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-node@0.3.1...pivotkit-node@0.4.0
[0.3.1]: https://github.com/eizedev/pivotkit/compare/pivotkit-node@0.3.0...pivotkit-node@0.3.1
[0.3.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-node@0.2.0...pivotkit-node@0.3.0
[0.2.0]: https://github.com/eizedev/pivotkit/compare/pivotkit-node@0.1.0...pivotkit-node@0.2.0
[0.1.0]: https://github.com/eizedev/pivotkit/releases/tag/pivotkit-node@0.1.0
