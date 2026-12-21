// Abstract syntax tree for the Velith v0.1 core.

import type { Pos } from "./diagnostics.ts";

export interface Node {
  pos: Pos;
  endCol?: number;
}

export interface Ident extends Node {
  name: string;
}

export type PrimitiveName = "Int" | "Float" | "Bool" | "String" | "Unit";

export interface TypeExpr extends Node {
  name: PrimitiveName;
}

export interface Program {
  items: FnDecl[];
}

export interface FnDecl extends Node {
  name: Ident;
  params: Param[];
  returnType: TypeExpr | null;
  body: Block;
}

export interface Param extends Node {
  name: Ident;
  type: TypeExpr;
}

export interface Block extends Node {
  stmts: Stmt[];
}

export type Stmt = LetStmt | AssignStmt | IfStmt | WhileStmt | ReturnStmt | BreakStmt | ContinueStmt | ExprStmt;

export interface LetStmt extends Node {
  kind: "let" | "var";
  name: Ident;
  type: TypeExpr | null;
  init: Expr;
}

export interface AssignStmt extends Node {
  kind: "assign";
  name: Ident;
  value: Expr;
}

export interface IfStmt extends Node {
  kind: "if";
  cond: Expr;
  then: Block;
  else: Block | IfStmt | null;
}

export interface WhileStmt extends Node {
  kind: "while";
  cond: Expr;
  body: Block;
}

export function isIfStmt(s: Stmt | Block): s is IfStmt {
  return (s as IfStmt).kind === "if" && "cond" in s;
}

export interface ReturnStmt extends Node {
  kind: "return";
  value: Expr | null;
}

export interface BreakStmt extends Node {
  kind: "break";
}

export interface ContinueStmt extends Node {
  kind: "continue";
}

export interface ExprStmt extends Node {
  kind: "expr_stmt";
  expr: Expr;
}

export type Expr = IntLit | FloatLit | BoolLit | StringLit | IdentExpr | CallExpr | UnaryExpr | BinaryExpr;

export interface IntLit extends Node {
  kind: "int";
  value: bigint;
  text: string;
}

export interface FloatLit extends Node {
  kind: "float";
  value: number;
  text: string;
}

export interface BoolLit extends Node {
  kind: "bool";
  value: boolean;
}

export interface StringLit extends Node {
  kind: "string";
  value: string;
}

export interface IdentExpr extends Node {
  kind: "ident";
  name: string;
}

export interface CallExpr extends Node {
  kind: "call";
  callee: string;
  args: Expr[];
  calleePos: Pos;
  calleeEndCol?: number;
}

export type UnaryOp = "-" | "!";

export interface UnaryExpr extends Node {
  kind: "unary";
  op: UnaryOp;
  operand: Expr;
}

export type BinaryOp = "+" | "-" | "*" | "/" | "%" | "<" | "<=" | ">" | ">=" | "==" | "!=" | "&&" | "||";

export interface BinaryExpr extends Node {
  kind: "binary";
  op: BinaryOp;
  left: Expr;
  right: Expr;
  opPos: Pos;
}
