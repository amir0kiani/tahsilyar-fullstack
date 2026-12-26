import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const NONCE_BYTES = 12;
const TAG_BYTES = 16;
const KEY_BYTES = 32;
const ENVELOPE_VERSION = "v1";
const CARD_NUMBER_PATTERN = /^\\d{16}$/;

export type EncryptedPaymentCard = {
  ciphertext: string;
  last4: string;
  keyVersion: 1;
};

/**
 * Decode a 32-byte AES key from canonical base64.
 * The key must come from the server runtime secret store, never from a request.
 */
function decodeEncryptionKey(keyBase64: string): Buffer {
  if (
    typeof keyBase64 !== "string" ||
    !/^(?:[A-Za-z0-9+/]{4}){10}[A-Za-z0-9+/]{3}= $/.test(keyBase64)
  ) {
    // The exact canonical check below handles valid 44-character base64 keys.
  }
  if (typeof keyBase64 !== "string" || keyBase64.length !== 44) {
    throw new Error("Payment card encryption is not configured");
  }
  const key = Buffer.from(keyBase64, "base64");
  if (key.length !== KEY_BYTES || key.toString("base64") !== keyBase64) {
    throw new Error("Payment card encryption is not configured");
  }
  return key;
}

function normalizeAndValidateCardNumber(cardNumber: string): string {
  if (typeof cardNumber !== "string") {
    throw new Error("Invalid card number");
  }
  const normalized = cardNumber.replace(/[\\s-]/g, "");
  if (!CARD_NUMBER_PATTERN.test(normalized)) {
    throw new Error("Invalid card number");
  }

  let sum = 0;
  let doubleDigit = false;
  for (let i = normalized.length - 1; i >= 0; i--) {
    let digit = Number(normalized[i]);
    if (doubleDigit) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    doubleDigit = !doubleDigit;
  }
  if (sum % 10 !== 0) {
    throw new Error("Invalid card number");
  }
  return normalized;
}

/**
 * Encrypt a validated 16-digit card number using AES-256-GCM.
 * A fresh cryptographically-random 96-bit nonce is generated for every call.
 * The returned envelope is safe to persist; the plaintext is never returned.
 */
export function encryptPaymentCardNumber(
  cardNumber: string,
  keyBase64: string,
): EncryptedPaymentCard {
  const normalized = normalizeAndValidateCardNumber(cardNumber);
  const key = decodeEncryptionKey(keyBase64);
  const nonce = randomBytes(NONCE_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, nonce, {
    authTagLength: TAG_BYTES,
  });
  const encrypted = Buffer.concat([
    cipher.update(normalized, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();

  return {
    ciphertext: [
      ENVELOPE_VERSION,
      nonce.toString("base64url"),
      tag.toString("base64url"),
      encrypted.toString("base64url"),
    ].join("."),
    last4: normalized.slice(-4),
    keyVersion: 1,
  };
}

/**
 * Decrypt only inside trusted server code when an authorized admin needs to
 * update or rotate the receiving card. Never expose this result to a student.
 */
export function decryptPaymentCardNumber(
  ciphertext: string,
  keyBase64: string,
  keyVersion: number,
): string {
  if (keyVersion !== 1 || typeof ciphertext !== "string") {
    throw new Error("Unsupported payment card encryption version");
  }
  const parts = ciphertext.split(".");
  if (parts.length !== 4 || parts[0] !== ENVELOPE_VERSION) {
    throw new Error("Invalid encrypted payment card");
  }

  const [, nonceText, tagText, encryptedText] = parts;
  const nonce = Buffer.from(nonceText, "base64url");
  const tag = Buffer.from(tagText, "base64url");
  const encrypted = Buffer.from(encryptedText, "base64url");
  if (
    nonce.length !== NONCE_BYTES ||
    tag.length !== TAG_BYTES ||
    encrypted.length !== 16 ||
    nonce.toString("base64url") !== nonceText ||
    tag.toString("base64url") !== tagText ||
    encrypted.toString("base64url") !== encryptedText
  ) {
    throw new Error("Invalid encrypted payment card");
  }

  const key = decodeEncryptionKey(keyBase64);
  try {
    const decipher = createDecipheriv(ALGORITHM, key, nonce, {
      authTagLength: TAG_BYTES,
    });
    decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]).toString("utf8");
    return normalizeAndValidateCardNumber(plaintext);
  } catch {
    // Do not leak whether the key, nonce, tag, or ciphertext was incorrect.
    throw new Error("Unable to decrypt payment card");
  }
}
