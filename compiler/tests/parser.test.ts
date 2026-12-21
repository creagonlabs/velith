import assert from "node:assert/strict";
import { test } from "node:test";
import type { BinaryExpr, Expr, FnDecl, IfStmt } from "../src/ast.ts";
import { CompileError } from "../src/diagnostics.ts";
import { parseProgram } from "../src/parser.ts";

function firstFn(src: string): FnDecl {
  return parseProgram("t.vel", src).items[0]!;
}

function exprOf(src: string): Expr {
  const fn = firstFn(`fn main() { let x = ${src} }`);
  const stmt = fn.body.stmts[0]!;
  assert.equal(stmt.kind, "let");
  return (stmt as { init: Expr }).init;
}

function parseCode(src: string): string {
  try {
    parseProgram("t.vel", src);
  } catch (e) {
    if (e instanceof CompileError) return e.diag.code;
    throw e;
  }
  return "ok";
}

test("parser: multiplication binds tighter than addition", () => {
  const e = exprOf("1 + 2 * 3") as BinaryExpr;
  assert.equal(e.kind, "binary");
  assert.equal(e.op, "+");
  assert.equal(e.right.kind, "binary");
  assert.equal((e.right as BinaryExpr).op, "*");
});

test("parser: operators are left associative", () => {
  const e = exprOf("1 - 2 - 3") as BinaryExpr;
  assert.equal(e.op, "-");
  assert.equal(e.left.kind, "binary");
  assert.equal((e.left as BinaryExpr).op, "-");
  assert.equal(e.right.kind, "int");
});

test("parser: logical precedence is || < && < == < comparison < additive < multiplicative", () => {
  const e = exprOf("a || b && c == 1 + 2 < 4 * 5") as BinaryExpr;
  assert.equal(e.op, "||");
  assert.equal((e.right as BinaryExpr).op, "&&");
  const eq = (e.right as BinaryExpr).right as BinaryExpr;
  assert.equal(eq.op, "==");
  const lt = eq.right as BinaryExpr;
  assert.equal(lt.op, "<");
  assert.equal((lt.left as BinaryExpr).op, "+");
  assert.equal((lt.right as BinaryExpr).op, "*");
});

test("parser: unary binds tighter than binary", () => {
  const e = exprOf("-2 * 3") as BinaryExpr;
  assert.equal(e.op, "*");
  assert.equal(e.left.kind, "unary");
});

test("parser: parentheses override precedence", () => {
  const e = exprOf("(1 + 2) * 3") as BinaryExpr;
  assert.equal(e.op, "*");
  assert.equal(e.left.kind, "binary");
});

test("parser: calls with trailing comma and newlines", () => {
  const fn = firstFn("fn main() {\n  print(\n    1,\n  )\n}");
  const stmt = fn.body.stmts[0]!;
  assert.equal(stmt.kind, "expr_stmt");
  const call = (stmt as { expr: Expr }).expr;
  assert.equal(call.kind, "call");
  assert.equal((call as { args: Expr[] }).args.length, 1);
});

test("parser: if / else if / else chain", () => {
  const fn = firstFn(`fn main() {
  if a { print(1) } else if b { print(2) } else { print(3) }
}`);
  const s = fn.body.stmts[0]!;
  assert.equal(s.kind, "if");
  const i = s as IfStmt;
  assert.ok(i.else !== null && !("stmts" in i.else));
  assert.equal((i.else as IfStmt).kind, "if");
  assert.ok((i.else as IfStmt).else !== null);
});

test("parser: parameters, return type and trailing comma", () => {
  const fn = firstFn("fn add(a: Int, b: Int,) -> Int { return a + b }");
  assert.equal(fn.params.length, 2);
  assert.equal(fn.returnType?.name, "Int");
});

test("parser: function order does not matter for the parser", () => {
  const p = parseProgram("t.vel", "fn a() { b() }\nfn b() { }");
  assert.deepEqual(
    p.items.map((f) => f.name.name),
    ["a", "b"],
  );
});

test("parser: expression continues after a binary operator", () => {
  const fn = firstFn("fn main() {\n  let x = 1 +\n    2\n}");
  assert.equal(fn.body.stmts.length, 1);
});

test("parser: newline ends a statement, so two statements on two lines parse", () => {
  const fn = firstFn("fn main() {\n  let a = 1\n  let b = 2\n}");
  assert.equal(fn.body.stmts.length, 2);
});

test("parser: semicolons also end statements", () => {
  const fn = firstFn("fn main() { let a = 1; let b = 2; print(a + b) }");
  assert.equal(fn.body.stmts.length, 3);
});

test("parser: errors", () => {
  assert.equal(parseCode("let x = 1"), "E0203", "top-level statement");
  assert.equal(parseCode("fn main( { }"), "E0201", "missing )");
  assert.equal(parseCode("fn main() { let x = }"), "E0202", "missing expression");
  assert.equal(parseCode("fn main() {\n  let x = 1\n"), "E0202", "unclosed block");
  assert.equal(parseCode("fn main() -> Number { }"), "E0314", "unknown type");
  assert.equal(parseCode("struct Point { x: Int }"), "E0203", "reserved keyword");
  assert.equal(parseCode("fn main() { let x = 1 print(x) }"), "E0202", "missing separator");
  assert.equal(parseCode("fn print() { }"), "E0316", "builtin name");
});
