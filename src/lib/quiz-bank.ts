/**
 * Exam-bank operations on top of the question shape: seeded shuffling, grading,
 * bank statistics, Markdown and GIFT export, sampling and Egyptian grade bands.
 */
import { arabicSearchKey } from "./arabic.js";
import { seededRandom, shuffleSeeded } from "./random.js";

export interface BankQuestion {
  id?: string;
  type?: string;
  question?: string;
  options?: unknown;
  answer?: unknown;
  explanation?: string;
  source?: { year?: number | string; session?: string; subject?: string; lesson?: string };
  difficulty?: string;
  tags?: unknown;
  [key: string]: unknown;
}

function asQuestions(input: unknown): BankQuestion[] {
  if (!Array.isArray(input)) throw new Error("questions must be an array of question objects");
  return input.map((item, index) => {
    if (item === null || typeof item !== "object" || Array.isArray(item)) throw new Error(`questions[${index}] must be an object`);
    return item as BankQuestion;
  });
}

function optionsOf(question: BankQuestion): string[] {
  return Array.isArray(question.options) ? question.options.map((o) => String(o)) : [];
}

export interface ShuffleResult {
  seed: string;
  questions: BankQuestion[];
  order: number[];
  optionsShuffled: number;
}

/**
 * Build an exam variant: shuffle the question order and/or each question's
 * options, remapping the stored answer index so the key stays correct. Seeded,
 * so a variant can be rebuilt exactly.
 */
export function shuffleQuiz(input: unknown, options: { seed?: string | number; shuffleQuestions?: boolean; shuffleOptions?: boolean } = {}): ShuffleResult {
  const questions = asQuestions(input);
  const seed = String(options.seed ?? Date.now());
  const random = seededRandom(seed);
  const order =
    options.shuffleQuestions === false
      ? questions.map((_, index) => index)
      : shuffleSeeded(questions.map((_, index) => index), random);
  const ordered = order.map((index) => questions[index]);
  let optionsShuffled = 0;

  const out = ordered.map((question) => {
    const copy: BankQuestion = { ...question };
    if (options.shuffleOptions === false) return copy;
    const list = optionsOf(question);
    if (question.type !== "mcq" || list.length < 2) return copy;
    const indices = list.map((_, index) => index);
    const shuffled = shuffleSeeded(indices, random);
    if (shuffled.some((value, index) => value !== index)) optionsShuffled++;
    copy.options = shuffled.map((index) => list[index]);
    const answer = question.answer;
    if (typeof answer === "number" && Number.isInteger(answer) && answer >= 0 && answer < list.length) {
      copy.answer = shuffled.indexOf(answer);
    }
    return copy;
  });

  return { seed, questions: out, order, optionsShuffled };
}

const LETTER_TO_INDEX: Record<string, number> = { a: 0, b: 1, c: 2, d: 3, e: 4, f: 5, "أ": 0, "ا": 0, "ب": 1, "ج": 2, "د": 3, "ه": 4, "و": 5 };
const TRUE_WORDS = new Set(["true", "صح", "صحيح", "نعم", "yes", "t"]);
const FALSE_WORDS = new Set(["false", "خطأ", "خطا", "غلط", "لا", "no", "f"]);

function matchTrueFalse(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const key = value.trim().toLowerCase();
    if (TRUE_WORDS.has(key)) return true;
    if (FALSE_WORDS.has(key)) return false;
  }
  return null;
}

function matchChoice(value: unknown, optionCount: number): number | null {
  if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value < optionCount) return value;
  if (typeof value === "string") {
    const trimmed = value.trim().toLowerCase();
    if (/^\d+$/.test(trimmed)) {
      const numeric = Number(trimmed);
      if (numeric >= 1 && numeric <= optionCount) return numeric - 1;
      if (numeric >= 0 && numeric < optionCount) return numeric;
    }
    const mapped = LETTER_TO_INDEX[trimmed];
    if (mapped !== undefined && mapped < optionCount) return mapped;
  }
  return null;
}

export interface GradedQuestion {
  number: number;
  type: string;
  status: "correct" | "incorrect" | "skipped" | "pending";
  given: unknown;
  expected: unknown;
}

