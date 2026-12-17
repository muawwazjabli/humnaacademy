export type Language = 'en' | 'ur' | 'ar';

export type PublishStatus = 'published' | 'draft';

export interface Course {
  id: string;
  slug: string;
  title: string;
  titleUrdu: string;
  titleArabic?: string;
  category: 'Foundation' | 'Recitation & Rules' | 'Recitation & Tajweed' | 'Memorization' | 'Advanced Studies' | 'Islamic Knowledge';
  shortDescription: string;
  fullOverview: string;
  whoIsItFor?: string;
  priceDisplay?: string;
  ageRange?: string;
  durationWeeks?: number;
  assignedTeacherName?: string;
  sampleLessonUrl?: string;
  sampleLessonLabel?: string;
  targetAudience: string[];
  learningObjectives: string[];
  curriculum: {
    weekOrModule: string;
    title: string;
    topics: string[];
  }[];
  level: 'Beginner' | 'Intermediate' | 'Advanced' | 'All Levels';
  prerequisites: string;
  suggestedLessonStructure: string;
  durationFrequency: string;
  classDuration?: string;
  teacherType?: string;
  features?: string[];
  whatYouWillAchieve?: string[];
  classesPerWeekOptions?: string[];
  imageUrl?: string;
  featured: boolean;
  published?: boolean;
  iconName: string;
  faqs: { question: string; answer: string }[];
  verifiedNote?: string;
  status?: PublishStatus;
  displayOrder?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface TeacherAvailabilitySlot {
  day: string;        // 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun'
  startTime: string;  // 24h 'HH:mm', e.g. '15:00'
  endTime: string;    // 24h 'HH:mm', e.g. '21:00'
}

export interface TeacherProfile {
  id: string;
  name: string;
  englishName?: string;
  urduName?: string;
  gender: 'Male' | 'Female';
  title: string;
  photoUrl?: string;
  photoConsent?: boolean;      // Photo displayed publicly only when true
  introMediaUrl?: string;      // Intro video or recitation audio URL
  bio: string;
  qualifications: string[];
  experienceYears: string;
  specialization: string[];
  languages: string[];
  availability: string;
  availabilitySlots?: TeacherAvailabilitySlot[];
  timezone?: string;
  assignedCourses?: string[];
  isPlaceholder: boolean;
  isSample?: boolean;
  isDemo?: boolean;
  status?: PublishStatus;
  published?: boolean;
  sessionVersion?: number;
  displayOrder?: number;
  // Performance metrics (non-sensitive aggregates)
  avgParentRating?: number;
  parentRatingsCount?: number;
  conversionRatePct?: number;
  // Private admin/teacher fields live in `teacherPrivate/{id}`; kept optional in Admin merged UI only:
  portalUsername?: string;
  authUid?: string;
  authEmail?: string;
  hasPortalAccount?: boolean;
  mustChangePassword?: boolean;
  tempPasswordExpiresAt?: string;
  passwordUpdatedAt?: string;
  phone?: string;
  email?: string;
  perClassRate?: number;
  salaryCurrency?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface TeacherPrivateRecord {
  teacherId: string;
  portalUsername?: string;
  authUid?: string;
  authEmail?: string;
  hasPortalAccount?: boolean;
  mustChangePassword?: boolean;
  tempPasswordExpiresAt?: string;
  passwordUpdatedAt?: string;
  phone?: string;
  email?: string;
  photoConsent?: boolean;
  perClassRate?: number;
  salaryCurrency?: string;
  sessionVersion?: number;
  isDemo?: boolean;
  updatedAt?: string;
}

export interface PricingPlan {
  id: string;
  name: string;
  shortDescription?: string;
  classesPerWeek: number;
  durationMinutes: number;
  monthlyFees: {
    PKR: string;
    USD: string;
    GBP: string;
    CAD: string;
    AUD: string;
  };
  smallGroupMonthlyFees?: {
    PKR: string;
    USD: string;
    GBP: string;
    CAD: string;
    AUD: string;
  };
  features: string[];
  isPopular?: boolean;
  customPricingNote: string;
  status?: PublishStatus;
  published?: boolean;
  displayOrder?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface BlogPost {
  id?: string;
  slug: string;
  title: string;
  urduTitle?: string;
  excerpt: string;
  content: string;
  featuredImage?: string;
  category: string;
  author: {
    name: string;
    role: string;
  };
  publishedAt: string;
  readTime: string;
  draftNotice?: string;
  tags: string[];
  metaTitle?: string;
  metaDescription?: string;
  status?: PublishStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface TrialBookingPayload {
  fullName: string;
  ageGroup: 'child' | 'adult';
  studentAge?: string;
  parentName?: string;
  email?: string;
  whatsappNumber: string;
  country: string;
  preferredCourse: string;
  readingLevel: 'Complete Beginner' | 'Can read letters' | 'Slow reading' | 'Fluent' | 'Advanced';
  preferredTeacher: 'male' | 'female' | 'no_preference' | string;
  preferredLanguage: string;
  preferredDays: string[];
  preferredTime: string;
  trialDate?: string;
  trialTime?: string;
  source?: string;
  timeZone: string;
  classType?: 'one_on_one' | 'small_group';
  additionalMessage?: string;
  referralCode?: string;
  consentAgreed: boolean;
}

export type TrialStatus =
  | 'New'
  | 'Contacted'
  | 'Scheduled'
  | 'Trial Completed'
  | 'Enrolled'
  | 'Not Interested'
  | 'Cancelled';

export interface TrialRequestRecord extends Omit<TrialBookingPayload, 'consentAgreed'> {
  id: string;
  referenceId: string;
  status: TrialStatus;
  assignedTeacherId?: string;
  assignedTeacherName?: string;
  trialDate?: string;          // YYYY-MM-DD
  trialTime?: string;          // HH:mm (24h) or slot label
  trialTimezone?: string;      // IANA timezone
  meetingLink?: string;        // Zoom / Google Meet link
  internalNotes?: string;
  source?: string;
  referralCode?: string;
  referralRewardStatus?: 'pending' | 'credited';
  referralNotes?: string;
  followUpDueDate?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface FAQItem {
  id: string;
  category: 'Trial & Registration' | 'Courses & Learning' | 'Teachers & Scheduling' | 'Fees & Policies' | 'Technical & Contact';
  question: string;
  questionUrdu?: string;
  answer: string;
  answerUrdu?: string;
  isPolicyConfirmed: boolean;
  status?: PublishStatus;
  published?: boolean;
  displayOrder?: number;
  createdAt?: string;
  updatedAt?: string;
}

export type StudentStatus = 'Active' | 'Inactive' | 'Pending' | 'Completed';

export interface StudentRecord {
  id: string;
  fullName: string;
  parentName?: string;
  email?: string;
  whatsappNumber: string;
  country: string;
  timeZone: string;
  age?: string;
  gender?: 'Male' | 'Female' | 'Prefer not to say';
  selectedCourse: string;
  assignedTeacherId?: string;
  assignedTeacherName?: string;
  weekdays?: string[];         // Structured: ['Mon', 'Wed', 'Fri']
  startTime?: string;          // Structured 24h: '17:00'
  durationMinutes?: number;    // Structured: 30 | 45 | 60
  classTime?: string;          // Computed display string e.g. "05:00 PM"
  classDays?: string;          // Computed display string e.g. "Mon, Wed, Fri"
  classDuration?: string;      // Computed display string e.g. "30 mins"
  meetingLink?: string;        // Zoom / Google Meet link
  portalUsername?: string;     // Student Login Username
  authUid?: string;            // Firebase Auth UID (passwords NEVER stored in Firestore)
  authEmail?: string;          // Firebase Auth login email
  hasPortalAccount?: boolean;
  mustChangePassword?: boolean;
  tempPasswordExpiresAt?: string;
  passwordUpdatedAt?: string;
  sessionVersion?: number;
  isDemo?: boolean;
  // Progress visualization & motivation fields
  qaidaLesson?: number;        // 1..30
  nazraJuz?: number;           // 1..30
  hifzCompletedJuz?: number[]; // e.g. [30, 29]
  attendanceStreak?: number;
  earnedBadges?: string[];
  certificates?: {
    id: string;
    courseName: string;
    issuedAt: string;
    referenceId: string;
    status: 'active' | 'revoked';
  }[];
  referralCode?: string;
  referralRewardStatus?: 'pending' | 'credited';
  monthlyFee?: string;         // e.g. "45" or "5000"
  feeCurrency?: string;        // e.g. "USD", "GBP", "PKR"
  feeDueDay?: number;          // 1..28 monthly due day
  siblingDiscountPct?: number; // e.g. 10 for 10% family sibling discount
  discountAmount?: number;     // Flat student discount override
  familyId?: string;           // Family/guardian identifier for sibling grouping
  makeupBalance?: number;      // Available makeup class credits
  enrollmentDate: string;
  status: StudentStatus;
  adminNotes?: string;
  trialReferenceId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DailyClassReport {
  id: string;
  studentId: string;
  studentName: string;
  teacherId: string;
  teacherName: string;
  date: string;
  attendance: 'Present' | 'Absent' | 'Leave';
  sabaq: string;
  sabqi?: string;
  manzil?: string;
  tajweedFocus?: string;
  nextLesson?: string;
  tajweedMistakes?: number;
  rating: number; // 1 to 5
  teacherNotes?: string;
  homeworkTask?: string;
  homeworkDoneByParent?: boolean;
  homeworkDoneAt?: string;
  teacherAuthUid?: string;
  authUid?: string;
  isDemo?: boolean;
  createdAt: string;
}

export interface PortalMessageRecord {
  id: string;
  studentId: string;
  studentName: string;
  teacherId: string;
  teacherName: string;
  authUid?: string;
  teacherAuthUid?: string;
  senderRole: 'parent' | 'teacher' | 'admin';
  senderName: string;
  message: string;
  isDemo?: boolean;
  createdAt: string;
}

export interface LeaveRequestRecord {
  id: string;
  requesterRole?: 'student' | 'teacher';
  studentId?: string;
  studentName?: string;
  teacherId?: string;
  teacherName?: string;
  type: 'leave' | 'reschedule' | 'absence' | 'cancel_class' | 'teacher_change';
  date: string;
  preferredNewTime?: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected' | 'declined';
  adminNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export type FeeStatus = 'paid' | 'due' | 'overdue' | 'waived' | 'verifying';

export interface FeeRecord {
  id: string;
  studentId: string;
  studentName: string;
  familyId?: string;
  month: string;               // e.g. "2026-12" or "December 2026"
  amount: string;              // Base or final payable amount string
  grossAmount?: number;
  siblingDiscountPct?: number;
  discountAmount?: number;
  netAmount?: number;
  currency: string;
  dueDate?: string;            // YYYY-MM-DD
  dueDay?: number;             // 1..28
  status: FeeStatus;
  paymentDate?: string;        // YYYY-MM-DD
  paymentMethod?: string;      // 'Bank Transfer' | 'Card / Stripe' | 'Wise' | 'JazzCash / EasyPaisa' | 'Cash' | 'PayPal'
  receiptNumber?: string;      // e.g. 'REC-202612-001'
  receiptUrl?: string;
  paidAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface MakeupClassRecord {
  id: string;
  studentId: string;
  studentName: string;
  teacherId: string;
  teacherName: string;
  originalDate: string;
  cancelledBy: 'student' | 'teacher' | 'admin';
  reason: string;
  status: 'credit_available' | 'scheduled' | 'completed' | 'expired';
  makeupDate?: string;         // YYYY-MM-DD
  makeupStartTime?: string;    // HH:mm
  durationMinutes?: number;
  timezone?: string;
  meetingLink?: string;
  createdAt: string;
  updatedAt?: string;
}

export type ExamType =
  | 'Qaida test'
  | 'Nazra test'
  | 'Tajweed test'
  | 'Hifz test (Sabaq, Sabqi, Manzil)'
  | 'Monthly review';

export interface ExamRecord {
  id: string;
  studentId: string;
  studentName: string;
  teacherId?: string;
  teacherName?: string;
  type: ExamType;
  date: string;                // YYYY-MM-DD
  score: string;               // e.g. "92/100" or "A+"
  maxScore?: number;
  numericScore?: number;
  sabaqScore?: string;
  sabqiScore?: string;
  manzilScore?: string;
  examinerNotes: string;
  result: 'Pass' | 'Needs work';
  createdAt: string;
  updatedAt?: string;
}

export interface MonthlyParentReport {
  id: string;
  studentId: string;
  studentName: string;
  parentName?: string;
  courseName: string;
  teacherId?: string;
  teacherName?: string;
  month: string;               // YYYY-MM
  classesHeld: number;
  classesAttended: number;
  classesAbsent: number;
  classesLeave: number;
  attendanceRatePct: number;
  sabaqSummary: string;
  averageRating: number;
  examSummaries: {
    id: string;
    date: string;
    type: string;
    score: string;
    result: string;
    examinerNotes?: string;
  }[];
  feeStatus: string;
  feeDetails?: string;
  progressSnapshot?: {
    qaidaLesson?: number;
    nazraJuz?: number;
    hifzCompletedJuz?: number[];
    attendanceStreak?: number;
    earnedBadges?: string[];
  };
  teacherComment: string;
  published: boolean;
  generatedAt: string;
  updatedAt?: string;
}

export type ReminderType = 'trial_1d' | 'trial_1h' | 'class_upcoming' | 'fee_2d' | 'fee_overdue' | 'manual';

export interface ReminderRecord {
  id: string;
  targetType: 'student' | 'trial';
  targetId: string;
  targetName: string;
  whatsappNumber?: string;
  email?: string;
  reminderType: ReminderType;
  channel: 'in_app' | 'whatsapp' | 'email';
  title: string;
  message: string;
  scheduledFor?: string;
  status: 'pending' | 'sent' | 'logged';
  sentAt?: string;
  createdAt: string;
}

export interface TeacherAttendanceRecord {
  id: string;
  teacherId: string;
  teacherName: string;
  date: string;                // YYYY-MM-DD
  classesScheduled: number;
  classesTaught: number;
  cancelledClasses: number;
  status: 'Present' | 'Partial' | 'Leave' | 'Absent';
  notes?: string;
  createdAt: string;
}

export interface TeacherSalaryRecord {
  id: string;
  teacherId: string;
  teacherName: string;
  month: string;               // YYYY-MM
  baseAmount: number;
  bonusAmount?: number;
  deductions?: number;
  netAmount: number;
  currency: string;
  classesCount?: number;
  status: 'pending' | 'paid';
  paidDate?: string;
  paymentMethod?: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface TestimonialRecord {
  id: string;
  name: string;
  country: string;
  text: string;
  profileImage?: string;
  courseName: string;
  rating?: number;
  isSample?: boolean;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  status: PublishStatus;
  createdAt: string;
  updatedAt: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  description?: string;
  imageUrl: string;
  category: string;
  displayOrder: number;
  status: PublishStatus;
  createdAt: string;
  updatedAt: string;
}

export type ContactMessageStatus = 'New' | 'Read' | 'Replied' | 'Archived';

export interface ContactMessageRecord {
  id: string;
  name: string;
  email?: string;
  phone: string;
  subject: string;
  message: string;
  status: ContactMessageStatus;
  internalNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export type AdminRole = 'super_admin' | 'admin' | 'editor';

export interface AdminUser {
  uid: string;
  email: string;
  name: string;
  role: AdminRole;
  permissions: string[];
  active: boolean;
  lastLogin?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationRecord {
  id: string;
  type: 'trial' | 'message' | 'student' | 'testimonial' | 'system';
  title: string;
  message: string;
  link: string;
  read: boolean;
  recordId?: string;
  createdAt: string;
}

export interface ActivityLogRecord {
  id: string;
  adminId: string;
  adminEmail: string;
  adminName: string;
  action: string;
  module: string;
  recordId?: string;
  summary: string;
  timestamp: string;
}

export interface WebsiteContentData {
  hero: {
    badgeEn: string;
    badgeUr: string;
    headingEn: string;
    headingUr: string;
    subtitleEn: string;
    subtitleUr: string;
    ctaTextEn: string;
    ctaTextUr: string;
    ctaLink: string;
    secondaryCtaEn: string;
    secondaryCtaUr: string;
    slides: { imageUrl: string; altEn: string; altUr: string }[];
  };
  announcement: {
    enabled: boolean;
    textEn: string;
    textUr: string;
    ctaTextEn: string;
    ctaTextUr: string;
    ctaLink: string;
  };
  about: {
    headingEn: string;
    headingUr: string;
    introEn: string;
    introUr: string;
    missionEn: string;
    missionUr: string;
    visionEn: string;
    visionUr: string;
  };
  whyChooseUs: {
    id: string;
    titleEn: string;
    titleUr: string;
    descEn: string;
    descUr: string;
    icon: string;
    displayOrder: number;
  }[];
  howItWorks: {
    step: number;
    titleEn: string;
    titleUr: string;
    descEn: string;
    descUr: string;
  }[];
  statistics: {
    id?: string;
    labelEn: string;
    labelUr: string;
    labelAr?: string;
    value: string;
    enabled?: boolean;
    isSample?: boolean;
    source?: 'manual' | 'firestore_courses' | 'firestore_students' | 'firestore_teachers';
  }[];
  trustBadges?: {
    enabled: boolean;
    showSampleLabel: boolean;
    items: {
      id: string;
      titleEn: string;
      titleUr: string;
      titleAr?: string;
      descEn: string;
      descUr: string;
      descAr?: string;
      icon: string;
      enabled: boolean;
      isSample: boolean;
    }[];
  };
  introVideo?: {
    enabled: boolean;
    titleEn: string;
    titleUr: string;
    titleAr?: string;
    subtitleEn: string;
    videoUrl: string;
    isSamplePlaceholder: boolean;
  };
  freeResources?: {
    id: string;
    title: string;
    category: string;
    description: string;
    downloadUrl: string;
    fileType: 'PDF' | 'Audio' | 'Link';
    enabled: boolean;
  }[];
  policies?: {
    privacyPolicyMarkdown: string;
    termsPolicyMarkdown: string;
    safeguardingPolicyMarkdown: string;
    refundPolicyMarkdown?: string;
    cancellationPolicyMarkdown?: string;
    makeupPolicyMarkdown?: string;
    vettingPolicyMarkdown?: string;
    classRecordingPolicyMarkdown?: string;
    lastUpdated?: string;
  };
  videoTestimonialUrl?: string;
  googleReviewsUrl?: string;
  seasonalBanner?: {
    enabled: boolean;
    title: string;
    subtitle: string;
    ctaText: string;
    ctaLink: string;
  };
  updatedAt?: string;
}

export type ThemePreset = 'emerald-gold' | 'royal-navy' | 'warm-burgundy' | 'olive-sand';

export interface WebsiteSettingsData {
  academyName: string;
  tagline: string;
  siteUrl: string;
  themePreset?: ThemePreset;
  logoUrl: string;
  faviconUrl: string;
  siteTitle: string;
  metaDescription: string;
  defaultLanguage: Language;
  defaultCurrency: 'USD' | 'GBP' | 'CAD' | 'AUD' | 'PKR';
  academyTimezone?: string;
  showSampleProfiles?: boolean;
  siblingDiscount2Pct?: number;
  siblingDiscount3PlusPct?: number;
  googleReviewsUrl?: string;
  googleReviewsRating?: string;
  googleReviewsCount?: string;
  countriesServedBanner?: string;
  trialResponsePromise?: string;
  moneyBackGuaranteeEnabled?: boolean;
  moneyBackGuaranteeText?: string;
  paymentBadgesEnabled?: boolean;
  paymentMethodsList?: string[];
  noAutoRenewalEnabled?: boolean;
  noAutoRenewalNote?: string;
  smallGroupEnabled?: boolean;
  smallGroupDiscountNote?: string;
  policiesReviewed?: boolean;
  safeguardingComplaintEmail?: string;
  safeguardingResponseHours?: string;
  seasonalBanner?: {
    enabled: boolean;
    badge?: string;
    text: string;
  };
  whatsappNumber: string;
  phoneDisplay: string;
  contactEmail: string;
  contactAddress: string;
  businessHours: string;
  social: {
    facebook: string;
    youtube: string;
    tiktok: string;
    instagram: string;
    x?: string;
    linkedin?: string;
  };
  maintenanceMode: boolean;
  footerDescriptionEn: string;
  footerDescriptionUr: string;
  copyrightText: string;
  updatedAt?: string;
}
