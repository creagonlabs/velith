// Type checker: infers and checks types, with clear diagnostics.

import { CompileError, err, type Pos } from "./diagnostics.ts";
import type {
  BinaryOp,
  Block,
  Expr,
  FnDecl,
  IfStmt,
  IntLit,
  Program,
  Stmt,
  TypeExpr,
} from "./ast.ts";
import {
  BOOL,
  ERROR,
  FLOAT,
  INT,
  STRING,
  UNIT,
  concrete,
  freshVar,
  primType,
  resetTypeIds,
  resolve,
  typeToString,
  type Type,
  type VarType,
} from "./types.ts";

export interface FnSig {
  name: string;
  params: Type[];
  paramNames: string[];
  returnType: Type;
  declaredReturn: boolean;
  decl: FnDecl;
}

export interface CheckResult {
  program: Program;
  signatures: Map<string, FnSig>;
  /** Declared type of every expression, before finalization. Use finalizeType first. */
  exprTypes: Map<Expr, Type>;
  /** Integer literals that must be emitted as Float. */
  floatLits: Set<IntLit>;
}

interface Binding {
  type: Type;
  mutable: boolean;
}

type Constraint =
  | { kind: "binary"; op: BinaryOp; operand: Type; pos: Pos; length?: number }
  | { kind: "neg"; operand: Type; pos: Pos; length?: number }
  | { kind: "print"; arg: Type; pos: Pos }
  | { kind: "varUnit"; name: string; type: Type; pos: Pos }
  | { kind: "returnPath"; sig: FnSig };

interface FnContext {
  sig: FnSig;
  loopDepth: number;
}

const BUILTINS = new Set(["print"]);

export function checkProgram(program: Program): CheckResult {
  const checker = new Checker(program);
  return checker.run();
}

class Checker {
  private program: Program;
  private signatures = new Map<string, FnSig>();
  private exprTypes = new Map<Expr, Type>();
  private floatLits = new Set<IntLit>();
  private constraints: Constraint[] = [];
  private scopes: Map<string, Binding>[] = [];
  private ctx: FnContext | null = null;

  constructor(program: Program) {
    this.program = program;
  }

  run(): CheckResult {
    resetTypeIds();
    // 1. Collect signatures.
    for (const fn of this.program.items) {
      const name = fn.name.name;
      if (this.signatures.has(name)) {
        throw err("E0311", `function \`${name}\` is declared more than once`, fn.name.pos, name.length, "function names must be unique in a file");
      }
      if (BUILTINS.has(name)) {
        throw err("E0316", `\`${name}\` is a built-in function and cannot be redefined`, fn.name.pos, name.length, "choose another function name");
      }
      const params: Type[] = [];
      const paramNames: string[] = [];
      for (const p of fn.params) {
        if (paramNames.includes(p.name.name)) {
          throw err("E0315", `parameter \`${p.name.name}\` is declared more than once`, p.name.pos, p.name.name.length, "give each parameter a different name");
        }
        const t = primType(p.type.name);
        if (t.kind === "Unit") {
          throw err("E0301", `parameter \`${p.name.name}\` cannot have type \`Unit\``, p.type.pos, 4, "Unit means \"no value\"; remove the parameter");
        }
        params.push(t);
        paramNames.push(p.name.name);
      }
      const declaredReturn = fn.returnType !== null;
      const returnType: Type = fn.returnType ? primType(fn.returnType.name) : freshVar();
      this.signatures.set(name, { name, params, paramNames, returnType, declaredReturn, decl: fn });
    }

    // 2. Check function bodies.
    for (const fn of this.program.items) {
      const sig = this.signatures.get(fn.name.name)!;
      this.ctx = { sig, loopDepth: 0 };
      this.scopes = [new Map()];
      for (let k = 0; k < fn.params.length; k++) {
        this.scopes[0]!.set(sig.paramNames[k]!, { type: sig.params[k]!, mutable: false });
      }
      this.checkBlock(fn.body);
      this.ctx = null;
      this.constraints.push({ kind: "returnPath", sig });
    }

    // 3. Finalize: unresolved inferred return types become Unit.
    for (const sig of this.signatures.values()) {
      if (!sig.declaredReturn) {
        const r = resolve(sig.returnType);
        if (r.kind === "Var") {
          (r as VarType).instance = UNIT;
        }
      }
    }

    // 4. Run deferred checks.
    for (const c of this.constraints) {
      this.checkConstraint(c);
    }

    // 5. Entry point checks.
    this.checkMain();

    return {
      program: this.program,
      signatures: this.signatures,
      exprTypes: this.exprTypes,
      floatLits: this.floatLits,
    };
  }

