/**
 * Egyptian reference data and money/date arithmetic: governorates, landline
 * area codes, the Coptic calendar, cash denominations, VAT, the Fri/Sat working
 * week, national-ID test fixtures and the Egyptian DST window.
 */
import { arabicSearchKey, toAsciiDigits } from "./arabic.js";
import { offsetAt } from "./dates.js";
import { seededRandom, intSeeded } from "./random.js";

export interface Governorate {
  code: string;
  nameAr: string;
  nameEn: string;
  capitalAr: string;
  capitalEn: string;
  region: string;
  iso: string | null;
  areaCodes: string[];
}

export const GOVERNORATES: Governorate[] = [
  { code: "01", nameAr: "القاهرة", nameEn: "Cairo", capitalAr: "القاهرة", capitalEn: "Cairo", region: "Greater Cairo", iso: "EG-C", areaCodes: ["2"] },
  { code: "02", nameAr: "الإسكندرية", nameEn: "Alexandria", capitalAr: "الإسكندرية", capitalEn: "Alexandria", region: "Alexandria", iso: "EG-ALX", areaCodes: ["3"] },
  { code: "03", nameAr: "بورسعيد", nameEn: "Port Said", capitalAr: "بورسعيد", capitalEn: "Port Said", region: "Canal", iso: "EG-PTS", areaCodes: ["66"] },
  { code: "04", nameAr: "السويس", nameEn: "Suez", capitalAr: "السويس", capitalEn: "Suez", region: "Canal", iso: "EG-SU", areaCodes: ["62"] },
  { code: "11", nameAr: "دمياط", nameEn: "Damietta", capitalAr: "دمياط", capitalEn: "Damietta", region: "Delta", iso: "EG-DT", areaCodes: ["57"] },
  { code: "12", nameAr: "الدقهلية", nameEn: "Dakahlia", capitalAr: "المنصورة", capitalEn: "Mansoura", region: "Delta", iso: "EG-DK", areaCodes: ["50"] },
  { code: "13", nameAr: "الشرقية", nameEn: "Sharqia", capitalAr: "الزقازيق", capitalEn: "Zagazig", region: "Delta", iso: "EG-SHR", areaCodes: ["55", "554"] },
  { code: "14", nameAr: "القليوبية", nameEn: "Qalyubia", capitalAr: "بنها", capitalEn: "Banha", region: "Delta", iso: "EG-KB", areaCodes: ["13", "2"] },
  { code: "15", nameAr: "كفر الشيخ", nameEn: "Kafr El Sheikh", capitalAr: "كفر الشيخ", capitalEn: "Kafr El Sheikh", region: "Delta", iso: "EG-KFS", areaCodes: ["47"] },
  { code: "16", nameAr: "الغربية", nameEn: "Gharbia", capitalAr: "طنطا", capitalEn: "Tanta", region: "Delta", iso: "EG-GH", areaCodes: ["40"] },
  { code: "17", nameAr: "المنوفية", nameEn: "Monufia", capitalAr: "شبين الكوم", capitalEn: "Shibin El Kom", region: "Delta", iso: "EG-MNF", areaCodes: ["48"] },
  { code: "18", nameAr: "البحيرة", nameEn: "Beheira", capitalAr: "دمنهور", capitalEn: "Damanhour", region: "Delta", iso: "EG-BH", areaCodes: ["45"] },
  { code: "19", nameAr: "الإسماعيلية", nameEn: "Ismailia", capitalAr: "الإسماعيلية", capitalEn: "Ismailia", region: "Canal", iso: "EG-IS", areaCodes: ["64"] },
  { code: "21", nameAr: "الجيزة", nameEn: "Giza", capitalAr: "الجيزة", capitalEn: "Giza", region: "Greater Cairo", iso: "EG-GZ", areaCodes: ["2"] },
  { code: "22", nameAr: "بني سويف", nameEn: "Beni Suef", capitalAr: "بني سويف", capitalEn: "Beni Suef", region: "Upper Egypt", iso: "EG-BNS", areaCodes: ["82"] },
  { code: "23", nameAr: "الفيوم", nameEn: "Faiyum", capitalAr: "الفيوم", capitalEn: "Faiyum", region: "Upper Egypt", iso: "EG-FYM", areaCodes: ["84"] },
  { code: "24", nameAr: "المنيا", nameEn: "Minya", capitalAr: "المنيا", capitalEn: "Minya", region: "Upper Egypt", iso: "EG-MN", areaCodes: ["86"] },
  { code: "25", nameAr: "أسيوط", nameEn: "Asyut", capitalAr: "أسيوط", capitalEn: "Asyut", region: "Upper Egypt", iso: "EG-AST", areaCodes: ["88"] },
  { code: "26", nameAr: "سوهاج", nameEn: "Sohag", capitalAr: "سوهاج", capitalEn: "Sohag", region: "Upper Egypt", iso: "EG-SHG", areaCodes: ["93"] },
  { code: "27", nameAr: "قنا", nameEn: "Qena", capitalAr: "قنا", capitalEn: "Qena", region: "Upper Egypt", iso: "EG-KN", areaCodes: ["96"] },
  { code: "28", nameAr: "أسوان", nameEn: "Aswan", capitalAr: "أسوان", capitalEn: "Aswan", region: "Upper Egypt", iso: "EG-ASN", areaCodes: ["97"] },
  { code: "29", nameAr: "الأقصر", nameEn: "Luxor", capitalAr: "الأقصر", capitalEn: "Luxor", region: "Upper Egypt", iso: "EG-LX", areaCodes: ["95"] },
  { code: "31", nameAr: "البحر الأحمر", nameEn: "Red Sea", capitalAr: "الغردقة", capitalEn: "Hurghada", region: "Red Sea", iso: "EG-BA", areaCodes: ["65"] },
  { code: "32", nameAr: "الوادي الجديد", nameEn: "New Valley", capitalAr: "الخارجة", capitalEn: "Kharga", region: "Western Desert", iso: "EG-WAD", areaCodes: ["92"] },
  { code: "33", nameAr: "مطروح", nameEn: "Matrouh", capitalAr: "مرسى مطروح", capitalEn: "Marsa Matrouh", region: "Western Desert", iso: "EG-MT", areaCodes: ["46"] },
  { code: "34", nameAr: "شمال سيناء", nameEn: "North Sinai", capitalAr: "العريش", capitalEn: "Arish", region: "Sinai", iso: "EG-SIN", areaCodes: ["68"] },
  { code: "35", nameAr: "جنوب سيناء", nameEn: "South Sinai", capitalAr: "الطور", capitalEn: "El Tor", region: "Sinai", iso: "EG-JS", areaCodes: ["69"] },
  { code: "88", nameAr: "خارج الجمهورية", nameEn: "Outside Egypt", capitalAr: "", capitalEn: "", region: "Outside Egypt", iso: null, areaCodes: [] },
];

