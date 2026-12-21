# Progress

Last update: 2026-12-21 (turn 1).

## Current phase

Phase 0: complete. Phase 1: first compiler works; exit test reached for the
v0.1 core (test programs run natively and in Wasm). Release v0.1.0.
Phase 1 continues with structs, enums, lists and generics.

## Done

- Name check, GitHub repo `creagonlabs/velith` (public, MIT).
- Phase 0 spec in `docs/spec/` (9 documents plus index).
- Community files: CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, ROADMAP,
  CHANGELOG, issue templates, pull request template.
- Compiler in `compiler/src/` (TypeScript, Node 24, zero runtime deps):
  lexer, parser, type checker with inference, typed IR, C99 back end,
  Wasm back end (Int, Float, Bool, Unit), CLI (`check`, `run`, `build`,
  `build --target wasm`, `emit-c`).
- 70 tests pass locally with gcc; `tsc --noEmit` passes.
- Examples: `hello.vel`, `fib.vel`, `factorial.vel`, `pi.vel`.
- CI workflow (ubuntu, macos, windows; gcc and clang; lint; gitleaks;
  dependency review) and `scripts/lint_repo.mjs`. BLOCKED: `.github/workflows/ci.yml`
  is in the working folder but not pushed, because the given token has no
  `workflow` scope. Until it is pushed, GitHub CI does not run.
- First pull request merged; v0.1.0 tagged and released.

## Next steps (exact)

1. Push `.github/workflows/ci.yml` with a token that has `workflow` scope
   (or paste it in the GitHub web editor), then check the first CI run for
   Linux, macOS and Windows and fix any platform problem. (macOS and Windows
   are UNVERIFIED until then.)
2. Enable secret scanning, push protection and Dependabot alerts if the API
   allows it for this repo.
3. Phase 1 next: structs (declaration, literal, field access), then enums,
   then `List<T>` with generics. Spec change in `docs/spec/` + DECISIONS
   first. Add tests in `compiler/tests/` for both back ends.
4. Standard library built-ins: `len`, `str`, `int`, `float`, `assert`
   (spec 02 lists them as planned, phase 2).
5. Wasm: String support (phase 3) needs linear memory layout and a string
   print import.

## Open questions

None.
