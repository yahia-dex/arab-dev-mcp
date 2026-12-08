import assert from "node:assert/strict";
import { test } from "node:test";
import { arabicLorem, isolateBidiRuns, justifyKashida, mirrorBrackets, truncateArabic, wrapArabicText } from "../src/lib/typography.js";
import { arabicOrdinal, arabicPlural, arabicStopwords, toArabizi } from "../src/lib/arabic-words.js";
import { dedupeArabic, fixKeyboardLayout, similarity } from "../src/lib/arabic-keys.js";

test("wrapping keeps every word, respects the width and rejoins to the original", () => {
  const text = "هذا نص عربي طويل نريد تقسيمه على أسطر بعرض محدد مع الحفاظ على الكلمات كاملة، ثم نتحقق من النتيجة";
  const wrapped = wrapArabicText(text, { width: 24 });
  assert.ok(wrapped.lines.length > 2);
  for (const width of wrapped.widths) assert.ok(width <= 24, `line width ${width} exceeds 24`);
  assert.equal(wrapped.lines.join(" "), text);
  assert.equal(wrapped.maxLineWidth, Math.max(...wrapped.widths));
});

test("wrapping keeps trailing Arabic punctuation with its word and splits over-long words", () => {
  const wrapped = wrapArabicText("كلمة ، أخرى", { width: 40 });
  assert.deepEqual(wrapped.lines, ["كلمة ، أخرى"]);
  const long = wrapArabicText("abcdefghijklmnopqrstuvwxyz", { width: 10 });
  assert.deepEqual(long.lines, ["abcdefghij", "klmnopqrst", "uvwxyz"]);
  const kept = wrapArabicText("abcdefghijklmnopqrstuvwxyz", { width: 10, breakLongWords: false });
  assert.deepEqual(kept.lines, ["abcdefghijklmnopqrstuvwxyz"]);
});

test("kashida justification reaches the target without stretching non-connecting letters", () => {
  const result = justifyKashida("بسم الله الرحمن الرحيم", { targetLength: 30 });
  assert.equal(result.text.length, 30);
  assert.equal(result.inserted, 8);
  assert.ok(result.text.includes("\u0640"));
  assert.ok(!/ر\u0640/.test(result.text), "ر does not connect forward, so no kashida may follow it");
  assert.equal(result.reason, null);

  const tooLong = justifyKashida("نص طويل بالفعل", { targetLength: 5 });
  assert.equal(tooLong.inserted, 0);
  assert.match(tooLong.reason ?? "", /longer than the target/);

  const noLetters = justifyKashida("12345", { targetLength: 9 });
  assert.equal(noLetters.inserted, 0);
  assert.match(noLetters.reason ?? "", /connects forward/);
});

test("truncation cuts on a word boundary and never leaves trailing punctuation", () => {
  const long = truncateArabic("مراجعة رياضيات للثانوية العامة الفصل الأول", { maxLength: 25 });
  assert.equal(long.truncated, true);
  assert.ok(long.text.endsWith("…"));
  assert.ok(long.text.length <= 25);
  assert.ok(!long.text.includes("، …"));

  const short = truncateArabic("نص قصير", { maxLength: 40 });
  assert.equal(short.truncated, false);
  assert.equal(short.text, "نص قصير");

  const hard = truncateArabic("abcdefghij", { maxLength: 5, mode: "char", ellipsis: "..." });
  assert.equal(hard.text, "ab...");
  assert.throws(() => truncateArabic("x", { maxLength: 0 }), /at least 1/);
});

test("brackets and arrows mirror for right-to-left display", () => {
  const mirrored = mirrorBrackets("(مرحبا) [بك] «في» ←");
  assert.equal(mirrored.text, ")مرحبا( ]بك[ »في« →");
  assert.equal(mirrored.replaced, 7);
  assert.equal(mirrorBrackets("لا شيء هنا").replaced, 0);
});

test("Latin and number runs inside Arabic are wrapped in bidi isolates", () => {
  const isolated = isolateBidiRuns("سعر iPhone 15 برو 250 دولار");
  assert.equal(isolated.count, 2);
  assert.deepEqual(isolated.runs, ["iPhone 15", "250"]);
  assert.ok(isolated.text.includes("\u2066iPhone 15\u2069"));
  assert.ok(isolated.text.includes("\u2066250\u2069"));
  assert.equal(isolateBidiRuns("سعر 250 دولار").count, 1);
  assert.equal(isolateBidiRuns("pure english text").count, 0);
  assert.equal(isolateBidiRuns("سعر 250 دولار", { kind: "fsi" }).text.includes("\u2068"), true);
});

