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
  it("keeps a fully populated context within the token-budget character cap", () => {
    const result = buildStudentContext({
      profileAnswers: Object.fromEntries(Array.from({ length: 10 }, (_, index) => [`پاسخ ${index}`, "اطلاعات طولانی ".repeat(100)])),
      activeGoals: Array.from({ length: 4 }, (_, index) => ({
        type: `هدف ${index}`, target: "هدف تحصیلی ".repeat(80), priority: 5 - index,
      })),
      latestPlan: {
        title: "برنامهٔ طولانی",
        summary: "خلاصهٔ برنامه ".repeat(80),
        focusTip: "نکتهٔ تمرکز ".repeat(60),
        sessions: Array.from({ length: 8 }, (_, index) => ({
          subject: "زیست‌شناسی", topic: "مبحث آموزشی ".repeat(30), day: "شنبه",
          start: "08:00", end: "09:00", duration: "۶۰ دقیقه", completed: 0,
        })),
      },
      mastery: Array.from({ length: 6 }, (_, index) => ({
        subject: "زیست‌شناسی", chapter: `فصل ${index}`, topic: "موضوع آزمون ".repeat(20),
        attempts: 3, questions: 10, correct: 4, accuracy: 40, status: "اولویت تمرین",
      })),
      lessonProgress: Array.from({ length: 8 }, (_, index) => ({
        grade: "دوازدهم", track: "تجربی", subject: "زیست‌شناسی",
        chapter: `مبحث ${index}`.repeat(20), isCompleted: 1,
      })),
    });
    expect(result.contextText.length).toBeLessThanOrEqual(7600);
    expect(result.contextText).toContain("زمینه برای کنترل هزینه کوتاه شد.");
  });

  it("omits plan-form answers already sent separately to the model", () => {
    const result = buildStudentContext({ profileAnswers: { "پایه و رشته": "دوازدهم تجربی", "زمان مطالعه": "۴ ساعت" }, activeGoals: [{ type: "کنکور", target: "قبولی پزشکی", priority: 1 }] }, { mode: "plan_generate", requestAnswers: { "پایه و رشته": "دوازدهم تجربی", "زمان مطالعه": "۴ ساعت" } });
    expect(result.contextText).not.toContain("دوازدهم تجربی");
    expect(result.contextText).not.toContain("۴ ساعت");
    expect(result.contextText).toContain("قبولی پزشکی");
    expect(result.contextChars).toBe(result.contextText.length);
    expect(result.contextChars).toBeLessThanOrEqual(2600);
  });

  it("omits unrelated plan and lesson-progress sections in general chat", () => {
    const result = buildStudentContext({ profileAnswers: { "پایه": "دوازدهم" }, latestPlan: { title: "برنامهٔ طولانی", summary: "خلاصه", focusTip: "", sessions: [] }, lessonProgress: [{ grade: "دوازدهم", track: "تجربی", subject: "زیست", chapter: "فصل اول", isCompleted: 1 }] }, { mode: "chat", requestText: "سلام، حالت چطوره؟" });
    expect(result.contextText).toContain("دوازدهم");
    expect(result.contextText).not.toContain("برنامهٔ طولانی");
    expect(result.contextText).not.toContain("فصل اول");
    expect(result.contextChars).toBeLessThanOrEqual(1900);
  });

  it("retains the active schedule for plan updates", () => {
    const result = buildStudentContext({ latestPlan: { title: "برنامهٔ فعلی", summary: "خلاصه", focusTip: "", sessions: [{ subject: "زیست", topic: "ژنتیک", day: "شنبه", start: "08:00", end: "09:00", duration: "۶۰", completed: 0 }] } }, { mode: "plan_update", requestText: "جلسه زیست را جابه‌جا کن" });
    expect(result.contextText).toContain("برنامهٔ فعلی");
    expect(result.contextText).toContain("ژنتیک");
    expect(result.contextChars).toBeLessThanOrEqual(3000);
  });
});
