ALTER TABLE `exam_questions`
  ADD COLUMN `verificationStatus` varchar(24) NOT NULL DEFAULT 'pending_review';

-- Fail closed: legacy status and a verification timestamp are not source evidence.
-- Keep a record verified only when it has a source identity, review note, and
-- either a source URL or a specific numbered source reference.
UPDATE `exam_questions`
SET `verificationStatus` = CASE
  WHEN `sourceStatus` IN ('official-exam', 'official-exam-adapted', 'mock-exam-adapted', 'reviewed', 'curriculum-verified')
    AND NULLIF(TRIM(`sourceTitle`), '') IS NOT NULL
    AND NULLIF(TRIM(`reviewerNote`), '') IS NOT NULL
    AND (
      NULLIF(TRIM(`sourceUrl`), '') IS NOT NULL
      OR (
        `sourceQuestionNumber` REGEXP '[0-9۰-۹]'
        AND `sourceQuestionNumber` NOT REGEXP 'گزیده|شماره اصلی.*مشخص نیست'
      )
    )
  THEN 'verified'
  ELSE 'pending_review'
END;
