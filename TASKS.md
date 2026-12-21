# Tasks

Status: `[ ]` open, `[x]` done, `[~]` in progress, `[!]` blocked.

## Phase 0: Spec, architecture, repo, CI

- [x] Check the name Velith (registries, GitHub, company registers)
- [x] Create `creagonlabs/velith` (public, MIT)
- [x] Write `DECISIONS.md` and record the name check
- [x] Write the spec in `docs/spec/`
- [x] Community files: CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, CHANGELOG, ROADMAP
- [x] Issue and pull request templates
- [x] CI: build and test on Linux, macOS, Windows; lint
- [x] CI secret scan (gitleaks) and dependency review workflow
- [!] Push `.github/workflows/ci.yml` to GitHub: BLOCKED because the given token has no `workflow` scope. The file is ready in the working folder. Fix: push it with a token that has `workflow` scope, or paste it in the GitHub web editor.
- [x] Enable secret scanning, push protection and Dependabot alerts in repo settings (done through the API on 2026-12-21)
- [x] First pull request

## Phase 1: Lexer, parser, type checker, first compiler

- [x] Lexer with spans and clear errors
- [x] Parser for the v0.1 core grammar
- [x] Type checker with inference and clear errors
- [x] Typed IR
- [x] C back end (native through clang or gcc)
- [x] Wasm back end (Int, Float, Bool, Unit; no String yet)
- [x] Test runner and example programs (70 tests)
- [x] Run test programs end to end (exit test)
- [x] Release v0.1.0
- [ ] Confirm CI passes on Linux, macOS and Windows runners
- [ ] Structs: declaration, literal, field access, methods
- [ ] Enums and `match`
- [ ] Lists and generics (`List<T>`)
- [ ] Modules and `import`
- [ ] `if` as an expression
- [ ] Nested functions
- [ ] String concatenation with `+`
- [ ] String interpolation

## Phase 2: Standard library, package manager, tooling

- [ ] Built-ins: `len`, `str`, `int`, `float`, `input`, `assert`
- [ ] Formatter (`velith fmt`)
- [ ] Linter (`velith lint`)
- [ ] Test runner (`velith test`)
- [ ] Debugger
- [ ] Language server
- [ ] Editor extension (VS Code)
- [ ] Package manager with manifest `velith.toml` and lockfile
- [ ] Real CLI app in Velith

## Phase 3: Web and desktop targets

- [ ] Wasm with String (linear memory, allocator)
- [ ] Wasm with the web DOM API and a browser playground
- [ ] Desktop windowing (Linux, Windows)

## Phase 4: Mobile targets

- [ ] Android target
- [ ] iOS target (needs a Mac to verify: UNVERIFIED until then)

## Phase 5: Maths and AI

- [ ] Tensors with shape checks
- [ ] Automatic differentiation
- [ ] CPU training loop
- [ ] GPU back ends: CUDA, Metal, ROCm (no GPU here: UNVERIFIED or BLOCKED)
- [ ] Python ML library interop

## Phase 6: UI

- [ ] Shared primitives and design tokens
- [ ] 50 components and 3 design systems
- [ ] Scale to 1000+ components and 100+ design systems
- [ ] Accessibility and visual checks

## Phase 7: Optimise, document, polish

- [ ] Benchmarks against C, Rust, Go, Python, TypeScript
- [ ] Direct LLVM IR back end
- [ ] Docs site (GitHub Pages) and playground
- [ ] Improve the weakest area

## Blocked

- iOS builds: no Mac. UNVERIFIED.
- GPU tests (CUDA, Metal, ROCm): no GPU. UNVERIFIED.
