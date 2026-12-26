import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  decryptPaymentCardNumber,
  encryptPaymentCardNumber,
} from "./paymentCardCrypto";

const key = randomBytes(32).toString("base64");
const validCard = "4111111111111111";

describe("payment card encryption", () => {
  it("round-trips a valid card number without storing plaintext", () => {
    const encrypted = encryptPaymentCardNumber(validCard, key);
    expect(encrypted.last4).toBe("1111");
    expect(encrypted.keyVersion).toBe(1);
    expect(encrypted.ciphertext).not.toContain(validCard);
    expect(
      decryptPaymentCardNumber(encrypted.ciphertext, key, encrypted.keyVersion),
    ).toBe(validCard);
  });

  it("uses a fresh nonce and ciphertext for each encryption", () => {
    const first = encryptPaymentCardNumber(validCard, key);
    const second = encryptPaymentCardNumber(validCard, key);
    expect(first.ciphertext).not.toBe(second.ciphertext);
  });

  it("accepts spaces and hyphens but normalizes before encryption", () => {
    const encrypted = encryptPaymentCardNumber("4111 1111-1111 1111", key);
    expect(decryptPaymentCardNumber(encrypted.ciphertext, key, 1)).toBe(validCard);
  });

  it("normalizes Persian and Arabic digits before validating", () => {
    const persian = "۴۱۱۱۱۱۱۱۱۱۱۱۱۱۱۱";
    const arabic = "٤١١١١١١١١١١١١١١١";
    expect(decryptPaymentCardNumber(encryptPaymentCardNumber(persian, key).ciphertext, key, 1)).toBe(validCard);
    expect(decryptPaymentCardNumber(encryptPaymentCardNumber(arabic, key).ciphertext, key, 1)).toBe(validCard);
  });

  it("rejects malformed numbers and invalid Luhn checksums", () => {
    expect(() => encryptPaymentCardNumber("1234", key)).toThrow("Invalid card number");
    expect(() => encryptPaymentCardNumber("4111111111111112", key)).toThrow(
      "Invalid card number",
    );
  });

  it("rejects missing or incorrectly sized keys", () => {
    expect(() => encryptPaymentCardNumber(validCard, "")).toThrow(
      "Payment card encryption is not configured",
    );
    expect(() => encryptPaymentCardNumber(validCard, randomBytes(16).toString("base64"))).toThrow(
      "Payment card encryption is not configured",
    );
  });

  it("rejects tampered ciphertext and wrong keys", () => {
    const encrypted = encryptPaymentCardNumber(validCard, key);
    const parts = encrypted.ciphertext.split(".");
    parts[3] = Buffer.from("0000000000000000").toString("base64url");
    expect(() => decryptPaymentCardNumber(parts.join("."), key, 1)).toThrow(
      "Unable to decrypt payment card",
    );
    expect(() =>
      decryptPaymentCardNumber(
        encrypted.ciphertext,
        randomBytes(32).toString("base64"),
        1,
      ),
    ).toThrow("Unable to decrypt payment card");
  });

  it("rejects unknown envelope and key versions", () => {
    const encrypted = encryptPaymentCardNumber(validCard, key);
    expect(() =>
      decryptPaymentCardNumber(encrypted.ciphertext, key, 2),
    ).toThrow("Unsupported payment card encryption version");
    expect(() =>
      decryptPaymentCardNumber(encrypted.ciphertext.replace("v1.", "v2."), key, 1),
    ).toThrow("Invalid encrypted payment card");
  });
});
