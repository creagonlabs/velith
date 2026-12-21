import assert from "node:assert/strict";
import { test } from "node:test";
import { compileSource } from "../src/driver.ts";
import { errorCode, errorMessage } from "./helpers.ts";

test("checker: infers return type without an annotation", () => {
  const ir = compileSource(
    "t.vel",
    `fn add(a: Int, b: Int) {
  return a + b
}
fn main() { print(add(2, 3)) }`,
  );
  const add = ir.functions.find((f) => f.name === "add")!;
  assert.equal(add.returnType, "Int");
});

test("checker: function with no return has type Unit", () => {
  const ir = compileSource("t.vel", `fn nothing() { }\nfn main() { nothing() }`);
  assert.equal(ir.functions.find((f) => f.name === "nothing")!.returnType, "Unit");
});

test("checker: mutual recursion through inferred types", () => {
  const ir = compileSource(
    "t.vel",
    `fn is_even(n: Int) {
  if n == 0 { return true }
  return is_odd(n - 1)
}
fn is_odd(n: Int) {
  if n == 0 { return false }
  return is_even(n - 1)
}
fn main() { print(is_even(10)) }`,
  );
  assert.equal(ir.functions.find((f) => f.name === "is_even")!.returnType, "Bool");
  assert.equal(ir.functions.find((f) => f.name === "is_odd")!.returnType, "Bool");
});

test("checker: int literal becomes Float when a Float is expected", () => {
  const ir = compileSource(
    "t.vel",
    `fn takes_float(x: Float) { print(x) }
fn main() {
  let a: Float = 1
  takes_float(2)
  print(a + 3.5)
}`,
  );
  assert.equal(ir.functions.length, 2);
  compileSource("t.vel", `fn main() { let x: Float = 1; let y: Float = 2; print(x + y) }`);
  compileSource("t.vel", `fn main() { print(-1 + 0.5) }`);
});

test("checker: Int and Float do not mix without coercion", () => {
  assert.equal(errorCode("fn main() { let x = 1; let y = 2.5; print(x + y) }"), "E0301");
  assert.equal(errorCode("fn f(x: Float) { }\nfn main() { let i = 1; f(i) }"), "E0301");
});

test("checker: shadowing in the same block is allowed", () => {
  compileSource("t.vel", `fn main() { let x = 1; let x = "two"; print(x) }`);
  compileSource(
    "t.vel",
    `fn main() {
  let x = 1
  if true { let x = 2; print(x) }
  print(x)
}`,
  );
});

test("checker: error codes for type mistakes", () => {
  const cases: [string, string][] = [
    [`fn main() { let x: Int = "s" }`, "E0301"],
    [`fn main() { let x: Bool = 1 }`, "E0301"],
    [`fn main() { print(missing) }`, "E0302"],
    [`fn main() { unknown_function() }`, "E0302"],
    [`fn f(a: Int) { }\nfn main() { f() }`, "E0303"],
    [`fn f(a: Int) { }\nfn main() { f(1, 2) }`, "E0303"],
    [`fn main() { print() }`, "E0303"],
    [`fn main() { print(1, 2) }`, "E0303"],
    [`fn main() { print(main) }`, "E0304"],
    [`fn f() { }\nfn main() { let x = f; print(x) }`, "E0304"],
    [`fn main() { let x = 1; let f = main }`, "E0304"],
    [`fn main() { let x = 1; x = 2 }`, "E0306"],
    [`fn main() { var x = 1; x = "s" }`, "E0301"],
    [`fn main() { print(1 + true) }`, "E0301"],
    [`fn main() { print("a" + "b") }`, "E0307"],
    [`fn main() { print(1.5 % 2.0) }`, "E0307"],
    [`fn main() { print("a" < "b") }`, "E0307"],
    [`fn main() { print(!1) }`, "E0301"],
    [`fn main() { print(-"a") }`, "E0307"],
    [`fn main() { print(1 && true) }`, "E0301"],
    [`fn main() { if 1 { print(1) } }`, "E0301"],
    [`fn main() { while "x" { } }`, "E0301"],
    [`fn main() { break }`, "E0310"],
    [`fn main() { continue }`, "E0310"],
    [`fn f() { }\nfn f() { }\nfn main() { }`, "E0311"],
    [`fn f(a: Int) -> Int { }\nfn main() { }`, "E0312"],
    [`fn f(a: Int) { if a > 0 { return 1 } }\nfn main() { }`, "E0312"],
    [`fn f(b: Number) { }\nfn main() { }`, "E0314"],
    [`fn f(a: Int, a: Int) { }\nfn main() { }`, "E0315"],
    [`fn print() { }\nfn main() { }`, "E0316"],
    [`fn f() { }\n`, "E0317"],
    [`fn main(a: Int) { }`, "E0317"],
    [`fn main() -> String { return "x" }`, "E0317"],
    [`fn main() -> Float { return 1.0 }`, "E0317"],
    [`fn main() { let x = print(1) }`, "E0301"],
    [`fn f(x: Unit) { }\nfn main() { }`, "E0301"],
    [`fn f() -> Int { return "s" }\nfn main() { }`, "E0301"],
    [`fn f() -> Unit { return 1 }\nfn main() { }`, "E0301"],
    [`fn main() { let x = 1\n x() }`, "E0304"],
  ];
  for (const [src, code] of cases) {
    assert.equal(errorCode(src), code, `wrong code for: ${src}`);
  }
});

test("checker: diagnostics contain a code, a location, a caret and a hint", () => {
  const msg = errorMessage(`fn main() {\n  let x: Int = "s"\n}`);
  assert.match(msg, /error\[E0301\]: type mismatch: expected `Int`, found `String`/);
  assert.match(msg, /--> test\.vel:2:16/);
  assert.match(msg, /\^/);
  assert.match(msg,/= help: /);
});

test("checker: return on every path is accepted", () => {
  compileSource("t.vel", `fn f(n: Int) -> Int { if n > 0 { return 1 } else { return 2 } }\nfn main() { print(f(1)) }`);
  compileSource(
    "t.vel",
    `fn f(n: Int) -> Int {
  if n > 0 { return 1 }
  else if n < 0 { return -1 }
  else { return 0 }
}
fn main() { print(f(1)) }`,
  );
});

test("checker: comparison and equality results are Bool", () => {
  compileSource("t.vel", `fn main() { print(1 < 2); print(1.5 >= 1.5); print(true == false); print("a" != "b") }`);
});
