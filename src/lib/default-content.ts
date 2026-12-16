import { WebsiteContentData, WebsiteSettingsData } from "@/types";
import { ACADEMY_CONFIG, DEFAULT_SITE_URL } from "./constants";

export const DEFAULT_WEBSITE_CONTENT: WebsiteContentData = {
  hero: {
    badgeEn: "Online Quran & Islamic Academy for Global Students",
    badgeUr: "دنیا بھر کے طلباء کے لیے آن لائن قرآن اکیڈمی",
    headingEn: "Learn Quran Online with",
    headingUr: "آن لائن قرآن مجید سیکھیں",
    subtitleEn:
      "Learn Quran recitation, Tajweed, Hifz, and Islamic Studies with personalized online lessons designed for children and adults worldwide.",
    subtitleUr:
      "بچوں اور بڑوں کے لیے ناظرہ قرآن، تجوید، حفظ اور اسلامی تعلیمات کے انفرادی اور معیاری آن لائن اسباق۔",
    ctaTextEn: "Book Your Free Trial",
    ctaTextUr: "مفت ٹرائل کلاس حاصل کریں",
    ctaLink: "/book-trial",
    secondaryCtaEn: "Explore Our Courses",
    secondaryCtaUr: "ہمارے تمام کورسز دیکھیں",
    slides: [
      {
        imageUrl: "/1.jpg",
        altEn: "Humna Academy Online Quran Classes - Slide 1",
        altUr: "حُمنہ اکیڈمی آن لائن قرآن کلاسز - سلائیڈ 1",
      },
      {
        imageUrl: "/2.jpg",
        altEn: "Humna Academy Qualified Quran Teachers - Slide 2",
        altUr: "حُمنہ اکیڈمی مستند اساتذہ کرام - سلائیڈ 2",
      },
      {
        imageUrl: "/3.jpg",
        altEn: "Humna Academy Tajweed and Hifz Lessons - Slide 3",
        altUr: "حُمنہ اکیڈمی تجوید اور حفظ قرآن - سلائیڈ 3",
      },
      {
        imageUrl: "/4.jpg",
        altEn: "Humna Academy Flexible International Timings - Slide 4",
        altUr: "حُمنہ اکیڈمی لچکدار اوقات کار - سلائیڈ 4",
      },
    ],
  },
  announcement: {
    enabled: true,
    textEn:
      "Free 30-Minute Trial Session Available • Flexible 1-on-1 Classes for Children & Adults",
    textUr:
      "مفت 30 منٹ ٹرائل کلاس دستیاب ہے • بچوں اور بڑوں کے لیے ون ٹو ون کلاسز",
    ctaTextEn: "Book Free Trial",
    ctaTextUr: "مفت ٹرائل بک کریں",
    ctaLink: "/book-trial",
  },
  about: {
    headingEn: "Dedicated to Authentic Quranic Education Worldwide",
    headingUr: "دنیا بھر میں مستند قرآنی تعلیم کی فراہمی",
    introEn:
      "Humna Academy is an online Quran and Islamic education platform dedicated to helping children and adults develop fluent Quran reading, authentic Tajweed, memorization (Hifz), and foundational Islamic understanding from home.",
    introUr:
      "حُمنہ اکیڈمی ایک آن لائن قرآن و اسلامی تعلیمی ادارہ ہے جو بچوں اور بڑوں کو گھر بیٹھے ناظرہ، تجوید، حفظ اور بنیادی دینی علوم سکھانے کے لیے وقف ہے۔",
    missionEn:
      "To connect Muslim families globally with attentive, qualified Quran educators in structured one-to-one online sessions.",
    missionUr:
      "دنیا بھر کے مسلمان خاندانوں کو منظم ون ٹو ون آن لائن کلاسز کے ذریعے مستند اساتذہ سے جوڑنا۔",
    visionEn:
      "Nurturing lifelong love, accuracy, and consistency with the Book of Allah across every age group and time zone.",
    visionUr:
      "ہر عمر کے طلباء کے دلوں میں قرآن مجید سے محبت، درست ادائیگی اور مستقل مزاجی پیدا کرنا۔",
  },
  whyChooseUs: [
    {
      id: "why-1",
      titleEn: "One-to-One Quran Classes",
      titleUr: "ون ٹو ون انفرادی کلاسز",
      descEn: "Dedicated live sessions with full teacher focus tailored to each student's pace.",
      descUr: "ہر طالب علم کی ذہنی سطح اور رفتار کے مطابق استاد کی مکمل انفرادی توجہ۔",
      icon: "Users",
      displayOrder: 1,
    },
    {
      id: "why-2",
      titleEn: "Flexible Global Scheduling",
      titleUr: "لچکدار اوقات کار",
      descEn: "Classes aligned to PK, UK, US, Canada, Australia, and Gulf time zones.",
      descUr: "پاکستان، برطانیہ، امریکہ، کینیڈا اور آسٹریلیا کے اوقات کے مطابق کلاسز۔",
      icon: "Clock",
      displayOrder: 2,
    },
    {
      id: "why-3",
      titleEn: "Male & Female Instructors",
      titleUr: "مرد و خواتین اساتذہ",
      descEn: "Qualified male and female tutors available upon preference and slot availability.",
      descUr: "خواتین اور بچوں کے لیے معلمات اور طلباء کے لیے تجربہ کار قراء حضرات۔",
      icon: "Shield",
      displayOrder: 3,
    },
    {
      id: "why-4",
      titleEn: "Children & Adults Tracks",
      titleUr: "بچوں اور بڑوں کے کورسز",
      descEn: "Engaging child-friendly methods alongside structured adult-paced modules.",
      descUr: "بچوں کے لیے شفیق اور بڑوں کے لیے باوقار اور آسان تدریسی طریقہ کار۔",
      icon: "BookOpen",
      displayOrder: 4,
    },
  ],
  howItWorks: [
    {
      step: 1,
      titleEn: "Submit Free Trial Request",
      titleUr: "مفت ٹرائل فارم پُر کریں",
      descEn: "Fill out our quick online booking form with your preferred course and time zone.",
      descUr: "اپنا پسندیدہ کورس، وقت اور رابطہ نمبر فارم میں درج کر کے درخواست بھیجیں۔",
    },
    {
      step: 2,
      titleEn: "Confirm Schedule with Academy",
      titleUr: "اکیڈمی سے شیڈول طے کریں",
      descEn: "Our academic coordinator connects on WhatsApp to match a tutor and confirm your slot.",
      descUr: "ہمارا کوآرڈینیٹر واٹس ایپ پر آپ سے رابطہ کر کے استاد اور وقت کی تصدیق کرے گا۔",
    },
    {
      step: 3,
      titleEn: "Join Live Class & Begin",
      titleUr: "آن لائن کلاس شروع کریں",
      descEn: "Meet your tutor online via Zoom, Skype, or Google Meet and start learning smoothly.",
      descUr: "زوم یا اسکائپ کے ذریعے لائیو کلاس جوائن کریں اور سیکھنے کا آغاز کریں۔",
    },
  ],
  statistics: [
    {
      id: "stat-courses",
      labelEn: "Structured Courses",
      labelUr: "مستند کورسز",
      labelAr: "دورات منهجية",
      value: "13",
      enabled: true,
      isSample: false,
      source: "firestore_courses",
    },
    {
      id: "stat-students",
      labelEn: "Enrolled Students",
      labelUr: "زیرِ تعلیم طلباء",
      labelAr: "الطلاب المسجلون",
      value: "0",
      enabled: true,
      isSample: false,
      source: "firestore_students",
    },
    {
      id: "stat-format",
      labelEn: "Learning Format",
      labelUr: "طریقہ تعلیم",
      labelAr: "نظام التعليم",
      value: "1-on-1",
      enabled: true,
      isSample: false,
      source: "manual",
    },
    {
      id: "stat-rating",
      labelEn: "Family Rating (Sample)",
      labelUr: "والدین کی ریٹنگ (نمونہ)",
      labelAr: "تقييم الأسر (عينة)",
      value: "4.9/5",
      enabled: false,
      isSample: true,
      source: "manual",
    },
    {
      id: "stat-families",
      labelEn: "Global Families (Sample)",
      labelUr: "ممالک و خاندان (نمونہ)",
      labelAr: "الأسر العالمية (عينة)",
      value: "200+ Families",
      enabled: false,
      isSample: true,
      source: "manual",
    },
    {
      id: "stat-countries",
      labelEn: "Countries Reached (Sample)",
      labelUr: "ممالک تک رسائی (نمونہ)",
      labelAr: "الدول المخدومة (عينة)",
      value: "15+ Countries",
      enabled: false,
      isSample: true,
      source: "manual",
    },
  ],
  trustBadges: {
    enabled: false,
    showSampleLabel: true,
    items: [
      {
        id: "tb-guarantee",
        titleEn: "100% Satisfaction Guarantee",
        titleUr: "مکمل اطمینان کی ضمانت",
        titleAr: "ضمان الرضا التام",
        descEn: "Change your teacher anytime at zero cost if not satisfied",
        descUr: "مطمئن نہ ہونے کی صورت میں بلا فیس استاد تبدیل کرنے کی سہولت",
        descAr: "تغيير المعلم في أي وقت دون أي رسوم إضافية",
        icon: "ShieldCheck",
        enabled: true,
        isSample: true,
      },
      {
        id: "tb-rating",
        titleEn: "4.9 / 5 Rating (200+ Families)",
        titleUr: "4.9/5 ریٹنگ (200+ خاندان)",
        titleAr: "تقييم 4.9 / 5 (أكثر من 200 أسرة)",
        descEn: "Trusted by overseas Muslim parents across the UK, USA, CA & AU",
        descUr: "برطانیہ، امریکہ اور کینیڈا کے مقیم مسلمانوں کا بااعتماد ادارہ",
        descAr: "موثوق من أولياء الأمور في بريطانيا وأمريكا وكندا وأستراليا",
        icon: "Star",
        enabled: true,
        isSample: true,
      },
      {
        id: "tb-faculty",
        titleEn: "Qualified Quran & Tajweed Teachers",
        titleUr: "مستند حفاظ و تجوید اساتذہ",
        titleAr: "معلمو قرآن وتجويد مؤهلون",
        descEn: "Instructors vetted for Tajweed, Makharij, and child-friendly teaching",
        descUr: "مکمل چھان بین کے بعد منتخب شدہ بااخلاق اور مستند اساتذہ",
        descAr: "معلمون مختارون بعناية في التجويد والمخارج وتعليم الأطفال",
        icon: "Award",
        enabled: true,
        isSample: false,
      },
      {
        id: "tb-makeup",
        titleEn: "Flexible Makeup & Rescheduling",
        titleUr: "میک اپ کلاس اور ری شیڈولنگ",
        titleAr: "تعويض الحصص وإعادة الجدولة",
        descEn: "Easily request class reschedule when traveling or unwell",
        descUr: "سفر یا مجبوری کی صورت میں متبادل وقت پر کلاس کی سہولت",
        descAr: "إمكانية طلب إعادة جدولة الحصة بسهولة عند السفر أو المرض",
        icon: "RotateCcw",
        enabled: true,
        isSample: false,
      },
    ],
  },
  introVideo: {
    enabled: true,
    titleEn: "How Our 1-on-1 Online Quran Classes Work",
    titleUr: "ہماری آن لائن ون ٹو ون قرآن کلاسز کیسے کام کرتی ہیں",
    titleAr: "كيف تعمل حصص القرآن الفردية عبر الإنترنت",
    subtitleEn: "A walkthrough of the live classroom, interactive Tajweed screen, and daily Sabaq feedback.",
    videoUrl: "",
    isSamplePlaceholder: true,
  },
  freeResources: [
    {
      id: "res-qaida",
      title: "Noorani Qaida Foundations (Printable Guide & Interactive Reader)",
      category: "Beginner Qaida",
      description: "29 Arabic letters, Makharij starter chart, and Harakat practice — open directly in our interactive reader or download starter notes.",
      downloadUrl: "/portal/student",
      fileType: "PDF",
      enabled: true,
    },
    {
      id: "res-duas",
      title: "30 Essential Daily Masnoon Duas Checklist",
      category: "Daily Duas",
      description: "Bilingual Arabic & English supplications for waking up, eating, entering the masjid, studying, and sleeping.",
      downloadUrl: "/courses/daily-duas",
      fileType: "PDF",
      enabled: true,
    },
    {
      id: "res-tajweed",
      title: "Makharij & Nun Sakinah Quick Reference Sheet",
      category: "Tajweed",
      description: "Summary of throat, tongue, and lip articulation points plus Izhar, Idgham, Iqlab, and Ikhfa.",
      downloadUrl: "/courses/tajweed-ul-quran",
      fileType: "PDF",
      enabled: true,
    },
  ],
  policies: {
    lastUpdated: "December 2026",
    privacyPolicyMarkdown: `## 1. Information We Collect
We collect only the student, parent/guardian, and scheduling data strictly required to provide online Quran and Islamic education:
- Student and parent names, age group, preferred course, and time zone.
- Contact channels (WhatsApp number and optional email address) for class links, attendance reminders, and monthly parent reports.
- Academic progress logs (Sabaq, Sabqi, Manzil diary entries, attendance history, and exam evaluations).

## 2. Cookies & Session Security
We use strictly necessary HTTP-only authentication cookies for the Student, Teacher, and Admin portals, plus lightweight browser preferences (` + "`localStorage`" + `) for selected language (English, Urdu, Arabic) and dark/light theme. We do not use third-party advertising cookies.

## 3. Data Retention
Active student profiles, fee invoices, and progress reports are retained during enrollment and for **up to 24 months** following course completion or withdrawal so certificates and academic records can be re-issued upon request, unless earlier deletion is requested by the parent or guardian.

## 4. Sub-Processors & Infrastructure
- **Google Firebase (Authentication & Cloud Firestore):** Stores portal accounts, schedules, and encrypted session metadata.
- **Zoom / Google Meet:** Used strictly for live 1-on-1 instructional classes; classes with minors are never recorded or uploaded publicly without explicit written parent consent.

## 5. User & Parental Rights
Parents, guardians, and adult learners may request access to, correction of, export of, or permanent deletion of their personal data at any time by contacting our Academic Coordinator via WhatsApp or official email. Requests are fulfilled within **7 business days**.

## 6. Governing Law
This template policy should be customized to match the academy operator's registered country jurisdiction (e.g., England & Wales, United States, Canada, or Pakistan).`,
    termsPolicyMarkdown: `## 1. Free Trial Class
Every new student receives **one complimentary 30-minute assessment trial class** with zero financial obligation.

## 2. Tuition, Billing & Refunds
- Monthly tuition plans start from **$40–$55 USD/month** depending on weekly class frequency and duration, billed in advance on the student's configured due day.
- **100% Refund Guarantee:** Families may request a full refund within **7 calendar days** of initial payment if unsatisfied, or a pro-rata refund for any unconsumed pre-paid classes upon giving written notice. Refunds are processed within **5–10 business days** via the original payment method.

## 3. Absence, Cancellation & Makeup Classes
- **Student Notice:** Parents must submit an Absence Notice via the Student Portal or WhatsApp at least **4 hours (recommended 24 hours)** before class time to qualify for a **Makeup Class Credit**.
- **Teacher Absence:** If a teacher cancels a session, a full Makeup Credit is automatically added to the student's portal balance.
- **No-Show Policy:** Unnotified absences cannot be carried over beyond the current billing month (maximum 2 makeup credits per month unless approved for medical/travel reasons).

## 4. Code of Conduct
Respectful Islamic etiquette (Adab) is expected from teachers, parents, and students. Students must join live sessions on time from a quiet space with stable internet.`,
    safeguardingPolicyMarkdown: `## 1. Zero-Tolerance Child Protection Commitment
The safety, dignity, and online wellbeing of children and young learners is our highest priority. All instructors undergo identity verification, reference checks, and safeguarding orientation prior to teaching minors.

## 2. Safe Live Classroom Standards
- **Parent Visibility:** Parents/guardians are encouraged to keep young learners in an open family room or within earshot during live online sessions.
- **No Private Unmonitored Messaging:** Teachers and students must never exchange unmoderated private social media links; official communication occurs through parent WhatsApp groups or the Student Portal.
- **No Unauthorized Recording:** Teachers are strictly prohibited from capturing screenshots or recording lessons with students without documented administrative and parental consent.

## 3. Gender-Matched Teachers & Camera Rules
Parents may request Female or Male teachers. Camera use is optional according to family preference and cultural comfort.

## 4. Reporting a Safeguarding Concern
If any student, parent, or staff member experiences or observes inappropriate conduct, please contact our Designated Safeguarding Lead immediately via the Admin Coordinator WhatsApp line or Contact page. Every report is reviewed within **24 hours** and leads to immediate instructor suspension pending investigation.`,
  },
};

