import assert from "node:assert/strict";
import { test } from "node:test";
import {
  formatEgyptianDate,
  formatHijriArabic,
  gregorianToHijri,
  hijriToGregorian,
  relativeArabic,
} from "../src/lib/dates.js";

test("gregorian to hijri", () => {
  const h = gregorianToHijri("2026-12-08T12:00:00Z");
  assert.deepEqual({ year: h.year, month: h.month, day: h.day }, { year: 1448, month: 6, day: 28 });
  assert.equal(h.monthName, "جمادى الآخرة");
});

test("hijri to gregorian", () => {
  const g = hijriToGregorian(1448, 6, 28);
  assert.equal(g.toISOString().slice(0, 10), "2026-12-08");
});

test("round trip over many dates", () => {
  for (const iso of ["2026-01-01", "2000-10-10", "2024-03-11", "2027-06-30", "1999-12-31"]) {
    const h = gregorianToHijri(`${iso}T12:00:00Z`);
    const back = hijriToGregorian(h.year, h.month, h.day);
    assert.equal(back.toISOString().slice(0, 10), iso, `round trip failed for ${iso}`);
  }
});

test("hijri display string uses Arabic digits", () => {
  assert.equal(formatHijriArabic({ year: 1448, month: 6, day: 28, monthName: "جمادى الآخرة" }), "٢٨ جمادى الآخرة ١٤٤٨ هـ");
});

test("Egyptian date formatting", () => {
  const formatted = formatEgyptianDate("2026-12-08T12:00:00Z", { timeZone: "Africa/Cairo" });
  assert.ok(formatted.includes("ديسمبر"), formatted);
  assert.ok(formatted.includes("٢٠٢٦"), formatted);
  assert.ok(formatted.includes("الثلاثاء"), formatted);
});

test("relative Arabic time", () => {
  const now = new Date("2026-12-08T12:00:00Z");
  assert.equal(relativeArabic(new Date("2026-12-08T09:00:00Z"), now), "من ٣ ساعات");
  assert.equal(relativeArabic(new Date("2026-12-08T14:30:00Z"), now), "بعد ٣ ساعات");
  assert.equal(relativeArabic(new Date("2026-12-08T11:59:30Z"), now), "من ٣٠ ثانية");
  assert.equal(relativeArabic(new Date("2026-12-08T11:00:00Z"), now), "من ساعة");
  assert.equal(relativeArabic(new Date("2026-12-08T10:00:00Z"), now), "من ساعتين");
});
