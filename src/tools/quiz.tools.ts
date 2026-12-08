import { parseQuizText, validateQuestions } from "../lib/quiz.js";
import { reqStr, type ToolDef } from "../lib/tools.js";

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
];