export const DEFAULT_WEBSITE_SETTINGS: WebsiteSettingsData = {
  academyName: ACADEMY_CONFIG.name,
  tagline: ACADEMY_CONFIG.tagline,
  siteUrl: DEFAULT_SITE_URL,
  logoUrl: "/logo.jpg",
  faviconUrl: "/logo.jpg",
  siteTitle: "Humna Academy | Online Quran Academy & Islamic Education",
  metaDescription:
    "Learn Quran online with personalized one-to-one lessons in Nazra, Noorani Qaida, Tajweed, Hifz, Tafseer, and Arabic for children and adults worldwide. Book your free trial today.",
  defaultLanguage: "en",
  defaultCurrency: "USD",
  whatsappNumber: ACADEMY_CONFIG.whatsappRaw,
  phoneDisplay: ACADEMY_CONFIG.phone,
  contactEmail: "",
  contactAddress: "Online Academy • Serving Students Worldwide",
  businessHours: "24/7 Flexible International Class Slots",
  social: {
    facebook: ACADEMY_CONFIG.social.facebook,
    youtube: ACADEMY_CONFIG.social.youtube,
    tiktok: ACADEMY_CONFIG.social.tiktok,
    instagram: ACADEMY_CONFIG.social.instagram,
  },
  maintenanceMode: false,
  footerDescriptionEn:
    "Humna Academy is an online Quran and Islamic education academy offering one-to-one personalized learning in Quran Reading (Nazra), Tajweed, Hifz, Tafseer, and Arabic for children and adults worldwide.",
  footerDescriptionUr:
    "حُمنہ اکیڈمی ایک آن لائن قرآن و اسلامی تعلیمی اکیڈمی ہے جو دنیا بھر میں بچوں اور بڑوں کے لیے ناظرہ قرآن، تجوید، حفظ، تفسیر اور عربی زبان کی ون ٹو ون کلاسز فراہم کرتی ہے۔",
  copyrightText: "Humna Academy. All rights reserved.",
};
