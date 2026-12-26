import { describe, expect, it } from "vitest";
import {
  createPaymentReceiptObjectKey,
  MAX_PAYMENT_RECEIPT_BYTES,
  validatePaymentReceipt,
} from "./paymentReceiptStorage";

const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0x00]);
const pdf = Buffer.from("%PDF-1.7\n");

describe("private payment receipt storage safeguards", () => {
  it("validates supported file signatures and calculates a digest", () => {
    for (const [body, mime] of [
      [png, "image/png"],
      [jpeg, "image/jpeg"],
      [pdf, "application/pdf"],
    ] as const) {
      const result = validatePaymentReceipt(body, mime);
      expect(result.mimeType).toBe(mime);
      expect(result.sizeBytes).toBe(body.length);
      expect(result.sha256).toMatch(/^[a-f0-9]{64}$/);
    }
  });

  it("rejects empty, oversized, mismatched and unsupported files", () => {
    expect(() => validatePaymentReceipt(Buffer.alloc(0), "image/png")).toThrow();
    expect(() =>
      validatePaymentReceipt(Buffer.alloc(MAX_PAYMENT_RECEIPT_BYTES + 1), "image/png"),
    ).toThrow("no larger than 5 MB");
    expect(() => validatePaymentReceipt(png, "image/jpeg")).toThrow(
      "Unsupported or invalid receipt file",
    );
    expect(() => validatePaymentReceipt(png, "text/html")).toThrow(
      "Unsupported or invalid receipt file",
    );
  });

  it("creates unguessable server-side keys scoped to user and request", () => {
    const first = createPaymentReceiptObjectKey(12, 34, "image/png");
    const second = createPaymentReceiptObjectKey(12, 34, "image/png");
    expect(first).toMatch(/^payment-receipts\/12\/34\/[0-9a-f-]{36}\.png$/);
    expect(second).not.toBe(first);
  });

  it("rejects invalid owner identifiers", () => {
    expect(() => createPaymentReceiptObjectKey(0, 34, "image/png")).toThrow(
      "Invalid receipt owner",
    );
    expect(() => createPaymentReceiptObjectKey(12, -1, "image/png")).toThrow(
      "Invalid receipt owner",
    );
  });
});
