/** Arabic number words (تفقيط) for invoices, cheques and receipts. */

const ONES = ["", "واحد", "اثنان", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة"];
const ONES_FEM = ["", "إحدى", "اثنتان", "ثلاث", "أربع", "خمس", "ست", "سبع", "ثمان", "تسع"];
const TEENS = ["عشرة", "أحد عشر", "اثنا عشر", "ثلاثة عشر", "أربعة عشر", "خمسة عشر", "ستة عشر", "سبعة عشر", "ثمانية عشر", "تسعة عشر"];
const TEENS_FEM = ["عشرة", "إحدى عشرة", "اثنتا عشرة", "ثلاث عشرة", "أربع عشرة", "خمس عشرة", "ست عشرة", "سبع عشرة", "ثماني عشرة", "تسع عشرة"];
const TENS = ["", "", "عشرون", "ثلاثون", "أربعون", "خمسون", "ستون", "سبعون", "ثمانون", "تسعون"];
const HUNDREDS = ["", "مئة", "مئتان", "ثلاثمئة", "أربعمئة", "خمسمئة", "ستمئة", "سبعمئة", "ثمانمئة", "تسعمئة"];

interface Scale {
  name: string;
  dual: string;
  few: string;
}

const SCALES: Array<Scale | null> = [
  null,
  { name: "ألف", dual: "ألفان", few: "آلاف" },
  { name: "مليون", dual: "مليونان", few: "ملايين" },
  { name: "مليار", dual: "ملياران", few: "مليارات" },
  { name: "تريليون", dual: "تريليونان", few: "تريليونات" },
];

function under100(n: number, feminine: boolean): string {
  if (n === 0) return "";
  if (n < 10) return feminine ? ONES_FEM[n] : ONES[n];
  if (n === 10) return "عشرة";
  if (n < 20) return feminine ? TEENS_FEM[n - 10] : TEENS[n - 10];
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  if (ones === 0) return TENS[tens];
  return `${feminine ? ONES_FEM[ones] : ONES[ones]} و${TENS[tens]}`;
}

function under1000(n: number, feminine: boolean): string {
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  const parts: string[] = [];
  if (hundreds > 0) parts.push(HUNDREDS[hundreds]);
  if (rest > 0) parts.push(under100(rest, feminine));
  return parts.join(" و");
}

/** Spell an integer in Arabic words, e.g. 1235 -> "ألف ومئتان وخمسة وثلاثون". */
export function integerToArabicWords(value: number, feminine = false): string {
  if (!Number.isFinite(value)) throw new Error("value must be a finite number");
  let n = Math.trunc(Math.abs(value));
  if (n === 0) return "صفر";
  const groups: number[] = [];
  while (n > 0) {
    groups.push(n % 1000);
    n = Math.floor(n / 1000);
  }
  if (groups.length > SCALES.length) throw new Error("number is too large (max 999 trillion)");
  const parts: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const group = groups[i];
    if (group === 0) continue;
    if (i === 0) {
      parts.push(under1000(group, feminine));
      continue;
    }
    const scale = SCALES[i] as Scale;
    if (group === 1) parts.push(scale.name);
    else if (group === 2) parts.push(scale.dual);
    else if (group <= 10) parts.push(`${under1000(group, false)} ${scale.few}`);
    else parts.push(`${under1000(group, false)} ${scale.name}`);
  }
  return parts.join(" و");
}

export interface CurrencyWords {
  one: string;
  two: string;
  few: string;
  many: string;
}

export const EGP_WORDS: CurrencyWords = { one: "جنيه واحد", two: "جنيهان", few: "جنيهات", many: "جنيهاً" };
export const PIASTRE_WORDS: CurrencyWords = { one: "قرش واحد", two: "قرشان", few: "قروش", many: "قرشاً" };

function unitPhrase(amount: number, words: CurrencyWords): string {
  if (amount === 0) return "";
  if (amount === 1) return words.one;
  if (amount === 2) return words.two;
  const spelled = integerToArabicWords(amount);
  const unit = amount >= 3 && amount <= 10 ? words.few : words.many;
  return `${spelled} ${unit}`;
}

export interface AmountWordsOptions {
  currency?: "EGP" | "none";
  prefix?: boolean;
  suffix?: boolean;
  subUnit?: boolean;
}

/** Spell a money amount the way Egyptian invoices write it: "فقط ألف ومئتان وخمسة وثلاثون جنيهاً لا غير". */
export function amountToArabicWords(amount: number, options: AmountWordsOptions = {}): string {
  const o = { currency: "EGP" as "EGP" | "none", prefix: false, suffix: false, subUnit: true, ...options };
  if (!Number.isFinite(amount)) throw new Error("amount must be a finite number");
  const negative = amount < 0;
  const abs = Math.abs(amount);
  const whole = Math.floor(abs);
  const fraction = Math.round((abs - whole) * 100);

  const parts: string[] = [];
  if (o.currency === "EGP") {
    if (whole > 0) parts.push(unitPhrase(whole, EGP_WORDS));
    if (o.subUnit && fraction > 0) parts.push(unitPhrase(fraction, PIASTRE_WORDS));
    if (parts.length === 0) parts.push("صفر جنيهاً");
  } else {
    if (whole > 0) parts.push(integerToArabicWords(whole));
    if (o.subUnit && fraction > 0) parts.push(integerToArabicWords(fraction));
    if (parts.length === 0) parts.push("صفر");
  }
  let text = parts.join(" و");
  if (negative) text = `سالب ${text}`;
  if (o.prefix) text = `فقط ${text}`;
  if (o.suffix) text = `${text} لا غير`;
  return text;
}
