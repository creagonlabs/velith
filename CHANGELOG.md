# Changelog

All notable changes to Velith are recorded in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Velith follows [Semantic Versioning](https://semver.org/) from v0.1.0.

## [Unreleased]

### Planned

- Structs, enums, lists and generics in the type checker and both back ends.
- Standard library, formatter, linter, test runner and package manager.

## [0.1.0] - 2026-12-21

First release. Early development; the language core is experimental.

### Added

- Project setup: public repository, MIT licence, tracking files, community
  files, issue and pull request templates.
- Phase 0 specification in `docs/spec/`: overview, syntax, types, memory
  model, concurrency model, modules, toolchain, package manager design,
  roadmap and release plan.
- CI: compiler tests on Linux, macOS and Windows; tests with both gcc and
  clang on Linux; strict TypeScript type check; repository lint; secret scan;
  dependency review on pull requests.
- Compiler written in TypeScript for Node.js 24 with zero runtime
  dependencies (dev-only: `typescript`, `@types/node`):
  - lexer with line and column tracking and error codes E01xx;
  - parser for the v0.1 core with error codes E02xx;
  - type checker with inference, return-path checks and error codes E03xx;
  - typed IR shared by both back ends;
  - C99 back end, built with clang (LLVM) or gcc;
  - WebAssembly back end for `Int`, `Float`, `Bool` and `Unit` (`String`
    returns error E0401);
- Command line: `velith check`, `run`, `build`, `build --target wasm`,
  `emit-c`, `--version`, `--help`.
- Examples: `hello.vel`, `fib.vel`, `factorial.vel`, `pi.vel`.
- 70 compiler tests covering the lexer, parser, type checker, diagnostics,
  the native back end and the Wasm back end.

### Known limits

- `String` is not supported by the Wasm back end yet (planned for phase 3).
- No structs, enums, lists, generics or modules yet.
- No formatter, linter, package manager or standard library yet.
- Native builds use GCC or Clang through generated C; a direct LLVM IR back
  end is planned for phase 7.
- No prebuilt binaries: run the compiler from source with Node.js 24.

[Unreleased]: https://github.com/creagonlabs/velith/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/creagonlabs/velith/releases/tag/v0.1.0
