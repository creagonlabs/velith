# 09. Roadmap and release plan

## Phases

Each phase ends with an exit test. A release is made only when the exit test
passes and CI is green. If a phase needs hardware that is not available, it
is marked BLOCKED and the work moves on.

### Phase 0: Spec, architecture, repo, CI

- Public repo `creagonlabs/velith` under the MIT licence.
- This specification with example programs.
- Community files, issue and pull request templates.
- CI: build and test on Linux, macOS and Windows; lint; secret and dependency
  scanning.
- **Exit test:** the spec is written with example programs, and CI runs on a
  pull request.

### Phase 1: Lexer, parser, type checker, first compiler

- Lexer, parser and type checker for the v0.1 core.
- Typed IR.
- C99 back end (native through clang or gcc).
- Wasm back end for `Int`, `Float`, `Bool`, `Unit`.
- Tests and runnable examples.
- **Exit test:** test programs run, both as native binaries and as Wasm.
- **Release:** v0.1.0.

### Phase 2: Standard library, package manager, tooling

- Standard library modules.
- Structs, enums, `List`, `Option`, `Result`, generics, closures, modules.
- Memory management: reference counting with a cycle collector.
- Async, tasks, channels, threads.
- Package manager with lockfile and registry.
- Formatter, linter, test runner, debugger, language server, editor
  extension.
- **Exit test:** a real CLI app written in Velith, installed with the package
  manager.
- **Release:** v0.2.0.

### Phase 3: Web and desktop targets

- Wasm back end with `String`, memory and the web DOM API.
- Desktop windows on Linux and Windows.
- **Exit test:** one demo app runs on web, Linux and Windows.
- **Release:** v0.3.0.

### Phase 4: Mobile targets

- Android target.
- iOS target.
- **Exit test:** the same demo app runs on Android and iOS.
- **Note:** iOS needs a Mac to build and verify. Without one, the iOS part is
  UNVERIFIED.
- **Release:** v0.4.0.

### Phase 5: Maths and AI

- Tensors with shape checks, linear algebra, statistics, arbitrary precision.
- Automatic differentiation.
- CPU training of a small model.
- GPU back ends: CUDA, Metal, ROCm.
- Python ML library interop (NumPy, PyTorch).
- **Exit test:** a small model trains correctly on CPU and on GPU.
- **Note:** no GPU is present on the build machine. GPU paths are UNVERIFIED
  or BLOCKED until tested on real hardware.
- **Release:** v0.5.0.

### Phase 6: UI

- First: 50 excellent components and 3 original design systems, built on
  shared primitives and design tokens.
- Then: scale to 1000+ components and 100+ design systems.
- **Exit test:** every item passes tests, accessibility checks and visual
  checks.
- **Release:** v0.6.0, then minor releases as the count grows.

### Phase 7: Optimise, document, polish

- Benchmarks against C, Rust, Go, Python and TypeScript, with published code,
  versions, flags, hardware and raw results. Results show where Velith loses.
- Direct LLVM IR back end.
- Docs site and playground on GitHub Pages.
- Pick the weakest area and improve it.
- **Release:** v1.0.0 when the core is stable.

## Release plan

- **Versioning:** semantic versioning, starting at v0.1.0. Before v1.0.0, a
  minor version can break compatibility. The changes are listed in the
  release notes.
- **Tags:** one Git tag per release, named `vMAJOR.MINOR.PATCH`.
- **GitHub release:** one release per tag, with:
  - release notes written by hand from `CHANGELOG.md`;
  - installable builds for each supported platform (Linux, macOS, Windows
    where CI can build them);
  - source archives (`.tar.gz` and `.zip`);
  - a `SHA256SUMS` file with the checksum of every asset.
- **Only when CI passes:** a release is made from a commit whose CI run is
  green on every platform. No release from a red build.
- **Experimental features:** a feature that is not finished or not tested on
  a platform is marked "experimental" in the release notes and in the docs.
- **Changelog:** every user-visible change is listed in `CHANGELOG.md` under
  "Added", "Changed", "Fixed" or "Removed".
- **Never:** delete a release, rewrite a tag, or force-push a release branch.

## Benchmarks

Benchmarks compare Velith with C, Rust, Go, Python and TypeScript on the same
tasks. The rules:

- Publish the benchmark code, compiler versions, flags and hardware.
- Give one command to reproduce the results.
- Run each benchmark several times. Report the median and the variation.
- Also report compile time, memory use and binary size.
- Write each rival's code fairly. Use NumPy or PyTorch for Python maths and
  AI.
- Show the results where Velith loses. Never invent or cherry-pick numbers.
