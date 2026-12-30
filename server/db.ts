import { and, asc, desc, eq, like, ne, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  academicGoals,
  examAttempts,
  curriculumChapters as curriculumChapterRows,
  examQuestions as examQuestionRows,
  conversationMessages,
  conversations,
  InsertUser,
  studentProfiles,
  studyPlans,
  studySessions,
  studentLessonProgress,
  users,
} from "../drizzle/schema";
import { ENV } from "./_core/env";
import { examQuestions as starterQuestions } from "./examBank";
import { curriculumCatalog } from "./curriculumCatalog";
import { verifiedQuestions } from "./verifiedQuestionBank";
import { canonicalizeGrade11AssessmentChapter, canonicalizeGrade11AssessmentQuestion, isGrade11AssessmentQuestionEligible, isGrade11AssessmentSubjectEligible } from "./grade11AssessmentEligibility";
import { canonicalizeGrade12AssessmentQuestion, isGrade12AssessmentQuestionEligible, isGrade12AssessmentSubjectEligible } from "./grade12AssessmentEligibility";
import { normalizeQuestionProvenance, isQuestionEligibleForBank, isStudentQuestionVisible, type QuestionProvenanceFields } from "./questionProvenance";

const allStarterQuestions = [...starterQuestions, ...verifiedQuestions]
  .map(normalizeQuestionProvenance)
  .map(canonicalizeGrade11AssessmentQuestion)
  .filter(isGrade11AssessmentQuestionEligible)
  .map(canonicalizeGrade12AssessmentQuestion)
  .filter(isGrade12AssessmentQuestionEligible);

const eligibleAssessmentCurriculumCatalog = curriculumCatalog.filter((book) =>
  (book.grade !== "یازدهم" || isGrade11AssessmentSubjectEligible(book.track, book.subject)) &&
  (book.grade !== "دوازدهم" || isGrade12AssessmentSubjectEligible(book.track, book.subject))
);

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try { _db = drizzle(process.env.DATABASE_URL); }
    catch (error) { console.warn("[Database] Failed to connect:", error); _db = null; }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) { console.warn("[Database] Cannot upsert user: database not available"); return; }
  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  const textFields = ["name", "email", "loginMethod"] as const;
  for (const field of textFields) {
    if (user[field] !== undefined) { values[field] = user[field] ?? null; updateSet[field] = user[field] ?? null; }
  }
  values.lastSignedIn = user.lastSignedIn ?? new Date();
  updateSet.lastSignedIn = values.lastSignedIn;
  if (user.role !== undefined) { values.role = user.role; updateSet.role = user.role; }
  else if (user.openId === ENV.ownerOpenId) { values.role = "admin"; updateSet.role = "admin"; }
  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0];
}

export async function upsertStudentProfile(input: { userId: number; name?: string; email?: string; answers: Record<string, string> }) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  await db.insert(studentProfiles).values(input).onDuplicateKeyUpdate({ set: { name: input.name, email: input.email, answers: input.answers, updatedAt: new Date() } });
  const rows = await db.select().from(studentProfiles).where(eq(studentProfiles.userId, input.userId)).limit(1);
  return rows[0];
}

export async function getStudentProfile(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(studentProfiles).where(eq(studentProfiles.userId, userId)).limit(1);
  return rows[0];
}

export async function createStudyPlan(input: { userId: number; title: string; summary: string; focusTip: string; inputSnapshot: Record<string, unknown>; sessions: Array<{ subject: string; topic: string; day: string; start: string; end: string; duration: string; reason: string }> }) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  return db.transaction(async (tx) => {
    const planResult = await tx.insert(studyPlans).values({ userId: input.userId, title: input.title, summary: input.summary, focusTip: input.focusTip, inputSnapshot: input.inputSnapshot });
    const planId = Number(planResult[0].insertId);
    if (input.sessions.length) {
      await tx.insert(studySessions).values(input.sessions.map((session) => ({ ...session, planId, userId: input.userId })));
    }
    return { planId, ...input, createdAt: new Date() };
  });
}