/** Arabic key with the definite article removed, so "اسكندريه" finds "الإسكندرية". */
function arKey(value: string): string {
  return arabicSearchKey(value).replace(/^ال/, "");
}

function latinKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** Look a governorate up by numeric code, Arabic name, English name, capital or ISO code. */
export function lookupGovernorate(query: string): { found: Governorate | null; matchedBy: string | null; candidates: string[] } {
  const raw = toAsciiDigits(String(query)).trim();
  if (raw === "") return { found: null, matchedBy: null, candidates: [] };
  const digits = raw.replace(/[^0-9]/g, "");
  if (/^\d{1,2}$/.test(digits)) {
    const padded = digits.padStart(2, "0");
    const byCode = GOVERNORATES.find((g) => g.code === padded);
    if (byCode) return { found: byCode, matchedBy: "code", candidates: [] };
  }
  const ar = arabicSearchKey(raw);
  const en = latinKey(raw);
  const byArabic = ar === "" ? undefined : GOVERNORATES.find((g) => arKey(g.nameAr) === arKey(raw) || (g.capitalAr !== "" && arKey(g.capitalAr) === arKey(raw)));
  if (byArabic) return { found: byArabic, matchedBy: "arabic_name", candidates: [] };
  const byEnglish = en === "" ? undefined : GOVERNORATES.find((g) => latinKey(g.nameEn) === en || latinKey(g.capitalEn) === en);
  if (byEnglish) return { found: byEnglish, matchedBy: "english_name", candidates: [] };
  const byIso = en === "" ? undefined : GOVERNORATES.find((g) => g.iso !== null && latinKey(g.iso) === en);
  if (byIso) return { found: byIso, matchedBy: "iso_code", candidates: [] };
  const loose = en.length >= 3 ? GOVERNORATES.filter((g) => latinKey(g.nameEn).includes(en)) : [];
  return { found: null, matchedBy: null, candidates: loose.map((g) => `${g.code} ${g.nameAr} (${g.nameEn})`) };
}

