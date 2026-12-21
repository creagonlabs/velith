// Typed IR: a small tree of functions, statements and expressions.
// Every expression has a resolved type. Back ends read only the IR, never the AST.

import type { BinaryOp, Block, Expr, IfStmt, Stmt } from "./ast.ts";
import type { CheckResult } from "./checker.ts";
import type { Pos } from "./diagnostics.ts";
import { concrete } from "./types.ts";

export type IrType = "Int" | "Float" | "Bool" | "String" | "Unit";

export interface IrModule {
  functions: IrFunction[];
}

export interface IrFunction {
  name: string;
  params: { name: string; type: IrType }[];
  returnType: IrType;
  body: IrBlock;
  pos: Pos;
}

export interface IrBlock {
  stmts: IrStmt[];
}

export type IrStmt =
  | { kind: "let"; name: string; mutable: boolean; type: IrType; init: IrExpr; pos: Pos }
  | { kind: "assign"; name: string; type: IrType; value: IrExpr; pos: Pos }
  | { kind: "if"; cond: IrExpr; then: IrBlock; else: IrBlock | null; pos: Pos }
  | { kind: "while"; cond: IrExpr; body: IrBlock; pos: Pos }
  | { kind: "return"; value: IrExpr | null; valueType: IrType; pos: Pos }
  | { kind: "break"; pos: Pos }
  | { kind: "continue"; pos: Pos }
  | { kind: "expr"; expr: IrExpr; pos: Pos };

export type IrExpr =
  | { kind: "int"; value: bigint; pos: Pos }
  | { kind: "float"; value: number; pos: Pos }
  | { kind: "bool"; value: boolean; pos: Pos }
  | { kind: "string"; value: string; pos: Pos }
  | { kind: "var"; name: string; type: IrType; pos: Pos }
  | { kind: "call"; name: string; args: IrExpr[]; type: IrType; pos: Pos }
  | { kind: "print"; arg: IrExpr; argType: IrType; pos: Pos }
  | { kind: "unary"; op: "-" | "!"; operand: IrExpr; type: IrType; operandType: IrType; pos: Pos }
  | { kind: "binary"; op: BinaryOp; left: IrExpr; right: IrExpr; type: IrType; operandType: IrType; pos: Pos };

export function exprType(e: IrExpr): IrType {
  switch (e.kind) {
    case "int":
      return "Int";
    case "float":
      return "Float";
    case "bool":
      return "Bool";
    case "string":
      return "String";
    case "var":
      return e.type;
    case "call":
      return e.type;
    case "print":
      return "Unit";
    case "unary":
    case "binary":
      return e.type;
  }
}

class IrBuilder {
  res: CheckResult;

  constructor(res: CheckResult) {
    this.res = res;
  }

  typeOf(e: Expr, fallback: IrType = "Int"): IrType {
    const t = this.res.exprTypes.get(e);
    if (!t) return fallback;
    return concrete(t, fallback === "Unit" ? "Unit" : "Int");
  }

  build(): IrModule {
    const functions: IrFunction[] = [];
    for (const fn of this.res.program.items) {
      const sig = this.res.signatures.get(fn.name.name)!;
      const params = fn.params.map((p, k) => ({
        name: p.name.name,
        type: concrete(sig.params[k]!, "Int") as IrType,
      }));
      const returnType = concrete(sig.returnType, "Unit") as IrType;
      functions.push({
        name: sig.name,
        params,
        returnType,
        body: this.block(fn.body),
        pos: fn.name.pos,
      });
    }
    return { functions };
  }

  block(b: Block): IrBlock {
    return { stmts: b.stmts.map((s) => this.stmt(s)) };
  }

  ifStmt(s: IfStmt): IrStmt {
    let elseBlock: IrBlock | null = null;
    if (s.else) {
      if ("stmts" in s.else) elseBlock = this.block(s.else);
      else elseBlock = { stmts: [this.ifStmt(s.else)] };
    }
    return { kind: "if", cond: this.expr(s.cond), then: this.block(s.then), else: elseBlock, pos: s.pos };
  }

  stmt(s: Stmt): IrStmt {
    switch (s.kind) {
      case "let":
      case "var": {
        const init = this.expr(s.init);
        return {
          kind: "let",
          name: s.name.name,
          mutable: s.kind === "var",
          type: exprType(init),
          init,
          pos: s.name.pos,
        };
      }
      case "assign": {
        const value = this.expr(s.value);
        return {
          kind: "assign",
          name: s.name.name,
          type: exprType(value),
          value,
          pos: s.name.pos,
        };
      }
      case "if":
        return this.ifStmt(s);
      case "while":
        return { kind: "while", cond: this.expr(s.cond), body: this.block(s.body), pos: s.pos };
      case "return":
        return {
          kind: "return",
          value: s.value ? this.expr(s.value) : null,
          valueType: s.value ? this.typeOf(s.value, "Unit") : "Unit",
          pos: s.pos,
        };
      case "break":
        return { kind: "break", pos: s.pos };
      case "continue":
        return { kind: "continue", pos: s.pos };
      case "expr_stmt":
        return { kind: "expr", expr: this.expr(s.expr), pos: s.pos };
    }
  }

  expr(e: Expr): IrExpr {
    switch (e.kind) {
      case "int":
        if (this.res.floatLits.has(e)) {
          return { kind: "float", value: Number(e.value), pos: e.pos };
        }
        return { kind: "int", value: e.value, pos: e.pos };
      case "float":
        return { kind: "float", value: e.value, pos: e.pos };
      case "bool":
        return { kind: "bool", value: e.value, pos: e.pos };
      case "string":
        return { kind: "string", value: e.value, pos: e.pos };
      case "ident":
        return { kind: "var", name: e.name, type: this.typeOf(e), pos: e.pos };
      case "call": {
        if (e.callee === "print") {
          const arg = this.expr(e.args[0]!);
          return { kind: "print", arg, argType: exprType(arg), pos: e.pos };
        }
        return {
          kind: "call",
          name: e.callee,
          args: e.args.map((a) => this.expr(a)),
          type: this.typeOf(e, "Unit"),
          pos: e.pos,
        };
      }
      case "unary": {
        const operand = this.expr(e.operand);
        return {
          kind: "unary",
          op: e.op,
          operand,
          type: this.typeOf(e),
          operandType: exprType(operand),
          pos: e.pos,
        };
      }
      case "binary": {
        const left = this.expr(e.left);
        const right = this.expr(e.right);
        return {
          kind: "binary",
          op: e.op,
          left,
          right,
          type: this.typeOf(e),
          operandType: exprType(left),
          pos: e.pos,
        };
      }
    }
  }
}

export function buildIr(res: CheckResult): IrModule {
  return new IrBuilder(res).build();
}
