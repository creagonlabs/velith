import assert from "node:assert/strict";
import { test } from "node:test";
import { CompileError } from "../src/diagnostics.ts";
import { tokenize } from "../src/lexer.ts";

function kinds(src: string): string[] {
  return tokenize("t.vel", src)
    .map((t) => t.kind)
    .filter((k) => k !== "newline" && k !== "eof");
}

test("lexer: keywords, names, punctuation and literal kinds", () => {
  assert.deepEqual(kinds("fn main() { let x = 42 }"), [
    "fn",
    "ident",
    "(",
    ")",
    "{",
    "let",
    "ident",
    "=",
    "int",
    "}",
  ]);
});

test("lexer: comments, whitespace and newlines", () => {
  const toks = tokenize("t.vel", "let a = 1 // one\n/* two\nlines */ let b = 2\n");
  const real = toks.filter((t) => t.kind !== "newline").map((t) => t.text);
  assert.deepEqual(real, ["let", "a", "=", "1", "let", "b", "=", "2", ""]);
});

test("lexer: tracks line and column", () => {
  const toks = tokenize("t.vel", "let x = 1\n    print(x)");
  const print = toks.find((t) => t.text === "print")!;
  assert.equal(print.line, 2);
  assert.equal(print.col, 5);
});

test("lexer: number forms", () => {
  const toks = tokenize("t.vel", "1_000 2.5 3e2 6.02e23 1_000.5 1e-3").filter((t) => t.kind !== "newline" && t.kind !== "eof");
  assert.deepEqual(
    toks.map((t) => t.kind),
    ["int", "float", "float", "float", "float", "float"],
  );
  const last = tokenize("t.vel", "1e-3")[0]!;
  assert.equal(Number(last.text), 0.001);
});

test("lexer: string escapes are decoded", () => {
  const toks = tokenize("t.vel", '"a\\nb\\tc\\r\\\\\\"\\0"');
  assert.equal(toks[0]!.kind, "string");
  assert.equal(toks[0]!.str, 'a\nb\tc\r\\"\0');
});

test("lexer: operators with two characters", () => {
  assert.deepEqual(kinds("-> == != <= >= && ||"), ["->", "==", "!=", "<=", ">=", "&&", "||"]);
});

test("lexer: unterminated string is E0102", () => {
  assert.throws(() => tokenize("t.vel", 'let s = "abc\n'), (e: unknown) => e instanceof CompileError && e.diag.code === "E0102");
});

test("lexer: unterminated block comment is E0104", () => {
  assert.throws(() => tokenize("t.vel", "/* never closed"), (e: unknown) => e instanceof CompileError && e.diag.code === "E0104");
});

test("lexer: invalid escape is E0103", () => {
  assert.throws(() => tokenize("t.vel", '"a\\qb"'), (e: unknown) => e instanceof CompileError && e.diag.code === "E0103");
});

test("lexer: bad character is E0101", () => {
  assert.throws(() => tokenize("t.vel", "let x = 1 @ 2"), (e: unknown) => e instanceof CompileError && e.diag.code === "E0101");
});

test("lexer: bad number is E0105", () => {
  assert.throws(() => tokenize("t.vel", "123abc"), (e: unknown) => e instanceof CompileError && e.diag.code === "E0105");
  assert.throws(() => tokenize("t.vel", "1__000"), (e: unknown) => e instanceof CompileError && e.diag.code === "E0105");
});
