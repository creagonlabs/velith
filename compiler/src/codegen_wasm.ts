// WebAssembly back end: writes a .wasm binary directly (no external assembler).
// v0.1 supports Int (i64), Float (f64), Bool (i32) and Unit. String is rejected with E0401.

import { err } from "./diagnostics.ts";
import type { IrBlock, IrExpr, IrFunction, IrModule, IrStmt, IrType } from "./ir.ts";
import { exprType } from "./ir.ts";

const I32 = 0x7f;
const I64 = 0x7e;
const F64 = 0x7c;

const PRINT_IMPORTS: Partial<Record<IrType, { name: string; valtype: number }>> = {
  Int: { name: "print_i64", valtype: I64 },
  Float: { name: "print_f64", valtype: F64 },
  Bool: { name: "print_bool", valtype: I32 },
};

class Writer {
  bytes: number[] = [];

  byte(b: number): void {
    this.bytes.push(b & 0xff);
  }

  raw(data: number[]): void {
    for (const b of data) this.byte(b);
  }

  /** Unsigned LEB128. */
  uleb(value: number): void {
    let v = value;
    do {
      let b = v % 128;
      v = Math.floor(v / 128);
      if (v > 0) b |= 0x80;
      this.byte(b);
    } while (v > 0);
  }

  /** Signed LEB128 for an N-bit integer given as BigInt. */
  sleb(value: bigint, bits: number): void {
    let v = BigInt.asIntN(bits, value);
    for (;;) {
      const b = Number(v & 0x7fn);
      v >>= 7n;
      const signSet = (b & 0x40) !== 0;
      const done = (v === 0n && !signSet) || (v === -1n && signSet);
      this.byte(done ? b : b | 0x80);
      if (done) break;
    }
  }

  f64(value: number): void {
    const buf = new ArrayBuffer(8);
    new DataView(buf).setFloat64(0, value, true);
    const dv = new Uint8Array(buf);
    for (const b of dv) this.byte(b);
  }

  str(s: string): void {
    const encoded = new TextEncoder().encode(s);
    this.uleb(encoded.length);
    for (const b of encoded) this.byte(b);
  }

  vec(items: number[][]): void {
    this.uleb(items.length);
    for (const item of items) this.raw(item);
  }
}

function valtypeOf(t: IrType): number | null {
  switch (t) {
    case "Int":
      return I64;
    case "Float":
      return F64;
    case "Bool":
      return I32;
    case "Unit":
      return null;
    case "String":
      return null;
  }
}

/** Reject String anywhere in the module, with a clear error. */
function rejectStrings(mod: IrModule): void {
  const fail = (pos: { file: string; line: number; col: number; offset: number }): never => {
    throw err(
      "E0401",
      "the Wasm back end does not support `String` yet",
      pos,
      1,
      "the Wasm target accepts Int, Float, Bool and Unit for now (String is planned for phase 3); use the native target instead",
    );
  };
  const checkExpr = (e: IrExpr): void => {
    switch (e.kind) {
      case "string":
        fail(e.pos);
        return;
      case "var":
        if (e.type === "String") fail(e.pos);
        return;
      case "call":
        if (e.type === "String") fail(e.pos);
        for (const a of e.args) checkExpr(a);
        return;
      case "print":
        if (e.argType === "String") fail(e.pos);
        checkExpr(e.arg);
        return;
      case "unary":
        if (e.type === "String" || e.operandType === "String") fail(e.pos);
        checkExpr(e.operand);
        return;
      case "binary":
        if (e.type === "String" || e.operandType === "String") fail(e.pos);
        checkExpr(e.left);
        checkExpr(e.right);
        return;
      default:
        return;
    }
  };
  const checkBlock = (b: IrBlock): void => {
    for (const s of b.stmts) {
      switch (s.kind) {
        case "let":
          if (s.type === "String") fail(s.pos);
          checkExpr(s.init);
          break;
        case "assign":
          if (s.type === "String") fail(s.pos);
          checkExpr(s.value);
          break;
        case "if":
          checkExpr(s.cond);
          checkBlock(s.then);
          if (s.else) checkBlock(s.else);
          break;
        case "while":
          checkExpr(s.cond);
          checkBlock(s.body);
          break;
        case "return":
          if (s.valueType === "String") fail(s.pos);
          if (s.value) checkExpr(s.value);
          break;
        case "expr":
          checkExpr(s.expr);
          break;
        default:
          break;
      }
    }
  };
  for (const fn of mod.functions) {
    if (fn.returnType === "String") fail(fn.pos);
    for (const p of fn.params) {
      if (p.type === "String") fail(fn.pos);
    }
    checkBlock(fn.body);
  }
}

