#!/usr/bin/env node
// Velith command line: check, run, build, emit-c.

import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { CompileError, err, formatDiagnostic } from "./diagnostics.ts";
import { VERSION, buildNative, buildWasm, defaultOutput, emitC, readSource, runNative } from "./driver.ts";
import type { CCompiler } from "./driver.ts";

const USAGE = `Velith compiler v${VERSION}

Usage:
  velith check <file.vel>                         Type-check a program
  velith run <file.vel>                           Build and run a native program
  velith build <file.vel> [-o <out>]              Build a native binary
  velith build --target wasm <file.vel> [-o <out.wasm>]
                                                  Build a WebAssembly module
  velith emit-c <file.vel>                        Print the generated C
  velith --version                                Print the version
  velith --help                                   Show this help
`;

interface Options {
  command: string;
  file?: string;
  output?: string;
  target: "native" | "wasm";
  help: boolean;
  version: boolean;
}

function parseArgs(argv: string[]): Options {
  const opts: Options = { command: "", target: "native", help: false, version: false };
  const positional: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === "--help" || a === "-h") opts.help = true;
    else if (a === "--version" || a === "-V") opts.version = true;
    else if (a === "-o" || a === "--output") {
      const v = argv[++i];
      if (v === undefined) throw err("E0405", `option \`${a}\` needs a value`, pos(), a.length, "for example `-o program`");
      opts.output = v;
    } else if (a === "--target") {
      const v = argv[++i];
      if (v !== "native" && v !== "wasm") {
        throw err("E0405", `unknown target \`${v ?? ""}\``, pos(), 6, "known targets are `native` and `wasm`");
      }
      opts.target = v;
    } else if (a.startsWith("-") && a !== "-") {
      throw err("E0405", `unknown option \`${a}\``, pos(), a.length, "run `velith --help` to see the options");
    } else {
      positional.push(a);
    }
  }
  if (opts.command === "" && positional.length > 0) opts.command = positional.shift()!;
  if (opts.file === undefined && positional.length > 0) opts.file = positional.shift()!;
  if (positional.length > 0) {
    throw err("E0405", `unexpected argument \`${positional[0]}\``, pos(), positional[0]!.length, "one source file per command");
  }
  return opts;
}

function pos() {
  return { file: "<cli>", line: 1, col: 1, offset: 0 };
}

function fail(e: unknown, source: string | null): number {
  if (e instanceof CompileError) {
    process.stderr.write(formatDiagnostic(e.diag, source ?? "") + "\n");
    return 1;
  }
  const msg = e instanceof Error ? e.message : String(e);
  process.stderr.write(`internal error: ${msg}\n`);
  return 2;
}

function main(argv: string[]): number {
  let opts: Options;
  try {
    opts = parseArgs(argv);
  } catch (e) {
    return fail(e, null);
  }
  if (opts.version) {
    process.stdout.write(`velith ${VERSION}\n`);
    return 0;
  }
  if (opts.help || opts.command === "" || opts.command === "help") {
    process.stdout.write(USAGE);
    return opts.command === "" && !opts.help ? 1 : 0;
  }
  const known = ["check", "run", "build", "emit-c"];
  if (!known.includes(opts.command)) {
    return fail(err("E0405", `unknown command \`${opts.command}\``, pos(), opts.command.length, "run `velith --help` to see the commands"), null);
  }
  if (!opts.file) {
    return fail(err("E0405", `command \`${opts.command}\` needs a source file`, pos(), opts.command.length, `for example \`velith ${opts.command} main.vel\``), null);
  }
  const file = opts.file;
  let source: string | null = null;
  try {
    source = readSource(file);
    switch (opts.command) {
      case "check": {
        // compileSource throws on any error.
        emitC(file, source);
        return 0;
      }
      case "run": {
        const code = runNative(file, source);
        return code;
      }
      case "build": {
        const out = opts.output ?? defaultOutput(file, opts.target === "wasm");
        if (opts.target === "wasm") {
          const bytes = buildWasm(file, source);
          writeFileSync(out, bytes);
          process.stdout.write(`wrote ${out} (${bytes.length} bytes)\n`);
        } else {
          const abs = resolve(out);
          const r: { compiler: CCompiler | string } = buildNative(file, source, abs);
          process.stdout.write(`wrote ${out} (compiled with ${typeof r.compiler === "string" ? r.compiler : r.compiler.command})\n`);
        }
        return 0;
      }
      case "emit-c": {
        process.stdout.write(emitC(file, source));
        return 0;
      }
    }
    return 0;
  } catch (e) {
    return fail(e, source);
  }
}

process.exitCode = main(process.argv.slice(2));
