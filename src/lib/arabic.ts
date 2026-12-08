/**
 * Arabic text utilities: digits, normalization, transliteration/slugging,
 * PDF-extraction cleanup, bidi inspection, search keys and statistics.
 */

export const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
export const EASTERN_ARABIC_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

const TASHKEEL = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const TATWEEL = /\u0640+/g;
const ZERO_WIDTH = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
const ARABIC_LETTER = /[\u0621-\u064A]/;
const ARABIC_LETTER_G = /[\u0621-\u064A]/g;
const LATIN_LETTER = /[A-Za-z]/;
const DIGITS_ANY = /[0-9٠-٩۰-۹]/;

const LIGATURES: Record<string, string> = {
  "\uFEF5": "لآ", "\uFEF6": "لآ",
  "\uFEF7": "لأ", "\uFEF8": "لأ",
  "\uFEF9": "لإ", "\uFEFA": "لإ",
  "\uFEFB": "لا", "\uFEFC": "لا",
};

/** Convert Arabic-Indic (٠١٢) and Eastern Arabic-Indic (۰۱۲) digits to ASCII. */
export function toAsciiDigits(input: string): string {
  return input.replace(/[٠-٩۰-۹]/g, (ch) => {
    const code = ch.charCodeAt(0);
    if (code >= 0x0660 && code <= 0x0669) return String(code - 0x0660);
    return String(code - 0x06f0);
  });
}

/** Convert ASCII digits to Arabic-Indic (default) or Eastern Arabic-Indic digits. */
export function toArabicDigits(input: string, variant: "arabic" | "eastern" = "arabic"): string {
  const base = variant === "eastern" ? 0x06f0 : 0x0660;
  return input.replace(/[0-9]/g, (d) => String.fromCharCode(base + Number(d)));
}

export function hasArabic(input: string): boolean {
  return ARABIC_LETTER.test(input);
}

export function stripTashkeel(input: string): string {
  return input.replace(TASHKEEL, "");
}

export interface NormalizeOptions {
  harakat?: boolean;
  tatweel?: boolean;
  alef?: boolean;
  ya?: boolean;
  taMarbuta?: boolean;
  hamza?: boolean;
  ligatures?: boolean;
  zeroWidth?: boolean;
  punctuation?: boolean;
  digits?: "keep" | "ascii" | "arabic";
  spaces?: boolean;
}

/** Normalize Arabic text for storage, comparison or display. */
export function normalizeArabic(input: string, options: NormalizeOptions = {}): string {
  const o: Required<NormalizeOptions> = {
    harakat: true,
    tatweel: true,
    alef: true,
    ya: true,
    taMarbuta: false,
    hamza: false,
    ligatures: true,
    zeroWidth: true,
    punctuation: false,
    digits: "keep",
    spaces: true,
    ...options,
  };
  let s = input;
  if (o.ligatures) s = s.replace(/[\uFEF5-\uFEFC]/g, (ch) => LIGATURES[ch] ?? ch);
  if (o.zeroWidth) s = s.replace(ZERO_WIDTH, "");
  if (o.tatweel) s = s.replace(TATWEEL, "");
  if (o.harakat) s = s.replace(TASHKEEL, "");
  if (o.alef) s = s.replace(/[أإآٱ]/g, "ا");
  if (o.ya) s = s.replace(/ى/g, "ي");
  if (o.taMarbuta) s = s.replace(/ة/g, "ه");
  if (o.hamza) s = s.replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/ء/g, "");
  if (o.punctuation) s = s.replace(/،/g, ",").replace(/؛/g, ";").replace(/؟/g, "?");
  if (o.digits === "ascii") s = toAsciiDigits(s);
  else if (o.digits === "arabic") s = toArabicDigits(s);
  if (o.spaces) s = s.replace(/[ \t]+/g, " ").replace(/ ?\n ?/g, "\n").trim();
  return s;
}

/** Fold text into a stable key for Arabic search and matching. */
export function arabicSearchKey(input: string): string {
  const folded = normalizeArabic(input, {
    harakat: true,
    tatweel: true,
    alef: true,
    ya: true,
    taMarbuta: true,
    hamza: true,
    digits: "ascii",
  })
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  return folded;
}

export interface SlugifyOptions {
  separator?: string;
  maxLength?: number;
  ja?: "g" | "j";
  keepArabic?: boolean;
  lowercase?: boolean;
}

