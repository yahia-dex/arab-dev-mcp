/** Keyboard-layout repair and Arabic string similarity for deduplication. */
import { arabicSearchKey } from "./arabic.js";

/** Latin key -> Arabic letter on the standard Arabic (101) keyboard layout. */
const LATIN_TO_ARABIC: Record<string, string> = {
  q: "ض", w: "ص", e: "ث", r: "ق", t: "ف", y: "غ", u: "ع", i: "ه", o: "خ", p: "ح", "[": "ج", "]": "د",
  a: "ش", s: "س", d: "ي", f: "ب", g: "ل", h: "ا", j: "ت", k: "ن", l: "م", ";": "ك", "'": "ط",
  z: "ئ", x: "ء", c: "ؤ", v: "ر", b: "لا", n: "ى", m: "ة", ",": "و", ".": "ز", "/": "ظ", "`": "ذ",
};

/**
 * Arabic letter -> Latin key. Single letters only: the b key produces the لا
 * ligature on the way in, but converting back letter by letter is what makes
 * "السلام" round-trip to the keys that typed it.
 */
const ARABIC_TO_LATIN: Array<[string, string]> = Object.entries(LATIN_TO_ARABIC)
  .filter(([, arabic]) => arabic.length === 1)
  .map(([latin, arabic]) => [arabic, latin] as [string, string]);

export interface KeyboardFixResult {
  text: string;
  direction: "to_arabic" | "to_latin";
  changed: number;
  untouched: number;
}

/**
 * Repair text typed with the wrong keyboard layout: Latin keys that were meant
 * to be Arabic ("hgl" -> "السلام"-style) or Arabic letters that were meant to
 * be Latin.
 */
export function fixKeyboardLayout(text: string, direction: "to_arabic" | "to_latin"): KeyboardFixResult {
  let out = "";
  let changed = 0;
  let untouched = 0;

  if (direction === "to_arabic") {
    for (const ch of text) {
      const lower = ch.toLowerCase();
      const mapped = LATIN_TO_ARABIC[lower];
      if (mapped === undefined) {
        if (/[A-Z]/.test(ch)) {
          untouched++;
          out += ch;
        } else out += ch;
        continue;
      }
      changed++;
      out += mapped;
    }
    return { text: out, direction, changed, untouched };
  }

  let i = 0;
  while (i < text.length) {
    let matched = false;
    for (const [arabic, latin] of ARABIC_TO_LATIN) {
      if (text.startsWith(arabic, i)) {
        out += latin;
        changed++;
        i += arabic.length;
        matched = true;
        break;
      }
    }
    if (matched) continue;
    out += text[i];
    if (/[\u0621-\u064A]/.test(text[i])) untouched++;
    i++;
  }
  return { text: out, direction, changed, untouched };
}

/** Bigram Dice coefficient over folded Arabic keys, 0 (different) to 1 (same). */
export function similarity(a: string, b: string): number {
  const left = arabicSearchKey(a).replace(/\s+/g, " ");
  const right = arabicSearchKey(b).replace(/\s+/g, " ");
  if (left === right) return 1;
  if (left.length < 2 || right.length < 2) return 0;
  const bigrams = new Map<string, number>();
  for (let i = 0; i < left.length - 1; i++) {
    const gram = left.slice(i, i + 2);
    bigrams.set(gram, (bigrams.get(gram) ?? 0) + 1);
  }
  let hits = 0;
  for (let i = 0; i < right.length - 1; i++) {
    const gram = right.slice(i, i + 2);
    const count = bigrams.get(gram) ?? 0;
    if (count > 0) {
      bigrams.set(gram, count - 1);
      hits++;
    }
  }
  return Math.round(((2 * hits) / (left.length - 1 + right.length - 1)) * 1000) / 1000;
}

export interface DedupeMember {
  value: string;
  index: number;
  score: number;
}

export interface DedupeGroup {
  key: string;
  representative: string;
  members: DedupeMember[];
}

export interface DedupeResult {
  groups: DedupeGroup[];
  inputCount: number;
  groupCount: number;
  duplicateCount: number;
  threshold: number;
}

/**
 * Group Arabic strings that are the same up to diacritics, alef/ya spelling,
 * punctuation and small typos. Useful before importing names, questions or
 * address lists.
 */
export function dedupeArabic(items: string[], options: { threshold?: number; limit?: number } = {}): DedupeResult {
  const threshold = Math.min(1, Math.max(0.1, options.threshold ?? 0.88));
  const groups: DedupeGroup[] = [];
  items.forEach((value, index) => {
    const key = arabicSearchKey(value);
    let best: { group: DedupeGroup; score: number } | null = null;
    for (const group of groups) {
      if (group.key === key) {
        best = { group, score: 1 };
        break;
      }
      const score = similarity(value, group.representative);
      if (score >= threshold && (best === null || score > best.score)) best = { group, score };
    }
    if (best) best.group.members.push({ value, index, score: best.score });
    else groups.push({ key, representative: value, members: [{ value, index, score: 1 }] });
  });
  const duplicateCount = items.length - groups.length;
  return { groups, inputCount: items.length, groupCount: groups.length, duplicateCount, threshold };
}
