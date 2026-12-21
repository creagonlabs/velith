// C99 back end: turns the typed IR into C source that clang (LLVM) or gcc builds.

import type { IrBlock, IrExpr, IrFunction, IrModule, IrStmt, IrType } from "./ir.ts";

const PRELUDE = `#include <inttypes.h>
#include <math.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static int64_t vel_idiv(int64_t a, int64_t b) {
    if (b == 0) {
        fputs("runtime error: division by zero\\n", stderr);
        exit(1);
    }
    if (a == INT64_MIN && b == -1) {
        return INT64_MIN;
    }
    return a / b;
}

static int64_t vel_irem(int64_t a, int64_t b) {
    if (b == 0) {
        fputs("runtime error: remainder by zero\\n", stderr);
        exit(1);
    }
    if (a == INT64_MIN && b == -1) {
        return 0;
    }
    return a % b;
}

static void vel_print_i64(int64_t v) {
    printf("%" PRId64 "\\n", v);
}

static void vel_print_f64(double v) {
    printf("%.15g\\n", v);
}

static void vel_print_bool(bool v) {
    puts(v ? "true" : "false");
}

static void vel_print_str(const char* v) {
    puts(v);
}
`;

function cType(t: IrType): string {
  switch (t) {
    case "Int":
      return "int64_t";
    case "Float":
      return "double";
    case "Bool":
      return "bool";
    case "String":
      return "const char*";
    case "Unit":
      return "void";
  }
}

function escapeC(s: string): string {
  let out = '"';
  for (const ch of s) {
    const code = ch.codePointAt(0)!;
    if (ch === "\\") out += "\\\\";
    else if (ch === '"') out += '\\"';
    else if (ch === "\n") out += "\\n";
    else if (ch === "\t") out += "\\t";
    else if (ch === "\r") out += "\\r";
    else if (code < 0x20 || code === 0x7f) out += "\\" + code.toString(8).padStart(3, "0");
    else out += ch;
  }
  return out + '"';
}

function cFloat(v: number): string {
  if (Number.isNaN(v)) return "((double)NAN)";
  if (!Number.isFinite(v)) return v > 0 ? "((double)INFINITY)" : "(-(double)INFINITY)";
  let s = String(v);
  if (!/[.eE]/.test(s)) s += ".0";
  return s;
}

class CFunction {
  fn: IrFunction;
  lines: string[] = [];
  indent = 0;
  temps = 0;
  nameCounts = new Map<string, number>();
  scopes: Map<string, string>[] = [];

  constructor(fn: IrFunction) {
    this.fn = fn;
  }

  emit(line: string): void {
    this.lines.push("    ".repeat(this.indent) + line);
  }

  temp(): string {
    return `vel_t${this.temps++}`;
  }

  pushScope(): void {
    this.scopes.push(new Map());
  }

  popScope(): void {
    this.scopes.pop();
  }

  bind(name: string): string {
    const n = this.nameCounts.get(name) ?? 0;
    this.nameCounts.set(name, n + 1);
    const cname = n === 0 ? `v_${name}` : `v_${name}_${n}`;
    this.scopes[this.scopes.length - 1]!.set(name, cname);
    return cname;
  }

  lookup(name: string): string {
    for (let i = this.scopes.length - 1; i >= 0; i--) {
      const c = this.scopes[i]!.get(name);
      if (c) return c;
    }
    throw new Error(`internal error: variable ${name} not found in C back end`);
  }

  block(b: IrBlock): void {
    this.pushScope();
    for (const s of b.stmts) this.stmt(s);
    this.popScope();
  }

  stmt(s: IrStmt): void {
    switch (s.kind) {
      case "let": {
        const value = this.expr(s.init);
        const cname = this.bind(s.name);
        this.emit(`${cType(s.type)} ${cname} = ${value};`);
        return;
      }
      case "assign": {
        const cname = this.lookup(s.name);
        const value = this.expr(s.value);
        this.emit(`${cname} = ${value};`);
        return;
      }
      case "if": {
        const cond = this.expr(s.cond);
        this.emit(`if (${cond}) {`);
        this.indent++;
        this.block(s.then);
        this.indent--;
        if (s.else) {
          this.emit("} else {");
          this.indent++;
          this.block(s.else);
          this.indent--;
        }
        this.emit("}");
        return;
      }
      case "while": {
        this.emit("while (1) {");
        this.indent++;
        const cond = this.expr(s.cond);
        this.emit(`if (!(${cond})) { break; }`);
        this.block(s.body);
        this.indent--;
        this.emit("}");
        return;
      }
      case "return": {
        if (s.value === null) {
          this.emit("return;");
        } else if (s.valueType === "Unit") {
          this.emit(`${this.expr(s.value)};`);
          this.emit("return;");
        } else {
          this.emit(`return ${this.expr(s.value)};`);
        }
        return;
      }
      case "break":
        this.emit("break;");
        return;
      case "continue":
        this.emit("continue;");
        return;
      case "expr":
        this.emit(`${this.expr(s.expr)};`);
        return;
    }
  }

