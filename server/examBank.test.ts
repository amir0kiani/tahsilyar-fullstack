import { describe, expect, it } from "vitest";
import { isGrade12AssessmentQuestionEligible } from "./grade12AssessmentEligibility";
import { verifiedGrade12HealthLessons9to14 } from "./verifiedGrade12HealthLessons9to14";
import { verifiedGrade12SharedEnglishVision3 } from "./verifiedGrade12SharedEnglishVision3";
import { verifiedGrade12MathScienceDini } from "./verifiedGrade12MathScienceDini";
import { verifiedGrade12MathScienceHoviat } from "./verifiedGrade12MathScienceHoviat";
import { verifiedGrade12MathScienceArabic } from "./verifiedGrade12MathScienceArabic";
import { verifiedGrade12PhysicsChapterFill } from "./verifiedGrade12PhysicsChapterFill";
import { verifiedGrade12HealthLessons2to8 } from "./verifiedGrade12HealthLessons2to8";
import { verifiedGrade12HealthLesson1 } from "./verifiedGrade12HealthLesson1";
import { verifiedGrade12BiologyChapter4 } from "./verifiedGrade12BiologyChapter4";
import { verifiedGrade12BiologyChapters1to3and5to8 } from "./verifiedGrade12BiologyChapters1to3and5to8";
import { verifiedHumanitiesArabic12Batch1 } from "./verifiedHumanitiesArabic12Batch1";
import { verifiedHumanitiesDini12Lesson1 } from "./verifiedHumanitiesDini12Lesson1";
import { verifiedHumanitiesDini12Lesson2 } from "./verifiedHumanitiesDini12Lesson2";
import { verifiedHumanitiesDini12Lesson3 } from "./verifiedHumanitiesDini12Lesson3";
import { verifiedHumanitiesDini12Lessons4to13 } from "./verifiedHumanitiesDini12Lessons4to13";
import { examQuestions } from "./examBank";
import { curriculumCatalog } from "./curriculumCatalog";
import { verifiedQuestions } from "./verifiedQuestionBank";
import { verifiedGrade11DiniSharedLesson2 } from "./verifiedGrade11DiniSharedLesson2";
import { verifiedGrade11HumanitiesDiniLesson3 } from "./verifiedGrade11HumanitiesDiniLesson3";
import { verifiedGrade11HumanitiesDiniLesson8 } from "./verifiedGrade11HumanitiesDiniLesson8";
import { verifiedGrade11HumanitiesDiniLesson11 } from "./verifiedGrade11HumanitiesDiniLesson11";
import { verifiedGrade11HumanitiesDiniLesson13 } from "./verifiedGrade11HumanitiesDiniLesson13";
import { verifiedGrade11HumanitiesDiniLesson15 } from "./verifiedGrade11HumanitiesDiniLesson15";
import { verifiedGrade11HumanitiesDiniLesson17 } from "./verifiedGrade11HumanitiesDiniLesson17";
import { verifiedGrade11English2 } from "./verifiedGrade11English2";
import { verifiedGrade11PersianLesson17 } from "./verifiedGrade11PersianLesson17";
import { verifiedGrade11PersianLesson18 } from "./verifiedGrade11PersianLesson18";
import { verifiedGrade12PersianLessons1to9 } from "./verifiedGrade12PersianLessons1to9";
import { verifiedGrade12PersianLessons10to18 } from "./verifiedGrade12PersianLessons10to18";
import { buildGradeSpecificCatalog, isStudentAssessmentQuestionVisible, questionMatchesBookTrack } from "./db";
import { canonicalizeGrade11AssessmentChapter, grade11AssessmentYear, grade11DiniSharedChapters, grade11HumanitiesDiniExclusiveChapters, grade11FinalExamSubjectsByTrack, grade11EntranceExamSubjectsByTrack, isGrade11AssessmentQuestionEligible, isGrade11AssessmentSubjectEligible } from "./grade11AssessmentEligibility";

const allQuestions = [...examQuestions, ...verifiedQuestions];