interface Label {
  kind: "if" | "loop" | "while_block";
}

class WasmFunction {
  fn: IrFunction;
  w = new Writer();
  locals: number[] = [];
  paramCount: number;
  scopes: Map<string, number>[] = [];
  labels: Label[] = [];
  fnIndex: (name: string) => number;
  importIndex: (name: string) => number;
  importNames: Map<IrType, string>;

  constructor(
    fn: IrFunction,
    fnIndex: (name: string) => number,
    importIndex: (name: string) => number,
    importNames: Map<IrType, string>,
  ) {
    this.fn = fn;
    this.paramCount = fn.params.length;
    this.fnIndex = fnIndex;
    this.importIndex = importIndex;
    this.importNames = importNames;
    this.scopes.push(new Map());
    for (let k = 0; k < fn.params.length; k++) {
      this.scopes[0]!.set(fn.params[k]!.name, k);
    }
  }

  op(...bytes: number[]): void {
    this.w.raw(bytes);
  }

  pushScope(): void {
    this.scopes.push(new Map());
  }

  popScope(): void {
    this.scopes.pop();
  }

  bind(name: string, type: IrType): number {
    const vt = valtypeOf(type);
    if (vt === null) throw new Error(`internal error: cannot declare a Wasm local of type ${type}`);
    const idx = this.paramCount + this.locals.length;
    this.locals.push(vt);
    this.scopes[this.scopes.length - 1]!.set(name, idx);
    return idx;
  }

  lookup(name: string): number {
    for (let i = this.scopes.length - 1; i >= 0; i--) {
      const idx = this.scopes[i]!.get(name);
      if (idx !== undefined) return idx;
    }
    throw new Error(`internal error: variable ${name} not found in Wasm back end`);
  }

  labelDepth(kind: Label["kind"]): number {
    for (let i = this.labels.length - 1; i >= 0; i--) {
      if (this.labels[i]!.kind === kind) return this.labels.length - 1 - i;
    }
    throw new Error("internal error: no loop label for break or continue");
  }

  block(b: IrBlock): void {
    this.pushScope();
    for (const s of b.stmts) this.stmt(s);
    this.popScope();
  }

  stmt(s: IrStmt): void {
    switch (s.kind) {
      case "let": {
        this.expr(s.init);
        const idx = this.bind(s.name, s.type);
        this.op(0x21);
        this.w.uleb(idx);
        return;
      }
      case "assign": {
        this.expr(s.value);
        this.op(0x21);
        this.w.uleb(this.lookup(s.name));
        return;
      }
      case "if": {
        this.expr(s.cond);
        this.op(0x04, 0x40);
        this.labels.push({ kind: "if" });
        this.block(s.then);
        if (s.else) {
          this.op(0x05);
          this.block(s.else);
        }
        this.labels.pop();
        this.op(0x0b);
        return;
      }
      case "while": {
        this.op(0x02, 0x40); // block
        this.labels.push({ kind: "while_block" });
        this.op(0x03, 0x40); // loop
        this.labels.push({ kind: "loop" });
        this.expr(s.cond);
        this.op(0x45); // i32.eqz
        this.op(0x0d);
        this.w.uleb(this.labelDepth("while_block"));
        this.block(s.body);
        this.op(0x0c);
        this.w.uleb(this.labelDepth("loop"));
        this.labels.pop(); // loop
        this.op(0x0b);
        this.labels.pop(); // block
        this.op(0x0b);
        return;
      }
      case "return": {
        if (s.value === null) {
          this.op(0x0f);
        } else if (s.valueType === "Unit") {
          this.expr(s.value);
          this.op(0x0f);
        } else {
          this.expr(s.value);
          this.op(0x0f);
        }
        return;
      }
      case "break":
        this.op(0x0c);
        this.w.uleb(this.labelDepth("while_block"));
        return;
      case "continue":
        this.op(0x0c);
        this.w.uleb(this.labelDepth("loop"));
        return;
      case "expr": {
        this.expr(s.expr);
        if (exprType(s.expr) !== "Unit") this.op(0x1a); // drop
        return;
      }
    }
  }

