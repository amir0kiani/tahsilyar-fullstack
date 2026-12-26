import { z } from "zod";

import { invokeLLM } from "./_core/llm";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { TRPCError } from "@trpc/server";
import { addConversationMessage, createStudyPlan, getLatestStudyPlan, getStudyPlanById, getOrCreateConversation, getRecentConversationMessages, getStudentProfile, getStudentContextSnapshot, setStudySessionCompleted, upsertStudentProfile, clearConversation, saveExamAttempt, getExamHistory, getAcademicMastery, getAssessmentCatalog, getAssessmentQuestions, getStudentLessonProgress, setStudentLessonProgress, getAdminOverview, getAdminUsers } from "./db";
import { buildStudentContext } from "./aiContext";


import { getWeightedCreditStatus, reserveAICredits, settleAICredits, releaseAICreditReservation, markAICreditOperationUnknown, type MeteredFeature } from "./creditWallet";
import { getManualCheckoutInfo, getAdminManualPaymentSettings, saveAdminManualPaymentSettings, createManualPaymentOrder, getMyManualPaymentOrders, cancelManualPaymentOrder, listAdminManualPaymentRequests, approveManualPayment, rejectManualPayment, getAdminManualPaymentReceiptUrl } from "./manualPayments";


async function invokeMeteredLLM(userId: number, featureKey: MeteredFeature, params: Parameters<typeof invokeLLM>[0]) {
  const serializedMessages = JSON.stringify(params.messages ?? []);
  const estimatedInputTokens = Math.max(1, Math.ceil(serializedMessages.length / 2.5));
  const maxOutputTokens = params.maxTokens ?? params.max_tokens ?? 4096;
  let reservation: Awaited<ReturnType<typeof reserveAICredits>>;
  try {
    reservation = await reserveAICredits({
      userId, featureKey, estimatedInputTokens, maxOutputTokens,
      model: params.model ?? "configured-model",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const userMessage = message === "FREE_ACTIVE_DAYS_EXHAUSTED"
      ? "۷ روز فعال رایگان این چرخه را استفاده کرده‌ای. برای ادامه، اشتراک پلاس تهیه کن."
      : message === "INSUFFICIENT_AI_CREDITS"
        ? "اعتبار کافی برای اجرای این درخواست وجود ندارد. اشتراک یا موجودی اعتبارت را بررسی کن."
        : "رزرو اعتبار انجام نشد؛ لطفاً وضعیت کیف اعتبارت را بررسی کن.";
    throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: userMessage });
  }
  try {
    const response = await invokeLLM(params);
    const usage = response.usage as Record<string, unknown> | undefined;
    const inputTokens = Number(usage?.prompt_tokens ?? usage?.input_tokens ?? 0);
    const outputTokens = Number(usage?.completion_tokens ?? usage?.output_tokens ?? 0);
    if (!Number.isSafeInteger(inputTokens) || !Number.isSafeInteger(outputTokens) || inputTokens < 0 || outputTokens < 0 || (!inputTokens && !outputTokens)) {
      await markAICreditOperationUnknown(reservation.operationKey, "missing_or_invalid_usage");
      throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "پاسخ مدل دریافت شد، اما اطلاعات مصرف توکن قابل تأیید نبود؛ اعتبار تا بررسی وضعیت رزرو می‌ماند." });
    }
    await settleAICredits({ operationKey: reservation.operationKey, inputTokens, outputTokens, model: response.model });
    return response;
  } catch (error) {
    if (error instanceof TRPCError && error.message.includes("اطلاعات مصرف توکن")) throw error;
    const message = error instanceof Error ? error.message : "";
    const definiteReject = /LLM invoke failed: 4(00|01|03|04|22|29)\b/.test(message);
    if (definiteReject) await releaseAICreditReservation(reservation.operationKey, "provider_rejected");
    else await markAICreditOperationUnknown(reservation.operationKey, "provider_outcome_unknown");
    throw error;
  }
}

const chatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(1400),
});

const completeAnswersSchema = z.record(z.string(), z.string()).refine(
  (answers) => Object.keys(answers).length >= 7,
  "Complete user study information is required before generating a plan",
);

const planSchema = {
  type: "object",
  properties: {
    title: { type: "string" },
    summary: { type: "string" },
    sessions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          subject: { type: "string" },
          topic: { type: "string" },
          day: { type: "string", enum: ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"] },
          start: { type: "string" },
          end: { type: "string" },
          duration: { type: "string" },
          reason: { type: "string" },
        },
        required: ["subject", "topic", "day", "start", "end", "duration", "reason"],
        additionalProperties: false,
      },
    },
    focusTip: { type: "string" },
  },
  required: ["title", "summary", "sessions", "focusTip"],
  additionalProperties: false,
} as const;

const extractText = (content: unknown) => {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .filter((part): part is { type: "text"; text: string } =>
        typeof part === "object" && part !== null && "type" in part && part.type === "text" && "text" in part,
      )
      .map((part) => part.text)
      .join("\n");
  }
  return "";
};

const cleanContext = (value: string | undefined, max = 400) => (value ?? "").trim().slice(0, max);