  // ---- scopes ----

  private lookup(name: string): Binding | null {
    for (let i = this.scopes.length - 1; i >= 0; i--) {
      const b = this.scopes[i]!.get(name);
      if (b) return b;
    }
    return null;
  }

  private bind(name: string, binding: Binding): void {
    this.scopes[this.scopes.length - 1]!.set(name, binding);
  }

  // ---- types ----

  /**
   * Unify two types. `expected` is the left side. Returns the merged type.
   * Throws E0301 on a mismatch.
   */
  private unify(expected: Type, found: Type, pos: Pos, help?: string, length?: number): Type {
    const a = resolve(expected);
    const b = resolve(found);
    if (a === b) return a;
    if (a.kind === "Error" || b.kind === "Error") return ERROR;
    if (a.kind === "Var") {
      a.instance = b;
      return b;
    }
    if (b.kind === "Var") {
      b.instance = a;
      return a;
    }
    if ((a.kind === "Int" || a.kind === "IntLit") && (b.kind === "Int" || b.kind === "IntLit")) {
      return INT;
    }
    if (a.kind === "Float" && b.kind === "IntLit") {
      this.floatLits.add(b.expr);
      return FLOAT;
    }
    if (a.kind === "IntLit" && b.kind === "Float") {
      this.floatLits.add(a.expr);
      return FLOAT;
    }
    if (a.kind === "Fn" && b.kind === "Fn" && a.params.length === b.params.length) {
      for (let i = 0; i < a.params.length; i++) {
        this.unify(a.params[i]!, b.params[i]!, pos, help, length);
      }
      this.unify(a.ret, b.ret, pos, help, length);
      return a;
    }
    throw err(
      "E0301",
      `type mismatch: expected \`${typeToString(a)}\`, found \`${typeToString(b)}\``,
      pos,
      length,
      help,
    );
  }

  private primOf(te: TypeExpr): Type {
    return primType(te.name);
  }

  // ---- statements ----

  private checkBlock(block: Block): void {
    this.scopes.push(new Map());
    for (const s of block.stmts) this.checkStmt(s);
    this.scopes.pop();
  }

  private checkStmt(s: Stmt): void {
    switch (s.kind) {
      case "let":
      case "var": {
        const name = s.name.name;
        if (BUILTINS.has(name)) {
          throw err("E0316", `\`${name}\` is a built-in function and cannot be used as a variable name`, s.name.pos, name.length, "choose another name");
        }
        const annotated = s.type ? this.primOf(s.type) : null;
        if (annotated && annotated.kind === "Unit") {
          throw err("E0301", `variable \`${name}\` cannot have type \`Unit\``, s.type!.pos, 4, "Unit means \"no value\"; remove the annotation");
        }
        const initType = this.checkExpr(s.init, annotated ?? undefined);
        let type: Type;
        if (annotated) {
          type = this.unify(annotated, initType, s.init.pos, `the annotation says \`${typeToString(annotated)}\`, but the value is \`${typeToString(initType)}\``);
        } else {
          type = initType;
          if (resolve(type).kind === "Unit") {
            throw err("E0301", `variable \`${name}\` cannot have type \`Unit\``, s.name.pos, name.length, "Unit means \"no value\"; remove the binding or use the expression directly");
          }
          if (resolve(type).kind === "IntLit") {
            // An unannotated binding commits an integer literal to Int.
            type = INT;
          }
          if (resolve(type).kind === "Var") {
            this.constraints.push({ kind: "varUnit", name, type, pos: s.name.pos });
          }
          if (resolve(type).kind === "Fn") {
            throw err("E0301", `variable \`${name}\` cannot have a function type`, s.name.pos, name.length, "call the function directly instead");
          }
        }
        this.bind(name, { type, mutable: s.kind === "var" });
        return;
      }
      case "assign": {
        const b = this.lookup(s.name.name);
        if (!b) {
          throw err("E0302", `cannot find variable \`${s.name.name}\``, s.name.pos, s.name.name.length, "declare it first with `let` or `var`");
        }
        if (!b.mutable) {
          throw err("E0306", `cannot assign to \`${s.name.name}\`, because it is a \`let\` binding`, s.name.pos, s.name.name.length, `change \`let ${s.name.name}\` to \`var ${s.name.name}\` to make it mutable`);
        }
        const vt = this.checkExpr(s.value, b.type);
        this.unify(b.type, vt, s.value.pos, `\`${s.name.name}\` has type \`${typeToString(b.type)}\``);
        return;
      }
      case "if": {
        this.checkIf(s);
        return;
      }
      case "while": {
        this.checkCond(s.cond, "while");
        this.ctx!.loopDepth += 1;
        this.checkBlock(s.body);
        this.ctx!.loopDepth -= 1;
        return;
      }
      case "return": {
        const ret = this.ctx!.sig.returnType;
        if (s.value === null) {
          this.unify(ret, UNIT, s.pos, this.returnHelp());
        } else {
          const vt = this.checkExpr(s.value, ret);
          this.unify(ret, vt, s.value.pos, this.returnHelp());
        }
        return;
      }
      case "break":
        if (this.ctx!.loopDepth === 0) {
          throw err("E0310", "`break` is only allowed inside a `while` loop", s.pos, 5, "remove it or move it into a loop");
        }
        return;
      case "continue":
        if (this.ctx!.loopDepth === 0) {
          throw err("E0310", "`continue` is only allowed inside a `while` loop", s.pos, 8, "remove it or move it into a loop");
        }
        return;
      case "expr_stmt":
        this.checkExpr(s.expr);
        return;
    }
  }

