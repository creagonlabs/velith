# Tasks

Status: `[ ]` open, `[x]` done, `[~]` in progress, `[!]` blocked.

## Phase 0: Spec, architecture, repo, CI

- [x] Check the name Velith (registries, GitHub, company registers)
- [x] Create `creagonlabs/velith` (public, MIT)
- [x] Write `DECISIONS.md` and record the name check
- [ ] Write the spec in `docs/spec/`
- [ ] Community files: CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, CHANGELOG, ROADMAP
- [ ] Issue and pull request templates
- [ ] CI: build and test on Linux, macOS, Windows; lint
- [ ] Secret scanning and dependency scanning (Dependabot)
- [ ] First pull request

## Phase 1: Lexer, parser, type checker, first compiler

- [ ] Lexer with spans and clear errors
- [ ] Parser for the v0.1 core grammar
- [ ] Type checker with inference and clear errors
- [ ] Typed IR
- [ ] C back end (native through clang or gcc)
- [ ] Wasm back end (Int, Float, Bool, Unit; no String yet)
- [ ] Test runner and example programs
- [ ] Run test programs end to end (exit test)
- [ ] Release v0.1.0

## Phase 2: Standard library, package manager, tooling

- [ ] Formatter
- [ ] Linter
- [ ] Test runner
- [ ] Package manager with lockfile
- [ ] Real CLI app in Velith

## Phase 3: Web and desktop targets

- [ ] Wasm with String and the web DOM API
- [ ] Desktop windowing (Linux, Windows)

## Phase 4: Mobile targets

- [ ] Android target
- [ ] iOS target (needs a Mac to verify: UNVERIFIED until then)

## Phase 5: Maths and AI

- [ ] Tensors with shape checks
- [ ] Automatic differentiation
- [ ] CPU training loop
- [ ] GPU back ends: CUDA, Metal, ROCm (no GPU here: UNVERIFIED or BLOCKED)

## Phase 6: UI

- [ ] 50 components and 3 design systems
- [ ] Scale to 1000+ components and 100+ design systems

## Phase 7: Optimise, document, polish

- [ ] Benchmarks against C, Rust, Go, Python, TypeScript
- [ ] Direct LLVM IR back end
- [ ] Docs site and playground

## Blocked

- iOS builds: no Mac. UNVERIFIED.
- GPU tests (CUDA, Metal, ROCm): no GPU. UNVERIFIED.
