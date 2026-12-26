import type { Express, Request, Response } from "express";
import express from "express";
import { sdk } from "./_core/sdk";
import { submitManualPaymentReceipt } from "./manualPayments";

const RECEIPT_MIME_TYPES = ["image/jpeg", "image/png", "application/pdf"] as const;

export function registerManualPaymentRoutes(app: Express) {
  app.post(
    "/api/payments/manual/:orderCode/receipt",
    express.raw({ type: [...RECEIPT_MIME_TYPES], limit: "5mb" }),
    async (req: Request, res: Response) => {
      let user;
      try {
        user = await sdk.authenticateRequest(req);
      } catch {
        res.status(401).json({ error: "برای ارسال رسید ابتدا وارد حساب کاربری شو." });
        return;
      }

      res.setHeader("Cache-Control", "private, no-store, max-age=0");
      if (user.isCron || user.id <= 0) {
        res.status(403).json({ error: "این درخواست مجاز نیست." });
        return;
      }

      const orderCode = typeof req.params.orderCode === "string" ? req.params.orderCode.trim() : "";
      if (!/^TY-[A-Z0-9]+-[A-F0-9]{10}$/.test(orderCode)) {
        res.status(400).json({ error: "شناسه سفارش معتبر نیست." });
        return;
      }

      const mimeType = String(req.headers["content-type"] ?? "").split(";")[0].trim().toLowerCase();
      if (!(RECEIPT_MIME_TYPES as readonly string[]).includes(mimeType)) {
        res.status(415).json({ error: "فقط فایل JPG، PNG یا PDF پذیرفته می‌شود." });
        return;
      }
      if (!Buffer.isBuffer(req.body)) {
        res.status(400).json({ error: "محتوای فایل دریافت نشد." });
        return;
      }

      const transferReference = req.headers["x-transfer-reference"];
      if (typeof transferReference !== "string") {
        res.status(400).json({ error: "شناسه پیگیری انتقال الزامی است." });
        return;
      }

      try {
        const result = await submitManualPaymentReceipt({
          userId: user.id,
          orderCode,
          transferReference,
          body: req.body,
          mimeType,
        });
        res.status(201).json(result);
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        const clientSafe = [
          "این سفارش",
          "شناسه پیگیری",
          "رسید",
          "فایل",
          "Unsupported",
          "Invalid",
        ].some((part) => message.includes(part));
        res.status(clientSafe ? 400 : 503).json({
          error: clientSafe ? message : "ثبت رسید در حال حاضر انجام نشد؛ بعداً دوباره تلاش کن.",
        });
      }
    },
  );
}