export interface GradeResult {
  score: number;
  maxScore: number;
  percentage: number;
  graded: number;
  correct: number;
  incorrect: number;
  skipped: number;
  pending: number;
  results: GradedQuestion[];
}

/**
 * Grade a submission against the bank. Answers are positional (same order as
 * the questions) or objects with `number` (1-based) and `answer`. Short answers
 * are compared after Arabic folding, so hamza, ta-marbuta and Arabic-Indic
 * digits do not cost a student marks. Essays come back as pending.
 */
export function gradeQuiz(input: unknown, answers: unknown[]): GradeResult {
  const questions = asQuestions(input);
  if (!Array.isArray(answers)) throw new Error("answers must be an array");
  const positional = answers.filter((entry) => entry === null || typeof entry !== "object" || Array.isArray(entry));
  const keyed = new Map<number, unknown>();
  for (const entry of answers) {
    if (entry !== null && typeof entry === "object" && !Array.isArray(entry)) {
      const record = entry as { number?: unknown; answer?: unknown };
      if (typeof record.number === "number") keyed.set(record.number, record.answer);
    }
  }
  const useKeyed = keyed.size > 0 && positional.length === 0;

  const results: GradedQuestion[] = [];
  let correct = 0;
  let incorrect = 0;
  let skipped = 0;
  let pending = 0;
  let maxScore = 0;

  questions.forEach((question, index) => {
    const number = index + 1;
    const given = useKeyed ? keyed.get(number) : answers[index];
    const type = String(question.type ?? "mcq");
    const empty = given === undefined || given === null || (typeof given === "string" && given.trim() === "");

    if (type === "essay") {
      pending++;
      results.push({ number, type, status: "pending", given: given ?? null, expected: question.answer ?? null });
      return;
    }
    maxScore++;
    if (empty) {
      skipped++;
      results.push({ number, type, status: "skipped", given: given ?? null, expected: question.answer ?? null });
      return;
    }
    let ok = false;
    if (type === "mcq") {
      const list = optionsOf(question);
      const expectedIndex = matchChoice(question.answer, list.length);
      const givenIndex = matchChoice(given, list.length);
      ok = expectedIndex !== null && givenIndex !== null && expectedIndex === givenIndex;
    } else if (type === "true_false") {
      const expected = matchTrueFalse(question.answer);
      const actual = matchTrueFalse(given);
      ok = expected !== null && actual !== null && expected === actual;
    } else {
      const expectedText = String(question.answer ?? "");
      const accepted = expectedText.split("|").map((part) => arabicSearchKey(part));
      ok = accepted.includes(arabicSearchKey(String(given)));
    }
    if (ok) correct++;
    else incorrect++;
    results.push({ number, type, status: ok ? "correct" : "incorrect", given, expected: question.answer ?? null });
  });

  return {
    score: correct,
    maxScore,
    percentage: maxScore === 0 ? 0 : Math.round((correct / maxScore) * 1000) / 10,
    graded: correct + incorrect,
    correct,
    incorrect,
    skipped,
    pending,
    results,
  };
}

export interface BankStats {
  total: number;
  byType: Record<string, number>;
  byDifficulty: Record<string, number>;
  byYear: Record<string, number>;
  missingExplanation: number;
  missingSource: number;
  duplicateGroups: Array<{ key: string; indices: number[]; question: string }>;
  answerPositions: Record<string, number>;
  averageOptions: number;
}