export interface AreaCode {
  code: string;
  cityAr: string;
  cityEn: string;
  governorates: string[];
  subscriberDigits: number;
  note?: string;
}

/** Landline area codes, as published for the Egyptian numbering plan. */
export const AREA_CODES: AreaCode[] = [
  { code: "2", cityAr: "القاهرة والجيزة والقليوبية", cityEn: "Cairo, Giza and Qalyubia", governorates: ["01", "21", "14"], subscriberDigits: 8, note: "Cairo numbers are 8 digits; the 2 prefix also serves Giza and southern Qalyubia" },
  { code: "3", cityAr: "الإسكندرية", cityEn: "Alexandria", governorates: ["02"], subscriberDigits: 7 },
  { code: "13", cityAr: "بنها", cityEn: "Banha", governorates: ["14"], subscriberDigits: 7 },
  { code: "40", cityAr: "طنطا", cityEn: "Tanta", governorates: ["16"], subscriberDigits: 7 },
  { code: "45", cityAr: "دمنهور", cityEn: "Damanhour", governorates: ["18"], subscriberDigits: 7 },
  { code: "46", cityAr: "مرسى مطروح", cityEn: "Marsa Matruh", governorates: ["33"], subscriberDigits: 7 },
  { code: "47", cityAr: "كفر الشيخ", cityEn: "Kafr El Sheikh", governorates: ["15"], subscriberDigits: 7 },
  { code: "48", cityAr: "شبين الكوم", cityEn: "Shibin El Kom", governorates: ["17"], subscriberDigits: 7 },
  { code: "50", cityAr: "المنصورة", cityEn: "Mansoura", governorates: ["12"], subscriberDigits: 7 },
  { code: "55", cityAr: "الزقازيق", cityEn: "Zagazig", governorates: ["13"], subscriberDigits: 7 },
  { code: "57", cityAr: "دمياط", cityEn: "Damietta", governorates: ["11"], subscriberDigits: 7 },
  { code: "62", cityAr: "السويس", cityEn: "Suez", governorates: ["04"], subscriberDigits: 7 },
  { code: "64", cityAr: "الإسماعيلية", cityEn: "Ismailia", governorates: ["19"], subscriberDigits: 7 },
  { code: "65", cityAr: "الغردقة", cityEn: "Hurghada", governorates: ["31"], subscriberDigits: 7 },
  { code: "66", cityAr: "بورسعيد", cityEn: "Port Said", governorates: ["03"], subscriberDigits: 7 },
  { code: "68", cityAr: "العريش", cityEn: "Arish", governorates: ["34"], subscriberDigits: 7 },
  { code: "69", cityAr: "الطور", cityEn: "El Tor", governorates: ["35"], subscriberDigits: 7 },
  { code: "82", cityAr: "بني سويف", cityEn: "Beni Suef", governorates: ["22"], subscriberDigits: 7 },
  { code: "84", cityAr: "الفيوم", cityEn: "Faiyum", governorates: ["23"], subscriberDigits: 7 },
  { code: "86", cityAr: "المنيا", cityEn: "Minya", governorates: ["24"], subscriberDigits: 7 },
  { code: "88", cityAr: "أسيوط", cityEn: "Asyut", governorates: ["25"], subscriberDigits: 7 },
  { code: "92", cityAr: "الخارجة", cityEn: "Kharga", governorates: ["32"], subscriberDigits: 7 },
  { code: "93", cityAr: "سوهاج", cityEn: "Sohag", governorates: ["26"], subscriberDigits: 7 },
  { code: "95", cityAr: "الأقصر", cityEn: "Luxor", governorates: ["29"], subscriberDigits: 7 },
  { code: "96", cityAr: "قنا", cityEn: "Qena", governorates: ["27"], subscriberDigits: 7 },
  { code: "97", cityAr: "أسوان", cityEn: "Aswan", governorates: ["28"], subscriberDigits: 7 },
  { code: "554", cityAr: "العاشر من رمضان", cityEn: "10th of Ramadan", governorates: ["13"], subscriberDigits: 7, note: "Four-digit code used alongside 055 for the 10th of Ramadan city" },
];

