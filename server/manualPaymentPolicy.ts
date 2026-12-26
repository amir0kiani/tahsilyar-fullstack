export type ManualPaymentStateInput = {
  provider: string;
  paymentStatus: "pending" | "succeeded" | "failed" | "refunded";
  requestStatus: "awaiting_transfer" | "pending_review" | "approved" | "rejected" | "cancelled";
  paymentUserId: number;
  requestUserId: number;
  paymentAmountRials: number;
  requestAmountRials: number;
};

export function evaluateManualPaymentApprovalState(input: ManualPaymentStateInput) {
  if (
    input.provider !== "manual_transfer" ||
    input.paymentUserId !== input.requestUserId ||
    input.paymentAmountRials !== input.requestAmountRials
  ) {
    throw new Error("اطلاعات سفارش یا روش پرداخت با یکدیگر مطابقت ندارند.");
  }
  if (input.requestStatus === "approved" && input.paymentStatus === "succeeded") {
    return { kind: "duplicate" as const };
  }
  if (input.requestStatus !== "pending_review" || input.paymentStatus !== "pending") {
    throw new Error("این سفارش در وضعیت قابل تأیید نیست.");
  }
  return { kind: "approve" as const };
}

export function isUsableManualEntitlement(input: {
  entitlementStatus: string;
  walletStatus: string;
  endsAt: Date | null;
  balanceCredits: number;
  reservedCredits: number;
  now: Date;
}) {
  return input.entitlementStatus === "active" &&
    input.walletStatus === "active" &&
    input.endsAt !== null &&
    input.endsAt > input.now &&
    (input.balanceCredits > 0 || input.reservedCredits > 0);
}

export function getManualPlanCreditGrant(planCode: string) {
  if (planCode === "plus_monthly") return 1_500_000;
  if (planCode === "plus_quarterly") return 4_500_000;
  throw new Error("مشخصات پلن سفارش معتبر نیست.");
}
