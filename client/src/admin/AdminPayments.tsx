import { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";
import { AlertCircle, CheckCircle2, CreditCard, Eye, RefreshCw, Save, ShieldCheck, XCircle } from "lucide-react";

const numberFormat = new Intl.NumberFormat("fa-IR");
const dateFormat = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" });
const formatDate = (value: Date | string | null | undefined) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateFormat.format(date);
};

export default function AdminPayments() {
  const settings = trpc.admin.manualPaymentSettings.useQuery(undefined, { retry: false, refetchOnWindowFocus: false });
  const queue = trpc.admin.manualPaymentQueue.useQuery(undefined, { retry: false, refetchOnWindowFocus: false });
  const utils = trpc.useUtils();
  const saveMutation = trpc.admin.saveManualPaymentSettings.useMutation();
  const approveMutation = trpc.admin.approveManualPayment.useMutation();
  const rejectMutation = trpc.admin.rejectManualPayment.useMutation();
  const [accountHolderName, setAccountHolderName] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [instructions, setInstructions] = useState("");
  const [isEnabled, setIsEnabled] = useState(false);
  const [reasons, setReasons] = useState<Record<number, string>>({});
  const [receiptUrls, setReceiptUrls] = useState<Record<number, string>>({});
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!settings.data?.settings) return;
    setAccountHolderName(settings.data.settings.accountHolderName ?? "");
    setInstructions(settings.data.settings.instructions ?? "");
    setIsEnabled(settings.data.settings.isEnabled === 1);
  }, [settings.data]);

  const refresh = async () => { await Promise.all([settings.refetch(), queue.refetch()]); };
  const save = async () => {
    setNotice(""); setError("");
    try {
      await saveMutation.mutateAsync({ accountHolderName, cardNumber: cardNumber.trim() || undefined, instructions, isEnabled });
      setCardNumber("");
      setNotice("تنظیمات پرداخت ذخیره شد.");
      await settings.refetch();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ذخیره تنظیمات انجام نشد.");
    }
  };
  const receipt = async (requestId: number) => {
    setNotice(""); setError("");
    try {
      const result = await utils.admin.manualPaymentReceiptUrl.fetch({ requestId });
      setReceiptUrls((current) => ({ ...current, [requestId]: result.url }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "دریافت لینک رسید ممکن نشد.");
    }
  };
  const approve = async (requestId: number) => {
    setNotice(""); setError("");
    try {
      await approveMutation.mutateAsync({ requestId });
      setNotice("پرداخت تأیید شد و اعتبار اشتراک ایجاد شد.");
      await queue.refetch();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تأیید پرداخت انجام نشد.");
    }
  };
  const reject = async (requestId: number) => {
    const reason = reasons[requestId]?.trim() ?? "";
    if (reason.length < 5) { setError("برای رد پرداخت، دلیل حداقل ۵ نویسه‌ای وارد کن."); return; }
    setNotice(""); setError("");
    try {
      await rejectMutation.mutateAsync({ requestId, reason });
      setNotice("پرداخت رد شد و دلیل آن ثبت شد.");
      await queue.refetch();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "رد پرداخت انجام نشد.");
    }
  };

  return <div className="space-y-7" dir="rtl">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h2 className="text-lg font-extrabold">پرداخت‌ها و اشتراک</h2><p className="mt-1 text-sm text-[var(--ink-soft)]">تنظیم کارت مقصد، بررسی رسیدها و مدیریت تأیید پرداخت‌ها.</p></div>
      <button type="button" onClick={() => void refresh()} disabled={settings.isFetching || queue.isFetching} className="inline-flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--white)] px-3 py-2 text-xs font-bold"><RefreshCw size={15}/> به‌روزرسانی</button>
    </div>

    {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"><CheckCircle2 size={17}/>{notice}</div>}
    {error && <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"><AlertCircle size={17}/>{error}</div>}

    <section className="rounded-2xl border border-[var(--line)] bg-[var(--white)] p-5 shadow-[var(--shadow-small)]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 font-bold"><CreditCard size={19}/> تنظیمات کارت مقصد</div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${settings.data?.settings?.isEnabled === 1 ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{settings.data?.settings?.isEnabled === 1 ? "پرداخت فعال" : "پرداخت غیرفعال"}</span>
      </div>
      {settings.isLoading ? <p className="text-sm text-[var(--ink-soft)]">در حال دریافت تنظیمات…</p> : settings.isError ? <p className="text-sm text-red-700">دریافت تنظیمات پرداخت ممکن نشد.</p> : <>
        <p className="mb-4 rounded-xl border border-[var(--line)] bg-[var(--cream)] p-3 text-xs leading-6 text-[var(--ink-soft)]">متغیر PAYMENT_RECEIPT_STORAGE_PRIVATE_CONFIRMED فقط پس از بررسی واقعی تنظیمات مخزن، مسدودبودن دسترسی عمومی و محدودبودن مجوزها به سرویس سرور باید در Secrets روی true قرار گیرد. وجود کلیدهای اتصال به‌تنهایی خصوصی‌بودن مخزن را ثابت نمی‌کند.</p>
        <div className="mb-5 grid gap-2 sm:grid-cols-2">
          <div className="rounded-xl bg-[var(--cream)] p-3 text-sm"><span className="block text-xs text-[var(--ink-soft)]">کلید رمزنگاری</span><strong>{settings.data?.encryptionConfigured ? "تنظیم شده" : "تنظیم نشده"}</strong></div>
          <div className="rounded-xl bg-[var(--cream)] p-3 text-sm"><span className="block text-xs text-[var(--ink-soft)]">فضای ذخیره‌سازی خصوصی</span><strong>{settings.data?.receiptStorageConfigured ? "تنظیمات اتصال موجود" : "تنظیم نشده"}</strong></div>
        </div>
        {!settings.data?.encryptionConfigured && <p className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-6 text-amber-900">برای ثبت شماره کارت، ابتدا PAYMENT_CARD_ENCRYPTION_KEY_V1 را در Secrets محیط سرور تنظیم کن. کلید را در این فرم یا GitHub وارد نکن.</p>}
        <div className="grid gap-4 md:grid-cols-2">
          <label className="text-sm font-semibold">نام صاحب حساب<input value={accountHolderName} onChange={(event) => setAccountHolderName(event.target.value)} maxLength={160} className="mt-2 w-full rounded-xl border border-[var(--line)] bg-[var(--cream)] px-3 py-3 outline-none" placeholder="نام مطابق کارت"/></label>
          <label className="text-sm font-semibold">شماره کارت<input value={cardNumber} onChange={(event) => setCardNumber(event.target.value)} inputMode="numeric" autoComplete="off" maxLength={19} dir="ltr" className="mt-2 w-full rounded-xl border border-[var(--line)] bg-[var(--cream)] px-3 py-3 text-left outline-none" placeholder={settings.data?.settings?.cardNumberLast4 ? `ثبت‌شده · پایان ${settings.data.settings.cardNumberLast4} (برای تغییر، شماره جدید را وارد کن)` : "۱۶ رقم شماره کارت"}/></label>
          <label className="text-sm font-semibold md:col-span-2">راهنمای پرداخت برای دانش‌آموز<textarea value={instructions} onChange={(event) => setInstructions(event.target.value)} maxLength={1000} rows={3} className="mt-2 w-full rounded-xl border border-[var(--line)] bg-[var(--cream)] px-3 py-3 outline-none" placeholder="راهنمای کوتاه پرداخت و ثبت رسید…"/></label>
        </div>
        <label className="mt-4 flex items-center gap-3 text-sm font-bold"><input type="checkbox" checked={isEnabled} onChange={(event) => setIsEnabled(event.target.checked)} className="h-4 w-4"/> فعال‌سازی امکان ساخت سفارش</label>
        <div className="mt-5 flex flex-wrap items-center gap-3"><button type="button" onClick={() => void save()} disabled={saveMutation.isPending || !accountHolderName.trim()} className="inline-flex items-center gap-2 rounded-xl bg-[var(--deep)] px-5 py-3 text-sm font-bold text-white disabled:opacity-50"><Save size={16}/>{saveMutation.isPending ? "در حال ذخیره…" : "ذخیره تنظیمات"}</button><span className="text-xs text-[var(--ink-soft)]">شماره کارت رمزنگاری می‌شود و پس از ذخیره دوباره نمایش داده نخواهد شد.</span></div>
      </>}
    </section>

    <section className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--white)] shadow-[var(--shadow-small)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] p-5"><div><h2 className="font-extrabold">درخواست‌های پرداخت</h2><p className="mt-1 text-xs text-[var(--ink-soft)]">رسیدهای ارسالی و نتیجه بررسی · حداکثر ۱۰۰ مورد</p></div><span className="rounded-full bg-[var(--mint)] px-3 py-1 text-xs font-bold text-[var(--deep)]">{numberFormat.format(queue.data?.filter((item) => item.status === "pending_review").length ?? 0)} منتظر بررسی</span></div>
      {queue.isLoading ? <p className="p-5 text-sm text-[var(--ink-soft)]">در حال دریافت درخواست‌ها…</p> : queue.isError ? <p className="p-5 text-sm text-red-700">دریافت درخواست‌های پرداخت انجام نشد.</p> : !queue.data?.length ? <p className="p-8 text-center text-sm text-[var(--ink-soft)]">هنوز رسیدی برای بررسی ارسال نشده است.</p> : <div className="divide-y divide-[var(--line)]">
        {queue.data.map((item) => <article key={item.requestId} className="space-y-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><strong>{item.userName || "کاربر بدون نام"}</strong><p className="mt-1 text-xs text-[var(--ink-soft)]" dir="ltr">{item.userEmail || "بدون ایمیل"} · {item.orderCode}</p><p className="mt-1 text-xs text-[var(--ink-soft)]">شماره پیگیری: {item.transferReference || "ثبت نشده"} · {formatDate(item.transferredAt)}</p></div>
            <div className="text-left"><strong className="block tabular-nums">{numberFormat.format(Math.round(item.amountRials / 10))} تومان</strong><span className={`mt-1 inline-block rounded-full px-2.5 py-1 text-xs font-bold ${item.status === "pending_review" ? "bg-amber-100 text-amber-800" : item.status === "approved" ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}>{item.status === "pending_review" ? "در انتظار بررسی" : item.status === "approved" ? "تأیید شده" : "رد شده"}</span></div>
          </div>
          <div className="flex flex-wrap items-center gap-2"><span className="text-xs text-[var(--ink-soft)]">{item.receiptMimeType || "نوع فایل نامشخص"} · {numberFormat.format(item.receiptSizeBytes ?? 0)} بایت</span><button type="button" onClick={() => void receipt(item.requestId)} className="inline-flex items-center gap-2 rounded-lg border border-[var(--line)] px-3 py-2 text-xs font-bold"><Eye size={15}/> دریافت لینک رسید</button>{receiptUrls[item.requestId] && <a href={receiptUrls[item.requestId]} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-[var(--mint)] px-3 py-2 text-xs font-bold text-[var(--deep)]">باز کردن رسید · اعتبار ۶۰ ثانیه</a>}</div>
          {item.status === "pending_review" && <div className="grid gap-3 md:grid-cols-[1fr_auto_auto]">
            <input value={reasons[item.requestId] ?? ""} onChange={(event) => setReasons((current) => ({ ...current, [item.requestId]: event.target.value }))} maxLength={500} placeholder="در صورت رد، دلیل را بنویس…" className="min-w-0 rounded-xl border border-[var(--line)] bg-[var(--cream)] px-3 py-2 text-sm outline-none"/>
            <button type="button" onClick={() => void approve(item.requestId)} disabled={approveMutation.isPending || rejectMutation.isPending} className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"><CheckCircle2 size={16}/> تأیید و فعال‌سازی</button>
            <button type="button" onClick={() => void reject(item.requestId)} disabled={approveMutation.isPending || rejectMutation.isPending} className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"><XCircle size={16}/> رد پرداخت</button>
          </div>}
        </article>)}
      </div>}
    </section>
    <div className="flex items-start gap-2 rounded-xl border border-[var(--line)] bg-[var(--cream)] p-4 text-xs leading-6 text-[var(--ink-soft)]"><ShieldCheck size={17} className="mt-1 shrink-0"/> تأیید پرداخت باید فقط پس از تطبیق مبلغ، شناسه پیگیری و رسید بانکی واقعی انجام شود. لینک رسید خصوصی و موقت است.</div>
  </div>;
}