/** Atomically replace all prior plans for a user after explicit client confirmation. */
export async function replaceStudyPlan(input: { userId: number; title: string; summary: string; focusTip: string; inputSnapshot: Record<string, unknown>; sessions: Array<{ subject: string; topic: string; day: string; start: string; end: string; duration: string; reason: string }> }) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  return db.transaction(async (tx) => {
    await tx.delete(studySessions).where(eq(studySessions.userId, input.userId));
    await tx.delete(studyPlans).where(eq(studyPlans.userId, input.userId));
    const planResult = await tx.insert(studyPlans).values({ userId: input.userId, title: input.title, summary: input.summary, focusTip: input.focusTip, inputSnapshot: input.inputSnapshot });
    const planId = Number(planResult[0].insertId);
    if (input.sessions.length) {
      await tx.insert(studySessions).values(input.sessions.map((session) => ({ ...session, planId, userId: input.userId })));
    }
    return { planId, ...input, createdAt: new Date() };
  });
}

/** Save a generated plan as a private draft; never changes the active plan. */
export async function createStudyPlanDraft(input: { userId: number; title: string; summary: string; focusTip: string; inputSnapshot: Record<string, unknown>; sessions: Array<{ subject: string; topic: string; day: string; start: string; end: string; duration: string; reason: string }> }) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  return db.transaction(async (tx) => {
    const planResult = await tx.insert(studyPlans).values({ userId: input.userId, title: input.title, summary: input.summary, focusTip: input.focusTip, inputSnapshot: input.inputSnapshot, status: "draft" });
    const planId = Number(planResult[0].insertId);
    if (input.sessions.length) {
      await tx.insert(studySessions).values(input.sessions.map((session) => ({ ...session, planId, userId: input.userId })));
    }
    return { planId };
  });
}

/** Activate a user's own draft and remove older plans atomically after explicit confirmation. */
export async function confirmStudyPlanDraft(input: { userId: number; draftId: number }) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  return db.transaction(async (tx) => {
    const activation = await tx.update(studyPlans).set({ status: "active" })
      .where(and(eq(studyPlans.id, input.draftId), eq(studyPlans.userId, input.userId), eq(studyPlans.status, "draft")));
    if (Number(activation[0].affectedRows ?? 0) !== 1) return undefined;
    const drafts = await tx.select().from(studyPlans)
      .where(and(eq(studyPlans.id, input.draftId), eq(studyPlans.userId, input.userId), eq(studyPlans.status, "active")))
      .limit(1);
    const draft = drafts[0];
    if (!draft) throw new Error("Activated study plan draft could not be read");
    await tx.delete(studySessions).where(and(eq(studySessions.userId, input.userId), ne(studySessions.planId, input.draftId)));
    await tx.delete(studyPlans).where(and(eq(studyPlans.userId, input.userId), ne(studyPlans.id, input.draftId)));
    const sessions = await tx.select().from(studySessions)
      .where(and(eq(studySessions.planId, input.draftId), eq(studySessions.userId, input.userId)))
      .orderBy(asc(studySessions.id));
    return { ...draft, status: "active" as const, sessions };
  });
}

export async function discardStudyPlanDraft(input: { userId: number; draftId: number }) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  return db.transaction(async (tx) => {
    const claimedDraft = await tx.update(studyPlans).set({ status: "archived" })
      .where(and(eq(studyPlans.id, input.draftId), eq(studyPlans.userId, input.userId), eq(studyPlans.status, "draft")));
    if (Number(claimedDraft[0].affectedRows ?? 0) !== 1) return false;
    await tx.delete(studySessions).where(and(eq(studySessions.planId, input.draftId), eq(studySessions.userId, input.userId)));
    await tx.delete(studyPlans).where(and(eq(studyPlans.id, input.draftId), eq(studyPlans.userId, input.userId), eq(studyPlans.status, "archived")));
    return true;
  });
}

export async function getStudyPlanById(userId: number, planId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const plans = await db.select().from(studyPlans)
    .where(and(eq(studyPlans.id, planId), eq(studyPlans.userId, userId)))
    .limit(1);
  const plan = plans[0];
  if (!plan) return undefined;
  const sessions = await db.select().from(studySessions)
    .where(and(eq(studySessions.planId, plan.id), eq(studySessions.userId, userId)))
    .orderBy(asc(studySessions.id));
  return { ...plan, sessions };
}

export async function getLatestStudyPlan(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const plans = await db.select().from(studyPlans)
    .where(and(eq(studyPlans.userId, userId), eq(studyPlans.status, "active")))
    .orderBy(desc(studyPlans.createdAt), desc(studyPlans.id))
    .limit(1);
  const plan = plans[0];
  if (!plan) return undefined;
  const sessions = await db.select().from(studySessions)
    .where(and(eq(studySessions.planId, plan.id), eq(studySessions.userId, userId)))
    .orderBy(asc(studySessions.id));
  return { ...plan, sessions };
}

