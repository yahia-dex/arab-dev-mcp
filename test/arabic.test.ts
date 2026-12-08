import assert from "node:assert/strict";
import { test } from "node:test";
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
} from "../src/lib/arabic.js";

test("digit conversion both ways", () => {
  assert.equal(toAsciiDigits("١٢٣٤٥٦٧٨٩٠"), "1234567890");
  assert.equal(toAsciiDigits("۰۱۲۳"), "0123");
  assert.equal(toArabicDigits("2026"), "٢٠٢٦");
  assert.equal(toArabicDigits("12", "eastern"), "۱۲");
});

test("normalize removes harakat and unifies alef/ya", () => {
  assert.equal(normalizeArabic("أَحْمَدْ"), "احمد");
  assert.equal(normalizeArabic("إِبْرَاهِيم"), "ابراهيم");
  assert.equal(normalizeArabic("مُصْطَفَى"), "مصطفي");
  assert.equal(normalizeArabic("مدرسة", { taMarbuta: true }), "مدرسه");
  assert.equal(normalizeArabic("سـلام"), "سلام");
  assert.equal(normalizeArabic("سعر ٢٠ ج.م", { digits: "ascii" }), "سعر 20 ج.م");
});

test("slugify transliterates Arabic to a URL-safe slug", () => {
  assert.equal(slugifyArabic("مراجعة رياضيات للثانوية العامة"), "mragaa-ryadyat-llthanwya-alaama");
  assert.equal(slugifyArabic("سنة 2026"), "sna-2026");
  assert.equal(slugifyArabic("مراجعة رياضيات", { ja: "j" }).startsWith("mrajaa"), true);
  const capped = slugifyArabic("مراجعة رياضيات للثانوية العامة والشهادة الثانوية", { maxLength: 20 });
  assert.ok(capped.length <= 20, `slug ${capped} should be <= 20 chars`);
  assert.ok(!capped.endsWith("-"));
  assert.equal(slugifyArabic("مرحبا", { separator: "_" }), "mrhba");
});

test("pdf cleanup joins broken lines and drops page numbers", () => {
  const raw = "ده نص مقطوع\nفي وسط الجملة.\n12\nعلى فكرة (كده\n";
  const { text, stats } = cleanPdfText(raw);
  assert.equal(text, "ده نص مقطوع في وسط الجملة.\nعلى فكرة (كده");
  assert.equal(stats.joinedLines, 1);
  assert.equal(stats.pageNumbersRemoved, 1);
});

test("pdf cleanup drops page numbers written in Arabic-Indic digits", () => {
  const { text, stats } = cleanPdfText("نص أول\n١٢\nنص تاني\nصفحة ١٣", { joinLines: false });
  assert.equal(text, "نص أول\nنص تاني");
  assert.equal(stats.pageNumbersRemoved, 2);
});

test("pdf cleanup fixes mirrored brackets in Arabic lines", () => {
  const { text, stats } = cleanPdfText("نص عربي )قوس( غلط");
  assert.equal(text, "نص عربي (قوس) غلط");
  assert.equal(stats.mirroredBracketsFixed, 1);
});

test("bidi inspection finds invisible controls", () => {
  const result = inspectBidi("ملف\u202Eexe.txt");
  assert.equal(result.findings.length, 1);
  assert.equal(result.findings[0].name, "RLO");
  assert.equal(result.direction, "mixed");
  assert.ok(result.warnings.length >= 2);
});

test("text stats count words and Arabic ratio", () => {
  const stats = textStats("الطالب بيذاكر كل يوم. الطالب بيحل أسئلة كتير!", { topWords: 2 });
  assert.equal(stats.words, 8);
  assert.equal(stats.sentences, 2);
  assert.equal(stats.arabicRatio, 1);
  assert.equal(stats.topWords[0].word, "الطالب");
  assert.equal(stats.topWords[0].count, 2);
});

test("search key folds hamza and diacritics", () => {
  assert.equal(arabicSearchKey("إِبْرَاهِيم"), "ابراهيم");
  assert.equal(arabicSearchKey("مدرسة"), "مدرسه");
  assert.equal(arabicSearchKey("سعر ٢٠ ج.م"), "سعر 20 ج م");
});

test("Arabic collation sorts by letter, not code point", () => {
  assert.deepEqual(sortArabic(["شادي", "أحمد", "باسم", "إبراهيم"]), ["إبراهيم", "أحمد", "باسم", "شادي"]);
  assert.deepEqual(sortArabic(["ب", "أ", "ج"], { direction: "desc" }), ["ج", "ب", "أ"]);
});

test("hasArabic detects Arabic letters", () => {
  assert.equal(hasArabic("hello مرحبا"), true);
  assert.equal(hasArabic("hello"), false);
});
