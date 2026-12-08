/** Line diff, CSV, durations, colors, secret scanning and regex testing. */

export interface DiffLine {
  type: "equal" | "add" | "remove";
  text: string;
  aLine: number | null;
  bLine: number | null;
}

export interface LineDiffResult {
  lines: DiffLine[];
  added: number;
  removed: number;
  unchanged: number;
  unified: string;
}

/** Line-by-line diff (LCS) with a unified-style rendering. */
export function diffLines(a: string, b: string): LineDiffResult {
  const aLines = a.split("\n");
  const bLines = b.split("\n");
  if (aLines.length * bLines.length > 4_000_000) throw new Error("input too large to diff (over 4M line pairs)");
  const table: number[][] = Array.from({ length: aLines.length + 1 }, () => new Array<number>(bLines.length + 1).fill(0));
  for (let i = aLines.length - 1; i >= 0; i--) {
    for (let j = bLines.length - 1; j >= 0; j--) {
      table[i][j] = aLines[i] === bLines[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const lines: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let added = 0;
  let removed = 0;
  let unchanged = 0;
  while (i < aLines.length && j < bLines.length) {
    if (aLines[i] === bLines[j]) {
      lines.push({ type: "equal", text: aLines[i], aLine: i + 1, bLine: j + 1 });
      unchanged++;
      i++;
      j++;
    } else if (table[i + 1][j] >= table[i][j + 1]) {
      lines.push({ type: "remove", text: aLines[i], aLine: i + 1, bLine: null });
      removed++;
      i++;
    } else {
      lines.push({ type: "add", text: bLines[j], aLine: null, bLine: j + 1 });
      added++;
      j++;
    }
  }
  while (i < aLines.length) {
    lines.push({ type: "remove", text: aLines[i], aLine: i + 1, bLine: null });
    removed++;
    i++;
  }
  while (j < bLines.length) {
    lines.push({ type: "add", text: bLines[j], aLine: null, bLine: j + 1 });
    added++;
    j++;
  }
  const unified = lines
    .map((l) => `${l.type === "add" ? "+" : l.type === "remove" ? "-" : " "}${l.text}`)
    .join("\n");
  return { lines, added, removed, unchanged, unified };
}

export interface CsvParseResult {
  headers: string[];
  rows: string[][];
  records: Array<Record<string, string>>;
}

/** RFC 4180 CSV parsing (quotes, embedded commas, newlines, escaped quotes). */
export function parseCsv(text: string, delimiter = ","): CsvParseResult {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const src = text.replace(/\r\n/g, "\n");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += ch;
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      continue;
    }
    if (ch === delimiter) {
      row.push(field);
      field = "";
      continue;
    }
    if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      continue;
    }
    field += ch;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  const nonEmpty = rows.filter((r) => !(r.length === 1 && r[0] === ""));
  const headers = nonEmpty[0] ?? [];
  const body = nonEmpty.slice(1);
  const records = body.map((r) => {
    const record: Record<string, string> = {};
    headers.forEach((h, idx) => {
      record[h] = r[idx] ?? "";
    });
    return record;
  });
  return { headers, rows: body, records };
}

export function toCsv(rows: Array<Array<unknown> | Record<string, unknown>>, delimiter = ","): string {
  if (rows.length === 0) return "";
  const escape = (value: unknown): string => {
    const s = value === null || value === undefined ? "" : String(value);
    return /[",\n\r]/.test(s) || s.includes(delimiter) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const first = rows[0];
  const headers = Array.isArray(first) ? null : Object.keys(first as Record<string, unknown>);
  const lines: string[] = [];
  if (headers) lines.push(headers.map(escape).join(delimiter));
  for (const row of rows) {
    if (Array.isArray(row)) lines.push(row.map(escape).join(delimiter));
    else lines.push((headers ?? []).map((h) => escape((row as Record<string, unknown>)[h])).join(delimiter));
  }
  return lines.join("\n");
}

export interface DurationResult {
  seconds: number;
  iso8601: string;
  human: string;
}

const DURATION_UNITS: Array<[RegExp, number]> = [
  [/(\d+(?:\.\d+)?)\s*(?:weeks?|w|أسبوع|اسبوع|أسابيع|اسابيع)/gi, 604800],
  [/(\d+(?:\.\d+)?)\s*(?:days?|d|يوم|أيام|ايام)/gi, 86400],
  [/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h|ساعة|ساعات|ساعه)/gi, 3600],
  [/(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|m|دقيقة|دقايق|دقائق|دقيقه)/gi, 60],
  [/(\d+(?:\.\d+)?)\s*(?:seconds?|secs?|s|ثانية|ثواني|ثوان|ثانيه)/gi, 1],
];

/** Parse "1h30m", "2 hours 15 minutes", "01:30:00" or a plain number of seconds into seconds + ISO 8601. */
export function parseDuration(input: string): DurationResult {
  const text = input.trim();
  const clock = /^(?:(\d+):)?(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/.exec(text);
  let seconds: number | null = null;
  if (clock) {
    const hours = clock[1] ? Number(clock[1]) : 0;
    seconds = hours * 3600 + Number(clock[2]) * 60 + Number(clock[3]);
  } else if (/^\d+(?:\.\d+)?$/.test(text)) {
    seconds = Number(text);
  } else {
    let total = 0;
    let matched = false;
    // Arabic dual forms carry the number inside the word (ساعتين = two hours).
    const duals: Array<[RegExp, string]> = [
      [/أسبوعين|اسبوعين/g, "2 weeks"],
      [/يومين/g, "2 days"],
      [/ساعتين|ساعتان/g, "2 hours"],
      [/دقيقتين|دقيقتان/g, "2 minutes"],
      [/ثانيتين|ثانيتان/g, "2 seconds"],
    ];
    let prepared = text;
    for (const [pattern, replacement] of duals) prepared = prepared.replace(pattern, replacement);
    for (const [pattern, factor] of DURATION_UNITS) {
      for (const match of prepared.matchAll(pattern)) {
        total += Number(match[1]) * factor;
        matched = true;
      }
    }
    if (matched) seconds = total;
  }
  if (seconds === null) throw new Error(`could not read a duration from "${input}"`);
  const whole = Math.round(seconds);
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const s = whole % 60;
  const iso = `PT${h > 0 ? `${h}H` : ""}${m > 0 ? `${m}M` : ""}${s > 0 || (h === 0 && m === 0) ? `${s}S` : ""}`;
  const human = [h > 0 ? `${h}h` : "", m > 0 ? `${m}m` : "", s > 0 || (h === 0 && m === 0) ? `${s}s` : ""]
    .filter(Boolean)
    .join(" ");
  return { seconds: whole, iso8601: iso, human };
}

export interface ColorResult {
  input: string;
  hex: string;
  rgb: { r: number; g: number; b: number };
  hsl: { h: number; s: number; l: number };
  hsv: { h: number; s: number; v: number };
  luminance: number;
  contrastOnWhite: number;
  contrastOnBlack: number;
}

/** Convert between hex, rgb() and hsl() color notations and report WCAG contrast. */
export function convertColor(input: string): ColorResult {
  const text = input.trim().toLowerCase();
  let r = 0;
  let g = 0;
  let b = 0;
  const clamp = (n: number): number => Math.min(255, Math.max(0, Math.round(n)));
  const hexMatch = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.exec(text);
  const rgbMatch = /^rgba?\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})/.exec(text);
  const hslMatch = /^hsla?\(\s*(\d{1,3}(?:\.\d+)?)\s*[,\s]\s*(\d{1,3}(?:\.\d+)?)%\s*[,\s]\s*(\d{1,3}(?:\.\d+)?)%/.exec(text);
  if (hexMatch) {
    const hexValue = hexMatch[1];
    const full = hexValue.length === 3 ? hexValue.split("").map((c) => c + c).join("") : hexValue;
    r = parseInt(full.slice(0, 2), 16);
    g = parseInt(full.slice(2, 4), 16);
    b = parseInt(full.slice(4, 6), 16);
  } else if (rgbMatch) {
    r = clamp(Number(rgbMatch[1]));
    g = clamp(Number(rgbMatch[2]));
    b = clamp(Number(rgbMatch[3]));
  } else if (hslMatch) {
    const h = Number(hslMatch[1]) / 360;
    const s = Number(hslMatch[2]) / 100;
    const l = Number(hslMatch[3]) / 100;
    const hue2rgb = (p: number, q: number, t: number): number => {
      let tt = t;
      if (tt < 0) tt += 1;
      if (tt > 1) tt -= 1;
      if (tt < 1 / 6) return p + (q - p) * 6 * tt;
      if (tt < 1 / 2) return q;
      if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
      return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = clamp(hue2rgb(p, q, h + 1 / 3) * 255);
    g = clamp(hue2rgb(p, q, h) * 255);
    b = clamp(hue2rgb(p, q, h - 1 / 3) * 255);
  } else {
    throw new Error(`could not read a color from "${input}" (use #rrggbb, rgb(r,g,b) or hsl(h,s%,l%))`);
  }
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  const l = (max + min) / 2;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (delta !== 0) {
    if (max === rn) h = ((gn - bn) / delta) % 6;
    else if (max === gn) h = (bn - rn) / delta + 2;
    else h = (rn - gn) / delta + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const toLinear = (c: number): number => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const luminance = 0.2126 * toLinear(rn) + 0.7152 * toLinear(gn) + 0.0722 * toLinear(bn);
  const ratio = (a: number, bValue: number): number => (Math.max(a, bValue) + 0.05) / (Math.min(a, bValue) + 0.05);
  const hex = `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
  return {
    input,
    hex,
    rgb: { r, g, b },
    hsl: { h: Math.round(h * 10) / 10, s: Math.round(s * 1000) / 10, l: Math.round(l * 1000) / 10 },
    hsv: { h: Math.round(h * 10) / 10, s: Math.round((max === 0 ? 0 : delta / max) * 1000) / 10, v: Math.round(max * 1000) / 10 },
    luminance: Math.round(luminance * 10000) / 10000,
    contrastOnWhite: Math.round(ratio(luminance, 1) * 100) / 100,
    contrastOnBlack: Math.round(ratio(luminance, 0) * 100) / 100,
  };
}

export interface SecretFinding {
  kind: string;
  index: number;
  preview: string;
  severity: "high" | "medium" | "low";
}

const SECRET_PATTERNS: Array<{ kind: string; pattern: RegExp; severity: "high" | "medium" | "low" }> = [
  { kind: "aws_access_key_id", pattern: /AKIA[0-9A-Z]{16}/g, severity: "high" },
  { kind: "private_key_block", pattern: /-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/g, severity: "high" },
  { kind: "github_token", pattern: /gh[pousr]_[A-Za-z0-9]{20,}/g, severity: "high" },
  { kind: "github_fine_grained", pattern: /github_pat_[A-Za-z0-9_]{20,}/g, severity: "high" },
  { kind: "slack_token", pattern: /xox[baprs]-[A-Za-z0-9-]{10,}/g, severity: "high" },
  { kind: "stripe_live_key", pattern: /sk_live_[A-Za-z0-9]{16,}/g, severity: "high" },
  { kind: "google_api_key", pattern: /AIza[0-9A-Za-z_-]{35}/g, severity: "medium" },
  { kind: "openai_key", pattern: /sk-[A-Za-z0-9]{20,}/g, severity: "high" },
  { kind: "jwt", pattern: /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, severity: "medium" },
  { kind: "assigned_secret", pattern: /(?:api[_-]?key|secret|token|password|passwd|pwd)\s*[:=]\s*["']?([A-Za-z0-9_\-./+]{12,})/gi, severity: "medium" },
  { kind: "eg_phone", pattern: /(?:\+?20|0)1[0125]\d{8}\b/g, severity: "low" },
];

function redact(value: string): string {
  if (value.length <= 8) return `${value.slice(0, 2)}***`;
  return `${value.slice(0, 4)}***${value.slice(-2)}`;
}

/** Look for credentials and personal data in text before it gets pasted somewhere public. */
export function scanSecrets(text: string): { findings: SecretFinding[]; clean: boolean } {
  const findings: SecretFinding[] = [];
  for (const { kind, pattern, severity } of SECRET_PATTERNS) {
    const regex = new RegExp(pattern.source, pattern.flags);
    for (const match of text.matchAll(regex)) {
      const value = match[1] ?? match[0];
      findings.push({ kind, index: match.index ?? 0, preview: redact(value), severity });
    }
  }
  findings.sort((a, b) => a.index - b.index);
  return { findings, clean: findings.length === 0 };
}

export interface RegexResult {
  valid: boolean;
  matches: Array<{ match: string; index: number; groups: string[]; named: Record<string, string | undefined> }>;
  replaced: string | null;
  error: string | null;
}

/** Test a regular expression against text, with groups and an optional replacement. */
export function testRegex(pattern: string, flags: string, text: string, maxMatches = 50, replacement?: string): RegexResult {
  let regex: RegExp;
  try {
    regex = new RegExp(pattern, flags.includes("g") ? flags : `${flags}g`);
  } catch (error) {
    return { valid: false, matches: [], replaced: null, error: error instanceof Error ? error.message : String(error) };
  }
  const matches: RegexResult["matches"] = [];
  if (text.length > 200_000) throw new Error("text is too long to test a regex against (max 200k characters)");
  for (const match of text.matchAll(regex)) {
    matches.push({
      match: match[0],
      index: match.index ?? 0,
      groups: match.slice(1).map((g) => g ?? ""),
      named: { ...(match.groups ?? {}) },
    });
    if (matches.length >= maxMatches) break;
  }
  const replaced = replacement === undefined ? null : text.replace(regex, replacement);
  return { valid: true, matches, replaced, error: null };
}
