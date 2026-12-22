import { describe, expect, it } from "vitest";
import {
  isQuestionEligibleForBank,
  isStudentQuestionVisible,
  normalizeQuestionProvenance,
} from "./questionProvenance";

describe("question provenance normalization", () => {
  it("separates official exam source type from verified status", () => {
    const question = normalizeQuestionProvenance({
      sourceStatus: "official-exam-adapted",
      sourceTitle: "کنکور سراسری ۱۴۰۵ – دفترچه ریاضی",
      sourceQuestionNumber: "۱۲",
      reviewerNote: "صورت سؤال بازنویسی و پاسخ مستقل کنترل شد.",
    });
    expect(question.verificationStatus).toBe("verified");
    expect(question.sourceType).toBe("official_exam");
    expect(isQuestionEligibleForBank(question)).toBe(true);
  });

  it("recognizes mock exams independently of the review state", () => {
    const question = normalizeQuestionProvenance({
      sourceStatus: "mock-exam-adapted",
      sourceTitle: "آزمون قلم‌چی ۱۵ آبان ۱۴۰۵",
      sourceQuestionNumber: "۲۱",
      reviewerNote: "پرسش بازنویسی و پاسخ کنترل شد.",
    });
    expect(question.verificationStatus).toBe("verified");
    expect(question.sourceType).toBe("mock_exam");
    expect(isQuestionEligibleForBank(question)).toBe(true);
  });

  it("recognizes curriculum-verified textbook questions", () => {
    const question = normalizeQuestionProvenance({
      sourceStatus: "curriculum-verified",
      sourceTitle: "کتاب درسی ریاضیات گسسته پایه دوازدهم",
      sourceUrl: "https://example.edu/textbook.pdf",
      reviewerNote: "مفهوم و پاسخ با متن کتاب تطبیق داده شد.",
      verifiedAt: new Date("2026-12-22T00:00:00.000Z"),
    });
    expect(question.verificationStatus).toBe("verified");
    expect(question.sourceType).toBe("textbook");
    expect(isQuestionEligibleForBank(question)).toBe(true);
  });

  it("keeps sample-authored exercises out of verified lesson coverage", () => {
    const question = normalizeQuestionProvenance({
      sourceStatus: "sample-authored",
      sourceTitle: "تمرین نمونه تألیفی",
      reviewerNote: "نمونهٔ اولیه برای نمایش قالب سؤال.",
    });
    expect(question.verificationStatus).toBe("pending_review");
    expect(question.sourceType).toBe("authored");
    expect(isQuestionEligibleForBank(question)).toBe(false);
    expect(isStudentQuestionVisible(question)).toBe(true);
  });

  it("hides pending-review uploaded exam material from students and coverage", () => {
    const question = normalizeQuestionProvenance({
      sourceStatus: "pending-review",
      sourceTitle: "آزمون ماز ۱۵ آبان ۱۴۰۵ (فایل ارسالی کاربر)",
      reviewerNote: "انتساب سؤال به دفترچه هنوز تأیید نشده است.",
    });
    expect(question.verificationStatus).toBe("pending_review");
    expect(question.sourceType).toBe("mock_exam");
    expect(isQuestionEligibleForBank(question)).toBe(false);
    expect(isStudentQuestionVisible(question)).toBe(false);
  });

  it("allows reviewed original questions only when the review record is complete", () => {
    const question = normalizeQuestionProvenance({
      sourceStatus: "reviewed",
      sourceTitle: "سؤال تألیفی تحصیل‌یار بر پایه کتاب درسی",
      reviewerNote: "حل مستقل و تطبیق با صفحه مرجع انجام شد.",
      verifiedAt: new Date("2026-12-22T00:00:00.000Z"),
    });
    expect(question.verificationStatus).toBe("verified");
    expect(question.sourceType).toBe("authored");
    expect(isQuestionEligibleForBank(question)).toBe(true);
  });

  it("does not guess a source type for ambiguous reviewed records", () => {
    const question = normalizeQuestionProvenance({
      sourceStatus: "reviewed",
      sourceTitle: "منبع نامشخص",
      sourceUrl: "https://example.org/unclear-reference.pdf",
      reviewerNote: "بازبینی شده است.",
    });
    expect(question.verificationStatus).toBe("verified");
    expect(question.sourceType).toBe("unknown");
    expect(isQuestionEligibleForBank(question)).toBe(false);
    expect(isStudentQuestionVisible(question)).toBe(false);
  });

  it("prefers explicitly normalized fields over the legacy combined label", () => {
    const question = normalizeQuestionProvenance({
      sourceStatus: "sample-authored",
      verificationStatus: "verified",
      sourceType: "textbook",
      sourceTitle: "کتاب درسی",
      sourceUrl: "https://example.edu/book.pdf",
      reviewerNote: "با منبع تطبیق داده شد.",
    });
    expect(question.verificationStatus).toBe("verified");
    expect(question.sourceType).toBe("textbook");
    expect(isQuestionEligibleForBank(question)).toBe(true);
  });
});
