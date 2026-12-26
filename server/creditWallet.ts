import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, gt, sql } from "drizzle-orm";
import {
  creditEntitlements, creditWallets, creditOperations, creditLedger,
  freeCreditCycles, freeActiveDays, users,
} from "../drizzle/schema";
import { getDb } from "./db";

export const FREE_DAILY_CREDITS = 40_000;
export const FREE_ACTIVE_DAYS = 7;
export const FREE_CYCLE_DAYS = 30;

export type MeteredFeature = "chat_message" | "plan_generate" | "plan_update" | "progress_analysis";

const addDays = (date: Date, days: number) => new Date(date.getTime() + days * 86_400_000);
const tehranDayKey = (date = new Date()) => new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit",
}).format(date);

function addCalendarMonths(date: Date, months: number) {
  const result = new Date(date);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

export function weightedCredits(inputTokens: number, outputTokens: number) {
  if (!Number.isSafeInteger(inputTokens) || !Number.isSafeInteger(outputTokens) || inputTokens < 0 || outputTokens < 0) {
    throw new Error("Invalid token usage returned by AI provider");
  }
  const total = inputTokens + outputTokens * 5;
  if (!Number.isSafeInteger(total)) throw new Error("AI credit calculation overflow");
  return total;
}

async function ensureFreeCycle(tx: any, userId: number, now: Date) {
  const [existing] = await tx.select().from(freeCreditCycles)
    .where(eq(freeCreditCycles.userId, userId))
    .orderBy(desc(freeCreditCycles.startsAt)).limit(1).for("update");
  if (existing && existing.endsAt > now) return existing;
  const [user] = await tx.select({ createdAt: users.createdAt }).from(users).where(eq(users.id, userId)).limit(1);
  if (!user) throw new Error("User account not found");
  let startsAt = existing ? existing.endsAt : user.createdAt;
  let endsAt = addDays(startsAt, FREE_CYCLE_DAYS);
  while (endsAt <= now) { startsAt = endsAt; endsAt = addDays(startsAt, FREE_CYCLE_DAYS); }
  await tx.insert(freeCreditCycles).values({ userId, startsAt, endsAt, activeDaysUsed: 0 })
    .onDuplicateKeyUpdate({ set: { userId } });
  const [cycle] = await tx.select().from(freeCreditCycles)
    .where(and(eq(freeCreditCycles.userId, userId), eq(freeCreditCycles.startsAt, startsAt))).limit(1).for("update");
  return cycle;
}

export async function reserveAICredits(args: {
  userId: number; featureKey: MeteredFeature; estimatedInputTokens: number;
  maxOutputTokens: number; model: string; now?: Date;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  const now = args.now ?? new Date();
  const reserve = weightedCredits(args.estimatedInputTokens, args.maxOutputTokens);
  if (reserve <= 0) throw new Error("A positive credit reservation is required");
  const operationKey = randomUUID();

  await advanceCreditEntitlements(args.userId, now);
  return db.transaction(async (tx) => {
    const [paid] = await tx.select({ wallet: creditWallets })
      .from(creditWallets)
      .innerJoin(creditEntitlements, eq(creditEntitlements.id, creditWallets.entitlementId))
      .where(and(
        eq(creditWallets.userId, args.userId), eq(creditWallets.walletType, "plus"),
        eq(creditWallets.status, "active"), eq(creditEntitlements.status, "active"),
        gt(creditEntitlements.endsAt, now),
      )).orderBy(asc(creditEntitlements.createdAt)).limit(1).for("update");
    let wallet = paid?.wallet;
    let freeDayId: number | null = null;

    if (!wallet) {
      const cycle = await ensureFreeCycle(tx, args.userId, now);
      const dayKey = tehranDayKey(now);
      let [day] = await tx.select().from(freeActiveDays)
        .where(and(eq(freeActiveDays.userId, args.userId), eq(freeActiveDays.dayKey, dayKey))).limit(1).for("update");
      if (day?.status === "released") {
        if (cycle.activeDaysUsed >= FREE_ACTIVE_DAYS) throw new Error("FREE_ACTIVE_DAYS_EXHAUSTED");
        await tx.update(freeActiveDays).set({ status: "reserved", walletId: null }).where(eq(freeActiveDays.id, day.id));
        day = { ...day, status: "reserved", walletId: null };
      }
      if (!day) {
        if (cycle.activeDaysUsed >= FREE_ACTIVE_DAYS) throw new Error("FREE_ACTIVE_DAYS_EXHAUSTED");
        const [dayCount] = await tx.select({ count: sql<number>`count(*)` }).from(freeActiveDays)
          .where(and(eq(freeActiveDays.cycleId, cycle.id), sql`${freeActiveDays.status} IN ('reserved','active')`));
        if (Number(dayCount?.count ?? 0) >= FREE_ACTIVE_DAYS) throw new Error("FREE_ACTIVE_DAYS_EXHAUSTED");
        const [createdDay] = await tx.insert(freeActiveDays).values({
          cycleId: cycle.id, userId: args.userId, dayKey, status: "reserved",
        });
        const [loadedDay] = await tx.select().from(freeActiveDays).where(eq(freeActiveDays.id, Number(createdDay.insertId))).limit(1);
        day = loadedDay;
      }
      if ((day.status === "reserved" || day.status === "active") && day.walletId) {
        const [existingWallet] = await tx.select().from(creditWallets).where(eq(creditWallets.id, day.walletId)).limit(1).for("update");
        wallet = existingWallet;
      }
      if (!wallet) {
        const dayStart = new Date(now);
        const dayEnd = addDays(dayStart, 1);
        const [createdWallet] = await tx.insert(creditWallets).values({
          userId: args.userId, walletType: "free", cycleStartedAt: dayStart, cycleEndsAt: dayEnd,
          balanceCredits: FREE_DAILY_CREDITS, reservedCredits: 0, status: "active",
        });
        const [loadedWallet] = await tx.select().from(creditWallets).where(eq(creditWallets.id, Number(createdWallet.insertId))).limit(1);
        await tx.insert(creditLedger).values({
          walletId: loadedWallet.id, eventKey: "grant:free:" + args.userId + ":" + dayKey, eventType: "grant",
          deltaBalance: FREE_DAILY_CREDITS, deltaReserved: 0,
          balanceAfter: FREE_DAILY_CREDITS, reservedAfter: 0,
        });
        wallet = loadedWallet;
        freeDayId = day.id;
        await tx.update(freeActiveDays).set({ walletId: wallet.id }).where(eq(freeActiveDays.id, day.id));
      } else {
        freeDayId = day.id;
      }
    }

    if (!wallet || wallet.status !== "active") throw new Error("No active AI credit wallet");
    const available = wallet.balanceCredits;
    if (available < reserve) throw new Error("INSUFFICIENT_AI_CREDITS");

    await tx.update(creditWallets).set({
      balanceCredits: wallet.balanceCredits - reserve,
      reservedCredits: wallet.reservedCredits + reserve,
    }).where(eq(creditWallets.id, wallet.id));
    const [createdOperation] = await tx.insert(creditOperations).values({
      userId: args.userId, walletId: wallet.id, operationKey, featureKey: args.featureKey,
      status: "reserved", reservedCredits: reserve, model: args.model,
    });
    const operationId = Number(createdOperation.insertId);
    await tx.insert(creditLedger).values({
      walletId: wallet.id, operationId, eventKey: operationKey + ":reserve", eventType: "reserve",
      deltaBalance: -reserve, deltaReserved: reserve,
      balanceAfter: wallet.balanceCredits - reserve, reservedAfter: wallet.reservedCredits + reserve,
    });
    return { operationKey, operationId, walletId: wallet.id, freeDayId, reservedCredits: reserve };
  });
}

export async function settleAICredits(args: {
  operationKey: string; inputTokens: number; outputTokens: number; model: string;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  const actual = weightedCredits(args.inputTokens, args.outputTokens);
  return db.transaction(async (tx) => {
    const [operation] = await tx.select().from(creditOperations)
      .where(eq(creditOperations.operationKey, args.operationKey)).limit(1).for("update");
    if (!operation) throw new Error("Credit operation not found");
    if (operation.status === "succeeded") return { settled: true, duplicate: true, actualCredits: operation.actualCredits };
    if (operation.status !== "reserved") throw new Error("Credit operation is not settleable");
    if (actual > operation.reservedCredits) throw new Error("Actual AI usage exceeded reserved credits; operation requires reconciliation");
    const [wallet] = await tx.select().from(creditWallets).where(eq(creditWallets.id, operation.walletId)).limit(1).for("update");
    if (!wallet || wallet.reservedCredits < operation.reservedCredits) throw new Error("Wallet reservation invariant failed");
    const release = operation.reservedCredits - actual;
    const balanceAfter = wallet.balanceCredits + release;
    const reservedAfter = wallet.reservedCredits - operation.reservedCredits;
    await tx.update(creditWallets).set({ balanceCredits: balanceAfter, reservedCredits: reservedAfter }).where(eq(creditWallets.id, wallet.id));
    await tx.update(creditOperations).set({
      status: "succeeded", inputTokens: args.inputTokens, outputTokens: args.outputTokens,
      actualCredits: actual, model: args.model, settledAt: new Date(),
    }).where(eq(creditOperations.id, operation.id));
    await tx.insert(creditLedger).values({
      walletId: wallet.id, operationId: operation.id, eventKey: operation.operationKey + ":settle",
      eventType: "settle", deltaBalance: release, deltaReserved: -operation.reservedCredits,
      balanceAfter, reservedAfter,
    });
    const [day] = await tx.select().from(freeActiveDays).where(eq(freeActiveDays.walletId, wallet.id)).limit(1).for("update");
    if (day?.status === "reserved") {
      await tx.update(freeActiveDays).set({ status: "active" }).where(eq(freeActiveDays.id, day.id));
      await tx.update(freeCreditCycles).set({ activeDaysUsed: sql`${freeCreditCycles.activeDaysUsed} + 1` })
        .where(and(eq(freeCreditCycles.id, day.cycleId), sql`${freeCreditCycles.activeDaysUsed} < ${FREE_ACTIVE_DAYS}`));
    }
    if (wallet.walletType === "plus" && wallet.entitlementId && balanceAfter <= 0 && reservedAfter === 0) {
      await tx.update(creditEntitlements).set({ status: "expired" }).where(eq(creditEntitlements.id, wallet.entitlementId));
      await tx.update(creditWallets).set({ status: "expired" }).where(eq(creditWallets.id, wallet.id));
      const [next] = await tx.select().from(creditEntitlements)
        .where(and(eq(creditEntitlements.userId, operation.userId), eq(creditEntitlements.status, "queued")))
        .orderBy(asc(creditEntitlements.createdAt)).limit(1).for("update");
      if (next) {
        const activatedAt = new Date();
        const nextEndsAt = addCalendarMonths(activatedAt, next.durationMonths);
        await tx.update(creditEntitlements).set({ status: "active", startsAt: activatedAt, endsAt: nextEndsAt })
          .where(eq(creditEntitlements.id, next.id));
        await tx.update(creditWallets).set({ status: "active" }).where(eq(creditWallets.entitlementId, next.id));
      }
    }
    return { settled: true, duplicate: false, actualCredits: actual, balanceCredits: balanceAfter };
  });
}

export async function releaseAICreditReservation(operationKey: string, failureCode = "provider_error") {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  return db.transaction(async (tx) => {
    const [operation] = await tx.select().from(creditOperations)
      .where(eq(creditOperations.operationKey, operationKey)).limit(1).for("update");
    if (!operation || operation.status !== "reserved") return { released: false };
    const [wallet] = await tx.select().from(creditWallets).where(eq(creditWallets.id, operation.walletId)).limit(1).for("update");
    if (!wallet || wallet.reservedCredits < operation.reservedCredits) throw new Error("Wallet reservation invariant failed");
    const balanceAfter = wallet.balanceCredits + operation.reservedCredits;
    const reservedAfter = wallet.reservedCredits - operation.reservedCredits;
    await tx.update(creditWallets).set({ balanceCredits: balanceAfter, reservedCredits: reservedAfter }).where(eq(creditWallets.id, wallet.id));
    await tx.update(creditOperations).set({ status: "failed", failureCode, settledAt: new Date() }).where(eq(creditOperations.id, operation.id));
    await tx.insert(creditLedger).values({
      walletId: wallet.id, operationId: operation.id, eventKey: operation.operationKey + ":release",
      eventType: "release", deltaBalance: operation.reservedCredits, deltaReserved: -operation.reservedCredits,
      balanceAfter, reservedAfter,
    });
    const [day] = await tx.select().from(freeActiveDays).where(eq(freeActiveDays.walletId, wallet.id)).limit(1).for("update");
    if (day?.status === "reserved") {
      const [other] = await tx.select({ id: creditOperations.id }).from(creditOperations)
        .where(and(eq(creditOperations.walletId, wallet.id), sql`${creditOperations.status} IN ('reserved','unknown')`)).limit(1);
      if (!other) {
        await tx.update(freeActiveDays).set({ status: "released", walletId: null }).where(eq(freeActiveDays.id, day.id));
        if (balanceAfter > 0) {
          await tx.insert(creditLedger).values({
            walletId: wallet.id, operationId: operation.id, eventKey: operation.operationKey + ":close-unused",
            eventType: "expire", deltaBalance: -balanceAfter, deltaReserved: 0,
            balanceAfter: 0, reservedAfter: 0,
          });
        }
        await tx.update(creditWallets).set({ status: "closed", balanceCredits: 0 }).where(eq(creditWallets.id, wallet.id));
      }
    }
    return { released: true };
  });
}

export async function getWeightedCreditStatus(userId: number, now = new Date()) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  await advanceCreditEntitlements(userId, now);
  const [plus] = await db.select({ wallet: creditWallets, entitlement: creditEntitlements })
    .from(creditWallets).innerJoin(creditEntitlements, eq(creditEntitlements.id, creditWallets.entitlementId))
    .where(and(eq(creditWallets.userId, userId), eq(creditWallets.walletType, "plus"),
      eq(creditWallets.status, "active"), eq(creditEntitlements.status, "active"), gt(creditEntitlements.endsAt, now)))
    .orderBy(asc(creditEntitlements.createdAt)).limit(1);
  const [cycle] = await db.select().from(freeCreditCycles).where(eq(freeCreditCycles.userId, userId)).orderBy(desc(freeCreditCycles.startsAt)).limit(1);
  const queuedEntitlements = await db.select().from(creditEntitlements)
    .where(and(eq(creditEntitlements.userId, userId), eq(creditEntitlements.status, "queued")))
    .orderBy(asc(creditEntitlements.createdAt));
  const dayKey = tehranDayKey(now);
  const [day] = await db.select().from(freeActiveDays)
    .where(and(eq(freeActiveDays.userId, userId), eq(freeActiveDays.dayKey, dayKey))).limit(1);
  const [freeWallet] = day?.walletId
    ? await db.select().from(creditWallets).where(eq(creditWallets.id, day.walletId)).limit(1)
    : [];
  const wallet = plus?.wallet ?? freeWallet;
  return {
    isPlus: Boolean(plus),
    planCode: plus?.entitlement.planCode ?? null,
    balanceCredits: wallet?.balanceCredits ?? 0,
    reservedCredits: wallet?.reservedCredits ?? 0,
    availableCredits: Math.max(0, wallet?.balanceCredits ?? 0),
    freeActiveDaysUsed: cycle?.activeDaysUsed ?? 0,
    freeActiveDaysRemaining: cycle ? Math.max(0, FREE_ACTIVE_DAYS - cycle.activeDaysUsed) : FREE_ACTIVE_DAYS,
    freeCycleEndsAt: cycle?.endsAt ?? null,
    entitlementEndsAt: plus?.entitlement.endsAt ?? null,
    queuedEntitlements: queuedEntitlements.map((item) => ({ planCode: item.planCode, durationMonths: item.durationMonths, grantedCredits: item.grantedCredits, purchasedAt: item.createdAt })),
    walletType: wallet?.walletType ?? (plus ? "plus" : "free"),
  };
}

export async function markAICreditOperationUnknown(operationKey: string, failureCode = "provider_outcome_unknown") {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  await db.update(creditOperations).set({ status: "unknown", failureCode })
    .where(and(eq(creditOperations.operationKey, operationKey), eq(creditOperations.status, "reserved")));
}

export async function advanceCreditEntitlements(userId: number, now = new Date()) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  return db.transaction(async (tx) => {
    const active = await tx.select({ entitlement: creditEntitlements, wallet: creditWallets })
      .from(creditEntitlements).innerJoin(creditWallets, eq(creditWallets.entitlementId, creditEntitlements.id))
      .where(and(eq(creditEntitlements.userId, userId), eq(creditEntitlements.status, "active")))
      .orderBy(asc(creditEntitlements.createdAt)).for("update");
    let hasUsable = false;
    for (const item of active) {
      const exhausted = item.wallet.balanceCredits <= 0 && item.wallet.reservedCredits <= 0;
      const timedOut = !item.entitlement.endsAt || item.entitlement.endsAt <= now;
      if (exhausted || timedOut) {
        await tx.update(creditEntitlements).set({ status: "expired" }).where(eq(creditEntitlements.id, item.entitlement.id));
        await tx.update(creditWallets).set({ status: "expired" }).where(eq(creditWallets.id, item.wallet.id));
      } else {
        hasUsable = true;
      }
    }
    if (hasUsable) return { activated: false };
    const [queued] = await tx.select().from(creditEntitlements)
      .where(and(eq(creditEntitlements.userId, userId), eq(creditEntitlements.status, "queued")))
      .orderBy(asc(creditEntitlements.createdAt)).limit(1).for("update");
    if (!queued) return { activated: false };
    const endsAt = addCalendarMonths(now, queued.durationMonths);
    await tx.update(creditEntitlements).set({ status: "active", startsAt: now, endsAt })
      .where(eq(creditEntitlements.id, queued.id));
    await tx.update(creditWallets).set({ status: "active" })
      .where(eq(creditWallets.entitlementId, queued.id));
    return { activated: true, entitlementId: queued.id, startsAt: now, endsAt };
  });
}