test("Arabic placeholder text is seeded and shaped like prose", () => {
  const first = arabicLorem({ paragraphs: 2, sentencesPerParagraph: 3, seed: "demo" });
  const again = arabicLorem({ paragraphs: 2, sentencesPerParagraph: 3, seed: "demo" });
  const other = arabicLorem({ paragraphs: 2, sentencesPerParagraph: 3, seed: "different" });
  assert.equal(first.text, again.text);
  assert.notEqual(first.text, other.text);
  assert.equal(first.paragraphs, 2);
  assert.equal(first.sentences, 6);
  assert.ok(first.words > 20);
  assert.equal(first.text.split("\n\n").length, 2);
  for (const sentence of first.text.split(". ")) assert.match(sentence.trim(), /[\u0621-\u064A]/);
});

test("counted nouns pick the right Arabic form", () => {
  const forms = { one: "كتاب", two: "كتابان", few: "كتب", many: "كتاباً" };
  assert.equal(arabicPlural(0, forms).form, "zero");
  assert.equal(arabicPlural(1, forms).word, "كتاب");
  assert.equal(arabicPlural(2, forms).word, "كتابان");
  assert.equal(arabicPlural(3, forms).word, "كتب");
  assert.equal(arabicPlural(10, forms).word, "كتب");
  assert.equal(arabicPlural(11, forms).word, "كتاباً");
  assert.equal(arabicPlural(99, forms).word, "كتاباً");
  assert.equal(arabicPlural(100, forms).word, "كتاب");
  assert.equal(arabicPlural(101, forms).word, "كتاب");
  assert.equal(arabicPlural(103, forms).word, "كتب");
  assert.equal(arabicPlural(-3, forms).word, "كتب");
});

test("ordinals spell 1 to 100 in both genders", () => {
  assert.equal(arabicOrdinal(1).word, "الأول");
  assert.equal(arabicOrdinal(1, { feminine: true }).word, "الأولى");
  assert.equal(arabicOrdinal(10).word, "العاشر");
  assert.equal(arabicOrdinal(11).word, "الحادي عشر");
  assert.equal(arabicOrdinal(12, { feminine: true }).word, "الثانية عشرة");
  assert.equal(arabicOrdinal(20).word, "العشرون");
  assert.equal(arabicOrdinal(21).word, "الحادي والعشرون");
  assert.equal(arabicOrdinal(21, { feminine: true }).word, "الحادية والعشرون");
  assert.equal(arabicOrdinal(100).word, "المئة");
  assert.throws(() => arabicOrdinal(101), /1 to 100/);
});

test("keyboard layout repair goes both ways", () => {
  assert.equal(fixKeyboardLayout("hgsghl", "to_arabic").text, "السلام");
  assert.equal(fixKeyboardLayout("السلام", "to_latin").text, "hgsghl");
  assert.equal(fixKeyboardLayout("vf;", "to_arabic").text, "ربك");
  assert.equal(fixKeyboardLayout("abc", "to_arabic").changed, 3);
  assert.equal(fixKeyboardLayout("مرحبا", "to_latin").changed, 5);
});

test("similarity and dedupe group Arabic spellings of the same string", () => {
  assert.equal(similarity("أحمد علي", "احمد على"), 1);
  assert.ok(similarity("محمد حسن", "محمد حسين") > 0.5);
  assert.ok(similarity("محمد حسن", "محمود عبد الله") < 0.5);

  const grouped = dedupeArabic(["أحمد محمد علي", "احمد محمد على", "محمود حسن", "أحمد محمد على"]);
  assert.equal(grouped.groupCount, 2);
  assert.equal(grouped.duplicateCount, 2);
  assert.equal(grouped.groups[0].representative, "أحمد محمد علي");
  assert.deepEqual(grouped.groups[0].members.map((m) => m.index), [0, 1, 3]);
  assert.equal(grouped.groups[1].members.length, 1);
});

test("stopwords can be detected, removed or listed", () => {
  const text = "ذهب الطالب في المدرسة من الصباح على قدميه";
  const detected = arabicStopwords(text);
  assert.equal(detected.count, 3);
  assert.deepEqual(detected.words.map((w) => w.word).sort(), ["على", "في", "من"]);
  assert.equal(arabicStopwords(text, "remove").text, "ذهب الطالب المدرسة الصباح قدميه");
  const listed = arabicStopwords("", "list");
  assert.ok(listed.count > 80);
  assert.ok(listed.text.includes("في"));
});

test("Arabizi transliteration writes Egyptian chat Latin", () => {
  const arabizi = toArabizi("عايز أروح البيت");
  assert.equal(arabizi.text, "3ayz arw7 albyt");
  assert.equal(arabizi.words, 3);
  assert.deepEqual(arabizi.unmapped, []);
  const plain = toArabizi("عايز أروح البيت", { digits: false });
  assert.ok(!/[0-9]/.test(plain.text));
  assert.ok(plain.text.startsWith("aayz"));
});