export async function setStudySessionCompleted(input: { userId: number; sessionId: number; completed: boolean }) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  await db.update(studySessions).set({ completed: input.completed ? 1 : 0 }).where(and(eq(studySessions.id, input.sessionId), eq(studySessions.userId, input.userId)));
  const rows = await db.select().from(studySessions).where(and(eq(studySessions.id, input.sessionId), eq(studySessions.userId, input.userId))).limit(1);
  return rows[0] ?? null;
}

export async function getOrCreateConversation(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  const rows = await db.select().from(conversations).where(eq(conversations.userId, userId)).orderBy(desc(conversations.updatedAt)).limit(1);
  if (rows[0]) return rows[0];
  const result = await db.insert(conversations).values({ userId });
  const created = await db.select().from(conversations).where(eq(conversations.id, Number(result[0].insertId))).limit(1);
  return created[0];
}

export async function clearConversation(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  const rows = await db.select().from(conversations).where(eq(conversations.userId, userId)).limit(20);
  for (const conversation of rows) {
    await db.delete(conversationMessages).where(and(eq(conversationMessages.conversationId, conversation.id), eq(conversationMessages.userId, userId)));
    await db.delete(conversations).where(and(eq(conversations.id, conversation.id), eq(conversations.userId, userId)));
  }
  return { success: true } as const;
}

export async function getRecentConversationMessages(userId: number, conversationId: number, limit = 12) {
  const db = await getDb();
  if (!db) return [];
  const rows = await db.select().from(conversationMessages).where(and(eq(conversationMessages.userId, userId), eq(conversationMessages.conversationId, conversationId))).orderBy(desc(conversationMessages.createdAt)).limit(limit);
  return rows.reverse();
}

