-- Weighted AI credit wallet v2. Additive only; legacy tables are retained for audit/history.
CREATE TABLE IF NOT EXISTS credit_entitlements (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  userId INT NOT NULL,
  planCode VARCHAR(32) NOT NULL,
  status ENUM('queued','active','expired','cancelled') NOT NULL DEFAULT 'queued',
  durationMonths INT NOT NULL,
  grantedCredits INT NOT NULL,
  startsAt TIMESTAMP NULL,
  endsAt TIMESTAMP NULL,
  paymentId INT NULL,
  createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY credit_entitlements_payment_unique (paymentId),
  KEY credit_entitlements_user_status_idx (userId,status),
  KEY credit_entitlements_user_queue_idx (userId,createdAt)
);
CREATE TABLE IF NOT EXISTS credit_wallets (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  userId INT NOT NULL,
  entitlementId INT NULL,
  walletType ENUM('free','plus') NOT NULL,
  cycleStartedAt TIMESTAMP NULL,
  cycleEndsAt TIMESTAMP NULL,
  balanceCredits INT NOT NULL DEFAULT 0,
  reservedCredits INT NOT NULL DEFAULT 0,
  activeDaysUsed INT NOT NULL DEFAULT 0,
  status ENUM('active','expired','closed') NOT NULL DEFAULT 'active',
  createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY credit_wallets_entitlement_unique (entitlementId),
  KEY credit_wallets_user_type_idx (userId,walletType,status)
);
CREATE TABLE IF NOT EXISTS credit_operations (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  userId INT NOT NULL,
  walletId INT NOT NULL,
  operationKey VARCHAR(96) NOT NULL,
  featureKey VARCHAR(80) NOT NULL,
  status ENUM('reserved','succeeded','failed','unknown') NOT NULL DEFAULT 'reserved',
  reservedCredits INT NOT NULL,
  inputTokens INT NOT NULL DEFAULT 0,
  outputTokens INT NOT NULL DEFAULT 0,
  actualCredits INT NOT NULL DEFAULT 0,
  model VARCHAR(128) NULL,
  failureCode VARCHAR(64) NULL,
  createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  settledAt TIMESTAMP NULL,
  UNIQUE KEY credit_operations_operation_key_unique (operationKey),
  KEY credit_operations_user_created_idx (userId,createdAt),
  KEY credit_operations_wallet_status_idx (walletId,status)
);
CREATE TABLE IF NOT EXISTS credit_ledger (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  walletId INT NOT NULL,
  operationId INT NULL,
  eventKey VARCHAR(128) NOT NULL,
  eventType VARCHAR(32) NOT NULL,
  deltaBalance INT NOT NULL DEFAULT 0,
  deltaReserved INT NOT NULL DEFAULT 0,
  balanceAfter INT NOT NULL,
  reservedAfter INT NOT NULL,
  createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY credit_ledger_event_key_unique (eventKey),
  KEY credit_ledger_wallet_created_idx (walletId,createdAt)
);
