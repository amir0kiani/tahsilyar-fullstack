import { describe, expect, it } from "vitest";
import {
  evaluateManualPaymentApprovalState,
  getManualPlanCreditGrant,
  isUsableManualEntitlement,
} from "./manualPaymentPolicy";

const now = new Date("2026-12-26T12:00:00.000Z");

describe("manual payment approval policy", () => {
  it("allows only a pending manual-transfer request with matching owner and amount", () => {
    expect(evaluateManualPaymentApprovalState({
      provider: "manual_transfer",
      paymentStatus: "pending",
      requestStatus: "pending_review",
      paymentUserId: 7,
      requestUserId: 7,
      paymentAmountRials: 1_890_000,
      requestAmountRials: 1_890_000,
    })).toEqual({ kind: "approve" });
  });

  it("treats a repeated completed approval as idempotent", () => {
    expect(evaluateManualPaymentApprovalState({
      provider: "manual_transfer",
      paymentStatus: "succeeded",
      requestStatus: "approved",
      paymentUserId: 7,
      requestUserId: 7,
      paymentAmountRials: 1_890_000,
      requestAmountRials: 1_890_000,
    })).toEqual({ kind: "duplicate" });
  });

  it("rejects mismatched provider, owner, amount, or non-pending state", () => {
    const base = {
      provider: "manual_transfer",
      paymentStatus: "pending" as const,
      requestStatus: "pending_review" as const,
      paymentUserId: 7,
      requestUserId: 7,
      paymentAmountRials: 1_890_000,
      requestAmountRials: 1_890_000,
    };
    expect(() => evaluateManualPaymentApprovalState({ ...base, provider: "zarinpal" })).toThrow();
    expect(() => evaluateManualPaymentApprovalState({ ...base, requestUserId: 8 })).toThrow();
    expect(() => evaluateManualPaymentApprovalState({ ...base, requestAmountRials: 5 })).toThrow();
    expect(() => evaluateManualPaymentApprovalState({ ...base, requestStatus: "rejected" })).toThrow();
    expect(() => evaluateManualPaymentApprovalState({ ...base, requestStatus: "cancelled" })).toThrow();
  });

  it("grants the configured fixed credit amount only for known plans", () => {
    expect(getManualPlanCreditGrant("plus_monthly")).toBe(1_500_000);
    expect(getManualPlanCreditGrant("plus_quarterly")).toBe(4_500_000);
    expect(() => getManualPlanCreditGrant("unknown")).toThrow();
  });

  it("queues behind any still-usable entitlement, including reserved-only balances", () => {
    expect(isUsableManualEntitlement({
      entitlementStatus: "active", walletStatus: "active", endsAt: new Date("2027-01-01"),
      balanceCredits: 0, reservedCredits: 200, now,
    })).toBe(true);
    expect(isUsableManualEntitlement({
      entitlementStatus: "active", walletStatus: "active", endsAt: new Date("2027-01-01"),
      balanceCredits: 0, reservedCredits: 0, now,
    })).toBe(false);
    expect(isUsableManualEntitlement({
      entitlementStatus: "active", walletStatus: "active", endsAt: new Date("2026-12-25"),
      balanceCredits: 10, reservedCredits: 0, now,
    })).toBe(false);
  });
});