export async function addConversationMessage(input: { conversationId: number; userId: number; role: "user" | "assistant"; content: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  await db.insert(conversationMessages).values(input);
  await db.update(conversations).set({ updatedAt: new Date() }).where(and(eq(conversations.id, input.conversationId), eq(conversations.userId, input.userId)));
}


export async function saveExamAttempt(input: {
  userId: number; grade: string; track: string; subject: string; chapter: string;
  questionCount: number; correctCount: number; scorePercent: number;
  responses: Array<{ questionId: string; selectedIndex: number; correctIndex: number; isCorrect: boolean; subject: string; chapter: string; topic: string; difficulty: string }>;
  topicAnalysis: Array<{ topic: string; total: number; correct: number; accuracy: number }>;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  const result = await db.insert(examAttempts).values(input);
  const rows = await db.select().from(examAttempts).where(and(eq(examAttempts.id, Number(result[0].insertId)), eq(examAttempts.userId, input.userId))).limit(1);
  return rows[0] ?? null;
}

export async function getExamHistory(userId: number, limit = 50) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(examAttempts).where(eq(examAttempts.userId, userId)).orderBy(desc(examAttempts.completedAt)).limit(limit);
}

export async function getAcademicMastery(userId: number) {
  const attempts = await getExamHistory(userId, 100);
  const byTopic = new Map<string, { subject: string; chapter: string; topic: string; attempts: number; questions: number; correct: number; latestAt: Date }>();
  for (const attempt of attempts) {
    const analysis = (attempt.topicAnalysis ?? []) as Array<{ topic: string; total: number; correct: number; accuracy: number }>;
    for (const item of analysis) {
      const key = [attempt.subject, attempt.chapter, item.topic].join("::");
      const existing = byTopic.get(key);
      if (existing) { existing.attempts += 1; existing.questions += item.total; existing.correct += item.correct; }
      else byTopic.set(key, { subject: attempt.subject, chapter: attempt.chapter, topic: item.topic, attempts: 1, questions: item.total, correct: item.correct, latestAt: attempt.completedAt });
    }
  }
  return Array.from(byTopic.values()).map((item) => ({
    ...item,
    accuracy: item.questions ? Math.round((item.correct / item.questions) * 100) : 0,
    status: item.questions < 3 ? "دادهٔ ناکافی" : item.correct / item.questions >= 0.8 ? "نسبتاً مسلط" : item.correct / item.questions >= 0.5 ? "نیازمند مرور" : "اولویت تمرین",
  })).sort((a, b) => a.accuracy - b.accuracy);
}

/** Read-only, authenticated-user-scoped snapshot for AI context construction. */
export async function getStudentContextSnapshot(userId: number) {
  const db = await getDb();
  if (!db) return { profileAnswers: {}, activeGoals: [], latestPlan: undefined, mastery: [], lessonProgress: [] };
  const [profile, latestPlan, mastery, goals, lessonProgress] = await Promise.all([
    getStudentProfile(userId),
    getLatestStudyPlan(userId),
    getAcademicMastery(userId),
    db.select({
      type: academicGoals.type,
      target: academicGoals.target,
      deadline: academicGoals.deadline,
      priority: academicGoals.priority,
      updatedAt: academicGoals.updatedAt,
    }).from(academicGoals)
      .where(and(eq(academicGoals.userId, userId), eq(academicGoals.status, "active")))
      .orderBy(desc(academicGoals.priority), asc(academicGoals.deadline))
      .limit(8),
    db.select({
      grade: studentLessonProgress.grade,
      track: studentLessonProgress.track,
      subject: studentLessonProgress.subject,
      chapter: studentLessonProgress.chapter,
      isCompleted: studentLessonProgress.isCompleted,
      completedAt: studentLessonProgress.completedAt,
      updatedAt: studentLessonProgress.updatedAt,
    }).from(studentLessonProgress)
      .where(eq(studentLessonProgress.userId, userId))
      .orderBy(desc(studentLessonProgress.updatedAt))
      .limit(30),
  ]);
  return {
    profileAnswers: (profile?.answers ?? {}) as Record<string, unknown>,
    profileUpdatedAt: profile?.updatedAt,
    activeGoals: goals,
    latestPlan,
    mastery,
    lessonProgress,
  };
}


type AssessmentFilters = {
  subject?: string; chapter?: string; grade?: string; track?: string;
  difficulty?: string; ids?: string[]; limit?: number;
};
let assessmentSeedPromise: Promise<void> | null = null;

function matchesAssessmentTrack(questionTrack: string, selectedTrack?: string) {
  if (!selectedTrack) return true;
  if (questionTrack === selectedTrack || questionTrack === "عمومی") return true;
  if (questionTrack === "ریاضی و تجربی" && ["ریاضی", "تجربی"].includes(selectedTrack)) return true;
  if (selectedTrack === "ریاضی و تجربی" && ["ریاضی", "تجربی"].includes(questionTrack)) return true;
  return false;
}

function matchesAssessmentQuestion(question: typeof allStarterQuestions[number], filters: AssessmentFilters) {
  return (!filters.subject || question.subject === filters.subject) &&
    (!filters.chapter || filters.chapter === "کل کتاب" || (question.grade === "یازدهم" && question.subject === "دین و زندگی" ? canonicalizeGrade11AssessmentChapter(question.track, question.subject, question.chapter) === canonicalizeGrade11AssessmentChapter(filters.track ?? question.track, question.subject, filters.chapter) : question.chapter === filters.chapter)) &&
    (!filters.grade || question.grade === filters.grade) &&
    matchesAssessmentTrack(question.track, filters.track) &&
    (!filters.difficulty || question.difficulty === filters.difficulty) &&
    (!filters.ids || filters.ids.includes(question.id));
}

async function ensureAssessmentBankSeeded(db: NonNullable<Awaited<ReturnType<typeof getDb>>>) {
  if (!assessmentSeedPromise) {
    assessmentSeedPromise = (async () => {
      const [existingQuestionRows, existingChapterRows] = await Promise.all([
        db.select({
          id: examQuestionRows.id,
          grade: examQuestionRows.grade,
          track: examQuestionRows.track,
          subject: examQuestionRows.subject,
          chapter: examQuestionRows.chapter,
        }).from(examQuestionRows),
        db.select({ id: curriculumChapterRows.id, track: curriculumChapterRows.track, grade: curriculumChapterRows.grade, subject: curriculumChapterRows.subject, chapter: curriculumChapterRows.chapter }).from(curriculumChapterRows),
      ]);
      const ineligibleAssessmentRows = existingQuestionRows.filter((row) =>
        (row.grade === "یازدهم" && !isGrade11AssessmentQuestionEligible(row)) ||
        (row.grade === "دوازدهم" && !isGrade12AssessmentQuestionEligible(row))
      );
      for (const row of ineligibleAssessmentRows) {
        await db.update(examQuestionRows)
          .set({ isActive: 0 })
          .where(eq(examQuestionRows.id, row.id));
      }
      const ineligibleGrade12ChapterRows = existingChapterRows.filter((row) =>
        row.grade === "دوازدهم" && !isGrade12AssessmentSubjectEligible(row.track, row.subject)
      );
      for (const row of ineligibleGrade12ChapterRows) {
        await db.update(curriculumChapterRows)
          .set({ isActive: 0 })
          .where(eq(curriculumChapterRows.id, row.id));
      }
      const existingIds = new Set(existingQuestionRows.map((row) => row.id));
      const missingQuestions = allStarterQuestions.filter((question) => !existingIds.has(question.id));
      for (let offset = 0; offset < missingQuestions.length; offset += 100) {
        const chunk = missingQuestions.slice(offset, offset + 100);
        await db.insert(examQuestionRows).values(chunk.map((question) => ({
          ...question,
          sourceStatus: question.sourceStatus ?? "sample-authored",
          verificationStatus: question.verificationStatus,
          isActive: question.verificationStatus === "pending_review" && question.sourceStatus !== "sample-authored" ? 0 : 1,
        })));
      }
      const chapterKeys = new Set(existingChapterRows.map((row) => [row.track, row.grade, row.subject, row.chapter].join("::")));
      const missingChapters = eligibleAssessmentCurriculumCatalog.flatMap((item) => item.chapters
        .filter((chapter) => !chapterKeys.has([item.track, item.grade, item.subject, chapter].join("::")))
        .map((chapter) => ({ track: item.track, grade: item.grade, subject: item.subject, chapter, isActive: 1 })));
      for (let offset = 0; offset < missingChapters.length; offset += 100) {
        await db.insert(curriculumChapterRows).values(missingChapters.slice(offset, offset + 100));
      }
    })();
  }
  try { await assessmentSeedPromise; }
  catch (error) { assessmentSeedPromise = null; throw error; }
}

export function isStudentAssessmentQuestionVisible(question: QuestionProvenanceFields) {
  return isStudentQuestionVisible(question);
}

function filterBundledQuestions(filters: AssessmentFilters) {
  return allStarterQuestions.filter(isStudentAssessmentQuestionVisible)
    .filter((question) => matchesAssessmentQuestion(question, filters))
    .slice(0, filters.limit ?? 20);
}

export type StudentLessonProgressInput = { userId: number; grade: string; track: string; subject: string; chapter: string };

export async function getStudentLessonProgress(input: StudentLessonProgressInput) {
  const db = await getDb();
  if (!db) return false;
  const rows = await db.select({ isCompleted: studentLessonProgress.isCompleted })
    .from(studentLessonProgress)
    .where(and(
      eq(studentLessonProgress.userId, input.userId),
      eq(studentLessonProgress.grade, input.grade),
      eq(studentLessonProgress.track, input.track),
      eq(studentLessonProgress.subject, input.subject),
      eq(studentLessonProgress.chapter, input.chapter),
    )).limit(1);
  return rows[0]?.isCompleted === 1;
}

export async function setStudentLessonProgress(input: StudentLessonProgressInput & { completed: boolean }) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  const now = new Date();
  await db.insert(studentLessonProgress).values({
    userId: input.userId,
    grade: input.grade,
    track: input.track,
    subject: input.subject,
    chapter: input.chapter,
    isCompleted: input.completed ? 1 : 0,
    completedAt: input.completed ? now : null,
  }).onDuplicateKeyUpdate({
    set: {
      isCompleted: input.completed ? 1 : 0,
      completedAt: input.completed ? now : null,
      updatedAt: now,
    },
  });
  return { completed: input.completed };
}