const curriculumByTrack: Record<string, string[]> = {
  انسانی: ["فارسی و نگارش", "عربی", "دین و زندگی", "زبان انگلیسی", "علوم و فنون ادبی", "جامعه‌شناسی", "روان‌شناسی", "فلسفه و منطق", "تاریخ", "جغرافیا", "اقتصاد", "ریاضی و آمار"],
  ریاضی: ["فارسی و نگارش", "عربی", "دین و زندگی", "زبان انگلیسی", "ریاضی", "هندسه", "حسابان", "آمار و احتمال", "گسسته", "فیزیک", "شیمی", "زمین‌شناسی"],
  تجربی: ["فارسی و نگارش", "عربی", "دین و زندگی", "زبان انگلیسی", "زیست‌شناسی", "شیمی", "فیزیک", "ریاضی", "زمین‌شناسی"],
};

const curriculumFor = (track: string) => curriculumByTrack[Object.keys(curriculumByTrack).find((key) => track.includes(key)) ?? "تجربی"];

const lessonCodes: Record<string, string> = {
  "فارسی و نگارش": "FA-01", "عربی": "AR-01", "دین و زندگی": "REL-01", "زبان انگلیسی": "EN-01",
  "علوم و فنون ادبی": "LIT-01", "جامعه‌شناسی": "SOC-01", "روان‌شناسی": "PSY-01", "فلسفه و منطق": "PHI-01",
  "تاریخ": "HIS-01", "جغرافیا": "GEO-01", "اقتصاد": "ECO-01", "ریاضی و آمار": "MATH-01",
  "ریاضی": "MATH-02", "هندسه": "GEO-02", "حسابان": "CAL-01", "آمار و احتمال": "STAT-01", "گسسته": "DISC-01",
  "فیزیک": "PHY-01", "شیمی": "CHEM-01", "زیست‌شناسی": "BIO-01", "زمین‌شناسی": "GEO-03",
};
const canonicalDay = (raw: string) => {
  const days = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
  const normalize = (value: string) => value.trim()
    .replace(/^روز\s*/, "")
    .replace(/[\u200c\u200f\s]/g, "");
  const value = normalize(raw);
  const matchedDay = days.find((day) => normalize(day) === value);
  if (!matchedDay) throw new Error(`نام روز نامعتبر در برنامهٔ مطالعه: ${raw}`);
  return matchedDay;
};
const canonicalLesson = (raw: string, curriculum: string[]) => {
  const value = raw.trim();
  const subject = curriculum.find((item) => value.includes(item) || item.includes(value)) ?? curriculum[0] ?? value;
  return { code: lessonCodes[subject] ?? "GEN-00", name: subject };
};
type PlanSessionInput = { subject: string; topic: string; day: string; start: string; end: string; duration: string; reason: string };
type PlanRange = "today" | "tomorrow" | "week";
const weekDayNames = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];

const normalizePlanSessions = (sessions: PlanSessionInput[], curriculum: string[]) => sessions.map((session) => {
  const lesson = canonicalLesson(session.subject, curriculum);
  const reason = session.reason.includes(`کد درس: ${lesson.code}`) ? session.reason : `${session.reason} · کد درس: ${lesson.code}`;
  return { ...session, day: canonicalDay(session.day), subject: `${lesson.code}|${lesson.name}`, reason };
});

const detectPlanRange = (message: string): PlanRange | undefined => {
  const normalized = message.normalize("NFKC").replace(/[\u200c\u200f]/g, " ");
  if (/(هفتگی|هفته|هفت\s*روز|۷\s*روز|7\s*روز)/.test(normalized)) return "week";
  if (/(فردا|روز\s*بعد)/.test(normalized)) return "tomorrow";
  if (/امروز/.test(normalized)) return "today";
  return undefined;
};

const normalizePlanCommand = (value: string) => value
  .normalize("NFKC")
  .replace(/[\u200c\u200f]/g, " ")
  .replace(/[يى]/g, "ی")
  .replace(/ك/g, "ک")
  .replace(/\s+/g, " ")
  .trim();

const hasScheduleReference = (message: string) =>
  /(برنامه|جلسه|مطالعه|درس|زمان|ساعت|روز|شنبه|یکشنبه|دوشنبه|سه شنبه|چهارشنبه|پنجشنبه|جمعه|زیست|شیمی|فیزیک|ریاضی|هندسه|حسابان|آمار|گسسته|عربی|فارسی|ادبیات|زبان|جامعه شناسی|روان شناسی|فلسفه|منطق|تاریخ|جغرافیا|اقتصاد|دین و زندگی)/.test(message);

const hasScheduleAction = (message: string) =>
  /(بساز|بچین|بنویس|بریز|تنظیم|طراحی|اصلاح|تغییر|عوض|ویرایش|به روز|سبک|سنگین|مرتب|بازچین|بیشتر|کمتر|اضافه|حذف|جابه جا|جابجا|منتقل|ببر|بیار|بذار|بگذار|قرار بده|تخصیص|کاهش|افزایش|کم کن|زیاد کن|بردار|جایگزین|تعویض|بکن|بهتر)/.test(message);

const isPlanUpdateRequest = (
  message: string,
  history: Array<{ role: "user" | "assistant"; content: string }> = [],
) => {
  const normalized = normalizePlanCommand(message);
  if (!hasScheduleAction(normalized)) return false;
  const recentPlanContext = history.slice(-8).some((entry) => {
    const prior = normalizePlanCommand(entry.content);
    return entry.role === "assistant" && /(برنامه|جلسه های مطالعه|جزئیات برنامه|برنامه هفتگی|برنامه درسی)/.test(prior);
  });
  return hasScheduleReference(normalized) || recentPlanContext;
};

