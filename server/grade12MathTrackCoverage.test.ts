import { describe, expect, it } from "vitest";
import { curriculumCatalog } from "./curriculumCatalog";
import { verifiedQuestions } from "./verifiedQuestionBank";
import { questionMatchesBookTrack } from "./db";
import { isGrade12AssessmentQuestionEligible } from "./grade12AssessmentEligibility";

describe("complete Grade 12 mathematics-track curriculum coverage", () => {
  it("has at least five sourced, eligible questions in every included lesson", () => {
    const books = curriculumCatalog.filter((book) =>
      book.grade === "دوازدهم" &&
      ["عمومی", "ریاضی", "ریاضی و تجربی"].includes(book.track) &&
      isGrade12AssessmentQuestionEligible({
        grade: "دوازدهم",
        track: "ریاضی",
        subject: book.subject
      })
    );
    expect(books.length).toBeGreaterThan(0);

    for (const book of books) {
      const excluded = new Set(book.assessmentExcludedChapters ?? []);
      for (const chapter of book.chapters.filter((name) => !excluded.has(name))) {
        const matching = verifiedQuestions.filter((q) =>
          q.grade === "دوازدهم" &&
          q.subject === book.subject &&
          questionMatchesBookTrack(q.track, book.track, book.subject, book.grade) &&
          ["reviewed", "official-exam", "official-exam-adapted", "mock-exam-adapted", "curriculum-verified"].includes(q.sourceStatus ?? "") &&
          Boolean(q.sourceTitle?.trim()) &&
          Boolean(q.sourceUrl?.trim() || q.sourceQuestionNumber?.trim())
        );
        const chapterQuestions = matching.filter((q) => q.chapter === chapter);
        expect(chapterQuestions.length, book.subject + " / " + chapter).toBeGreaterThanOrEqual(5);
        expect(chapterQuestions.every((q) =>
          isGrade12AssessmentQuestionEligible({
            grade: q.grade,
            track: "ریاضی",
            subject: q.subject
          })
        )).toBe(true);
      }
    }
  });
});
