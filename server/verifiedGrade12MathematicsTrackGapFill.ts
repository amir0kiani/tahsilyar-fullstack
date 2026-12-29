import type { ExamQuestion } from "./examBank";

const verifiedAt = new Date("2026-12-23T00:00:00.000Z");
const books = {
  "حسابان": {
    sourceTitle: "حسابان (۲)، پایه دوازدهم رشته ریاضی و فیزیک، کد ۱۱۲۲۱۴، سازمان پژوهش و برنامه‌ریزی آموزشی",
    sourceUrl: "https://www.roshd.ir/riazi/Content/کتاب-حسابان-2-پایه-دوازدهم"
  },
  "هندسه": {
    sourceTitle: "هندسه (۳)، پایه دوازدهم رشته ریاضی و فیزیک، کد ۱۱۲۲۱۳، سازمان پژوهش و برنامه‌ریزی آموزشی",
    sourceUrl: "https://www.roshd.ir/riazi/Content/کتاب-هندسه-3-پایه-دوازدهم"
  },
  "ریاضیات گسسته": {
    sourceTitle: "ریاضیات گسسته، پایه دوازدهم رشته ریاضی و فیزیک، کد ۱۱۲۲۱۵، سازمان پژوهش و برنامه‌ریزی آموزشی",
    sourceUrl: "https://www.roshd.ir/riazi/Content/کتاب-ریاضیات-گسسته-پایه-دوازدهم"
  }
} as const;

type Item = {
  id: string; subject: keyof typeof books; chapter: string; topic: string;
  prompt: string; options: [string, string, string, string]; answer: number;
  explanation: string; difficulty: "آسان" | "متوسط" | "سخت";
};