  binary(e: Extract<IrExpr, { kind: "binary" }>): string {
    const op = e.op;
    if (op === "&&" || op === "||") {
      const left = this.expr(e.left);
      const t = this.temp();
      this.emit(`bool ${t} = ${left};`);
      this.emit(`if (${op === "&&" ? t : `!${t}`}) {`);
      this.indent++;
      const right = this.expr(e.right);
      this.emit(`${t} = ${right};`);
      this.indent--;
      this.emit("}");
      return t;
    }
    const left = this.expr(e.left);
    const right = this.expr(e.right);
    if (e.operandType === "String" && (op === "==" || op === "!=")) {
      return `(strcmp(${left}, ${right}) ${op} 0)`;
    }
    if (e.operandType === "Int" && op === "/") return `vel_idiv(${left}, ${right})`;
    if (e.operandType === "Int" && op === "%") return `vel_irem(${left}, ${right})`;
    return `(${left} ${op} ${right})`;
  }

  expr(e: IrExpr): string {
    switch (e.kind) {
      case "int":
        return `INT64_C(${e.value.toString()})`;
      case "float":
        return cFloat(e.value);
      case "bool":
        return e.value ? "true" : "false";
      case "string":
        return escapeC(e.value);
      case "var":
        return this.lookup(e.name);
      case "call": {
        const args = e.args.map((a) => this.expr(a));
        return `vel_fn_${e.name}(${args.join(", ")})`;
      }
      case "print": {
        const arg = this.expr(e.arg);
        switch (e.argType) {
          case "Int":
            return `vel_print_i64(${arg})`;
          case "Float":
            return `vel_print_f64(${arg})`;
          case "Bool":
            return `vel_print_bool(${arg})`;
          case "String":
            return `vel_print_str(${arg})`;
          case "Unit":
            throw new Error("internal error: cannot print Unit");
        }
      }
      case "unary": {
        const operand = this.expr(e.operand);
        if (e.op === "-") return `(-(${operand}))`;
        return `(!(${operand}))`;
      }
      case "binary":
        return this.binary(e);
    }
  }
}

function signature(fn: IrFunction): string {
  const params = fn.params.length === 0 ? "void" : fn.params.map((p) => cType(p.type)).join(", ");
  return `static ${cType(fn.returnType)} vel_fn_${fn.name}(${params})`;
}

export function generateC(mod: IrModule): string {
  const out: string[] = [];
  out.push("/* Generated by the Velith compiler. Do not edit. */");
  out.push(PRELUDE.trimEnd());
  out.push("");
  for (const fn of mod.functions) {
    out.push(`${signature(fn)};`);
  }
  out.push("");
  for (const fn of mod.functions) {
    const f = new CFunction(fn);
    f.pushScope();
    const paramDecls = fn.params.map((p) => `${cType(p.type)} ${f.bind(p.name)}`);
    const header = `static ${cType(fn.returnType)} vel_fn_${fn.name}(${paramDecls.length === 0 ? "void" : paramDecls.join(", ")})`;
    out.push(`${header} {`);
    // The body is emitted with its own scope on top of the parameter scope.
    f.block(fn.body);
    f.popScope();
    for (const line of f.lines) out.push(line);
    out.push("}");
    out.push("");
  }
  const mainFn = mod.functions.find((f) => f.name === "main");
  if (!mainFn) {
    throw new Error("internal error: module has no main function");
  }
  if (mainFn.returnType === "Int") {
    out.push("int main(void) {");
    out.push("    return (int)vel_fn_main();");
    out.push("}");
  } else {
    out.push("int main(void) {");
    out.push("    vel_fn_main();");
    out.push("    return 0;");
    out.push("}");
  }
  out.push("");
  return out.join("\n");
}
