import { describe, expect, it } from "vitest";
import { verifiedQuestions } from "./verifiedQuestionBank";
import { isGrade12AssessmentQuestionEligible } from "./grade12AssessmentEligibility";
import { verifiedGrade12MathPhysicsGapFill } from "./verifiedGrade12MathPhysicsGapFill";

const chapters = [
  "حرکت بر خط راست",
  "دینامیک و حرکت دایره‌ای",
  "نوسان و موج",
  "برهم‌کنش‌های موج",
  "آشنایی با فیزیک اتمی",
  "آشنایی با فیزیک هسته‌ای"
];

describe("Grade 12 mathematics-track Physics 3 question coverage", () => {
  it("reaches five eligible questions in every official chapter", () => {
    expect(verifiedGrade12MathPhysicsGapFill).toHaveLength(15);
    expect(new Set(verifiedGrade12MathPhysicsGapFill.map((q) => q.id)).size).toBe(15);
    for (const chapter of chapters) {
      const matching = verifiedQuestions.filter((q) =>
        q.grade === "دوازدهم" &&
        q.track === "ریاضی" &&
        q.subject === "فیزیک" &&
        q.chapter === chapter &&
        q.sourceStatus !== "pending-review"
      );
      expect(matching.length, chapter).toBeGreaterThanOrEqual(5);
      expect(matching.every(isGrade12AssessmentQuestionEligible), chapter).toBe(true);
    }
    expect(verifiedGrade12MathPhysicsGapFill.every((q) =>
      q.sourceStatus === "curriculum-verified" &&
      q.sourceUrl === "https://www.roshd.ir/olum/Content/کتاب-فیزیک-۳-پایه-دوازدهم" &&
      q.correctIndex >= 0 &&
      q.correctIndex < 4 &&
      q.options.length === 4 &&
      q.explanation.length > 10
    )).toBe(true);
  });

  it("registers all 15 new items once", () => {
    const ids = new Set(verifiedGrade12MathPhysicsGapFill.map((q) => q.id));
    const registered = verifiedQuestions.filter((q) => ids.has(q.id));
    expect(registered).toHaveLength(15);
  });
});
