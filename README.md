# Velith

Velith is a fast, readable and safe programming language for apps, websites,
AI training and heavy maths. It compiles to native code and to WebAssembly
from one codebase.

> Status: early development. The language is at Phase 0/1 (spec and first
> compiler). Syntax and features can change until v0.1.0 is released.

## Goals

- **Clean syntax.** One clear way to write a thing. Easy to learn.
- **Static types with strong inference.** Few type annotations are needed.
- **Safe by default.** No null pointer crashes. Memory is managed for you.
- **Fast.** Compiles to native code through LLVM and to WebAssembly.
- **Batteries included.** Async, parallelism, maths, AI tensors and a UI kit
  are part of the ecosystem.
- **Clear errors.** Every error has a code, a location and a hint.

## Repository layout

| Path | Contents |
| --- | --- |
| `compiler/` | The Velith compiler (written in TypeScript, no runtime dependencies) |
| `docs/spec/` | Language and toolchain specification |
| `examples/` | Runnable example programs |
| `PROGRESS.md` | What is done and what comes next |
| `TASKS.md` | Open tasks, grouped by phase |
| `DECISIONS.md` | Design decisions and the reasons for them |
| `CHANGELOG.md` | Release history |

## Quick start (from source)

Requirements: Node.js 24 or later and a C compiler (`gcc` or `clang`).

```sh
# Check a program
node compiler/src/cli.ts check examples/hello.vel

# Compile to C, build with gcc and run
node compiler/src/cli.ts run examples/hello.vel

# Build a WebAssembly module (numbers and booleans only for now)
node compiler/src/cli.ts build --target wasm examples/fib.vel -o fib.wasm

# Run the compiler tests
cd compiler && node --test tests/
```

## Documentation

- [Specification index](docs/spec/README.md)
- [Language overview](docs/spec/01-overview.md)
- [Roadmap](ROADMAP.md)

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md). All work goes through pull requests.

## Licence

MIT. See [LICENSE](LICENSE).
