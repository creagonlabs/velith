import assert from "node:assert/strict";
import { test } from "node:test";
import { buildWasm } from "../src/driver.ts";
import { runVelithWasm, wasmErrorCode } from "./helpers.ts";

test("wasm: print an Int", () => {
  const r = runVelithWasm("fn main() { print(42) }");
  assert.deepEqual(r.output, ["42"]);
});

test("wasm: print a Float and a Bool", () => {
  const r = runVelithWasm(`fn main() {
  let one: Float = 1
  print(one)
  print(1.5 + 2.0)
  print(true)
  print(1 < 2)
  print(!(1 < 2))
}`);
  assert.deepEqual(r.output, ["1", "3.5", "true", "true", "false"]);
});

test("wasm: functions are exported and can be called from the host", () => {
  const bytes = buildWasm(
    "t.vel",
    `fn fib(n: Int) -> Int {
  if n < 2 { return n }
  return fib(n - 1) + fib(n - 2)
}
fn add(a: Int, b: Int) -> Int { return a + b }
fn main() { }`,
  );
  const instance = new WebAssembly.Instance(new WebAssembly.Module(bytes as unknown as BufferSource), {});
  const fib = instance.exports.fib as (n: bigint) => bigint;
  const add = instance.exports.add as (a: bigint, b: bigint) => bigint;
  assert.equal(fib(10n), 55n);
  assert.equal(fib(20n), 6765n);
  assert.equal(add(2n, 40n), 42n);
});

test("wasm: main returns Int as the exit code", () => {
  const r = runVelithWasm("fn main() -> Int { return 42 }");
  assert.equal(r.result, 42n);
});

test("wasm: int division, remainder and unary minus", () => {
  const r = runVelithWasm(`fn main() {
  print(7 / 2)
  print(-7 / 2)
  print(-7 % 2)
  print(-5)
  print(2 * 3 + 4)
}`);
  assert.deepEqual(r.output, ["3", "-3", "-1", "-5", "10"]);
});

test("wasm: int overflow wraps", () => {
  const r = runVelithWasm("fn main() { print(9223372036854775807 + 1) }");
  assert.deepEqual(r.output, ["-9223372036854775808"]);
});

test("wasm: short-circuit && and || skip the right side", () => {
  const r = runVelithWasm(`fn say() -> Bool { print(7); return true }
fn main() {
  let a = false && say()
  print(a)
  let b = true || say()
  print(b)
  let c = true && say()
  print(c)
  let d = false || false
  print(d)
  if true && 1 < 2 { print(1) }
  if false || 2 < 1 { print(2) } else { print(3) }
}`);
  assert.deepEqual(r.output, ["false", "true", "7", "true", "false", "1", "3"]);
});

test("wasm: while, break and continue, nested loops", () => {
  const r = runVelithWasm(`fn main() {
  var i = 0
  var sum = 0
  while i < 20 {
    i = i + 1
    if i % 2 == 1 { continue }
    if i > 10 { break }
    sum = sum + i
  }
  print(sum)
  var total = 0
  i = 0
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
  assert.deepEqual(r.output, ["30", "38"]);
});

test("wasm: indirect recursion with inferred types", () => {
  const r = runVelithWasm(`fn is_even(n: Int) {
  if n == 0 { return true }
  return is_odd(n - 1)
}
fn is_odd(n: Int) {
  if n == 0 { return false }
  return is_even(n - 1)
}
fn main() {
  print(is_even(10))
  print(is_odd(10))
  print(is_odd(7))
}`);
  assert.deepEqual(r.output, ["true", "false", "true"]);
});

test("wasm: floats, comparisons and float functions", () => {
  const r = runVelithWasm(`fn half(x: Float) { return x / 2.0 }
fn main() {
  print(half(5.0))
  print(-1.5)
  print(1.5 < 2.0)
  print(2.0 <= 2.0)
  print(3.0 > 2.0)
  print(3.0 >= 4.0)
  print(1.0 == 1.0)
  print(1.0 != 1.0)
}`);
  assert.deepEqual(r.output, ["2.5", "-1.5", "true", "true", "true", "false", "true", "false"]);
});

test("wasm: String is rejected with E0401", () => {
  assert.equal(wasmErrorCode('fn main() { print("hi") }'), "E0401");
  assert.equal(wasmErrorCode('fn f() -> String { return "x" }\nfn main() { }'), "E0401");
  assert.equal(wasmErrorCode('fn main() { let s = "a" == "b"; print(s) }'), "E0401");
});

test("wasm: native also compiles the same numeric program (cross check)", async () => {
  const { runVelith } = await import("./helpers.ts");
  const src = `fn fib(n: Int) -> Int {
  if n < 2 { return n }
  return fib(n - 1) + fib(n - 2)
}
fn main() { print(fib(15)); print(6.0 * 0.25) }`;
  const native = runVelith(src);
  const wasm = runVelithWasm(src);
  assert.equal(native.stdout, wasm.output.join("\n") + "\n");
});

test("wasm: variable shadowing", () => {
  const r = runVelithWasm(`fn main() {
  let x = 1
  print(x)
  let x = x + 10
  print(x)
  if true {
    let x = 100
    print(x)
  }
  print(x)
}`);
  assert.deepEqual(r.output, ["1", "11", "100", "11"]);
});
