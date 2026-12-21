# 03. Types

Status: the v0.1 core type system below is implemented. Planned features are
marked with their phase.

## Principles

- **Static.** Every expression has a type that is known before the program
  runs. A type error stops the build.
- **Strong.** There are no implicit conversions that lose data. `Int` and
  `Float` do not mix by accident.
- **Inferred.** Most types are found by the compiler. Annotations are
  optional in most places.

## Primitive types

| Type | Meaning | Notes |
| --- | --- | --- |
| `Int` | signed 64-bit integer | range -2^63 to 2^63-1; overflow wraps (two's complement) |
| `Float` | IEEE 754 64-bit floating point | follows IEEE 754 rules for rounding, infinity and NaN |
| `Bool` | `true` or `false` | |
| `String` | immutable UTF-8 text | no null value; an empty string is `""` |
| `Unit` | the type with one value | written `Unit`; the result of `print` and of functions with no return value |

Integer overflow wraps. It does not trap. This matches the machine
instruction and keeps `Int` fast. Checked arithmetic (`+%`, `checked_add`)
is planned (phase 2).

## Function types

A function type is written `fn(Int, String) -> Bool`. A function with no
result has type `fn(Int) -> Unit`.

Functions are values in the type system, but v0.1 has no function values or
closures yet. Function types are used in diagnostics and in the typed IR.
First-class functions and closures are planned (phase 2).

## Inference

Velith uses unification-based local type inference:

1. Each `let` or `var` without an annotation gets a fresh type variable.
2. Each expression adds constraints. For example, `a + b` requires `a` and
   `b` to have the same numeric type, and the result has that type.
3. The checker unifies the constraints. A conflict is a type error.
4. A type variable that is still open at the end of its scope becomes `Int`
   if it came from an integer literal, and is an error otherwise.

Examples:

```vel
let a = 1 + 2            // Int
let b = 1.5 * 2.0        // Float
let c = a < 3            // Bool
let d = "hi" == "hi"     // Bool
let e: Float = 1         // Float (integer literal becomes Float)
```

The return type of a function without `-> Type` is inferred from its
`return` statements. All `return` statements in one function must agree.

Type inference is local to a function in v0.1. Generic functions and
let-polymorphism are planned (phase 2).

## Literal coercions

There is one implicit conversion: an **integer literal** used where a
`Float` is expected becomes a `Float`.

```vel
let x: Float = 1          // ok
fn scale(v: Float) -> Float { return v * 2.0 }
let y = scale(3)          // ok, 3 becomes 3.0
```

This does not apply to variables or expressions:

```vel
let n = 1
let x: Float = n          // error: expected Float, found Int
let z = 1 + 2.0           // error: Int + Float
```

Use a Float literal (`let f: Float = 1`), an explicit conversion
(`float(n)`, planned phase 2), or a function that returns `Float`.

## Annotations

Annotations are written after `:` on parameters, `let`, and `var`, and after
`->` on a function.

```vel
fn area(width: Float, height: Float) -> Float {
    return width * height
}

let total: Int = 0
```

An annotation is checked against the inferred type. If they differ, the
compiler reports an error at the annotation.

## Definite return

A function with a return type other than `Unit` must return a value on every
path. The checker looks at `if`/`else` and `while`:

- An `if` without `else` does not count as returning.
- A `while` loop does not count as returning, because it may run zero times.
- A block returns if it ends in a `return`, or if every branch of a final
  `if`/`else` returns.

```vel
fn sign(n: Int) -> Int {
    if n < 0 {
        return -1
    } else {
        return 1
    }
}                          // ok

fn bad(n: Int) -> Int {
    if n < 0 {
        return -1
    }
}                          // error: missing return on some paths
```

## Planned type features

| Feature | Description | Phase |
| --- | --- | --- |
| Structs | `struct Point { x: Float, y: Float }`, construction `Point { x: 1.0, y: 2.0 }`, field access `p.x` | 2 |
| Enums | `enum Shape { Circle(Float), Rect(Float, Float) }`, `match` with exhaustiveness checks | 2 |
| Generic types and functions | `fn first<T>(items: List<T>) -> Option<T>` | 2 |
| `List<T>` | growable list, bounds-checked indexing | 2 |
| `Option<T>` | `Some(value)` or `None`; replaces null | 2 |
| `Result<T, E>` | `Ok(value)` or `Err(error)`; the `?` operator propagates errors | 2 |
| Traits (interfaces) | `trait Show { fn show(self) -> String }`; checked at compile time, no runtime lookup unless asked | 2 |
| Closures | function values that capture local variables | 2 |
| Type aliases | `type Meters = Float` | 2 |
| Tensors | `Tensor<Shape, DType>` with shape checks at compile time where possible, at run time otherwise | 5 |
| Effect and async types | `async fn f() -> Int` has type `fn() -> Task<Int>` | 2 |

## Type error reporting

A type error has a code (`E03xx`), a message, a location, and a hint when one
helps. Example:

```
error[E0301]: type mismatch
 --> examples/bad.vel:3:19
  |
3 |     let x: Float = n
  |                     ^ expected Float, found Int
  = help: use a Float literal, or convert with float(n)
```

The checker reports as many independent errors as it can in one run, so the
user can fix several at once. It does not report errors that are caused by an
earlier error in the same expression.
