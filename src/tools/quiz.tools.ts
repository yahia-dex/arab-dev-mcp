import { parseQuizText, validateQuestions } from "../lib/quiz.js";
import { egyptianGrade, gradeQuiz, quizBankStats, quizToGift, quizToMarkdown, sampleQuiz, shuffleQuiz } from "../lib/quiz-bank.js";
import { boolArg, numArg, optStr, reqStr, type ToolDef } from "../lib/tools.js";

export const quizTools: ToolDef[] = [
  {
    name: "quiz_validate",
    title: "Validate exam questions",
    description:
      "Validate one exam question or an array against the exam-bank shape (mcq, true_false, short_answer, essay). Returns errors with exact paths (answer index out of range, duplicate options, bad source year) plus warnings for missing explanations and sources.",
    inputSchema: {
      type: "object",
      properties: {
        questions: { type: "any", description: "A question object or an array of question objects" },
      },
      required: ["questions"],
    },
    run: (args) => validateQuestions(args.questions),
  },
  {
    name: "quiz_parse_text",
    title: "Parse exam text into questions",
    description:
      "Turn pasted exam text into structured questions: numbered questions with أ) ب) ج) د) options and an \"الإجابة:\" line become {number, type, question, options, answer}. Unrecognised lines come back separately so nothing is silently dropped.",
    inputSchema: {
      type: "object",
      properties: { text: { type: "string", description: "Raw exam text" } },
      required: ["text"],
    },
    run: (args) => {
      const parsed = parseQuizText(reqStr(args, "text"));
      return { count: parsed.questions.length, ...parsed };
    },
  },
  {
    name: "quiz_shuffle",
    title: "Build an exam variant",
    description:
      "Shuffle questions and/or each question's options with a seed and remap the answer index, so every variant has a correct key. The same seed rebuilds the same paper, which is what makes two print runs comparable.",
    inputSchema: {
      type: "object",
      properties: {
        questions: { type: "any", description: "Array of question objects" },
        seed: { type: "string", description: "Seed; omit for a fresh variant" },
        shuffleQuestions: { type: "boolean", description: "Shuffle question order (default true)", default: true },
        shuffleOptions: { type: "boolean", description: "Shuffle mcq options and remap the answer (default true)", default: true },
      },
      required: ["questions"],
    },
    run: (args) =>
      shuffleQuiz(args.questions, {
        ...(optStr(args, "seed") ? { seed: optStr(args, "seed") as string } : {}),
        shuffleQuestions: boolArg(args, "shuffleQuestions", true),
        shuffleOptions: boolArg(args, "shuffleOptions", true),
      }),
  },
  {
    name: "quiz_grade",
    title: "Grade a submission",
    description:
      "Grade answers against the bank: mcq by index or letter (أ ب ج د), true/false by boolean or صح/خطأ, short answers after Arabic folding so hamza and ta-marbuta do not cost marks, essays as pending. Returns per-question results and the percentage.",
    inputSchema: {
      type: "object",
      properties: {
        questions: { type: "any", description: "Array of question objects with answers" },
        answers: { type: "any", description: "Answers in question order, or objects of {number, answer}" },
      },
      required: ["questions", "answers"],
    },
    run: (args) => {
      if (!Array.isArray(args.answers)) throw new Error("answers must be an array");
      return gradeQuiz(args.questions, args.answers);
    },
  },
  {
    name: "quiz_stats",
    title: "Question bank health",
    description:
      "Report a bank's coverage and gaps: counts by type, difficulty and source year, mcq answer-position balance, missing explanations or sources, and groups of duplicate questions found after Arabic folding.",
    inputSchema: {
      type: "object",
      properties: { questions: { type: "any", description: "Array of question objects" } },
      required: ["questions"],
    },
    run: (args) => quizBankStats(args.questions),
  },
  {
    name: "quiz_export_markdown",
    title: "Export a paper as Markdown",
    description:
      "Render a question bank as a printable Markdown paper with Arabic option letters (أ) ب) ج) د), an optional answer key and an optional explanations section.",
    inputSchema: {
      type: "object",
      properties: {
        questions: { type: "any", description: "Array of question objects" },
        title: { type: "string", description: "Paper title, default \"امتحان\"", default: "امتحان" },
        includeAnswerKey: { type: "boolean", description: "Append the answer key", default: false },
        includeExplanations: { type: "boolean", description: "Append the explanations", default: false },
      },
      required: ["questions"],
    },
    run: (args) =>
      quizToMarkdown(args.questions, {
        title: optStr(args, "title") ?? "امتحان",
        includeAnswerKey: boolArg(args, "includeAnswerKey", false),
        includeExplanations: boolArg(args, "includeExplanations", false),
      }),
  },
  {
    name: "quiz_export_gift",
    title: "Export Moodle GIFT",
    description:
      "Export a bank in Moodle's GIFT format: multiple choice with =correct ~wrong markers, TRUE/FALSE, short-answer alternatives and essay placeholders, with the special characters escaped.",
    inputSchema: {
      type: "object",
      properties: {
        questions: { type: "any", description: "Array of question objects" },
        category: { type: "string", description: "Optional $CATEGORY header, e.g. \"ثانوية عامة/رياضيات\"" },
      },
      required: ["questions"],
    },
    run: (args) => quizToGift(args.questions, { ...(optStr(args, "category") ? { category: optStr(args, "category") as string } : {}) }),
  },
  {
    name: "quiz_sample",
    title: "Sample questions",
    description:
      "Draw a reproducible subset of a bank, optionally spread evenly across difficulty or type so a quick quiz is not all easy questions. Returns the seed so the same set can be rebuilt.",
    inputSchema: {
      type: "object",
      properties: {
        questions: { type: "any", description: "Array of question objects" },
        count: { type: "integer", description: "How many questions to draw", minimum: 1 },
        seed: { type: "string", description: "Seed; omit for a fresh draw" },
        stratifyBy: { type: "string", enum: ["none", "difficulty", "type"], description: "Spread the draw across this field (default none)", default: "none" },
      },
      required: ["questions", "count"],
    },
    run: (args) =>
      sampleQuiz(args.questions, {
        count: numArg(args, "count", Number.NaN),
        ...(optStr(args, "seed") ? { seed: optStr(args, "seed") as string } : {}),
        stratifyBy: (optStr(args, "stratifyBy") as "none" | "difficulty" | "type" | undefined) ?? "none",
      }),
  },
  {
    name: "eg_grade_scale",
    title: "Egyptian grade band",
    description:
      "Turn a percentage into the Egyptian grading band students and parents recognise: ممتاز from 85, جيد جداً from 75, جيد from 65, مقبول from 50, راسب below, with the English label and a pass flag.",
    inputSchema: {
      type: "object",
      properties: { percentage: { type: "number", description: "Score as a percentage, 0-100", minimum: 0, maximum: 100 } },
      required: ["percentage"],
    },
    run: (args) => egyptianGrade(numArg(args, "percentage", Number.NaN)),
  },
];
