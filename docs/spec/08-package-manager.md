# 08. Package manager

Status: **design only, not built yet (phase 2)**. This file records the plan
so that the manifest format and the registry can be built without breaking
users later.

## Name and commands

The package manager is part of the `velith` command. It is not a separate
program.

| Command | Job |
| --- | --- |
| `velith init` | Create `velith.toml` and `src/main.vel` |
| `velith add <name>[@<version>]` | Add a dependency and update the lockfile |
| `velith remove <name>` | Remove a dependency |
| `velith install` | Install exactly the versions in `velith.lock` |
| `velith update` | Update the lockfile to the newest allowed versions |
| `velith publish` | Check, pack and upload a package to the registry |
| `velith login` | Save a registry token in the user config folder |
| `velith search <text>` | Search the registry index |

## Manifest: `velith.toml`

```toml
[package]
name = "my_app"
version = "0.1.0"
edition = "2026"
description = "A small example app"
license = "MIT"
authors = ["25tonsna"]

[dependencies]
http = "1.2"
json = { version = "0.4", features = ["pretty"] }

[dev-dependencies]
test_helpers = "0.1"

[foreign]
numpy = { source = "pip", version = ">=1.26" }
lodash = { source = "npm", version = "^4.17" }
serde = { source = "cargo", version = "1" }
```

Rules:

- `name` is lowercase letters, digits and `_`, at most 64 characters.
- `version` follows semantic versioning: `MAJOR.MINOR.PATCH`.
- `license` must be an SPDX identifier. Only licences compatible with MIT
  are allowed in the registry (MIT, Apache-2.0, BSD-2-Clause, BSD-3-Clause,
  ISC, Zlib, MPL-2.0, Unlicense, CC0-1.0, and others on an allow list).
  GPL and AGPL packages are rejected.
- `[foreign]` declares packages from other ecosystems (see below).

## Lockfile: `velith.lock`

- The lockfile is always committed to version control.
- It records the exact version, source URL, integrity hash and dependencies
  of every package in the build, including transitive ones.
- `velith install` reads only the lockfile. It never picks a new version.
- The integrity hash is SHA-256 of the package archive. A mismatch stops the
  install.
- The lockfile is written in a stable order, so a change shows only real
  changes in diffs.

Example entry:

```toml
[[package]]
name = "http"
version = "1.2.3"
source = "registry+https://github.com/creagonlabs/velith-registry"
checksum = "sha256:..."
dependencies = ["url 0.3.1", "tls 0.2.0"]
```

## Versioning

- Versions follow semver: `MAJOR.MINOR.PATCH`.
- Requirements: `1.2.3` (exact), `^1.2.3` (compatible: >=1.2.3, <2.0.0),
  `~1.2.3` (>=1.2.3, <1.3.0), `>=1.2, <2.0`, `*`.
- Version resolution picks the highest version that satisfies all
  requirements. If no version satisfies all, the error shows the conflict and
  which packages asked for which range.
- A `0.x` version treats the minor number as the breaking number, as semver
  says.
- A published version can never be changed or deleted. A mistake gets a new
  version.

## Registry

The registry is a static index plus content-addressed archives, hosted on
GitHub:

- **Index**: a public Git repository (`creagonlabs/velith-registry`) with one
  small JSON file per package: name, description, licence, versions, each
  version's dependencies and archive checksum.
- **Archives**: `.tar.gz` files named by their SHA-256 hash, stored as
  GitHub release assets. A hash names exactly one archive, so a mirror cannot
  change the contents.
- **Clients** download the index once and update it with `git pull` or an
  HTTP fetch. No server is needed to read packages. This keeps hosting free.
- **Publishing** needs a token. `velith publish` checks the manifest, runs
  the tests, builds the archive, uploads it and opens a change to the index
  that a registry bot merges after checks pass.
- **Mirrors** can copy the index and archives. The lockfile checksums make a
  mirror safe to use.

## Foreign sources: pip, npm, cargo

Velith can install packages from other ecosystems. These packages are
wrapped, not rewritten:

- `pip:` packages are installed into a private virtual environment for the
  project. Velith calls them through the Python interop layer (phase 2+).
- `npm:` packages are installed into the project's `node_modules` folder.
  Velith calls them through the JavaScript interop layer (phase 3).
- `cargo:` crates are built with `cargo` into a static library. Velith calls
  them through the C ABI or the Rust interop layer.

Rules for foreign packages:

- They are recorded in `velith.lock` with their exact version and hash, like
  Velith packages.
- Their licences are checked against the allow list. A package with a
  disallowed licence is refused with a clear message.
- They are not re-published to the Velith registry. The registry holds only
  Velith packages.
- A foreign package that needs a tool that is not installed (for example
  `python3` or `node`) gives an error that names the missing tool.

## Naming

- Velith package names are unique in the registry.
- npm packages published by the project use the scope `@velith/` (for
  example `@velith/ui`). The scope is reserved for official packages.
- The Python package name is `velith`, if it is still free at publish time.
- The Rust crate name is `velith`, if it is still free at publish time.

## Security

- Every archive is checked against its SHA-256 hash before use.
- `velith publish` refuses to upload secrets or files listed in `.gitignore`.
- The registry runs secret scanning and licence checks on every publish.
- Install scripts are not run by default. A package that needs a build step
  declares it in the manifest, and the user sees it before it runs.