/** Find an area code by code or by city name. */
export function lookupAreaCode(query: string): { matches: AreaCode[]; matchedBy: string | null } {
  const raw = toAsciiDigits(String(query)).trim().replace(/^0+/, "");
  const ar = arabicSearchKey(raw);
  const en = latinKey(raw);
  const byCode = AREA_CODES.filter((a) => a.code === raw);
  if (byCode.length > 0) return { matches: byCode, matchedBy: "code" };
  const byName = AREA_CODES.filter(
    (a) => (ar !== "" && arabicSearchKey(a.cityAr).includes(ar)) || (en.length >= 3 && latinKey(a.cityEn).includes(en)),
  );
  if (byName.length > 0) return { matches: byName, matchedBy: "name" };
  return { matches: [], matchedBy: null };
}

export interface LandlineResult {
  valid: boolean;
  input: string;
  national: string | null;
  e164: string | null;
  areaCode: string | null;
  city: string | null;
  governorates: string[];
  subscriber: string | null;
  reason: string | null;
}

/** Parse an Egyptian landline number into area code, city and subscriber number. */
export function parseEgyptianLandline(raw: string): LandlineResult {
  const input = raw;
  const fail = (reason: string, partial: Partial<LandlineResult> = {}): LandlineResult => ({
    valid: false, input, national: null, e164: null, areaCode: null, city: null, governorates: [], subscriber: null, reason, ...partial,
  });
  let digits = toAsciiDigits(String(raw)).replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("20")) digits = `0${digits.slice(2)}`;
  if (!digits.startsWith("0")) digits = `0${digits}`;
  if (/^01[0125]\d{8}$/.test(digits)) return fail("this is a mobile number; use eg_phone_parse for mobiles");

  const rest = digits.slice(1);
  const candidates = [rest.slice(0, 4), rest.slice(0, 2), rest.slice(0, 1)];
  for (const candidate of candidates) {
    const area = AREA_CODES.find((a) => a.code === candidate);
    if (!area) continue;
    const subscriber = rest.slice(candidate.length);
    if (subscriber.length !== area.subscriberDigits) {
      return fail(`${area.cityEn} numbers have ${area.subscriberDigits} digits after the ${candidate} area code, got ${subscriber.length}`, {
        areaCode: candidate,
        city: area.cityEn,
        governorates: area.governorates,
      });
    }
    return {
      valid: true,
      input,
      national: `0${candidate}${subscriber}`,
      e164: `+20${candidate}${subscriber}`,
      areaCode: candidate,
      city: area.cityEn,
      governorates: area.governorates,
      subscriber,
      reason: null,
    };
  }
  return fail("unknown Egyptian landline area code");
}

export const COPTIC_MONTHS_AR = [
  "توت", "بابه", "هاتور", "كياهك", "طوبة", "أمشير", "برمهات", "برمودة", "بشنس", "بؤونة", "أبيب", "مسرى", "نسيء",
];
export const COPTIC_MONTHS_EN = [
  "Tout", "Baba", "Hator", "Kiahk", "Toba", "Amshir", "Baramhat", "Baramouda", "Bashans", "Baouna", "Abib", "Mesra", "Nasie",
];

/** Rata Die day number for a Gregorian date (RD 1 = 0001-01-01). */
export function rataDie(year: number, month: number, day: number): number {
  return Math.floor(Date.UTC(year, month - 1, day) / 86400000) + 719163;
}

