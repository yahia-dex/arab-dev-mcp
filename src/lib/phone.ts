/** Egyptian mobile and landline numbers, plus national ID parsing. */
import { toAsciiDigits } from "./arabic.js";

export const EG_OPERATORS: Record<string, string> = {
  "10": "Vodafone",
  "11": "Etisalat (e&)",
  "12": "Orange",
  "15": "WE (Telecom Egypt)",
};

export interface PhoneParseResult {
  valid: boolean;
  input: string;
  e164: string | null;
  national: string | null;
  international: string | null;
  operator: string | null;
  countryCode: string;
  kind: "mobile" | "landline" | "unknown";
  reason: string | null;
}

/** Normalize any way an Egyptian number gets written into E.164, and say which operator it is. */
export function parseEgyptianPhone(raw: string): PhoneParseResult {
  const input = raw;
  let s = toAsciiDigits(String(raw)).replace(/[\s\-().\u00a0\u2011]/g, "").replace(/^\+/, "");
  if (s.startsWith("00")) s = s.slice(2);
  let national: string | null = null;
  let kind: "mobile" | "landline" | "unknown" = "unknown";

  if (/^20\d{9,10}$/.test(s)) national = `0${s.slice(2)}`;
  else if (/^0\d{9,10}$/.test(s)) national = s;
  else if (/^\d{10,11}$/.test(s)) national = `0${s}`;

  if (national && /^01[0125]\d{8}$/.test(national)) {
    kind = "mobile";
    const prefix = national.slice(1, 3);
    const operator = EG_OPERATORS[prefix] ?? null;
    const e164 = `+20${national.slice(1)}`;
    return {
      valid: true,
      input,
      e164,
      national,
      international: `+20 ${national.slice(1, 3)} ${national.slice(3, 7)} ${national.slice(7)}`,
      operator,
      countryCode: "EG",
      kind,
      reason: null,
    };
  }

  if (national && /^0[2-9]\d{7,8}$/.test(national)) {
    kind = "landline";
    return {
      valid: true,
      input,
      e164: `+20${national.slice(1)}`,
      national,
      international: `+20 ${national.slice(1)}`,
      operator: null,
      countryCode: "EG",
      kind,
      reason: null,
    };
  }

  let reason = "not an Egyptian number";
  if (/^01\d{9}$/.test(national ?? "")) reason = "Egyptian mobiles start with 010, 011, 012 or 015";
  else if (national && national.length !== 11 && kind === "unknown" && national.startsWith("01")) reason = "Egyptian mobile numbers are 11 digits (01xxxxxxxxx)";
  return { valid: false, input, e164: null, national, international: null, operator: null, countryCode: "EG", kind, reason };
}

export const EG_GOVERNORATES: Record<string, string> = {
  "01": "القاهرة", "02": "الإسكندرية", "03": "بورسعيد", "04": "السويس",
  "11": "دمياط", "12": "الدقهلية", "13": "الشرقية", "14": "القليوبية",
  "15": "كفر الشيخ", "16": "الغربية", "17": "المنوفية", "18": "البحيرة",
  "19": "الإسماعيلية", "21": "الجيزة", "22": "بني سويف", "23": "الفيوم",
  "24": "المنيا", "25": "أسيوط", "26": "سوهاج", "27": "قنا",
  "28": "أسوان", "29": "الأقصر", "31": "البحر الأحمر", "32": "الوادي الجديد",
  "33": "مطروح", "34": "شمال سيناء", "35": "جنوب سيناء", "88": "خارج الجمهورية",
};

export interface NationalIdResult {
  valid: boolean;
  input: string;
  birthDate: string | null;
  age: number | null;
  gender: "male" | "female" | null;
  governorate: string | null;
  governorateCode: string | null;
  reason: string | null;
}

/** Check the structure of a 14-digit Egyptian national ID and read the birth date, gender and governorate out of it. */
export function parseEgyptianNationalId(raw: string, now: Date = new Date()): NationalIdResult {
  const input = String(raw);
  const digits = toAsciiDigits(input).replace(/[\s-]/g, "");
  const fail = (reason: string): NationalIdResult => ({
    valid: false, input, birthDate: null, age: null, gender: null, governorate: null, governorateCode: null, reason,
  });
  if (!/^\d{14}$/.test(digits)) return fail("national ID must be exactly 14 digits");
  const centuryCode = digits[0];
  if (centuryCode !== "2" && centuryCode !== "3") return fail("first digit must be 2 (born 1900-1999) or 3 (born 2000-2099)");
  const century = centuryCode === "2" ? 1900 : 2000;
  const year = century + Number(digits.slice(1, 3));
  const month = Number(digits.slice(3, 5));
  const day = Number(digits.slice(5, 7));
  if (month < 1 || month > 12) return fail("month digits are out of range");
  const birth = new Date(Date.UTC(year, month - 1, day));
  if (birth.getUTCMonth() !== month - 1 || birth.getUTCDate() !== day) return fail("day digits do not form a real date");
  if (birth.getTime() > now.getTime()) return fail("birth date is in the future");
  const governorateCode = digits.slice(7, 9);
  const governorate = EG_GOVERNORATES[governorateCode] ?? null;
  if (governorate === null) return fail(`unknown governorate code ${governorateCode}`);
  const genderDigit = Number(digits[12]);
  const age = Math.floor((now.getTime() - birth.getTime()) / (365.2425 * 86400000));
  return {
    valid: true,
    input,
    birthDate: birth.toISOString().slice(0, 10),
    age,
    gender: genderDigit % 2 === 1 ? "male" : "female",
    governorate,
    governorateCode,
    reason: null,
  };
}
