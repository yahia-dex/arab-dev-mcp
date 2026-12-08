import { formatEgyptianDate, formatHijriArabic, gregorianToHijri, hijriToGregorian, relativeArabic } from "../lib/dates.js";
import { formatEgp, parseEgp } from "../lib/currency.js";
import { parseEgyptianNationalId, parseEgyptianPhone } from "../lib/phone.js";
import { boolArg, numArg, objArg, optStr, reqStr, strArray, type ToolDef } from "../lib/tools.js";
import {
  AREA_CODES,
  COPTIC_MONTHS_AR,
  GOVERNORATES,
  addWorkdays,
  checkWorkday,
  copticToGregorian,
  countWorkdays,
  egyptDstInfo,
  egpBreakdown,
  egVat,
  gregorianToCoptic,
  lookupAreaCode,
  lookupGovernorate,
  nationalIdFixture,
  parseEgyptianLandline,
} from "../lib/egypt-data.js";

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
  {
    name: "eg_governorate",
    title: "Egyptian governorate lookup",
    description:
      "Look up one of Egypt's 27 governorates by numeric code, Arabic name, English name, capital or ISO 3166-2 code, and get the capital, region and landline area codes back. With no query it lists them, optionally filtered by region.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Code (01, 21), Arabic name (الإسكندرية), English name, capital or ISO code (EG-ALX)" },
        region: { type: "string", description: "Filter a listing: Greater Cairo, Alexandria, Delta, Canal, Sinai, Upper Egypt, Western Desert, Red Sea" },
      },
    },
    run: (args) => {
      const query = optStr(args, "query");
      const region = optStr(args, "region");
      if (query !== undefined && query.trim() !== "") {
        const result = lookupGovernorate(query);
        return { found: result.found !== null, matchedBy: result.matchedBy, governorate: result.found, candidates: result.candidates };
      }
      const list = region ? GOVERNORATES.filter((g) => g.region.toLowerCase() === region.toLowerCase()) : GOVERNORATES;
      if (list.length === 0) {
        return { found: false, count: 0, governorates: [], regions: [...new Set(GOVERNORATES.map((g) => g.region))] };
      }
      return { count: list.length, regions: [...new Set(GOVERNORATES.map((g) => g.region))], governorates: list };
    },
  },
  {
    name: "eg_area_code",
    title: "Egyptian landline area codes",
    description:
      "Find the landline area code for an Egyptian city, or the city a code belongs to (02 Cairo/Giza, 03 Alexandria, 040 Tanta, 050 Mansoura, 065 Hurghada...), with the subscriber digit count for each.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Area code (040) or city name (طنطا, Tanta)" },
      },
    },
    run: (args) => {
      const query = optStr(args, "query");
      if (query === undefined || query.trim() === "") return { count: AREA_CODES.length, areaCodes: AREA_CODES };
      const result = lookupAreaCode(query);
      return { found: result.matches.length > 0, matchedBy: result.matchedBy, count: result.matches.length, matches: result.matches };
    },
  },
  {
    name: "eg_landline_parse",
    title: "Parse an Egyptian landline",
    description:
      "Split an Egyptian landline number into area code, city, governorate and subscriber number, in E.164 and national form. Explains the digit count expected for that city instead of guessing.",
    inputSchema: {
      type: "object",
      properties: { phone: { type: "string", description: "Landline in any notation: 0402222222, +2040..., 0020..., with spaces or dashes" } },
      required: ["phone"],
    },
    run: (args) => parseEgyptianLandline(reqStr(args, "phone")),
  },
  {
    name: "egp_breakdown",
    title: "Egyptian cash breakdown",
    description:
      "Break an amount into the Egyptian banknotes and coins that make it (200, 100, 50, 20, 10, 5, 1, 50 قرش, 25 قرش), the way a cash drawer or a payroll envelope is counted. Reports what is left over when the amount is not a multiple of 25 piastres.",
    inputSchema: {
      type: "object",
      properties: { amount: { type: "number", description: "Amount in Egyptian pounds" } },
      required: ["amount"],
    },
    run: (args) => egpBreakdown(numArg(args, "amount", Number.NaN)),
  },
  {
    name: "eg_vat",
    title: "Egyptian VAT",
    description:
      "Add Egyptian VAT to a base amount or extract it from a total: base, VAT and total, each rounded to piastres. Default rate is the standard 14%; pass a different rate for a specific schedule.",
    inputSchema: {
      type: "object",
      properties: {
        amount: { type: "number", description: "Base amount (add) or total including VAT (extract)" },
        rate: { type: "number", description: "VAT rate in percent, default 14", minimum: 0, maximum: 100, default: 14 },
        mode: { type: "string", enum: ["add", "extract"], description: "add (default) or extract", default: "add" },
      },
      required: ["amount"],
    },
    run: (args) => {
      const mode = (optStr(args, "mode") as "add" | "extract" | undefined) ?? "add";
      if (mode !== "add" && mode !== "extract") throw new Error("mode must be add or extract");
      return egVat(numArg(args, "amount", Number.NaN), { rate: numArg(args, "rate", 14), mode });
    },
  },
  {
    name: "eg_workdays",
    title: "Egyptian working days",
    description:
      "Add or count working days around the Egyptian weekend (Friday and Saturday), skipping any holidays you pass in. Use it for delivery dates, SLAs and deadline promises that must not land on a Friday.",
    inputSchema: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["add", "count", "check"], description: "add days, count the working days between two dates, or check one date" },
        date: { type: "string", description: "Start date (YYYY-MM-DD) for add and check, or the first date for count" },
        days: { type: "integer", description: "Working days to add for action \"add\" (negative to go back)" },
        to: { type: "string", description: "End date (YYYY-MM-DD) for action \"count\"" },
        weekend: { type: "array", items: { type: "string" }, description: "Weekend days, default [\"fri\",\"sat\"]" },
        holidays: { type: "array", items: { type: "string" }, description: "Holiday dates as YYYY-MM-DD" },
      },
      required: ["action", "date"],
    },
    run: (args) => {
      const action = reqStr(args, "action");
      const date = reqStr(args, "date");
      const weekend = strArray(args, "weekend");
      const holidays = strArray(args, "holidays");
      const options = { ...(weekend.length > 0 ? { weekend } : {}), ...(holidays.length > 0 ? { holidays } : {}) };
      if (action === "add") return addWorkdays(date, numArg(args, "days", 0), options);
      if (action === "check") return checkWorkday(date, options);
      if (action === "count") {
        const to = optStr(args, "to");
        if (!to) throw new Error("action count needs a \"to\" date");
        return countWorkdays(date, to, options);
      }
      throw new Error("action must be add, count or check");
    },
  },
  {
    name: "eg_national_id_fixture",
    title: "National ID test fixture",
    description:
      "Build a shape-valid Egyptian national ID from a birth date, gender and governorate, for tests and seed data. eg_national_id reads it back correctly. The last digit is a sequence digit, not a published checksum, so the result is a fixture and never a real person's ID.",
    inputSchema: {
      type: "object",
      properties: {
        birthDate: { type: "string", description: "Birth date, YYYY-MM-DD, between 1900 and 2099" },
        gender: { type: "string", enum: ["male", "female"], description: "Gender encoded in the ID (default male)", default: "male" },
        governorate: { type: "string", description: "Governorate code or name, default 01 (Cairo)", default: "01" },
        seed: { type: "string", description: "Seed, so the same fixture comes back every time" },
      },
      required: ["birthDate"],
    },
    run: (args) =>
      nationalIdFixture({
        birthDate: reqStr(args, "birthDate"),
        gender: (optStr(args, "gender") as "male" | "female" | undefined) ?? "male",
        governorate: optStr(args, "governorate") ?? "01",
        ...(optStr(args, "seed") ? { seed: optStr(args, "seed") as string } : {}),
      }),
  },
  {
    name: "eg_phone_batch",
    title: "Clean a list of Egyptian numbers",
    description:
      "Normalize a list of Egyptian phone numbers in one pass: E.164 and national form, operator, which ones are invalid and why, and which ones repeat after normalization. For imports from a spreadsheet or a CRM export.",
    inputSchema: {
      type: "object",
      properties: {
        phones: { type: "array", items: { type: "string" }, description: "Phone numbers as written", minItems: 1, maxItems: 2000 },
      },
      required: ["phones"],
    },
    run: (args) => {
      const phones = strArray(args, "phones");
      if (phones.length === 0) throw new Error("phones must contain at least one number");
      const results = phones.map((phone) => {
        const parsed = parseEgyptianPhone(phone);
        return { input: phone, valid: parsed.valid, e164: parsed.e164, national: parsed.national, operator: parsed.operator, kind: parsed.kind, reason: parsed.reason };
      });
      const seen = new Map<string, number>();
      const duplicates: string[] = [];
      for (const result of results) {
        if (!result.valid || !result.e164) continue;
        const count = (seen.get(result.e164) ?? 0) + 1;
        seen.set(result.e164, count);
        if (count === 2) duplicates.push(result.e164);
      }
      return {
        count: results.length,
        valid: results.filter((r) => r.valid).length,
        invalid: results.filter((r) => !r.valid).length,
        duplicates,
        results,
      };
    },
  },
  {
    name: "coptic_date",
    title: "Coptic calendar dates",
    description:
      "Convert between Gregorian and Coptic (Anno Martyrum) dates in either direction, with the Coptic month names Egyptians still use for the agricultural calendar: توت، بابة، هاتور ... مسرى، نسيء.",
    inputSchema: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["to_coptic", "to_gregorian"], description: "Which direction to convert" },
        date: { type: "string", description: "Gregorian date YYYY-MM-DD for to_coptic (default today)" },
        coptic: {
          type: "object",
          description: "Coptic date for to_gregorian",
          properties: {
            year: { type: "integer", description: "Coptic year, e.g. 1743" },
            month: { type: "integer", description: "Month 1-13" },
            day: { type: "integer", description: "Day 1-30, or 1-6 in month 13" },
          },
          required: ["year", "month", "day"],
        },
      },
      required: ["action"],
    },
    run: (args) => {
      const action = reqStr(args, "action");
      if (action === "to_gregorian") {
        const coptic = objArg(args, "coptic");
        if (!coptic) throw new Error("action to_gregorian needs a coptic {year, month, day} object");
        const year = numArg(coptic, "year", Number.NaN);
        const month = numArg(coptic, "month", Number.NaN);
        const day = numArg(coptic, "day", Number.NaN);
        const gregorian = copticToGregorian(year, month, day);
        return { direction: "c2g", gregorian, coptic: { year, month, day, monthAr: COPTIC_MONTHS_AR[month - 1] ?? "" } };
      }
      if (action !== "to_coptic") throw new Error("action must be to_coptic or to_gregorian");
      const input = optStr(args, "date") ?? new Date().toISOString().slice(0, 10);
      const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(input.trim());
      if (!match) throw new Error(`date must look like YYYY-MM-DD, got "${input}"`);
      const coptic = gregorianToCoptic(Number(match[1]), Number(match[2]), Number(match[3]));
      return { direction: "g2c", gregorian: { iso: input.trim().slice(0, 10) }, coptic };
    },
  },
  {
    name: "eg_dst",
    title: "Egyptian clock offset and DST",
    description:
      "Report the Egyptian UTC offset for a moment, whether daylight saving time is in force, and when the clock next changes. Egypt reintroduced DST in 2023, so schedules, cron jobs and reminders built on a fixed +02:00 drift twice a year.",
    inputSchema: {
      type: "object",
      properties: {
        date: { type: "string", description: "ISO datetime to inspect (default now)" },
        timeZone: { type: "string", description: "IANA timezone, default Africa/Cairo", default: "Africa/Cairo" },
        lookaheadDays: { type: "integer", description: "How far ahead to look for the next change (1-500, default 370)", minimum: 1, maximum: 500, default: 370 },
      },
    },
    run: (args) => {
      const input = optStr(args, "date") ?? new Date().toISOString();
      return egyptDstInfo(input, { timeZone: optStr(args, "timeZone") ?? "Africa/Cairo", lookaheadDays: numArg(args, "lookaheadDays", 370) });
    },
  },
];