const ensureWeeklyCoverage = (sessions: PlanSessionInput[], preferredSubjects: string[], curriculum: string[]) => {
  const result = [...sessions];
  const existingDays = new Set(result.map((session) => canonicalDay(session.day)));
  const subjects = [...preferredSubjects, ...curriculum.filter((subject) => !preferredSubjects.includes(subject))];
  weekDayNames.forEach((day, index) => {
    if (existingDays.has(day)) return;
    const lesson = canonicalLesson(subjects[index % Math.max(subjects.length, 1)] ?? curriculum[0] ?? "مطالعه", curriculum);
    result.push({
      subject: `${lesson.code}|${lesson.name}`,
      topic: "مطالعه و مرور برنامه‌ریزی‌شده",
      day,
      start: "۱۶:۰۰",
      end: "۱۷:۰۰",
      duration: "۶۰ دقیقه",
      reason: "برای حفظ تداوم برنامهٔ هفتگی",
    });
  });
  return result;
};

const planScheduleSignature = (sessions: PlanSessionInput[]) => sessions
  .map((session) => [
    session.subject.trim(),
    session.topic.trim(),
    canonicalDay(session.day),
    session.start.trim(),
    session.end.trim(),
    session.duration.trim(),
  ].join("|"))
  .sort()
  .join("\\n");

const formatPlanForChat = (plan: { title: string; summary: string; focusTip: string; sessions: PlanSessionInput[] }) => {
  const groups = new Map<string, PlanSessionInput[]>();
  for (const session of plan.sessions) {
    const day = canonicalDay(session.day);
    groups.set(day, [...(groups.get(day) ?? []), session]);
  }
  const orderedDays = [...weekDayNames.filter((day) => groups.has(day)), ...Array.from(groups.keys()).filter((day) => !weekDayNames.includes(day))];
  const schedule = orderedDays.map((day) => {
    const items = (groups.get(day) ?? []).map((session) => {
      const subject = session.subject.includes("|") ? session.subject.split("|").slice(1).join("|") : session.subject;
      return `• ${session.start} تا ${session.end} | ${subject} | ${session.topic} | ${session.duration}`;
    });
    return `${day}\n${items.join("\n")}`;
  }).join("\n\n");
  return [plan.title, plan.summary, schedule ? `جزئیات برنامه:\n\n${schedule}` : "", plan.focusTip ? `نکتهٔ مهم: ${plan.focusTip}` : ""].filter(Boolean).join("\n\n");
};

async function loadStudentContext(
  userId: number,
  requestAnswers?: Record<string, string>,
  fallbackProfileAnswers?: Record<string, string>,
  mode: "chat" | "plan_update" | "plan_generate" = "chat",
  requestText?: string,
) {
  try {
    const snapshot = await getStudentContextSnapshot(userId);
    return buildStudentContext(snapshot, { requestAnswers, requestText, mode });
  } catch (error) {
    // Context is an enhancement: preserve the already-read profile if the aggregate read fails.
    console.warn("[AI Context] Snapshot unavailable; using the existing profile and request facts:", error);
    return buildStudentContext({ profileAnswers: fallbackProfileAnswers ?? {} }, { requestAnswers, requestText, mode });
  }
}


function logAIUsage(task: string, response: Awaited<ReturnType<typeof invokeLLM>>, contextChars: number) {
  // Log aggregate provider usage only; never log prompts or student data.
  console.info("[AI Usage]", JSON.stringify({ task, model: response.model, promptTokens: response.usage?.prompt_tokens ?? null, completionTokens: response.usage?.completion_tokens ?? null, totalTokens: response.usage?.total_tokens ?? null, contextChars }));
}

