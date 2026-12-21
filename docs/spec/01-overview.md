# 01. Overview

## What Velith is

Velith is a general-purpose programming language. It aims to be:

- **Fast.** Programs compile to native machine code through LLVM, or to
  WebAssembly for the browser. There is no interpreter in the shipped path.
- **Readable.** The syntax is small and regular. There is one clear way to
  write a thing.
- **Safe.** Types are checked before the program runs. There are no null
  pointers. Memory is managed for you.
- **Easy to learn.** The core fits in one short document. Errors point to the
  exact place and give a hint.
- **Broad.** One codebase should reach apps, websites, AI training and heavy
  maths, with a standard library, a package manager and a UI kit.

## Goals

1. Clean, consistent syntax with static types and strong inference.
2. Safe memory by default.
3. Async and parallelism built into the language.
4. Clear error messages with codes, locations and hints.
5. Native code through LLVM and WebAssembly output.
6. One codebase for web, iOS, Android, Linux and Windows.
7. C ABI interop first, then Python, JavaScript/TypeScript, Rust, Swift and
   Kotlin.
8. A package manager with lockfiles, versioning and a registry. It can also
   install packages from pip, npm and cargo.
9. Tensors with shape checks, automatic differentiation, GPU support and
   distributed training for AI and maths.
10. A large set of accessible UI components and original design systems.
11. A full toolchain: compiler, formatter, linter, test runner, debugger,
    language server, editor extension, docs site and playground.

## Non-goals

- Velith is not a replacement for C in kernel or firmware work. It targets
  applications, services, maths and AI.
- Velith does not copy the look of any brand or product. UI components and
  design systems are original.
- Velith does not promise a feature before it is tested. An untested feature
  is marked experimental or UNVERIFIED.

## Target platforms

| Platform | Status |
| --- | --- |
| Linux (x86_64) | Native through the C99 back end. Implemented in v0.1 core. |
| Windows (x86_64) | Same back end. Planned verification in CI (phase 1). |
| macOS (x86_64, arm64) | Same back end. Planned verification in CI (phase 1). |
| Web (WebAssembly) | Direct Wasm back end. Implemented for Int, Float, Bool, Unit. String is planned (phase 3). |
| Android | Planned (phase 4). |
| iOS | Planned (phase 4). Needs a Mac to verify: UNVERIFIED until then. |
| GPU (CUDA, Metal, ROCm) | Planned (phase 5). No GPU on the build machine: UNVERIFIED. |

## Example programs

These programs use only the v0.1 core.

### Hello world

```vel
fn main() {
    print("Hello, Velith!")
}
```

### Fibonacci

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

Output: `55`.

### Factorial with a loop

```vel
fn factorial(n: Int) -> Int {
    var result = 1
    var i = 2
    while i <= n {
        result = result * i
        i = i + 1
    }
    return result
}

fn main() {
    print(factorial(10))
}
```

Output: `3628800`.

### A small numeric example

```vel
// Sum of 1/n^2 for n = 1..1000, times 6, approaches pi^2.
fn main() {
    var sum: Float = 0.0
    var x = 1.0
    var n = 1
    while n <= 1000 {
        sum = sum + 1.0 / (x * x)
        x = x + 1.0
        n = n + 1
    }
    print(6.0 * sum)
}
```

Output: `9.86360740008937`. The exact digits can differ in the last places with other C compilers or optimisation levels.

## How the pieces fit

```
source (.vel) -> lexer -> parser -> type checker -> typed IR
                                                   |-> C99 -> clang (LLVM) or gcc -> native binary
                                                   |-> WebAssembly binary
```

The compiler is written in TypeScript and runs on Node.js 24. See
[07-toolchain.md](07-toolchain.md) for the details.
