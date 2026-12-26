import { randomBytes } from "node:crypto";
import { and, asc, desc, eq, gt, inArray, sql } from "drizzle-orm";
import {
  adminAuditLogs,
  creditEntitlements,
  creditLedger,
  creditWallets,
  manualPaymentRequests,
  payments,
  paymentSettings,
  subscriptionPlans,
  users,
} from "../drizzle/schema";
import { ENV } from "./_core/env";
import { getDb } from "./db";
import { encryptPaymentCardNumber, decryptPaymentCardNumber } from "./paymentCardCrypto";
import {
  createPaymentReceiptObjectKey,
  createPrivatePaymentReceiptDownloadUrl,
  deletePrivatePaymentReceipt,
  isPrivatePaymentReceiptStorageConfigured,
  uploadPrivatePaymentReceipt,
  validatePaymentReceipt,
} from "./paymentReceiptStorage";
import { advanceCreditEntitlements } from "./creditWallet";
import { evaluateManualPaymentApprovalState, getManualPlanCreditGrant, isUsableManualEntitlement } from "./manualPaymentPolicy";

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

function isPaidPlanCode(value: string): value is PaidPlanCode {
  return value === "plus_monthly" || value === "plus_quarterly";
}

function assertPaymentInfrastructureReady() {
  if (!ENV.paymentCardEncryptionKeyV1) {
    throw new Error("تنظیمات امن پرداخت هنوز تکمیل نشده است.");
  }
  if (!isPrivatePaymentReceiptStorageConfigured()) {
    throw new Error("فضای خصوصی دریافت رسید هنوز پیکربندی نشده است.");
  }
}

function makeOrderCode() {
  return `TY-${Date.now().toString(36).toUpperCase()}-${randomBytes(5).toString("hex").toUpperCase()}`;
}

export async function getManualCheckoutInfo() {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  const plans = await db.select({
    code: subscriptionPlans.code,
    title: subscriptionPlans.title,
    durationMonths: subscriptionPlans.durationMonths,
    priceRials: subscriptionPlans.priceRials,
  }).from(subscriptionPlans)
    .where(and(eq(subscriptionPlans.isActive, 1), inArray(subscriptionPlans.code, ["plus_monthly", "plus_quarterly"])))
    .orderBy(asc(subscriptionPlans.durationMonths));

  const [settings] = await db.select().from(paymentSettings).where(eq(paymentSettings.id, 1)).limit(1);
  const ready = Boolean(
    settings?.isEnabled === 1 &&
    ENV.paymentCardEncryptionKeyV1 &&
    isPrivatePaymentReceiptStorageConfigured()
  );
  if (!ready || !settings) {
    return { enabled: false, plans, paymentDetails: null };
  }

  try {
    const cardNumber = decryptPaymentCardNumber(
      settings.cardNumberEncrypted,
      ENV.paymentCardEncryptionKeyV1,
      settings.encryptionKeyVersion,
    );
    return {
      enabled: true,
      plans,
      paymentDetails: {
        accountHolderName: settings.accountHolderName,
        cardNumber,
        instructions: settings.instructions,
      },
    };
  } catch {
    // Fail closed: never show checkout when the configured key cannot decrypt the card.
    return { enabled: false, plans, paymentDetails: null };
  }
}

export async function getAdminManualPaymentSettings() {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  const [settings] = await db.select({
    accountHolderName: paymentSettings.accountHolderName,
    cardNumberLast4: paymentSettings.cardNumberLast4,
    instructions: paymentSettings.instructions,
    isEnabled: paymentSettings.isEnabled,
    updatedAt: paymentSettings.updatedAt,
    updatedBy: paymentSettings.updatedBy,
  }).from(paymentSettings).where(eq(paymentSettings.id, 1)).limit(1);
  return {
    settings: settings ?? null,
    encryptionConfigured: Boolean(ENV.paymentCardEncryptionKeyV1),
    receiptStorageConfigured: isPrivatePaymentReceiptStorageConfigured(),
  };
}

