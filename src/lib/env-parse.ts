/** .env parsing with quotes, escapes, comments and duplicate detection. */

export interface DotenvEntry {
  key: string;
  value: string;
  line: number;
  quoted: "none" | "single" | "double";
}

export interface DotenvIssue {
  line: number;
  message: string;
}

export interface DotenvResult {
  values: Record<string, string>;
  entries: DotenvEntry[];
  duplicates: string[];
  errors: DotenvIssue[];
  count: number;
}

const KEY_RE = /^[A-Za-z_][A-Za-z0-9_.-]*$/;

function unescapeDouble(value: string): string {
  return value.replace(/\\(n|r|t|"|\\|\$)/g, (_match, ch: string) => {
    if (ch === "n") return "\n";
    if (ch === "r") return "\r";
    if (ch === "t") return "\t";
    return ch;
  });
}

/**
 * Parse .env text into a key/value map. Handles `export KEY=value`, single and
 * double quotes (with \n escapes and multi-line double-quoted values), inline
 * comments after unquoted values, blank lines, and reports duplicate keys and
 * malformed lines instead of silently dropping them.
 */
export function parseDotenv(text: string): DotenvResult {
  const lines = String(text).replace(/\r\n?/g, "\n").split("\n");
  const values: Record<string, string> = {};
  const entries: DotenvEntry[] = [];
  const duplicates: string[] = [];
  const errors: DotenvIssue[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();
    const lineNumber = i + 1;
    if (trimmed === "" || trimmed.startsWith("#")) continue;

    const withoutExport = trimmed.replace(/^export\s+/, "");
    const eq = withoutExport.indexOf("=");
    if (eq === -1) {
      errors.push({ line: lineNumber, message: "line has no = and is not a comment" });
      continue;
    }
    const key = withoutExport.slice(0, eq).trim();
    if (!KEY_RE.test(key)) {
      errors.push({ line: lineNumber, message: `"${key}" is not a valid variable name` });
      continue;
    }
    let rest = withoutExport.slice(eq + 1).trim();
    let value = "";
    let quoted: DotenvEntry["quoted"] = "none";

    if (rest.startsWith('"')) {
      quoted = "double";
      let body = rest.slice(1);
      while (!/(^|[^\\])"/.test(body)) {
        if (i + 1 >= lines.length) {
          errors.push({ line: lineNumber, message: "unterminated double-quoted value" });
          break;
        }
        body += `\n${lines[++i]}`;
      }
      const close = body.search(/(^|[^\\])"/);
      if (close !== -1) {
        const offset = body[close] === '"' ? close : close + 1;
        const tail = body.slice(offset + 1).trim();
        body = body.slice(0, offset);
        if (tail !== "" && !tail.startsWith("#")) errors.push({ line: lineNumber, message: `unexpected text after closing quote: "${tail}"` });
      }
      value = unescapeDouble(body);
    } else if (rest.startsWith("'")) {
      quoted = "single";
      const end = rest.indexOf("'", 1);
      if (end === -1) errors.push({ line: lineNumber, message: "unterminated single-quoted value" });
      const body = end === -1 ? rest.slice(1) : rest.slice(1, end);
      const tail = end === -1 ? "" : rest.slice(end + 1).trim();
      if (tail !== "" && !tail.startsWith("#")) errors.push({ line: lineNumber, message: `unexpected text after closing quote: "${tail}"` });
      value = body;
    } else {
      const commentAt = rest.search(/\s#/);
      if (commentAt !== -1) rest = rest.slice(0, commentAt);
      value = rest.trim();
    }

    if (seen.has(key)) duplicates.push(key);
    seen.add(key);
    values[key] = value;
    entries.push({ key, value, line: lineNumber, quoted });
  }

  return { values, entries, duplicates, errors, count: entries.length };
}

/** Render a key/value map back to .env text, quoting only what needs it. */
export function stringifyDotenv(values: Record<string, unknown>, options: { quote?: "auto" | "always" | "never" } = {}): string {
  const quote = options.quote ?? "auto";
  return Object.entries(values)
    .map(([key, value]) => {
      const text = String(value ?? "");
      const needsQuote = quote === "always" || /[\s#"'\n]/.test(text) || text === "";
      if (quote === "never" || !needsQuote) return `${key}=${text}`;
      return `${key}="${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n")}"`;
    })
    .join("\n");
}