export async function getAssessmentQuestions(filters: AssessmentFilters = {}) {
  const db = await getDb();
  if (!db) return filterBundledQuestions(filters);
  try {
    await ensureAssessmentBankSeeded(db);
    const rows = await db.select().from(examQuestionRows).where(eq(examQuestionRows.isActive, 1));
    return rows
      .map((question) => normalizeQuestionProvenance(question as typeof allStarterQuestions[number]))
      .map(canonicalizeGrade11AssessmentQuestion)
      .filter(isGrade11AssessmentQuestionEligible)
      .map(canonicalizeGrade12AssessmentQuestion)
      .filter(isStudentAssessmentQuestionVisible)
      .filter((question) =>
        isGrade12AssessmentQuestionEligible(question) &&
        matchesAssessmentQuestion(question, filters)
      ).slice(0, filters.limit ?? 20);
  } catch (error) {
    console.warn("[Assessment] Persistent bank unavailable; using bundled question data:", error);
    return filterBundledQuestions(filters);
  }
}

export function questionMatchesBookTrack(questionTrack: string, bookTrack: string, subject: string, grade?: string) {
  if (bookTrack === "عمومی") return questionTrack === "عمومی";
  if (questionTrack === "عمومی" && ["فارسی", "زبان انگلیسی", "سلامت و بهداشت"].includes(subject)) return true;
  if (questionTrack === "عمومی" && subject === "دین و زندگی" && grade !== "دوازدهم") return true;
  if (bookTrack === "ریاضی و تجربی") {
    return ["ریاضی", "تجربی", "ریاضی و تجربی"].includes(questionTrack);
  }
  if (bookTrack === "تجربی") return questionTrack === "تجربی" || questionTrack === "ریاضی و تجربی";
  if (bookTrack === "ریاضی") return questionTrack === "ریاضی" || questionTrack === "ریاضی و تجربی";
  return questionTrack === bookTrack;
}

