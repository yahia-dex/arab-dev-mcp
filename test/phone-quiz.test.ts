import assert from "node:assert/strict";
import { test } from "node:test";
import { parseEgyptianNationalId, parseEgyptianPhone } from "../src/lib/phone.js";
import { parseQuizText, validateQuestions } from "../src/lib/quiz.js";

test("Egyptian mobile numbers normalize to E.164 with the right operator", () => {
  const vodafone = parseEgyptianPhone("01012345678");
  assert.equal(vodafone.valid, true);
  assert.equal(vodafone.e164, "+201012345678");
  assert.equal(vodafone.operator, "Vodafone");
  assert.equal(parseEgyptianPhone("01112345678").operator, "Etisalat (e&)");
  assert.equal(parseEgyptianPhone("01212345678").operator, "Orange");
  assert.equal(parseEgyptianPhone("01512345678").operator, "WE (Telecom Egypt)");
  assert.equal(parseEgyptianPhone("+20 10 1234 5678").e164, "+201012345678");
  assert.equal(parseEgyptianPhone("00201012345678").e164, "+201012345678");
  assert.equal(parseEgyptianPhone("٠١٠١٢٣٤٥٦٧٨").e164, "+201012345678");
  assert.equal(parseEgyptianPhone("0101-234-5678").national, "01012345678");
});

test("bad Egyptian numbers are rejected with a reason", () => {
  const bad = parseEgyptianPhone("01312345678");
  assert.equal(bad.valid, false);
  assert.match(bad.reason ?? "", /010, 011, 012 or 015/);
  assert.equal(parseEgyptianPhone("0101234").valid, false);
});

test("landlines are recognized", () => {
  const landline = parseEgyptianPhone("0223456789");
  assert.equal(landline.valid, true);
  assert.equal(landline.kind, "landline");
  assert.equal(landline.e164, "+20223456789");
});

test("national ID decodes birth date, gender and governorate", () => {
  const result = parseEgyptianNationalId("30010150101234", new Date("2026-12-08T00:00:00Z"));
  assert.equal(result.valid, true);
  assert.equal(result.birthDate, "2000-10-15");
  assert.equal(result.gender, "male");
  assert.equal(result.governorate, "القاهرة");
  assert.equal(result.age, 26);
});

test("national ID rejects impossible parts", () => {
  assert.match(parseEgyptianNationalId("30013150101234").reason ?? "", /month/);
  assert.match(parseEgyptianNationalId("123").reason ?? "", /14 digits/);
  assert.match(parseEgyptianNationalId("30010159901234").reason ?? "", /governorate/);
});

test("valid question passes with no errors", () => {
  const result = validateQuestions({
    type: "mcq",
    question: "إيه ناتج ٢ + ٢؟",
    options: ["٣", "٤", "٥"],
    answer: 1,
    explanation: "٢ + ٢ = ٤",
    source: { year: 2025, session: "دور أول", subject: "رياضيات" },
  });
  assert.equal(result.valid, true);
  assert.equal(result.errors.length, 0);
  assert.equal(result.warnings.length, 0);
});

test("question validation catches real mistakes with paths", () => {
  const result = validateQuestions([
    { type: "mcq", question: "إيه ناتج ٢ + ٢؟", options: ["٣", "٤", "٤"], answer: 3 },
    { type: "true_false", question: "الأرض كروية", answer: "yes" },
  ]);
  assert.equal(result.valid, false);
  const codes = result.errors.map((e) => `${e.path}:${e.code}`);
  assert.ok(codes.includes("$[0].options[2]:duplicate_option"), codes.join(" | "));
  assert.ok(codes.includes("$[0].answer:answer_out_of_range"));
  assert.ok(codes.includes("$[1].answer:answer_must_be_boolean"));
  assert.equal(result.stats.total, 2);
});

test("exam text parses into structured questions", () => {
  const parsed = parseQuizText(
    "1) ما هو ناتج جمع ٢+٣؟\nأ) ٤\nب) ٥\nج) ٦\nالإجابة: ب\n2) عدد أيام الأسبوع\nأ) ٦\nب) ٧\nالإجابة: ب",
  );
  assert.equal(parsed.questions.length, 2);
  assert.equal(parsed.questions[0].options.length, 3);
  assert.equal(parsed.questions[0].answer, "ب");
  assert.equal(parsed.questions[0].type, "mcq");
  assert.deepEqual(parsed.unparsed, []);
});