describe("curriculum and assessment question bank", () => {
  it("has unique IDs and valid four-choice answer keys across all bundled questions", () => {
    expect(new Set(allQuestions.map((question) => question.id)).size).toBe(allQuestions.length);
    for (const question of allQuestions) {
      expect(question.options).toHaveLength(4);
      expect(question.correctIndex).toBeGreaterThanOrEqual(0);
      expect(question.correctIndex).toBeLessThan(4);
      expect(question.explanation.length).toBeGreaterThan(5);
      expect(question.prompt.length).toBeGreaterThan(8);
    }
  });

  it("keeps the original sample-authored bank clearly separate", () => {
    expect(examQuestions.length).toBeGreaterThanOrEqual(50);
    expect(examQuestions.every((question) => question.sourceStatus === "sample-authored")).toBe(true);
  });

  it("records traceable provenance and review state for every bundled question", () => {
    expect(verifiedQuestions.length).toBeGreaterThanOrEqual(29);
    for (const question of verifiedQuestions) {
      expect(["official-exam-adapted", "mock-exam-adapted", "reviewed", "curriculum-verified", "sample-authored", "pending-review"]).toContain(question.sourceStatus);
      expect(question.sourceTitle).toBeTruthy();
      const uploadedSource = question.sourceTitle?.includes("(فایل ارسالی کاربر)") ?? false;
      const authoredReviewed = (["reviewed", "curriculum-verified"].includes(question.sourceStatus ?? "") && (
        question.sourceTitle?.includes("تألیفی تحصیل‌یار") ||
        question.reviewerNote?.includes("سؤال تألیفی")
      )) || question.sourceStatus === "sample-authored";
      if (uploadedSource && question.sourceStatus === "pending-review") {
        expect(question.sourceQuestionNumber).toBeUndefined();
        expect(question.reviewerNote).toContain("pending-review");
      } else if (uploadedSource && question.sourceStatus === "mock-exam-adapted") {
        // User-uploaded mock-booklet items are not official finals; retain their
        // mock provenance and require a booklet reference plus independent review.
        expect(question.sourceQuestionNumber).toBeTruthy();
        expect(question.reviewerNote).toBeTruthy();
      } else if (uploadedSource && question.sourceStatus === "reviewed") {
        expect(question.sourceQuestionNumber).toBeTruthy();
        expect(question.reviewerNote).toContain("پاسخنامه");
      } else if (uploadedSource) {
        throw new Error(`Unsupported uploaded-question status: ${question.sourceStatus}`);
      } else if (authoredReviewed) {
        expect(question.reviewerNote).toContain("تألیفی");
      } else {
        expect(question.sourceUrl).toMatch(/^https:\/\//);
        expect(question.sourceYear).toBeTruthy();
      }
      expect(question.verifiedAt).toBeInstanceOf(Date);
      expect(question.reviewerNote).toBeTruthy();
    }
  });

  it("does not label rewritten practice items as verbatim official exam questions", () => {
    expect(verifiedQuestions.every((question) => question.sourceStatus !== "official-exam")).toBe(true);
    expect(verifiedQuestions.every((question) => ["official-exam-adapted", "mock-exam-adapted", "reviewed", "curriculum-verified", "sample-authored", "pending-review"].includes(question.sourceStatus ?? ""))).toBe(true);
  });

  it("maps the Grade 11 humanities climate questions to the exact Geography 2 lesson title", () => {
    const climateQuestions = verifiedQuestions.filter((question) =>
      question.grade === "یازدهم" &&
      question.track === "انسانی" &&
      question.subject === "جغرافیا" &&
      question.chapter === "نواحی آب و هوایی" &&
      question.sourceStatus === "reviewed"
    );
    expect(climateQuestions).toHaveLength(5);
    expect(verifiedQuestions.some((question) =>
      question.grade === "یازدهم" &&
      question.track === "انسانی" &&
      question.subject === "جغرافیا" &&
      ["نواحی طبیعی", "نواحی آب‌وهوایی"].includes(question.chapter)
    )).toBe(false);
  });

  it("includes five traceable Grade 11 humanities history questions adapted from the official Khordad 1404 final exam", () => {
    const questions = verifiedQuestions.filter((question) =>
      question.grade === "یازدهم" &&
      question.track === "انسانی" &&
      question.subject === "تاریخ" &&
      question.chapter === "ایران در دوران غزنوی، سلجوقی و خوارزمشاهی" &&
      question.sourceStatus === "official-exam-adapted" &&
      question.sourceTitle?.includes("خرداد ۱۴۰۴")
    );
    expect(questions).toHaveLength(5);
    for (const question of questions) {
      expect(question.sourceUrl).toBe("https://dl.novinkonkor.com/nahaye/11/ensani/1404/khordad/tarikh_2.pdf");
      expect(question.sourceYear).toBe("۱۴۰۴");
      expect(question.sourceQuestionNumber).toBeTruthy();
      expect(question.verifiedAt).toBeInstanceOf(Date);
      expect(question.reviewerNote).toBeTruthy();
    }
  });

  it("uses verified chapter maps for Grade 11 common textbooks", () => {
    const chaptersFor = (subject: string) =>
      curriculumCatalog.find((book) => book.track === "عمومی" && book.grade === "یازدهم" && book.subject === subject)?.chapters ?? [];

    expect(chaptersFor("فارسی")).toEqual([
      "نیکی", "قاضی بُست", "در امواج سند", "درس آزاد (۱)", "آغازگری تنها",
      "پروردهٔ عشق", "باران محبت", "در کوی عاشقان", "ذوق لطیف", "بانگ جرس",
      "یاران عاشق", "کاوهٔ دادخواه", "درس آزاد (۲)", "حملهٔ حیدری",
      "کبوتر طوق‌دار", "قصهٔ عینکم", "خاموشی دریا", "خوان عدل",
    ]);
    expect(curriculumCatalog.find((book) => book.track === "عمومی" && book.grade === "یازدهم" && book.subject === "فارسی")?.sections).toHaveLength(8);
    expect(chaptersFor("نگارش")).toHaveLength(6);
    expect(chaptersFor("زبان انگلیسی")).toEqual(["Understanding People", "A Healthy Lifestyle", "Art and Culture"]);
    expect(chaptersFor("کتاب کار انگلیسی")).toEqual(["Understanding People", "A Healthy Lifestyle", "Art and Culture"]);
    expect(chaptersFor("هنر")).toEqual([
      "مطالعۀ مفهوم زیبایی و هنر", "خلاقیت هنری", "تحلیل آثار هنری", "هنر، میراث فرهنگی و سبک زندگی",
    ]);
    expect(curriculumCatalog.find((book) => book.track === "عمومی" && book.grade === "یازدهم" && book.subject === "کتاب کار انگلیسی")?.bookCode).toBe("111231");
    expect(chaptersFor("انسان و محیط زیست")).toHaveLength(7);
    for (const subject of ["فارسی", "نگارش", "زبان انگلیسی", "کتاب کار انگلیسی", "هنر", "انسان و محیط زیست"]) {
      expect(chaptersFor(subject)).not.toContain("کل کتاب");
    }
  });

  it("maps all 18 Grade 12 Persian lessons and adds five reviewed questions for each assessable lesson in the first half", () => {
    const book = curriculumCatalog.find((item) =>
      item.track === "عمومی" && item.grade === "دوازدهم" && item.subject === "فارسی"
    );
    expect(book?.bookCode).toBe("112201");
    expect(book?.chapters).toEqual([
      "شکر نعمت", "مست و هشیار", "آزادی", "درس آزاد (۱)", "دماوندیه",
      "نی‌نامه", "در حقیقت عشق", "از پاریز تا پاریس", "کویر",
      "فصل شکوفایی", "آن شب عزیز", "گذر سیاوش از آتش", "خوان هشتم",
      "سی مرغ و سیمرغ", "درس آزاد (۲)", "کباب غاز", "خندهٔ تو", "عشق جاودانی",
    ]);
    expect(book?.sections).toHaveLength(8);
    expect(book?.assessmentExcludedChapters).toEqual(["درس آزاد (۱)", "درس آزاد (۲)"]);
    expect(verifiedGrade12PersianLessons1to9).toHaveLength(40);
    expect(new Set(verifiedGrade12PersianLessons1to9.map((question) => question.id)).size).toBe(40);

    const expected = [
      "شکر نعمت", "مست و هشیار", "آزادی", "دماوندیه",
      "نی‌نامه", "در حقیقت عشق", "از پاریز تا پاریس", "کویر",
    ];
    for (const chapter of expected) {
      const matching = verifiedQuestions.filter((question) =>
        question.grade === "دوازدهم" && question.track === "عمومی" &&
        question.subject === "فارسی" && question.chapter === chapter
      );
      expect(matching, chapter).toHaveLength(5);
      expect(matching.every((question) =>
        question.sourceStatus === "curriculum-verified" &&
        question.sourceUrl === "https://dl.daneshchi.ir/file/chap-school/Farsi-12_Daneshchi.iR.pdf" &&
        question.sourceTitle === "فارسی (۳) ـ پایه دوازدهم، کد ۱۱۲۲۰۱، چاپ هشتم ۱۴۰۴، سازمان پژوهش و برنامه‌ریزی آموزشی" &&
        question.sourceYear === "۱۴۰۴" &&
        question.reviewerNote?.includes("صفحه")
      )).toBe(true);
    }
    expect(verifiedQuestions.some((question) =>
      question.grade === "دوازدهم" && question.subject === "فارسی" &&
      ["درس آزاد (۱)", "درس آزاد (۲)"].includes(question.chapter)
    )).toBe(false);
    expect(verifiedGrade12PersianLessons1to9.every((question) =>
      question.grade === "دوازدهم" && question.track === "عمومی" &&
      question.subject === "فارسی" && question.options.length === 4 &&
      question.correctIndex >= 0 && question.correctIndex < 4
    )).toBe(true);
  });


  it("adds five verified questions for every assessable Grade 12 Persian lesson in the second half", () => {
    expect(verifiedGrade12PersianLessons10to18).toHaveLength(40);
    expect(new Set(verifiedGrade12PersianLessons10to18.map((question) => question.id)).size).toBe(40);

    const expected = [
      "فصل شکوفایی", "آن شب عزیز", "گذر سیاوش از آتش", "خوان هشتم",
      "سی مرغ و سیمرغ", "کباب غاز", "خندهٔ تو", "عشق جاودانی",
    ];
    for (const chapter of expected) {
      const matching = verifiedQuestions.filter((question) =>
        question.grade === "دوازدهم" && question.track === "عمومی" &&
        question.subject === "فارسی" && question.chapter === chapter
      );
      expect(matching, chapter).toHaveLength(5);
      expect(matching.every((question) =>
        question.sourceStatus === "curriculum-verified" &&
        question.sourceUrl === "https://dl.daneshchi.ir/file/chap-school/Farsi-12_Daneshchi.iR.pdf" &&
        question.sourceTitle === "فارسی (۳) ـ پایه دوازدهم، کد ۱۱۲۲۰۱، چاپ هشتم ۱۴۰۴، سازمان پژوهش و برنامه‌ریزی آموزشی" &&
        question.sourceYear === "۱۴۰۴" &&
        question.reviewerNote?.includes("صفحه چاپی")
      )).toBe(true);
    }
    expect(verifiedQuestions.some((question) =>
      question.grade === "دوازدهم" && question.subject === "فارسی" &&
      question.chapter === "درس آزاد (۲)"
    )).toBe(false);
    expect(verifiedGrade12PersianLessons10to18.every((question) =>
      question.grade === "دوازدهم" && question.track === "عمومی" &&
      question.subject === "فارسی" && question.options.length === 4 &&
      question.correctIndex >= 0 && question.correctIndex < 4
    )).toBe(true);
  });

  it("uses only Grade 11 subjects listed in the official 1406 final-exam or entrance-exam sources", () => {
    expect(grade11AssessmentYear).toBe("۱۴۰۶");
    expect(grade11FinalExamSubjectsByTrack["انسانی"]).toEqual([
      "فارسی", "زبان انگلیسی", "دین و زندگی", "عربی", "تاریخ", "جامعه‌شناسی",
    ]);
    expect(grade11FinalExamSubjectsByTrack["ریاضی"]).toEqual([
      "فارسی", "زبان انگلیسی", "دین و زندگی", "عربی", "هندسه", "فیزیک",
    ]);
    expect(grade11FinalExamSubjectsByTrack["تجربی"]).toEqual([
      "فارسی", "زبان انگلیسی", "دین و زندگی", "عربی", "زیست‌شناسی", "شیمی",
    ]);
    expect(grade11EntranceExamSubjectsByTrack["انسانی"]).toContain("روان‌شناسی");
    expect(grade11EntranceExamSubjectsByTrack["انسانی"]).toContain("جغرافیا");
    expect(grade11EntranceExamSubjectsByTrack["ریاضی"]).toEqual([
      "هندسه", "آمار و احتمال", "حسابان", "فیزیک", "شیمی",
    ]);
    expect(grade11EntranceExamSubjectsByTrack["تجربی"]).toEqual([
      "زمین‌شناسی", "ریاضی", "زیست‌شناسی", "فیزیک", "شیمی",
    ]);

    for (const question of verifiedQuestions.filter((item) => item.grade === "یازدهم")) {
      expect(isGrade11AssessmentQuestionEligible(question)).toBe(true);
    }

    for (const [track, subject] of [
      ["عمومی", "نگارش"],
      ["عمومی", "فارسی و نگارش"],
      ["عمومی", "کتاب کار انگلیسی"],
      ["عمومی", "هنر"],
      ["عمومی", "انسان و محیط زیست"],
      ["عمومی", "عربی"],
      ["عمومی", "دین و زندگی"],
      ["ریاضی", "تاریخ معاصر ایران"],
      ["تجربی", "تاریخ معاصر ایران"],
      ["ریاضی", "زمین‌شناسی"],
      ["ریاضی", "آزمایشگاه علوم تجربی"],
      ["تجربی", "آزمایشگاه علوم تجربی"],
    ]) {
      expect(isGrade11AssessmentSubjectEligible(track, subject), `${track} / ${subject}`).toBe(false);
    }

    expect(isGrade11AssessmentSubjectEligible("عمومی", "فارسی")).toBe(true);
    expect(isGrade11AssessmentSubjectEligible("عمومی", "زبان انگلیسی")).toBe(true);
    expect(isGrade11AssessmentSubjectEligible("انسانی", "فلسفه")).toBe(true);
    expect(isGrade11AssessmentSubjectEligible("انسانی", "عربی، زبان قرآن")).toBe(true);
    expect(verifiedQuestions.find((question) => question.id === "upload-human11-arabic-fael-05")?.subject).toBe("عربی");
    expect(isGrade11AssessmentSubjectEligible("انسانی", "روان‌شناسی")).toBe(true);
    expect(isGrade11AssessmentSubjectEligible("تجربی", "زمین‌شناسی")).toBe(true);
    expect(isGrade11AssessmentSubjectEligible("ریاضی", "حسابان")).toBe(true);

    const assessmentBooks = buildGradeSpecificCatalog([]).filter((book) => book.grade === "یازدهم");
    expect(assessmentBooks.some((book) => book.subject === "نگارش")).toBe(false);
    expect(assessmentBooks.some((book) => book.subject === "کتاب کار انگلیسی")).toBe(false);
    expect(assessmentBooks.some((book) => book.subject === "هنر")).toBe(false);
    expect(assessmentBooks.some((book) => book.subject === "انسان و محیط زیست")).toBe(false);
    expect(assessmentBooks.some((book) => book.subject === "تاریخ معاصر ایران")).toBe(false);
    expect(assessmentBooks.some((book) => book.subject === "آزمایشگاه علوم تجربی")).toBe(false);
    expect(assessmentBooks.some((book) => book.track === "ریاضی" && book.subject === "زمین‌شناسی")).toBe(false);
    expect(assessmentBooks.some((book) => book.track === "تجربی" && book.subject === "زمین‌شناسی")).toBe(true);
  });

  it("includes the official Grade 11 calculus chapter map", () => {
    const book = (track: string, subject: string) =>
      curriculumCatalog.find((item) => item.grade === "یازدهم" && item.track === track && item.subject === subject);
    expect(book("ریاضی", "حسابان")?.chapters).toEqual([
      "جبر و معادله", "تابع", "توابع نمایی و لگاریتمی", "مثلثات", "حد و پیوستگی",
    ]);
  });

  it("keeps Grade 11 Arabic and Dini editions separated by track", () => {
    const book = (track: string, subject: string) =>
      curriculumCatalog.find((item) => item.grade === "یازدهم" && item.track === track && item.subject === subject);

    expect(curriculumCatalog.some((item) => item.grade === "یازدهم" && item.track === "عمومی" && ["عربی", "دین و زندگی"].includes(item.subject))).toBe(false);
    expect(book("انسانی", "عربی")?.chapters).toEqual(["مواعظ قیمة", "صناعة التلميع في الأدب الفارسي", "عجائب المخلوقات", "تأثير اللغة الفارسية على اللغة العربية", "الصدق", "ارحموا ثلاثاً", "لا تقنطوا"]);
    expect(book("انسانی", "عربی")?.bookCode).toBe("111207");
    const mathArabic = book("ریاضی", "عربی")?.chapters ?? [];
    const scienceArabic = book("تجربی", "عربی")?.chapters ?? [];
    expect(book("ریاضی", "عربی")?.bookCode).toBe("111206");
    expect(book("تجربی", "عربی")?.bookCode).toBe("111206");
    expect(mathArabic).toHaveLength(7);
    expect(scienceArabic).toEqual(mathArabic);
    expect(book("انسانی", "دین و زندگی")?.chapters).toHaveLength(18);
    const nonHumanitiesDini = ["هدایت الهی", "تداوم هدایت", "معجزه جاویدان", "مسئولیت‌های پیامبر (ص)", "امامت، تداوم رسالت", "پیشوایان اسوه", "وضعیت فرهنگی، اجتماعی و سیاسی مسلمانان، پس از رحلت رسول خدا (ص)", "احیای ارزش‌های راستین", "عصر غیبت", "مرجعیت و ولایت فقیه", "عزت نفس", "پیوند مقدس"];
    expect(book("ریاضی", "دین و زندگی")?.chapters).toEqual(nonHumanitiesDini);
    expect(book("تجربی", "دین و زندگی")?.chapters).toEqual(nonHumanitiesDini);
  });

  it("maps all uploaded Grade 11 humanities Arabic questions to the cited pages of Lesson 1", () => {
    const lessonOne = verifiedQuestions.filter((question) =>
      question.grade === "یازدهم" &&
      question.track === "انسانی" &&
      question.subject === "عربی" &&
      question.chapter === "مواعظ قیمة" &&
      question.sourceTitle?.includes("قلم‌چی ۱۵ آبان ۱۴۰۵") &&
      question.sourceQuestionNumber
    );
    expect(lessonOne).toHaveLength(10);
    expect(lessonOne.every((question) =>
      question.sourceStatus === "reviewed" &&
      question.reviewerNote?.includes("صفحات ۴ تا ۱۳ کتاب درسی")
    )).toBe(true);
  });

  it("covers all seven Grade 11 humanities Arabic lessons with five official final-exam adaptations each", () => {
    const book = curriculumCatalog.find((item) =>
      item.grade === "یازدهم" && item.track === "انسانی" && item.subject === "عربی"
    );
    expect(book?.bookCode).toBe("111207");
    const questions = verifiedQuestions.filter((question) =>
      question.grade === "یازدهم" &&
      question.track === "انسانی" &&
      question.subject === "عربی" &&
      question.sourceTitle?.includes("۲۹ تیر ۱۴۰۵")
    );
    expect(questions).toHaveLength(35);
    for (const lesson of book?.chapters ?? []) {
      expect(questions.filter((question) => question.chapter === lesson), lesson).toHaveLength(5);
    }
    expect(questions.every((question) =>
      question.sourceStatus === "official-exam-adapted" &&
      question.sourceUrl === "https://azmoon.medu.ir" &&
      question.sourceYear === "۱۴۰۵" &&
      Boolean(question.sourceQuestionNumber) &&
      question.verifiedAt instanceof Date &&
      question.reviewerNote?.includes("راهنمای نمره‌گذاری رسمی") &&
      question.options.length === 4 &&
      question.correctIndex >= 0 &&
      question.correctIndex < 4
    )).toBe(true);
  });

  it("does not bundle unverified Grade 11 math/science Arabic candidates as verified questions", () => {
    expect(verifiedQuestions.some((question) =>
      question.id.startsWith("upload-kankchi-math-science11-arabic-lesson1-")
    )).toBe(false);
    expect(verifiedQuestions.some((question) => question.subject === "عربی" && question.sourceStatus === "pending-review")).toBe(false);
  });

  it("covers all seven Grade 11 math/science Arabic lessons with five official final-exam adaptations per track", () => {
    const book = curriculumCatalog.find((item) =>
      item.grade === "یازدهم" && item.track === "ریاضی" && item.subject === "عربی"
    );
    expect(book?.bookCode).toBe("111206");
    const lessons = book?.chapters ?? [];
    for (const track of ["ریاضی", "تجربی"]) {
      const questions = verifiedQuestions.filter((question) =>
        question.grade === "یازدهم" &&
        question.track === track &&
        question.subject === "عربی" &&
        question.sourceTitle?.includes("۷ مرداد ۱۴۰۵")
      );
      expect(questions, track).toHaveLength(35);
      for (const lesson of lessons) {
        expect(questions.filter((question) => question.chapter === lesson), `${track}: ${lesson}`).toHaveLength(5);
      }
      expect(questions.every((question) =>
        question.sourceStatus === "official-exam-adapted" &&
        question.sourceUrl === "https://azmoon.medu.ir" &&
        question.sourceYear === "۱۴۰۵" &&
        Boolean(question.sourceQuestionNumber) &&
        question.verifiedAt instanceof Date &&
        question.reviewerNote?.includes("راهنمای نمره‌گذاری رسمی") &&
        question.options.length === 4 &&
        question.correctIndex >= 0 &&
        question.correctIndex < 4
      )).toBe(true);
    }
  });

  it("assigns Grade 11 Contemporary History only to mathematics and experimental-sciences tracks", () => {
    for (const track of ["ریاضی", "تجربی"]) {
      const book = curriculumCatalog.find((item) =>
        item.grade === "یازدهم" && item.track === track && item.subject === "تاریخ معاصر ایران"
      );
      expect(book?.bookCode).toBe("111220");
      expect(book?.chapters).toHaveLength(26);
    }
    expect(curriculumCatalog.some((item) =>
      item.grade === "یازدهم" && item.track === "عمومی" && item.subject === "تاریخ معاصر ایران"
    )).toBe(false);
    expect(curriculumCatalog.some((item) =>
      item.grade === "یازدهم" && item.track === "انسانی" && item.subject === "تاریخ معاصر ایران"
    )).toBe(false);
    expect(verifiedQuestions.some((question) =>
      question.grade === "یازدهم" && question.subject === "تاریخ معاصر ایران"
    )).toBe(false);
    expect(buildGradeSpecificCatalog([]).some((book) =>
      book.grade === "یازدهم" && book.subject === "تاریخ معاصر ایران"
    )).toBe(false);
  });

  it("catalogs the official Grade 11 lab-science book for both mathematics and experimental tracks", () => {
    const expected = ["کلیات", "آزمایش‌های مربی", "آزمایش‌های دستورالعملی", "آزمایش‌های کاوشگری"];
    for (const track of ["ریاضی", "تجربی"]) {
      const book = curriculumCatalog.find((item) =>
        item.grade === "یازدهم" && item.track === track && item.subject === "آزمایشگاه علوم تجربی"
      );
      expect(book?.bookCode).toBe("111217");
      expect(book?.chapters).toEqual(expected);
    }
  });

  it("keeps Grade 11 lab-science in the curriculum map but excludes it from the assessment bank", () => {
    expect(curriculumCatalog.some((book) =>
      book.grade === "یازدهم" && book.track === "ریاضی" && book.subject === "آزمایشگاه علوم تجربی"
    )).toBe(true);
    expect(curriculumCatalog.some((book) =>
      book.grade === "یازدهم" && book.track === "تجربی" && book.subject === "آزمایشگاه علوم تجربی"
    )).toBe(true);
    expect(verifiedQuestions.some((question) =>
      question.grade === "یازدهم" && question.subject === "آزمایشگاه علوم تجربی"
    )).toBe(false);
    expect(buildGradeSpecificCatalog([]).some((book) =>
      book.grade === "یازدهم" && book.subject === "آزمایشگاه علوم تجربی"
    )).toBe(false);
  });

  it("does not treat Arabic skill labels as official Grade 11 lessons", () => {
    const catalog = buildGradeSpecificCatalog([
      { track: "انسانی", grade: "یازدهم", subject: "عربی", chapter: "ترجمه", sourceStatus: "reviewed" },
      { track: "انسانی", grade: "یازدهم", subject: "عربی", chapter: "واژگان", sourceStatus: "reviewed" },
      { track: "انسانی", grade: "یازدهم", subject: "عربی", chapter: "مفهوم عبارات", sourceStatus: "reviewed" },
    ]);
    const arabic = catalog.find((item) => item.track === "انسانی" && item.grade === "یازدهم" && item.subject === "عربی");
    expect(arabic?.questionCount).toBe(3);
    expect(arabic?.lessonCoverage).toHaveLength(7);
    expect(arabic?.lessonCoverage.map((lesson) => lesson.chapter)).not.toContain("ترجمه");
    expect(arabic?.lessonsMeetingTarget).toBe(0);
  });
  it("lists grade-specific books for all three main tracks", () => {
    for (const grade of ["دهم", "یازدهم", "دوازدهم"]) {
      expect(curriculumCatalog.some((book) => book.grade === grade && book.track === "تجربی")).toBe(true);
      expect(curriculumCatalog.some((book) => book.grade === grade && book.track === "ریاضی")).toBe(true);
      expect(curriculumCatalog.some((book) => book.grade === grade && book.track === "انسانی")).toBe(true);
    }
    expect(curriculumCatalog.every((book) => book.chapters.length > 0)).toBe(true);
  });


  it("has the first humanities book batch mapped to its official grade-12 book chapters", () => {
    const humanitiesMath3 = verifiedQuestions.filter((question) =>
      question.track === "انسانی" && question.grade === "دوازدهم" && question.subject === "ریاضی و آمار"
    );
    expect(humanitiesMath3.length).toBeGreaterThanOrEqual(5);
    expect(new Set(humanitiesMath3.map((question) => question.chapter))).toEqual(
      new Set(["آمار و احتمال", "الگوهای خطی", "الگوهای غیرخطی"])
    );
    expect(curriculumCatalog.find((book) =>
      book.track === "انسانی" && book.grade === "دوازدهم" && book.subject === "ریاضی و آمار"
    )?.bookCode).toBe("112212");
  });

  it("keeps biology source references mapped to each biology textbook grade", () => {
    expect(verifiedQuestions.some((question) => question.subject === "زیست‌شناسی" && question.grade === "دهم")).toBe(true);
    expect(verifiedQuestions.some((question) => question.subject === "زیست‌شناسی" && question.grade === "یازدهم")).toBe(true);
    expect(verifiedQuestions.some((question) => question.subject === "زیست‌شناسی" && question.grade === "دوازدهم")).toBe(true);
  });

  it("sets a five-question target for every lesson, not for the whole book", () => {
    expect(curriculumCatalog.every((book) => book.targetQuestionsPerLesson === 5)).toBe(true);
  });

  it("reports verified question coverage separately for every lesson and excludes pending or sample items", () => {
    const rows = [
      ...Array.from({ length: 5 }, (_, index) => ({
        track: "انسانی", grade: "یازدهم", subject: "ریاضی و آمار",
        chapter: "گزاره‌ها و ترکیب گزاره‌ها", sourceStatus: "reviewed",
      })),
      {
        track: "انسانی", grade: "یازدهم", subject: "ریاضی و آمار",
        chapter: "گزاره‌ها و ترکیب گزاره‌ها", sourceStatus: "pending-review",
      },
      ...Array.from({ length: 4 }, () => ({
        track: "انسانی", grade: "یازدهم", subject: "ریاضی و آمار",
        chapter: "توابع ثابت، چند ضابطه‌ای و همانی", sourceStatus: "sample-authored",
      })),
    ];
    const book = buildGradeSpecificCatalog(rows).find((item) =>
      item.track === "انسانی" && item.grade === "یازدهم" && item.subject === "ریاضی و آمار"
    );
    expect(book).toBeDefined();
    const logic = book?.lessonCoverage.find((lesson) => lesson.chapter === "گزاره‌ها و ترکیب گزاره‌ها");
    const functionLesson = book?.lessonCoverage.find((lesson) => lesson.chapter === "توابع ثابت، چند ضابطه‌ای و همانی");
    expect(logic).toMatchObject({ questionCount: 6, verifiedQuestionCount: 5, targetQuestionsPerLesson: 5, targetMet: true });
    expect(functionLesson).toMatchObject({ questionCount: 4, verifiedQuestionCount: 0, targetQuestionsPerLesson: 5, targetMet: false });
    expect(book?.lessonsMeetingTarget).toBe(1);
    expect(book?.lessonCount).toBe(7);
  });

  it("keeps every curriculum catalogue entry grade- and track-specific", () => {
    expect(curriculumCatalog.every((book) => ["دهم", "یازدهم", "دوازدهم"].includes(book.grade))).toBe(true);
    expect(curriculumCatalog.every((book) => ["عمومی", "تجربی", "ریاضی", "انسانی", "ریاضی و تجربی"].includes(book.track))).toBe(true);
  });
  it("reaches five reviewed questions in every Grade 11 biology chapter", () => {
    const chapters = [
      "تنظیم عصبی", "حواس", "دستگاه حرکتی", "تنظیم شیمیایی", "ایمنی",
      "تقسیم یاخته", "تولیدمثل", "تولیدمثل نهان‌دانگان", "پاسخ گیاهان به محرک‌ها"
    ];
    const biologyBook = curriculumCatalog.find((book) =>
      book.track === "تجربی" && book.grade === "یازدهم" && book.subject === "زیست‌شناسی"
    );
    expect(biologyBook?.bookCode).toBe("111216");
    expect(biologyBook?.chapters).toEqual(chapters);
    for (const chapter of chapters) {
      const questions = verifiedQuestions.filter((question) =>
        question.track === "تجربی" && question.grade === "یازدهم" &&
        question.subject === "زیست‌شناسی" && question.chapter === chapter &&
        ["official-exam-adapted", "mock-exam-adapted", "reviewed", "curriculum-verified"].includes(question.sourceStatus ?? "")
      );
      expect(questions.length, chapter).toBeGreaterThanOrEqual(5);
    }
    const officialBatch = verifiedQuestions.filter((question) =>
      question.id.startsWith("verified-grade11-bio-1405-")
    );
    expect(officialBatch).toHaveLength(38);
    expect(officialBatch.every((question) =>
      question.sourceStatus === "official-exam-adapted" &&
      question.sourceUrl === "https://azmoon.medu.ir/" &&
      question.reviewerNote?.includes("گزینه‌های انحرافی تألیفی‌اند")
    )).toBe(true);
  });

  it("reaches the five-question target for each grade-specific biology textbook", () => {
    for (const grade of ["دهم", "یازدهم", "دوازدهم"]) {
      const questions = verifiedQuestions.filter((question) =>
        question.track === "تجربی" && question.grade === grade && question.subject === "زیست‌شناسی"
      ).filter((question) => question.sourceStatus !== "pending-review");
      expect(questions.length).toBeGreaterThanOrEqual(5);
      expect(questions.every((question) => ["official-exam-adapted", "mock-exam-adapted", "reviewed", "curriculum-verified"].includes(question.sourceStatus ?? ""))).toBe(true);
    }
  });

  it("links the new biology batch to the official Sanjesh exam publication", () => {
    const biologyBatch = verifiedQuestions.filter((question) => question.id.startsWith("verified-bio"));
    expect(biologyBatch.length).toBeGreaterThanOrEqual(15);
    expect(biologyBatch.filter((question) => question.sourceUrl?.includes("sanjesh.org")).length).toBeGreaterThanOrEqual(10);
  });

  it("reaches the five-question target for Grade 10 and Grade 11 chemistry textbooks", () => {
    for (const grade of ["دهم", "یازدهم"]) {
      const questions = verifiedQuestions.filter((question) =>
        question.track === "تجربی" && question.grade === grade && question.subject === "شیمی"
      );
      expect(questions.length).toBeGreaterThanOrEqual(5);
      expect(questions.every((question) => ["official-exam-adapted", "mock-exam-adapted", "reviewed"].includes(question.sourceStatus ?? ""))).toBe(true);
    }
  });

  it("links the new chemistry batch to the official Sanjesh exam publication", () => {
    const chemistryBatch = verifiedQuestions.filter((question) => question.id.startsWith("verified-chem"));
    expect(chemistryBatch.length).toBeGreaterThanOrEqual(12);
    expect(chemistryBatch.filter((question) => question.sourceUrl?.includes("sanjesh.org")).length).toBeGreaterThanOrEqual(8);
  });

  it("reaches the five-question target for Grade 12 physics in both experimental and math tracks", () => {
    for (const track of ["تجربی", "ریاضی"]) {
      const questions = verifiedQuestions.filter((question) =>
        question.track === track && question.grade === "دوازدهم" && question.subject === "فیزیک"
      );
      expect(questions.length).toBeGreaterThanOrEqual(5);
      expect(questions.every((question) => ["official-exam-adapted", "mock-exam-adapted", "reviewed", "curriculum-verified"].includes(question.sourceStatus ?? ""))).toBe(true);
    }
  });

  it("links the new Grade 12 physics items to the official Sanjesh publication", () => {
    const physicsBatch = verifiedQuestions.filter((question) => question.id.startsWith("verified-physics3-"));
    expect(physicsBatch.length).toBeGreaterThanOrEqual(10);
    expect(physicsBatch.filter((question) => question.sourceUrl?.includes("sanjesh.org")).length).toBeGreaterThanOrEqual(5);
  });

  it("uses the correct Grade 12 physics textbook chapter maps and validates the new chapter fill", () => {
    const experimentalBook = curriculumCatalog.find((book) =>
      book.grade === "دوازدهم" && book.track === "تجربی" && book.subject === "فیزیک"
    );
    expect(experimentalBook?.bookCode).toBe("112244");
    expect(experimentalBook?.chapters).toEqual([
      "حرکت بر خط راست", "دینامیک", "نوسان و موج", "آشنایی با فیزیک اتمی و هسته‌ای",
    ]);

    const mathematicsBook = curriculumCatalog.find((book) =>
      book.grade === "دوازدهم" && book.track === "ریاضی" && book.subject === "فیزیک"
    );
    expect(mathematicsBook?.bookCode).toBe("112209");
    expect(mathematicsBook?.chapters).toEqual([
      "حرکت بر خط راست", "دینامیک و حرکت دایره‌ای", "نوسان و موج",
      "برهم‌کنش‌های موج", "آشنایی با فیزیک اتمی", "آشنایی با فیزیک هسته‌ای",
    ]);

    expect(verifiedGrade12PhysicsChapterFill).toHaveLength(14);
    const experimentalWave = verifiedGrade12PhysicsChapterFill.filter((question) =>
      question.track === "تجربی" && question.chapter === "نوسان و موج"
    );
    const mathematicsDynamics = verifiedGrade12PhysicsChapterFill.filter((question) =>
      question.track === "ریاضی" && question.chapter === "دینامیک و حرکت دایره‌ای"
    );
    const mathematicsOscillation = verifiedGrade12PhysicsChapterFill.filter((question) =>
      question.track === "ریاضی" && question.chapter === "نوسان و موج"
    );
    expect(experimentalWave).toHaveLength(4);
    expect(mathematicsDynamics).toHaveLength(5);
    expect(mathematicsOscillation).toHaveLength(5);

    expect(verifiedQuestions.filter((question) =>
      question.grade === "دوازدهم" && question.track === "تجربی" &&
      question.subject === "فیزیک" && question.chapter === "نوسان و موج"
    )).toHaveLength(5);
    expect(verifiedQuestions.filter((question) =>
      question.grade === "دوازدهم" && question.track === "ریاضی" &&
      question.subject === "فیزیک" && question.chapter === "دینامیک و حرکت دایره‌ای"
    )).toHaveLength(5);
    expect(verifiedQuestions.filter((question) =>
      question.grade === "دوازدهم" && question.track === "ریاضی" &&
      question.subject === "فیزیک" && question.chapter === "نوسان و موج"
    )).toHaveLength(5);
    expect(verifiedQuestions.some((question) =>
      question.grade === "دوازدهم" && question.track === "تجربی" &&
      question.subject === "فیزیک" && question.chapter === "برهم‌کنش‌های موج"
    )).toBe(false);

    for (const question of verifiedGrade12PhysicsChapterFill) {
      expect(question.grade).toBe("دوازدهم");
      expect(question.subject).toBe("فیزیک");
      expect(question.sourceStatus).toBe("curriculum-verified");
      expect(question.sourceTitle).toContain("تألیفی تحصیل‌یار");
      expect(question.sourceUrl).toMatch(/^https:\/\//);
      expect(question.sourceYear).toBe("۱۴۰۵–۱۴۰۶");
      expect(question.reviewerNote).toContain("سؤال تألیفی");
      expect(isGrade12AssessmentQuestionEligible(question)).toBe(true);
      expect(question.options).toHaveLength(4);
      expect(question.correctIndex).toBeGreaterThanOrEqual(0);
      expect(question.correctIndex).toBeLessThan(4);
    }
  });


  it("keeps uploaded Grade 12 humanities compilations out of verified lesson coverage until provenance is confirmed", () => {
    const books = [
      { subject: "تاریخ", chapters: 12 },
      { subject: "جغرافیا", chapters: 6 },
      { subject: "جامعه‌شناسی", chapters: 10 },
      { subject: "فلسفه", chapters: 12 },
    ];
    for (const book of books) {
      const catalogBook = curriculumCatalog.find((item) =>
        item.grade === "دوازدهم" && item.track === "انسانی" && item.subject === book.subject
      );
      expect(catalogBook).toBeTruthy();
      expect(catalogBook?.chapters).toHaveLength(book.chapters);
      for (const chapter of catalogBook?.chapters ?? []) {
        const uploaded = verifiedQuestions.filter((question) =>
          question.grade === "دوازدهم" && question.track === "انسانی" &&
          question.subject === book.subject && question.chapter === chapter &&
          question.sourceTitle?.includes("(فایل ارسالی کاربر)")
        );
        expect(uploaded.every((question) => question.sourceStatus === "pending-review"), `${book.subject} / ${chapter}`);
      }
    }
  });

  it("does not count pending uploaded Grade 12 questions toward lesson targets", () => {
    const uploadedSubjects = ["تاریخ", "جغرافیا", "جامعه‌شناسی", "فلسفه"];
    const uploadedHumanities = verifiedQuestions.filter((question) =>
      question.grade === "دوازدهم" && question.track === "انسانی" &&
      uploadedSubjects.includes(question.subject) &&
      question.sourceTitle?.includes("(فایل ارسالی کاربر)")
    );
    const pendingUploaded = uploadedHumanities.filter((question) => question.sourceStatus === "pending-review");
    expect(pendingUploaded.length).toBeGreaterThan(0);
    expect(pendingUploaded.every((question) =>
      question.sourceQuestionNumber === undefined &&
      question.reviewerNote?.includes("pending-review")
    )).toBe(true);
    expect(uploadedHumanities.some((question) => question.sourceStatus === "mock-exam-adapted")).toBe(true);
    const coverage = buildGradeSpecificCatalog(verifiedQuestions).filter((book) =>
      book.grade === "دوازدهم" && book.track === "انسانی" && uploadedSubjects.includes(book.subject)
    );
    for (const book of coverage) {
      for (const lesson of book.lessonCoverage ?? []) {
        expect(lesson.verifiedQuestionCount).toBe(
          verifiedQuestions.filter((question) =>
            question.grade === "دوازدهم" && question.track === "انسانی" &&
            question.subject === book.subject && question.chapter === lesson.chapter &&
            question.sourceStatus !== "pending-review" && question.sourceStatus !== "sample-authored"
          ).length
        );
      }
    }
  });

  it("keeps Grade 11 geology in the experimental assessment bank only", () => {
    const chapters = [
      "آفرینش کیهان و تکوین زمین",
      "منابع معدنی و ذخایر انرژی",
      "منابع آب و خاک",
      "پویایی زمین",
      "زمین‌شناسی و سلامت",
      "زمین‌شناسی و سازه‌های مهندسی",
      "زمین‌شناسی ایران",
    ];
    expect(curriculumCatalog.find((book) =>
      book.grade === "یازدهم" && book.track === "ریاضی" && book.subject === "زمین‌شناسی"
    )?.chapters).toEqual(chapters);
    expect(verifiedQuestions.some((question) =>
      question.grade === "یازدهم" && question.track === "ریاضی" && question.subject === "زمین‌شناسی"
    )).toBe(false);
    expect(buildGradeSpecificCatalog([]).some((book) =>
      book.grade === "یازدهم" && book.track === "ریاضی" && book.subject === "زمین‌شناسی"
    )).toBe(false);
    for (const chapter of chapters) {
      const matching = verifiedQuestions.filter((question) =>
        question.grade === "یازدهم" &&
        question.track === "تجربی" &&
        question.subject === "زمین‌شناسی" &&
        question.chapter === chapter &&
        question.sourceStatus === "official-exam-adapted"
      );
      expect(matching, `تجربی / ${chapter}`).toHaveLength(5);
    }
  });

  it("adds five official-exam-adapted Grade 11 geology questions for each remaining lesson", () => {
    const chapters = [
      "منابع آب و خاک",
      "پویایی زمین",
      "زمین‌شناسی و سلامت",
      "زمین‌شناسی و سازه‌های مهندسی",
      "زمین‌شناسی ایران",
    ];
    for (const chapter of chapters) {
      const matching = verifiedQuestions.filter((question) =>
        question.grade === "یازدهم" &&
        question.track === "تجربی" &&
        question.subject === "زمین‌شناسی" &&
        question.chapter === chapter &&
        question.sourceStatus === "official-exam-adapted"
      );
      expect(matching, chapter).toHaveLength(5);
      expect(matching.every((question) =>
        question.sourceYear === "۱۴۰۵" &&
        Boolean(question.sourceQuestionNumber) &&
        question.sourceTitle?.includes("۱۲ مرداد")
      )).toBe(true);
    }
  });

  it("reaches five source-adapted questions for each covered Grade 11 geology lesson", () => {
    const geology = curriculumCatalog.find((book) =>
      book.grade === "یازدهم" && book.track === "تجربی" && book.subject === "زمین‌شناسی"
    );
    expect(geology).toBeTruthy();
    for (const chapter of ["آفرینش کیهان و تکوین زمین", "منابع معدنی و ذخایر انرژی"]) {
      expect(geology?.chapters).toContain(chapter);
      const matching = verifiedQuestions.filter((question) =>
        question.grade === "یازدهم" &&
        question.track === "تجربی" &&
        question.subject === "زمین‌شناسی" &&
        question.chapter === chapter
      );
      expect(matching.filter((question) => question.sourceStatus === "mock-exam-adapted"), chapter).toHaveLength(5);
      expect(matching.filter((question) => question.sourceStatus === "official-exam-adapted"), chapter).toHaveLength(5);
    }
  });

  it("reaches five questions in the newly covered Grade 12 math and Grade 11 physics lessons", () => {
    const targets = [
      { grade: "دوازدهم", track: "ریاضی", subject: "حسابان", chapter: "مثلثات" },
      { grade: "دوازدهم", track: "ریاضی", subject: "هندسه", chapter: "ماتریس و کاربردها" },
      { grade: "دوازدهم", track: "ریاضی", subject: "ریاضیات گسسته", chapter: "آشنایی با نظریه اعداد" },
      { grade: "یازدهم", track: "تجربی", subject: "فیزیک", chapter: "الکتریسیتهٔ ساکن" },
    ];
    for (const target of targets) {
      const matching = verifiedQuestions.filter((question) =>
        question.grade === target.grade &&
        question.track === target.track &&
        question.subject === target.subject &&
        question.chapter === target.chapter
      );
      const eligible = matching.filter((question) =>
        ["official-exam-adapted", "mock-exam-adapted", "reviewed", "curriculum-verified"].includes(question.sourceStatus ?? "")
      );
      expect(eligible.length, `${target.grade} / ${target.subject} / ${target.chapter}`).toBeGreaterThanOrEqual(5);
      expect(eligible.every((question) =>
        ["official-exam-adapted", "mock-exam-adapted", "reviewed", "curriculum-verified"].includes(question.sourceStatus ?? "")
      )).toBe(true);
    }
  });

  it("includes five textbook-grounded Grade 12 calculus trigonometry questions", () => {
    const questions = verifiedQuestions.filter((question) =>
      question.grade === "دوازدهم" &&
      question.track === "ریاضی" &&
      question.subject === "حسابان" &&
      question.chapter === "مثلثات" &&
      question.id.startsWith("grade12-calculus-trig-")
    );
    expect(questions).toHaveLength(5);
    expect(new Set(questions.map((question) => question.id)).size).toBe(5);
    expect(questions.every((question) =>
      question.sourceStatus === "curriculum-verified" &&
      question.sourceTitle?.includes("کد ۱۱۲۲۱۴") &&
      question.sourceUrl === "https://dl.daneshchi.ir/file/chap-school/Hesaban-Riazi-12_Daneshchi.iR.pdf" &&
      question.sourceYear === "۱۴۰۵" &&
      question.reviewerNote?.includes("صفحه چاپی")
    )).toBe(true);
  });

  it("includes five textbook-grounded Grade 12 discrete number theory questions", () => {
    const questions = verifiedQuestions.filter((question) =>
      question.grade === "دوازدهم" &&
      question.track === "ریاضی" &&
      question.subject === "ریاضیات گسسته" &&
      question.chapter === "آشنایی با نظریه اعداد" &&
      question.id.startsWith("grade12-discrete-number-")
    );
    expect(questions).toHaveLength(5);
    expect(new Set(questions.map((question) => question.id)).size).toBe(5);
    expect(questions.every((question) =>
      question.sourceStatus === "curriculum-verified" &&
      question.sourceTitle?.includes("کد ۱۱۲۲۱۵") &&
      question.sourceUrl === "https://dl.daneshchi.ir/file/chap-school/RiaziGo-12_Daneshchi.iR.pdf" &&
      question.sourceYear === "۱۴۰۵" &&
      question.reviewerNote?.includes("صفحه چاپی") &&
      question.options.length === 4 &&
      Number.isInteger(question.correctIndex) &&
      question.correctIndex >= 0 &&
      question.correctIndex < 4 &&
      question.explanation.trim().length > 0
    )).toBe(true);
  });

  it("includes five textbook-grounded Grade 12 geometry matrix questions", () => {
    const questions = verifiedQuestions.filter((question) =>
      question.grade === "دوازدهم" &&
      question.track === "ریاضی" &&
      question.subject === "هندسه" &&
      question.chapter === "ماتریس و کاربردها" &&
      question.id.startsWith("grade12-geometry-matrix-")
    );
    expect(questions).toHaveLength(5);
    expect(new Set(questions.map((question) => question.id)).size).toBe(5);
    expect(questions.every((question) =>
      question.sourceStatus === "curriculum-verified" &&
      question.sourceTitle?.includes("کد ۱۱۲۲۱۳") &&
      question.sourceUrl === "https://dl.daneshchi.ir/file/chap-school/Hendese-Riazi-12_Daneshchi.iR.pdf" &&
      question.sourceYear === "۱۴۰۵" &&
      question.reviewerNote?.includes("صفحه چاپی")
    )).toBe(true);
    expect(questions.every((question) =>
      question.options.length === 4 &&
      Number.isInteger(question.correctIndex) &&
      question.correctIndex >= 0 &&
      question.correctIndex < 4 &&
      question.explanation.trim().length > 0
    )).toBe(true);
  });

  it("does not use whole-book placeholders for the three specialized tracks", () => {
    expect(curriculumCatalog.filter((book) => book.track !== "عمومی").every((book) =>
      book.chapters.length > 0 && !book.chapters.includes("کل کتاب")
    )).toBe(true);
  });


  it("includes independently solved source-based humanities questions for all three grades", () => {
    const batch = verifiedQuestions.filter((question) => question.id.startsWith("upload-human"));
    expect(batch).toHaveLength(22);
    for (const grade of ["دهم", "یازدهم", "دوازدهم"]) {
      expect(batch.some((question) => question.grade === grade), grade).toBe(true);
    }
    expect(batch.every((question) => question.track === "انسانی")).toBe(true);
    expect(batch.every((question) => question.sourceStatus === "mock-exam-adapted")).toBe(true);
    expect(batch.every((question) => question.explanation.length > 15)).toBe(true);
  });


  it("includes source-based science and mathematics questions across grades and tracks", () => {
    const batch = verifiedQuestions.filter((question) => question.id.startsWith("upload-exp") || question.id.startsWith("upload-math"));
    expect(batch).toHaveLength(18);
    expect(batch.some((question) => question.id === "upload-math11-math-combination-14")).toBe(false);
    for (const grade of ["دهم", "یازدهم", "دوازدهم"]) {
      expect(batch.some((question) => question.grade === grade), grade).toBe(true);
    }
    expect(batch.every((question) => ["mock-exam-adapted", "pending-review"].includes(question.sourceStatus ?? ""))).toBe(true);
    expect(batch.filter((question) => question.sourceStatus === "pending-review").map((question) => question.id).sort()).toEqual([
      "upload-exp12-bio-energy-10", "upload-exp12-bio-genetics-09", "upload-exp12-bio-transcription-08",
    ]);
    expect(batch.every((question) => question.explanation.length > 15)).toBe(true);
  });

  it("imports only visually reviewed 15 Aban mock-exam questions with source-key answer indices", () => {
    const batch = verifiedQuestions.filter((question) => question.id.startsWith("upload-maz-d10-humanities-math-quadratic-") || question.id === "upload-kanoon-d12e-physics-motion-61");
    expect(batch).toHaveLength(11);
    expect(batch.every((question) => question.sourceStatus === "reviewed")).toBe(true);
    expect(batch.every((question) => question.sourceTitle?.includes("(فایل ارسالی کاربر)"))).toBe(true);
    expect(batch.every((question) => Boolean(question.sourceQuestionNumber && question.reviewerNote?.includes("صفحه") && question.verifiedAt instanceof Date))).toBe(true);
    expect(batch.every((question) => question.options.length === 4 && question.correctIndex >= 0 && question.correctIndex <= 3)).toBe(true);

    const humanitiesMath = batch.filter((question) => question.track === "انسانی" && question.subject === "ریاضی و آمار");
    expect(humanitiesMath).toHaveLength(10);
    expect(humanitiesMath.every((question) => question.grade === "دهم" && question.chapter === "معادلهٔ درجه دوم")).toBe(true);
    expect(new Set(humanitiesMath.map((question) => question.sourceQuestionNumber))).toEqual(new Set(["۵", "۷", "۸", "۹", "۱۰", "۱۱", "۱۲", "۱۳", "۱۴", "۱۵"]));

    const expectedKeys: Record<string, number> = {
      "۵": 2, "۷": 0, "۸": 1, "۹": 2, "۱۰": 3, "۱۱": 3, "۱۲": 2, "۱۳": 0, "۱۴": 1, "۱۵": 1,
    };
    for (const question of humanitiesMath) {
      expect(question.correctIndex, question.sourceQuestionNumber).toBe(expectedKeys[question.sourceQuestionNumber ?? ""]);
    }
    const physics = batch.find((question) => question.id === "upload-kanoon-d12e-physics-motion-61");
    expect(physics?.grade).toBe("دوازدهم");
    expect(physics?.track).toBe("تجربی");
    expect(physics?.chapter).toBe("حرکت بر خط راست");
    expect(physics?.correctIndex).toBe(0);
  });


  it("imports five visually reviewed Grade 10 humanities sociology questions with source answer keys", () => {
    const batch = verifiedQuestions.filter((question) => ["۴۱", "۴۲", "۴۳", "۴۴", "۴۵"].includes(question.sourceQuestionNumber ?? "") && question.track === "انسانی" && question.subject === "جامعه‌شناسی");
    expect(batch).toHaveLength(5);
    expect(batch.every((question) => question.grade === "دهم" && question.track === "انسانی" && question.subject === "جامعه‌شناسی")).toBe(true);
    expect(batch.every((question) => question.sourceStatus === "reviewed" && question.sourceTitle?.includes("(فایل ارسالی کاربر)"))).toBe(true);
    expect(batch.every((question) => question.options.length === 4 && question.correctIndex >= 0 && question.correctIndex <= 3)).toBe(true);
    expect(new Set(batch.map((question) => question.sourceQuestionNumber))).toEqual(new Set(["۴۱", "۴۲", "۴۳", "۴۴", "۴۵"]));

    const expectedKeys: Record<string, number> = { "۴۱": 0, "۴۲": 1, "۴۳": 1, "۴۴": 3, "۴۵": 3 };
    const expectedPages: Record<string, string> = { "۴۱": "۵۸", "۴۲": "۵۹", "۴۳": "۵۹", "۴۴": "۶۰", "۴۵": "۶۰" };
    for (const question of batch) {
      expect(question.correctIndex, question.sourceQuestionNumber).toBe(expectedKeys[question.sourceQuestionNumber ?? ""]);
      expect(question.reviewerNote).toContain(`تصویر صفحهٔ ${expectedPages[question.sourceQuestionNumber ?? ""]}`);
    }
    expect(batch.find((question) => question.sourceQuestionNumber === "۴۲")?.chapter).toBe("کنش‌های ما");
    expect(batch.find((question) => question.sourceQuestionNumber === "۴۳")?.chapter).toBe("کنش‌های ما");
    expect(batch.find((question) => question.sourceQuestionNumber === "۴۵")?.chapter).toBe("جهان اجتماعی");
  });


  it("imports eight visually reviewed Grade 10 humanities history questions with source answer keys", () => {
    const batch = verifiedQuestions.filter((question) => question.id.startsWith("upload-maz-d10-humanities-history-"));
    expect(batch).toHaveLength(8);
    expect(batch.every((question) => question.grade === "دهم" && question.track === "انسانی" && question.subject === "تاریخ")).toBe(true);
    expect(batch.every((question) => question.sourceStatus === "reviewed" && question.sourceTitle?.includes("(فایل ارسالی کاربر)"))).toBe(true);
    expect(batch.every((question) => question.options.length === 4 && question.correctIndex >= 0 && question.correctIndex <= 3)).toBe(true);
    expect(new Set(batch.map((question) => question.sourceQuestionNumber))).toEqual(new Set(["۶۶", "۶۷", "۶۸", "۶۹", "۷۰", "۷۱", "۷۲", "۷۳"]));

    const expectedKeys: Record<string, number> = {
      "۶۶": 3, "۶۷": 0, "۶۸": 0, "۶۹": 2, "۷۰": 0, "۷۱": 1, "۷۲": 2, "۷۳": 3,
    };
    const expectedPages: Record<string, string> = {
      "۶۶": "۷۱", "۶۷": "۷۱", "۶۸": "۷۲", "۶۹": "۷۲", "۷۰": "۷۳", "۷۱": "۷۳", "۷۲": "۷۴", "۷۳": "۷۴",
    };
    for (const question of batch) {
      const number = question.sourceQuestionNumber ?? "";
      expect(question.correctIndex, number).toBe(expectedKeys[number]);
      expect(question.reviewerNote).toContain(`تصویر صفحهٔ ${expectedPages[number]}`);
    }
    expect(batch.find((question) => question.sourceQuestionNumber === "۶۶")?.chapter).toBe("تاریخ و تاریخ‌نگاری");
    expect(batch.find((question) => question.sourceQuestionNumber === "۶۸")?.chapter).toBe("تاریخ، زمان و مکان");
    expect(batch.find((question) => question.sourceQuestionNumber === "۷۰")?.chapter).toBe("باستان‌شناسی؛ در جست‌وجوی میراث فرهنگی");
    expect(batch.find((question) => question.sourceQuestionNumber === "۷۱")?.chapter).toBe("مطالعه و کاوش در گذشته‌های دور");
    expect(batch.find((question) => question.sourceQuestionNumber === "۷۲")?.chapter).toBe("پیدایش تمدن؛ بین‌النهرین و مصر");
  });


  it("imports six visually reviewed Grade 10 geography questions through the shared Geography of Iran book", () => {
    const batch = verifiedQuestions.filter((question) => question.id.startsWith("upload-maz-d10-common-geography-"));
    expect(batch).toHaveLength(6);
    expect(batch.every((question) => question.grade === "دهم" && question.track === "عمومی" && question.subject === "جغرافیای ایران")).toBe(true);
    expect(batch.every((question) => question.sourceStatus === "reviewed" && question.sourceTitle?.includes("(فایل ارسالی کاربر)"))).toBe(true);
    expect(batch.every((question) => question.options.length === 4 && question.correctIndex >= 0 && question.correctIndex <= 3)).toBe(true);
    expect(new Set(batch.map((question) => question.sourceQuestionNumber))).toEqual(new Set(["۷۶", "۷۷", "۷۹", "۸۲", "۸۳", "۸۵"]));

    const expectedKeys: Record<string, number> = { "۷۶": 3, "۷۷": 2, "۷۹": 2, "۸۲": 0, "۸۳": 2, "۸۵": 3 };
    const expectedPages: Record<string, string> = { "۷۶": "۷۷", "۷۷": "۷۷", "۷۹": "۷۹", "۸۲": "۸۲", "۸۳": "۸۳", "۸۵": "۸۵" };
    for (const question of batch) {
      const number = question.sourceQuestionNumber ?? "";
      expect(question.correctIndex, number).toBe(expectedKeys[number]);
      expect(question.reviewerNote).toContain(`تصویر صفحهٔ ${expectedPages[number]}`);
    }
    expect(batch.filter((question) => question.chapter === "جغرافیا، علمی برای زندگی بهتر")).toHaveLength(3);
    expect(batch.filter((question) => question.chapter === "روش مطالعه و پژوهش در جغرافیا")).toHaveLength(3);
  });


  it("imports six visually reviewed Grade 10 logic questions with exact source keys", () => {
    const batch = verifiedQuestions.filter((question) => ["۸۶", "۸۷", "۸۸", "۸۹", "۹۰", "۹۱"].includes(question.sourceQuestionNumber ?? "") && question.subject === "منطق" && question.track === "انسانی");
    expect(batch).toHaveLength(6);
    expect(batch.every((question) => question.grade === "دهم" && question.track === "انسانی" && question.subject === "منطق")).toBe(true);
    expect(batch.every((question) => question.sourceStatus === "reviewed" && question.sourceTitle?.includes("(فایل ارسالی کاربر)"))).toBe(true);
    expect(batch.every((question) => question.options.length === 4 && question.correctIndex >= 0 && question.correctIndex <= 3)).toBe(true);
    expect(new Set(batch.map((question) => question.sourceQuestionNumber))).toEqual(new Set(["۸۶", "۸۷", "۸۸", "۸۹", "۹۰", "۹۱"]));

    const expectedKeys: Record<string, number> = { "۸۶": 1, "۸۷": 3, "۸۸": 3, "۸۹": 0, "۹۰": 0, "۹۱": 1 };
    const expectedPages: Record<string, string> = { "۸۶": "۸۶", "۸۷": "۸۷", "۸۸": "۸۸", "۸۹": "۸۹", "۹۰": "۹۰", "۹۱": "۹۰" };
    for (const question of batch) {
      const number = question.sourceQuestionNumber ?? "";
      expect(question.correctIndex, number).toBe(expectedKeys[number]);
      expect(question.reviewerNote).toContain(`تصویر صفحهٔ ${expectedPages[number]}`);
    }
    expect(batch.filter((question) => question.chapter === "منطق، ترازوی اندیشه")).toHaveLength(3);
    expect(batch.filter((question) => question.chapter === "لفظ و معنا")).toHaveLength(3);
  });


  it("imports three visually reviewed Grade 10 logic questions 92, 93 and 95 with exact source answer keys", () => {
    const batch = verifiedQuestions.filter((question) =>
      question.id === "upload-maz-d10-humanities-logic-language-fallacy-92" ||
      question.id === "upload-maz-d10-humanities-logic-universal-particular-93" ||
      question.id === "upload-maz-d10-humanities-logic-absolute-inclusion-95"
    );
    expect(batch).toHaveLength(3);
    expect(batch.every((question) => question.grade === "دهم" && question.track === "انسانی" && question.subject === "منطق")).toBe(true);
    expect(batch.every((question) => question.sourceStatus === "reviewed" && question.options.length === 4)).toBe(true);
    const expectedKeys: Record<string, number> = { "۹۲": 3, "۹۳": 3, "۹۵": 3 };
    const expectedPages: Record<string, string> = { "۹۲": "۹۱", "۹۳": "۹۲", "۹۵": "۹۴" };
    for (const question of batch) {
      const number = question.sourceQuestionNumber ?? "";
      expect(question.correctIndex, number).toBe(expectedKeys[number]);
      expect(question.reviewerNote).toContain(`تصویر صفحهٔ ${expectedPages[number]}`);
    }
    expect(batch.find((question) => question.sourceQuestionNumber === "۹۲")?.chapter).toBe("لفظ و معنا");
    expect(batch.filter((question) => question.chapter === "مفهوم و مصداق")).toHaveLength(2);
  });


  it("imports ten visually reviewed Grade 10 economics questions 96-105 with source answer keys", () => {
    const batch = verifiedQuestions.filter((question) =>
      ["۹۶", "۹۷", "۹۸", "۹۹", "۱۰۰", "۱۰۱", "۱۰۲", "۱۰۳", "۱۰۴", "۱۰۵"].includes(question.sourceQuestionNumber ?? "") &&
      question.grade === "دهم" && question.track === "انسانی" && question.subject === "اقتصاد"
    );
    expect(batch).toHaveLength(10);
    expect(batch.every((question) => question.sourceStatus === "reviewed" && question.sourceTitle?.includes("(فایل ارسالی کاربر)"))).toBe(true);
    expect(batch.every((question) => question.options.length === 4 && question.correctIndex >= 0 && question.correctIndex <= 3)).toBe(true);
    const expectedKeys: Record<string, number> = {
      "۹۶": 0, "۹۷": 2, "۹۸": 2, "۹۹": 0, "۱۰۰": 0,
      "۱۰۱": 1, "۱۰۲": 2, "۱۰۳": 1, "۱۰۴": 2, "۱۰۵": 1,
    };
    const expectedPages: Record<string, string> = {
      "۹۶": "۹۶", "۹۷": "۹۷", "۹۸": "۹۷", "۹۹": "۹۸", "۱۰۰": "۹۹",
      "۱۰۱": "۱۰۰", "۱۰۲": "۱۰۱", "۱۰۳": "۱۰۱", "۱۰۴": "۱۰۲", "۱۰۵": "۱۰۳",
    };
    for (const question of batch) {
      const number = question.sourceQuestionNumber ?? "";
      expect(question.correctIndex, number).toBe(expectedKeys[number]);
      expect(question.reviewerNote).toContain(`تصویر صفحهٔ ${expectedPages[number]}`);
    }
    expect(batch.filter((question) => question.chapter === "کسب و کار و کارآفرینی")).toHaveLength(2);
    expect(batch.filter((question) => question.chapter === "انتخاب نوع کسب و کار")).toHaveLength(4);
    expect(batch.filter((question) => question.chapter === "اصول انتخاب درست")).toHaveLength(4);
  });


  it("imports nine visually reviewed Grade 10 literature questions with exact source answer keys", () => {
    const expectedKeys: Record<string, number> = {
      "۱۶": 1, "۳۱": 1, "۳۲": 2, "۳۳": 0, "۳۴": 3,
      "۳۵": 2, "۳۸": 2, "۳۹": 3, "۴۰": 0,
    };
    const expectedPages: Record<string, string> = {
      "۱۶": "۴۶", "۳۱": "۵۳", "۳۲": "۵۴", "۳۳": "۵۴", "۳۴": "۵۴",
      "۳۵": "۵۵", "۳۸": "۵۶", "۳۹": "۵۶", "۴۰": "۵۶",
    };
    const batch = verifiedQuestions.filter((question) =>
      Object.keys(expectedKeys).includes(question.sourceQuestionNumber ?? "") &&
      question.grade === "دهم" && question.track === "انسانی" && question.subject === "علوم و فنون ادبی"
    );
    expect(batch).toHaveLength(9);
    expect(batch.every((question) => question.sourceStatus === "reviewed" && question.sourceTitle?.includes("(فایل ارسالی کاربر)"))).toBe(true);
    expect(batch.every((question) => question.options.length === 4 && question.correctIndex >= 0 && question.correctIndex <= 3)).toBe(true);
    for (const question of batch) {
      const number = question.sourceQuestionNumber ?? "";
      expect(question.correctIndex, number).toBe(expectedKeys[number]);
      expect(question.reviewerNote).toContain(`تصویر صفحهٔ ${expectedPages[number]}`);
    }
    expect(batch.filter((question) => question.chapter === "مبانی تحلیل متن")).toHaveLength(2);
    expect(batch.filter((question) => question.chapter === "سازه‌ها و عوامل تأثیرگذار در شعر فارسی")).toHaveLength(7);
  });


  it("imports five visually reviewed Grade 10 sociology questions 46-50 with source answer keys", () => {
    const expectedKeys: Record<string, number> = { "۴۶": 1, "۴۷": 0, "۴۸": 2, "۴۹": 0, "۵۰": 2 };
    const expectedPages: Record<string, string[]> = {
      "۴۶": ["۶۱"], "۴۷": ["۶۱", "۶۲"], "۴۸": ["۶۲"], "۴۹": ["۶۲", "۶۳"], "۵۰": ["۶۳"],
    };
    const batch = verifiedQuestions.filter((question) =>
      Object.keys(expectedKeys).includes(question.sourceQuestionNumber ?? "") &&
      question.grade === "دهم" && question.track === "انسانی" && question.subject === "جامعه‌شناسی"
    );
    expect(batch).toHaveLength(5);
    expect(batch.every((question) => question.sourceStatus === "reviewed" && question.options.length === 4)).toBe(true);
    for (const question of batch) {
      const number = question.sourceQuestionNumber ?? "";
      expect(question.correctIndex, number).toBe(expectedKeys[number]);
      for (const page of expectedPages[number]) {
        expect(question.reviewerNote).toContain(page);
      }
    }
    expect(batch.find((question) => question.sourceQuestionNumber === "۴۶")?.chapter).toBe("کنش‌های ما");
    expect(batch.filter((question) => question.chapter === "جهان اجتماعی")).toHaveLength(2);
    expect(batch.find((question) => question.sourceQuestionNumber === "۴۸")?.chapter).toBe("پدیده‌های اجتماعی");
    expect(batch.find((question) => question.sourceQuestionNumber === "۵۰")?.chapter).toBe("جهان‌های اجتماعی");
  });


  it("imports nine visually reviewed Grade 10 common Arabic questions with exact source answer keys", () => {
    const expectedKeys: Record<string, number> = {
      "۵۶": 0, "۵۸": 3, "۵۹": 0, "۶۰": 3, "۶۱": 2, "۶۲": 0, "۶۳": 3, "۶۴": 1, "۶۵": 2,
    };
    const expectedPages: Record<string, string> = {
      "۵۶": "۶۶", "۵۸": "۶۷", "۵۹": "۶۷", "۶۰": "۶۷", "۶۱": "۶۸",
      "۶۲": "۶۸", "۶۳": "۶۸", "۶۴": "۶۹", "۶۵": "۶۹",
    };
    const batch = verifiedQuestions.filter((question) =>
      Object.keys(expectedKeys).includes(question.sourceQuestionNumber ?? "") &&
      question.grade === "دهم" && question.track === "عمومی" && question.subject === "عربی"
    );
    expect(batch).toHaveLength(9);
    expect(batch.every((question) => question.sourceStatus === "reviewed" && question.options.length === 4)).toBe(true);
    for (const question of batch) {
      const number = question.sourceQuestionNumber ?? "";
      expect(question.correctIndex, number).toBe(expectedKeys[number]);
      expect(question.reviewerNote).toContain(expectedPages[number]);
    }
    expect(batch.every((question) => question.chapter === "کل کتاب")).toBe(true);
  });

  it("imports ten reviewed Grade 11 humanities mathematics questions with exact Kankchi answer keys", () => {
    const expectedKeys: Record<string, number> = {
      "۱": 0, "۲": 2, "۳": 1, "۴": 1, "۵": 3,
      "۶": 2, "۷": 2, "۸": 1, "۹": 2, "۱۰": 1,
    };
    const batch = verifiedQuestions.filter((question) =>
      Object.keys(expectedKeys).includes(question.sourceQuestionNumber ?? "") &&
      question.grade === "یازدهم" &&
      question.track === "انسانی" &&
      question.subject === "ریاضی و آمار" &&
      question.sourceTitle?.includes("قلم‌چی ۱۵ آبان ۱۴۰۵")
    );
    expect(batch).toHaveLength(10);
    expect(batch.every((question) => question.sourceStatus === "reviewed" && question.options.length === 4)).toBe(true);
    expect(batch.every((question) => question.chapter === "گزاره‌ها و ترکیب گزاره‌ها")).toBe(true);
    const humanitiesMathBook = curriculumCatalog.find((book) =>
      book.track === "انسانی" && book.grade === "یازدهم" && book.subject === "ریاضی و آمار"
    );
    expect(humanitiesMathBook?.chapters).toEqual([
      "گزاره‌ها و ترکیب گزاره‌ها",
      "استدلال ریاضی",
      "توابع ثابت، چند ضابطه‌ای و همانی",
      "توابع پلکانی و قدر مطلقی",
      "اعمال بر روی توابع",
      "شاخص‌های آماری",
      "سری‌های زمانی",
    ]);
    expect(batch.every((question) => humanitiesMathBook?.chapters.includes(question.chapter))).toBe(true);
    for (const question of batch) {
      const number = question.sourceQuestionNumber ?? "";
      expect(question.correctIndex, number).toBe(expectedKeys[number]);
      expect(question.reviewerNote).toContain("قلم‌چی");
    }
  });

  it("imports fifteen independently solved Grade 11 mathematics-track questions from Maaz", () => {
    const expectedKeys: Record<string, number> = {
      "۱": 0, "۲": 1, "۳": 3, "۴": 3, "۵": 2,
      "۶": 2, "۷": 3, "۸": 1, "۹": 0, "۱۰": 0,
      "۱۱": 0, "۱۲": 1, "۱۳": 1, "۱۴": 0, "۱۵": 1,
    };
    const batch = verifiedQuestions.filter((question) =>
      Object.keys(expectedKeys).includes(question.sourceQuestionNumber ?? "") &&
      question.grade === "یازدهم" &&
      question.track === "ریاضی" &&
      question.subject === "حسابان" &&
      question.sourceTitle?.includes("آزمون ماز ۱۵ آبان ۱۴۰۵")
    );
    expect(batch).toHaveLength(15);
    expect(batch.every((question) => question.sourceStatus === "reviewed" && question.options.length === 4)).toBe(true);
    expect(batch.filter((question) => question.chapter === "جبر و معادله")).toHaveLength(12);
    expect(batch.filter((question) => question.chapter === "تابع")).toHaveLength(3);
    for (const question of batch) {
      const number = question.sourceQuestionNumber ?? "";
      expect(question.correctIndex, number).toBe(expectedKeys[number]);
      expect(question.reviewerNote).toContain("حل مستقل");
    }
  });

  it("imports the independently solved Grade 11 Maaz geometry question with the derived tangent-chord answer", () => {
    const expectedKeys: Record<string, number> = { "۱۶": 3, "۱۷": 1, "۱۸": 0, "۱۹": 1, "۲۰": 0, "۲۱": 2, "۲۲": 1, "۲۳": 3 };
    const batch = verifiedQuestions.filter((question) =>
      question.grade === "یازدهم" &&
      question.track === "ریاضی" &&
      question.subject === "هندسه" &&
      question.sourceTitle?.includes("آزمون ماز ۱۵ آبان ۱۴۰۵") &&
      Object.keys(expectedKeys).includes(question.sourceQuestionNumber ?? "")
    );
    expect(batch).toHaveLength(8);
    expect(batch.every((question) => question.chapter === "دایره" && question.options.length === 4)).toBe(true);
    for (const question of batch) {
      const number = question.sourceQuestionNumber ?? "";
      expect(question.correctIndex, number).toBe(expectedKeys[number]);
      expect(question.reviewerNote).toContain("حل");
    }
  });

  it("imports the independently solved Grade 11 Maaz statistics truth-table question", () => {
    const batch = verifiedQuestions.filter((question) =>
      question.grade === "یازدهم" &&
      question.track === "ریاضی" &&
      question.subject === "آمار و احتمال" &&
      question.sourceTitle?.includes("آزمون ماز ۱۵ آبان ۱۴۰۵") &&
      question.sourceQuestionNumber === "۲۴"
    );
    expect(batch).toHaveLength(1);
    expect(batch[0].chapter).toBe("آشنایی با منطق ریاضی");
    expect(batch[0].correctIndex).toBe(2);
  });
  it("imports six more independently solved Grade 11 Maaz logic questions", () => {
    const expectedKeys: Record<string, number> = { "۲۵": 2, "۲۶": 2, "۲۷": 3, "۲۸": 2, "۲۹": 1, "۳۰": 1 };
    const batch = verifiedQuestions.filter((question) =>
      question.grade === "یازدهم" &&
      question.track === "ریاضی" &&
      question.subject === "آمار و احتمال" &&
      question.sourceTitle?.includes("آزمون ماز ۱۵ آبان ۱۴۰۵") &&
      Object.keys(expectedKeys).includes(question.sourceQuestionNumber ?? "")
    );
    expect(batch).toHaveLength(6);
    expect(batch.every((question) => question.chapter === "آشنایی با منطق ریاضی" && question.options.length === 4)).toBe(true);
    const question26 = batch.find((question) => question.sourceQuestionNumber === "۲۶");
    expect(question26?.prompt).toContain("۳^x<۳۹");
    expect(question26?.options[2]).toContain("۵^x");
    expect(question26?.options[3]).toContain("۲^x");
    expect(question26?.correctIndex).toBe(2);
    for (const question of batch) {
      const number = question.sourceQuestionNumber ?? "";
      expect(question.correctIndex, number).toBe(expectedKeys[number]);
    }
  });
  it("imports ten reviewed Grade 11 humanities philosophy questions with exact Kankchi answer keys", () => {
    const expectedKeys: Record<string, number> = {
      "۸۱": 2, "۸۲": 1, "۸۳": 2, "۸۴": 3, "۸۵": 1,
      "۸۶": 1, "۸۷": 0, "۸۸": 2, "۸۹": 3, "۹۰": 2,
    };
    const batch = verifiedQuestions.filter((question) =>
      question.grade === "یازدهم" &&
      question.track === "انسانی" &&
      question.subject === "فلسفه" &&
      question.sourceTitle?.includes("قلم‌چی ۱۵ آبان ۱۴۰۵") &&
      Object.keys(expectedKeys).includes(question.sourceQuestionNumber ?? "")
    );
    expect(batch).toHaveLength(10);
    expect(batch.every((question) => question.sourceStatus === "reviewed" && question.options.length === 4)).toBe(true);
    expect(batch.filter((question) => question.chapter === "ریشه و شاخه‌های فلسفه")).toHaveLength(5);
    expect(batch.filter((question) => question.chapter === "چیستی انسان")).toHaveLength(1);
    expect(batch.filter((question) => question.chapter === "فلسفه و زندگی")).toHaveLength(4);
    for (const question of batch) {
      const number = question.sourceQuestionNumber ?? "";
      expect(question.correctIndex, number).toBe(expectedKeys[number]);
      expect(question.reviewerNote).toContain("پاسخنامه");
    }
  });
  it("imports ten reviewed Grade 11 humanities history questions with exact Kankchi answer keys", () => {
    const expectedKeys: Record<string, number> = {
      "۶۱": 2, "۶۲": 2, "۶۳": 0, "۶۴": 1, "۶۵": 0,
      "۶۶": 0, "۶۷": 0, "۶۸": 1, "۶۹": 0, "۷۰": 2,
    };
    const batch = verifiedQuestions.filter((question) =>
      question.grade === "یازدهم" &&
      question.track === "انسانی" &&
      question.subject === "تاریخ" &&
      question.sourceTitle?.includes("قلم‌چی ۱۵ آبان ۱۴۰۵") &&
      Object.keys(expectedKeys).includes(question.sourceQuestionNumber ?? "")
    );
    expect(batch).toHaveLength(10);
    expect(batch.every((question) => question.sourceStatus === "reviewed" && question.options.length === 4)).toBe(true);
    expect(batch.filter((question) => question.chapter === "روش پژوهش در تاریخ؛ بررسی و سنجش اعتبار شواهد و مدارک")).toHaveLength(5);
    expect(batch.filter((question) => question.chapter === "منابع پژوهش در تاریخ اسلام و ایران دوران اسلامی")).toHaveLength(1);
    expect(batch.filter((question) => question.chapter === "اسلام در مکه")).toHaveLength(4);
    for (const question of batch) {
      const number = question.sourceQuestionNumber ?? "";
      expect(question.correctIndex, number).toBe(expectedKeys[number]);
      expect(question.reviewerNote).toContain("پاسخنامه");
    }
  });
  it("imports five reviewed Grade 11 humanities geography questions with exact Kankchi answer keys", () => {
    const expectedKeys: Record<string, number> = { "۷۱": 0, "۷۲": 3, "۷۳": 0, "۷۴": 1, "۷۵": 2 };
    const batch = verifiedQuestions.filter((question) =>
      question.grade === "یازدهم" &&
      question.track === "انسانی" &&
      question.subject === "جغرافیا" &&
      question.sourceTitle?.includes("قلم‌چی ۱۵ آبان ۱۴۰۵") &&
      Object.keys(expectedKeys).includes(question.sourceQuestionNumber ?? "")
    );
    expect(batch).toHaveLength(5);
    expect(batch.every((question) => question.chapter === "انسان و ناحیه" && question.options.length === 4)).toBe(true);
    for (const question of batch) {
      const number = question.sourceQuestionNumber ?? "";
      expect(question.correctIndex, number).toBe(expectedKeys[number]);
      expect(question.reviewerNote).toContain("پاسخنامه");
    }
  });
  it("imports nine reviewed Grade 11 humanities sociology questions with exact Kankchi answer keys", () => {
    const expectedKeys: Record<string, number> = {
      "۳۱": 3, "۳۲": 3, "۳۳": 1, "۳۴": 1, "۳۵": 2, "۳۶": 0,
      "۳۷": 3, "۳۸": 1, "۳۹": 1, "۴۰": 2,
    };
    const batch = verifiedQuestions.filter((question) =>
      question.grade === "یازدهم" &&
      question.track === "انسانی" &&
      question.subject === "جامعه‌شناسی" &&
      question.sourceTitle?.includes("قلم‌چی ۱۵ آبان ۱۴۰۵") &&
      Object.keys(expectedKeys).includes(question.sourceQuestionNumber ?? "")
    );
    expect(batch).toHaveLength(10);
    expect(batch.every((question) => question.sourceStatus === "reviewed" && question.options.length === 4)).toBe(true);
    expect(batch.filter((question) => question.chapter === "فرهنگ جهانی")).toHaveLength(4);
    expect(batch.filter((question) => question.chapter === "نمونه‌های فرهنگ جهانی (۱)")).toHaveLength(6);
    for (const question of batch) {
      const number = question.sourceQuestionNumber ?? "";
      expect(question.correctIndex, number).toBe(expectedKeys[number]);
      expect(question.reviewerNote).toContain("پاسخنامه");
    }
  });
  it("imports nine reviewed Grade 11 humanities psychology questions with exact Kankchi answer keys", () => {
    const expectedKeys: Record<string, number> = {
      "۴۱": 3, "۴۲": 2, "۴۳": 0, "۴۴": 2, "۴۵": 1, "۴۶": 3,
      "۴۷": 3, "۴۸": 1, "۴۹": 2, "۵۰": 2,
    };
    const batch = verifiedQuestions.filter((question) =>
      question.grade === "یازدهم" &&
      question.track === "انسانی" &&
      question.subject === "روان‌شناسی" &&
      question.sourceTitle?.includes("قلم‌چی ۱۵ آبان ۱۴۰۵") &&
      Object.keys(expectedKeys).includes(question.sourceQuestionNumber ?? "")
    );
    expect(batch).toHaveLength(10);
    expect(batch.every((question) => question.sourceStatus === "reviewed" && question.options.length === 4)).toBe(true);
    expect(batch.filter((question) => question.chapter === "روان‌شناسی: تعریف و روش مورد مطالعه")).toHaveLength(6);
    expect(batch.filter((question) => question.chapter === "روان‌شناسی رشد")).toHaveLength(4);
    for (const question of batch) {
      const number = question.sourceQuestionNumber ?? "";
      expect(question.correctIndex, number).toBe(expectedKeys[number]);
      expect(question.reviewerNote).toContain("پاسخنامه");
    }
  });
  it("imports ten reviewed Grade 11 humanities Arabic questions with exact Kankchi answer keys", () => {
    const expectedKeys: Record<string, number> = {
      "۵۱": 2, "۵۲": 1, "۵۳": 3, "۵۴": 3, "۵۵": 0,
      "۵۶": 2, "۵۷": 3, "۵۸": 1, "۵۹": 2, "۶۰": 1,
    };
    const batch = verifiedQuestions.filter((question) =>
      question.grade === "یازدهم" &&
      question.track === "انسانی" &&
      question.subject === "عربی" &&
      question.sourceTitle?.includes("قلم‌چی ۱۵ آبان ۱۴۰۵") &&
      Object.keys(expectedKeys).includes(question.sourceQuestionNumber ?? "")
    );
    expect(batch).toHaveLength(10);
    expect(batch.every((question) => question.sourceStatus === "reviewed" && question.options.length === 4)).toBe(true);
    expect(batch.filter((question) => question.chapter === "مواعظ قیمة")).toHaveLength(10);
    for (const question of batch) {
      const number = question.sourceQuestionNumber ?? "";
      expect(question.correctIndex, number).toBe(expectedKeys[number]);
      expect(question.reviewerNote).toContain("پاسخنامه");
    }
  });
  it("imports five more reviewed Grade 11 humanities geography questions with exact Kankchi answer keys", () => {
    const expectedKeys: Record<string, number> = { "۷۶": 0, "۷۷": 3, "۷۸": 2, "۷۹": 2, "۸۰": 3 };
    const batch = verifiedQuestions.filter((question) =>
      question.grade === "یازدهم" &&
      question.track === "انسانی" &&
      question.subject === "جغرافیا" &&
      question.sourceTitle?.includes("قلم‌چی ۱۵ آبان ۱۴۰۵") &&
      Object.keys(expectedKeys).includes(question.sourceQuestionNumber ?? "")
    );
    expect(batch).toHaveLength(5);
    expect(batch.every((question) => question.sourceStatus === "reviewed" && question.options.length === 4)).toBe(true);
    expect(batch.filter((question) => question.chapter === "انسان و ناحیه")).toHaveLength(1);
    expect(batch.filter((question) => question.chapter === "نواحی آب و هوایی")).toHaveLength(4);
    expect(batch.some((question) => question.chapter === "نواحی طبیعی" || question.chapter === "نواحی آب‌وهوایی")).toBe(false);
    for (const question of batch) {
      const number = question.sourceQuestionNumber ?? "";
      expect(question.correctIndex, number).toBe(expectedKeys[number]);
      expect(question.reviewerNote).toContain("پاسخنامه");
    }
  });
  it("imports nine reviewed Grade 11 humanities literature questions with exact Kankchi answer keys", () => {
    const expectedKeys: Record<string, number> = {
      "۲۱": 3, "۲۳": 0, "۲۴": 3, "۲۵": 1, "۲۶": 1,
      "۲۷": 2, "۲۸": 1, "۲۹": 3, "۳۰": 1,
    };
    const batch = verifiedQuestions.filter((question) =>
      question.grade === "یازدهم" &&
      question.track === "انسانی" &&
      question.subject === "علوم و فنون ادبی" &&
      question.sourceTitle?.includes("قلم‌چی ۱۵ آبان ۱۴۰۵") &&
      Object.keys(expectedKeys).includes(question.sourceQuestionNumber ?? "")
    );
    expect(batch).toHaveLength(9);
    expect(batch.every((question) => question.sourceStatus === "reviewed" && question.options.length === 4)).toBe(true);
    expect(batch.every((question) => question.chapter === "تشبیه")).toBe(true);
    for (const question of batch) {
      const number = question.sourceQuestionNumber ?? "";
      expect(question.correctIndex, number).toBe(expectedKeys[number]);
      expect(question.reviewerNote).toContain("پاسخنامه");
    }
  });
  it("imports six reviewed Grade 11 humanities literature questions from the prosody and meaning section", () => {
    const expectedKeys: Record<string, number> = { "۱۱": 1, "۱۲": 3, "۱۳": 1, "۱۴": 1, "۱۵": 3, "۲۰": 0 };
    const batch = verifiedQuestions.filter((question) =>
      question.grade === "یازدهم" &&
      question.track === "انسانی" &&
      question.subject === "علوم و فنون ادبی" &&
      question.sourceTitle?.includes("قلم‌چی ۱۵ آبان ۱۴۰۵") &&
      Object.keys(expectedKeys).includes(question.sourceQuestionNumber ?? "")
    );
    expect(batch).toHaveLength(6);
    expect(batch.every((question) => question.sourceStatus === "reviewed" && question.options.length === 4)).toBe(true);
    expect(batch.filter((question) => question.chapter === "پایه‌های آوایی")).toHaveLength(5);
    expect(batch.filter((question) => question.chapter === "کل کتاب")).toHaveLength(1);
    for (const question of batch) {
      const number = question.sourceQuestionNumber ?? "";
      expect(question.correctIndex, number).toBe(expectedKeys[number]);
    }
  });
  it("imports three additional reviewed Grade 11 literature questions with Kankchi answer keys", () => {
    const expectedKeys: Record<string, number> = { "۱۶": 2, "۱۷": 1, "۱۹": 1, "۲۲": 1 };
    const batch = verifiedQuestions.filter((question) =>
      question.grade === "یازدهم" &&
      question.track === "انسانی" &&
      question.subject === "علوم و فنون ادبی" &&
      question.sourceTitle?.includes("قلم‌چی ۱۵ آبان ۱۴۰۵") &&
      Object.keys(expectedKeys).includes(question.sourceQuestionNumber ?? "")
    );
    expect(batch).toHaveLength(4);
    for (const question of batch) {
      const number = question.sourceQuestionNumber ?? "";
      expect(question.correctIndex, number).toBe(expectedKeys[number]);
      expect(question.sourceStatus).toBe("reviewed");
    }
  });

  it("imports independently authored Grade 11 experimental questions for identified chapter gaps", () => {
    const ids = [
      "authored-experimental11-biology-neural-control-synapse-01",
      "authored-experimental11-biology-neural-control-reflex-02",
      "authored-experimental11-physics-dc-series-parallel-03",
      "authored-experimental11-chemistry-polymer-04",
      "authored-experimental11-math-logarithm-domain-05",
    ];
    const batch = verifiedQuestions.filter((question) => ids.includes(question.id));
    expect(batch).toHaveLength(5);
    expect(batch.every((question) => question.sourceStatus === "reviewed")).toBe(true);
    expect(batch.every((question) => question.sourceTitle?.includes("تألیفی تحصیل‌یار"))).toBe(true);
    expect(batch.every((question) => question.options.length === 4)).toBe(true);
  });

  it("imports Grade 11 humanities literature question 18 with the official Kankchi key", () => {
    const question = verifiedQuestions.find((item) =>
      item.id === "upload-kankchi-human11-literature-prosody-pattern-18"
    );
    expect(question).toBeDefined();
    expect(question?.sourceStatus).toBe("reviewed");
    expect(question?.options).toHaveLength(4);
    expect(question?.correctIndex).toBe(0);
    expect(question?.chapter).toBe("پایه‌های آوایی");
  });

  it("reaches five reviewed questions in every Grade 11 chemistry chapter", () => {
    const chapters = [
      "قدر هدایای زمینی را بدانیم",
      "در پی غذای سالم",
      "پوشاک، نیازی پایان‌ناپذیر",
    ];
    for (const chapter of chapters) {
      const questions = verifiedQuestions.filter((question) =>
        question.track === "تجربی" &&
        question.grade === "یازدهم" &&
        question.subject === "شیمی" &&
        question.chapter === chapter &&
        ["official-exam-adapted", "mock-exam-adapted", "reviewed"].includes(question.sourceStatus ?? "")
      );
      expect(questions.length, chapter).toBeGreaterThanOrEqual(5);
    }
    const officialBatch = verifiedQuestions.filter((question) =>
      question.id.startsWith("verified-grade11-chem-1405-")
    );
    expect(officialBatch).toHaveLength(10);
    const expectedKeys: Record<string, number> = {
      "۲-الف": 0, "۳-ب": 0, "۳-پ": 0, "۷-الف": 2, "۹": 2,
      "۱۴-ب": 1, "۲-ت": 0, "۳-ت": 0, "۵-الف و ۵-ب": 0, "۶-ب": 1,
    };
    expect(officialBatch.every((question) =>
      question.sourceStatus === "official-exam-adapted" &&
      question.sourceTitle === "آزمون نهایی شیمی (۲) یازدهم تجربی – ۳ مرداد ۱۴۰۵" &&
      question.sourceUrl === "https://azmoon.medu.ir/" &&
      question.reviewerNote?.includes("گزینه‌های انحرافی تألیف شده‌اند") &&
      question.correctIndex === expectedKeys[question.sourceQuestionNumber ?? ""]
    )).toBe(true);
  });


  it("provides five reviewed Grade 11 experimental physics questions in every chapter", () => {
    const chapters = [
      "الکتریسیتهٔ ساکن",
      "جریان الکتریکی و مدارهای جریان مستقیم",
      "مغناطیس و القای الکترومغناطیسی",
    ];
    const batch = verifiedQuestions.filter((question) =>
      question.grade === "یازدهم" &&
      question.track === "تجربی" &&
      question.subject === "فیزیک" &&
      question.id.startsWith("authored-grade11-experimental-physics-")
    );
    expect(batch).toHaveLength(15);
    for (const chapter of chapters) {
      expect(batch.filter((question) => question.chapter === chapter), chapter).toHaveLength(5);
    }
    expect(batch.every((question) =>
      question.sourceStatus === "reviewed" &&
      question.sourceTitle === "تألیفی تحصیل‌یار بر اساس محتوای فیزیک (۲) یازدهم" &&
      question.options.length === 4 &&
      question.reviewerNote?.includes("به آزمون رسمی نسبت داده نشده")
    )).toBe(true);
    const expectedKeys: Record<string, number> = {
      "authored-grade11-experimental-physics-static-coulomb-01": 1,
      "authored-grade11-experimental-physics-static-field-02": 1,
      "authored-grade11-experimental-physics-static-capacitor-03": 2,
      "authored-grade11-experimental-physics-static-conductor-04": 1,
      "authored-grade11-experimental-physics-static-potential-05": 2,
      "authored-grade11-experimental-physics-dc-ohm-01": 1,
      "authored-grade11-experimental-physics-dc-series-02": 2,
      "authored-grade11-experimental-physics-dc-parallel-03": 0,
      "authored-grade11-experimental-physics-dc-internal-04": 0,
      "authored-grade11-experimental-physics-dc-power-05": 2,
      "authored-grade11-experimental-physics-mag-field-01": 2,
      "authored-grade11-experimental-physics-mag-force-02": 1,
      "authored-grade11-experimental-physics-mag-wire-03": 2,
      "authored-grade11-experimental-physics-mag-lenz-04": 1,
      "authored-grade11-experimental-physics-mag-induction-05": 2,
    };
    for (const question of batch) {
      expect(question.correctIndex, question.id).toBe(expectedKeys[question.id]);
    }
  });


  it("provides at least five reviewed questions in every Grade 11 experimental mathematics chapter", () => {
    const chapters = [
      "هندسه تحلیلی و جبر",
      "هندسه",
      "تابع",
      "مثلثات",
      "توابع نمایی و لگاریتمی",
    ];
    const batch = verifiedQuestions.filter((question) =>
      question.id.startsWith("authored-grade11-experimental-math-")
    );
    expect(batch).toHaveLength(24);
    const expectedNewPerChapter: Record<string, number> = {
      "هندسه تحلیلی و جبر": 5,
      "هندسه": 5,
      "تابع": 5,
      "مثلثات": 5,
      "توابع نمایی و لگاریتمی": 4,
    };
    for (const chapter of chapters) {
      const allReviewed = verifiedQuestions.filter((question) =>
        question.grade === "یازدهم" &&
        question.track === "تجربی" &&
        question.subject === "ریاضی" &&
        question.chapter === chapter &&
        ["official-exam-adapted", "mock-exam-adapted", "reviewed"].includes(question.sourceStatus ?? "")
      );
      expect(allReviewed.length, chapter).toBeGreaterThanOrEqual(5);
      expect(batch.filter((question) => question.chapter === chapter), chapter).toHaveLength(expectedNewPerChapter[chapter]);
    }
    expect(batch.every((question) =>
      question.grade === "یازدهم" &&
      question.track === "تجربی" &&
      question.subject === "ریاضی" &&
      question.sourceStatus === "reviewed" &&
      question.sourceTitle === "تألیفی تحصیل‌یار بر اساس محتوای ریاضی (۲) یازدهم تجربی" &&
      question.reviewerNote?.includes("به آزمون رسمی نسبت داده نشده")
    )).toBe(true);
    const expectedKeys: Record<string, number> = {
      "authored-grade11-experimental-math-analytic-distance-01": 2,
      "authored-grade11-experimental-math-analytic-line-02": 0,
      "authored-grade11-experimental-math-analytic-roots-03": 2,
      "authored-grade11-experimental-math-analytic-discriminant-04": 1,
      "authored-grade11-experimental-math-analytic-vertex-05": 0,
      "authored-grade11-experimental-math-geometry-chord-01": 2,
      "authored-grade11-experimental-math-geometry-inscribed-angle-02": 1,
      "authored-grade11-experimental-math-geometry-tangent-03": 2,
      "authored-grade11-experimental-math-geometry-cyclic-04": 2,
      "authored-grade11-experimental-math-geometry-similar-05": 1,
      "authored-grade11-experimental-math-function-domain-01": 1,
      "authored-grade11-experimental-math-function-value-02": 1,
      "authored-grade11-experimental-math-function-composition-03": 1,
      "authored-grade11-experimental-math-function-inverse-04": 1,
      "authored-grade11-experimental-math-function-range-05": 1,
      "authored-grade11-experimental-math-trig-special-angle-01": 1,
      "authored-grade11-experimental-math-trig-equation-02": 1,
      "authored-grade11-experimental-math-trig-identity-03": 1,
      "authored-grade11-experimental-math-trig-ratio-04": 0,
      "authored-grade11-experimental-math-trig-cos-equation-05": 1,
      "authored-grade11-experimental-math-exp-power-01": 2,
      "authored-grade11-experimental-math-exp-log-02": 1,
      "authored-grade11-experimental-math-exp-log-equation-03": 3,
      "authored-grade11-experimental-math-exp-equation-04": 1,
    };
    for (const question of batch) {
      expect(question.correctIndex, question.id).toBe(expectedKeys[question.id]);
    }
  });


  it("covers every Grade 11 mathematics-track Physics 2 chapter with official-exam-adapted questions", () => {
    const chapters = [
      "الکتریسیتهٔ ساکن",
      "جریان الکتریکی و مدارهای جریان مستقیم",
      "مغناطیس",
      "القای الکترومغناطیسی و جریان متناوب",
    ];
    const batch = verifiedQuestions.filter((question) =>
      question.id.startsWith("official-adapted-grade11-math-physics-1405-")
    );
    expect(batch).toHaveLength(19);
    const expectedNewPerChapter: Record<string, number> = {
      "الکتریسیتهٔ ساکن": 4,
      "جریان الکتریکی و مدارهای جریان مستقیم": 5,
      "مغناطیس": 5,
      "القای الکترومغناطیسی و جریان متناوب": 5,
    };
    for (const chapter of chapters) {
      const allReviewed = verifiedQuestions.filter((question) =>
        question.grade === "یازدهم" &&
        question.track === "ریاضی" &&
        question.subject === "فیزیک" &&
        question.chapter === chapter &&
        question.sourceStatus === "official-exam-adapted"
      );
      expect(allReviewed.length, chapter).toBeGreaterThanOrEqual(5);
      expect(batch.filter((question) => question.chapter === chapter), chapter)
        .toHaveLength(expectedNewPerChapter[chapter]);
    }
    expect(batch.every((question) =>
      question.grade === "یازدهم" &&
      question.track === "ریاضی" &&
      question.subject === "فیزیک" &&
      question.sourceStatus === "official-exam-adapted" &&
      question.sourceTitle === "آزمون نهایی فیزیک (۲) یازدهم رشته ریاضی، ۳ مرداد ۱۴۰۵؛ مرکز ارزشیابی و تضمین کیفیت نظام آموزش و پرورش" &&
      question.reviewerNote?.includes("گزینه‌های انحرافی تألیفی‌اند") &&
      question.options.length === 4 &&
      question.correctIndex >= 0 &&
      question.correctIndex < 4
    )).toBe(true);
    const expectedKeys: Record<string, number> = {
      "official-adapted-grade11-math-physics-1405-electrostatic-conductor-01": 0,
      "official-adapted-grade11-math-physics-1405-electrostatic-drop-field-02": 1,
      "official-adapted-grade11-math-physics-1405-electrostatic-surface-charge-03": 2,
      "official-adapted-grade11-math-physics-1405-electrostatic-isolated-capacitor-04": 0,
      "official-adapted-grade11-math-physics-1405-dc-wire-area-01": 1,
      "official-adapted-grade11-math-physics-1405-dc-battery-capacity-02": 2,
      "official-adapted-grade11-math-physics-1405-dc-temperature-resistance-03": 1,
      "official-adapted-grade11-math-physics-1405-dc-ldr-04": 1,
      "official-adapted-grade11-math-physics-1405-dc-battery-internal-resistance-05": 0,
      "official-adapted-grade11-math-physics-1405-magnet-parallel-wires-01": 0,
      "official-adapted-grade11-math-physics-1405-magnet-moving-charge-02": 1,
      "official-adapted-grade11-math-physics-1405-magnet-circular-coil-turns-03": 3,
      "official-adapted-grade11-math-physics-1405-magnet-soft-iron-04": 0,
      "official-adapted-grade11-math-physics-1405-magnet-wire-aligned-field-05": 0,
      "official-adapted-grade11-math-physics-1405-induction-flux-emf-01": 1,
      "official-adapted-grade11-math-physics-1405-induction-field-from-flux-02": 1,
      "official-adapted-grade11-math-physics-1405-induction-moving-loop-03": 2,
      "official-adapted-grade11-math-physics-1405-induction-inductor-energy-04": 2,
      "official-adapted-grade11-math-physics-1405-induction-ac-current-equation-05": 1,
    };
    for (const question of batch) {
      expect(question.correctIndex, question.id).toBe(expectedKeys[question.id]);
    }
  });

  it("provides at least five reviewed questions in identified Grade 11 humanities lessons", () => {
    const batch = verifiedQuestions.filter((question) =>
      question.id.startsWith("grade11-gap-authored-") &&
      (!question.id.startsWith("grade11-gap-authored-psych-") ||
        question.id.startsWith("grade11-gap-authored-psych-development-"))
    );
    expect(batch).toHaveLength(13);
    const expected: Array<[string, string, string, number]> = [
      ["انسانی", "جغرافیا", "نواحی آب و هوایی", 5],
      ["انسانی", "جامعه‌شناسی", "فرهنگ جهانی", 5],
      ["انسانی", "روان‌شناسی", "روان‌شناسی رشد", 5],
      ["انسانی", "فلسفه", "چیستی انسان", 5],
      ["انسانی", "فلسفه", "فلسفه و زندگی", 5],
      ["انسانی", "تاریخ", "منابع پژوهش در تاریخ اسلام و ایران دوران اسلامی", 5],
      ["انسانی", "تاریخ", "روش پژوهش در تاریخ؛ بررسی و سنجش اعتبار شواهد و مدارک", 5],
      ["انسانی", "تاریخ", "اسلام در مکه", 5],
    ];
    for (const [track, subject, chapter, minimum] of expected) {
      const count = verifiedQuestions.filter((question) =>
        question.grade === "یازدهم" &&
        question.track === track &&
        question.subject === subject &&
        question.chapter === chapter &&
        ["reviewed", "official-exam-adapted", "mock-exam-adapted"].includes(question.sourceStatus ?? "") &&
        question.options.length === 4 &&
        question.correctIndex >= 0 &&
        question.correctIndex < 4
      ).length;
      expect(count, `${subject} / ${chapter}`).toBeGreaterThanOrEqual(minimum);
    }
    expect(batch.every((question) =>
      question.grade === "یازدهم" &&
      question.track === "انسانی" &&
      question.sourceStatus === "reviewed" &&
      question.sourceTitle?.includes("کتاب") &&
      question.reviewerNote?.includes("به هیچ آزمون رسمی نسبت داده نشده")
    )).toBe(true);
  });

  it("has five reviewed authored questions for each of the seven official Grade 11 humanities Math and Statistics lessons", () => {
    const chapters = [
      "گزاره‌ها و ترکیب گزاره‌ها",
      "استدلال ریاضی",
      "توابع ثابت، چند ضابطه‌ای و همانی",
      "توابع پلکانی و قدر مطلقی",
      "اعمال بر روی توابع",
      "شاخص‌های آماری",
      "سری‌های زمانی",
    ];
    const isOurAuthoredQuestion = (question: typeof verifiedQuestions[number]) =>
      question.grade === "یازدهم" && question.track === "انسانی" &&
      question.subject === "ریاضی و آمار" &&
      question.sourceUrl?.includes("Amar-EM-11") === true;
    for (const chapter of chapters) {
      const questions = verifiedQuestions.filter((question) =>
        isOurAuthoredQuestion(question) && question.chapter === chapter &&
        question.sourceStatus === "reviewed"
      );
      expect(questions, chapter).toHaveLength(5);
    }
    const authored = verifiedQuestions.filter(isOurAuthoredQuestion);
    expect(authored).toHaveLength(35);
    expect(authored.every((question) =>
      question.sourceTitle?.includes("کتاب رسمی ریاضی و آمار (۲)") &&
      question.reviewerNote?.includes("سؤال تألیفی")
    )).toBe(true);

    const catalog = buildGradeSpecificCatalog(verifiedQuestions
      .filter((question) => question.grade === "یازدهم")
      .map(({ track, grade, subject, chapter, sourceStatus }) => ({ track, grade, subject, chapter, sourceStatus })));
    const mathStatistics = catalog.find((book) =>
      book.grade === "یازدهم" && book.track === "انسانی" && book.subject === "ریاضی و آمار"
    );
    expect(mathStatistics?.chapters).toEqual(chapters);
    expect(mathStatistics?.chapters).not.toContain("آشنایی با منطق و استدلال ریاضی");
  });

  it("reaches at least five reviewed questions in every Grade 11 Math-track Calculus chapter", () => {
    const chapters = ["جبر و معادله", "تابع", "توابع نمایی و لگاریتمی", "مثلثات", "حد و پیوستگی"];
    for (const chapter of chapters) {
      const count = verifiedQuestions.filter((question) =>
        question.grade === "یازدهم" && question.track === "ریاضی" &&
        question.subject === "حسابان" && question.chapter === chapter &&
        ["reviewed", "official-exam-adapted", "mock-exam-adapted"].includes(question.sourceStatus ?? "")
      ).length;
      expect(count, chapter).toBeGreaterThanOrEqual(5);
    }
    const authored = verifiedQuestions.filter((question) => question.id.startsWith("function-0") ||
      question.id.startsWith("exp-0") || question.id.startsWith("trig-0") || question.id.startsWith("limit-0"));
    expect(authored).toHaveLength(20);
    expect(authored.every((question) => question.sourceTitle?.includes("سؤال تألیفی") && question.reviewerNote?.includes("تألیفی"))).toBe(true);
  });


  it("matches the official Grade 11 Geometry 2 chapter map and reaches five reviewed questions per chapter", () => {
    const chapters = ["دایره", "تبدیل‌های هندسی و کاربردها", "روابط طولی در مثلث"];
    const book = curriculumCatalog.find((entry) =>
      entry.grade === "یازدهم" && entry.track === "ریاضی" && entry.subject === "هندسه"
    );
    expect(book?.chapters).toEqual(chapters);
    expect(book?.chapters).not.toContain("تجسم فضایی");
    for (const chapter of chapters) {
      const count = verifiedQuestions.filter((question) =>
        question.grade === "یازدهم" && question.track === "ریاضی" &&
        question.subject === "هندسه" && question.chapter === chapter &&
        ["reviewed", "official-exam-adapted", "mock-exam-adapted"].includes(question.sourceStatus ?? "")
      ).length;
      expect(count, chapter).toBeGreaterThanOrEqual(5);
    }
    const batch = verifiedQuestions.filter((question) =>
      question.id.startsWith("authored-grade11-math-geometry-")
    );
    expect(batch).toHaveLength(10);
    expect(batch.filter((question) => question.chapter === "تبدیل‌های هندسی و کاربردها")).toHaveLength(5);
    expect(batch.filter((question) => question.chapter === "روابط طولی در مثلث")).toHaveLength(5);
    expect(batch.every((question) =>
      question.sourceStatus === "reviewed" &&
      question.sourceTitle?.includes("چاپ دهم ۱۴۰۵") &&
      question.sourceUrl === "https://dl.daneshchi.ir/file/chap-school/Hendese-Riazi-11_Daneshchi.iR.pdf" &&
      question.reviewerNote?.includes("سؤال تألیفی")
    )).toBe(true);
    const expectedKeys: Record<string, number> = {
      "authored-grade11-math-geometry-reflection-01": 2,
      "authored-grade11-math-geometry-translation-02": 0,
      "authored-grade11-math-geometry-rotation-03": 3,
      "authored-grade11-math-geometry-homothety-04": 1,
      "authored-grade11-math-geometry-symmetry-05": 2,
      "authored-grade11-math-geometry-sine-rule-01": 1,
      "authored-grade11-math-geometry-cosine-rule-02": 1,
      "authored-grade11-math-geometry-bisector-ratio-03": 1,
      "authored-grade11-math-geometry-bisector-length-04": 1,
      "authored-grade11-math-geometry-heron-05": 1
    };
    for (const question of batch) {
      expect(question.correctIndex, question.id).toBe(expectedKeys[question.id]);
    }
  });


  it("matches the official seven-chapter Grade 11 Experimental Math 2 contents and fills chapters 6 and 7", () => {
    const chapters = ["هندسه تحلیلی و جبر", "هندسه", "تابع", "مثلثات", "توابع نمایی و لگاریتمی", "حد و پیوستگی", "آمار و احتمال"];
    const book = curriculumCatalog.find((entry) =>
      entry.grade === "یازدهم" && entry.track === "تجربی" && entry.subject === "ریاضی"
    );
    expect(book?.chapters).toEqual(chapters);
    for (const chapter of chapters) {
      const count = verifiedQuestions.filter((question) =>
        question.grade === "یازدهم" && question.track === "تجربی" &&
        question.subject === "ریاضی" && question.chapter === chapter &&
        ["reviewed", "official-exam-adapted", "mock-exam-adapted"].includes(question.sourceStatus ?? "")
      ).length;
      expect(count, chapter).toBeGreaterThanOrEqual(5);
    }
    const batch = verifiedQuestions.filter((question) =>
      question.id.startsWith("grade11-experimental-math-gap-")
    );
    expect(batch).toHaveLength(10);
    expect(batch.filter((question) => question.chapter === "حد و پیوستگی")).toHaveLength(5);
    expect(batch.filter((question) => question.chapter === "آمار و احتمال")).toHaveLength(5);
    expect(batch.every((question) =>
      question.sourceStatus === "reviewed" &&
      question.sourceTitle?.includes("چاپ دهم ۱۴۰۵") &&
      question.sourceUrl === "https://dl.daneshchi.ir/file/chap-school/Rizai-Tajrobi-11_Daneshchi.pdf" &&
      question.reviewerNote?.includes("سؤال تألیفی")
    )).toBe(true);
    const expectedKeys: Record<string, number> = {
      "grade11-experimental-math-gap-limit-polynomial-01": 2,
      "grade11-experimental-math-gap-limit-factorization-02": 1,
      "grade11-experimental-math-gap-limit-one-sided-03": 1,
      "grade11-experimental-math-gap-continuity-parameter-04": 1,
      "grade11-experimental-math-gap-limit-rational-05": 3,
      "grade11-experimental-math-gap-conditional-probability-01": 2,
      "grade11-experimental-math-gap-independent-events-02": 1,
      "grade11-experimental-math-gap-descriptive-mean-03": 1,
      "grade11-experimental-math-gap-descriptive-range-04": 2,
      "grade11-experimental-math-gap-descriptive-variance-05": 1
    };
    for (const question of batch) {
      expect(question.correctIndex, question.id).toBe(expectedKeys[question.id]);
    }
  });


  it("provides five reviewed questions in each chapter of the shared Grade 11 Chemistry 2 book for the mathematics track", () => {
    const chapters = ["قدر هدایای زمینی را بدانیم", "در پی غذای سالم", "پوشاک، نیازی پایان‌ناپذیر"];
    const book = curriculumCatalog.find((entry) =>
      entry.grade === "یازدهم" && entry.track === "ریاضی" && entry.subject === "شیمی"
    );
    expect(book?.chapters).toEqual(chapters);
    for (const chapter of chapters) {
      const count = verifiedQuestions.filter((question) =>
        question.grade === "یازدهم" && question.track === "ریاضی" &&
        question.subject === "شیمی" && question.chapter === chapter &&
        ["reviewed", "official-exam-adapted", "mock-exam-adapted"].includes(question.sourceStatus ?? "")
      ).length;
      expect(count, chapter).toBeGreaterThanOrEqual(5);
    }
    const batch = verifiedQuestions.filter((question) =>
      question.id.startsWith("authored-grade11-math-chemistry-")
    );
    expect(batch).toHaveLength(15);
    expect(batch.every((question) =>
      question.sourceStatus === "reviewed" &&
      question.sourceTitle?.includes("مشترک رشته‌های ریاضی و تجربی") &&
      question.sourceUrl === "https://dl.daneshchi.ir/file/chap-school/Shimi-RT-11_Daneshchi.iR.pdf" &&
      question.reviewerNote?.includes("سؤال تألیفی")
    )).toBe(true);
    for (const chapter of chapters) {
      expect(batch.filter((question) => question.chapter === chapter), chapter).toHaveLength(5);
    }
    const expectedKeys: Record<string, number> = {
      "authored-grade11-math-chemistry-periodic-radius-01": 1,
      "authored-grade11-math-chemistry-transition-metals-02": 0,
      "authored-grade11-math-chemistry-thermite-stoichiometry-03": 2,
      "authored-grade11-math-chemistry-hydrocarbon-bonds-04": 2,
      "authored-grade11-math-chemistry-fractional-distillation-05": 1,
      "authored-grade11-math-chemistry-enthalpy-sign-01": 1,
      "authored-grade11-math-chemistry-calorimetry-02": 2,
      "authored-grade11-math-chemistry-iodine-sublimation-enthalpy-03": 0,
      "authored-grade11-math-chemistry-reaction-rate-catalyst-04": 1,
      "authored-grade11-math-chemistry-reaction-rate-temperature-05": 1,
      "authored-grade11-math-chemistry-esterification-01": 0,
      "authored-grade11-math-chemistry-polyester-02": 0,
      "authored-grade11-math-chemistry-polyamide-03": 0,
      "authored-grade11-math-chemistry-kevlar-04": 0,
      "authored-grade11-math-chemistry-polymer-degradation-05": 0
    };
    for (const question of batch) {
      expect(question.correctIndex, question.id).toBe(expectedKeys[question.id]);
    }
  });


  it("matches the official eleven-lesson Grade 11 Statistics and Probability map and verifies reviewed authored coverage", () => {
    const officialLessons = [
      "آشنایی با منطق ریاضی",
      "جبر مجموعه‌ها",
      "مبانی احتمال",
      "احتمال غیرهم‌شانس",
      "احتمال شرطی",
      "پیشامدهای مستقل و وابسته",
      "توصیف و نمایش داده‌ها",
      "معیارهای گرایش به مرکز",
      "معیارهای پراکندگی",
      "گردآوری داده‌ها",
      "برآورد"
    ];
    const book = curriculumCatalog.find((entry) =>
      entry.grade === "یازدهم" && entry.track === "ریاضی" && entry.subject === "آمار و احتمال"
    );
    expect(book?.chapters).toEqual(officialLessons);
    expect(book?.chapters).not.toContain("مجموعه و زیرمجموعه");
    expect(book?.chapters).not.toContain("قوانین و اعمال بین مجموعه‌ها");

    const reviewedChapters = [
      "آشنایی با منطق ریاضی",
      "جبر مجموعه‌ها",
      "مبانی احتمال",
      "احتمال غیرهم‌شانس"
    ];
    for (const chapter of reviewedChapters) {
      const count = verifiedQuestions.filter((question) =>
        question.grade === "یازدهم" && question.track === "ریاضی" &&
        question.subject === "آمار و احتمال" && question.chapter === chapter &&
        ["reviewed", "official-exam-adapted", "mock-exam-adapted"].includes(question.sourceStatus ?? "")
      ).length;
      expect(count, chapter).toBeGreaterThanOrEqual(5);
    }

    const setBatch = verifiedQuestions.filter((question) =>
      question.id.startsWith("authored-grade11-math-statistics-") &&
      !question.id.startsWith("authored-grade11-math-statistics-remaining-")
    );
    expect(setBatch).toHaveLength(10);
    expect(setBatch.every((question) => question.chapter === "جبر مجموعه‌ها")).toBe(true);

    const probabilityBatch = verifiedQuestions.filter((question) =>
      question.id.startsWith("authored-grade11-math-probability-")
    );
    expect(probabilityBatch).toHaveLength(10);
    expect(probabilityBatch.filter((question) => question.chapter === "مبانی احتمال")).toHaveLength(5);
    expect(probabilityBatch.filter((question) => question.chapter === "احتمال غیرهم‌شانس")).toHaveLength(5);

    for (const question of [...setBatch, ...probabilityBatch]) {
      expect(question.sourceStatus, question.id).toBe("reviewed");
      expect(question.sourceTitle, question.id).toContain("چاپ دهم ۱۴۰۵");
      expect(question.sourceUrl, question.id).toBe("https://dl.daneshchi.ir/file/chap-school/Amar-11_Daneshchi.iR.pdf");
      expect(question.reviewerNote, question.id).toContain("سؤال تألیفی");
      expect(question.options, question.id).toHaveLength(4);
      expect(question.correctIndex, question.id).toBeGreaterThanOrEqual(0);
      expect(question.correctIndex, question.id).toBeLessThan(4);
    }

    const expectedKeys: Record<string, number> = {
      "authored-grade11-math-statistics-subset-count-01": 2,
      "authored-grade11-math-statistics-proper-subset-count-02": 2,
      "authored-grade11-math-statistics-set-builder-03": 1,
      "authored-grade11-math-statistics-equal-sets-04": 1,
      "authored-grade11-math-statistics-subset-relation-05": 0,
      "authored-grade11-math-statistics-set-difference-01": 1,
      "authored-grade11-math-statistics-de-morgan-union-02": 1,
      "authored-grade11-math-statistics-de-morgan-intersection-03": 1,
      "authored-grade11-math-statistics-cartesian-cardinality-04": 1,
      "authored-grade11-math-statistics-cartesian-order-05": 1,
      "authored-grade11-math-probability-sample-space-two-dice-01": 2,
      "authored-grade11-math-probability-event-even-die-02": 1,
      "authored-grade11-math-probability-complement-probability-03": 1,
      "authored-grade11-math-probability-mutually-exclusive-union-04": 1,
      "authored-grade11-math-probability-general-union-probability-05": 0,
      "authored-grade11-math-probability-weighted-die-even-01": 2,
      "authored-grade11-math-probability-biased-coin-complement-02": 1,
      "authored-grade11-math-probability-weighted-teams-ratio-03": 1,
      "authored-grade11-math-probability-weighted-three-outcomes-04": 1,
      "authored-grade11-math-probability-weighted-dart-zones-05": 0
    };
    for (const question of [...setBatch, ...probabilityBatch]) {
      expect(question.correctIndex, question.id).toBe(expectedKeys[question.id]);
    }
  });

  it("reaches five reviewed authored questions in each of the seven remaining Grade 11 Statistics and Probability lessons", () => {
    const chapters = [
      "احتمال شرطی",
      "پیشامدهای مستقل و وابسته",
      "توصیف و نمایش داده‌ها",
      "معیارهای گرایش به مرکز",
      "معیارهای پراکندگی",
      "گردآوری داده‌ها",
      "برآورد"
    ];
    const batch = verifiedQuestions.filter((question) =>
      question.id.startsWith("authored-grade11-math-statistics-remaining-")
    );
    expect(batch).toHaveLength(35);
    for (const chapter of chapters) {
      const questions = batch.filter((question) => question.chapter === chapter);
      expect(questions, chapter).toHaveLength(5);
      expect(questions.every((question) =>
        question.grade === "یازدهم" &&
        question.track === "ریاضی" &&
        question.subject === "آمار و احتمال" &&
        question.sourceStatus === "reviewed" &&
        question.sourceTitle?.includes("چاپ دهم ۱۴۰۵") &&
        question.sourceUrl === "https://dl.daneshchi.ir/file/chap-school/Amar-11_Daneshchi.iR.pdf" &&
        question.reviewerNote?.includes("سؤال تألیفی") &&
        question.reviewerNote?.includes("بازبینی شده‌اند") &&
        question.options.length === 4 &&
        question.explanation.length > 20
      )).toBe(true);
    }
    const expectedKeys: Record<string, number> = {
      "authored-grade11-math-statistics-remaining-conditional-dice-sum-01": 1,
      "authored-grade11-math-statistics-remaining-conditional-urn-without-replacement-02": 2,
      "authored-grade11-math-statistics-remaining-conditional-number-divisibility-03": 1,
      "authored-grade11-math-statistics-remaining-conditional-total-probability-04": 1,
      "authored-grade11-math-statistics-remaining-conditional-bayes-test-05": 1,
      "authored-grade11-math-statistics-remaining-independent-coin-die-01": 1,
      "authored-grade11-math-statistics-remaining-dependent-draw-without-replacement-02": 0,
      "authored-grade11-math-statistics-remaining-independent-draw-with-replacement-03": 1,
      "authored-grade11-math-statistics-remaining-independence-product-criterion-04": 1,
      "authored-grade11-math-statistics-remaining-independent-union-05": 1,
      "authored-grade11-math-statistics-remaining-descriptive-relative-frequency-01": 2,
      "authored-grade11-math-statistics-remaining-descriptive-frequency-total-02": 2,
      "authored-grade11-math-statistics-remaining-descriptive-variable-type-03": 2,
      "authored-grade11-math-statistics-remaining-descriptive-graph-choice-04": 1,
      "authored-grade11-math-statistics-remaining-descriptive-pie-angle-05": 2,
      "authored-grade11-math-statistics-remaining-central-mean-01": 1,
      "authored-grade11-math-statistics-remaining-central-weighted-mean-02": 2,
      "authored-grade11-math-statistics-remaining-central-median-odd-03": 1,
      "authored-grade11-math-statistics-remaining-central-mode-04": 2,
      "authored-grade11-math-statistics-remaining-central-quartiles-05": 1,
      "authored-grade11-math-statistics-remaining-dispersion-variance-01": 1,
      "authored-grade11-math-statistics-remaining-dispersion-constant-shift-02": 2,
      "authored-grade11-math-statistics-remaining-dispersion-scale-03": 1,
      "authored-grade11-math-statistics-remaining-dispersion-coefficient-variation-04": 2,
      "authored-grade11-math-statistics-remaining-dispersion-iqr-05": 1,
      "authored-grade11-math-statistics-remaining-collection-population-sample-01": 1,
      "authored-grade11-math-statistics-remaining-collection-simple-random-02": 1,
      "authored-grade11-math-statistics-remaining-collection-stratified-03": 1,
      "authored-grade11-math-statistics-remaining-collection-cluster-04": 1,
      "authored-grade11-math-statistics-remaining-collection-data-method-05": 1,
      "authored-grade11-math-statistics-remaining-estimation-parameter-statistic-01": 1,
      "authored-grade11-math-statistics-remaining-estimation-point-estimate-02": 0,
      "authored-grade11-math-statistics-remaining-estimation-sample-mean-03": 1,
      "authored-grade11-math-statistics-remaining-estimation-interval-midpoint-04": 2,
      "authored-grade11-math-statistics-remaining-estimation-sample-size-05": 1
    };
    for (const question of batch) {
      expect(question.correctIndex, question.id).toBe(expectedKeys[question.id]);
      expect(question.correctIndex, question.id).toBeGreaterThanOrEqual(0);
      expect(question.correctIndex, question.id).toBeLessThan(4);
    }
  });



  it("reaches five reviewed questions in all eight Grade 11 humanities Psychology lessons", () => {
    const lessons = [
      "روان‌شناسی: تعریف و روش مورد مطالعه",
      "روان‌شناسی رشد",
      "احساس، توجه، ادراک",
      "حافظه و علل فراموشی",
      "تفکر (۱): حل مسئله",
      "تفکر (۲): تصمیم‌گیری",
      "انگیزه و نگرش",
      "روان‌شناسی سلامت"
    ];
    for (const chapter of lessons) {
      const count = verifiedQuestions.filter((question) =>
        question.grade === "یازدهم" &&
        question.track === "انسانی" &&
        question.subject === "روان‌شناسی" &&
        question.chapter === chapter &&
        ["reviewed", "official-exam-adapted", "mock-exam-adapted"].includes(question.sourceStatus ?? "")
      ).length;
      expect(count, chapter).toBeGreaterThanOrEqual(5);
    }
    const batch = verifiedQuestions.filter((question) =>
      question.id.startsWith("grade11-gap-authored-psych-") &&
      question.id !== "grade11-gap-authored-psych-development-05"
    );
    expect(batch).toHaveLength(29);
    const expectedPerLesson: Record<string, number> = {
      "احساس، توجه، ادراک": 5,
      "حافظه و علل فراموشی": 4,
      "تفکر (۱): حل مسئله": 5,
      "تفکر (۲): تصمیم‌گیری": 5,
      "انگیزه و نگرش": 5,
      "روان‌شناسی سلامت": 5
    };
    for (const [chapter, expected] of Object.entries(expectedPerLesson)) {
      expect(batch.filter((question) => question.chapter === chapter), chapter).toHaveLength(expected);
    }
    expect(batch.every((question) =>
      question.grade === "یازدهم" &&
      question.track === "انسانی" &&
      question.subject === "روان‌شناسی" &&
      question.sourceStatus === "reviewed" &&
      question.sourceTitle?.includes("سؤال تألیفی") &&
      question.sourceUrl === undefined &&
      question.reviewerNote?.includes("تألیفی و بازبینی‌شده") &&
      question.options.length === 4 &&
      question.correctIndex >= 0 &&
      question.correctIndex < 4 &&
      question.explanation.length > 20
    )).toBe(true);
  });

  it("completes all ten official Grade 11 humanities Philosophy lessons with five eligible reviewed questions each", () => {
    const lessons = [
      "چیستی فلسفه",
      "ریشه و شاخه‌های فلسفه",
      "آغاز تاریخی فلسفه",
      "فلسفه و زندگی",
      "زندگی بر اساس اندیشه",
      "امکان شناخت",
      "ابزارهای شناخت",
      "نگاهی به تاریخچه معرفت",
      "چیستی انسان",
      "انسان، موجود اخلاق‌گرا"
    ];
    const book = curriculumCatalog.find((item) =>
      item.grade === "یازدهم" && item.track === "انسانی" && item.subject === "فلسفه"
    );
    expect(book?.bookCode).toBe("111226");
    expect(book?.chapters).toEqual(lessons);

    for (const chapter of lessons) {
      const count = verifiedQuestions.filter((question) =>
        question.grade === "یازدهم" &&
        question.track === "انسانی" &&
        question.subject === "فلسفه" &&
        question.chapter === chapter &&
        ["reviewed", "official-exam-adapted", "mock-exam-adapted"].includes(question.sourceStatus ?? "") &&
        question.options.length === 4 &&
        question.correctIndex >= 0 &&
        question.correctIndex < 4 &&
        question.explanation.length > 20
      ).length;
      expect(count, chapter).toBeGreaterThanOrEqual(5);
    }

    const batch = verifiedQuestions.filter((question) =>
      question.id.startsWith("grade11-philosophy-gap-")
    );
    expect(batch).toHaveLength(34);
    const addedPerLesson: Record<string, number> = {
      "چیستی فلسفه": 5,
      "آغاز تاریخی فلسفه": 5,
      "زندگی بر اساس اندیشه": 5,
      "امکان شناخت": 5,
      "ابزارهای شناخت": 4,
      "نگاهی به تاریخچه معرفت": 5,
      "انسان، موجود اخلاق‌گرا": 5
    };
    for (const [chapter, expected] of Object.entries(addedPerLesson)) {
      expect(batch.filter((question) => question.chapter === chapter), chapter).toHaveLength(expected);
    }
    expect(batch.every((question) =>
      question.grade === "یازدهم" &&
      question.track === "انسانی" &&
      question.subject === "فلسفه" &&
      question.sourceStatus === "reviewed" &&
      question.sourceTitle?.includes("کتاب رسمی فلسفه (۱)") &&
      question.sourceUrl === "https://abadgaranedu.ir/wp-content/uploads/2019/01/school-book-humanities-11th-philosophy-abadgaranedu.ir_.pdf" &&
      question.reviewerNote?.includes("سؤال تألیفی") &&
      question.reviewerNote?.includes("ارجاع: صفحه‌های") &&
      question.options.length === 4 &&
      question.correctIndex >= 0 &&
      question.correctIndex < 4 &&
      question.explanation.length > 20
    )).toBe(true);

    const expectedKeys: Record<string, number> = {
      "grade11-philosophy-gap-lesson1-01": 1,
      "grade11-philosophy-gap-lesson1-02": 2,
      "grade11-philosophy-gap-lesson1-03": 0,
      "grade11-philosophy-gap-lesson1-04": 2,
      "grade11-philosophy-gap-lesson1-05": 0,
      "grade11-philosophy-gap-lesson3-01": 1,
      "grade11-philosophy-gap-lesson3-02": 1,
      "grade11-philosophy-gap-lesson3-03": 0,
      "grade11-philosophy-gap-lesson3-04": 1,
      "grade11-philosophy-gap-lesson3-05": 1,
      "grade11-philosophy-gap-lesson5-01": 1,
      "grade11-philosophy-gap-lesson5-02": 0,
      "grade11-philosophy-gap-lesson5-03": 1,
      "grade11-philosophy-gap-lesson5-04": 0,
      "grade11-philosophy-gap-lesson5-05": 1,
      "grade11-philosophy-gap-lesson6-01": 1,
      "grade11-philosophy-gap-lesson6-02": 1,
      "grade11-philosophy-gap-lesson6-03": 0,
      "grade11-philosophy-gap-lesson6-04": 2,
      "grade11-philosophy-gap-lesson6-05": 1,
      "grade11-philosophy-gap-lesson7-02": 0,
      "grade11-philosophy-gap-lesson7-03": 2,
      "grade11-philosophy-gap-lesson7-04": 1,
      "grade11-philosophy-gap-lesson7-05": 2,
      "grade11-philosophy-gap-lesson8-01": 1,
      "grade11-philosophy-gap-lesson8-02": 0,
      "grade11-philosophy-gap-lesson8-03": 1,
      "grade11-philosophy-gap-lesson8-04": 1,
      "grade11-philosophy-gap-lesson8-05": 2,
      "grade11-philosophy-gap-lesson10-01": 1,
      "grade11-philosophy-gap-lesson10-02": 2,
      "grade11-philosophy-gap-lesson10-03": 1,
      "grade11-philosophy-gap-lesson10-04": 1,
      "grade11-philosophy-gap-lesson10-05": 1
    };
    expect(Object.keys(expectedKeys)).toHaveLength(34);
    for (const question of batch) {
      expect(question.correctIndex, question.id).toBe(expectedKeys[question.id]);
    }
  });


  it("completes all eleven official Grade 11 humanities Geography lessons with at least five eligible reviewed questions", () => {
    const lessons = [
      "معنا و مفهوم ناحیه",
      "انسان و ناحیه",
      "نواحی آب و هوایی",
      "ناهمواری‌ها و اشکال زمین",
      "نواحی زیستی",
      "نواحی فرهنگی",
      "نواحی اقتصادی (کشاورزی و صنعتی)",
      "نواحی اقتصادی (تجارت و اقتصاد جهانی)",
      "معنا و مفهوم ناحیه سیاسی",
      "کشور، یک ناحیه سیاسی",
      "ژئوپلیتیک"
    ];
    const book = curriculumCatalog.find((item) =>
      item.grade === "یازدهم" && item.track === "انسانی" && item.subject === "جغرافیا"
    );
    expect(book?.bookCode).toBe("111218");
    expect(book?.chapters).toEqual(lessons);

    const counts: Record<string, number> = {};
    for (const chapter of lessons) {
      const count = verifiedQuestions.filter((question) =>
        question.grade === "یازدهم" &&
        question.track === "انسانی" &&
        question.subject === "جغرافیا" &&
        question.chapter === chapter &&
        ["reviewed", "official-exam-adapted", "mock-exam-adapted"].includes(question.sourceStatus ?? "") &&
        question.options.length === 4 &&
        question.correctIndex >= 0 &&
        question.correctIndex < 4 &&
        question.explanation.length > 20
      ).length;
      counts[chapter] = count;
      expect(count, chapter).toBeGreaterThanOrEqual(5);
    }
    expect(counts["معنا و مفهوم ناحیه"]).toBe(5);
    expect(counts["انسان و ناحیه"]).toBe(6);
    expect(counts["نواحی آب و هوایی"]).toBe(5);

    const batch = verifiedQuestions.filter((question) =>
      question.id.startsWith("grade11-geography-gap-")
    );
    expect(batch).toHaveLength(44);
    const addedPerLesson: Record<string, number> = {
      "معنا و مفهوم ناحیه": 4,
      "ناهمواری‌ها و اشکال زمین": 5,
      "نواحی زیستی": 5,
      "نواحی فرهنگی": 5,
      "نواحی اقتصادی (کشاورزی و صنعتی)": 5,
      "نواحی اقتصادی (تجارت و اقتصاد جهانی)": 5,
      "معنا و مفهوم ناحیه سیاسی": 5,
      "کشور، یک ناحیه سیاسی": 5,
      "ژئوپلیتیک": 5
    };
    for (const [chapter, expected] of Object.entries(addedPerLesson)) {
      expect(batch.filter((question) => question.chapter === chapter), chapter).toHaveLength(expected);
    }
    expect(batch.every((question) =>
      question.grade === "یازدهم" &&
      question.track === "انسانی" &&
      question.subject === "جغرافیا" &&
      question.sourceStatus === "reviewed" &&
      question.sourceTitle?.includes("کد ۱۱۱۲۱۸") &&
      question.sourceUrl === "https://abadgaranedu.ir/wp-content/uploads/2019/01/school-book-humanities-11th-geography-abadgaranedu.ir_.pdf" &&
      question.reviewerNote?.includes("سؤال تألیفی") &&
      question.reviewerNote?.includes("ارجاع: صفحه‌های") &&
      question.options.length === 4 &&
      question.correctIndex >= 0 &&
      question.correctIndex < 4 &&
      question.explanation.length > 20
    )).toBe(true);

    const expectedKeys: Record<string, number> = {
      "grade11-geography-gap-lesson1-02": 0,
      "grade11-geography-gap-lesson1-03": 2,
      "grade11-geography-gap-lesson1-04": 1,
      "grade11-geography-gap-lesson1-05": 2,
      "grade11-geography-gap-lesson4-01": 1,
      "grade11-geography-gap-lesson4-02": 1,
      "grade11-geography-gap-lesson4-03": 2,
      "grade11-geography-gap-lesson4-04": 1,
      "grade11-geography-gap-lesson4-05": 0,
      "grade11-geography-gap-lesson5-01": 1,
      "grade11-geography-gap-lesson5-02": 0,
      "grade11-geography-gap-lesson5-03": 1,
      "grade11-geography-gap-lesson5-04": 0,
      "grade11-geography-gap-lesson5-05": 2,
      "grade11-geography-gap-lesson6-01": 0,
      "grade11-geography-gap-lesson6-02": 1,
      "grade11-geography-gap-lesson6-03": 0,
      "grade11-geography-gap-lesson6-04": 1,
      "grade11-geography-gap-lesson6-05": 0,
      "grade11-geography-gap-lesson7-01": 1,
      "grade11-geography-gap-lesson7-02": 2,
      "grade11-geography-gap-lesson7-03": 1,
      "grade11-geography-gap-lesson7-04": 2,
      "grade11-geography-gap-lesson7-05": 1,
      "grade11-geography-gap-lesson8-01": 1,
      "grade11-geography-gap-lesson8-02": 1,
      "grade11-geography-gap-lesson8-03": 0,
      "grade11-geography-gap-lesson8-04": 1,
      "grade11-geography-gap-lesson8-05": 1,
      "grade11-geography-gap-lesson9-01": 1,
      "grade11-geography-gap-lesson9-02": 1,
      "grade11-geography-gap-lesson9-03": 2,
      "grade11-geography-gap-lesson9-04": 1,
      "grade11-geography-gap-lesson9-05": 0,
      "grade11-geography-gap-lesson10-01": 1,
      "grade11-geography-gap-lesson10-02": 0,
      "grade11-geography-gap-lesson10-03": 1,
      "grade11-geography-gap-lesson10-04": 1,
      "grade11-geography-gap-lesson10-05": 1,
      "grade11-geography-gap-lesson11-01": 1,
      "grade11-geography-gap-lesson11-02": 0,
      "grade11-geography-gap-lesson11-03": 0,
      "grade11-geography-gap-lesson11-04": 1,
      "grade11-geography-gap-lesson11-05": 0
    };
    expect(Object.keys(expectedKeys)).toHaveLength(44);
    for (const question of batch) {
      expect(question.correctIndex, question.id).toBe(expectedKeys[question.id]);
    }
  });


  it("completes all sixteen official Grade 11 humanities History lessons with at least five eligible reviewed questions", () => {
    const lessons = [
      "منابع پژوهش در تاریخ اسلام و ایران دوران اسلامی",
      "روش پژوهش در تاریخ؛ بررسی و سنجش اعتبار شواهد و مدارک",
      "اسلام در مکه",
      "امت و حکومت نبوی در مدینه",
      "تثبیت و گسترش اسلام در دوران خلفای نخستین",
      "امویان بر مسند قدرت",
      "جهان اسلام در عصر خلافت عباسی",
      "اسلام در ایران؛ زمینه‌های ظهور تمدن ایرانی ـ اسلامی",
      "ظهور و گسترش تمدن ایرانی اسلامی",
      "ایران در دوران غزنوی، سلجوقی و خوارزمشاهی",
      "حکومت، جامعه و اقتصاد در عصر مغول تیموری",
      "فرهنگ و هنر در عصر مغول تیموری",
      "تحولات سیاسی و اقتصادی ایران در دوره صفوی",
      "فرهنگ و تمدن در عصر صفوی",
      "قرون وسطا",
      "رنسانس و عصر جدید"
    ];
    const book = curriculumCatalog.find((item) =>
      item.grade === "یازدهم" && item.track === "انسانی" && item.subject === "تاریخ"
    );
    expect(book?.bookCode).toBe("111219");
    expect(book?.chapters).toEqual(lessons);

    for (const chapter of lessons) {
      const count = verifiedQuestions.filter((question) =>
        question.grade === "یازدهم" &&
        question.track === "انسانی" &&
        question.subject === "تاریخ" &&
        question.chapter === chapter &&
        ["reviewed", "official-exam-adapted", "mock-exam-adapted"].includes(question.sourceStatus ?? "") &&
        question.options.length === 4 &&
        question.correctIndex >= 0 &&
        question.correctIndex < 4 &&
        question.explanation.length > 20
      ).length;
      expect(count, chapter).toBeGreaterThanOrEqual(5);
    }

    const batch = verifiedQuestions.filter((question) =>
      question.id.startsWith("grade11-history-gap-")
    );
    expect(batch).toHaveLength(59);
    const addedPerLesson: Record<string, number> = {
      "امت و حکومت نبوی در مدینه": 5,
      "تثبیت و گسترش اسلام در دوران خلفای نخستین": 5,
      "امویان بر مسند قدرت": 5,
      "جهان اسلام در عصر خلافت عباسی": 4,
      "اسلام در ایران؛ زمینه‌های ظهور تمدن ایرانی ـ اسلامی": 5,
      "ظهور و گسترش تمدن ایرانی اسلامی": 5,
      "حکومت، جامعه و اقتصاد در عصر مغول تیموری": 5,
      "فرهنگ و هنر در عصر مغول تیموری": 5,
      "تحولات سیاسی و اقتصادی ایران در دوره صفوی": 5,
      "فرهنگ و تمدن در عصر صفوی": 5,
      "قرون وسطا": 5,
      "رنسانس و عصر جدید": 5
    };
    for (const [chapter, expected] of Object.entries(addedPerLesson)) {
      expect(batch.filter((question) => question.chapter === chapter), chapter).toHaveLength(expected);
    }
    expect(batch.every((question) =>
      question.grade === "یازدهم" &&
      question.track === "انسانی" &&
      question.subject === "تاریخ" &&
      question.sourceStatus === "reviewed" &&
      question.sourceTitle?.includes("کد ۱۱۱۲۱۹") &&
      question.sourceUrl === "https://pin-pan.com/wp-content/uploads/2019/05/C111219.pdf" &&
      question.reviewerNote?.includes("سؤال تألیفی") &&
      question.reviewerNote?.includes("ارجاع: صفحه‌های") &&
      question.options.length === 4 &&
      question.correctIndex >= 0 &&
      question.correctIndex < 4 &&
      question.explanation.length > 20
    )).toBe(true);

    const expectedKeys: Record<string, number> = {
      "grade11-history-gap-lesson4-01": 1,
      "grade11-history-gap-lesson4-02": 0,
      "grade11-history-gap-lesson4-03": 0,
      "grade11-history-gap-lesson4-04": 0,
      "grade11-history-gap-lesson4-05": 1,
      "grade11-history-gap-lesson5-01": 1,
      "grade11-history-gap-lesson5-02": 1,
      "grade11-history-gap-lesson5-03": 0,
      "grade11-history-gap-lesson5-04": 0,
      "grade11-history-gap-lesson5-05": 0,
      "grade11-history-gap-lesson6-01": 0,
      "grade11-history-gap-lesson6-02": 2,
      "grade11-history-gap-lesson6-03": 1,
      "grade11-history-gap-lesson6-04": 0,
      "grade11-history-gap-lesson6-05": 1,
      "grade11-history-gap-lesson7-02": 0,
      "grade11-history-gap-lesson7-03": 1,
      "grade11-history-gap-lesson7-04": 2,
      "grade11-history-gap-lesson7-05": 0,
      "grade11-history-gap-lesson8-01": 0,
      "grade11-history-gap-lesson8-02": 1,
      "grade11-history-gap-lesson8-03": 0,
      "grade11-history-gap-lesson8-04": 1,
      "grade11-history-gap-lesson8-05": 0,
      "grade11-history-gap-lesson9-01": 0,
      "grade11-history-gap-lesson9-02": 1,
      "grade11-history-gap-lesson9-03": 0,
      "grade11-history-gap-lesson9-04": 0,
      "grade11-history-gap-lesson9-05": 1,
      "grade11-history-gap-lesson11-01": 0,
      "grade11-history-gap-lesson11-02": 0,
      "grade11-history-gap-lesson11-03": 0,
      "grade11-history-gap-lesson11-04": 0,
      "grade11-history-gap-lesson11-05": 1,
      "grade11-history-gap-lesson12-01": 0,
      "grade11-history-gap-lesson12-02": 0,
      "grade11-history-gap-lesson12-03": 0,
      "grade11-history-gap-lesson12-04": 0,
      "grade11-history-gap-lesson12-05": 0,
      "grade11-history-gap-lesson13-01": 0,
      "grade11-history-gap-lesson13-02": 0,
      "grade11-history-gap-lesson13-03": 0,
      "grade11-history-gap-lesson13-04": 0,
      "grade11-history-gap-lesson13-05": 0,
      "grade11-history-gap-lesson14-01": 0,
      "grade11-history-gap-lesson14-02": 0,
      "grade11-history-gap-lesson14-03": 0,
      "grade11-history-gap-lesson14-04": 0,
      "grade11-history-gap-lesson14-05": 0,
      "grade11-history-gap-lesson15-01": 0,
      "grade11-history-gap-lesson15-02": 0,
      "grade11-history-gap-lesson15-03": 0,
      "grade11-history-gap-lesson15-04": 0,
      "grade11-history-gap-lesson15-05": 0,
      "grade11-history-gap-lesson16-01": 0,
      "grade11-history-gap-lesson16-02": 0,
      "grade11-history-gap-lesson16-03": 0,
      "grade11-history-gap-lesson16-04": 0,
      "grade11-history-gap-lesson16-05": 0
    };
    expect(Object.keys(expectedKeys)).toHaveLength(59);
    for (const question of batch) {
      expect(question.correctIndex, question.id).toBe(expectedKeys[question.id]);
    }
  });


  it("completes all fifteen official Grade 11 humanities Sociology lessons with at least five eligible reviewed questions", () => {
    const lessons = [
      "جهان فرهنگی", "فرهنگ جهانی", "نمونه‌های فرهنگ جهانی (۱)", "نمونه‌های فرهنگ جهانی (۲)",
      "باورها و ارزش‌های بنیادین فرهنگ غرب", "چگونگی تکوین فرهنگ معاصر غرب", "جامعه جهانی",
      "تحولات نظام جهانی", "جهان دوقطبی", "جنگ‌ها و تقابل‌های جهانی",
      "بحران‌های اقتصادی و زیست‌محیطی", "بحران‌های معرفتی و معنوی", "سرآغاز بیداری اسلامی",
      "انقلاب اسلامی ایران؛ نقطه عطف بیداری اسلامی", "افق بیداری اسلامی"
    ];
    const book = curriculumCatalog.find((item) =>
      item.grade === "یازدهم" && item.track === "انسانی" && item.subject === "جامعه‌شناسی"
    );
    expect(book?.bookCode).toBe("111222");
    expect(book?.chapters).toEqual(lessons);
    for (const chapter of lessons) {
      const eligible = verifiedQuestions.filter((question) =>
        question.grade === "یازدهم" &&
        question.track === "انسانی" &&
        question.subject === "جامعه‌شناسی" &&
        question.chapter === chapter &&
        ["reviewed", "official-exam-adapted", "mock-exam-adapted"].includes(question.sourceStatus ?? "") &&
        question.options.length === 4 &&
        question.correctIndex >= 0 && question.correctIndex < 4 &&
        question.explanation.length > 20
      );
      expect(eligible.length, chapter).toBeGreaterThanOrEqual(5);
    }
    const eligibleTotal = verifiedQuestions.filter((question) =>
      question.grade === "یازدهم" && question.track === "انسانی" &&
      question.subject === "جامعه‌شناسی" && lessons.includes(question.chapter) &&
      ["reviewed", "official-exam-adapted", "mock-exam-adapted"].includes(question.sourceStatus ?? "") &&
      question.options.length === 4 && question.correctIndex >= 0 && question.correctIndex < 4 &&
      question.explanation.length > 20
    ).length;
    expect(eligibleTotal).toBe(77);
    expect(verifiedQuestions.filter((question) => question.grade === "یازدهم" && question.track === "انسانی" && question.subject === "جامعه‌شناسی" && question.chapter === "فرهنگ جهانی" && ["reviewed", "official-exam-adapted", "mock-exam-adapted"].includes(question.sourceStatus ?? "")).length).toBe(6);
    expect(verifiedQuestions.filter((question) => question.grade === "یازدهم" && question.track === "انسانی" && question.subject === "جامعه‌شناسی" && question.chapter === "نمونه‌های فرهنگ جهانی (۱)" && ["reviewed", "official-exam-adapted", "mock-exam-adapted"].includes(question.sourceStatus ?? "")).length).toBe(6);
    const batch = verifiedQuestions.filter((question) => question.id.startsWith("grade11-sociology-gap-"));
    expect(batch).toHaveLength(65);
    expect(batch.every((question) =>
      question.grade === "یازدهم" && question.track === "انسانی" &&
      question.subject === "جامعه‌شناسی" && question.sourceStatus === "reviewed" &&
      question.sourceTitle?.includes("سؤال تألیفی تحصیل‌یار") &&
      question.sourceUrl === "https://dl.daneshchi.ir/file/chap-school/JameeShenasi-EM-11_Daneshchi.iR.pdf" &&
      question.reviewerNote?.includes("ارجاع: صفحه‌های") &&
      question.options.length === 4 && question.correctIndex >= 0 &&
      question.correctIndex < 4 && question.explanation.length > 20
    )).toBe(true);
    for (const chapter of lessons) {
      expect(batch.filter((question) => question.chapter === chapter).length, chapter)
        .toBe(chapter === "فرهنگ جهانی" || chapter === "نمونه‌های فرهنگ جهانی (۱)" ? 0 : 5);
    }
  });

  it("completes all twelve official Grade 11 humanities Literature and Arts lessons with at least five eligible reviewed questions", () => {
    const lessons = [
      "تاریخ ادبیات فارسی در قرن‌های هفتم، هشتم و نهم",
      "پایه‌های آوایی",
      "تشبیه",
      "سبک‌شناسی قرن‌های هفتم، هشتم و نهم (سبک عراقی)",
      "پایه‌های آوایی همسان (۱)",
      "مجاز",
      "تاریخ ادبیات فارسی در قرن‌های دهم و یازدهم",
      "پایه‌های آوایی همسان (۲)",
      "استعاره",
      "سبک‌شناسی قرن‌های دهم و یازدهم (سبک هندی)",
      "پایه‌های آوایی همسان دولختی",
      "کنایه"
    ];
    const book = curriculumCatalog.find((item) =>
      item.grade === "یازدهم" && item.track === "انسانی" && item.subject === "علوم و فنون ادبی"
    );
    expect(book?.bookCode).toBe("111203");
    expect(book?.chapters).toEqual(lessons);
    for (const chapter of lessons) {
      const eligible = verifiedQuestions.filter((question) =>
        question.grade === "یازدهم" &&
        question.track === "انسانی" &&
        question.subject === "علوم و فنون ادبی" &&
        question.chapter === chapter &&
        ["reviewed", "official-exam-adapted", "mock-exam-adapted"].includes(question.sourceStatus ?? "") &&
        question.options.length === 4 &&
        question.correctIndex >= 0 && question.correctIndex < 4 &&
        question.explanation.length > 20
      );
      expect(eligible.length, chapter).toBeGreaterThanOrEqual(5);
    }
    const eligibleTotal = verifiedQuestions.filter((question) =>
      question.grade === "یازدهم" && question.track === "انسانی" &&
      question.subject === "علوم و فنون ادبی" && lessons.includes(question.chapter) &&
      ["reviewed", "official-exam-adapted", "mock-exam-adapted"].includes(question.sourceStatus ?? "") &&
      question.options.length === 4 && question.correctIndex >= 0 && question.correctIndex < 4 &&
      question.explanation.length > 20
    ).length;
    expect(eligibleTotal).toBeGreaterThanOrEqual(60);
    expect(verifiedQuestions.filter((question) => question.grade === "یازدهم" && question.track === "انسانی" && question.subject === "علوم و فنون ادبی" && question.chapter === "تشبیه" && ["reviewed", "official-exam-adapted", "mock-exam-adapted"].includes(question.sourceStatus ?? "")).length).toBeGreaterThanOrEqual(10);
    expect(verifiedQuestions.filter((question) => question.grade === "یازدهم" && question.track === "انسانی" && question.subject === "علوم و فنون ادبی" && question.chapter === "پایه‌های آوایی" && ["reviewed", "official-exam-adapted", "mock-exam-adapted"].includes(question.sourceStatus ?? "")).length).toBeGreaterThanOrEqual(9);
    const batch = verifiedQuestions.filter((question) => question.id.startsWith("grade11-literature-gap-"));
    expect(batch).toHaveLength(50);
    expect(batch.every((question) =>
      question.grade === "یازدهم" && question.track === "انسانی" &&
      question.subject === "علوم و فنون ادبی" && question.sourceStatus === "reviewed" &&
      question.sourceTitle?.includes("سؤال تألیفی تحصیل‌یار") &&
      question.sourceUrl === "https://abadgaranedu.ir/wp-content/uploads/2019/01/school-book-humanities-11th-literary-techniques-abadgaranedu.ir_.pdf" &&
      question.reviewerNote?.includes("ارجاع: صفحه‌های") &&
      question.options.length === 4 && question.correctIndex >= 0 &&
      question.correctIndex < 4 && question.explanation.length > 20
    )).toBe(true);
    for (const chapter of lessons) {
      expect(batch.filter((question) => question.chapter === chapter).length, chapter)
        .toBe(lessons.indexOf(chapter) === 1 || lessons.indexOf(chapter) === 2 ? 0 : 5);
    }
  });


  it("shares Dini questions across tracks while isolating the six humanities-only lessons", () => {
    expect(grade11DiniSharedChapters).toHaveLength(12);
    expect(grade11HumanitiesDiniExclusiveChapters).toHaveLength(6);
    const common = verifiedQuestions.filter(q => q.grade === "یازدهم" && q.track === "عمومی" && q.subject === "دین و زندگی" && q.chapter === "هدایت الهی");
    expect(common).toHaveLength(5);
    expect(common.every(isGrade11AssessmentQuestionEligible)).toBe(true);
    expect(isGrade11AssessmentQuestionEligible({grade:"یازدهم",track:"عمومی",subject:"دین و زندگی",chapter:"آخرین پیامبر"})).toBe(false);
    expect(canonicalizeGrade11AssessmentChapter("انسانی","دین و زندگی","معجزۀ جاودان")).toBe(canonicalizeGrade11AssessmentChapter("ریاضی","دین و زندگی","معجزه جاویدان"));
    expect(canonicalizeGrade11AssessmentChapter("انسانی","دین و زندگی","پیشوای اسوه")).toBe(canonicalizeGrade11AssessmentChapter("تجربی","دین و زندگی","پیشوایان اسوه"));
  });
  it("exposes one shared Dini lesson question set in all three track-specific catalogs", () => {
    const rows=[{track:"عمومی",grade:"یازدهم",subject:"دین و زندگی",chapter:"هدایت الهی",sourceStatus:"reviewed"}];
    const catalog=buildGradeSpecificCatalog(rows);
    for(const track of ["انسانی","ریاضی","تجربی"]) {
      const book=catalog.find(b=>b.grade==="یازدهم"&&b.track===track&&b.subject==="دین و زندگی");
      expect(book?.lessonCoverage?.find(l=>canonicalizeGrade11AssessmentChapter(track,"دین و زندگی",l.chapter)==="هدایت الهی")?.verifiedQuestionCount).toBe(1);
    }
  });


  it("reports complete Dini lesson coverage in all three tracks without cross-track leakage", () => {
    const diniRows = verifiedQuestions
      .filter((question) => question.grade === "یازدهم" && question.subject === "دین و زندگی")
      .map(({ track, grade, subject, chapter, sourceStatus }) => ({ track, grade, subject, chapter, sourceStatus }));
    const catalog = buildGradeSpecificCatalog(diniRows);

    for (const track of ["انسانی", "ریاضی", "تجربی"]) {
      const book = catalog.find((item) =>
        item.grade === "یازدهم" && item.track === track && item.subject === "دین و زندگی"
      );
      const expectedChapters = track === "انسانی"
        ? [...grade11DiniSharedChapters, ...grade11HumanitiesDiniExclusiveChapters]
        : [...grade11DiniSharedChapters];

      expect(book?.chapters).toHaveLength(expectedChapters.length);
      expect(book?.lessonCoverage).toHaveLength(expectedChapters.length);
      for (const chapter of expectedChapters) {
        const lesson = book?.lessonCoverage?.find((item) =>
          canonicalizeGrade11AssessmentChapter(track, "دین و زندگی", item.chapter) ===
          canonicalizeGrade11AssessmentChapter(track, "دین و زندگی", chapter)
        );
        expect(lesson, `${track} / ${chapter}`).toBeTruthy();
        expect(lesson?.verifiedQuestionCount, `${track} / ${chapter}`).toBe(5);
        expect(lesson?.targetMet, `${track} / ${chapter}`).toBe(true);
      }
      if (track !== "انسانی") {
        for (const exclusiveChapter of grade11HumanitiesDiniExclusiveChapters) {
          expect(book?.chapters).not.toContain(exclusiveChapter);
        }
      }
    }
  });

  it("completes all three shared Grade 11 English lessons with five reviewed original questions each", () => {
    const chapters = ["Understanding People", "A Healthy Lifestyle", "Art and Culture"];
    expect(verifiedGrade11English2).toHaveLength(15);
    expect(verifiedGrade11English2.every((question) =>
      question.grade === "یازدهم" &&
      question.track === "عمومی" &&
      question.subject === "زبان انگلیسی" &&
      question.sourceStatus === "reviewed" &&
      question.sourceTitle?.includes("سؤال تألیفی تحصیل‌یار") &&
      question.sourceUrl?.startsWith("https://www.roshd.ir/") &&
      question.reviewerNote?.includes("AUTHORED/ORIGINAL") &&
      question.options.length === 4 &&
      question.correctIndex >= 0 && question.correctIndex < 4 &&
      question.explanation.length > 20
    )).toBe(true);

    for (const chapter of chapters) {
      const batch = verifiedGrade11English2.filter((question) => question.chapter === chapter);
      expect(batch, chapter).toHaveLength(5);
      expect(batch.every(isGrade11AssessmentQuestionEligible)).toBe(true);
      expect(verifiedQuestions.filter((question) =>
        question.grade === "یازدهم" &&
        question.track === "عمومی" &&
        question.subject === "زبان انگلیسی" &&
        question.chapter === chapter
      )).toHaveLength(5);
    }

    const rows = verifiedQuestions
      .filter((question) => question.grade === "یازدهم" && question.subject === "زبان انگلیسی")
      .map(({ track, grade, subject, chapter, sourceStatus }) => ({ track, grade, subject, chapter, sourceStatus }));
    const catalog = buildGradeSpecificCatalog(rows);
    const book = catalog.find((item) =>
      item.grade === "یازدهم" && item.track === "عمومی" && item.subject === "زبان انگلیسی"
    );
    expect(book?.chapters).toEqual(chapters);
    expect(book?.lessonCoverage).toHaveLength(3);
    for (const chapter of chapters) {
      const lesson = book?.lessonCoverage?.find((item) => item.chapter === chapter);
      expect(lesson?.verifiedQuestionCount, chapter).toBe(5);
      expect(lesson?.targetMet, chapter).toBe(true);
    }
  });

  it("adds five reviewed original questions for shared Dini Lesson 2 only once", () => {
    expect(verifiedGrade11DiniSharedLesson2).toHaveLength(5);
    expect(verifiedGrade11DiniSharedLesson2.every(q =>
      q.grade === "یازدهم" && q.track === "عمومی" &&
      q.subject === "دین و زندگی" && q.chapter === "تداوم هدایت" &&
      q.sourceStatus === "reviewed" &&
      q.sourceTitle?.includes("سؤال تألیفی تحصیل‌یار") &&
      q.reviewerNote?.includes("AUTHORED/ORIGINAL") &&
      q.options.length === 4 && q.correctIndex >= 0 &&
      q.correctIndex < 4 && q.explanation.length > 20
    )).toBe(true);
    expect(verifiedQuestions.filter(q =>
      q.grade === "یازدهم" && q.track === "عمومی" &&
      q.subject === "دین و زندگی" && q.chapter === "تداوم هدایت"
    )).toHaveLength(5);
  });


  it("completes all six humanities-exclusive Grade 11 Dini lessons with five reviewed original questions each", () => {
    const batches = [
      ["آخرین پیامبر", verifiedGrade11HumanitiesDiniLesson3],
      ["جان و جانشین پیامبر (ص)", verifiedGrade11HumanitiesDiniLesson8],
      ["جهاد در راستای ولایت ظاهری", verifiedGrade11HumanitiesDiniLesson11],
      ["در انتظار ظهور", verifiedGrade11HumanitiesDiniLesson13],
      ["رهبری و مردم", verifiedGrade11HumanitiesDiniLesson15],
      ["زمینه‌های پیوند", verifiedGrade11HumanitiesDiniLesson17],
    ] as const;
    expect(grade11HumanitiesDiniExclusiveChapters).toEqual(batches.map(([chapter]) => chapter));
    const ids = batches.flatMap(([, batch]) => batch.map((question) => question.id));
    expect(ids).toHaveLength(30);
    expect(new Set(ids).size).toBe(30);
    for (const [chapter, batch] of batches) {
      expect(batch, chapter).toHaveLength(5);
      expect(batch.every((question) =>
        question.grade === "یازدهم" &&
        question.track === "انسانی" &&
        question.subject === "دین و زندگی" &&
        question.chapter === chapter &&
        question.sourceStatus === "reviewed" &&
        question.sourceTitle?.includes("سؤال تألیفی تحصیل‌یار") &&
        question.reviewerNote?.includes("AUTHORED/ORIGINAL") &&
        question.reviewerNote?.includes("صفحات مرجع") &&
        question.sourceUrl?.startsWith("https://1xai.ir/darsnameh/") &&
        question.options.length === 4 &&
        question.correctIndex >= 0 && question.correctIndex < 4 &&
        question.explanation.length > 20
      )).toBe(true);
      expect(batch.every(isGrade11AssessmentQuestionEligible)).toBe(true);
      expect(verifiedQuestions.filter((question) =>
        question.grade === "یازدهم" && question.track === "انسانی" &&
        question.subject === "دین و زندگی" && question.chapter === chapter
      )).toHaveLength(5);
      expect(verifiedQuestions.filter((question) =>
        question.grade === "یازدهم" && question.track === "عمومی" &&
        question.subject === "دین و زندگی" && question.chapter === chapter
      )).toHaveLength(0);
    }
  });

  it("maps all 18 official Grade 11 Persian lessons and preserves the eight chapter groupings", () => {
    const rows = verifiedQuestions
      .filter((question) => question.grade === "یازدهم")
      .map(({ track, grade, subject, chapter, sourceStatus }) => ({ track, grade, subject, chapter, sourceStatus }));
    const catalog = buildGradeSpecificCatalog(rows);
    const persian = catalog.find((book) =>
      book.grade === "یازدهم" && book.track === "عمومی" && book.subject === "فارسی"
    );
    expect(persian?.bookCode).toBe("111201");
    expect(persian?.chapters).toEqual([
      "نیکی", "قاضی بُست", "در امواج سند", "درس آزاد (۱)", "آغازگری تنها",
      "پروردهٔ عشق", "باران محبت", "در کوی عاشقان", "ذوق لطیف", "بانگ جرس",
      "یاران عاشق", "کاوهٔ دادخواه", "درس آزاد (۲)", "حملهٔ حیدری",
      "کبوتر طوق‌دار", "قصهٔ عینکم", "خاموشی دریا", "خوان عدل",
    ]);
    expect(persian?.sections?.map((section) => section.title)).toEqual([
      "فصل اول: ادبیات تعلیمی",
      "فصل دوم: ادبیات پایداری",
      "فصل سوم: ادبیات غنایی",
      "فصل چهارم: ادبیات سفر و زندگی",
      "فصل پنجم: ادبیات انقلاب اسلامی",
      "فصل ششم: ادبیات حماسی",
      "فصل هفتم: ادبیات داستانی",
      "فصل هشتم: ادبیات جهان",
    ]);
    const niki = persian?.lessonCoverage?.find((lesson) => lesson.chapter === "نیکی");
    expect(niki?.verifiedQuestionCount).toBe(5);
    expect(niki?.targetMet).toBe(true);
    const qazi = persian?.lessonCoverage?.find((lesson) => lesson.chapter === "قاضی بُست");
    expect(qazi?.verifiedQuestionCount).toBe(5);
    expect(qazi?.targetMet).toBe(true);
    const amvaj = persian?.lessonCoverage?.find((lesson) => lesson.chapter === "در امواج سند");
    expect(amvaj?.verifiedQuestionCount).toBe(5);
    expect(amvaj?.targetMet).toBe(true);
    const aghazgari = persian?.lessonCoverage?.find((lesson) => lesson.chapter === "آغازگری تنها");
    expect(aghazgari?.verifiedQuestionCount).toBe(5);
    expect(aghazgari?.targetMet).toBe(true);    const parvarde = persian?.lessonCoverage?.find((lesson) => lesson.chapter === "پروردهٔ عشق");
    expect(parvarde?.verifiedQuestionCount).toBe(5);
    expect(parvarde?.targetMet).toBe(true);
    const baran = persian?.lessonCoverage?.find((lesson) => lesson.chapter === "باران محبت");
    expect(baran?.verifiedQuestionCount).toBe(5);
    expect(baran?.targetMet).toBe(true);
    const darKouye = persian?.lessonCoverage?.find((lesson) => lesson.chapter === "در کوی عاشقان");
    expect(darKouye?.verifiedQuestionCount).toBe(5);
    expect(darKouye?.targetMet).toBe(true);
    const zough = persian?.lessonCoverage?.find((lesson) => lesson.chapter === "ذوق لطیف");
    expect(zough?.verifiedQuestionCount).toBe(5);
    expect(zough?.targetMet).toBe(true);
    for (const chapter of ["بانگ جرس", "یاران عاشق", "کاوهٔ دادخواه"]) {
      const lesson = persian?.lessonCoverage?.find((item) => item.chapter === chapter);
      expect(lesson?.verifiedQuestionCount).toBe(5);
      expect(lesson?.targetMet).toBe(true);
      const authored = verifiedQuestions.filter((question) =>
        question.grade === "یازدهم" && question.track === "عمومی" &&
        question.subject === "فارسی" && question.chapter === chapter &&
        question.sourceStatus === "reviewed"
      );
      expect(authored).toHaveLength(5);
      expect(authored.every((question) => question.sourceTitle?.includes("تألیفی تحصیل‌یار"))).toBe(true);
    }
    expect(persian?.assessmentExcludedChapters).toEqual(["درس آزاد (۱)", "درس آزاد (۲)"]);
    expect(persian?.lessonCoverage?.some((lesson) => lesson.chapter.startsWith("درس آزاد"))).toBe(false);
    expect(verifiedQuestions.some((question) => question.grade === "یازدهم" && question.subject === "فارسی" && question.chapter.startsWith("درس آزاد"))).toBe(false);
    expect(persian?.lessonCoverage).toHaveLength(16);
  });

  it("completes Persian lessons 17 and 18 with five reviewed original questions each", () => {
    for (const [chapter, batch] of [
      ["خاموشی دریا", verifiedGrade11PersianLesson17],
      ["خوان عدل", verifiedGrade11PersianLesson18],
    ] as const) {
      expect(batch, chapter).toHaveLength(5);
      expect(batch.every((question) =>
        question.grade === "یازدهم" &&
        question.track === "عمومی" &&
        question.subject === "فارسی" &&
        question.chapter === chapter &&
        question.sourceStatus === "reviewed" &&
        question.sourceTitle?.includes("سؤال تألیفی تحصیل‌یار") &&
        question.sourceUrl === "https://dl.daneshchi.ir/file/chap-school/Farsi-11_Daneshchi.iR.pdf" &&
        question.reviewerNote?.includes("AUTHORED/ORIGINAL") &&
        question.options.length === 4 &&
        question.correctIndex >= 0 && question.correctIndex < 4 &&
        question.explanation.length > 20
      )).toBe(true);
      expect(verifiedQuestions.filter((question) =>
        question.grade === "یازدهم" &&
        question.track === "عمومی" &&
        question.subject === "فارسی" &&
        question.chapter === chapter &&
        question.sourceStatus === "reviewed"
      )).toHaveLength(5);
    }
  });

  it("audits every eligible Grade 11 book and confirms all lessons meet target", () => {
    const rows = verifiedQuestions
      .filter((question) => question.grade === "یازدهم")
      .map(({ track, grade, subject, chapter, sourceStatus }) => ({ track, grade, subject, chapter, sourceStatus }));
    const catalog = buildGradeSpecificCatalog(rows);
    const eligibleBooks = catalog.filter((book) =>
      book.grade === "یازدهم" && isGrade11AssessmentSubjectEligible(book.track, book.subject)
    );

    expect(eligibleBooks).toHaveLength(25);
    expect(eligibleBooks.reduce((total, book) => total + (book.lessonCoverage?.length ?? 0), 0)).toBe(216);
    const gaps = eligibleBooks.flatMap((book) =>
      (book.lessonCoverage ?? [])
        .filter((lesson) => !lesson.targetMet)
        .map((lesson) => ({ book: `${book.track}::${book.subject}`, chapter: lesson.chapter, count: lesson.verifiedQuestionCount }))
    );
    expect(gaps).toHaveLength(0);

    for (const chapter of ["حملهٔ حیدری", "کبوتر طوق‌دار", "قصهٔ عینکم"]) {
      const authored = verifiedQuestions.filter((question) =>
        question.grade === "یازدهم" && question.track === "عمومی" &&
        question.subject === "فارسی" && question.chapter === chapter &&
        question.sourceStatus === "reviewed"
      );
      expect(authored).toHaveLength(5);
      expect(authored.every((question) => question.sourceTitle?.includes("تألیفی تحصیل‌یار"))).toBe(true);
    }
    expect(verifiedQuestions.some((question) =>
      question.grade === "یازدهم" && question.subject === "فارسی" &&
      question.chapter.startsWith("درس آزاد")
    )).toBe(false);
  });


it("adds five original, curriculum-verified questions for Grade 12 Humanities Dini Lesson 2", () => {
    expect(verifiedHumanitiesDini12Lesson2).toHaveLength(5);
    expect(new Set(verifiedHumanitiesDini12Lesson2.map((question) => question.id)).size).toBe(5);

    const lessonQuestions = verifiedQuestions.filter((question) =>
      question.grade === "دوازدهم" &&
      question.track === "انسانی" &&
      question.subject === "دین و زندگی" &&
      question.chapter === "یگانۀ بی‌همتا"
    );
    expect(lessonQuestions).toHaveLength(5);
    expect(lessonQuestions.every((question) =>
      question.sourceStatus === "curriculum-verified" &&
      question.sourceUrl === "https://dl.daneshchi.ir/file/chap-school/DinOZendegi-E-12_Daneshchi.iR.pdf" &&
      question.sourceAnswerUrl === "https://www.scribd.com/document/1034512358/%D8%AF%DB%8C%D9%86%DB%8C-%D8%AF%D9%88%D8%A7%D8%B2%D8%AF%D9%87%D9%85-%D8%A7%D9%86%D8%B3%D8%A7%D9%86%DB%8C" &&
      question.sourceYear === "۱۴۰۵" &&
      question.options.length === 4 &&
      question.correctIndex >= 0 &&
      question.correctIndex < 4 &&
      question.explanation.length > 20 &&
      question.reviewerNote?.includes("سؤال تألیفی")
    )).toBe(true);
    expect(verifiedHumanitiesDini12Lesson2.every(isGrade12AssessmentQuestionEligible)).toBe(true);
  });


it("adds five original, curriculum-verified questions for Grade 12 Humanities Dini Lesson 3", () => {
  const book = curriculumCatalog.find((item) =>
    item.grade === "دوازدهم" && item.track === "انسانی" && item.subject === "دین و زندگی"
  );
  expect(book?.bookCode).toBe("112205");
  expect(book?.chapters).toHaveLength(13);
  expect(book?.chapters[2]).toBe("توحید و سبک زندگی");
  expect(verifiedHumanitiesDini12Lesson3).toHaveLength(5);
  expect(new Set(verifiedHumanitiesDini12Lesson3.map((question) => question.id)).size).toBe(5);

  const lessonQuestions = verifiedQuestions.filter((question) =>
    question.grade === "دوازدهم" &&
    question.track === "انسانی" &&
    question.subject === "دین و زندگی" &&
    question.chapter === "توحید و سبک زندگی"
  );
  expect(lessonQuestions).toHaveLength(5);
  expect(lessonQuestions.every((question) =>
    question.sourceStatus === "curriculum-verified" &&
    question.sourceTitle?.includes("کد ۱۱۲۲۰۵") &&
    question.sourceUrl === "https://dl.daneshchi.ir/file/chap-school/DinOZendegi-E-12_Daneshchi.iR.pdf" &&
    question.sourceYear === "۱۴۰۵" &&
    question.options.length === 4 &&
    question.correctIndex >= 0 &&
    question.correctIndex < 4 &&
    question.explanation.length > 20 &&
    question.reviewerNote?.includes("سؤال تألیفی")
  )).toBe(true);
  expect(verifiedHumanitiesDini12Lesson3.every(isGrade12AssessmentQuestionEligible)).toBe(true);
});



it("adds five original, curriculum-verified questions for Grade 12 Humanities Dini Lesson 1", () => {
    const book = curriculumCatalog.find((item) =>
      item.grade === "دوازدهم" && item.track === "انسانی" && item.subject === "دین و زندگی"
    );
    expect(book?.bookCode).toBe("112205");
    expect(book?.chapters).toHaveLength(13);
    expect(book?.chapters[0]).toBe("هستی بخش");
    expect(verifiedHumanitiesDini12Lesson1.every(isGrade12AssessmentQuestionEligible)).toBe(true);
    expect(verifiedHumanitiesDini12Lesson1).toHaveLength(5);
    expect(new Set(verifiedHumanitiesDini12Lesson1.map((question) => question.id)).size).toBe(5);

    const lessonQuestions = verifiedQuestions.filter((question) =>
      question.grade === "دوازدهم" &&
      question.track === "انسانی" &&
      question.subject === "دین و زندگی" &&
      question.chapter === "هستی بخش"
    );
    expect(lessonQuestions).toHaveLength(5);
    expect(lessonQuestions.every((question) =>
      question.sourceStatus === "curriculum-verified" &&
      question.sourceUrl === "https://dl.daneshchi.ir/file/chap-school/DinOZendegi-E-12_Daneshchi.iR.pdf" &&
      question.sourceAnswerUrl === "https://www.scribd.com/document/1034512358/%D8%AF%DB%8C%D9%86%DB%8C-%D8%AF%D9%88%D8%A7%D8%B2%D8%AF%D9%87%D9%85-%D8%A7%D9%86%D8%B3%D8%A7%D9%86%DB%8C" &&
      question.sourceYear === "۱۴۰۵" &&
      question.options.length === 4 &&
      question.correctIndex >= 0 &&
      question.correctIndex < 4 &&
      question.explanation.length > 20 &&
      question.reviewerNote?.includes("سؤال تألیفی")
    )).toBe(true);

  });

it("reaches the five-question target for every Grade 12 humanities Math & Statistics lesson", () => {
    const questions = verifiedQuestions.filter((question) =>
      question.track === "انسانی" && question.grade === "دوازدهم" && question.subject === "ریاضی و آمار"
    );
    const counts = new Map<string, number>();
    for (const question of questions) counts.set(question.chapter, (counts.get(question.chapter) ?? 0) + 1);
    expect(Object.fromEntries([...counts.entries()].sort(([a], [b]) => a.localeCompare(b)))).toEqual({
      "آمار و احتمال": 5,
      "الگوهای خطی": 5,
      "الگوهای غیرخطی": 5,
    });
  });

  it("links the new humanities Math & Statistics batch to its official 1405 exam and marking guide", () => {
    const batch = verifiedQuestions.filter((question) => question.id.startsWith("verified-human12-math3-1405-"));
    expect(batch).toHaveLength(9);
    expect(batch.every((question) =>
      question.sourceUrl === "https://dl.novinkonkor.com/nahaye/12/ensani/1405/khordad/soal-riazi-amar-12-e-m-1405.pdf" &&
      question.sourceAnswerUrl === "https://dl.novinkonkor.com/nahaye/12/ensani/1405/khordad/javab-riazi-amar-12-e-m-1405.pdf"
    )).toBe(true);
  });

  it("reaches the five-question target for both Grade 12 humanities literature history chapters", () => {
    const questions = verifiedQuestions.filter((question) =>
      question.track === "انسانی" && question.grade === "دوازدهم" && question.subject === "علوم و فنون ادبی"
    );
    const contemporaryCount = questions.filter((question) =>
      question.chapter === "تاریخ ادبیات قرن چهاردهم (دوره معاصر و انقلاب اسلامی)"
    ).length;
    expect(contemporaryCount).toBe(6);
    expect(questions.filter((question) =>
      question.chapter === "تاریخ ادبیات قرن‌های دوازدهم و سیزدهم (دوره بازگشت و بیداری)"
    )).toHaveLength(5);
  });

  it("reaches five questions in Grade 12 humanities literature lessons 2 through 6", () => {
    const questions = verifiedQuestions.filter((question) =>
      question.track === "انسانی" && question.grade === "دوازدهم" && question.subject === "علوم و فنون ادبی"
    );
    const expected = [
      "پایه‌های آوایی ناهمسان",
      "مراعات نظیر، تلمیح و تضمین",
      "سبک‌شناسی قرن‌های دوازدهم و سیزدهم",
      "اختیارات شاعری ـ زبانی",
      "لف و نشر، تضاد و متناقض‌نما"
    ];
    for (const chapter of expected) {
      expect(questions.filter((question) => question.chapter === chapter)).toHaveLength(5);
    }
  });

  it("reaches at least five questions in every Grade 12 humanities literature lesson", () => {
    const questions = verifiedQuestions.filter((question) =>
      question.track === "انسانی" && question.grade === "دوازدهم" && question.subject === "علوم و فنون ادبی"
    );
    const expectedLessons = [
      "تاریخ ادبیات قرن‌های دوازدهم و سیزدهم (دوره بازگشت و بیداری)",
      "پایه‌های آوایی ناهمسان",
      "مراعات نظیر، تلمیح و تضمین",
      "سبک‌شناسی قرن‌های دوازدهم و سیزدهم",
      "اختیارات شاعری ـ زبانی",
      "لف و نشر، تضاد و متناقض‌نما",
      "تاریخ ادبیات قرن چهاردهم (دوره معاصر و انقلاب اسلامی)",
      "اختیارات شاعری ـ وزنی",
      "اغراق، ایهام و ایهام تناسب",
      "سبک‌شناسی دوره معاصر و انقلاب اسلامی",
      "وزن در شعر نیمایی",
      "حسن تعلیل، حس‌آمیزی و اسلوب معادله"
    ];
    for (const lesson of expectedLessons) {
      expect(questions.filter((question) => question.chapter === lesson).length).toBeGreaterThanOrEqual(5);
    }
    expect(questions).toHaveLength(61);
  });

  it("links literature batch 4 to its official exams and marking guides", () => {
    const batch4 = verifiedQuestions.filter((question) => question.id.startsWith("verified-human12-literature-b4-"));
    expect(batch4).toHaveLength(22);
    expect(batch4.every((question) => question.sourceStatus === "official-exam-adapted" && question.sourceQuestionNumber && question.sourceUrl?.startsWith("https://"))).toBe(true);
  });

  it("links literature batch 3 to the official 1404 and 1405 exams and marking guides", () => {
    const batch3 = verifiedQuestions.filter((question) => question.id.startsWith("verified-human12-literature-1405-lesson") || question.id.startsWith("verified-human12-literature-1404-lesson"));
    expect(batch3).toHaveLength(28);
    expect(batch3.every((question) => question.sourceStatus === "official-exam-adapted" && question.sourceQuestionNumber)).toBe(true);
    expect(batch3.every((question) => question.sourceUrl?.startsWith("https://"))).toBe(true);
  });

  it("links the humanities literature batches to their official exams and marking guides", () => {
    const batch1405 = verifiedQuestions.filter((question) => question.id.startsWith("verified-human12-literature-1405-") && !question.id.includes("-lesson"));
    expect(batch1405).toHaveLength(6);
    expect(batch1405.every((question) =>
      question.sourceUrl === "https://dl.novinkonkor.com/nahaye/12/moaref/1405/soal-oloom-fonon-12-m-1405.pdf" &&
      question.sourceAnswerUrl === "https://dl.novinkonkor.com/nahaye/12/ensani/moshtarak/1405/tir/javab-oloom-fonon-12-1405-tir-e-m.pdf"
    )).toBe(true);

    const batch1404 = verifiedQuestions.filter((question) => question.id.startsWith("verified-human12-literature-1404-") && !question.id.includes("-lesson"));
    expect(batch1404).toHaveLength(5);
    expect(batch1404.every((question) =>
      question.sourceYear === "۱۴۰۴" &&
      question.sourceUrl === "https://irantahsil.org/wp-content/uploads/2025/07/%D9%86%D9%85%D9%88%D9%86%D9%87-%D8%B3%D9%88%D8%A7%D9%84%D8%A7%D8%AA-%D8%B9%D9%84%D9%88%D9%85-%D9%88-%D9%81%D9%86%D9%88%D9%86-%D8%B1%D8%B4%D8%AA%D9%87-%D8%A7%D8%AF%D8%A8%DB%8C%D8%A7%D8%AA-%D9%88-%D8%A7%D9%86%D8%B3%D8%A7%D9%86%DB%8C-%D9%88-%D9%85%D8%B9%D8%A7%D8%B1%D9%81_unlocked.pdf" &&
      question.sourceAnswerUrl === question.sourceUrl
    )).toBe(true);
  });

  it("maps cumulative Grade 12 mock questions to their actual Grade 11 textbook chapters", () => {
    const literature = verifiedQuestions.find((question) => question.id === "upload-human12-literature-rhetoric-02");
    const psychology = verifiedQuestions.find((question) => question.id === "upload-human12-psychology-development-04");
    expect(literature?.grade).toBe("یازدهم");
    expect(literature?.chapter).toBe("تشبیه");
    expect(psychology?.grade).toBe("یازدهم");
    expect(verifiedQuestions.some((question) =>
      question.track === "انسانی" && question.grade === "دوازدهم" && question.subject === "روان‌شناسی"
    )).toBe(false);
  });


  it("keeps Grade 12 assessment subjects within the final-exam and entrance-exam allowlist", () => {
    const grade12Questions = verifiedQuestions.filter((question) => question.grade === "دوازدهم");
    expect(grade12Questions.every(isGrade12AssessmentQuestionEligible)).toBe(true);
    expect(isGrade12AssessmentQuestionEligible({ grade: "دوازدهم", track: "انسانی", subject: "تحلیل فرهنگی" })).toBe(false);
    expect(isGrade12AssessmentQuestionEligible({ grade: "دوازدهم", track: "عمومی", subject: "نگارش" })).toBe(false);
    expect(isGrade12AssessmentQuestionEligible({ grade: "دوازدهم", track: "عمومی", subject: "مدیریت خانواده و سبک زندگی" })).toBe(false);
  });

  it("keeps Grade 12 Arabic and Hoviat editions track-specific", () => {
    expect(curriculumCatalog.some((book) => book.grade === "دوازدهم" && book.track === "عمومی" && book.subject === "عربی")).toBe(false);
    expect(curriculumCatalog.some((book) => book.grade === "دوازدهم" && book.track === "انسانی" && book.subject === "عربی" && book.bookCode === "112207")).toBe(true);
    expect(curriculumCatalog.some((book) => book.grade === "دوازدهم" && book.track === "ریاضی و تجربی" && book.subject === "عربی" && book.bookCode === "112206")).toBe(true);
    expect(questionMatchesBookTrack("انسانی", "انسانی", "عربی")).toBe(true);
    expect(questionMatchesBookTrack("ریاضی", "ریاضی", "عربی")).toBe(true);
    expect(questionMatchesBookTrack("تجربی", "تجربی", "عربی")).toBe(true);
    expect(questionMatchesBookTrack("انسانی", "ریاضی", "عربی")).toBe(false);
  });

  it("includes 25 Grade 12 humanities Arabic adaptations verified against the official exam and marking guide", () => {
    const book = curriculumCatalog.find((item) =>
      item.grade === "دوازدهم" && item.track === "انسانی" && item.subject === "عربی"
    );
    expect(book?.bookCode).toBe("112207");
    const lessons = book?.chapters ?? [];
    expect(lessons).toHaveLength(5);
    expect(verifiedHumanitiesArabic12Batch1).toHaveLength(25);
    const questions = verifiedQuestions.filter((question) =>
      question.grade === "دوازدهم" &&
      question.track === "انسانی" &&
      question.subject === "عربی"
    );
    expect(questions).toHaveLength(25);
    expect(new Set(questions.map((question) => question.id)).size).toBe(25);
    for (const lesson of lessons) {
      const lessonQuestions = questions.filter((question) => question.chapter === lesson);
      expect(lessonQuestions).toHaveLength(5);
      expect(lessonQuestions.every((question) =>
        question.sourceStatus === "official-exam-adapted"
      )).toBe(true);
    }
    expect(questions.every((question) =>
      question.options.length === 4 &&
      Number.isInteger(question.correctIndex) &&
      question.correctIndex >= 0 &&
      question.correctIndex < question.options.length &&
      Boolean(question.explanation) &&
      Boolean(question.sourceQuestionNumber) &&
      question.sourceUrl === "https://dl.novinkonkor.com/nahaye/12/ensani/1404/khordad/arabi.pdf" &&
      question.sourceAnswerUrl === question.sourceUrl &&
      question.sourceTitle?.includes("۱۳ خرداد ۱۴۰۴") &&
      question.reviewerNote?.includes("صفحات ۴ و ۵")
    )).toBe(true);
    expect(questions.every(isGrade12AssessmentQuestionEligible)).toBe(true);
    expect(questions.find((question) => question.id === "verified-human12-arabi1404-l5-ilahi-vocative-04")?.explanation)
      .toContain("حرف ندای «يا»");
  });

  it("reaches five Grade 12 Health and Hygiene questions in each of the fourteen lessons", () => {
    expect(verifiedGrade12HealthLesson1).toHaveLength(5);
    expect(verifiedGrade12HealthLessons2to8).toHaveLength(35);
    expect(verifiedGrade12HealthLessons9to14).toHaveLength(30);
    const questions = verifiedQuestions.filter((question) =>
      question.grade === "دوازدهم" && question.subject === "سلامت و بهداشت"
    );
    expect(questions).toHaveLength(70);
    const counts = new Map<string, number>();
    for (const question of questions) counts.set(question.chapter, (counts.get(question.chapter) ?? 0) + 1);
    expect(counts.size).toBe(14);
    expect([...counts.values()].every((count) => count === 5)).toBe(true);
    expect(new Set(questions.map((question) => question.id)).size).toBe(70);
    expect(questions.every((question) =>
      question.sourceStatus === "curriculum-verified" &&
      question.sourceUrl === "https://dl.daneshchi.ir/file/chap-school/Salamat-12_Daneshchi.iR.pdf" &&
      question.sourceYear === "۱۴۰۵" &&
      question.reviewerNote?.includes("سؤال تألیفی")
    )).toBe(true);
    const healthBook = curriculumCatalog.find((book) =>
      book.grade === "دوازدهم" && book.track === "عمومی" && book.subject === "سلامت و بهداشت"
    );
    expect(healthBook?.bookCode).toBe("112268");
    expect(healthBook?.chapters).toHaveLength(14);
    for (const chapter of healthBook?.chapters ?? []) {
      expect(counts.get(chapter), chapter).toBe(5);
    }
    expect([...counts.keys()].every((chapter) => healthBook?.chapters.includes(chapter))).toBe(true);
  });

  it("makes the common Grade 12 Health book available to every assessment track", () => {
    expect(questionMatchesBookTrack("عمومی", "انسانی", "سلامت و بهداشت")).toBe(true);
    expect(questionMatchesBookTrack("عمومی", "ریاضی", "سلامت و بهداشت")).toBe(true);
    expect(questionMatchesBookTrack("عمومی", "تجربی", "سلامت و بهداشت")).toBe(true);
  });


  it("maps Grade 12 Dini editions separately and keeps Vision 3 common", () => {
    const humanitiesDini = curriculumCatalog.find((book) =>
      book.grade === "دوازدهم" && book.track === "انسانی" && book.subject === "دین و زندگی"
    );
    const mathScienceDini = curriculumCatalog.find((book) =>
      book.grade === "دوازدهم" && book.track === "ریاضی و تجربی" && book.subject === "دین و زندگی"
    );
    const english = curriculumCatalog.find((book) =>
      book.grade === "دوازدهم" && book.track === "عمومی" && book.subject === "زبان انگلیسی"
    );

    expect(humanitiesDini?.bookCode).toBe("112205");
    expect(humanitiesDini?.chapters).toHaveLength(13);
    expect(mathScienceDini?.bookCode).toBe("112204");
    expect(mathScienceDini?.chapters).toHaveLength(10);
    expect(english?.bookCode).toBe("112230");
    expect(english?.chapters).toEqual(["Sense of Appreciation", "Look it Up!", "Renewable Energy"]);
    expect(curriculumCatalog.some((book) =>
      book.grade === "دوازدهم" && book.track === "عمومی" && book.subject === "دین و زندگی"
    )).toBe(false);

    expect(questionMatchesBookTrack("انسانی", "انسانی", "دین و زندگی")).toBe(true);
    expect(questionMatchesBookTrack("ریاضی و تجربی", "ریاضی و تجربی", "دین و زندگی")).toBe(true);
    expect(questionMatchesBookTrack("انسانی", "ریاضی و تجربی", "دین و زندگی")).toBe(false);
    expect(questionMatchesBookTrack("عمومی", "انسانی", "دین و زندگی", "دوازدهم")).toBe(false);
    expect(questionMatchesBookTrack("عمومی", "انسانی", "دین و زندگی", "یازدهم")).toBe(true);
    expect(questionMatchesBookTrack("عمومی", "انسانی", "زبان انگلیسی")).toBe(true);
    expect(questionMatchesBookTrack("عمومی", "ریاضی", "زبان انگلیسی")).toBe(true);
    expect(questionMatchesBookTrack("عمومی", "تجربی", "زبان انگلیسی")).toBe(true);
  });


it("completes all 13 Grade 12 Humanities Dini lessons with five curriculum-verified questions each", () => {
  const book = curriculumCatalog.find((item) =>
    item.grade === "دوازدهم" && item.track === "انسانی" && item.subject === "دین و زندگی"
  );
  expect(book?.bookCode).toBe("112205");
  expect(book?.chapters).toHaveLength(13);
  expect(book?.chapters[3]).toBe("فقط برای تو");
  expect(verifiedHumanitiesDini12Lessons4to13).toHaveLength(50);
  expect(new Set(verifiedHumanitiesDini12Lessons4to13.map((question) => question.id)).size).toBe(50);
  expect(verifiedHumanitiesDini12Lessons4to13.every(isGrade12AssessmentQuestionEligible)).toBe(true);

  const questions = verifiedQuestions.filter((question) =>
    question.grade === "دوازدهم" && question.track === "انسانی" && question.subject === "دین و زندگی"
  );
  expect(questions).toHaveLength(65);
  for (const chapter of book?.chapters ?? []) {
    const lessonQuestions = questions.filter((question) => question.chapter === chapter);
    expect(lessonQuestions, chapter).toHaveLength(5);
    expect(lessonQuestions.every((question) =>
      question.sourceStatus === "curriculum-verified" &&
      question.sourceUrl === "https://dl.daneshchi.ir/file/chap-school/DinOZendegi-E-12_Daneshchi.iR.pdf" &&
      question.sourceYear === "۱۴۰۵" &&
      question.options.length === 4 &&
      question.correctIndex >= 0 && question.correctIndex < 4 &&
      question.explanation.length > 20 &&
      question.reviewerNote?.includes("سؤال تألیفی")
    )).toBe(true);
  }
});



it("completes all three shared Grade 12 Vision 3 lessons with five verified questions each for every track", () => {
  const book = curriculumCatalog.find((item) =>
    item.grade === "دوازدهم" && item.track === "عمومی" && item.subject === "زبان انگلیسی"
  );
  expect(book?.bookCode).toBe("112230");
  expect(book?.chapters).toEqual(["Sense of Appreciation", "Look it Up!", "Renewable Energy"]);
  expect(verifiedGrade12SharedEnglishVision3).toHaveLength(15);
  expect(new Set(verifiedGrade12SharedEnglishVision3.map((question) => question.id)).size).toBe(15);
  expect(verifiedGrade12SharedEnglishVision3.every(isGrade12AssessmentQuestionEligible)).toBe(true);
  expect(verifiedGrade12SharedEnglishVision3.every((question) =>
    question.grade === "دوازدهم" &&
    question.track === "عمومی" &&
    question.subject === "زبان انگلیسی" &&
    question.sourceStatus === "curriculum-verified" &&
    question.sourceUrl === "https://iranestekhdam.ir/storage/medias/2025-09-15/1757934304_%D8%A7%D9%86%DA%AF%D9%84%DB%8C%D8%B3%DB%8C-3.pdf" &&
    question.sourceYear === "۱۴۰۳" &&
    question.options.length === 4 &&
    question.correctIndex >= 0 && question.correctIndex < 4 &&
    question.explanation.length > 20 &&
    question.reviewerNote?.includes("سؤال تألیفی")
  )).toBe(true);
  for (const chapter of book?.chapters ?? []) {
    expect(verifiedGrade12SharedEnglishVision3.filter((question) => question.chapter === chapter), chapter).toHaveLength(5);
  }
  for (const track of ["انسانی", "ریاضی", "تجربی"]) {
    expect(questionMatchesBookTrack("عمومی", track, "زبان انگلیسی", "دوازدهم")).toBe(true);
  }
  const allGrade12English = verifiedQuestions.filter((question) =>
    question.grade === "دوازدهم" && question.subject === "زبان انگلیسی"
  );
  expect(allGrade12English).toHaveLength(15);
});

  it("covers all eight Grade 12 Biology chapters with five verified, 1405-textbook-aligned questions each", () => {
    const chapters = [
      "مولکول‌های اطلاعاتی",
      "جریان اطلاعات در یاخته",
      "انتقال اطلاعات در نسل‌ها",
      "تغییر در اطلاعات وراثتی",
      "از ماده به انرژی",
      "از انرژی به ماده",
      "فناوری‌های نوین زیستی",
      "رفتارهای جانوران",
    ];
    const book = curriculumCatalog.find((item) =>
      item.grade === "دوازدهم" && item.track === "تجربی" && item.subject === "زیست‌شناسی"
    );
    expect(book?.bookCode).toBe("112216");
    expect(book?.chapters).toEqual(chapters);
    const biology = verifiedQuestions.filter((question) =>
      question.grade === "دوازدهم" && question.track === "تجربی" && question.subject === "زیست‌شناسی"
    );
    expect(biology).toHaveLength(44);
    expect(new Set(biology.map((question) => question.id)).size).toBe(44);
    expect(biology.every(isGrade12AssessmentQuestionEligible)).toBe(true);
    const behaviorQuestion = biology.find((question) => question.id === "verified-bio3-conditioning-1405-001");
    expect(behaviorQuestion?.sourceUrl).toBe("https://www.sanjesh.org/fa-IR/sanjesh/4936/news/view/14591/13759/Staging");
    expect(behaviorQuestion?.sourceQuestionNumber).toBe("۱");
    expect(verifiedGrade12BiologyChapter4).toHaveLength(5);
    expect(verifiedGrade12BiologyChapters1to3and5to8).toHaveLength(31);
    const newBatch = biology.filter((question) => question.id.startsWith("verified-bio3-ch"));
    expect(newBatch).toHaveLength(36);
    expect(newBatch.every((question) =>
      question.sourceStatus === "curriculum-verified" &&
      question.sourceUrl === "https://dl.daneshchi.ir/file/chap-school/Zist-Tajrobi-12_Daneshchi.iR.pdf" &&
      question.sourceYear === "۱۴۰۵" &&
      question.reviewerNote?.includes("سؤال تألیفی") &&
      question.options.length === 4 &&
      question.correctIndex >= 0 &&
      question.correctIndex < 4
    )).toBe(true);
    expect(verifiedGrade12BiologyChapter4.every((question) => question.sourceTitle?.includes("فصل چهارم"))).toBe(true);
    expect(verifiedGrade12BiologyChapter4.every((question) => question.sourceTitle?.includes("112216"))).toBe(true);
    expect(verifiedGrade12BiologyChapter4.every((question) => !/رمز|آمینواسید|توالی/.test(question.prompt))).toBe(true);
    expect(verifiedGrade12BiologyChapters1to3and5to8.every((question) => question.sourceTitle?.includes("112216"))).toBe(true);
    for (const chapter of chapters) {
      const countable = biology.filter((question) =>
        question.chapter === chapter &&
        ["curriculum-verified", "official-exam-adapted"].includes(question.sourceStatus ?? "")
      );
      expect(countable, chapter).toHaveLength(5);
      expect(countable.every((question) =>
        question.options.length === 4 &&
        question.correctIndex >= 0 &&
        question.correctIndex < 4 &&
        question.explanation.length > 20 &&
        question.sourceTitle
      )).toBe(true);
    }
    const chapterOne = newBatch.filter((question) => question.chapter === "مولکول‌های اطلاعاتی");
    expect(chapterOne).toHaveLength(4);
    expect(chapterOne.every((question) => !/\d/.test(question.prompt))).toBe(true);
    const coverage = buildGradeSpecificCatalog(verifiedQuestions).find((item) =>
      item.grade === "دوازدهم" && item.track === "تجربی" && item.subject === "زیست‌شناسی"
    );
    expect(coverage?.lessonCoverage).toHaveLength(8);
    for (const lesson of coverage?.lessonCoverage ?? []) {
      expect(lesson.verifiedQuestionCount, lesson.chapter).toBe(5);
      expect(lesson.targetMet, lesson.chapter).toBe(true);
    }
  });

  it("keeps four unverified or assessment-prohibited Grade 12 Biology records out of the target and student exams", () => {
    const pendingIds = [
      "verified-bio3-xlinked-1405-011",
      "upload-exp12-bio-transcription-08",
      "upload-exp12-bio-genetics-09",
      "upload-exp12-bio-energy-10",
    ];
    const pending = verifiedQuestions.filter((question) => pendingIds.includes(question.id));
    expect(pending).toHaveLength(4);
    expect(pending.every((question) => question.sourceStatus === "pending-review")).toBe(true);
    expect(pending.every((question) => question.reviewerNote?.includes("pending-review"))).toBe(true);
    expect(pending.every((question) => !isStudentAssessmentQuestionVisible(question))).toBe(true);
    expect(isStudentAssessmentQuestionVisible({ sourceStatus: "curriculum-verified" })).toBe(true);
    const coverage = buildGradeSpecificCatalog(verifiedQuestions).find((item) =>
      item.grade === "دوازدهم" && item.track === "تجربی" && item.subject === "زیست‌شناسی"
    );
    for (const lesson of coverage?.lessonCoverage ?? []) {
      expect(lesson.verifiedQuestionCount, lesson.chapter).toBe(5);
    }
  });



  it("provides five verified questions for every lesson of the shared Grade 12 Math/Experimental Dini book", () => {
    const book = curriculumCatalog.find((item) =>
      item.track === "ریاضی و تجربی" && item.grade === "دوازدهم" && item.subject === "دین و زندگی"
    );
    const chapters = [
      "هستی بخش",
      "یگانۀ بی‌همتا",
      "توحید و سبک زندگی",
      "فقط برای تو",
      "قدرت پرواز",
      "سنت‌های خداوند در زندگی",
      "بازگشت",
      "زندگی در دنیای امروز و عمل به احکام الهی",
      "پایه‌های استوار",
      "تمدن جدید و مسئولیت ما",
    ];
    expect(book?.bookCode).toBe("112204");
    expect(book?.chapters).toEqual(chapters);
    expect(book?.targetQuestionsPerLesson).toBe(5);
    expect(verifiedGrade12MathScienceDini).toHaveLength(50);
    expect(new Set(verifiedGrade12MathScienceDini.map((question) => question.id)).size).toBe(50);
    const lessonSixTopics = verifiedGrade12MathScienceDini
      .filter((question) => question.chapter === "سنت‌های خداوند در زندگی")
      .map((question) => question.topic);
    expect(lessonSixTopics).toContain("امداد خاص و توفیق الهی");
    expect(lessonSixTopics).toContain("املا و استدراج");

    for (const chapter of chapters) {
      const questions = verifiedQuestions.filter((question) =>
        question.grade === "دوازدهم" &&
        question.track === "ریاضی و تجربی" &&
        question.subject === "دین و زندگی" &&
        question.chapter === chapter &&
        question.sourceStatus === "curriculum-verified"
      );
      expect(questions, chapter).toHaveLength(5);
      expect(questions.every((question) =>
        question.sourceTitle === "دین و زندگی (۳) ـ پایه دوازدهم رشته‌های ریاضی و علوم تجربی، کد ۱۱۲۲۰۴، چاپ هشتم ۱۴۰۴، سازمان پژوهش و برنامه‌ریزی آموزشی"
      )).toBe(true);
      expect(questions.every((question) =>
        question.sourceUrl === "https://iranestekhdam.ir/storage/medias/2025-11-23/1763899910_%D8%AF%DB%8C%D9%86-%D9%88-%D8%B2%D9%86%D8%AF%DA%AF%DB%8C-%D8%AF%D9%88%D8%A7%D8%B2%D8%AF%D9%87%D9%85.pdf" &&
        question.sourceYear === "۱۴۰۴" &&
        question.options.length === 4 &&
        question.correctIndex >= 0 &&
        question.correctIndex < 4 &&
        question.reviewerNote?.includes("صفحات چاپی")
      )).toBe(true);
      expect(questions.every((question) => isGrade12AssessmentQuestionEligible(question))).toBe(true);
    }

    expect(questionMatchesBookTrack("ریاضی و تجربی", "ریاضی و تجربی", "دین و زندگی", "دوازدهم")).toBe(true);
    expect(questionMatchesBookTrack("ریاضی و تجربی", "ریاضی", "دین و زندگی", "دوازدهم")).toBe(true);
    expect(questionMatchesBookTrack("ریاضی و تجربی", "تجربی", "دین و زندگی", "دوازدهم")).toBe(true);
    expect(questionMatchesBookTrack("ریاضی و تجربی", "انسانی", "دین و زندگی", "دوازدهم")).toBe(false);
    expect(verifiedQuestions.filter((question) =>
      question.grade === "دوازدهم" &&
      question.track === "ریاضی و تجربی" &&
      question.subject === "دین و زندگی"
    )).toHaveLength(50);
  });


  it("provides five verified questions for every lesson of the shared Grade 12 Math/Experimental Hoviat book", () => {
    const book = curriculumCatalog.find((item) =>
      item.track === "ریاضی و تجربی" && item.grade === "دوازدهم" && item.subject === "هویت اجتماعی"
    );
    const chapters = [
      "کنش‌های ما",
      "پدیده‌های اجتماعی",
      "جامعه و فرهنگ (جهان اجتماعی)",
      "ارزیابی فرهنگ‌ها",
      "هویت",
      "بازتولید هویت اجتماعی",
      "تحولات هویتی جامعه",
      "بعد فرهنگی هویت ایران",
      "بعد سیاسی هویت ایران",
      "ابعاد جمعیتی و اقتصادی هویت ایران",
    ];
    expect(book?.bookCode).toBe("112220");
    expect(book?.chapters).toEqual(chapters);
    expect(book?.targetQuestionsPerLesson).toBe(5);
    expect(verifiedGrade12MathScienceHoviat).toHaveLength(50);
    expect(new Set(verifiedGrade12MathScienceHoviat.map((question) => question.id)).size).toBe(50);

    for (const chapter of chapters) {
      const questions = verifiedQuestions.filter((question) =>
        question.grade === "دوازدهم" &&
        question.track === "ریاضی و تجربی" &&
        question.subject === "هویت اجتماعی" &&
        question.chapter === chapter &&
        question.sourceStatus === "curriculum-verified"
      );
      expect(questions, chapter).toHaveLength(5);
      expect(questions.every((question) =>
        question.sourceTitle === "هویت اجتماعی (کتاب درسی علوم اجتماعی) ـ پایه دوازدهم، کد ۱۱۲۲۲۰، سازمان پژوهش و برنامه‌ریزی آموزشی" &&
        question.sourceUrl === "https://nedaedanesh.ir/wp-content/uploads/2024/03/%D9%87%D9%88%DB%8C%D8%AA-%D8%A7%D8%AC%D8%AA%D9%85%D8%A7%D8%B9%DB%8C-1.pdf" &&
        question.sourceAnswerUrl === "https://dl.novinkonkor.com/nahaye/12/moshtarak/1405/tir/javab-hoviat-12-r-t-1405.pdf" &&
        question.sourceYear === "۱۴۰۲" &&
        question.options.length === 4 &&
        question.correctIndex >= 0 &&
        question.correctIndex < 4 &&
        question.explanation.length > 20 &&
        question.reviewerNote?.includes("صفحات چاپی")
      )).toBe(true);
      expect(questions.every((question) => isGrade12AssessmentQuestionEligible(question))).toBe(true);
    }

    expect(questionMatchesBookTrack("ریاضی و تجربی", "ریاضی و تجربی", "هویت اجتماعی", "دوازدهم")).toBe(true);
    expect(questionMatchesBookTrack("ریاضی و تجربی", "ریاضی", "هویت اجتماعی", "دوازدهم")).toBe(true);
    expect(questionMatchesBookTrack("ریاضی و تجربی", "تجربی", "هویت اجتماعی", "دوازدهم")).toBe(true);
    expect(questionMatchesBookTrack("ریاضی و تجربی", "انسانی", "هویت اجتماعی", "دوازدهم")).toBe(false);
    expect(isGrade12AssessmentQuestionEligible({
      grade: "دوازدهم",
      track: "انسانی",
      subject: "هویت اجتماعی",
    })).toBe(false);
    expect(verifiedQuestions.filter((question) =>
      question.grade === "دوازدهم" &&
      question.track === "ریاضی و تجربی" &&
      question.subject === "هویت اجتماعی"
    )).toHaveLength(50);
  });


  it("has five verified questions for every lesson of the shared Grade 12 Math/Experimental Arabic 3 book", () => {
    const book = curriculumCatalog.find((item) =>
      item.track === "ریاضی و تجربی" && item.grade === "دوازدهم" && item.subject === "عربی"
    );
    const chapters = [
      "الدين والتدين",
      "مكة المكرمة والمدينة المنورة",
      "الكتب طعام الفكر",
      "الفرزدق",
    ];
    expect(book?.bookCode).toBe("112206");
    expect(book?.chapters).toEqual(chapters);
    expect(book?.targetQuestionsPerLesson).toBe(5);
    expect(verifiedGrade12MathScienceArabic).toHaveLength(20);
    expect(new Set(verifiedGrade12MathScienceArabic.map((question) => question.id)).size).toBe(20);

    for (const chapter of chapters) {
      const questions = verifiedQuestions.filter((question) =>
        question.grade === "دوازدهم" &&
        question.track === "ریاضی و تجربی" &&
        question.subject === "عربی" &&
        question.chapter === chapter &&
        question.sourceStatus === "curriculum-verified"
      );
      expect(questions, chapter).toHaveLength(5);
      expect(questions.every((question) =>
        question.sourceTitle === "عربی، زبان قرآن (۳) ـ پایه دوازدهم رشته‌های ریاضی و علوم تجربی، کد ۱۱۲۲۰۶، چاپ نهم ۱۴۰۵، سازمان پژوهش و برنامه‌ریزی آموزشی" &&
        question.sourceUrl === "https://dl.daneshchi.ir/file/chap-school/Arabi-12_Daneshchi.iR.pdf" &&
        question.sourceYear === "۱۴۰۵" &&
        question.options.length === 4 &&
        question.correctIndex >= 0 &&
        question.correctIndex < 4 &&
        question.explanation.length > 20 &&
        question.reviewerNote?.includes("صفحات چاپی") &&
        question.reviewerNote?.includes("راهنمای رسمی نمره‌گذاری")
      )).toBe(true);
      expect(questions.every((question) => isGrade12AssessmentQuestionEligible(question))).toBe(true);
    }

    const firstLessonQuestions = verifiedQuestions.filter((question) =>
      question.grade === "دوازدهم" &&
      question.track === "ریاضی و تجربی" &&
      question.subject === "عربی" &&
      question.chapter === "الدين والتدين" &&
      question.sourceStatus === "curriculum-verified"
    );
    expect(firstLessonQuestions[1]?.prompt).toContain("متضاد واژه");
    expect(firstLessonQuestions[1]?.options[0]).toBe("تَجَنُّب");
    expect(firstLessonQuestions[1]?.correctIndex).toBe(0);
    expect(firstLessonQuestions[4]?.options[0]).toContain("رسوم");

    const farazdaqQuestions = verifiedQuestions.filter((question) =>
      question.grade === "دوازدهم" &&
      question.track === "ریاضی و تجربی" &&
      question.subject === "عربی" &&
      question.chapter === "الفرزدق" &&
      question.sourceStatus === "curriculum-verified"
    );
    expect(farazdaqQuestions[0]?.prompt).toContain("زندگی کرد");
    expect(farazdaqQuestions[0]?.correctIndex).toBe(0);
    expect(farazdaqQuestions[0]?.options[0]).toBe("بصره");
    expect(farazdaqQuestions[4]?.prompt).toContain("ترجمهٔ مناسب");
    expect(farazdaqQuestions[4]?.correctIndex).toBe(0);

    expect(questionMatchesBookTrack("ریاضی و تجربی", "ریاضی و تجربی", "عربی", "دوازدهم")).toBe(true);
    expect(questionMatchesBookTrack("ریاضی و تجربی", "ریاضی", "عربی", "دوازدهم")).toBe(true);
    expect(questionMatchesBookTrack("ریاضی و تجربی", "تجربی", "عربی", "دوازدهم")).toBe(true);
    expect(questionMatchesBookTrack("ریاضی و تجربی", "انسانی", "عربی", "دوازدهم")).toBe(false);
    expect(isGrade12AssessmentQuestionEligible({
      grade: "دوازدهم",
      track: "ریاضی",
      subject: "عربی",
    })).toBe(true);
    expect(isGrade12AssessmentQuestionEligible({
      grade: "دوازدهم",
      track: "تجربی",
      subject: "عربی",
    })).toBe(true);
    expect(verifiedQuestions.filter((question) =>
      question.grade === "دوازدهم" &&
      question.track === "ریاضی و تجربی" &&
      question.subject === "عربی"
    )).toHaveLength(20);
  });

});

describe("Grade 12 uploaded compilation provenance", () => {
  it("keeps uploaded compilations pending until original exam provenance is traceable", () => {
    const uploadedGrade12 = verifiedQuestions.filter((question) =>
      question.grade === "دوازدهم" &&
      question.sourceTitle?.includes("(فایل ارسالی کاربر)") &&
      question.sourceStatus === "pending-review"
    );
    expect(uploadedGrade12.length).toBeGreaterThan(0);
    expect(uploadedGrade12.every((question) => question.sourceQuestionNumber === undefined)).toBe(true);
    expect(uploadedGrade12.every((question) => question.reviewerNote?.includes("pending-review"))).toBe(true);

    const reviewedUploadedGrade12 = verifiedQuestions.filter((question) =>
      question.grade === "دوازدهم" &&
      question.sourceTitle?.includes("(فایل ارسالی کاربر)") &&
      question.sourceStatus === "reviewed"
    );
    expect(reviewedUploadedGrade12.every((question) => Boolean(question.sourceQuestionNumber))).toBe(true);
    expect(reviewedUploadedGrade12.every((question) => question.reviewerNote?.includes("تطبیق"))).toBe(true);
  });
});