/** Health check for a question bank: coverage, gaps and near-duplicate questions. */
export function quizBankStats(input: unknown): BankStats {
  const questions = asQuestions(input);
  const byType: Record<string, number> = {};
  const byDifficulty: Record<string, number> = {};
  const byYear: Record<string, number> = {};
  const answerPositions: Record<string, number> = {};
  const groups = new Map<string, number[]>();
  let missingExplanation = 0;
  let missingSource = 0;
  let optionTotal = 0;
  let optionQuestions = 0;

  questions.forEach((question, index) => {
    const type = String(question.type ?? "unknown");
    byType[type] = (byType[type] ?? 0) + 1;
    const difficulty = String(question.difficulty ?? "unset");
    byDifficulty[difficulty] = (byDifficulty[difficulty] ?? 0) + 1;
    const year = question.source?.year;
    if (year === undefined) byYear.unset = (byYear.unset ?? 0) + 1;
    else byYear[String(year)] = (byYear[String(year)] ?? 0) + 1;
    if (question.explanation === undefined) missingExplanation++;
    if (question.source === undefined) missingSource++;
    const list = optionsOf(question);
    if (type === "mcq" && list.length > 0) {
      optionTotal += list.length;
      optionQuestions++;
      if (typeof question.answer === "number") {
        const position = String(question.answer);
        answerPositions[position] = (answerPositions[position] ?? 0) + 1;
      }
    }
    const key = arabicSearchKey(String(question.question ?? ""));
    if (key !== "") {
      const bucket = groups.get(key);
      if (bucket) bucket.push(index);
      else groups.set(key, [index]);
    }
  });

  const duplicateGroups = [...groups.entries()]
    .filter(([, indices]) => indices.length > 1)
    .map(([key, indices]) => ({ key, indices, question: String(questions[indices[0]].question ?? "") }));

  return {
    total: questions.length,
    byType,
    byDifficulty,
    byYear,
    missingExplanation,
    missingSource,
    duplicateGroups,
    answerPositions,
    averageOptions: optionQuestions === 0 ? 0 : Math.round((optionTotal / optionQuestions) * 10) / 10,
  };
}

const ARABIC_LETTERS = ["أ", "ب", "ج", "د", "هـ", "و"];

/** Render a question bank as a printable Markdown paper, with an optional key. */
export function quizToMarkdown(input: unknown, options: { title?: string; includeAnswerKey?: boolean; includeExplanations?: boolean } = {}): { markdown: string; count: number } {
  const questions = asQuestions(input);
  const title = options.title ?? "امتحان";
  const lines: string[] = [`# ${title}`, ""];
  const key: string[] = [];

  questions.forEach((question, index) => {
    const number = index + 1;
    lines.push(`**${number}.** ${String(question.question ?? "").trim()}`);
    lines.push("");
    const type = String(question.type ?? "mcq");
    if (type === "mcq") {
      optionsOf(question).forEach((option, optionIndex) => {
        lines.push(`${ARABIC_LETTERS[optionIndex] ?? String(optionIndex + 1)}) ${option}`);
      });
      const answer = typeof question.answer === "number" ? ARABIC_LETTERS[question.answer] ?? String(question.answer + 1) : String(question.answer ?? "");
      key.push(`${number}. ${answer}`);
    } else if (type === "true_false") {
      lines.push("صح / خطأ");
      key.push(`${number}. ${question.answer === true ? "صح" : "خطأ"}`);
    } else {
      lines.push(type === "essay" ? "(سؤال مقالي)" : "(إجابة قصيرة)");
      key.push(`${number}. ${String(question.answer ?? "")}`);
    }
    lines.push("");
  });

  if (options.includeAnswerKey) {
    lines.push("---", "", "## نموذج الإجابة", "", ...key, "");
  }
  if (options.includeExplanations) {
    lines.push("## الشرح", "");
    questions.forEach((question, index) => {
      if (question.explanation) lines.push(`**${index + 1}.** ${question.explanation}`, "");
    });
  }
  return { markdown: lines.join("\n").trimEnd(), count: questions.length };
}

function giftEscape(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/~/g, "\\~").replace(/=/g, "\\=").replace(/#/g, "\\#").replace(/\{/g, "\\{").replace(/\}/g, "\\}").replace(/:/g, "\\:");
}

/** Export a bank in Moodle GIFT format (multiple choice, true/false, short answer, essay). */
export function quizToGift(input: unknown, options: { category?: string } = {}): { gift: string; count: number } {
  const questions = asQuestions(input);
  const blocks: string[] = [];
  if (options.category) blocks.push(`$CATEGORY: ${options.category}`, "");

  questions.forEach((question, index) => {
    const name = `q${index + 1}`;
    const text = giftEscape(String(question.question ?? "").trim());
    const type = String(question.type ?? "mcq");
    if (type === "mcq") {
      const list = optionsOf(question);
      const answerIndex = typeof question.answer === "number" ? question.answer : -1;
      const body = list
        .map((option, optionIndex) => `${optionIndex === answerIndex ? "=" : "~"}${giftEscape(option)}`)
        .join(" ");
      blocks.push(`::${name}::${text} { ${body} }`, "");
    } else if (type === "true_false") {
      blocks.push(`::${name}::${text} {${question.answer === true ? "TRUE" : "FALSE"}}`, "");
    } else if (type === "short_answer") {
      const accepted = String(question.answer ?? "").split("|").map((part) => `=${giftEscape(part.trim())}`);
      blocks.push(`::${name}::${text} { ${accepted.join(" ")} }`, "");
    } else {
      blocks.push(`::${name}::${text} {}`, "");
    }
  });
  return { gift: blocks.join("\n").trimEnd(), count: questions.length };
}

