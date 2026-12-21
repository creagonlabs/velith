# 07. Toolchain architecture

## The compiler

The compiler is written in TypeScript and runs on Node.js 24 or later. It has
no runtime dependencies (decision D-0002 in [DECISIONS.md](../../DECISIONS.md)).
Node 24 runs TypeScript files directly, so the compiler needs no build step.
Tests use the built-in `node:test` runner. `typescript` and `@types/node` are
development-only dependencies.

The compiler is a bootstrap tool. Hot parts may later be rewritten in Velith
(self-hosting). No decision on that yet.

## Pipeline

```
source (.vel)
  -> lexer        tokens with line and column
  -> parser       AST
  -> type checker typed IR (all types resolved, no inference left)
  -> back ends
       C99        -> clang (LLVM) or gcc -> native binary
       Wasm       -> .wasm binary
```

### Front end

| Stage | File | Job |
| --- | --- | --- |
| Lexer | `compiler/src/lexer.ts` | Turns text into tokens. Skips comments and spaces. Reports bad characters and unterminated strings or comments. |
| Parser | `compiler/src/parser.ts` | Builds the AST from tokens. Reports syntax errors with a hint. |
| Type checker | `compiler/src/checker.ts` | Infers and checks types. Builds the typed IR. Reports type errors. |

### Typed IR

The typed IR (`compiler/src/ir.ts`) is a small tree of functions, statements
and expressions. Every expression has a resolved type. Both back ends read
only the IR, never the AST. This keeps the back ends independent and makes
new back ends easy to add.

### Back ends

| Back end | File | Output | Status |
| --- | --- | --- | --- |
| C99 | `compiler/src/codegen_c.ts` | C source, built with `clang` (LLVM) or `gcc` | Implemented for the v0.1 core |
| WebAssembly | `compiler/src/codegen_wasm.ts` | `.wasm` binary, written directly (no external assembler) | Implemented for `Int`, `Float`, `Bool`, `Unit`; `String` is planned (phase 3) |
| LLVM IR | planned | `.ll` file for `llc` and `opt` | Planned (phase 7) |

Why C first: `clang` compiles C with LLVM, and `gcc` is on almost every
machine. This gives native code on Linux, Windows and macOS early, without
writing an LLVM IR emitter by hand. A direct LLVM IR back end comes in phase
7 for better speed, debug info and optimization control.

### Wasm back end details (v0.1)

- Each Velith function becomes one Wasm function. `main` is exported.
- `Int` is `i64`, `Float` is `f64`, `Bool` is `i32`, `Unit` is no value.
- `print` calls host imports: `print_i64`, `print_f64`, `print_bool`. The
  host (browser or Node.js) supplies them.
- `String` is not supported yet. Using a string with the Wasm target is an
  error with code `E04xx`.
- Integer division by zero traps, as Wasm requires.

### C back end details (v0.1)

- Function names get the prefix `vel_` to avoid clashes with C names.
- Integer division and remainder call small helper functions that check for
  zero and stop the program with a message on standard error.
- `print` uses `printf` with `%lld` for `Int`, `%.15g` for `Float`, and
  `true`/`false` for `Bool`.
- Generated C is C99. It compiles with `clang -O2` and `gcc -O2`.

## Command line

The command is `velith` (run from source as `node compiler/src/cli.ts`).

| Command | Job | Status |
| --- | --- | --- |
| `velith check <file>` | Lex, parse and type-check. Print errors. No output files. | Implemented |
| `velith run <file>` | Build for the host and run the program. | Implemented |
| `velith build <file> -o <out>` | Build a native binary. | Implemented |
| `velith build --target wasm <file> -o <out.wasm>` | Build a Wasm module. | Implemented |
| `velith emit-c <file>` | Print the generated C to standard output. | Implemented |
| `velith fmt` | Format source files. | Planned (phase 2) |
| `velith lint` | Report style and likely bugs. | Planned (phase 2) |
| `velith test` | Find and run `test` blocks. | Planned (phase 2) |
| `velith add`, `remove`, `install`, `publish` | Package manager commands. | Planned (phase 2) |
| `velith repl` | Interactive prompt. | Planned (phase 2) |

## Diagnostics

Every error has this shape:

```
error[E0101]: expected expression
 --> examples/bad.vel:4:13
  |
4 |     let x =
  |             ^ expected an expression
  = help: write a value after `=`
```

- The first line gives the severity (`error` or `warning`), a code and a
  short message.
- The second line gives the file, line and column.
- The source line is shown with a caret under the problem.
- An optional `= help:` line gives a hint.
- Warnings use the same shape with `warning[Wxxxx]`.

Error code groups:

| Range | Stage | Examples |
| --- | --- | --- |
| `E01xx` | Lexer | bad character, unterminated string, unterminated block comment |
| `E02xx` | Parser | expected expression, missing `}`, bad statement |
| `E03xx` | Type checker | type mismatch, unknown name, wrong argument count, missing return |
| `E04xx` | Driver and back ends | file not found, unsupported feature for a target, C compiler failed |

The exact list of codes lives in the compiler source and grows with it.

## Planned tools

| Tool | Job | Phase |
| --- | --- | --- |
| Formatter | One canonical style. No options to argue about. | 2 |
| Linter | Style rules and likely bugs, with fixes where safe. | 2 |
| Test runner | `test "name" { ... }` blocks, clear pass and fail output. | 2 |
| Debugger | Breakpoints and stepping through DWARF debug info from the C back end. | 2 |
| Language server (LSP) | Completion, go to definition, find references, inline errors, formatting. | 2 |
| Editor extension | VS Code first, then others that use LSP. | 2 |
| Docs site | Generated reference plus guides. Hosted on GitHub Pages. | 7 |
| Playground | Compile and run Velith in the browser with the Wasm back end. Hosted on GitHub Pages. | 7 |

## Testing

- Unit tests for the lexer, parser and type checker.
- End-to-end tests: compile each example to C, build it, run it, compare the
  output. Compile to Wasm, run it in Node.js with host imports, compare the
  output.
- CI runs the tests on Linux, macOS and Windows for every pull request.
