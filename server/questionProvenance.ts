export type QuestionVerificationStatus = "verified" | "pending_review";
export type QuestionSourceType =
  | "official_exam"
  | "mock_exam"
  | "textbook"
  | "authored"
  | "user_upload"
  | "unknown";

export type QuestionProvenanceFields = {
  sourceStatus?: string | null;
  sourceTitle?: string | null;
  sourceUrl?: string | null;
  sourceQuestionNumber?: string | null;
  verifiedAt?: Date | string | null;
  reviewerNote?: string | null;
  verificationStatus?: string | null;
  sourceType?: string | null;
};

const knownSourceTypes = new Set<QuestionSourceType>([
  "official_exam", "mock_exam", "textbook", "authored", "user_upload", "unknown",
]);

function inferSourceType(question: QuestionProvenanceFields): QuestionSourceType {
  if (question.sourceType && knownSourceTypes.has(question.sourceType as QuestionSourceType)) return question.sourceType as QuestionSourceType;

  switch (question.sourceStatus) {
    case "official-exam":
    case "official-exam-adapted":
      return "official_exam";
    case "mock-exam-adapted":
      return "mock_exam";
    case "curriculum-verified":
      return "textbook";
    case "sample-authored":
      return "authored";
  }

  const title = question.sourceTitle ?? "";
  const note = question.reviewerNote ?? "";
  const evidence = `${title} ${note}`;

  if (/قلم‌چی|قلمچی|ماز/.test(evidence)) return "mock_exam";
  if (/کنکور|سراسری|امتحان نهایی/.test(evidence) || /sanjesh\.org/i.test(question.sourceUrl ?? "")) {
    return "official_exam";
  }
  if (/تألیفی|تالیفی|سؤال تألیف|سوال تالیف/.test(evidence)) return "authored";
  if (/فایل ارسالی کاربر/.test(title)) return "user_upload";
  if (/chap\.sch\.ir|daneshchi\.ir|roshd\.ir/i.test(question.sourceUrl ?? "")) return "textbook";
  if (/کتاب درسی|کتاب آموزشی|کتاب پایه/.test(title)) return "textbook";
  if (question.sourceQuestionNumber && title) return "user_upload";
  return "unknown";
}

function inferVerificationStatus(question: QuestionProvenanceFields): QuestionVerificationStatus {
  if (question.verificationStatus === "verified" || question.verificationStatus === "pending_review") {
    return question.verificationStatus;
  }
  switch (question.sourceStatus) {
    case "official-exam":
    case "official-exam-adapted":
    case "mock-exam-adapted":
    case "reviewed":
    case "curriculum-verified":
      return "verified";
    case "sample-authored":
    case "pending-review":
    default:
      return "pending_review";
  }
}

/**
 * Converts legacy sourceStatus values to the orthogonal verification/source model.
 * The legacy field remains available during the compatibility period.
 */
export function normalizeQuestionProvenance<T extends QuestionProvenanceFields>(question: T): T & {
  verificationStatus: QuestionVerificationStatus;
  sourceType: QuestionSourceType;
} {
  return {
    ...question,
    verificationStatus: inferVerificationStatus(question),
    sourceType: inferSourceType(question),
  };
}

/**
 * Only verified, source-backed questions contribute to lesson coverage.
 * Authored questions require an explicit review record; exams require a question
 * reference or source URL; textbook questions require a source URL.
 */
export function isQuestionEligibleForBank(question: QuestionProvenanceFields): boolean {
  const normalized = normalizeQuestionProvenance(question);
  if (normalized.verificationStatus !== "verified" || normalized.sourceType === "unknown") return false;
  if (!normalized.sourceTitle || !normalized.reviewerNote) return false;

  switch (normalized.sourceType) {
    case "official_exam":
    case "mock_exam":
    case "user_upload":
      return Boolean(normalized.sourceQuestionNumber || normalized.sourceUrl);
    case "textbook":
      return Boolean(normalized.sourceUrl);
    case "authored":
      return Boolean(normalized.verifiedAt);
    default:
      return false;
  }
}

/**
 * Only eligible verified questions and explicitly labeled sample-authored exercises
 * are visible; ambiguous or pending-review source records stay hidden.
 */
export function isStudentQuestionVisible(question: QuestionProvenanceFields): boolean {
  const normalized = normalizeQuestionProvenance(question);
  return isQuestionEligibleForBank(normalized) ||
    (normalized.verificationStatus === "pending_review" && normalized.sourceType === "authored");
}