function gregorianFromRataDie(rd: number): { year: number; month: number; day: number } {
  const date = new Date((rd - 719163) * 86400000);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

/** Rata Die of 1 Tout 1 AM, the first day of the Coptic calendar. */
const COPTIC_EPOCH = 103605;

function copticIsLeap(year: number): boolean {
  return year % 4 === 3;
}

function copticFixed(year: number, month: number, day: number): number {
  return COPTIC_EPOCH + 365 * (year - 1) + Math.floor(year / 4) + 30 * (month - 1) + (day - 1);
}

export interface CopticDate {
  year: number;
  month: number;
  day: number;
  monthAr: string;
  monthEn: string;
  formatted: string;
}

function copticFromFixed(rd: number): CopticDate {
  let year = Math.max(1, Math.floor((rd - COPTIC_EPOCH) / 365.25) + 1);
  while (copticFixed(year, 1, 1) > rd) year--;
  while (copticFixed(year + 1, 1, 1) <= rd) year++;
  const dayOfYear = rd - copticFixed(year, 1, 1);
  const month = Math.floor(dayOfYear / 30) + 1;
  const day = (dayOfYear % 30) + 1;
  return {
    year,
    month,
    day,
    monthAr: COPTIC_MONTHS_AR[month - 1],
    monthEn: COPTIC_MONTHS_EN[month - 1],
    formatted: `${day} ${COPTIC_MONTHS_AR[month - 1]} ${year}`,
  };
}

/** Gregorian date (UTC calendar date) -> Coptic date. */
export function gregorianToCoptic(year: number, month: number, day: number): CopticDate {
  return copticFromFixed(rataDie(year, month, day));
}

/** Coptic date -> Gregorian date. */
export function copticToGregorian(year: number, month: number, day: number): { year: number; month: number; day: number; iso: string } {
  if (!Number.isInteger(year) || year < 1) throw new Error("Coptic year must be a positive integer");
  if (month < 1 || month > 13) throw new Error("Coptic month must be 1-13");
  const maxDay = month === 13 ? (copticIsLeap(year) ? 6 : 5) : 30;
  if (day < 1 || day > maxDay) throw new Error(`day must be 1-${maxDay} for Coptic month ${month} in year ${year}`);
  const g = gregorianFromRataDie(copticFixed(year, month, day));
  return { ...g, iso: `${String(g.year).padStart(4, "0")}-${String(g.month).padStart(2, "0")}-${String(g.day).padStart(2, "0")}` };
}

export interface DenominationCount {
  value: number;
  label: string;
  kind: "note" | "coin";
  count: number;
}

const DENOMINATIONS: Array<{ piastres: number; label: string; kind: "note" | "coin" }> = [
  { piastres: 20000, label: "200 جنيه", kind: "note" },
  { piastres: 10000, label: "100 جنيه", kind: "note" },
  { piastres: 5000, label: "50 جنيه", kind: "note" },
  { piastres: 2000, label: "20 جنيه", kind: "note" },
  { piastres: 1000, label: "10 جنيه", kind: "note" },
  { piastres: 500, label: "5 جنيه", kind: "note" },
  { piastres: 100, label: "1 جنيه", kind: "note" },
  { piastres: 50, label: "50 قرش", kind: "coin" },
  { piastres: 25, label: "25 قرش", kind: "coin" },
];

/** Split an amount into Egyptian banknotes and coins, as a cash drawer would. */
export function egpBreakdown(amount: number): { amount: number; counts: DenominationCount[]; pieces: number; remainder: number } {
  if (!Number.isFinite(amount)) throw new Error("amount must be a finite number");
  let remaining = Math.round(Math.abs(amount) * 100);
  const counts: DenominationCount[] = [];
  let pieces = 0;
  for (const denomination of DENOMINATIONS) {
    const count = Math.floor(remaining / denomination.piastres);
    if (count > 0) {
      counts.push({ value: denomination.piastres / 100, label: denomination.label, kind: denomination.kind, count });
      pieces += count;
      remaining -= count * denomination.piastres;
    }
  }
  return { amount, counts, pieces, remainder: remaining / 100 };
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Egyptian VAT: add 14% on top of a base amount, or take it out of a total. */
export function egVat(amount: number, options: { rate?: number; mode?: "add" | "extract" } = {}): { mode: string; rate: number; base: number; vat: number; total: number } {
  const rate = options.rate ?? 14;
  const mode = options.mode ?? "add";
  if (!Number.isFinite(amount)) throw new Error("amount must be a finite number");
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) throw new Error("rate must be between 0 and 100");
  if (mode === "add") {
    const vat = round2((amount * rate) / 100);
    return { mode, rate, base: round2(amount), vat, total: round2(amount + vat) };
  }
  const base = round2(amount / (1 + rate / 100));
  return { mode, rate, base, vat: round2(amount - base), total: round2(amount) };
}

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

function utcDate(iso: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!match) throw new Error(`date must look like YYYY-MM-DD, got "${iso}"`);
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (Number.isNaN(date.getTime())) throw new Error(`invalid date "${iso}"`);
  return date;
}