  private returnHelp(): string | undefined {
    return this.ctx?.sig.declaredReturn
      ? `function \`${this.ctx.sig.name}\` is declared to return \`${typeToString(this.ctx.sig.returnType)}\``
      : undefined;
  }

  private checkIf(s: IfStmt): void {
    this.checkCond(s.cond, "if");
    this.checkBlock(s.then);
    if (s.else) {
      if ("stmts" in s.else) {
        this.checkBlock(s.else);
      } else {
        // Nested `else if`: no new scope is needed around the nested statement.
        this.checkIf(s.else);
      }
    }
  }

  private checkCond(cond: Expr, what: string): void {
    const t = this.checkExpr(cond, BOOL);
    this.unify(BOOL, t, cond.pos, `the condition of \`${what}\` must be \`Bool\`, found \`${typeToString(t)}\``);
  }

  // ---- expressions ----

  private checkExpr(e: Expr, expected?: Type): Type {
    const t = this.checkExprInner(e, expected);
    this.exprTypes.set(e, t);
    return t;
  }

  private checkExprInner(e: Expr, expected?: Type): Type {
    switch (e.kind) {
      case "int":
        return { kind: "IntLit", expr: e };
      case "float":
        return FLOAT;
      case "bool":
        return BOOL;
      case "string":
        return STRING;
      case "ident": {
        const b = this.lookup(e.name);
        if (b) return b.type;
        if (this.signatures.has(e.name)) {
          throw err("E0304", `function \`${e.name}\` cannot be used as a value`, e.pos, e.name.length, `call it with arguments, for example \`${e.name}(...)\``);
        }
        if (BUILTINS.has(e.name)) {
          throw err("E0304", `built-in \`${e.name}\` cannot be used as a value`, e.pos, e.name.length, `call it, for example \`${e.name}(x)\``);
        }
        throw err("E0302", `cannot find value \`${e.name}\` in this scope`, e.pos, e.name.length, "declare it first with `let` or `var`");
      }
      case "call":
        return this.checkCall(e, expected);
      case "unary": {
        const operandType = this.checkExpr(e.operand, e.op === "-" ? (expected && resolve(expected).kind === "Float" ? FLOAT : undefined) : BOOL);
        if (e.op === "!") {
          this.unify(BOOL, operandType, e.operand.pos, `\`!\` needs a \`Bool\`, found \`${typeToString(operandType)}\``);
          return BOOL;
        }
        const r = resolve(operandType);
        if (r.kind === "IntLit") return r;
        if (r.kind === "Int" || r.kind === "Float") return r;
        if (r.kind === "Var") {
          this.constraints.push({ kind: "neg", operand: operandType, pos: e.pos });
          return operandType;
        }
        throw err("E0307", `unary \`-\` is not defined for \`${typeToString(operandType)}\``, e.pos, 1, "unary `-` works on Int and Float");
      }
      case "binary":
        return this.checkBinary(e, expected);
    }
  }

