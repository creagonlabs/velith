# Velith

Velith is a fast, readable and safe programming language for apps, websites,
AI training and heavy maths. It compiles to native code and to WebAssembly
from one codebase.

> Status: early development (v0.1.0, Phase 1). The language core works:
> functions, `let`/`var`, `if`/`else`, `while`, `Int`, `Float`, `Bool`,
> `String`, `Unit`, type inference, native builds and a Wasm back end for
> numbers and booleans. Syntax and features can change before v1.0.

## Goals

- **Clean syntax.** One clear way to write a thing. Easy to learn.
- **Static types with strong inference.** Few type annotations are needed.
- **Safe by default.** No null pointer crashes. Memory is managed for you.
- **Fast.** Compiles to native code through LLVM and to WebAssembly.
- **Batteries included.** Async, parallelism, maths, AI tensors and a UI kit
  are part of the ecosystem.
- **Clear errors.** Every error has a code, a location and a hint.

## A first program

```vel
fn fib(n: Int) -> Int {
    if n < 2 {
        return n
    }
    return fib(n - 1) + fib(n - 2)
}

fn main() {
    print(fib(10))
}
```

```sh
$ node compiler/src/cli.ts run examples/fib.vel
55
```

## Quick start (from source)

Requirements: Node.js 24 or later and a C compiler (`gcc` or `clang`).

```sh
# Check a program
node compiler/src/cli.ts check examples/hello.vel

# Compile to C, build and run
node compiler/src/cli.ts run examples/hello.vel

# Build a native binary
node compiler/src/cli.ts build examples/fib.vel -o fib

# Print the generated C
node compiler/src/cli.ts emit-c examples/hello.vel

# Build a WebAssembly module (Int, Float, Bool and Unit; no String yet)
node compiler/src/cli.ts build --target wasm examples/fib.vel -o fib.wasm

# Run the compiler tests (no npm install needed)
cd compiler
node --test "tests/*.test.ts"
```

## What works today (v0.1.0)

- Lexer and parser with line and column positions and clear errors.
- Type checker with local inference: return types, `let` types, integer
  literals that become `Float` when a `Float` is expected.
- Typed IR shared by the back ends.
- C99 back end: built with `clang` (LLVM) or `gcc` into a native binary.
- WebAssembly back end: writes a `.wasm` binary directly.
- `velith check`, `run`, `build`, `build --target wasm` and `emit-c`.

Planned next: structs, enums, lists, generics, modules, the standard
library, the formatter, the linter and the package manager. See
[ROADMAP.md](ROADMAP.md) and [TASKS.md](TASKS.md).

## Repository layout

| Path | Contents |
| --- | --- |
| `compiler/src/` | The Velith compiler: lexer, parser, checker, IR, C and Wasm back ends, CLI |
| `compiler/tests/` | Tests for the compiler, run with `node:test` |
| `scripts/` | Repository lint script used by CI |
| `docs/spec/` | Language and toolchain specification |
| `examples/` | Runnable example programs |
| `.github/workflows/` | CI: tests on Linux, macOS and Windows, lint, secret scan, dependency review |
| `PROGRESS.md` | What is done and what comes next |
| `TASKS.md` | Open tasks, grouped by phase |
| `DECISIONS.md` | Design decisions and the reasons for them |
| `CHANGELOG.md` | Release history |

## Documentation

- [Specification index](docs/spec/README.md)
- [Language overview](docs/spec/01-overview.md)
- [Roadmap](ROADMAP.md)

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md). All work goes through pull requests.

## Licence

MIT. See [LICENSE](LICENSE).
