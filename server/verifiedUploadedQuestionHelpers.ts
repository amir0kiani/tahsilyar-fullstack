import type { ExamQuestion } from "./examBank";

export type UploadedQuestionSeed = {
  topic: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  difficulty?: "آسان" | "متوسط" | "سخت";
};

export function buildUploadedLessonQuestions(input: {
  idPrefix: string;
  track: string;
  subject: string;
  chapter: string;
  lessonNumber: number;
  sourceTitle: string;
  rows: UploadedQuestionSeed[];
}): ExamQuestion[] {
  return input.rows.map((row, index) => ({
    id: input.idPrefix + "-q" + String(index + 1).padStart(2, "0"),
    grade: "دوازدهم",
    track: input.track,
    subject: input.subject,
    chapter: input.chapter,
    topic: row.topic,
    difficulty: row.difficulty ?? "متوسط",
    prompt: row.prompt,
    options: row.options,
    correctIndex: row.correctIndex,
    explanation: row.explanation,
    sourceStatus: "pending-review",
    sourceTitle: input.sourceTitle,
    // The uploaded compilation has no traceable original exam question number.
    // Do not fabricate one or classify these items as official-exam adapted.
    sourceQuestionNumber: undefined,
    verifiedAt: new Date("2026-11-01T00:00:00.000Z"),
    reviewerNote: "pending-review: صورت سؤال از فایل ارسالی کاربر بازنویسی شده، اما شماره سؤال اصلی، آزمون/سال رسمی و پاسخ‌نامه مستقلِ قابل ردیابی در فراداده موجود نیست. تا دریافت و تطبیق منبع اصلی، در حدنصاب و بانک قابل ارائه به دانش‌آموز محاسبه نمی‌شود."
  }));
}
