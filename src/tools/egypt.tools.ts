import { formatEgyptianDate, formatHijriArabic, gregorianToHijri, hijriToGregorian, relativeArabic } from "../lib/dates.js";
import { formatEgp, parseEgp } from "../lib/currency.js";
import { parseEgyptianNationalId, parseEgyptianPhone } from "../lib/phone.js";
import { boolArg, numArg, objArg, optStr, reqStr, type ToolDef } from "../lib/tools.js";

export const egyptTools: ToolDef[] = [
  {
    name: "eg_phone_parse",
    title: "Egyptian phone number",
    description:
      "Validate and normalize an Egyptian mobile or landline number written any way (01012345678, +201012345678, 0020..., Arabic digits, with spaces). Returns E.164, national format and the operator (Vodafone, Etisalat, Orange, WE).",
    inputSchema: {
      type: "object",
      properties: { phone: { type: "string", description: "Phone number in any common notation" } },
      required: ["phone"],
    },
    run: (args) => parseEgyptianPhone(reqStr(args, "phone")),
  },
  {
    name: "eg_national_id",
    title: "Egyptian national ID",
    description:
      "Check a 14-digit Egyptian national ID and read out the birth date, age, gender and governorate it encodes. Explains exactly which part failed when it is invalid.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", description: "14-digit national ID (Arabic or ASCII digits)" } },
      required: ["id"],
    },
    run: (args) => parseEgyptianNationalId(reqStr(args, "id")),
  },
  {
    name: "egp_format",
    title: "Format Egyptian pounds",
    description:
      "Format a number as Egyptian pounds with control over Arabic-Indic vs ASCII digits, decimals, symbol/code/name and separators. 12345.6 -> \"12,345.60 ج.م\" or \"١٢٬٣٤٥٫٦٠ ج.م\".",
    inputSchema: {
      type: "object",
      properties: {
        amount: { type: "number", description: "Amount in EGP" },
        digits: { type: "string", enum: ["ascii", "arabic"], description: "Digit system (default ascii)", default: "ascii" },
        decimals: { type: "integer", description: "Decimal places, 0-6 (default 2)", minimum: 0, maximum: 6, default: 2 },
        style: { type: "string", enum: ["symbol", "code", "name"], description: "ج.م, EGP or جنيه مصري (default symbol)", default: "symbol" },
        placement: { type: "string", enum: ["auto", "before", "after"], description: "Where the label goes (default auto: code before, others after)", default: "auto" },
        thousands: { type: "string", description: "Thousands separator: comma, Arabic thousands, space or empty" },
        decimalMark: { type: "string", description: "Decimal mark: dot or Arabic decimal separator" },
      },
      required: ["amount"],
    },
    run: (args) => {
      const amount = numArg(args, "amount", Number.NaN);
      if (!Number.isFinite(amount)) throw new Error("amount must be a finite number");
      const thousands = optStr(args, "thousands");
      const decimalMark = optStr(args, "decimalMark");
      const formatted = formatEgp(amount, {
        digits: (optStr(args, "digits") as "ascii" | "arabic" | undefined) ?? "ascii",
        decimals: numArg(args, "decimals", 2),
        style: (optStr(args, "style") as "symbol" | "code" | "name" | undefined) ?? "symbol",
        placement: (optStr(args, "placement") as "auto" | "before" | "after" | undefined) ?? "auto",
        ...(thousands === "," || thousands === "\u066C" || thousands === " " || thousands === "" ? { thousands } : {}),
        ...(decimalMark === "." || decimalMark === "\u066B" ? { decimalMark } : {}),
      });
      return { formatted, amount };
    },
  },
  {
    name: "egp_parse",
    title: "Parse Egyptian pound amounts",
    description:
      "Read a money amount out of messy Arabic or English text: \"١٢٬٣٤٥٫٦٧ ج.م\", \"EGP 12,345.67\", \"(1,200)\". Detects Arabic separators, currency words and negatives.",
    inputSchema: {
      type: "object",
      properties: { text: { type: "string", description: "Text containing an amount" } },
      required: ["text"],
    },
    run: (args) => parseEgp(reqStr(args, "text")),
  },
  {
    name: "eg_date_format",
    title: "Egyptian date format",
    description:
      "Format a date for an Egyptian reader in Arabic (\"الثلاثاء، ٨ ديسمبر ٢٠٢٦\") with optional time, plus the ISO date, Hijri date and Arabic relative time (\"من ٣ ساعات\").",
    inputSchema: {
      type: "object",
      properties: {
        date: { type: "string", description: "ISO date or datetime; defaults to now" },
        timezone: { type: "string", description: "IANA timezone (default Africa/Cairo)", default: "Africa/Cairo" },
        style: { type: "string", enum: ["long", "medium", "short"], description: "Detail level (default long)", default: "long" },
        withTime: { type: "boolean", description: "Include the time", default: false },
        arabicDigits: { type: "boolean", description: "Use Arabic-Indic digits (default true)", default: true },
        relativeTo: { type: "string", description: "Reference ISO datetime for the relative phrase; defaults to now" },
      },
    },
    run: (args) => {
      const timezone = optStr(args, "timezone") ?? "Africa/Cairo";
      const dateInput = optStr(args, "date");
      const date = dateInput ? new Date(dateInput) : new Date();
      if (Number.isNaN(date.getTime())) throw new Error(`invalid date "${dateInput}"`);
      const relativeTo = optStr(args, "relativeTo");
      const reference = relativeTo ? new Date(relativeTo) : new Date();
      if (Number.isNaN(reference.getTime())) throw new Error(`invalid relativeTo "${relativeTo}"`);
      const hijri = gregorianToHijri(date, timezone);
      return {
        iso: date.toISOString(),
        formatted: formatEgyptianDate(date, {
          timeZone: timezone,
          style: (optStr(args, "style") as "long" | "medium" | "short" | undefined) ?? "long",
          withTime: boolArg(args, "withTime", false),
          arabicDigits: boolArg(args, "arabicDigits", true),
        }),
        relative: relativeArabic(date, reference, boolArg(args, "arabicDigits", true)),
        hijri: { ...hijri, formatted: formatHijriArabic(hijri) },
      };
    },
  },
  {
    name: "hijri_convert",
    title: "Hijri date conversion",
    description:
      "Convert between Gregorian and Hijri (Umm al-Qura) dates in either direction, with Arabic month names. Pass a Gregorian date, or hijri {year, month, day}.",
    inputSchema: {
      type: "object",
      properties: {
        date: { type: "string", description: "Gregorian ISO date or datetime (default now)" },
        hijri: {
          type: "object",
          description: "Hijri date to convert to Gregorian",
          properties: {
            year: { type: "integer", description: "Hijri year, e.g. 1448" },
            month: { type: "integer", description: "Hijri month 1-12" },
            day: { type: "integer", description: "Hijri day 1-30" },
          },
          required: ["year", "month", "day"],
        },
        timezone: { type: "string", description: "IANA timezone (default Africa/Cairo)", default: "Africa/Cairo" },
      },
    },
    run: (args) => {
      const timezone = optStr(args, "timezone") ?? "Africa/Cairo";
      const hijri = objArg(args, "hijri");
      if (hijri) {
        const year = numArg(hijri, "year", Number.NaN);
        const month = numArg(hijri, "month", Number.NaN);
        const day = numArg(hijri, "day", Number.NaN);
        if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
          throw new Error("hijri needs integer year, month and day");
        }
        const gregorian = hijriToGregorian(year, month, day, timezone);
        const back = gregorianToHijri(gregorian, timezone);
        return {
          direction: "h2g",
          gregorian: { iso: gregorian.toISOString().slice(0, 10), formatted: formatEgyptianDate(gregorian, { timeZone: timezone }) },
          hijri: { ...back, formatted: formatHijriArabic(back) },
        };
      }
      const dateInput = optStr(args, "date");
      const date = dateInput ? new Date(dateInput) : new Date();
      if (Number.isNaN(date.getTime())) throw new Error(`invalid date "${dateInput}"`);
      const h = gregorianToHijri(date, timezone);
      return {
        direction: "g2h",
        gregorian: { iso: date.toISOString().slice(0, 10), formatted: formatEgyptianDate(date, { timeZone: timezone }) },
        hijri: { ...h, formatted: formatHijriArabic(h) },
      };
    },
  },
];
