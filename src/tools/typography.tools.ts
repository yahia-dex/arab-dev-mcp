import { arabicLorem, isolateBidiRuns, justifyKashida, mirrorBrackets, truncateArabic, wrapArabicText } from "../lib/typography.js";
import { boolArg, numArg, optStr, reqStr, type ToolDef } from "../lib/tools.js";

export const typographyTools: ToolDef[] = [
  {
    name: "arabic_wrap",
    title: "Wrap Arabic text",
    description:
      "Wrap Arabic or mixed text to a maximum line width, breaking at spaces, keeping trailing Arabic punctuation with its word, and splitting only words that are longer than the whole line. Returns the lines and their widths so a layout can be checked before rendering.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Text to wrap; explicit newlines are kept as paragraph breaks" },
        width: { type: "integer", description: "Maximum characters per line, default 60", minimum: 8, maximum: 400, default: 60 },
        breakLongWords: { type: "boolean", description: "Split words longer than the width instead of overflowing (default true)" },
      },
      required: ["text"],
    },
    run: (args) => wrapArabicText(reqStr(args, "text"), { width: numArg(args, "width", 60), breakLongWords: boolArg(args, "breakLongWords", true) }),
  },
  {
    name: "arabic_kashida",
    title: "Kashida justification",
    description:
      "Justify a short Arabic line the way Arabic typesetting does it: insert tatweel (kashida) after letters that connect forward, spread evenly across the line instead of stretching one word. Says why it stopped when the target cannot be reached.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "The line to justify" },
        targetLength: { type: "integer", description: "Length the line should reach, in characters", minimum: 1, maximum: 1000 },
        maxPerPosition: { type: "integer", description: "Maximum kashida inserts at one position, default 1", minimum: 1, maximum: 10, default: 1 },
      },
      required: ["text", "targetLength"],
    },
    run: (args) => justifyKashida(reqStr(args, "text"), { targetLength: numArg(args, "targetLength", Number.NaN), maxPerPosition: numArg(args, "maxPerPosition", 1) }),
  },
  {
    name: "arabic_truncate",
    title: "Truncate Arabic text",
    description:
      "Shorten Arabic text to a maximum length with an ellipsis, cutting on a word boundary and dropping trailing punctuation so the result never ends in \"، …\". Reports whether anything was cut and the original length.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Text to shorten" },
        maxLength: { type: "integer", description: "Maximum length including the ellipsis", minimum: 2, maximum: 5000 },
        ellipsis: { type: "string", description: "Ellipsis string, default \"…\"", default: "…" },
        mode: { type: "string", enum: ["word", "char"], description: "Cut on a word boundary (default) or mid-word", default: "word" },
      },
      required: ["text", "maxLength"],
    },
    run: (args) =>
      truncateArabic(reqStr(args, "text"), {
        maxLength: numArg(args, "maxLength", Number.NaN),
        ellipsis: optStr(args, "ellipsis") ?? "…",
        mode: (optStr(args, "mode") as "word" | "char" | undefined) ?? "word",
      }),
  },
  {
    name: "arabic_mirror",
    title: "Mirror brackets for RTL",
    description:
      "Mirror brackets, guillemets, angle brackets and arrows so a string reads correctly when it is placed in a right-to-left context, e.g. \"(مرحبا)\" becoming the visual order Arabic typography expects.",
    inputSchema: {
      type: "object",
      properties: { text: { type: "string", description: "Text to mirror" } },
      required: ["text"],
    },
    run: (args) => mirrorBrackets(reqStr(args, "text")),
  },
  {
    name: "arabic_bidi_isolate",
    title: "Isolate Latin runs in Arabic text",
    description:
      "Wrap Latin words and numbers inside Arabic text in Unicode bidi isolates (U+2066..U+2069 or FSI), so a mixed line such as \"سعر iPhone 15 برو\" renders in the order it was written instead of jumping around. The fix bidi_inspect tells you to apply.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Mixed Arabic/Latin text" },
        kind: { type: "string", enum: ["lri", "fsi"], description: "LRI (default, force LTR) or FSI (first-strong)", default: "lri" },
      },
      required: ["text"],
    },
    run: (args) => isolateBidiRuns(reqStr(args, "text"), { kind: (optStr(args, "kind") as "lri" | "fsi" | undefined) ?? "lri" }),
  },
  {
    name: "arabic_lorem",
    title: "Arabic placeholder text",
    description:
      "Generate Arabic placeholder text for RTL layouts, mockups and screenshots. Seeded, so the same seed always gives the same block, and the sentences use Arabic connectors rather than translated lorem ipsum.",
    inputSchema: {
      type: "object",
      properties: {
        paragraphs: { type: "integer", description: "Number of paragraphs (1-20, default 1)", minimum: 1, maximum: 20, default: 1 },
        sentencesPerParagraph: { type: "integer", description: "Sentences per paragraph (1-12, default 4)", minimum: 1, maximum: 12, default: 4 },
        wordsPerSentence: { type: "integer", description: "Words per sentence; omit for a seeded 7-14" },
        seed: { type: "string", description: "Seed for reproducible text, default \"arab-dev-mcp\"", default: "arab-dev-mcp" },
      },
    },
    run: (args) =>
      arabicLorem({
        paragraphs: numArg(args, "paragraphs", 1),
        sentencesPerParagraph: numArg(args, "sentencesPerParagraph", 4),
        seed: optStr(args, "seed") ?? "arab-dev-mcp",
        ...(typeof args.wordsPerSentence === "number" ? { wordsPerSentence: numArg(args, "wordsPerSentence", 10) } : {}),
      }),
  },
];
