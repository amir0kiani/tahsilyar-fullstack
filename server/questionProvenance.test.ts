import { describe, expect, it } from "vitest";
import { isQuestionEligibleForBank, isStudentQuestionVisible, normalizeQuestionProvenance } from "./questionProvenance";

describe("two-state question verification", () => {
  it("uses only verified and pending_review as review states", () => {
    expect(normalizeQuestionProvenance({ sourceStatus: "official-exam-adapted" }).verificationStatus).toBe("verified");
    expect(normalizeQuestionProvenance({ sourceStatus: "sample-authored" }).verificationStatus).toBe("pending_review");
    expect(normalizeQuestionProvenance({ sourceStatus: "pending-review" }).verificationStatus).toBe("pending_review");
  });
  it("counts a verified question only when its reference can be checked", () => {
    expect(isQuestionEligibleForBank({ verificationStatus: "verified", sourceTitle: "کتاب درسی ریاضیات گسسته دوازدهم", sourceUrl: "https://example.edu/textbook.pdf", reviewerNote: "پاسخ با متن مرجع تطبیق داده شد." })).toBe(true);
    expect(isQuestionEligibleForBank({ verificationStatus: "verified", sourceTitle: "کتاب درسی", sourceQuestionNumber: "سؤال ۱۲", reviewerNote: "با اصل سؤال تطبیق شد." })).toBe(true);
  });
  it("rejects verified-looking records with missing or non-specific evidence", () => {
    expect(isQuestionEligibleForBank({ verificationStatus: "verified", sourceTitle: "منبع نامشخص", reviewerNote: "بازبینی شده" })).toBe(false);
    expect(isQuestionEligibleForBank({ verificationStatus: "verified", sourceTitle: "کتاب درسی", sourceUrl: "https://example.edu/book.pdf" })).toBe(false);
    expect(isQuestionEligibleForBank({ verificationStatus: "verified", sourceTitle: "کتاب درسی", sourceQuestionNumber: "درس ۳؛ گزیده ۱ (شماره اصلی در فایل گردآوری‌شده مشخص نشده)", reviewerNote: "بازبینی شده" })).toBe(false);
    expect(isQuestionEligibleForBank({ verificationStatus: "verified", sourceTitle: "کتاب درسی", reviewerNote: "بازبینی شده", verifiedAt: new Date() })).toBe(false);
  });
  it("keeps sample-authored practice visible without counting it toward coverage", () => {
    const sample = { sourceStatus: "sample-authored", verificationStatus: "pending_review", sourceTitle: "تمرین نمونه", reviewerNote: "نمونه اولیه" };
    expect(isStudentQuestionVisible(sample)).toBe(true);
    expect(isQuestionEligibleForBank(sample)).toBe(false);
  });
  it("does not create or infer a separate source category", () => {
    const normalized = normalizeQuestionProvenance({ sourceStatus: "reviewed", sourceTitle: "کتاب درسی", sourceUrl: "https://example.edu/book.pdf", reviewerNote: "با مرجع تطبیق داده شد." });
    expect(normalized.verificationStatus).toBe("verified");
    expect("sourceType" in normalized).toBe(false);
  });
  it("keeps pending-review questions out of verified coverage", () => {
    const pending = normalizeQuestionProvenance({ sourceStatus: "pending-review", sourceTitle: "آزمون", sourceQuestionNumber: "۱۲", reviewerNote: "نیازمند بررسی" });
    expect(pending.verificationStatus).toBe("pending_review");
    expect(isQuestionEligibleForBank(pending)).toBe(false);
  });
});
