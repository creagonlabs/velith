# 02. Syntax

Status: the v0.1 core below is implemented in the compiler. Items marked
planned are not parsed yet.

## Lexical rules

- Source files are UTF-8 text with the extension `.vel`.
- Line comments start with `//` and run to the end of the line.
- Block comments start with `/*` and end with `*/`. They do not nest.
- Identifiers match `[A-Za-z_][A-Za-z0-9_]*`.
- Style: `snake_case` for functions and variables, `PascalCase` for types.
- Keywords (reserved): `fn`, `let`, `var`, `if`, `else`, `while`, `return`,
  `break`, `continue`, `true`, `false`, `struct`, `enum`, `import`, `as`,
  `pub`. The last six are reserved for planned features and are not parsed
  yet.
- Integer literals are decimal digits. `_` may separate digits: `1_000_000`.
  Type: `Int`.
- Float literals have a decimal point or an exponent: `1.5`, `2.0e3`,
  `1_000.5`. Type: `Float`.
- Boolean literals: `true`, `false`.
- String literals use double quotes: `"text"`. Escapes: `\n`, `\t`, `\r`,
  `\\`, `\"`, `\0`. A string is immutable UTF-8 text.
- A newline or `;` ends a statement. Both are accepted.
- An expression can continue on the next line only inside parentheses or
  after a binary operator. A newline after a complete expression ends the
  statement.

## Grammar summary

This EBNF describes the v0.1 core. `NEWLINE` and `;` both end a statement.

```ebnf
program     = { fn_decl } ;
fn_decl     = "fn" IDENT "(" [ params ] ")" [ "->" type ] block ;
params      = param { "," param } [ "," ] ;
param       = IDENT ":" type ;
type        = "Int" | "Float" | "Bool" | "String" | "Unit" ;

block       = "{" { NEWLINE } { stmt { NEWLINE } } "}" ;

stmt        = let_stmt | var_stmt | assign_stmt | if_stmt | while_stmt
            | return_stmt | break_stmt | continue_stmt | expr_stmt ;
let_stmt    = "let" IDENT [ ":" type ] "=" expr ;
var_stmt    = "var" IDENT [ ":" type ] "=" expr ;
assign_stmt = IDENT "=" expr ;
if_stmt     = "if" expr block { "else" "if" expr block } [ "else" block ] ;
while_stmt  = "while" expr block ;
return_stmt = "return" [ expr ] ;
break_stmt  = "break" ;
continue_stmt = "continue" ;
expr_stmt   = expr ;

expr        = logic_or ;
logic_or    = logic_and { "||" logic_and } ;
logic_and   = equality { "&&" equality } ;
equality    = comparison { ( "==" | "!=" ) comparison } ;
comparison  = additive { ( "<" | "<=" | ">" | ">=" ) additive } ;
additive    = multiplicative { ( "+" | "-" ) multiplicative } ;
multiplicative = unary { ( "*" | "/" | "%" ) unary } ;
unary       = ( "-" | "!" ) unary | postfix ;
postfix     = primary { "(" [ args ] ")" } ;
args        = expr { "," expr } [ "," ] ;
primary     = INT | FLOAT | "true" | "false" | STRING | IDENT
            | "(" expr ")" ;
```

Notes:

- Top-level items in v0.1 are `fn` declarations only. Function order does
  not matter: a function can call one declared later in the file.
- Parameter types are required. The return type is optional. If it is
  omitted, the compiler infers it from the `return` statements. A function
  with no `return` value has type `Unit`.
- There is no overloading. Two functions with the same name are an error.
- Nested functions are planned (phase 2).
- `if` is a statement in v0.1, not an expression. `if` expressions are
  planned (phase 2).
- Conditions need no parentheses. Braces are always required.

## Statements

### `let` and `var`

```vel
let x = 10            // immutable, type Int inferred
let y: Float = 1      // immutable, integer literal becomes Float
var count = 0         // mutable
count = count + 1     // assignment is allowed for var only
```

