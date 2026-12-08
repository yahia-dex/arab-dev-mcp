/** Validation and parsing for exam-bank questions (the shape ذاكر stores). */

export type QuestionType = "mcq" | "true_false" | "short_answer" | "essay";

export interface QuestionInput {
  id?: string;
  type?: string;
  question?: string;
  options?: unknown;
  answer?: unknown;
  explanation?: string;
  source?: { year?: number | string; session?: string; paper?: string; page?: number | string; lesson?: string; subject?: string };
  difficulty?: string;
  tags?: unknown;
}

export interface Issue {
  path: string;
  code: string;
  message: string;
}

export interface ValidateResult {
  valid: boolean;
  errors: Issue[];
  warnings: Issue[];
  stats: { total: number; byType: Record<string, number> };
}

const TYPES: QuestionType[] = ["mcq", "true_false", "short_answer", "essay"];

/** Validate one question or an array of questions against the exam-bank shape. */
export function validateQuestions(input: unknown): ValidateResult {
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  const stats = { total: 0, byType: {} as Record<string, number> };
  if (input === null || typeof input !== "object") {
    return { valid: false, errors: [{ path: "$", code: "not_an_object", message: "input must be a question object or an array of them" }], warnings, stats };
  }
  const list: unknown[] = Array.isArray(input) ? input : [input];
  if (list.length === 0) errors.push({ path: "$", code: "empty", message: "no questions given" });

  list.forEach((item, index) => {
    const base = Array.isArray(input) ? `$[${index}]` : "$";
    if (item === null || typeof item !== "object") {
      errors.push({ path: base, code: "not_an_object", message: "question must be an object" });
      return;
    }
    const q = item as QuestionInput;
    stats.total++;
    const type = typeof q.type === "string" ? q.type : "";
    if (!type) errors.push({ path: `${base}.type`, code: "required", message: "type is required (mcq, true_false, short_answer or essay)" });
    else if (!TYPES.includes(type as QuestionType)) errors.push({ path: `${base}.type`, code: "unknown_type", message: `unknown type "${type}"` });
    else stats.byType[type] = (stats.byType[type] ?? 0) + 1;

    if (typeof q.question !== "string" || q.question.trim().length < 5) {
      errors.push({ path: `${base}.question`, code: "too_short", message: "question text is required and must be at least 5 characters" });
    }

    if (type === "mcq") {
      if (!Array.isArray(q.options)) {
        errors.push({ path: `${base}.options`, code: "required", message: "mcq questions need an options array" });
      } else {
        const options = q.options as unknown[];
        if (options.length < 2) errors.push({ path: `${base}.options`, code: "too_few_options", message: "mcq needs at least 2 options" });
        if (options.length > 6) warnings.push({ path: `${base}.options`, code: "many_options", message: "more than 6 options is unusual" });
        const seen = new Map<string, number>();
        options.forEach((opt, i) => {
          if (typeof opt !== "string" || opt.trim() === "") {
            errors.push({ path: `${base}.options[${i}]`, code: "empty_option", message: "option must be a non-empty string" });
            return;
          }
          const key = opt.trim();
          if (seen.has(key)) {
            errors.push({ path: `${base}.options[${i}]`, code: "duplicate_option", message: `duplicate of options[${seen.get(key)}]` });
          } else seen.set(key, i);
        });
        if (typeof q.answer !== "number" || !Number.isInteger(q.answer)) {
          errors.push({ path: `${base}.answer`, code: "answer_must_be_index", message: "mcq answer must be the zero-based index of the correct option" });
        } else if (q.answer < 0 || q.answer >= options.length) {
          errors.push({ path: `${base}.answer`, code: "answer_out_of_range", message: `answer index ${q.answer} is outside options[0..${options.length - 1}]` });
        }
      }
    } else if (type === "true_false") {
      if (typeof q.answer !== "boolean") {
        errors.push({ path: `${base}.answer`, code: "answer_must_be_boolean", message: "true_false answer must be true or false" });
      }
    } else if (type === "short_answer" || type === "essay") {
      if (typeof q.answer !== "string" || q.answer.trim() === "") {
        errors.push({ path: `${base}.answer`, code: "required", message: "answer text is required" });
      }
      if (type === "essay" && typeof q.answer === "string" && q.answer.trim().length < 40) {
        warnings.push({ path: `${base}.answer`, code: "short_model_answer", message: "essay model answers are usually longer" });
      }
    }

    if (q.explanation === undefined) {
      warnings.push({ path: `${base}.explanation`, code: "missing_explanation", message: "students learn from the explanation; add one" });
    } else if (typeof q.explanation !== "string") {
      errors.push({ path: `${base}.explanation`, code: "type", message: "explanation must be a string" });
    }

    if (q.source === undefined) {
      warnings.push({ path: `${base}.source`, code: "missing_source", message: "no exam source; the app cannot say which exam this came from" });
    } else if (typeof q.source !== "object" || q.source === null) {
      errors.push({ path: `${base}.source`, code: "type", message: "source must be an object" });
    } else {
      const year = (q.source as { year?: unknown }).year;
      if (year !== undefined) {
        const yearNumber = Number(year);
        if (!Number.isInteger(yearNumber) || yearNumber < 1990 || yearNumber > 2100) {
          errors.push({ path: `${base}.source.year`, code: "invalid_year", message: "source.year must be a 4-digit year" });
        }
      }
    }

    if (q.difficulty !== undefined && !["easy", "medium", "hard"].includes(String(q.difficulty))) {
      errors.push({ path: `${base}.difficulty`, code: "invalid_difficulty", message: "difficulty must be easy, medium or hard" });
    }
  });

  return { valid: errors.length === 0, errors, warnings, stats };
}

export interface ParsedQuiz {
  questions: Array<{ number: number | null; type: QuestionType; question: string; options: string[]; answer: string | null }>;
  unparsed: string[];
}

const OPTION_LINE = /^\s*(?:[(\[]\s*([أ-يa-dA-D])\s*[)\]]|([أ-يa-dA-D])\s*[)\-.])\s*(.+)$/;
const QUESTION_LINE = /^\s*(?:س\s*\d*|[(\[]?\s*(\d{1,3})\s*[).\-]\s*)(.+)$/;
const ANSWER_LINE = /^\s*(?:الإجابة|الجواب|answer)\s*[:：]?\s*(.+)$/i;

/** Parse pasted exam text into structured questions (numbering + أ) ب) ج) د) options + answer line). */
export function parseQuizText(text: string): ParsedQuiz {
  const questions: ParsedQuiz["questions"] = [];
  const unparsed: string[] = [];
  let current: ParsedQuiz["questions"][number] | null = null;

  const flush = (): void => {
    if (current && current.question.length >= 5) questions.push(current);
    else if (current) unparsed.push(current.question);
    current = null;
  };

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === "") continue;
    const answer = ANSWER_LINE.exec(line);
    if (answer && current) {
      current.answer = answer[1].trim();
      continue;
    }
    const option = OPTION_LINE.exec(line);
    if (option && current) {
      current.options.push(option[3].trim());
      continue;
    }
    const question = QUESTION_LINE.exec(line);
    if (question) {
      flush();
      current = { number: Number(question[1]), type: "mcq", question: question[2].trim(), options: [], answer: null };
      continue;
    }
    if (current && current.options.length === 0) {
      current.question = `${current.question} ${line}`.trim();
    } else {
      unparsed.push(line);
    }
  }
  flush();
  for (const q of questions) {
    if (q.options.length < 2) q.type = "short_answer";
  }
  return { questions, unparsed };
}