  binary(e: Extract<IrExpr, { kind: "binary" }>): void {
    const op = e.op;
    if (op === "&&") {
      this.expr(e.left);
      this.op(0x04, I32);
      this.expr(e.right);
      this.op(0x05, 0x41);
      this.w.sleb(0n, 32);
      this.op(0x0b);
      return;
    }
    if (op === "||") {
      this.expr(e.left);
      this.op(0x04, I32, 0x41);
      this.w.sleb(1n, 32);
      this.op(0x05);
      this.expr(e.right);
      this.op(0x0b);
      return;
    }
    this.expr(e.left);
    this.expr(e.right);
    const t = e.operandType;
    if (t === "Int") {
      const table: Record<string, number> = {
        "+": 0x7c,
        "-": 0x7d,
        "*": 0x7e,
        "/": 0x7f,
        "%": 0x81,
        "==": 0x51,
        "!=": 0x52,
        "<": 0x53,
        ">": 0x55,
        "<=": 0x57,
        ">=": 0x59,
      };
      this.op(table[op]!);
      return;
    }
    if (t === "Float") {
      const table: Record<string, number> = {
        "+": 0xa0,
        "-": 0xa1,
        "*": 0xa2,
        "/": 0xa3,
        "==": 0x61,
        "!=": 0x62,
        "<": 0x63,
        ">": 0x64,
        "<=": 0x65,
        ">=": 0x66,
      };
      this.op(table[op]!);
      return;
    }
    if (t === "Bool") {
      const table: Record<string, number> = { "==": 0x46, "!=": 0x47 };
      this.op(table[op]!);
      return;
    }
    throw new Error(`internal error: Wasm binary operator ${op} on ${t}`);
  }

  expr(e: IrExpr): void {
    switch (e.kind) {
      case "int":
        this.op(0x42);
        this.w.sleb(e.value, 64);
        return;
      case "float":
        this.op(0x44);
        this.w.f64(e.value);
        return;
      case "bool":
        this.op(0x41);
        this.w.sleb(e.value ? 1n : 0n, 32);
        return;
      case "string":
        throw new Error("internal error: string reached the Wasm back end");
      case "var":
        this.op(0x20);
        this.w.uleb(this.lookup(e.name));
        return;
      case "call": {
        for (const a of e.args) this.expr(a);
        this.op(0x10);
        this.w.uleb(this.fnIndex(e.name));
        return;
      }
      case "print": {
        const importName = this.importNames.get(e.argType);
        if (!importName) throw new Error(`internal error: no print import for ${e.argType}`);
        this.expr(e.arg);
        this.op(0x10);
        this.w.uleb(this.importIndex(importName));
        return;
      }
      case "unary": {
        if (e.op === "-") {
          if (e.operandType === "Int") {
            this.op(0x42);
            this.w.sleb(0n, 64);
            this.expr(e.operand);
            this.op(0x7d); // i64.sub
          } else {
            this.expr(e.operand);
            this.op(0x9a); // f64.neg
          }
          return;
        }
        this.expr(e.operand);
        this.op(0x45); // i32.eqz
        return;
      }
      case "binary":
        this.binary(e);
        return;
    }
  }

  finish(): number[] {
    // Body: local declarations, instructions, end.
    const groups: number[][] = [];
    let k = 0;
    while (k < this.locals.length) {
      const vt = this.locals[k]!;
      let n = 1;
      while (k + n < this.locals.length && this.locals[k + n] === vt) n++;
      const g = new Writer();
      g.uleb(n);
      g.byte(vt);
      groups.push(g.bytes);
      k += n;
    }
    const body = new Writer();
    body.vec(groups);
    body.raw(this.w.bytes);
    body.byte(0x0b); // end
    const out = new Writer();
    out.uleb(body.bytes.length);
    out.raw(body.bytes);
    return out.bytes;
  }
}

