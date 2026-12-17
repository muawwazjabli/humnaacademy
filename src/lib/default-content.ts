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
        altEn: "Online Quran Classes with 1-on-1 Tajweed Tutors - Slide 1",
        altUr: "آن لائن قرآن کلاسز اور تجوید کی تعلیم - سلائیڈ 1",
      },
      {
        imageUrl: "/2.jpg",
        altEn: "Qualified Male & Female Quran Teachers - Slide 2",
        altUr: "مستند مرد و خواتین اساتذہ کرام - سلائیڈ 2",
      },
      {
        imageUrl: "/3.jpg",
        altEn: "Structured Noorani Qaida, Nazra & Hifz Lessons - Slide 3",
        altUr: "منظم قاعدہ، ناظرہ اور حفظ قرآن اسباق - سلائیڈ 3",
      },
      {
        imageUrl: "/4.jpg",
        altEn: "Flexible International Timezone Scheduling - Slide 4",
        altUr: "لچکدار بین الاقوامی اوقات کار - سلائیڈ 4",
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
      "Our academy is an online Quran and Islamic education platform dedicated to helping children and adults develop fluent Quran reading, authentic Tajweed, memorization (Hifz), and foundational Islamic understanding from home.",
    introUr:
      "ہماری آن لائن قرآن اکیڈمی بچوں اور بڑوں کو گھر بیٹھے ناظرہ، تجوید، حفظ اور بنیادی دینی علوم سکھانے کے لیے وقف ہے۔",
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
      descEn: "Classes adapted to families' local time zones across continents.",
      descUr: "مختلف ممالک کے مقامی وقت کے مطابق آسان اور لچکدار کلاس اوقات۔",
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
      titleEn: "Confirm Schedule with Coordinator",
      titleUr: "اکیڈمی سے شیڈول طے کریں",
      descEn: "Our academic coordinator connects with you to match a tutor and confirm your weekly slot.",
      descUr: "ہمارا کوآرڈینیٹر آپ سے رابطہ کر کے استاد اور وقت کی تصدیق کرے گا۔",
    },
    {
      step: 3,
      titleEn: "Join Live Class & Begin",
      titleUr: "آن لائن کلاس شروع کریں",
      descEn: "Meet your tutor online via Zoom or Google Meet and start learning smoothly.",
      descUr: "زوم یا گوگل میٹ کے ذریعے لائیو کلاس جوائن کریں اور سیکھنے کا آغاز کریں۔",
    },
  ],
  statistics: [
    {
      id: "stat-courses",
      labelEn: "Structured Courses",
      labelUr: "مستند کورسز",
      labelAr: "دورات منهجية",
      value: "0",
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
        descEn: "Request class reschedule when traveling or unavailable",
        descUr: "سفر یا مجبوری کی صورت میں متبادل وقت پر کلاس کی سہولت",
        descAr: "إمكانية طلب إعادة جدولة الحصة عند السفر أو الظروف الطارئة",
        icon: "RotateCcw",
        enabled: true,
        isSample: false,
      },
    ],
  },
  introVideo: {
    enabled: false,
    titleEn: "How Our 1-on-1 Online Quran Classes Work",
    titleUr: "ہماری آن لائن ون ٹو ون قرآن کلاسز کیسے کام کرتی ہیں",
    titleAr: "كيف تعمل حصص القرآن الفردية عبر الإنترنت",
    subtitleEn: "A walkthrough of the live classroom, interactive Tajweed screen, and daily Sabaq feedback.",
    videoUrl: "",
    isSamplePlaceholder: false,
  },
  freeResources: [
    {
      id: "res-qaida",
      title: "Noorani Qaida Foundations (Printable Guide & Interactive Reader)",
      category: "Beginner Qaida",
      description:
        "29 Arabic letters, Makharij starter chart, and Harakat practice — open directly in our interactive reader or save starter notes.",
      downloadUrl: "/portal/student",
      fileType: "PDF",
      enabled: true,
    },
    {
      id: "res-duas",
      title: "30 Essential Daily Masnoon Duas Checklist",
      category: "Daily Duas",
      description:
        "Bilingual Arabic & English supplications for waking up, eating, entering the masjid, studying, and sleeping.",
      downloadUrl: "/courses/daily-duas",
      fileType: "PDF",
      enabled: true,
    },
    {
      id: "res-tajweed",
      title: "Makharij & Nun Sakinah Quick Reference Sheet",
      category: "Tajweed",
      description:
        "Summary of throat, tongue, and lip articulation points plus Izhar, Idgham, Iqlab, and Ikhfa.",
      downloadUrl: "/courses/tajweed-ul-quran",
      fileType: "PDF",
      enabled: true,
    },
  ],
  policies: {
    lastUpdated: "Template Draft — Review & Update Before Publishing",
    privacyPolicyMarkdown: `## 1. Information We Collect
> **[Template Placeholder — Review & customize this policy before going live.]**

We collect only the student, parent/guardian, and scheduling data strictly needed to coordinate online Quran classes:
- Student and parent names, age group, preferred course, and time zone.
- Official contact details (WhatsApp number and optional email) for class links and monthly progress reports.
- Academic progress logs (Sabaq, Sabqi, Manzil entries, attendance history, and exam evaluations).

## 2. Cookies & Session Security
We use strictly necessary HTTP-only session cookies for portals, plus lightweight local browser preferences for theme and display language (English, Urdu, Arabic). We do not use advertising trackers.

## 3. Data Retention & Parental Rights
Parents, guardians, and adult learners may request access to, correction of, or deletion of their personal data at any time through the Academy Coordinator. Records are deleted promptly upon verified request.

## 4. Infrastructure Providers
- **Google Firebase (Authentication & Cloud Firestore):** Hosts encrypted portal authentication and academic records.
- **Live Class Platforms (Zoom / Google Meet):** Used strictly for live one-to-one or small-group lessons.

## 5. Governing Law
Replace this section with your academy's registered legal jurisdiction.`,
    termsPolicyMarkdown: `## 1. Free Trial Session
> **[Template Placeholder — Academy operator must confirm exact fees, refund terms, and schedule rules in Admin → Website Settings before advertising.]**

Prospective families may request a complimentary assessment trial class to meet the teacher and evaluate lesson suitability with no obligation.

## 2. Monthly Tuition & Billing
- Exact monthly tuition and per-class rates are displayed on our Pricing page in your selected currency.
- Billing is coordinated monthly on the agreed due date, with no automatic recurring charges unless explicitly confirmed by the family.

## 3. Absence Notice, Cancellation & Makeup Policy
- Please notify the academy via the Student Portal or official WhatsApp channel ahead of scheduled class time if a student cannot attend.
- Eligible teacher or timely student cancellations may be rescheduled as makeup sessions subject to teacher availability.

## 4. Classroom Etiquette
Teachers, students, and parents are expected to maintain respectful Adab and join sessions punctually from a quiet study environment.`,
    refundPolicyMarkdown: `## Refund Policy (Template — Confirm Your Academy Rules)
- Please specify here whether trial-period or unused pre-paid tuition refunds are offered, the exact notice window, and processing timeframe (e.g., 5–10 business days via original payment method).
- Review and confirm this policy in Admin → Website Settings.`,
    cancellationPolicyMarkdown: `## Cancellation & Pause Policy (Template — Confirm Your Academy Rules)
- Students and parents may pause or discontinue monthly enrollment by notifying the Academy Coordinator prior to the next billing cycle.
- Review and confirm exact notice days here in Admin → Website Settings.`,
    makeupPolicyMarkdown: `## Makeup & Rescheduling Policy (Template — Confirm Your Academy Rules)
- **Timely Student Notice:** State how many hours before class parents must submit an absence/reschedule notice via the Student Portal to earn a makeup credit.
- **Teacher Absence:** If a teacher cancels a class, a full makeup credit or substitute instructor is provided.`,
    vettingPolicyMarkdown: `## Teacher Vetting & Onboarding Standards (Template — Confirm Your Academy Steps)
- Every instructor applicant completes identity verification, credential review (Tajweed/Hifz background), a live demonstration reading evaluation, and academy child-safeguarding orientation before teaching.`,
    classRecordingPolicyMarkdown: `## Live Class Recording & Privacy Standards (Template — Confirm Your Academy Rule)
- Specify clearly whether sessions are unrecorded (default recommended for minor privacy) or recorded solely for quality/safeguarding audit with explicit written parental consent, who has access, and retention duration.`,
    safeguardingPolicyMarkdown: `## 1. Zero-Tolerance Child Protection Commitment
> **[Template Placeholder — Review all safeguarding rules, Designated Safeguarding Lead contact, and response times before publishing.]**

The safety, dignity, and online wellbeing of children and young learners is our highest priority.

## 2. Safe Live Classroom & Messaging Standards
- **Parent Visibility:** Parents/guardians are encouraged to supervise young learners or remain within earshot during live lessons.
- **Portal & Official WhatsApp Only:** Teachers and students must never exchange unmoderated private social links or contact numbers outside the monitored Parent Portal and official Academy Coordinator WhatsApp.
- **Respectful Camera Preferences:** Camera usage follows each family's cultural comfort and preference.

## 3. Reporting a Concern
If any student, parent, or staff member observes inappropriate conduct, please contact the Designated Safeguarding Lead via our official Contact page or Academy WhatsApp immediately so it can be reviewed promptly.`,
  },
};