  private checkCall(e: Extract<Expr, { kind: "call" }>, expected: Type | undefined): Type {
    void expected;
    if (e.callee === "print") {
      if (e.args.length !== 1) {
        throw err(
          "E0303",
          e.args.length === 0 ? "`print` needs 1 argument, but none was given" : `\`print\` takes 1 argument, but ${e.args.length} were given`,
          e.pos,
          e.callee.length,
          "call it as `print(value)`",
        );
      }
      const arg = e.args[0]!;
      const at = this.checkExpr(arg);
      this.constraints.push({ kind: "print", arg: at, pos: arg.pos });
      return UNIT;
    }
    const sig = this.signatures.get(e.callee);
    if (!sig) {
      const b = this.lookup(e.callee);
      if (b) {
        throw err("E0304", `\`${e.callee}\` is not a function`, e.calleePos, e.callee.length, `only named functions can be called; \`${e.callee}\` is a variable of type \`${typeToString(b.type)}\``);
      }
      throw err("E0302", `cannot find function \`${e.callee}\``, e.calleePos, e.callee.length, `declare it with \`fn ${e.callee}(...) { ... }\``);
    }
    const sigText = `${sig.name}(${sig.params.map(typeToString).join(", ")})`;
    if (e.args.length !== sig.params.length) {
      const n = sig.params.length;
      throw err(
        "E0303",
        `function \`${sig.name}\` takes ${n} ${n === 1 ? "argument" : "arguments"}, but ${e.args.length} ${e.args.length === 1 ? "was" : "were"} given`,
        e.pos,
        e.callee.length,
        `the signature is \`${sigText}\``,
      );
    }
    for (let k = 0; k < e.args.length; k++) {
      const arg = e.args[k]!;
      const paramType = sig.params[k]!;
      const at = this.checkExpr(arg, paramType);
      this.unify(paramType, at, arg.pos, `argument ${k + 1} of \`${sig.name}\` has type \`${typeToString(paramType)}\``);
    }
    return sig.returnType;
  }

  private checkBinary(e: Extract<Expr, { kind: "binary" }>, expected: Type | undefined): Type {
    const op = e.op;
    const wantFloat = expected !== undefined && resolve(expected).kind === "Float";

    if (op === "&&" || op === "||") {
      const lt = this.checkExpr(e.left, BOOL);
      this.unify(BOOL, lt, e.left.pos, `\`${op}\` needs \`Bool\` on both sides, found \`${typeToString(lt)}\` on the left`);
      const rt = this.checkExpr(e.right, BOOL);
      this.unify(BOOL, rt, e.right.pos, `\`${op}\` needs \`Bool\` on both sides, found \`${typeToString(rt)}\` on the right`);
      return BOOL;
    }

    if (op === "+" || op === "-" || op === "*" || op === "/" || op === "%") {
      const lt = this.checkExpr(e.left, wantFloat ? FLOAT : undefined);
      const rt = this.checkExpr(e.right, wantFloat ? FLOAT : undefined);
      if (wantFloat) {
        this.unify(FLOAT, lt, e.left.pos);
        this.unify(FLOAT, rt, e.right.pos);
      }
      const merged = this.unify(lt, rt, e.right.pos, `both sides of \`${op}\` must have the same type; the left side is \`${typeToString(lt)}\` and the right side is \`${typeToString(rt)}\``);
      this.constraints.push({ kind: "binary", op, operand: merged, pos: e.opPos });
      if (op === "%") {
        // The result of % is Int after validation.
        return INT;
      }
      return merged;
    }

    // Comparisons and equality.
    const lt = this.checkExpr(e.left);
    const rt = this.checkExpr(e.right, lt);
    const merged = this.unify(lt, rt, e.right.pos, `both sides of \`${op}\` must have the same type; the left side is \`${typeToString(lt)}\` and the right side is \`${typeToString(rt)}\``);
    this.constraints.push({ kind: "binary", op, operand: merged, pos: e.opPos });
    return BOOL;
  }

  // ---- deferred checks ----

