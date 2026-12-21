// Parser: recursive descent for the Velith v0.1 core grammar.

import { err, type Pos } from "./diagnostics.ts";
import { tokenize, type Token, type TokenKind } from "./lexer.ts";
import type {
  BinaryOp,
  Block,
  Expr,
  FnDecl,
  Ident,
  IfStmt,
  Param,
  PrimitiveName,
  Program,
  Stmt,
  TypeExpr,
  UnaryOp,
} from "./ast.ts";

const PRIMITIVES: PrimitiveName[] = ["Int", "Float", "Bool", "String", "Unit"];

const RESERVED_FUTURE: TokenKind[] = ["struct", "enum", "import", "as", "pub"];

function describe(kind: TokenKind, text: string): string {
  if (kind === "eof") return "end of file";
  if (kind === "newline") return "end of line";
  if (kind === "string") return "a string";
  if (kind === "ident") return `\`${text}\``;
  return `\`${text}\``;
}

export class Parser {
  private tokens: Token[];
  private i = 0;
  private file: string;

  constructor(file: string, source: string) {
    this.file = file;
    this.tokens = tokenize(file, source);
  }

  // ---- token helpers ----

  private peek(offset = 0): Token {
    return this.tokens[Math.min(this.i + offset, this.tokens.length - 1)]!;
  }

  private advance(): Token {
    const t = this.peek();
    if (t.kind !== "eof") this.i += 1;
    return t;
  }

  private check(kind: TokenKind): boolean {
    return this.peek().kind === kind;
  }

  private match(kind: TokenKind): Token | null {
    if (this.check(kind)) return this.advance();
    return null;
  }

  private posOf(t: Token): Pos {
    return { file: this.file, line: t.line, col: t.col, offset: t.offset };
  }

  private skipNewlines(): void {
    while (this.check("newline")) this.advance();
  }

  private skipSeparators(): void {
    while (this.check("newline") || this.check(";")) this.advance();
  }

  /** Skip newlines and return the next real token without consuming it. */
  private peekPastNewlines(): Token {
    let k = 0;
    while (this.peek(k).kind === "newline") k += 1;
    return this.peek(k);
  }

  private expect(kind: TokenKind, what: string, help?: string): Token {
    const t = this.peek();
    if (t.kind === kind) return this.advance();
    throw err(
      "E0201",
      `expected ${what}, found ${describe(t.kind, t.text)}`,
      this.posOf(t),
      Math.max(1, t.text.length),
      help,
    );
  }

  private expectIdent(what: string): Ident {
    const t = this.peek();
    if (t.kind === "ident") {
      this.advance();
      return { name: t.text, pos: this.posOf(t), endCol: t.endCol };
    }
    if (RESERVED_FUTURE.includes(t.kind)) {
      throw err("E0202", `\`${t.text}\` is reserved for a planned feature and cannot be used here`, this.posOf(t), t.text.length, "rename it or see docs/spec/06-modules.md");
    }
    throw err("E0201", `expected ${what}, found ${describe(t.kind, t.text)}`, this.posOf(t), Math.max(1, t.text.length));
  }

  // ---- program and declarations ----

  parseProgram(): Program {
    const items: FnDecl[] = [];
    this.skipSeparators();
    while (!this.check("eof")) {
      const t = this.peek();
      if (t.kind === "fn") {
        items.push(this.parseFn());
      } else if (RESERVED_FUTURE.includes(t.kind)) {
        throw err("E0203", `\`${t.text}\` declarations are planned and not supported yet`, this.posOf(t), t.text.length, "in v0.1 a file contains only `fn` declarations");
      } else {
        throw err("E0203", `only \`fn` + "` declarations are allowed at the top level", this.posOf(t), Math.max(1, t.text.length), "move statements into `fn main() { ... }`");
      }
      // After a declaration: separators or eof.
      if (!this.check("eof") && !this.check("newline") && !this.check(";")) {
        const bad = this.peek();
        throw err("E0202", `expected a newline after the function, found ${describe(bad.kind, bad.text)}`, this.posOf(bad), Math.max(1, bad.text.length));
      }
      this.skipSeparators();
    }
    return { items };
  }

  private parseFn(): FnDecl {
    const fnTok = this.expect("fn", "`fn`");
    const name = this.expectIdent("a function name");
    if (name.name === "print") {
      throw err("E0316", "`print` is a built-in function and cannot be redefined", name.pos, name.name.length, "choose another function name");
    }
    this.expect("(", "`(` after the function name");
    const params: Param[] = [];
    this.skipNewlines();
    if (!this.check(")")) {
      for (;;) {
        this.skipNewlines();
        const pname = this.expectIdent("a parameter name");
        this.expect(":", "`:` after the parameter name", "write parameters as `name: Type`");
        this.skipNewlines();
        const ptype = this.parseType();
        params.push({ name: pname, type: ptype, pos: pname.pos });
        this.skipNewlines();
        if (this.match(",")) {
          this.skipNewlines();
          if (this.check(")")) break;
          continue;
        }
        break;
      }
    }
    this.expect(")", "`)` to close the parameter list");
    let returnType: TypeExpr | null = null;
    if (this.match("->")) {
      returnType = this.parseType();
    }
    this.skipNewlines();
    const body = this.parseBlock();
    return { name, params, returnType, body, pos: fnTok ? this.posOf(fnTok) : name.pos, endCol: body.endCol };
  }

