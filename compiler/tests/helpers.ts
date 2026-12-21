// Shared helpers for the compiler tests.

import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CompileError, formatDiagnostic } from "../src/diagnostics.ts";
import { buildNative, buildWasm, compileSource, runWasmBytes } from "../src/driver.ts";

export interface NativeResult {
  stdout: string;
  stderr: string;
  status: number | null;
  cSource: string;
}

/** Compile a Velith program to a native binary, run it and capture its output. */
export function runVelith(source: string, name = "test.vel"): NativeResult {
  const dir = mkdtempSync(join(tmpdir(), "velith-test-"));
  const exe = join(dir, process.platform === "win32" ? "test.exe" : "test");
  try {
    const { cSource } = buildNative(name, source, exe);
    const r = spawnSync(exe, [], { encoding: "utf8" });
    if (r.error) throw r.error;
    return { stdout: r.stdout, stderr: r.stderr, status: r.status, cSource };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Compile to Wasm, run it in Node's WebAssembly engine and collect printed lines. */
export function runVelithWasm(source: string, name = "test.vel"): { output: string[]; result: number | bigint | void } {
  const bytes = buildWasm(name, source);
  const output: string[] = [];
  const result = runWasmBytes(bytes, (_kind, text) => output.push(text));
  return { output, result };
}

/** Build a Wasm module and return the diagnostic code of the first error. */
export function wasmErrorCode(source: string, name = "test.vel"): string {
  try {
    buildWasm(name, source);
  } catch (e) {
    if (e instanceof CompileError) return e.diag.code;
    throw e;
  }
  throw new Error("expected a compile error, but the program compiled");
}

/** Run the compiler pipeline and return the diagnostic code of the first error. */
export function errorCode(source: string, name = "test.vel"): string {
  try {
    compileSource(name, source);
  } catch (e) {
    if (e instanceof CompileError) return e.diag.code;
    throw e;
  }
  throw new Error("expected a compile error, but the program compiled");
}

export function errorMessage(source: string, name = "test.vel"): string {
  try {
    compileSource(name, source);
  } catch (e) {
    if (e instanceof CompileError) return formatDiagnostic(e.diag, source);
    throw e;
  }
  throw new Error("expected a compile error, but the program compiled");
}

export function example(name: string): string {
  return readFileSync(new URL(`../../examples/${name}`, import.meta.url), "utf8");
}
