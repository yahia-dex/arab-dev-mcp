import assert from "node:assert/strict";
import { test } from "node:test";
import { egyptianGrade, gradeQuiz, quizBankStats, quizToGift, quizToMarkdown, sampleQuiz, shuffleQuiz } from "../src/lib/quiz-bank.js";

const BANK = [
  { id: "q1", type: "mcq", question: "ما عاصمة مصر؟", options: ["القاهرة", "الجيزة", "أسيوط"], answer: 0, difficulty: "easy", source: { year: 2024 } },
  { id: "q2", type: "mcq", question: "كم عدد محافظات مصر؟", options: ["25", "27", "29"], answer: 1, difficulty: "medium", source: { year: 2023 } },
  { id: "q3", type: "true_false", question: "النيل يمر بالقاهرة.", answer: true, difficulty: "easy", source: { year: 2024 } },
  { id: "q4", type: "short_answer", question: "اكتب اسم أطول نهر في العالم.", answer: "النيل|نهر النيل", difficulty: "hard", source: { year: 2024 } },
  { id: "q5", type: "essay", question: "اشرح أهمية قناة السويس للاقتصاد المصري بالتفصيل.", answer: "قناة السويس مصدر مهم للعملة الصعبة وتسهل التجارة العالمية.", difficulty: "hard", source: { year: 2022 } },
];

test("shuffling remaps the answer index so the key stays correct", () => {
  const result = shuffleQuiz(BANK, { seed: "variant-a" });
  assert.equal(result.seed, "variant-a");
  assert.equal(result.questions.length, BANK.length);
  const originalOptions = BANK[0].options as string[];
  const originalAnswer = BANK[0].answer as number;
  const shuffled = result.questions.find((q) => q.id === "q1");
  assert.ok(shuffled);
  const options = shuffled.options as string[];
  assert.equal(options[shuffled.answer as number], originalOptions[originalAnswer]);
  assert.deepEqual([...options].sort(), [...originalOptions].sort());
  assert.equal(typeof result.optionsShuffled, "number");
  assert.equal(result.order.length, BANK.length);
  assert.deepEqual(
    result.order.map((index) => BANK[index].id),
    result.questions.map((q) => q.id),
    "order maps each variant position back to the original question index",
  );
  assert.deepEqual([...result.order].sort((a, b) => a - b), BANK.map((_, index) => index));

  const again = shuffleQuiz(BANK, { seed: "variant-a" });
  assert.deepEqual(again.questions.map((q) => q.id), result.questions.map((q) => q.id));
  assert.deepEqual(again.questions[0].options, result.questions[0].options);

  const untouched = shuffleQuiz(BANK, { seed: "variant-a", shuffleQuestions: false, shuffleOptions: false });
  assert.deepEqual(untouched.questions.map((q) => q.id), BANK.map((q) => q.id));
  assert.deepEqual(untouched.order, BANK.map((_, index) => index));
  assert.equal(untouched.optionsShuffled, 0);
  assert.throws(() => shuffleQuiz("not an array"), /must be an array/);
});

test("grading accepts indexes, letters, Arabic true/false and folded short answers", () => {
  const graded = gradeQuiz(BANK, [1, "ج", "صح", "الاسكندرية", "شرح طويل"]);
  assert.equal(graded.maxScore, 4);
  assert.equal(graded.correct, 1, "only the صح answer is right: a wrong index, a letter pointing at the wrong option and a wrong city are not");
  assert.equal(graded.incorrect, 3);
  assert.equal(graded.percentage, 25);
  assert.equal(graded.pending, 1);
  assert.equal(graded.results[4].status, "pending");

  const perfect = gradeQuiz(BANK, [0, "ب", "صح", "نهر النيل", ""]);
  assert.equal(perfect.correct, 4);
  assert.equal(perfect.skipped, 0);
  assert.equal(perfect.percentage, 100);
  assert.equal(perfect.results[3].status, "correct", "short answer matches the second accepted form");

  const folded = gradeQuiz([BANK[3]], ["النيل"]);
  assert.equal(folded.correct, 1);

  const keyed = gradeQuiz(BANK, [{ number: 1, answer: "أ" }, { number: 3, answer: "خطأ" }]);
  assert.equal(keyed.results[0].status, "correct");
  assert.equal(keyed.results[2].status, "incorrect");
  assert.equal(keyed.results[1].status, "skipped");
  assert.throws(() => gradeQuiz(BANK, "nope" as never), /answers must be an array/);
});