export interface SampleResult {
  seed: string;
  questions: BankQuestion[];
  count: number;
  requested: number;
  strata: Record<string, number>;
}

/**
 * Draw a reproducible subset of a bank, optionally spread evenly across a field
 * such as difficulty or type, so a quick quiz is not all easy questions.
 */
export function sampleQuiz(input: unknown, options: { count: number; seed?: string | number; stratifyBy?: "difficulty" | "type" | "none" }): SampleResult {
  const questions = asQuestions(input);
  const requested = Math.floor(options.count);
  if (!Number.isFinite(requested) || requested < 1) throw new Error("count must be at least 1");
  const seed = String(options.seed ?? Date.now());
  const random = seededRandom(seed);
  const stratifyBy = options.stratifyBy ?? "none";

  let picked: BankQuestion[];
  const strata: Record<string, number> = {};
  if (stratifyBy === "none") {
    picked = shuffleSeeded(questions, random).slice(0, requested);
    for (const question of picked) {
      const key = String(question.type ?? "unknown");
      strata[key] = (strata[key] ?? 0) + 1;
    }
  } else {
    const buckets = new Map<string, BankQuestion[]>();
    for (const question of questions) {
      const key = String((stratifyBy === "type" ? question.type : question.difficulty) ?? "unset");
      const bucket = buckets.get(key);
      if (bucket) bucket.push(question);
      else buckets.set(key, [question]);
    }
    const shuffled = [...buckets.entries()].map(([key, list]) => [key, shuffleSeeded(list, random)] as [string, BankQuestion[]]);
    picked = [];
    let round = 0;
    while (picked.length < Math.min(requested, questions.length) && round < 10000) {
      let added = false;
      for (const [, list] of shuffled) {
        if (picked.length >= Math.min(requested, questions.length)) break;
        const next = list[round];
        if (next) {
          picked.push(next);
          added = true;
        }
      }
      if (!added) break;
      round++;
    }
    picked = shuffleSeeded(picked, random);
    for (const question of picked) {
      const key = String((stratifyBy === "type" ? question.type : question.difficulty) ?? "unset");
      strata[key] = (strata[key] ?? 0) + 1;
    }
  }

  return { seed, questions: picked, count: picked.length, requested, strata };
}

export interface GradeBand {
  percentage: number;
  band: string;
  bandAr: string;
  bandEn: string;
  passed: boolean;
  gpaApprox: number;
}

/**
 * Map a percentage to the Egyptian university grading bands: ممتاز from 85,
 * جيد جداً from 75, جيد from 65, مقبول from 50, راسب below that.
 */
export function egyptianGrade(percentage: number): GradeBand {
  if (!Number.isFinite(percentage)) throw new Error("percentage must be a number");
  const value = Math.round(percentage * 100) / 100;
  if (value < 0 || value > 100) throw new Error("percentage must be between 0 and 100");
  let band = "راسب";
  let bandEn = "Fail";
  let gpaApprox = 0;
  if (value >= 85) {
    band = "ممتاز";
    bandEn = "Excellent";
    gpaApprox = 4;
  } else if (value >= 75) {
    band = "جيد جداً";
    bandEn = "Very good";
    gpaApprox = 3.3;
  } else if (value >= 65) {
    band = "جيد";
    bandEn = "Good";
    gpaApprox = 2.7;
  } else if (value >= 50) {
    band = "مقبول";
    bandEn = "Pass";
    gpaApprox = 2;
  }
  return { percentage: value, band, bandAr: band, bandEn, passed: value >= 50, gpaApprox };
}
