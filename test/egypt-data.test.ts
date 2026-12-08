import assert from "node:assert/strict";
import { test } from "node:test";
import {
  AREA_CODES,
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
} from "../src/lib/egypt-data.js";
import { parseEgyptianNationalId } from "../src/lib/phone.js";

test("governorates resolve by code, Arabic name, English name, capital and ISO code", () => {
  assert.equal(GOVERNORATES.length, 28);
  assert.equal(GOVERNORATES.filter((g) => g.region === "Sinai").length, 2);
  assert.equal(lookupGovernorate("02").found?.nameEn, "Alexandria");
  assert.equal(lookupGovernorate("2").found?.nameEn, "Alexandria");
  assert.equal(lookupGovernorate("الإسكندرية").found?.code, "02");
  assert.equal(lookupGovernorate("اسكندريه").found?.code, "02");
  assert.equal(lookupGovernorate("Shibin El Kom").found?.nameEn, "Monufia");
  assert.equal(lookupGovernorate("EG-ALX").found?.code, "02");
  assert.equal(lookupGovernorate("الغردقة").found?.code, "31");
  assert.equal(lookupGovernorate("atlantis").found, null);
  assert.equal(lookupGovernorate("القاهرة").matchedBy, "arabic_name");
});

test("landline area codes resolve by code and by city", () => {
  assert.equal(AREA_CODES.length, 27);
  assert.equal(lookupAreaCode("040").matches[0].cityEn, "Tanta");
  assert.equal(lookupAreaCode("40").matches[0].cityEn, "Tanta");
  assert.equal(lookupAreaCode("Tanta").matches[0].code, "40");
  assert.equal(lookupAreaCode("طنطا").matches[0].code, "40");
  assert.equal(lookupAreaCode("القاهرة").matches[0].code, "2");
  assert.equal(lookupAreaCode("nowhere").matches.length, 0);
});

test("landline numbers split into area code, city and subscriber", () => {
  const tanta = parseEgyptianLandline("040 222 2222");
  assert.equal(tanta.valid, true);
  assert.equal(tanta.areaCode, "40");
  assert.equal(tanta.city, "Tanta");
  assert.equal(tanta.subscriber, "2222222");
  assert.equal(tanta.national, "0402222222");
  assert.equal(tanta.e164, "+20402222222");
  assert.deepEqual(tanta.governorates, ["16"]);

  const cairo = parseEgyptianLandline("+20 2 2345 6789");
  assert.equal(cairo.valid, true);
  assert.equal(cairo.areaCode, "2");
  assert.equal(cairo.subscriber?.length, 8);
  assert.equal(cairo.e164, "+20223456789");

  const shortSubscriber = parseEgyptianLandline("040 222 222");
  assert.equal(shortSubscriber.valid, false);
  assert.match(shortSubscriber.reason ?? "", /7 digits after the 40 area code/);

  const mobile = parseEgyptianLandline("01012345678");
  assert.equal(mobile.valid, false);
  assert.match(mobile.reason ?? "", /mobile number/);

  assert.equal(parseEgyptianLandline("0999999999").valid, false);
});

test("cash breaks into Egyptian banknotes and coins", () => {
  const breakdown = egpBreakdown(1234.75);
  assert.equal(breakdown.pieces, 14);
  assert.equal(breakdown.remainder, 0);
  assert.deepEqual(
    breakdown.counts.map((c) => [c.label, c.count]),
    [["200 جنيه", 6], ["20 جنيه", 1], ["10 جنيه", 1], ["1 جنيه", 4], ["50 قرش", 1], ["25 قرش", 1]],
  );
  assert.equal(egpBreakdown(0.3).remainder, 0.05);
  assert.equal(egpBreakdown(-200).counts[0].count, 1);
});

test("VAT adds and extracts at the standard rate", () => {
  const added = egVat(1000);
  assert.deepEqual(added, { mode: "add", rate: 14, base: 1000, vat: 140, total: 1140 });
  const extracted = egVat(1140, { mode: "extract" });
  assert.equal(extracted.base, 1000);
  assert.equal(extracted.vat, 140);
  assert.equal(egVat(99.99).total, 113.99);
  assert.equal(egVat(100, { rate: 5 }).vat, 5);
  assert.throws(() => egVat(100, { rate: 200 }), /between 0 and 100/);
});

