/** Hijri (Umm al-Qura) conversion and Egyptian date formatting. */

export const HIJRI_MONTHS = [
  "محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة",
  "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة",
];

export const AR_WEEKDAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

export interface HijriDate {
  year: number;
  month: number;
  day: number;
  monthName: string;
}

function parts(ts: number, timeZone: string, calendar: string): { year: number; month: number; day: number } {
  const fmt = new Intl.DateTimeFormat(`en-u-ca-${calendar}`, {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  });
  const out: Record<string, string> = {};
  for (const p of fmt.formatToParts(new Date(ts))) out[p.type] = p.value;
  const year = Number((out.year ?? "").replace(/[^0-9]/g, ""));
  return { year, month: Number(out.month), day: Number(out.day) };
}

/** UTC offset in milliseconds for an instant in a timezone. */
export function offsetAt(ts: number, timeZone: string): number {
  const fmt = new Intl.DateTimeFormat("en-US", {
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
  for (const p of fmt.formatToParts(new Date(ts))) out[p.type] = p.value;
  const asUtc = Date.UTC(
    Number(out.year),
    Number(out.month) - 1,
    Number(out.day),
    Number(out.hour === "24" ? "0" : out.hour),
    Number(out.minute),
    Number(out.second),
  );
  return asUtc - ts;
}

/** Build a UTC instant for a wall-clock time in the given timezone. */
export function zonedToUtc(year: number, month: number, day: number, hour: number, minute: number, timeZone: string): number {
  const guess = Date.UTC(year, month - 1, day, hour, minute, 0);
  let ts = guess - offsetAt(guess, timeZone);
  ts = guess - offsetAt(ts, timeZone);
  return ts;
}

/** Gregorian -> Hijri (Umm al-Qura). */
export function gregorianToHijri(date: Date | string | number, timeZone = "Africa/Cairo"): HijriDate {
  const ts = typeof date === "object" ? date.getTime() : new Date(date).getTime();
  if (Number.isNaN(ts)) throw new Error("invalid date");
  const h = parts(ts, timeZone, "islamic-umalqura");
  return { ...h, monthName: HIJRI_MONTHS[h.month - 1] ?? "" };
}

/** Hijri (Umm al-Qura) -> Gregorian date at 12:00 local time in the given timezone. */
export function hijriToGregorian(year: number, month: number, day: number, timeZone = "Africa/Cairo"): Date {
  if (!Number.isInteger(year) || year < 1 || year > 1600) throw new Error("hijri year must be between 1 and 1600");
  if (month < 1 || month > 12) throw new Error("hijri month must be 1-12");
  if (day < 1 || day > 30) throw new Error("hijri day must be 1-30");
  const key = (h: { year: number; month: number; day: number }): number => h.year * 10000 + h.month * 100 + h.day;
  const targetKey = key({ year, month, day });
  const epoch = Date.UTC(622, 6, 19, 12, 0, 0);
  const approx = epoch + Math.round((year - 1) * 354.367 + (month - 1) * 29.5 + (day - 1)) * 86400000;
  let loDay = Math.floor((approx - 200 * 86400000) / 86400000);
  let hiDay = Math.floor((approx + 200 * 86400000) / 86400000);
  while (loDay < hiDay) {
    const midDay = Math.floor((loDay + hiDay) / 2);
    const probe = midDay * 86400000 + 12 * 3600000;
    if (key(parts(probe, timeZone, "islamic-umalqura")) < targetKey) loDay = midDay + 1;
    else hiDay = midDay;
  }
  const ts = loDay * 86400000 + 12 * 3600000;
  const found = parts(ts, timeZone, "islamic-umalqura");
  if (key(found) !== targetKey) {
    throw new Error(`${year}-${month}-${day} Hijri does not exist in the Umm al-Qura calendar`);
  }
  const g = parts(ts, timeZone, "gregory");
  return new Date(zonedToUtc(g.year, g.month, g.day, 12, 0, timeZone));
}

/** Arabic display form of a Hijri date: "٢٨ جمادى الآخرة ١٤٤٨ هـ". */
export function formatHijriArabic(h: HijriDate): string {
  const digits = (n: number): string => String(n).replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
  return `${digits(h.day)} ${h.monthName} ${digits(h.year)} هـ`;
}

export interface EgyptianDateOptions {
  timeZone?: string;
  style?: "long" | "medium" | "short";
  withTime?: boolean;
  arabicDigits?: boolean;
}

/** Format a date the way an Egyptian reader expects: "الثلاثاء، ٨ ديسمبر ٢٠٢٦". */
export function formatEgyptianDate(date: Date | string | number, options: EgyptianDateOptions = {}): string {
  const o = { timeZone: "Africa/Cairo", style: "long" as "long" | "medium" | "short", withTime: false, arabicDigits: true, ...options };
  const ts = typeof date === "object" ? date.getTime() : new Date(date).getTime();
  if (Number.isNaN(ts)) throw new Error("invalid date");
  const dateStyle = o.style === "long" ? "full" : o.style === "medium" ? "long" : "medium";
  const fmt = new Intl.DateTimeFormat("ar-EG", {
    timeZone: o.timeZone,
    dateStyle: dateStyle as "full" | "long" | "medium",
    ...(o.withTime ? { timeStyle: "short" as const } : {}),
    numberingSystem: o.arabicDigits ? "arab" : "latn",
  });
  return fmt.format(new Date(ts));
}

/** Arabic relative time: "من ٣ ساعات", "بعد ٥ دقايق", "من ٣٠ ثانية". */
export function relativeArabic(target: Date | string | number, now: Date = new Date(), arabicDigits = true): string {
  const ts = typeof target === "object" ? target.getTime() : new Date(target).getTime();
  if (Number.isNaN(ts)) throw new Error("invalid date");
  const diff = ts - now.getTime();
  const future = diff > 0;
  const seconds = Math.abs(diff) / 1000;

  interface Unit {
    size: number;
    single: string;
    dual: string;
    plural: string;
    many: string;
  }
  const units: Unit[] = [
    { size: 60, single: "ثانية", dual: "ثانيتين", plural: "ثواني", many: "ثانية" },
    { size: 3600, single: "دقيقة", dual: "دقيقتين", plural: "دقايق", many: "دقيقة" },
    { size: 86400, single: "ساعة", dual: "ساعتين", plural: "ساعات", many: "ساعة" },
    { size: 86400 * 30, single: "يوم", dual: "يومين", plural: "أيام", many: "يوم" },
    { size: 86400 * 365, single: "شهر", dual: "شهرين", plural: "شهور", many: "شهر" },
    { size: Number.POSITIVE_INFINITY, single: "سنة", dual: "سنتين", plural: "سنين", many: "سنة" },
  ];
  const previousSize = (index: number): number => (index === 0 ? 1 : units[index - 1].size);
  let chosen = units[units.length - 1];
  let value = Math.round(seconds / (86400 * 365));
  for (let i = 0; i < units.length; i++) {
    if (seconds < units[i].size) {
      chosen = units[i];
      value = Math.max(1, Math.round(seconds / previousSize(i)));
      break;
    }
  }
  const prefix = future ? "بعد" : "من";
  // Arabic drops the numeral for one and two: "من ساعة", "من ساعتين", then "من ٣ ساعات".
  if (value === 1) return `${prefix} ${chosen.single}`;
  if (value === 2) return `${prefix} ${chosen.dual}`;
  const label = value <= 10 ? chosen.plural : chosen.many;
  const digits = arabicDigits ? String(value).replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]) : String(value);
  return `${prefix} ${digits} ${label}`;
}
