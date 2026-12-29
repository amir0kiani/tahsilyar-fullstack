import { describe, expect, it } from "vitest";
import { isGrade12AssessmentQuestionEligible } from "./grade12AssessmentEligibility";
import { verifiedQuestions } from "./verifiedQuestionBank";
import { verifiedGrade12MathTrackGapFill } from "./verifiedGrade12MathematicsTrackGapFill";

const chapters: Record<string, string[]> = {
  "حسابان": ["تابع", "مثلثات", "حدهای نامتناهی و حد در بی‌نهایت", "مشتق", "کاربردهای مشتق"],
  "هندسه": ["ماتریس و کاربردها", "آشنایی با مقاطع مخروطی", "بردارها"],
  "ریاضیات گسسته": ["آشنایی با نظریه اعداد", "گراف و مدل‌سازی", "ترکیبیات (شمارش)"]
};

describe("Grade 12 mathematics-track verified question bank gap fill", () => {
  it("provides at least five eligible sourced questions in every chapter", () => {
    expect(verifiedGrade12MathTrackGapFill).toHaveLength(55);
    const ids = verifiedGrade12MathTrackGapFill.map((q) => q.id);
    expect(new Set(ids).size).toBe(55);
    for (const [subject, subjectChapters] of Object.entries(chapters)) {
      for (const chapter of subjectChapters) {
        const matching = verifiedGrade12MathTrackGapFill.filter(
          (q) => q.subject === subject && q.chapter === chapter
        );
        expect(matching, subject + " / " + chapter).toHaveLength(5);
        expect(matching.every((q) =>
          q.grade === "دوازدهم" &&
          q.track === "ریاضی" &&
          q.sourceStatus === "curriculum-verified" &&
          q.sourceUrl.startsWith("https://www.roshd.ir/") &&
          q.options.length === 4 &&
          q.correctIndex >= 0 &&
          q.correctIndex < 4 &&
          q.explanation.length > 10 &&
          isGrade12AssessmentQuestionEligible(q)
        )).toBe(true);
      }
    }
  });


  it("does not repeat an existing Grade 12 math-track question prompt", () => {
    const newIds = new Set(verifiedGrade12MathTrackGapFill.map((q) => q.id));
    const normalize = (value: string) =>
      value.toLocaleLowerCase("fa").replace(/[\\s\\p{P}\\p{S}]+/gu, "");
    const existingPrompts = new Set(
      verifiedQuestions
        .filter((q) =>
          q.grade === "دوازدهم" &&
          q.track === "ریاضی" &&
          ["حسابان", "هندسه", "ریاضیات گسسته"].includes(q.subject) &&
          !newIds.has(q.id)
        )
        .map((q) => normalize(q.prompt))
    );
    const duplicates = verifiedGrade12MathTrackGapFill
      .filter((q) => existingPrompts.has(normalize(q.prompt)))
      .map((q) => q.id + " :: " + q.prompt);
    expect(duplicates).toEqual([]);
  });

  it("keeps determinant, GCD, and remainder keys consistent with their explanations", () => {
    const byId = new Map(verifiedGrade12MathTrackGapFill.map((q) => [q.id, q]));

    const determinant = byId.get("g12-math-geometry-matrix-03");
    expect(determinant?.correctIndex).toBe(0);
    expect(determinant?.options[0]).toBe("−۱");
    expect(determinant?.explanation).toContain("۱×۵−۲×۳=۵−۶=−۱");

    const gcd = byId.get("g12-math-discrete-number-02");
    expect(gcd?.correctIndex).toBe(3);
    expect(gcd?.options[3]).toBe("۴۲");
    expect(gcd?.explanation).toContain("۱۲۶=۸۴×۱+۴۲");
    expect(gcd?.explanation).toContain("۸۴=۴۲×۲+۰");

    const remainder = byId.get("g12-math-calculus-function-04");
    expect(remainder?.prompt).toContain("P(x)=x²+3x+5");
    expect(remainder?.correctIndex).toBe(3);
    expect(remainder?.options[3]).toBe("۱۵");
    expect(remainder?.explanation).toContain("P(۲)=۲²+۳×۲+۵=۴+۶+۵=۱۵");
  });

  it("registers the batch exactly once in the consolidated question bank", () => {
    const ids = new Set(verifiedGrade12MathTrackGapFill.map((q) => q.id));
    const registered = verifiedQuestions.filter((q) => ids.has(q.id));
    expect(registered).toHaveLength(55);
    expect(new Set(registered.map((q) => q.id)).size).toBe(55);
  });
});
