import { amountToArabicWords, integerToArabicWords } from "../lib/numbers-ar.js";
import { boolArg, numArg, optStr, reqStr, type ToolDef } from "../lib/tools.js";

export const numberTools: ToolDef[] = [
  {
    name: "arabic_number_words",
    title: "Arabic number words (تفقيط)",
    description:
      "Spell a number in Arabic words the way Egyptian invoices and cheques do: 1235.75 -> \"ألف ومئتان وخمسة وثلاثون جنيهاً وخمسة وسبعون قرشاً\". Handles duals (ألفان/جنيهان), plurals (آلاف/جنيهات) and optional \"فقط ... لا غير\".",
    inputSchema: {
      type: "object",
      properties: {
        amount: { type: "number", description: "Number to spell, e.g. 1235.75" },
        currency: { type: "string", enum: ["EGP", "none"], description: "EGP adds جنيه/قرش wording; none spells the bare number (default EGP)", default: "EGP" },
        prefix: { type: "boolean", description: "Prefix with \"فقط\"", default: false },
        suffix: { type: "boolean", description: "Suffix with \"لا غير\"", default: false },
        subUnit: { type: "boolean", description: "Include the piastre (قرش) part when there is a fraction (default true)" },
      },
      required: ["amount"],
    },
    run: (args) => {
      const amount = numArg(args, "amount", Number.NaN);
      if (!Number.isFinite(amount)) throw new Error("amount must be a finite number");
      const currency = (optStr(args, "currency") as "EGP" | "none" | undefined) ?? "EGP";
      const words = amountToArabicWords(amount, {
        currency,
        prefix: boolArg(args, "prefix", false),
        suffix: boolArg(args, "suffix", false),
        subUnit: boolArg(args, "subUnit", true),
      });
      const whole = Math.trunc(Math.abs(amount));
      return { words, amount, currency, integerWords: integerToArabicWords(whole) };
    },
  },
];
