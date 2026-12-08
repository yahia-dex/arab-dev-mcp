/** Arabic word-level helpers: counted nouns, ordinals, stopwords and Arabizi. */

export type ArabicPluralForm = "zero" | "one" | "two" | "few" | "many" | "other";

export interface PluralForms {
  one: string;
  two: string;
  few: string;
  many: string;
  other?: string;
}

export interface PluralResult {
  count: number;
  form: ArabicPluralForm;
  word: string;
  note: string;
}

/**
 * Pick the Arabic noun form that agrees with a count: 1 كتاب, 2 كتابان,
 * 3-10 كتب, 11+ كتاباً, and multiples of 100 back to the singular.
 */
export function arabicPlural(count: number, forms: PluralForms): PluralResult {
  const n = Math.abs(Math.trunc(count));
  const rest = n % 100;
  let form: ArabicPluralForm;
  if (n === 0) form = "zero";
  else if (n === 1) form = "one";
  else if (n === 2) form = "two";
  else if (n >= 3 && n <= 10) form = "few";
  else if (rest === 0) form = "one";
  else if (rest === 1) form = "one";
  else if (rest === 2) form = "two";
  else if (rest >= 3 && rest <= 10) form = "few";
  else form = "many";

  const notes: Record<ArabicPluralForm, string> = {
    zero: "zero takes the plural after لا or صفر",
    one: "singular, as in كتاب واحد and مئة كتاب",
    two: "the dual form, which already means two",
    few: "plural for 3 to 10",
    many: "singular accusative for 11 to 99, as in أحد عشر كتاباً",
    other: "fallback form",
  };
  const word = form === "zero" ? forms.many : forms[form];
  return { count, form, word, note: notes[form] };
}

const ORDINAL_MASC = [
  "", "الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس", "السابع", "الثامن", "التاسع", "العاشر",
];
const ORDINAL_FEM = [
  "", "الأولى", "الثانية", "الثالثة", "الرابعة", "الخامسة", "السادسة", "السابعة", "الثامنة", "التاسعة", "العاشرة",
];
const ORDINAL_TEENS_MASC = [
  "", "الحادي عشر", "الثاني عشر", "الثالث عشر", "الرابع عشر", "الخامس عشر", "السادس عشر", "السابع عشر", "الثامن عشر", "التاسع عشر",
];
const ORDINAL_TEENS_FEM = [
  "", "الحادية عشرة", "الثانية عشرة", "الثالثة عشرة", "الرابعة عشرة", "الخامسة عشرة", "السادسة عشرة", "السابعة عشرة", "الثامنة عشرة", "التاسعة عشرة",
];
const ORDINAL_TENS = ["", "", "العشرون", "الثلاثون", "الأربعون", "الخمسون", "الستون", "السبعون", "الثمانون", "التسعون"];
const ORDINAL_ONES_JOINED = ["", "الحادي", "الثاني", "الثالث", "الرابع", "الخامس", "السادس", "السابع", "الثامن", "التاسع"];
const ORDINAL_ONES_JOINED_FEM = ["", "الحادية", "الثانية", "الثالثة", "الرابعة", "الخامسة", "السادسة", "السابعة", "الثامنة", "التاسعة"];

export interface OrdinalResult {
  number: number;
  word: string;
  feminine: boolean;
}

/** The Arabic ordinal for 1-100: الأول, الحادي والعشرون, المئة. */
export function arabicOrdinal(number: number, options: { feminine?: boolean } = {}): OrdinalResult {
  const n = Math.trunc(number);
  const feminine = options.feminine ?? false;
  if (!Number.isInteger(n) || n < 1 || n > 100) throw new Error("ordinal numbers are supported for 1 to 100");
  if (n === 100) return { number: n, word: feminine ? "المئة" : "المئة", feminine };
  if (n <= 10) return { number: n, word: (feminine ? ORDINAL_FEM : ORDINAL_MASC)[n], feminine };
  if (n < 20) return { number: n, word: (feminine ? ORDINAL_TEENS_FEM : ORDINAL_TEENS_MASC)[n - 10], feminine };
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  if (ones === 0) return { number: n, word: ORDINAL_TENS[tens], feminine };
  const head = (feminine ? ORDINAL_ONES_JOINED_FEM : ORDINAL_ONES_JOINED)[ones];
  return { number: n, word: `${head} و${ORDINAL_TENS[tens]}`, feminine };
}

