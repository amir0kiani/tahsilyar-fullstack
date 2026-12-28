import { describe, expect, it } from "vitest";
import { isQuestionEligibleForBank, isStudentQuestionVisible, normalizeQuestionProvenance } from "./questionProvenance";

describe("two-state question verification", () => {
  const validContent = { prompt: "نمونه پرسش معتبر برای آزمون", options: ["گزینه یک", "گزینه دو", "گزینه سه", "گزینه چهار"], correctIndex: 0, explanation: "توضیح پاسخ بر اساس مبنای مشخص." };
  it("uses only verified and pending_review as review states", () => {
    expect(normalizeQuestionProvenance({ sourceStatus: "official-exam-adapted" }).verificationStatus).toBe("verified");
    expect(normalizeQuestionProvenance({ sourceStatus: "sample-authored" }).verificationStatus).toBe("pending_review");
    expect(normalizeQuestionProvenance({ sourceStatus: "pending-review" }).verificationStatus).toBe("pending_review");
  });
  it("counts a verified question only when its reference can be checked", () => {
    expect(isQuestionEligibleForBank({ ...validContent, verificationStatus: "verified", sourceTitle: "آزمون نهایی ریاضی و آمار ۳ دوازدهم انسانی", sourceUrl: "https://dl.novinkonkor.com/nahaye/12/ensani/1405/khordad/soal-riazi-amar-12-e-m-1405.pdf", reviewerNote: "صورت سؤال و پاسخ با منبع آزمون تطبیق داده شد." })).toBe(true);
    expect(isQuestionEligibleForBank({ ...validContent, verificationStatus: "verified", sourceTitle: "کتاب درسی", sourceQuestionNumber: "سؤال ۱۲", reviewerNote: "با اصل سؤال تطبیق شد." })).toBe(true);
  });
  it("rejects malformed, placeholder, or incomplete source evidence", () => {
    expect(isQuestionEligibleForBank({ ...validContent, verificationStatus: "verified", sourceTitle: "منبع نامشخص", reviewerNote: "بازبینی شده" })).toBe(false);
    expect(isQuestionEligibleForBank({ ...validContent, verificationStatus: "verified", sourceTitle: "کتاب درسی", sourceUrl: "not-a-url", reviewerNote: "بازبینی شده" })).toBe(false);
    expect(isQuestionEligibleForBank({ ...validContent, verificationStatus: "verified", sourceTitle: "کتاب درسی", sourceUrl: "https://example.edu/book.pdf", reviewerNote: "بازبینی شده" })).toBe(false);
    expect(isQuestionEligibleForBank({ ...validContent, verificationStatus: "verified", sourceTitle: "کتاب درسی", sourceUrl: "https://www.example.com/book.pdf", reviewerNote: "بازبینی شده" })).toBe(false);
    expect(isQuestionEligibleForBank({ ...validContent, verificationStatus: "verified", sourceTitle: "کتاب درسی", sourceUrl: "https://example.edu/book.pdf" })).toBe(false);
    expect(isQuestionEligibleForBank({ ...validContent, verificationStatus: "verified", sourceTitle: "کتاب درسی", sourceQuestionNumber: "درس ۳؛ گزیده ۱ (شماره اصلی در فایل گردآوری‌شده مشخص نشده)", reviewerNote: "بازبینی شده" })).toBe(false);
    expect(isQuestionEligibleForBank({ ...validContent, verificationStatus: "verified", sourceTitle: "کتاب درسی", reviewerNote: "بازبینی شده", verifiedAt: new Date() })).toBe(false);
  });
  it("rejects incomplete answer content even when the source is traceable", () => {
    const source = { verificationStatus: "verified", sourceTitle: "آزمون نهایی", sourceUrl: "https://dl.novinkonkor.com/exam.pdf", reviewerNote: "با پاسخنامه تطبیق شد." };
    expect(isQuestionEligibleForBank({ ...source, ...validContent, prompt: " " })).toBe(false);
    expect(isQuestionEligibleForBank({ ...source, ...validContent, options: ["الف", "", "ج", "د"] })).toBe(false);
    expect(isQuestionEligibleForBank({ ...source, ...validContent, correctIndex: 4 })).toBe(false);
    expect(isQuestionEligibleForBank({ ...source, ...validContent, explanation: " " })).toBe(false);
  });
  it("keeps sample-authored practice visible without counting it toward coverage", () => {
    const sample = { ...validContent, sourceStatus: "sample-authored", verificationStatus: "pending_review", sourceTitle: "تمرین نمونه", reviewerNote: "نمونه اولیه" };
    expect(isStudentQuestionVisible(sample)).toBe(true);
    expect(isQuestionEligibleForBank(sample)).toBe(false);
  });
  it("does not create or infer a separate source category", () => {
    const normalized = normalizeQuestionProvenance({ sourceStatus: "reviewed", sourceTitle: "کتاب درسی", sourceUrl: "https://chap.sch.ir", reviewerNote: "با مرجع تطبیق داده شد." });
    expect(normalized.verificationStatus).toBe("verified");
    expect("sourceType" in normalized).toBe(false);
  });
  it("keeps pending-review questions out of verified coverage", () => {
    const pending = normalizeQuestionProvenance({ sourceStatus: "pending-review", sourceTitle: "آزمون", sourceQuestionNumber: "۱۲", reviewerNote: "نیازمند بررسی" });
    expect(pending.verificationStatus).toBe("pending_review");
    expect(isQuestionEligibleForBank(pending)).toBe(false);
  });
});
