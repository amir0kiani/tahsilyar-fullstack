ALTER TABLE `exam_questions`
  ADD COLUMN `verificationStatus` varchar(24) NOT NULL DEFAULT 'pending_review';

-- Fail closed: legacy status alone is not proof of verification.
-- Only preserve verified when source identity, review note, and at least one
-- traceable evidence reference are present. All other rows remain pending_review.
UPDATE `exam_questions`
SET `verificationStatus` = CASE
  WHEN `sourceStatus` IN ('official-exam', 'official-exam-adapted', 'mock-exam-adapted', 'reviewed', 'curriculum-verified')
    AND NULLIF(TRIM(`sourceTitle`), '') IS NOT NULL
    AND NULLIF(TRIM(`reviewerNote`), '') IS NOT NULL
    AND (
      NULLIF(TRIM(`sourceUrl`), '') IS NOT NULL
      OR NULLIF(TRIM(`sourceQuestionNumber`), '') IS NOT NULL
      OR `verifiedAt` IS NOT NULL
    )
  THEN 'verified'
  ELSE 'pending_review'
END;