  private parseType(): TypeExpr {
    const t = this.peek();
    if (t.kind === "ident" || RESERVED_FUTURE.includes(t.kind)) {
      if (t.kind === "ident" && (PRIMITIVES as string[]).includes(t.text)) {
        this.advance();
        return { name: t.text as PrimitiveName, pos: this.posOf(t), endCol: t.endCol };
      }
      if (t.kind === "ident") {
        throw err("E0314", `unknown type \`${t.text}\``, this.posOf(t), t.text.length, "v0.1 types are Int, Float, Bool, String and Unit");
      }
    }
    throw err("E0201", `expected a type, found ${describe(t.kind, t.text)}`, this.posOf(t), Math.max(1, t.text.length), "v0.1 types are Int, Float, Bool, String and Unit");
  }

  // ---- blocks and statements ----

  private parseBlock(): Block {
    const open = this.expect("{", "`{` to start a block");
    const stmts: Stmt[] = [];
    this.skipSeparators();
    while (!this.check("}")) {
      if (this.check("eof")) {
        throw err("E0202", "unexpected end of file: this block is not closed", open ? this.posOf(open) : this.posOf(this.peek()), 1, "add a `}` to close the block");
      }
      const stmt = this.parseStmt();
      stmts.push(stmt);
      if (this.check("}")) break;
      if (this.check("newline") || this.check(";")) {
        this.skipSeparators();
        continue;
      }
      const bad = this.peek();
      throw err("E0202", `expected a newline or \`;\` after the statement, found ${describe(bad.kind, bad.text)}`, this.posOf(bad), Math.max(1, bad.text.length));
    }
    this.expect("}", "`}` to close the block");
    return { stmts, pos: this.posOf(open), endCol: open.endCol };
  }

  private parseStmt(): Stmt {
    const t = this.peek();
    switch (t.kind) {
      case "let":
      case "var":
        return this.parseLet();
      case "if":
        return this.parseIf();
      case "while":
        return this.parseWhile();
      case "return": {
        this.advance();
        let value: Expr | null = null;
        if (!this.check("newline") && !this.check(";") && !this.check("}") && !this.check("eof")) {
          value = this.parseExpr();
        }
        return { kind: "return", value, pos: this.posOf(t), endCol: t.endCol };
      }
      case "break":
        this.advance();
        return { kind: "break", pos: this.posOf(t) };
      case "continue":
        this.advance();
        return { kind: "continue", pos: this.posOf(t) };
      case "struct":
      case "enum":
      case "import":
      case "pub":
      case "as":
        throw err("E0203", `\`${t.text}\` is reserved for a planned feature and not supported yet`, this.posOf(t), t.text.length, "see docs/spec/06-modules.md");
      default:
        break;
    }
    // Assignment: IDENT "=" expr (but not "==").
    if (t.kind === "ident" && this.peek(1).kind === "=") {
      const name: Ident = { name: t.text, pos: this.posOf(t), endCol: t.endCol };
      this.advance(); // ident
      this.advance(); // =
      const value = this.parseExpr();
      return { kind: "assign", name, value, pos: this.posOf(t) };
    }
    const expr = this.parseExpr();
    return { kind: "expr_stmt", expr, pos: expr.pos };
  }

  private parseLet(): Stmt {
    const kw = this.advance();
    const name = this.expectIdent("a variable name");
    let type: TypeExpr | null = null;
    if (this.match(":")) {
      type = this.parseType();
    }
    this.expect("=", `\`=\` and a value after \`${kw.text} ${name.name}\``, `write \`${kw.text} ${name.name} = <value>\``);
    const init = this.parseExpr();
    return { kind: kw.kind === "var" ? "var" : "let", name, type, init, pos: this.posOf(kw) };
  }

  private parseIf(): IfStmt {
    const kw = this.expect("if", "`if`");
    const cond = this.parseExpr();
    this.skipNewlines();
    const then = this.parseBlock();
    // `else` may be on the next line; if there is no `else`, do not consume newlines.
    let elseBranch: Block | IfStmt | null = null;
    const save = this.i;
    this.skipNewlines();
    if (this.check("else")) {
      this.advance();
      this.skipNewlines();
      if (this.check("if")) {
        elseBranch = this.parseIf();
      } else {
        elseBranch = this.parseBlock();
      }
    } else {
      this.i = save;
    }
    return { kind: "if", cond, then, else: elseBranch, pos: this.posOf(kw), endCol: then.endCol };
  }

  private parseWhile(): Stmt {
    const kw = this.expect("while", "`while`");
    const cond = this.parseExpr();
    this.skipNewlines();
    const body = this.parseBlock();
    return { kind: "while", cond, body, pos: this.posOf(kw), endCol: body.endCol };
  }

  // ---- expressions ----

  parseExpr(): Expr {
    return this.parseOr();
  }