/** Common Arabic function words, used to filter search terms and word counts. */
export const ARABIC_STOPWORDS: string[] = [
  "في", "من", "على", "الى", "إلى", "عن", "مع", "هذا", "هذه", "هذان", "هاتان", "ذلك", "تلك", "أولئك",
  "التي", "الذي", "الذين", "اللواتي", "كان", "كانت", "كانوا", "يكون", "تكون", "هو", "هي", "هم", "هن",
  "أنا", "انت", "أنت", "أنتم", "نحن", "له", "لها", "لهم", "به", "بها", "بهم", "فيه", "فيها", "منه",
  "منها", "عليه", "عليها", "إليه", "إليها", "انه", "أنه", "انها", "أنها", "إن", "أن", "ان", "لا", "لم",
  "لن", "ما", "ماذا", "لماذا", "كيف", "متى", "أين", "اين", "هل", "و", "أو", "او", "ثم", "قد", "لقد",
  "كل", "بعض", "غير", "سوى", "بعد", "قبل", "بين", "حتى", "إذا", "اذا", "كما", "لكن", "لكنه", "بل",
  "أي", "اي", "أية", "عند", "عندما", "حيث", "كذلك", "أيضا", "أيضاً", "ايضا", "فقط", "جدا", "جداً",
  "هناك", "هنا", "الآن", "الان", "اليوم", "أمس", "غدا", "عبر", "خلال", "دون", "ضمن", "نحو", "لدى",
  "وهو", "وهي", "ومن", "وفي", "وعلى", "ولا", "فإن", "فان", "إنه", "إنها", "كأن", "لعل", "ليت",
  "ضد", "معا", "معاً", "ذاته", "نفسه", "نفسها", "ذات", "أحد", "احد", "إحدى", "احدة",
];

const STOPWORD_SET = new Set(ARABIC_STOPWORDS);

export interface StopwordResult {
  count: number;
  words: Array<{ word: string; count: number }>;
  coverage: number;
  text: string;
}

/**
 * Find, count or remove Arabic stopwords. `action: "detect"` reports them,
 * `action: "remove"` returns the text without them, `action: "list"` returns the
 * built-in list.
 */
export function arabicStopwords(text: string, action: "detect" | "remove" | "list" = "detect"): StopwordResult {
  if (action === "list") {
    return { count: ARABIC_STOPWORDS.length, words: ARABIC_STOPWORDS.map((word) => ({ word, count: 1 })), coverage: 0, text: ARABIC_STOPWORDS.join(" ") };
  }
  const tokens = text.split(/\s+/).filter((t) => t.length > 0);
  const counts = new Map<string, number>();
  for (const token of tokens) {
    const bare = token.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "");
    if (bare === "" || !STOPWORD_SET.has(bare)) continue;
    counts.set(bare, (counts.get(bare) ?? 0) + 1);
  }
  const words = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([word, count]) => ({ word, count }));
  const total = words.reduce((sum, w) => sum + w.count, 0);
  if (action === "remove") {
    const kept = tokens.filter((token) => {
      const bare = token.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "");
      return !STOPWORD_SET.has(bare);
    });
    return { count: total, words, coverage: tokens.length === 0 ? 0 : Math.round((total / tokens.length) * 1000) / 1000, text: kept.join(" ") };
  }
  return { count: total, words, coverage: tokens.length === 0 ? 0 : Math.round((total / tokens.length) * 1000) / 1000, text };
}

const ARABIZI: Record<string, string> = {
  "ا": "a", "أ": "a", "إ": "e", "آ": "aa", "ٱ": "a", "ب": "b", "ت": "t", "ث": "th", "ج": "g", "ح": "7",
  "خ": "kh", "د": "d", "ذ": "z", "ر": "r", "ز": "z", "س": "s", "ش": "sh", "ص": "s", "ض": "d", "ط": "t",
  "ظ": "z", "ع": "3", "غ": "gh", "ف": "f", "ق": "2", "ك": "k", "ل": "l", "م": "m", "ن": "n", "ه": "h",
  "و": "w", "ي": "y", "ى": "a", "ة": "a", "ء": "2", "ؤ": "2", "ئ": "2", "پ": "p", "چ": "ch", "ڤ": "v",
  "گ": "g", "ژ": "zh",
};

/** Plain-letter alternatives, for readers who cannot type 2/3/5/7. */
const ARABIZI_PLAIN: Record<string, string> = {
  "ح": "h", "خ": "kh", "ع": "a", "غ": "gh", "ق": "q", "ء": "", "ؤ": "o", "ئ": "e",
};

export interface ArabiziResult {
  text: string;
  words: number;
  unmapped: string[];
  digits: boolean;
}

/**
 * Write Arabic chat text in Arabizi (فرانكو): Egyptian Latin-script Arabic with
 * 2 for ق, 3 for ع, 5 for خ and 7 for ح. One-way and deterministic; the reverse
 * direction is ambiguous, so it is not offered.
 */
export function toArabizi(text: string, options: { digits?: boolean } = {}): ArabiziResult {
  const digits = options.digits ?? true;
  const unmapped = new Set<string>();
  let out = "";
  for (const ch of text) {
    const mapped = ARABIZI[ch];
    if (mapped !== undefined) {
      out += digits ? mapped : (ARABIZI_PLAIN[ch] ?? mapped);
      continue;
    }
    if (/[\u0621-\u064A]/.test(ch)) {
      unmapped.add(ch);
      out += ch;
      continue;
    }
    out += ch;
  }
  return {
    text: out.replace(/[ \t]+/g, " ").trim(),
    words: out.trim() === "" ? 0 : out.trim().split(/\s+/).length,
    unmapped: [...unmapped],
    digits,
  };
}
