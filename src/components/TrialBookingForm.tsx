"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Calendar,
  CheckCircle2,
  AlertCircle,
  MessageCircle,
  ArrowRight,
  ArrowLeft,
  Check,
} from "lucide-react";
import {
  COMMON_TIMEZONES,
  COUNTRIES_LIST,
  TEACHING_LANGUAGES,
  buildWhatsAppLink,
} from "@/lib/constants";
import { generateAvailableSlotsForDate, convertTimeBetweenTimezones } from "@/lib/schedule-utils";
import { trackEvent } from "@/lib/analytics";
import { TrialBookingPayload } from "@/types";
import { useLanguage } from "./LanguageContext";
import { usePublicData } from "./PublicDataContext";

function defaultTomorrowIso(): string {
  return new Date(Date.now() + 86400000).toISOString().slice(0, 10);
}

export const TrialBookingForm: React.FC = () => {
  const { t } = useLanguage();
  const { courses, teachers, settings } = usePublicData();
  const academyName = (settings?.academyName || "Online Quran Academy").trim();
  const searchParams = useSearchParams();
  const initialCourseParam = searchParams.get("course") || "";
  const initialTeacherParam = searchParams.get("teacher") || "";

  const resolvedInitialCourse = useMemo(() => {
    if (!initialCourseParam) return "";
    const match = courses.find(
      (c) =>
        c.slug.toLowerCase() === initialCourseParam.toLowerCase() ||
        c.title.toLowerCase() === initialCourseParam.toLowerCase()
    );
    return match ? match.title : initialCourseParam;
  }, [initialCourseParam, courses]);

  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);
  const [detectedTz, setDetectedTz] = useState<string>("");
  const [ageGroupSelection, setAgeGroupSelection] = useState<"" | "child" | "adult">("");
  const [honeypot, setHoneypot] = useState<string>("");

  const [formData, setFormData] = useState<TrialBookingPayload>({
    fullName: "",
    ageGroup: "child",
    classType: "one_on_one",
    studentAge: "",
    parentName: "",
    email: "",
    whatsappNumber: "",
    country: "",
    preferredCourse: resolvedInitialCourse,
    readingLevel: "Complete Beginner",
    preferredTeacher: initialTeacherParam || "no_preference",
    preferredLanguage: "English",
    preferredDays: [],
    preferredTime: "",
    trialDate: defaultTomorrowIso(),
    trialTime: "",
    source: initialCourseParam ? `Course Page (${initialCourseParam})` : initialTeacherParam ? `Teacher Card (${initialTeacherParam})` : "Book Trial Page",
    timeZone: "Europe/London",
    additionalMessage: "",
    referralCode: "",
    consentAgreed: false,
  });

  useEffect(() => {
    trackEvent("trial_started", { source: initialCourseParam ? "course" : "direct" });
  }, [initialCourseParam]);

  useEffect(() => {
    if (resolvedInitialCourse) {
      setFormData((prev) => ({
        ...prev,
        preferredCourse: prev.preferredCourse || resolvedInitialCourse,
      }));
    }
  }, [resolvedInitialCourse]);

  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz) {
        setDetectedTz(tz);
        setFormData((prev) => ({ ...prev, timeZone: tz }));
      }
    } catch {
      // ignore fallback
    }
  }, []);

  const availableSlots = useMemo(() => {
    return generateAvailableSlotsForDate(
      formData.trialDate || defaultTomorrowIso(),
      teachers,
      formData.timeZone || "Europe/London"
    );
  }, [formData.trialDate, formData.timeZone, teachers]);

  const timezoneOptions = useMemo(() => {
    const exists = COMMON_TIMEZONES.some((t) => t.value === detectedTz);
    if (detectedTz && !exists) {
      return [{ value: detectedTz, label: `Detected: ${detectedTz}` }, ...COMMON_TIMEZONES];
    }
    return COMMON_TIMEZONES;
  }, [detectedTz]);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submissionResult, setSubmissionResult] = useState<{
    referenceId: string;
    isPersistedToDatabase: boolean;
    mode: string;
    message: string;
  } | null>(null);

  const daysList = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ];

  const handleDayToggle = (day: string) => {
    setFormData((prev) => {
      const exists = prev.preferredDays.includes(day);
      const updated = exists
        ? prev.preferredDays.filter((d) => d !== day)
        : [...prev.preferredDays, day];
      return { ...prev, preferredDays: updated };
    });
  };

  const validateStep = (step: number) => {
    const errors: Record<string, string> = {};
    setErrorMessage(null);

    if (step === 1) {
      if (!ageGroupSelection) {
        errors.ageGroup = t("Please choose Child or Adult learner.", "براہ کرم طالب علم کی قسم منتخب کریں۔");
      }
      if (!formData.preferredCourse) {
        errors.preferredCourse = t("Please select a course to continue.", "براہ کرم کورس منتخب کریں۔");
      }
    }

    if (step === 2) {
      if (!formData.timeZone) {
        errors.timeZone = t("Please select your timezone.", "براہ کرم ٹائم زون منتخب کریں۔");
      }
      if (!formData.trialDate) {
        errors.trialDate = t("Please choose a preferred trial date.", "براہ کرم ٹرائل کی تاریخ منتخب کریں۔");
      }
      if (!formData.trialTime) {
        errors.trialTime = t("Please choose a time slot in your timezone.", "براہ کرم دستیاب وقت منتخب کریں۔");
      }
      if (formData.preferredDays.length === 0) {
        errors.preferredDays = t("Please select at least one weekly class day.", "براہ کرم کم از کم ایک ہفتہ وار دن منتخب کریں۔");
      }
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setErrorMessage(Object.values(errors)[0]);
      return false;
    }
    return true;
  };

  const nextStep = () => {
    if (validateStep(currentStep)) {
      setCurrentStep((prev) => (prev < 3 ? ((prev + 1) as 1 | 2 | 3) : prev));
    }
  };

  const prevStep = () => {
    setErrorMessage(null);
    setFieldErrors({});
    setCurrentStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3) : prev));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    setErrorMessage(null);

    if (!formData.fullName.trim() || formData.fullName.trim().length < 2) {
      errors.fullName = t("Please enter the student full name (min 2 chars).", "براہ کرم پورا نام درج کریں۔");
    }

    const digits = formData.whatsappNumber.replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 15) {
      errors.whatsappNumber = t(
        "Enter a valid WhatsApp number with country code (7 to 15 digits, e.g. +44 7123 456789).",
        "درست واٹس ایپ نمبر ملکی کوڈ کے ساتھ درج کریں (7 تا 15 ہندسے)۔"
      );
    }

    if (!formData.country) {
      errors.country = t("Please select your country.", "براہ کرم ملک منتخب کریں۔");
    }

    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      errors.email = t("Please enter a valid email address (e.g. name@example.com).", "درست ای میل ایڈریس درج کریں۔");
    }

    if (!formData.consentAgreed) {
      errors.consentAgreed = t(
        "Please tick the consent checkbox to proceed.",
        "براہ کرم رضامندی کا خانہ چیک کریں۔"
      );
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setErrorMessage(Object.values(errors)[0]);
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        ...formData,
        ageGroup: ageGroupSelection || "child",
        preferredTime: formData.trialTime || formData.preferredTime,
        website: honeypot,
      };
      const res = await fetch("/api/trial-booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Submission failed. Please try again.");
      }

      trackEvent("trial_submitted", { classType: formData.classType || "one_on_one" });
      setSubmissionResult({
        referenceId: json.referenceId,
        isPersistedToDatabase: json.isPersistedToDatabase,
        mode: json.mode,
        message: json.message,
      });
    } catch (err: unknown) {
      const waFallback = buildWhatsAppLink("trial", undefined, settings);
      const message =
        err instanceof Error
          ? err.message
          : "Network error. Please try again or contact us on WhatsApp.";
      setErrorMessage(waFallback ? `${message} You can also confirm via WhatsApp below.` : message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const generateWhatsAppMessage = () => {
    const lines = [
      `*${academyName} - Free Trial Request*`,
      `Reference: ${submissionResult?.referenceId || "Direct Booking"}`,
      `Student Name: ${formData.fullName}`,
      `Learner Type: ${ageGroupSelection === "adult" ? "Adult" : "Child"}`,
      `Class Type: ${formData.classType === "small_group" ? "Small Group (2-4)" : "1-on-1 Private"}`,
      formData.parentName ? `Parent Name: ${formData.parentName}` : "",
      `WhatsApp: ${formData.whatsappNumber}`,
      `Country: ${formData.country}`,
      `Preferred Course: ${formData.preferredCourse}`,
      `Current Level: ${formData.readingLevel}`,
      `Trial Date & Slot: ${formData.trialDate} @ ${formData.trialTime} (${formData.timeZone})`,
      `Weekly Days: ${formData.preferredDays.join(", ")}`,
      formData.additionalMessage ? `Message: ${formData.additionalMessage}` : "",
    ].filter(Boolean);

    return buildWhatsAppLink("trial", { customMessage: lines.join("\n") }, settings);
  };
  const waConfirmHref = generateWhatsAppMessage();
  const waDirectBannerHref = buildWhatsAppLink("trial", undefined, settings);
  const waDigits = (settings?.whatsappNumber || "").replace(/\D/g, "");
  const phoneLabel = settings?.phoneDisplay || (waDigits ? `+${waDigits}` : "");

  if (submissionResult) {
    return (
      <div className="bg-white dark:bg-[#0b231b] rounded-3xl p-8 sm:p-12 border border-brand-border/80 dark:border-emerald-800 shadow-xl max-w-2xl mx-auto space-y-6 text-center animate-fadeIn">
        <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950 text-brand-emerald dark:text-brand-gold flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-brand-emerald dark:text-brand-gold bg-emerald-50 dark:bg-emerald-950/60 px-3 py-1 rounded-full border border-emerald-100 dark:border-emerald-800 inline-block">
            {submissionResult.isPersistedToDatabase
              ? "Saved to Academy Database"
              : "Request Prepared"}
          </span>

          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">
            {t("Trial Request Submitted Successfully!", "ٹرائل کلاس کی درخواست موصول ہوگئی ہے!")}
          </h2>

          <p className="text-xs text-gray-500 font-mono">
            Booking Reference ID:{" "}
            <strong className="text-gray-900 dark:text-brand-gold">
              {submissionResult.referenceId}
            </strong>
          </p>
        </div>

        <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed max-w-lg mx-auto">
          {submissionResult.message}
        </p>

        {/* Dual Timezone Summary & Google Calendar Link */}
        <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs space-y-2 text-left">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <span className="text-gray-500 block text-[10px]">Your Local Time ({formData.timeZone}):</span>
              <strong className="text-gray-900 dark:text-white">
                {formData.trialDate} @ {formData.trialTime || formData.preferredTime || "Flexible"}
              </strong>
            </div>
            <div>
              <span className="text-gray-500 block text-[10px]">Academy Time (Asia/Karachi PKT):</span>
              <strong className="text-brand-emerald dark:text-brand-gold">
                {formData.trialDate} @{" "}
                {formData.trialTime && /^\d{2}:\d{2}$/.test(formData.trialTime)
                  ? convertTimeBetweenTimezones(formData.trialTime, formData.timeZone, "Asia/Karachi")
                  : formData.trialTime || "Coordinated on WhatsApp"}
              </strong>
            </div>
          </div>
          {(() => {
            const gcalTitle = encodeURIComponent(`${academyName} Free Trial (${formData.preferredCourse})`);
            const gcalDetails = encodeURIComponent(
              `Booking Ref: ${submissionResult.referenceId || ""}\nStudent: ${formData.fullName}\nTeacher: ${formData.preferredTeacher}`
            );
            const ymd = (formData.trialDate || defaultTomorrowIso()).replace(/-/g, "");
            const gcalHref = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${gcalTitle}&dates=${ymd}T120000Z/${ymd}T123000Z&details=${gcalDetails}`;
            return (
              <a
                href={gcalHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#081d16] border border-emerald-200 dark:border-emerald-800 font-bold text-brand-deep dark:text-brand-gold hover:bg-emerald-100"
              >
                <Calendar className="w-3.5 h-3.5" /> Add Trial Slot to Google Calendar
              </a>
            );
          })()}
        </div>

        {waConfirmHref && (
          <div className="p-5 bg-brand-cream/60 dark:bg-emerald-950/40 rounded-2xl border border-brand-border/70 dark:border-emerald-800 space-y-3 text-left">
            <div className="flex items-center gap-2 text-brand-deep dark:text-brand-gold font-semibold text-xs sm:text-sm">
              <MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{t("Instant WhatsApp Confirmation", "واٹس ایپ پر فوری تصدیق")}</span>
            </div>
            <a
              href={waConfirmHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackEvent("whatsapp_click", { location: "trial_success" })}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#25D366] hover:bg-[#20ba59] text-white font-bold text-xs sm:text-sm shadow-md transition-all"
            >
              <MessageCircle className="w-4 h-4" />
              <span dir="ltr">
                {t("Send Booking to WhatsApp", "واٹس ایپ پر بھیجیں")}{phoneLabel ? ` (${phoneLabel})` : ""}
              </span>
            </a>
          </div>
        )}

        <button
          onClick={() => {
            setSubmissionResult(null);
            setCurrentStep(1);
          }}
          className="text-xs text-brand-emerald dark:text-brand-gold hover:underline font-semibold"
        >
          {t("Submit Another Trial Request", "ایک اور درخواست دیں")}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {waDirectBannerHref && (
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-emerald-50 to-amber-50/50 dark:from-emerald-950/50 dark:to-amber-950/30 border border-emerald-200/80 dark:border-emerald-800/60 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#25D366] text-white flex items-center justify-center shrink-0 shadow-sm">
              <MessageCircle className="w-5 h-5 fill-white" />
            </div>
            <div>
              <h4 className="font-bold text-xs sm:text-sm text-gray-900 dark:text-white">
                {t("Short on time? Book directly via WhatsApp!", "فارم بھرنے کی ضرورت نہیں؟ فوری واٹس ایپ پر بک کریں!")}
              </h4>
              <p className="text-[11px] sm:text-xs text-gray-500 dark:text-gray-400">
                {t("Chat 1-on-1 with our academic coordinator in under 1 minute.", "ہمارے کوآرڈینیٹر سے براہ راست بات کر کے 1 منٹ میں ٹرائل طے کریں۔")}
              </p>
            </div>
          </div>
          <a
            href={waDirectBannerHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackEvent("whatsapp_click", { location: "trial_banner" })}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#20ba59] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm shrink-0"
          >
            <MessageCircle className="w-4 h-4 fill-white" />
            <span>{t("Instant WhatsApp Booking", "واٹس ایپ پر ٹرائل لیں")}</span>
          </a>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        noValidate
        className="bg-white dark:bg-[#0b231b] rounded-3xl p-6 sm:p-10 border border-brand-border/80 dark:border-emerald-800 shadow-xl space-y-6"
      >
        <input
          type="text"
          name="website"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
        />
        {/* Step Progress Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className={currentStep >= 1 ? "text-brand-emerald dark:text-brand-gold font-bold" : "text-gray-400"}>
              {t("1. Course & Student", "1. کورس کا انتخاب")}
            </span>
            <span className={currentStep >= 2 ? "text-brand-emerald dark:text-brand-gold font-bold" : "text-gray-400"}>
              {t("2. Date & Slot", "2. تاریخ و وقت")}
            </span>
            <span className={currentStep >= 3 ? "text-brand-emerald dark:text-brand-gold font-bold" : "text-gray-400"}>
              {t("3. Contact Details", "3. رابطہ اور تصدیق")}
            </span>
          </div>
          <div className="w-full bg-gray-100 dark:bg-emerald-950/60 rounded-full h-2 overflow-hidden flex">
            <div
              className="bg-gradient-to-r from-brand-deep to-brand-emerald h-full transition-all duration-300 rounded-full"
              style={{ width: `${(currentStep / 3) * 100}%` }}
            />
          </div>
        </div>

        {errorMessage && (
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center gap-2 animate-fadeIn">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* STEP 1 */}
        {currentStep === 1 && (
          <div className="space-y-5 animate-fadeIn">
            <div className="border-b border-gray-100 dark:border-emerald-900 pb-2">
              <h3 className="font-serif font-bold text-lg text-gray-900 dark:text-white">
                {t("Step 1: Choose Your Learning Path", "پہلا مرحلہ: کورس اور طالب علم کی تفصیل")}
              </h3>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-2">
                {t("Who is this class for? *", "یہ کلاس کس کے لیے ہے؟ *")}
              </label>
              <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setAgeGroupSelection("child");
                    setFormData({ ...formData, ageGroup: "child" });
                  }}
                  className={`min-h-[44px] p-3.5 rounded-2xl text-xs font-bold border transition-all text-left flex items-center justify-between ${
                    ageGroupSelection === "child"
                      ? "bg-brand-deep text-white border-brand-deep shadow-md"
                      : "bg-gray-50 dark:bg-[#081d16] text-gray-700 dark:text-gray-300 border-gray-200 dark:border-emerald-900"
                  }`}
                >
                  <div>
                    <span className="block font-bold">{t("Child / Student", "بچہ یا نوجوان")}</span>
                    <span className="text-[11px] opacity-80">{t("Ages 4 to 16 Years", "عمر 4 تا 16 سال")}</span>
                  </div>
                  {ageGroupSelection === "child" && <Check className="w-4 h-4 text-brand-gold" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAgeGroupSelection("adult");
                    setFormData({ ...formData, ageGroup: "adult" });
                  }}
                  className={`min-h-[44px] p-3.5 rounded-2xl text-xs font-bold border transition-all text-left flex items-center justify-between ${
                    ageGroupSelection === "adult"
                      ? "bg-brand-deep text-white border-brand-deep shadow-md"
                      : "bg-gray-50 dark:bg-[#081d16] text-gray-700 dark:text-gray-300 border-gray-200 dark:border-emerald-900"
                  }`}
                >
                  <div>
                    <span className="block font-bold">{t("Adult / Self", "بالغ (خود پڑھنا ہے)")}</span>
                    <span className="text-[11px] opacity-80">{t("Ages 17+ Years", "عمر 17 سال یا زائد")}</span>
                  </div>
                  {ageGroupSelection === "adult" && <Check className="w-4 h-4 text-brand-gold" />}
                </button>
              </div>
              {fieldErrors.ageGroup && <p className="text-[11px] text-red-600 mt-1">{fieldErrors.ageGroup}</p>}
            </div>

            <div>
              <label htmlFor="trial-course" className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                {t("Selected Course *", "پسندیدہ کورس *")}
              </label>
              <select
                id="trial-course"
                required
                aria-invalid={Boolean(fieldErrors.preferredCourse)}
                aria-describedby={fieldErrors.preferredCourse ? "err-preferredCourse" : undefined}
                value={formData.preferredCourse}
                onChange={(e) => setFormData({ ...formData, preferredCourse: e.target.value })}
                className="w-full min-h-[44px] px-3.5 py-3 rounded-xl border border-gray-200 dark:border-emerald-800 text-base sm:text-sm bg-gray-50 dark:bg-[#081d16]"
              >
                <option value="">-- Choose a Quran or Islamic Studies Course --</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.title}>
                    {c.title}
                  </option>
                ))}
              </select>
              {fieldErrors.preferredCourse && (
                <p id="err-preferredCourse" className="text-[11px] text-red-600 mt-1">{fieldErrors.preferredCourse}</p>
              )}
            </div>

            {settings?.smallGroupEnabled && (
              <div>
                <label htmlFor="trial-class-type" className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                  {t("Class Format", "کلاس کی نوعیت")}
                </label>
                <select
                  id="trial-class-type"
                  value={formData.classType || "one_on_one"}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      classType: e.target.value === "small_group" ? "small_group" : "one_on_one",
                    })
                  }
                  className="w-full min-h-[44px] px-3.5 py-3 rounded-xl border border-gray-200 dark:border-emerald-800 text-base sm:text-sm bg-gray-50 dark:bg-[#081d16]"
                >
                  <option value="one_on_one">1-on-1 Private Live Class</option>
                  <option value="small_group">Small Group Class (2-4 students)</option>
                </select>
              </div>
            )}

            <div>
              <label htmlFor="trial-reading-level" className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                {t("Current Quran Reading Level", "موجودہ قرآنی قابلیت")}
              </label>
              <select
                id="trial-reading-level"
                value={formData.readingLevel}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    readingLevel: e.target.value as TrialBookingPayload["readingLevel"],
                  })
                }
                className="w-full min-h-[44px] px-3.5 py-3 rounded-xl border border-gray-200 dark:border-emerald-800 text-base sm:text-sm bg-gray-50 dark:bg-[#081d16]"
              >
                <option value="Complete Beginner">Complete Beginner (Cannot recognize Arabic letters)</option>
                <option value="Can read letters">Can recognize individual letters (Needs Qaida practice)</option>
                <option value="Slow reading">Can read slowly with hesitation (Needs Nazra fluency)</option>
                <option value="Fluent">Can read fluently, needs Tajweed correction</option>
                <option value="Advanced">Advanced / Hifz (Memorization) Track</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                {t("Preferred Teaching Language", "تدریس کی زبان")}
              </label>
              <select
                value={formData.preferredLanguage}
                onChange={(e) => setFormData({ ...formData, preferredLanguage: e.target.value })}
                className="w-full min-h-[44px] px-3.5 py-3 rounded-xl border border-gray-200 dark:border-emerald-800 text-base sm:text-sm bg-gray-50 dark:bg-[#081d16]"
              >
                {TEACHING_LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-4 flex justify-end">
              <button
                type="button"
                onClick={nextStep}
                className="min-h-[44px] px-6 py-3 rounded-xl bg-brand-deep hover:bg-brand-emerald text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-md"
              >
                <span>{t("Continue to Date & Time Slot", "اگلا مرحلہ: تاریخ اور وقت")}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2 */}
        {currentStep === 2 && (
          <div className="space-y-5 animate-fadeIn">
            <div className="border-b border-gray-100 dark:border-emerald-900 pb-2">
              <h3 className="font-serif font-bold text-lg text-gray-900 dark:text-white">
                {t("Step 2: Pick Date & Available Time Slot", "دوسرا مرحلہ: تاریخ، ٹائم زون اور وقت")}
              </h3>
              <p className="text-xs text-gray-500">
                Available slots adjust automatically to your selected local timezone.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                {t("Your Local Time Zone *", "آپ کا مقامی ٹائم زون *")}
              </label>
              <select
                value={formData.timeZone}
                onChange={(e) => setFormData({ ...formData, timeZone: e.target.value, trialTime: "" })}
                className="w-full min-h-[44px] px-3.5 py-3 rounded-xl border border-gray-200 dark:border-emerald-800 text-base sm:text-sm bg-gray-50 dark:bg-[#081d16]"
              >
                {timezoneOptions.map((tz) => (
                  <option key={tz.value} value={tz.value}>
                    {tz.label}
                  </option>
                ))}
              </select>
              {detectedTz && (
                <p className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-1">
                  Auto-detected from your browser: {detectedTz}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                  {t("Preferred Trial Date *", "ٹرائل کلاس کی تاریخ *")}
                </label>
                <input
                  type="date"
                  required
                  min={new Date().toISOString().slice(0, 10)}
                  value={formData.trialDate || ""}
                  onChange={(e) => setFormData({ ...formData, trialDate: e.target.value, trialTime: "" })}
                  className="w-full min-h-[44px] px-3.5 py-3 rounded-xl border border-gray-200 dark:border-emerald-800 text-base sm:text-sm bg-gray-50 dark:bg-[#081d16]"
                />
                {fieldErrors.trialDate && <p className="text-[11px] text-red-600 mt-1">{fieldErrors.trialDate}</p>}
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                  {t("Available Time Slot (Your TZ) *", "دستیاب وقت *")}
                </label>
                <select
                  required
                  value={formData.trialTime || ""}
                  onChange={(e) => setFormData({ ...formData, trialTime: e.target.value, preferredTime: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 py-3 rounded-xl border border-gray-200 dark:border-emerald-800 text-base sm:text-sm bg-gray-50 dark:bg-[#081d16]"
                >
                  <option value="">-- Select Time Slot --</option>
                  {availableSlots.map((slot) => (
                    <option key={slot.value} value={slot.value}>
                      {slot.label}
                    </option>
                  ))}
                </select>
                {fieldErrors.trialTime && <p className="text-[11px] text-red-600 mt-1">{fieldErrors.trialTime}</p>}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                {t("Preferred Ongoing Weekly Days *", "ہفتہ وار کلاس کے پسندیدہ دن *")}
              </label>
              <div className="flex flex-wrap gap-2">
                {daysList.map((day) => {
                  const selected = formData.preferredDays.includes(day);
                  return (
                    <button
                      type="button"
                      key={day}
                      onClick={() => handleDayToggle(day)}
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all inline-flex items-center justify-center ${
                        selected
                          ? "bg-brand-emerald text-white border-brand-emerald shadow-sm"
                          : "bg-gray-50 dark:bg-[#081d16] text-gray-700 dark:text-gray-300 border-gray-200 dark:border-emerald-900"
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
              {fieldErrors.preferredDays && (
                <p className="text-[11px] text-red-600 mt-1">{fieldErrors.preferredDays}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                {t("Teacher Preference", "استاد کا انتخاب")}
              </label>
              <select
                value={formData.preferredTeacher}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    preferredTeacher: e.target.value as TrialBookingPayload["preferredTeacher"],
                  })
                }
                className="w-full min-h-[44px] px-3.5 py-3 rounded-xl border border-gray-200 dark:border-emerald-800 text-base sm:text-sm bg-gray-50 dark:bg-[#081d16]"
              >
                <option value="no_preference">No Preference (Best available tutor)</option>
                <option value="female">Female Teacher (For sisters & young children)</option>
                <option value="male">Male Teacher (Qari)</option>
              </select>
            </div>

            <div className="pt-4 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={prevStep}
                className="min-h-[44px] px-5 py-2.5 rounded-xl border border-gray-200 dark:border-emerald-800 text-xs font-bold flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t("Back", "پیچھے")}</span>
              </button>
              <button
                type="button"
                onClick={nextStep}
                className="min-h-[44px] px-6 py-3 rounded-xl bg-brand-deep hover:bg-brand-emerald text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-md"
              >
                <span>{t("Continue to Contact Details", "اگلا مرحلہ: رابطہ")}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3 */}
        {currentStep === 3 && (
          <div className="space-y-5 animate-fadeIn">
            <div className="border-b border-gray-100 dark:border-emerald-900 pb-2">
              <h3 className="font-serif font-bold text-lg text-gray-900 dark:text-white">
                {t("Step 3: Contact Details & Consent", "آخری مرحلہ: رابطہ اور تصدیق")}
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                  {t("Student Full Name *", "طالب علم کا مکمل نام *")}
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Abdullah / Fatima"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 py-3 rounded-xl border border-gray-200 dark:border-emerald-800 text-base sm:text-sm bg-gray-50 dark:bg-[#081d16]"
                />
                {fieldErrors.fullName && <p className="text-[11px] text-red-600 mt-1">{fieldErrors.fullName}</p>}
              </div>

              {ageGroupSelection !== "adult" && (
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                    {t("Parent / Guardian Name", "والد یا سرپرست کا نام")}
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Mr. Ahmed"
                    value={formData.parentName}
                    onChange={(e) => setFormData({ ...formData, parentName: e.target.value })}
                    className="w-full min-h-[44px] px-3.5 py-3 rounded-xl border border-gray-200 dark:border-emerald-800 text-base sm:text-sm bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                  {t("WhatsApp Number (with country code) *", "واٹس ایپ نمبر (ملکی کوڈ کے ساتھ) *")}
                </label>
                <input
                  type="tel"
                  required
                  dir="ltr"
                  placeholder="e.g. +44 7123 456789"
                  value={formData.whatsappNumber}
                  onChange={(e) => setFormData({ ...formData, whatsappNumber: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 py-3 rounded-xl border border-gray-200 dark:border-emerald-800 text-base sm:text-sm bg-gray-50 dark:bg-[#081d16] font-mono"
                />
                {fieldErrors.whatsappNumber && (
                  <p className="text-[11px] text-red-600 mt-1">{fieldErrors.whatsappNumber}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                  {t("Country *", "ملک *")}
                </label>
                <select
                  required
                  value={formData.country}
                  onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 py-3 rounded-xl border border-gray-200 dark:border-emerald-800 text-base sm:text-sm bg-gray-50 dark:bg-[#081d16]"
                >
                  <option value="">-- Select Country --</option>
                  {COUNTRIES_LIST.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                {fieldErrors.country && <p className="text-[11px] text-red-600 mt-1">{fieldErrors.country}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                  {t("Email Address (Optional)", "ای میل ایڈریس (اختیاری)")}
                </label>
                <input
                  type="email"
                  placeholder="contact@example.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 py-3 rounded-xl border border-gray-200 dark:border-emerald-800 text-base sm:text-sm bg-gray-50 dark:bg-[#081d16]"
                />
                {fieldErrors.email && <p className="text-[11px] text-red-600 mt-1">{fieldErrors.email}</p>}
              </div>
              <div>
                <label htmlFor="trial-referral" className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                  {t("Referral Code (Optional)", "ریفرل کوڈ (اختیاری)")}
                </label>
                <input
                  id="trial-referral"
                  type="text"
                  placeholder="e.g. FAM-ACADEMY10"
                  value={formData.referralCode || ""}
                  onChange={(e) => setFormData({ ...formData, referralCode: e.target.value.trim() })}
                  className="w-full min-h-[44px] px-3.5 py-3 rounded-xl border border-gray-200 dark:border-emerald-800 text-base sm:text-sm bg-gray-50 dark:bg-[#081d16]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="trial-notes" className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                {t("Special Requests or Message (Optional)", "کوئی خاص سوال یا پیغام")}
              </label>
              <textarea
                id="trial-notes"
                rows={2}
                placeholder={t("Any specific requests or requirements...", "کوئی خاص ہدایت...")}
                value={formData.additionalMessage}
                onChange={(e) => setFormData({ ...formData, additionalMessage: e.target.value })}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-emerald-800 text-base sm:text-sm bg-gray-50 dark:bg-[#081d16]"
              />
            </div>

            <div className="pt-2">
              <label className="min-h-[44px] py-1 flex items-center gap-3 text-xs text-gray-600 dark:text-gray-400 cursor-pointer">
                <input
                  type="checkbox"
                  aria-invalid={Boolean(fieldErrors.consentAgreed)}
                  checked={formData.consentAgreed}
                  onChange={(e) => setFormData({ ...formData, consentAgreed: e.target.checked })}
                  className="w-5 h-5 shrink-0 rounded border-gray-300 text-brand-emerald focus:ring-brand-emerald"
                />
                <span>
                  {t(
                    "I actively consent to the academy contacting me via WhatsApp or email to schedule my free trial class in accordance with the Privacy Policy.",
                    "میں پرائیویسی پالیسی کے تحت مفت ٹرائل کلاس شیڈول کرنے کے لیے واٹس ایپ یا ای میل پر رابطے کی اجازت دیتا/دیتی ہوں۔"
                  )}
                </span>
              </label>
              {fieldErrors.consentAgreed && (
                <p className="text-[11px] text-red-600 mt-1">{fieldErrors.consentAgreed}</p>
              )}
            </div>

            <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800 text-[11px] text-emerald-900 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">
                {settings?.trialResponsePromise || "We reply within 24 hours on WhatsApp."}
              </span>
              <span className="font-bold">No card needed. No obligation.</span>
            </div>

            <div className="pt-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={prevStep}
                className="min-h-[44px] px-5 py-3 rounded-xl border border-gray-200 dark:border-emerald-800 text-xs font-bold flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t("Back", "پیچھے")}</span>
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="min-h-[44px] flex-1 py-3.5 px-6 rounded-xl bg-gradient-to-r from-brand-deep to-brand-emerald text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 disabled:opacity-70"
              >
                {isSubmitting ? (
                  <span>{t("Scheduling Your Class...", "کلاس بک کی جا رہی ہے...")}</span>
                ) : (
                  <>
                    <Calendar className="w-4 h-4 text-brand-gold" />
                    <span>{t("Book Free Trial Now", "مفت ٹرائل کلاس کنفرم کریں")}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
};