const items: Item[] = [
  // حسابان — تابع
  {id:"g12-math-calculus-function-01",subject:"حسابان",chapter:"تابع",topic:"انتقال نمودار",prompt:"اگر نمودار y=f(x) را ۳ واحد به بالا و ۲ واحد به راست منتقل کنیم، معادله نمودار جدید کدام است؟",options:["y=f(x+2)+3","y=f(x−2)+3","y=f(x+2)−3","y=f(x−3)+2"],answer:1,difficulty:"آسان",explanation:"انتقال ۲ واحد به راست با جایگزینی x−۲ و انتقال ۳ واحد به بالا با افزودن ۳ انجام می‌شود."},
  {id:"g12-math-calculus-function-02",subject:"حسابان",chapter:"تابع",topic:"تابع درجه سوم",prompt:"اگر f(x)=x³−4x باشد، مقدار f(2) کدام است؟",options:["۰","۴","۸","۱۶"],answer:0,difficulty:"آسان",explanation:"f(۲)=۸−۸=۰."},
  {id:"g12-math-calculus-function-03",subject:"حسابان",chapter:"تابع",topic:"یکنوایی تابع",prompt:"تابع f(x)=x³ روی مجموعه اعداد حقیقی چه وضعیتی از نظر یکنوایی دارد؟",options:["اکیداً صعودی است","اکیداً نزولی است","ابتدا صعودی و سپس نزولی است","هیچ‌کدام"],answer:0,difficulty:"آسان",explanation:"برای x₁<x₂ داریم x₁³<x₂³؛ پس تابع در کل دامنه اکیداً صعودی است."},
  {id:"g12-math-calculus-function-04",subject:"حسابان",chapter:"تابع",topic:"باقی‌مانده تقسیم چندجمله‌ای",prompt:"باقی‌مانده تقسیم P(x)=x²+3x+5 بر x−2 کدام است؟",options:["۹","۱۰","۱۳","۱۵"],answer:3,difficulty:"متوسط",explanation:"طبق قضیه باقی‌مانده، باقی‌مانده برابر P(۲) است: P(۲)=۲²+۳×۲+۵=۴+۶+۵=۱۵. عدد ۱۵ در گزینه چهارم قرار دارد؛ پس کلید پاسخ ۳ (اندیس صفرمبنا) درست است."},
  {id:"g12-math-calculus-function-05",subject:"حسابان",chapter:"تابع",topic:"بخش‌پذیری چندجمله‌ای",prompt:"برای آنکه x−3 مقسوم‌علیه P(x)=x²+kx−6 باشد، k چند است؟",options:["−۱","۱","−۳","۳"],answer:0,difficulty:"متوسط",explanation:"باید P(۳)=۹+۳k−۶=۰ باشد؛ پس ۳k=−۳ و k=−۱."},
  // حسابان — مثلثات
  {id:"g12-math-calculus-trig-01",subject:"حسابان",chapter:"مثلثات",topic:"دوره تناوب",prompt:"دوره تناوب تابع f(x)=cos(4x) کدام است؟",options:["۲π","π","π/۲","π/۴"],answer:2,difficulty:"آسان",explanation:"دوره تناوب تابع cos(bx) برابر ۲π/|b| است؛ بنابراین برای b=۴، دوره تناوب π/۲ می‌شود."},
  {id:"g12-math-calculus-trig-02",subject:"حسابان",chapter:"مثلثات",topic:"دوره تناوب تانژانت",prompt:"دوره تناوب تابع tan(2x) کدام است؟",options:["π","π/۲","۲π","۲π/۳"],answer:1,difficulty:"آسان",explanation:"دوره تناوب تانژانت π/|b| است؛ برای b=۲ برابر π/۲ می‌شود."},
  {id:"g12-math-calculus-trig-03",subject:"حسابان",chapter:"مثلثات",topic:"معادله مثلثاتی",prompt:"جواب‌های sin x=۱/۲ در بازه [۰،۲π) کدام‌اند؟",options:["π/۶ و ۵π/۶","π/۳ و ۲π/۳","π/۶ و ۷π/۶","۵π/۶ و ۱۱π/۶"],answer:0,difficulty:"آسان",explanation:"سینوس در ربع اول و دوم مثبت است و زاویه مرجع π/۶ است."},
  {id:"g12-math-calculus-trig-04",subject:"حسابان",chapter:"مثلثات",topic:"اتحاد مثلثاتی",prompt:"اگر sin θ=۳/۵ و θ زاویه‌ای در ربع اول باشد، cos θ کدام است؟",options:["۲/۵","۳/۵","۴/۵","۵/۴"],answer:2,difficulty:"متوسط",explanation:"از sin²θ+cos²θ=۱ و مثبت بودن کسینوس در ربع اول، cosθ=۴/۵ به دست می‌آید."},
  {id:"g12-math-calculus-trig-05",subject:"حسابان",chapter:"مثلثات",topic:"معادله تانژانت",prompt:"جواب‌های tan x=−۱ در بازه [۰،۲π) کدام‌اند؟",options:["π/۴ و ۵π/۴","۳π/۴ و ۷π/۴","π/۴ و ۷π/۴","۳π/۴ و ۵π/۴"],answer:1,difficulty:"متوسط",explanation:"تانژانت در ربع دوم و چهارم منفی است؛ زاویه مرجع π/۴ است."},
  // حسابان — حدهای نامتناهی و حد در بی‌نهایت
  {id:"g12-math-calculus-limit-01",subject:"حسابان",chapter:"حدهای نامتناهی و حد در بی‌نهایت",topic:"حد در بی‌نهایت",prompt:"مقدار lim(x→∞)(4x²−1)/(2x²+3) کدام است؟",options:["۰","۲","۴","∞"],answer:1,difficulty:"آسان",explanation:"درجه صورت و مخرج برابر است؛ حد نسبت ضرایب جملات پیشرو، یعنی ۴/۲=۲ است."},
  {id:"g12-math-calculus-limit-02",subject:"حسابان",chapter:"حدهای نامتناهی و حد در بی‌نهایت",topic:"حد تابع گویا",prompt:"مقدار lim(x→∞)(5x+2)/(x²+1) کدام است؟",options:["۰","۱","۵","∞"],answer:0,difficulty:"آسان",explanation:"درجه مخرج بیشتر از درجه صورت است؛ حد برابر صفر می‌شود."},
  {id:"g12-math-calculus-limit-03",subject:"حسابان",chapter:"حدهای نامتناهی و حد در بی‌نهایت",topic:"حد یک‌طرفه",prompt:"مقدار lim(x→2⁻) 1/(x−2) کدام است؟",options:["+∞","−∞","۰","۱"],answer:1,difficulty:"متوسط",explanation:"از سمت چپ، x−۲ منفی و به صفر نزدیک می‌شود؛ پس کسر به منفی بی‌نهایت میل می‌کند."},
  {id:"g12-math-calculus-limit-04",subject:"حسابان",chapter:"حدهای نامتناهی و حد در بی‌نهایت",topic:"حد رادیکالی",prompt:"مقدار lim(x→∞)(√(x²+4x)−x) کدام است؟",options:["۰","۱","۲","۴"],answer:2,difficulty:"متوسط",explanation:"با مزدوج‌سازی، عبارت برابر ۴x/(√(x²+۴x)+x) است؛ حد برابر ۲ می‌شود."},
  {id:"g12-math-calculus-limit-05",subject:"حسابان",chapter:"حدهای نامتناهی و حد در بی‌نهایت",topic:"حد نامتناهی",prompt:"مقدار lim(x→3⁺) 2/(x−3) کدام است؟",options:["+∞","−∞","۰","۲"],answer:0,difficulty:"آسان",explanation:"مخرج از سمت راست مثبت و بسیار کوچک است؛ بنابراین کسر به مثبت بی‌نهایت میل می‌کند."},
  // حسابان — مشتق
  {id:"g12-math-calculus-derivative-01",subject:"حسابان",chapter:"مشتق",topic:"مشتق چندجمله‌ای",prompt:"اگر f(x)=x³−2x²+4 باشد، f′(2) کدام است؟",options:["۰","۲","۴","۸"],answer:2,difficulty:"آسان",explanation:"f′(x)=۳x²−۴x؛ در x=۲ مقدار ۱۲−۸=۴ است؛ پاسخ ۴ است."},
  {id:"g12-math-calculus-derivative-02",subject:"حسابان",chapter:"مشتق",topic:"قاعده زنجیره‌ای",prompt:"اگر f(x)=(3x+1)² باشد، f′(1) کدام است؟",options:["۱۲","۱۸","۲۴","۳۰"],answer:2,difficulty:"متوسط",explanation:"f′(x)=۶(۳x+۱)؛ در x=۱ برابر ۲۴ است."},
  {id:"g12-math-calculus-derivative-03",subject:"حسابان",chapter:"مشتق",topic:"مشتق از تعریف",prompt:"مقدار lim(h→0)(((2+h)²−4)/h) کدام است؟",options:["۲","۴","۶","۸"],answer:1,difficulty:"آسان",explanation:"صورت به ۴h+h² تبدیل می‌شود؛ پس حد ۴ است."},
  {id:"g12-math-calculus-derivative-04",subject:"حسابان",chapter:"مشتق",topic:"مشتق‌پذیری قدرمطلق",prompt:"تابع f(x)=|x−1| در x=1 چه وضعیتی دارد؟",options:["پیوسته و مشتق‌پذیر است","پیوسته است اما مشتق‌پذیر نیست","ناپیوسته است","نه پیوسته است و نه مشتق‌پذیر"],answer:1,difficulty:"متوسط",explanation:"تابع قدرمطلق در نقطه رأس پیوسته است اما مشتق‌های یک‌طرفه برابر نیستند."},
  {id:"g12-math-calculus-derivative-05",subject:"حسابان",chapter:"مشتق",topic:"آهنگ لحظه‌ای تغییر",prompt:"اگر s(t)=t²+3t باشد، سرعت لحظه‌ای در t=2 چند است؟",options:["۵","۶","۷","۸"],answer:2,difficulty:"آسان",explanation:"سرعت مشتق مکان است: s′(t)=۲t+۳؛ در t=۲ برابر ۷ است."},
  // حسابان — کاربردهای مشتق
  {id:"g12-math-calculus-app-01",subject:"حسابان",chapter:"کاربردهای مشتق",topic:"کمینه تابع",prompt:"کمترین مقدار f(x)=x²−6x+11 کدام است؟",options:["۱","۲","۳","۵"],answer:1,difficulty:"آسان",explanation:"با کامل کردن مربع f(x)=(x−۳)²+۲؛ کمینه برابر ۲ است."},
  {id:"g12-math-calculus-app-02",subject:"حسابان",chapter:"کاربردهای مشتق",topic:"بیشینه تابع",prompt:"بیشترین مقدار f(x)=−x²+4x+1 کدام است؟",options:["۳","۴","۵","۶"],answer:2,difficulty:"آسان",explanation:"f(x)=−(x−۲)²+۵؛ بیشینه برابر ۵ است."},
  {id:"g12-math-calculus-app-03",subject:"حسابان",chapter:"کاربردهای مشتق",topic:"بازه یکنوایی",prompt:"تابع f(x)=x²−4x در کدام بازه اکیداً نزولی است؟",options:["(−∞،۲)","(۲،∞)","تمام اعداد حقیقی","(۰،∞)"],answer:0,difficulty:"متوسط",explanation:"مشتق ۲x−۴ است و برای x<۲ منفی می‌شود."},
  {id:"g12-math-calculus-app-04",subject:"حسابان",chapter:"کاربردهای مشتق",topic:"نقطه عطف",prompt:"برای تابع f(x)=x³، نقطه عطف کدام است؟",options:["(−۱،−۱)","(۰،۰)","(۱،۱)","وجود ندارد"],answer:1,difficulty:"متوسط",explanation:"مشتق دوم ۶x است و در x=۰ علامت عوض می‌کند؛ بنابراین نقطه عطف (۰،۰) است."},
  {id:"g12-math-calculus-app-05",subject:"حسابان",chapter:"کاربردهای مشتق",topic:"بهینه‌سازی",prompt:"محیط مستطیلی ۲۴ متر است. بیشترین مساحت ممکن آن چقدر است؟",options:["۳۰","۳۲","۳۶","۴۰"],answer:2,difficulty:"متوسط",explanation:"با محیط ۲۴، مجموع دو ضلع مجاور ۱۲ است؛ حاصل‌ضرب در حالت برابر بودن ضلع‌ها بیشینه و برابر ۶×۶=۳۶ است."},
  // هندسه — ماتریس و کاربردها
  {id:"g12-math-geometry-matrix-01",subject:"هندسه",chapter:"ماتریس و کاربردها",topic:"جمع ماتریس‌ها",prompt:"اگر A=[[1,2],[3,4]] و B=[[2,0],[1,−1]] باشد، درایه سطر اول و ستون دوم A+B کدام است؟",options:["۰","۱","۲","۳"],answer:2,difficulty:"آسان",explanation:"درایه موردنظر برابر ۲+۰=۲ است."},
  {id:"g12-math-geometry-matrix-02",subject:"هندسه",chapter:"ماتریس و کاربردها",topic:"ضرب عدد در ماتریس",prompt:"اگر A=[[2,−1],[0,3]] باشد، درایه سطر دوم و ستون دوم ماتریس ۲A کدام است؟",options:["۳","۴","۶","۹"],answer:2,difficulty:"آسان",explanation:"درایه متناظر ۳ است و در ۲ ضرب می‌شود؛ حاصل ۶ است."},
  {id:"g12-math-geometry-matrix-03",subject:"هندسه",chapter:"ماتریس و کاربردها",topic:"دترمینان ماتریس",prompt:"دترمینان ماتریس [[1,2],[3,5]] کدام است؟",options:["−۱","۱","۵","۱۱"],answer:0,difficulty:"آسان",explanation:"برای ماتریس ۲×۲، دترمینان برابر حاصل‌ضرب قطر اصلی منهای حاصل‌ضرب قطر فرعی است: ۱×۵−۲×۳=۵−۶=−۱؛ پس گزینه اول درست است."},
  {id:"g12-math-geometry-matrix-04",subject:"هندسه",chapter:"ماتریس و کاربردها",topic:"محاسبه وارون ماتریس",prompt:"وارون ماتریس [[۱،۲]،[۰،۱]] کدام است؟",options:["[[۱،−۲]،[۰،۱]]","[[۱،۲]،[۰،۱]]","[[۰،۱]،[۱،−۲]]","[[۱،۰]،[۲،۱]]"],answer:0,difficulty:"متوسط",explanation:"ماتریس [[۱،۲]،[۰،۱]] وارون [[۱،−۲]،[۰،۱]] دارد؛ حاصل‌ضرب این دو ماتریس ماتریس همانی است."},
  {id:"g12-math-geometry-matrix-05",subject:"هندسه",chapter:"ماتریس و کاربردها",topic:"ضرب ماتریس‌ها",prompt:"اگر A=[[1,2],[0,1]] و B=[[1,0],[3,1]] باشد، درایه سطر اول و ستون اول AB کدام است؟",options:["۵","۶","۷","۸"],answer:2,difficulty:"متوسط",explanation:"ضرب سطر اول A در ستون اول B برابر ۱×۱+۲×۳=۷ است؛ گزینه سوم درست است."},
  // هندسه — مقاطع مخروطی
  {id:"g12-math-geometry-conics-01",subject:"هندسه",chapter:"آشنایی با مقاطع مخروطی",topic:"معادله دایره",prompt:"مرکز دایره (۲،−۱) و شعاع آن ۳ است. معادله دایره کدام است؟",options:["(x−۲)²+(y+۱)²=۹","(x+۲)²+(y−۱)²=۹","(x−۲)²+(y+۱)²=۳","(x+۲)²+(y−۱)²=۳"],answer:0,difficulty:"آسان",explanation:"فرم استاندارد دایره با مرکز (a,b) و شعاع r برابر (x−a)²+(y−b)²=r² است."},
  {id:"g12-math-geometry-conics-02",subject:"هندسه",chapter:"آشنایی با مقاطع مخروطی",topic:"مرکز و شعاع دایره",prompt:"مرکز دایره x²+y²−4x+6y−12=0 کدام است؟",options:["(۲،−۳)","(−۲،۳)","(۴،−۶)","(−۴،۶)"],answer:0,difficulty:"متوسط",explanation:"با کامل کردن مربع‌ها، (x−۲)²+(y+۳)²=۲۵؛ مرکز (۲،−۳) است."},
  {id:"g12-math-geometry-conics-03",subject:"هندسه",chapter:"آشنایی با مقاطع مخروطی",topic:"کانون‌های بیضی",prompt:"کانون‌های بیضی x²/25+y²/9=1 کدام‌اند؟",options:["(±۴،۰)","(۰،±۴)","(±۵،۰)","(۰،±۳)"],answer:0,difficulty:"متوسط",explanation:"a=۵ و b=۳؛ بنابراین c²=a²−b²=۱۶ و کانون‌ها (±۴،۰) هستند."},
  {id:"g12-math-geometry-conics-04",subject:"هندسه",chapter:"آشنایی با مقاطع مخروطی",topic:"سهمی",prompt:"کانون سهمی y²=8x کدام است؟",options:["(۱،۰)","(۲،۰)","(۰،۲)","(۴،۰)"],answer:1,difficulty:"متوسط",explanation:"در فرم y²=4px داریم ۴p=۸، پس p=۲ و کانون (۲،۰) است."},
  {id:"g12-math-geometry-conics-05",subject:"هندسه",chapter:"آشنایی با مقاطع مخروطی",topic:"مماس بر دایره",prompt:"فاصله مرکز دایره از یک خط برابر شعاع دایره است. خط چه وضعیتی دارد؟",options:["قاطع است","مماس است","خارج از دایره است","از مرکز می‌گذرد"],answer:1,difficulty:"آسان",explanation:"هرگاه فاصله مرکز از خط با شعاع برابر باشد، خط بر دایره مماس است."},
  // هندسه — بردارها
  {id:"g12-math-geometry-vectors-01",subject:"هندسه",chapter:"بردارها",topic:"جمع بردارها",prompt:"اگر a=(۲،۱،۰) و b=(۱،−۱،۳) باشد، a+b کدام است؟",options:["(۳،۰،۳)","(۱،۲،۳)","(۳،۲،۳)","(۲،۰،۳)"],answer:0,difficulty:"آسان",explanation:"مولفه‌های متناظر جمع می‌شوند: (۲+۱،۱−۱،۰+۳)=(۳،۰،۳)."},
  {id:"g12-math-geometry-vectors-02",subject:"هندسه",chapter:"بردارها",topic:"اندازه بردار",prompt:"اندازه بردار v=(۲،−۳،۶) کدام است؟",options:["۵","۶","۷","۹"],answer:2,difficulty:"آسان",explanation:"اندازه برابر √(۴+۹+۳۶)=√۴۹=۷ است."},
  {id:"g12-math-geometry-vectors-03",subject:"هندسه",chapter:"بردارها",topic:"ضرب داخلی",prompt:"ضرب داخلی بردارهای a=(۱،۲،−۱) و b=(۲،۰،۳) کدام است؟",options:["−۱","۰","۱","۵"],answer:0,difficulty:"متوسط",explanation:"۱×۲+۲×۰+(−۱)×۳=−۱."},
  {id:"g12-math-geometry-vectors-04",subject:"هندسه",chapter:"بردارها",topic:"عمود بودن بردارها",prompt:"اگر دو بردار ناصفر بر هم عمود باشند، ضرب داخلی آن‌ها چه مقدار است؟",options:["−۱","۰","۱","بستگی به اندازه دارد"],answer:1,difficulty:"آسان",explanation:"شرط عمود بودن دو بردار ناصفر صفر بودن ضرب داخلی آن‌هاست."},
  {id:"g12-math-geometry-vectors-05",subject:"هندسه",chapter:"بردارها",topic:"ضرب خارجی",prompt:"اندازه ضرب خارجی دو بردار با اندازه‌های ۲ و ۳ و زاویه ۹۰ درجه بین آن‌ها چقدر است؟",options:["۳","۵","۶","۹"],answer:2,difficulty:"متوسط",explanation:"اندازه ضرب خارجی برابر |a||b|sinθ=۲×۳×۱=۶ است."},
  // گسسته — نظریه اعداد
  {id:"g12-math-discrete-number-01",subject:"ریاضیات گسسته",chapter:"آشنایی با نظریه اعداد",topic:"بخش‌پذیری",prompt:"باقی‌مانده تقسیم ۲ به توان ۵ بر ۳ کدام است؟",options:["۰","۱","۲","۳"],answer:2,difficulty:"آسان",explanation:"۲ به توان ۵ برابر ۳۲ است و باقی‌مانده تقسیم ۳۲ بر ۳ برابر ۲ است."},
  {id:"g12-math-discrete-number-02",subject:"ریاضیات گسسته",chapter:"آشنایی با نظریه اعداد",topic:"ب.م.م",prompt:"بزرگ‌ترین مقسوم‌علیه مشترک ۸۴ و ۱۲۶ کدام است؟",options:["۱۴","۲۱","۲۸","۴۲"],answer:3,difficulty:"آسان",explanation:"با الگوریتم اقلیدس: ۱۲۶=۸۴×۱+۴۲ و ۸۴=۴۲×۲+۰؛ بنابراین ب.م.مِ ۸۴ و ۱۲۶ برابر ۴۲ است."},
  {id:"g12-math-discrete-number-03",subject:"ریاضیات گسسته",chapter:"آشنایی با نظریه اعداد",topic:"باقی‌مانده تقسیم",prompt:"باقی‌مانده تقسیم ۴۷ بر ۶ کدام است؟",options:["۳","۴","۵","۶"],answer:2,difficulty:"آسان",explanation:"۴۷=۶×۷+۵؛ پس باقی‌مانده ۵ است."},
  {id:"g12-math-discrete-number-04",subject:"ریاضیات گسسته",chapter:"آشنایی با نظریه اعداد",topic:"اعداد اول",prompt:"کوچک‌ترین عدد اول بزرگ‌تر از ۳۵ کدام است؟",options:["۳۱","۳۳","۳۷","۳۹"],answer:2,difficulty:"آسان",explanation:"۳۷ بر هیچ‌یک از اعداد اول کوچک‌تر یا مساوی √۳۷ بخش‌پذیر نیست و ۳۶ نیز مرکب است؛ بنابراین ۳۷ کوچک‌ترین عدد اول بزرگ‌تر از ۳۵ است."},
  {id:"g12-math-discrete-number-05",subject:"ریاضیات گسسته",chapter:"آشنایی با نظریه اعداد",topic:"هم‌نهشتی در اعداد صحیح",prompt:"اگر a≡2 (mod 5) و b≡4 (mod 5)، باقی‌مانده a+b در پیمانه ۵ کدام است؟",options:["۰","۱","۲","۳"],answer:1,difficulty:"متوسط",explanation:"a+b≡۲+۴≡۶≡۱ (mod ۵)؛ پاسخ درست ۱ است."},
  // گسسته — گراف و مدل‌سازی
  {id:"g12-math-discrete-graph-01",subject:"ریاضیات گسسته",chapter:"گراف و مدل‌سازی",topic:"درجه رأس",prompt:"در یک گراف ساده با ۵ رأس، مجموع درجه‌های رأس‌ها چند است اگر ۶ یال داشته باشد؟",options:["۶","۱۰","۱۲","۱۵"],answer:2,difficulty:"آسان",explanation:"طبق قضیه دست‌دهی، مجموع درجه‌ها دو برابر تعداد یال‌ها، یعنی ۱۲ است."},
  {id:"g12-math-discrete-graph-02",subject:"ریاضیات گسسته",chapter:"گراف و مدل‌سازی",topic:"گراف کامل",prompt:"تعداد یال‌های گراف کامل با ۵ رأس چقدر است؟",options:["۵","۸","۱۰","۱۵"],answer:2,difficulty:"آسان",explanation:"تعداد یال‌های گراف کامل K₅ برابر ۵×۴÷۲=۱۰ است."},
  {id:"g12-math-discrete-graph-03",subject:"ریاضیات گسسته",chapter:"گراف و مدل‌سازی",topic:"مسیر در گراف",prompt:"در یک مسیر ساده با ۶ رأس، چند یال وجود دارد؟",options:["۴","۵","۶","۷"],answer:1,difficulty:"آسان",explanation:"مسیر ساده با n رأس دارای n−۱ یال است؛ پس ۵ یال دارد."},
  {id:"g12-math-discrete-graph-04",subject:"ریاضیات گسسته",chapter:"گراف و مدل‌سازی",topic:"درخت",prompt:"یک درخت همبند با ۸ رأس چند یال دارد؟",options:["۶","۷","۸","۹"],answer:1,difficulty:"آسان",explanation:"هر درخت با n رأس دقیقاً n−۱ یال دارد؛ بنابراین ۷ یال."},
  {id:"g12-math-discrete-graph-05",subject:"ریاضیات گسسته",chapter:"گراف و مدل‌سازی",topic:"مجموع درجات",prompt:"گرافی ۴ یال دارد. مجموع درجه‌های همه رأس‌های آن چند است؟",options:["۴","۶","۸","۱۶"],answer:2,difficulty:"آسان",explanation:"هر یال دو سر دارد و در مجموع درجات دو بار شمرده می‌شود؛ پس ۲×۴=۸."},
  // گسسته — ترکیبیات
  {id:"g12-math-discrete-comb-01",subject:"ریاضیات گسسته",chapter:"ترکیبیات (شمارش)",topic:"اصل ضرب",prompt:"اگر ۳ پیراهن و ۴ شلوار متفاوت داشته باشیم، چند پوشش شامل یک پیراهن و یک شلوار می‌توان ساخت؟",options:["۷","۱۲","۱۴","۲۴"],answer:1,difficulty:"آسان",explanation:"طبق اصل ضرب، ۳×۴=۱۲ انتخاب وجود دارد."},
  {id:"g12-math-discrete-comb-02",subject:"ریاضیات گسسته",chapter:"ترکیبیات (شمارش)",topic:"جایگشت",prompt:"چند آرایش متفاوت برای ۴ کتاب متمایز در یک ردیف وجود دارد؟",options:["۸","۱۲","۱۶","۲۴"],answer:3,difficulty:"آسان",explanation:"تعداد جایگشت چهار شیء متمایز ۴!=۲۴ است."},
  {id:"g12-math-discrete-comb-03",subject:"ریاضیات گسسته",chapter:"ترکیبیات (شمارش)",topic:"ترکیب",prompt:"از میان ۵ نفر، چند گروه ۲ نفره متفاوت می‌توان انتخاب کرد؟",options:["۵","۸","۱۰","۲۰"],answer:2,difficulty:"آسان",explanation:"تعداد انتخاب برابر C(۵،۲)=۵×۴÷۲=۱۰ است."},
  {id:"g12-math-discrete-comb-04",subject:"ریاضیات گسسته",chapter:"ترکیبیات (شمارش)",topic:"شمارش با ترتیب",prompt:"با ارقام ۱،۲،۳،۴ چند عدد سه‌رقمی بدون تکرار می‌توان ساخت؟",options:["۱۲","۱۸","۲۴","۶۴"],answer:2,difficulty:"متوسط",explanation:"برای صدگان ۴، دهگان ۳ و یکان ۲ انتخاب داریم؛ ۴×۳×۲=۲۴."},
  {id:"g12-math-discrete-comb-05",subject:"ریاضیات گسسته",chapter:"ترکیبیات (شمارش)",topic:"متمم در شمارش",prompt:"از ۶ عضو، چند زیرمجموعه دو عضوی می‌توان انتخاب کرد؟",options:["۱۲","۱۵","۲۰","۳۰"],answer:1,difficulty:"آسان",explanation:"تعداد زیرمجموعه‌های دو عضوی برابر C(۶،۲)=۱۵ است."}
];

export const verifiedGrade12MathTrackGapFill: ExamQuestion[] = items.map(({ answer, ...item }) => {
  const source = books[item.subject];
  return {
    ...item,
    correctIndex: answer,
    grade: "دوازدهم",
    track: "ریاضی",
    sourceStatus: "curriculum-verified",
    sourceTitle: source.sourceTitle,
    sourceUrl: source.sourceUrl,
    sourceYear: "۱۴۰۵–۱۴۰۶",
    verifiedAt,
    reviewerNote: "سؤال تألیفی و مستقل بر پایه سرفصل‌های کتاب رسمی پایه دوازدهم رشته ریاضی؛ کلید و استدلال پاسخ بازبینی شده است و سؤال به آزمون رسمی نسبت داده نمی‌شود."
  };
});
