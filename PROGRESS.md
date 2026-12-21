# Progress

Last update: 2026-12-21 (turn 1).

## Current phase

Phase 0 (spec, architecture, repo, CI): in progress.
Phase 1 (lexer, parser, type checker, first compiler): started.

## Done

- Name check, GitHub repo `creagonlabs/velith` created (public, MIT).
- Base files: `LICENSE`, `README.md`, `.gitignore`, tracking files.

## Next steps (exact)

1. Finish Phase 0: spec in `docs/spec/`, community files, CI workflow with
   lint, test, secret scan and dependency scan. Open PR, merge when green.
2. Phase 1: compiler front end (lexer, parser, type checker with inference),
   typed IR, C back end (gcc/clang) and Wasm back end. Tests and examples.
3. Enable secret scanning, push protection and Dependabot on the repo.
4. Tag `v0.1.0` after Phase 1 exit test passes: test programs run.

## Open questions

None.
