# Decisions

Every design decision is recorded here with its reason. Newest on top.

## D-0011: CI workflow is ready but not pushed yet

Date: 2026-12-21. Status: blocked, not a design choice.

The GitHub token given for this project has `repo` scope but no `workflow`
scope. GitHub rejects a push that adds `.github/workflows/ci.yml` with that
token. The workflow file is complete in the working folder (tests on Linux,
macOS and Windows with gcc and clang; strict type check; repository lint;
gitleaks secret scan; dependency review). It is not in the repository yet.
Until it is pushed with a token that has `workflow` scope (or pasted in the
GitHub web editor), GitHub Actions does not run. All other checks were run
locally on Linux with gcc 13.3 and Node 24.22 and passed.

## D-0010: Error code split between E0301 and E0307

Date: 2026-12-21. Status: accepted.

E0301 is a type mismatch between two types, for example an `Int` variable
added to a `Float`, an argument of the wrong type, or an assignment of the
wrong type. E0307 is an operator used on a type for which it has no meaning,
for example `"a" + "b"`, `1.5 % 2.0`, `"a" < "b"` or `!1`.
Reason: the message can then give the right hint in both cases.

## D-0009: Integer overflow wraps; division by zero is a runtime error

Date: 2026-12-21. Status: accepted. Spec change in `docs/spec/02-syntax.md`.

`Int` is 64-bit two's complement and arithmetic overflow wraps around, with
no panic and no undefined behaviour. The C back end uses `-fwrapv` and
`uint64_t`-safe helpers so the result is the same as in Wasm, where `i64`
arithmetic wraps by definition. Integer division or remainder by zero stops
the program with a message on standard error and exit code 1
(`INT64_MIN / -1` gives `INT64_MIN`; remainder gives 0). `Float` follows
IEEE 754: division by zero gives infinity or NaN, as in C and Wasm.

Reason: the same program must give the same result on every target.

## D-0008: Parameters are immutable

Date: 2026-12-21. Status: accepted.

Function parameters behave like `let` bindings. To change a parameter value,
copy it into a local `var`. Reason: it matches `let` by default and keeps
functions easy to reason about. No spec text conflicts: the spec says
assignment is allowed for `var` only.

## D-0007: No variables or parameters of type `Unit`

Date: 2026-12-21. Status: accepted.

`Unit` means "no value". It cannot be stored in a variable or passed as a
parameter, so `let x = print(1)` is error E0301. An expression that returns
`Unit` (such as `print`) can still be used as a statement, and `return
print(1)` is allowed in a function that returns `Unit`.
Reason: there is nothing to store, and the Wasm back end has no `Unit`
local. This is a small addition to `docs/spec/02-syntax.md`.

## D-0006: Wasm host imports and float formatting

Date: 2026-12-21. Status: accepted.

The Wasm back end imports `print_i64`, `print_f64` and `print_bool` from the
module `env`, and imports only the ones the program uses. `main` and every
other Velith function are exported by their Velith name. The Wasm back end
rejects `String` with error E0401 (planned for phase 3). Floats print as C
`%.15g` on every target; the Wasm host must format floats the same way
(the test runner uses `formatG`, which matches `%.15g` for the tested
values, but exact digits in edge cases are UNVERIFIED against a browser
host). Reason: a host print function keeps the Wasm module free of a
formatter, and matches the C back end.

## D-0005: Diagnostic format and error code ranges

Date: 2026-12-21. Status: accepted.

Format: `error[CODE]: message`, then `--> file:line:col`, the source line,
a caret under the problem, and an optional `= help:` line. Codes:

- E01xx lexer: E0101 bad character, E0102 unterminated string, E0103 bad
  escape, E0104 unterminated block comment, E0105 bad number literal.
- E02xx parser: E0201 expected a token, E0202 unexpected token, E0203 bad
  top-level item or reserved keyword.
- E03xx checker: E0301 type mismatch, E0302 unknown name, E0303 wrong
  argument count, E0304 not a function, E0306 assignment to `let`,
  E0307 operator not defined for type, E0310 `break`/`continue` outside a
  loop, E0311 duplicate function, E0312 missing return on some path,
  E0314 unknown type, E0315 duplicate parameter, E0316 built-in name reused,
  E0317 bad or missing `main`.
- E04xx driver and back ends: E0401 unsupported by the Wasm back end,
  E0402 no C compiler, E0403 C compiler failed, E0404 cannot read file,
  E0405 bad command line.

The source is the authority for the exact list; this entry lists the codes
in use at v0.1.0. Reason: codes stay stable across releases.

## D-0004: The language core is small in v0.1

Date: 2026-12-21. Status: accepted.

Reason: a small core that is tested is worth more than a large core that is
half done. v0.1 core: functions, `let`/`var`, `if`/`else`, `while`, `return`,
`break`, `continue`, `Int` (64-bit), `Float` (64-bit), `Bool`, `String`,
`Unit`, arithmetic and logic, calls, recursion, and `print`. Structs, enums,
lists and generics come next, in that order.

## D-0003: Native code goes through C first, then LLVM

Date: 2026-12-21. Status: accepted, revisit in Phase 7.

The native back end emits C99. `clang` compiles that C with LLVM, and `gcc`
also works. This gives native binaries on Linux, Windows (MinGW or clang-cl)
and macOS without writing an LLVM IR emitter by hand first. A direct LLVM IR
back end is planned for Phase 7 for better speed and debug info.

## D-0002: The compiler is written in TypeScript with no runtime dependencies

Date: 2026-12-21. Status: accepted.

Reason: the cloud build machine has Node.js 24 and gcc, but no Rust or LLVM
toolchain. Node 24 runs TypeScript files directly, so the compiler needs no
build step and no `npm install` to run. The tests use the built-in
`node:test` runner. `typescript` and `@types/node` are dev-only dependencies
(locked in `compiler/package-lock.json`). The compiler avoids TypeScript
`enum` and other syntax that Node cannot erase.

The compiler is a bootstrap tool. A later phase can rewrite the hot parts in
Velith itself (self-hosting). No decision on that yet.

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

## Spec corrections made while building the compiler

- `docs/spec/01-overview.md`: the pi example output was given as "about
  9.86797". The real output is `9.86360740008937`. Corrected to the measured
  value.
- `docs/spec/02-syntax.md`: added the overflow rule (D-0009) and clarified
  that division and remainder by zero is a runtime error on `Int` only.