  private parseOr(): Expr {
    let left = this.parseAnd();
    while (this.check("||")) {
      const op = this.advance();
      this.skipNewlines();
      const right = this.parseAnd();
      left = this.binary("||", left, right, op);
    }
    return left;
  }

  private parseAnd(): Expr {
    let left = this.parseEquality();
    while (this.check("&&")) {
      const op = this.advance();
      this.skipNewlines();
      const right = this.parseEquality();
      left = this.binary("&&", left, right, op);
    }
    return left;
  }

  private parseEquality(): Expr {
    let left = this.parseComparison();
    while (this.check("==") || this.check("!=")) {
      const op = this.advance();
      this.skipNewlines();
      const right = this.parseComparison();
      left = this.binary(op.text as BinaryOp, left, right, op);
    }
    return left;
  }

  private parseComparison(): Expr {
    let left = this.parseAdditive();
    while (this.check("<") || this.check("<=") || this.check(">") || this.check(">=")) {
      const op = this.advance();
      this.skipNewlines();
      const right = this.parseAdditive();
      left = this.binary(op.text as BinaryOp, left, right, op);
    }
    return left;
  }

  private parseAdditive(): Expr {
    let left = this.parseMultiplicative();
    while (this.check("+") || this.check("-")) {
      const op = this.advance();
      this.skipNewlines();
      const right = this.parseMultiplicative();
      left = this.binary(op.text as BinaryOp, left, right, op);
    }
    return left;
  }

  private parseMultiplicative(): Expr {
    let left = this.parseUnary();
    while (this.check("*") || this.check("/") || this.check("%")) {
      const op = this.advance();
      this.skipNewlines();
      const right = this.parseUnary();
      left = this.binary(op.text as BinaryOp, left, right, op);
    }
    return left;
  }

  private binary(op: BinaryOp, left: Expr, right: Expr, opTok: Token): Expr {
    return { kind: "binary", op, left, right, pos: left.pos, opPos: this.posOf(opTok) };
  }

  private parseUnary(): Expr {
    const t = this.peek();
    if (t.kind === "-" || t.kind === "!") {
      this.advance();
      this.skipNewlines();
      const operand = this.parseUnary();
      return { kind: "unary", op: t.kind as UnaryOp, operand, pos: this.posOf(t) };
    }
    return this.parsePostfix();
  }

  private parsePostfix(): Expr {
    let expr = this.parsePrimary();
    while (this.check("(")) {
      const open = this.advance();
      if (expr.kind !== "ident") {
        throw err("E0202", "only named functions can be called in v0.1", expr.pos, 1, "call a function by its name, for example `f(x)`");
      }
      const args: Expr[] = [];
      this.skipNewlines();
      if (!this.check(")")) {
        for (;;) {
          this.skipNewlines();
          args.push(this.parseExpr());
          this.skipNewlines();
          if (this.match(",")) {
            this.skipNewlines();
            if (this.check(")")) break;
            continue;
          }
          break;
        }
      }
      this.expect(")", "`)` to close the argument list");
      expr = { kind: "call", callee: expr.name, args, pos: expr.pos, calleePos: expr.pos, calleeEndCol: expr.endCol };
      void open;
    }
    return expr;
  }

  private parsePrimary(): Expr {
    const t = this.peek();
    switch (t.kind) {
      case "int": {
        this.advance();
        const digits = t.text.replace(/_/g, "");
        let value: bigint;
        try {
          value = BigInt(digits);
        } catch {
          throw err("E0105", `invalid integer literal \`${t.text}\``, this.posOf(t), t.text.length);
        }
        if (value > 9223372036854775807n) {
          throw err("E0105", `integer literal \`${t.text}\` is too large for Int (64-bit)`, this.posOf(t), t.text.length, "the largest Int is 9223372036854775807");
        }
        return { kind: "int", value, text: t.text, pos: this.posOf(t), endCol: t.endCol };
      }
      case "float": {
        this.advance();
        const value = Number(t.text.replace(/_/g, ""));
        if (!Number.isFinite(value)) {
          throw err("E0105", `float literal \`${t.text}\` is not a finite number`, this.posOf(t), t.text.length);
        }
        return { kind: "float", value, text: t.text, pos: this.posOf(t), endCol: t.endCol };
      }
      case "true":
      case "false":
        this.advance();
        return { kind: "bool", value: t.kind === "true", pos: this.posOf(t), endCol: t.endCol };
      case "string":
        this.advance();
        return { kind: "string", value: t.str ?? "", pos: this.posOf(t), endCol: t.endCol };
      case "ident":
        this.advance();
        return { kind: "ident", name: t.text, pos: this.posOf(t), endCol: t.endCol };
      case "(": {
        this.advance();
        this.skipNewlines();
        const inner = this.parseExpr();
        this.skipNewlines();
        this.expect(")", "`)` to close the expression");
        return inner;
      }
      default:
        throw err("E0202", `expected an expression, found ${describe(t.kind, t.text)}`, this.posOf(t), Math.max(1, t.text.length));
    }
  }
}

export function parseProgram(file: string, source: string): Program {
  return new Parser(file, source).parseProgram();
}
