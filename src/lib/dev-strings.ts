/** Identifier casing, template rendering, byte sizes and number bases. */

export type CaseTarget = "camel" | "pascal" | "snake" | "kebab" | "constant" | "title" | "dot";

const ARABIC_LETTER = /[\u0621-\u064A]/;

function words(text: string): string[] {
  return String(text)
    .replace(/([a-z0-9\u0621-\u064A])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length > 0);
}

export interface CaseResult {
  output: string;
  target: CaseTarget;
  words: string[];
}

/**
 * Convert an identifier or a phrase between camelCase, PascalCase, snake_case,
 * kebab-case, CONSTANT_CASE, Title Case and dot.case. Arabic words survive
 * intact instead of being dropped.
 */
export function convertCase(text: string, target: CaseTarget): CaseResult {
  const list = words(text);
  if (list.length === 0) throw new Error("text has no letters or digits to convert");
  const lower = list.map((word) => (ARABIC_LETTER.test(word) ? word : word.toLowerCase()));
  const capital = (word: string): string => (ARABIC_LETTER.test(word) ? word : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
  let output: string;
  switch (target) {
    case "camel":
      output = lower.map((word, index) => (index === 0 ? word : capital(word))).join("");
      break;
    case "pascal":
      output = lower.map(capital).join("");
      break;
    case "snake":
      output = lower.join("_");
      break;
    case "kebab":
      output = lower.join("-");
      break;
    case "constant":
      output = lower.map((word) => word.toUpperCase()).join("_");
      break;
    case "title":
      output = lower.map(capital).join(" ");
      break;
    case "dot":
      output = lower.join(".");
      break;
    default:
      throw new Error(`unknown case "${String(target)}"`);
  }
  return { output, target, words: list };
}

export interface TemplateResult {
  output: string;
  replaced: number;
  missing: string[];
  unused: string[];
}

const PLACEHOLDER = /\{\{\s*([\w.$-]+)\s*(?:\|\s*([^}]*))?\}\}/g;

function lookup(values: Record<string, unknown>, path: string): unknown {
  if (Object.prototype.hasOwnProperty.call(values, path)) return values[path];
  let cursor: unknown = values;
  for (const part of path.split(".")) {
    if (cursor === null || typeof cursor !== "object" || Array.isArray(cursor)) return undefined;
    cursor = (cursor as Record<string, unknown>)[part];
    if (cursor === undefined) return undefined;
  }
  return cursor;
}

/**
 * Fill `{{name}}` placeholders in a template, with `{{name|fallback}}` support
 * and a report of which keys were missing. Nothing is silently blanked: the
 * caller decides with `missing`.
 */
export function renderTemplate(
  template: string,
  values: Record<string, unknown>,
  options: { missing?: "keep" | "empty" | "error" } = {},
): TemplateResult {
  const missingMode = options.missing ?? "keep";
  const missing: string[] = [];
  const used = new Set<string>();
  let replaced = 0;
  const output = String(template).replace(PLACEHOLDER, (match, key: string, fallback: string | undefined) => {
    used.add(key);
    const found = lookup(values, key);
    if (found === undefined || found === null) {
      if (fallback !== undefined) {
        replaced++;
        return fallback;
      }
      if (!missing.includes(key)) missing.push(key);
      if (missingMode === "error") throw new Error(`missing value for "${key}"`);
      return missingMode === "empty" ? "" : match;
    }
    replaced++;
    return String(found);
  });
  return { output, replaced, missing, unused: Object.keys(values).filter((key) => !used.has(key)) };
}

const SI_UNITS = ["B", "kB", "MB", "GB", "TB", "PB"];
const IEC_UNITS = ["B", "KiB", "MiB", "GiB", "TiB", "PiB"];

/** Format a byte count as a readable size, SI (1000) or IEC (1024). */
export function formatBytes(bytes: number, options: { system?: "si" | "iec"; decimals?: number } = {}): { formatted: string; bytes: number; unit: string; value: number } {
  if (!Number.isFinite(bytes)) throw new Error("bytes must be a finite number");
  const system = options.system ?? "si";
  const decimals = Math.max(0, Math.min(6, options.decimals ?? 1));
  const base = system === "si" ? 1000 : 1024;
  const units = system === "si" ? SI_UNITS : IEC_UNITS;
  let value = Math.abs(bytes);
  let index = 0;
  while (value >= base && index < units.length - 1) {
    value /= base;
    index++;
  }
  const rounded = index === 0 ? Math.round(value) : Number(value.toFixed(decimals));
  const formatted = `${bytes < 0 ? "-" : ""}${rounded} ${units[index]}`;
  return { formatted, bytes, unit: units[index], value: rounded };
}

const PARSE_UNITS: Record<string, number> = {
  b: 1, byte: 1, bytes: 1,
  k: 1024, kb: 1024, kib: 1024, kilo: 1024,
  m: 1024 ** 2, mb: 1024 ** 2, mib: 1024 ** 2, mega: 1024 ** 2,
  g: 1024 ** 3, gb: 1024 ** 3, gib: 1024 ** 3, giga: 1024 ** 3,
  t: 1024 ** 4, tb: 1024 ** 4, tib: 1024 ** 4, tera: 1024 ** 4,
};

/** Read a size such as "1.5 MB", "512kb" or "2 GiB" back into bytes. */
export function parseBytes(input: string): { bytes: number; value: number; unit: string } {
  const text = String(input).trim();
  const match = /^(-?\d+(?:[.,]\d+)?)\s*([A-Za-z]*)$/.exec(text);
  if (!match) throw new Error(`cannot read a size from "${input}"`);
  const value = Number(match[1].replace(",", "."));
  const unit = match[2].toLowerCase();
  const multiplier = unit === "" ? 1 : PARSE_UNITS[unit];
  if (multiplier === undefined) throw new Error(`unknown size unit "${match[2]}"`);
  return { bytes: Math.round(value * multiplier), value, unit: match[2] === "" ? "B" : match[2] };
}

const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz";

export interface BaseResult {
  value: string;
  from: number;
  to: number;
  decimal: string;
  negative: boolean;
}

/** Convert a number between any bases from 2 to 36, using BigInt so large values keep every digit. */
export function convertBase(input: string, from: number, to: number): BaseResult {
  for (const [name, base] of [["from", from], ["to", to]] as const) {
    if (!Number.isInteger(base) || base < 2 || base > 36) throw new Error(`${name} base must be an integer between 2 and 36`);
  }
  let text = String(input).trim().toLowerCase().replace(/^0[bxo]/, "");
  let negative = false;
  if (text.startsWith("-")) {
    negative = true;
    text = text.slice(1);
  }
  if (text === "") throw new Error("value is empty");
  let decimal = 0n;
  const bigFrom = BigInt(from);
  for (const ch of text) {
    const digit = DIGITS.indexOf(ch);
    if (digit === -1 || digit >= from) throw new Error(`"${ch}" is not a base-${from} digit`);
    decimal = decimal * bigFrom + BigInt(digit);
  }
  if (decimal === 0n) return { value: "0", from, to, decimal: "0", negative: false };
  let out = "";
  let rest = decimal;
  const bigTo = BigInt(to);
  while (rest > 0n) {
    out = DIGITS[Number(rest % bigTo)] + out;
    rest /= bigTo;
  }
  return { value: negative ? `-${out}` : out, from, to, decimal: decimal.toString(), negative };
}
