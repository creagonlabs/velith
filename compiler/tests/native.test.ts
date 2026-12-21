import assert from "node:assert/strict";
import { test } from "node:test";
import { errorCode, example, runVelith } from "./helpers.ts";

test("native: hello world example", () => {
  const r = runVelith(example("hello.vel"), "examples/hello.vel");
  assert.equal(r.status, 0);
  assert.equal(r.stdout, "Hello, Velith!\n");
});

test("native: fib example", () => {
  const r = runVelith(example("fib.vel"), "examples/fib.vel");
  assert.equal(r.stdout, "55\n");
});

test("native: factorial example", () => {
  const r = runVelith(example("factorial.vel"), "examples/factorial.vel");
  assert.equal(r.stdout, "3628800\n");
});

test("native: pi example", () => {
  const r = runVelith(example("pi.vel"), "examples/pi.vel");
  assert.equal(r.stdout, "9.86360740008937\n");
});

test("native: int division truncates toward zero and % has the sign of the dividend", () => {
  const r = runVelith(`fn main() {
  print(7 / 2)
  print(-7 / 2)
  print(7 / -2)
  print(-7 % 2)
  print(7 % -2)
  print(-7 % -2)
}`);
  assert.equal(r.stdout, "3\n-3\n-3\n-1\n1\n-1\n");
});

test("native: int overflow wraps", () => {
  const r = runVelith(`fn main() {
  print(9223372036854775807 + 1)
  print(-9223372036854775807 - 2)
  print(3037000500 * 3037000500)
}`);
  const product = BigInt.asIntN(64, 3037000500n * 3037000500n);
  assert.equal(r.stdout, `-9223372036854775808\n9223372036854775807\n${product}\n`);
});

test("native: division by zero stops with a runtime error", () => {
  const r = runVelith("fn main() { print(1 / 0) }");
  assert.equal(r.status, 1);
  assert.match(r.stderr, /runtime error: division by zero/);
  const r2 = runVelith("fn main() { print(1 % 0) }");
  assert.equal(r2.status, 1);
  assert.match(r2.stderr, /runtime error: remainder by zero/);
});

test("native: float arithmetic and formatting", () => {
  const r = runVelith(`fn main() {
  let one: Float = 1
  print(one)
  print(1.5 * 2.0)
  print(1.0 / 3.0)
  print(2.5e2)
  print(1.0 / 0.0)
  print(-1.5)
}`);
  assert.equal(r.stdout, "1\n3\n0.333333333333333\n250\ninf\n-1.5\n");
});

test("native: Int and Float cannot be compared directly", () => {
  assert.equal(errorCode("fn main() { let x = 1; print(x == 1.0) }"), "E0301");
});

test("native: bool and string output", () => {
  const r = runVelith(`fn main() {
  print(true)
  print(false)
  print("a" == "a")
  print("a" == "b")
  print("a" != "b")
  print(true == (1 < 2))
}`);
  assert.equal(r.stdout, "true\nfalse\ntrue\nfalse\ntrue\ntrue\n");
});

test("native: string escapes", () => {
  const r = runVelith(`fn main() {
  print("line1\\nline2")
  print("a\\tb")
  print("quote: \\" backslash: \\\\")
}`);
  assert.equal(r.stdout, 'line1\nline2\na\tb\nquote: " backslash: \\\n');
});

test("native: short-circuit && and || skip the right side", () => {
  const r = runVelith(`fn say_and_true() -> Bool { print("right"); return true }
fn main() {
  if false && say_and_true() { print("bad") }
  if true || say_and_true() { print("ok") }
  if true && say_and_true() { print("both") }
  if false || say_and_true() { print("or") }
}`);
  assert.equal(r.stdout, "ok\nright\nboth\nright\nor\n");
});

test("native: while, break and continue", () => {
  const r = runVelith(`fn main() {
  var i = 0
  var sum = 0
  while i < 20 {
    i = i + 1
    if i % 2 == 1 { continue }
    if i > 10 { break }
    sum = sum + i
  }
  print(sum)
}`);
  // Even numbers 2 + 4 + 6 + 8 + 10 = 30.
  assert.equal(r.stdout, "30\n");
});

test("native: nested loops and labels stay correct", () => {
  const r = runVelith(`fn main() {
  var total = 0
  var i = 0
  while i < 4 {
    i = i + 1
    var j = 0
    while j < 4 {
      j = j + 1
      if j == 3 { break }
      total = total + 1
    }
    if i == 3 { continue }
    total = total + 10
  }
  print(total)
}`);
  // Inner adds 2 per outer round (8). Outer adds 10 for i=1,2,4 (30). Total 38.
  assert.equal(r.stdout, "38\n");
});

test("native: assigning to a parameter is E0306", () => {
  const code = errorCode(`fn gcd(a: Int, b: Int) {
  while b != 0 {
    let t = b
    b = a % b
    a = t
  }
  return a
}
fn main() { print(gcd(1071, 462)) }`);
  assert.equal(code, "E0306");
});

test("native: gcd with local mutable variables", () => {
  const r = runVelith(`fn gcd(a: Int, b: Int) -> Int {
  var x = a
  var y = b
  while y != 0 {
    let t = y
    y = x % y
    x = t
  }
  return x
}
fn main() { print(gcd(1071, 462)) }`);
  assert.equal(r.stdout, "21\n");
});

test("native: parameters are immutable", () => {
  assert.equal(errorCode("fn f(a: Int) { a = 1 }\nfn main() { }"), "E0306");
});

test("native: float return inference", () => {
  const r = runVelith(`fn half(x: Float) { return x / 2.0 }
fn main() { print(half(5.0)); print(half(5)) }`);
  assert.equal(r.stdout, "2.5\n2.5\n");
});

test("native: exit code from main -> Int", () => {
  const r = runVelith("fn main() -> Int { return 3 }");
  assert.equal(r.status, 3);
  assert.equal(r.stdout, "");
});

test("native: variable shadowing and C name clashes", () => {
  const r = runVelith(`fn main() {
  let x = 1
  print(x)
  let x = x + 10
  print(x)
  if true {
    let x = "inner"
    print(x)
  }
  print(x)
}`);
  assert.equal(r.stdout, "1\n11\ninner\n11\n");
});

test("native: nested break only leaves the inner loop", () => {
  const r = runVelith(`fn main() {
  var count = 0
  var i = 0
  while i < 3 {
    i = i + 1
    var j = 0
    while true {
      j = j + 1
      if j == 2 { break }
    }
    count = count + j
  }
  print(count)
}`);
  assert.equal(r.stdout, "6\n");
});

test("native: string with NUL and special characters prints before the NUL", () => {
  const r = runVelith('fn main() { print("ab\\0cd") }');
  assert.equal(r.stdout, "ab\n");
});

test("native: main can call print in a return statement for Unit", () => {
  const r = runVelith("fn hello() { return print(7) }\nfn main() { hello() }");
  assert.equal(r.stdout, "7\n");
});
