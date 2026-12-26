import { useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";
import {
  AlertCircle, ArrowDownToLine, CheckCircle2, Clock3, Copy, CreditCard,
  FileImage, LoaderCircle, RefreshCw, ShieldCheck, Upload, XCircle,
} from "lucide-react";

const money = new Intl.NumberFormat("fa-IR");
const dateTime = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" });
const statusLabels: Record<string, string> = {
  awaiting_transfer: "در انتظار انتقال وجه",
  pending_review: "در انتظار بررسی مدیر",
  approved: "تأیید و فعال‌شده",
  rejected: "رد شده",
  cancelled: "لغوشده",
};

function formatDate(value: Date | string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateTime.format(date);
}

export default function BillingScreen() {
  const creditStatus = trpc.billing.creditStatus.useQuery(undefined, { retry: false, refetchOnWindowFocus: false });
  const checkout = trpc.billing.manualCheckoutInfo.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  });
  const orders = trpc.billing.myManualOrders.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  });
  const utils = trpc.useUtils();
  const createOrder = trpc.billing.createManualOrder.useMutation();
  const cancelOrder = trpc.billing.cancelManualOrder.useMutation();
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);
  const [transferReference, setTransferReference] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const selectedOrder = useMemo(
    () => orders.data?.find((order) => order.requestId === selectedOrderId) ?? null,
    [orders.data, selectedOrderId],
  );
  const paymentDetails = checkout.data?.paymentDetails;

  const refresh = async () => {
    await Promise.all([checkout.refetch(), orders.refetch(), creditStatus.refetch(), utils.billing.creditStatus.invalidate()]);
  };

  const copyText = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setMessage("شماره کارت کپی شد.");
      setError("");
    } catch {
      setError("کپی خودکار انجام نشد؛ شماره کارت را دستی انتخاب کن.");
      setMessage("");
    }
  };

  const handleCreateOrder = async (planCode: "plus_monthly" | "plus_quarterly") => {
    setError("");
    setMessage("");
    try {
      const result = await createOrder.mutateAsync({ planCode });
      setSelectedOrderId(result.requestId);
      setTransferReference("");
      setReceiptFile(null);
      await orders.refetch();
      setMessage("سفارش ساخته شد. مبلغ و شناسه سفارش را پیش از انتقال بررسی کن.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ساخت سفارش انجام نشد.");
    }
  };

  const handleUpload = async () => {
    if (!selectedOrder || !receiptFile) return;
    if (!transferReference.trim()) {
      setError("شماره پیگیری انتقال را وارد کن.");
      return;
    }
    setUploading(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/payments/manual/${encodeURIComponent(selectedOrder.orderCode)}/receipt`, {
        method: "POST",
        headers: {
          "Content-Type": receiptFile.type,
          "X-Transfer-Reference": transferReference.trim(),
        },
        body: receiptFile,
        credentials: "same-origin",
      });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error || "ارسال رسید انجام نشد.");
      setMessage("رسید ثبت شد و سفارش برای بررسی مدیر ارسال شد.");
      setReceiptFile(null);
      setTransferReference("");
      setSelectedOrderId(null);
      await orders.refetch();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ارسال رسید انجام نشد.");
    } finally {
      setUploading(false);
    }
  };

  const handleCancel = async (requestId: number) => {
    setError("");
    setMessage("");
    try {
      await cancelOrder.mutateAsync({ requestId });
      await orders.refetch();
      if (selectedOrderId === requestId) setSelectedOrderId(null);
      setMessage("سفارش لغو شد.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "لغو سفارش انجام نشد.");
    }
  };

  return (
    <div className="screen profile-screen" dir="rtl">
      <div className="section-heading">
        <div><p className="eyebrow">مدیریت حساب</p><h1>اشتراک و اعتبار</h1></div>
        <button className="text-button" type="button" onClick={() => void refresh()} disabled={checkout.isFetching || orders.isFetching}>
          <RefreshCw size={16}/> به‌روزرسانی
        </button>
      </div>

      <section className="billing-checkout-card">
        <div className="billing-checkout-copy">
          <span className="billing-eyebrow">پرداخت مستقیم کارت‌به‌کارت</span>
          <h2>خرید اشتراک تحصیل‌یار</h2>
          <p>پس از انتقال وجه، رسید را در همین صفحه ثبت کن. اشتراک فقط پس از بررسی و تأیید مدیر فعال می‌شود.</p>
        </div>
        <div className="billing-checkout-actions"><span className="billing-secure-note"><ShieldCheck size={17}/> بررسی دستی پرداخت</span></div>
      </section>

      <section className="billing-checkout-card">
        <div className="billing-checkout-copy"><span className="billing-eyebrow">{creditStatus.data?.isPlus ? "اشتراک پلاس" : "نسخه رایگان"}</span>
          <h2>{creditStatus.data?.isPlus ? "وضعیت اشتراک فعال" : "کیف اعتبار رایگان"}</h2>
          <p>{creditStatus.isLoading ? "در حال دریافت موجودی…" : `${(creditStatus.data?.availableCredits ?? 0).toLocaleString("fa-IR")} واحد اعتبار وزنی قابل استفاده`}</p>
          <div className="plus-quota-list">
            <span>اعتبار رزروشده: {(creditStatus.data?.reservedCredits ?? 0).toLocaleString("fa-IR")}</span>
            <span>روزهای فعال رایگان باقی‌مانده: {(creditStatus.data?.freeActiveDaysRemaining ?? 0).toLocaleString("fa-IR")} از ۷</span>
            <span>پایان چرخه رایگان: {formatDate(creditStatus.data?.freeCycleEndsAt)}</span>
            {creditStatus.data?.isPlus && <span>پایان اشتراک فعلی: {formatDate(creditStatus.data.entitlementEndsAt)}</span>}
            {!!creditStatus.data?.queuedEntitlements?.length && <span>اشتراک‌های در صف: {creditStatus.data.queuedEntitlements.map((item) => `${item.planCode === "plus_monthly" ? "ماهانه" : "سه‌ماهه"} · ${item.grantedCredits.toLocaleString("fa-IR")} اعتبار`).join("، ")}</span>}
          </div>
        </div>
      </section>

      {message && <div role="status" className="billing-feedback success"><CheckCircle2 size={18}/>{message}</div>}
      {error && <div role="alert" className="billing-feedback error"><AlertCircle size={18}/>{error}</div>}

      {checkout.isLoading ? (
        <div className="billing-state"><LoaderCircle className="animate-spin" size={22}/> در حال دریافت اطلاعات پرداخت…</div>
      ) : checkout.isError ? (
        <div className="billing-state error"><AlertCircle size={20}/> دریافت تنظیمات پرداخت ممکن نشد. کمی بعد دوباره تلاش کن.</div>
      ) : !checkout.data?.enabled || !paymentDetails ? (
        <section className="billing-setup-notice">
          <div className="billing-setup-icon"><Clock3 size={22}/></div>
          <div><strong>پرداخت هنوز آماده نیست</strong><p>مدیر باید ابتدا کلید رمزنگاری و فضای خصوصی نگهداری رسید را در محیط امن سرور تنظیم کند و سپس اطلاعات کارت را از پنل مدیریت ثبت و فعال کند. تا آن زمان امکان ایجاد سفارش وجود ندارد.</p></div>
        </section>
      ) : (
        <>
          <section className="billing-card-details">
            <div className="billing-card-heading"><CreditCard size={19}/><strong>اطلاعات واریز</strong></div>
            <div className="billing-card-number" dir="ltr">{paymentDetails.cardNumber.replace(/(\d{4})(?=\d)/g, "$1 ")}</div>
            <div className="billing-card-meta"><span>به نام: <strong>{paymentDetails.accountHolderName}</strong></span><button type="button" onClick={() => void copyText(paymentDetails.cardNumber)}><Copy size={15}/> کپی شماره کارت</button></div>
            {paymentDetails.instructions && <p className="billing-instructions">{paymentDetails.instructions}</p>}
          </section>

          <div className="section-heading compact-heading"><div><p className="eyebrow">طرح‌های اشتراک</p><h2>پلن موردنظرت را انتخاب کن</h2></div></div>
          <div className="dashboard-grid">
            {checkout.data.plans.map((plan) => (
              <article className="today-card card" key={plan.code}>
                <div className="card-head"><span className="soft-icon mint"><CreditCard size={20}/></span><span className="status-tag">{plan.durationMonths === 1 ? "ماهانه" : "سه‌ماهه"}</span></div>
                <h3>{plan.title}</h3>
                <div className="today-stat"><strong>{money.format(Math.round(plan.priceRials / 10))}</strong><span>تومان</span></div>
                <p className="muted-label">{plan.code === "plus_monthly" ? "۱٬۵۰۰٬۰۰۰" : "۴٬۵۰۰٬۰۰۰"} واحد اعتبار وزنی</p>
                <button className="primary-button" type="button" disabled={createOrder.isPending} onClick={() => void handleCreateOrder(plan.code as "plus_monthly" | "plus_quarterly")}>
                  {createOrder.isPending ? "در حال ایجاد سفارش…" : "ایجاد سفارش پرداخت"}
                </button>
              </article>
            ))}
          </div>
        </>
      )}

      {selectedOrder && selectedOrder.status === "awaiting_transfer" && (
        <section className="billing-order-panel">
          <div className="billing-order-title"><div><p className="eyebrow">سفارش آماده پرداخت</p><h2>{selectedOrder.orderCode}</h2></div><span className="billing-status pending">{statusLabels[selectedOrder.status]}</span></div>
          <div className="billing-order-summary"><span>مبلغ قابل انتقال</span><strong>{money.format(Math.round(selectedOrder.amountRials / 10))} تومان</strong></div>
          <p className="billing-instructions">ابتدا مبلغ دقیق را به کارت اعلام‌شده منتقل کن؛ سپس شماره پیگیری بانکی و تصویر رسید را ثبت کن. از ارسال اطلاعات کارت بانکی خودداری کن.</p>
          <label className="billing-field">شماره پیگیری انتقال<input value={transferReference} onChange={(event) => setTransferReference(event.target.value)} maxLength={120} placeholder="شماره پیگیری درج‌شده در رسید"/></label>
          <label className="billing-upload">
            <FileImage size={20}/><span>{receiptFile ? receiptFile.name : "انتخاب رسید (JPG، PNG یا PDF · حداکثر ۵ مگابایت)"}</span><input type="file" accept="image/jpeg,image/png,application/pdf" onChange={(event) => setReceiptFile(event.target.files?.[0] ?? null)}/>
          </label>
          <div className="billing-order-actions">
            <button type="button" className="primary-button" disabled={!receiptFile || !transferReference.trim() || uploading} onClick={() => void handleUpload()}>{uploading ? "در حال ارسال امن…" : <><Upload size={16}/> ثبت رسید برای بررسی</>}</button>
            <button type="button" className="billing-cancel-button" disabled={cancelOrder.isPending || uploading} onClick={() => void handleCancel(selectedOrder.requestId)}>لغو سفارش</button>
          </div>
        </section>
      )}

      <section className="billing-orders-section">
        <div className="section-heading compact-heading"><div><p className="eyebrow">سوابق پرداخت</p><h2>سفارش‌های من</h2></div></div>
        {orders.isLoading ? <div className="billing-state">در حال دریافت سفارش‌ها…</div> : orders.data?.length ? (
          <div className="billing-order-list">
            {orders.data.map((order) => (
              <article className="billing-order-row" key={order.requestId}>
                <div className="billing-order-main"><strong>{order.planCode === "plus_monthly" ? "اشتراک ماهانه" : "اشتراک سه‌ماهه"}</strong><span>{order.orderCode} · {formatDate(order.createdAt)}</span>{order.rejectionReason && <small>دلیل رد: {order.rejectionReason}</small>}</div>
                <div className="billing-order-side"><strong>{money.format(Math.round(order.amountRials / 10))} تومان</strong><span className={`billing-status ${order.status === "approved" ? "success" : order.status === "rejected" || order.status === "cancelled" ? "muted" : "pending"}`}>{statusLabels[order.status] ?? order.status}</span></div>
                {order.status === "awaiting_transfer" && <button className="billing-link-button" type="button" onClick={() => setSelectedOrderId(order.requestId)}>تکمیل سفارش</button>}
              </article>
            ))}
          </div>
        ) : <div className="billing-state">هنوز سفارشی ثبت نکرده‌ای.</div>}
      </section>
    </div>
  );
}
