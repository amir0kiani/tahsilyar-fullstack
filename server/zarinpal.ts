import { and, asc, eq, gt } from "drizzle-orm";
import type { Express, Request, Response } from "express";
import {
  payments,
  paymentWebhookEvents,
  subscriptionPlans,
  creditEntitlements,
  creditWallets,
  creditLedger,
  users,
} from "../drizzle/schema";
import { getDb } from "./db";
import { advanceCreditEntitlements } from "./creditWallet";

const ZARINPAL_API_BASE = (process.env.ZARINPAL_API_BASE_URL ?? "https://payment.zarinpal.com/pg/v4").replace(/\/$/, "");
const MERCHANT_ID = process.env.ZARINPAL_MERCHANT_ID ?? "";
const APP_BASE_URL = (process.env.APP_BASE_URL ?? "").replace(/\/$/, "");
const PAYMENT_PAGE_BASE = (process.env.ZARINPAL_PAYMENT_PAGE_BASE_URL ?? "https://payment.zarinpal.com/pg/StartPay").replace(/\/$/, "");

type PaidPlanCode = "plus_monthly" | "plus_quarterly";

function addCalendarMonths(from: Date, months: number) {
  const result = new Date(from);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

async function zarinpalRequest<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetch(`${ZARINPAL_API_BASE}/${path}.json`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Zarinpal HTTP ${response.status}`);
  return await response.json() as T;
}

type ZarinpalRequestResponse = {
  data?: { code?: number; authority?: string; message?: string };
  errors?: unknown;
};
type ZarinpalVerifyResponse = {
  data?: { code?: number; ref_id?: number | string; message?: string };
  errors?: unknown;
};

export async function createZarinpalCheckout(userId: number, planCode: PaidPlanCode) {
  if (!MERCHANT_ID) throw new Error("درگاه پرداخت هنوز پیکربندی نشده است.");
  if (!APP_BASE_URL) throw new Error("نشانی عمومی برنامه (APP_BASE_URL) تنظیم نشده است.");
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");

  const [plan] = await db.select().from(subscriptionPlans)
    .where(and(eq(subscriptionPlans.code, planCode), eq(subscriptionPlans.isActive, 1))).limit(1);
  if (!plan || plan.priceRials <= 0 || plan.durationMonths <= 0) {
    throw new Error("طرح اشتراک انتخاب‌شده در دسترس نیست.");
  }

  const [inserted] = await db.insert(payments).values({
    userId,
    planId: plan.id,
    provider: "zarinpal",
    amountRials: plan.priceRials,
    status: "pending",
  });
  const paymentId = Number(inserted.insertId);
  const callbackUrl = `${APP_BASE_URL}/api/payments/zarinpal/callback`;

  try {
    const result = await zarinpalRequest<ZarinpalRequestResponse>("payment/request", {
      merchant_id: MERCHANT_ID,
      amount: plan.priceRials,
      currency: "IRR",
      description: `خرید اشتراک ${plan.title} تحصیل‌یار`,
      callback_url: callbackUrl,
      metadata: { order_id: String(paymentId), user_id: String(userId) },
    });
    const authority = result.data?.authority;
    if (result.data?.code !== 100 || !authority) {
      throw new Error(result.data?.message || "درخواست پرداخت از طرف زرین‌پال پذیرفته نشد.");
    }
    await db.update(payments).set({ authority, requestId: String(paymentId) })
      .where(eq(payments.id, paymentId));
    return { paymentId, redirectUrl: `${PAYMENT_PAGE_BASE}/${encodeURIComponent(authority)}` };
  } catch (error) {
    await db.update(payments).set({
      status: "failed",
      failureReason: error instanceof Error ? error.message.slice(0, 1000) : "Zarinpal request failed",
    }).where(eq(payments.id, paymentId));
    throw error;
  }
}

function redirectPaymentResult(res: Response, result: "success" | "failed") {
  const target = APP_BASE_URL ? `${APP_BASE_URL}/?payment=${result}` : `/?payment=${result}`;
  res.redirect(302, target);
}

export function registerZarinpalRoutes(app: Express) {
  app.get("/api/payments/zarinpal/callback", async (req: Request, res: Response) => {
    const authority = typeof req.query.Authority === "string" ? req.query.Authority : "";
    const status = typeof req.query.Status === "string" ? req.query.Status.toUpperCase() : "";
    if (!authority) {
      res.status(400).send("شناسه پرداخت نامعتبر است.");
      return;
    }

    try {
      const db = await getDb();
      if (!db) throw new Error("Database is not configured");
      const [payment] = await db.select().from(payments)
        .where(and(eq(payments.authority, authority), eq(payments.provider, "zarinpal"))).limit(1);
      if (!payment) {
        res.status(404).send("پرداخت موردنظر پیدا نشد.");
        return;
      }
      if (payment.status === "succeeded") {
        redirectPaymentResult(res, "success");
        return;
      }
      if (payment.status !== "pending" || status !== "OK") {
        await db.update(payments).set({
          status: "failed",
          callbackPayload: { authority, status },
          failureReason: status === "OK" ? "Payment is not pending" : "User cancelled or payment was not completed",
        }).where(and(eq(payments.id, payment.id), eq(payments.status, "pending")));
        redirectPaymentResult(res, "failed");
        return;
      }
      if (!MERCHANT_ID) throw new Error("Zarinpal merchant ID is not configured");

      const verified = await zarinpalRequest<ZarinpalVerifyResponse>("payment/verify", {
        merchant_id: MERCHANT_ID,
        amount: payment.amountRials,
        authority,
      });
      const verifyCode = verified.data?.code;
      const refId = verified.data?.ref_id;
      if (verifyCode === 101) {
        // Never activate from "already verified" alone. A concurrent callback may
        // still be committing the first successful verification, so keep this row
        // pending and let the successful request finish the transaction.
        const [latest] = await db.select({ status: payments.status }).from(payments)
          .where(eq(payments.id, payment.id)).limit(1);
        if (latest?.status === "succeeded") redirectPaymentResult(res, "success");
        else res.status(202).send("پرداخت در حال نهایی‌سازی است؛ چند لحظه دیگر وضعیت را بررسی کنید.");
        return;
      }
      if (verifyCode !== 100 || refId === undefined || refId === null) {
        await db.update(payments).set({
          status: "failed",
          callbackPayload: { authority, status, verifyCode: verifyCode ?? null },
          failureReason: verified.data?.message || `Zarinpal verification failed (code: ${verifyCode ?? "unknown"})`,
        }).where(and(eq(payments.id, payment.id), eq(payments.status, "pending")));
        redirectPaymentResult(res, "failed");
        return;
      }

      await advanceCreditEntitlements(payment.userId);
      await db.transaction(async (tx) => {
        const [lockedPayment] = await tx.select().from(payments)
          .where(eq(payments.id, payment.id)).limit(1).for("update");
        if (!lockedPayment) throw new Error("Payment record disappeared");
        if (lockedPayment.status === "succeeded") return;
        if (lockedPayment.status !== "pending") throw new Error("Payment is no longer pending");

        const now = new Date();
        // Serialize distinct successful purchases for the same account so two
        // concurrent callbacks cannot both create an active entitlement.
        const [lockedUser] = await tx.select({ id: users.id }).from(users)
          .where(eq(users.id, lockedPayment.userId)).limit(1).for("update");
        if (!lockedUser) throw new Error("Payment owner account not found");
        const [plan] = await tx.select().from(subscriptionPlans)
          .where(eq(subscriptionPlans.id, lockedPayment.planId)).limit(1);
        if (!plan || plan.durationMonths < 1) throw new Error("Paid subscription plan is invalid");

        const [activeEntitlement] = await tx.select().from(creditEntitlements)
          .where(and(
            eq(creditEntitlements.userId, lockedPayment.userId),
            eq(creditEntitlements.status, "active"),
            gt(creditEntitlements.endsAt, now),
          )).orderBy(asc(creditEntitlements.createdAt)).limit(1).for("update");
        const grantedCredits = plan.code === "plus_monthly" ? 1_500_000 : 4_500_000;
        const startsAt = activeEntitlement ? null : now;
        const endsAt = activeEntitlement ? null : addCalendarMonths(now, plan.durationMonths);
        const [createdEntitlement] = await tx.insert(creditEntitlements).values({
          userId: lockedPayment.userId,
          planCode: plan.code,
          status: activeEntitlement ? "queued" : "active",
          durationMonths: plan.durationMonths,
          grantedCredits,
          startsAt,
          endsAt,
          paymentId: lockedPayment.id,
        });
        const entitlementId = Number(createdEntitlement.insertId);
        const [createdWallet] = await tx.insert(creditWallets).values({
          userId: lockedPayment.userId,
          entitlementId,
          walletType: "plus",
          balanceCredits: grantedCredits,
          reservedCredits: 0,
          status: activeEntitlement ? "closed" : "active",
        });
        const walletId = Number(createdWallet.insertId);
        await tx.insert(creditLedger).values({
          walletId, eventKey: "grant:payment:" + lockedPayment.id, eventType: "grant",
          deltaBalance: grantedCredits, deltaReserved: 0,
          balanceAfter: grantedCredits, reservedAfter: 0,
        });

        await tx.update(payments).set({
          status: "succeeded",
          subscriptionId: null,
          refId: String(refId),
          verifiedAt: now,
          callbackPayload: { authority, status, verifyCode, refId: String(refId), entitlementId },
          failureReason: null,
        }).where(eq(payments.id, lockedPayment.id));

        await tx.insert(paymentWebhookEvents).values({
          provider: "zarinpal",
          eventKey: `verified:${authority}`,
          paymentId: lockedPayment.id,
          processedAt: now,
        }).onDuplicateKeyUpdate({ set: { paymentId: lockedPayment.id, processedAt: now } });
      });

      redirectPaymentResult(res, "success");
    } catch (error) {
      console.error("[Zarinpal] Callback processing failed:", error);
      redirectPaymentResult(res, "failed");
    }
  });
}