export async function saveAdminManualPaymentSettings(input: {
  accountHolderName: string;
  cardNumber?: string;
  instructions?: string;
  isEnabled: boolean;
  adminUserId: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  const accountHolderName = input.accountHolderName.trim();
  const instructions = input.instructions?.trim() || null;
  if (!accountHolderName || accountHolderName.length > 160) {
    throw new Error("نام صاحب حساب معتبر نیست.");
  }
  if (input.isEnabled) assertPaymentInfrastructureReady();

  const now = new Date();
  await db.transaction(async (tx) => {
    // Read the singleton row under the same lock used for the write. Reading it
    // before the transaction could let concurrent admin saves overwrite a
    // newer card number or account-holder setting with stale values.
    const [locked] = await tx.select().from(paymentSettings)
      .where(eq(paymentSettings.id, 1)).limit(1).for("update");

    let encryptedCard = locked?.cardNumberEncrypted ?? "";
    let last4 = locked?.cardNumberLast4 ?? "";
    let keyVersion = locked?.encryptionKeyVersion ?? 1;

    if (input.cardNumber?.trim()) {
      if (!ENV.paymentCardEncryptionKeyV1) {
        throw new Error("کلید رمزنگاری کارت هنوز در تنظیمات امن سرور ثبت نشده است.");
      }
      const encrypted = encryptPaymentCardNumber(input.cardNumber, ENV.paymentCardEncryptionKeyV1);
      encryptedCard = encrypted.ciphertext;
      last4 = encrypted.last4;
      keyVersion = encrypted.keyVersion;
    } else if (!encryptedCard) {
      throw new Error("برای ثبت تنظیمات پرداخت، شماره کارت لازم است.");
    }

    if (input.isEnabled) {
      decryptPaymentCardNumber(encryptedCard, ENV.paymentCardEncryptionKeyV1, keyVersion);
    }

    const before = locked ? {
      accountHolderName: locked.accountHolderName,
      cardNumberLast4: locked.cardNumberLast4,
      isEnabled: locked.isEnabled === 1,
      instructions: locked.instructions,
    } : null;

    await tx.insert(paymentSettings).values({
      id: 1,
      accountHolderName,
      cardNumberEncrypted: encryptedCard,
      cardNumberLast4: last4,
      encryptionKeyVersion: keyVersion,
      instructions,
      isEnabled: input.isEnabled ? 1 : 0,
      updatedBy: input.adminUserId,
    }).onDuplicateKeyUpdate({
      set: {
        accountHolderName,
        cardNumberEncrypted: encryptedCard,
        cardNumberLast4: last4,
        encryptionKeyVersion: keyVersion,
        instructions,
        isEnabled: input.isEnabled ? 1 : 0,
        updatedBy: input.adminUserId,
        updatedAt: now,
      },
    });

    await tx.insert(adminAuditLogs).values({
      adminUserId: input.adminUserId,
      action: "manual_payment_settings_updated",
      entityType: "payment_settings",
      entityId: "1",
      beforeData: before,
      afterData: {
        accountHolderName,
        cardNumberLast4: last4,
        isEnabled: input.isEnabled,
        instructions,
      },
    });
  });

  return { success: true, cardNumberLast4: last4, isEnabled: input.isEnabled };
}

export async function createManualPaymentOrder(userId: number, planCode: PaidPlanCode) {
  assertPaymentInfrastructureReady();
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  return db.transaction(async (tx) => {
    const [user] = await tx.select({ id: users.id }).from(users)
      .where(eq(users.id, userId)).limit(1).for("update");
    if (!user) throw new Error("User account not found");

    const [settings] = await tx.select().from(paymentSettings)
      .where(eq(paymentSettings.id, 1)).limit(1).for("update");
    if (settings?.isEnabled !== 1) throw new Error("پرداخت کارت‌به‌کارت در حال حاضر فعال نیست.");
    decryptPaymentCardNumber(
      settings.cardNumberEncrypted,
      ENV.paymentCardEncryptionKeyV1,
      settings.encryptionKeyVersion,
    );

    const [recent] = await tx.select({ count: sql<number>`count(*)` })
      .from(manualPaymentRequests)
      .where(and(
        eq(manualPaymentRequests.userId, userId),
        gt(manualPaymentRequests.createdAt, new Date(Date.now() - 24 * 60 * 60 * 1000)),
      ));
    if (Number(recent?.count ?? 0) >= 5) {
      throw new Error("در ۲۴ ساعت گذشته تعداد سفارش‌های مجاز را ثبت کرده‌ای؛ کمی بعد دوباره تلاش کن.");
    }

    const [existing] = await tx.select().from(manualPaymentRequests)
      .where(and(
        eq(manualPaymentRequests.userId, userId),
        inArray(manualPaymentRequests.status, ["awaiting_transfer", "pending_review"]),
      )).orderBy(desc(manualPaymentRequests.createdAt)).limit(1);
    if (existing) {
      throw new Error("یک سفارش پرداختِ در انتظار برای حساب شما وجود دارد. ابتدا همان سفارش را تکمیل یا منتظر بررسی آن بمان.");
    }

    const [plan] = await tx.select().from(subscriptionPlans)
      .where(and(eq(subscriptionPlans.code, planCode), eq(subscriptionPlans.isActive, 1))).limit(1);
    if (!plan || plan.priceRials <= 0 || plan.durationMonths <= 0 || !isPaidPlanCode(plan.code)) {
      throw new Error("طرح اشتراک انتخاب‌شده در دسترس نیست.");
    }

    const [paymentInsert] = await tx.insert(payments).values({
      userId,
      planId: plan.id,
      provider: "manual_transfer",
      amountRials: plan.priceRials,
      status: "pending",
    });
    const paymentId = Number(paymentInsert.insertId);
    const orderCode = makeOrderCode();
    const [requestInsert] = await tx.insert(manualPaymentRequests).values({
      paymentId,
      userId,
      orderCode,
      planCode: plan.code,
      amountRials: plan.priceRials,
      status: "awaiting_transfer",
    });
    return {
      requestId: Number(requestInsert.insertId),
      orderCode,
      planCode: plan.code,
      planTitle: plan.title,
      amountRials: plan.priceRials,
      status: "awaiting_transfer" as const,
    };
  });
}

export async function getMyManualPaymentOrders(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  return db.select({
    requestId: manualPaymentRequests.id,
    orderCode: manualPaymentRequests.orderCode,
    planCode: manualPaymentRequests.planCode,
    amountRials: manualPaymentRequests.amountRials,
    status: manualPaymentRequests.status,
    transferReference: manualPaymentRequests.transferReference,
    rejectionReason: manualPaymentRequests.rejectionReason,
    createdAt: manualPaymentRequests.createdAt,
    reviewedAt: manualPaymentRequests.reviewedAt,
  }).from(manualPaymentRequests)
    .where(eq(manualPaymentRequests.userId, userId))
    .orderBy(desc(manualPaymentRequests.createdAt)).limit(30);
}

export async function cancelManualPaymentOrder(userId: number, requestId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  const [preview] = await db.select({
    paymentId: manualPaymentRequests.paymentId,
  }).from(manualPaymentRequests).where(and(
    eq(manualPaymentRequests.id, requestId),
    eq(manualPaymentRequests.userId, userId),
  )).limit(1);
  if (!preview) throw new Error("سفارش پرداخت پیدا نشد.");

  return db.transaction(async (tx) => {
    const [payment] = await tx.select().from(payments)
      .where(eq(payments.id, preview.paymentId)).limit(1).for("update");
    const [request] = await tx.select().from(manualPaymentRequests)
      .where(eq(manualPaymentRequests.id, requestId)).limit(1).for("update");
    if (!payment || !request || request.userId !== userId) {
      throw new Error("سفارش پرداخت پیدا نشد.");
    }
    if (request.status === "cancelled" && payment.status === "failed") {
      return { cancelled: true, duplicate: true };
    }
    if (
      request.status !== "awaiting_transfer" ||
      payment.status !== "pending" ||
      payment.provider !== "manual_transfer" ||
      payment.userId !== userId ||
      payment.amountRials !== request.amountRials
    ) {
      throw new Error("این سفارش پس از ارسال رسید یا تغییر وضعیت قابل لغو نیست.");
    }
    await tx.update(manualPaymentRequests).set({ status: "cancelled" })
      .where(eq(manualPaymentRequests.id, requestId));
    await tx.update(payments).set({
      status: "failed",
      failureReason: "cancelled_by_user",
    }).where(eq(payments.id, payment.id));
    return { cancelled: true, duplicate: false };
  });
}

export async function listAdminManualPaymentRequests() {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  return db.select({
    requestId: manualPaymentRequests.id,
    paymentId: manualPaymentRequests.paymentId,
    userId: manualPaymentRequests.userId,
    userName: users.name,
    userEmail: users.email,
    orderCode: manualPaymentRequests.orderCode,
    planCode: manualPaymentRequests.planCode,
    amountRials: manualPaymentRequests.amountRials,
    status: manualPaymentRequests.status,
    transferReference: manualPaymentRequests.transferReference,
    transferredAt: manualPaymentRequests.transferredAt,
    receiptMimeType: manualPaymentRequests.receiptMimeType,
    receiptSizeBytes: manualPaymentRequests.receiptSizeBytes,
    createdAt: manualPaymentRequests.createdAt,
  }).from(manualPaymentRequests)
    .innerJoin(users, eq(users.id, manualPaymentRequests.userId))
    .where(inArray(manualPaymentRequests.status, ["pending_review", "approved", "rejected"]))
    .orderBy(desc(manualPaymentRequests.createdAt)).limit(100);
}

export async function approveManualPayment(requestId: number, adminUserId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  const [preview] = await db.select({
    userId: manualPaymentRequests.userId,
  }).from(manualPaymentRequests).where(eq(manualPaymentRequests.id, requestId)).limit(1);
  if (!preview) throw new Error("سفارش پرداخت پیدا نشد.");
  const now = new Date();
  await advanceCreditEntitlements(preview.userId, now);

  return db.transaction(async (tx) => {
    const [joined] = await tx.select({
      payment: payments,
      request: manualPaymentRequests,
    }).from(payments)
      .innerJoin(manualPaymentRequests, eq(manualPaymentRequests.paymentId, payments.id))
      .where(eq(manualPaymentRequests.id, requestId)).limit(1).for("update");
    if (!joined) throw new Error("سفارش پرداخت پیدا نشد.");
    const lockedPayment = joined.payment;
    const lockedRequest = joined.request;

    const [user] = await tx.select({ id: users.id }).from(users)
      .where(eq(users.id, lockedRequest.userId)).limit(1).for("update");
    if (!user) throw new Error("صاحب سفارش پیدا نشد.");

    const approvalState = evaluateManualPaymentApprovalState({
      provider: lockedPayment.provider,
      paymentStatus: lockedPayment.status,
      requestStatus: lockedRequest.status,
      paymentUserId: lockedPayment.userId,
      requestUserId: lockedRequest.userId,
      paymentAmountRials: lockedPayment.amountRials,
      requestAmountRials: lockedRequest.amountRials,
    });
    if (approvalState.kind === "duplicate") {
      return { approved: true, duplicate: true, entitlementId: null };
    }
    if (
      !lockedRequest.receiptObjectKey ||
      !lockedRequest.receiptSha256 ||
      !/^[a-f0-9]{64}$/.test(lockedRequest.receiptSha256) ||
      !lockedRequest.receiptMimeType ||
      !["image/jpeg", "image/png", "application/pdf"].includes(lockedRequest.receiptMimeType) ||
      !lockedRequest.receiptSizeBytes ||
      lockedRequest.receiptSizeBytes <= 0 ||
      lockedRequest.receiptSizeBytes > 5 * 1024 * 1024 ||
      !lockedRequest.transferReference ||
      !lockedRequest.transferredAt
    ) {
      throw new Error("اطلاعات سفارش یا رسید کامل و معتبر نیست.");
    }

    const [plan] = await tx.select().from(subscriptionPlans)
      .where(eq(subscriptionPlans.id, lockedPayment.planId)).limit(1);
    if (
      !plan ||
      plan.code !== lockedRequest.planCode ||
      !isPaidPlanCode(plan.code) ||
      plan.durationMonths < 1
    ) {
      throw new Error("مشخصات پلن سفارش با اطلاعات ثبت‌شده مطابقت ندارد.");
    }

    const active = await tx.select({
      entitlement: creditEntitlements,
      wallet: creditWallets,
    }).from(creditEntitlements)
      .innerJoin(creditWallets, eq(creditWallets.entitlementId, creditEntitlements.id))
      .where(and(
        eq(creditEntitlements.userId, lockedRequest.userId),
        eq(creditEntitlements.status, "active"),
        eq(creditWallets.status, "active"),
        gt(creditEntitlements.endsAt, now),
      )).orderBy(asc(creditEntitlements.createdAt)).for("update");
    const activeEntitlement = active.find((item) => isUsableManualEntitlement({
      entitlementStatus: item.entitlement.status,
      walletStatus: item.wallet.status,
      endsAt: item.entitlement.endsAt,
      balanceCredits: item.wallet.balanceCredits,
      reservedCredits: item.wallet.reservedCredits,
      now,
    }));

    const grantedCredits = getManualPlanCreditGrant(plan.code);
    const startsAt = activeEntitlement ? null : now;
    const endsAt = activeEntitlement ? null : addCalendarMonths(now, plan.durationMonths);
    const [createdEntitlement] = await tx.insert(creditEntitlements).values({
      userId: lockedRequest.userId,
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
      userId: lockedRequest.userId,
      entitlementId,
      walletType: "plus",
      balanceCredits: grantedCredits,
      reservedCredits: 0,
      status: activeEntitlement ? "closed" : "active",
    });
    const walletId = Number(createdWallet.insertId);
    await tx.insert(creditLedger).values({
      walletId,
      eventKey: `grant:payment:${lockedPayment.id}`,
      eventType: "grant",
      deltaBalance: grantedCredits,
      deltaReserved: 0,
      balanceAfter: grantedCredits,
      reservedAfter: 0,
    });

    await tx.update(manualPaymentRequests).set({
      status: "approved",
      reviewedBy: adminUserId,
      reviewedAt: now,
      rejectionReason: null,
    }).where(eq(manualPaymentRequests.id, requestId));
    await tx.update(payments).set({
      status: "succeeded",
      verifiedAt: now,
      refId: lockedRequest.transferReference,
      failureReason: null,
    }).where(eq(payments.id, lockedPayment.id));
    await tx.insert(adminAuditLogs).values({
      adminUserId,
      targetUserId: lockedRequest.userId,
      action: "manual_payment_approved",
      entityType: "manual_payment_request",
      entityId: String(requestId),
      beforeData: { status: lockedRequest.status, paymentStatus: lockedPayment.status },
      afterData: { status: "approved", paymentStatus: "succeeded", entitlementId, grantedCredits },
    });
    return { approved: true, duplicate: false, entitlementId, grantedCredits, queued: Boolean(activeEntitlement) };
  });
}

export async function rejectManualPayment(requestId: number, adminUserId: number, reason: string) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  return db.transaction(async (tx) => {
    const [joined] = await tx.select({
      payment: payments,
      request: manualPaymentRequests,
    }).from(payments)
      .innerJoin(manualPaymentRequests, eq(manualPaymentRequests.paymentId, payments.id))
      .where(eq(manualPaymentRequests.id, requestId)).limit(1).for("update");
    if (!joined) throw new Error("سفارش پرداخت پیدا نشد.");
    const { payment, request } = joined;
    if (payment.provider !== "manual_transfer" || payment.userId !== request.userId ||
        payment.amountRials !== request.amountRials) {
      throw new Error("اطلاعات سفارش یا روش پرداخت با یکدیگر مطابقت ندارند.");
    }
    if (request.status === "rejected" && payment.status === "failed") {
      return { rejected: true, duplicate: true };
    }
    if (request.status !== "pending_review" || payment.status !== "pending") {
      throw new Error("این سفارش در وضعیت قابل رد نیست.");
    }
    await tx.update(manualPaymentRequests).set({
      status: "rejected",
      reviewedBy: adminUserId,
      reviewedAt: new Date(),
      rejectionReason: reason.trim(),
    }).where(eq(manualPaymentRequests.id, requestId));
    await tx.update(payments).set({
      status: "failed",
      failureReason: reason.trim().slice(0, 1000),
    }).where(eq(payments.id, payment.id));
    await tx.insert(adminAuditLogs).values({
      adminUserId,
      targetUserId: request.userId,
      action: "manual_payment_rejected",
      entityType: "manual_payment_request",
      entityId: String(requestId),
      beforeData: { status: request.status, paymentStatus: payment.status },
      afterData: { status: "rejected", paymentStatus: "failed", reason: reason.trim() },
    });
    return { rejected: true, duplicate: false };
  });
}

