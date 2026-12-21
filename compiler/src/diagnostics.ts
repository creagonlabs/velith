// Diagnostics: errors with a code, a location and an optional hint.

export interface Pos {
  file: string;
  line: number;
  col: number;
  offset: number;
}

export interface Diagnostic {
  code: string;
  message: string;
  pos: Pos;
  length?: number;
  help?: string;
}

export class CompileError extends Error {
  diag: Diagnostic;
  constructor(diag: Diagnostic) {
    super(`${diag.code}: ${diag.message}`);
    this.name = "CompileError";
    this.diag = diag;
  }
}

export function err(
  code: string,
  message: string,
  pos: Pos,
  length?: number,
  help?: string,
): CompileError {
  return new CompileError({ code, message, pos, length, help });
}

/** Render one diagnostic in the standard Velith format. */
export function formatDiagnostic(d: Diagnostic, source: string): string {
  const lines = source.split("\n");
  const text = lines[d.pos.line - 1] ?? "";
  const gutter = String(d.pos.line);
  const pad = " ".repeat(gutter.length);
  // Replace tabs by single spaces so the caret lines up.
  const shown = text.replace(/\t/g, " ");
  const col = Math.max(1, d.pos.col);
  const len = Math.max(1, d.length ?? 1);
  const caret = "^".repeat(Math.max(1, Math.min(len, shown.length - col + 1 || len)));
  const out: string[] = [];
  out.push(`error[${d.code}]: ${d.message}`);
  out.push(`${pad}--> ${d.pos.file}:${d.pos.line}:${col}`);
  out.push(`${pad} |`);
  out.push(`${gutter} | ${shown}`);
  out.push(`${pad} | ${" ".repeat(col - 1)}${caret}`);
  if (d.help) {
    out.push(`${pad} = help: ${d.help}`);
  }
  return out.join("\n");
}

export function formatAll(diags: Diagnostic[], source: string): string {
  return diags.map((d) => formatDiagnostic(d, source)).join("\n\n");
}
