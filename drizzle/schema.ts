import { int, index, json, mysqlEnum, mysqlTable, text, timestamp, varchar, uniqueIndex } from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const studentProfiles = mysqlTable("student_profiles", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  answers: json("answers").notNull(),
  name: varchar("name", { length: 255 }),
  email: varchar("email", { length: 320 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({ userIdIdx: index("student_profiles_user_id_idx").on(table.userId) }));

export const academicGoals = mysqlTable("academic_goals", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  type: varchar("type", { length: 64 }).notNull(),
  target: text("target").notNull(),
  deadline: timestamp("deadline"),
  status: mysqlEnum("status", ["active", "completed", "cancelled"]).default("active").notNull(),
  priority: int("priority").default(1).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({ userIdIdx: index("academic_goals_user_id_idx").on(table.userId) }));

export const studyPlans = mysqlTable("study_plans", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  summary: text("summary").notNull(),
  focusTip: text("focusTip").notNull(),
  inputSnapshot: json("inputSnapshot").notNull(),
  status: mysqlEnum("status", ["draft", "active", "completed", "archived"]).default("active").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({ userIdIdx: index("study_plans_user_id_idx").on(table.userId) }));

export const studySessions = mysqlTable("study_sessions", {
  id: int("id").autoincrement().primaryKey(),
  planId: int("planId").notNull(),
  userId: int("userId").notNull(),
  subject: varchar("subject", { length: 255 }).notNull(),
  topic: text("topic").notNull(),
  day: varchar("day", { length: 32 }).notNull(),
  start: varchar("start", { length: 16 }).notNull(),
  end: varchar("end", { length: 16 }).notNull(),
  duration: varchar("duration", { length: 32 }).notNull(),
  reason: text("reason").notNull(),
  completed: int("completed").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({ userIdIdx: index("study_sessions_user_id_idx").on(table.userId), planIdIdx: index("study_sessions_plan_id_idx").on(table.planId) }));

export const conversations = mysqlTable("conversations", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  title: varchar("title", { length: 255 }).default("گفت‌وگوی تحصیلی").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({ userIdIdx: index("conversations_user_id_idx").on(table.userId) }));

export const conversationMessages = mysqlTable("conversation_messages", {
  id: int("id").autoincrement().primaryKey(),
  conversationId: int("conversationId").notNull(),
  userId: int("userId").notNull(),
  role: mysqlEnum("role", ["user", "assistant"]).notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({ conversationIdx: index("conversation_messages_conversation_idx").on(table.conversationId), userIdIdx: index("conversation_messages_user_id_idx").on(table.userId) }));

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type StudentProfile = typeof studentProfiles.$inferSelect;
export type AcademicGoal = typeof academicGoals.$inferSelect;
export type StudyPlan = typeof studyPlans.$inferSelect;
export type StudySession = typeof studySessions.$inferSelect;
export type Conversation = typeof conversations.$inferSelect;
export type ConversationMessage = typeof conversationMessages.$inferSelect;

// All feature rows are scoped by userId and are queried only through authenticated procedures.
// Foreign-key constraints are intentionally managed by the application migration for TiDB compatibility.


export const examAttempts = mysqlTable("exam_attempts", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  grade: varchar("grade", { length: 32 }).notNull(),
  track: varchar("track", { length: 32 }).notNull(),
  subject: varchar("subject", { length: 128 }).notNull(),
  chapter: varchar("chapter", { length: 128 }).notNull(),
  questionCount: int("questionCount").notNull(),
  correctCount: int("correctCount").notNull(),
  scorePercent: int("scorePercent").notNull(),
  responses: json("responses").notNull(),
  topicAnalysis: json("topicAnalysis").notNull(),
  completedAt: timestamp("completedAt").defaultNow().notNull(),
}, (table) => ({
  userIdIdx: index("exam_attempts_user_id_idx").on(table.userId),
  userSubjectIdx: index("exam_attempts_user_subject_idx").on(table.userId, table.subject),
  userChapterIdx: index("exam_attempts_user_chapter_idx").on(table.userId, table.chapter),
}));

export type ExamAttempt = typeof examAttempts.$inferSelect;


export const curriculumChapters = mysqlTable("curriculum_chapters", {
  id: int("id").autoincrement().primaryKey(),
  track: varchar("track", { length: 64 }).notNull(),
  grade: varchar("grade", { length: 32 }).notNull(),
  subject: varchar("subject", { length: 128 }).notNull(),
  chapter: varchar("chapter", { length: 128 }).notNull(),
  isActive: int("isActive").default(1).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({
  subjectChapterIdx: index("curriculum_subject_chapter_idx").on(table.subject, table.chapter),
  trackGradeIdx: index("curriculum_track_grade_idx").on(table.track, table.grade),
}));

export const examQuestions = mysqlTable("exam_questions", {
  id: varchar("id", { length: 64 }).primaryKey(),
  grade: varchar("grade", { length: 32 }).notNull(),
  track: varchar("track", { length: 64 }).notNull(),
  subject: varchar("subject", { length: 128 }).notNull(),
  chapter: varchar("chapter", { length: 128 }).notNull(),
  topic: varchar("topic", { length: 128 }).notNull(),
  difficulty: varchar("difficulty", { length: 32 }).notNull(),
  prompt: text("prompt").notNull(),
  options: json("options").$type<string[]>().notNull(),
  correctIndex: int("correctIndex").notNull(),
  explanation: text("explanation").notNull(),
  sourceStatus: varchar("sourceStatus", { length: 32 }).default("sample-authored").notNull(),
  sourceTitle: varchar("sourceTitle", { length: 255 }),
  sourceUrl: text("sourceUrl"),
  sourceYear: varchar("sourceYear", { length: 16 }),
  sourceQuestionNumber: varchar("sourceQuestionNumber", { length: 64 }),
  verifiedAt: timestamp("verifiedAt"),
  reviewerNote: text("reviewerNote"),
  isActive: int("isActive").default(1).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({
  subjectChapterIdx: index("exam_questions_subject_chapter_idx").on(table.subject, table.chapter),
  gradeTrackIdx: index("exam_questions_grade_track_idx").on(table.grade, table.track),
  difficultyIdx: index("exam_questions_difficulty_idx").on(table.difficulty),
}));


export const studentLessonProgress = mysqlTable("student_lesson_progress", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  grade: varchar("grade", { length: 32 }).notNull(),
  track: varchar("track", { length: 32 }).notNull(),
  subject: varchar("subject", { length: 128 }).notNull(),
  chapter: varchar("chapter", { length: 255 }).notNull(),
  isCompleted: int("isCompleted").default(0).notNull(),
  completedAt: timestamp("completedAt"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  userLessonUnique: uniqueIndex("student_lesson_progress_user_lesson_unique").on(table.userId, table.grade, table.track, table.subject, table.chapter),
  userIdx: index("student_lesson_progress_user_idx").on(table.userId),
}));


// Monetization v1: prices are stored in Rials (integer); UI converts to Tomans.
export const subscriptionPlans = mysqlTable("subscription_plans", {
  id: int("id").autoincrement().primaryKey(),
  code: varchar("code", { length: 32 }).notNull().unique(),
  title: varchar("title", { length: 100 }).notNull(),
  durationMonths: int("durationMonths").notNull(),
  monthlyActiveDays: int("monthlyActiveDays"),
  priceRials: int("priceRials").notNull(),
  isActive: int("isActive").default(1).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const planEntitlements = mysqlTable("plan_entitlements", {
  id: int("id").autoincrement().primaryKey(),
  planId: int("planId").notNull(),
  featureKey: varchar("featureKey", { length: 80 }).notNull(),
  dailyLimit: int("dailyLimit"),
  monthlyLimit: int("monthlyLimit"),
  enabled: int("enabled").default(1).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({
  planFeatureUnique: uniqueIndex("plan_entitlements_plan_feature_unique").on(table.planId, table.featureKey),
  planIdx: index("plan_entitlements_plan_idx").on(table.planId),
}));

export const userSubscriptions = mysqlTable("user_subscriptions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  planId: int("planId").notNull(),
  status: mysqlEnum("status", ["pending", "active", "expired", "cancelled", "suspended"]).default("pending").notNull(),
  startsAt: timestamp("startsAt"),
  endsAt: timestamp("endsAt"),
  cancelledAt: timestamp("cancelledAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  userStatusIdx: index("user_subscriptions_user_status_idx").on(table.userId, table.status),
  endsAtIdx: index("user_subscriptions_ends_at_idx").on(table.endsAt),
}));

export const payments = mysqlTable("payments", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  subscriptionId: int("subscriptionId"),
  planId: int("planId").notNull(),
  provider: varchar("provider", { length: 32 }).default("zarinpal").notNull(),
  amountRials: int("amountRials").notNull(),
  status: mysqlEnum("status", ["pending", "succeeded", "failed", "refunded"]).default("pending").notNull(),
  authority: varchar("authority", { length: 128 }).unique(),
  refId: varchar("refId", { length: 128 }),
  requestId: varchar("requestId", { length: 128 }),
  callbackPayload: json("callbackPayload"),
  verifiedAt: timestamp("verifiedAt"),
  failureReason: text("failureReason"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  userCreatedIdx: index("payments_user_created_idx").on(table.userId, table.createdAt),
  statusIdx: index("payments_status_idx").on(table.status),
}));

// Manual bank-transfer checkout. Card data is stored encrypted; never persist PAN in plaintext.
export const paymentSettings = mysqlTable("payment_settings", {
  // Singleton row: id is always 1; this prevents multiple competing receiving accounts.
  id: int("id").primaryKey(),
  accountHolderName: varchar("accountHolderName", { length: 160 }).notNull(),
  cardNumberEncrypted: text("cardNumberEncrypted").notNull(),
  cardNumberLast4: varchar("cardNumberLast4", { length: 4 }).notNull(),
  encryptionKeyVersion: int("encryptionKeyVersion").default(1).notNull(),
  instructions: text("instructions"),
  isEnabled: int("isEnabled").default(0).notNull(),
  updatedBy: int("updatedBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const manualPaymentRequests = mysqlTable("manual_payment_requests", {
  id: int("id").autoincrement().primaryKey(),
  paymentId: int("paymentId").notNull(),
  userId: int("userId").notNull(),
  orderCode: varchar("orderCode", { length: 40 }).notNull(),
  planCode: varchar("planCode", { length: 32 }).notNull(),
  amountRials: int("amountRials").notNull(),
  status: mysqlEnum("status", ["awaiting_transfer", "pending_review", "approved", "rejected", "cancelled"]).default("awaiting_transfer").notNull(),
  transferReference: varchar("transferReference", { length: 100 }),
  transferredAt: timestamp("transferredAt"),
  receiptObjectKey: varchar("receiptObjectKey", { length: 512 }),
  receiptMimeType: varchar("receiptMimeType", { length: 100 }),
  receiptSizeBytes: int("receiptSizeBytes"),
  receiptSha256: varchar("receiptSha256", { length: 64 }),
  reviewedBy: int("reviewedBy"),
  reviewedAt: timestamp("reviewedAt"),
  rejectionReason: text("rejectionReason"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  paymentUnique: uniqueIndex("manual_payment_requests_payment_unique").on(table.paymentId),
  orderCodeUnique: uniqueIndex("manual_payment_requests_order_code_unique").on(table.orderCode),
  userCreatedIdx: index("manual_payment_requests_user_created_idx").on(table.userId, table.createdAt),
  statusCreatedIdx: index("manual_payment_requests_status_created_idx").on(table.status, table.createdAt),
}));

export const aiUsageMonthly = mysqlTable("ai_usage_monthly", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  featureKey: varchar("featureKey", { length: 80 }).notNull(),
  periodKey: varchar("periodKey", { length: 7 }).notNull(),
  usedCount: int("usedCount").default(0).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  userFeaturePeriodUnique: uniqueIndex("ai_usage_user_feature_period_unique").on(table.userId, table.featureKey, table.periodKey),
  periodIdx: index("ai_usage_period_idx").on(table.periodKey),
}));

export const aiUsageLogs = mysqlTable("ai_usage_logs", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  featureKey: varchar("featureKey", { length: 80 }).notNull(),
  periodKey: varchar("periodKey", { length: 7 }).notNull(),
  model: varchar("model", { length: 128 }),
  inputTokens: int("inputTokens").default(0).notNull(),
  outputTokens: int("outputTokens").default(0).notNull(),
  units: int("units").default(1).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({
  userPeriodIdx: index("ai_usage_logs_user_period_idx").on(table.userId, table.periodKey),
  featureIdx: index("ai_usage_logs_feature_idx").on(table.featureKey),
}));

export const paymentWebhookEvents = mysqlTable("payment_webhook_events", {
  id: int("id").autoincrement().primaryKey(),
  provider: varchar("provider", { length: 32 }).notNull(),
  eventKey: varchar("eventKey", { length: 160 }).notNull(),
  paymentId: int("paymentId"),
  processedAt: timestamp("processedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({
  providerEventUnique: uniqueIndex("payment_webhook_provider_event_unique").on(table.provider, table.eventKey),
}));

export const adminAuditLogs = mysqlTable("admin_audit_logs", {
  id: int("id").autoincrement().primaryKey(),
  adminUserId: int("adminUserId").notNull(),
  targetUserId: int("targetUserId"),
  action: varchar("action", { length: 100 }).notNull(),
  entityType: varchar("entityType", { length: 80 }).notNull(),
  entityId: varchar("entityId", { length: 80 }),
  reason: text("reason"),
  beforeData: json("beforeData"),
  afterData: json("afterData"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({
  adminCreatedIdx: index("admin_audit_admin_created_idx").on(table.adminUserId, table.createdAt),
  targetIdx: index("admin_audit_target_idx").on(table.targetUserId),
}));


// Free-plan daily credit cycles. periodKey is the Jalali month (YYYY-MM).
// A user can claim on at most 7 distinct Tehran calendar dates per Jalali month.
export const freeDailyCycles = mysqlTable("free_daily_cycles", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  periodKey: varchar("periodKey", { length: 7 }).notNull(),
  claimedDays: int("claimedDays").default(0).notNull(),
  status: mysqlEnum("status", ["active", "upgraded"]).default("active").notNull(),
  upgradedAt: timestamp("upgradedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  userPeriodUnique: uniqueIndex("free_daily_cycles_user_period_unique").on(table.userId, table.periodKey),
  periodIdx: index("free_daily_cycles_period_idx").on(table.periodKey),
}));

// One claim per user per Tehran calendar date; unique key prevents duplicate daily claims.
export const freeDailyClaims = mysqlTable("free_daily_claims", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  periodKey: varchar("periodKey", { length: 7 }).notNull(),
  claimDate: varchar("claimDate", { length: 10 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({
  userDateUnique: uniqueIndex("free_daily_claims_user_date_unique").on(table.userId, table.claimDate),
  userPeriodIdx: index("free_daily_claims_user_period_idx").on(table.userId, table.periodKey),
}));

// Per-day counters for daily free quotas. Monthly aggregates remain in ai_usage_monthly.
export const aiUsageDaily = mysqlTable("ai_usage_daily", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  featureKey: varchar("featureKey", { length: 80 }).notNull(),
  usageDate: varchar("usageDate", { length: 10 }).notNull(),
  usedCount: int("usedCount").default(0).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  userFeatureDateUnique: uniqueIndex("ai_usage_daily_user_feature_date_unique").on(table.userId, table.featureKey, table.usageDate),
  dateIdx: index("ai_usage_daily_date_idx").on(table.usageDate),
}));


// Weighted AI credit wallet v2. Legacy monetization tables remain read-only for history.
export const creditEntitlements = mysqlTable("credit_entitlements", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  planCode: varchar("planCode", { length: 32 }).notNull(),
  status: mysqlEnum("status", ["queued", "active", "expired", "cancelled"]).default("queued").notNull(),
  durationMonths: int("durationMonths").notNull(),
  grantedCredits: int("grantedCredits").notNull(),
  startsAt: timestamp("startsAt"),
  endsAt: timestamp("endsAt"),
  paymentId: int("paymentId"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  userStatusIdx: index("credit_entitlements_user_status_idx").on(table.userId, table.status),
  userQueueIdx: index("credit_entitlements_user_queue_idx").on(table.userId, table.createdAt),
  paymentIdx: uniqueIndex("credit_entitlements_payment_unique").on(table.paymentId),
}));

export const creditWallets = mysqlTable("credit_wallets", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  entitlementId: int("entitlementId"),
  walletType: mysqlEnum("walletType", ["free", "plus"]).notNull(),
  cycleStartedAt: timestamp("cycleStartedAt"),
  cycleEndsAt: timestamp("cycleEndsAt"),
  balanceCredits: int("balanceCredits").default(0).notNull(),
  reservedCredits: int("reservedCredits").default(0).notNull(),
  activeDaysUsed: int("activeDaysUsed").default(0).notNull(),
  status: mysqlEnum("status", ["active", "expired", "closed"]).default("active").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  entitlementUnique: uniqueIndex("credit_wallets_entitlement_unique").on(table.entitlementId),
  userTypeIdx: index("credit_wallets_user_type_idx").on(table.userId, table.walletType, table.status),
}));

export const creditOperations = mysqlTable("credit_operations", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  walletId: int("walletId").notNull(),
  operationKey: varchar("operationKey", { length: 96 }).notNull().unique(),
  featureKey: varchar("featureKey", { length: 80 }).notNull(),
  status: mysqlEnum("status", ["reserved", "succeeded", "failed", "unknown"]).default("reserved").notNull(),
  reservedCredits: int("reservedCredits").notNull(),
  inputTokens: int("inputTokens").default(0).notNull(),
  outputTokens: int("outputTokens").default(0).notNull(),
  actualCredits: int("actualCredits").default(0).notNull(),
  model: varchar("model", { length: 128 }),
  failureCode: varchar("failureCode", { length: 64 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  settledAt: timestamp("settledAt"),
}, (table) => ({
  userCreatedIdx: index("credit_operations_user_created_idx").on(table.userId, table.createdAt),
  walletStatusIdx: index("credit_operations_wallet_status_idx").on(table.walletId, table.status),
}));

export const creditLedger = mysqlTable("credit_ledger", {
  id: int("id").autoincrement().primaryKey(),
  walletId: int("walletId").notNull(),
  operationId: int("operationId"),
  eventKey: varchar("eventKey", { length: 128 }).notNull().unique(),
  eventType: varchar("eventType", { length: 32 }).notNull(),
  deltaBalance: int("deltaBalance").default(0).notNull(),
  deltaReserved: int("deltaReserved").default(0).notNull(),
  balanceAfter: int("balanceAfter").notNull(),
  reservedAfter: int("reservedAfter").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({
  walletCreatedIdx: index("credit_ledger_wallet_created_idx").on(table.walletId, table.createdAt),
}));


export const freeCreditCycles = mysqlTable("free_credit_cycles", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  startsAt: timestamp("startsAt").notNull(),
  endsAt: timestamp("endsAt").notNull(),
  activeDaysUsed: int("activeDaysUsed").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({ userCycleUnique: uniqueIndex("free_credit_cycles_user_start_unique").on(table.userId, table.startsAt) }));

export const freeActiveDays = mysqlTable("free_active_days", {
  id: int("id").autoincrement().primaryKey(),
  cycleId: int("cycleId").notNull(),
  userId: int("userId").notNull(),
  dayKey: varchar("dayKey", { length: 10 }).notNull(),
  walletId: int("walletId"),
  status: mysqlEnum("status", ["reserved", "active", "released"]).default("reserved").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  userDayUnique: uniqueIndex("free_active_days_user_day_unique").on(table.userId, table.dayKey),
  cycleIdx: index("free_active_days_cycle_idx").on(table.cycleId, table.status),
}));
