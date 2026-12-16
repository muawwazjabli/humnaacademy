"use client";

import React from "react";
import Link from "next/link";
import {
  BookOpen,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  Award,
  Library,
  Compass,
  Languages,
  MoonStar,
  HeartHandshake,
  ArrowRight,
  BookOpenCheck,
  Bookmark,
  ScrollText,
  Calendar,
  Users,
  Clock,
} from "lucide-react";
import { Course } from "@/types";
import { useLanguage } from "./LanguageContext";

const iconMap: Record<string, React.ElementType> = {
  BookOpen,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  Award,
  Library,
  Compass,
  Languages,
  MoonStar,
  HeartHandshake,
  BookOpenCheck,
  Bookmark,
  ScrollText,
};

export const CourseCard: React.FC<{ course: Course }> = ({ course }) => {
  const { t, direction } = useLanguage();
  const IconComponent = iconMap[course.iconName] || BookOpen;

  return (
    <div className="flex flex-col bg-white dark:bg-[#0b231b] rounded-2xl border border-brand-border/70 dark:border-emerald-800/70 hover:border-brand-gold/60 p-6 shadow-sm hover:shadow-xl transition-all duration-300 group hover:-translate-y-1">
      {/* Category, Level & Price Badges */}
      <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950 text-brand-emerald dark:text-emerald-300 border border-emerald-100 dark:border-emerald-800">
          {course.category}
        </span>
        <div className="flex items-center gap-1.5">
          {course.priceDisplay && (
            <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded-md border border-amber-200/70 dark:border-amber-800/50">
              {course.priceDisplay}
            </span>
          )}
          <span className="text-[11px] font-medium text-gray-500 dark:text-gray-300 bg-gray-100 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md">
            {course.level}
          </span>
        </div>
      </div>

      {/* Icon & Title */}
      <div className="flex items-start gap-3.5 mb-3">
        <div className="p-3 rounded-xl bg-brand-cream/80 dark:bg-emerald-950 text-brand-deep dark:text-brand-gold group-hover:bg-brand-deep group-hover:text-brand-gold transition-colors shrink-0">
          <IconComponent className="w-6 h-6" />
        </div>
        <div>
          <h3 className="font-serif font-bold text-lg text-gray-900 dark:text-white group-hover:text-brand-emerald dark:group-hover:text-brand-gold transition-colors">
            {t(course.title, course.titleUrdu, course.titleArabic)}
          </h3>
          {direction !== "rtl" && (
            <p className="text-xs text-brand-goldDark font-urdu mt-0.5">
              {course.titleUrdu}
            </p>
          )}
        </div>
      </div>

      {/* Short Description & Who Is It For */}
      <p className="text-sm text-gray-600 dark:text-gray-300 line-clamp-2 mb-3 leading-relaxed">
        {course.shortDescription}
      </p>

      {course.whoIsItFor && (
        <p className="text-xs text-emerald-800 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/60 rounded-xl px-3 py-2 mb-4 leading-relaxed">
          <span className="font-bold">Best for: </span>
          {course.whoIsItFor}
        </p>
      )}

      {/* Age & Duration Metadata */}
      <div className="flex items-center gap-3 text-[11px] text-gray-500 dark:text-gray-400 mb-4 mt-auto flex-wrap">
        {course.ageRange && (
          <span className="inline-flex items-center gap-1">
            <Users className="w-3.5 h-3.5 text-brand-emerald" />
            {course.ageRange}
          </span>
        )}
        {course.durationWeeks ? (
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            ~{course.durationWeeks} weeks
          </span>
        ) : null}
      </div>

      {/* Bottom CTA */}
      <div className="pt-4 border-t border-gray-100 dark:border-emerald-900/60 flex items-center justify-between gap-2">
        <Link
          href={`/book-trial?course=${encodeURIComponent(course.slug)}`}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-deep hover:bg-brand-emerald text-white text-xs font-bold transition-colors"
        >
          <Calendar className="w-3.5 h-3.5 text-brand-gold" />
          <span>{t("Book Free Trial", "مفت ٹرائل لیں")}</span>
        </Link>
        <Link
          href={`/courses/${course.slug}`}
          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-emerald dark:text-brand-gold hover:underline transition-colors"
        >
          <span>{t("Learn More", "تفصیلات دیکھیں")}</span>
          <ArrowRight className={`w-3.5 h-3.5 ${direction === "rtl" ? "rotate-180" : ""}`} />
        </Link>
      </div>
    </div>
  );
};
