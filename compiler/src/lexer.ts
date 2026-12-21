// Lexer: turns Velith source text into tokens with line and column.

import { err, type Pos } from "./diagnostics.ts";

export type TokenKind =
  | "ident"
  | "int"
  | "float"
  | "string"
  | "newline"
  | "eof"
  | "fn"
  | "let"
  | "var"
  | "if"
  | "else"
  | "while"
  | "return"
  | "break"
  | "continue"
  | "true"
  | "false"
  | "struct"
  | "enum"
  | "import"
  | "as"
  | "pub"
  | "+"
  | "-"
  | "*"
  | "/"
  | "%"
  | "="
  | "=="
  | "!="
  | "<"
  | "<="
  | ">"
  | ">="
  | "&&"
  | "||"
  | "!"
  | "("
  | ")"
  | "{"
  | "}"
  | ","
  | ":"
  | ";"
  | "->";

export interface Token {
  kind: TokenKind;
  text: string;
  /** Decoded value for string literals. */
  str?: string;
  line: number;
  col: number;
  offset: number;
  endOffset: number;
  endCol: number;
}

const KEYWORDS: Record<string, TokenKind> = {
  fn: "fn",
  let: "let",
  var: "var",
  if: "if",
  else: "else",
  while: "while",
  return: "return",
  break: "break",
  continue: "continue",
  true: "true",
  false: "false",
  struct: "struct",
  enum: "enum",
  import: "import",
  as: "as",
  pub: "pub",
};

export function isKeywordKind(k: TokenKind): boolean {
  return k in KEYWORDS || ["true", "false", "else"].includes(k);
}

function keywordKind(word: string): TokenKind | undefined {
  return KEYWORDS[word];
}

export function tokenize(file: string, source: string): Token[] {
  const tokens: Token[] = [];
  const n = source.length;
  let i = 0;
  let line = 1;
  let col = 1;

  const pos = (): Pos => ({ file, line, col, offset: i });

  const bump = (): string => {
    const ch = source[i]!;
    i += 1;
    if (ch === "\n") {
      line += 1;
      col = 1;
    } else {
      col += 1;
    }
    return ch;
  };

  const push = (kind: TokenKind, startLine: number, startCol: number, startOffset: number, str?: string): void => {
    const tok: Token = {
      kind,
      text: source.slice(startOffset, i),
      line: startLine,
      col: startCol,
      offset: startOffset,
      endOffset: i,
      endCol: col,
    };
    if (str !== undefined) tok.str = str;
    tokens.push(tok);
  };

  while (i < n) {
    const ch = source[i]!;

    // Spaces and tabs.
    if (ch === " " || ch === "\t" || ch === "\r") {
      bump();
      continue;
    }

    // Newline.
    if (ch === "\n") {
      const l = line;
      const c = col;
      const o = i;
      bump();
      push("newline", l, c, o);
      continue;
    }

    // Comments.
    if (ch === "/" && source[i + 1] === "/") {
      while (i < n && source[i] !== "\n") bump();
      continue;
    }
    if (ch === "/" && source[i + 1] === "*") {
      const start = pos();
      bump();
      bump();
      let closed = false;
      while (i < n) {
        if (source[i] === "*" && source[i + 1] === "/") {
          bump();
          bump();
          closed = true;
          break;
        }
        bump();
      }
      if (!closed) {
        throw err("E0104", "unterminated block comment", start, 2, "add `*/` to close the comment");
      }
      continue;
    }

    // Identifiers and keywords.
    if (/[A-Za-z_]/.test(ch)) {
      const l = line;
      const c = col;
      const o = i;
      while (i < n && /[A-Za-z0-9_]/.test(source[i]!)) bump();
      const word = source.slice(o, i);
      const kw = keywordKind(word);
      push(kw ?? "ident", l, c, o);
      continue;
    }

    // Numbers.
    if (/[0-9]/.test(ch)) {
      const l = line;
      const c = col;
      const o = i;
      let isFloat = false;
      const readDigits = (): void => {
        while (i < n && /[0-9_]/.test(source[i]!)) bump();
      };
      readDigits();
      if (source[i] === "." && /[0-9]/.test(source[i + 1] ?? "")) {
        isFloat = true;
        bump(); // '.'
        readDigits();
      }
      if (source[i] === "e" || source[i] === "E") {
        const next = source[i + 1] ?? "";
        const afterSign = source[i + 2] ?? "";
        if (/[0-9]/.test(next) || ((next === "+" || next === "-") && /[0-9]/.test(afterSign))) {
          isFloat = true;
          bump(); // e
          if (source[i] === "+" || source[i] === "-") bump();
          readDigits();
        }
      }
      if (i < n && /[A-Za-z_]/.test(source[i]!)) {
        throw err("E0105", "invalid number literal", { file, line: l, col: c, offset: o }, i - o, "numbers cannot contain letters; use `_` to separate digits");
      }
      const text = source.slice(o, i);
      if (/__|^_|_$|_\.|\._/.test(text)) {
        throw err("E0105", "invalid number literal", { file, line: l, col: c, offset: o }, text.length, "`_` can only separate digits");
      }
      push(isFloat ? "float" : "int", l, c, o);
      continue;
    }

    // String literals.
    if (ch === '"') {
      const l = line;
      const c = col;
      const o = i;
      bump(); // opening quote
      let value = "";
      let closed = false;
      while (i < n) {
        const s = source[i]!;
        if (s === '"') {
          bump();
          closed = true;
          break;
        }
        if (s === "\n") break;
        if (s === "\\") {
          const escLine = line;
          const escCol = col;
          const escOff = i;
          bump();
          if (i >= n) break;
          const e = bump();
          switch (e) {
            case "n":
              value += "\n";
              break;
            case "t":
              value += "\t";
              break;
            case "r":
              value += "\r";
              break;
            case "\\":
              value += "\\";
              break;
            case '"':
              value += '"';
              break;
            case "0":
              value += "\0";
              break;
            default:
              throw err("E0103", `invalid escape sequence \`\\${e}\``, { file, line: escLine, col: escCol, offset: escOff }, 2, "valid escapes are \\n \\t \\r \\\\ \\\" \\0");
          }
          continue;
        }
        value += bump();
      }
      if (!closed) {
        throw err("E0102", "unterminated string literal", { file, line: l, col: c, offset: o }, 1, "add a closing `\"` on the same line");
      }
      push("string", l, c, o, value);
      continue;
    }

    // Two-character operators.
    const two = source.slice(i, i + 2);
    const twoKinds: TokenKind[] = ["->", "==", "!=", "<=", ">=", "&&", "||"];
    if (twoKinds.includes(two as TokenKind)) {
      const l = line;
      const c = col;
      const o = i;
      bump();
      bump();
      push(two as TokenKind, l, c, o);
      continue;
    }

    // One-character operators.
    const oneKinds: TokenKind[] = ["+", "-", "*", "/", "%", "=", "<", ">", "!", "(", ")", "{", "}", ",", ":", ";"];
    if (oneKinds.includes(ch as TokenKind)) {
      const l = line;
      const c = col;
      const o = i;
      bump();
      push(ch as TokenKind, l, c, o);
      continue;
    }

    throw err("E0101", `unexpected character \`${ch}\``, pos(), 1, "remove the character or check for a typo");
  }

  tokens.push({ kind: "eof", text: "", line, col, offset: i, endOffset: i, endCol: col });
  return tokens;
}
