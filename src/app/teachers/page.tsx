"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Users,
  ShieldCheck,
  CheckCircle2,
  Calendar,
  MessageCircle,
  Sparkles,
  BookOpen,
  Filter,
} from "lucide-react";
import { TeacherCard } from "@/components/TeacherCard";
import { buildWhatsAppLink } from "@/lib/constants";
import { useLanguage } from "@/components/LanguageContext";
import { usePublicData } from "@/components/PublicDataContext";

export default function TeachersPage() {
  const { t } = useLanguage();
  const { teachers, settings } = usePublicData();
  const [filterGender, setFilterGender] = useState<string>("All");
  const academyName = (settings?.academyName || "our academy").trim();
  const waEmptyHref = buildWhatsAppLink(
    "general",
    { customMessage: `Assalamu Alaikum ${academyName}, I am inquiring about a ${filterGender !== "All" ? filterGender + " " : ""}Quran teacher.` },
    settings
  );
  const waBottomHref = buildWhatsAppLink(
    "general",
    { customMessage: `Assalamu Alaikum ${academyName}, I would like to inquire about teacher schedules and availability.` },
    settings
  );

  const filteredTeachers = teachers.filter((tProfile) => {
    if (filterGender === "All") return true;
    return tProfile.gender === filterGender;
  });

  return (
    <div className="space-y-16 py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto space-y-4">
        <span className="text-xs font-bold uppercase tracking-wider text-brand-emerald bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100">
          {t("Our Teachers", "ہمارے اساتذہ")}
        </span>
        <h1 className="font-serif text-3xl sm:text-5xl font-bold text-gray-900 tracking-tight">
          {t("Our Quran & Islamic Studies Teachers", "ہمارے قرآن و اسلامیات کے اساتذہ کرام")}
        </h1>
        <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
          {t(
            "Qualified male and female teachers experienced in one-to-one online instruction for children, sisters, and adult brothers.",
            "بچوں، خواتین اور مرد حضرات کے لیے تجربہ کار اور مستند اساتذہ کرام۔"
          )}
        </p>
      </div>

      {teachers.some((tp) => tp.isPlaceholder || tp.isSample || tp.isDemo) && (
        <div className="bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-2xl p-5 text-xs text-amber-950 dark:text-amber-200 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>{t("Sample Profiles Notice:", "نمونہ پروفائل نوٹ:")}</strong>{" "}
            {t(
              "Cards badged as Sample teacher demonstrate how instructor profiles appear on this academy template. Replace them with your real verified teachers in Admin > Teachers.",
              "نمونہ استاد کے بیج والے کارڈز مثال کے طور پر دکھائے گئے ہیں۔ انہیں ایڈمن پینل میں جا کر اپنے حقیقی اساتذہ سے تبدیل کریں۔"
            )}
          </p>
        </div>
      )}

      {/* Gender Filter */}
      <div className="flex items-center justify-center gap-2">
        {["All", "Male", "Female"].map((gender) => (
          <button
            key={gender}
            onClick={() => setFilterGender(gender)}
            className={`px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              filterGender === gender
                ? "bg-brand-deep text-white shadow-sm"
                : "bg-white border border-gray-200 text-gray-700 hover:bg-gray-50"
            }`}
          >
            {gender === "All"
              ? t("All Teachers", "تمام اساتذہ")
              : gender === "Male"
              ? t("Male Teachers", "مرد اساتذہ")
              : t("Female Teachers", "خواتین اساتذہ")}
          </button>
        ))}
      </div>

      {/* Teachers Grid / Empty State */}
      {filteredTeachers.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {filteredTeachers.map((teacher) => (
            <TeacherCard key={teacher.id} teacher={teacher} />
          ))}
        </div>
      ) : (
        <div className="bg-brand-creamLight dark:bg-[#0b231b] border border-brand-border dark:border-emerald-800 rounded-3xl p-10 text-center max-w-2xl mx-auto space-y-4">
          <Users className="w-10 h-10 text-brand-emerald dark:text-brand-gold mx-auto" />
          <h3 className="font-serif text-xl font-bold text-gray-900 dark:text-white">
            {filterGender === "Female"
              ? t("Female Quran Teachers Available Upon Request", "خواتین اساتذہ آن ڈیمانڈ دستیاب ہیں")
              : t("No Matching Published Teachers Listed", "کوئی متعلقہ استاد شائع نہیں ہے")}
          </h3>
          <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
            {t(
              "Qualified female and male Alimah & Qari instructors are matched privately during trial scheduling based on your family's preferred time zone and language.",
              "خواتین اور بچوں کے لیے مستند معلمات اور مرد قراء آپ کے ٹائم زون کے مطابق ٹرائل کلاس میں تفویض کیے جاتے ہیں۔"
            )}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-1">
            <Link
              href="/book-trial"
              className="px-5 py-2.5 rounded-xl bg-brand-deep hover:bg-brand-emerald text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Calendar className="w-4 h-4 text-brand-gold" />
              <span>{t("Book Free Trial", "مفت ٹرائل لیں")}</span>
            </Link>
            {waEmptyHref && (
              <a
                href={waEmptyHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#25D366] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{t("Ask on WhatsApp", "واٹس ایپ پر معلوم کریں")}</span>
              </a>
            )}
          </div>
        </div>
      )}

      {/* Teacher Vetting Standards */}
      <section className="bg-brand-creamLight rounded-3xl p-8 sm:p-12 border border-brand-border/70 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-gray-900">
            {t("Our Teacher Vetting & Selection Process", "اساتذہ کے انتخاب کا معیار")}
          </h2>
          <p className="text-xs sm:text-sm text-gray-600">
            {t(
              "We maintain an uncompromising 4-step evaluation process before any instructor is assigned to teach our students.",
              "کسی بھی استاد کو طالب علم کے ساتھ منسلک کرنے سے پہلے 4 مراحل پر مبنی جائزہ لیا جاتا ہے۔"
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white p-5 rounded-2xl border border-brand-border/60 shadow-sm space-y-2">
            <span className="w-7 h-7 rounded-full bg-brand-deep text-white font-bold text-xs flex items-center justify-center">
              1
            </span>
            <h3 className="font-serif font-bold text-sm text-gray-900">
              {t("Tajweed & Sanad Verification", "تجوید اور سند کی تصدیق")}
            </h3>
            <p className="text-xs text-gray-600 leading-relaxed">
              Thorough oral evaluation of pronunciation, Makharij accuracy, and classical certification.
            </p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-brand-border/60 shadow-sm space-y-2">
            <span className="w-7 h-7 rounded-full bg-brand-deep text-white font-bold text-xs flex items-center justify-center">
              2
            </span>
            <h3 className="font-serif font-bold text-sm text-gray-900">
              {t("Pedagogical Patience & Child Care", "بچوں کے ساتھ شفقت و تدریس")}
            </h3>
            <p className="text-xs text-gray-600 leading-relaxed">
              Demonstrated ability to inspire young learners gently without harshness or pressure.
            </p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-brand-border/60 shadow-sm space-y-2">
            <span className="w-7 h-7 rounded-full bg-brand-deep text-white font-bold text-xs flex items-center justify-center">
              3
            </span>
            <h3 className="font-serif font-bold text-sm text-gray-900">
              {t("Language Fluency (English/Urdu)", "انگریزی اور اردو میں روانی")}
            </h3>
            <p className="text-xs text-gray-600 leading-relaxed">
              Clear communication skills to connect naturally with international students living in the West.
            </p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-brand-border/60 shadow-sm space-y-2">
            <span className="w-7 h-7 rounded-full bg-brand-deep text-white font-bold text-xs flex items-center justify-center">
              4
            </span>
            <h3 className="font-serif font-bold text-sm text-gray-900">
              {t("Technical & Punctuality Audit", "وقت کی پابندی اور آڈٹ")}
            </h3>
            <p className="text-xs text-gray-600 leading-relaxed">
              High-speed internet, noise-canceling headsets, and consistent attendance monitoring.
            </p>
          </div>
        </div>
      </section>

      {/* CTA */}
      <div className="text-center bg-white rounded-3xl p-10 border border-brand-border/80 shadow-sm space-y-4 max-w-3xl mx-auto">
        <h3 className="font-serif font-bold text-2xl text-gray-900">
          {t("Request Your Preferred Teacher Today", "اپنے پسندیدہ استاد کی درخواست کریں")}
        </h3>
        <p className="text-xs sm:text-sm text-gray-600">
          {t(
            "Tell us your child or student preferences (male or female, English or Urdu, specific timing) and we will arrange the trial class.",
            "ہمیں اپنی پسند اور اوقات بتائیں، ہم جلد از جلد ٹرائل کلاس کا اہتمام کریں گے۔"
          )}
        </p>
        <div className="pt-2 flex flex-wrap justify-center gap-3">
          <Link
            href="/book-trial"
            className="px-6 py-3 rounded-xl bg-brand-deep hover:bg-brand-emerald text-white text-xs sm:text-sm font-semibold"
          >
            {t("Book Free Trial", "مفت ٹرائل بک کریں")}
          </Link>
          {waBottomHref && (
            <a
              href={waBottomHref}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] inline-flex items-center px-5 py-3 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs sm:text-sm font-semibold"
            >
              {t("Inquire on WhatsApp", "واٹس ایپ پر پوچھیں")}
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