export const appRouter = router({
  admin: router({
    overview: adminProcedure.query(async () => getAdminOverview()),
    users: adminProcedure
      .input(z.object({ search: z.string().max(100).default("") }))
      .query(async ({ input }) => getAdminUsers(input.search)),
    manualPaymentSettings: adminProcedure.query(() => getAdminManualPaymentSettings()),
    saveManualPaymentSettings: adminProcedure.input(z.object({
      accountHolderName: z.string().trim().min(2).max(160),
      cardNumber: z.string().max(19).optional(),
      instructions: z.string().max(1000).optional(),
      isEnabled: z.boolean(),
    })).mutation(async ({ ctx, input }) => {
      try {
        return await saveAdminManualPaymentSettings({ ...input, adminUserId: ctx.user.id });
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        const safe = ["نام صاحب حساب", "شماره کارت", "کلید رمزنگاری", "تنظیمات امن", "فضای خصوصی", "فعال نیست"].some((part) => message.includes(part));
        throw new TRPCError({ code: safe ? "PRECONDITION_FAILED" : "INTERNAL_SERVER_ERROR", message: safe ? message : "ذخیره تنظیمات پرداخت انجام نشد." });
      }
    }),
    manualPaymentQueue: adminProcedure.query(() => listAdminManualPaymentRequests()),
    approveManualPayment: adminProcedure.input(z.object({
      requestId: z.number().int().positive(),
    })).mutation(async ({ ctx, input }) => {
      try {
        return await approveManualPayment(input.requestId, ctx.user.id);
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        const safe = ["پیدا نشد", "قابل تأیید", "کامل و معتبر", "مطابقت ندارد", "مشخصات پلن"].some((part) => message.includes(part));
        throw new TRPCError({ code: safe ? "PRECONDITION_FAILED" : "INTERNAL_SERVER_ERROR", message: safe ? message : "تأیید پرداخت انجام نشد؛ وضعیت سفارش را دوباره بررسی کن." });
      }
    }),
    rejectManualPayment: adminProcedure.input(z.object({
      requestId: z.number().int().positive(),
      reason: z.string().trim().min(5).max(500),
    })).mutation(async ({ ctx, input }) => {
      try {
        return await rejectManualPayment(input.requestId, ctx.user.id, input.reason);
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        const safe = ["پیدا نشد", "قابل رد"].some((part) => message.includes(part));
        throw new TRPCError({ code: safe ? "PRECONDITION_FAILED" : "INTERNAL_SERVER_ERROR", message: safe ? message : "رد سفارش انجام نشد؛ وضعیت سفارش را دوباره بررسی کن." });
      }
    }),
    manualPaymentReceiptUrl: adminProcedure.input(z.object({
      requestId: z.number().int().positive(),
    })).query(async ({ ctx, input }) => {
      ctx.res.setHeader("Cache-Control", "private, no-store, max-age=0");
      try {
        return { url: await getAdminManualPaymentReceiptUrl(input.requestId, ctx.user.id) };
      } catch {
        throw new TRPCError({ code: "NOT_FOUND", message: "رسید این سفارش در دسترس نیست." });
      }
    }),
  }),
  exams: router({
    catalog: protectedProcedure.query(() => getAssessmentCatalog()),
    lessonProgress: protectedProcedure.input(z.object({
      grade: z.string().min(1), track: z.string().min(1), subject: z.string().min(1), chapter: z.string().min(1),
    })).query(({ ctx, input }) => getStudentLessonProgress({ userId: ctx.user.id, ...input })),
    markLessonStudied: protectedProcedure.input(z.object({
      grade: z.string().min(1), track: z.string().min(1), subject: z.string().min(1), chapter: z.string().min(1),
    })).mutation(({ ctx, input }) => setStudentLessonProgress({ userId: ctx.user.id, ...input, completed: true })),
    questions: protectedProcedure.input(z.object({
      subject: z.string().min(1), chapter: z.string().min(1), grade: z.string().min(1), track: z.string().min(1),
      difficulty: z.enum(["آسان","متوسط","سخت"]).optional(), limit: z.number().int().min(1).max(20).default(10),
    })).query(async ({ ctx, input }) => {
      if (input.chapter === "کل کتاب" || !(await getStudentLessonProgress({ userId: ctx.user.id, grade: input.grade, track: input.track, subject: input.subject, chapter: input.chapter }))) return [];
      return (await getAssessmentQuestions(input)).map(({ correctIndex, explanation, ...question }) => question);
    }),
    submit: protectedProcedure.input(z.object({
      subject:z.string().min(1), chapter:z.string().min(1), grade:z.string().min(1), track:z.string().min(1),
      answers:z.array(z.object({ questionId:z.string(), selectedIndex:z.number().int().min(0).max(3) })).min(1).max(20),
    })).mutation(async ({ctx,input})=>{
      const isCompleted = await getStudentLessonProgress({ userId: ctx.user.id, grade: input.grade, track: input.track, subject: input.subject, chapter: input.chapter });
      if (!isCompleted) throw new TRPCError({ code:"PRECONDITION_FAILED", message:"برای شرکت در آزمون، ابتدا مطالعهٔ این درس را تکمیل و تأیید کن." });
      const ids=new Set(input.answers.map(a=>a.questionId));
      const qs=await getAssessmentQuestions({subject:input.subject,chapter:input.chapter,grade:input.grade,track:input.track,ids:Array.from(ids),limit:20});
      if(ids.size!==input.answers.length||qs.length!==input.answers.length) throw new TRPCError({code:"BAD_REQUEST",message:"سؤال نامعتبر است."});
      const selected=new Map(input.answers.map(a=>[a.questionId,a.selectedIndex]));
      const responses=qs.map(q=>({questionId:q.id,selectedIndex:selected.get(q.id)!,correctIndex:q.correctIndex,isCorrect:selected.get(q.id)===q.correctIndex,subject:q.subject,chapter:q.chapter,topic:q.topic,difficulty:q.difficulty}));
      const correctCount=responses.filter(r=>r.isCorrect).length, scorePercent=Math.round(correctCount/qs.length*100);
      const topicAnalysis=qs.map(q=>({topic:q.topic,total:1,correct:selected.get(q.id)===q.correctIndex?1:0,accuracy:selected.get(q.id)===q.correctIndex?100:0}));
      const saved=await saveExamAttempt({userId:ctx.user.id,grade:input.grade,track:input.track,subject:input.subject,chapter:input.chapter,questionCount:qs.length,correctCount,scorePercent,responses,topicAnalysis});
      return {attemptId:saved?.id,questionCount:qs.length,correctCount,scorePercent,responses:responses.map(r=>({...r,prompt:qs.find(q=>q.id===r.questionId)!.prompt,options:qs.find(q=>q.id===r.questionId)!.options,explanation:qs.find(q=>q.id===r.questionId)!.explanation})),topicAnalysis};
    }),
    history: protectedProcedure.query(({ctx})=>getExamHistory(ctx.user.id,50)),
    academicDNA: protectedProcedure.query(async ({ctx})=>({mastery:await getAcademicMastery(ctx.user.id),history:await getExamHistory(ctx.user.id,50)})),
  }),
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  profile: router({
    me: protectedProcedure.query(async ({ ctx }) => (await getStudentProfile(ctx.user.id)) ?? null),
    save: protectedProcedure.input(z.object({
      name: z.string().trim().min(2).max(255),
      email: z.string().email().optional(),
      answers: z.record(z.string(), z.string()).default({}),
    })).mutation(async ({ ctx, input }) => upsertStudentProfile({ userId: ctx.user.id, name: input.name, email: input.email ?? ctx.user.email ?? undefined, answers: input.answers })),
  }),
  billing: router({
    creditStatus: protectedProcedure.query(({ ctx }) => getWeightedCreditStatus(ctx.user.id)),
    manualCheckoutInfo: protectedProcedure.query(async ({ ctx }) => {
      ctx.res.setHeader("Cache-Control", "private, no-store, max-age=0");
      try {
        return await getManualCheckoutInfo();
      } catch {
        return { enabled: false, plans: [], paymentDetails: null };
      }
    }),
    createManualOrder: protectedProcedure.input(z.object({
      planCode: z.enum(["plus_monthly", "plus_quarterly"]),
    })).mutation(async ({ ctx, input }) => {
      try {
        return await createManualPaymentOrder(ctx.user.id, input.planCode);
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        const safe = ["در انتظار", "فعال نیست", "در دسترس نیست", "۲۴ ساعت", "تنظیمات امن", "فضای خصوصی"].some((part) => message.includes(part));
        throw new TRPCError({ code: safe ? "PRECONDITION_FAILED" : "INTERNAL_SERVER_ERROR", message: safe ? message : "ساخت سفارش پرداخت انجام نشد." });
      }
    }),
    myManualOrders: protectedProcedure.query(({ ctx }) => getMyManualPaymentOrders(ctx.user.id)),
    cancelManualOrder: protectedProcedure.input(z.object({
      requestId: z.number().int().positive(),
    })).mutation(async ({ ctx, input }) => {
      try {
        return await cancelManualPaymentOrder(ctx.user.id, input.requestId);
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        const safe = ["پیدا نشد", "قابل لغو"].some((part) => message.includes(part));
        throw new TRPCError({ code: safe ? "PRECONDITION_FAILED" : "INTERNAL_SERVER_ERROR", message: safe ? message : "لغو سفارش انجام نشد." });
      }
    }),
    checkout: protectedProcedure.input(z.object({ planCode: z.enum(["plus_monthly", "plus_quarterly"]) }))
      .mutation(async (): Promise<{ paymentId: number; redirectUrl: string }> => {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "پرداخت زرین‌پال برای تحصیل‌یار غیرفعال است؛ روش پرداخت دستی پس از تکمیل تنظیمات فعال می‌شود." });
      }),
  }),
  study: router({
    latestPlan: protectedProcedure.query(async ({ ctx }) => (await getLatestStudyPlan(ctx.user.id)) ?? null),
    setSessionCompleted: protectedProcedure.input(z.object({ sessionId: z.number().int().positive(), completed: z.boolean() })).mutation(({ ctx, input }) => setStudySessionCompleted({ userId: ctx.user.id, ...input })),
    chatHistory: protectedProcedure.query(async ({ ctx }) => {
      const conversation = await getOrCreateConversation(ctx.user.id);
      if (!conversation) return [];
      return getRecentConversationMessages(ctx.user.id, conversation.id, 40);
    }),
    clearChat: protectedProcedure.mutation(async ({ ctx }) => clearConversation(ctx.user.id)),
    chat: protectedProcedure
      .input(z.object({
        message: z.string().min(1).max(1400),
        history: z.array(chatMessageSchema).max(12).optional(),
        profile: z.string().max(500).optional(),
        answers: z.record(z.string(), z.string()).optional(),
        deviceDate: z.string().max(100).optional(),
        timezone: z.string().max(100).optional(),
        planRange: z.enum(["today", "tomorrow", "week"]).default("week"),
      }))
      .mutation(async ({ input, ctx }) => {
        const profile = await getStudentProfile(ctx.user.id);
        const storedProfileAnswers = (profile?.answers as Record<string, string> | undefined) ?? {};
        const profileAnswers = { ...storedProfileAnswers, ...(input.answers ?? {}) };
        if (!profile && Object.keys(profileAnswers).length >= 7) {
          try {
            await upsertStudentProfile({ userId: ctx.user.id, name: ctx.user.name ?? undefined, email: ctx.user.email ?? undefined, answers: profileAnswers });
          } catch (error) {
            console.warn("[Study] Could not persist profile from chat:", error);
          }
        }

        const conversation = await getOrCreateConversation(ctx.user.id);
        const storedHistory = conversation ? await getRecentConversationMessages(ctx.user.id, conversation.id, 8) : [];
        const history = storedHistory.map((message) => ({ role: message.role, content: message.content }));
        const profileContext = Object.entries(profileAnswers).map(([key, value]) => `${key}: ${value}`).join("؛ ");
        const planRange = detectPlanRange(input.message) ?? input.planRange;
        let assistantText = "";
        let responseModel = "gemini-3-flash-preview";
        let updatedPlan: Awaited<ReturnType<typeof getLatestStudyPlan>> = undefined;

        const requestsPlanUpdate = isPlanUpdateRequest(input.message, history);
        const studentContext = await loadStudentContext(ctx.user.id, input.answers, storedProfileAnswers, requestsPlanUpdate ? "plan_update" : "chat", input.message);
        const needsAI = !(requestsPlanUpdate && Object.keys(profileAnswers).length < 7);
        // All AI requests are metered by actual provider token usage in invokeMeteredLLM.
        // Persist only after quota admission so denied requests do not leave unanswered user messages.
        if (requestsPlanUpdate && Object.keys(profileAnswers).length < 7) {
          assistantText = "برای ساخت یا اصلاح برنامهٔ دقیق، ابتدا باید اطلاعات تحصیلی‌ات را کامل کنی. پایه و رشته، زمان مطالعه، دروس اولویت‌دار، هدف و امتحان پیش‌رو را در بخش برنامه‌ریزی ثبت کن.";
        } else if (requestsPlanUpdate) {
          try {
            const curriculum = curriculumFor(profileContext);
            const currentPlan = await getLatestStudyPlan(ctx.user.id);
            const recentConversationContext = history.slice(-4)
              .map((message) => `${message.role === "assistant" ? "همراه تحصیل‌یار" : "دانش‌آموز"}: ${cleanContext(message.content, 350)}`)
              .join("\\n")
              .slice(-1500);
            const curriculumText = curriculum.join("، ");
            const currentPlanContext = currentPlan && !studentContext.contextText.includes(cleanContext(currentPlan.title, 120))
              ? `برنامهٔ فعلی ذخیره‌شده:\n${formatPlanForChat(currentPlan)}`
              : "";
            const planResponse = await invokeMeteredLLM(ctx.user.id, requestsPlanUpdate ? "plan_update" : "chat_message", {
              model: "gemini-3-flash-preview",
              messages: [
                {
                  role: "system",
                  content: `تو برنامه‌ریز تحصیلی تحصیل‌یار هستی. برنامه را دقیقاً از اطلاعات واقعی دانش‌آموز بساز یا برنامهٔ فعلی را طبق درخواست او اصلاح کن. درخواست جدید دانش‌آموز دستور اصلی است و باید تغییر خواسته‌شده حتماً در آرایهٔ sessions اعمال شود؛ صرفاً نوشتن اینکه «تغییر انجام شد» در summary کافی نیست. اگر دانش‌آموز انتقال یک درس یا جلسه را خواسته، جلسه را از روز/ساعت قبلی حذف و در روز/ساعت مقصد ثبت کن. اگر ساعت، مدت یا تعداد جلسات را تغییر خواسته، مقدار ساختاری همان جلسه را تغییر بده. برای اصلاح، ساختار و جلسه‌های نامرتبط را حفظ کن و فقط تغییر لازم را انجام بده. همهٔ دروس مجاز رشته را در نظر بگیر، اما اولویت‌های دانش‌آموز و ضعف‌های معتبر آزمونی را لحاظ کن. خروجی فقط JSON مطابق schema باشد. بازهٔ مورد درخواست: ${planRange === "week" ? "هفت روز کامل" : planRange === "tomorrow" ? "فردا" : "امروز"}. در بازهٔ هفتگی، برای هر هفت روز دقیقاً از نام‌های شنبه، یکشنبه، دوشنبه، سه‌شنبه، چهارشنبه، پنجشنبه، جمعه استفاده کن و برای هیچ روزی جلسه را خالی نگذار. برنامه باید واقع‌بینانه باشد و مجموع زمان مطالعه از ظرفیت اعلام‌شده فراتر نرود. برای هدف غیرواقع‌بینانه محترمانه محدودیت را در summary توضیح بده. از دادهٔ آزمون با کمتر از سه سؤال برای نتیجه‌گیری دربارهٔ ضعف استفاده نکن. تاریخ محلی دستگاه: ${cleanContext(input.deviceDate, 100)}. منطقهٔ زمانی: ${cleanContext(input.timezone, 100)}. دروس مجاز: ${curriculumText}. زمینهٔ شناختی ساختاریافتهٔ دانش‌آموز:\n${studentContext.contextText}.`,
                },
                {
                  role: "user",
                  content: `درخواست فعلی دانش‌آموز:\n${input.message}\n\nبازهٔ نهایی برنامه: ${planRange}\n\nبرای اطلاعات پروفایل، برنامه و عملکرد از زمینهٔ شناختی پیام سیستم استفاده کن و آن را دوباره حدس نزن.\n\nسابقهٔ مرتبط گفت‌وگو:\n${recentConversationContext || "سابقهٔ مرتبطی وجود ندارد."}\n\n${currentPlanContext}\n\nبرنامهٔ جدید باید از نظر درس، روز، ساعت، مبحث و مدت قابل اجرا باشد. قبل از خروجی، تک‌تک تغییرات درخواستی را با برنامهٔ فعلی تطبیق بده و در sessions اعمال کن. از ساختن اطلاعات شخصی یا امتحانِ اعلام‌نشده خودداری کن.`,
                },
              ],
              responseFormat: { type: "json_schema", json_schema: { name: "updated_study_plan", strict: true, schema: planSchema } },
              maxTokens: 5000,
            });
            logAIUsage("plan_update", planResponse, studentContext.contextChars);
            const raw = extractText(planResponse.choices[0]?.message.content);
            const normalizedRaw = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
            const parsed = JSON.parse(normalizedRaw);
            if (!parsed?.title || !Array.isArray(parsed.sessions) || !parsed.sessions.length) {
              throw new Error("AI returned an invalid or empty study plan");
            }
            let sessions = normalizePlanSessions(parsed.sessions, curriculum);
            if (planRange === "week") {
              const preferred = (profileAnswers["دروس اولویت‌دار"] ?? profileAnswers["دروس امروز"] ?? "").split(/[،,]/).map((item) => item.trim()).filter(Boolean);
              sessions = ensureWeeklyCoverage(sessions, preferred, curriculum);
            }
            if (currentPlan?.sessions?.length) {
              const previousSessions = normalizePlanSessions(currentPlan.sessions, curriculum);
              if (planScheduleSignature(previousSessions) === planScheduleSignature(sessions)) {
                throw new TRPCError({
                  code: "PRECONDITION_FAILED",
                  message: "درخواست تغییر دریافت شد، اما برنامه‌ریز هیچ تغییری در جلسه‌ها اعمال نکرد. لطفاً مشخص کن کدام درس، روز یا ساعت باید عوض شود.",
                });
              }
            }
            const createdPlan = await createStudyPlan({
              userId: ctx.user.id,
              title: parsed.title,
              summary: parsed.summary ?? "",
              focusTip: parsed.focusTip ?? "",
              inputSnapshot: profileAnswers,
              sessions,
            });
            const savedPlan = await getStudyPlanById(ctx.user.id, createdPlan.planId);
            if (!savedPlan) throw new Error("The generated plan was not readable after persistence");
            updatedPlan = savedPlan;
            assistantText = formatPlanForChat(savedPlan);
            responseModel = planResponse.model;
          } catch (error) {
            
            if (error instanceof TRPCError) throw error;
            console.error("[Study] Could not generate and persist the chat plan:", error);
            throw new TRPCError({
              code: "INTERNAL_SERVER_ERROR",
              message: "برنامه تولید یا ذخیره نشد؛ تغییری در برنامهٔ قبلی اعمال نشده است. دوباره تلاش کن.",
            });
          }
        } else {
          let response;
          try {
            response = await invokeMeteredLLM(ctx.user.id, "chat_message", {
            model: "gemini-3-flash-preview",
            messages: [
              {
                role: "system",
                content: `تو «همراه تحصیل‌یار» هستی؛ یک مشاور آموزشی فارسی‌زبان، دقیق، مهربان و واقع‌گرا. از اطلاعات ذخیره‌شده و اطلاعاتی که در همین درخواست به‌صراحت ارائه شده‌اند استفاده کن، اما منبع و میزان قطعیت هرکدام را حفظ کن؛ هیچ نام، درس، هدف، زمان، سابقه یا عددی را حدس نزن. اگر اطلاعات برای پاسخ کافی نیست، دقیقاً بگو چه اطلاعاتی لازم است. پاسخ‌ها را فارسی و کاربردی بده. بازهٔ موردنظر کاربر: ${planRange === "week" ? "هفتگی" : planRange === "tomorrow" ? "فردا" : "امروز"}. تاریخ دستگاه: ${cleanContext(input.deviceDate, 100)}. منطقهٔ زمانی دستگاه: ${cleanContext(input.timezone, 100)}. زمینهٔ شناختی ساختاریافتهٔ دانش‌آموز: ${studentContext.contextText}.`,
              },
              ...history,
              { role: "user", content: input.message },
            ],
            maxTokens: 5000,
            });
          } catch (error) {
            
            throw error;
          }
          logAIUsage("chat", response, studentContext.contextChars);
          const text = extractText(response.choices[0]?.message.content).trim();
          assistantText = text || "برای پاسخ دقیق، اطلاعات بیشتری از خودت ثبت کن.";
          responseModel = response.model;
        }

        if (conversation) await addConversationMessage({ conversationId: conversation.id, userId: ctx.user.id, role: "user", content: input.message });
        if (conversation) await addConversationMessage({ conversationId: conversation.id, userId: ctx.user.id, role: "assistant", content: assistantText });
        return { text: assistantText, model: responseModel, plan: updatedPlan };
      }),
    generatePlan: protectedProcedure
      .input(z.object({
        answers: completeAnswersSchema,
        deviceDate: z.string().max(100).optional(),
        timezone: z.string().max(100).optional(),
        profile: z.string().max(500).optional(),
        planRange: z.enum(["today", "tomorrow", "week"]).default("week"),
      }))
      .mutation(async ({ input, ctx }) => {
        try {
          const existingProfile = await getStudentProfile(ctx.user.id);
          await upsertStudentProfile({ userId: ctx.user.id, name: input.answers["نام"]?.trim() || existingProfile?.name || ctx.user.name || undefined, email: existingProfile?.email ?? ctx.user.email ?? undefined, answers: input.answers });
        } catch (error) {
          
          console.error("[Study] Could not persist profile before planning:", error);
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "ذخیرهٔ اطلاعات تحصیلی انجام نشد؛ لطفاً دوباره تلاش کن." });
        }
        const track = Object.values(input.answers).find((answer) => /انسانی|ریاضی|تجربی/.test(answer)) ?? "تجربی";
        const curriculum = curriculumFor(track);
        const studentContext = await loadStudentContext(ctx.user.id, input.answers, undefined, "plan_generate");
        let response;
        try {
          response = await invokeMeteredLLM(ctx.user.id, "plan_generate", {
          model: "gemini-3-flash-preview",
          messages: [
            {
              role: "system",
              content: `تو مشاور و برنامه‌ریز تحصیلی تحصیل‌یار هستی، نه یک تأییدکنندهٔ صرف. فقط از پاسخ‌های واقعی دانش‌آموز استفاده کن و هیچ داده‌ای را حدس نزن. خروجی باید فقط JSON مطابق schema باشد. برای هر جلسه روز هفته را در فیلد day تعیین کن. اگر پاسخ‌ها کافی نیستند sessions را خالی برگردان و در summary سؤال لازم را توضیح بده. برنامه باید کل ساعات مطالعهٔ روز را پوشش دهد و بازهٔ تمرکز ترجیحی را فقط برای درس‌های مهم‌تر استفاده کند. هدف کلی را جدی بگیر: برنامهٔ دانش‌آموزی که رتبهٔ ۱۰۰۰۰ می‌خواهد باید با برنامهٔ دانش‌آموزی که هدفش قبولی پزشکی است متفاوت باشد؛ برای هدف‌های رقابتی‌تر سهم درس‌های کلیدی، تست زمان‌دار و مرور را متناسب افزایش بده. اگر هدف، زمان مطالعه یا درس‌های انتخابی با هم ناسازگارند، در summary و focusTip محترمانه مخالفت کن، محدودیت را توضیح بده و اولویت واقع‌بینانه پیشنهاد کن؛ صرفاً خواستهٔ غیرواقعی را تأیید نکن. زمینهٔ شناختی ساختاریافتهٔ دانش‌آموز (داده‌های آزمون فقط در صورت کفایت نمونه معتبرند):\n${studentContext.contextText}. اگر داده‌ای کافی نیست، ضعف را حدس نزن. در صورت وجود ضعف معتبر، برای آن تمرین هدفمند و مرور فاصله‌دار در برنامه بگذار و موضوعات با تسلط بالا را با مرور کوتاه حفظ کن. فهرست معتبر کل دروس رشتهٔ انتخاب‌شده: ${curriculum.join("، ")}. فقط از این فهرست برای subject استفاده کن و دروس اولویت‌دار را با سهم بیشتر، نه به‌عنوان فهرست محدودکننده، به کار ببر. در بازهٔ امروز یا فردا فقط جلسه‌های همان روز را بساز؛ در بازهٔ هفتگی دقیقاً برای هر هفت روز حداقل یک جلسه بساز و روزها را با نام‌های دقیق شنبه، یکشنبه، دوشنبه، سه‌شنبه، چهارشنبه، پنجشنبه، جمعه ثبت کن. summary حداکثر ۲۵۰ کلمه باشد و خروجی را کامل و معتبر JSON نگه دار.`,
            },
            {
              role: "user",
              content: `پاسخ‌های فرم برنامه‌ریزی که در همین درخواست ثبت شده‌اند:\n${JSON.stringify(input.answers)}\n\nکل دروس مجاز رشته: ${curriculum.join("، ")}\nبازهٔ برنامه: ${input.planRange === "week" ? "هفتگی" : input.planRange === "tomorrow" ? "فردا" : "امروز"}\nتاریخ محلی دستگاه: ${cleanContext(input.deviceDate, 100)}\nمنطقه زمانی: ${cleanContext(input.timezone, 100)}\nپروفایل حساب: ${cleanContext(input.profile, 500)}\nزمینهٔ شناختی کامل در پیام سیستم درج شده است؛ پاسخ‌های فرم و زمینهٔ حساب را دو بار به‌عنوان داده‌های مستقل نشمار. امتحان نزدیک و هدف آزمون را در اولویت‌بندی لحاظ کن. هدف قبولی را با میزان رقابت آن مقایسه کن؛ بین هدف رتبهٔ ۱۰۰۰۰ و قبولی پزشکی تفاوت واقعی در توزیع زمان و سختی برنامه ایجاد کن. اگر خواستهٔ دانش‌آموز با ساعات مطالعه یا مهلت امتحان شدنی نیست، در summary شفاف و محترمانه مخالفت کن و راه جایگزین بده.`,
            },
          ],
          responseFormat: {
            type: "json_schema",
            json_schema: { name: "personal_study_plan", strict: true, schema: planSchema },
          },
          maxTokens: 2200,
          });
        } catch (error) {
          throw error;
        }
        logAIUsage("plan_generate", response, studentContext.contextChars);
        const raw = extractText(response.choices[0]?.message.content);
        const normalizedRaw = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
        let plan: { title: string; summary: string; sessions: Array<{ subject: string; topic: string; day: string; start: string; end: string; duration: string; reason: string }>; focusTip: string };
        try {
          const parsed = JSON.parse(normalizedRaw);
          if (!parsed?.title || !Array.isArray(parsed.sessions)) throw new Error("AI returned an invalid study plan shape");
          plan = parsed;
          plan.sessions = normalizePlanSessions(plan.sessions, curriculum);
          if (input.planRange === "week") {
            const priority = (input.answers["دروس اولویت‌دار"] ?? input.answers["دروس امروز"] ?? "").split(/[،,]/).map((item) => item.trim()).filter(Boolean);
            plan.sessions = ensureWeeklyCoverage(plan.sessions, priority, curriculum);
            if (!plan.title.includes("هفت")) plan.title = `برنامهٔ هفتگی · ${plan.title}`;
          }
        } catch {
          console.error("[Study] AI returned invalid plan JSON:", raw.slice(0, 500));
          return { title: "", summary: "پاسخ برنامه‌ریز قابل پردازش نبود؛ دوباره تلاش کن.", sessions: [], focusTip: "" };
        }
        try {
          const createdPlan = await createStudyPlan({ userId: ctx.user.id, title: plan.title, summary: plan.summary ?? "", focusTip: plan.focusTip ?? "", inputSnapshot: input.answers, sessions: plan.sessions });
          const savedPlan = await getStudyPlanById(ctx.user.id, createdPlan.planId);
          if (!savedPlan) throw new Error("The generated plan was not readable after persistence");
          return savedPlan;
        } catch (error) {
          console.error("[Study] Plan generation or persistence failed:", error);
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "برنامه تولید شد، اما ذخیره‌سازی آن کامل نشد؛ برنامهٔ قبلی دست‌نخورده باقی ماند." });
        }
      }),
  }),
});

export type AppRouter = typeof appRouter;

// Router reload marker: clearChat procedure available

// Assessment router integration is being prepared.
