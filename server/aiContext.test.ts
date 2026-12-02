import { describe, expect, it } from "vitest";
import { buildStudentContext } from "./aiContext";
describe("buildStudentContext", () => {
  it("combines persisted profile, goals, plan, mastery and lesson progress", () => {
    const result = buildStudentContext({
      profileAnswers: { "پایه تحصیلی": "دوازدهم", "رشته": "تجربی", "نام": "نام خصوصی" },
      profileUpdatedAt: new Date("2026-11-20T00:00:00.000Z"),
      activeGoals: [{ type: "کنکور", target: "قبولی پزشکی", priority: 2, deadline: "2027-06-01" }],
      latestPlan: { title: "برنامه هفتگی", summary: "مرور و تست", focusTip: "خواب منظم", createdAt: "2026-11-25",
        sessions: [{ subject: "زیست", topic: "ژنتیک", day: "شنبه", start: "08:00", end: "09:30", duration: "۹۰ دقیقه", completed: 0 }] },
      mastery: [
        { subject: "زیست", chapter: "ژنتیک", topic: "وراثت", attempts: 2, questions: 10, correct: 4, accuracy: 40, status: "اولویت تمرین" },
        { subject: "ریاضی", chapter: "تابع", topic: "دامنه", attempts: 1, questions: 2, correct: 0, accuracy: 0, status: "دادهٔ ناکافی" },
      ],
      lessonProgress: [{ grade: "دوازدهم", track: "تجربی", subject: "زیست", chapter: "فصل اول", isCompleted: 1 }],
    });
    expect(result.contextText).toContain("دوازدهم");
    expect(result.contextText).toContain("قبولی پزشکی");
    expect(result.contextText).toContain("برنامه هفتگی");
    expect(result.contextText).toContain("40%");
    expect(result.contextText).toContain("فصل اول");
    expect(result.contextText).not.toContain("نام خصوصی");
    expect(result.contextText).not.toContain("دامنه");
    expect(result.hasReliableAcademicData).toBe(true);
  });
  it("labels request-only answers separately and never invents weak mastery", () => {
    const result = buildStudentContext({}, { requestAnswers: { "زمان مطالعه": "۴ ساعت" } });
    expect(result.contextText).toContain("هنوز لزوماً در پروفایل ذخیره نشده‌اند");
    expect(result.contextText).toContain("۴ ساعت");
    expect(result.contextText).toContain("دادهٔ کافی برای تشخیص ضعف");
    expect(result.hasReliableAcademicData).toBe(false);
  });
  it("keeps context within the token-budget character cap", () => {
    const result = buildStudentContext({ profileAnswers: Object.fromEntries(Array.from({ length: 40 }, (_, index) => [`پاسخ ${index}`, "اطلاعات طولانی ".repeat(100)])) });
    expect(result.contextText.length).toBeLessThanOrEqual(7600);
  });
});