test("working days skip the Friday and Saturday weekend and any holidays", () => {
  assert.equal(checkWorkday("2026-12-11").reason, "weekend");
  assert.equal(checkWorkday("2026-12-09").workday, true);
  assert.equal(checkWorkday("2026-12-25", { holidays: ["2026-12-25"] }).reason, "holiday");

  const forward = addWorkdays("2026-12-09", 5);
  assert.equal(forward.end, "2026-12-16");
  assert.equal(forward.skippedWeekend, 2);

  const backward = addWorkdays("2026-12-13", -1);
  assert.equal(backward.end, "2026-12-10");

  const counted = countWorkdays("2026-12-01", "2026-12-31", { holidays: ["2026-12-25"] });
  assert.equal(counted.totalDays, 31);
  assert.equal(counted.workdays, 23);
  assert.equal(counted.holidays, 1);
  assert.equal(counted.weekendDays, 7);
});

test("national ID fixtures validate and keep the fields they were built from", () => {
  const fixture = nationalIdFixture({ birthDate: "2000-10-10", gender: "male", governorate: "02", seed: "s1" });
  assert.equal(fixture.id.length, 14);
  assert.match(fixture.id, /^\d{14}$/);
  assert.equal(fixture.governorateCode, "02");
  const parsed = parseEgyptianNationalId(fixture.id, new Date("2026-12-09T00:00:00Z"));
  assert.equal(parsed.valid, true);
  assert.equal(parsed.birthDate, "2000-10-10");
  assert.equal(parsed.gender, "male");
  assert.equal(parsed.governorate, "الإسكندرية");

  const female = nationalIdFixture({ birthDate: "1995-03-07", gender: "female", governorate: "16", seed: "s1" });
  assert.equal(parseEgyptianNationalId(female.id, new Date("2026-12-09T00:00:00Z")).gender, "female");
  assert.equal(nationalIdFixture({ birthDate: "2000-10-10", governorate: "02", seed: "s1" }).id, fixture.id);
  assert.throws(() => nationalIdFixture({ birthDate: "1899-01-01" }), /between 1900 and 2099/);
  assert.throws(() => nationalIdFixture({ birthDate: "2000-10-10", governorate: "88" }), /outside Egypt/);
});

test("Coptic dates convert both ways and agree with the known New Year and Christmas", () => {
  assert.deepEqual(gregorianToCoptic(2024, 9, 11), {
    year: 1741,
    month: 1,
    day: 1,
    monthAr: "توت",
    monthEn: "Tout",
    formatted: "1 توت 1741",
  });
  assert.equal(gregorianToCoptic(2023, 9, 12).year, 1740);
  assert.equal(gregorianToCoptic(2023, 9, 12).month, 1);
  const christmas = gregorianToCoptic(2026, 1, 7);
  assert.deepEqual([christmas.year, christmas.month, christmas.day], [1742, 4, 29]);
  assert.equal(christmas.monthAr, "كياهك");
  assert.equal(copticToGregorian(1741, 1, 1).iso, "2024-09-11");
  assert.equal(copticToGregorian(1742, 4, 29).iso, "2026-01-07");
  assert.equal(copticToGregorian(1743, 13, 6).iso, "2027-09-11");
  assert.throws(() => copticToGregorian(1741, 13, 6), /1-5/);
  assert.throws(() => copticToGregorian(1741, 14, 1), /1-13/);
});

test("Egyptian DST is reported with the next clock change", () => {
  const summer = egyptDstInfo("2026-07-01T12:00:00Z");
  assert.equal(summer.offsetHours, 3);
  assert.equal(summer.dstActive, true);
  assert.equal(summer.local, "2026-07-01 15:00:00");
  assert.ok(summer.nextTransition);
  assert.equal(summer.nextTransition?.to, "standard time");

  const winter = egyptDstInfo("2026-01-15T12:00:00Z");
  assert.equal(winter.offsetHours, 2);
  assert.equal(winter.dstActive, false);
  assert.equal(winter.nextTransition?.to, "DST");
  assert.throws(() => egyptDstInfo("not a date"), /invalid date/);
});
