# Decisions

Every design decision is recorded here with its reason. Newest on top.

## D-0001: The name Velith and its clashes

Date: 2026-12-21. Status: accepted.

The owner chose the name Velith. A name check on 2026-12-21 found:

| Where | Result |
| --- | --- |
| PyPI `velith`, `velith-lang` | 404, not taken |
| npm `velith`, `velith-lang` | 404, not taken |
| crates.io `velith`, `velith-lang` | 404, not taken |
| GitHub repo `creagonlabs/velith` | free, now created |
| GitHub search "velith language" | 0 repos |
| `github.com/epicsagas/Velith` | taken: an AI book publishing tool (Apache-2.0) |
| `velith.com` | taken: an IT services company in Türkiye |
| `velithon.com`, PyPI `velithon` | taken: a Python web framework and a crypto risk tool, similar name only |
| VELITH STUDIOS LTD (UK company 17051638) | taken: an active UK company |
| "Velith Skin" | taken: a skin care business |

Reason for using it anyway: none of the clashes is a programming language.
The owner picked the name, so the project keeps it. No trademark search was
done (none is free and quick). This is not legal advice.

To lower confusion, the project uses these names for its own things:

- Repo and compiler: `velith`, `velithc`.
- npm packages: scope `@velith/` (for example `@velith/ui`).
- Python package: `velith` on PyPI, only if it is still free at publish time.
- Rust crate: `velith` on crates.io, only if it is still free at publish time.

Suggested alternative if the name must change later: **Vela** is also used
widely, so the suggestion is **Velithra** (free on all three registries on
2026-12-21) or **Lithe**. No change is made now.

## D-0002: The compiler is written in TypeScript with no runtime dependencies

Date: 2026-12-21. Status: accepted.

Reason: the cloud build machine has Node.js 24 and gcc, but no Rust or LLVM
toolchain. Node 24 runs TypeScript files directly, so the compiler needs no
build step and no `npm install` to run. The tests use the built-in
`node:test` runner. `typescript` and `@types/node` are dev-only dependencies.

The compiler is a bootstrap tool. A later phase can rewrite the hot parts in
Velith itself (self-hosting). No decision on that yet.

## D-0003: Native code goes through C first, then LLVM

Date: 2026-12-21. Status: accepted, revisit in Phase 7.

The native back end emits C99. `clang` compiles that C with LLVM, and `gcc`
also works. This gives native binaries on Linux, Windows (MinGW or clang-cl)
and macOS without writing an LLVM IR emitter by hand first. A direct LLVM IR
back end is planned for Phase 7 for better speed and debug info.

## D-0004: The language core is small in v0.1

Date: 2026-12-21. Status: accepted.

Reason: a small core that is tested is worth more than a large core that is
half done. v0.1 core: functions, `let`/`var`, `if`/`else`, `while`, `return`,
`break`, `continue`, `Int` (64-bit), `Float` (64-bit), `Bool`, `String`,
`Unit`, arithmetic and logic, calls, recursion, and `print`. Structs, enums,
lists and generics come next, in that order.