test("bank statistics surface duplicates, gaps and answer-position bias", () => {
  const stats = quizBankStats([
    ...BANK,
    { type: "mcq", question: "ما عاصمة مصر", options: ["القاهرة", "طنطا"], answer: 0 },
  ]);
  assert.equal(stats.total, 6);
  assert.equal(stats.byType.mcq, 3);
  assert.equal(stats.byType.essay, 1);
  assert.equal(stats.byDifficulty.easy, 2);
  assert.equal(stats.byYear["2024"], 3);
  assert.equal(stats.missingExplanation, 6);
  assert.equal(stats.missingSource, 1);
  assert.equal(stats.duplicateGroups.length, 1);
  assert.deepEqual(stats.duplicateGroups[0].indices, [0, 5]);
  assert.deepEqual(stats.answerPositions, { "0": 2, "1": 1 });
  assert.equal(stats.averageOptions, 2.7);
});

test("Markdown and GIFT exports keep the paper and the key in step", () => {
  const paper = quizToMarkdown(BANK, { title: "اختبار تجريبي", includeAnswerKey: true });
  assert.ok(paper.markdown.startsWith("# اختبار تجريبي"));
  assert.ok(paper.markdown.includes("**1.** ما عاصمة مصر؟"));
  assert.ok(paper.markdown.includes("أ) القاهرة"));
  assert.ok(paper.markdown.includes("صح / خطأ"));
  assert.ok(paper.markdown.includes("## نموذج الإجابة"));
  assert.ok(paper.markdown.includes("1. أ"));
  assert.ok(paper.markdown.includes("2. ب"));
  assert.equal(paper.count, 5);

  const gift = quizToGift([BANK[0], BANK[2], BANK[3], BANK[4]], { category: "رياضيات" });
  assert.ok(gift.gift.startsWith("$CATEGORY: رياضيات"));
  assert.ok(gift.gift.includes("::q1::ما عاصمة مصر؟ { =القاهرة ~الجيزة ~أسيوط }"));
  assert.ok(gift.gift.includes("{TRUE}"));
  assert.ok(gift.gift.includes("{ =النيل =نهر النيل }"));
  assert.ok(gift.gift.includes("{}"));
  assert.equal(gift.count, 4);
});

test("sampling is seeded, stratified and capped at the bank size", () => {
  const sample = sampleQuiz(BANK, { count: 3, seed: "s", stratifyBy: "difficulty" });
  assert.equal(sample.count, 3);
  assert.deepEqual(sample.strata, { easy: 1, medium: 1, hard: 1 });
  const again = sampleQuiz(BANK, { count: 3, seed: "s", stratifyBy: "difficulty" });
  assert.deepEqual(again.questions.map((q) => q.id), sample.questions.map((q) => q.id));

  const all = sampleQuiz(BANK, { count: 50, seed: "s" });
  assert.equal(all.count, 5);
  assert.equal(all.requested, 50);
  assert.equal(sampleQuiz(BANK, { count: 2, seed: "s", stratifyBy: "type" }).count, 2);
  assert.throws(() => sampleQuiz(BANK, { count: 0 }), /at least 1/);
});

test("percentages map to the Egyptian grade bands", () => {
  assert.equal(egyptianGrade(95).band, "ممتاز");
  assert.equal(egyptianGrade(85).bandEn, "Excellent");
  assert.equal(egyptianGrade(84.9).band, "جيد جداً");
  assert.equal(egyptianGrade(75).bandEn, "Very good");
  assert.equal(egyptianGrade(65).band, "جيد");
  assert.equal(egyptianGrade(50).band, "مقبول");
  assert.equal(egyptianGrade(50).passed, true);
  assert.equal(egyptianGrade(49.9).band, "راسب");
  assert.equal(egyptianGrade(49.9).passed, false);
  assert.throws(() => egyptianGrade(101), /between 0 and 100/);
  assert.throws(() => egyptianGrade(Number.NaN), /must be a number/);
});
