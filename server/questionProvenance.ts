export type QuestionVerificationStatus = "verified" | "pending_review";
export type QuestionProvenanceFields = {
  sourceStatus?: string | null;
  sourceTitle?: string | null;
  sourceUrl?: string | null;
  sourceQuestionNumber?: string | null;
  verifiedAt?: Date | string | null;
  reviewerNote?: string | null;
  verificationStatus?: string | null;
};

/** The bank has exactly two review states. Legacy sourceStatus is read only during compatibility. */
export function normalizeQuestionProvenance<T extends QuestionProvenanceFields>(question: T): T & { verificationStatus: QuestionVerificationStatus } {
  const explicit = question.verificationStatus;
  const verificationStatus: QuestionVerificationStatus =
    explicit === "verified" || explicit === "pending_review" ? explicit :
    ["official-exam", "official-exam-adapted", "mock-exam-adapted", "reviewed", "curriculum-verified"].includes(question.sourceStatus ?? "")
      ? "verified" : "pending_review";
  return { ...question, verificationStatus };
}

/** A verified question needs a traceable source URL or a specific numbered source item. A timestamp alone is not evidence. */
export function isQuestionEligibleForBank(question: QuestionProvenanceFields): boolean {
  const normalized = normalizeQuestionProvenance(question);
  if (normalized.verificationStatus !== "verified") return false;
  if (!normalized.sourceTitle?.trim() || !normalized.reviewerNote?.trim()) return false;
  const hasUrl = Boolean(normalized.sourceUrl?.trim());
  const reference = normalized.sourceQuestionNumber?.trim() ?? "";
  const hasSpecificNumberedReference = /[0-9۰-۹]/u.test(reference) && !/گزیده|شماره اصلی.*مشخص نیست/iu.test(reference);
  return hasUrl || hasSpecificNumberedReference;
}

/** Sample-authored starter exercises may be used for practice but never count toward verified coverage. */
export function isStudentQuestionVisible(question: QuestionProvenanceFields): boolean {
  const normalized = normalizeQuestionProvenance(question);
  return isQuestionEligibleForBank(normalized) ||
    (normalized.verificationStatus === "pending_review" && normalized.sourceStatus === "sample-authored");
}