export function buildGradeSpecificCatalog(questionRows: Array<{ track: string; grade: string; subject: string; chapter: string } & QuestionProvenanceFields>) {
  const assessmentQuestionRows = questionRows
    .map(normalizeQuestionProvenance)
    .map(canonicalizeGrade11AssessmentQuestion)
    .filter(isGrade11AssessmentQuestionEligible)
    .map(canonicalizeGrade12AssessmentQuestion)
    .filter(isGrade12AssessmentQuestionEligible);
  const catalog = eligibleAssessmentCurriculumCatalog.map((book) => {
    const bookQuestions = assessmentQuestionRows.filter((question) =>
      question.grade === book.grade &&
      question.subject === book.subject &&
      questionMatchesBookTrack(question.track, book.track, book.subject, book.grade)
    );
    // For every Grade 11 eligible book, the official curriculum map is authoritative.
    // Question-source labels must never create synthetic lessons; map any legacy/broad label
    // to the exact official lesson title before it can contribute to coverage.
    const hasExplicitGrade11CurriculumMap =
      book.grade === "یازدهم" &&
      !book.chapters.includes("کل کتاب");
    const chapters = hasExplicitGrade11CurriculumMap
      ? book.chapters
      : Array.from(new Set([...book.chapters, ...bookQuestions.map((question) => question.chapter)]));
    return {
      ...book,
      chapters,
      questionCount: bookQuestions.length,
      verifiedQuestionCount: bookQuestions.filter(isQuestionEligibleForBank).length,
      targetQuestionsPerLesson: 5,
    };
  });

  // Preserve legacy sample subjects that do not yet have a one-to-one official-book mapping.
  const knownKeys = new Set(catalog.map((book) => [book.track, book.grade, book.subject].join("::")));
  const extras = new Map<string, { track: string; grade: string; subject: string; chapters: string[]; assessmentExcludedChapters?: string[]; questionCount: number; verifiedQuestionCount: number; targetQuestionsPerLesson: number }>();
  for (const question of assessmentQuestionRows) {
    const key = [question.track, question.grade, question.subject].join("::");
    if (knownKeys.has(key) || question.grade === "دهم تا دوازدهم") continue;
    const current = extras.get(key) ?? { track: question.track, grade: question.grade, subject: question.subject, chapters: [], questionCount: 0, verifiedQuestionCount: 0, targetQuestionsPerLesson: 5 };
    if (!current.chapters.includes(question.chapter)) current.chapters.push(question.chapter);
    current.questionCount += 1;
    if (isQuestionEligibleForBank(question)) current.verifiedQuestionCount += 1;
    extras.set(key, current);
  }

  return [...catalog, ...Array.from(extras.values())]
    .map((book) => {
      const bookQuestions = assessmentQuestionRows.filter((question) =>
        question.grade === book.grade &&
        question.subject === book.subject &&
        questionMatchesBookTrack(question.track, book.track, book.subject, book.grade)
      );
      const lessonCoverage = book.chapters
        .filter((chapter) => chapter !== "کل کتاب" && !(book.assessmentExcludedChapters ?? []).includes(chapter))
        .map((chapter) => {
          const lessonQuestions = bookQuestions.filter((question) => book.grade === "یازدهم" && book.subject === "دین و زندگی" ? canonicalizeGrade11AssessmentChapter(question.track, question.subject, question.chapter) === canonicalizeGrade11AssessmentChapter(book.track, book.subject, chapter) : question.chapter === chapter);
          const verifiedQuestionCount = lessonQuestions.filter(isQuestionEligibleForBank).length;
          return {
            chapter,
            questionCount: lessonQuestions.length,
            verifiedQuestionCount,
            targetQuestionsPerLesson: book.targetQuestionsPerLesson,
            targetMet: verifiedQuestionCount >= book.targetQuestionsPerLesson,
          };
        });
      return {
        ...book,
        lessonCoverage,
        lessonsMeetingTarget: lessonCoverage.filter((lesson) => lesson.targetMet).length,
        lessonCount: lessonCoverage.length,
      };
    })
    .sort((a, b) =>
      a.grade.localeCompare(b.grade, "fa") || a.track.localeCompare(b.track, "fa") || a.subject.localeCompare(b.subject, "fa")
    );
}

