// Driver: ties the pipeline together and runs the C compiler.

import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { checkProgram } from "./checker.ts";
import { generateC } from "./codegen_c.ts";
import { generateWasm } from "./codegen_wasm.ts";
import { err } from "./diagnostics.ts";
import { buildIr } from "./ir.ts";
import type { IrModule } from "./ir.ts";
import { parseProgram } from "./parser.ts";

export const VERSION = "0.1.0";

/** Lex, parse, type-check and lower to typed IR. Throws CompileError. */
export function compileSource(file: string, source: string): IrModule {
  const program = parseProgram(file, source);
  const checked = checkProgram(program);
  return buildIr(checked);
}

export function readSource(file: string): string {
  try {
    return readFileSync(file, "utf8");
  } catch {
    throw err("E0404", `cannot read file \`${file}\``, { file, line: 1, col: 1, offset: 0 }, 1, "check that the path is correct");
  }
}

export interface CCompiler {
  command: string;
  args: string[];
}

let cachedCc: CCompiler | null = null;

/** Find a C compiler. Uses $CC first, then clang, then gcc. */
export function findCCompiler(): CCompiler {
  if (cachedCc) return cachedCc;
  const candidates: CCompiler[] = [];
  if (process.env.CC) {
    candidates.push({ command: process.env.CC, args: [] });
  }
  candidates.push({ command: "clang", args: [] });
  candidates.push({ command: "gcc", args: [] });
  candidates.push({ command: "cc", args: [] });
  for (const c of candidates) {
    const r = spawnSync(c.command, ["--version"], { stdio: "ignore" });
    if (!r.error && r.status === 0) {
      cachedCc = c;
      return c;
    }
  }
  throw err(
    "E0402",
    "no C compiler was found",
    { file: "<driver>", line: 1, col: 1, offset: 0 },
    1,
    "install `clang` or `gcc`, or set the CC environment variable",
  );
}

export function resetCCompilerCache(): void {
  cachedCc = null;
}

const C_FLAGS = ["-O2", "-std=c99", "-fwrapv"];

/** Compile a Velith program to a native binary at outPath. Returns the generated C. */
export function buildNative(file: string, source: string, outPath: string): { cSource: string; compiler: string } {
  const ir = compileSource(file, source);
  const cSource = generateC(ir);
  const cc = findCCompiler();
  const dir = mkdtempSync(join(tmpdir(), "velith-"));
  try {
    const cFile = join(dir, "out.c");
    writeFileSync(cFile, cSource, "utf8");
    const r = spawnSync(cc.command, [...cc.args, ...C_FLAGS, cFile, "-o", outPath], { encoding: "utf8" });
    if (r.error) {
      throw err("E0403", `cannot run the C compiler \`${cc.command}\``, { file, line: 1, col: 1, offset: 0 }, 1, r.error.message);
    }
    if (r.status !== 0) {
      throw err(
        "E0403",
        "the C compiler rejected the generated code (this is a compiler bug)",
        { file, line: 1, col: 1, offset: 0 },
        1,
        (r.stderr || "").trim().split("\n").slice(0, 6).join(" | ") || undefined,
      );
    }
    return { cSource, compiler: cc.command };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Build and run a native program. Returns the exit code. */
export function runNative(file: string, source: string): number {
  const dir = mkdtempSync(join(tmpdir(), "velith-run-"));
  const exe = join(dir, process.platform === "win32" ? "program.exe" : "program");
  try {
    buildNative(file, source, exe);
    const r = spawnSync(exe, [], { stdio: "inherit" });
    if (r.error) {
      throw err("E0403", "cannot start the compiled program", { file, line: 1, col: 1, offset: 0 }, 1, r.error.message);
    }
    return r.status ?? 1;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function emitC(file: string, source: string): string {
  return generateC(compileSource(file, source));
}

export function buildWasm(file: string, source: string): Uint8Array {
  return generateWasm(compileSource(file, source));
}

/** Build a Wasm module and run it with host print imports that write to a callback. */
export function runWasm(
  file: string,
  source: string,
  onPrint: (kind: "Int" | "Float" | "Bool", text: string) => void,
): number | bigint | void {
  const bytes = buildWasm(file, source);
  return runWasmBytes(bytes, onPrint);
}

export function runWasmBytes(
  bytes: Uint8Array,
  onPrint: (kind: "Int" | "Float" | "Bool", text: string) => void,
): number | bigint | void {
  const module = new WebAssembly.Module(bytes as unknown as BufferSource);
  const imports = {
    env: {
      print_i64: (v: bigint): void => onPrint("Int", v.toString()),
      print_f64: (v: number): void => {
        // Match the C back end: %.15g. JavaScript %g is not available, so format by hand.
        onPrint("Float", formatG(v));
      },
      print_bool: (v: number): void => onPrint("Bool", v !== 0 ? "true" : "false"),
    },
  };
  const instance = new WebAssembly.Instance(module, imports);
  const main = instance.exports.main as ((...args: unknown[]) => number | bigint | void) | undefined;
  if (!main) throw new Error("internal error: Wasm module has no main export");
  return main();
}

/** Format a float like C `%.15g` (15 significant digits, trailing zeros removed). */
export function formatG(v: number): string {
  if (Number.isNaN(v)) return "nan";
  if (!Number.isFinite(v)) return v > 0 ? "inf" : "-inf";
  const s = v.toPrecision(15);
  if (s === "0.00000000000000") return "0";
  if (!s.includes("e")) {
    return s.includes(".") ? s.replace(/\.?0+$/, "") : s;
  }
  const [mant, exp] = s.split("e");
  const m = mant!.includes(".") ? mant!.replace(/\.?0+$/, "") : mant!;
  const expNum = Number(exp);
  return `${m}e${expNum >= 0 ? "+" : "-"}${String(Math.abs(expNum)).padStart(2, "0")}`;
}

/** Output file name for a Velith source file, without an extension for native. */
export function defaultOutput(file: string, wasm: boolean): string {
  const base = basename(file).replace(/\.vel$/, "");
  if (wasm) return `${base}.wasm`;
  return process.platform === "win32" ? `${base}.exe` : base;
}