- `let` binds a name that cannot change. Assigning to it is a type error.
- `var` binds a name that can change with `name = expr`. The new value must
  have the same type as the old value.
- A name can be declared again in the same block. The new binding hides the
  old one from that point on.
- A variable must be declared before it is used.

### `if`

```vel
if n < 0 {
    print("negative")
} else if n == 0 {
    print("zero")
} else {
    print("positive")
}
```

The condition must have type `Bool`.

### `while`, `break`, `continue`

```vel
var i = 0
while i < 10 {
    i = i + 1
    if i == 5 {
        continue
    }
    if i == 8 {
        break
    }
    print(i)
}
```

`break` leaves the nearest `while` loop. `continue` starts the next round of
the nearest `while` loop. Both are errors outside a loop.

### `return`

`return` ends the function. `return expr` gives the value. A bare `return`
gives `Unit`. A function with a non-`Unit` return type must return a value on
every path. The compiler checks this.

## Expressions

- Integer literals: `42`, `1_000_000`.
- Float literals: `1.5`, `2.0e3`.
- Boolean literals: `true`, `false`.
- String literals: `"hello\n"`.
- Identifiers: a variable or a function name.
- Calls: `f(a, b)`. Arguments are evaluated from left to right.
- Parentheses: `(a + b) * c`.
- Unary `-` works on `Int` and `Float`. Unary `!` works on `Bool`.

### Operator precedence

From highest to lowest:

| Level | Operators | Notes |
| --- | --- | --- |
| 1 | unary `-`, `!` | right to left |
| 2 | `*`, `/`, `%` | left to right; `%` is `Int` only |
| 3 | `+`, `-` | left to right |
| 4 | `<`, `<=`, `>`, `>=` | left to right; `Int` and `Float` |
| 5 | `==`, `!=` | left to right; `Int`, `Float`, `Bool`, `String` |
| 6 | `&&` | left to right; short-circuit; `Bool` only |
| 7 | `\|\|` | left to right; short-circuit; `Bool` only |

Rules:

- `+`, `-`, `*`, `/` take two `Int` values or two `Float` values. Mixing
  `Int` and `Float` is a type error.
- `%` takes two `Int` values.
- `/` on `Int` truncates toward zero: `7 / 2` is `3`, `-7 / 2` is `-3`.
- `%` has the sign of the dividend: `-7 % 2` is `-1`.
- `Int` is 64-bit two's complement. Arithmetic overflow wraps around
  (for example `9223372036854775807 + 1` is `-9223372036854775808`).
- Division or remainder by zero on `Int` stops the program with a runtime
  error. `Float` follows IEEE 754: division by zero gives infinity or NaN.
- A `Float` literal always has a `.` or an exponent: `1.5`, `2.0e3`.
- `&&` and `||` do not evaluate the right side when the result is already
  known.
- Comparisons produce `Bool`.

## Built-in functions

| Call | Types | Result | Status |
| --- | --- | --- | --- |
| `print(value)` | `Int`, `Float`, `Bool`, `String` | `Unit` | Implemented |
| `len(s)` | `String` | `Int` | Planned (phase 2) |
| `str(x)` | any primitive | `String` | Planned (phase 2) |
| `int(x)` | `Float`, `String` | `Int` | Planned (phase 2) |
| `float(x)` | `Int`, `String` | `Float` | Planned (phase 2) |
| `input()` | none | `String` | Planned (phase 2) |
| `assert(cond)` | `Bool` | `Unit` | Planned (phase 2) |

`print` writes the value and a newline. `Float` prints with up to 15
significant digits (the C format `%.15g`). `Bool` prints `true` or `false`.
A built-in name cannot be used as a function name.

## Entry point

- An executable program needs `fn main()` with no parameters.
- `main` may return `Unit` or `Int`. An `Int` return value is the process
  exit code.
- A program without `main` is an error when the target is an executable.
  A library target (planned, phase 2) does not need `main`.