export async function getAssessmentCatalog() {
  const db = await getDb();
  if (!db) {
    return buildGradeSpecificCatalog(allStarterQuestions);
  }
  try {
    await ensureAssessmentBankSeeded(db);
    const questionRows = await db.select({
      track: examQuestionRows.track, grade: examQuestionRows.grade, subject: examQuestionRows.subject,
      chapter: examQuestionRows.chapter, sourceStatus: examQuestionRows.sourceStatus,
      verificationStatus: examQuestionRows.verificationStatus,
      sourceTitle: examQuestionRows.sourceTitle, sourceUrl: examQuestionRows.sourceUrl,
      sourceQuestionNumber: examQuestionRows.sourceQuestionNumber, verifiedAt: examQuestionRows.verifiedAt,
      reviewerNote: examQuestionRows.reviewerNote,
      prompt: examQuestionRows.prompt, options: examQuestionRows.options,
      correctIndex: examQuestionRows.correctIndex, explanation: examQuestionRows.explanation,
    }).from(examQuestionRows).where(eq(examQuestionRows.isActive, 1));
    return buildGradeSpecificCatalog(questionRows);
  } catch (error) {
    console.warn("[Assessment] Curriculum unavailable; using bundled grade-specific catalog:", error);
    return buildGradeSpecificCatalog(allStarterQuestions);
  }
}


/**
 * Admin-only read models. Authorization is enforced by adminProcedure in the router;
 * these helpers intentionally return only the account fields needed by the dashboard.
 */
export async function getAdminOverview() {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  const count = async (table: any, where?: any) => {
    const rows = await db.select({ total: sql<number>`count(*)` }).from(table).where(where);
    return Number(rows[0]?.total ?? 0);
  };
  const [totalUsers, studentProfilesCount, studyPlansCount, examAttemptsCount, activeQuestionsCount, activeCurriculumCount] = await Promise.all([
    count(users),
    count(studentProfiles),
    count(studyPlans),
    count(examAttempts),
    count(examQuestionRows, eq(examQuestionRows.isActive, 1)),
    count(curriculumChapterRows, eq(curriculumChapterRows.isActive, 1)),
  ]);
  return {
    totalUsers,
    studentProfiles: studentProfilesCount,
    studyPlans: studyPlansCount,
    examAttempts: examAttemptsCount,
    activeQuestions: activeQuestionsCount,
    activeCurriculumItems: activeCurriculumCount,
  };
}

export async function getAdminUsers(search = "") {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  const term = search.trim();
  const where = term
    ? or(like(users.name, `%${term}%`), like(users.email, `%${term}%`))
    : undefined;
  const rows = await db.select({
    id: users.id,
    name: users.name,
    email: users.email,
    role: users.role,
    createdAt: users.createdAt,
    lastSignedIn: users.lastSignedIn,
    profileName: studentProfiles.name,
  }).from(users)
    .leftJoin(studentProfiles, eq(studentProfiles.userId, users.id))
    .where(where)
    .orderBy(desc(users.createdAt))
    .limit(100);
  return rows.map((row) => ({ ...row, hasStudentProfile: Boolean(row.profileName) }));
}
