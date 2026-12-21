# Velith specification

This folder holds the design of the Velith language and its toolchain.
Velith is in early development. Each file marks what is implemented and what
is planned, with the phase number from [TASKS.md](../../TASKS.md).

## Files

| File | Contents |
| --- | --- |
| [01-overview.md](01-overview.md) | What Velith is, its goals, non-goals, target platforms and example programs |
| [02-syntax.md](02-syntax.md) | Lexical rules, grammar, statements, expressions, precedence, built-ins, entry point |
| [03-types.md](03-types.md) | Type system, inference, coercions, error reporting, planned type features |
| [04-memory.md](04-memory.md) | Memory model, safety, planned memory management, C ABI rules |
| [05-concurrency.md](05-concurrency.md) | Planned async, tasks, threads, channels and the data-race rule |
| [06-modules.md](06-modules.md) | Modules, imports, visibility and file layout |
| [07-toolchain.md](07-toolchain.md) | Compiler pipeline, back ends, CLI, diagnostics and planned tools |
| [08-package-manager.md](08-package-manager.md) | Planned package manager, manifest, lockfile, registry and foreign sources |
| [09-roadmap-release.md](09-roadmap-release.md) | Phases 0 to 7 with exit tests, and the release plan |

## Status words used in this spec

- **Implemented**: the compiler does this today and tests cover it.
- **Planned (phase N)**: designed here, not built yet. The phase number is
  the phase in which the work is scheduled.
- **UNVERIFIED**: built or designed, but not tested on the real target.

## The v0.1 core in one paragraph

A Velith program is a set of `fn` declarations in a `.vel` file. It has the
types `Int`, `Float`, `Bool`, `String` and `Unit`, local `let` and `var`
bindings, `if`/`else`, `while`, `return`, `break`, `continue`, arithmetic and
logic, function calls and the `print` built-in. Types are checked before the
program runs. The compiler emits C99 for native builds and a WebAssembly
binary for the web. The program starts at `fn main()`.

## Changing this spec

A change to this spec needs a note in [DECISIONS.md](../../DECISIONS.md) that
says what changed and why. Code and spec must agree. If they differ, that is
a bug.
