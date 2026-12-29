import { beforeEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

const invokeLLMMock = vi.hoisted(() => vi.fn());
const creditMocks = vi.hoisted(() => ({
  getTokenCreditStatus: vi.fn(),
  reserveAICredits: vi.fn(),
  settleAICredits: vi.fn(),
  releaseAICreditReservation: vi.fn(),
  markAICreditOperationUnknown: vi.fn(),
}));
const dbMocks = vi.hoisted(() => ({
  getStudentProfile: vi.fn(),
  getOrCreateConversation: vi.fn(),
  getRecentConversationMessages: vi.fn(),
  addConversationMessage: vi.fn(),
  upsertStudentProfile: vi.fn(),
  createStudyPlan: vi.fn(),
  createStudyPlanDraft: vi.fn(),
  confirmStudyPlanDraft: vi.fn(),
  discardStudyPlanDraft: vi.fn(),
  getLatestStudyPlan: vi.fn(),
  getStudyPlanById: vi.fn(),
  getAcademicMastery: vi.fn(),
  getStudentContextSnapshot: vi.fn(),
  getExamHistory: vi.fn(),
  saveExamAttempt: vi.fn(),
}));

vi.mock("./_core/llm", () => ({ invokeLLM: invokeLLMMock }));
vi.mock("./db", () => dbMocks);
vi.mock("./creditWallet", () => creditMocks);

const authenticatedUser = {
  id: 42,
  openId: "test-user",
  name: "کاربر آزمایشی",
  email: "test@example.com",
  loginMethod: "test",
  role: "user" as const,
  createdAt: new Date(),
  updatedAt: new Date(),
  lastSignedIn: new Date(),
};

const createContext = (user = authenticatedUser): TrpcContext => ({
  user,
  req: { protocol: "https", headers: {} } as TrpcContext["req"],
  res: {} as TrpcContext["res"],
});

const completeAnswers = {
  "نام": "دانش‌آموز آزمایشی",
  "پایه و رشته": "دوازدهم تجربی",
  "بازهٔ زمانی": "۲ تا ۴ ساعت",
  "زمان مطالعه": "صبح‌ها",
  "دروس اولویت‌دار": "زیست‌شناسی، شیمی",
  "امتحان پیشرو": "کنکور سراسری",
  "سطح انرژی": "معمولی",
};

describe("study AI procedures", () => {
  beforeEach(() => {
    invokeLLMMock.mockReset();
    creditMocks.getTokenCreditStatus.mockReset();
    creditMocks.reserveAICredits.mockReset().mockResolvedValue({
      operationKey: "test-operation", operationId: 1, walletId: 1, freeDayId: null, reservedCredits: 25_000,
    });
    creditMocks.settleAICredits.mockReset().mockResolvedValue({ settled: true, duplicate: false, actualCredits: 350 });
    creditMocks.releaseAICreditReservation.mockReset().mockResolvedValue({ released: true });
    creditMocks.markAICreditOperationUnknown.mockReset().mockResolvedValue(undefined);
    dbMocks.getStudentProfile.mockReset();
    dbMocks.getStudentProfile.mockResolvedValue({ userId: 42, answers: { "پایه و رشته": "دوازدهم تجربی" } });
    dbMocks.getOrCreateConversation.mockReset();
    dbMocks.getOrCreateConversation.mockResolvedValue({ id: 7, userId: 42 });
    dbMocks.getRecentConversationMessages.mockReset();
    dbMocks.getRecentConversationMessages.mockResolvedValue([]);
    dbMocks.addConversationMessage.mockReset();
    dbMocks.addConversationMessage.mockResolvedValue(undefined);
    dbMocks.upsertStudentProfile.mockReset();
    dbMocks.upsertStudentProfile.mockResolvedValue(undefined);
    dbMocks.createStudyPlan.mockReset();
    dbMocks.createStudyPlan.mockResolvedValue({ planId: 99 });
    dbMocks.createStudyPlanDraft.mockReset();
    dbMocks.createStudyPlanDraft.mockResolvedValue({ planId: 100 });
    dbMocks.confirmStudyPlanDraft.mockReset();
    dbMocks.confirmStudyPlanDraft.mockResolvedValue({ id: 100, status: "active", sessions: [] });
    dbMocks.discardStudyPlanDraft.mockReset();
    dbMocks.discardStudyPlanDraft.mockResolvedValue(true);
    dbMocks.discardStudyPlanDraft.mockReset();
    dbMocks.discardStudyPlanDraft.mockResolvedValue(true);
    dbMocks.getLatestStudyPlan.mockReset();
    dbMocks.getLatestStudyPlan.mockImplementation(async () => {
      const calls = dbMocks.createStudyPlan.mock.calls;
      const latest = calls[calls.length - 1]?.[0];
      if (!latest) return null;
      return {
        id: 99,
        title: latest.title,
        summary: latest.summary,
        focusTip: latest.focusTip,
        inputSnapshot: latest.inputSnapshot,
        sessions: latest.sessions.map((session: any, index: number) => ({ ...session, id: index + 1, completed: 0 })),
        createdAt: new Date(),
      };
    });
    dbMocks.getStudyPlanById.mockReset();
    dbMocks.getStudyPlanById.mockImplementation(async (_userId: number, _planId: number) => {
      const draftCalls = dbMocks.createStudyPlanDraft.mock.calls;
      const normalCalls = dbMocks.createStudyPlan.mock.calls;
      const latest = _planId === 100 ? draftCalls[draftCalls.length - 1]?.[0] : normalCalls[normalCalls.length - 1]?.[0];
      if (!latest) return null;
      return {
        id: _planId,
        status: _planId === 100 ? "draft" : "active",
        title: latest.title,
        summary: latest.summary,
        focusTip: latest.focusTip,
        inputSnapshot: latest.inputSnapshot,
        sessions: latest.sessions.map((session: any, index: number) => ({ ...session, id: index + 1, completed: 0 })),
        createdAt: new Date(),
      };
    });
    dbMocks.getAcademicMastery.mockReset();
    dbMocks.getAcademicMastery.mockResolvedValue([]);
    dbMocks.getStudentContextSnapshot.mockReset();
    dbMocks.getStudentContextSnapshot.mockResolvedValue({
      profileAnswers: { "پایه و رشته": "دوازدهم تجربی" },
      activeGoals: [],
      latestPlan: undefined,
      mastery: [],
      lessonProgress: [],
    });
    dbMocks.getExamHistory.mockReset();
    dbMocks.getExamHistory.mockResolvedValue([]);
    dbMocks.saveExamAttempt.mockReset();
    dbMocks.saveExamAttempt.mockResolvedValue({ id: 1 });
  });

  it("rejects chat and plan generation for unauthenticated users", async () => {
    const caller = appRouter.createCaller(createContext(null));
    await expect(caller.study.chat({ message: "سلام" })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(caller.study.generatePlan({ answers: { "بازهٔ زمانی": "۲ تا ۴ ساعت" } })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(invokeLLMMock).not.toHaveBeenCalled();
  });

  it("returns a Persian assistant response using the stored profile and database history", async () => {
    invokeLLMMock.mockResolvedValue({
      model: "gemini-3-flash-preview",
      usage: { prompt_tokens: 100, completion_tokens: 50 },
      choices: [{ message: { content: "بر اساس اطلاعات ثبت‌شده، ابتدا زیست‌شناسی را مرور کن." } }],
    });
    const caller = appRouter.createCaller(createContext());
    const result = await caller.study.chat({ message: "امروز از کجا شروع کنم؟", deviceDate: "تاریخ دستگاه", timezone: "Asia/Tehran" });
    expect(result.text).toContain("زیست‌شناسی");
    expect(invokeLLMMock).toHaveBeenCalledOnce();
    const request = invokeLLMMock.mock.calls[0][0];
    expect(request.messages[0].content).toContain("Asia/Tehran");
    expect(request.messages[0].content).toContain("دوازدهم تجربی");
    expect(request.messages[0].content).toContain("## اطلاعات تحصیلی ثبت‌شده");
    expect(dbMocks.getStudentContextSnapshot).toHaveBeenCalledWith(42);
    expect(dbMocks.addConversationMessage).toHaveBeenCalledTimes(2);
  });

  it("blocks an AI request when the token-quota wallet has insufficient balance", async () => {
    creditMocks.reserveAICredits.mockRejectedValueOnce(new Error("INSUFFICIENT_AI_CREDITS"));
    const caller = appRouter.createCaller(createContext());
    await expect(caller.study.chat({ message: "برای امروز چه برنامه‌ای پیشنهاد می‌کنی؟" }))
      .rejects.toMatchObject({ code: "TOO_MANY_REQUESTS", message: "اعتبار کافی برای اجرای این درخواست وجود ندارد. اشتراک یا موجودی اعتبارت را بررسی کن." });
    expect(invokeLLMMock).not.toHaveBeenCalled();
    expect(dbMocks.addConversationMessage).not.toHaveBeenCalled();
  });

  it("keeps a reservation unknown when the provider outcome is ambiguous", async () => {
    invokeLLMMock.mockRejectedValueOnce(new Error("LLM unavailable"));
    const caller = appRouter.createCaller(createContext());
    await expect(caller.study.chat({ message: "سلام" })).rejects.toThrow("LLM unavailable");
    expect(creditMocks.markAICreditOperationUnknown).toHaveBeenCalledWith("test-operation", "provider_outcome_unknown");
    expect(creditMocks.releaseAICreditReservation).not.toHaveBeenCalled();
  });
  it("rejects plan generation until all required user answers exist", async () => {
    const caller = appRouter.createCaller(createContext());
    await expect(caller.study.generatePlan({ answers: { "بازهٔ زمانی": "۲ تا ۴ ساعت" } })).rejects.toThrow();
    expect(invokeLLMMock).not.toHaveBeenCalled();
  });

  it("persists a complete seven-day structured plan for the authenticated user", async () => {
    invokeLLMMock.mockResolvedValue({
      model: "gemini-3-flash-preview",
      usage: { prompt_tokens: 100, completion_tokens: 50 },
      choices: [{ message: { content: JSON.stringify({
        title: "برنامهٔ هفتگی ثبت‌شده",
        summary: "برنامه بر اساس پاسخ‌های ثبت‌شده ساخته شد.",
        sessions: [{ subject: "زیست‌شناسی", topic: "مبحث ثبت‌شده", day: "شنبه", start: "۱۶:۰۰", end: "۱۷:۰۰", duration: "۶۰ دقیقه", reason: "بر اساس پاسخ کاربر" }],
        focusTip: "نکته فقط از داده‌های ثبت‌شده استخراج شد.",
      }) } }],
    });
    const caller = appRouter.createCaller(createContext());
    const result = await caller.study.generatePlan({
      answers: completeAnswers,
      deviceDate: "تاریخ دستگاه",
      timezone: "Asia/Tehran",
      planRange: "week",
    });
    expect(result.title).toBe("برنامهٔ هفتگی ثبت‌شده");
    expect(result.sessions[0].subject).toBe("BIO-01|زیست‌شناسی");
    expect(new Set(result.sessions.map((session) => session.day)).size).toBe(7);
    expect(dbMocks.createStudyPlanDraft).toHaveBeenCalledOnce();
    expect(dbMocks.confirmStudyPlanDraft).not.toHaveBeenCalled();
    expect(dbMocks.createStudyPlan).not.toHaveBeenCalled();
    expect(dbMocks.upsertStudentProfile).toHaveBeenCalledWith(expect.objectContaining({ userId: 42 }));
    expect(invokeLLMMock.mock.calls[0][0].responseFormat).toBeDefined();
    expect(invokeLLMMock.mock.calls[0][0].messages[0].content).not.toContain("## اطلاعات تحصیلی ثبت‌شده");
    expect(invokeLLMMock.mock.calls[0][0].messages[1].content).toContain("پاسخ‌های فرم برنامه‌ریزی");
  });

  it("does not replace the active plan during generation and only activates a draft after explicit confirmation", async () => {
    const caller = appRouter.createCaller(createContext());
    const confirmed = await caller.study.confirmPlan({ draftId: 100 });
    expect(dbMocks.confirmStudyPlanDraft).toHaveBeenCalledWith({ userId: 42, draftId: 100 });
    expect(confirmed.status).toBe("active");
  });

  it("does not allow a user to confirm another user's draft", async () => {
    dbMocks.confirmStudyPlanDraft.mockResolvedValueOnce(undefined);
    const caller = appRouter.createCaller(createContext());
    await expect(caller.study.confirmPlan({ draftId: 100 })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(dbMocks.confirmStudyPlanDraft).toHaveBeenCalledWith({ userId: 42, draftId: 100 });
  });

  it("discards only the authenticated user's unconfirmed draft", async () => {
    const caller = appRouter.createCaller(createContext());
    await expect(caller.study.discardPlanDraft({ draftId: 100 })).resolves.toEqual({ discarded: true });
    expect(dbMocks.discardStudyPlanDraft).toHaveBeenCalledWith({ userId: 42, draftId: 100 });
  });

  it("uses the persisted structured plan as the exact content of a weekly chat plan update", async () => {
    dbMocks.getStudentProfile.mockResolvedValue({ userId: 42, answers: completeAnswers });
    invokeLLMMock.mockResolvedValue({
      model: "gemini-3-flash-preview",
      usage: { prompt_tokens: 100, completion_tokens: 50 },
      choices: [{ message: { content: JSON.stringify({
        title: "برنامهٔ هفتگی اصلاح‌شده",
        summary: "برنامه با حفظ تعادل مطالعه و مرور اصلاح شد.",
        sessions: [{ subject: "زیست‌شناسی", topic: "مرور فصل دوم", day: "شنبه", start: "۱۶:۰۰", end: "۱۷:۰۰", duration: "۶۰ دقیقه", reason: "اولویت دانش‌آموز" }],
        focusTip: "بین دو جلسه استراحت کوتاه داشته باش.",
      }) } }],
    });
    const caller = appRouter.createCaller(createContext());
    const result = await caller.study.chat({
      message: "برنامه هفتگی‌ام را سبک‌تر کن و یک جلسه مرور اضافه کن",
      planRange: "today",
      deviceDate: "۱۴۰۵/۰۸/۱۳",
      timezone: "Asia/Tehran",
    });
    expect(invokeLLMMock).toHaveBeenCalledOnce();
    expect(result.plan).toBeDefined();
    expect(result.plan?.sessions).toHaveLength(7);
    expect(result.text).toContain("برنامهٔ هفتگی اصلاح‌شده");
    for (const day of ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"]) {
      expect(result.text).toContain(day);
    }
    expect(dbMocks.createStudyPlan).toHaveBeenCalledOnce();
    expect(dbMocks.addConversationMessage).toHaveBeenCalledTimes(2);
  });

  it("detects natural-language requests to move a subject between weekdays and persists the changed plan", async () => {
    dbMocks.getStudentProfile.mockResolvedValue({ userId: 42, answers: completeAnswers });
    dbMocks.getLatestStudyPlan.mockResolvedValue({
      id: 10,
      title: "برنامهٔ قبلی",
      summary: "برنامهٔ فعلی",
      focusTip: "",
      inputSnapshot: completeAnswers,
      sessions: [{ id: 100, subject: "BIO-01|زیست‌شناسی", topic: "مرور فصل دوم", day: "شنبه", start: "۱۶:۰۰", end: "۱۷:۰۰", duration: "۶۰ دقیقه", reason: "جلسهٔ قبلی", completed: 0 }],
      createdAt: new Date(),
    });
    invokeLLMMock.mockResolvedValue({
      model: "gemini-3-flash-preview",
      usage: { prompt_tokens: 100, completion_tokens: 50 },
      choices: [{ message: { content: JSON.stringify({
        title: "برنامهٔ اصلاح‌شده",
        summary: "جلسهٔ زیست از شنبه به دوشنبه منتقل شد.",
        sessions: [{ subject: "زیست‌شناسی", topic: "مرور فصل دوم", day: "دوشنبه", start: "۱۶:۰۰", end: "۱۷:۰۰", duration: "۶۰ دقیقه", reason: "طبق درخواست دانش‌آموز" }],
        focusTip: "جلسهٔ منتقل‌شده را در زمان جدید انجام بده.",
      }) } }],
    });
    const caller = appRouter.createCaller(createContext());
    const result = await caller.study.chat({
      message: "جلسهٔ زیست را از شنبه بردار و دوشنبه قرار بده",
      planRange: "week",
      deviceDate: "۱۴۰۵/۰۸/۱۳",
      timezone: "Asia/Tehran",
    });
    expect(invokeLLMMock).toHaveBeenCalledOnce();
    expect(result.plan).toBeDefined();
    expect(result.plan?.title).toBe("برنامهٔ اصلاح‌شده");
    expect(result.plan?.sessions.some((session) => session.day === "دوشنبه")).toBe(true);
    expect(dbMocks.createStudyPlan).toHaveBeenCalledOnce();
    expect(dbMocks.getStudyPlanById).toHaveBeenCalledWith(42, 99);
    expect(result.text).toContain("دوشنبه");
    expect(invokeLLMMock.mock.calls[0][0].messages[1].content).toContain("برنامهٔ قبلی");
  });

  it("does not report success or save a new version when the model leaves every session unchanged", async () => {
    dbMocks.getStudentProfile.mockResolvedValue({ userId: 42, answers: completeAnswers });
    dbMocks.getLatestStudyPlan.mockResolvedValue({
      id: 10,
      title: "برنامهٔ فعلی",
      summary: "برنامهٔ فعلی",
      focusTip: "",
      inputSnapshot: completeAnswers,
      sessions: [{ id: 100, subject: "BIO-01|زیست‌شناسی", topic: "مرور فصل دوم", day: "شنبه", start: "۱۶:۰۰", end: "۱۷:۰۰", duration: "۶۰ دقیقه", reason: "جلسهٔ فعلی", completed: 0 }],
      createdAt: new Date(),
    });
    invokeLLMMock.mockResolvedValue({
      model: "gemini-3-flash-preview",
      usage: { prompt_tokens: 100, completion_tokens: 50 },
      choices: [{ message: { content: JSON.stringify({
        title: "برنامهٔ بدون تغییر",
        summary: "برنامه بررسی شد.",
        sessions: [{ subject: "زیست‌شناسی", topic: "مرور فصل دوم", day: "شنبه", start: "۱۶:۰۰", end: "۱۷:۰۰", duration: "۶۰ دقیقه", reason: "جلسهٔ فعلی" }],
        focusTip: "",
      }) } }],
    });
    const caller = appRouter.createCaller(createContext());
    await expect(caller.study.chat({
      message: "برنامه‌ام را اصلاح کن",
      planRange: "today",
    })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(dbMocks.createStudyPlan).not.toHaveBeenCalled();
    expect(dbMocks.getStudyPlanById).not.toHaveBeenCalled();
  });

  it("treats a short follow-up as a plan change when the recent conversation is about the schedule", async () => {
    dbMocks.getStudentProfile.mockResolvedValue({ userId: 42, answers: completeAnswers });
    dbMocks.getRecentConversationMessages.mockResolvedValue([
      { role: "assistant", content: "برنامهٔ هفتگی فعلی: دوشنبه زیست‌شناسی ساعت ۱۶." },
    ]);
    invokeLLMMock.mockResolvedValue({
      model: "gemini-3-flash-preview",
      usage: { prompt_tokens: 100, completion_tokens: 50 },
      choices: [{ message: { content: JSON.stringify({
        title: "برنامهٔ هفتگی جدید",
        summary: "ساعت جلسه تغییر کرد.",
        sessions: [{ subject: "زیست‌شناسی", topic: "مرور", day: "دوشنبه", start: "۱۸:۰۰", end: "۱۹:۰۰", duration: "۶۰ دقیقه", reason: "طبق درخواست دانش‌آموز" }],
        focusTip: "در ساعت جدید شروع کن.",
      }) } }],
    });
    const caller = appRouter.createCaller(createContext());
    const result = await caller.study.chat({
      message: "عوضش کن به ۱۸",
      planRange: "week",
      deviceDate: "۱۴۰۵/۰۸/۱۳",
      timezone: "Asia/Tehran",
    });
    expect(result.plan).toBeDefined();
    expect(result.plan?.sessions[0].start).toBe("۱۸:۰۰");
    expect(invokeLLMMock.mock.calls[0][0].messages[1].content).toContain("برنامهٔ هفتگی فعلی");
    expect(dbMocks.getStudyPlanById).toHaveBeenCalledWith(42, 99);
  });
});
