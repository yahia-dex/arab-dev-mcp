import {
  arabicSearchKey,
  cleanPdfText,
  hasArabic,
  inspectBidi,
  normalizeArabic,
  slugifyArabic,
  sortArabic,
  textStats,
  toArabicDigits,
  toAsciiDigits,
} from "../lib/arabic.js";
import type { NormalizeOptions } from "../lib/arabic.js";
import { arabicOrdinal, arabicPlural, arabicStopwords, toArabizi } from "../lib/arabic-words.js";
import { dedupeArabic, fixKeyboardLayout } from "../lib/arabic-keys.js";
import { boolArg, numArg, optStr, reqStr, strArray, type ToolDef } from "../lib/tools.js";

export const arabicTools: ToolDef[] = [
  {
    name: "arabic_slugify",
    title: "Arabic slug",
    description:
      "Turn Arabic text into an ASCII URL/file slug (\"مراجعة رياضيات\" -> \"mragaa-riyadiyat\"). Egyptian-friendly transliteration (ج -> g by default), length cap on word boundaries.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Arabic (or mixed) text to slugify" },
        separator: { type: "string", description: "Separator between words, default \"-\"", default: "-" },
        maxLength: { type: "integer", description: "Maximum slug length, default 80", minimum: 1, maximum: 300, default: 80 },
        ja: { type: "string", enum: ["g", "j"], description: "How to transliterate ج: \"g\" (Egyptian, default) or \"j\"", default: "g" },
        keepArabic: { type: "boolean", description: "Keep Arabic letters instead of transliterating them", default: false },
      },
      required: ["text"],
    },
    run: (args) => {
      const text = reqStr(args, "text");
      const slug = slugifyArabic(text, {
        separator: optStr(args, "separator") ?? "-",
        maxLength: numArg(args, "maxLength", 80),
        ja: (optStr(args, "ja") as "g" | "j" | undefined) ?? "g",
        keepArabic: boolArg(args, "keepArabic", false),
      });
      return { slug, length: slug.length, hasArabic: hasArabic(text) };
    },
  },
  {
    name: "arabic_normalize",
    title: "Normalize Arabic text",
    description:
      "Normalize Arabic for comparison or storage: strip harakat/tatweel, unify أإآ->ا and ى->ي, optional ة->ه, unify punctuation, convert digits to ASCII or Arabic-Indic.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Text to normalize" },
        harakat: { type: "boolean", description: "Remove diacritics (default true)" },
        tatweel: { type: "boolean", description: "Remove kashida/tatweel (default true)" },
        alef: { type: "boolean", description: "Unify alef forms to bare alef (default true)" },
        ya: { type: "boolean", description: "Convert alef maqsura ى to ي (default true)" },
        taMarbuta: { type: "boolean", description: "Convert ة to ه (default false)" },
        hamza: { type: "boolean", description: "Fold ؤ/ئ/ء (default false)" },
        punctuation: { type: "boolean", description: "Convert ، ؛ ؟ to , ; ? (default false)" },
        digits: { type: "string", enum: ["keep", "ascii", "arabic"], description: "Digit conversion, default keep", default: "keep" },
      },
      required: ["text"],
    },
    run: (args) => {
      const text = reqStr(args, "text");
      const options: NormalizeOptions = {};
      for (const key of ["harakat", "tatweel", "alef", "ya", "taMarbuta", "hamza", "punctuation"] as const) {
        const value = args[key];
        if (typeof value === "boolean") options[key] = value;
      }
      const digits = optStr(args, "digits");
      if (digits === "ascii" || digits === "arabic" || digits === "keep") options.digits = digits;
      const normalized = normalizeArabic(text, options);
      return { text: normalized, changed: normalized !== text, lengthBefore: text.length, lengthAfter: normalized.length };
    },
  },
  {
    name: "arabic_pdf_clean",
    title: "Clean PDF-extracted Arabic text",
    description:
      "Repair Arabic text copied out of a PDF: joins lines broken mid-sentence, drops page-number lines, fixes mirrored brackets when a line is unbalanced, removes zero-width and bidi controls, collapses spacing. Returns the text plus a stats report.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Raw extracted text" },
        joinLines: { type: "boolean", description: "Join lines broken mid-sentence (default true)" },
        removePageNumbers: { type: "boolean", description: "Drop lines that are only a page number (default true)" },
        fixMirroredBrackets: { type: "boolean", description: "Swap unbalanced brackets in Arabic lines (default true)" },
        keepLineBreaks: { type: "boolean", description: "Keep paragraph breaks instead of flattening (default true)" },
      },
      required: ["text"],
    },
    run: (args) => {
      const text = reqStr(args, "text");
      return cleanPdfText(text, {
        joinLines: boolArg(args, "joinLines", true),
        removePageNumbers: boolArg(args, "removePageNumbers", true),
        fixMirroredBrackets: boolArg(args, "fixMirroredBrackets", true),
        keepLineBreaks: boolArg(args, "keepLineBreaks", true),
      });
    },
  },
  {
    name: "arabic_digits",
    title: "Arabic-Indic digit conversion",
    description: "Convert digits between ASCII, Arabic-Indic (٠١٢) and Eastern Arabic-Indic (۰۱۲), or just report which systems a string uses.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Text containing digits" },
        direction: { type: "string", enum: ["to_ascii", "to_arabic", "to_eastern", "detect"], description: "What to do (default detect)", default: "detect" },
      },
      required: ["text"],
    },
    run: (args) => {
      const text = reqStr(args, "text");
      const direction = optStr(args, "direction") ?? "detect";
      const detected = {
        ascii: (text.match(/[0-9]/g) ?? []).length,
        arabicIndic: (text.match(/[٠-٩]/g) ?? []).length,
        easternArabicIndic: (text.match(/[۰-۹]/g) ?? []).length,
      };
      const converted =
        direction === "to_ascii"
          ? toAsciiDigits(text)
          : direction === "to_arabic"
            ? toArabicDigits(text)
            : direction === "to_eastern"
              ? toArabicDigits(text, "eastern")
              : text;
      return { text: converted, direction, detected };
    },
  },
  {
    name: "arabic_text_stats",
    title: "Arabic text statistics",
    description: "Word, sentence and paragraph counts, unique words, Arabic/Latin ratio, longest word, most frequent words (Arabic stopwords filtered) and an Arabic reading-time estimate.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Text to measure" },
        topWords: { type: "integer", description: "How many frequent words to return (default 5)", minimum: 0, maximum: 50, default: 5 },
        ignoreStopwords: { type: "boolean", description: "Skip common Arabic stopwords in the frequency list (default true)" },
      },
      required: ["text"],
    },
    run: (args) =>
      textStats(reqStr(args, "text"), {
        topWords: numArg(args, "topWords", 5),
        ignoreStopwords: boolArg(args, "ignoreStopwords", true),
      }),
  },
  {
    name: "arabic_search_key",
    title: "Arabic search key",
    description: "Fold Arabic text into a comparison key for search and matching: diacritics removed, alef/ya/ta-marbuta unified, punctuation dropped, lowercased. Returns the key and its tokens.",
    inputSchema: {
      type: "object",
      properties: { text: { type: "string", description: "Text to fold" } },
      required: ["text"],
    },
    run: (args) => {
      const text = reqStr(args, "text");
      const key = arabicSearchKey(text);
      return { key, tokens: key.split(" ").filter((t) => t.length > 0) };
    },
  },
  {
    name: "arabic_sort",
    title: "Sort Arabic strings",
    description: "Sort a list with real Arabic collation (Intl.Collator ar-EG) instead of code-point order, optionally ignoring diacritics and comparing numbers numerically.",
    inputSchema: {
      type: "object",
      properties: {
        items: { type: "array", items: { type: "string" }, description: "Strings to sort", minItems: 1, maxItems: 5000 },
        direction: { type: "string", enum: ["asc", "desc"], description: "Sort direction (default asc)", default: "asc" },
        ignoreDiacritics: { type: "boolean", description: "Ignore harakat when comparing (default true)" },
        numeric: { type: "boolean", description: "Compare digit runs as numbers (default true)" },
      },
      required: ["items"],
    },
    run: (args) => {
      const items = strArray(args, "items");
      if (items.length === 0) throw new Error("items must contain at least one string");
      const sorted = sortArabic(items, {
        direction: (optStr(args, "direction") as "asc" | "desc" | undefined) ?? "asc",
        ignoreDiacritics: boolArg(args, "ignoreDiacritics", true),
        numeric: boolArg(args, "numeric", true),
      });
      return { sorted, count: sorted.length };
    },
  },
  {
    name: "bidi_inspect",
    title: "Inspect bidi text",
    description: "Find invisible bidi control characters (LRM, RLM, RLE, RLO, isolates) and mixed Arabic/Latin direction problems, including the RLO trick used to spoof file names.",
    inputSchema: {
      type: "object",
      properties: { text: { type: "string", description: "Text to inspect" } },
      required: ["text"],
    },
    run: (args) => inspectBidi(reqStr(args, "text")),
  },
  {
    name: "arabic_pluralize",
    title: "Arabic counted noun",
    description:
      "Pick the noun form that agrees with a count, the thing translators get wrong: 1 كتاب, 2 كتابان, 3 كتب, 11 كتاباً, and back to the singular at 100. Give the four forms once and the right one comes back with the rule that chose it.",
    inputSchema: {
      type: "object",
      properties: {
        count: { type: "integer", description: "The count the noun must agree with" },
        one: { type: "string", description: "Singular form, e.g. كتاب" },
        two: { type: "string", description: "Dual form, e.g. كتابان" },
        few: { type: "string", description: "Plural for 3-10, e.g. كتب" },
        many: { type: "string", description: "Singular accusative for 11-99, e.g. كتاباً" },
      },
      required: ["count", "one", "two", "few", "many"],
    },
    run: (args) =>
      arabicPlural(numArg(args, "count", Number.NaN), {
        one: reqStr(args, "one"),
        two: reqStr(args, "two"),
        few: reqStr(args, "few"),
        many: reqStr(args, "many"),
      }),
  },
  {
    name: "arabic_ordinal",
    title: "Arabic ordinal number",
    description:
      "Spell an ordinal in Arabic for 1 to 100, with gender: الأول, الثانية, الحادي عشر, الحادي والعشرون, المئة. Useful for lesson numbers, ranks and step lists that are not written as digits.",
    inputSchema: {
      type: "object",
      properties: {
        number: { type: "integer", description: "Ordinal to spell, 1-100", minimum: 1, maximum: 100 },
        feminine: { type: "boolean", description: "Use the feminine form (الأولى rather than الأول)", default: false },
      },
      required: ["number"],
    },
    run: (args) => arabicOrdinal(numArg(args, "number", Number.NaN), { feminine: boolArg(args, "feminine", false) }),
  },
  {
    name: "arabic_keyboard_fix",
    title: "Fix Arabic keyboard layout",
    description:
      "Repair text typed with the wrong keyboard layout: Latin keys that were meant to be Arabic (the classic \"hgl\" instead of السلام) or Arabic letters that were meant to be Latin. Uses the standard Arabic 101 key positions, including b for لا.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Text typed in the wrong layout" },
        direction: { type: "string", enum: ["to_arabic", "to_latin"], description: "Latin keys -> Arabic letters, or Arabic letters -> Latin keys" },
      },
      required: ["text", "direction"],
    },
    run: (args) => {
      const direction = reqStr(args, "direction");
      if (direction !== "to_arabic" && direction !== "to_latin") throw new Error("direction must be to_arabic or to_latin");
      return fixKeyboardLayout(reqStr(args, "text"), direction);
    },
  },
  {
    name: "arabic_dedupe",
    title: "Group duplicate Arabic strings",
    description:
      "Group Arabic names, questions or addresses that are the same up to diacritics, alef/ya spelling, punctuation and small typos, using bigram similarity on the folded key. Returns groups with a representative and every member's score.",
    inputSchema: {
      type: "object",
      properties: {
        items: { type: "array", items: { type: "string" }, description: "Strings to group", minItems: 1, maxItems: 5000 },
        threshold: { type: "number", description: "Similarity needed to join a group, 0.1-1 (default 0.88)", minimum: 0.1, maximum: 1, default: 0.88 },
      },
      required: ["items"],
    },
    run: (args) => {
      const items = strArray(args, "items");
      if (items.length === 0) throw new Error("items must contain at least one string");
      return dedupeArabic(items, { threshold: numArg(args, "threshold", 0.88) });
    },
  },
  {
    name: "arabic_stopwords",
    title: "Arabic stopwords",
    description:
      "Detect, count or remove the common Arabic function words (في، من، على، هذا، كان...) from text or a search query, with a coverage ratio. action \"list\" returns the built-in list.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Text to inspect (not needed for action \"list\")", default: "" },
        action: { type: "string", enum: ["detect", "remove", "list"], description: "detect (default), remove or list", default: "detect" },
      },
    },
    run: (args) => {
      const action = optStr(args, "action") ?? "detect";
      if (action !== "detect" && action !== "remove" && action !== "list") throw new Error("action must be detect, remove or list");
      return arabicStopwords(optStr(args, "text") ?? "", action);
    },
  },
  {
    name: "arabic_to_arabizi",
    title: "Arabic to Arabizi",
    description:
      "Write Arabic in Egyptian chat Latin (فرانكو): 2 for ق, 3 for ع, 5 for خ, 7 for ح, plus ث/ش/خ digraphs, or plain letters for readers who cannot type digits. Reports any letter it could not map.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Arabic text to convert" },
        digits: { type: "boolean", description: "Use 2/3/5/7 (default true); false gives plain letters", default: true },
      },
      required: ["text"],
    },
    run: (args) => toArabizi(reqStr(args, "text"), { digits: boolArg(args, "digits", true) }),
  },
];
