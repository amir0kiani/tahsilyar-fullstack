CREATE TABLE IF NOT EXISTS free_credit_cycles (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 userId INT NOT NULL,
 startsAt TIMESTAMP NOT NULL,
 endsAt TIMESTAMP NOT NULL,
 activeDaysUsed INT NOT NULL DEFAULT 0,
 createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 UNIQUE KEY free_credit_cycles_user_start_unique (userId,startsAt)
);
CREATE TABLE IF NOT EXISTS free_active_days (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 cycleId INT NOT NULL,
 userId INT NOT NULL,
 dayKey VARCHAR(10) NOT NULL,
 walletId INT NULL,
 status ENUM('reserved','active','released') NOT NULL DEFAULT 'reserved',
 createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 UNIQUE KEY free_active_days_user_day_unique (userId,dayKey),
 KEY free_active_days_cycle_idx (cycleId,status)
);
-- Existing pre-launch/test accounts receive a fresh cycle at cutover.
INSERT INTO free_credit_cycles (userId, startsAt, endsAt, activeDaysUsed)
SELECT id, CURRENT_TIMESTAMP, DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 30 DAY), 0
FROM users
ON DUPLICATE KEY UPDATE userId = VALUES(userId);
