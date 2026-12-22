ALTER TABLE `exam_questions`
  ADD COLUMN `verificationStatus` varchar(24) NOT NULL DEFAULT 'pending_review',
  ADD COLUMN `sourceType` varchar(32) NOT NULL DEFAULT 'unknown';

-- Backfill the orthogonal fields from the legacy combined status and traceable metadata.
UPDATE `exam_questions`
SET `verificationStatus` = CASE
  WHEN `sourceStatus` IN ('official-exam', 'official-exam-adapted', 'mock-exam-adapted', 'reviewed', 'curriculum-verified') THEN 'verified'
  ELSE 'pending_review'
END;

UPDATE `exam_questions`
SET `sourceType` = CASE
  WHEN `sourceStatus` IN ('official-exam', 'official-exam-adapted') THEN 'official_exam'
  WHEN `sourceStatus` = 'mock-exam-adapted' THEN 'mock_exam'
  WHEN `sourceStatus` = 'curriculum-verified' THEN 'textbook'
  WHEN `sourceStatus` = 'sample-authored' THEN 'authored'
  WHEN `sourceTitle` LIKE '%قلم‌چی%' OR `sourceTitle` LIKE '%قلمچی%' OR `sourceTitle` LIKE '%ماز%' THEN 'mock_exam'
  WHEN `sourceTitle` LIKE '%کنکور%' OR `sourceTitle` LIKE '%سراسری%' OR `sourceTitle` LIKE '%امتحان نهایی%'
    OR `sourceUrl` LIKE '%sanjesh.org%' THEN 'official_exam'
  WHEN `sourceTitle` LIKE '%تألیفی%' OR `sourceTitle` LIKE '%تالیفی%' OR `reviewerNote` LIKE '%سؤال تألیفی%' THEN 'authored'
  WHEN `sourceTitle` LIKE '%فایل ارسالی کاربر%' THEN 'user_upload'
  WHEN `sourceUrl` LIKE '%chap.sch.ir%' OR `sourceUrl` LIKE '%daneshchi.ir%' OR `sourceUrl` LIKE '%roshd.ir%' THEN 'textbook'
  WHEN `sourceTitle` LIKE '%کتاب درسی%' OR `sourceTitle` LIKE '%کتاب آموزشی%' OR `sourceTitle` LIKE '%کتاب پایه%' THEN 'textbook'
  WHEN `sourceQuestionNumber` IS NOT NULL AND `sourceTitle` IS NOT NULL THEN 'user_upload'
  ELSE 'unknown'
END;