const TRANSLIT: Record<string, string> = {
  "ا": "a", "أ": "a", "إ": "i", "آ": "aa", "ٱ": "a", "ء": "",
  "ب": "b", "ت": "t", "ث": "th", "ج": "g", "ح": "h", "خ": "kh",
  "د": "d", "ذ": "dh", "ر": "r", "ز": "z", "س": "s", "ش": "sh",
  "ص": "s", "ض": "d", "ط": "t", "ظ": "z", "ع": "a", "غ": "gh",
  "ف": "f", "ق": "q", "ك": "k", "ل": "l", "م": "m", "ن": "n",
  "ه": "h", "و": "w", "ي": "y", "ى": "a", "ة": "a", "ؤ": "o", "ئ": "e",
  "پ": "p", "چ": "ch", "ژ": "zh", "گ": "g", "ڤ": "v",
};

/** Transliterate Arabic into an ASCII slug that is safe for URLs and file names. */
export function slugifyArabic(input: string, options: SlugifyOptions = {}): string {
  const o: Required<SlugifyOptions> = {
    separator: "-",
    maxLength: 80,
    ja: "g",
    keepArabic: false,
    lowercase: true,
    ...options,
  };
  const normalized = normalizeArabic(input, { harakat: true, tatweel: true, digits: "ascii" });
  let out = "";
  for (const ch of normalized) {
    if (TRANSLIT[ch] !== undefined) {
      const mapped = ch === "ج" && o.ja === "j" ? "j" : TRANSLIT[ch];
      out += mapped;
      continue;
    }
    if (/[A-Za-z0-9]/.test(ch)) {
      out += ch;
      continue;
    }
    if (o.keepArabic && ARABIC_LETTER.test(ch)) {
      out += ch;
      continue;
    }
    out += " ";
  }
  if (o.lowercase) out = out.toLowerCase();
  const sep = o.separator;
  out = out
    .replace(/[^A-Za-z0-9\u0621-\u064A]+/g, sep)
    .replace(new RegExp(`\\${sep}{2,}`, "g"), sep)
    .replace(new RegExp(`^\\${sep}|\\${sep}$`, "g"), "");
  if (out.length > o.maxLength) {
    const cut = out.slice(0, o.maxLength);
    const lastSep = cut.lastIndexOf(sep);
    out = lastSep > Math.floor(o.maxLength * 0.5) ? cut.slice(0, lastSep) : cut;
    out = out.replace(new RegExp(`\\${sep}$`), "");
  }
  return out;
}

export interface PdfCleanStats {
  linesIn: number;
  linesOut: number;
  joinedLines: number;
  pageNumbersRemoved: number;
  mirroredBracketsFixed: number;
  controlCharsRemoved: number;
}

export interface PdfCleanResult {
  text: string;
  stats: PdfCleanStats;
}

