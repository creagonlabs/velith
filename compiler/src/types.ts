// Types and unification for the Velith v0.1 core.

import type { IntLit } from "./ast.ts";

export type Prim = "Int" | "Float" | "Bool" | "String" | "Unit";

export interface IntType {
  kind: "Int";
}
export interface FloatType {
  kind: "Float";
}
export interface BoolType {
  kind: "Bool";
}
export interface StringType {
  kind: "String";
}
export interface UnitType {
  kind: "Unit";
}
export interface FnType {
  kind: "Fn";
  params: Type[];
  ret: Type;
}
export interface VarType {
  kind: "Var";
  id: number;
  instance: Type | null;
}
/** An integer literal whose type is not decided yet: Int, or Float when needed. */
export interface IntLitType {
  kind: "IntLit";
  expr: IntLit;
}
export interface ErrorType {
  kind: "Error";
}

export type Type =
  | IntType
  | FloatType
  | BoolType
  | StringType
  | UnitType
  | FnType
  | VarType
  | IntLitType
  | ErrorType;

export const INT: IntType = { kind: "Int" };
export const FLOAT: FloatType = { kind: "Float" };
export const BOOL: BoolType = { kind: "Bool" };
export const STRING: StringType = { kind: "String" };
export const UNIT: UnitType = { kind: "Unit" };
export const ERROR: ErrorType = { kind: "Error" };

let nextVarId = 1;

export function freshVar(): VarType {
  return { kind: "Var", id: nextVarId++, instance: null };
}

export function resetTypeIds(): void {
  nextVarId = 1;
}

export function resolve(t: Type): Type {
  if (t.kind === "Var" && t.instance) {
    const r = resolve(t.instance);
    t.instance = r;
    return r;
  }
  return t;
}

export function primType(name: Prim): Type {
  switch (name) {
    case "Int":
      return INT;
    case "Float":
      return FLOAT;
    case "Bool":
      return BOOL;
    case "String":
      return STRING;
    case "Unit":
      return UNIT;
  }
}

/** Human-readable type name. IntLit is shown as Int because it is an integer literal. */
export function typeToString(t: Type): string {
  const r = resolve(t);
  switch (r.kind) {
    case "Int":
    case "IntLit":
      return "Int";
    case "Float":
      return "Float";
    case "Bool":
      return "Bool";
    case "String":
      return "String";
    case "Unit":
      return "Unit";
    case "Var":
      return "?";
    case "Error":
      return "<error>";
    case "Fn":
      return `fn(${r.params.map(typeToString).join(", ")}) -> ${typeToString(r.ret)}`;
  }
}

/** Convert a fully resolved type to a primitive kind. Unresolved vars become Unit's caller's choice. */
export function concrete(t: Type, defaultPrim: Prim = "Int"): Prim {
  const r = resolve(t);
  switch (r.kind) {
    case "Int":
    case "IntLit":
      return "Int";
    case "Float":
      return "Float";
    case "Bool":
      return "Bool";
    case "String":
      return "String";
    case "Unit":
      return "Unit";
    case "Var":
      return defaultPrim;
    case "Fn":
    case "Error":
      return defaultPrim;
  }
}
