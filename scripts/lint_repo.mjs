#!/usr/bin/env node
// Repository lint: no trailing whitespace, no tabs in source, no conflict markers,
// no private keys. Runs with plain Node, no dependencies.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "build", "out", "target", ".velith"]);
const TEXT_EXTS = new Set([".ts", ".js", ".mjs", ".json", ".md", ".yml", ".yaml", ".vel", ".toml", ".txt"]);
const CHECK_NAMES = new Set(["LICENSE", ".gitignore", ".gitattributes"]);

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) yield* walk(path);
    else yield path;
  }
}

const problems = [];
const root = process.cwd();
for (const path of walk(root)) {
  const base = path.split(/[\\/]/).pop();
  const dot = base.lastIndexOf(".");
  const ext = dot >= 0 ? base.slice(dot) : "";
  if (!TEXT_EXTS.has(ext) && !CHECK_NAMES.has(base)) continue;
  if (base === "package-lock.json") continue;
  const text = readFileSync(path, "utf8");
  const rel = path.slice(root.length + 1);
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    if (/[ \t]+$/.test(line)) problems.push(`${rel}:${i + 1}: trailing whitespace`);
    if (ext === ".ts" || ext === ".mjs") {
      if (line.includes("\t")) problems.push(`${rel}:${i + 1}: tab in source`);
    }
  });
  if (/^(<{7}|={7}|>{7})( |$)/m.test(text)) problems.push(`${rel}: merge conflict marker`);
  if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(text)) problems.push(`${rel}: private key material`);
  if (/gh[pousr]_[A-Za-z0-9]{36,}/.test(text)) problems.push(`${rel}: GitHub token pattern`);
  if (ext === ".ts" || ext === ".mjs" || ext === ".js") {
    if (/\benum\s+[A-Z]/.test(text)) problems.push(`${rel}: TypeScript enum is not allowed (use erasable syntax)`);
  }
}

if (problems.length > 0) {
  for (const p of problems) console.error(p);
  console.error(`\n${problems.length} problem(s) found.`);
  process.exit(1);
}
console.log("Repository lint passed.");
