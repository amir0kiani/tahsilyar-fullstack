-- Manual card-to-card transfer payment foundation.
-- Additive only: preserves legacy payment rows and weighted-credit entitlement tables.
CREATE TABLE IF NOT EXISTS payment_settings (
  id INT NOT NULL PRIMARY KEY,
  accountHolderName VARCHAR(160) NOT NULL,
  cardNumberEncrypted TEXT NOT NULL,
  cardNumberLast4 VARCHAR(4) NOT NULL,
  encryptionKeyVersion INT NOT NULL DEFAULT 1,
  instructions TEXT NULL,
  isEnabled TINYINT NOT NULL DEFAULT 0,
  updatedBy INT NULL,
  createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS manual_payment_requests (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  paymentId INT NOT NULL,
  userId INT NOT NULL,
  orderCode VARCHAR(40) NOT NULL,
  planCode VARCHAR(32) NOT NULL,
  amountRials INT NOT NULL,
  status ENUM('awaiting_transfer','pending_review','approved','rejected','cancelled') NOT NULL DEFAULT 'awaiting_transfer',
  transferReference VARCHAR(100) NULL,
  transferredAt TIMESTAMP NULL,
  receiptObjectKey VARCHAR(512) NULL,
  receiptMimeType VARCHAR(100) NULL,
  receiptSizeBytes INT NULL,
  receiptSha256 VARCHAR(64) NULL,
  reviewedBy INT NULL,
  reviewedAt TIMESTAMP NULL,
  rejectionReason TEXT NULL,
  createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY manual_payment_requests_payment_unique (paymentId),
  UNIQUE KEY manual_payment_requests_order_code_unique (orderCode),
  KEY manual_payment_requests_user_created_idx (userId,createdAt),
  KEY manual_payment_requests_status_created_idx (status,createdAt)
);
