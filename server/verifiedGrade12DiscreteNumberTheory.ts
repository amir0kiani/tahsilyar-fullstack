import type { ExamQuestion } from "./examBank";

const verifiedAt = new Date("2026-12-22T00:00:00.000Z");
const sourceTitle = "ریاضیات گسسته، پایه دوازدهم رشته ریاضی و فیزیک، کد ۱۱۲۲۱۵، سال تحصیلی ۱۴۰۵–۱۴۰۶، سازمان پژوهش و برنامه‌ریزی آموزشی";
const sourceUrl = "https://dl.daneshchi.ir/file/chap-school/RiaziGo-12_Daneshchi.iR.pdf";

export const verifiedGrade12DiscreteNumberTheory: ExamQuestion[] = [
  {
    id: "grade12-discrete-number-divisibility-combination-01",
    grade: "دوازدهم", track: "ریاضی", subject: "ریاضیات گسسته", chapter: "آشنایی با نظریه اعداد",
    topic: "ویژگی جمع و تفاضل در بخش‌پذیری", difficulty: "متوسط",
    prompt: "اگر ۶ عدد a و ۶ عدد b را عاد کند، کدام عبارت حتماً بر ۶ بخش‌پذیر است؟",
    options: ["a+b", "a+1", "b−1", "a+b+1"], correctIndex: 0,
    explanation: "اگر ۶|a و ۶|b باشد، طبق ویژگی جمع و تفاضل در بخش‌پذیری، ۶|(a+b) و همچنین ۶|(a−b) برقرار است.",
    sourceStatus: "curriculum-verified", sourceTitle, sourceUrl, sourceYear: "۱۴۰۵",
    verifiedAt, reviewerNote: "ویژگی جمع و تفاضل در رابطه عاد کردن، درس دوم فصل اول، صفحه چاپی ۱۰ کتاب بررسی شد؛ گزینه‌ها مستقل کنترل شدند."
  },
  {
    id: "grade12-discrete-number-gcd-02",
    grade: "دوازدهم", track: "ریاضی", subject: "ریاضیات گسسته", chapter: "آشنایی با نظریه اعداد",
    topic: "بزرگ‌ترین مقسوم‌علیه مشترک", difficulty: "آسان",
    prompt: "بزرگ‌ترین مقسوم‌علیه مشترک ۳۶ و ۶۰ کدام است؟",
    options: ["۶", "۹", "۱۲", "۱۸"], correctIndex: 2,
    explanation: "مقسوم‌علیه‌های مشترک ۳۶ و ۶۰ شامل ۱، ۲، ۳، ۴، ۶ و ۱۲ هستند؛ بزرگ‌ترین آن‌ها ۱۲ است.",
    sourceStatus: "curriculum-verified", sourceTitle, sourceUrl, sourceYear: "۱۴۰۵",
    verifiedAt, reviewerNote: "تعریف ب.م.م و مثال‌های آن در درس دوم فصل اول، صفحه چاپی ۱۲ کتاب بررسی شد؛ محاسبه مستقل انجام شد."
  },
  {
    id: "grade12-discrete-number-division-algorithm-03",
    grade: "دوازدهم", track: "ریاضی", subject: "ریاضیات گسسته", chapter: "آشنایی با نظریه اعداد",
    topic: "قضیه تقسیم و باقی‌مانده", difficulty: "آسان",
    prompt: "در تقسیم ۸۶ بر ۷، خارج‌قسمت و باقی‌مانده به‌ترتیب کدام‌اند؟",
    options: ["۱۲ و ۲", "۱۱ و ۹", "۱۳ و ۵", "۱۲ و ۴"], correctIndex: 0,
    explanation: "۸۶=۷×۱۲+۲ و باقی‌مانده ۲ نامنفی و کوچک‌تر از مقسوم‌علیه ۷ است؛ پس خارج‌قسمت ۱۲ و باقی‌مانده ۲ است.",
    sourceStatus: "curriculum-verified", sourceTitle, sourceUrl, sourceYear: "۱۴۰۵",
    verifiedAt, reviewerNote: "قضیه تقسیم و شرط ۰≤r<b در درس دوم فصل اول، صفحه چاپی ۱۴ کتاب بررسی شد؛ تساوی تقسیم کنترل شد."
  },
  {
    id: "grade12-discrete-number-prime-form-04",
    grade: "دوازدهم", track: "ریاضی", subject: "ریاضیات گسسته", chapter: "آشنایی با نظریه اعداد",
    topic: "نمایش عدد اول بزرگ‌تر از سه", difficulty: "متوسط",
    prompt: "اگر p عددی اول و بزرگ‌تر از ۳ باشد، کدام نمایش برای p الزاماً برقرار است؟",
    options: ["p=۶k یا p=۶k+۲", "p=۶k+۱ یا p=۶k+۵", "p=۴k یا p=۴k+۲", "p=۶k+۳"], correctIndex: 1,
    explanation: "با تقسیم p بر ۶، باقی‌مانده‌های ۰، ۲ و ۴ عدد زوج می‌سازند و باقی‌مانده ۳ عددی بخش‌پذیر بر ۳ می‌دهد؛ چون p>3 و اول است، فقط باقی‌مانده‌های ۱ و ۵ ممکن‌اند.",
    sourceStatus: "curriculum-verified", sourceTitle, sourceUrl, sourceYear: "۱۴۰۵",
    verifiedAt, reviewerNote: "مسئله نمایش عدد اول بزرگ‌تر از ۳ به صورت ۶k+۱ یا ۶k+۵، درس دوم فصل اول، صفحه چاپی ۱۵ کتاب بررسی شد؛ حالت‌های باقی‌مانده جداگانه کنترل شدند."
  },
  {
    id: "grade12-discrete-number-odd-square-mod8-05",
    grade: "دوازدهم", track: "ریاضی", subject: "ریاضیات گسسته", chapter: "آشنایی با نظریه اعداد",
    topic: "باقی‌مانده مربع عدد فرد", difficulty: "متوسط",
    prompt: "باقی‌مانده تقسیم مربع هر عدد صحیح فرد بر ۸ کدام است؟",
    options: ["۰", "۱", "۳", "۷"], correctIndex: 1,
    explanation: "هر عدد صحیح فرد به صورت ۴k+۱ یا ۴k+۳ نوشته می‌شود. مربع هر دو حالت به صورت ۸t+۱ است؛ بنابراین باقی‌مانده تقسیم بر ۸ برابر ۱ است.",
    sourceStatus: "curriculum-verified", sourceTitle, sourceUrl, sourceYear: "۱۴۰۵",
    verifiedAt, reviewerNote: "اثبات باقی‌مانده مربع عدد فرد بر ۸، درس دوم فصل اول، صفحه چاپی ۱۵ کتاب بررسی شد؛ بسط جبری هر دو حالت بازبینی شد."
  }
];
