import type { ExamQuestion } from "./examBank";

const verifiedAt = new Date("2026-12-22T00:00:00.000Z");
const sourceTitle = "هندسه (۳)، پایه دوازدهم رشته ریاضی و فیزیک، کد ۱۱۲۲۱۳، چاپ نهم ۱۴۰۵، سازمان پژوهش و برنامه‌ریزی آموزشی";
const sourceUrl = "https://dl.daneshchi.ir/file/chap-school/Hendese-Riazi-12_Daneshchi.iR.pdf";

export const verifiedGrade12GeometryMatrices: ExamQuestion[] = [
  {
    id: "grade12-geometry-matrix-addition-01",
    grade: "دوازدهم", track: "ریاضی", subject: "هندسه", chapter: "ماتریس و کاربردها",
    topic: "جمع ماتریس‌های هم‌مرتبه", difficulty: "آسان",
    prompt: "اگر A=[[۱، ۲]، [۳، ۴]] و B=[[۲، ۰]، [۱، ۵]] باشند، درایهٔ سطر دوم و ستون اول A+B کدام است؟",
    options: ["۳", "۴", "۵", "۶"], correctIndex: 1,
    explanation: "در جمع ماتریس‌های هم‌مرتبه، درایه‌های متناظر جمع می‌شوند؛ درایهٔ موردنظر برابر ۳+۱=۴ است.",
    sourceStatus: "curriculum-verified", sourceTitle, sourceUrl, sourceYear: "۱۴۰۵",
    verifiedAt, reviewerNote: "مفهوم جمع درایه‌های متناظر مطابق درس اول فصل اول، صفحه چاپی ۱۴ کتاب بررسی شد؛ محاسبه مستقل بازبینی شد."
  },
  {
    id: "grade12-geometry-matrix-scalar-02",
    grade: "دوازدهم", track: "ریاضی", subject: "هندسه", chapter: "ماتریس و کاربردها",
    topic: "ضرب عدد حقیقی در ماتریس", difficulty: "آسان",
    prompt: "اگر A=[[۱، −۲]، [۰، ۳]] باشد، درایهٔ سطر اول و ستون دوم ماتریس ۳A چند است؟",
    options: ["−۶", "−۳", "۳", "۶"], correctIndex: 0,
    explanation: "در ضرب عدد حقیقی در ماتریس، همهٔ درایه‌ها در آن عدد ضرب می‌شوند؛ بنابراین درایهٔ موردنظر ۳×(−۲)=−۶ است.",
    sourceStatus: "curriculum-verified", sourceTitle, sourceUrl, sourceYear: "۱۴۰۵",
    verifiedAt, reviewerNote: "قاعده ضرب عدد حقیقی در ماتریس مطابق درس اول فصل اول، صفحه چاپی ۱۵ کتاب بررسی شد؛ محاسبه مستقل بازبینی شد."
  },
  {
    id: "grade12-geometry-matrix-product-03",
    grade: "دوازدهم", track: "ریاضی", subject: "هندسه", chapter: "ماتریس و کاربردها",
    topic: "شرط تعریف ضرب ماتریس‌ها", difficulty: "متوسط",
    prompt: "اگر A ماتریسی با ۲ سطر و ۳ ستون و B ماتریسی با ۳ سطر و ۲ ستون باشد، مرتبهٔ AB چیست؟",
    options: ["۲×۲", "۳×۳", "۲×۳", "۳×۲"], correctIndex: 0,
    explanation: "تعداد ستون‌های A با تعداد سطرهای B برابر است؛ ضرب تعریف می‌شود و ماتریس حاصل به تعداد سطرهای A و ستون‌های B، یعنی ۲×۲، خواهد بود.",
    sourceStatus: "curriculum-verified", sourceTitle, sourceUrl, sourceYear: "۱۴۰۵",
    verifiedAt, reviewerNote: "شرط تعریف و مرتبه حاصل‌ضرب مطابق درس اول فصل اول، صفحه‌های چاپی ۱۷ و ۱۸ کتاب بررسی شد."
  },
  {
    id: "grade12-geometry-matrix-determinant-04",
    grade: "دوازدهم", track: "ریاضی", subject: "هندسه", chapter: "ماتریس و کاربردها",
    topic: "دترمینان ماتریس دو در دو", difficulty: "متوسط",
    prompt: "دترمینان ماتریس [[۴، ۲]، [۳، ۵]] کدام است؟",
    options: ["۱۴", "۲۰", "۲۶", "۲۳"], correctIndex: 0,
    explanation: "دترمینان ماتریس دو در دو برابر حاصل‌ضرب درایه‌های قطر اصلی منهای حاصل‌ضرب درایه‌های قطر فرعی است: ۴×۵−۲×۳=۱۴.",
    sourceStatus: "curriculum-verified", sourceTitle, sourceUrl, sourceYear: "۱۴۰۵",
    verifiedAt, reviewerNote: "قاعده محاسبه دترمینان ماتریس دو در دو مطابق درس دوم فصل اول، صفحه چاپی ۲۳ کتاب بررسی شد؛ محاسبه مستقل بازبینی شد."
  },
  {
    id: "grade12-geometry-matrix-invertible-05",
    grade: "دوازدهم", track: "ریاضی", subject: "هندسه", chapter: "ماتریس و کاربردها",
    topic: "شرط وارون‌پذیری ماتریس دو در دو", difficulty: "متوسط",
    prompt: "کدام‌یک از ماتریس‌های زیر وارون‌پذیر نیست؟",
    options: ["[[۱، ۲]، [۲، ۴]]", "[[۱، ۰]، [۰، ۲]]", "[[۲، ۱]، [۱، ۲]]", "[[۳، ۰]، [۰، ۱]]"], correctIndex: 0,
    explanation: "دترمینان ماتریس گزینه اول برابر ۱×۴−۲×۲=۰ است؛ بنابراین وارون‌پذیر نیست. دترمینان سه گزینه دیگر ناصفر است.",
    sourceStatus: "curriculum-verified", sourceTitle, sourceUrl, sourceYear: "۱۴۰۵",
    verifiedAt, reviewerNote: "ارتباط ناصفر بودن دترمینان با وارون‌پذیری مطابق درس دوم فصل اول، صفحه‌های چاپی ۲۲ تا ۲۵ کتاب بررسی شد؛ هر چهار گزینه محاسبه شدند."
  }
];