function isoOf(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export interface WorkdayResult {
  date: string;
  workday: boolean;
  weekday: string;
  reason: string;
}

/** Is this date a working day in Egypt (Friday and Saturday weekend by default)? */
export function checkWorkday(iso: string, options: { weekend?: string[]; holidays?: string[] } = {}): WorkdayResult {
  const weekend = new Set((options.weekend ?? ["fri", "sat"]).map((d) => d.toLowerCase().slice(0, 3)));
  const holidays = new Set(options.holidays ?? []);
  const date = utcDate(iso);
  const weekday = WEEKDAYS[date.getUTCDay()];
  const day = isoOf(date);
  if (holidays.has(day)) return { date: day, workday: false, weekday, reason: "holiday" };
  if (weekend.has(weekday)) return { date: day, workday: false, weekday, reason: "weekend" };
  return { date: day, workday: true, weekday, reason: "working day" };
}

/** Add (or subtract) working days, skipping the weekend and any holidays given. */
export function addWorkdays(iso: string, count: number, options: { weekend?: string[]; holidays?: string[] } = {}): { start: string; end: string; added: number; skippedWeekend: number; skippedHolidays: number } {
  const step = count >= 0 ? 1 : -1;
  const date = utcDate(iso);
  let remaining = Math.abs(Math.trunc(count));
  let skippedWeekend = 0;
  let skippedHolidays = 0;
  let guard = 0;
  while (remaining > 0) {
    date.setUTCDate(date.getUTCDate() + step);
    if (++guard > 40000) throw new Error("could not find a working day within 40000 days");
    const check = checkWorkday(isoOf(date), options);
    if (check.workday) remaining--;
    else if (check.reason === "holiday") skippedHolidays++;
    else skippedWeekend++;
  }
  return { start: iso, end: isoOf(date), added: count, skippedWeekend, skippedHolidays };
}

/** Count the working days between two dates, both ends included. */
export function countWorkdays(from: string, to: string, options: { weekend?: string[]; holidays?: string[] } = {}): { from: string; to: string; workdays: number; weekendDays: number; holidays: number; totalDays: number } {
  const start = utcDate(from);
  const end = utcDate(to);
  const step = start.getTime() <= end.getTime() ? 1 : -1;
  const cursor = new Date(start.getTime());
  let workdays = 0;
  let weekendDays = 0;
  let holidays = 0;
  let totalDays = 0;
  let guard = 0;
  while (true) {
    const check = checkWorkday(isoOf(cursor), options);
    totalDays++;
    if (check.workday) workdays++;
    else if (check.reason === "holiday") holidays++;
    else weekendDays++;
    if (cursor.getTime() === end.getTime()) break;
    cursor.setUTCDate(cursor.getUTCDate() + step);
    if (++guard > 40000) throw new Error("date range is too wide");
  }
  return { from: isoOf(start), to: isoOf(end), workdays, weekendDays, holidays, totalDays };
}

export interface NationalIdFixture {
  id: string;
  birthDate: string;
  gender: "male" | "female";
  governorate: string;
  governorateCode: string;
  note: string;
}

/**
 * Build a shape-valid Egyptian national ID for tests and seed data. The last
 * digit is a sequence digit, not a published checksum, so this makes fixtures
 * that eg_national_id accepts without claiming to be a real person's ID.
 */
export function nationalIdFixture(options: { birthDate: string; gender?: "male" | "female"; governorate?: string; seed?: string }): NationalIdFixture {
  const date = utcDate(options.birthDate);
  const year = date.getUTCFullYear();
  if (year < 1900 || year > 2099) throw new Error("birthDate must be between 1900 and 2099");
  const gender = options.gender ?? "male";
  const governorate = lookupGovernorate(options.governorate ?? "01");
  if (!governorate.found) throw new Error(`unknown governorate "${options.governorate}"`);
  if (governorate.found.code === "88") throw new Error("governorate 88 (outside Egypt) cannot appear in a national ID");
  const random = seededRandom(options.seed ?? `${options.birthDate}-${gender}-${governorate.found.code}`);
  const century = year >= 2000 ? "3" : "2";
  const yy = String(year % 100).padStart(2, "0");
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  const serial = String(intSeeded(random, 0, 999)).padStart(3, "0");
  const genderDigit = gender === "male" ? intSeeded(random, 0, 4) * 2 + 1 : intSeeded(random, 0, 4) * 2;
  const sequence = intSeeded(random, 0, 9);
  const id = `${century}${yy}${mm}${dd}${governorate.found.code}${serial}${genderDigit}${sequence}`;
  return {
    id,
    birthDate: isoOf(date),
    gender,
    governorate: governorate.found.nameAr,
    governorateCode: governorate.found.code,
    note: "generated fixture: valid structure, no real person, last digit is a sequence digit",
  };
}

export interface DstInfo {
  iso: string;
  local: string;
  offsetHours: number;
  dstActive: boolean;
  standardOffsetHours: number;
  nextTransition: { iso: string; local: string; to: string } | null;
}

function localParts(ts: number, timeZone: string): string {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const out: Record<string, string> = {};
  for (const part of fmt.formatToParts(new Date(ts))) out[part.type] = part.value;
  const hour = out.hour === "24" ? "00" : out.hour;
  return `${out.year}-${out.month}-${out.day} ${hour}:${out.minute}:${out.second}`;
}

/**
 * Egyptian clock details for an instant: the UTC offset, whether daylight
 * saving time is in force (Egypt reintroduced DST in 2023, UTC+3 in summer),
 * and the next offset change.
 */
export function egyptDstInfo(iso: string, options: { timeZone?: string; lookaheadDays?: number } = {}): DstInfo {
  const timeZone = options.timeZone ?? "Africa/Cairo";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) throw new Error(`invalid date "${iso}"`);
  const ts = date.getTime();
  const offsetMs = offsetAt(ts, timeZone);
  const standardOffsetHours = 2;
  const lookaheadDays = Math.min(500, Math.max(1, options.lookaheadDays ?? 370));
  let nextTransition: DstInfo["nextTransition"] = null;
  let previous = offsetMs;
  for (let day = 1; day <= lookaheadDays; day++) {
    const probe = ts + day * 86400000;
    const offset = offsetAt(probe, timeZone);
    if (offset !== previous) {
      let low = probe - 86400000;
      let high = probe;
      while (high - low > 3600000) {
        const mid = low + Math.floor((high - low) / 2);
        if (offsetAt(mid, timeZone) === previous) low = mid;
        else high = mid;
      }
      nextTransition = {
        iso: new Date(high).toISOString(),
        local: localParts(high, timeZone),
        to: offsetAt(high, timeZone) > previous ? "DST" : "standard time",
      };
      break;
    }
    previous = offset;
  }
  return {
    iso: date.toISOString(),
    local: localParts(ts, timeZone),
    offsetHours: offsetMs / 3600000,
    dstActive: offsetMs / 3600000 > standardOffsetHours,
    standardOffsetHours,
    nextTransition,
  };
}