export const DEFAULT_WEBSITE_SETTINGS: WebsiteSettingsData = {
  academyName: ACADEMY_CONFIG.name,
  tagline: ACADEMY_CONFIG.tagline,
  siteUrl: DEFAULT_SITE_URL,
  logoUrl: "/logo.jpg",
  faviconUrl: "/favicon.jpg",
  siteTitle: "Online Quran Academy | 1-on-1 Quran, Tajweed & Hifz Classes",
  metaDescription:
    "Learn Quran online with personalized one-to-one lessons in Nazra, Noorani Qaida, Tajweed, Hifz, Tafseer, and Arabic for children and adults worldwide.",
  defaultLanguage: "en",
  defaultCurrency: "USD",
  academyTimezone: "Asia/Karachi",
  showSampleProfiles: false,
  siblingDiscount2Pct: 10,
  siblingDiscount3PlusPct: 15,
  googleReviewsUrl: "",
  googleReviewsRating: "",
  googleReviewsCount: "",
  countriesServedBanner: "",
  trialResponsePromise: "We reply within 24 hours on WhatsApp",
  moneyBackGuaranteeEnabled: false,
  moneyBackGuaranteeText: "",
  paymentBadgesEnabled: false,
  paymentMethodsList: [],
  noAutoRenewalEnabled: true,
  noAutoRenewalNote: "Monthly billing requires confirmation — no surprise auto-renewals.",
  smallGroupEnabled: false,
  smallGroupDiscountNote: "Small-group track (2–4 learners) available on request.",
  policiesReviewed: false,
  safeguardingComplaintEmail: "",
  safeguardingResponseHours: "24 hours",
  whatsappNumber: ACADEMY_CONFIG.whatsappRaw,
  phoneDisplay: ACADEMY_CONFIG.phone,
  contactEmail: "",
  contactAddress: "Online Academy • Serving Students Worldwide",
  businessHours: "Flexible International Class Slots",
  social: {
    facebook: "",
    youtube: "",
    tiktok: "",
    instagram: "",
    x: "",
    linkedin: "",
  },
  maintenanceMode: false,
  footerDescriptionEn:
    "An online Quran and Islamic education academy offering personalized learning in Quran Reading (Nazra), Tajweed, Hifz, Tafseer, and Arabic for children and adults worldwide.",
  footerDescriptionUr:
    "بچوں اور بڑوں کے لیے ناظرہ قرآن، تجوید، حفظ، تفسیر اور عربی زبان کی معیاری آن لائن کلاسز۔",
  copyrightText: "All rights reserved.",
};