  private checkConstraint(c: Constraint): void {
    switch (c.kind) {
      case "binary": {
        const t = resolve(c.operand);
        if (t.kind === "Error") return;
        const name = typeToString(t);
        const op = c.op;
        if (op === "+" || op === "-" || op === "*" || op === "/") {
          if (t.kind === "Int" || t.kind === "Float" || t.kind === "IntLit") return;
          const hint = op === "+" ? "`+` works on two Int values or two Float values; Int and Float do not mix" : `\`${op}\` works on two Int values or two Float values`;
          throw err("E0307", `\`${op}\` is not defined for \`${name}\``, c.pos, op.length, hint);
        }
        if (op === "%") {
          if (t.kind === "Int" || t.kind === "IntLit") return;
          throw err("E0307", `\`%\` is only defined for \`Int\`, found \`${name}\``, c.pos, 1, "use `/` for Float, or convert the values to Int first");
        }
        if (op === "<" || op === "<=" || op === ">" || op === ">=") {
          if (t.kind === "Int" || t.kind === "Float" || t.kind === "IntLit") return;
          throw err("E0307", `\`${op}\` works on \`Int\` or \`Float\`, found \`${name}\``, c.pos, op.length, "compare numbers of the same type");
        }
        if (op === "==" || op === "!=") {
          if (t.kind === "Int" || t.kind === "Float" || t.kind === "IntLit" || t.kind === "Bool" || t.kind === "String") return;
          throw err("E0307", `\`${op}\` works on \`Int\`, \`Float\`, \`Bool\` and \`String\`, found \`${name}\``, c.pos, op.length);
        }
        return;
      }
      case "neg": {
        const t = resolve(c.operand);
        if (t.kind === "Int" || t.kind === "Float" || t.kind === "IntLit" || t.kind === "Var" || t.kind === "Error") return;
        throw err("E0307", `unary \`-\` is not defined for \`${typeToString(t)}\``, c.pos, 1, "unary `-` works on Int and Float");
      }
      case "print": {
        const t = resolve(c.arg);
        if (t.kind === "Int" || t.kind === "Float" || t.kind === "IntLit" || t.kind === "Bool" || t.kind === "String" || t.kind === "Var" || t.kind === "Error") return;
        throw err("E0301", `\`print\` cannot print a value of type \`${typeToString(t)}\``, c.pos, t.kind === "Fn" ? 1 : undefined, "`print` accepts Int, Float, Bool and String");
      }
      case "varUnit": {
        const t = resolve(c.type);
        if (t.kind === "Unit") {
          throw err("E0301", `variable \`${c.name}\` cannot have type \`Unit\``, c.pos, c.name.length, "Unit means \"no value\"; remove the binding or use the expression directly");
        }
        return;
      }
      case "returnPath": {
        const r = concrete(c.sig.returnType, "Unit");
        if (r !== "Unit" && !blockAlwaysReturns(c.sig.decl.body)) {
          throw err(
            "E0312",
            `function \`${c.sig.name}\` can finish without returning a value of type \`${typeToString(c.sig.returnType)}\``,
            c.sig.decl.name.pos,
            c.sig.name.length,
            "add a `return` on every path, or change the return type to `Unit`",
          );
        }
        return;
      }
    }
  }

  private checkMain(): void {
    const main = this.signatures.get("main");
    if (!main) {
      throw err(
        "E0317",
        "this program has no `main` function",
        { file: this.program.items[0]?.pos.file ?? this.currentFile, line: 1, col: 1, offset: 0 },
        1,
        "add `fn main() { ... }` as the entry point",
      );
    }
    if (main.params.length !== 0) {
      throw err("E0317", "`main` must not take parameters", main.decl.name.pos, 4, "write `fn main() { ... }`");
    }
    const r = resolve(main.returnType);
    if (r.kind === "Var") {
      (r as VarType).instance = UNIT;
    }
    const ret = concrete(main.returnType, "Unit");
    if (ret !== "Unit" && ret !== "Int") {
      throw err("E0317", `\`main\` must return \`Unit\` or \`Int\`, found \`${typeToString(main.returnType)}\``, main.decl.name.pos, 4, "remove the return type, or use `-> Int` for an exit code");
    }
  }

  private currentFile = "<unknown>";
}

/** True when the block always leaves through a `return`. */
export function blockAlwaysReturns(block: Block): boolean {
  for (const s of block.stmts) {
    if (stmtAlwaysReturns(s)) return true;
  }
  return false;
}

function stmtAlwaysReturns(s: Stmt): boolean {
  if (s.kind === "return") return true;
  if (s.kind === "if") {
    if (!s.else) return false;
    if ("stmts" in s.else) {
      return blockAlwaysReturns(s.then) && blockAlwaysReturns(s.else);
    }
    return blockAlwaysReturns(s.then) && stmtAlwaysReturns(s.else);
  }
  return false;
}

export { CompileError };
