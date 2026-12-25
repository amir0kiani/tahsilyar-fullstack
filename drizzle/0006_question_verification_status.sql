ALTER TABLE `exam_questions`
  ADD COLUMN `verificationStatus` varchar(24) NOT NULL DEFAULT 'pending_review';

-- Conservative backfill. Runtime eligibility additionally requires traceable evidence.
UPDATE `exam_questions`
SET `verificationStatus` = CASE
  WHEN `sourceStatus` IN ('official-exam', 'official-exam-adapted', 'mock-exam-adapted', 'reviewed', 'curriculum-verified') THEN 'verified'
  ELSE 'pending_review'
END;
