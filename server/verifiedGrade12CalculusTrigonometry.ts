import type { ExamQuestion } from "./examBank";

const verifiedAt = new Date("2026-12-22T00:00:00.000Z");
const sourceTitle = "حسابان (۲)، پایه دوازدهم رشته ریاضی و فیزیک، کد ۱۱۲۲۱۴، چاپ نهم ۱۴۰۵، سازمان پژوهش و برنامه‌ریزی آموزشی";
const sourceUrl = "https://dl.daneshchi.ir/file/chap-school/Hesaban-Riazi-12_Daneshchi.iR.pdf";

const items: ExamQuestion[] = [
  {
    id: "grade12-calculus-trig-period-sine-01",
    grade: "دوازدهم", track: "ریاضی", subject: "حسابان", chapter: "مثلثات",
    topic: "دوره تناوب تابع سینوس", difficulty: "آسان",
    prompt: "دورهٔ تناوب تابع y=sin(3x) کدام است؟",
    options: ["۲π", "π", "۲π/۳", "۳π"],
    correctIndex: 2,
    explanation: "دورهٔ تناوب تابع sin(bx) برابر ۲π/|b| است؛ با b=۳ دوره برابر ۲π/۳ می‌شود.",
    sourceStatus: "curriculum-verified", sourceTitle, sourceUrl, sourceYear: "۱۴۰۵",
    verifiedAt, reviewerNote: "مفهوم دوره تناوب تابع سینوس مطابق فصل دوم، درس اول، صفحه چاپی ۲۴ تا ۲۶ کتاب بررسی شد؛ سؤال به‌صورت مستقل طراحی و پاسخ محاسبه شد."
  },
  {
    id: "grade12-calculus-trig-tangent-domain-02",
    grade: "دوازدهم", track: "ریاضی", subject: "حسابان", chapter: "مثلثات",
    topic: "دامنه تابع تانژانت", difficulty: "متوسط",
    prompt: "کدام مجموعه، نقاط خارج از دامنهٔ تابع y=tan(x) را نشان می‌دهد؟",
    options: ["x=kπ", "x=π/2+kπ", "x=2kπ", "x=π/4+kπ"],
    correctIndex: 1,
    explanation: "تانژانت برابر sin(x)/cos(x) است و هرجا cos(x)=۰ باشد تعریف نمی‌شود؛ بنابراین x=π/2+kπ، که k عدد صحیح است، از دامنه حذف می‌شود.",
    sourceStatus: "curriculum-verified", sourceTitle, sourceUrl, sourceYear: "۱۴۰۵",
    verifiedAt, reviewerNote: "دامنه تابع تانژانت مطابق فصل دوم، درس اول، صفحه چاپی ۳۲ کتاب بررسی شد؛ شرط صفرنشدن مخرج نیز مستقل کنترل شد."
  },
  {
    id: "grade12-calculus-trig-tangent-period-03",
    grade: "دوازدهم", track: "ریاضی", subject: "حسابان", chapter: "مثلثات",
    topic: "دوره تناوب تابع تانژانت", difficulty: "آسان",
    prompt: "کوچک‌ترین دورهٔ مثبت تابع y=tan(x) کدام است؟",
    options: ["۲π", "π", "π/۲", "۴π"],
    correctIndex: 1,
    explanation: "برای هر x در دامنه، tan(x+π)=tan(x)؛ بنابراین کوچک‌ترین دوره مثبت تابع تانژانت π است.",
    sourceStatus: "curriculum-verified", sourceTitle, sourceUrl, sourceYear: "۱۴۰۵",
    verifiedAt, reviewerNote: "تناوب تابع تانژانت مطابق فصل دوم، درس اول، صفحه چاپی ۳۲ کتاب بررسی شد؛ رابطه تناوب با تعریف تابع تطبیق داده شد."
  },
  {
    id: "grade12-calculus-trig-sine-equation-04",
    grade: "دوازدهم", track: "ریاضی", subject: "حسابان", chapter: "مثلثات",
    topic: "حل معادله سینوسی", difficulty: "متوسط",
    prompt: "جواب‌های کلی معادلهٔ sin(x)=۱/۲ کدام است؟",
    options: [
      "x=π/6+2kπ یا x=5π/6+2kπ",
      "x=π/3+2kπ یا x=2π/3+2kπ",
      "x=π/6+kπ",
      "x=π/2+2kπ"
    ],
    correctIndex: 0,
    explanation: "زاویه مرجع π/6 است و سینوس در ربع اول و دوم مثبت است؛ پس جواب‌ها x=π/6+2kπ و x=5π/6+2kπ هستند، که k عدد صحیح است.",
    sourceStatus: "curriculum-verified", sourceTitle, sourceUrl, sourceYear: "۱۴۰۵",
    verifiedAt, reviewerNote: "الگوی جواب کلی معادلات سینوسی مطابق فصل دوم، درس دوم، صفحه چاپی ۳۶ کتاب بررسی شد؛ هر دو خانواده جواب در بازه یک دوره کنترل شدند."
  },
  {
    id: "grade12-calculus-trig-cosine-equation-05",
    grade: "دوازدهم", track: "ریاضی", subject: "حسابان", chapter: "مثلثات",
    topic: "حل معادله کسینوسی", difficulty: "متوسط",
    prompt: "جواب‌های کلی معادلهٔ cos(x)=cos(π/3) کدام است؟",
    options: [
      "x=2kπ±π/3",
      "x=kπ±π/3",
      "x=2kπ+π/6",
      "x=π/3+2kπ یا x=2π/3+2kπ"
    ],
    correctIndex: 0,
    explanation: "برای برابری دو مقدار کسینوس، جواب‌های کلی x=2kπ+α و x=2kπ−α هستند؛ با α=π/3، دو خانواده جواب x=2kπ±π/3 به دست می‌آید.",
    sourceStatus: "curriculum-verified", sourceTitle, sourceUrl, sourceYear: "۱۴۰۵",
    verifiedAt, reviewerNote: "الگوی جواب کلی معادلات کسینوسی مطابق فصل دوم، درس دوم، صفحه چاپی ۳۹ کتاب بررسی شد؛ دو خانواده جواب مستقل کنترل شدند."
  }
];

export const verifiedGrade12CalculusTrigonometry: ExamQuestion[] = items;