const SENTENCE_END = /[.!?؟؛:…]["'»”’)\]]?\s*$/;
const LIST_START = /^\s*(?:[-•*–—]|\(?\d{1,3}[.)\-]|[أ-ي]\s*[)\-]|#|\||>)/;
const PAGE_NUMBER_LINE = /^\s*(?:صفحة|page|p\.)?\s*[-–—]?\s*[0-9\u0660-\u0669\u06F0-\u06F9]{1,4}\s*[-–—]?\s*$/i;

/** Clean up text extracted from a PDF: joins broken lines, drops page numbers, fixes mirrored brackets. */
export function cleanPdfText(
  raw: string,
  options: { joinLines?: boolean; removePageNumbers?: boolean; fixMirroredBrackets?: boolean; keepLineBreaks?: boolean } = {},
): PdfCleanResult {
  const o = { joinLines: true, removePageNumbers: true, fixMirroredBrackets: true, keepLineBreaks: true, ...options };
  const stats: PdfCleanStats = {
    linesIn: 0, linesOut: 0, joinedLines: 0, pageNumbersRemoved: 0, mirroredBracketsFixed: 0, controlCharsRemoved: 0,
  };
  let text = raw.replace(/\r\n?/g, "\n").replace(/\f/g, "\n");
  const before = text.length;
  text = text.replace(/[\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF\u00AD]/g, "");
  stats.controlCharsRemoved = before - text.length;

  const rawLines = text.split("\n");
  stats.linesIn = rawLines.length;
  const lines: string[] = [];

  for (const original of rawLines) {
    let line = original.replace(/\u0640+/g, "").replace(/[ \t]+/g, " ").trim();

    if (o.removePageNumbers && line.length > 0 && PAGE_NUMBER_LINE.test(line)) {
      stats.pageNumbersRemoved++;
      continue;
    }

    if (o.fixMirroredBrackets && ARABIC_LETTER.test(line)) {
      const pairs: Array<[string, string]> = [["(", ")"], ["[", "]"], ["{", "}"]];
      for (const [open, close] of pairs) {
        const opens = line.split(open).length - 1;
        const closes = line.split(close).length - 1;
        if (opens === 0 || closes === 0) continue;
        // A PDF that extracted an RTL line in visual order shows ")" before "(".
        const closeBeforeOpen = line.indexOf(close) < line.indexOf(open);
        if (opens !== closes || closeBeforeOpen) {
          const tmp = "\u0001";
          line = line.split(open).join(tmp).split(close).join(open).split(tmp).join(close);
          stats.mirroredBracketsFixed++;
        }
      }
    }

    if (line === "") {
      lines.push("");
      continue;
    }

    const prev = lines.length > 0 ? lines[lines.length - 1] : "";
    const canJoin =
      o.joinLines &&
      prev !== "" &&
      !SENTENCE_END.test(prev) &&
      !LIST_START.test(line) &&
      !LIST_START.test(prev) &&
      /^[\u0621-\u064A A-Za-z0-9«"(]/.test(line);
    if (canJoin) {
      lines[lines.length - 1] = `${prev} ${line}`;
      stats.joinedLines++;
      continue;
    }
    lines.push(line);
  }

  let out = lines.join("\n");
  if (!o.keepLineBreaks) out = out.replace(/\n+/g, " ");
  out = out.replace(/\n{3,}/g, "\n\n").trim();
  stats.linesOut = out === "" ? 0 : out.split("\n").length;
  return { text: out, stats };
}

export interface BidiFinding {
  index: number;
  code: string;
  name: string;
  meaning: string;
}

const BIDI_NAMES: Record<string, [string, string]> = {
  "\u200E": ["LRM", "left-to-right mark"],
  "\u200F": ["RLM", "right-to-left mark"],
  "\u202A": ["LRE", "left-to-right embedding"],
  "\u202B": ["RLE", "right-to-left embedding"],
  "\u202C": ["PDF", "pop directional formatting"],
  "\u202D": ["LRO", "left-to-right override"],
  "\u202E": ["RLO", "right-to-left override"],
  "\u2066": ["LRI", "left-to-right isolate"],
  "\u2067": ["RLI", "right-to-left isolate"],
  "\u2068": ["FSI", "first-strong isolate"],
  "\u2069": ["PDI", "pop directional isolate"],
};

/** Find invisible bidi control characters and mixed-direction problems in a string. */
export function inspectBidi(input: string): {
  findings: BidiFinding[];
  arabicChars: number;
  latinChars: number;
  digitChars: number;
  direction: "rtl" | "ltr" | "mixed" | "neutral";
  warnings: string[];
} {
  const findings: BidiFinding[] = [];
  let arabicChars = 0;
  let latinChars = 0;
  let digitChars = 0;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const named = BIDI_NAMES[ch];
    if (named) {
      findings.push({ index: i, code: `U+${ch.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}`, name: named[0], meaning: named[1] });
    }
    if (ARABIC_LETTER.test(ch)) arabicChars++;
    else if (LATIN_LETTER.test(ch)) latinChars++;
    else if (DIGITS_ANY.test(ch)) digitChars++;
  }
  const direction: "rtl" | "ltr" | "mixed" | "neutral" =
    arabicChars > 0 && latinChars > 0 ? "mixed" : arabicChars > 0 ? "rtl" : latinChars > 0 ? "ltr" : "neutral";
  const warnings: string[] = [];
  if (direction === "mixed") {
    warnings.push("Arabic and Latin letters share this string; wrap the opposite run in bidi isolates (U+2066..U+2069) if it renders out of order.");
  }
  if (findings.some((f) => f.name === "RLO" || f.name === "LRO")) {
    warnings.push("This string contains a direction override (RLO/LRO), the trick used for spoofed file names and code. Remove it unless it is intentional.");
  }
  if (findings.length > 0) {
    warnings.push(`${findings.length} invisible bidi control character(s) found; they can make copy-pasted code or file names behave unexpectedly.`);
  }
  if (arabicChars > 0 && /[\u0660-\u0669]/.test(input) && digitChars > 0) {
    warnings.push("Arabic-Indic digits mixed in; convert with arabic_digits if the consumer expects ASCII digits.");
  }
  return { findings, arabicChars, latinChars, digitChars, direction, warnings };
}

export interface TextStats {
  characters: number;
  charactersNoSpaces: number;
  words: number;
  uniqueWords: number;
  sentences: number;
  paragraphs: number;
  arabicRatio: number;
  averageWordLength: number;
  longestWord: string;
  topWords: Array<{ word: string; count: number }>;
  readingTimeMinutes: number;
}

const STOPWORDS = new Set([
  "في", "من", "على", "الى", "إلى", "عن", "مع", "هذا", "هذه", "ذلك", "التي", "الذي", "الذين",
  "كان", "كانت", "هو", "هي", "هم", "انه", "أنه", "ان", "أن", "لا", "ما", "و", "او", "أو",
  "ثم", "قد", "كل", "بعد", "قبل", "بين", "حتى", "اذا", "إذا", "كما", "لكن", "بل", "اي", "أي",
]);

/** Word/sentence/paragraph counts and reading time, tuned for Arabic text. */
export function textStats(input: string, options: { topWords?: number; ignoreStopwords?: boolean } = {}): TextStats {
  const o = { topWords: 5, ignoreStopwords: true, ...options };
  const wordsRaw = input.split(/\s+/).filter((w) => w.length > 0);
  const normalizedWords = wordsRaw.map((w) => normalizeArabic(w, { digits: "ascii" }).replace(/[^\p{L}\p{N}]/gu, "")).filter((w) => w.length > 0);
  const sentences = input.split(/[.!?؟…]+/).map((s) => s.trim()).filter((s) => s.length > 0);
  const paragraphs = input.split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p.length > 0);
  const counts = new Map<string, number>();
  for (const w of normalizedWords) {
    const key = w.toLowerCase();
    if (o.ignoreStopwords && STOPWORDS.has(key)) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const topWords = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, o.topWords)
    .map(([word, count]) => ({ word, count }));
  const arabicCount = (input.match(ARABIC_LETTER_G) ?? []).length;
  const letters = (input.match(/[\p{L}]/gu) ?? []).length;
  const longestWord = normalizedWords.reduce((a, b) => (b.length > a.length ? b : a), "");
  const totalLen = normalizedWords.reduce((sum, w) => sum + w.length, 0);
  return {
    characters: input.length,
    charactersNoSpaces: input.replace(/\s/g, "").length,
    words: wordsRaw.length,
    uniqueWords: new Set(normalizedWords.map((w) => w.toLowerCase())).size,
    sentences: sentences.length,
    paragraphs: Math.max(paragraphs.length, input.trim() === "" ? 0 : 1),
    arabicRatio: letters === 0 ? 0 : Math.round((arabicCount / letters) * 1000) / 1000,
    averageWordLength: normalizedWords.length === 0 ? 0 : Math.round((totalLen / normalizedWords.length) * 10) / 10,
    longestWord,
    topWords,
    readingTimeMinutes: Math.max(1, Math.round(wordsRaw.length / 180)),
  };
}

/** Sort Arabic strings with proper Arabic collation (Intl.Collator, ar-EG). */
export function sortArabic(items: string[], options: { direction?: "asc" | "desc"; ignoreDiacritics?: boolean; numeric?: boolean } = {}): string[] {
  const o = { direction: "asc" as "asc" | "desc", ignoreDiacritics: true, numeric: true, ...options };
  const collator = new Intl.Collator("ar-EG", { numeric: o.numeric, sensitivity: o.ignoreDiacritics ? "base" : "variant" });
  const prepared = items.map((value) => ({ value, key: o.ignoreDiacritics ? normalizeArabic(value, { digits: "ascii" }) : value }));
  prepared.sort((a, b) => collator.compare(a.key, b.key));
  if (o.direction === "desc") prepared.reverse();
  return prepared.map((p) => p.value);
}
