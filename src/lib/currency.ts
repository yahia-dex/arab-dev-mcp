/** Egyptian pound formatting and parsing. */
import { toArabicDigits, toAsciiDigits } from "./arabic.js";

export interface EgpFormatOptions {
  digits?: "ascii" | "arabic";
  decimals?: number;
  style?: "symbol" | "code" | "name";
  placement?: "auto" | "before" | "after";
  thousands?: "," | "\u066C" | " " | "";
  decimalMark?: "." | "\u066B";
}

const SYMBOLS: Record<string, string> = { symbol: "ج.م", code: "EGP", name: "جنيه مصري" };

/** Format a number as Egyptian pounds with full control over digits and separators. */
export function formatEgp(amount: number, options: EgpFormatOptions = {}): string {
  const o: Required<EgpFormatOptions> = {
    digits: "ascii",
    decimals: 2,
    style: "symbol",
    placement: "auto",
    thousands: ",",
    decimalMark: ".",
    ...options,
  };
  if (!Number.isFinite(amount)) throw new Error("amount must be a finite number");
  if (o.decimals < 0 || o.decimals > 6) throw new Error("decimals must be between 0 and 6");
  const negative = amount < 0;
  const fixed = Math.abs(amount).toFixed(o.decimals);
  const [intPart, fracPart = ""] = fixed.split(".");
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, "\u0000").split("\u0000").join(o.thousands);
  let number = o.decimals > 0 ? `${grouped}${o.decimalMark}${fracPart}` : grouped;
  if (o.digits === "arabic") number = toArabicDigits(number);
  const label = SYMBOLS[o.style];
  const placement = o.placement === "auto" ? (o.style === "code" ? "before" : "after") : o.placement;
  const body = placement === "before" ? `${label} ${number}` : `${number} ${label}`;
  return negative ? `-${body}` : body;
}

export interface EgpParseResult {
  value: number;
  currency: "EGP" | null;
  negative: boolean;
  cleaned: string;
}

/** Read an Egyptian pound amount out of messy text: "١٢٬٣٤٥٫٦٧ ج.م" -> 12345.67 */
export function parseEgp(input: string): EgpParseResult {
  const original = input;
  let s = toAsciiDigits(input).trim();
  const currency: "EGP" | null = /(ج\.?\s?م|جنيه|EGP|L\.?E\.?)/i.test(s) ? "EGP" : null;
  let negative = false;
  if (/^\(.*\)$/.test(s) || /^\s*-/.test(s) || /سالب/.test(s)) negative = true;
  // Drop the currency words before stripping other characters, so the dot in "ج.م" cannot survive as a decimal point.
  s = s.replace(/ج\.?\s?م|جنيه(?:\s*مصري)?|جنيهاً|EGP|L\.?E\.?/gi, " ");
  s = s.replace(/[^\d.,٫٬\-\s]/g, "");
  s = s.replace(/\u066B/g, "٫").replace(/\u066C/g, "٬");
  const hasArabicDecimal = s.includes("٫");
  const hasArabicThousands = s.includes("٬");
  s = s.replace(/٫/g, ".").replace(/٬/g, ",");
  s = s.replace(/[\s\-]/g, "");

  if (!hasArabicDecimal && !hasArabicThousands) {
    const lastComma = s.lastIndexOf(",");
    const lastDot = s.lastIndexOf(".");
    if (lastComma > lastDot) {
      const after = s.slice(lastComma + 1);
      if (/^\d{1,2}$/.test(after) && s.indexOf(",") === lastComma) {
        s = `${s.slice(0, lastComma).replace(/,/g, "")}.${after}`;
      } else {
        s = s.replace(/,/g, "");
      }
    } else {
      s = s.replace(/,/g, "");
    }
  } else {
    s = s.replace(/,/g, "");
  }
  if (s === "" || s === "." || Number.isNaN(Number(s))) {
    throw new Error(`could not read a number from "${original}"`);
  }
  const value = Number(s);
  return { value: negative ? -Math.abs(value) : value, currency, negative, cleaned: s };
}