export async function getAdminManualPaymentReceiptUrl(requestId: number, adminUserId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  const [request] = await db.select({
    userId: manualPaymentRequests.userId,
    receiptObjectKey: manualPaymentRequests.receiptObjectKey,
  }).from(manualPaymentRequests).where(eq(manualPaymentRequests.id, requestId)).limit(1);
  if (!request?.receiptObjectKey) throw new Error("رسید این سفارش ثبت نشده است.");
  const url = await createPrivatePaymentReceiptDownloadUrl(request.receiptObjectKey);
  await db.insert(adminAuditLogs).values({
    adminUserId,
    targetUserId: request.userId,
    action: "manual_payment_receipt_accessed",
    entityType: "manual_payment_request",
    entityId: String(requestId),
    afterData: { access: "signed_download_url_issued" },
  });
  return url;
}

export async function submitManualPaymentReceipt(input: {
  userId: number;
  orderCode: string;
  transferReference: string;
  body: Buffer;
  mimeType: string;
}) {
  assertPaymentInfrastructureReady();
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  const transferReference = input.transferReference.trim();
  if (transferReference.length < 3 || transferReference.length > 100) {
    throw new Error("شناسه پیگیری انتقال معتبر نیست.");
  }
  const [request] = await db.select().from(manualPaymentRequests)
    .where(and(
      eq(manualPaymentRequests.orderCode, input.orderCode),
      eq(manualPaymentRequests.userId, input.userId),
    )).limit(1);
  if (!request || request.status !== "awaiting_transfer") {
    throw new Error("این سفارش برای ارسال رسید در دسترس نیست.");
  }

  const validatedInput = validatePaymentReceipt(input.body, input.mimeType);
  const objectKey = createPaymentReceiptObjectKey(input.userId, request.id, validatedInput.mimeType);
  const receipt = await uploadPrivatePaymentReceipt({
    objectKey,
    body: input.body,
    mimeType: input.mimeType,
  });
  try {
    await db.transaction(async (tx) => {
      const [payment] = await tx.select().from(payments)
        .where(eq(payments.id, request.paymentId)).limit(1).for("update");
      const [locked] = await tx.select().from(manualPaymentRequests)
        .where(eq(manualPaymentRequests.id, request.id)).limit(1).for("update");
      if (!locked || locked.userId !== input.userId || locked.status !== "awaiting_transfer") {
        throw new Error("این سفارش قبلاً ثبت یا بررسی شده است.");
      }
      if (!payment || payment.provider !== "manual_transfer" || payment.status !== "pending" ||
        payment.userId !== input.userId || payment.amountRials !== locked.amountRials) {
        throw new Error("وضعیت سفارش با اطلاعات پرداخت مطابقت ندارد.");
      }
      await tx.update(manualPaymentRequests).set({
        status: "pending_review",
        transferReference,
        transferredAt: new Date(),
        receiptObjectKey: objectKey,
        receiptMimeType: receipt.mimeType,
        receiptSizeBytes: receipt.sizeBytes,
        receiptSha256: receipt.sha256,
      }).where(eq(manualPaymentRequests.id, locked.id));
    });
  } catch (error) {
    await deletePrivatePaymentReceipt(objectKey).catch(() => undefined);
    throw error;
  }

  return { success: true, status: "pending_review" as const };
}
