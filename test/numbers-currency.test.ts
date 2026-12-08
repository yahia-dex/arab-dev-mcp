import assert from "node:assert/strict";
import { test } from "node:test";
import { amountToArabicWords, integerToArabicWords } from "../src/lib/numbers-ar.js";
import { formatEgp, parseEgp } from "../src/lib/currency.js";

test("integer to Arabic words", () => {
  assert.equal(integerToArabicWords(0), "صفر");
  assert.equal(integerToArabicWords(1), "واحد");
  assert.equal(integerToArabicWords(2), "اثنان");
  assert.equal(integerToArabicWords(11), "أحد عشر");
  assert.equal(integerToArabicWords(21), "واحد وعشرون");
  assert.equal(integerToArabicWords(100), "مئة");
  assert.equal(integerToArabicWords(200), "مئتان");
  assert.equal(integerToArabicWords(1000), "ألف");
  assert.equal(integerToArabicWords(2000), "ألفان");
  assert.equal(integerToArabicWords(3500), "ثلاثة آلاف وخمسمئة");
  assert.equal(integerToArabicWords(1235), "ألف ومئتان وخمسة وثلاثون");
  assert.equal(integerToArabicWords(1000000), "مليون");
  assert.equal(integerToArabicWords(2500000), "مليونان وخمسمئة ألف");
});

test("money words follow Egyptian invoice style", () => {
  assert.equal(amountToArabicWords(1), "جنيه واحد");
  assert.equal(amountToArabicWords(2), "جنيهان");
  assert.equal(amountToArabicWords(3), "ثلاثة جنيهات");
  assert.equal(amountToArabicWords(1235.75), "ألف ومئتان وخمسة وثلاثون جنيهاً وخمسة وسبعون قرشاً");
  assert.equal(
    amountToArabicWords(1235.75, { prefix: true, suffix: true }),
    "فقط ألف ومئتان وخمسة وثلاثون جنيهاً وخمسة وسبعون قرشاً لا غير",
  );
  assert.equal(amountToArabicWords(0.5), "خمسون قرشاً");
  assert.equal(amountToArabicWords(12, { currency: "none" }), "اثنا عشر");
});

test("EGP formatting", () => {
  assert.equal(formatEgp(12345.6), "12,345.60 ج.م");
  assert.equal(formatEgp(12345.6, { digits: "arabic", thousands: "\u066C", decimalMark: "\u066B" }), "١٢٬٣٤٥٫٦٠ ج.م");
  assert.equal(formatEgp(12345.6, { style: "code" }), "EGP 12,345.60");
  assert.equal(formatEgp(12345.6, { style: "name" }), "12,345.60 جنيه مصري");
  assert.equal(formatEgp(1000, { decimals: 0 }), "1,000 ج.م");
  assert.equal(formatEgp(-5.5), "-5.50 ج.م");
  assert.equal(formatEgp(0, { style: "code", placement: "after" }), "0.00 EGP");
});

test("EGP parsing handles Arabic separators, code style and negatives", () => {
  assert.equal(parseEgp("١٢٬٣٤٥٫٦٧ ج.م").value, 12345.67);
  assert.equal(parseEgp("EGP 12,345.67").value, 12345.67);
  assert.equal(parseEgp("12,345.67 ج.م").currency, "EGP");
  assert.equal(parseEgp("(1,200)").value, -1200);
  assert.equal(parseEgp("١٢٣٤ جنيهاً").value, 1234);
  assert.equal(parseEgp("سالب 500 ج.م").negative, true);
  assert.throws(() => parseEgp("مفيش رقم هنا"));
});
