/**
 * RTL typography helpers: line wrapping, kashida justification, truncation,
 * bracket mirroring, bidi isolation of Latin runs, and Arabic placeholder text.
 */
import { seededRandom, intSeeded } from "./random.js";

const AR_LETTER = /[\u0621-\u064A\u066E-\u06D3]/;
const AR_LETTER_G = /[\u0621-\u064A\u066E-\u06D3]/g;

/** Arabic letters that do not connect to the letter that follows them. */
const NON_CONNECTING = new Set([..."اأإآٱدذرزوؤةىء"]);

const PUNCTUATION_ONLY = /^[،؛؟.,!?:;…«»‹›()[\]{}"'\-–—]+$/;

const MIRROR: Record<string, string> = {
  "(": ")", ")": "(",
  "[": "]", "]": "[",
  "{": "}", "}": "{",
  "<": ">", ">": "<",
  "«": "»", "»": "«",
  "‹": "›", "›": "‹",
  "→": "←", "←": "→",
  "≤": "≥", "≥": "≤",
};

export interface WrapResult {
  lines: string[];
  widths: number[];
  maxLineWidth: number;
  width: number;
}

/** Group words into units, keeping Arabic punctuation with the word it follows. */
function units(paragraph: string): string[] {
  const raw = paragraph.split(/\s+/).filter((w) => w.length > 0);
  const out: string[] = [];
  for (const word of raw) {
    if (out.length > 0 && PUNCTUATION_ONLY.test(word)) out[out.length - 1] = `${out[out.length - 1]} ${word}`;
    else out.push(word);
  }
  return out;
}

/**
 * Wrap Arabic (or mixed) text to a maximum line width, breaking at spaces and
 * keeping trailing punctuation attached to its word. Words longer than the
 * width are split, because a browser would do the same.
 */
export function wrapArabicText(text: string, options: { width?: number; breakLongWords?: boolean } = {}): WrapResult {
  const width = Math.max(8, Math.floor(options.width ?? 60));
  const breakLongWords = options.breakLongWords ?? true;
  const lines: string[] = [];
  const source = text.replace(/\r\n?/g, "\n");

  for (const paragraph of source.split("\n")) {
    if (paragraph.trim() === "") {
      lines.push("");
      continue;
    }
    let line = "";
    for (const unit of units(paragraph)) {
      const candidate = line === "" ? unit : `${line} ${unit}`;
      if (candidate.length <= width) {
        line = candidate;
        continue;
      }
      if (line !== "") lines.push(line);
      if (unit.length > width && breakLongWords) {
        let rest = unit;
        while (rest.length > width) {
          lines.push(rest.slice(0, width));
          rest = rest.slice(width);
        }
        line = rest;
      } else {
        line = unit;
      }
    }
    lines.push(line);
  }

  while (lines.length > 1 && lines[lines.length - 1] === "" && source.endsWith("\n")) lines.pop();
  const widths = lines.map((l) => l.length);
  return { lines, widths, maxLineWidth: widths.reduce((a, b) => Math.max(a, b), 0), width };
}

export interface KashidaResult {
  text: string;
  inserted: number;
  targetLength: number;
  shortfall: number;
  reason: string | null;
}

/**
 * Justify a short Arabic line by inserting tatweel (kashida) after letters that
 * connect forward, spreading the inserts evenly across the line instead of
 * stretching one word. This is how Arabic is justified without letter spacing.
 */
export function justifyKashida(text: string, options: { targetLength: number; maxPerPosition?: number }): KashidaResult {
  const target = Math.floor(options.targetLength);
  const maxPerPosition = Math.max(1, options.maxPerPosition ?? 1);
  if (!Number.isFinite(target)) throw new Error("targetLength must be a number");
  const base = text.trim();
  const shortfall = target - base.length;
  if (shortfall <= 0) {
    return { text: base, inserted: 0, targetLength: target, shortfall: Math.min(0, shortfall), reason: base.length > target ? "line is already longer than the target" : null };
  }
  const positions: number[] = [];
  for (let i = 0; i < base.length - 1; i++) {
    const ch = base[i];
    if (!AR_LETTER.test(ch)) continue;
    if (NON_CONNECTING.has(ch)) continue;
    if (!AR_LETTER.test(base[i + 1])) continue;
    positions.push(i);
  }
  if (positions.length === 0) {
    return { text: base, inserted: 0, targetLength: target, shortfall, reason: "no letter in this line connects forward, so kashida cannot be inserted" };
  }
  const perPosition = new Map<number, number>();
  let inserted = 0;
  let round = 0;
  while (inserted < shortfall && round < maxPerPosition) {
    for (const position of positions) {
      if (inserted >= shortfall) break;
      perPosition.set(position, (perPosition.get(position) ?? 0) + 1);
      inserted++;
    }
    round++;
  }
  let out = "";
  for (let i = 0; i < base.length; i++) {
    out += base[i];
    const extra = perPosition.get(i) ?? 0;
    if (extra > 0) out += "\u0640".repeat(extra);
  }
  return { text: out, inserted, targetLength: target, shortfall: target - out.length, reason: inserted < shortfall ? "hit the per-position kashida limit before reaching the target" : null };
}

export interface TruncateResult {
  text: string;
  truncated: boolean;
  originalLength: number;
  length: number;
}

/**
 * Shorten Arabic text to a maximum length on a word boundary, keeping the
 * ellipsis where a reader expects it (at the visual end of an RTL line).
 */
export function truncateArabic(text: string, options: { maxLength: number; ellipsis?: string; mode?: "word" | "char" }): TruncateResult {
  const ellipsis = options.ellipsis ?? "…";
  const mode = options.mode ?? "word";
  const maxLength = Math.floor(options.maxLength);
  if (!Number.isFinite(maxLength) || maxLength < 1) throw new Error("maxLength must be at least 1");
  const source = text.trim();
  if (source.length <= maxLength) return { text: source, truncated: false, originalLength: source.length, length: source.length };
  const budget = Math.max(1, maxLength - ellipsis.length);
  let cut = source.slice(0, budget);
  if (mode === "word") {
    const lastSpace = cut.lastIndexOf(" ");
    if (lastSpace > Math.floor(budget * 0.4)) cut = cut.slice(0, lastSpace);
  }
  cut = cut.replace(/[\s،؛,.:;-]+$/u, "");
  const out = `${cut}${ellipsis}`;
  return { text: out, truncated: true, originalLength: source.length, length: out.length };
}

/** Mirror brackets, guillemets and arrows for display in a right-to-left context. */
export function mirrorBrackets(text: string): { text: string; replaced: number; characters: string[] } {
  let replaced = 0;
  const characters: string[] = [];
  let out = "";
  for (const ch of text) {
    const mirrored = MIRROR[ch];
    if (mirrored !== undefined) {
      replaced++;
      if (!characters.includes(ch)) characters.push(ch);
      out += mirrored;
    } else out += ch;
  }
  return { text: out, replaced, characters };
}

const LATIN_RUN = /[A-Za-z][A-Za-z0-9]*(?:[ .:_\-/][A-Za-z0-9]+)*|[0-9][0-9.,:%]*[0-9%]/g;

/**
 * Wrap Latin words and numbers inside Arabic text in Unicode bidi isolates, so a
 * mixed line renders in the order it was written instead of jumping around.
 */
export function isolateBidiRuns(text: string, options: { kind?: "lri" | "fsi" } = {}): { text: string; count: number; runs: string[]; kind: string } {
  const kind = options.kind ?? "lri";
  const open = kind === "fsi" ? "\u2068" : "\u2066";
  const close = "\u2069";
  const runs: string[] = [];
  if (!AR_LETTER.test(text)) return { text, count: 0, runs, kind };
  const out = text.replace(LATIN_RUN, (match) => {
    if (match.trim() === "") return match;
    runs.push(match);
    return `${open}${match}${close}`;
  });
  return { text: out, count: runs.length, runs, kind };
}

const LOREM_WORDS = [
  "الكتاب", "المدرسة", "الطالب", "المعلم", "العمل", "الفريق", "المشروع", "الوقت", "الناس", "البلد",
  "البيت", "الشارع", "الصباح", "المساء", "الطعام", "القلم", "الشمس", "البحر", "الجبل", "الطريق",
  "السيارة", "القطار", "المطار", "المدينة", "القرية", "الحقل", "الشجرة", "الزهرة", "الماء", "الهواء",
  "السماء", "النجم", "القمر", "الليل", "النهار", "السنة", "الشهر", "الأسبوع", "الساعة", "الدقيقة",
  "البداية", "النهاية", "السؤال", "الجواب", "الرأي", "الخبر", "الرسالة", "الصورة", "اللون", "الصوت",
  "الكلمة", "الجملة", "اللغة", "الدرس", "الامتحان", "النتيجة", "الهدف", "الخطة", "القرار", "الحل",
  "المشكلة", "الفكرة", "الطريقة", "التجربة", "الدراسة", "البحث", "العلم", "الفن", "الموسيقى", "الرياضة",
  "الحكاية", "القصة", "الشعر", "الخط", "الورقة", "المكتب", "الحاسوب", "الشبكة", "البرنامج", "الملف",
  "الرقم", "الاسم", "العنوان", "المفتاح", "الباب", "النافذة", "الغرفة", "الكرسي", "الطاولة", "الحديقة",
];
const LOREM_CONNECTORS = ["في", "من", "على", "مع", "عن", "إلى", "بين", "حول", "بعد", "قبل", "خلال", "عند"];

export interface LoremResult {
  text: string;
  paragraphs: number;
  sentences: number;
  words: number;
  seed: string;
}

/**
 * Arabic placeholder text for RTL layouts and screenshots. Seeded, so the same
 * seed always gives the same block. Sentences read like Arabic prose, not a
 * literal translation of "lorem ipsum".
 */
export function arabicLorem(options: { paragraphs?: number; sentencesPerParagraph?: number; seed?: string | number; wordsPerSentence?: number } = {}): LoremResult {
  const paragraphs = Math.min(20, Math.max(1, Math.floor(options.paragraphs ?? 1)));
  const sentencesPerParagraph = Math.min(12, Math.max(1, Math.floor(options.sentencesPerParagraph ?? 4)));
  const seed = String(options.seed ?? "arab-dev-mcp");
  const random = seededRandom(seed);
  const blocks: string[] = [];
  let sentenceCount = 0;
  let wordCount = 0;

  for (let p = 0; p < paragraphs; p++) {
    const sentences: string[] = [];
    for (let s = 0; s < sentencesPerParagraph; s++) {
      const target = Math.max(4, Math.floor(options.wordsPerSentence ?? intSeeded(random, 7, 14)));
      const words: string[] = [];
      for (let w = 0; w < target; w++) {
        if (w > 0 && w % 4 === 3) words.push(LOREM_CONNECTORS[Math.floor(random() * LOREM_CONNECTORS.length)]);
        else words.push(LOREM_WORDS[Math.floor(random() * LOREM_WORDS.length)]);
      }
      sentences.push(`${words.join(" ")}.`);
      sentenceCount++;
      wordCount += words.length;
    }
    blocks.push(sentences.join(" "));
  }

  return { text: blocks.join("\n\n"), paragraphs, sentences: sentenceCount, words: wordCount, seed };
}