export function generateWasm(mod: IrModule): Uint8Array {
  rejectStrings(mod);

  // Which print imports are used?
  const used = new Set<IrType>();
  const scanExpr = (e: IrExpr): void => {
    switch (e.kind) {
      case "print":
        used.add(e.argType);
        scanExpr(e.arg);
        return;
      case "call":
        e.args.forEach(scanExpr);
        return;
      case "unary":
        scanExpr(e.operand);
        return;
      case "binary":
        scanExpr(e.left);
        scanExpr(e.right);
        return;
      default:
        return;
    }
  };
  const scanBlock = (b: IrBlock): void => {
    for (const s of b.stmts) {
      switch (s.kind) {
        case "let":
          scanExpr(s.init);
          break;
        case "assign":
          scanExpr(s.value);
          break;
        case "if":
          scanExpr(s.cond);
          scanBlock(s.then);
          if (s.else) scanBlock(s.else);
          break;
        case "while":
          scanExpr(s.cond);
          scanBlock(s.body);
          break;
        case "return":
          if (s.value) scanExpr(s.value);
          break;
        case "expr":
          scanExpr(s.expr);
          break;
        default:
          break;
      }
    }
  };
  for (const fn of mod.functions) scanBlock(fn.body);

  // Function types (deduplicated).
  const types: { params: number[]; results: number[] }[] = [];
  const typeKeys = new Map<string, number>();
  const internType = (params: number[], results: number[]): number => {
    const key = `${params.join(",")}=>${results.join(",")}`;
    const existing = typeKeys.get(key);
    if (existing !== undefined) return existing;
    const idx = types.length;
    types.push({ params, results });
    typeKeys.set(key, idx);
    return idx;
  };

  // Imports in a fixed order: Int, Float, Bool.
  const importDefs: { mod: string; name: string; typeIdx: number }[] = [];
  const importNames = new Map<IrType, string>();
  const importIdxByName = new Map<string, number>();
  for (const t of ["Int", "Float", "Bool"] as IrType[]) {
    if (!used.has(t)) continue;
    const def = PRINT_IMPORTS[t]!;
    const typeIdx = internType([def.valtype], []);
    importIdxByName.set(def.name, importDefs.length);
    importNames.set(t, def.name);
    importDefs.push({ mod: "env", name: def.name, typeIdx });
  }

  // Defined functions.
  const fnTypeIdx = new Map<string, number>();
  const fnIndices = new Map<string, number>();
  for (let k = 0; k < mod.functions.length; k++) {
    const fn: IrFunction = mod.functions[k]!;
    const params = fn.params.map((p) => valtypeOf(p.type));
    if (params.some((p) => p === null)) throw new Error(`internal error: bad parameter type in ${fn.name}`);
    const ret = valtypeOf(fn.returnType);
    fnTypeIdx.set(fn.name, internType(params as number[], ret === null ? [] : [ret]));
    fnIndices.set(fn.name, importDefs.length + k);
  }

  // Sections.
  const sections: { id: number; data: number[] }[] = [];

  // Type section.
  {
    const w = new Writer();
    w.uleb(types.length);
    for (const t of types) {
      w.byte(0x60);
      w.uleb(t.params.length);
      for (const p of t.params) w.byte(p);
      w.uleb(t.results.length);
      for (const r of t.results) w.byte(r);
    }
    sections.push({ id: 1, data: w.bytes });
  }

  // Import section.
  if (importDefs.length > 0) {
    const w = new Writer();
    w.uleb(importDefs.length);
    for (const imp of importDefs) {
      w.str(imp.mod);
      w.str(imp.name);
      w.byte(0x00); // function
      w.uleb(imp.typeIdx);
    }
    sections.push({ id: 2, data: w.bytes });
  }

  // Function section.
  {
    const w = new Writer();
    w.uleb(mod.functions.length);
    for (const fn of mod.functions) w.uleb(fnTypeIdx.get(fn.name)!);
    sections.push({ id: 3, data: w.bytes });
  }

  // Export section: every Velith function is exported by its own name.
  {
    const w = new Writer();
    w.uleb(mod.functions.length);
    for (const fn of mod.functions) {
      w.str(fn.name);
      w.byte(0x00);
      w.uleb(fnIndices.get(fn.name)!);
    }
    sections.push({ id: 7, data: w.bytes });
  }

  // Code section.
  {
    const w = new Writer();
    const bodies: number[][] = [];
    for (const fn of mod.functions) {
      const f = new WasmFunction(
        fn,
        (name) => {
          const idx = fnIndices.get(name);
          if (idx === undefined) throw new Error(`internal error: unknown function ${name}`);
          return idx;
        },
        (name) => importIdxByName.get(name)!,
        importNames,
      );
      f.block(fn.body);
      bodies.push(f.finish());
    }
    w.vec(bodies);
    sections.push({ id: 10, data: w.bytes });
  }

  // Module.
  const out = new Writer();
  out.raw([0x00, 0x61, 0x73, 0x6d]); // magic
  out.raw([0x01, 0x00, 0x00, 0x00]); // version 1
  for (const s of sections) {
    out.byte(s.id);
    out.uleb(s.data.length);
    out.raw(s.data);
  }
  return new Uint8Array(out.bytes);
}
